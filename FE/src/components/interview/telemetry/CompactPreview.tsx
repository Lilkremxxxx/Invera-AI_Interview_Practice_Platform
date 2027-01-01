import type { RefObject } from 'react';
import { Camera, VideoOff } from 'lucide-react';

import { Button } from '@/components/ui/button';
import type { TelemetryCopy } from './copy';
import type { CameraStatus } from './types';

interface CompactPreviewProps {
  copy: TelemetryCopy;
  status: CameraStatus;
  videoRef: RefObject<HTMLVideoElement>;
  canvasRef: RefObject<HTMLCanvasElement>;
  /** One thing to correct, or nothing. */
  hint: string;
  analysisUnavailable: boolean;
  isRecording: boolean;
  onStop: () => void;
}

/** The camera on the interview room's dark stage. The room itself explains why there is no picture and how to get one. */
export const CompactPreview = ({
  copy, status, videoRef, canvasRef, hint, analysisUnavailable, isRecording, onStop,
}: CompactPreviewProps) => (
  <div>
    <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl border border-sidebar-border bg-sidebar-accent">
      {status === 'ready' ? (
        <>
          <video ref={videoRef} autoPlay playsInline muted aria-label={copy.preview} className="absolute inset-0 h-full w-full scale-x-[-1] object-cover" />
          <canvas ref={canvasRef} width={640} height={480} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full scale-x-[-1] object-cover" />
          {hint && (
            <p className="absolute inset-x-2 bottom-2 rounded-lg bg-black/75 px-3 py-1.5 text-center text-sm text-white">{hint}</p>
          )}
        </>
      ) : status === 'loading' || status === 'opening' ? (
        <Camera className="h-8 w-8" aria-hidden />
      ) : (
        <VideoOff className="h-8 w-8" aria-hidden />
      )}
    </div>
    {analysisUnavailable && status === 'ready' && <p role="status" className="mt-2 text-sm">{copy.analysisUnavailable}</p>}
    {status === 'ready' && (
      <Button
        variant="ghost"
        className="mt-1 h-11 w-full hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:bg-sidebar-accent focus-visible:text-sidebar-foreground"
        onClick={onStop}
        disabled={isRecording}
      >
        <VideoOff aria-hidden />
        {copy.stopCamera}
      </Button>
    )}
  </div>
);
