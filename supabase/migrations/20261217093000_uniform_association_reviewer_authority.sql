create or replace function private.is_active_association_reviewer(_reviewer_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
	select _reviewer_user_id = (select auth.uid())
		and exists (
			select 1
			from public.user_roles role_assignment
			join public.association_memberships membership
				on membership.user_id = role_assignment.user_id
			join public.associations association
				on association.id = membership.association_id
			where role_assignment.user_id = _reviewer_user_id
				and role_assignment.role = 'association'
				and association.code = 'PSSI-SULSEL'
				and association.status = 'active'
				and membership.membership_status = 'active'
				and membership.valid_from <= current_date
				and (membership.valid_until is null or membership.valid_until >= current_date)
		);
$$;

revoke all on function private.is_active_association_reviewer(uuid) from public, anon;
grant execute on function private.is_active_association_reviewer(uuid) to authenticated, service_role;

drop policy if exists "Applicants and association reviewers can read role applications"
	on public.role_applications;
create policy "Applicants and active association reviewers can read role applications"
	on public.role_applications for select to authenticated
	using (
		(select auth.uid()) = applicant_user_id
		or (select private.is_active_association_reviewer((select auth.uid())))
	);

create or replace function private.can_review_role_application_documents(_application_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
	select (select private.is_active_association_reviewer((select auth.uid())))
		and exists (
			select 1
			from public.role_applications application
			join public.person_identities subject
				on subject.id = application.subject_identity_id
			where application.id = _application_id
				and application.status in ('submitted', 'in_review', 'needs_revision')
				and not (application.details ? 'linkedPlayerIdentityId')
				and subject.subject_kind = 'account'
		);
$$;

revoke all on function private.can_review_role_application_documents(uuid) from public, anon;
grant execute on function private.can_review_role_application_documents(uuid) to authenticated, service_role;

drop policy if exists "Association reviewers can view supported adult application documents"
	on public.role_application_documents;
drop policy if exists "Applicants and authorized reviewers can read role application documents"
	on public.role_application_documents;
create policy "Applicants and active association reviewers can read role application documents"
	on public.role_application_documents for select to authenticated
	using (
		exists (
			select 1
			from public.role_applications application
			where application.id = role_application_documents.application_id
				and application.applicant_user_id = (select auth.uid())
		)
		or (select private.can_review_role_application_documents(role_application_documents.application_id))
	);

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
declare
	_reviewer_id uuid := (select auth.uid());
begin
	if _reviewer_id is null
		or not (select private.is_active_association_reviewer(_reviewer_id)) then
		raise exception 'REVIEWER_FORBIDDEN';
	end if;

	return private.apply_role_application_document_review(
		_document_id,
		_reviewer_id,
		_decision,
		_review_note
	);
end;
$$;

revoke all on function public.review_role_application_document(uuid, text, text) from public, anon;
grant execute on function public.review_role_application_document(uuid, text, text) to authenticated;

create or replace function public.review_role_application(
	_application_id uuid,
	_decision text,
	_review_note text default null
)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
	_reviewer_id uuid := (select auth.uid());
begin
	if _decision not in ('approved', 'rejected', 'needs_revision') then
		raise exception 'INVALID_ROLE_APPLICATION_DECISION';
	end if;

	if _reviewer_id is null
		or not (select private.is_active_association_reviewer(_reviewer_id)) then
		raise exception 'REVIEWER_FORBIDDEN';
	end if;

	return private.apply_role_application_review(
		_application_id,
		_reviewer_id,
		_decision,
		_review_note
	);
end;
$$;

revoke all on function public.review_role_application(uuid, text, text) from public, anon;
grant execute on function public.review_role_application(uuid, text, text) to authenticated;

drop policy if exists "Public can view verified organizations" on public.organizations;
create policy "Public can view verified organizations"
	on public.organizations for select to anon
	using (verification_status = 'verified');
create policy "Authenticated users can view verified or administered organizations"
	on public.organizations for select to authenticated
	using (verification_status = 'verified' or public.is_org_admin(id));

revoke execute on function public.is_org_admin(uuid) from anon;
revoke execute on function private.is_primary_org_admin(uuid) from anon;
grant execute on function private.is_primary_org_admin(uuid) to authenticated, service_role;
