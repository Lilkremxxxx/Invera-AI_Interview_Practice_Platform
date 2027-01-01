import { Camera, RefreshCw } from 'lucide-react';

import type { TelemetryCopy } from './copy';
import type { CameraState } from './use-webcam-stream';

interface CameraPlaceholderProps {
  copy: TelemetryCopy;
  cameraState: CameraState;
  errorMessage: string;
}

/** Shown in place of the video while the camera is not ready. */
export const CameraPlaceholder = ({ copy, cameraState, errorMessage }: CameraPlaceholderProps) => (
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
      <p className="text-sm text-muted-foreground">{copy.cameraOff}</p>
    )}
  </div>
);
