import { useId, type ReactNode } from 'react';

export function ReviewSection({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id}>
      <div className="mb-4 flex min-h-11 flex-wrap items-center justify-between gap-x-4 border-b border-border pb-2">
        <h2 id={id} className="text-xl font-semibold text-foreground">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
