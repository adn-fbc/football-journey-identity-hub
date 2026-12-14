-- 1. Tabel Pemain (Football Identity Persisten Seumur Hidup)
create table public.players (
  id uuid primary key default gen_random_uuid(),
  football_id text not null unique check (football_id ~ '^IDN-FB-[0-9]{4}-[0-9]{6}$'),
  full_name text not null,
  nickname text,
  date_of_birth date not null,
  birth_year integer generated always as (extract(year from date_of_birth)::int) stored,
  gender char(1) not null check (gender in ('M', 'F')),
  primary_position text not null check (primary_position in ('GK', 'DF', 'MF', 'FW')),
  dominant_foot text not null check (dominant_foot in ('Right', 'Left', 'Both')),
  photo_url text,
  verification_status public.entity_status not null default 'pending',
  scout_discoverable boolean not null default false, -- Default privat demi safeguarding
  created_at timestamptz not null default now()
);

create index players_football_id_idx on public.players (football_id);
create index players_dob_idx on public.players (date_of_birth);

grant select on public.players to authenticated, anon;
grant insert, update, delete on public.players to authenticated;
grant all on public.players to service_role;
alter table public.players enable row level security;

-- 2. Hubungan Wali / Orang Tua
create table public.guardians (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null unique,
  relationship_type text not null default 'Parent', -- 'Father', 'Mother', 'Legal Guardian'
  verified boolean not null default false,
  created_at timestamptz not null default now()
);

grant select, insert, update on public.guardians to authenticated;
grant all on public.guardians to service_role;
alter table public.guardians enable row level security;

-- 3. Pivot Wali - Anak (Bisa 1 anak memiliki >1 wali)
create table public.guardian_players (
  id uuid primary key default gen_random_uuid(),
  guardian_id uuid references public.guardians(id) on delete cascade not null,
  player_id uuid references public.players(id) on delete cascade not null,
  is_primary boolean not null default true,
  access_status text not null default 'minor_confirmed',
  created_at timestamptz not null default now(),
  unique (guardian_id, player_id)
);

grant select, insert, update, delete on public.guardian_players to authenticated;
grant all on public.guardian_players to service_role;
alter table public.guardian_players enable row level security;

-- Helper cek apakah user adalah wali sah pemain
create or replace function public.is_guardian_of_player(_player_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.guardian_players gp
    join public.guardians g on g.id = gp.guardian_id
    where gp.player_id = _player_id
      and g.user_id = (select auth.uid())
  );
$$;

grant execute on function public.is_guardian_of_player(uuid) to authenticated, service_role;

-- 4. Afiliasi Organisasi - Pemain (Hubungan, BUKAN Kepemilikan)
create table public.organization_players (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade not null,
  player_id uuid references public.players(id) on delete cascade not null,
  team_id uuid references public.teams(id) on delete set null,
  jersey_number integer,
  membership_status public.entity_status not null default 'active',
  start_date date not null default current_date,
  end_date date,
  created_at timestamptz not null default now(),
  unique (organization_id, player_id, start_date)
);

grant select, insert, update, delete on public.organization_players to authenticated;
grant all on public.organization_players to service_role;
alter table public.organization_players enable row level security;

-- Helper cek apakah pemain tergabung di organisasi user
create or replace function public.is_player_in_user_org(_player_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.organization_players op
    join public.organization_members om on om.organization_id = op.organization_id
    where op.player_id = _player_id
      and om.user_id = (select auth.uid())
      and op.membership_status = 'active'
  );
$$;

grant execute on function public.is_player_in_user_org(uuid) to authenticated, service_role;

-- RLS untuk Profil Pemain
create policy "Players can be read by their guardians, club staff, or if discoverable"
on public.players for select to authenticated
using (
  public.is_guardian_of_player(id)
  or public.is_player_in_user_org(id)
  or (scout_discoverable = true and (select public.has_role((select auth.uid()), 'scout')))
  or (select public.has_role((select auth.uid()), 'association'))
);

create policy "Guardians can update their child's base profile"
on public.players for update to authenticated
using (public.is_guardian_of_player(id))
with check (public.is_guardian_of_player(id));
