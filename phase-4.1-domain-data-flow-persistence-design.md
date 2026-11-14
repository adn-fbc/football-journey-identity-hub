# Phase 4.1 — Domain Data Flow & Persistence Design

**Tanggal:** 2026-11-14  
**Mode:** Audit source dan desain kontrak. Tidak ada source aplikasi, package, Supabase hosted setting, schema, atau migration yang diubah. Tidak diasumsikan schema Supabase tersedia.

## Ringkasan

Semua domain yang diminta masih menggunakan data fixture, hasil hitung dari fixture, atau state lokal. `src/data/repository.ts` menjadi selector bersama untuk banyak domain, tetapi repository tersebut sinkron dan mengimpor `src/data/mock.ts`; beberapa feature juga memiliki sumber mock terpisah. Mutasi affiliation/roster/primary context disimpan di module-local `Map`. Consent, check-in, dan association review berubah di React state. Tidak ada domain `createServerFn`, Supabase `.from()`/`.rpc()` call, database schema, atau RLS policy yang ditemukan.

`QueryClientProvider` terpasang, tetapi pencarian source tidak menemukan `useQuery`, `useMutation`, atau query options untuk domain. Role UI tetap dipulihkan dari `localStorage`. P2.2 memverifikasi session pada server functions, tetapi domain handlers belum menggunakan `context.auth`; P3.2 authorization service memiliki source membership yang belum dikonfigurasi dan fail-closed. P3.3 menutup selector dokumen client-side, namun belum ada server document handler/storage.

Data pada snapshot ini bersifat synthetic/mock; temuan persistence menunjukkan gap desain, bukan bukti adanya data pengguna nyata di database.

## Diagram Alur Saat Ini

```mermaid
flowchart TD
  UI[React components / feature models] --> R[File routes and loaders]
  R --> H[Client-side role and scope helpers]
  R --> D[Sync data repository]
  H --> L[RoleProvider localStorage]
  D --> M[src/data/mock.ts fixtures]
  D --> MAP[module-local Maps: affiliation, player, journey, primary context]
  C[ConsentPanel / check-in / association decisions] --> S[React local state]

  B[Supabase browser client] --> SESSION[Supabase session storage]
  SESSION --> FM[TanStack function middleware token forwarding]
  FM --> AUTH[Server getClaims: context.auth.userId]
  AUTH -. no domain handler consumes context.auth .-> D
  DB[Supabase schema / RLS / domain adapter] -. not present .-> D
```

Route loaders such as organization, team, competition, and match detail fetch fixture objects by ID before component-level role checks. This is safe only while those objects are public synthetic fixtures; a future persistent loader must authorize before querying/returning resource data.

## Domain Inventory

