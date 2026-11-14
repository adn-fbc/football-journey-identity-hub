# Phase 0.6 — Existing Supabase Audit

**Project:** `football-journey-identity-hub`
**Inspection mode:** Read-only
**Date:** 2026-11-14
**Decision boundary:** No provider selection, Phase 1 authorization, schema change, or production-readiness conclusion is made by this report.

## Executive summary

The owner reports that this Lovable project is connected to GitHub and to a Supabase project, with Authentication configured, Storage available, Edge Functions/backend functions available, and project ownership retained by the repository owner. The owner supplied Supabase project reference `lvnkazaywtjrvsywabck`.

The repository now contains `@supabase/supabase-js`, `supabase/config.toml` with the owner-reported project reference, and generated client, server-admin client, auth middleware, preview auth storage, and database type scaffolds. These are not wired into the domain data path: the middleware is not registered in `src/start.ts`, no application callsites use the clients, no domain database operations were found, and the generated database types define no tables. No schema or migrations are present. The Supabase CLI is unavailable on the current terminal PATH, so no remote read-only query could be performed. No Lovable dashboard or Supabase dashboard access was available in this inspection.

As a result, owner statements and repository evidence are recorded separately. No remote schema, migration history, RLS status, buckets, function inventory, Auth settings, or provider ownership was independently verified. The checked-in integration scaffolds do not establish remote connectivity or prove that the configured project is usable by this application.

## 1. Repository evidence

| Area | Finding | Evidence | Confidence |
|---|---|---|---|
| Supabase dependencies/imports | SDK dependency and imports exist in generated integration files. | `package.json`; `src/integrations/supabase/` | High for this checkout |
| Project reference in code/config | `supabase/config.toml` contains `lvnkazaywtjrvsywabck`, matching the owner-supplied reference. `.lovable/project.json` contains Lovable template/revision metadata only. This does not independently verify remote connectivity. | `supabase/config.toml`; `.lovable/project.json` | High for checked-in files; remote state unverified |
| Environment references | Supabase clients reference `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`. No values were opened or verified. | `src/integrations/supabase/` | High for source references |
| Client initialization | Browser and server client constructors exist in generated scaffold files. No application callsite imports them. | `src/integrations/supabase/client.ts`; `client.server.ts` | High |
| Authentication in application | The browser client supports session persistence and `auth-middleware.ts` validates bearer-token claims, but the middleware is not registered in `src/start.ts` and no application sign-in lifecycle or protected domain function is wired. Identity onboarding remains a local preview; active role is stored in localStorage. | `src/integrations/supabase/`; `src/start.ts`; `src/features/identity/identity-onboarding.tsx`; `src/lib/role-context.tsx` | High |
| Storage integration | No Supabase Storage client, bucket config, upload, or storage access policy found. Player documents are mock metadata. | `src/`; `src/data/mock.ts`; `src/data/types.ts` | High |
| Edge Functions invocation | No Supabase Edge Function invocation/client found. No `supabase/functions/` directory was found. | `src/`; repository path search | High for checkout |
| Server functions | `src/start.ts` configures error and CSRF middleware but does not register Supabase auth middleware. No domain Supabase calls or database operations were found. | `src/start.ts`; `src/server.ts`; `src/routes/`; `src/integrations/supabase/auth-middleware.ts` | High |
| Database/schema/migrations | `supabase/config.toml` exists, but no schema or migration files exist. | `supabase/config.toml`; repository file inventory; `AGENTS.md` | High for checkout |
| Generated DB types | `src/integrations/supabase/types.ts` exists but its public Tables, Views, Functions, Enums, and CompositeTypes are empty. UI/domain interfaces remain separately defined in `src/data/types.ts`. | `src/integrations/supabase/types.ts`; `src/data/types.ts` | High |
| Database/RLS patterns | No schema, SQL policies, populated DB types, RLS-backed repository, or domain database path found locally. Remote RLS cannot be inferred. | `src/integrations/supabase/types.ts`; `src/data/repository.ts`; repository file inventory | High locally; remote unverified |
| Current data path | Repository imports `src/data/mock.ts`; local Maps hold prototype mutations. | `src/data/repository.ts`; `src/data/mock.ts` | High |
| Lovable database workflow | Project instructions say the project is Lovable-connected and database changes must be managed through Lovable; migrations must not be hand-edited. This is repository governance guidance, not evidence of an active Supabase connection. | `AGENTS.md` | High |

## 2. Owner-confirmed dashboard evidence

The following are **owner-reported** from the Phase 0.5B inspection response and have not been independently checked in the dashboard:

