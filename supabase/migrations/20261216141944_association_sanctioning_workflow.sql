create table public.associations (
	id uuid primary key default gen_random_uuid(),
	code text not null unique check (length(btrim(code)) between 2 and 40),
	name text not null check (length(btrim(name)) between 2 and 160),
	province text not null check (length(btrim(province)) between 2 and 100),
	status text not null default 'active' check (status in ('active', 'inactive')),
	created_at timestamptz not null default now()
);

insert into public.associations (code, name, province)
values ('PSSI-SULSEL', 'PSSI Sulawesi Selatan', 'Sulawesi Selatan')
on conflict (code) do update
set name = excluded.name,
	province = excluded.province,
	status = 'active';

create table public.association_memberships (
	id uuid primary key default gen_random_uuid(),
	association_id uuid not null references public.associations(id) on delete restrict,
	user_id uuid not null references auth.users(id) on delete restrict,
	membership_status text not null default 'active'
		check (membership_status in ('active', 'suspended', 'revoked')),
	valid_from date not null default current_date,
	valid_until date,
	assignment_source text not null default 'manual'
		check (assignment_source in ('manual', 'legacy_role_backfill')),
	assigned_by uuid references auth.users(id) on delete set null,
	created_at timestamptz not null default now(),
	unique (association_id, user_id),
	check (valid_until is null or valid_until >= valid_from)
);

create index association_memberships_active_user_idx
	on public.association_memberships (user_id, association_id, valid_from, valid_until)
	where membership_status = 'active';

insert into public.association_memberships (
	association_id,
	user_id,
	assignment_source
)
select association.id, role_assignment.user_id, 'legacy_role_backfill'
from public.associations association
join public.user_roles role_assignment on role_assignment.role = 'association'
where association.code = 'PSSI-SULSEL'
on conflict (association_id, user_id) do nothing;

alter table public.associations enable row level security;
alter table public.association_memberships enable row level security;

revoke all on table public.associations from anon, authenticated;
revoke all on table public.association_memberships from anon, authenticated;
grant select on table public.associations to authenticated;
grant all on table public.associations to service_role;
grant all on table public.association_memberships to service_role;

create policy "Authenticated users can read association labels"
	on public.associations for select to authenticated
	using (true);