| Domain | Source of truth saat ini | Read path | Write path | Validation | Authorization | Persistence status | Test coverage | Dependencies |
|---|---|---|---|---|---|---|---|---|
| Player | `players` in `src/data/mock.ts`, plus `playerUpdates` Map | `getPlayer`, `listPlayers`, `getPlayerAccessForActor`; `/players`, `/players/$playerId`, child and team views | `assignPlayerToTeam` / `removePlayerFromTeam` update Maps; profile controls are mostly toasts | Fixture Football ID uniqueness; affiliation date/team/age/overlap checks in repository | Role/scope helpers and actor argument from UI; not server trusted | Mock + in-memory only | `repository.test.ts`, `player-profile-access.test.ts`, directory/context tests | Identity, organization/team affiliation, guardian grants, match, journey |
| Player identity | Player fixture `id`/`footballId`, `CURRENT_USER`; identity onboarding state | `getPlayerIdentity`, `getPlayerByFootballId`, `/football-id`, `/identity` | Identity onboarding generates local preview; no registry write | Normalized Football ID uniqueness in repository; onboarding checks local form fields | `RoleProvider` and repository actor are client/fixture values | Mock/preview only | Identity lookup assertions in `repository.test.ts`; no persistence/onboarding integration test found | Player, account identity mapping, verification |
| Affiliation | `playerAffiliations` fixture + `affiliationUpdates` Map | `listPlayerAffiliations`, player/organization/team views, journey projection | Internal add/end helpers called by roster assign/remove; Map state only | Calendar dates, duplicate/overlap, team-to-org, active org parent and age checks | `WorkspaceActor` role/org/team passed by client and checked against hardcoded fixture identity | Mock + in-memory only | Affiliation and roster cases in `repository.test.ts` | Player, organization, team, journey, actor assignment |
| Guardian relationship | `guardians` and `guardianRelationships` fixtures | `getCurrentGuardianId`, `listCurrentGuardianChildren`, `getGuardianAccessDecision`; children/parent workspace | No relationship verification write path; add-child is a prototype toast | Requires matching guardian/child lists and `verificationStatus === verified` | Static current guardian plus client-side helper; not tied to authenticated user | Mock only | Guardian and grant cases in `repository.test.ts`, `parent-workspace.test.ts` | Player identity, guardian, consent grants |
| Consent | `guardianConsentGrants` fixture | `getGuardianAccessDecision` used by parent/child/check-in/player-context views | `ConsentPanel` switches update local React state and toast only; they do not update grants | Helper checks category, active/revoked/suspended state, dates, purpose, grantor, adult/transition status against `MOCK_TODAY` | Category checks are client-side and use fixture guardian ID | Mock only; UI controls are not durable grants | Helper behavior in `repository.test.ts` and parent/check-in tests; no persisted consent mutation test | Guardian relationship, player category, audit events, expiry policy |
| Organization | `organizations` fixture; organization directory also has its own `mockOrganizations` array | `getOrganization`, `listOrganizations`; organization directory/detail/workspace | Verification/review controls are display/toast only | Mostly static filters; no domain input schema | Role checks in components; org admin scope hardcoded to `garuda` | Mock only | Organization directory/detail and workspace model tests | Team, player affiliation, competition, association |
| Team | `teams` fixture | `getTeam`, `listTeams`; team routes, schedule and competition views | Roster assign/remove mutate player/affiliation Maps | Team existence, same org, active player membership, age category, dates, jersey availability | Coach/team and org-admin checks happen in UI/repository with client-supplied actor | Mock + in-memory only | Roster mutation and team assignment checks in `repository.test.ts`; `coach-access.test.ts` | Organization, player, affiliation, schedule, match |
| Competition | `competitions` fixture | `getCompetition`, `listCompetitions`; competition detail, public snapshot, oversight, analytics | “Create competition” is a toast; no competition write repository | Route search schema validates view/category; public projection checks `publicVisibility` | Coach team filter and role UI; other roles commonly receive all mock competitions | Mock only | Competition view-model, public portal/model, and oversight render tests | Organizer, organization, teams, match, registration, analytics |
| Registration | `childRegistrations` fixture for parent view; separate `REGISTRATIONS` fixture for Association registration | `listChildRegistrations`; Association repository `listRegistrations` | Association decisions/renewals update component state; child registration has no write path | Association model computes criteria/expiry/renewal dates; child records are static | Parent uses category grant in UI; Association role gate and official action checks are client-only | Mock + local React state; no shared durable registration source | `parent-workspace.test.ts`, `association-model.test.ts` | Player/guardian, organization, competition, association audit |
| Match | `matches` fixture | `getMatch`, `listMatches`, standings; match route and competition views | No match result/event write path found | Fixture shape and sorting/standings calculations; no request schema for domain writes | Coach match-team filter is client-side; other route callers can load fixture IDs | Mock only | `repository.test.ts`, `coach-access.test.ts`, competition view model tests | Competition, team, player participation, journey |
| Journey | `journeys` fixture + `journeyUpdates` Map | `listPlayerJourney`, `getJourney`; player/child/Football ID views | Affiliation changes append local journey events; no standalone journal write API | Valid date, non-empty ID/title, provenance source ID filtering | Projections use `getPlayerAccessForActor`/guardian category helper in UI | Mock + in-memory only | Journey repository and timeline tests | Player identity, affiliation, match, competition, achievement, attendance/development events |
| Document | Synthetic `documents` fixture remains in source; repository `getDocuments()` now returns `undefined`; document tab permission is false | No active document read path; P3.3 policy is in `authorization.server.ts` | No upload, update, delete, storage or audit write path | Server policy checks category, view, purpose, active/revoked grant and exact resource scope | Per-category role policy is defined, but trusted grant source is unconfigured; no handler uses it | No persistence or storage; browser selector is fail-closed | Category/actor/revocation tests in `authorization.test.ts`; client selector denial in `repository.test.ts` | Player, guardian relationship/consent, organization/team/competition scope, storage/audit |
| Payment | `childPayments` fixture | `listChildPayments` in parent workspace/profile | No payment processing or mutation; organization finance is placeholder-only | Static amount/status/date; no payment schema or transaction validation | Parent category grant checked in client workspace before selector; selector itself has no actor parameter | Mock only; no ledger/gateway | Parent dashboard grant tests; no payment repository/processing tests | Player/guardian, organization finance, invoices, payment provider, audit |

## Cross-Cutting Data Flow

