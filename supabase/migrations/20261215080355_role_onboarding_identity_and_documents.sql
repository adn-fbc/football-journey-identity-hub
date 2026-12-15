create table public.person_identities (
	id uuid primary key default gen_random_uuid(),
	subject_kind text not null check (subject_kind in ('account', 'player')),
	subject_user_id uuid references auth.users(id) on delete set null,
	custodian_user_id uuid not null references auth.users(id) on delete cascade,
	created_by_user_id uuid not null references auth.users(id) on delete restrict,
	organization_id uuid references public.organizations(id) on delete restrict,
	full_name text not null check (length(btrim(full_name)) > 0),
	date_of_birth date not null,
	national_id_ciphertext text not null,
	national_id_fingerprint text not null unique check (national_id_fingerprint ~ '^[0-9a-f]{64}$'),
	national_id_last4 char(4) not null check (national_id_last4 ~ '^[0-9]{4}$'),
	verification_status text not null default 'pending'
		check (verification_status in ('pending', 'verified', 'rejected', 'needs_revision')),
	verified_by uuid references auth.users(id) on delete set null,
	verified_at timestamptz,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now(),
	check (
		(subject_kind = 'account' and subject_user_id = custodian_user_id and organization_id is null)
		or subject_kind = 'player'
	)
);

create unique index person_identities_subject_user_id_idx
	on public.person_identities(subject_user_id)
	where subject_user_id is not null;
create index person_identities_custodian_user_id_idx
	on public.person_identities(custodian_user_id);
create index person_identities_organization_id_idx
	on public.person_identities(organization_id)
	where organization_id is not null;

alter table public.person_identities enable row level security;
revoke all on table public.person_identities from anon, authenticated;
grant all on table public.person_identities to service_role;

create table public.role_applications (
	id uuid primary key default gen_random_uuid(),
	applicant_user_id uuid not null references auth.users(id) on delete cascade,
	account_identity_id uuid not null references public.person_identities(id) on delete restrict,
	subject_identity_id uuid not null references public.person_identities(id) on delete restrict,
	requested_role public.app_role not null check (requested_role <> 'association'),
	organization_id uuid references public.organizations(id) on delete restrict,
	details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object'),
	status text not null default 'draft'
		check (status in ('draft', 'submitted', 'in_review', 'needs_revision', 'approved', 'rejected', 'identity_verified')),
	review_note text,
	reviewed_by uuid references auth.users(id) on delete set null,
	submitted_at timestamptz,
	reviewed_at timestamptz,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now()
);

create index role_applications_applicant_status_idx
	on public.role_applications(applicant_user_id, status, created_at desc);
create index role_applications_reviewer_queue_idx
	on public.role_applications(status, submitted_at)
	where status in ('submitted', 'in_review', 'needs_revision');
create index role_applications_subject_identity_id_idx
	on public.role_applications(subject_identity_id);

alter table public.role_applications enable row level security;
revoke all on table public.role_applications from anon, authenticated;
grant select on table public.role_applications to authenticated;
grant all on table public.role_applications to service_role;

create policy "Applicants can view their own role applications"
on public.role_applications for select to authenticated
using ((select auth.uid()) = applicant_user_id);

create policy "Association reviewers can view role applications"
on public.role_applications for select to authenticated
using ((select public.has_role((select auth.uid()), 'association')));

create table public.role_application_documents (
	id uuid primary key default gen_random_uuid(),
	application_id uuid not null references public.role_applications(id) on delete cascade,
	identity_id uuid not null references public.person_identities(id) on delete restrict,
	document_kind text not null check (document_kind in (
		'ktp',
		'birth_certificate',
		'family_card',
		'education_record',
		'coach_license',
		'organization_authority',
		'competition_authority',
		'referee_license',
		'scout_credential'
	)),
	storage_path text not null unique,
	file_name text not null check (length(btrim(file_name)) > 0),
	file_size integer not null check (file_size > 0 and file_size <= 5242880),
	mime_type text not null check (mime_type in ('application/pdf', 'image/jpeg', 'image/png')),
	status text not null default 'pending' check (status in ('pending', 'verified', 'rejected', 'needs_revision')),
	review_note text,
	reviewed_by uuid references auth.users(id) on delete set null,
	uploaded_at timestamptz not null default now(),
	reviewed_at timestamptz
);

create index role_application_documents_application_id_idx
	on public.role_application_documents(application_id);
create index role_application_documents_identity_id_idx
	on public.role_application_documents(identity_id);

alter table public.role_application_documents enable row level security;
revoke all on table public.role_application_documents from anon, authenticated;
grant select on table public.role_application_documents to authenticated;
grant all on table public.role_application_documents to service_role;

create policy "Applicants can view their own application documents"
on public.role_application_documents for select to authenticated
using (
	exists (
		select 1 from public.role_applications application
		where application.id = role_application_documents.application_id
			and application.applicant_user_id = (select auth.uid())
	)
);

create policy "Association reviewers can view application documents"
on public.role_application_documents for select to authenticated
using ((select public.has_role((select auth.uid()), 'association')));

create schema if not exists private;
grant usage on schema private to authenticated;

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
			and application.status = 'draft'
	);
end;
$$;

revoke all on function private.can_upload_role_application_document(text) from public, anon;
grant execute on function private.can_upload_role_application_document(text) to authenticated, service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
	'role-application-documents',
	'role-application-documents',
	false,
	5242880,
	array['application/pdf', 'image/jpeg', 'image/png']
)
on conflict (id) do update set
	public = false,
	file_size_limit = 5242880,
	allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png'];

drop policy if exists "Applicants can upload role application documents" on storage.objects;
create policy "Applicants can upload role application documents"
on storage.objects for insert to authenticated
with check (
	bucket_id = 'role-application-documents'
	and (select private.can_upload_role_application_document(name))
);

drop policy if exists "Applicants and association can read role application documents" on storage.objects;
create policy "Applicants and association can read role application documents"
on storage.objects for select to authenticated
using (
	bucket_id = 'role-application-documents'
	and (
		owner_id = (select auth.uid())::text
		or (select public.has_role((select auth.uid()), 'association'))
	)
);

drop policy if exists "Applicants can delete draft role application documents" on storage.objects;
create policy "Applicants can delete draft role application documents"
on storage.objects for delete to authenticated
using (
	bucket_id = 'role-application-documents'
	and (select private.can_upload_role_application_document(name))
);
