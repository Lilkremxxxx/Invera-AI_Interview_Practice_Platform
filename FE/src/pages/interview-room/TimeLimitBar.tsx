import { AlertCircle, ChevronRight, Sparkles } from 'lucide-react';

import { Button } from '@/components/ui/button';
import type { RoomLanguage } from './copy';

interface TimeLimitBarProps {
  roomLanguage: RoomLanguage;
  hasNextQuestion: boolean;
  onNext: () => void;
}

export const TimeLimitBar = ({ roomLanguage, hasNextQuestion, onNext }: TimeLimitBarProps) => (
  <div className="fixed bottom-0 left-0 right-0 z-40 bg-card/95 backdrop-blur border-t p-4 flex items-center justify-between shadow-[0_-8px_30px_rgb(0,0,0,0.12)] animate-in slide-in-from-bottom duration-300">
    <div className="flex items-center gap-3">
      <div className="w-8 h-8 rounded-full bg-destructive/10 flex items-center justify-center text-destructive">
        <AlertCircle className="w-5 h-5" />
      </div>
      <div>
        <p className="text-sm font-semibold text-foreground">
          {roomLanguage === 'vi' ? 'Đã hết thời gian (5 phút)' : 'Time limit exceeded (5m)'}
        </p>
        <p className="text-xs text-muted-foreground">
          {roomLanguage === 'vi' 
            ? 'Câu trả lời của bạn đã được lưu tự động. Vui lòng chuyển sang câu tiếp theo.'
            : 'Your answer has been auto-submitted. Please proceed to the next question.'}
        </p>
      </div>
    </div>
    <Button
      variant="accent"
      size="default"
      onClick={onNext}
      className="flex items-center gap-2 px-6 shadow-md hover:shadow-lg transition-all font-semibold"
    >
      {hasNextQuestion ? (
        <>
          <span>{roomLanguage === 'vi' ? 'Câu tiếp theo' : 'Next question'}</span>
          <ChevronRight className="w-4 h-4" />
        </>
      ) : (
        <>
          <span>{roomLanguage === 'vi' ? 'Hoàn thành phiên' : 'Finish session'}</span>
          <Sparkles className="w-4 h-4" />
        </>
      )}
    </Button>
  </div>
);
