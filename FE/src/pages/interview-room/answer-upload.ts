import type { TelemetryData } from '@/components/interview/telemetry/types';
import { sessionsApi } from '@/lib/api';
import type { RoomLanguage } from './copy';

interface AnswerRecording {
  sessionId: string;
  questionId: number;
  language: RoomLanguage;
  blob: Blob;
}

const toAnswerFile = ({ sessionId, questionId, blob }: AnswerRecording, type: string) =>
  new File([blob], `session-${sessionId}-${questionId}.webm`, { type });

/** Sends a camera answer. Never rejects: a failed upload is only logged. */
export const uploadVideoAnswer = (recording: AnswerRecording, telemetry: TelemetryData): Promise<unknown> =>
  sessionsApi.submitVideoAnswer(
    recording.sessionId,
    toAnswerFile(recording, 'video/webm'),
    telemetry,
    recording.language,
    recording.questionId,
  ).catch((err) => {
    console.error("Error uploading video answer in background:", err);
  });

/** Sends a microphone answer. Never rejects: a failed upload is only logged. */
export const uploadAudioAnswer = (recording: AnswerRecording): Promise<unknown> =>
  sessionsApi.transcribeAnswer(
    recording.sessionId,
    toAnswerFile(recording, 'audio/webm'),
    recording.language,
    recording.questionId,
  ).catch((err) => {
    console.error("Error uploading audio answer in background:", err);
  });
