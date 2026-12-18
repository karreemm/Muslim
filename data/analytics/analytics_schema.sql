-- First-party analytics schema for the private insights dashboard.
--
-- Run this in the dedicated analytics Supabase project's SQL editor.
-- It contains schema only: no data, no keys, no seed rows.
--
-- Security model:
-- - RLS is enabled with no anon/authenticated policies.
-- - anon/authenticated have all privileges revoked.
-- - Only the server-side service_role can insert or read events.
-- - The dashboard RPC is executable only by service_role.

create table if not exists public.site_analytics_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  event_name text not null,
  feature text not null,
  visitor_hash text not null,
  session_hash text not null,
  page_path text not null,
  locale text,
  device_type text not null default 'desktop',
  is_pwa boolean not null default false,
  country text,
  metadata jsonb not null default '{}'::jsonb
);

create index if not exists site_analytics_events_created_at_idx
  on public.site_analytics_events (created_at desc);

create index if not exists site_analytics_events_event_created_idx
  on public.site_analytics_events (event_name, created_at desc);

create index if not exists site_analytics_events_feature_created_idx
  on public.site_analytics_events (feature, created_at desc);

create index if not exists site_analytics_events_visitor_hash_idx
  on public.site_analytics_events (visitor_hash);

create index if not exists site_analytics_events_session_hash_idx
  on public.site_analytics_events (session_hash);

alter table public.site_analytics_events enable row level security;

revoke all on table public.site_analytics_events from public;
revoke all on table public.site_analytics_events from anon, authenticated;
revoke all on sequence public.site_analytics_events_id_seq from public;
revoke all on sequence public.site_analytics_events_id_seq from anon, authenticated;

grant select, insert on table public.site_analytics_events to service_role;
grant usage, select on sequence public.site_analytics_events_id_seq to service_role;

