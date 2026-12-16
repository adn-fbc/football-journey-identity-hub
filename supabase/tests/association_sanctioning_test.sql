begin;
select plan(28);

insert into auth.users (id, email)
values
  ('11111111-1111-1111-1111-111111111111', 'organizer@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'unassigned-reviewer@example.test'),
  ('33333333-3333-3333-3333-333333333333', 'assigned-reviewer@example.test'),
  ('44444444-4444-4444-4444-444444444444', 'new-reviewer@example.test');

insert into public.user_roles (user_id, role)
values
  ('11111111-1111-1111-1111-111111111111', 'competition_organizer'),
  ('22222222-2222-2222-2222-222222222222', 'association'),
  ('22222222-2222-2222-2222-222222222222', 'competition_organizer'),
  ('33333333-3333-3333-3333-333333333333', 'association');

insert into public.association_memberships (association_id, user_id)
select id, '33333333-3333-3333-3333-333333333333'
from public.associations
where code = 'PSSI-SULSEL'
on conflict (association_id, user_id) do nothing;

update public.association_memberships
set membership_status = 'revoked'
where user_id = '22222222-2222-2222-2222-222222222222';

insert into public.user_roles (user_id, role)
values ('44444444-4444-4444-4444-444444444444', 'association');
select is(
  (select count(*) from public.association_memberships where user_id = '44444444-4444-4444-4444-444444444444' and membership_status = 'active'),
  1::bigint,
  'assigning the Association role provisions active PSSI workspace membership'
);
delete from public.user_roles
where user_id = '44444444-4444-4444-4444-444444444444' and role = 'association';
select is(
  (select membership_status from public.association_memberships where user_id = '44444444-4444-4444-4444-444444444444'),
  'revoked',
  'removing the Association role revokes PSSI workspace membership'
);

insert into public.competitions (
  id, organizer_id, name, season, start_date, end_date, venue, status
) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'Sulsel Cup One', '2026', '2026-07-01', '2026-07-15', 'Makassar', 'active'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '22222222-2222-2222-2222-222222222222', 'Sulsel Cup Two', '2026', '2026-08-01', '2026-08-15', 'Gowa', 'active');

set local role anon;
select throws_ok(
  $$select id from public.association_memberships$$,
  '42501', null,
  'anonymous users cannot read Association memberships'
);
select throws_ok(
  $$select id from public.competition_sanction_requests$$,
  '42501', null,
  'anonymous users cannot read sanction requests'
);

set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select throws_ok(
  $$select public.submit_competition_sanction_request('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb')$$,
  'P0001', 'COMPETITION_NOT_FOUND_OR_FORBIDDEN',
  'organizers cannot request sanction for a competition owned by another user'
);
select lives_ok(
  $$select public.submit_competition_sanction_request('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')$$,
  'the competition organizer can submit a sanction request'
);
select is(
  (select count(*) from public.competition_sanction_requests),
  1::bigint,
  'organizers can read their own submitted requests'
);

set local role postgres;
select is(
  (select count(*) from public.competition_sanction_requests where competition_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
  1::bigint,
  'the sanction request is persisted'
);
select is(
  (select association_sanction_status from public.competitions where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
  'pending',
  'submission updates the competition sanction status'
);
select is(
  (select count(*) from public.competition_sanction_events where event_type = 'submitted'),
  1::bigint,
  'submission creates an audit event'
);

set local role authenticated;
set local request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select is_empty(
  $$select * from public.get_my_association_workspace()$$,
  'an Association role without active PSSI membership has no workspace context'
);
select is_empty(
  $$select id from public.competition_sanction_requests$$,
  'an Association role without active membership cannot read requests'
);
select throws_ok(
  $$select public.decide_competition_sanction_request((select id from public.competition_sanction_requests limit 1), 'approved')$$,
  'P0001', 'SANCTION_REQUEST_NOT_FOUND',
  'an Association role without active membership cannot decide requests'
);

set local request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
select is(
  (select code from public.get_my_association_workspace()),
  'PSSI-SULSEL',
  'an assigned reviewer resolves the PSSI South Sulawesi workspace'
);
select lives_ok(
  $$select public.decide_competition_sanction_request((select id from public.competition_sanction_requests where competition_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'), 'approved')$$,
  'an assigned PSSI reviewer can approve a pending request'
);

set local role postgres;
select is(
  (select association_sanction_status from public.competitions where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
  'approved',
  'approval is visible on the competition record'
);
select is(
  (select count(*) from public.competition_sanction_events where request_id = (select id from public.competition_sanction_requests where competition_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')),
  2::bigint,
  'approval appends a second audit event'
);

set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select throws_ok(
  $$select public.submit_competition_sanction_request('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')$$,
  'P0001', 'SANCTION_REQUEST_ALREADY_OPEN_OR_APPROVED',
  'organizers cannot create duplicate requests after approval'
);
set local request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select lives_ok(
  $$select public.submit_competition_sanction_request('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb')$$,
  'the organizer can submit a separate competition request'
);

set local request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
select throws_ok(
  $$select public.decide_competition_sanction_request((select id from public.competition_sanction_requests where competition_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 'rejected')$$,
  'P0001', 'SANCTION_REJECTION_NOTE_REQUIRED',
  'reviewers must provide a reason when rejecting a request'
);
select lives_ok(
  $$select public.decide_competition_sanction_request((select id from public.competition_sanction_requests where competition_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 'rejected', 'Dokumen belum lengkap')$$,
  'a reviewer can reject a request with a reason'
);

set local role postgres;
select is(
  (select association_sanction_status from public.competitions where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'),
  'rejected',
  'rejection is visible on the competition record'
);
select is(
  (select count(*) from public.competition_sanction_events where request_id = (select id from public.competition_sanction_requests where competition_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb')),
  2::bigint,
  'rejection appends a decision audit event'
);

set local role authenticated;
set local request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
select lives_ok(
  $$update public.competitions set name = 'Unauthorized change' where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'$$,
  'Association officials cannot modify competitions through direct UPDATE'
);
select is(
  (select name from public.competitions where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
  'Sulsel Cup One',
  'Association officials cannot directly edit competition records'
);

set local request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select throws_ok(
  $$update public.competitions set association_sanction_status = 'approved' where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'$$,
  '42501', null,
  'organizers cannot write the Association sanction status directly'
);

set local role postgres;
update public.association_memberships
set membership_status = 'revoked'
where user_id = '33333333-3333-3333-3333-333333333333';
insert into public.competition_sanction_requests (
  id, association_id, competition_id, season, submitted_by_user_id
)
select
  'cccccccc-cccc-cccc-cccc-cccccccccccc',
  association.id,
  competition.id,
  competition.season,
  competition.organizer_id
from public.associations association
join public.competitions competition on competition.id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'
where association.code = 'PSSI-SULSEL';

set local role authenticated;
set local request.jwt.claim.sub = '33333333-3333-3333-3333-333333333333';
select throws_ok(
  $$select public.decide_competition_sanction_request('cccccccc-cccc-cccc-cccc-cccccccccccc', 'rejected', 'Revoked reviewer')$$,
  'P0001', 'SANCTION_REVIEW_FORBIDDEN',
  'revoked Association membership immediately blocks decisions'
);
select is_empty(
  $$select * from public.get_my_association_workspace()$$,
  'revoked Association membership removes workspace context'
);

select * from finish();
rollback;