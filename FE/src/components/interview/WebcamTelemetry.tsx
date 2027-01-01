import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Camera, VideoOff, RefreshCw, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Progress } from '@/components/ui/progress';
import { useCameraPreview } from '@/hooks/use-camera-preview';
import { drawFaceBorder, drawShoulders } from './telemetry/draw';
import { estimateHeadYaw, readExpression, readFraming } from './telemetry/face';
import { areHandsRaised, readShoulders } from './telemetry/pose';
import { summarizeTelemetry } from './telemetry/summary';
import type { Emotion, FramingState, TelemetryData, TelemetryFrame } from './telemetry/types';

export type { TelemetryData };

interface WebcamTelemetryProps {
  isRecording: boolean;
  onRecordingStart: (stream: MediaStream) => void;
  onRecordingStop: (videoBlob: Blob, telemetry: TelemetryData) => void;
  onRecordingChunk?: (chunk: Blob) => void;
  language: 'vi' | 'en';
  onCameraReady?: (stream: MediaStream) => void;
  onCameraClose?: () => void;
  answerText?: string; // added to track full text for filler words and speed
}

export const WebcamTelemetry: React.FC<WebcamTelemetryProps> = ({
  isRecording,
  onRecordingStart,
  onRecordingStop,
  onRecordingChunk,
  language,
  onCameraReady,
  onCameraClose,
  answerText,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const animationFrameId = useRef<number | null>(null);

  // MediaPipe detectors
  const faceLandmarkerRef = useRef<any>(null);
  const poseLandmarkerRef = useRef<any>(null);

  // State
  const [cameraState, setCameraState] = useState<'idle' | 'initializing' | 'ready' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [isModelsLoaded, setIsModelsLoaded] = useState(false);
  const [loadingProgress, setLoadingProgress] = useState(0);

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
  const cameraStateRef = useRef(cameraState);
  const handGesturesCountRef = useRef(0);

  // Framing evaluation states
  const [framingState, setFramingState] = useState<FramingState>('ok');
  const [speechWpm, setSpeechWpm] = useState(0);
  const [fillerCount, setFillerCount] = useState(0);
  const [pauseCount, setPauseCount] = useState(0);
  const [coachingMessage, setCoachingMessage] = useState('');
  const [confidenceScore, setConfidenceScore] = useState(100);

  const lastSpeechTimeRef = useRef<number>(Date.now());
  const lastWordCountRef = useRef<number>(0);
  const recordingSecondsRef = useRef<number>(0);
  const recordingStartedAtRef = useRef<number>(0);
  const answerTextRef = useRef('');

  useEffect(() => {
    cameraStateRef.current = cameraState;
  }, [cameraState]);

  useEffect(() => {
    handGesturesCountRef.current = handGesturesCount;
  }, [handGesturesCount]);

  // Sync answerText to ref so intervals/effects read latest value (fix stale closure → WPM always 0)
  useEffect(() => {
    answerTextRef.current = answerText || '';
  }, [answerText]);

  // Tracking buffers
  const telemetryHistory = useRef<TelemetryFrame[]>([]);

  const lastHandState = useRef<boolean>(false);
  const frameCounter = useRef<number>(0);
  const trackingStartedRef = useRef(false);
  const previewReadyRef = useRef(false);

  // Multi-language text copy
  const copy = {
    startCamera: language === 'vi' ? 'Bật Camera' : 'Start Camera',
    stopCamera: language === 'vi' ? 'Tắt Camera' : 'Stop Camera',
    initializing: language === 'vi' ? 'Đang khởi tạo Camera & AI...' : 'Initializing Camera & AI...',
    error: language === 'vi' ? 'Không thể mở camera. Quay lại chế độ ghi âm.' : 'Camera error. Falling back to audio.',
    loadingModels: language === 'vi' ? 'Đang tải mô hình học máy (MediaPipe)...' : 'Loading machine learning models...',
    expressionHappy: language === 'vi' ? 'Biểu cảm: Thân thiện' : 'Expression: Friendly',
    expressionNeutral: language === 'vi' ? 'Biểu cảm: Bình thường' : 'Expression: Neutral',
    expressionSurprised: language === 'vi' ? 'Biểu cảm: Ngạc nhiên' : 'Expression: Surprised',
    expressionStressed: language === 'vi' ? 'Biểu cảm: Căng thẳng' : 'Expression: Stressed',
    gesturesLabel: language === 'vi' ? 'Cử chỉ:' : 'Gestures:',
    paceLabel: language === 'vi' ? 'Tốc độ:' : 'Pace:',
    confidenceLabel: language === 'vi' ? 'Tự tin:' : 'Confidence:',
  };

  // 1. Load MediaPipe Models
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
          setErrorMessage(err instanceof Error ? err.message : 'Model load failed');
          setCameraState('error');
        }
      }
    }

    void loadModels();

    return () => {
      active = false;
    };
  }, []);

  // 2. Start Camera Feed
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
    if (animationFrameId.current) {
      cancelAnimationFrame(animationFrameId.current);
      animationFrameId.current = null;
    }
    trackingStartedRef.current = false;
    previewReadyRef.current = false;
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraState('idle');
    onCameraClose?.();
  };

  // Auto-start camera when models are loaded
  useEffect(() => {
    if (isModelsLoaded && cameraState === 'idle') {
      void startCamera();
    }
  }, [isModelsLoaded, cameraState]);

  // Stop camera when unmounting
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  // Speech processing (Interval for WPM, pause tracking and filler word counters)
  // Uses answerTextRef to avoid stale closure bug — interval keeps running during recording
  useEffect(() => {
    if (!isRecording) {
      recordingSecondsRef.current = 0;
      recordingStartedAtRef.current = 0;
      lastWordCountRef.current = 0;
      lastSpeechTimeRef.current = Date.now();
      setSpeechWpm(0);
      setFillerCount(0);
      setPauseCount(0);
      return;
    }

    if (recordingStartedAtRef.current === 0) {
      recordingStartedAtRef.current = Date.now();
    }

    const interval = setInterval(() => {
      recordingSecondsRef.current += 1;
      const seconds = recordingSecondsRef.current;

      const text = answerTextRef.current || '';
      const hasTranscript = text.trim().length > 0;
      const words = text.trim().split(/\s+/).filter(Boolean);
      const wordCount = words.length;

      if (!hasTranscript) {
        setSpeechWpm(0);
        lastWordCountRef.current = 0;
        lastSpeechTimeRef.current = Date.now();
        return;
      }

      // Word flow calculation
      const wpm = seconds > 0 ? Math.round((wordCount / seconds) * 60) : 0;
      setSpeechWpm(wpm);

      // Long pause logic
      const now = Date.now();
      if (wordCount === lastWordCountRef.current) {
        if (now - lastSpeechTimeRef.current >= 3500) {
          setPauseCount((prev) => prev + 1);
          lastSpeechTimeRef.current = now; // reset trigger
        }
      } else {
        lastWordCountRef.current = wordCount;
        lastSpeechTimeRef.current = now;
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [isRecording]);

  // Filler words counting
  useEffect(() => {
    if (!isRecording) return;
    const text = answerText || '';
    const viFillers = ['ừm', 'à', 'thì', 'là', 'kiểu', 'kiểu như', 'ờ', 'dạ'];
    const enFillers = ['uh', 'um', 'like', 'you know', 'actually', 'basically'];
    const fillers = language === 'vi' ? viFillers : enFillers;

    const words = text.toLowerCase().split(/\s+/).filter(Boolean);
    let count = 0;
    words.forEach((w) => {
      const clean = w.replace(/[.,\/#!$%\^&\*;:{}=\-_`~()?]/g, "");
      if (fillers.includes(clean)) {
        count++;
      }
    });

    if (language === 'vi') {
      const matches = text.toLowerCase().match(/kiểu như/g);
      if (matches) count += matches.length;
    } else {
      const matches = text.toLowerCase().match(/you know/g);
      if (matches) count += matches.length;
    }

    setFillerCount(count);
  }, [answerText, language, isRecording]);

  // Unified Realtime Coaching logic
  useEffect(() => {
    if (!isRecording) {
      setCoachingMessage('');
      return;
    }

    // Priorities: 1. Face missing -> 2. Eye Contact -> 3. Posture -> 4. Speech speed
    const hasTranscript = Boolean(answerTextRef.current.trim());

    if (framingState === 'missing') {
      setCoachingMessage(language === 'vi' ? 'Không thấy mặt bạn' : 'Face not detected');
    } else if (framingState === 'too-dark') {
      setCoachingMessage(language === 'vi' ? 'Hãy tăng độ sáng phòng' : 'Increase room lighting');
    } else if (framingState === 'too-close') {
      setCoachingMessage(language === 'vi' ? 'Ngồi xa camera một chút' : 'Sit a bit farther');
    } else if (framingState === 'too-far') {
      setCoachingMessage(language === 'vi' ? 'Ngồi gần camera một chút' : 'Sit a bit closer');
    } else if (framingState === 'off-center') {
      setCoachingMessage(language === 'vi' ? 'Ngồi giữa khung hình' : 'Center your face');
    } else if (!eyeContactOk) {
      setCoachingMessage(language === 'vi' ? 'Hãy nhìn vào camera' : 'Look at the camera');
    } else if (!postureOk) {
      setCoachingMessage(language === 'vi' ? 'Ngồi thẳng lưng' : 'Sit up straight');
    } else if (hasTranscript && recordingSecondsRef.current > 8) {
      if (speechWpm > 155) {
        setCoachingMessage(language === 'vi' ? 'Nói chậm lại một chút' : 'Speak slower 🗣️');
      } else if (speechWpm > 0 && speechWpm < 85) {
        setCoachingMessage(language === 'vi' ? 'Nói nhanh hơn hoặc rõ hơn' : 'Speak a bit faster 🗣️');
      } else {
        setCoachingMessage(language === 'vi' ? 'Tốc độ nói rất tốt' : 'Good pace!');
      }
    } else {
      setCoachingMessage(language === 'vi' ? 'Đang theo dõi phỏng vấn...' : 'Analyzing presentation...');
    }
  }, [isRecording, framingState, eyeContactOk, postureOk, speechWpm, language]);

  // Realtime Presentation Confidence Score Calculation
  useEffect(() => {
    if (!isRecording) return;
    const hasTranscript = Boolean(answerText?.trim());
    
    // Eye Contact (20%), Posture (15%), Smile (10%), Speech Speed (20%), Fillers (20%),
    // Blink rate (-8 max), Head Movement (-7 max), Tension (-5 max)
    let score = 0;
    score += (eyeContactOk ? 20 : 4);
    score += (postureOk ? 15 : 4);
    score += (smileDetected ? 10 : 2);

    if (hasTranscript) {
      if (speechWpm >= 90 && speechWpm <= 140) {
        score += 20;
      } else if ((speechWpm >= 70 && speechWpm < 90) || (speechWpm > 140 && speechWpm <= 165)) {
        score += 12;
      } else if (speechWpm > 0) {
        score += 4;
      }

      const fillerScoreLocal = Math.max(0, 20 - fillerCount * 3);
      score += fillerScoreLocal;
    }

    setConfidenceScore(Math.min(100, score));
  }, [answerText, eyeContactOk, postureOk, smileDetected, speechWpm, fillerCount, isRecording]);

  // 3. MediaPipe tracking loop (runs at ~8 FPS to save CPU)
  const startTrackingLoop = useCallback(() => {
    if (trackingStartedRef.current) return;
    trackingStartedRef.current = true;

    const process = () => {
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

      // Optimize CPU: Run models only once every 3 frames (~8 FPS at 24fps)
      frameCounter.current += 1;
      if (frameCounter.current % 3 !== 0) {
        animationFrameId.current = requestAnimationFrame(process);
        return;
      }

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

              const faceFraming = readFraming(ctx, landmarks, canvas.width, canvas.height);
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
          setErrorMessage(error instanceof Error ? error.message : 'Tracking failed');
          stopTrackingLoop();
          return;
        }
      }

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

  // 4. Handle Recording Control
  useEffect(() => {
    if (isRecording) {
      startRecording();
      if (previewReadyRef.current) {
        startTrackingLoop();
      }
    } else {
      stopRecording();
      stopTrackingLoop();
    }
  }, [isRecording, startTrackingLoop, stopTrackingLoop]);

  const startRecording = () => {
    if (!mediaStreamRef.current) return;
    chunksRef.current = [];
    telemetryHistory.current = [];
    setHandGesturesCount(0);
    handGesturesCountRef.current = 0;
    setCurrentEmotion('neutral');
    setConfidenceScore(100);

    const recorder = new MediaRecorder(mediaStreamRef.current, {
      mimeType: MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm',
    });

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) {
        chunksRef.current.push(e.data);
        onRecordingChunk?.(e.data);
      }
    };

    recorder.onstop = () => {
      const videoBlob = new Blob(chunksRef.current, { type: 'video/webm' });
      chunksRef.current = [];

      const recordingDurationSec = recordingStartedAtRef.current > 0
        ? Math.max(1, Math.round((Date.now() - recordingStartedAtRef.current) / 1000))
        : recordingSecondsRef.current;

      const finalTelemetry = summarizeTelemetry(
        telemetryHistory.current,
        { speechWpm, fillerCount, pauseCount },
        handGesturesCountRef.current,
        recordingDurationSec,
      );

      onRecordingStop(videoBlob, finalTelemetry);
    };

    mediaRecorderRef.current = recorder;
    recorder.start(1250);
    onRecordingStart(mediaStreamRef.current);
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  // Loading indicator for models
  if (!isModelsLoaded) {
    return (
      <div className="bg-card rounded-2xl border p-8 flex flex-col items-center justify-center space-y-4 shadow-sm min-h-[300px]">
        <div className="relative">
          <div className="w-16 h-16 rounded-full border-4 border-accent/20 border-t-accent animate-spin" />
          <div className="absolute inset-0 flex items-center justify-center text-xl">🤖</div>
        </div>
        <div className="text-center space-y-2 max-w-sm">
          <p className="font-semibold text-foreground text-sm">{copy.loadingModels}</p>
          <Progress value={loadingProgress} className="h-1.5 w-48 mx-auto" />
          <p className="text-xs text-muted-foreground">{loadingProgress}% completed</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-card rounded-2xl border p-4 shadow-md space-y-4 h-full flex flex-col justify-between">
      {/* Video Canvas Container */}
      <div className="relative aspect-video rounded-xl overflow-hidden bg-black border border-muted flex items-center justify-center flex-1 min-h-[340px]">
        {cameraState === 'ready' ? (
          <>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="absolute inset-0 w-full h-full object-cover scale-x-[-1]"
            />
            <canvas
              ref={canvasRef}
              width={640}
              height={480}
              className="absolute inset-0 w-full h-full object-cover scale-x-[-1] pointer-events-none"
            />
            
            {/* Realtime Coaching Badge (Only 1 alert overlay shown at a time) */}
            {isRecording && coachingMessage && (
              <div className={cn(
                "absolute top-4 left-1/2 transform -translate-x-1/2 px-4 py-2 rounded-full font-medium text-xs flex items-center gap-2 shadow-lg backdrop-blur-md transition-all duration-300 z-10 border",
                coachingMessage.includes('Không') || coachingMessage.includes('không') || coachingMessage.includes('not') || coachingMessage.includes('chưa')
                  ? "bg-rose-500/90 text-white border-rose-400/30 animate-pulse"
                  : coachingMessage.includes('Hãy') || coachingMessage.includes('nhìn') || coachingMessage.includes('camera') || coachingMessage.includes('thẳng') || coachingMessage.includes('chậm') || coachingMessage.includes('slower') || coachingMessage.includes('straight')
                  ? "bg-amber-500/90 text-black border-amber-400/30 animate-bounce"
                  : "bg-emerald-500/90 text-white border-emerald-400/30"
              )}>
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>{coachingMessage}</span>
              </div>
            )}



            {/* Premium Bottom Telemetry HUD overlay */}
            <div className="absolute bottom-4 left-4 right-4 grid grid-cols-2 md:grid-cols-4 gap-2 text-[10px] md:text-xs text-white/95 font-mono bg-black/70 backdrop-blur-md px-4 py-2.5 rounded-xl border border-white/10 shadow-lg">
              {/* Expression */}
              <div className="flex items-center gap-2 border-r border-white/10 pr-2">
                <div className={cn(
                  "w-2.5 h-2.5 rounded-full shrink-0",
                  currentEmotion === 'happy' ? "bg-emerald-500 animate-pulse" :
                  currentEmotion === 'surprised' ? "bg-sky-500" :
                  currentEmotion === 'stressed' ? "bg-rose-500 animate-pulse" : "bg-white/40"
                )} />
                <span className="truncate">
                  {currentEmotion === 'happy' ? copy.expressionHappy :
                   currentEmotion === 'surprised' ? copy.expressionSurprised :
                   currentEmotion === 'stressed' ? copy.expressionStressed :
                   copy.expressionNeutral}
                </span>
              </div>

              {/* Hand Gestures */}
              <div className="flex items-center justify-between border-r border-white/10 px-2">
                <span>{copy.gesturesLabel}</span>
                <span className="text-amber-400 font-bold">{handGesturesCount}</span>
              </div>

              {/* Realtime Speech Pace */}
              <div className="flex items-center justify-between border-r border-white/10 px-2">
                <span>{copy.paceLabel}</span>
                <span className={cn(
                  "font-bold",
                  speechWpm > 150 ? "text-rose-400 animate-pulse" : speechWpm > 0 && speechWpm < 85 ? "text-amber-400 animate-pulse" : "text-emerald-400"
                )}>{speechWpm || '—'} WPM</span>
              </div>

              {/* Confidence Indicator */}
              <div className="flex items-center justify-between px-2">
                <span>{copy.confidenceLabel}</span>
                <span className={cn(
                  "font-bold",
                  confidenceScore >= 80 ? "text-emerald-400" : confidenceScore >= 55 ? "text-amber-400" : "text-rose-400"
                )}>{confidenceScore}%</span>
              </div>
            </div>
          </>
        ) : (
          <div className="text-center p-6 space-y-4">
            <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mx-auto">
              <Camera className="w-6 h-6 text-muted-foreground" />
            </div>
            {cameraState === 'initializing' ? (
              <p className="text-sm font-medium text-muted-foreground flex items-center justify-center gap-2">
                <RefreshCw className="w-4 h-4 animate-spin text-accent" />
                {copy.initializing}
              </p>
            ) : cameraState === 'error' ? (
              <div className="space-y-2">
                <p className="text-sm font-medium text-destructive">{copy.error}</p>
                <p className="text-xs text-muted-foreground max-w-xs">{errorMessage}</p>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Camera chưa bật</p>
            )}
          </div>
        )}
      </div>

      {/* Controller Buttons */}
      <div className="flex items-center justify-between border-t pt-3">
        <Button
          variant={cameraState === 'ready' ? 'outline' : 'accent'}
          size="sm"
          onClick={cameraState === 'ready' ? stopCamera : startCamera}
          disabled={isRecording}
          className="w-full sm:w-auto"
        >
          {cameraState === 'ready' ? (
            <>
              <VideoOff className="w-4 h-4 mr-2" />
              {copy.stopCamera}
            </>
          ) : (
            <>
              <Camera className="w-4 h-4 mr-2" />
              {copy.startCamera}
            </>
          )}
        </Button>
      </div>
    </div>
  );
};
