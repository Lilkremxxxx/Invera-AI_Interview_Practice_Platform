import { roleLabelMap } from '@/lib/mock-data';
import type { SessionDetail } from '@/lib/api';

export type RoomLanguage = 'vi' | 'en';

export const getRoomCopy = (language: RoomLanguage) => ({
  sessionNotFound: language === 'vi' ? 'Session không tìm thấy' : 'Session not found',
  sessionNotFoundBody: language === 'vi'
    ? 'Session này không còn tồn tại hoặc bạn không có quyền truy cập.'
    : 'This session no longer exists or you do not have permission to access it.',
  sessionList: language === 'vi' ? 'Danh sách sessions' : 'Sessions list',
  newSession: language === 'vi' ? 'Tạo session mới' : 'Create a new session',
  submitError: language === 'vi' ? 'Lỗi nộp bài' : 'Unable to submit answer',
  uploadRetrying: language === 'vi' ? 'chưa gửi được câu trả lời' : 'answer not sent yet',
  uploadRetryingBody: language === 'vi'
    ? 'Đang tự động gửi lại. Vui lòng giữ trang này mở.'
    : 'Sending it again automatically. Please keep this page open.',
  uploadFailed: language === 'vi' ? 'câu trả lời chưa được lưu' : 'answer not saved',
  retry: language === 'vi' ? 'Vui lòng thử lại.' : 'Please try again.',
  completeError: language === 'vi' ? 'Không thể hoàn thành session.' : 'Unable to complete the session.',
  questionLabel: language === 'vi' ? 'Câu' : 'Question',
  end: language === 'vi' ? 'Kết thúc' : 'End',
  confirmEndTitle: language === 'vi' ? 'Kết thúc session?' : 'End this session?',
  confirmEnd: language === 'vi'
    ? 'Bạn có chắc muốn kết thúc session này? Những câu chưa làm sẽ không thể tiếp tục.'
    : 'Are you sure you want to end this session? Any unanswered questions will stay incomplete.',
  cancel: language === 'vi' ? 'Hủy' : 'Cancel',
  confirm: language === 'vi' ? 'Xác nhận kết thúc' : 'End session',
  stop: language === 'vi' ? 'Dừng' : 'Stop',
  record: language === 'vi' ? 'Ghi âm' : 'Record',
  recording: language === 'vi' ? 'Đang ghi âm...' : 'Recording...',
  notRecording: language === 'vi' ? 'Chưa ghi' : 'Not recording',
  recordingMax: language === 'vi' ? 'Tối đa' : 'Up to',
  recordingLimit: language === 'vi' ? 'Tự dừng sau' : 'Auto-stop in',
  recordingLimitReached: language === 'vi' ? 'Đã chạm giới hạn ghi âm, đang chuyển sang văn bản.' : 'Recording limit reached, transcribing now.',
  transcribing: language === 'vi' ? 'Đang chuyển giọng nói thành văn bản...' : 'Transcribing your recording...',
  sttUnavailable: language === 'vi' ? 'Trình duyệt này không hỗ trợ ghi âm.' : 'This browser does not support audio recording.',
  sttPermissionDenied: language === 'vi' ? 'Không thể truy cập microphone.' : 'Unable to access the microphone.',
  sessionLanguage: language === 'vi' ? 'Ngôn ngữ phiên' : 'Session language',
  vietnameseLang: language === 'vi' ? 'Tiếng Việt' : 'Vietnamese',
  englishLang: language === 'vi' ? 'Tiếng Anh' : 'English',
  takeSeconds: language === 'vi' ? 'Thường mất khoảng 15-30 giây' : 'Usually takes about 15-30 seconds',
  timeLeft: language === 'vi' ? 'Còn lại' : 'Time left',
});

export type RoomCopy = ReturnType<typeof getRoomCopy>;

const levelLabels: Record<string, { vi: string; en: string }> = {
  intern: { vi: 'Intern', en: 'Intern' },
  fresher: { vi: 'Fresher', en: 'Fresher' },
  junior: { vi: 'Junior', en: 'Junior' },
  mid: { vi: 'Mid-level', en: 'Mid-level' },
  senior: { vi: 'Senior', en: 'Senior' },
};

export const getRoleLabel = (session: SessionDetail) => roleLabelMap[session.role]?.en || session.role;
export const getLevelLabel = (session: SessionDetail) => levelLabels[session.level]?.en || session.level;

export const formatCountdown = (seconds: number) => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};
