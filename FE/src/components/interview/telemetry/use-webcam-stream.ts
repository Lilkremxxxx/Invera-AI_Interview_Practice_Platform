import { useEffect, useRef, useState } from 'react';

export type CameraState = 'idle' | 'initializing' | 'ready' | 'error';

interface UseWebcamStreamOptions {
  /** Opens the camera by itself, once, when this turns true. */
  autoStart: boolean;
  /** Detach whatever reads from the stream; runs every time the camera stops. */
  onRelease: () => void;
  onCameraReady?: (stream: MediaStream) => void;
  onCameraClose?: () => void;
}

/** Lifecycle of the camera + microphone stream. */
export function useWebcamStream({ autoStart, onRelease, onCameraReady, onCameraClose }: UseWebcamStreamOptions) {
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const [cameraState, setCameraState] = useState<CameraState>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const cameraStateRef = useRef(cameraState);

  useEffect(() => {
    cameraStateRef.current = cameraState;
  }, [cameraState]);

  const startCamera = async () => {
    setCameraState('initializing');
    try {
      if (mediaStreamRef.current) {
        stopCamera();
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 24 },
        },
        audio: true,
      });

      mediaStreamRef.current = stream;
      setCameraState('ready');
      onCameraReady?.(stream);
    } catch (err) {
      console.error('Error starting camera:', err);
      setCameraState('error');
      setErrorMessage(err instanceof Error ? err.message : 'Camera permission denied');
    }
  };

  const stopCamera = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    onRelease();
    setCameraState('idle');
    onCameraClose?.();
  };

  // Not on cameraState: that would reopen the camera as soon as the user turns it off.
  useEffect(() => {
    if (autoStart) {
      void startCamera();
    }
  }, [autoStart]);

  // Stop camera when unmounting
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  return {
    mediaStreamRef, cameraState, cameraStateRef, errorMessage, setCameraState, setErrorMessage, startCamera, stopCamera,
  };
}
