# Phase 1.3 — Architecture Documentation Reconciliation

**Date:** 2026-11-14  
**Scope:** Compare `AGENTS.md`, `architecture.md`, Phase 0 readiness/classification/decision documents, checked-in Supabase integration files, and package/build configuration. Repository evidence only; no dashboard, runtime secrets, or remote database were inspected.

## Status meanings

- `IMPLEMENTED`: the stated local capability exists in the checked-in application for its defined scope.
- `PARTIAL`: supporting code or a prototype slice exists, but important wiring or behavior is absent.
- `MOCK ONLY`: displayed or mutated application records are fixtures or process-local state, not durable domain data.
- `NOT IMPLEMENTED`: no local implementation was found for the stated capability.
- `BLOCKED`: evidence needed to determine the status is unavailable or requires an owner decision.

## Status table

| Area | Status | Verified finding |
|---|---|---|
| App shell and current route/UI layer | `IMPLEMENTED` | TanStack Start routes, shared shell, feature UI, and current navigation are present. This describes the product UI, not production-backed domain workflows. |
| Core domain screens (players, guardians, organizations, teams, competitions, membership/Football ID) | `PARTIAL` | Multiple prototype routes and interaction slices exist, but documentation must not imply these are durable, production domain systems. Association/KTA, competition, and player flows use fixture-backed repository data. |
| Current domain data source | `MOCK ONLY` | `src/data/repository.ts` imports `src/data/mock.ts`; its mutation stores are module-local `Map`s. These mutations are not durable storage. Some routes/features also import fixture values directly. |
| Client role/access behavior | `PARTIAL` | Role selection is client-side presentation state, and coach/guardian/association checks are prototype UI logic. They do not enforce server or database authorization. |
| Supabase SDK and integration files | `PARTIAL` | `@supabase/supabase-js`, `supabase/config.toml`, browser and server clients, auth middleware, preview auth storage, and generated type helpers exist. The project reference in config matches the owner-reported reference; this does not prove a live connection. |
| Supabase auth in application workflows | `NOT IMPLEMENTED` | A claims-checking middleware scaffold exists but is not registered in `src/start.ts`; no application callsite uses it or the clients. Identity onboarding remains a local preview; no application sign-in lifecycle or protected domain function path was found. |
| Durable Supabase domain persistence | `NOT IMPLEMENTED` | No domain data callsites, schema/tables, migrations, or populated generated database types were found. The generated `Database` type defines empty tables/views/functions/enums. |
| Supabase Storage / Edge Function application use | `NOT IMPLEMENTED` | No Storage client/bucket policies, uploads, Edge Function invocation, or checked-in `supabase/functions/` implementation were found. Owner-reported remote availability is not independently verified. |
| Remote Supabase project, Auth, RLS, Storage, and deployed functions | `BLOCKED` | No authenticated dashboard/CLI inspection was available. Remote provisioning, ownership, schema, policies, and runtime state remain unverified. |
| Coming-soon blueprint modules | `NOT IMPLEMENTED` | Registry entries and blueprints describe future scope; they are not evidence that the specified domain workflows exist. Placeholder routes remain placeholders unless separately implemented as previews. |
| Package/build setup | `IMPLEMENTED` | `package.json` includes `@supabase/supabase-js` and the Lovable TanStack/Vite setup. `vite.config.ts` delegates to that preset; its comments describe Nitro's Cloudflare default. This is build configuration, not proof of deployed hosting or successful Supabase runtime configuration. |
| Data classification and child-data safeguards | `PARTIAL` | The documents define proposed/approved controls and development restrictions. No database RLS/schema enforcement exists locally; client-side checks are not a security boundary. |
| Database change governance | `IMPLEMENTED` | `AGENTS.md` says database changes are managed through Lovable and prohibits hand-editing `supabase/migrations/` or `drizzle/`. No migration/schema files were found. |

## Reconciliation findings

1. Earlier claims that the checkout has no Supabase SDK, client initialization, auth middleware, or project reference are stale. The SDK and generated scaffolds are present, and `supabase/config.toml` has a project reference.
2. The narrower claim that the application's domain data path has no Supabase calls remains accurate. The generated middleware is not registered, and repository-wide source search found no application imports/usages of the client or admin client.
3. The server admin client reads `SUPABASE_SERVICE_ROLE_KEY` and explicitly bypasses RLS. It has no application callsite in this checkout. Do not use it for ordinary user requests or expose the key to browser code.
4. A browser auth storage adapter can persist/broker Supabase auth state, but it does not persist player, organization, competition, membership, or other domain records. Current domain mutations are in memory and disappear when that module state is reset.
5. The package manifest and Vite config establish dependencies and a build setup only. Production hosting, environment values, remote service state, and runtime compatibility were not verified. No secret values were read.
6. `AGENTS.md` migration rules remain controlling: do not create or edit migration files directly; route database/schema changes through Lovable. Do not infer that the presence of `supabase/config.toml` authorizes linking, migration, or deployment.
7. `phase-0-data-classification.md` describes policy, not technical enforcement. The approved restriction against real children's personal data during initial development/testing remains in force.

## Documentation updates

- `architecture.md` now distinguishes prototype UI from persisted domain implementation and records the existing but unwired Supabase scaffolds.
- `phase-0-readiness-checklist.md` and `phase-0-decision-register.md` now reflect the repository evidence without closing provider or owner-approval gates.
- `phase-0-data-classification.md` now states that its policies are not technically enforced by the current prototype.
- `phase-0.6-existing-supabase-audit.md` was corrected where its earlier repository scan is superseded. Remote findings remain explicitly unverified.
- `AGENTS.md` was not changed; its Lovable-managed database and generated-file restrictions remain applicable.
- Application code, package manifests/lockfiles, migration files, environment values, and remote services were not changed.

## NEXT TASK RECOMMENDATION

Have the authorized project owner perform a read-only Lovable/Supabase dashboard review and record non-secret evidence for project identity, Auth configuration, schema/migration history, RLS, Storage, Edge Functions, and ownership. Resolve the pending provider decision only after that review. Then, as a separately approved task, define and validate the first server-authenticated persistence slice through the Lovable-managed schema workflow; keep all test records synthetic and do not load real children's data.
