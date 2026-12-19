import { PageShell } from "@/components/ui/PageShell";

export default function Loading() {
  return (
    <PageShell width="content">
      <div className="mx-auto mb-8 h-10 w-56 animate-pulse rounded-xl bg-muted/60" />
      <div className="space-y-6">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="surface-card h-72 animate-pulse bg-muted/30" />
        ))}
      </div>
    </PageShell>
  );
}
