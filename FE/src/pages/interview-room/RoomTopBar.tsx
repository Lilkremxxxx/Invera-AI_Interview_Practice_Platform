import { Clock } from 'lucide-react';

import { Button } from '@/components/ui/button';
import type { SessionDetail } from '@/lib/api';
import { cn } from '@/lib/utils';
import { formatCountdown, getLevelLabel, getRoleLabel, type RoomCopy } from './copy';

interface RoomTopBarProps {
  copy: RoomCopy;
  session: SessionDetail;
  currentQuestion: number;
  totalQuestions: number;
  remainingSeconds: number | null;
  isLastMinute: boolean;
  onEnd: () => void;
}

export const RoomTopBar = ({
  copy, session, currentQuestion, totalQuestions, remainingSeconds, isLastMinute, onEnd,
}: RoomTopBarProps) => (
  <header className="sticky top-0 z-40 border-b border-border bg-card">
    <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
      <p className="flex items-baseline gap-4 text-sm">
        <span className="whitespace-nowrap font-semibold tabular-nums text-foreground">
          {copy.questionLabel} {currentQuestion + 1} / {totalQuestions}
        </span>
        <span className="hidden text-muted-foreground md:inline">
          {getRoleLabel(session)} • {getLevelLabel(session)}
        </span>
      </p>

      <div className="flex items-center gap-3">
        {remainingSeconds !== null && (
          // A timer is not a live region; the stage announces the last minute once.
          <p
            role="timer"
            className={cn(
              'flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-sm font-medium tabular-nums',
              isLastMinute ? 'bg-red-100 text-red-800' : 'bg-secondary text-secondary-foreground',
            )}
          >
            <Clock className="h-4 w-4" aria-hidden />
            <span>{copy.timeLeft} {formatCountdown(remainingSeconds)}</span>
          </p>
        )}
        <Button variant="outline" className="h-11 hover:text-foreground" onClick={onEnd}>{copy.end}</Button>
      </div>
    </div>
  </header>
);
