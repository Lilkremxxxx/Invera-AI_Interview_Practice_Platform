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

const toAnswerFile = ({ sessionId, questionId, blob }: AnswerRecording) =>
  toAudioFile(blob, `session-${sessionId}-${questionId}`);

/**
 * Sends the audio of a camera answer with its telemetry. Never rejects: a failed upload is only logged.
 * The "answer-video" endpoint takes audio too, and is the only one that stores telemetry.
 */
export const uploadCameraAnswer = (recording: AnswerRecording, telemetry: TelemetryData): Promise<unknown> =>
  sessionsApi.submitVideoAnswer(
    recording.sessionId,
    toAnswerFile(recording),
    telemetry,
    recording.language,
    recording.questionId,
  ).catch((err) => {
    console.error("Error uploading camera answer in background:", err);
  });

/** Sends a microphone answer. Never rejects: a failed upload is only logged. */
export const uploadAudioAnswer = (recording: AnswerRecording): Promise<unknown> =>
  sessionsApi.transcribeAnswer(
    recording.sessionId,
    toAnswerFile(recording),
    recording.language,
    recording.questionId,
  ).catch((err) => {
    console.error("Error uploading audio answer in background:", err);
  });
