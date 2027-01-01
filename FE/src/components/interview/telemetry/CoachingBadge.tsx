import { Sparkles } from 'lucide-react';

import { cn } from '@/lib/utils';

/** One hint over the video. The colour depends on words in the message, see coachingMessageFor. */
export const CoachingBadge = ({ message }: { message: string }) => (
  <div className={cn(
    "absolute top-4 left-1/2 transform -translate-x-1/2 px-4 py-2 rounded-full font-medium text-xs flex items-center gap-2 shadow-lg backdrop-blur-md transition-all duration-300 z-10 border",
    message.includes('Không') || message.includes('không') || message.includes('not') || message.includes('chưa')
      ? "bg-rose-500/90 text-white border-rose-400/30 animate-pulse"
      : message.includes('Hãy') || message.includes('nhìn') || message.includes('camera') || message.includes('thẳng') || message.includes('chậm') || message.includes('slower') || message.includes('straight')
      ? "bg-amber-500/90 text-black border-amber-400/30 animate-bounce"
      : "bg-emerald-500/90 text-white border-emerald-400/30"
  )}>
    <Sparkles className="w-3.5 h-3.5 shrink-0" />
    <span>{message}</span>
  </div>
);
