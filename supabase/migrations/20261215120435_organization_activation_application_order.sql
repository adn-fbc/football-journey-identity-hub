create or replace function private.activate_organization_after_admin_acceptance()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
	_application public.organization_registration_applications%rowtype;
begin
	if new.registration_application_id is null
		or not new.is_primary_admin
		or new.membership_status <> 'active'
		or new.approved_by is null
	then
		return new;
	end if;

	select application.* into _application
	from public.organization_registration_applications application
	where application.id = new.registration_application_id
		and application.nominee_user_id = new.user_id
		and (
			(
				application.submission_mode = 'self'
				and application.status in ('submitted', 'in_review', 'needs_revision')
				and application.organization_id is null
			)
			or (
				application.status = 'approved'
				and application.organization_id = new.organization_id
			)
		);

	if _application.id is null then
		raise exception 'APPROVED_ADMIN_ASSIGNMENT_REQUIRED';
	end if;

	update public.organizations
	set verification_status = 'verified',
			legal_document_review_status = case
				when _application.legal_form = 'legal_entity' then 'documents_reviewed'
				else 'not_applicable'
			end
	where id = new.organization_id;

	return new;
end;
$$;
