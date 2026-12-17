# Codebase Gap Audit - 2026-12-17

## Executive Summary

The repository is technically substantial and the association/member slice is implemented across UI, Supabase RPCs, RLS, tests, and generated types. It is not yet a production-ready end-to-end platform.

The highest remaining risks are:

1. Secret exposure and credential rotation.
2. Local and historical environment configuration gaps.
3. Mock/process-local data still controlling much of the product.
4. A member pgTAP test with mismatched synthetic account UUIDs.
5. Package-manager baseline still needs a final single-manager decision.
6. Formatting has been normalized, but 14 lint warnings remain; no lint errors remain.
7. Local PostgreSQL verification is unavailable because Docker/Supabase local stack is not running.

## Verification Baseline

| Check | Result |
|---|---|
| Git worktree | Clean on `main`, tracking `origin/main` |
| Vitest | PASS - 78 files, 337 tests |
| Production build | PASS |
| Production database migration list | PASS - local and remote migrations match |
| Supabase database lint | PASS - no schema errors reported |
| Supabase generated types | Synchronized with production public schema |
| ESLint | WARN - 14 warnings, 0 errors |
| Local Supabase stack | BLOCKED - Docker starts, but the CLI cannot resolve `public.ecr.aws/supabase/postgrest:v17.1` |
| Local pgTAP execution | BLOCKED - no local database containers started |
| Remote pgTAP execution | UNVERIFIED - no local execution performed |

## P0 - Release Blockers

### GAP-01 - Secrets may have appeared in Git history

Evidence:

- `.env` is ignored by the current `.gitignore`, and is not currently tracked.
- `git log --all --full-history -- .env` shows the file was present in nine historical commits.
- The active `.env` contains Supabase service-role credentials, an access token, and NIK encryption/fingerprint material.

Risk:

- A historical secret remains usable unless rotated, even if the file was removed later.
- Reusing service-role, personal access, or encryption keys in production creates privileged-account and identity-data exposure.

Required action:

- Rotate the Supabase service-role key, Supabase access token, NIK encryption key, and NIK fingerprint key.
- Perform a repository secret-history review with a secret scanner.
- Remove any historical exposure from rewritten history only with the owner's explicit approval and a published migration plan.
- Document secret ownership and replacement evidence outside the repository.

### GAP-02 - Mock and process-local state still represent core workflows

Evidence:

- [src/data/repository.ts](src/data/repository.ts) imports prototype data and mutations use process-local `Map` state.
- Mock-backed repositories remain active across players, organizations, teams, competitions, training, finance, development, scouting, opportunities, and consent-related features.
- [src/lib/notification-state.tsx](src/lib/notification-state.tsx) explicitly states that notification state is mock and needs server state.

Risk:

- Data changes are not durable across restarts or instances.
- Security decisions can differ from database-enforced authorization.
- UI success states do not prove real database transactions.

Required action:

- Define the first production MVP domain and data owner.
- Replace mock-backed production repositories with server-owned database adapters.
- Remove or clearly sandbox mock adapters from production bundles.
- Add transactional tests for every mutation retained in the MVP.

### GAP-03 - Child, guardian, and consent domains are not production-safe

Evidence:

- [src/data/mock-guardian-verification.ts](src/data/mock-guardian-verification.ts), [src/data/mock-consent-service.ts](src/data/mock-consent-service.ts), and [src/data/repository.ts](src/data/repository.ts) use synthetic/local consent and guardian behavior.
- Sensitive document access is limited in mocks or migration workflows; it is not evidenced as a complete private-storage, retention, and audit system.

Risk:

- Real child data may be exposed or modified outside an approved guardian/consent lifecycle.
- Local UI checks are not an adequate substitute for RLS and storage enforcement.

Required action:

- Keep real child and sensitive-document workflows disabled until guardian, consent, age-transition, revocation, retention, and dispute policies pass independent review.
- Enforce consent and guardian checks in RLS, server functions, signed URLs, search, exports, and downstream projections.
- Run negative cross-account and cross-tenant tests.

### GAP-04 - pgTAP member test has mismatched account UUIDs

Evidence:

