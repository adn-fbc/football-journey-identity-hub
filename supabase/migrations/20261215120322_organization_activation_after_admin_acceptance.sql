create or replace function private.defer_assisted_organization_activation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
	if new.status = 'approved'
		and old.status is distinct from 'approved'
		and new.submission_mode = 'association_assisted'
		and new.organization_id is not null
	then
		update public.organizations
		set verification_status = 'pending',
				legal_document_review_status = case
					when new.legal_form = 'legal_entity' then 'pending'
					else 'not_applicable'
				end
		where id = new.organization_id;
	end if;
	return new;
end;
$$;

create trigger defer_assisted_organization_activation
after update of status on public.organization_registration_applications
for each row execute function private.defer_assisted_organization_activation();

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
	then
		return new;
	end if;

	select application.* into _application
	from public.organization_registration_applications application
	where application.id = new.registration_application_id
		and application.status = 'approved'
		and application.organization_id = new.organization_id
		and application.nominee_user_id = new.user_id;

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

create trigger activate_organization_after_admin_acceptance
before insert on public.organization_members
for each row execute function private.activate_organization_after_admin_acceptance();
