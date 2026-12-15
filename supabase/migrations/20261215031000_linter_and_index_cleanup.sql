-- ============================================================================
-- 1. Index foreign keys flagged by the database advisor
-- ============================================================================

create index if not exists idx_identity_documents_verified_by
  on public.identity_documents(verified_by);

create index if not exists idx_organization_players_team_id
  on public.organization_players(team_id);

-- ============================================================================
-- 2. Use SECURITY INVOKER for public RLS helpers
-- ============================================================================

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security invoker
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = _user_id
      and role = _role
  );
$$;

create or replace function public.is_guardian_of_player(_player_id uuid)
returns boolean
language sql
stable
security invoker
set search_path = public
as $$
  select exists (
    select 1
    from public.guardians g
    join public.guardian_players gp on gp.guardian_id = g.id
    where gp.player_id = _player_id
      and g.user_id = (select auth.uid())
  );
$$;

-- organization_members policies call is_org_admin. Keep the table lookup in a
-- non-exposed helper to avoid recursive RLS while the public wrapper is invoker.
create schema if not exists private;
grant usage on schema private to anon, authenticated, service_role;

create or replace function private.is_primary_org_admin(_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_members om
    where om.organization_id = _org_id
      and om.user_id = (select auth.uid())
      and om.is_primary_admin
  );
$$;

revoke all on function private.is_primary_org_admin(uuid) from public, anon;
grant execute on function private.is_primary_org_admin(uuid) to anon, authenticated, service_role;

create or replace function public.is_org_admin(_org_id uuid)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select private.is_primary_org_admin(_org_id);
$$;

create or replace function public.is_player_in_user_org(_player_id uuid)
returns boolean
language sql
stable
security invoker
set search_path = public
as $$
  select exists (
    select 1
    from public.organization_members om
    join public.organization_players op on op.organization_id = om.organization_id
    where op.player_id = _player_id
      and om.user_id = (select auth.uid())
      and op.membership_status = 'active'
  );
$$;

revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

revoke execute on function public.is_guardian_of_player(uuid) from public, anon;
grant execute on function public.is_guardian_of_player(uuid) to authenticated, service_role;

revoke execute on function public.is_org_admin(uuid) from public, anon;
grant execute on function public.is_org_admin(uuid) to anon, authenticated, service_role;

revoke execute on function public.is_player_in_user_org(uuid) from public, anon;
grant execute on function public.is_player_in_user_org(uuid) to authenticated, service_role;

-- ============================================================================
-- 3. Remove overlapping permissive SELECT policies
-- ============================================================================

-- 3.1 Competitions: write access no longer uses an ALL policy that overlaps SELECT.
drop policy if exists "Organizers can manage their competitions" on public.competitions;

create policy "Organizers can insert competitions"
on public.competitions for insert to authenticated
with check (
  (select auth.uid()) = organizer_id
  or exists (
    select 1 from public.user_roles ur
    where ur.user_id = (select auth.uid())
      and ur.role in ('association', 'competition_organizer')
  )
);

create policy "Organizers can update their competitions"
on public.competitions for update to authenticated
using (
  (select auth.uid()) = organizer_id
  or exists (
    select 1 from public.user_roles ur
    where ur.user_id = (select auth.uid())
      and ur.role in ('association', 'competition_organizer')
  )
)
with check (
  (select auth.uid()) = organizer_id
  or exists (
    select 1 from public.user_roles ur
    where ur.user_id = (select auth.uid())
      and ur.role in ('association', 'competition_organizer')
  )
);

create policy "Organizers can delete their competitions"
on public.competitions for delete to authenticated
using (
  (select auth.uid()) = organizer_id
  or exists (
    select 1 from public.user_roles ur
    where ur.user_id = (select auth.uid())
      and ur.role in ('association', 'competition_organizer')
  )
);

-- 3.2 Organization members: split writes from the SELECT policy.
drop policy if exists "Org admins can manage members" on public.organization_members;

create policy "Org admins can insert members"
on public.organization_members for insert to authenticated
with check (public.is_org_admin(organization_id));

create policy "Org admins can update members"
on public.organization_members for update to authenticated
using (public.is_org_admin(organization_id))
with check (public.is_org_admin(organization_id));

create policy "Org admins can delete members"
on public.organization_members for delete to authenticated
using (public.is_org_admin(organization_id));

-- 3.3 Organization players: include organization members using the existing
-- membership relation; this also lets the invoker helper see active affiliations.
drop policy if exists "Org admins, coaches and guardians can view player affiliations" on public.organization_players;
drop policy if exists "Org admins can manage player affiliations" on public.organization_players;

create policy "Org admins, coaches and guardians can view player affiliations"
on public.organization_players for select to authenticated
using (
  public.is_org_admin(organization_id)
  or public.is_guardian_of_player(player_id)
  or exists (
    select 1
    from public.organization_members om
    where om.organization_id = organization_players.organization_id
      and om.user_id = (select auth.uid())
  )
);

create policy "Org admins can insert player affiliations"
on public.organization_players for insert to authenticated
with check (public.is_org_admin(organization_id));

create policy "Org admins can update player affiliations"
on public.organization_players for update to authenticated
using (public.is_org_admin(organization_id))
with check (public.is_org_admin(organization_id));

create policy "Org admins can delete player affiliations"
on public.organization_players for delete to authenticated
using (public.is_org_admin(organization_id));

-- 3.4 Identity documents: combine all SELECT access into one policy.
drop policy if exists "Guardians can view their players' identity documents" on public.identity_documents;
drop policy if exists "Officials can view all identity documents for verification" on public.identity_documents;
drop policy if exists "Org admins can view affiliated players' identity documents" on public.identity_documents;
drop policy if exists "Authorized parties can view identity documents" on public.identity_documents;

create policy "Authorized parties can view identity documents"
on public.identity_documents for select to authenticated
using (
  public.is_guardian_of_player(player_id)
  or exists (
    select 1
    from public.organization_players op
    where op.player_id = identity_documents.player_id
      and public.is_org_admin(op.organization_id)
  )
  or exists (
    select 1 from public.user_roles ur
    where ur.user_id = (select auth.uid())
      and ur.role in ('association', 'competition_organizer', 'referee')
  )
);