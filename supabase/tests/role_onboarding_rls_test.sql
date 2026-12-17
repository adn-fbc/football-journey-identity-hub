begin;
select plan(17);

insert into auth.users (id, email)
values
  ('11111111-1111-1111-1111-111111111111', 'owner@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'stranger@example.test'),
  ('33333333-3333-3333-3333-333333333333', 'reviewer@example.test');

insert into public.person_identities (
  id,
  subject_kind,
  subject_user_id,
  custodian_user_id,
  created_by_user_id,
  full_name,
  date_of_birth,
  national_id_ciphertext,
  national_id_fingerprint,
  national_id_last4,
  verification_status
)
values (
  '44444444-4444-4444-4444-444444444444',
  'account',
  '11111111-1111-1111-1111-111111111111',
  '11111111-1111-1111-1111-111111111111',
  '11111111-1111-1111-1111-111111111111',
  'Synthetic Adult',
  '1990-01-01',
  'encrypted-placeholder',
  'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
  '1111',
  'pending'
);

insert into public.person_identities (
  id, subject_kind, subject_user_id, custodian_user_id, created_by_user_id,
  full_name, date_of_birth, national_id_ciphertext, national_id_fingerprint,
  national_id_last4, verification_status
)
values (
  '88888888-8888-8888-8888-888888888888',
  'account',
  '33333333-3333-3333-3333-333333333333',
  '33333333-3333-3333-3333-333333333333',
  '33333333-3333-3333-3333-333333333333',
  'Synthetic Reviewer',
  '1985-01-01',
  'encrypted-placeholder',
  'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
  '2222',
  'pending'
);

insert into public.person_identities (
  id, subject_kind, subject_user_id, custodian_user_id, created_by_user_id,
  full_name, date_of_birth, national_id_ciphertext, national_id_fingerprint,
  national_id_last4, verification_status
)
values (
  'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  'player',
  null,
  '11111111-1111-1111-1111-111111111111',
  '11111111-1111-1111-1111-111111111111',
  'Synthetic Minor Player',
  '2015-01-01',
  'encrypted-placeholder',
  'cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc',
  '3333',
  'pending'
);

insert into public.role_applications (
  id,
  applicant_user_id,
  account_identity_id,
  subject_identity_id,
  requested_role,
  status
)
values (
  '55555555-5555-5555-5555-555555555555',
  '11111111-1111-1111-1111-111111111111',
  '44444444-4444-4444-4444-444444444444',
  '44444444-4444-4444-4444-444444444444',
  'parent',
  'submitted'
);

insert into public.role_applications (
  id, applicant_user_id, account_identity_id, subject_identity_id, requested_role, status
)
values (
  '99999999-9999-9999-9999-999999999999',
  '33333333-3333-3333-3333-333333333333',
  '88888888-8888-8888-8888-888888888888',
  '88888888-8888-8888-8888-888888888888',
  'parent',
  'submitted'
);

insert into public.role_applications (
  id, applicant_user_id, account_identity_id, subject_identity_id, requested_role, details, status
)
values (
  '77777777-7777-7777-7777-777777777777',
  '11111111-1111-1111-1111-111111111111',
  '44444444-4444-4444-4444-444444444444',
  'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  'player',
  '{"linkedPlayerIdentityId":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","subjectKind":"player"}',
  'submitted'
);

insert into public.role_application_documents (
  id, application_id, identity_id, document_kind, storage_path, file_name, file_size, mime_type
)
values (
  '66666666-6666-6666-6666-666666666666',
  '55555555-5555-5555-5555-555555555555',
  '44444444-4444-4444-4444-444444444444',
  'ktp',
  '11111111-1111-1111-1111-111111111111/55555555-5555-5555-5555-555555555555/ktp/test.pdf',
  'ktp.pdf',
  100,
  'application/pdf'
), (
  'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
  '77777777-7777-7777-7777-777777777777',
  'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  'birth_certificate',
  '11111111-1111-1111-1111-111111111111/77777777-7777-7777-7777-777777777777/birth_certificate/test.pdf',
  'birth-certificate.pdf',
  100,
  'application/pdf'
);

insert into public.user_roles (user_id, role)
values ('33333333-3333-3333-3333-333333333333', 'association');

set local role anon;
select throws_ok(
  $$select id from public.role_applications$$,
  '42501',
  null,
  'anon has no table grant to read role applications'
);

set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select results_eq(
  $$select id from public.role_applications order by id$$,
  array[
    '55555555-5555-5555-5555-555555555555'::uuid,
    '77777777-7777-7777-7777-777777777777'::uuid
  ],
  'owner can read only the owner role application'
);

set local request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select is_empty(
  $$select id from public.role_applications$$,
  'stranger reads no role applications'
);

set local request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
select results_eq(
  $$select id from public.role_applications order by id$$,
  array[
    '55555555-5555-5555-5555-555555555555'::uuid,
    '77777777-7777-7777-7777-777777777777'::uuid,
    '99999999-9999-9999-9999-999999999999'::uuid
  ],
  'active association reviewer can read submitted role applications'
);
set local role postgres;
update public.association_memberships
set membership_status = 'revoked'
where user_id = '33333333-3333-3333-3333-333333333333';
set local role authenticated;
set local request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
select results_eq(
  $$select id from public.role_applications order by id$$,
  array['99999999-9999-9999-9999-999999999999'::uuid],
  'revoked association membership removes other applicants while preserving self visibility'
);
select throws_ok(
  $$select public.review_role_application('55555555-5555-5555-5555-555555555555', 'rejected', 'Revoked reviewer')$$,
  'P0001',
  'REVIEWER_FORBIDDEN',
  'revoked association membership blocks role-review RPCs'
);
set local role postgres;
update public.association_memberships
set membership_status = 'active'
where user_id = '33333333-3333-3333-3333-333333333333';
set local role authenticated;
set local request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
select throws_ok(
  $$select public.review_role_application_document('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'verified', null)$$,
  'P0001',
  'IDENTITY_REVIEW_REQUIRES_SUPPORTED_ADULT_ACCOUNT',
  'association reviewers cannot review documents for a minor-linked application'
);
select is_empty(
  $$select id from public.role_application_documents where application_id = '77777777-7777-7777-7777-777777777777'$$,
  'association reviewers cannot read minor-linked document metadata'
);
select is(
  private.can_review_role_application_document_file('11111111-1111-1111-1111-111111111111/77777777-7777-7777-7777-777777777777/birth_certificate/test.pdf'),
  false,
  'association reviewers cannot read minor-linked Storage objects'
);
select throws_ok(
  $$select public.review_role_application('55555555-5555-5555-5555-555555555555', 'approved', 'Identity check passed')$$,
  'P0001',
  'REQUIRED_ROLE_DOCUMENTS_NOT_VERIFIED',
  'role approval is blocked until every latest required document is verified'
);
select results_eq(
  $$select public.review_role_application_document('66666666-6666-6666-6666-666666666666', 'verified', null)$$,
  array['verified'],
  'association reviewer can verify an applicant document'
);
select results_eq(
  $$select public.review_role_application('55555555-5555-5555-5555-555555555555', 'approved', 'Identity check passed')$$,
  array['approved'],
  'association reviewer can approve and grant the requested role'
);
set local role postgres;
select is(
  (select verification_status from public.person_identities where id = '44444444-4444-4444-4444-444444444444'),
  'verified',
  'identity becomes verified only in the successful final approval transaction'
);
set local role authenticated;
set local request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
select throws_ok(
  $$select public.review_role_application('99999999-9999-9999-9999-999999999999', 'approved', 'Self review attempt')$$,
  'P0001',
  'SELF_REVIEW_FORBIDDEN',
  'association reviewer cannot approve their own role application'
);

set local request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select throws_ok(
  $$select public.review_role_application('55555555-5555-5555-5555-555555555555', 'rejected', 'Unauthorized review')$$,
  'P0001',
  'REVIEWER_FORBIDDEN',
  'stranger cannot invoke role review'
);

set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select throws_ok(
  $$insert into public.role_applications (applicant_user_id, account_identity_id, subject_identity_id, requested_role)
    values ('11111111-1111-1111-1111-111111111111', '44444444-4444-4444-4444-444444444444', '44444444-4444-4444-4444-444444444444', 'coach')$$,
  '42501',
  null,
  'authenticated applicant cannot directly insert role applications'
);

select throws_ok(
  $$insert into public.person_identities (
      subject_kind, subject_user_id, custodian_user_id, created_by_user_id,
      full_name, date_of_birth, national_id_ciphertext,
      national_id_fingerprint, national_id_last4
    ) values (
      'account', '11111111-1111-1111-1111-111111111111',
      '11111111-1111-1111-1111-111111111111',
      '11111111-1111-1111-1111-111111111111',
      'Another Name', '1991-01-01', 'encrypted-placeholder',
      'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', '1111'
    )$$,
  '42501',
  null,
  'authenticated user cannot directly insert person identities'
);

select * from finish();
rollback;
