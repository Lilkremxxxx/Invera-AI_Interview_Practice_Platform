import { roleLabelMap } from '@/lib/mock-data';
import type { SessionDetail } from '@/lib/api';
import type { RoomPhase } from './room-state';

export type RoomLanguage = 'vi' | 'en';

interface StatusText {
  title: string;
  body?: string;
  steps?: string[];
}

interface StatusContext {
  mode: string;
  isLast: boolean;
}

export const getRoomCopy = (language: RoomLanguage) => {
  const vi = language === 'vi';
  const record = vi ? 'Ghi âm' : 'Record';
  const startCamera = vi ? 'Bật camera' : 'Turn on camera';

  return {
    loading: vi ? 'Đang chuẩn bị câu hỏi' : 'Preparing your questions',
    loadErrorTitle: vi ? 'Chưa tải được buổi phỏng vấn' : 'The interview did not load',
    loadErrorBody: vi ? 'Kiểm tra kết nối mạng rồi thử lại.' : 'Check your connection and try again.',
    tryAgain: vi ? 'Thử lại' : 'Try again',
    sessionNotFound: vi ? 'Không tìm thấy buổi phỏng vấn này' : 'Session not found',
    sessionNotFoundBody: vi
      ? 'Buổi này không còn tồn tại hoặc thuộc về tài khoản khác.'
      : 'It no longer exists, or it belongs to another account.',
    sessionList: vi ? 'Về danh sách session' : 'Back to sessions',
    newSession: vi ? 'Tạo session mới' : 'Create a new session',

    questionLabel: vi ? 'Câu' : 'Question',
    timeLeft: vi ? 'Còn lại' : 'Time left',
    lastMinute: vi ? 'Còn dưới 1 phút cho câu này.' : 'Less than 1 minute left for this question.',
    end: vi ? 'Kết thúc' : 'End',
    confirmEndTitle: vi ? 'Kết thúc buổi phỏng vấn?' : 'End this interview?',
    confirmEnd: vi
      ? 'Các câu đã gửi vẫn được giữ. Bạn sẽ không trả lời tiếp được những câu còn lại.'
      : 'Answers you have already sent are kept. You will not be able to answer the remaining questions.',
    confirmEndRecording: vi
      ? 'Bạn đang ghi âm. Phần đã ghi được gửi đi trước khi buổi phỏng vấn kết thúc, vui lòng giữ trang này mở.'
      : 'You are still recording. What you have said so far is sent before the session ends, so please keep this page open.',
    cancel: vi ? 'Ở lại' : 'Stay',
    confirm: vi ? 'Kết thúc phỏng vấn' : 'End session',

    record,
    stop: vi ? 'Dừng' : 'Stop',
    startCamera,
    listenToQuestion: vi ? 'Nghe câu hỏi' : 'Listen to the question',
    stopReading: vi ? 'Dừng đọc' : 'Stop reading',
    cannotRead: vi ? 'Trình duyệt này không đọc thành tiếng được câu hỏi này.' : 'This question cannot be read aloud in this browser.',
    nextQuestion: vi ? 'Câu tiếp theo' : 'Next question',
    finish: vi ? 'Hoàn thành phỏng vấn' : 'Finish session',
    recordingMax: vi ? 'Tối đa' : 'Up to',
    recordingLimit: vi ? 'Tự dừng sau' : 'Auto-stop in',
    recordingEnding: vi ? 'Bản ghi sắp tự dừng.' : 'The recording is about to stop by itself.',
    recordingLimitReached: vi ? 'Đã đủ 2 phút, bản ghi tự dừng.' : 'The recording stopped after 2 minutes.',
    answerBeingSent: vi ? 'Câu trả lời đang được gửi.' : 'Your answer is being sent.',
    interviewer: vi ? 'Người phỏng vấn AI' : 'AI interviewer',
    cameraFirst: vi ? 'Vui lòng bật camera trước khi ghi âm.' : 'Please turn on your camera before recording.',
    cameraNote: vi
      ? 'Chỉ giọng nói được ghi lại. Hình từ camera không được gửi đi, chỉ gửi các số đo như ánh mắt và tư thế.'
      : 'Only your voice is recorded. The picture is never sent, only measurements such as eye contact and posture.',

    submitError: vi ? 'Lỗi nộp bài' : 'Unable to submit answer',
    completeError: vi ? 'Không thể hoàn thành session.' : 'Unable to complete the session.',
    retry: vi ? 'Vui lòng thử lại.' : 'Please try again.',
    speechLoading: vi
      ? 'Đang tải bộ nhận dạng giọng nói về máy, chỉ tải một lần. Bạn cứ trả lời bình thường.'
      : 'Downloading speech recognition to this device, once only. You can answer as usual.',
    speechReady: vi
      ? 'Giọng nói được chuyển thành chữ ngay trên máy này. Bản ghi âm chỉ được gửi đi khi máy không nghe ra.'
      : 'Your speech is turned into text on this device. The recording is sent only when this device cannot make out the words.',
    speechOff: vi
      ? 'Máy này không chạy được nhận dạng giọng nói, nên bản ghi âm được gửi tới máy chủ để chuyển thành chữ.'
      : 'This device cannot run speech recognition, so the recording is sent to the server to be turned into text.',
    uploadSending: vi ? 'đang xử lý và gửi câu trả lời' : 'processing and sending your answer',
    uploadRetrying: vi ? 'chưa gửi được câu trả lời' : 'answer not sent yet',
    uploadRetryingBody: vi
      ? 'Đang tự động gửi lại. Vui lòng giữ trang này mở.'
      : 'Sending it again automatically. Please keep this page open.',
    uploadFailed: vi ? 'câu trả lời chưa được lưu' : 'answer not saved',

    /** What the status line says in each phase. */
    status: (phase: RoomPhase, { mode, isLast }: StatusContext): StatusText => {
      const camera = mode === 'camera';
      const device = camera ? (vi ? 'camera hoặc micro' : 'camera or microphone') : (vi ? 'micro' : 'microphone');
      switch (phase) {
        case 'ready':
          return {
            title: vi ? 'Chưa ghi' : 'Not recording',
            body: isLast
              ? (vi ? 'Đây là câu cuối. Khi bạn bấm dừng, buổi phỏng vấn kết thúc.' : 'This is the last question. When you stop, the interview ends.')
              : (vi ? `Bấm ${record} rồi trả lời thành tiếng. Khi bạn dừng, câu tiếp theo mở ra ngay.` : `Press ${record} and answer out loud. When you stop, the next question opens right away.`),
          };
        case 'recording':
          return { title: vi ? 'Đang ghi câu trả lời' : 'Recording your answer', body: vi ? 'Nói xong thì bấm Dừng.' : 'Press Stop when you are done.' };
        case 'timeUp':
          return {
            title: vi ? 'Đã hết thời gian (5 phút)' : 'Time is up (5 minutes)',
            body: vi ? 'Chưa có câu trả lời nào được ghi trước khi hết giờ.' : 'No answer was recorded before the time ran out.',
          };
        case 'loading':
          return {
            title: vi ? 'Đang chuẩn bị camera' : 'Getting the camera ready',
            body: vi ? 'Đang tải phần phân tích hình ảnh. Lần đầu có thể lâu hơn.' : 'Loading the camera analysis. The first time can take longer.',
          };
        case 'opening':
          return {
            title: camera ? (vi ? 'Đang mở camera và micro' : 'Opening the camera and microphone') : (vi ? 'Đang mở micro' : 'Opening the microphone'),
            body: vi ? 'Nếu trình duyệt hỏi quyền, hãy chọn Cho phép.' : 'If your browser asks for permission, choose Allow.',
          };
        case 'off':
          return { title: vi ? 'Camera đang tắt' : 'The camera is off', body: vi ? 'Bật camera để ghi câu trả lời.' : 'Turn it on to record your answer.' };
        case 'blocked':
          return {
            title: vi ? `Trình duyệt đang chặn ${device}` : `Your browser is blocking the ${device}`,
            steps: [
              vi ? 'Bấm biểu tượng ở cạnh ô địa chỉ của trình duyệt.' : 'Click the icon next to the browser address bar.',
              vi ? `Chuyển ${camera ? 'Camera và Micro' : 'Micro'} sang Cho phép.` : `Switch ${camera ? 'Camera and Microphone' : 'Microphone'} to Allow.`,
              vi ? `Quay lại đây và bấm ${camera ? startCamera : record}.` : `Come back here and press ${camera ? startCamera : record}.`,
            ],
          };
        case 'failed':
          return {
            title: vi ? `Không mở được ${device}.` : `Unable to access the ${device}.`,
            body: vi
              ? `Kiểm tra thiết bị đã được cắm và không bị ứng dụng khác dùng, rồi thử lại.${camera ? ' Nếu máy không có camera, hãy tạo phiên mới ở chế độ Giọng nói.' : ''}`
              : `Check that it is plugged in and that no other app is using it, then try again.${camera ? ' Without a camera, create a new session in Voice mode.' : ''}`,
          };
        case 'unsupported':
          return {
            title: vi ? 'Trình duyệt này không hỗ trợ ghi âm.' : 'This browser does not support audio recording.',
            body: vi ? 'Hãy mở buổi phỏng vấn bằng một trình duyệt mới hơn.' : 'Open this interview in a newer browser.',
          };
        case 'sending':
          return { title: vi ? 'Đang gửi câu trả lời' : 'Sending your answer', body: vi ? 'Vui lòng giữ trang này mở.' : 'Please keep this page open.' };
        case 'completing':
          return {
            title: vi ? 'Đang hoàn thành buổi phỏng vấn' : 'Finishing the interview',
            body: vi ? 'Xong bước này, danh sách session sẽ mở ra.' : 'Your list of sessions opens when this is done.',
          };
      }
    },
  };
};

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
