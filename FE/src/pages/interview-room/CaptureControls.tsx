import { Loader2, Mic, MicOff, Video, VideoOff } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatCountdown, type RoomCopy, type RoomLanguage } from './copy';

interface CaptureControlsProps {
  copy: RoomCopy;
  mode: string;
  roomLanguage: RoomLanguage;
  sessionLanguage: RoomLanguage;
  isRecording: boolean;
  isTranscribing: boolean;
  isTimeUp: boolean;
  recordingSecondsLeft: number;
  onStart: () => void;
  onStop: () => void;
}

export const CaptureControls = ({
  copy, mode, roomLanguage, sessionLanguage, isRecording, isTranscribing, isTimeUp, recordingSecondsLeft, onStart, onStop,
}: CaptureControlsProps) => (
  <div className="bg-card rounded-2xl border p-5 sm:p-6 md:p-8 space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h4 className="font-semibold text-foreground">
        {mode === 'camera'
          ? (roomLanguage === 'vi' ? 'Điều khiển camera' : 'Camera controls')
          : (roomLanguage === 'vi' ? 'Điều khiển ghi hình' : 'Camera controls')}
      </h4>
      <Badge variant="secondary" className="rounded-full px-3 py-1">
        {mode === 'camera'
          ? (roomLanguage === 'vi' ? 'Camera' : 'Camera')
          : (roomLanguage === 'vi' ? 'Camera' : 'Camera')}
      </Badge>
    </div>

    <div className="flex flex-wrap items-center gap-2">
      <div className="inline-flex items-center gap-2 rounded-md border border-input bg-background px-3 py-1.5 text-xs text-muted-foreground">
        <span className="font-medium text-foreground">{copy.sessionLanguage}</span>
        <span>{sessionLanguage === 'vi' ? copy.vietnameseLang : copy.englishLang}</span>
      </div>

      <Button
        variant={isRecording ? 'destructive' : 'outline'}
        size="sm"
        onClick={isRecording ? onStop : onStart}
        disabled={isTimeUp || isTranscribing}
        className="flex-1 sm:flex-none"
      >
        {isRecording ? (
          mode === 'camera' ? <VideoOff className="w-4 h-4" /> : <MicOff className="w-4 h-4" />
        ) : (
          mode === 'camera' ? <Video className="w-4 h-4" /> : <Mic className="w-4 h-4" />
        )}
        {isRecording
          ? copy.stop
          : mode === 'camera'
            ? (roomLanguage === 'vi' ? 'Ghi hình' : 'Record')
            : copy.record}
      </Button>
    </div>

    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-accent/20 bg-accent/5 px-3 py-2 text-sm">
      <Badge variant="secondary" className="rounded-full border border-accent/20 bg-background/80 px-3 py-1 text-foreground">
        {isTranscribing ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          mode === 'camera' ? <Video className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />
        )}
        {isRecording
          ? (mode === 'camera' ? (roomLanguage === 'vi' ? 'Đang ghi hình...' : 'Recording...') : copy.recording)
          : isTranscribing ? copy.transcribing : copy.notRecording}
      </Badge>
      <span className="text-muted-foreground">
        {isRecording
          ? `${copy.recordingLimit} ${formatCountdown(recordingSecondsLeft)}`
          : isTranscribing ? copy.takeSeconds : `${copy.recordingMax} ${formatCountdown(recordingSecondsLeft)}`}
      </span>
    </div>
  </div>
);
