import { useEffect, useRef, useState } from 'react';

import { createAudioRecorder, toAudioBlob } from '@/components/interview/telemetry/audio-recording';
import type { TelemetryData } from '@/components/interview/telemetry/types';
import type { toast as toastFn } from '@/hooks/use-toast';
import type { QuestionOut } from '@/lib/api';
import { uploadAudioAnswer, uploadCameraAnswer, type UploadFeedback } from './answer-upload';
import type { RoomCopy, RoomLanguage } from './copy';
import type { DeviceStatus } from './room-state';

const RECORDING_LIMIT_SECONDS = 120;
// Takes milliseconds. A recorder that never reports back must not keep the user in the room.
const HAND_OVER_LIMIT_MS = 2_000;

export type UploadStatus = 'sending' | 'retrying' | 'lost';

export interface SpeechCaptureOptions {
  sessionId: string | undefined;
  mode: string | undefined;
  question: QuestionOut | undefined;
  questionNumber: number;
  sessionLanguage: RoomLanguage;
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
  /** What became of the microphone in a session without a camera. */
  microphone: DeviceStatus;
  /** The open stream, if any. A ref, for readers that run on every frame. */
  streamRef: { readonly current: MediaStream | null };
  /** By question number. An answer that arrived is removed, a lost one stays. */
  uploads: Record<number, UploadStatus>;
  start: () => Promise<void>;
  stop: () => void;
  /** Stops for good: resolves when the recording, if there is one, is on its way, and does not call onCaptured. */
  finish: () => Promise<void>;
  hasPendingUploads: () => boolean;
  /** The backend refuses answers once the session is completed, so completing has to wait for this. */
  waitForPendingUploads: () => Promise<void>;
  /** Camera mode only: WebcamTelemetry owns the camera and hands its recording over through these. */
  webcamHandlers: {
    onRecordingStart: (stream: MediaStream) => void;
    onRecordingStop: (audioBlob: Blob, telemetry: TelemetryData, isUnmeasured?: boolean) => void;
    onCameraReady: (stream: MediaStream) => void;
    onCameraClose: () => void;
  };
}

export function useSpeechCapture({
  sessionId, mode, question, questionNumber, sessionLanguage, copy, toast, isTimeUp, onCaptured,
}: SpeechCaptureOptions): SpeechCapture {
  const [isRecording, setIsRecording] = useState(false);
  const [microphone, setMicrophone] = useState<DeviceStatus>('ready');
  const [uploads, setUploads] = useState<Record<number, UploadStatus>>({});
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const pendingUploadsRef = useRef(new Set<Promise<unknown>>());
  // From the start until the recording is handed over, which is a little later than isRecording in camera mode.
  const isCapturingRef = useRef(false);
  const onFinishedRef = useRef<(() => void) | null>(null);

  const reportCaptured = () => {
    isCapturingRef.current = false;
    (onFinishedRef.current ?? onCaptured)();
  };

  const setUpload = (status: UploadStatus) => setUploads((current) => ({ ...current, [questionNumber]: status }));

  const trackPendingUpload = (upload: Promise<unknown>) => {
    setUpload('sending');
    pendingUploadsRef.current.add(upload);
    void upload.finally(() => {
      pendingUploadsRef.current.delete(upload);
      setUploads(({ [questionNumber]: status, ...others }) => (
        status === 'lost' ? { ...others, [questionNumber]: status } : others
      ));
    });
  };

  const waitForPendingUploads = async () => {
    await Promise.all(pendingUploadsRef.current); // uploads never reject, see answer-upload.ts
  };

  const hasLeftRef = useRef(false);
  useEffect(() => {
    hasLeftRef.current = false;
    return () => {
      hasLeftRef.current = true;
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
      description: copy.answerBeingSent,
    });
  }, [copy.recordingLimitReached, copy.answerBeingSent, isRecording, recordingSeconds, toast]);

  const stopTracks = () => {
    mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    mediaStreamRef.current = null;
  };

  const uploadFeedback: UploadFeedback = {
    // The toasts also reach someone who has ended the session and left the room; the status is for those still in it.
    onRetry: () => {
      setUpload('retrying');
      toast({
        title: `${copy.questionLabel} ${questionNumber}: ${copy.uploadRetrying}`,
        description: copy.uploadRetryingBody,
      });
    },
    onFailed: (err) => {
      setUpload('lost');
      toast({
        title: `${copy.questionLabel} ${questionNumber}: ${copy.uploadFailed}`,
        description: err instanceof Error ? err.message : copy.retry,
        variant: 'destructive',
      });
    },
  };

  const handleCameraRecorded = (audioBlob: Blob, telemetry: TelemetryData, isUnmeasured?: boolean) => {
    setIsRecording(false);

    const questionId = question.id;
    if (audioBlob.size && sessionId) {
      const recording = { sessionId, questionId, language: sessionLanguage, blob: audioBlob };
      // The defaults say 100% eye contact and posture; an answer without numbers is scored on its words alone.
      trackPendingUpload(isUnmeasured
        ? uploadAudioAnswer(recording, uploadFeedback)
        : uploadCameraAnswer(recording, telemetry, uploadFeedback));
    } else {
      setUpload('lost');
    }

    reportCaptured();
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
    } else {
      setUpload('lost');
    }

    reportCaptured();
  };

  const start = async () => {
    if (isTimeUp || isRecording || microphone === 'opening') return;
    if (mode === 'camera') {
      const hasVideo = mediaStreamRef.current?.getVideoTracks().some((track) => track.readyState === 'live');
      if (!hasVideo) {
        toast({
          title: copy.cameraFirst,
          variant: 'destructive',
        });
        return;
      }
      isCapturingRef.current = true;
      setIsRecording(true);
      return;
    }

    if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setMicrophone('unsupported');
      return;
    }

    setMicrophone('opening');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (hasLeftRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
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
      isCapturingRef.current = true;
      setIsRecording(true);
      setMicrophone('ready');
    } catch (err) {
      console.error('Error starting the microphone:', err);
      stopTracks();
      setMicrophone((err as Error)?.name === 'NotAllowedError' ? 'blocked' : 'failed');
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

  const finish = async () => {
    if (!isCapturingRef.current) return;
    await new Promise<void>((resolve) => {
      onFinishedRef.current = resolve;
      window.setTimeout(resolve, HAND_OVER_LIMIT_MS);
      stop();
    });
  };

  return {
    isRecording,
    recordingSecondsLeft: Math.max(0, RECORDING_LIMIT_SECONDS - recordingSeconds),
    microphone,
    streamRef: mediaStreamRef,
    uploads,
    start,
    stop,
    finish,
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
