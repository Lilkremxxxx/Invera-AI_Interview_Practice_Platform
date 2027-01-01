import type { TelemetryLanguage } from './types';

export const getTelemetryCopy = (language: TelemetryLanguage) => ({
  startCamera: language === 'vi' ? 'Bật Camera' : 'Start Camera',
  stopCamera: language === 'vi' ? 'Tắt Camera' : 'Stop Camera',
  cameraOff: language === 'vi' ? 'Camera chưa bật' : 'Camera is off',
  initializing: language === 'vi' ? 'Đang khởi tạo Camera & AI...' : 'Initializing Camera & AI...',
  preview: language === 'vi' ? 'Hình từ camera của bạn' : 'Your camera',
  error: language === 'vi' ? 'Không thể mở camera.' : 'Unable to open the camera.',
  loadingModels: language === 'vi' ? 'Đang tải mô hình học máy (MediaPipe)...' : 'Loading machine learning models...',
  analysisUnavailable: language === 'vi'
    ? 'Không phân tích được hình ảnh camera. Bạn vẫn có thể ghi câu trả lời.'
    : 'Camera analysis is unavailable. You can still record your answers.',
  expressionHappy: language === 'vi' ? 'Biểu cảm: Thân thiện' : 'Expression: Friendly',
  expressionNeutral: language === 'vi' ? 'Biểu cảm: Bình thường' : 'Expression: Neutral',
  expressionSurprised: language === 'vi' ? 'Biểu cảm: Ngạc nhiên' : 'Expression: Surprised',
  expressionStressed: language === 'vi' ? 'Biểu cảm: Căng thẳng' : 'Expression: Stressed',
  gesturesLabel: language === 'vi' ? 'Cử chỉ:' : 'Gestures:',
  paceLabel: language === 'vi' ? 'Tốc độ:' : 'Pace:',
  confidenceLabel: language === 'vi' ? 'Tự tin:' : 'Confidence:',
});

export type TelemetryCopy = ReturnType<typeof getTelemetryCopy>;
