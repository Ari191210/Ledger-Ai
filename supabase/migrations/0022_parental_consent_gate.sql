-- 0022_parental_consent_gate: a student under 18 needs a parent's consent
-- before StudyLedger stores or processes their study data.
-- Applied via: supabase db push  (never hand-pasted)
--
-- 0009 laid the groundwork (date of birth, guardian email, a consent table)
-- and deliberately blocked nothing. This migration turns it on.
--
-- How it works, in four parts:
--
--   1. parental_consents becomes read-only to the student. Until now its owner
--      policy was FOR ALL, so a student could insert a row saying
--      status = 'granted' with the anon key and consent to themselves. From
--      here on only the service role writes it, through the functions below.
--
--   2. A link token per request lives in private.parental_consent_tokens. Only
--      a SHA-256 of the token is stored, so a leaked row cannot be turned back
--      into a working link. The link grants for 7 days; it keeps working after
--      that for one thing only, withdrawing a consent that was given, because
--      DPDP Rules r.10 / s.6(4) want withdrawal to be as easy as giving.
--
--   3. private.consent_satisfied() answers "may this signed-in user's data be
--      processed?" Yes when they are 18 or over (by IST calendar day, the same
--      rule as lib/age.ts), when we have no date of birth, when a parent has
--      granted consent, or when the account finished onboarding before this
--      migration ran (see part 4).
--
--   4. Existing accounts are NOT locked out by this migration. The 6 students
--      who were already under 18 when this shipped are treated as onboarded
--      before private.consent_settings.enforced_from and pass the check. That
--      is a holding position, not a decision: the founder decides what happens
--      to them. To bring them under the gate, run
--        update private.consent_settings set enforced_from = '-infinity';
--      in a later migration, and they will be asked for a parent's email the
--      next time they open the app. No existing row is changed here.
--
-- What this does not do: verify that the person clicking the link really is
-- the parent. Rule 10 points to DigiLocker-backed verification for that; this
-- is an email link (method = 'email_link'), recorded as such in every row, so
-- moving to DigiLocker later adds a method rather than rewriting history.
-- Nor can it stop a student typing a false date of birth. Both are noted in
-- the PR.

-- ── 1. the student can read their consent rows, never write them ──────────
drop policy if exists "parental_consents: owner" on public.parental_consents;

create policy "parental_consents: owner reads" on public.parental_consents
  for select using ((select auth.uid()) = user_id);

-- status now also takes 'declined' and 'superseded' (an older pending request
-- replaced by a newer one). Free text since 0009; documented here.

-- ── 2. tokens and settings, service role only ─────────────────────────────
create table private.parental_consent_tokens (
  consent_id uuid primary key references public.parental_consents (id) on delete cascade,
  token_hash text not null unique,
  -- the link can GRANT until this moment; withdrawing never expires
  expires_at timestamptz not null
);
alter table private.parental_consent_tokens enable row level security;

create table private.consent_settings (
  id int primary key default 1 check (id = 1),
  -- accounts that finished onboarding before this moment are not gated yet
  enforced_from timestamptz not null
);
alter table private.consent_settings enable row level security;

insert into private.consent_settings (id, enforced_from) values (1, now())
  on conflict (id) do nothing;

revoke all on table private.parental_consent_tokens from anon, authenticated;
revoke all on table private.consent_settings from anon, authenticated;
grant select, insert, update, delete on table private.parental_consent_tokens to service_role;
grant select on table private.consent_settings to service_role;

-- ── 3. the rule ──────────────────────────────────────────────────────────
-- Definer because private.consent_settings is not readable by the student.
-- Reads only the caller's own profile and consent rows (auth.uid()) and
-- returns one boolean. Mirrored in lib/consent.ts for the pages; this is the
-- copy that actually guards the data.
create or replace function private.consent_satisfied()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    not exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and p.date_of_birth is not null
        -- under 18 today, in IST: their 18th birthday is still ahead
        and p.date_of_birth > ((now() at time zone 'Asia/Kolkata')::date - interval '18 years')::date
        and (
          p.onboarded_at is null
          or p.onboarded_at >= coalesce(
            (select s.enforced_from from private.consent_settings s where s.id = 1),
            '-infinity'::timestamptz
          )
        )
    )
    or exists (
      select 1 from public.parental_consents c
      where c.user_id = auth.uid() and c.status = 'granted'
    );
$$;

revoke all on function private.consent_satisfied() from public, anon;
grant execute on function private.consent_satisfied() to authenticated;

-- For pages and API routes: the same answer, asked as the signed-in user.
-- Invoker, so it adds no door of its own.
create or replace function public.parental_consent_satisfied()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select private.consent_satisfied();
$$;

