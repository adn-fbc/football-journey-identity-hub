-- ============================================================================
-- 1. Team coach assignments provide the scope used by operational RLS.
-- ============================================================================

-- Replace the earlier policy's reference to the nonexistent profiles.football_id.
drop policy if exists "Org admins, coaches and guardians can view player affiliations"
  on public.organization_players;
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

create table if not exists public.team_coach_assignments (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  coach_user_id uuid not null references auth.users(id) on delete cascade,
  is_active boolean not null default true,
  assigned_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  unique (team_id, coach_user_id)
);

create index if not exists idx_team_coach_assignments_coach_user_id
  on public.team_coach_assignments(coach_user_id);

alter table public.team_coach_assignments enable row level security;
revoke all on table public.team_coach_assignments from anon, authenticated;
grant select, insert, update, delete on public.team_coach_assignments to authenticated;
grant all on public.team_coach_assignments to service_role;

drop policy if exists "Coaches and org admins can view team assignments" on public.team_coach_assignments;
create policy "Coaches and org admins can view team assignments"
on public.team_coach_assignments for select to authenticated
using (
  coach_user_id = (select auth.uid())
  or exists (
    select 1 from public.teams t
    where t.id = team_coach_assignments.team_id
      and public.is_org_admin(t.organization_id)
  )
);

drop policy if exists "Org admins can insert team coach assignments" on public.team_coach_assignments;
create policy "Org admins can insert team coach assignments"
on public.team_coach_assignments for insert to authenticated
with check (
  assigned_by = (select auth.uid())
  and exists (
    select 1
    from public.teams t
    join public.organization_members om on om.organization_id = t.organization_id
    where t.id = team_coach_assignments.team_id
      and om.user_id = team_coach_assignments.coach_user_id
      and public.is_org_admin(t.organization_id)
  )
);

drop policy if exists "Org admins can update team coach assignments" on public.team_coach_assignments;
create policy "Org admins can update team coach assignments"
on public.team_coach_assignments for update to authenticated
using (
  exists (
    select 1 from public.teams t
    where t.id = team_coach_assignments.team_id
      and public.is_org_admin(t.organization_id)
  )
)
with check (
  assigned_by = (select auth.uid())
  and exists (
    select 1
    from public.teams t
    join public.organization_members om on om.organization_id = t.organization_id
    where t.id = team_coach_assignments.team_id
      and om.user_id = team_coach_assignments.coach_user_id
      and public.is_org_admin(t.organization_id)
  )
);

drop policy if exists "Org admins can delete team coach assignments" on public.team_coach_assignments;
create policy "Org admins can delete team coach assignments"
on public.team_coach_assignments for delete to authenticated
using (
  exists (
    select 1 from public.teams t
    where t.id = team_coach_assignments.team_id
      and public.is_org_admin(t.organization_id)
  )
);

-- ============================================================================
-- 2. Finance and payments
-- ============================================================================

