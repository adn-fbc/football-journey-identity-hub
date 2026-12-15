alter table public.organization_registration_applications
	add column applicant_email text
		check (applicant_email is null or length(btrim(applicant_email)) between 3 and 254);

update public.organization_registration_applications application
set applicant_email = auth_user.email
from auth.users auth_user
where auth_user.id = application.created_by_user_id
	and application.applicant_email is null;
