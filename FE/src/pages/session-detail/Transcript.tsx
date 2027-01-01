import { useEffect, useRef } from 'react';

import { prefersReducedMotion } from '@/lib/motion';

export interface Highlight {
  turnKey: string;
  range: [number, number];
}

/** `highlight` must be a new object for every request, so that asking for the same quote again scrolls again. */
export function Transcript({ text, highlight }: { text: string; highlight: Highlight | null }) {
  const markRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!highlight) return;
    markRef.current?.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    markRef.current?.focus({ preventScroll: true });
  }, [highlight]);

  if (!highlight) return <p className="whitespace-pre-line leading-7 text-foreground">{text}</p>;

  const [start, end] = highlight.range;
  return (
    <p className="whitespace-pre-line leading-7 text-foreground">
      {text.slice(0, start)}
      <mark
        ref={markRef}
        tabIndex={-1}
        className="rounded bg-amber-200 px-0.5 text-slate-950 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background"
      >
        {text.slice(start, end)}
      </mark>
      {text.slice(end)}
    </p>
  );
}
