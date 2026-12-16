alter table public.role_application_review_events
	add column review_type text not null default 'application'
		check (review_type in ('application', 'document')),
	add column document_id uuid references public.role_application_documents(id) on delete set null;

alter table public.role_application_review_events
	drop constraint role_application_review_events_decision_check,
	add constraint role_application_review_events_decision_check
		check (
			(review_type = 'document' and decision in ('verified', 'needs_revision', 'rejected') and document_id is not null)
			or (review_type = 'application' and decision in ('approved', 'needs_revision', 'rejected') and document_id is null)
		);

create index role_application_review_events_document_idx
	on public.role_application_review_events (document_id, created_at desc)
	where document_id is not null;

create or replace function private.can_upload_role_application_document(_object_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
	_folders text[];
	_application_id uuid;
begin
	_folders := storage.foldername(_object_name);
	if array_length(_folders, 1) < 3
		or _folders[1] <> (select auth.uid())::text
		or _folders[2] !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
		or _folders[3] not in (
			'ktp', 'birth_certificate', 'family_card', 'education_record', 'coach_license',
			'organization_authority', 'competition_authority', 'referee_license', 'scout_credential'
		)
	then
		return false;
	end if;

	_application_id := _folders[2]::uuid;
	return exists (
		select 1 from public.role_applications application
		where application.id = _application_id
			and application.applicant_user_id = (select auth.uid())
			and application.status in ('draft', 'needs_revision')
	);
end;
$$;

create or replace function private.apply_role_application_document_review(
	_document_id uuid,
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
	_document public.role_application_documents%rowtype;
	_application_id uuid;
begin
	if _reviewer_user_id is null
		or _reviewer_user_id is distinct from (select auth.uid())
		or not (select public.has_role(_reviewer_user_id, 'association')) then
		raise exception 'REVIEWER_FORBIDDEN';
	end if;
	if _decision not in ('verified', 'needs_revision', 'rejected') then
		raise exception 'INVALID_ROLE_DOCUMENT_DECISION';
	end if;
	if _decision in ('needs_revision', 'rejected') and length(btrim(coalesce(_review_note, ''))) < 5 then
		raise exception 'REVIEW_NOTE_REQUIRED';
	end if;

	select document.application_id into _application_id
	from public.role_application_documents document
	where document.id = _document_id;
	if _application_id is null then
		raise exception 'ROLE_APPLICATION_DOCUMENT_NOT_FOUND';
	end if;

	select * into _application
	from public.role_applications application
	where application.id = _application_id
	for update;
	if _application.id is null then
		raise exception 'ROLE_APPLICATION_NOT_FOUND';
	end if;
	if _application.status not in ('submitted', 'in_review', 'needs_revision') then
		raise exception 'ROLE_APPLICATION_NOT_REVIEWABLE';
	end if;
	if _application.applicant_user_id = _reviewer_user_id then
		raise exception 'SELF_REVIEW_FORBIDDEN';
	end if;

	select * into _document
	from public.role_application_documents document
	where document.id = _document_id
		and document.application_id = _application.id
	for update;
	if _document.id is null then
		raise exception 'ROLE_APPLICATION_DOCUMENT_NOT_FOUND';
	end if;

	update public.role_application_documents
	set status = _decision,
		review_note = nullif(btrim(_review_note), ''),
		reviewed_by = _reviewer_user_id,
		reviewed_at = clock_timestamp()
	where id = _document.id;

	update public.role_applications
	set status = case when _decision = 'verified' then 'in_review' else 'needs_revision' end,
		review_note = case when _decision = 'verified' then review_note else nullif(btrim(_review_note), '') end,
		updated_at = clock_timestamp()
	where id = _application.id;

	insert into public.role_application_review_events (
		application_id, reviewer_user_id, decision, review_note, review_type, document_id
	) values (
		_application.id, _reviewer_user_id, _decision, nullif(btrim(_review_note), ''), 'document', _document.id
	);

	return _decision;
end;
$$;

revoke all on function private.apply_role_application_document_review(uuid, uuid, text, text) from public, anon;
grant execute on function private.apply_role_application_document_review(uuid, uuid, text, text) to authenticated, service_role;

create or replace function public.review_role_application_document(
	_document_id uuid,
	_decision text,
	_review_note text default null
)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
begin
	return private.apply_role_application_document_review(
		_document_id,
		(select auth.uid()),
		_decision,
		_review_note
	);
end;
$$;

revoke all on function public.review_role_application_document(uuid, text, text) from public, anon;
grant execute on function public.review_role_application_document(uuid, text, text) to authenticated;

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
	_account_identity public.person_identities%rowtype;
	_subject_identity public.person_identities%rowtype;
	_organization_id uuid;
	_required_documents text[];
begin
	if _reviewer_user_id is null
		or _reviewer_user_id is distinct from (select auth.uid())
		or not (select public.has_role(_reviewer_user_id, 'association')) then
		raise exception 'REVIEWER_FORBIDDEN';
	end if;
	if _decision not in ('approved', 'rejected', 'needs_revision') then
		raise exception 'INVALID_ROLE_APPLICATION_DECISION';
	end if;
	if _decision in ('needs_revision', 'rejected') and length(btrim(coalesce(_review_note, ''))) < 5 then
		raise exception 'REVIEW_NOTE_REQUIRED';
	end if;

	select * into _application
	from public.role_applications application
	where application.id = _application_id
	for update;
	if _application.id is null then
		raise exception 'ROLE_APPLICATION_NOT_FOUND';
	end if;
	if _application.status not in ('submitted', 'in_review', 'needs_revision') then
		raise exception 'ROLE_APPLICATION_NOT_REVIEWABLE';
	end if;
	if _application.applicant_user_id = _reviewer_user_id then
		raise exception 'SELF_REVIEW_FORBIDDEN';
	end if;

	if _decision = 'approved' then
		select * into _account_identity
		from public.person_identities identity
		where identity.id = _application.account_identity_id
		for update;
		select * into _subject_identity
		from public.person_identities identity
		where identity.id = _application.subject_identity_id;

		if _account_identity.id is null
			or _account_identity.subject_kind <> 'account'
			or _account_identity.subject_user_id is distinct from _application.applicant_user_id
			or _subject_identity.id is distinct from _account_identity.id
			or (_application.details ? 'linkedPlayerIdentityId') then
			raise exception 'IDENTITY_REVIEW_REQUIRES_SUPPORTED_ADULT_ACCOUNT';
		end if;

		if _account_identity.verification_status = 'rejected' then
			raise exception 'IDENTITY_REVIEW_REJECTED';
		end if;

		_required_documents := array['ktp'] || case _application.requested_role
			when 'coach' then array['coach_license']
			when 'org_admin' then array['organization_authority']
			when 'competition_organizer' then array['competition_authority']
			when 'referee' then array['referee_license']
			when 'scout' then array['scout_credential']
			else array[]::text[]
		end;

		if exists (
			select 1 from unnest(_required_documents) required(kind)
			where not exists (
				select 1
				from public.role_application_documents document
				where document.application_id = _application.id
					and document.document_kind = required.kind
					and document.identity_id = _account_identity.id
					and document.status = 'verified'
					and not exists (
						select 1 from public.role_application_documents newer
						where newer.application_id = document.application_id
							and newer.document_kind = document.document_kind
							and newer.identity_id = document.identity_id
							and (newer.uploaded_at, newer.id) > (document.uploaded_at, document.id)
					)
			)
		) then
			raise exception 'REQUIRED_ROLE_DOCUMENTS_NOT_VERIFIED';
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

		update public.person_identities
		set verification_status = 'verified', verified_by = _reviewer_user_id,
			verified_at = clock_timestamp(), updated_at = clock_timestamp()
		where id = _account_identity.id;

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
	_application public.organization_registration_applications%rowtype;
	_application_id uuid;
begin
	if _reviewer_id is null or _decision not in ('verified', 'needs_revision', 'rejected') then
		raise exception 'INVALID_DOCUMENT_REVIEW';
	end if;
	if _decision in ('needs_revision', 'rejected') and length(btrim(coalesce(_review_note, ''))) < 5 then
		raise exception 'REVIEW_NOTE_REQUIRED';
	end if;

	select document.application_id into _application_id
	from public.organization_registration_documents document
	where document.id = _document_id;
	if _application_id is null then
		raise exception 'REGISTRATION_DOCUMENT_NOT_FOUND';
	end if;

	select * into _application
	from public.organization_registration_applications application
	where application.id = _application_id
	for update;
	if _application.id is null then
		raise exception 'REGISTRATION_APPLICATION_NOT_FOUND';
	end if;
	if _application.status not in ('submitted', 'in_review', 'needs_revision') then
		raise exception 'REGISTRATION_APPLICATION_NOT_REVIEWABLE';
	end if;
	if _application.created_by_user_id = _reviewer_id then
		raise exception 'SELF_REVIEW_FORBIDDEN';
	end if;
	if not private.can_review_organization_province(_application.province, _reviewer_id) then
		raise exception 'REVIEWER_FORBIDDEN';
	end if;

	select * into _document
	from public.organization_registration_documents document
	where document.id = _document_id and document.application_id = _application.id
	for update;
	if _document.id is null then
		raise exception 'REGISTRATION_DOCUMENT_NOT_FOUND';
	end if;

	update public.organization_registration_documents
	set status = _decision,
		review_note = nullif(btrim(_review_note), ''),
		reviewed_by = _reviewer_id,
		reviewed_at = clock_timestamp()
	where id = _document.id;

	update public.organization_registration_applications
	set status = case when _decision = 'verified' then 'in_review' else 'needs_revision' end,
		review_note = case when _decision = 'verified' then review_note else nullif(btrim(_review_note), '') end,
		updated_at = clock_timestamp()
	where id = _application.id;

	insert into public.organization_registration_review_events (
		application_id, reviewer_user_id, event_type, document_id, decision, note, created_at
	) values (
		_application.id, _reviewer_id, 'document_review', _document.id,
		_decision, nullif(btrim(_review_note), ''), clock_timestamp()
	);

	return _decision;
end;
$$;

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

	select * into _application
	from public.organization_registration_applications application
	where application.id = _application_id
	for update;
	if _application.id is null then
		raise exception 'REGISTRATION_APPLICATION_NOT_FOUND';
	end if;
	if _application.status not in ('submitted', 'in_review', 'needs_revision') then
		raise exception 'REGISTRATION_APPLICATION_NOT_REVIEWABLE';
	end if;
	if _application.created_by_user_id = _reviewer_id then
		raise exception 'SELF_REVIEW_FORBIDDEN';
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
