begin;
select plan(8);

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
  $$select id from public.role_applications$$,
  array['55555555-5555-5555-5555-555555555555'::uuid],
  'owner can read only the owner role application'
);

set local request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select is_empty(
  $$select id from public.role_applications$$,
  'stranger reads no role applications'
);

set local request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
select results_eq(
  $$select id from public.role_applications$$,
  array['55555555-5555-5555-5555-555555555555'::uuid],
  'association reviewer can read submitted role applications'
);
select results_eq(
  $$select public.review_role_application('55555555-5555-5555-5555-555555555555', 'approved', 'Identity check passed')$$,
  array['approved'],
  'association reviewer can approve and grant the requested role'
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
