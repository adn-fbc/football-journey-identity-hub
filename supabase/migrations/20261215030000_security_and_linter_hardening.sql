-- ============================================================================
-- 1. Remove tautological read policies and restrict competitions and matches
-- ============================================================================

drop policy if exists "Competitions viewable by all authenticated users" on public.competitions;
drop policy if exists "Competitions viewable if published or organizer" on public.competitions;
drop policy if exists "Competitions viewable if published" on public.competitions;

create policy "Competitions viewable if published"
on public.competitions for select to anon
using (status in ('active', 'completed'));

create policy "Competitions viewable if published or organizer"
on public.competitions for select to authenticated
using (
  status in ('active', 'completed')
  or (select auth.uid()) = organizer_id
  or exists (
    select 1 from public.user_roles ur
    where ur.user_id = (select auth.uid())
      and ur.role in ('association', 'competition_organizer')
  )
);

drop policy if exists "Matches readable by all users" on public.matches;
drop policy if exists "Matches viewable if competition published or assigned" on public.matches;
drop policy if exists "Matches viewable if competition published" on public.matches;

create policy "Matches viewable if competition published"
on public.matches for select to anon
using (
  exists (
    select 1 from public.competitions c
    where c.id = matches.competition_id
      and c.status in ('active', 'completed')
  )
);

create policy "Matches viewable if competition published or assigned"
on public.matches for select to authenticated
using (
  exists (
    select 1 from public.competitions c
    where c.id = matches.competition_id
      and (
        c.status in ('active', 'completed')
        or c.organizer_id = (select auth.uid())
      )
  )
  or referee_id = (select auth.uid())
  or exists (
    select 1 from public.user_roles ur
    where ur.user_id = (select auth.uid())
      and ur.role = 'association'
  )
  or exists (
    select 1
    from public.organization_players op
    join public.organization_members om on om.organization_id = op.organization_id
    where op.team_id in (matches.home_team_id, matches.away_team_id)
      and om.user_id = (select auth.uid())
  )
  or exists (
    select 1
    from public.organization_players op
    where op.team_id in (matches.home_team_id, matches.away_team_id)
      and (select public.is_guardian_of_player(op.player_id))
  )
);

-- ============================================================================
-- 2. Add row-level access policies for junction tables
-- ============================================================================

drop policy if exists "Guardians can view and manage their own profile" on public.guardians;
create policy "Guardians can view and manage their own profile"
on public.guardians for all to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

revoke insert, update, delete on public.guardian_players from authenticated;
drop policy if exists "Guardians can view and manage their linked children" on public.guardian_players;
drop policy if exists "Guardians can view their linked children" on public.guardian_players;
create policy "Guardians can view their linked children"
on public.guardian_players for select to authenticated
using (
  exists (
    select 1 from public.guardians g
    where g.id = guardian_players.guardian_id
      and g.user_id = (select auth.uid())
  )
);

drop policy if exists "Users can view memberships in their organizations" on public.organization_members;
drop policy if exists "Org admins can manage members" on public.organization_members;
create policy "Users can view memberships in their organizations"
on public.organization_members for select to authenticated
using (
  user_id = (select auth.uid())
  or public.is_org_admin(organization_id)
);

create policy "Org admins can manage members"
on public.organization_members for all to authenticated
using (public.is_org_admin(organization_id))
with check (public.is_org_admin(organization_id));

drop policy if exists "Org admins, coaches and guardians can view player affiliations" on public.organization_players;
drop policy if exists "Org admins can manage player affiliations" on public.organization_players;
create policy "Org admins, coaches and guardians can view player affiliations"
on public.organization_players for select to authenticated
using (
  public.is_org_admin(organization_id)
  or public.is_guardian_of_player(player_id)
  or exists (
    select 1 from public.players p
    where p.id = organization_players.player_id
      and p.football_id in (
        select football_id from public.profiles where id = (select auth.uid())
      )
  )
);

create policy "Org admins can manage player affiliations"
on public.organization_players for all to authenticated
using (public.is_org_admin(organization_id))
with check (public.is_org_admin(organization_id));

-- Admins who can read a document in Storage must also be able to read its metadata.
drop policy if exists "Org admins can view affiliated players' identity documents" on public.identity_documents;
create policy "Org admins can view affiliated players' identity documents"
on public.identity_documents for select to authenticated
using (
  exists (
    select 1 from public.organization_players op
    where op.player_id = identity_documents.player_id
      and public.is_org_admin(op.organization_id)
  )
);

create or replace function public.is_org_admin(_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.organization_members om
    where om.organization_id = _org_id
      and om.user_id = (select auth.uid())
      and om.is_primary_admin
  );
$$;

-- ============================================================================
-- 3. Restrict execution of SECURITY DEFINER RPCs
-- ============================================================================

revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

revoke execute on function public.is_guardian_of_player(uuid) from public, anon;
grant execute on function public.is_guardian_of_player(uuid) to authenticated, service_role;

revoke execute on function public.is_org_admin(uuid) from public, anon;
grant execute on function public.is_org_admin(uuid) to authenticated, service_role;

revoke execute on function public.is_player_in_user_org(uuid) from public, anon;
grant execute on function public.is_player_in_user_org(uuid) to authenticated, service_role;

-- ============================================================================
-- 4. Index foreign keys for query performance
-- ============================================================================

create index if not exists idx_competitions_organizer_id on public.competitions(organizer_id);
create index if not exists idx_consent_grants_player_id on public.consent_grants(player_id);
create index if not exists idx_guardian_players_player_id on public.guardian_players(player_id);
create index if not exists idx_matches_competition_id on public.matches(competition_id);
create index if not exists idx_matches_home_team_id on public.matches(home_team_id);
create index if not exists idx_matches_away_team_id on public.matches(away_team_id);
create index if not exists idx_matches_referee_id on public.matches(referee_id);
create index if not exists idx_organization_members_organization_id on public.organization_members(organization_id);
create index if not exists idx_organization_members_user_id on public.organization_members(user_id);
create index if not exists idx_organization_players_organization_id on public.organization_players(organization_id);
create index if not exists idx_organization_players_player_id on public.organization_players(player_id);
create index if not exists idx_teams_organization_id on public.teams(organization_id);

-- ============================================================================
-- 5. Private Supabase Storage bucket for identity documents
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'identity-documents',
  'identity-documents',
  false,
  5242880,
  array['application/pdf', 'image/jpeg', 'image/png']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png'];

drop policy if exists "Guardians and players can upload identity documents" on storage.objects;
create policy "Guardians and players can upload identity documents"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'identity-documents'
  and case
    when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then (select public.is_guardian_of_player(((storage.foldername(name))[1])::uuid))
    else false
  end
);

drop policy if exists "Authorized users can read identity documents" on storage.objects;
create policy "Authorized users can read identity documents"
on storage.objects for select to authenticated
using (
  bucket_id = 'identity-documents'
  and (
    owner_id = (select auth.uid())::text
    or exists (
      select 1
      from public.identity_documents d
      join public.organization_players op on op.player_id = d.player_id
      where d.storage_path = storage.objects.name
        and public.is_org_admin(op.organization_id)
    )
  )
);