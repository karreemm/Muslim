import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import { ErrorState } from "@/components/ui/ErrorState";
import { PageHeader } from "@/components/ui/PageHeader";
import { PageShell } from "@/components/ui/PageShell";
import {
  fetchAnalyticsInsights,
  getAnalyticsServerConfig,
  getInsightsAdminConfig,
  INSIGHTS_COOKIE_NAME,
  verifyInsightsSessionToken,
} from "@/lib/analytics/server";
import { resolveInsightsRange } from "@/lib/analytics/shared";
import { isLocale } from "@/lib/i18n";
import { logger } from "@/lib/logger";

import { InsightsDashboard } from "./components/InsightsDashboard";
import { InsightsLogin } from "./components/InsightsLogin";

export const dynamic = "force-dynamic";

type InsightsPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    range?: string | string[];
    error?: string | string[];
  }>;
};

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function StorageNotConfigured() {
  return (
    <div className="surface-card card-pad">
      <ErrorState
        title="Analytics storage is not configured"
        description="Add ANALYTICS_SUPABASE_URL, ANALYTICS_SUPABASE_SERVICE_ROLE_KEY, and ANALYTICS_HASH_SALT to the server environment, then apply the analytics SQL schema."
      />
    </div>
  );
}

export default async function InsightsPage({ params, searchParams }: InsightsPageProps) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const query = await searchParams;
  const error = firstParam(query.error);
  const range = resolveInsightsRange(query.range);

  const adminConfig = getInsightsAdminConfig();
  if (!adminConfig) {
    return (
      <PageShell width="content">
        <div dir="ltr" className="page-stack">
          <PageHeader title="Insights" subtitle="Private website analytics" />
          <InsightsLogin configured={false} locale={locale} />
        </div>
      </PageShell>
    );
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(INSIGHTS_COOKIE_NAME)?.value;
  const authenticated = verifyInsightsSessionToken(token, adminConfig.sessionSecret);

  if (!authenticated) {
    return (
      <PageShell width="content">
        <div dir="ltr" className="page-stack">
          <PageHeader title="Insights" subtitle="Private website analytics" />
          <InsightsLogin configured locale={locale} error={error} />
        </div>
      </PageShell>
    );
  }

  if (!getAnalyticsServerConfig()) {
    return (
      <PageShell width="content">
        <div dir="ltr" className="page-stack">
          <PageHeader title="Insights" subtitle="Private website analytics" />
          <StorageNotConfigured />
        </div>
      </PageShell>
    );
  }

  let data;
  try {
    data = await fetchAnalyticsInsights(range.days);
  } catch (fetchError) {
    logger.error("Failed to load insights", fetchError);
    return (
      <PageShell width="content">
        <div dir="ltr" className="page-stack">
          <PageHeader title="Insights" subtitle="Private website analytics" />
          <div className="surface-card card-pad">
            <ErrorState
              title="Could not load insights"
              description="Check the analytics storage configuration and SQL schema, then try again."
              action={
                <Link
                  href={`/${locale}/insights?range=${range.key}`}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  Try again
                </Link>
              }
            />
          </div>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell width="wide">
      <div dir="ltr" className="page-stack">
        <PageHeader
          title="Insights"
          subtitle={`Private website analytics — ${range.label.toLowerCase()}`}
        />
        <InsightsDashboard data={data} locale={locale} rangeKey={range.key} />
      </div>
    </PageShell>
  );
}
