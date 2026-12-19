import { PageShell } from "@/components/ui/PageShell";

export default function Loading() {
  return (
    <PageShell>
      <div className="mx-auto mb-10 h-12 w-56 animate-pulse rounded-xl bg-muted/60" />
      <div className="surface-card h-64 animate-pulse bg-muted/30" />
    </PageShell>
  );
}
