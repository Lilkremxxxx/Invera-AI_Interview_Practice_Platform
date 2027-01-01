// Same rule as `locate_quote` in BE/app/services/scoring.py: one unbroken run of words, ignoring case, punctuation,
// NFC/NFD and hesitation sounds. Separators between digits stay, so "500" is not found inside "500.000".
const QUOTE_WORD = /(?:\d[.,](?=\d)|[\p{L}\p{M}\p{N}_])+[+#%]*/gu;
const HESITATION_SOUNDS = new Set(['um', 'umm', 'uh', 'uhm', 'erm', 'hmm', 'ừm', 'ờ', 'ờm', 'à']);

const wordsOf = (text: string) =>
  Array.from(text.matchAll(QUOTE_WORD), (match) => ({
    word: match[0].toLowerCase().normalize('NFC'),
    start: match.index!,
    end: match.index! + match[0].length,
  })).filter(({ word }) => !HESITATION_SOUNDS.has(word));

/** The [start, end) of `quote` in `transcript`, or null when the transcript does not contain it. */
export function locateQuote(quote: string, transcript: string): [number, number] | null {
  const wanted = wordsOf(quote);
  if (wanted.length === 0) return null;

  const spoken = wordsOf(transcript);
  const first = spoken.findIndex((_, index) => wanted.every(({ word }, offset) => spoken[index + offset]?.word === word));
  return first === -1 ? null : [spoken[first].start, spoken[first + wanted.length - 1].end];
}
