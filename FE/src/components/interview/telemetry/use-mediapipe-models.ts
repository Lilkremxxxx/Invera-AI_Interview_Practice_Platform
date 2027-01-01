import { useEffect, useRef, useState } from 'react';

/** Downloads the MediaPipe runtime plus the face and pose models once, on mount. */
export function useMediaPipeModels(onError: (message: string) => void) {
  const faceLandmarkerRef = useRef<any>(null);
  const poseLandmarkerRef = useRef<any>(null);
  const [isModelsLoaded, setIsModelsLoaded] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState(0);

  useEffect(() => {
    let active = true;

    async function loadModels() {
      try {
        setLoadingProgress(10);
        const { FilesetResolver, FaceLandmarker, PoseLandmarker } = await import('@mediapipe/tasks-vision');
        
        if (!active) return;
        setLoadingProgress(30);

        const vision = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.8/wasm'
        );

        if (!active) return;
        setLoadingProgress(55);

        // Load Face Landmarker for eye contact & expression blendshapes
        const faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
          },
          outputFaceBlendshapes: true,
          runningMode: 'VIDEO',
        });

        if (!active) return;
        setLoadingProgress(80);

        // Load Pose Landmarker (Lite version) for posture & body language
        const poseLandmarker = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
          },
          runningMode: 'VIDEO',
        });

        if (!active) return;
        faceLandmarkerRef.current = faceLandmarker;
        poseLandmarkerRef.current = poseLandmarker;
        setIsModelsLoaded(true);
        setLoadingProgress(100);
      } catch (err) {
        console.error('Failed to load MediaPipe models:', err);
        if (active) {
          onError(err instanceof Error ? err.message : 'Model load failed');
        }
      }
    }

    void loadModels();

    return () => {
      active = false;
    };
  }, []);

  return { faceLandmarkerRef, poseLandmarkerRef, isModelsLoaded, loadingProgress };
}
