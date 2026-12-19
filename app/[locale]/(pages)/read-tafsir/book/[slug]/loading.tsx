import { PageShell } from "@/components/ui/PageShell";

export default function Loading() {
  return (
    <PageShell>
      <div className="mx-auto mb-10 h-12 w-56 animate-pulse rounded-xl bg-muted/60" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 12 }, (_, index) => (
          <div key={index} className="surface-card h-24 animate-pulse bg-muted/30" />
        ))}
      </div>
    </PageShell>
  );
}
