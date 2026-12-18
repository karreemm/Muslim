import Link from "next/link";

import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { analyticsEventLabel, featureLabel, INSIGHTS_RANGES, type InsightsRangeKey } from "@/lib/analytics/shared";
import type { InsightsBreakdownRow, InsightsKpis, InsightsPayload } from "@/lib/analytics/server";

import { InsightsBars } from "./InsightsBars";

type InsightsDashboardProps = {
  data: InsightsPayload;
  locale: string;
  rangeKey: InsightsRangeKey;
};

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US").format(value || 0);
}

function formatGeneratedAt(value: string): string {
  return value.replace("T", " ").replace("Z", " UTC");
}

function KpiCard({
  label,
  value,
  allTime,
}: {
  label: string;
  value: number;
  allTime: number;
}) {
  return (
    <div className="surface-card p-4">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className="type-metric mt-2 text-foreground">{formatNumber(value)}</p>
      <p className="mt-1 text-xs text-muted-foreground">
        All time: {formatNumber(allTime)}
      </p>
    </div>
  );
}

function KpiGrid({ kpis, allTime }: { kpis: InsightsKpis; allTime: InsightsKpis }) {
  return (
    <section className="grid grid-gap grid-cols-2 lg:grid-cols-3 xl:grid-cols-6" aria-label="Key metrics">
      <KpiCard label="Unique users" value={kpis.uniqueVisitors} allTime={allTime.uniqueVisitors} />
      <KpiCard label="Sessions" value={kpis.sessions} allTime={allTime.sessions} />
      <KpiCard label="Page views" value={kpis.pageViews} allTime={allTime.pageViews} />
      <KpiCard label="App installs" value={kpis.pwaInstalls} allTime={allTime.pwaInstalls} />
      <KpiCard label="App active users" value={kpis.pwaActiveUsers} allTime={allTime.pwaActiveUsers} />
      <KpiCard label="Model downloads" value={kpis.modelDownloads} allTime={allTime.modelDownloads} />
    </section>
  );
}

