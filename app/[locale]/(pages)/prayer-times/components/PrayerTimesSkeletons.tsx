import { Skeleton } from "@/components/ui/Skeleton";

export function NextPrayerCardSkeleton() {
  return (
    <div className="flex flex-col gap-3 rounded-3xl border border-primary/15 bg-gradient-to-br from-primary/10 via-primary/5 to-background p-5 sm:p-6">
      <Skeleton className="h-4 w-24 bg-foreground/10" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-baseline gap-3">
          <Skeleton className="h-8 w-24 bg-foreground/10" />
          <Skeleton className="h-8 w-20 bg-foreground/10" />
        </div>
        <Skeleton className="h-4 w-36 bg-foreground/10" />
      </div>
    </div>
  );
}

export function PrayerTimesGridSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-6 sm:gap-2.5">
      {Array.from({ length: 6 }, (_, index) => (
        <div
          key={index}
          className="surface-card flex items-center justify-between gap-3 px-4 py-3 sm:flex-col sm:justify-center sm:px-2 sm:py-3.5"
        >
          <Skeleton className="h-4 w-14 bg-foreground/10" />
          <Skeleton className="h-4 w-12 bg-foreground/10" />
        </div>
      ))}
    </div>
  );
}
