// In order of preference; all three are on the backend's list of accepted types. Older Safari only records mp4.
const AUDIO_TYPES = ['audio/webm', 'audio/mp4', 'audio/ogg'];

export function createAudioRecorder(stream: MediaStream): MediaRecorder {
  const mimeType = AUDIO_TYPES.find((type) => MediaRecorder.isTypeSupported(type));
  return new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
}

/** Drops parameters such as ";codecs=opus" from the type: the backend compares the whole string. */
export const toAudioBlob = (chunks: Blob[], recorder: MediaRecorder) =>
  new Blob(chunks, { type: recorder.mimeType.split(';')[0] || 'audio/webm' });

export const toAudioFile = (blob: Blob, name: string) =>
  new File([blob], `${name}.${blob.type.split('/')[1]}`, { type: blob.type });