- **UI:** Components and view models call synchronous `src/data/repository.ts` functions directly; no domain hooks wrapping TanStack Query are present.
- **Routes/loaders:** Some loaders only pass route IDs; others synchronously fetch full fixture objects by ID. Authorization is frequently later in the React component.
- **Feature/domain logic:** Validation/projection functions live in repository, feature models, and `src/lib/*access.ts`; there is no separate domain-service/application-service layer for persisted use cases.
- **Repository:** One large mixed-domain module imports mock arrays directly and owns ephemeral Maps. Analytics and Association have separate mock repositories; some UI imports `mock.ts` directly.
- **Authentication:** Browser Supabase client stores/refreshes a session; `src/start.ts` installs auth function middleware, which verifies claims and sets `context.auth.userId`. No domain repository or server function consumes that context today.
- **Authorization:** `authorization.server.ts` defines a per-handler permission middleware and role/scope policy. Its production source is deliberately unconfigured and returns 503; no handler wires it to a domain operation.
- **Supabase:** `client.ts`/`client.server.ts` and types exist, but no domain `.from()`/`.rpc()` reads/writes or schema/RLS artifacts were found. `Database` types are empty. The admin/service-role client has no application callsite.
- **Persistence:** Domain writes are Maps or component state. Role preference is localStorage but is presentation-only; it is not domain persistence or identity.

## Proposed Replaceable Repository / Service Contract

Keep domain interfaces independent of storage and make them asynchronous now, while implementing only a mock adapter until schema and ownership are approved:

```ts
interface PlayerRepository {
  getProfile(scope: AuthorizedScope, playerId: string): Promise<Result<PlayerProjection>>;
  list(scope: AuthorizedScope, filter: PlayerFilter): Promise<Result<PlayerProjection[]>>;
}

interface AffiliationRepository {
  listHistory(scope: AuthorizedScope, playerId: string): Promise<Result<PlayerAffiliation[]>>;
  assignTeam(scope: AuthorizedScope, command: AssignPlayerToTeam): Promise<Result<PlayerAffiliation>>;
}

interface DocumentRepository {
  readStatus(scope: AuthorizedScope, playerId: string, category: DocumentCategory): Promise<Result<DocumentStatus>>;
  readContent(scope: AuthorizedScope, playerId: string, category: DocumentCategory): Promise<Result<AuthorizedDocumentContent>>;
}

interface DomainServices {
  players: PlayerRepository;
  affiliations: AffiliationRepository;
  guardians: GuardianRepository;
  organizations: OrganizationRepository;
  teams: TeamRepository;
  competitions: CompetitionRepository;
  registrations: RegistrationRepository;
  matches: MatchRepository;
  journeys: JourneyRepository;
  documents: DocumentRepository;
  payments: PaymentRepository;
}
```

Recommended boundary:

1. UI components use feature hooks (TanStack Query) over stable use-case functions; they never import fixtures or Supabase directly.
2. Route loaders/server functions validate IDs and filters, derive the actor from `context.auth`, call `requirePermission()` for the resource/action, and only then call the domain service.
3. Domain services own business validation and transactions; they receive an `AuthorizedScope` created server-side, never a client-supplied actor/role/org ID.
4. Repository interfaces return typed projections/results and hide storage details. `MockDomainServices` implements the same async contract for unit tests and previews.
5. A future `SupabaseDomainServices` adapter uses user-authenticated server clients and RLS. Schema/table mapping is a later approved task; do not treat empty generated types or remote provisioning as an existing schema.
6. Document repository returns the smallest projection for the requested purpose. Verification-status queries must not select document names, object keys, or file contents. Content access uses a separate permission and short-lived authorized delivery; audit logging is added only when a trusted audit store exists.
7. Cache keys and results are scoped by authenticated user/tenant; authenticated responses remain `private, no-store` until cache policy is explicitly designed.

## Gaps

- No concrete trusted membership/assignment source exists; `authorizationService` therefore denies with 503 by default.
- No domain server functions or async repository adapters exist; current pages cannot use the server authorization service yet.
- UI route guards/loaders and repository access are not one security boundary; direct IDs can reach mock selectors before component-level restrictions.
- Local Maps lose changes on reload/process restart; React-state consent, check-in and Association decisions are not written through a repository.
- Organization directory and Association/Analytics data have parallel mock sources rather than one owner/source-of-truth contract.
- Guardian grant controls are local state and do not issue/revoke `guardianConsentGrants`.
- Registrations, matches, identity onboarding, document storage, payment ledger, audit history and RLS-backed persistence have no domain write/read adapter.
- Existing tests verify fixture logic and UI/model projections; they do not verify mock/remote adapter contract parity, Supabase RLS, transaction behavior, session-to-domain mapping, or production tenant isolation.

## NEXT TASK RECOMMENDATION

Approve the domain ownership and membership/assignment source before schema work. Then define the first async `PlayerRepository` contract with mock-adapter contract tests and a protected read-only server function that maps `context.auth.userId` to an `AuthorizedScope`; only after that mapping and negative tenant tests pass should a Supabase adapter/schema be designed through the approved Lovable workflow.