create or replace function public.analytics_insights(p_days integer default 30)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
with params as (
  select greatest(0, least(coalesce(p_days, 30), 3650)) as days
),
bounds as (
  select
    days,
    case
      when days > 0 then now() - make_interval(days => days)
      else '-infinity'::timestamptz
    end as since,
    case when days > 0 then days else 365 end as chart_days
  from params
),
filtered as (
  select e.*
  from public.site_analytics_events e
  cross join bounds b
  where e.created_at >= b.since
),
kpis_range as (
  select jsonb_build_object(
    'uniqueVisitors', (select count(distinct visitor_hash) from filtered),
    'sessions', (select count(distinct session_hash) from filtered),
    'pageViews', (select count(*) from filtered where event_name = 'page_view'),
    'pwaInstalls', (select count(distinct visitor_hash) from filtered where event_name = 'pwa_install'),
    'pwaActiveUsers', (select count(distinct visitor_hash) from filtered where is_pwa),
    'modelDownloads', (select count(distinct visitor_hash) from filtered where event_name = 'recitation_model_downloaded')
  ) as value
),
kpis_all as (
  select jsonb_build_object(
    'uniqueVisitors', (select count(distinct visitor_hash) from public.site_analytics_events),
    'sessions', (select count(distinct session_hash) from public.site_analytics_events),
    'pageViews', (select count(*) from public.site_analytics_events where event_name = 'page_view'),
    'pwaInstalls', (select count(distinct visitor_hash) from public.site_analytics_events where event_name = 'pwa_install'),
    'pwaActiveUsers', (select count(distinct visitor_hash) from public.site_analytics_events where is_pwa),
    'modelDownloads', (select count(distinct visitor_hash) from public.site_analytics_events where event_name = 'recitation_model_downloaded')
  ) as value
),
daily_days as (
  select generate_series(
    (
      date_trunc('day', now() at time zone 'UTC')::date
      - ((select chart_days from bounds) - 1) * interval '1 day'
    )::date,
    (now() at time zone 'UTC')::date,
    interval '1 day'
  )::date as day
),
daily as (
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'date', to_char(d.day, 'YYYY-MM-DD'),
        'visitors', coalesce((
          select count(distinct f.visitor_hash)
          from filtered f
          where (f.created_at at time zone 'UTC')::date = d.day
        ), 0),
        'pageViews', coalesce((
          select count(*)
          from filtered f
          where f.event_name = 'page_view'
            and (f.created_at at time zone 'UTC')::date = d.day
        ), 0),
        'pwaInstalls', coalesce((
          select count(distinct f.visitor_hash)
          from filtered f
          where f.event_name = 'pwa_install'
            and (f.created_at at time zone 'UTC')::date = d.day
        ), 0),
        'modelDownloads', coalesce((
          select count(distinct f.visitor_hash)
          from filtered f
          where f.event_name = 'recitation_model_downloaded'
            and (f.created_at at time zone 'UTC')::date = d.day
        ), 0)
      )
      order by d.day
    ),
    '[]'::jsonb
  ) as value
  from daily_days d
),
features as (
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'feature', x.feature,
        'pageViews', x.page_views,
        'uniqueVisitors', x.unique_visitors,
        'actions', x.actions,
        'actionUsers', x.action_users,
        'sessions', x.sessions,
        'lastUsedAt', x.last_used_at
      )
      order by x.engagement desc, x.feature
    ),
    '[]'::jsonb
  ) as value
  from (
    select
      feature,
      count(*) filter (where event_name = 'page_view')::int as page_views,
      count(distinct visitor_hash)::int as unique_visitors,
      count(*) filter (where event_name <> 'page_view')::int as actions,
      count(distinct visitor_hash) filter (where event_name <> 'page_view')::int as action_users,
      count(distinct session_hash)::int as sessions,
      max(created_at) as last_used_at,
      count(*)::int as engagement
    from filtered
    group by feature
  ) x
),
top_pages as (
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'path', p.path,
        'pageViews', p.page_views,
        'uniqueVisitors', p.unique_visitors
      )
      order by p.page_views desc, p.path
    ),
    '[]'::jsonb
  ) as value
  from (
    select
      page_path as path,
      count(*)::int as page_views,
      count(distinct visitor_hash)::int as unique_visitors
    from filtered
    where event_name = 'page_view'
    group by page_path
    order by page_views desc, path
    limit 20
  ) p
),
events as (
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'name', e.event_name,
        'count', e.event_count,
        'uniqueUsers', e.unique_users
      )
      order by e.event_count desc, e.event_name
    ),
    '[]'::jsonb
  ) as value
  from (
    select
      event_name,
      count(*)::int as event_count,
      count(distinct visitor_hash)::int as unique_users
    from filtered
    group by event_name
    order by event_count desc, event_name
    limit 30
  ) e
),
locales as (
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'key', coalesce(l.locale, 'unknown'),
        'sessions', l.sessions,
        'visitors', l.visitors
      )
      order by l.sessions desc, coalesce(l.locale, 'unknown')
    ),
    '[]'::jsonb
  ) as value
  from (
    select
      locale,
      count(distinct session_hash)::int as sessions,
      count(distinct visitor_hash)::int as visitors
    from filtered
    group by locale
  ) l
),
devices as (
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'key', d.device_type,
        'sessions', d.sessions,
        'visitors', d.visitors
      )
      order by d.sessions desc, d.device_type
    ),
    '[]'::jsonb
  ) as value
  from (
    select
      device_type,
      count(distinct session_hash)::int as sessions,
      count(distinct visitor_hash)::int as visitors
    from filtered
    group by device_type
  ) d
),
countries as (
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'key', c.country,
        'visitors', c.visitors
      )
      order by c.visitors desc, c.country
    ),
    '[]'::jsonb
  ) as value
  from (
    select
      country,
      count(distinct visitor_hash)::int as visitors
    from filtered
    where country is not null
    group by country
    order by visitors desc, country
    limit 20
  ) c
)
select jsonb_build_object(
  'days', (select days from bounds),
  'generatedAt', to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
  'kpis', (select value from kpis_range),
  'allTime', (select value from kpis_all),
  'daily', (select value from daily),
  'features', (select value from features),
  'topPages', (select value from top_pages),
  'events', (select value from events),
  'locales', (select value from locales),
  'devices', (select value from devices),
  'countries', (select value from countries)
);
$$;

revoke all on function public.analytics_insights(integer) from public;
revoke all on function public.analytics_insights(integer) from anon, authenticated;
grant execute on function public.analytics_insights(integer) to service_role;
