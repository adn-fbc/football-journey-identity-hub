create table public.association_member_records (
	id uuid primary key default gen_random_uuid(),
	association_id uuid not null references public.associations(id) on delete restrict,
	account_user_id uuid references auth.users(id) on delete set null,
	person_identity_id uuid references public.person_identities(id) on delete restrict,
	player_id uuid references public.players(id) on delete restrict,
	organization_id uuid references public.organizations(id) on delete restrict,
	member_number text not null unique check (length(btrim(member_number)) between 6 and 40),
	primary_role public.app_role not null,
	membership_status text not null default 'pending'
		check (membership_status in ('pending', 'active', 'suspended', 'expired', 'revoked', 'rejected')),
	valid_from date,
	valid_until date,
	role_application_id uuid references public.role_applications(id) on delete set null,
	review_note text,
	reviewed_by uuid references auth.users(id) on delete set null,
	reviewed_at timestamptz,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now(),
	check (account_user_id is not null or person_identity_id is not null or player_id is not null),
	check (not (account_user_id is not null and player_id is not null)),
	check (valid_until is null or valid_from is null or valid_until >= valid_from)
);

create unique index association_member_account_subject_idx
	on public.association_member_records(association_id, account_user_id)
	where account_user_id is not null;
create unique index association_member_person_subject_idx
	on public.association_member_records(association_id, person_identity_id)
	where person_identity_id is not null;
create unique index association_member_player_subject_idx
	on public.association_member_records(association_id, player_id)
	where player_id is not null;
create index association_member_queue_idx
	on public.association_member_records(association_id, membership_status, updated_at desc);
create index association_member_org_idx
	on public.association_member_records(organization_id, membership_status);

create table public.association_member_events (
	id uuid primary key default gen_random_uuid(),
	member_record_id uuid not null references public.association_member_records(id) on delete cascade,
	actor_user_id uuid not null references auth.users(id) on delete restrict,
	event_type text not null check (event_type in (
		'membership_submitted', 'membership_approved', 'membership_rejected',
		'membership_suspended', 'membership_reactivated', 'membership_expired',
		'membership_revoked', 'kta_issued', 'kta_suspended', 'kta_revoked'
	)),
	note text,
	created_at timestamptz not null default now()
);

create index association_member_events_member_idx
	on public.association_member_events(member_record_id, created_at desc);

create table public.association_digital_kta (
	id uuid primary key default gen_random_uuid(),
	member_record_id uuid not null unique references public.association_member_records(id) on delete cascade,
	verification_code text not null unique check (length(verification_code) = 32),
	kta_status text not null default 'active'
		check (kta_status in ('active', 'suspended', 'expired', 'revoked')),
	issued_at timestamptz not null default now(),
	valid_until timestamptz,
	issued_by uuid references auth.users(id) on delete set null,
	review_note text,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);

create index association_digital_kta_status_idx
	on public.association_digital_kta(kta_status, valid_until);

alter table public.association_member_records enable row level security;
alter table public.association_member_events enable row level security;
alter table public.association_digital_kta enable row level security;

revoke all on table public.association_member_records from anon, authenticated;
revoke all on table public.association_member_events from anon, authenticated;
revoke all on table public.association_digital_kta from anon, authenticated;
grant select on table public.association_member_records to authenticated;
grant select on table public.association_member_events to authenticated;
grant select on table public.association_digital_kta to authenticated;
grant all on table public.association_member_records to service_role;
grant all on table public.association_member_events to service_role;
grant all on table public.association_digital_kta to service_role;

create policy "Association officials read scoped member records"
	on public.association_member_records for select to authenticated
	using (
		account_user_id = (select auth.uid())
		or (
			(select private.is_active_association_reviewer((select auth.uid())))
			and association_id = (
				select id from public.associations
				where code = 'PSSI-SULSEL' and status = 'active'
			)
		)
	);

create policy "Association officials read scoped member events"
	on public.association_member_events for select to authenticated
	using (
		exists (
			select 1
			from public.association_member_records member
			where member.id = member_record_id
				and (
					member.account_user_id = (select auth.uid())
					or (
						(select private.is_active_association_reviewer((select auth.uid())))
						and member.association_id = (
							select id from public.associations
							where code = 'PSSI-SULSEL' and status = 'active'
						)
					)
				)
		)
	);

