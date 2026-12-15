create table if not exists public.role_application_review_events (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.role_applications(id) on delete cascade,
  reviewer_user_id uuid not null references auth.users(id) on delete restrict,
  decision text not null check (decision in ('approved', 'rejected', 'needs_revision')),
  review_note text,
  created_at timestamptz not null default now()
);

create index if not exists role_application_review_events_application_idx
  on public.role_application_review_events(application_id, created_at desc);

alter table public.role_application_review_events enable row level security;
revoke all on table public.role_application_review_events from anon, authenticated;
grant all on table public.role_application_review_events to service_role;

create or replace function private.apply_role_application_review(
  _application_id uuid,
  _reviewer_user_id uuid,
  _decision text,
  _review_note text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  _application public.role_applications%rowtype;
  _subject public.person_identities%rowtype;
begin
  select * into _application
  from public.role_applications
  where id = _application_id
  for update;

  if _application.id is null then
    raise exception 'ROLE_APPLICATION_NOT_FOUND';
  end if;
  if _application.status not in ('submitted', 'in_review', 'needs_revision') then
    raise exception 'ROLE_APPLICATION_NOT_REVIEWABLE';
  end if;

  select * into _subject
  from public.person_identities
  where id = _application.subject_identity_id;

  if _decision = 'approved' then
    if _subject.subject_kind = 'player' then
      raise exception 'MINOR_PLAYER_REVIEW_REQUIRES_PLAYER_LINK_WORKFLOW';
    end if;

    insert into public.user_roles (user_id, role)
    values (_application.applicant_user_id, _application.requested_role)
    on conflict (user_id, role) do nothing;

    update public.role_applications
    set status = 'approved',
        reviewed_by = _reviewer_user_id,
        reviewed_at = now(),
        review_note = nullif(btrim(_review_note), ''),
        updated_at = now()
    where id = _application.id;
  else
    update public.role_applications
    set status = _decision,
        reviewed_by = _reviewer_user_id,
        reviewed_at = now(),
        review_note = nullif(btrim(_review_note), ''),
        updated_at = now()
    where id = _application.id;
  end if;

  insert into public.role_application_review_events (
    application_id,
    reviewer_user_id,
    decision,
    review_note
  ) values (
    _application.id,
    _reviewer_user_id,
    _decision,
    nullif(btrim(_review_note), '')
  );

  return _decision;
end;
$$;

revoke all on function private.apply_role_application_review(uuid, uuid, text, text) from public, anon;
grant execute on function private.apply_role_application_review(uuid, uuid, text, text) to authenticated, service_role;

create or replace function public.review_role_application(
  _application_id uuid,
  _decision text,
  _review_note text default null
)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  _reviewer_id uuid;
begin
  if _decision not in ('approved', 'rejected', 'needs_revision') then
    raise exception 'INVALID_ROLE_APPLICATION_DECISION';
  end if;

  _reviewer_id := (select auth.uid());
  if _reviewer_id is null
    or not (select public.has_role(_reviewer_id, 'association')) then
    raise exception 'REVIEWER_FORBIDDEN';
  end if;

  return private.apply_role_application_review(
    _application_id,
    _reviewer_id,
    _decision,
    _review_note
  );
end;
$$;

revoke all on function public.review_role_application(uuid, text, text) from public, anon;
-- Reviewer association role invokes the invoker function; the private definer performs only the approved role grant/update.
grant execute on function public.review_role_application(uuid, text, text) to authenticated, service_role;
