import { Button } from "@/components/ui/Button";

const ERROR_MESSAGES: Record<string, string> = {
  invalid: "Incorrect password.",
  rate: "Too many attempts. Please wait a few minutes and try again.",
  config: "Insights authentication is not configured correctly.",
};

type InsightsLoginProps = {
  configured: boolean;
  locale: string;
  error?: string;
};

export function InsightsLogin({ configured, locale, error }: InsightsLoginProps) {
  if (!configured) {
    return (
      <div className="surface-card card-pad">
        <h2 className="type-card">Insights are not configured</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          This deployment does not have the required server environment variables.
          If you cloned the repository, connect your own analytics environment before
          using this dashboard.
        </p>
        <ul className="mt-4 list-inside list-disc space-y-1 text-sm text-muted-foreground">
          <li>
            <code>ANALYTICS_DASHBOARD_PASSWORD</code>
          </li>
          <li>
            <code>ANALYTICS_SESSION_SECRET</code> (at least 32 characters)
          </li>
          <li>
            <code>ANALYTICS_SUPABASE_URL</code>
          </li>
          <li>
            <code>ANALYTICS_SUPABASE_SERVICE_ROLE_KEY</code>
          </li>
          <li>
            <code>ANALYTICS_HASH_SALT</code>
          </li>
        </ul>
      </div>
    );
  }

  const errorMessage = error
    ? ERROR_MESSAGES[error] || "Unable to sign in."
    : null;

  return (
    <div className="surface-card card-pad mx-auto w-full max-w-md">
      <h2 className="type-card">Sign in</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        Enter the dashboard password to view private website insights.
      </p>

      {errorMessage ? (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {errorMessage}
        </p>
      ) : null}

      <form action="/api/admin/login" method="post" className="mt-6 space-y-4">
        <input type="hidden" name="locale" value={locale} />
        <div>
          <label
            htmlFor="insights-password"
            className="mb-2 block text-sm font-semibold text-foreground"
          >
            Password
          </label>
          <input
            id="insights-password"
            name="password"
            type="password"
            required
            autoComplete="current-password"
            className="h-12 w-full rounded-xl border border-border bg-background px-4 text-base text-foreground outline-none transition-colors placeholder:text-muted-foreground/60 focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
        </div>
        <Button type="submit" className="w-full" size="lg">
          View insights
        </Button>
      </form>
    </div>
  );
}