create or replace function private.is_active_association_official(
	_association_id uuid,
	_user_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
	select _user_id = (select auth.uid()) and exists (
		select 1
		from public.association_memberships membership
		join public.user_roles role_assignment
			on role_assignment.user_id = membership.user_id
		 and role_assignment.role = 'association'
		where membership.association_id = _association_id
			and membership.user_id = _user_id
			and membership.membership_status = 'active'
			and membership.valid_from <= current_date
			and (membership.valid_until is null or membership.valid_until >= current_date)
	);
$$;

revoke all on function private.is_active_association_official(uuid, uuid) from public, anon;
grant execute on function private.is_active_association_official(uuid, uuid) to authenticated, service_role;

create table public.competition_sanction_requests (
	id uuid primary key default gen_random_uuid(),
	association_id uuid not null references public.associations(id) on delete restrict,
	competition_id uuid not null references public.competitions(id) on delete restrict,
	season text not null check (length(btrim(season)) between 1 and 40),
	submitted_by_user_id uuid not null references auth.users(id) on delete restrict,
	status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
	submitted_at timestamptz not null default now(),
	decided_by_user_id uuid references auth.users(id) on delete restrict,
	decided_at timestamptz,
	decision_note text,
	created_at timestamptz not null default now(),
	check (
		(status = 'pending' and decided_by_user_id is null and decided_at is null)
		or (status <> 'pending' and decided_by_user_id is not null and decided_at is not null)
	)
);

create unique index competition_sanction_one_open_request_idx
	on public.competition_sanction_requests (association_id, competition_id, season)
	where status in ('pending', 'approved');
create index competition_sanction_requests_queue_idx
	on public.competition_sanction_requests (association_id, status, submitted_at);
create index competition_sanction_requests_competition_idx
	on public.competition_sanction_requests (competition_id, submitted_at desc);

create table public.competition_sanction_events (
	id uuid primary key default gen_random_uuid(),
	request_id uuid not null references public.competition_sanction_requests(id) on delete restrict,
	actor_user_id uuid not null references auth.users(id) on delete restrict,
	event_type text not null check (event_type in ('submitted', 'approved', 'rejected')),
	note text,
	created_at timestamptz not null default now()
);

create index competition_sanction_events_request_idx
	on public.competition_sanction_events (request_id, created_at desc);

alter table public.competition_sanction_requests enable row level security;
alter table public.competition_sanction_events enable row level security;

revoke all on table public.competition_sanction_requests from anon, authenticated;
revoke all on table public.competition_sanction_events from anon, authenticated;
grant select on table public.competition_sanction_requests to authenticated;
grant select on table public.competition_sanction_events to authenticated;
grant all on table public.competition_sanction_requests to service_role;
grant all on table public.competition_sanction_events to service_role;

create policy "Organizers and assigned officials can read sanction requests"
	on public.competition_sanction_requests for select to authenticated
	using (
		submitted_by_user_id = (select auth.uid())
		or (select private.is_active_association_official(association_id, (select auth.uid())))
	);

create policy "Organizers and assigned officials can read sanction events"
	on public.competition_sanction_events for select to authenticated
	using (
		exists (
			select 1
			from public.competition_sanction_requests request
			where request.id = request_id
				and (
					request.submitted_by_user_id = (select auth.uid())
					or (select private.is_active_association_official(request.association_id, (select auth.uid())))
				)
		)
	);

drop policy if exists "Organizers can insert competitions" on public.competitions;
drop policy if exists "Organizers can update their competitions" on public.competitions;
drop policy if exists "Organizers can delete their competitions" on public.competitions;

create policy "Competition organizers can insert their competitions"
	on public.competitions for insert to authenticated
	with check (
		organizer_id = (select auth.uid())
		and (select public.has_role((select auth.uid()), 'competition_organizer'))
	);

create policy "Competition organizers can update their competitions"
	on public.competitions for update to authenticated
	using (
		organizer_id = (select auth.uid())
		and (select public.has_role((select auth.uid()), 'competition_organizer'))
	)
	with check (
		organizer_id = (select auth.uid())
		and (select public.has_role((select auth.uid()), 'competition_organizer'))
	);

create policy "Competition organizers can delete their competitions"
	on public.competitions for delete to authenticated
	using (
		organizer_id = (select auth.uid())
		and (select public.has_role((select auth.uid()), 'competition_organizer'))
	);

create or replace function private.submit_competition_sanction_request(_competition_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
	_actor_id uuid := (select auth.uid());
	_association_id uuid;
	_competition public.competitions%rowtype;
	_request_id uuid;
begin
	if _actor_id is null
		or not (select public.has_role(_actor_id, 'competition_organizer')) then
		raise exception 'SANCTION_REQUEST_FORBIDDEN';
	end if;

	select association.id into _association_id
	from public.associations association
	where association.code = 'PSSI-SULSEL'
		and association.status = 'active';
	if _association_id is null then
		raise exception 'ASSOCIATION_NOT_AVAILABLE';
	end if;

	select * into _competition
	from public.competitions competition
	where competition.id = _competition_id
		and competition.organizer_id = _actor_id
	for update;
	if _competition.id is null then
		raise exception 'COMPETITION_NOT_FOUND_OR_FORBIDDEN';
	end if;

	insert into public.competition_sanction_requests (
		association_id,
		competition_id,
		season,
		submitted_by_user_id
	) values (
		_association_id,
		_competition.id,
		_competition.season,
		_actor_id
	)
	returning id into _request_id;

	update public.competitions
	set association_sanction_status = 'pending'
	where id = _competition.id;

	insert into public.competition_sanction_events (request_id, actor_user_id, event_type)
	values (_request_id, _actor_id, 'submitted');

	return _request_id;
exception
	when unique_violation then
		raise exception 'SANCTION_REQUEST_ALREADY_OPEN_OR_APPROVED';
end;
$$;

revoke all on function private.submit_competition_sanction_request(uuid) from public, anon;
grant execute on function private.submit_competition_sanction_request(uuid) to authenticated, service_role;

create or replace function public.submit_competition_sanction_request(_competition_id uuid)
returns uuid
language sql
security invoker
set search_path = ''
as $$
	select private.submit_competition_sanction_request(_competition_id);
$$;

revoke all on function public.submit_competition_sanction_request(uuid) from public, anon;
grant execute on function public.submit_competition_sanction_request(uuid) to authenticated;

create or replace function private.decide_competition_sanction_request(
	_request_id uuid,
	_decision text,
	_decision_note text default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
	_actor_id uuid := (select auth.uid());
	_request public.competition_sanction_requests%rowtype;
begin
	if _decision not in ('approved', 'rejected') then
		raise exception 'INVALID_SANCTION_DECISION';
	end if;
	if _actor_id is null then
		raise exception 'SANCTION_REVIEW_FORBIDDEN';
	end if;

	select * into _request
	from public.competition_sanction_requests request
	where request.id = _request_id
	for update;
	if _request.id is null then
		raise exception 'SANCTION_REQUEST_NOT_FOUND';
	end if;
	if not (select private.is_active_association_official(_request.association_id, _actor_id)) then
		raise exception 'SANCTION_REVIEW_FORBIDDEN';
	end if;
	if _request.status <> 'pending' then
		raise exception 'SANCTION_REQUEST_NOT_REVIEWABLE';
	end if;
	if _decision = 'rejected' and length(btrim(coalesce(_decision_note, ''))) < 5 then
		raise exception 'SANCTION_REJECTION_NOTE_REQUIRED';
	end if;

	update public.competition_sanction_requests
	set status = _decision,
		decided_by_user_id = _actor_id,
		decided_at = now(),
		decision_note = nullif(btrim(_decision_note), '')
	where id = _request.id;

	update public.competitions
	set association_sanction_status = _decision
	where id = _request.competition_id;

	insert into public.competition_sanction_events (
		request_id,
		actor_user_id,
		event_type,
		note
	) values (
		_request.id,
		_actor_id,
		_decision,
		nullif(btrim(_decision_note), '')
	);

	return _decision;
end;
$$;

revoke all on function private.decide_competition_sanction_request(uuid, text, text) from public, anon;
grant execute on function private.decide_competition_sanction_request(uuid, text, text) to authenticated, service_role;

create or replace function public.decide_competition_sanction_request(
	_request_id uuid,
	_decision text,
	_decision_note text default null
)
returns text
language sql
security invoker
set search_path = ''
as $$
	select private.decide_competition_sanction_request(_request_id, _decision, _decision_note);
$$;

revoke all on function public.decide_competition_sanction_request(uuid, text, text) from public, anon;
grant execute on function public.decide_competition_sanction_request(uuid, text, text) to authenticated;
