alter table public.organizations
	add column legal_form text,
	add column legal_name text,
	add column legal_registration_number text,
	add column legal_document_review_status text not null default 'unknown'
		check (legal_document_review_status in ('unknown', 'not_applicable', 'pending', 'documents_reviewed'));

alter table public.organizations
	add constraint organizations_legal_form_check
		check (legal_form is null or legal_form in ('legal_entity', 'community'));

create unique index organizations_legal_registration_number_idx
	on public.organizations (legal_registration_number)
	where legal_registration_number is not null;

create index organizations_duplicate_lookup_idx
	on public.organizations (lower(name), lower(city), lower(province));

create table public.organization_registration_applications (
	id uuid primary key default gen_random_uuid(),
	created_by_user_id uuid not null references auth.users(id) on delete restrict,
	nominee_user_id uuid not null references auth.users(id) on delete restrict,
	submission_mode text not null check (submission_mode in ('self', 'association_assisted')),
	organization_id uuid references public.organizations(id) on delete restrict,
	organization_name text not null check (length(btrim(organization_name)) between 2 and 160),
	short_name text not null check (length(btrim(short_name)) between 2 and 60),
	org_type text not null check (org_type in ('SSB', 'Academy', 'Club')),
	legal_form text not null check (legal_form in ('legal_entity', 'community')),
	legal_name text,
	legal_registration_number text,
	city text not null check (length(btrim(city)) between 2 and 100),
	province text not null check (length(btrim(province)) between 2 and 100),
	founded_year integer not null check (founded_year between 1900 and extract(year from now())::integer),
	home_venue text,
	description text,
	board_members jsonb not null default '[]'::jsonb check (jsonb_typeof(board_members) = 'array'),
	status text not null default 'draft'
		check (status in ('draft', 'submitted', 'in_review', 'needs_revision', 'approved', 'rejected')),
	duplicate_review_status text not null default 'pending'
		check (duplicate_review_status in ('pending', 'clear', 'duplicate')),
	review_note text,
	reviewed_by uuid references auth.users(id) on delete set null,
	reviewed_at timestamptz,
	submitted_at timestamptz,
	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now(),
	check (
		(submission_mode = 'self' and created_by_user_id = nominee_user_id)
		or submission_mode = 'association_assisted'
	),
	check (legal_form = 'legal_entity' or legal_registration_number is null)
);

create index organization_registration_applicant_idx
	on public.organization_registration_applications (created_by_user_id, created_at desc);
create index organization_registration_nominee_idx
	on public.organization_registration_applications (nominee_user_id, created_at desc);
create index organization_registration_review_queue_idx
	on public.organization_registration_applications (province, status, submitted_at)
	where status in ('submitted', 'in_review', 'needs_revision');
create index organization_registration_duplicate_lookup_idx
	on public.organization_registration_applications
		(lower(organization_name), lower(city), lower(province), status);
create unique index organization_registration_one_approved_per_org_idx
	on public.organization_registration_applications (organization_id)
	where organization_id is not null;

create table public.organization_registration_documents (
	id uuid primary key default gen_random_uuid(),
	application_id uuid not null references public.organization_registration_applications(id) on delete cascade,
	document_kind text not null check (document_kind in (
		'legal_registration', 'organization_authority', 'board_resolution', 'operational_evidence'
	)),
	storage_path text not null unique,
	file_name text not null check (length(btrim(file_name)) between 1 and 180),
	file_size integer not null check (file_size between 1 and 10485760),
	mime_type text not null check (mime_type in ('application/pdf', 'image/jpeg', 'image/png')),
	status text not null default 'pending'
		check (status in ('pending', 'verified', 'needs_revision', 'rejected')),
	review_note text,
	reviewed_by uuid references auth.users(id) on delete set null,
	reviewed_at timestamptz,
	uploaded_at timestamptz not null default now()
);

create index organization_registration_documents_application_idx
	on public.organization_registration_documents (application_id, document_kind, uploaded_at desc);

create table public.organization_registration_review_events (
	id uuid primary key default gen_random_uuid(),
	application_id uuid not null references public.organization_registration_applications(id) on delete cascade,
	reviewer_user_id uuid not null references auth.users(id) on delete restrict,
	event_type text not null check (event_type in ('duplicate_check', 'document_review', 'application_decision')),
	document_id uuid references public.organization_registration_documents(id) on delete restrict,
	decision text not null,
	note text,
	created_at timestamptz not null default now()
);

create index organization_registration_review_events_application_idx
	on public.organization_registration_review_events (application_id, created_at desc);

