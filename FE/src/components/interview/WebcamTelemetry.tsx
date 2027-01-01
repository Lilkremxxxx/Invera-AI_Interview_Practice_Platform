import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { Camera, VideoOff } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { CameraPlaceholder } from './telemetry/CameraPlaceholder';
import { CoachingBadge } from './telemetry/CoachingBadge';
import { CompactPreview } from './telemetry/CompactPreview';
import { getTelemetryCopy } from './telemetry/copy';
import { ModelLoadingCard } from './telemetry/ModelLoadingCard';
import { summarizeTelemetry } from './telemetry/summary';
import { TelemetryHud } from './telemetry/TelemetryHud';
import type { CameraStatus, TelemetryData, TelemetryLanguage } from './telemetry/types';
import { useLiveCoaching } from './telemetry/use-live-coaching';
import { useMediaPipeModels } from './telemetry/use-mediapipe-models';
import { useSpeechDelivery } from './telemetry/use-speech-delivery';
import { useTrackingLoop } from './telemetry/use-tracking-loop';
import { useWebcamRecorder } from './telemetry/use-webcam-recorder';
import { type CameraState, useWebcamStream } from './telemetry/use-webcam-stream';

export type { TelemetryData };

interface WebcamTelemetryProps {
  isRecording: boolean;
  onRecordingStart: (stream: MediaStream) => void;
  /** `isUnmeasured`: no frame was analysed, so the camera numbers in the telemetry are only defaults. */
  onRecordingStop: (audioBlob: Blob, telemetry: TelemetryData, isUnmeasured?: boolean) => void;
  onRecordingChunk?: (chunk: Blob) => void;
  language: TelemetryLanguage;
  onCameraReady?: (stream: MediaStream) => void;
  onCameraClose?: () => void;
  answerText?: string; // added to track full text for filler words and speed
  /** Only the picture, one framing hint and the camera switch. The caller shows the status and turns the camera on. */
  compact?: boolean;
  /** Language of the texts when it differs from the spoken one. */
  uiLanguage?: TelemetryLanguage;
  onStatusChange?: (status: CameraStatus, startCamera: () => void) => void;
}

const cameraStatusOf = (state: CameraState, isBlocked: boolean): CameraStatus => {
  if (state === 'error') return isBlocked ? 'blocked' : 'failed';
  return state === 'initializing' ? 'opening' : state === 'idle' ? 'off' : state;
};