function BreakdownCard({
  title,
  rows,
  emptyLabel,
}: {
  title: string;
  rows: InsightsBreakdownRow[];
  emptyLabel: string;
}) {
  return (
    <div className="surface-card p-5">
      <h2 className="type-card">{title}</h2>
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">{emptyLabel}</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {rows.map((row) => (
            <li key={row.key} className="flex items-center justify-between gap-3 text-sm">
              <span className="min-w-0 truncate font-medium text-foreground">{row.key}</span>
              <span className="shrink-0 tabular-nums text-muted-foreground">
                {formatNumber(row.visitors)} users · {formatNumber(row.sessions)} sessions
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function InsightsDashboard({ data, locale, rangeKey }: InsightsDashboardProps) {
  const activeRange = INSIGHTS_RANGES.find((range) => range.key === rangeKey) ?? INSIGHTS_RANGES[1];
  const chartDaily = data.daily.length > 90 ? data.daily.slice(-90) : data.daily;
  const hasFeatures = data.features.length > 0;
  const hasPages = data.topPages.length > 0;
  const hasEvents = data.events.length > 0;

  return (
    <div className="page-stack">
      <section className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2" role="navigation" aria-label="Insights date range">
          {INSIGHTS_RANGES.map((range) => {
            const active = range.key === rangeKey;
            return (
              <Link
                key={range.key}
                href={`/${locale}/insights?range=${range.key}`}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold transition-colors ${
                  active
                    ? "bg-primary text-primary-foreground"
                    : "border border-border bg-background text-foreground hover:border-primary/40 hover:text-primary"
                }`}
              >
                {range.label}
              </Link>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs text-muted-foreground">
            Generated {formatGeneratedAt(data.generatedAt)}
          </span>
          <form action="/api/admin/logout" method="post">
            <input type="hidden" name="locale" value={locale} />
            <Button type="submit" variant="secondary" size="sm" className="min-h-11">
              Log out
            </Button>
          </form>
        </div>
      </section>

      <KpiGrid kpis={data.kpis} allTime={data.allTime} />

      <section className="grid grid-gap lg:grid-cols-2" aria-label="Activity trends">
        <InsightsBars
          title="Traffic trend"
          subtitle={
            data.daily.length > 90
              ? `${activeRange.label} — chart shows the latest 90 days`
              : `${activeRange.label} — daily visitors and page views`
          }
          daily={chartDaily}
          series={[
            { key: "visitors", label: "Visitors", barClass: "bg-primary" },
            { key: "pageViews", label: "Page views", barClass: "bg-info/70" },
          ]}
        />
        <InsightsBars
          title="App & model trend"
          subtitle="Daily app installs and recitation model downloads"
          daily={chartDaily}
          series={[
            { key: "pwaInstalls", label: "App installs", barClass: "bg-success" },
            { key: "modelDownloads", label: "Model downloads", barClass: "bg-primary/60" },
          ]}
        />
      </section>

      <section className="surface-card overflow-hidden" aria-labelledby="insights-features-title">
        <div className="border-b border-border/60 p-5">
          <h2 id="insights-features-title" className="type-card">
            Feature usage
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Ranked by total engagement: page views plus tracked feature actions.
          </p>
        </div>

        {hasFeatures ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-5 py-3 font-semibold">Feature</th>
                  <th className="px-5 py-3 font-semibold">Visits</th>
                  <th className="px-5 py-3 font-semibold">Unique users</th>
                  <th className="px-5 py-3 font-semibold">Actions</th>
                  <th className="px-5 py-3 font-semibold">Action users</th>
                  <th className="px-5 py-3 font-semibold">Sessions</th>
                </tr>
              </thead>
              <tbody>
                {data.features.map((row, index) => (
                  <tr
                    key={row.feature}
                    className={`border-t border-border/50 ${
                      index === 0 ? "bg-primary/5" : ""
                    }`}
                  >
                    <td className="px-5 py-3">
                      <span className="flex items-center gap-2 font-semibold text-foreground">
                        <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-bold text-muted-foreground">
                          {index + 1}
                        </span>
                        {featureLabel(row.feature)}
                      </span>
                    </td>
                    <td className="px-5 py-3 tabular-nums">{formatNumber(row.pageViews)}</td>
                    <td className="px-5 py-3 tabular-nums">{formatNumber(row.uniqueVisitors)}</td>
                    <td className="px-5 py-3 tabular-nums">{formatNumber(row.actions)}</td>
                    <td className="px-5 py-3 tabular-nums">{formatNumber(row.actionUsers)}</td>
                    <td className="px-5 py-3 tabular-nums">{formatNumber(row.sessions)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title="No feature data yet"
            description="Events will appear here once visitors start using the site."
          />
        )}
      </section>

      <section className="grid grid-gap lg:grid-cols-2">
        <div className="surface-card overflow-hidden" aria-labelledby="insights-pages-title">
          <div className="border-b border-border/60 p-5">
            <h2 id="insights-pages-title" className="type-card">
              Top pages
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Page views grouped by route template.
            </p>
          </div>
          {hasPages ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[440px] text-left text-sm">
                <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Page</th>
                    <th className="px-5 py-3 font-semibold">Views</th>
                    <th className="px-5 py-3 font-semibold">Unique users</th>
                  </tr>
                </thead>
                <tbody>
                  {data.topPages.map((row) => (
                    <tr key={row.path} className="border-t border-border/50">
                      <td className="px-5 py-3 font-mono text-xs text-foreground">{row.path}</td>
                      <td className="px-5 py-3 tabular-nums">{formatNumber(row.pageViews)}</td>
                      <td className="px-5 py-3 tabular-nums">{formatNumber(row.uniqueVisitors)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              title="No page views yet"
              description="Page visits will be grouped here by route."
            />
          )}
        </div>

        <div className="surface-card overflow-hidden" aria-labelledby="insights-events-title">
          <div className="border-b border-border/60 p-5">
            <h2 id="insights-events-title" className="type-card">
              Tracked interactions
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Feature actions recorded in the selected period.
            </p>
          </div>
          {hasEvents ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-left text-sm">
                <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Event</th>
                    <th className="px-5 py-3 font-semibold">Count</th>
                    <th className="px-5 py-3 font-semibold">Unique users</th>
                  </tr>
                </thead>
                <tbody>
                  {data.events.map((row) => (
                    <tr key={row.name} className="border-t border-border/50">
                      <td className="px-5 py-3 text-foreground">{analyticsEventLabel(row.name)}</td>
                      <td className="px-5 py-3 tabular-nums">{formatNumber(row.count)}</td>
                      <td className="px-5 py-3 tabular-nums">{formatNumber(row.uniqueUsers)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              title="No interactions yet"
              description="Tracked actions will appear here as users interact with features."
            />
          )}
        </div>
      </section>

      <section className="grid grid-gap md:grid-cols-3" aria-label="Audience breakdown">
        <BreakdownCard title="Languages" rows={data.locales} emptyLabel="No language data yet." />
        <BreakdownCard title="Devices" rows={data.devices} emptyLabel="No device data yet." />
        <div className="surface-card p-5">
          <h2 className="type-card">Countries</h2>
          {data.countries.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">No country data yet.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {data.countries.map((row) => (
                <li key={row.key} className="flex items-center justify-between gap-3 text-sm">
                  <span className="font-medium text-foreground">{row.key}</span>
                  <span className="tabular-nums text-muted-foreground">
                    {formatNumber(row.visitors)} users
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
