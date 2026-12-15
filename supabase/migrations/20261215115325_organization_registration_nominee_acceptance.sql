alter table public.organization_registration_applications
	alter column nominee_user_id drop not null,
	add column nominee_email text;

update public.organization_registration_applications application
set nominee_email = auth_user.email
from auth.users auth_user
where auth_user.id = application.nominee_user_id
	and application.nominee_email is null;

alter table public.organization_registration_applications
	add constraint organization_registration_nominee_email_check
		check (submission_mode = 'self' or nominee_email is not null);

create table public.organization_admin_assignment_events (
	id uuid primary key default gen_random_uuid(),
	organization_id uuid not null references public.organizations(id) on delete restrict,
	user_id uuid not null references auth.users(id) on delete restrict,
	registration_application_id uuid not null references public.organization_registration_applications(id) on delete restrict,
	actor_user_id uuid not null references auth.users(id) on delete restrict,
	event_type text not null check (event_type in ('accepted', 'suspended', 'revoked', 'expired')),
	created_at timestamptz not null default now()
);

create index organization_admin_assignment_events_org_idx
	on public.organization_admin_assignment_events (organization_id, created_at desc);

alter table public.organization_admin_assignment_events enable row level security;
revoke all on table public.organization_admin_assignment_events from anon, authenticated;
grant all on table public.organization_admin_assignment_events to service_role;

create or replace function public.decide_organization_registration(
	_application_id uuid,
	_decision text,
	_review_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
	_reviewer_id uuid := (select auth.uid());
	_application public.organization_registration_applications%rowtype;
	_organization_id uuid;
	_required_documents text[];
begin
	if _reviewer_id is null or _decision not in ('approved', 'rejected', 'needs_revision') then
		raise exception 'INVALID_REGISTRATION_DECISION';
	end if;

	select application.* into _application
	from public.organization_registration_applications application
	where application.id = _application_id
	for update;
	if _application.id is null then
		raise exception 'REGISTRATION_APPLICATION_NOT_FOUND';
	end if;
	if not private.can_review_organization_province(_application.province, _reviewer_id) then
		raise exception 'REVIEWER_FORBIDDEN';
	end if;
	if _application.status not in ('submitted', 'in_review', 'needs_revision') then
		raise exception 'REGISTRATION_APPLICATION_NOT_REVIEWABLE';
	end if;
	if _application.created_by_user_id = _reviewer_id then
		raise exception 'SELF_APPROVAL_FORBIDDEN';
	end if;

	if _decision = 'approved' then
		if _application.duplicate_review_status <> 'clear' then
			raise exception 'DUPLICATE_REVIEW_REQUIRED';
		end if;

		if exists (
			select 1 from public.organizations organization
			where lower(btrim(organization.name)) = lower(btrim(_application.organization_name))
				and lower(btrim(organization.city)) = lower(btrim(_application.city))
				and lower(btrim(organization.province)) = lower(btrim(_application.province))
		) or (
			_application.legal_registration_number is not null
			and exists (
				select 1 from public.organizations organization
				where organization.legal_registration_number = _application.legal_registration_number
			)
		) then
			raise exception 'POSSIBLE_DUPLICATE_REQUIRES_RESOLUTION';
		end if;

		_required_documents := case _application.legal_form
			when 'legal_entity' then array['legal_registration', 'organization_authority']
			else array['organization_authority', 'board_resolution', 'operational_evidence']
		end;

		if exists (
			select 1 from unnest(_required_documents) required(kind)
			where not exists (
				select 1 from public.organization_registration_documents document
				where document.application_id = _application.id
					and document.document_kind = required.kind
					and document.status = 'verified'
			)
		) then
			raise exception 'REQUIRED_DOCUMENTS_NOT_VERIFIED';
		end if;

		insert into public.organizations (
			name, short_name, org_type, city, province, founded_year,
			verification_status, legal_form, legal_name, legal_registration_number,
			legal_document_review_status, home_venue, description
		) values (
			_application.organization_name, _application.short_name, _application.org_type,
			_application.city, _application.province, _application.founded_year,
			'verified', _application.legal_form, _application.legal_name,
			_application.legal_registration_number,
			case when _application.legal_form = 'legal_entity' then 'documents_reviewed' else 'not_applicable' end,
			_application.home_venue, _application.description
		) returning id into _organization_id;

		if _application.submission_mode = 'self' then
			insert into public.organization_members (
				organization_id, user_id, role_title, is_primary_admin, membership_status,
				approved_by, registration_application_id
			) values (
				_organization_id, _application.nominee_user_id, 'Primary Organization Admin', true,
				'active', _reviewer_id, _application.id
			);
			insert into public.user_roles (user_id, role)
			values (_application.nominee_user_id, 'org_admin')
			on conflict (user_id, role) do nothing;
		end if;

		update public.organization_registration_applications
		set organization_id = _organization_id, status = 'approved', reviewed_by = _reviewer_id,
				reviewed_at = now(), review_note = nullif(btrim(_review_note), ''), updated_at = now()
		where id = _application.id;
	else
		update public.organization_registration_applications
		set status = _decision, reviewed_by = _reviewer_id,
				reviewed_at = now(), review_note = nullif(btrim(_review_note), ''), updated_at = now()
		where id = _application.id;
	end if;

	insert into public.organization_registration_review_events (
		application_id, reviewer_user_id, event_type, decision, note
	) values (
		_application.id, _reviewer_id, 'application_decision', _decision,
		nullif(btrim(_review_note), '')
	);

	return _organization_id;
end;
$$;

create or replace function public.accept_organization_admin_assignment(_application_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
	_user_id uuid := (select auth.uid());
	_verified_email text;
	_application public.organization_registration_applications%rowtype;
	_organization_id uuid;
begin
	if _user_id is null then
		raise exception 'AUTHENTICATION_REQUIRED';
	end if;

	select lower(auth_user.email) into _verified_email
	from auth.users auth_user
	where auth_user.id = _user_id
		and auth_user.email_confirmed_at is not null;
	if _verified_email is null then
		raise exception 'VERIFIED_EMAIL_REQUIRED';
	end if;

	select application.* into _application
	from public.organization_registration_applications application
	where application.id = _application_id
		and application.submission_mode = 'association_assisted'
		and application.status = 'approved'
		and application.nominee_user_id is null
		and lower(application.nominee_email) = _verified_email
	for update;
	if _application.id is null then
		raise exception 'ADMIN_ASSIGNMENT_NOT_FOUND';
	end if;

	_organization_id := _application.organization_id;
	update public.organization_registration_applications
	set nominee_user_id = _user_id, updated_at = now()
	where id = _application.id;

	insert into public.organization_members (
		organization_id, user_id, role_title, is_primary_admin, membership_status,
		approved_by, registration_application_id
	) values (
		_organization_id, _user_id, 'Primary Organization Admin', true, 'active',
		_application.reviewed_by, _application.id
	);

	insert into public.user_roles (user_id, role)
	values (_user_id, 'org_admin')
	on conflict (user_id, role) do nothing;

	insert into public.organization_admin_assignment_events (
		organization_id, user_id, registration_application_id, actor_user_id, event_type
	) values (
		_organization_id, _user_id, _application.id, _user_id, 'accepted'
	);

	return _organization_id;
end;
$$;
