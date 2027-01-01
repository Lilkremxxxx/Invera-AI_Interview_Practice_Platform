import { cn } from '@/lib/utils';
import type { TelemetryCopy } from './copy';
import type { Emotion } from './types';

interface TelemetryHudProps {
  copy: TelemetryCopy;
  currentEmotion: Emotion;
  handGesturesCount: number;
  speechWpm: number;
  confidenceScore: number;
}

export const TelemetryHud = ({
  copy, currentEmotion, handGesturesCount, speechWpm, confidenceScore,
}: TelemetryHudProps) => (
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
);
