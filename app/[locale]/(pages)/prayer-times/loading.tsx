import { PageShell } from "@/components/ui/PageShell";
import {
  NextPrayerCardSkeleton,
  PrayerTimesGridSkeleton,
} from "./components/PrayerTimesSkeletons";

export default function LoadingPage() {
  return (
    <PageShell width="medium">
      <div className="section-stack">
        <NextPrayerCardSkeleton />
        <PrayerTimesGridSkeleton />
      </div>
    </PageShell>
  );
}
