alter table public.organization_members
	drop constraint organization_members_membership_status_check,
	add constraint organization_members_membership_status_check
		check (membership_status in ('pending_acceptance', 'active', 'suspended', 'revoked', 'expired'));

create or replace function private.can_access_organization_registration_file(_object_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
	_folders text[];
	_application_id uuid;
	_province text;
begin
	_folders := storage.foldername(_object_name);
	if array_length(_folders, 1) < 3
		or _folders[2] !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
	then
		return false;
	end if;

	_application_id := _folders[2]::uuid;
	select application.province into _province
	from public.organization_registration_applications application
	where application.id = _application_id;

	return exists (
		select 1
		from public.organization_registration_applications application
		where application.id = _application_id
			and (
				application.created_by_user_id = (select auth.uid())
				or private.can_review_organization_province(_province, (select auth.uid()))
			)
	);
end;
$$;

revoke all on function private.can_access_organization_registration_file(text) from public, anon;
grant execute on function private.can_access_organization_registration_file(text) to authenticated, service_role;

drop policy if exists "Applicants and scoped reviewers can read organization registration documents" on storage.objects;
create policy "Applicants and scoped reviewers can read organization registration documents"
on storage.objects for select to authenticated
using (
	bucket_id = 'organization-registration-documents'
	and (select private.can_access_organization_registration_file(name))
);

create or replace function public.review_organization_registration_document(
	_document_id uuid,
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
	_document public.organization_registration_documents%rowtype;
	_province text;
begin
	if _reviewer_id is null or _decision not in ('verified', 'needs_revision', 'rejected') then
		raise exception 'INVALID_DOCUMENT_REVIEW';
	end if;

	select document.* into _document
	from public.organization_registration_documents document
	where document.id = _document_id
	for update;
	if _document.id is null then
		raise exception 'REGISTRATION_DOCUMENT_NOT_FOUND';
	end if;

	select application.province into _province
	from public.organization_registration_applications application
	where application.id = _document.application_id;
	if not private.can_review_organization_province(_province, _reviewer_id) then
		raise exception 'REVIEWER_FORBIDDEN';
	end if;

	update public.organization_registration_documents
	set status = _decision,
			review_note = nullif(btrim(_review_note), ''),
			reviewed_by = _reviewer_id,
			reviewed_at = now()
	where id = _document.id;

	update public.organization_registration_applications
	set status = 'in_review', updated_at = now()
	where id = _document.application_id
		and status in ('submitted', 'needs_revision', 'in_review');

	insert into public.organization_registration_review_events (
		application_id, reviewer_user_id, event_type, document_id, decision, note
	) values (
		_document.application_id, _reviewer_id, 'document_review', _document.id,
		_decision, nullif(btrim(_review_note), '')
	);

	return _decision;
end;
$$;

revoke all on function public.review_organization_registration_document(uuid, text, text) from public, anon;
grant execute on function public.review_organization_registration_document(uuid, text, text) to authenticated;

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
	set duplicate_review_status = _decision, updated_at = now()
	where id = _application.id;

	insert into public.organization_registration_review_events (
		application_id, reviewer_user_id, event_type, decision, note
	) values (
		_application.id, _reviewer_id, 'duplicate_check', _decision, btrim(_review_note)
	);

	return _decision;
end;
$$;

revoke all on function public.resolve_organization_registration_duplicate(uuid, text, text) from public, anon;
grant execute on function public.resolve_organization_registration_duplicate(uuid, text, text) to authenticated;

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

		if exists (
			select 1 from public.organizations organization
			where lower(btrim(organization.name)) = lower(btrim(_application.organization_name))
				and lower(btrim(organization.city)) = lower(btrim(_application.city))
				and lower(btrim(organization.province)) = lower(btrim(_application.province))
		) or (
			_application.legal_registration_number is not null
			and exists (
				select 1 from public.organizations organization
				where organization.legal_registration_number = _application.legal_registration_number
			)
		) then
			raise exception 'POSSIBLE_DUPLICATE_REQUIRES_RESOLUTION';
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

		if _application.submission_mode = 'association_assisted' then
			insert into public.organization_members (
				organization_id, user_id, role_title, is_primary_admin, membership_status,
				approved_by, registration_application_id
			) values (
				_organization_id, _application.nominee_user_id, 'Primary Organization Admin', true,
				'pending_acceptance', _reviewer_id, _application.id
			);
		else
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
				reviewed_at = now(), review_note = nullif(btrim(_review_note), ''), updated_at = now()
		where id = _application.id;
	else
		update public.organization_registration_applications
		set status = _decision, reviewed_by = _reviewer_id,
				reviewed_at = now(), review_note = nullif(btrim(_review_note), ''), updated_at = now()
		where id = _application.id;
	end if;

	insert into public.organization_registration_review_events (
		application_id, reviewer_user_id, event_type, decision, note
	) values (
		_application.id, _reviewer_id, 'application_decision', _decision,
		nullif(btrim(_review_note), '')
	);

	return _organization_id;
end;
$$;

revoke all on function public.decide_organization_registration(uuid, text, text) from public, anon;
grant execute on function public.decide_organization_registration(uuid, text, text) to authenticated;

create or replace function public.accept_organization_admin_assignment(_application_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
	_user_id uuid := (select auth.uid());
	_application public.organization_registration_applications%rowtype;
begin
	if _user_id is null then
		raise exception 'AUTHENTICATION_REQUIRED';
	end if;

	select application.* into _application
	from public.organization_registration_applications application
	where application.id = _application_id
		and application.nominee_user_id = _user_id
		and application.submission_mode = 'association_assisted'
		and application.status = 'approved'
	for update;
	if _application.id is null then
		raise exception 'ADMIN_ASSIGNMENT_NOT_FOUND';
	end if;

	update public.organization_members
	set membership_status = 'active'
	where registration_application_id = _application.id
		and user_id = _user_id
		and membership_status = 'pending_acceptance'
	returning organization_id into _application.organization_id;
	if _application.organization_id is null then
		raise exception 'ADMIN_ASSIGNMENT_NOT_PENDING';
	end if;

	insert into public.user_roles (user_id, role)
	values (_user_id, 'org_admin')
	on conflict (user_id, role) do nothing;

	return _application.organization_id;
end;
$$;

revoke all on function public.accept_organization_admin_assignment(uuid) from public, anon;
grant execute on function public.accept_organization_admin_assignment(uuid) to authenticated;