export const WebcamTelemetry: React.FC<WebcamTelemetryProps> = ({
  isRecording,
  onRecordingStart,
  onRecordingStop,
  onRecordingChunk,
  language,
  onCameraReady,
  onCameraClose,
  answerText,
  compact = false,
  uiLanguage = language,
  onStatusChange,
}) => {
  const copy = getTelemetryCopy(uiLanguage);

  const models = useMediaPipeModels();
  const isLoadingModels = !models.isModelsLoaded && !models.loadFailed && !models.isSlow;
  // Models that arrive during a recording wait for the next one: an answer is analysed from its start or not at all.
  const canAnalyseRef = useRef(false);
  if (!isRecording) canAnalyseRef.current = models.isModelsLoaded;
  const camera = useWebcamStream({
    autoStart: !isLoadingModels,
    onRelease: () => tracking.releasePreview(),
    onCameraReady,
    onCameraClose,
  });
  const speech = useSpeechDelivery({ isRecording, answerText, language });
  const tracking = useTrackingLoop({
    isRecording,
    cameraState: camera.cameraState,
    cameraStateRef: camera.cameraStateRef,
    mediaStreamRef: camera.mediaStreamRef,
    faceLandmarkerRef: models.faceLandmarkerRef,
    poseLandmarkerRef: models.poseLandmarkerRef,
    canAnalyseRef,
  });
  const { signals, startTracking, stopTracking } = tracking;
  const analysisUnavailable = models.loadFailed || tracking.hasFailed || (models.isSlow && !canAnalyseRef.current);
  const { speechWpm, fillerCount } = speech;
  const coaching = useLiveCoaching({
    isRecording,
    language: uiLanguage,
    answerText,
    framingState: signals.framingState,
    eyeContactOk: signals.eyeContactOk,
    postureOk: signals.postureOk,
    smileDetected: signals.smileDetected,
    speechWpm,
    fillerCount,
    recordingSecondsRef: speech.recordingSecondsRef,
  });
  const { startRecorder, stopRecorder } = useWebcamRecorder(camera.mediaStreamRef);

  const startRecording = () => {
    if (!camera.mediaStreamRef.current) return;
    tracking.resetTracking();
    coaching.setConfidenceScore(100);
    startRecorder({
      onChunk: onRecordingChunk,
      onStop: (audioBlob) => onRecordingStop(audioBlob, summarizeTelemetry(
        tracking.telemetryHistory.current,
        speech.statsRef.current,
        tracking.handGesturesCountRef.current,
        speech.getRecordingDurationSec(),
      ), !tracking.telemetryHistory.current.length),
    });
    onRecordingStart(camera.mediaStreamRef.current);
  };

  // Must stay after the coaching hook: its effect sets the confidence score that startRecording resets to 100.
  useEffect(() => {
    if (isRecording) {
      startRecording();
      startTracking();
    } else {
      stopRecorder();
      stopTracking();
    }
  }, [isRecording, startTracking, stopTracking]);

  const status = isLoadingModels ? 'loading' : cameraStatusOf(camera.cameraState, camera.isBlocked);
  // Before paint, so that the room never shows "ready" for a camera that is still loading.
  useLayoutEffect(() => {
    onStatusChange?.(status, camera.startCamera);
  }, [status]);

  if (compact) {
    const nothingToCorrect = signals.framingState === 'ok' && signals.eyeContactOk && signals.postureOk;
    return (
      <CompactPreview
        copy={copy}
        status={status}
        videoRef={tracking.videoRef}
        canvasRef={tracking.canvasRef}
        hint={analysisUnavailable || nothingToCorrect ? '' : coaching.coachingMessage}
        analysisUnavailable={analysisUnavailable}
        isRecording={isRecording}
        onStop={camera.stopCamera}
      />
    );
  }

  if (isLoadingModels) {
    return <ModelLoadingCard label={copy.loadingModels} progress={models.loadingProgress} />;
  }

  return (
    <div className="bg-card rounded-2xl border p-4 shadow-md space-y-4 h-full flex flex-col justify-between">
      {/* Video Canvas Container */}
      <div className="relative aspect-video rounded-xl overflow-hidden bg-black border border-muted flex items-center justify-center flex-1 min-h-[340px]">
        {camera.cameraState === 'ready' ? (
          <>
            <video
              ref={tracking.videoRef}
              autoPlay
              playsInline
              muted
              className="absolute inset-0 w-full h-full object-cover scale-x-[-1]"
            />
            <canvas
              ref={tracking.canvasRef}
              width={640}
              height={480}
              className="absolute inset-0 w-full h-full object-cover scale-x-[-1] pointer-events-none"
            />

            {/* Realtime Coaching Badge (Only 1 alert overlay shown at a time) */}
            {!analysisUnavailable && isRecording && coaching.coachingMessage && <CoachingBadge message={coaching.coachingMessage} />}

            {!analysisUnavailable && (
              <TelemetryHud
                copy={copy}
                currentEmotion={signals.currentEmotion}
                handGesturesCount={signals.handGesturesCount}
                speechWpm={speechWpm}
                confidenceScore={coaching.confidenceScore}
              />
            )}
          </>
        ) : (
          <CameraPlaceholder copy={copy} cameraState={camera.cameraState} errorMessage={camera.errorMessage} />
        )}
      </div>

      {analysisUnavailable && (
        <p role="status" className="text-sm text-muted-foreground">{copy.analysisUnavailable}</p>
      )}

      {/* Controller Buttons */}
      <div className="flex items-center justify-between border-t pt-3">
        <Button
          variant={camera.cameraState === 'ready' ? 'outline' : 'accent'}
          size="sm"
          onClick={camera.cameraState === 'ready' ? camera.stopCamera : camera.startCamera}
          disabled={isRecording}
          className="w-full sm:w-auto"
        >
          {camera.cameraState === 'ready' ? (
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
