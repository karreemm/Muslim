import { Skeleton } from "@/components/ui/Skeleton";

export function NextPrayerCardSkeleton() {
  return (
    <div className="relative z-10 overflow-hidden rounded-3xl border border-primary/30 bg-gradient-to-br from-primary/20 via-primary/10 to-background p-6 shadow-2xl shadow-primary/10 lg:p-8">
      <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <Skeleton className="h-24 w-full max-w-md rounded-2xl bg-foreground/10 lg:h-28" />
        <Skeleton className="h-16 w-full max-w-xs rounded-2xl bg-foreground/10 lg:w-72" />
      </div>
    </div>
  );
}

export function PrayerTimesGridSkeleton() {
  return (
    <div className="rounded-3xl border border-border/50 bg-card/80 p-5 shadow-xl backdrop-blur-xl lg:p-7">
      <div className="mb-5 flex items-center justify-between">
        <Skeleton className="h-7 w-36 bg-foreground/10" />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <div
            key={index}
            className="flex items-center gap-4 border border-border/60 bg-background/60 p-5 rounded-2xl"
          >
            <Skeleton className="h-12 w-12 shrink-0 rounded-xl bg-foreground/10" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-5 w-20 bg-foreground/10" />
              <Skeleton className="h-5 w-16 bg-foreground/10" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