| Item | Owner-reported status | Interpretation |
|---|---|---|
| Lovable project | Exists | Owner confirmation. |
| GitHub | Connected to repository | Owner confirmation. |
| Supabase | Connected through Lovable | Owner confirmation; checked-in scaffold and project reference exist, but remote connectivity and application use are not independently verified. |
| Project reference | `lvnkazaywtjrvsywabck` | Owner-supplied reference, not a credential; it also appears in `supabase/config.toml`. |
| Authentication | Configured | Owner confirmation; app-side Auth use is not present in repository source. |
| Storage | Available | Owner confirmation; bucket inventory and access policies are not known. |
| Edge Functions/backend functions | Available | Owner confirmation; function names, source, deployment state, and invocation paths are not known. |
| Supabase project owner | Repository owner | Owner confirmation; account-level permissions were not verified. |

These statements are not treated as independently verified remote evidence. No ArenaFlow configuration or credentials were used; the checked-in project reference was only inspected as repository text, not used to connect to a remote service.

## 3. Independently verified remote evidence

**None.**

- `supabase` was not recognized as an installed/available command in the current terminal, so the Supabase CLI is not available on PATH in this environment.
- No authenticated dashboard or Supabase MCP inspection capability was available in this session.
- No remote request, login, project link, or provider configuration was attempted.

Therefore the following remain **UNVERIFIED**: schema/table inventory, migration history, RLS enabled state/policies, database grants, Edge Function list/deployment state, Storage bucket list/policies, Auth configuration details, project ownership/permissions, and whether the remote project is operationally usable by this application.

## 4. Security gaps and risks

1. **No app-side authenticated data path found.** Owner-reported Auth configuration does not itself wire Auth into this app. Route visibility and the local role switcher are not server authorization.
2. **No local RLS evidence.** The checkout contains no schema or policy definitions to review. Remote RLS coverage must not be assumed from Supabase being connected.
3. **A privileged client scaffold exists, but its use is not verified.** `client.server.ts` reads `SUPABASE_SERVICE_ROLE_KEY` and documents that the client bypasses RLS. No application callsite uses it, and no secret values were accessed. Because remote Edge Function code and dashboard secrets were not inspected, their handling cannot be assessed.
4. **No Storage policy evidence.** Owner-reported Storage availability does not establish private buckets, object authorization, or secure links.
5. **No Edge Function code or invocation evidence in this repository.** Remote functions may exist, but the client/server connection, auth checks, input validation, and secret isolation cannot be audited locally.
6. **Client-side prototype checks only.** `src/lib/role-context.tsx`, `src/data/repository.ts`, and `src/lib/coach-access.ts` implement mock-role/scope behavior. These are not trusted boundaries for real data.
7. **Child-data restriction remains in force.** Use adult test accounts only for auth testing and synthetic player records only. Do not use real children's personal data or enable child sharing/scouting while the Phase 0.6 remote posture is unknown.

No vulnerability in a live remote database was independently confirmed; remote database security was not inspected.

## 5. Integration gaps

- Add no integration until existing remote functions/configuration are inventoried and owners authorize changes.
- The generated browser and server clients and claims-checking middleware are not wired into application flows; `src/start.ts` does not register the auth middleware.
- No server-side repository adapter or database-backed domain function was found; current reads/mutations are mock-backed.
- The generated database type file has no tables; no schema/migration history, RLS policies, Storage client/bucket policies, or Edge Function invocations are checked in.
- The owner-reported remote backend and current app's domain data path are not shown to be connected by this checkout; confirm whether the remote services are provisioned but unused or whether application wiring is maintained elsewhere.

## 6. Unverified items and dashboard follow-up

An authorized project owner should inspect the existing Lovable **More → Supabase** view and Supabase dashboard read-only, then capture non-secret evidence for:

- Connected project name/reference and status; confirm access/ownership without exposing credentials.
- Schema/table list and migration history (metadata only; do not read user rows).
- RLS enabled state and policy names/commands for each exposed table; inspect policy definitions read-only.
- Auth enabled providers/settings at a high level; do not expose secrets or user data.
- Storage bucket names and public/private status plus policy metadata; do not enumerate or download user files.
- Edge Function names, deployment status, and whether functions use user JWT verification or privileged credentials; do not display secret values.
- Owner/admin access and whether the project is the same Supabase reference supplied by the owner.
- Whether the current Lovable application actually invokes the connected services or only has them provisioned.

If CLI access becomes available later, first verify an already-authenticated state without printing tokens. Use only list/metadata commands after checking current CLI help. Do not run `login`, `link`, `db push`, migration commands, deploy, or data queries as part of this audit.

## 7. Git status and changes

The earlier Git-status snapshot in this audit is historical and is not treated as current evidence. The P1.3 documentation reconciliation does not change application code, dependencies, migrations, database objects, provider configuration, authentication settings, environment values, or external services. No remote database change occurred because no remote connection was made.

## Recommendation

Keep the owner-reported Supabase connection as a **candidate existing resource**, not a verified application integration. Do not select another provider, reconnect Supabase, authorize Phase 1, or introduce real child data from this audit. Preserve the existing provider only provisionally while the owner gathers the dashboard evidence above; a keep/replace decision requires independent review of Auth, RLS, Storage, function code, ownership, tenant isolation, and child-data safeguards.
