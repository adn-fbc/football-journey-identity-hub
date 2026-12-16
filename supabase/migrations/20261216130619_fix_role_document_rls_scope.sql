create or replace function private.can_review_role_application_documents(_application_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
	select (select public.has_role((select auth.uid()), 'association'))
		and exists (
			select 1
			from public.role_applications application
			join public.person_identities subject on subject.id = application.subject_identity_id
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
create policy "Association reviewers can view supported adult application documents"
on public.role_application_documents for select to authenticated
using ((select private.can_review_role_application_documents(application_id)));
