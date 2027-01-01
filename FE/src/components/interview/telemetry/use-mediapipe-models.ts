import { useEffect, useRef, useState } from 'react';

import faceModel from '@/assets/mediapipe/face_landmarker.task?url';
import poseModel from '@/assets/mediapipe/pose_landmarker_lite.task?url';
// By path, because the package does not export its wasm files. Same package as the script, so always the same release.
import simdLoader from '/node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js?url';
import simdBinary from '/node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm?url';
import noSimdLoader from '/node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_nosimd_internal.js?url';
import noSimdBinary from '/node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_nosimd_internal.wasm?url';

// The question is already being timed. 18 MB in 10 s takes about 15 Mbit/s, so an ordinary line still gets the analysis.
const MAX_WAIT_MS = 10_000;

/** Downloads the MediaPipe runtime plus the face and pose models once, on mount. A slow download goes on after `isSlow`. */
export function useMediaPipeModels() {
  const faceLandmarkerRef = useRef<any>(null);
  const poseLandmarkerRef = useRef<any>(null);
  const [isModelsLoaded, setIsModelsLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [isSlow, setIsSlow] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState(0);

  useEffect(() => {
    let active = true;
    const timeoutId = window.setTimeout(() => setIsSlow(true), MAX_WAIT_MS);

    async function loadModels() {
      try {
        setLoadingProgress(10);
        const { FilesetResolver, FaceLandmarker, PoseLandmarker } = await import('@mediapipe/tasks-vision');
        
        if (!active) return;
        setLoadingProgress(30);

        const vision = (await FilesetResolver.isSimdSupported())
          ? { wasmLoaderPath: simdLoader, wasmBinaryPath: simdBinary }
          : { wasmLoaderPath: noSimdLoader, wasmBinaryPath: noSimdBinary };

        if (!active) return;
        setLoadingProgress(55);

        // Load Face Landmarker for eye contact & expression blendshapes
        const faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: faceModel,
          },
          outputFaceBlendshapes: true,
          runningMode: 'VIDEO',
        });

        if (!active) return;
        setLoadingProgress(80);

        // Load Pose Landmarker (Lite version) for posture & body language
        const poseLandmarker = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: poseModel,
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
        if (active) setLoadFailed(true);
      }
    }

    void loadModels();

    return () => {
      active = false;
      window.clearTimeout(timeoutId);
    };
  }, []);

  return { faceLandmarkerRef, poseLandmarkerRef, isModelsLoaded, loadFailed, isSlow, loadingProgress };
}
