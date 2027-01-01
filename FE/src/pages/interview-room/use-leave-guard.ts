import { useEffect } from 'react';

import type { useToast } from '@/hooks/use-toast';
import type { RoomLanguage } from './copy';

export type ToastFn = ReturnType<typeof useToast>['toast'];

/** Force user to end the session, block browser back button & page unload */
export function useLeaveGuard(language: RoomLanguage, toast: ToastFn) {
  useEffect(() => {
    window.history.pushState(null, '', window.location.href);

    const handlePopState = () => {
      window.history.pushState(null, '', window.location.href);
      toast({
        title: language === 'vi' ? 'Bắt buộc kết thúc phiên' : 'Session must be ended',
        description: language === 'vi'
          ? 'Bạn không thể quay lại. Vui lòng hoàn thành phỏng vấn hoặc bấm nút Kết thúc.'
          : 'You cannot go back. Please complete the interview or click End.',
        variant: 'destructive',
      });
    };

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
      return '';
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [language, toast]);
}
