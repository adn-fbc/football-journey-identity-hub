alter table public.organization_registration_applications
	add column applicant_full_name text
		check (applicant_full_name is null or length(btrim(applicant_full_name)) between 2 and 120);
