/** Loading placeholder shaped like the review screen: page preview + fields. */
export function ReviewSkeleton() {
  return (
    <div className="mx-auto grid w-full max-w-[1280px] gap-5 p-5 sm:p-8 lg:grid-cols-[minmax(0,1fr)_420px]" role="status" aria-label="Loading">
      <div className="aspect-[3/4] animate-pulse rounded-card bg-line motion-reduce:animate-none" />
      <div className="flex flex-col gap-4 rounded-card border border-line bg-surface p-5">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="flex flex-col gap-2">
            <i className="h-2.5 w-24 animate-pulse rounded-sm bg-line motion-reduce:animate-none" />
            <i className="h-9 animate-pulse rounded-control bg-muted motion-reduce:animate-none" />
          </div>
        ))}
      </div>
    </div>
  );
}