create policy "Member and association officials read KTA"
	on public.association_digital_kta for select to authenticated
	using (
		exists (
			select 1
			from public.association_member_records member
			where member.id = member_record_id
				and (
					member.account_user_id = (select auth.uid())
					or (
						(select private.is_active_association_reviewer((select auth.uid())))
						and member.association_id = (
							select id from public.associations
							where code = 'PSSI-SULSEL' and status = 'active'
						)
					)
				)
		)
	);

create or replace function private.next_association_member_number()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
	_next integer;
	_candidate text;
begin
	select coalesce(max((regexp_replace(member_number, '^APSSI-', '')::integer)), 0) + 1
	into _next
	from public.association_member_records
	where member_number ~ '^APSSI-[0-9]+$';
	loop
		_candidate := 'APSSI-' || lpad(_next::text, 8, '0');
		if not exists (
			select 1 from public.association_member_records where member_number = _candidate
		) then
			return _candidate;
		end if;
		_next := _next + 1;
	end loop;
	return _candidate;
end;
$$;

revoke all on function private.next_association_member_number() from public, anon, authenticated;
grant execute on function private.next_association_member_number() to service_role;

create or replace function public.list_association_members(
	_search text default null,
	_status_filter text default null,
	_limit integer default 100
)
returns table (
	id uuid,
	member_number text,
	primary_role public.app_role,
	membership_status text,
	valid_from date,
	valid_until date,
	organization_id uuid,
	organization_name text,
	full_name text,
	football_id text,
	kta_status text
)
language sql
security invoker
set search_path = ''
as $$
	select
		member.id,
		member.member_number,
		member.primary_role,
		member.membership_status,
		member.valid_from,
		member.valid_until,
		member.organization_id,
		organization.name,
		coalesce(profile.full_name, player.full_name),
		player.football_id,
		kta.kta_status
	from public.association_member_records member
	left join public.profiles profile on profile.id = member.account_user_id
	left join public.players player on player.id = member.player_id
	left join public.organizations organization on organization.id = member.organization_id
	left join public.association_digital_kta kta on kta.member_record_id = member.id
	where (
		(select private.is_active_association_reviewer((select auth.uid())))
		and member.association_id = (
			select id from public.associations
			where code = 'PSSI-SULSEL' and status = 'active'
		)
	)
	and (_status_filter is null or member.membership_status = _status_filter)
	and (
		_search is null
		or btrim(_search) = ''
		or member.member_number ilike '%' || btrim(_search) || '%'
		or coalesce(profile.full_name, player.full_name, '') ilike '%' || btrim(_search) || '%'
		or coalesce(player.football_id, '') ilike '%' || btrim(_search) || '%'
	)
	order by member.updated_at desc
	limit greatest(1, least(coalesce(_limit, 100), 500));
$$;

revoke all on function public.list_association_members(text, text, integer) from public, anon;
grant execute on function public.list_association_members(text, text, integer) to authenticated, service_role;

create or replace function public.get_association_member_detail(_member_id uuid)
returns table (
	id uuid,
	member_number text,
	primary_role public.app_role,
	membership_status text,
	valid_from date,
	valid_until date,
	organization_id uuid,
	organization_name text,
	full_name text,
	football_id text,
	kta_status text,
	kta_valid_until timestamptz,
	verification_code text
)
language sql
security invoker
set search_path = ''
as $$
	select
		member.id,
		member.member_number,
		member.primary_role,
		member.membership_status,
		member.valid_from,
		member.valid_until,
		member.organization_id,
		organization.name,
		coalesce(profile.full_name, player.full_name),
		player.football_id,
		kta.kta_status,
		kta.valid_until,
		kta.verification_code
	from public.association_member_records member
	left join public.profiles profile on profile.id = member.account_user_id
	left join public.players player on player.id = member.player_id
	left join public.organizations organization on organization.id = member.organization_id
	left join public.association_digital_kta kta on kta.member_record_id = member.id
	where member.id = _member_id
		and (
			member.account_user_id = (select auth.uid())
			or (
				(select private.is_active_association_reviewer((select auth.uid())))
				and member.association_id = (
					select id from public.associations
					where code = 'PSSI-SULSEL' and status = 'active'
				)
			)
		)
	limit 1;
