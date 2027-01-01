import { type RefObject, useRef } from 'react';

interface RecordingCallbacks {
  onChunk?: (chunk: Blob) => void;
  onStop: (videoBlob: Blob) => void;
}

/** Records the webcam stream to one webm blob. */
export function useWebcamRecorder(mediaStreamRef: RefObject<MediaStream | null>) {
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const startRecorder = ({ onChunk, onStop }: RecordingCallbacks) => {
    chunksRef.current = [];
    const recorder = new MediaRecorder(mediaStreamRef.current, {
      mimeType: MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm',
    });

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) {
        chunksRef.current.push(e.data);
        onChunk?.(e.data);
      }
    };

    recorder.onstop = () => {
      const videoBlob = new Blob(chunksRef.current, { type: 'video/webm' });
      chunksRef.current = [];
      onStop(videoBlob);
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
