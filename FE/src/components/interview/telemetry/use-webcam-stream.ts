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
  // Not idle: that means the user turned the camera off, and this one is about to open by itself.
  const [cameraState, setCameraState] = useState<CameraState>('initializing');
  const [errorMessage, setErrorMessage] = useState('');
  const [isBlocked, setIsBlocked] = useState(false);
  const cameraStateRef = useRef(cameraState);

  useEffect(() => {
    cameraStateRef.current = cameraState;
  }, [cameraState]);

  // Raised by every start and stop (unmount included), so a stream granted after either is not kept open.
  const requestRef = useRef(0);

  const startCamera = async () => {
    setCameraState('initializing');
    if (mediaStreamRef.current) {
      stopCamera();
    }
    const request = ++requestRef.current;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 24 },
        },
        audio: true,
      });

      if (request !== requestRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      mediaStreamRef.current = stream;
      setCameraState('ready');
      onCameraReady?.(stream);
    } catch (err) {
      if (request !== requestRef.current) return;
      console.error('Error starting camera:', err);
      setCameraState('error');
      setErrorMessage(err instanceof Error ? err.message : 'Camera permission denied');
      setIsBlocked((err as Error)?.name === 'NotAllowedError');
    }
  };

  const stopCamera = () => {
    requestRef.current += 1;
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
    mediaStreamRef, cameraState, cameraStateRef, errorMessage, isBlocked, startCamera, stopCamera,
  };
}
