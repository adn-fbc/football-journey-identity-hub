# Phase 6.3 - Consent Persistence Proposal

**Status:** Proposal only; owner, product, privacy, and safeguarding approval required.  
**Scope:** Logical persistence design for P6.3. No migration, SQL, database write, hosted connection, or real child data was used.

## Current Implementation Boundary

`GuardianConsentService` is persistence-independent and uses a `ConsentRepository`, authorization port, audited guardian relationship verifier, clock, and access invalidator. `MockConsentRepository` stores grants and audit events in module memory. State survives component unmount/remount in the running process, but it does **not** survive page reload, process restart, or another server instance. It is not durable production persistence.

The mock service starts with no consent grants. The preview panel creates only synthetic scopes, requires a chosen expiry, records grant/revoke events, and states that no recipient is notified. No sensitive-record grant is supported. Existing fixture-backed `getGuardianAccessDecision()` remains a separate legacy access path and is not yet a production policy consumer of the new service.

## Proposed Logical Tables

Use the approved schema workflow through Lovable only after owner approval. Do not edit `supabase/migrations/` or apply schema changes from this task.

### `guardian_consent_grants`

One record represents one subject + purpose + category + recipient + action scope. A new consent decision creates a new version or grant record; revocation never deletes the grant or its history.

| Field                                                | Proposed type / rule                                                                                                                                                                      |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                                                 | `uuid` primary key                                                                                                                                                                        |
| `guardian_relationship_id`, `player_id`              | Required FK pair to the verified guardian relationship and player; composite FK must prove the relationship belongs to that player                                                        |
| `grantor_auth_user_id`                               | FK to the Auth principal, nullable only for legacy/imported records with explicit provenance; never infer authority from a user-controlled claim                                          |
| `purpose_code`, `purpose_text`                       | Required controlled code plus minimized explanation                                                                                                                                       |
| `data_category`, `action`                            | Required constrained values; exactly one category and one action per grant row                                                                                                            |
| `recipient_type`, `recipient_id`                     | Required exact recipient scope. Resolve to real entity FKs for known recipient types where practical; otherwise validate the typed reference in the trusted service and preserve the type |
| `effective_from`, `expires_at`                       | Required `timestamptz`; require `expires_at > effective_from`; service uses trusted server clock and denies at/after expiry                                                               |
| `status`                                             | `active`, `suspended`, `revoked`, or `expired`; status and times are both checked, so stale active rows cannot authorize after expiry                                                     |
| `granted_at`, `created_at`, `updated_at`             | Required timezone-aware timestamps; `granted_at` is set by the trusted service, not the client                                                                                            |
| `revoked_at`, `revoked_by`, `revocation_reason_code` | Required together for revocation; preserve the prior decision and actor                                                                                                                   |
| `version`                                            | Positive integer for optimistic concurrency and current-scope ordering                                                                                                                    |

Recommended constraints/indexes:

- FK indexes on `guardian_relationship_id`, `player_id`, and `grantor_auth_user_id`.
- Unique version per exact scope: `(guardian_relationship_id, player_id, purpose_code, data_category, recipient_type, recipient_id, action, version)`.
- At most one current active grant for an exact scope. A partial unique index on active rows is insufficient by itself for time-based expiry; the grant/regrant transaction must first lock the scope, materialize expired status, and create the next version atomically.
- Check constraints for recognized category/action/status values, nonblank purpose, and valid time ordering.

### `guardian_consent_events`

Append-only history for grant, suspension, resumption if later approved, revocation, expiry materialization, and correction. Each operation that changes a grant and writes an event must be one transaction.

| Field                                                                       | Proposed type / rule                                                                                                        |
| --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `id`                                                                        | `uuid` primary key                                                                                                          |
| `grant_id`                                                                  | FK to `guardian_consent_grants(id)`; retain after status changes                                                            |
| `grant_version`                                                             | Version affected by this event                                                                                              |
| `event_type`, `from_status`, `to_status`                                    | Constrained lifecycle event and state transition                                                                            |
| `actor_auth_user_id`, `actor_kind`                                          | Verified actor reference plus bounded system/guardian/reviewer kind; never accept actor identity from an unverified payload |
| `occurred_at`, `reason_code`                                                | Required server timestamp and reason                                                                                        |
| `purpose_code`, `data_category`, `recipient_type`, `recipient_id`, `action` | Scope snapshot so later grant edits do not rewrite the audit meaning                                                        |
| `request_id`                                                                | Optional correlation/idempotency reference, unique with event ordinal if one operation writes multiple events               |

Grant `INSERT` and revocation/status changes append events with the grant row in one transaction. Revoke updates the current version/status and appends an event; it does not delete old events or pretend to retract data already viewed/exported. Any correction creates a new version/event rather than silently rewriting decision history.

## Access and Invalidation Boundary

- Run grant, revoke, and scope changes through trusted server/domain operations. The browser may submit a requested action and scope but never proves guardian authority, player relationship, or actor identity.
- Recheck verified relationship/authority, exact subject, purpose, category, recipient, action, status, and expiry for every access decision. Missing/unknown state denies. `sensitive_records` remains denied by this generic grant service.
- Do not let a grant to one organization/scout/competition authorize another recipient or a wider action. Do not treat notification delivery, membership, or the guardian relationship itself as consent.
- Keep long-lived caches disabled for consent-sensitive responses until a cache contract is approved. A committed grant/revoke must increment an authorization revision or write an invalidation outbox row in the same transaction. Consumers key/revalidate by subject + recipient + scope; revocation must affect future reads promptly.
- The P6.3 mock invalidator records scoped revision changes. The current selectors have no consent-aware query cache and the legacy `getGuardianAccessDecision()` still reads fixture grants; migrating those access paths to the new scoped service is a separate integration requirement, not proof of production invalidation.

## Grants, RLS, and Migration Gate

If the approved repository workflow uses Supabase Data API, do not expose grant/event tables to `anon`. Prefer no direct browser writes; grant/revoke writes go through a protected server function with user-bound authorization. Enable RLS and use least-privilege grants for every exposed table; RLS must constrain the authenticated subject/verified relationship and not rely on `authenticated` alone. Audit reads require an explicit guardian/authorized reviewer scope. The service-role key must not be used for ordinary user requests.

Migration proposal remains blocked pending approval of P-12 through P-15 and P-17/P-18, identity of the consent policy owner, recipient definitions, supported actions/categories, duration/expiry policy, revocation precedence, multiple-guardian conflicts, and retention. The mock's process-memory store is only a development adapter; it must not be described as durable persistence or global uniqueness.

## NEXT TASK RECOMMENDATION

Obtain owner approval for the table fields, recipient identity model, exact-scope uniqueness/regrant transaction, RLS/grants, retention, and invalidation contract. Then ask Lovable to implement the approved schema and migration. Only after migration/type generation and RLS tests pass should the Supabase adapter replace the mock, with direct cross-tenant and post-revocation tests before any real data is connected.