create table public.organization_reviewer_scopes (
	id uuid primary key default gen_random_uuid(),
	reviewer_user_id uuid not null references auth.users(id) on delete cascade,
	province text not null check (length(btrim(province)) between 2 and 100),
	assigned_by uuid not null references auth.users(id) on delete restrict,
	is_active boolean not null default true,
	created_at timestamptz not null default now(),
	unique (reviewer_user_id, province)
);

create index organization_reviewer_scopes_user_idx
	on public.organization_reviewer_scopes (reviewer_user_id, is_active);

alter table public.organization_members
	add column membership_status text not null default 'active'
		check (membership_status in ('active', 'suspended', 'revoked', 'expired')),
	add column valid_from date not null default current_date,
	add column valid_until date,
	add column approved_by uuid references auth.users(id) on delete set null,
	add column registration_application_id uuid references public.organization_registration_applications(id) on delete restrict,
	add constraint organization_members_validity_check
		check (valid_until is null or valid_until >= valid_from);

create unique index organization_members_one_active_primary_admin_idx
	on public.organization_members (organization_id)
	where is_primary_admin and membership_status = 'active';

create unique index organization_members_registration_application_idx
	on public.organization_members (registration_application_id)
	where registration_application_id is not null;

alter table public.organization_registration_applications enable row level security;
alter table public.organization_registration_documents enable row level security;
alter table public.organization_registration_review_events enable row level security;
alter table public.organization_reviewer_scopes enable row level security;

revoke all on table public.organization_registration_applications from anon, authenticated;
revoke all on table public.organization_registration_documents from anon, authenticated;
revoke all on table public.organization_registration_review_events from anon, authenticated;
revoke all on table public.organization_reviewer_scopes from anon, authenticated;
grant all on table public.organization_registration_applications to service_role;
grant all on table public.organization_registration_documents to service_role;
grant all on table public.organization_registration_review_events to service_role;
grant all on table public.organization_reviewer_scopes to service_role;

revoke insert, delete on table public.organizations from authenticated;
revoke update on table public.organizations from authenticated;
grant update (name, short_name, city, province, crest_color, home_venue, description)
	on table public.organizations to authenticated;
revoke insert, update, delete on table public.organization_members from authenticated;
grant select on table public.organization_members to authenticated;

create or replace function private.can_review_organization_province(_province text, _reviewer_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
	select exists (
		select 1
		from public.organization_reviewer_scopes scope
		join public.user_roles role_assignment
			on role_assignment.user_id = scope.reviewer_user_id
		 and role_assignment.role = 'association'
		where scope.reviewer_user_id = _reviewer_id
			and scope.is_active
			and lower(btrim(scope.province)) = lower(btrim(_province))
	);
$$;

revoke all on function private.can_review_organization_province(text, uuid) from public, anon;
grant execute on function private.can_review_organization_province(text, uuid) to authenticated, service_role;

create or replace function private.is_primary_org_admin(_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
	select exists (
		select 1
		from public.organization_members member
		where member.organization_id = _org_id
			and member.user_id = (select auth.uid())
			and member.is_primary_admin
			and member.membership_status = 'active'
			and member.valid_from <= current_date
			and (member.valid_until is null or member.valid_until >= current_date)
	);
$$;

revoke all on function private.is_primary_org_admin(uuid) from public, anon;
grant execute on function private.is_primary_org_admin(uuid) to authenticated, service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
	'organization-registration-documents',
	'organization-registration-documents',
	false,
	10485760,
	array['application/pdf', 'image/jpeg', 'image/png']
)
on conflict (id) do update set
	public = false,
	file_size_limit = 10485760,
	allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png'];

create or replace function private.can_upload_organization_registration_document(_object_name text)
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
		or _folders[3] not in ('legal_registration', 'organization_authority', 'board_resolution', 'operational_evidence')
	then
		return false;
	end if;

	_application_id := _folders[2]::uuid;
	return exists (
		select 1
		from public.organization_registration_applications application
		where application.id = _application_id
			and application.created_by_user_id = (select auth.uid())
			and application.status in ('draft', 'needs_revision')
	);
end;
$$;

revoke all on function private.can_upload_organization_registration_document(text) from public, anon;
grant execute on function private.can_upload_organization_registration_document(text) to authenticated, service_role;

drop policy if exists "Applicants can upload organization registration documents" on storage.objects;
create policy "Applicants can upload organization registration documents"
on storage.objects for insert to authenticated
with check (
	bucket_id = 'organization-registration-documents'
	and (select private.can_upload_organization_registration_document(name))
);

drop policy if exists "Applicants can delete draft organization registration documents" on storage.objects;
create policy "Applicants can delete draft organization registration documents"
on storage.objects for delete to authenticated
using (
	bucket_id = 'organization-registration-documents'
	and (select private.can_upload_organization_registration_document(name))
);
