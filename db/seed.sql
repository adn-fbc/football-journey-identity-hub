-- Fictional development fixture only. Never run this seed against production.
-- Competition fixtures are inserted only when a local Auth user with this email exists:
-- seed-organizer@example.test

BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM auth.users
    WHERE lower(email) = 'seed-organizer@example.test'
  ) THEN
    RAISE EXCEPTION 'Create the local Auth user seed-organizer@example.test before running this seed.';
  END IF;
END;
$$;

INSERT INTO public.organizations (
  id, name, short_name, org_type, city, province, founded_year,
  verification_status, crest_color, home_venue, description
)
VALUES
  (
    '11111111-1111-1111-1111-111111111111',
    'SSB Garuda Makassar',
    'GRD',
    'SSB',
    'Makassar',
    'Sulawesi Selatan',
    2012,
    'verified',
    '160',
    'Lapangan Hasanuddin, Makassar',
    'Fictional local seed organization for development and testing.'
  ),
  (
    '11111111-1111-1111-1111-111111111112',
    'Hasanuddin FC',
    'HFC',
    'Club',
    'Makassar',
    'Sulawesi Selatan',
    2015,
    'verified',
    '210',
    'Lapangan Hasanuddin, Makassar',
    'Fictional opponent organization for local seed fixtures.'
  )
ON CONFLICT DO NOTHING;

INSERT INTO public.teams (
  id, organization_id, name, age_category, season, head_coach_name, status
)
VALUES
  (
    '11111111-1111-1111-1111-111111111121',
    '11111111-1111-1111-1111-111111111111',
    'Garuda U-10',
    'U10',
    '2026/27',
    'Coach Hendra Saputra',
    'active'
  ),
  (
    '11111111-1111-1111-1111-111111111122',
    '11111111-1111-1111-1111-111111111111',
    'Garuda U-12',
    'U12',
    '2026/27',
    'Coach Irfan Maulana',
    'active'
  ),
  (
    '11111111-1111-1111-1111-111111111123',
    '11111111-1111-1111-1111-111111111112',
    'Hasanuddin FC U-10',
    'U10',
    '2026/27',
    'Coach Fajar Ramli',
    'active'
  )
ON CONFLICT DO NOTHING;

INSERT INTO public.players (
  id, football_id, full_name, nickname, date_of_birth, gender,
  primary_position, dominant_foot, verification_status, scout_discoverable
)
VALUES (
  '22222222-2222-2222-2222-222222222222',
  'IDN-FB-2016-000123',
  'Muhammad Rizky Pratama',
  'Rizky',
  '2016-05-14',
  'M',
  'MF',
  'Right',
  'verified',
  false
)
ON CONFLICT DO NOTHING;

INSERT INTO public.organization_players (
  id, organization_id, player_id, team_id, jersey_number,
  membership_status, start_date
)
VALUES (
  '33333333-3333-3333-3333-333333333331',
  '11111111-1111-1111-1111-111111111111',
  '22222222-2222-2222-2222-222222222222',
  '11111111-1111-1111-1111-111111111121',
  9,
  'active',
  '2025-07-12'
)
ON CONFLICT DO NOTHING;

INSERT INTO public.competitions (
  id, organizer_id, name, season, start_date, end_date, venue,
  status, association_sanction_status
)
SELECT
  '44444444-4444-4444-4444-444444444441',
  auth_user.id,
  'Makassar Youth Cup 2027',
  '2027',
  '2027-01-24',
  '2027-02-28',
  'Lapangan Hasanuddin, Makassar',
  'active',
  'approved'
FROM auth.users AS auth_user
WHERE lower(auth_user.email) = 'seed-organizer@example.test'
ON CONFLICT DO NOTHING;

INSERT INTO public.matches (
  id, competition_id, home_team_id, away_team_id, scheduled_at,
  venue, home_score, away_score, status
)
SELECT
  '55555555-5555-5555-5555-555555555551',
  competition.id,
  '11111111-1111-1111-1111-111111111121',
  '11111111-1111-1111-1111-111111111123',
  '2027-01-24 08:00:00+08',
  'Lapangan Hasanuddin, Makassar',
  NULL,
  NULL,
  'scheduled'
FROM public.competitions AS competition
WHERE competition.id = '44444444-4444-4444-4444-444444444441'
ON CONFLICT DO NOTHING;

INSERT INTO public.player_journey_events (
  id, player_id, event_type, title, organization_name, event_date, metadata
)
VALUES (
  '66666666-6666-6666-6666-666666666661',
  '22222222-2222-2222-2222-222222222222',
  'registration',
  'Registered with SSB Garuda Makassar',
  'SSB Garuda Makassar',
  '2025-07-12',
  '{"source":"local_seed"}'::jsonb
)
ON CONFLICT DO NOTHING;

INSERT INTO public.player_journey_events (
  id, player_id, event_type, title, organization_name, event_date, metadata
)
VALUES (
  '66666666-6666-6666-6666-666666666662',
  '22222222-2222-2222-2222-222222222222',
  'competition_debut',
  'Competition debut at Festival Sepak Bola Usia Dini 2026',
  'SSB Garuda Makassar',
  '2026-10-11',
  '{"source":"local_seed","competition":"Festival Sepak Bola Usia Dini 2026"}'::jsonb
)
ON CONFLICT DO NOTHING;

COMMIT;
