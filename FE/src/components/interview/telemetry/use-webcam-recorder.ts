import { type RefObject, useRef } from 'react';

import { createAudioRecorder, toAudioBlob } from './audio-recording';

interface RecordingCallbacks {
  onChunk?: (chunk: Blob) => void;
  onStop: (audioBlob: Blob) => void;
}

/** Records the microphone track of the webcam stream to one blob. The picture never leaves the browser. */
export function useWebcamRecorder(mediaStreamRef: RefObject<MediaStream | null>) {
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const startRecorder = ({ onChunk, onStop }: RecordingCallbacks) => {
    chunksRef.current = [];
    const recorder = createAudioRecorder(new MediaStream(mediaStreamRef.current.getAudioTracks()));

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) {
        chunksRef.current.push(e.data);
        onChunk?.(e.data);
      }
    };

    recorder.onstop = () => {
      const audioBlob = toAudioBlob(chunksRef.current, recorder);
      chunksRef.current = [];
      onStop(audioBlob);
    };

    mediaRecorderRef.current = recorder;
    recorder.start(1250);
  };

  const stopRecorder = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  return { startRecorder, stopRecorder };
}
