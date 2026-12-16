alter table public.organization_registration_applications
	add column admin_assignment_status text not null default 'reserved'
		check (admin_assignment_status in ('reserved', 'pending_acceptance', 'active', 'released'));

update public.organization_registration_applications application
set admin_assignment_status = case
	when application.status = 'rejected' then 'released'
	when exists (
		select 1 from public.organization_members member
		where member.registration_application_id = application.id
			and member.membership_status = 'active'
	) then 'active'
	when application.status = 'approved' and application.submission_mode = 'association_assisted'
		then 'pending_acceptance'
	when application.status = 'approved' then 'active'
	else 'reserved'
end;

do $$
begin
	if exists (
		select lower(nominee_email)
		from public.organization_registration_applications
		where nominee_email is not null
			and admin_assignment_status in ('reserved', 'pending_acceptance', 'active')
		group by lower(nominee_email)
		having count(*) > 1
	) then
		raise exception 'DUPLICATE_ACTIVE_ORGANIZATION_ADMIN_EMAILS_REQUIRE_REVIEW';
	end if;

	if exists (
		select nominee_user_id
		from public.organization_registration_applications
		where nominee_user_id is not null
			and admin_assignment_status in ('reserved', 'pending_acceptance', 'active')
		group by nominee_user_id
		having count(*) > 1
	) then
		raise exception 'DUPLICATE_ACTIVE_ORGANIZATION_ADMIN_USERS_REQUIRE_REVIEW';
	end if;

	if exists (
		select user_id
		from public.organization_members
		where is_primary_admin
			and membership_status in ('pending_acceptance', 'active', 'suspended')
		group by user_id
		having count(*) > 1
	) then
		raise exception 'MULTIPLE_PRIMARY_ORGANIZATION_ADMINS_REQUIRE_REVIEW';
	end if;
end;
$$;

create unique index organization_registration_admin_claim_email_idx
	on public.organization_registration_applications (lower(nominee_email))
	where nominee_email is not null
		and admin_assignment_status in ('reserved', 'pending_acceptance', 'active');

create unique index organization_registration_admin_claim_user_idx
	on public.organization_registration_applications (nominee_user_id)
	where nominee_user_id is not null
		and admin_assignment_status in ('reserved', 'pending_acceptance', 'active');

create unique index organization_members_one_primary_admin_per_user_idx
	on public.organization_members (user_id)
	where is_primary_admin
		and membership_status in ('pending_acceptance', 'active', 'suspended');

create or replace function private.release_organization_admin_claim()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
	_registration_application_id uuid;
begin
	if tg_op = 'DELETE' then
		if old.is_primary_admin then
			_registration_application_id := old.registration_application_id;
		end if;
	elsif old.is_primary_admin
		and new.membership_status in ('revoked', 'expired')
		and old.membership_status is distinct from new.membership_status then
		_registration_application_id := old.registration_application_id;
	end if;

	if _registration_application_id is not null then
		update public.organization_registration_applications
		set admin_assignment_status = 'released', updated_at = clock_timestamp()
		where id = _registration_application_id
			and admin_assignment_status in ('reserved', 'pending_acceptance', 'active');
	end if;

	if tg_op = 'DELETE' then
		return old;
	end if;
	return new;
end;
$$;

drop trigger if exists release_organization_admin_claim on public.organization_members;
create trigger release_organization_admin_claim
after update of membership_status or delete on public.organization_members
for each row execute function private.release_organization_admin_claim();

