export interface SpeechFile {
  name: string;
  bytes: number;
  sha256: string;
}

/** ".bin", because servers and proxies may unpack a ".gz" on the way. Under assets/ the backend lets browsers keep it for good. */
export const speechFileName = ({ name, sha256 }: SpeechFile) => `${name.split('.')[0]}-${sha256.slice(0, 8)}.bin`;

export const speechFileUrl = (file: SpeechFile) => `/assets/speech/${speechFileName(file)}`;
