import type { InsightsDailyPoint } from "@/lib/analytics/server";

export type TrendMetric = "visitors" | "pageViews" | "pwaInstalls" | "modelDownloads";

export type TrendSeries = {
  key: TrendMetric;
  label: string;
  barClass: string;
};

type InsightsBarsProps = {
  title: string;
  subtitle: string;
  daily: InsightsDailyPoint[];
  series: TrendSeries[];
};

export function InsightsBars({ title, subtitle, daily, series }: InsightsBarsProps) {
  const max = Math.max(
    1,
    ...daily.flatMap((point) => series.map((item) => point[item.key])),
  );

  return (
    <div className="surface-card p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="type-card">{title}</h2>
          <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {series.map((item) => (
            <span
              key={item.key}
              className="flex items-center gap-1.5 text-xs text-muted-foreground"
            >
              <span className={`h-2 w-2 rounded-full ${item.barClass}`} />
              {item.label}
            </span>
          ))}
        </div>
      </div>

      {daily.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">
          No activity yet.
        </p>
      ) : (
        <>
          <div className="overflow-x-auto pb-1">
            <div
              className="flex h-40 items-end gap-1"
              style={{ minWidth: `${Math.max(320, daily.length * 10)}px` }}
            >
              {daily.map((point) => {
                const summary = `${point.date}: ${series
                  .map((item) => `${item.label} ${point[item.key].toLocaleString("en-US")}`)
                  .join(", ")}`;
                return (
                  <div
                    key={point.date}
                    className="flex h-full min-w-0 flex-1 items-end justify-center gap-px"
                    title={summary}
                  >
                    {series.map((item) => {
                      const value = point[item.key];
                      const height = value > 0 ? Math.max(4, (value / max) * 100) : 0;
                      return (
                        <div
                          key={item.key}
                          className={`w-full max-w-2 rounded-t-sm ${item.barClass}`}
                          style={{ height: `${height}%` }}
                        />
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
          <div className="mt-2 flex justify-between text-xs text-muted-foreground">
            <span>{daily[0]?.date}</span>
            <span>{daily[daily.length - 1]?.date}</span>
          </div>
        </>
      )}
    </div>
  );
}
