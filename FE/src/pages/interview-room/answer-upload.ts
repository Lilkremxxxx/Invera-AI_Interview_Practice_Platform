import { toAudioFile } from '@/components/interview/telemetry/audio-recording';
import type { TelemetryData } from '@/components/interview/telemetry/types';
import { sessionsApi } from '@/lib/api';
import type { RoomLanguage } from './copy';

interface AnswerRecording {
  sessionId: string;
  questionId: number;
  language: RoomLanguage;
  blob: Blob;
}

/** What the room tells the user. The room has moved on by then, so without these a lost answer goes unnoticed. */
export interface UploadFeedback {
  /** Called before every new attempt. */
  onRetry: () => void;
  onFailed: (error: unknown) => void;
}

// 65 seconds in all: the backend asks for 60 when its queue is full.
const RETRY_DELAYS_MS = [5_000, 15_000, 45_000];

/** No status: the request got no answer. 503: the transcription queue is full. 502 and 504: the proxy cannot reach the backend. */
const isTemporary = (error: unknown) => [undefined, 502, 503, 504].includes((error as { status?: number }).status);

const sendWithRetry = async (send: () => Promise<unknown>, onRetry: () => void) => {
  for (const delayMs of RETRY_DELAYS_MS) {
    try {
      return await send();
    } catch (error) {
      if (!isTemporary(error)) throw error;
      onRetry();
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  return send();
};

/** Never rejects: an answer that cannot be sent is logged and handed to onFailed. */
const deliver = (send: () => Promise<unknown>, { onRetry, onFailed }: UploadFeedback) =>
  sendWithRetry(send, onRetry).catch((error) => {
    console.error("Error uploading answer in background:", error);
    onFailed(error);
  });

const toAnswerFile = ({ sessionId, questionId, blob }: AnswerRecording) =>
  toAudioFile(blob, `session-${sessionId}-${questionId}`);

/**
 * Sends the audio of a camera answer with its telemetry. Never rejects.
 * The "answer-video" endpoint takes audio too, and is the only one that stores telemetry.
 */
export const uploadCameraAnswer = (recording: AnswerRecording, telemetry: TelemetryData, feedback: UploadFeedback) =>
  deliver(() => sessionsApi.submitVideoAnswer(
    recording.sessionId,
    toAnswerFile(recording),
    telemetry,
    recording.language,
    recording.questionId,
  ), feedback);

/** Sends a microphone answer. Never rejects. */
export const uploadAudioAnswer = (recording: AnswerRecording, feedback: UploadFeedback) =>
  deliver(() => sessionsApi.transcribeAnswer(
    recording.sessionId,
    toAnswerFile(recording),
    recording.language,
    recording.questionId,
  ), feedback);
