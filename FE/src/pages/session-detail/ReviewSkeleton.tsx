import { Skeleton } from '@/components/ui/skeleton';

/** Same blocks in the same places as the loaded page, so nothing jumps when the data arrives. */
export function ReviewSkeleton({ label }: { label: string }) {
  return (
    <div role="status" className="space-y-8">
      <span className="sr-only">{label}</span>
      <div aria-hidden className="space-y-4">
        <Skeleton className="h-11 w-40 motion-reduce:animate-none" />
        <Skeleton className="h-9 w-72 max-w-full motion-reduce:animate-none" />
        <Skeleton className="h-6 w-56 motion-reduce:animate-none" />
      </div>
      <Skeleton aria-hidden className="h-64 rounded-2xl motion-reduce:animate-none sm:h-40" />
      <div aria-hidden className="grid gap-10 xl:grid-cols-2">
        {[0, 1].map((column) => (
          <div key={column} className="space-y-4">
            <Skeleton className="h-7 w-48 motion-reduce:animate-none" />
            {[0, 1, 2].map((row) => <Skeleton key={row} className="h-32 motion-reduce:animate-none" />)}
          </div>
        ))}
      </div>
    </div>
  );
}
