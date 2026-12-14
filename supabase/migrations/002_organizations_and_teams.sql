-- 1. Organisasi / SSB / Akademi Sepak Bola
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  short_name text not null,
  org_type text not null check (org_type in ('SSB', 'Academy', 'Club')),
  city text not null,
  province text not null,
  founded_year integer not null,
  verification_status public.entity_status not null default 'pending',
  crest_color text not null default '210', -- Hue angle OKLCH
  home_venue text,
  description text,
  created_at timestamptz not null default now()
);

grant select on public.organizations to authenticated, anon;
grant insert, update, delete on public.organizations to authenticated;
grant all on public.organizations to service_role;
alter table public.organizations enable row level security;

-- 2. Anggota Staf / Pengurus Organisasi (Menghubungkan user dengan org)
create table public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  role_title text not null default 'Staff',
  is_primary_admin boolean not null default false,
  joined_at timestamptz not null default now(),
  unique (organization_id, user_id)
);

grant select on public.organization_members to authenticated;
grant insert, update, delete on public.organization_members to authenticated;
grant all on public.organization_members to service_role;
alter table public.organization_members enable row level security;

-- Helper cek staf admin organisasi
create or replace function public.is_org_admin(_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.organization_members
    where organization_id = _org_id
      and user_id = (select auth.uid())
  );
$$;

grant execute on function public.is_org_admin(uuid) to authenticated, service_role;

-- Kebijakan RLS Organisasi
create policy "Public can view verified organizations"
on public.organizations for select to anon, authenticated
using (verification_status = 'verified' or public.is_org_admin(id));

create policy "Org admins can update organization profile"
on public.organizations for update to authenticated
using (public.is_org_admin(id)) with check (public.is_org_admin(id));

-- 3. Tim dalam Organisasi
create table public.teams (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade not null,
  name text not null,
  age_category text not null, -- 'U10', 'U12', dll.
  season text not null,
  head_coach_name text not null,
  status public.entity_status not null default 'active',
  created_at timestamptz not null default now()
);

grant select on public.teams to authenticated, anon;
grant insert, update, delete on public.teams to authenticated;
grant all on public.teams to service_role;
alter table public.teams enable row level security;

create policy "Teams are readable by all authenticated users"
on public.teams for select to authenticated, anon
using (true);

create policy "Org admins manage their teams"
on public.teams for all to authenticated
using (public.is_org_admin(organization_id))
with check (public.is_org_admin(organization_id));
