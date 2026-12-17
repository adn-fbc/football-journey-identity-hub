begin;
select plan(9);

insert into auth.users (id, email)
values
  ('10111111-1111-1111-1111-111111111111', 'reviewer-member@example.test'),
  ('20222222-2222-2222-2222-222222222222', 'member-account@example.test');

insert into public.user_roles (user_id, role)
values ('10111111-1111-1111-1111-111111111111', 'association');

insert into public.person_identities (
  id, subject_kind, subject_user_id, custodian_user_id, created_by_user_id,
  full_name, date_of_birth, national_id_ciphertext, national_id_fingerprint,
  national_id_last4, verification_status
)
values (
  '30333333-3333-3333-3333-333333333333', 'account',
  '20222222-2222-2222-2222-222222222222',
  '20222222-2222-2222-2222-222222222222',
  '20222222-2222-2222-2222-222222222222',
  'Synthetic Association Member', '1992-02-02', 'encrypted-placeholder',
  'dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd',
  '2022', 'verified'
);

insert into public.association_member_records (
  id, association_id, account_user_id, person_identity_id,
  member_number, primary_role, membership_status, valid_from, valid_until
)
select
  '40444444-4444-4444-4444-444444444444', association.id,
  '20222222-2222-2222-2222-222222222222',
  '30333333-3333-3333-3333-333333333333',
  'APSSI-00000001', 'coach', 'pending', current_date,
  current_date + interval '1 year'
from public.associations association
where association.code = 'PSSI-SULSEL';

insert into public.association_digital_kta (
  id, member_record_id, verification_code, kta_status, issued_at, valid_until
)
values (
  '50555555-5555-5555-5555-555555555555',
  '40444444-4444-4444-4444-444444444444',
  'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 'active', now(), now() + interval '1 year'
);

set local role authenticated;
set local request.jwt.claim.sub = '10111111-1111-1111-1111-111111111111';
select results_eq(
  $$select member_number from public.list_association_members('APSSI-00000001', null, 100)$$,
  array['APSSI-00000001'],
  'active association reviewer can list scoped member records'
);
select results_eq(
  $$select public.decide_association_member('40444444-4444-4444-4444-444444444444', 'approved', 'Identity and membership evidence verified')$$,
  array['active'],
  'active association reviewer can approve a pending member'
);
select is(
  (select membership_status from public.association_member_records where id = '40444444-4444-4444-4444-444444444444'),
  'active',
  'approval activates the member record'
);
select is(
  (select kta_status from public.association_digital_kta where member_record_id = '40444444-4444-4444-4444-444444444444'),
  'active',
  'approval issues or activates the member KTA'
);

set local role postgres;
update public.association_memberships
set membership_status = 'revoked'
where user_id = '10111111-1111-1111-1111-111111111111';
set local role authenticated;
set local request.jwt.claim.sub = '10111111-1111-1111-1111-111111111111';
select is_empty(
  $$select member_number from public.list_association_members(null, null, 100)$$,
  'revoked reviewer cannot list member records'
);

set local request.jwt.claim.sub = '20222222-2222-2222-2222-202222222222';
select throws_ok(
  $$insert into public.association_member_records (association_id, account_user_id, member_number, primary_role)
    values ((select id from public.associations where code = 'PSSI-SULSEL'), '20222222-2222-2222-2222-222222222222', 'APSSI-00000002', 'coach')$$,
  '42501', null,
  'authenticated user cannot directly insert member records'
);

set local request.jwt.claim.sub = '20222222-2222-2222-2222-222222222222';
select results_eq(
  $$select member_number from public.association_member_records$$,
  array['APSSI-00000001'],
  'member can read own association member record'
);

set local role postgres;
update public.association_memberships
set membership_status = 'active'
where user_id = '10111111-1111-1111-1111-111111111111';
set local role authenticated;
set local request.jwt.claim.sub = '10111111-1111-1111-1111-111111111111';
select results_eq(
  $$select kta_status from public.association_digital_kta$$,
  array['active'],
  'active association reviewer can read scoped KTA'
);

set local request.jwt.claim.sub = '20222222-2222-2222-2222-222222222222';
select results_eq(
  $$select kta_status from public.association_digital_kta$$,
  array['active'],
  'member can read own KTA'
);

select * from finish();
rollback;