$$;

revoke all on function public.get_association_member_detail(uuid) from public, anon;
grant execute on function public.get_association_member_detail(uuid) to authenticated, service_role;

create or replace function public.decide_association_member(
	_member_id uuid,
	_decision text,
	_review_note text default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
	_reviewer_id uuid := (select auth.uid());
	_member public.association_member_records%rowtype;
	_next_status text;
	_event_type text;
	_association_id uuid;
begin
	if _reviewer_id is null then
		raise exception 'REVIEWER_FORBIDDEN';
	end if;
	if not (select private.is_active_association_reviewer(_reviewer_id)) then
		raise exception 'REVIEWER_FORBIDDEN';
	end if;
	if _decision not in ('approved', 'rejected', 'suspended', 'revoked', 'reactivated') then
		raise exception 'INVALID_MEMBERSHIP_DECISION';
	end if;
	if (_decision = 'rejected' or _decision = 'suspended' or _decision = 'revoked')
		and length(btrim(coalesce(_review_note, ''))) < 5 then
		raise exception 'MEMBERSHIP_REVIEW_NOTE_REQUIRED';
	end if;

	select id into _association_id
	from public.associations
	where code = 'PSSI-SULSEL' and status = 'active';
	if _association_id is null then
		raise exception 'ASSOCIATION_NOT_AVAILABLE';
	end if;

	select * into _member
	from public.association_member_records
	where id = _member_id and association_id = _association_id
	for update;
	if _member.id is null then
		raise exception 'MEMBERSHIP_RECORD_NOT_FOUND';
	end if;
	if _member.account_user_id = _reviewer_id then
		raise exception 'SELF_REVIEW_FORBIDDEN';
	end if;

	if _decision = 'approved' then
		_next_status := 'active';
		_event_type := 'membership_approved';
	elsif _decision = 'rejected' then
		_next_status := 'rejected';
		_event_type := 'membership_rejected';
	elsif _decision = 'suspended' then
		_next_status := 'suspended';
		_event_type := 'membership_suspended';
	elsif _decision = 'revoked' then
		_next_status := 'revoked';
		_event_type := 'membership_revoked';
	else
		_next_status := 'active';
		_event_type := 'membership_reactivated';
	end if;

	update public.association_member_records
	set membership_status = _next_status,
		valid_from = coalesce(valid_from, current_date),
		valid_until = coalesce(valid_until, current_date + interval '1 year'),
		review_note = nullif(btrim(coalesce(_review_note, '')), ''),
		reviewed_by = _reviewer_id,
		reviewed_at = now(),
		updated_at = now()
	where id = _member.id;

	insert into public.association_member_events (
		member_record_id, actor_user_id, event_type, note
	) values (
		_member.id, _reviewer_id, _event_type,
		nullif(btrim(coalesce(_review_note, '')), '')
	);

	if _next_status = 'active' then
		insert into public.association_digital_kta (
			member_record_id, verification_code, kta_status, issued_at,
			valid_until, issued_by, review_note
		) values (
			_member.id,
			substring(md5(random()::text || clock_timestamp()::text) for 32),
			'active', now(),
			(coalesce(_member.valid_until, current_date + interval '1 year'))::timestamptz,
			_reviewer_id,
			nullif(btrim(coalesce(_review_note, '')), '')
		)
		on conflict (member_record_id) do update
		set kta_status = 'active',
			valid_until = excluded.valid_until,
			issued_by = excluded.issued_by,
			review_note = excluded.review_note,
			updated_at = now();
	elsif _next_status = 'suspended' then
		update public.association_digital_kta
		set kta_status = 'suspended', updated_at = now()
		where member_record_id = _member.id;
	else
		update public.association_digital_kta
		set kta_status = 'revoked', updated_at = now()
		where member_record_id = _member.id;
	end if;

	return _next_status;
end;
$$;

revoke all on function public.decide_association_member(uuid, text, text) from public, anon;
grant execute on function public.decide_association_member(uuid, text, text) to authenticated, service_role;