create table if not exists public.fee_plans (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  title text not null,
  description text,
  amount_idr integer not null check (amount_idr >= 0),
  billing_cycle text not null check (billing_cycle in ('monthly', 'quarterly', 'annual', 'one_time')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_fee_plans_organization_id
  on public.fee_plans(organization_id);

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  fee_plan_id uuid references public.fee_plans(id) on delete set null,
  player_id uuid not null references public.players(id) on delete cascade,
  guardian_user_id uuid not null references auth.users(id) on delete cascade,
  amount_idr integer not null check (amount_idr >= 0),
  status text not null default 'unpaid'
    check (status in ('unpaid', 'pending_verification', 'paid', 'overdue', 'cancelled')),
  due_date date not null,
  paid_at timestamptz,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists idx_invoices_organization_id on public.invoices(organization_id);
create index if not exists idx_invoices_player_id on public.invoices(player_id);
create index if not exists idx_invoices_guardian_user_id on public.invoices(guardian_user_id);

alter table public.fee_plans enable row level security;
alter table public.invoices enable row level security;
revoke all on table public.fee_plans, public.invoices from anon, authenticated;
grant select, insert, update, delete on public.fee_plans, public.invoices to authenticated;
grant all on public.fee_plans, public.invoices to service_role;

drop policy if exists "Org admins can manage fee plans" on public.fee_plans;
create policy "Org admins can manage fee plans"
on public.fee_plans for all to authenticated
using (public.is_org_admin(organization_id))
with check (public.is_org_admin(organization_id));

drop policy if exists "Org admins and guardians can view invoices" on public.invoices;
create policy "Org admins and guardians can view invoices"
on public.invoices for select to authenticated
using (
  public.is_org_admin(organization_id)
  or guardian_user_id = (select auth.uid())
);

drop policy if exists "Org admins can insert invoices" on public.invoices;
create policy "Org admins can insert invoices"
on public.invoices for insert to authenticated
with check (public.is_org_admin(organization_id));

drop policy if exists "Org admins can update invoices" on public.invoices;
create policy "Org admins can update invoices"
on public.invoices for update to authenticated
using (public.is_org_admin(organization_id))
with check (public.is_org_admin(organization_id));

drop policy if exists "Org admins can delete invoices" on public.invoices;
create policy "Org admins can delete invoices"
on public.invoices for delete to authenticated
using (public.is_org_admin(organization_id));

-- ============================================================================
-- 3. Training library and sessions
-- ============================================================================

create table if not exists public.drills (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade,
  title text not null,
  category text not null check (category in ('technical', 'tactical', 'physical', 'mental_social')),
  difficulty text not null default 'intermediate'
    check (difficulty in ('beginner', 'intermediate', 'advanced')),
  duration_minutes integer not null check (duration_minutes > 0),
  intensity text not null default 'medium' check (intensity in ('low', 'medium', 'high')),
  description text not null,
  coaching_points text[] not null default '{}',
  created_at timestamptz not null default now()
);

create index if not exists idx_drills_organization_id on public.drills(organization_id);

create table if not exists public.training_sessions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  coach_user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  session_date date not null,
  start_time time not null,
  end_time time not null,
  pitch_area text not null,
  focus_area text not null,
  drill_ids uuid[] not null default '{}',
  status text not null default 'scheduled'
    check (status in ('scheduled', 'in_progress', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  check (end_time > start_time)
);

create index if not exists idx_training_sessions_organization_id
  on public.training_sessions(organization_id);
create index if not exists idx_training_sessions_team_id
  on public.training_sessions(team_id);
create index if not exists idx_training_sessions_coach_user_id
  on public.training_sessions(coach_user_id);
create index if not exists idx_training_sessions_date_team
  on public.training_sessions(team_id, session_date);

-- Coach notes are kept out of the participant-visible session row.
create table if not exists public.training_session_staff_notes (
  session_id uuid primary key references public.training_sessions(id) on delete cascade,
  notes text not null,
  updated_by uuid not null references auth.users(id) on delete restrict default auth.uid(),
  updated_at timestamptz not null default now()
);

alter table public.drills enable row level security;
alter table public.training_sessions enable row level security;
alter table public.training_session_staff_notes enable row level security;
revoke all on table public.drills, public.training_sessions, public.training_session_staff_notes from anon, authenticated;
grant select, insert, update, delete on table public.drills, public.training_sessions, public.training_session_staff_notes to authenticated;
grant all on table public.drills, public.training_sessions, public.training_session_staff_notes to service_role;

drop policy if exists "Drills viewable by org members or global templates" on public.drills;
create policy "Drills viewable by org members or global templates"
on public.drills for select to authenticated
using (
  organization_id is null
  or exists (
    select 1 from public.organization_members om
    where om.organization_id = drills.organization_id
      and om.user_id = (select auth.uid())
  )
);

drop policy if exists "Org staff can insert drills" on public.drills;
create policy "Org staff can insert drills"
on public.drills for insert to authenticated
with check (
  organization_id is not null
  and (
    public.is_org_admin(organization_id)
    or exists (
      select 1
      from public.teams t
      join public.team_coach_assignments tca on tca.team_id = t.id
      where t.organization_id = drills.organization_id
        and tca.coach_user_id = (select auth.uid())
        and tca.is_active
    )
  )
);

drop policy if exists "Org staff can update drills" on public.drills;
create policy "Org staff can update drills"
on public.drills for update to authenticated
using (
  organization_id is not null
  and (
    public.is_org_admin(organization_id)
    or exists (
      select 1
      from public.teams t
      join public.team_coach_assignments tca on tca.team_id = t.id
      where t.organization_id = drills.organization_id
        and tca.coach_user_id = (select auth.uid())
        and tca.is_active
    )
  )
)
with check (
  organization_id is not null
  and (
    public.is_org_admin(organization_id)
    or exists (
      select 1
      from public.teams t
      join public.team_coach_assignments tca on tca.team_id = t.id
      where t.organization_id = drills.organization_id
        and tca.coach_user_id = (select auth.uid())
        and tca.is_active
    )
  )
);

drop policy if exists "Org staff can delete drills" on public.drills;
create policy "Org staff can delete drills"
on public.drills for delete to authenticated
using (
  organization_id is not null
  and (
    public.is_org_admin(organization_id)
    or exists (
      select 1
      from public.teams t
      join public.team_coach_assignments tca on tca.team_id = t.id
      where t.organization_id = drills.organization_id
        and tca.coach_user_id = (select auth.uid())
        and tca.is_active
    )
  )
);

drop policy if exists "Assigned coaches and org admins can view training sessions" on public.training_sessions;
create policy "Assigned coaches and org admins can view training sessions"
on public.training_sessions for select to authenticated
using (
  public.is_org_admin(organization_id)
  or exists (
    select 1 from public.team_coach_assignments tca
    where tca.team_id = training_sessions.team_id
      and tca.coach_user_id = (select auth.uid())
      and tca.is_active
  )
);

drop policy if exists "Assigned coaches and org admins can insert training sessions" on public.training_sessions;
create policy "Assigned coaches and org admins can insert training sessions"
on public.training_sessions for insert to authenticated
with check (
  exists (
    select 1
    from public.teams t
    join public.team_coach_assignments tca on tca.team_id = t.id
    where t.id = training_sessions.team_id
      and t.organization_id = training_sessions.organization_id
      and tca.coach_user_id = training_sessions.coach_user_id
      and tca.is_active
      and (
        public.is_org_admin(training_sessions.organization_id)
        or tca.coach_user_id = (select auth.uid())
      )
  )
);

drop policy if exists "Assigned coaches and org admins can update training sessions" on public.training_sessions;
create policy "Assigned coaches and org admins can update training sessions"
on public.training_sessions for update to authenticated
using (
  public.is_org_admin(organization_id)
  or exists (
    select 1 from public.team_coach_assignments tca
    where tca.team_id = training_sessions.team_id
      and tca.coach_user_id = (select auth.uid())
      and tca.is_active
  )
)
with check (
  exists (
    select 1
    from public.teams t
    join public.team_coach_assignments tca on tca.team_id = t.id
    where t.id = training_sessions.team_id
      and t.organization_id = training_sessions.organization_id
      and tca.coach_user_id = training_sessions.coach_user_id
      and tca.is_active
      and (
        public.is_org_admin(training_sessions.organization_id)
        or tca.coach_user_id = (select auth.uid())
      )
  )
);

drop policy if exists "Assigned coaches and org admins can delete training sessions" on public.training_sessions;
create policy "Assigned coaches and org admins can delete training sessions"
on public.training_sessions for delete to authenticated
using (
  public.is_org_admin(organization_id)
  or exists (
    select 1 from public.team_coach_assignments tca
    where tca.team_id = training_sessions.team_id
      and tca.coach_user_id = (select auth.uid())
      and tca.is_active
  )
);

drop policy if exists "Assigned coaches and org admins can read staff notes" on public.training_session_staff_notes;
create policy "Assigned coaches and org admins can read staff notes"
on public.training_session_staff_notes for select to authenticated
using (
  exists (
    select 1 from public.training_sessions ts
    where ts.id = training_session_staff_notes.session_id
      and (
        public.is_org_admin(ts.organization_id)
        or exists (
          select 1 from public.team_coach_assignments tca
          where tca.team_id = ts.team_id
            and tca.coach_user_id = (select auth.uid())
            and tca.is_active
        )
      )
  )
);

drop policy if exists "Assigned coaches and org admins can insert staff notes" on public.training_session_staff_notes;
create policy "Assigned coaches and org admins can insert staff notes"
on public.training_session_staff_notes for insert to authenticated
with check (
  updated_by = (select auth.uid())
  and exists (
    select 1 from public.training_sessions ts
    where ts.id = training_session_staff_notes.session_id
      and (
        public.is_org_admin(ts.organization_id)
        or exists (
          select 1 from public.team_coach_assignments tca
          where tca.team_id = ts.team_id
            and tca.coach_user_id = (select auth.uid())
            and tca.is_active
        )
      )
  )
);

drop policy if exists "Assigned coaches and org admins can update staff notes" on public.training_session_staff_notes;
create policy "Assigned coaches and org admins can update staff notes"
on public.training_session_staff_notes for update to authenticated
using (
  exists (
    select 1 from public.training_sessions ts
    where ts.id = training_session_staff_notes.session_id
      and (
        public.is_org_admin(ts.organization_id)
        or exists (
          select 1 from public.team_coach_assignments tca
          where tca.team_id = ts.team_id
            and tca.coach_user_id = (select auth.uid())
            and tca.is_active
        )
      )
  )
)
with check (
  updated_by = (select auth.uid())
  and exists (
    select 1 from public.training_sessions ts
    where ts.id = training_session_staff_notes.session_id
      and (
        public.is_org_admin(ts.organization_id)
        or exists (
          select 1 from public.team_coach_assignments tca
          where tca.team_id = ts.team_id
            and tca.coach_user_id = (select auth.uid())
            and tca.is_active
        )
      )
  )
);

drop policy if exists "Assigned coaches and org admins can delete staff notes" on public.training_session_staff_notes;
create policy "Assigned coaches and org admins can delete staff notes"
on public.training_session_staff_notes for delete to authenticated
using (
  exists (
    select 1 from public.training_sessions ts
    where ts.id = training_session_staff_notes.session_id
      and (
        public.is_org_admin(ts.organization_id)
        or exists (
          select 1 from public.team_coach_assignments tca
          where tca.team_id = ts.team_id
            and tca.coach_user_id = (select auth.uid())
            and tca.is_active
        )
      )
  )
);

-- ============================================================================
-- 4. Player development assessments
-- ============================================================================

create table if not exists public.player_evaluations (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players(id) on delete cascade,
  coach_user_id uuid not null references auth.users(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  period text not null,
  technical_score numeric(3,1) not null check (technical_score between 1.0 and 10.0),
  tactical_score numeric(3,1) not null check (tactical_score between 1.0 and 10.0),
  physical_score numeric(3,1) not null check (physical_score between 1.0 and 10.0),
  mental_social_score numeric(3,1) not null check (mental_social_score between 1.0 and 10.0),
  strengths text[] not null default '{}',
  areas_for_growth text[] not null default '{}',
  coach_notes text,
  status text not null default 'draft' check (status in ('draft', 'published')),
  published_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_player_evaluations_player_id
  on public.player_evaluations(player_id);
create index if not exists idx_player_evaluations_organization_id
  on public.player_evaluations(organization_id);
create index if not exists idx_player_evaluations_coach_user_id
  on public.player_evaluations(coach_user_id);

alter table public.player_evaluations enable row level security;
revoke all on table public.player_evaluations from anon, authenticated;
grant select, insert, update, delete on public.player_evaluations to authenticated;
grant all on public.player_evaluations to service_role;

-- Guardian/player visibility is intentionally absent until account mapping,
-- consent scope, and the formal assessment publication rules are approved.
drop policy if exists "Assigned coaches and org admins can view player evaluations" on public.player_evaluations;
create policy "Assigned coaches and org admins can view player evaluations"
on public.player_evaluations for select to authenticated
using (
  public.is_org_admin(organization_id)
  or exists (
    select 1
    from public.organization_players op
    join public.team_coach_assignments tca on tca.team_id = op.team_id
    where op.organization_id = player_evaluations.organization_id
      and op.player_id = player_evaluations.player_id
      and op.membership_status = 'active'
      and tca.coach_user_id = player_evaluations.coach_user_id
      and tca.coach_user_id = (select auth.uid())
      and tca.is_active
  )
);

drop policy if exists "Assigned coaches and org admins can insert player evaluations" on public.player_evaluations;
create policy "Assigned coaches and org admins can insert player evaluations"
on public.player_evaluations for insert to authenticated
with check (
  coach_user_id = (select auth.uid())
  and exists (
    select 1
    from public.organization_players op
    join public.team_coach_assignments tca on tca.team_id = op.team_id
    where op.organization_id = player_evaluations.organization_id
      and op.player_id = player_evaluations.player_id
      and op.membership_status = 'active'
      and tca.coach_user_id = (select auth.uid())
      and tca.is_active
  )
  or (
    public.is_org_admin(organization_id)
    and exists (
      select 1 from public.organization_players op
      where op.organization_id = player_evaluations.organization_id
        and op.player_id = player_evaluations.player_id
        and op.membership_status = 'active'
    )
  )
);

drop policy if exists "Assigned coaches and org admins can update player evaluations" on public.player_evaluations;
create policy "Assigned coaches and org admins can update player evaluations"
on public.player_evaluations for update to authenticated
using (
  public.is_org_admin(organization_id)
  or (
    coach_user_id = (select auth.uid())
    and exists (
      select 1
      from public.organization_players op
      join public.team_coach_assignments tca on tca.team_id = op.team_id
      where op.organization_id = player_evaluations.organization_id
        and op.player_id = player_evaluations.player_id
        and op.membership_status = 'active'
        and tca.coach_user_id = (select auth.uid())
        and tca.is_active
    )
  )
)
with check (
  public.is_org_admin(organization_id)
  or (
    coach_user_id = (select auth.uid())
    and exists (
      select 1
      from public.organization_players op
      join public.team_coach_assignments tca on tca.team_id = op.team_id
      where op.organization_id = player_evaluations.organization_id
        and op.player_id = player_evaluations.player_id
        and op.membership_status = 'active'
        and tca.coach_user_id = (select auth.uid())
        and tca.is_active
    )
  )
);

drop policy if exists "Assigned coaches and org admins can delete player evaluations" on public.player_evaluations;
create policy "Assigned coaches and org admins can delete player evaluations"
on public.player_evaluations for delete to authenticated
using (
  public.is_org_admin(organization_id)
  or (
    coach_user_id = (select auth.uid())
    and exists (
      select 1
      from public.organization_players op
      join public.team_coach_assignments tca on tca.team_id = op.team_id
      where op.organization_id = player_evaluations.organization_id
        and op.player_id = player_evaluations.player_id
        and op.membership_status = 'active'
        and tca.coach_user_id = (select auth.uid())
        and tca.is_active
    )
  )
);