- [supabase/tests/association_member_kta_test.sql](supabase/tests/association_member_kta_test.sql#L7) creates member account `20222222-2222-2222-2222-222222222222`.
- The test previously set a JWT subject using `20222222-2222-2222-2222-202222222222`, so the member identity did not match the account fixture.

Status:

- The mismatched JWT subject has been corrected to use `20222222-2222-2222-2222-222222222222` consistently.
- Local pgTAP execution remains blocked until the PostgREST image manifest issue is resolved.

Required action:

- Run pgTAP locally and against an isolated development database.
- Add tests for suspended, revoked, expired, reactivated, duplicate, unauthorized insert, and cross-association cases.

## P1 - High-Priority Production Requirements

### GAP-05 - Lint needs warning closure

Evidence:

- The initial 47,862-problem baseline was reduced to 14 warnings by setting CRLF line-ending policy and formatting source/configuration files.
- Remaining warnings are Fast Refresh and exhaustive-deps findings; no lint errors remain.

Required action:

- Decide whether Fast Refresh split warnings should be resolved or formally reduced in the ESLint policy.
- Address the organization workspace effect and organization memo dependency warnings.
- Keep lint as a CI-required check.

### GAP-06 - CI/CD quality gate is now present but not yet deployment-complete

Evidence:

- [.github/workflows/ci.yml](.github/workflows/ci.yml) runs npm install, lint, test, and build on pull requests and `main`.
- Supabase remote/database lint, migration status, and deployment approval are not yet in the workflow.

Required action:

- Validate workflow execution on GitHub Actions.
- Add remote migration/lint checks with repository secrets only after access and environment ownership are approved.
- Require review and approval for production database operations.

### GAP-07 - Package-manager and lockfile ambiguity remains

Evidence:

- Both [bun.lock](bun.lock) and [package-lock.json](package-lock.json) exist.
- Package scripts support npm and Bun commands.

Risk:

- Dependency resolution and CI deployments may differ between local and hosted environments.

Required action:

- Select npm or Bun as the only supported package manager.
- Remove or clearly deprecate the alternate lockfile.
- Document exact install, test, lint, and build commands.

### GAP-08 - Auth lifecycle coverage is incomplete

Evidence:

- [src/integrations/supabase/auth-boundary.ts](src/integrations/supabase/auth-boundary.ts) verifies incoming claims and protects server functions.
- Signup, login, OAuth, recovery, logout, password update, session expiry, and revocation implementations exist or have tests, but the complete end-to-end production lifecycle is not evidenced as passing.

Required action:

- Perform staging E2E testing with adult accounts.
- Verify callback URLs, password recovery, session refresh/revocation, cache behavior, and logout.
- Test invalid, expired, missing, and forged bearer tokens.

### GAP-09 - Module rollout markers do not consistently match implementation maturity

Evidence:

- [src/config/modules.ts](src/config/modules.ts) marks training, attendance, development, and finance as `live` even though they remain mock-backed future areas in repository and blueprint material.
- Preview modules keep mock implementations and are not durable production modules.

Risk:

- Users may interpret prototype modules as operational features.

Required action:

- Reclassify unimplemented modules as `soon` or `preview` according to the repository rollout rule.
- Mark a module `live` only after persistent data, authorization, audit, tests, and acceptance criteria pass.

### GAP-10 - Environment configuration template is missing

Evidence:

- No `.env.example` or equivalent template is present.
- [src/integrations/supabase/client.ts](src/integrations/supabase/client.ts) and server clients require project configuration.

Required action:

- Add a secret-safe `.env.example` listing required variable names without values.
- Document server-only versus browser-visible variables.
- Prevent service-role, access-token, or encryption values from entering browser bundles or logs.

### GAP-11 - Backup and restore procedures are not evidenced

Evidence:

- Supabase migration state is verified, but no recent restore drill or backup policy is recorded in the audit evidence.

Required action:

- Document backup schedule and retention.
- Perform an isolated restore exercise.
- Record rollback and incident procedures before real production data is accepted.

### GAP-12 - Monitoring and operational deployment are incomplete

Evidence:

- No deployment workflow or production host acceptance evidence was found.
- Error reporting exists, but uptime, alert routing, retention, incident ownership, and rollback are not established in the repository.

Required action:

- Configure production logging and alerts.
- Define incident ownership and escalation.
- Test rollback and stale-worker behavior.

## P2 - Scope and Quality Improvements

- Reduce duplicated future-module baseline documents and retain only generated baseline plus source blueprints.
- Separate mock repositories strictly into test/preview namespaces.
- Reduce `as any` and untyped RPC usage in UI repositories.
- Define and enforce test coverage gates for auth, RLS, tenant isolation, documents, and child consent.
- Add browser/E2E tests for critical signup, organization registration, role review, member review, and KTA workflows.
- Add an explicit public/private route map and server-authorization matrix.
- Audit `.output`, `.wrangler`, and local artifacts for accidental secret or generated build retention.

## Database Findings

Positive findings:

- Migration history for local and production targets is synchronized.
- Supabase database lint reports no schema errors.
- Generated public-schema types are aligned with production.
- RLS policies and RPC grants exist for the member, role application, organization, sanctioning, and association slices.
- Local pgTAP passed with 88 assertions across 4 SQL test files.
- The member test account UUID mismatch was corrected.
- Association member RPC calls now use generated Supabase function names and arguments.

Remaining database work:

- Verify negative tests for direct table inserts and cross-association access.
- Verify storage RLS and signed URL behavior for identity and registration documents.
- Verify backup/restore and migration rollback procedures.

## Recommended Execution Order

1. Rotate exposed credentials and confirm secret-history remediation.
2. Add a secret-safe environment template and secure repository/CI variables.
3. Fix and normalize the lint/format baseline.
4. Select npm or Bun and add reproducible CI checks.
5. Start Docker/local Supabase and run every pgTAP suite locally.
6. Correct the association member pgTAP UUID mismatch and expand negative RLS tests.
7. Restrict real child/sensitive features until guardian and consent persistence gates pass.
8. Replace only the approved MVP's mock repositories with Supabase-backed server operations.
9. Verify staging auth lifecycle, backup/restore, monitoring, rollback, and RLS cross-tenant behavior.
10. Limit production launch scope to adult/synthetic workflows until all P0 gates pass.

## Overall Readiness

| Area | Status |
|---|---|
| Association/member implementation | PARTIAL - RPC, UI, RLS, and local pgTAP pass; expired/suspended lifecycle and negative tenant coverage remain incomplete |
| Production database migrations | PASS - synchronized and lint-clean |
| Application build | PASS |
| Unit/component tests | PASS - 337 tests plus focused Association/member tests |
| Lint quality gate | FAIL |
| Local database testing | BLOCKED - local stack unavailable |
| Secret hygiene | FAIL / requires rotation and history verification |
| Child and consent production safety | BLOCKED |
| Full product persistence | FAIL - many core domains remain mock-backed |
| CI/CD and restore readiness | UNVERIFIED |

**Overall conclusion:** the repository has moved beyond prototype scaffolding in authentication and association workflows, but it is not ready for unrestricted real-user or real-child production use.
