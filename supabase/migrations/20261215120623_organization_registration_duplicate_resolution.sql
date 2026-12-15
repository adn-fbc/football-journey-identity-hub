create or replace function public.resolve_organization_registration_duplicate(
	_application_id uuid,
	_decision text,
	_review_note text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
	_reviewer_id uuid := (select auth.uid());
	_application public.organization_registration_applications%rowtype;
begin
	if _reviewer_id is null or _decision not in ('clear', 'duplicate')
		or length(btrim(coalesce(_review_note, ''))) < 5 then
		raise exception 'INVALID_DUPLICATE_REVIEW';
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

	update public.organization_registration_applications
	set duplicate_review_status = _decision, updated_at = clock_timestamp()
	where id = _application.id;

	insert into public.organization_registration_review_events (
		application_id, reviewer_user_id, event_type, decision, note, created_at
	) values (
		_application.id, _reviewer_id, 'duplicate_check', _decision, btrim(_review_note), clock_timestamp()
	);

	return _decision;
end;
$$;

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
		set organization_id = _organization_id, status = 'approved', reviewed_by = _reviewer_id,
				reviewed_at = clock_timestamp(), review_note = nullif(btrim(_review_note), ''), updated_at = clock_timestamp()
		where id = _application.id;
	else
		update public.organization_registration_applications
		set status = _decision, reviewed_by = _reviewer_id,
				reviewed_at = clock_timestamp(), review_note = nullif(btrim(_review_note), ''), updated_at = clock_timestamp()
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
