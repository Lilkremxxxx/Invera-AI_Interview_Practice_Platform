import type { CSSProperties } from 'react';

import { cn } from '@/lib/utils';
import './landing.css';

/** Bar heights from 0.15 to 1. Drawn from the letters, so the same word always looks the same. Not a real recording. */
const barsFor = (word: string) =>
  Array.from({ length: word.length * 2 - 1 }, (_, index) => {
    const wave = Math.sin((word.charCodeAt(index % word.length) + index * 7) * 1.7);
    // Louder in the middle of the word, quieter at both ends.
    const swell = Math.sin(((index + 1) / (word.length * 2)) * Math.PI);
    return 0.15 + 0.85 * Math.abs(wave) * swell;
  });

/** The answer as it is spoken: each word sits under its own sound, then the quoted sentence gets marked. */
export function SpokenAnswer({ text, quote }: { text: string; quote: [number, number] | null }) {
  const words = [...text.matchAll(/\S+/g)].map((match) => ({ word: match[0], start: match.index }));

  return (
    <>
      <p className="sr-only">{text}</p>
      <div aria-hidden className="-mx-[0.3rem] flex flex-wrap gap-y-3">
        {words.map(({ word, start }, index) => {
          const quoted = quote !== null && start >= quote[0] && start < quote[1];
          return (
            <span key={start} style={{ '--i': index } as CSSProperties}>
              <span className="landing-bars flex h-8 items-center justify-between px-[0.3rem] sm:h-10">
                {barsFor(word).map((height, bar) => (
                  <span
                    key={bar}
                    className={cn('w-[3px] shrink-0 rounded-full', quoted ? 'bg-marker' : 'bg-accent')}
                    style={{ height: `${Math.round(height * 100)}%` }}
                  />
                ))}
              </span>
              <span className="relative mt-1 block px-[0.3rem] font-display text-xl font-semibold leading-snug text-white sm:text-[1.75rem]">
                <span className="landing-word">{word}</span>
                {quoted && <span className="landing-mark absolute inset-0 bg-marker px-[0.3rem] text-sidebar">{word}</span>}
              </span>
            </span>
          );
        })}
      </div>
    </>
  );
}
