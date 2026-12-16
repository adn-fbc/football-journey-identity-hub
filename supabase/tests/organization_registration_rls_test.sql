begin;
select plan(34);

insert into auth.users (id, email)
values
  ('11111111-1111-1111-1111-111111111111', 'applicant@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'nominee@example.test'),
  ('33333333-3333-3333-3333-333333333333', 'reviewer@example.test'),
  ('44444444-4444-4444-4444-444444444444', 'reviewer-other-region@example.test'),
  ('55555555-5555-5555-5555-555555555555', 'assistant@example.test');

update auth.users set email_confirmed_at = now();

insert into public.user_roles (user_id, role)
values
  ('33333333-3333-3333-3333-333333333333', 'association'),
  ('44444444-4444-4444-4444-444444444444', 'association'),
  ('55555555-5555-5555-5555-555555555555', 'association');

insert into public.organization_reviewer_scopes (reviewer_user_id, province, assigned_by)
values
  ('33333333-3333-3333-3333-333333333333', 'South Sulawesi', '55555555-5555-5555-5555-555555555555'),
  ('44444444-4444-4444-4444-444444444444', 'North Sulawesi', '55555555-5555-5555-5555-555555555555'),
  ('55555555-5555-5555-5555-555555555555', 'South Sulawesi', '55555555-5555-5555-5555-555555555555');

insert into public.organization_registration_applications (
  id, created_by_user_id, nominee_user_id, submission_mode,
  organization_name, short_name, org_type, legal_form,
  legal_name, legal_registration_number, city, province, founded_year,
  status, nominee_email
) values
  (
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    '11111111-1111-1111-1111-111111111111',
    '11111111-1111-1111-1111-111111111111',
    'self', 'SSB Pesisir Utara', 'Pesisir Utara', 'SSB', 'legal_entity',
    'Yayasan Pesisir Utara', 'LEGAL-TEST-001', 'Makassar', 'South Sulawesi', 2018,
    'submitted', 'applicant@example.test'
  ),
  (
    'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
    '55555555-5555-5555-5555-555555555555',
    null,
    'association_assisted', 'Akademi Samudra Muda', 'Samudra Muda', 'Academy', 'community',
    null, null, 'Makassar', 'South Sulawesi', 2020,
    'submitted', 'nominee@example.test'
  ),
  (
    'cccccccc-cccc-cccc-cccc-cccccccccccc',
    '11111111-1111-1111-1111-111111111111',
    null,
    'association_assisted', 'SSB Pesisir Utara', 'Pesisir Utara Baru', 'SSB', 'legal_entity',
    'Yayasan Pesisir Utara', 'LEGAL-TEST-002', 'Makassar', 'South Sulawesi', 2018,
    'submitted', 'reviewer-other-region@example.test'
  );

insert into public.organization_registration_documents (
  id, application_id, document_kind, storage_path, file_name, file_size, mime_type
) values
  ('a1000000-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'legal_registration', 'applicant/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/legal_registration/legal.pdf', 'legal.pdf', 100, 'application/pdf'),
  ('a1000000-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'organization_authority', 'applicant/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/organization_authority/mandate.pdf', 'mandate.pdf', 100, 'application/pdf'),
  ('b1000000-0000-0000-0000-000000000001', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'organization_authority', 'assistant/bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb/organization_authority/mandate.pdf', 'mandate.pdf', 100, 'application/pdf'),
  ('b1000000-0000-0000-0000-000000000002', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'board_resolution', 'assistant/bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb/board_resolution/board.pdf', 'board.pdf', 100, 'application/pdf'),
  ('b1000000-0000-0000-0000-000000000003', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'operational_evidence', 'assistant/bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb/operational_evidence/venue.pdf', 'venue.pdf', 100, 'application/pdf'),
  ('c1000000-0000-0000-0000-000000000001', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'legal_registration', 'applicant/cccccccc-cccc-cccc-cccc-cccccccccccc/legal_registration/legal.pdf', 'legal.pdf', 100, 'application/pdf'),
  ('c1000000-0000-0000-0000-000000000002', 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'organization_authority', 'applicant/cccccccc-cccc-cccc-cccc-cccccccccccc/organization_authority/mandate.pdf', 'mandate.pdf', 100, 'application/pdf');

set local role anon;
select throws_ok(
  $$select id from public.organization_registration_applications$$,
  '42501', null,
  'anonymous users cannot read organization registration applications'
);

set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select throws_ok(
  $$select id from public.organization_registration_applications$$,
  '42501', null,
  'applicants cannot bypass the server application boundary'
);
select throws_ok(
  $$insert into public.organization_registration_documents (
      application_id, document_kind, storage_path, file_name, file_size, mime_type
    ) values (
      'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'legal_registration', 'forged/path.pdf', 'forged.pdf', 100, 'application/pdf'
    )$$,
  '42501', null,
  'applicants cannot directly forge document review metadata'
);

set local request.jwt.claim.sub = '44444444-4444-4444-4444-444444444444';
select throws_ok(
  $$select public.review_organization_registration_document('a1000000-0000-0000-0000-000000000001', 'verified', 'Checked')$$,
  'P0001', 'REVIEWER_FORBIDDEN',
  'reviewers cannot review documents outside their province scope'
);

set local request.jwt.claim.sub = '55555555-5555-5555-5555-555555555555';
select throws_ok(
  $$select public.review_organization_registration_document('b1000000-0000-0000-0000-000000000001', 'verified', 'Self review attempt')$$,
  'P0001', 'SELF_REVIEW_FORBIDDEN',
  'validator cannot review documents for an application they created'
);
select throws_ok(
  $$select public.resolve_organization_registration_duplicate('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'clear', 'Self review attempt')$$,
  'P0001', 'SELF_REVIEW_FORBIDDEN',
  'validator cannot clear duplicates for an application they created'
);

set local request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
select results_eq(
  $$select public.review_organization_registration_document('a1000000-0000-0000-0000-000000000001', 'verified', 'Official record checked')$$,
  array['verified'],
  'scoped reviewer can verify the legal registration document'
);
select results_eq(
  $$select public.review_organization_registration_document('a1000000-0000-0000-0000-000000000002', 'verified', 'Mandate checked')$$,
  array['verified'],
  'scoped reviewer can verify the representative mandate'
);
select results_eq(
  $$select public.resolve_organization_registration_duplicate('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'clear', 'No matching organization found')$$,
  array['clear'],
  'scoped reviewer records an explicit duplicate clearance'
);
select results_eq(
  $$select (public.decide_organization_registration(
      'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'approved', 'Approved after verification'
    ) is not null)::text$$,
  array['true'],
  'scoped reviewer approves the organization application'
);
select results_eq(
  $$select verification_status::text from public.organizations where name = 'SSB Pesisir Utara'$$,
  array['verified'],
  'approval creates the verified organization'
);
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select results_eq(
  $$select membership_status
    from public.organization_members
    where registration_application_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'$$,
  array['active'],
  'self-submission activates the approved nominee as primary admin'
);
select ok(
  public.has_role('11111111-1111-1111-1111-111111111111', 'org_admin'),
  'approved admin receives the UI role hint'
);
set local request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
select throws_ok(
  $$select public.decide_organization_registration('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'approved', 'Self approval')$$,
  'P0001', 'REGISTRATION_APPLICATION_NOT_REVIEWABLE',
  'approved applications cannot be approved a second time'
);
select throws_ok(
  $$select public.review_organization_registration_document('a1000000-0000-0000-0000-000000000001', 'needs_revision', 'Late document change')$$,
  'P0001', 'REGISTRATION_APPLICATION_NOT_REVIEWABLE',
  'reviewers cannot change document decisions after a final application decision'
);
select throws_ok(
  $$select public.resolve_organization_registration_duplicate('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'duplicate', 'Late duplicate change')$$,
  'P0001', 'REGISTRATION_APPLICATION_NOT_REVIEWABLE',
  'reviewers cannot change duplicate decisions after a final application decision'
);
select throws_ok(
  $$select public.decide_organization_registration('cccccccc-cccc-cccc-cccc-cccccccccccc', 'approved', 'Try before duplicate review')$$,
  'P0001', 'DUPLICATE_REVIEW_REQUIRED',
  'potential duplicate cannot be approved before an explicit clearance'
);
select results_eq(
  $$select public.resolve_organization_registration_duplicate('cccccccc-cccc-cccc-cccc-cccccccccccc', 'clear', 'Reviewed as a distinct organization')$$,
  array['clear'],
  'validator can clear a same-name candidate with a recorded reason'
);
select throws_ok(
  $$select public.decide_organization_registration('cccccccc-cccc-cccc-cccc-cccccccccccc', 'approved', 'Try without verified evidence')$$,
  'P0001', 'REQUIRED_DOCUMENTS_NOT_VERIFIED',
  'duplicate clearance does not bypass document verification'
);

select results_eq(
  $$select public.review_organization_registration_document('b1000000-0000-0000-0000-000000000001', 'verified', 'Mandate confirmed')$$,
  array['verified'],
  'reviewer verifies assisted registration mandate'
);
select results_eq(
  $$select public.review_organization_registration_document('b1000000-0000-0000-0000-000000000002', 'verified', 'Board structure confirmed')$$,
  array['verified'],
  'reviewer verifies assisted registration board resolution'
);
select results_eq(
  $$select public.review_organization_registration_document('b1000000-0000-0000-0000-000000000003', 'verified', 'Operational evidence confirmed')$$,
  array['verified'],
  'reviewer verifies assisted registration operational evidence'
);
select results_eq(
  $$select public.resolve_organization_registration_duplicate('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'clear', 'No matching organization found')$$,
  array['clear'],
  'reviewer clears the assisted registration duplicate check'
);
set local request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select is(
  (select membership_status from public.organization_members where registration_application_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'),
  null::text,
  'assisted registration creates no admin assignment before approval'
);
set local request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
select results_eq(
  $$select (public.decide_organization_registration('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'approved', 'Approved for nominee acceptance') is not null)::text$$,
  array['true'],
  'assisted approval creates an organization and a pending nominee acceptance'
);
set local role anon;
select is_empty(
  $$select id from public.organizations where name = 'Akademi Samudra Muda'$$,
  'assisted organization is not public before the nominee accepts'
);
set local role authenticated;
set local request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select is(
  (select membership_status from public.organization_members where registration_application_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'),
  null::text,
  'assisted nominee has no admin membership before accepting the assignment'
);

set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select throws_ok(
  $$select public.accept_organization_admin_assignment('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb')$$,
  'P0001', 'ADMIN_ASSIGNMENT_NOT_FOUND',
  'a different account cannot accept the nominee assignment'
);
set local request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select results_eq(
  $$select (public.accept_organization_admin_assignment('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb') is not null)::text$$,
  array['true'],
  'only the nominated account can accept the admin assignment'
);
select is(
  (select membership_status from public.organization_members where registration_application_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'),
  'active',
  'accepted nominee membership becomes active'
);
select results_eq(
  $$select verification_status::text from public.organizations where name = 'Akademi Samudra Muda'$$,
  array['verified'],
  'organization becomes verified only after the nominee accepts'
);
select ok(
  public.has_role('22222222-2222-2222-2222-222222222222', 'org_admin'),
  'nominee receives the UI role hint only after acceptance'
);

set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select throws_ok(
  $$update public.organizations set verification_status = 'pending' where name = 'SSB Pesisir Utara'$$,
  '42501', null,
  'organization admins cannot change the organization verification status'
);
select results_eq(
  $$select verification_status::text from public.organizations where name = 'SSB Pesisir Utara'$$,
  array['verified'],
  'denied status update leaves verification intact'
);

select * from finish();
rollback;
