create or replace function private.can_review_role_application_document_file(_object_name text)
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
	if not (select public.has_role((select auth.uid()), 'association')) then
		return false;
	end if;

	_folders := storage.foldername(_object_name);
	if array_length(_folders, 1) < 3
		or _folders[2] !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
	then
		return false;
	end if;
	_application_id := _folders[2]::uuid;

	return exists (
		select 1
		from public.role_applications application
		join public.person_identities subject on subject.id = application.subject_identity_id
		where application.id = _application_id
			and application.status in ('submitted', 'in_review', 'needs_revision')
			and not (application.details ? 'linkedPlayerIdentityId')
			and subject.subject_kind = 'account'
	);
end;
$$;

revoke all on function private.can_review_role_application_document_file(text) from public, anon;
grant execute on function private.can_review_role_application_document_file(text) to authenticated, service_role;

drop policy if exists "Association reviewers can view application documents"
	on public.role_application_documents;
create policy "Association reviewers can view supported adult application documents"
on public.role_application_documents for select to authenticated
using (
	(select public.has_role((select auth.uid()), 'association'))
	and exists (
		select 1
		from public.role_applications application
		join public.person_identities subject on subject.id = application.subject_identity_id
		where application.id = role_application_documents.application_id
			and application.status in ('submitted', 'in_review', 'needs_revision')
			and not (application.details ? 'linkedPlayerIdentityId')
			and subject.subject_kind = 'account'
	)
);

drop policy if exists "Applicants and association can read role application documents"
	on storage.objects;
create policy "Applicants and association can read supported role application documents"
on storage.objects for select to authenticated
using (
	bucket_id = 'role-application-documents'
	and (
		owner_id = (select auth.uid())::text
		or (select private.can_review_role_application_document_file(name))
	)
);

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
	_subject_kind text;
begin
	if _reviewer_user_id is null
		or _reviewer_user_id is distinct from (select auth.uid())
		or not (select public.has_role(_reviewer_user_id, 'association')) then
		raise exception 'REVIEWER_FORBIDDEN';
	end if;
	if _decision is null or _decision not in ('verified', 'needs_revision', 'rejected') then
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

	select identity.subject_kind into _subject_kind
	from public.person_identities identity
	where identity.id = _application.subject_identity_id;
	if _subject_kind is distinct from 'account'
		or (_application.details ? 'linkedPlayerIdentityId') then
		raise exception 'IDENTITY_REVIEW_REQUIRES_SUPPORTED_ADULT_ACCOUNT';
	end if;

	select * into _document
	from public.role_application_documents document
	where document.id = _document_id and document.application_id = _application.id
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
