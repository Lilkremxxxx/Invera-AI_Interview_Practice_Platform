import { cn } from '@/lib/utils';

export const SectionTitle = ({ title, body, className }: { title: string; body?: string; className?: string }) => (
  <div className={cn('max-w-3xl', className)}>
    <h2 className="text-balance font-display text-4xl font-bold leading-[1.12] tracking-[-0.025em] lg:text-6xl">{title}</h2>
    {body && <p className="mt-5 max-w-2xl text-pretty text-lg leading-8 text-muted-foreground">{body}</p>}
  </div>
);
