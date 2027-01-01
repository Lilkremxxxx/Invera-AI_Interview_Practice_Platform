import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';

import { useCameraPreview } from '@/hooks/use-camera-preview';
import { drawFaceBorder, drawShoulders } from './draw';
import { estimateHeadYaw, readExpression, readFraming } from './face';
import { areHandsRaised, readShoulders } from './pose';
import type { Emotion, FramingState, TelemetryFrame } from './types';
import type { CameraState } from './use-webcam-stream';

interface UseTrackingLoopOptions {
  isRecording: boolean;
  cameraState: CameraState;
  cameraStateRef: RefObject<CameraState>;
  mediaStreamRef: RefObject<MediaStream | null>;
  faceLandmarkerRef: RefObject<any>;
  poseLandmarkerRef: RefObject<any>;
  canAnalyseRef: RefObject<boolean>;
}

// 8 a second, whatever the screen's refresh rate: the models run on the main thread.
const ANALYSIS_INTERVAL_MS = 125;

/** Runs the face and pose models over the preview while recording: live signals plus the frame history. */
export function useTrackingLoop({
  isRecording, cameraState, cameraStateRef, mediaStreamRef, faceLandmarkerRef, poseLandmarkerRef, canAnalyseRef,
}: UseTrackingLoopOptions) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationFrameId = useRef<number | null>(null);

  // Recording state ref to avoid stale closures in RAF loop
  const isRecordingRef = useRef(isRecording);
  useEffect(() => {
    isRecordingRef.current = isRecording;
  }, [isRecording]);

  // Live telemetry metrics (for UI overlays)
  const [smileDetected, setSmileDetected] = useState(false);
  const [currentEmotion, setCurrentEmotion] = useState<Emotion>('neutral');
  const [eyeContactOk, setEyeContactOk] = useState(true);
  const [postureOk, setPostureOk] = useState(true);
  const [handGesturesCount, setHandGesturesCount] = useState(0);
  const handGesturesCountRef = useRef(0);

  // Framing evaluation states
  const [framingState, setFramingState] = useState<FramingState>('ok');
  useEffect(() => {
    handGesturesCountRef.current = handGesturesCount;
  }, [handGesturesCount]);

  // A detector threw; the next recording tries again.
  const [hasFailed, setHasFailed] = useState(false);

  // Tracking buffers
  const telemetryHistory = useRef<TelemetryFrame[]>([]);

  const lastHandState = useRef<boolean>(false);
  const trackingStartedRef = useRef(false);
  const previewReadyRef = useRef(false);

  const startTrackingLoop = useCallback(() => {
    if (trackingStartedRef.current || !canAnalyseRef.current) return;
    trackingStartedRef.current = true;

    let nextAnalysisAt = 0;
    const process = (now: number) => {
      if (!isRecordingRef.current || (cameraStateRef.current !== 'ready' && !mediaStreamRef.current)) {
        trackingStartedRef.current = false;
        animationFrameId.current = null;
        return;
      }
      
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas || video.paused || video.ended) {
        animationFrameId.current = requestAnimationFrame(process);
        return;
      }

      if (now < nextAnalysisAt) {
        animationFrameId.current = requestAnimationFrame(process);
        return;
      }
      const startedAt = performance.now();

      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        try {
          // Clear canvas
          ctx.clearRect(0, 0, canvas.width, canvas.height);

          const timestamp = performance.now();
          let smile = false;
          let gaze = true;
          let slouch = false;
          let hands = false;
          let shoulderCenter = { x: 0.5, y: 0.5 };
          let detectedEmotion: Emotion = 'neutral';
          // New metrics — declared here so they're in scope for telemetryHistory.push
          let isBlinking = false;
          let headYaw = 0;
          let tensionScore = 0;

          // --- FACE PROCESSING ---
          if (faceLandmarkerRef.current) {
            const results = faceLandmarkerRef.current.detectForVideo(video, timestamp);
            if (results && results.faceBlendshapes && results.faceBlendshapes.length > 0) {
              const blendshapes = results.faceBlendshapes[0].categories;
              const landmarks = results.faceLandmarks[0];

              const expression = readExpression(blendshapes);
              ({ smile, gaze, isBlinking, tensionScore } = expression);
              setSmileDetected(smile);
              setEyeContactOk(gaze);

              headYaw = estimateHeadYaw(landmarks);
              detectedEmotion = expression.emotion;
              setCurrentEmotion(detectedEmotion);

              // readFraming measures brightness, so it needs the camera picture; nothing is shown until this task ends.
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              const faceFraming = readFraming(ctx, landmarks, canvas.width, canvas.height);
              ctx.clearRect(0, 0, canvas.width, canvas.height);
              setFramingState(faceFraming);

              // Draw clean subtle face bounding frame
              drawFaceBorder(ctx, landmarks, canvas.width, canvas.height, gaze && faceFraming === 'ok');
            } else {
              setFramingState('missing');
            }
          }

          // --- POSE PROCESSING ---
          if (poseLandmarkerRef.current) {
            const results = poseLandmarkerRef.current.detectForVideo(video, timestamp);
            if (results && results.landmarks && results.landmarks.length > 0) {
              const landmarks = results.landmarks[0];
              const shoulders = readShoulders(landmarks);

              if (shoulders) {
                slouch = shoulders.slouch;
                setPostureOk(!slouch);

                shoulderCenter = shoulders.center;
                drawShoulders(ctx, shoulders.left, shoulders.right, canvas.width, canvas.height, !slouch);
              }

              hands = areHandsRaised(landmarks);

              if (hands && !lastHandState.current) {
                setHandGesturesCount((prev) => {
                  const next = prev + 1;
                  handGesturesCountRef.current = next;
                  return next;
                });
              }
              lastHandState.current = hands;
            }
          }

          // Save history during recording
          if (isRecordingRef.current) {
            telemetryHistory.current.push({
              gaze,
              smile,
              slouch,
              shoulderPos: shoulderCenter,
              emotion: detectedEmotion,
              isBlinking,    // from face block
              headYaw,
              tensionScore,
            });
          }
        } catch (error) {
          console.error('MediaPipe tracking failed:', error);
          setHasFailed(true);
          stopTrackingLoop();
          return;
        }
      }

      // Never more than half of the time, or a slow phone has nothing left for the buttons.
      nextAnalysisAt = now + Math.max(ANALYSIS_INTERVAL_MS, 2 * (performance.now() - startedAt));
      animationFrameId.current = requestAnimationFrame(process);
    };

    animationFrameId.current = requestAnimationFrame(process);
  }, []);

  const stopTrackingLoop = useCallback(() => {
    if (animationFrameId.current) {
      cancelAnimationFrame(animationFrameId.current);
      animationFrameId.current = null;
    }
    trackingStartedRef.current = false;
  }, []);

  const handlePreviewReady = useCallback(() => {
    previewReadyRef.current = true;
    if (isRecordingRef.current) {
      startTrackingLoop();
    }
  }, [startTrackingLoop]);

  const videoRef = useCameraPreview({
    active: cameraState === 'ready',
    stream: mediaStreamRef.current,
    onPreviewReady: handlePreviewReady,
  });

  /** Starts analysing if the preview already plays; otherwise handlePreviewReady does it. */
  const startTracking = useCallback(() => {
    if (previewReadyRef.current) {
      startTrackingLoop();
    }
  }, [startTrackingLoop]);

  const resetTracking = () => {
    telemetryHistory.current = [];
    setHandGesturesCount(0);
    handGesturesCountRef.current = 0;
    setCurrentEmotion('neutral');
    setHasFailed(false);
  };

  /** Lets go of the stream when the camera stops. */
  const releasePreview = () => {
    stopTrackingLoop();
    previewReadyRef.current = false;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  return {
    videoRef,
    canvasRef,
    signals: { smileDetected, currentEmotion, eyeContactOk, postureOk, framingState, handGesturesCount },
    hasFailed,
    telemetryHistory,
    handGesturesCountRef,
    startTracking,
    stopTracking: stopTrackingLoop,
    resetTracking,
    releasePreview,
  };
}
