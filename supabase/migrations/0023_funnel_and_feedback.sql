-- 0023_funnel_and_feedback: the launch numbers, and a way for students to talk back.
-- Applied via: supabase db push  (never hand-pasted)
--
-- Two things, both small.
--
-- 1. THE FUNNEL, WITHOUT A TRACKER.
--    The question for the launch is six numbers a day: who signed up, who
--    finished setup, who logged something, who got a real score, who came back
--    on a later day, and who was active this week. Every one of those is
--    already in the database, because each step is a row the student wrote on
--    purpose: a profile, a past paper, a mistake, a focus session. So nothing
--    new is recorded here. There is no events table, no page-view log, no
--    third-party script. The views below only COUNT rows that already exist.
--
--    That choice is mostly about children. docs/dpdp-children.md explains why
--    s.9(3) of the DPDP Act ("shall not undertake tracking or behavioural
--    monitoring of children") is a real risk for a product whose median user
--    is 16. A per-student activity log kept for our own analytics is the
--    clearest example of what that sentence could mean, so we do not keep one,
--    for anyone. A student under 18 without a parent's consent cannot write
--    study rows at all (0022), so the funnel sees only that their account
--    exists and that it is waiting on a parent, which we need to know to run
--    the consent flow anyway.
--
--    What it costs: "came back" means came back AND did something (logged,
--    reviewed, ran a focus session, asked an AI tool). A student who opens the
--    dashboard, looks, and leaves is invisible. For a study ledger that is the
--    more honest number anyway.
--
--    The views live in `private`, which the API does not serve. The founder
--    reads them through public.admin_funnel(), which refuses anyone whose
--    auth.users app_metadata lacks "studyledger_admin": true. app_metadata can
--    only be set with the service role (dashboard or SQL editor), never by a
--    student. To make yourself the admin, once, in the SQL editor:
--
--      update auth.users
--         set raw_app_meta_data = raw_app_meta_data || '{"studyledger_admin": true}'
--       where email = '<your email>';
--
--    Or read the views directly there: select * from private.funnel_summary;
--
-- 2. FEEDBACK.
--    One table. A student writes a message from the button in the top bar; it
--    is theirs (exported, deleted with the account, readable and deletable by
--    them) and under the same parental-consent gate as study data.
--
-- Every date below is an IST calendar day, the same rule as lib/date.ts.

-- ── 1. feedback ───────────────────────────────────────────────────────────
create table if not exists public.feedback (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  message    text not null check (char_length(btrim(message)) between 1 and 1000),
  -- the app path the button was pressed on, e.g. /tools/doubt. Never a query string.
  page       text check (page is null or (char_length(page) <= 120 and page like '/%' and position('?' in page) = 0)),
  created_at timestamptz not null default now()
);

alter table public.feedback enable row level security;

-- Read, write and delete your own. No update: a sent message stays as sent.
create policy "feedback: owner reads" on public.feedback
  for select using ((select auth.uid()) = user_id);
create policy "feedback: owner writes" on public.feedback
  for insert with check ((select auth.uid()) = user_id);
create policy "feedback: owner deletes" on public.feedback
  for delete using ((select auth.uid()) = user_id);

-- Free text from a child is personal data like any other, so it waits for a
-- parent's consent the same way study data does.
create policy "parental consent required under 18" on public.feedback
  as restrictive for all to authenticated
  using ((select private.consent_satisfied()))
  with check ((select private.consent_satisfied()));

create index if not exists feedback_user_created_idx on public.feedback (user_id, created_at desc);

-- ── 2. the funnel (private, counts only) ─────────────────────────────────

-- One row per student per IST day on which they did something.
-- logged = they put study data in the ledger that day. An AI question counts
-- as being active, not as logging.
create or replace view private.funnel_active_days as
  select user_id, day, bool_or(logged) as logged
  from (
    select user_id, day, true as logged from public.activity_days
    union all
    select user_id, (taken_at at time zone 'Asia/Kolkata')::date, true from public.pyq_attempts
    union all
    select user_id, (created_at at time zone 'Asia/Kolkata')::date, true from public.mistakes
    union all
    select user_id, (reviewed_at at time zone 'Asia/Kolkata')::date, true from public.mistake_reviews
    union all
    select user_id, day, true from public.habit_logs
    union all
    select user_id, (created_at at time zone 'Asia/Kolkata')::date, true from public.focus_sessions
    union all
    select user_id, (created_at at time zone 'Asia/Kolkata')::date, true from public.deadlines
    union all
    select user_id, (created_at at time zone 'Asia/Kolkata')::date, false from public.ai_invocations
  ) d
  group by user_id, day;

-- One row per student: the IST day they reached each step, or null.
create or replace view private.funnel_users as
  with today as (select (now() at time zone 'Asia/Kolkata')::date as d),
  settings as (
    select coalesce((select enforced_from from private.consent_settings where id = 1), '-infinity'::timestamptz) as enforced_from
  ),
  firsts as (
    select
      a.user_id,
      min(a.day) filter (where a.logged) as first_log_on,
      count(*) as active_days,
      max(a.day) as last_active_on
    from private.funnel_active_days a
    group by a.user_id
  ),
  -- "A real score": the syllabus pillar has topics (pre-filled at setup since
  -- 0022) AND at least one past paper is logged, so the number on the ring is
  -- the student's and not the prior. The day both were first true.
  score_parts as (
    select p.id as user_id,
      (select min((s.created_at at time zone 'Asia/Kolkata')::date) from public.syllabus_topics s where s.user_id = p.id) as first_topic_on,
      (select min((q.taken_at at time zone 'Asia/Kolkata')::date) from public.pyq_attempts q where q.user_id = p.id) as first_paper_on
    from public.profiles p
  )
  select
    p.id as user_id,
    case
      when p.date_of_birth is null then 'unknown'
      when p.date_of_birth > (t.d - interval '18 years')::date then 'under_18'
      else '18_plus'
    end as age_band,
    (p.created_at at time zone 'Asia/Kolkata')::date as signed_up_on,
    (p.onboarded_at at time zone 'Asia/Kolkata')::date as set_up_on,
    f.first_log_on,
    case when sp.first_topic_on is not null and sp.first_paper_on is not null
      then greatest(sp.first_topic_on, sp.first_paper_on) end as first_score_on,
    -- the first day after signing up on which they did anything at all
    (select min(a.day) from private.funnel_active_days a
      where a.user_id = p.id and a.day > (p.created_at at time zone 'Asia/Kolkata')::date) as came_back_on,
    coalesce(f.active_days, 0) as active_days,
    f.last_active_on,
    -- same test as private.consent_satisfied(), for every account at once
    (
      p.date_of_birth is not null
      and p.date_of_birth > (t.d - interval '18 years')::date
      and (p.onboarded_at is null or p.onboarded_at >= s.enforced_from)
      and not exists (
        select 1 from public.parental_consents c where c.user_id = p.id and c.status = 'granted'
      )
    ) as waiting_on_parent
  from public.profiles p
  cross join today t
  cross join settings s
  left join firsts f on f.user_id = p.id
  left join score_parts sp on sp.user_id = p.id;

-- The funnel, all time, per age band and in total (age_band = 'all').
create or replace view private.funnel_summary as
  with today as (select (now() at time zone 'Asia/Kolkata')::date as d)
  select
    coalesce(u.age_band, 'all') as age_band,
    count(*) as signed_up,
    count(u.set_up_on) as set_up,
    count(u.first_log_on) as logged_something,
    count(u.first_score_on) as got_real_score,
    count(u.came_back_on) as came_back_later,
    count(*) filter (where u.last_active_on > t.d - 7) as active_last_7_days,
    count(*) filter (where u.waiting_on_parent) as waiting_on_parent
  from private.funnel_users u
  cross join today t
  group by grouping sets ((u.age_band), ())
  order by case coalesce(u.age_band, 'all') when 'all' then 0 when 'under_18' then 1 when '18_plus' then 2 else 3 end;

-- Day by day, from the first signup to today. Each "first_*" column counts
-- students who reached that step for the first time on that day, so a column
-- summed over every day equals the matching all-time number above.
create or replace view private.funnel_daily as
  with today as (select (now() at time zone 'Asia/Kolkata')::date as d),
  days as (
    select g::date as day
    from today t,
      generate_series(
        coalesce((select min(signed_up_on) from private.funnel_users), t.d),
        t.d,
        interval '1 day'
      ) g
  )
  select
    d.day,
    (select count(*) from private.funnel_users u where u.signed_up_on = d.day) as signed_up,
    (select count(*) from private.funnel_users u where u.set_up_on = d.day) as set_up,
    (select count(*) from private.funnel_users u where u.first_log_on = d.day) as first_log,
    (select count(*) from private.funnel_users u where u.first_score_on = d.day) as first_real_score,
    (select count(*) from private.funnel_users u where u.came_back_on = d.day) as first_came_back,
    (select count(*) from private.funnel_active_days a where a.day = d.day) as active,
    (select count(distinct a.user_id) from private.funnel_active_days a
      where a.day between d.day - 6 and d.day) as weekly_active,
    (select count(*) from public.feedback fb
      where (fb.created_at at time zone 'Asia/Kolkata')::date = d.day) as feedback
  from days d
  order by d.day desc;

revoke all on table private.funnel_active_days from public, anon, authenticated;
revoke all on table private.funnel_users from public, anon, authenticated;
revoke all on table private.funnel_summary from public, anon, authenticated;
revoke all on table private.funnel_daily from public, anon, authenticated;

-- ── 3. the one door, for the founder ─────────────────────────────────────

-- Reads the caller's own auth.users row only. Definer because auth.users is
-- not readable by the authenticated role.
create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select (u.raw_app_meta_data ->> 'studyledger_admin') = 'true'
       from auth.users u where u.id = auth.uid()),
    false
  );
$$;

revoke all on function private.is_admin() from public, anon, authenticated;

-- Counts and the feedback text, nothing else. No user id, no email, no name
-- leaves this function. Anyone who is not the admin gets an error, not an
-- empty result, so a broken flag is obvious rather than looking like zero
-- signups.
create or replace function public.admin_funnel(p_days int default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'generated_at', now(),
    'summary', coalesce((select jsonb_agg(to_jsonb(s)) from private.funnel_summary s), '[]'::jsonb),
    'daily', coalesce((
      select jsonb_agg(to_jsonb(d) order by d.day desc)
      from private.funnel_daily d
      where d.day > (now() at time zone 'Asia/Kolkata')::date - least(greatest(coalesce(p_days, 30), 1), 366)
    ), '[]'::jsonb),
    'feedback', coalesce((
      select jsonb_agg(jsonb_build_object('created_at', f.created_at, 'page', f.page, 'message', f.message)
                       order by f.created_at desc)
      from (select * from public.feedback order by created_at desc limit 100) f
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.admin_funnel(int) from public, anon;
grant execute on function public.admin_funnel(int) to authenticated;
