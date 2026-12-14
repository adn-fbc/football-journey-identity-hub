-- 1. Ekstensi UUID & Kriptografi
create extension if not exists "pgcrypto";

-- 2. Tipe Enum Peran Aplikasi
create type public.app_role as enum (
  'player',
  'parent',
  'coach',
  'org_admin',
  'competition_organizer',
  'referee',
  'scout',
  'association'
);

create type public.entity_status as enum (
  'active',
  'pending',
  'verified',
  'draft',
  'completed',
  'cancelled',
  'archived'
);

create type public.consent_scope as enum (
  'scouting_directory',
  'public_profile',
  'media_coverage',
  'medical_records',
  'competition_registration'
);

-- 3. Tabel Profil Pengguna (1:1 dengan auth.users)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  avatar_url text,
  phone text,
  city text,
  province text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

grant select, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create policy "Users can view their own profile"
on public.profiles for select to authenticated
using ((select auth.uid()) = id);

create policy "Users can update their own profile"
on public.profiles for update to authenticated
using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- 4. Tabel user_roles (Sesuai panduan keamanan; terpisah dari profile)
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);

grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

-- Fungsi Security Definer untuk cek peran tanpa rekursi RLS
create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = _user_id
      and role = _role
  );
$$;

revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create policy "Users can view their own assigned roles"
on public.user_roles for select to authenticated
using ((select auth.uid()) = user_id);
