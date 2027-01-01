import { Lightbulb, Mic, Sparkles } from 'lucide-react';

import type { RoomLanguage } from './copy';

export const BackgroundNotice = ({ roomLanguage }: { roomLanguage: RoomLanguage }) => (
  <div className="bg-info/10 border border-info/20 rounded-xl p-4 flex gap-3">
    <Lightbulb className="w-5 h-5 text-info flex-shrink-0 mt-0.5" />
    <div>
      <p className="text-sm font-medium text-foreground mb-1">
        {roomLanguage === 'vi' ? 'Phản hồi nền' : 'Background processing'}
      </p>
      <p className="text-xs text-muted-foreground">
        {roomLanguage === 'vi'
          ? 'Khi bạn dừng trả lời, hệ thống sẽ tự chuyển sang câu tiếp theo và tiếp tục chấm điểm ở nền.'
          : 'When you stop speaking, the app automatically advances and continues scoring in the background.'}
      </p>
    </div>
  </div>
);

/** Takes the webcam's place when the session has no camera. */
export const MicrophonePanel = ({ roomLanguage }: { roomLanguage: RoomLanguage }) => (
  <div className="bg-card rounded-2xl border p-6 sm:p-8 flex flex-col items-center justify-center space-y-4 shadow-sm min-h-[320px] sm:min-h-[380px] h-full text-center">
    <div className="w-16 h-16 rounded-full bg-accent/15 flex items-center justify-center animate-pulse">
      <Mic className="w-8 h-8 text-accent" />
    </div>
    <h4 className="font-semibold text-foreground">
      {roomLanguage === 'vi' ? 'Chế độ micro' : 'Microphone mode'}
    </h4>
    <p className="text-sm text-muted-foreground max-w-md">
      {roomLanguage === 'vi'
        ? 'Nhấn nút ghi âm, trả lời xong thì dừng. Câu tiếp theo sẽ mở tự động ngay lập tức.'
        : 'Press record, answer the question, then stop. The next question opens immediately.'}
    </p>
  </div>
);

export const CompletingNotice = ({ roomLanguage }: { roomLanguage: RoomLanguage }) => (
  <div className="bg-card rounded-2xl border p-8 text-center">
    <div className="w-16 h-16 rounded-2xl gradient-accent flex items-center justify-center mx-auto mb-4 animate-pulse">
      <Sparkles className="w-8 h-8 text-accent-foreground" />
    </div>
    <h4 className="font-semibold text-foreground mb-2">
      {roomLanguage === 'vi' ? 'Đang hoàn thành session...' : 'Completing the session...'}
    </h4>
    <p className="text-sm text-muted-foreground">
      {roomLanguage === 'vi'
        ? 'Các câu trả lời vẫn đang được xử lý ở nền.'
        : 'Your answers are still being processed in the background.'}
    </p>
  </div>
);
