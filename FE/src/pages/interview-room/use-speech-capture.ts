import { useEffect, useRef, useState } from 'react';

import { createAudioRecorder, toAudioBlob } from '@/components/interview/telemetry/audio-recording';
import type { TelemetryData } from '@/components/interview/telemetry/types';
import type { toast as toastFn } from '@/hooks/use-toast';
import type { QuestionOut } from '@/lib/api';
import { uploadAudioAnswer, uploadCameraAnswer, type UploadFeedback } from './answer-upload';
import type { RoomCopy, RoomLanguage } from './copy';

const RECORDING_LIMIT_SECONDS = 120;

export interface SpeechCaptureOptions {
  sessionId: string | undefined;
  mode: string | undefined;
  question: QuestionOut | undefined;
  questionNumber: number;
  sessionLanguage: RoomLanguage;
  roomLanguage: RoomLanguage;
  copy: RoomCopy;
  toast: typeof toastFn;
  isTimeUp: boolean;
  /**
   * The answer is recorded and on its way to the backend. This is the callback from the render in
   * which recording started, so it still refers to the question that was being answered.
   */
  onCaptured: () => void;
}

/** All the room knows about how an answer is spoken, recorded and sent. */
export interface SpeechCapture {
  isRecording: boolean;
  recordingSecondsLeft: number;
  start: () => Promise<void>;
  stop: () => void;
  hasPendingUploads: () => boolean;
  /** The backend refuses answers once the session is completed, so completing has to wait for this. */
  waitForPendingUploads: () => Promise<void>;
  /** Camera mode only: WebcamTelemetry owns the camera and hands its recording over through these. */
  webcamHandlers: {
    onRecordingStart: (stream: MediaStream) => void;
    onRecordingStop: (audioBlob: Blob, telemetry: TelemetryData) => void;
    onCameraReady: (stream: MediaStream) => void;
    onCameraClose: () => void;
  };
}

export function useSpeechCapture({
  sessionId, mode, question, questionNumber, sessionLanguage, roomLanguage, copy, toast, isTimeUp, onCaptured,
}: SpeechCaptureOptions): SpeechCapture {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const pendingUploadsRef = useRef(new Set<Promise<unknown>>());

  const trackPendingUpload = (upload: Promise<unknown>) => {
    pendingUploadsRef.current.add(upload);
    void upload.finally(() => pendingUploadsRef.current.delete(upload));
  };

  const waitForPendingUploads = async () => {
    await Promise.all(pendingUploadsRef.current); // uploads never reject, see answer-upload.ts
  };

  useEffect(() => {
    return () => {
      mediaRecorderRef.current?.stream?.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  useEffect(() => {
    if (!isRecording) {
      setRecordingSeconds(0);
      return;
    }

    const intervalId = window.setInterval(() => {
      setRecordingSeconds((current) => Math.min(RECORDING_LIMIT_SECONDS, current + 1));
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [isRecording]);

  useEffect(() => {
    if (!isRecording || recordingSeconds < RECORDING_LIMIT_SECONDS) return;

    stop();
    toast({
      title: copy.recordingLimitReached,
      description: copy.transcribing,
    });
  }, [copy.recordingLimitReached, copy.transcribing, isRecording, recordingSeconds, toast]);

  const stopTracks = () => {
    mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    mediaStreamRef.current = null;
  };

  const uploadFeedback: UploadFeedback = {
    onRetry: () => toast({
      title: `${copy.questionLabel} ${questionNumber}: ${copy.uploadRetrying}`,
      description: copy.uploadRetryingBody,
    }),
    onFailed: (err) => toast({
      title: `${copy.questionLabel} ${questionNumber}: ${copy.uploadFailed}`,
      description: err instanceof Error ? err.message : copy.retry,
      variant: 'destructive',
    }),
  };

  const handleCameraRecorded = (audioBlob: Blob, telemetry: TelemetryData) => {
    setIsRecording(false);

    const questionId = question.id;
    if (audioBlob.size && sessionId) {
      trackPendingUpload(
        uploadCameraAnswer({ sessionId, questionId, language: sessionLanguage, blob: audioBlob }, telemetry, uploadFeedback),
      );
    }

    onCaptured();
  };

  const handleAudioRecorded = (recorder: MediaRecorder) => {
    setIsRecording(false);
    stopTracks();

    const audioBlob = toAudioBlob(audioChunksRef.current, recorder);
    audioChunksRef.current = [];

    const questionId = question.id;
    if (audioBlob.size && sessionId) {
      trackPendingUpload(
        uploadAudioAnswer({ sessionId, questionId, language: sessionLanguage, blob: audioBlob }, uploadFeedback),
      );
    }

    onCaptured();
  };

  const start = async () => {
    if (isTimeUp) return;
    if (mode === 'camera') {
      const hasVideo = mediaStreamRef.current?.getVideoTracks().some((track) => track.readyState === 'live');
      if (!hasVideo) {
        toast({
          title: roomLanguage === 'vi' ? 'Vui lòng bật camera trước khi ghi hình.' : 'Please turn on your camera before recording.',
          variant: 'destructive',
        });
        return;
      }
      setIsRecording(true);
      return;
    }

    if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      toast({
        title: copy.sttUnavailable,
        variant: 'destructive',
      });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];

      const recorder = createAudioRecorder(stream);

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };
      recorder.onstop = () => handleAudioRecorded(recorder);

      mediaRecorderRef.current = recorder;
      setRecordingSeconds(0);
      recorder.start(1250);
      setIsRecording(true);
    } catch (err) {
      stopTracks();
      toast({
        title: copy.sttPermissionDenied,
        description: err instanceof Error ? err.message : copy.retry,
        variant: 'destructive',
      });
    }
  };

  const stop = () => {
    if (mode === 'camera') {
      // WebcamTelemetry stops its recorder on this; the camera stays open for the next question.
      setIsRecording(false);
      return;
    }
    const recorder = mediaRecorderRef.current;
    if (!recorder) return;
    mediaRecorderRef.current = null;
    recorder.stop();
  };

  return {
    isRecording,
    recordingSecondsLeft: Math.max(0, RECORDING_LIMIT_SECONDS - recordingSeconds),
    start,
    stop,
    hasPendingUploads: () => pendingUploadsRef.current.size > 0,
    waitForPendingUploads,
    webcamHandlers: {
      onRecordingStart: (stream) => { mediaStreamRef.current = stream; },
      onRecordingStop: handleCameraRecorded,
      onCameraReady: (stream) => { mediaStreamRef.current = stream; },
      onCameraClose: () => { mediaStreamRef.current = null; },
    },
  };
}