revoke all on function public.parental_consent_satisfied() from public, anon;
grant execute on function public.parental_consent_satisfied() to authenticated;

-- Study data is invisible and unwritable until the rule passes. Restrictive,
-- so it ANDs with the owner policies and loosens nothing. profiles and
-- parental_consents are left out on purpose: onboarding must be able to save
-- the date of birth that decides whether consent is needed at all, and the
-- student must be able to see their own request's status.
do $$
declare
  t text;
begin
  foreach t in array array[
    'activity_days', 'mistakes', 'mistake_reviews', 'pyq_attempts',
    'syllabus_topics', 'habits', 'habit_logs', 'deadlines', 'focus_sessions',
    'ai_advice', 'ai_invocations'
  ] loop
    continue when to_regclass('public.' || t) is null;
    execute format(
      'create policy "parental consent required under 18" on public.%I
         as restrictive for all to authenticated
         using ((select private.consent_satisfied()))
         with check ((select private.consent_satisfied()))',
      t
    );
  end loop;
end $$;

-- ── 4. service-role functions the website calls ──────────────────────────

-- New request: supersede any pending one, store the hashed token, return 'ok'.
-- One a minute, five a day per student, so the form cannot be used to flood
-- someone's inbox.
create or replace function public.parental_consent_issue(p_user uuid, p_email text, p_hash text)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  recent int;
  latest timestamptz;
  new_id uuid;
begin
  if exists (select 1 from public.parental_consents where user_id = p_user and status = 'granted') then
    return 'already_granted';
  end if;

  select count(*), max(requested_at) into recent, latest
  from public.parental_consents
  where user_id = p_user and requested_at > now() - interval '1 day';
  if latest is not null and latest > now() - interval '60 seconds' then
    return 'too_soon';
  end if;
  if recent >= 5 then
    return 'too_many';
  end if;

  update public.parental_consents
     set status = 'superseded', responded_at = now()
   where user_id = p_user and status = 'pending';

  insert into public.parental_consents (user_id, guardian_email, method, status)
  values (p_user, lower(trim(p_email)), 'email_link', 'pending')
  returning id into new_id;

  insert into private.parental_consent_tokens (consent_id, token_hash, expires_at)
  values (new_id, p_hash, now() + interval '7 days');

  return 'ok';
end;
$$;

-- What the link points at, for the parent's page. No student data beyond the
-- request itself; the page looks up the student's email separately.
create or replace function public.parental_consent_lookup(p_hash text)
returns table (consent_id uuid, user_id uuid, status text, guardian_email text, requested_at timestamptz, expired boolean)
language sql
stable
security invoker
set search_path = ''
as $$
  select c.id, c.user_id, c.status, c.guardian_email, c.requested_at, t.expires_at < now()
  from private.parental_consent_tokens t
  join public.parental_consents c on c.id = t.consent_id
  where t.token_hash = p_hash;
$$;

-- The parent's answer. 'granted' and 'declined' only from pending and before
-- the link expires; 'withdrawn' only from granted, at any time.
create or replace function public.parental_consent_respond(p_hash text, p_decision text, p_evidence jsonb)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  cid uuid;
  exp timestamptz;
  c public.parental_consents%rowtype;
begin
  select t.consent_id, t.expires_at into cid, exp
  from private.parental_consent_tokens t
  where t.token_hash = p_hash;
  if not found then
    return 'none';
  end if;
  -- lock the row so two clicks at once cannot both answer
  select * into c from public.parental_consents where id = cid for update;

  if p_decision in ('granted', 'declined') then
    if c.status <> 'pending' then
      return 'not_pending';
    end if;
    if exp < now() then
      return 'expired';
    end if;
    update public.parental_consents
       set status = p_decision, responded_at = now(), evidence = p_evidence
     where id = c.id;
    return 'ok';
  elsif p_decision = 'withdrawn' then
    if c.status <> 'granted' then
      return 'not_granted';
    end if;
    update public.parental_consents
       set status = 'withdrawn',
           responded_at = now(),
           evidence = coalesce(evidence, '{}'::jsonb) || jsonb_build_object('withdrawal', p_evidence)
     where id = c.id;
    return 'ok';
  end if;
  return 'bad_decision';
end;
$$;

revoke all on function public.parental_consent_issue(uuid, text, text) from public, anon, authenticated;
revoke all on function public.parental_consent_lookup(text) from public, anon, authenticated;
revoke all on function public.parental_consent_respond(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.parental_consent_issue(uuid, text, text) to service_role;
grant execute on function public.parental_consent_lookup(text) to service_role;
grant execute on function public.parental_consent_respond(text, text, jsonb) to service_role;
