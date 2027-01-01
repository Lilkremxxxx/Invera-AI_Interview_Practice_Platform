import { Clock, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import type { SessionDetail } from '@/lib/api';
import { cn } from '@/lib/utils';
import { formatCountdown, getLevelLabel, getRoleLabel, type RoomCopy } from './copy';

interface RoomTopBarProps {
  copy: RoomCopy;
  session: SessionDetail;
  currentQuestion: number;
  totalQuestions: number;
  remainingSeconds: number | null;
  onEnd: () => void;
}

export const RoomTopBar = ({
  copy, session, currentQuestion, totalQuestions, remainingSeconds, onEnd,
}: RoomTopBarProps) => {
  const progress = totalQuestions > 0 ? ((currentQuestion + 1) / totalQuestions) * 100 : 0;

  return (
    <div className="fixed top-0 left-0 right-0 z-50 bg-card border-b px-6 lg:px-12 py-3">
      <div className="w-full flex items-center justify-between">
        <div className="flex items-center gap-4">
          <span className="text-sm font-medium text-accent">
            {copy.questionLabel} {currentQuestion + 1} / {totalQuestions}
          </span>
          <div className="w-32 hidden sm:block">
            <Progress value={progress} className="h-2" />
          </div>
          <span className="text-xs text-muted-foreground hidden sm:inline capitalize">
            {getRoleLabel(session)} • {getLevelLabel(session)}
          </span>
        </div>

        <div className="flex items-center gap-4">
          {remainingSeconds !== null && (
            <div className={cn(
              "hidden sm:flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium",
              remainingSeconds <= 60
                ? "border-destructive/30 bg-destructive/10 text-destructive"
                : "border-info/20 bg-info/10 text-info"
            )}>
              <Clock className="w-4 h-4" />
              <span>{copy.timeLeft} {formatCountdown(remainingSeconds)}</span>
            </div>
          )}
          <Button variant="destructive" size="sm" onClick={onEnd}>
            <X className="w-4 h-4" />
            <span className="hidden sm:inline">{copy.end}</span>
          </Button>
        </div>
      </div>
    </div>
  );
};
