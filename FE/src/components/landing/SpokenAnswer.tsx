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

/** The answer as it is spoken: each word sits under its own sound, and the filler words stand out. */
export function SpokenAnswer({ text, fillers }: { text: string; fillers: string[] }) {

  return (
    <>
      <p className="sr-only">{text}</p>
      <div aria-hidden className="-mx-[0.3rem] flex flex-wrap gap-y-4">
        {text.split(' ').map((word, index) => {
          const filler = fillers.includes(word.toLowerCase().replace(/[.,]/g, ''));
          return (
            <span key={index} style={{ '--i': index } as CSSProperties}>
              <span className="landing-bars flex h-8 items-center justify-between px-[0.3rem] sm:h-10">
                {barsFor(word).map((height, bar) => (
                  <span
                    key={bar}
                    className={cn('w-[3px] shrink-0 rounded-full', filler ? 'bg-marker' : 'bg-white/40')}
                    style={{ height: `${Math.round(height * 100)}%` }}
                  />
                ))}
              </span>
              <span className={cn('landing-word mt-1 block px-[0.3rem] font-display text-xl font-semibold leading-snug sm:text-[1.9rem]', filler ? 'text-marker' : 'text-white')}>
                {word}
              </span>
            </span>
          );
        })}
      </div>
    </>
  );
}
