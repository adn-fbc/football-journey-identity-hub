-- 1. Izin Konsen Wali (Consent Grants)
create table public.consent_grants (
  id uuid primary key default gen_random_uuid(),
  guardian_id uuid references public.guardians(id) on delete cascade not null,
  player_id uuid references public.players(id) on delete cascade not null,
  scope public.consent_scope not null,
  granted boolean not null default true,
  granted_at timestamptz not null default now(),
  expires_at timestamptz,
  notes text,
  unique (guardian_id, player_id, scope)
);

grant select, insert, update on public.consent_grants to authenticated;
grant all on public.consent_grants to service_role;
alter table public.consent_grants enable row level security;

create policy "Guardians manage their children consents"
on public.consent_grants for all to authenticated
using (
  exists (
    select 1 from public.guardians g
    where g.id = guardian_id and g.user_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1 from public.guardians g
    where g.id = guardian_id and g.user_id = (select auth.uid())
  )
);

-- 2. Football Journey Events (Riwayat Paspor Pemain Persisten)
create table public.player_journey_events (
  id uuid primary key default gen_random_uuid(),
  player_id uuid references public.players(id) on delete cascade not null,
  event_type text not null check (event_type in (
    'registration', 'team_assignment', 'competition_debut', 'trophy',
    'individual_award', 'transfer_affiliation', 'license_verification'
  )),
  title text not null,
  organization_name text not null,
  event_date date not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index journey_player_date_idx on public.player_journey_events (player_id, event_date desc);

grant select on public.player_journey_events to authenticated;
grant insert on public.player_journey_events to authenticated;
grant all on public.player_journey_events to service_role;
alter table public.player_journey_events enable row level security;

create policy "Journey events readable by guardian, affiliated club, and association"
on public.player_journey_events for select to authenticated
using (
  public.is_guardian_of_player(player_id)
  or public.is_player_in_user_org(player_id)
  or (select public.has_role((select auth.uid()), 'association'))
);