create or replace function public.decide_organization_registration(
	_application_id uuid,
	_decision text,
	_review_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
	_reviewer_id uuid := (select auth.uid());
	_application public.organization_registration_applications%rowtype;
	_organization_id uuid;
	_required_documents text[];
	_duplicate_lock_key bigint;
begin
	if _reviewer_id is null or _decision not in ('approved', 'rejected', 'needs_revision') then
		raise exception 'INVALID_REGISTRATION_DECISION';
	end if;

	select application.* into _application
	from public.organization_registration_applications application
	where application.id = _application_id
	for update;
	if _application.id is null then
		raise exception 'REGISTRATION_APPLICATION_NOT_FOUND';
	end if;
	if not private.can_review_organization_province(_application.province, _reviewer_id) then
		raise exception 'REVIEWER_FORBIDDEN';
	end if;
	if _application.status not in ('submitted', 'in_review', 'needs_revision') then
		raise exception 'REGISTRATION_APPLICATION_NOT_REVIEWABLE';
	end if;
	if _application.created_by_user_id = _reviewer_id then
		raise exception 'SELF_APPROVAL_FORBIDDEN';
	end if;

	if _decision = 'approved' then
		if _application.duplicate_review_status <> 'clear' then
			raise exception 'DUPLICATE_REVIEW_REQUIRED';
		end if;

		_duplicate_lock_key := hashtextextended(
			'organization-name:' || lower(btrim(_application.organization_name)) || '|' ||
			lower(btrim(_application.city)) || '|' || lower(btrim(_application.province)),
			0
		);
		perform pg_advisory_xact_lock(_duplicate_lock_key);

		if _application.legal_registration_number is not null then
			_duplicate_lock_key := hashtextextended(
				'legal-registration:' || lower(btrim(_application.legal_registration_number)), 0
			);
			perform pg_advisory_xact_lock(_duplicate_lock_key);
			if exists (
				select 1 from public.organizations organization
				where organization.legal_registration_number = _application.legal_registration_number
			) then
				raise exception 'DUPLICATE_LEGAL_REGISTRATION_NUMBER';
			end if;
		end if;

		if exists (
			select 1
			from public.organizations organization
			where lower(btrim(organization.name)) = lower(btrim(_application.organization_name))
				and lower(btrim(organization.city)) = lower(btrim(_application.city))
				and lower(btrim(organization.province)) = lower(btrim(_application.province))
				and organization.created_at >= coalesce(_application.submitted_at, _application.created_at)
				and not exists (
					select 1 from public.organization_registration_review_events review_event
					where review_event.application_id = _application.id
						and review_event.event_type = 'duplicate_check'
						and review_event.decision = 'clear'
						and review_event.created_at >= organization.created_at
				)
		) then
			raise exception 'DUPLICATE_REVIEW_REQUIRED';
		end if;

		_required_documents := case _application.legal_form
			when 'legal_entity' then array['legal_registration', 'organization_authority']
			else array['organization_authority', 'board_resolution', 'operational_evidence']
		end;

		if exists (
			select 1 from unnest(_required_documents) required(kind)
			where not exists (
				select 1 from public.organization_registration_documents document
				where document.application_id = _application.id
					and document.document_kind = required.kind
					and document.status = 'verified'
			)
		) then
			raise exception 'REQUIRED_DOCUMENTS_NOT_VERIFIED';
		end if;

		if _application.submission_mode = 'self' then
			perform pg_advisory_xact_lock(hashtextextended(
				'primary-organization-admin:' || _application.nominee_user_id::text, 0
			));
			if exists (
				select 1 from public.organization_members member
				where member.user_id = _application.nominee_user_id
					and member.is_primary_admin
					and member.membership_status in ('pending_acceptance', 'active', 'suspended')
			) then
				raise exception 'PRIMARY_ORG_ADMIN_LIMIT_REACHED';
			end if;
		end if;

		insert into public.organizations (
			name, short_name, org_type, city, province, founded_year,
			verification_status, legal_form, legal_name, legal_registration_number,
			legal_document_review_status, home_venue, description
		) values (
			_application.organization_name, _application.short_name, _application.org_type,
			_application.city, _application.province, _application.founded_year,
			'verified', _application.legal_form, _application.legal_name,
			_application.legal_registration_number,
			case when _application.legal_form = 'legal_entity' then 'documents_reviewed' else 'not_applicable' end,
			_application.home_venue, _application.description
		) returning id into _organization_id;

		if _application.submission_mode = 'self' then
			insert into public.organization_members (
				organization_id, user_id, role_title, is_primary_admin, membership_status,
				approved_by, registration_application_id
			) values (
				_organization_id, _application.nominee_user_id, 'Primary Organization Admin', true,
				'active', _reviewer_id, _application.id
			);
			insert into public.user_roles (user_id, role)
			values (_application.nominee_user_id, 'org_admin')
			on conflict (user_id, role) do nothing;
		end if;

		update public.organization_registration_applications
		set organization_id = _organization_id, status = 'approved',
			admin_assignment_status = case
				when _application.submission_mode = 'self' then 'active'
				else 'pending_acceptance'
			end,
			reviewed_by = _reviewer_id, reviewed_at = clock_timestamp(),
			review_note = nullif(btrim(_review_note), ''), updated_at = clock_timestamp()
		where id = _application.id;
	else
		update public.organization_registration_applications
		set status = _decision,
			admin_assignment_status = case when _decision = 'rejected' then 'released' else admin_assignment_status end,
			reviewed_by = _reviewer_id, reviewed_at = clock_timestamp(),
			review_note = nullif(btrim(_review_note), ''), updated_at = clock_timestamp()
		where id = _application.id;
	end if;

	insert into public.organization_registration_review_events (
		application_id, reviewer_user_id, event_type, decision, note, created_at
	) values (
		_application.id, _reviewer_id, 'application_decision', _decision,
		nullif(btrim(_review_note), ''), clock_timestamp()
	);

	return _organization_id;
end;
$$;

create or replace function public.accept_organization_admin_assignment(_application_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
	_user_id uuid := (select auth.uid());
	_verified_email text;
	_application public.organization_registration_applications%rowtype;
	_organization_id uuid;
begin
	if _user_id is null then
		raise exception 'AUTHENTICATION_REQUIRED';
	end if;

	select lower(auth_user.email) into _verified_email
	from auth.users auth_user
	where auth_user.id = _user_id
		and auth_user.email_confirmed_at is not null;
	if _verified_email is null then
		raise exception 'VERIFIED_EMAIL_REQUIRED';
	end if;

	select application.* into _application
	from public.organization_registration_applications application
	where application.id = _application_id
		and application.submission_mode = 'association_assisted'
		and application.status = 'approved'
		and application.admin_assignment_status = 'pending_acceptance'
		and (application.nominee_user_id is null or application.nominee_user_id = _user_id)
		and lower(application.nominee_email) = _verified_email
	for update;
	if _application.id is null then
		raise exception 'ADMIN_ASSIGNMENT_NOT_FOUND';
	end if;

	perform pg_advisory_xact_lock(hashtextextended(
		'primary-organization-admin:' || _user_id::text, 0
	));
	if exists (
		select 1 from public.organization_members member
		where member.user_id = _user_id
			and member.is_primary_admin
			and member.membership_status in ('pending_acceptance', 'active', 'suspended')
	) then
		raise exception 'PRIMARY_ORG_ADMIN_LIMIT_REACHED';
	end if;

	_organization_id := _application.organization_id;
	update public.organization_registration_applications
	set nominee_user_id = _user_id, updated_at = clock_timestamp()
	where id = _application.id;

	insert into public.organization_members (
		organization_id, user_id, role_title, is_primary_admin, membership_status,
		approved_by, registration_application_id
	) values (
		_organization_id, _user_id, 'Primary Organization Admin', true, 'active',
		_application.reviewed_by, _application.id
	);

	update public.organization_registration_applications
	set admin_assignment_status = 'active', updated_at = clock_timestamp()
	where id = _application.id;

	insert into public.user_roles (user_id, role)
	values (_user_id, 'org_admin')
	on conflict (user_id, role) do nothing;

	insert into public.organization_admin_assignment_events (
		organization_id, user_id, registration_application_id, actor_user_id, event_type
	) values (
		_organization_id, _user_id, _application.id, _user_id, 'accepted'
	);

	return _organization_id;
end;
$$;

create or replace function private.apply_role_application_review(
	_application_id uuid,
	_reviewer_user_id uuid,
	_decision text,
	_review_note text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
	_application public.role_applications%rowtype;
	_subject public.person_identities%rowtype;
	_organization_id uuid;
begin
	if _reviewer_user_id is null
		or _reviewer_user_id is distinct from (select auth.uid())
		or not (select public.has_role(_reviewer_user_id, 'association')) then
		raise exception 'REVIEWER_FORBIDDEN';
	end if;
	if _decision not in ('approved', 'rejected', 'needs_revision') then
		raise exception 'INVALID_ROLE_APPLICATION_DECISION';
	end if;

	select * into _application
	from public.role_applications
	where id = _application_id
	for update;
	if _application.id is null then
		raise exception 'ROLE_APPLICATION_NOT_FOUND';
	end if;
	if _application.status not in ('submitted', 'in_review', 'needs_revision') then
		raise exception 'ROLE_APPLICATION_NOT_REVIEWABLE';
	end if;

	select * into _subject
	from public.person_identities
	where id = _application.subject_identity_id;

	if _decision = 'approved' then
		if _subject.subject_kind = 'player' then
			raise exception 'MINOR_PLAYER_REVIEW_REQUIRES_PLAYER_LINK_WORKFLOW';
		end if;

		if _application.requested_role = 'org_admin' then
			if _application.organization_id is null then
				raise exception 'VERIFIED_ORGANIZATION_REQUIRED';
			end if;
			select organization.id into _organization_id
			from public.organizations organization
			where organization.id = _application.organization_id
				and organization.verification_status = 'verified'
			for update;
			if _organization_id is null then
				raise exception 'VERIFIED_ORGANIZATION_REQUIRED';
			end if;

			insert into public.organization_members (
				organization_id, user_id, role_title, is_primary_admin, membership_status, approved_by
			) values (
				_organization_id, _application.applicant_user_id, 'Organization Admin', false,
				'active', _reviewer_user_id
			)
			on conflict (organization_id, user_id) do update
			set role_title = 'Organization Admin', membership_status = 'active',
				valid_from = current_date, valid_until = null, approved_by = _reviewer_user_id;
		end if;

		insert into public.user_roles (user_id, role)
		values (_application.applicant_user_id, _application.requested_role)
		on conflict (user_id, role) do nothing;

		update public.role_applications
		set status = 'approved', reviewed_by = _reviewer_user_id,
			reviewed_at = clock_timestamp(), review_note = nullif(btrim(_review_note), ''),
			updated_at = clock_timestamp()
		where id = _application.id;
	else
		update public.role_applications
		set status = _decision, reviewed_by = _reviewer_user_id,
			reviewed_at = clock_timestamp(), review_note = nullif(btrim(_review_note), ''),
			updated_at = clock_timestamp()
		where id = _application.id;
	end if;

	insert into public.role_application_review_events (
		application_id, reviewer_user_id, decision, review_note
	) values (
		_application.id, _reviewer_user_id, _decision, nullif(btrim(_review_note), '')
	);

	return _decision;
end;
$$;
