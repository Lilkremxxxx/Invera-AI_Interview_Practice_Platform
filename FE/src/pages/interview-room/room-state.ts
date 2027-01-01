import type { CameraStatus } from '@/components/interview/telemetry/types';
import type { OrbState } from '@/components/orb/InterviewerOrb';

/** Whether an answer can be recorded. A microphone is never loading or off, and only it can be unsupported. */
export type DeviceStatus = CameraStatus | 'unsupported';

export type RoomPhase = DeviceStatus | 'recording' | 'timeUp' | 'sending' | 'completing';

export interface RoomFacts {
  device: DeviceStatus;
  isRecording: boolean;
  hasTimedOut: boolean;
  isCompleting: boolean;
  /** Any answer still on its way to the backend. */
  isUploading: boolean;
}

/** The one thing the room is doing, most important first. */
export function getRoomPhase({
  device, isRecording, hasTimedOut, isCompleting, isUploading,
}: RoomFacts): RoomPhase {
  if (isCompleting) return isUploading ? 'sending' : 'completing';
  if (isRecording) return 'recording';
  if (hasTimedOut) return 'timeUp';
  return device;
}

export function getOrbState(phase: RoomPhase, isReadingQuestion: boolean): OrbState {
  if (isReadingQuestion) return 'speaking';
  if (phase === 'recording') return 'listening';
  return ['loading', 'opening', 'sending', 'completing'].includes(phase) ? 'thinking' : 'idle';
}
