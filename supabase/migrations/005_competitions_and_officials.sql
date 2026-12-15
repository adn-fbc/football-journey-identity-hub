-- 1. Kompetisi / Turnamen
create table public.competitions (
  id uuid primary key default gen_random_uuid(),
  organizer_id uuid references auth.users(id) not null,
  name text not null,
  season text not null,
  start_date date not null,
  end_date date not null,
  venue text not null,
  status public.entity_status not null default 'draft',
  association_sanction_status text not null default 'pending', -- 'pending', 'approved', 'rejected'
  created_at timestamptz not null default now()
);

grant select on public.competitions to authenticated, anon;
grant insert, update, delete on public.competitions to authenticated;
grant all on public.competitions to service_role;
alter table public.competitions enable row level security;

create policy "Competitions viewable by all authenticated users"
on public.competitions for select to authenticated, anon
using (true);

create policy "Organizers can manage their competitions"
on public.competitions for all to authenticated
using (organizer_id = (select auth.uid()))
with check (organizer_id = (select auth.uid()));

-- 2. Pertandingan (Matches)
create table public.matches (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid references public.competitions(id) on delete cascade not null,
  home_team_id uuid references public.teams(id) not null,
  away_team_id uuid references public.teams(id) not null,
  scheduled_at timestamptz not null,
  venue text not null,
  home_score integer default 0,
  away_score integer default 0,
  status text not null default 'scheduled'
    check (status in ('scheduled', 'live', 'completed', 'cancelled')),
  referee_id uuid references auth.users(id),
  match_report jsonb default '{}'::jsonb,
  created_at timestamptz not null default now()
);

grant select on public.matches to authenticated, anon;
grant insert, update, delete on public.matches to authenticated;
grant all on public.matches to service_role;
alter table public.matches enable row level security;

create policy "Matches readable by all users"
on public.matches for select to authenticated, anon
using (true);

create policy "Assigned referee can submit score report"
on public.matches for update to authenticated
using (referee_id = (select auth.uid()))
with check (referee_id = (select auth.uid()));
