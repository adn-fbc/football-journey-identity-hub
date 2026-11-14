# Phase 5.1 - Football Identity Lifecycle Design

**Status:** Domain specification proposal; owner review required before implementation.  
**Date:** 2026-11-14  
**Scope:** Read-only audit of current identity code plus conceptual lifecycle design. No Football ID was generated, no real data was used, and no schema or source implementation was changed.

## Executive Summary

The repository currently has a fixture-backed player record with a Football ID and a lightweight `PlayerIdentity` projection. It does not yet have a separate Person identity registry, an identity lifecycle status, controlled issuance, account linking, or recovery. `identity-onboarding.tsx` is a local demo that displays an unreserved preview ID; it does not create an account or registry record.

The proposed lifecycle preserves the approved invariant that one Player has one stable, permanent, non-reusable Football ID independent of organization affiliation. It separates Player/Football ID status from authentication-account linking and recovery. Duplicate or conflicting identities go to controlled review; no name/DOB-only matching, automatic merge, permission transfer, or replacement ID is allowed.

This specification does not close pending owner decisions D-24, D-33, P-05, or P-11. The state names and transitions below are proposed logical behavior, not an approved technical status enum or authorization to issue IDs.

## Governing Decisions

- DECISION-001 and OR-03.1 establish player ownership, stability across affiliations, opacity, uniqueness, permanence, no reassignment, and no reuse.
- OR-03.2 permits controlled automated issuance only after confirmed Person-Player relationship, Player application approval, required factual verification, duplicate/conflict resolution, applicable DOB/age checks, uniqueness, and authorized approval. Organization membership is not issuance authority.
- OR-03.3 requires controlled, auditable conflict/correction handling and independent review for high-risk changes. It distinguishes one person with multiple NFI values from one NFI associated with multiple people. A proposed correction does not itself justify merge or split. Permissions and consent do not transfer automatically.
- OR-03.4 allows retirement of an erroneous identifier only through formal resolution; historical reference is retained and the identifier is never reused. Inactivity, transfer, or name change is not a retirement reason.
- OR-03.5 makes NFI non-publicly-searchable by default and treats lookup as purpose-bound, role-scoped, minimized, rate-limited, anti-enumerated, and audited.
- OR-03.6 keeps identity verification, age verification, and competition eligibility as distinct decisions. A mismatch alone is not a finding of fraud.
- OR-03.7 requires minimal, auditable history, independent review/appeal where applicable, and bounded retention. Append-only does not mean indefinite retention.

The approved conceptual baseline does not select an ID format, state machine, issuance authority, account/person cardinality, recovery procedure, or merge support. See [OR-03 governance baseline](phase-0.10b-or-03-national-football-id-governance-baseline.md), [Phase 0 domain contract](phase-0-domain-contract.md), and [open decisions](phase-0.9-open-decisions-and-dependencies.md).

## Current Implementation Audit

| Surface                              | Current behavior                                                                                                                                                                                                                     | Lifecycle gap / risk                                                                                                                                                                                                                                                                              |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PlayerIdentity`                     | `src/data/types.ts` contains only `{ id, footballId }`; `id` is `Player.id`. It is a projection of a Player fixture, not a separately owned identity record.                                                                         | No Person identity, identity status, issuance provenance, verification state, retirement/alias state, or account link.                                                                                                                                                                            |
| `Player`                             | `footballId` is stored directly on `Player`; `orgId`, `teamId`, `membership`, and jersey are also present.                                                                                                                           | Identity and current affiliation are represented together on the profile. Those current fields are legacy/operational projections, not identity ownership; `PlayerAffiliation` is the dated relationship model.                                                                                   |
| `PlayerAffiliation`                  | Separate dated `organization`/`team` relation with status, source organization, effective dates, and player reference. Roster operations update affiliation state and related player projections.                                    | This is the right boundary for SSB/club/team movement, but there is no durable identity registry backing the player reference. An affiliation or registration must never issue a replacement ID.                                                                                                  |
| `getPlayerIdentity(playerId)`        | Finds a fixture by player ID and returns `{id, footballId}` only if player ID and a trimmed/lower-cased Football ID are unique among fixture players.                                                                                | Fixture-only uniqueness check; no persistent/global uniqueness or status handling.                                                                                                                                                                                                                |
| `getPlayerByFootballId(fid)`         | Trims/lower-cases the input, compares it with lower-cased stored IDs, and returns a Player only for one match and one matching player ID.                                                                                            | Stored values are not trimmed in the comparison; lookup has no state, retired-ID, purpose, scope, rate-limit, or audit handling. It is not a production registry lookup.                                                                                                                          |
| `getPlayerIdentityByFootballId(fid)` | Calls `getPlayerByFootballId` and projects `{id, footballId}`.                                                                                                                                                                       | Inherits fixture-only lookup behavior; cannot resolve history/aliases or represent review/suspension.                                                                                                                                                                                             |
| Identity lookup UI                   | `/football-id` calls `getPlayerByFootballId` and navigates to the player route when a fixture matches.                                                                                                                               | UI lookup is not a trusted identity or authorization boundary. A successful identifier lookup must not imply profile/history access.                                                                                                                                                              |
| `identity-onboarding.tsx`            | Sign up/sign in, email/password, name, birth year, role selection, and profile are local demo state. Password is cleared; no Supabase Auth or registry call occurs. The final screen says preview only and no account data was sent. | The preview computes `IDN-FB-${birthYear}-000999`; it is not reserved, but its apparent format encodes birth year and a sequential-looking suffix, contrary to OR-03 opacity if treated as a canonical format. It must remain clearly non-issuance demo data and must not become an ID generator. |
| Identity tests                       | Tests establish fixture lookup for a known ID and denial of unknown/blank lookup. The test titled for duplicate IDs does not construct an actual duplicate fixture in its assertions.                                                | No tests cover a real normalized collision, issuance prerequisites, transfers, retirement, recovery, account linking, review decisions, or permission/consent non-transfer.                                                                                                                       |

Existing Football IDs in mock fixtures are synthetic legacy values. Do not copy their shape into a production identifier specification or add newly generated example numbers. The demo preview is explicitly not a registry record.

## Domain Boundaries

| Concept                               | Meaning and ownership                                                                                                                  | Must not be conflated with                                                               |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Authentication account / Auth subject | Provider-controlled login/session subject. A verified session proves control of that account only.                                     | Person, Player, Football ID, role, guardian authority, or authorization.                 |
| Person                                | Human identity to be resolved by an approved process. Person-Player cardinality and general identity-resolution policy remain pending. | Login account or organization member.                                                    |
| Player                                | Football domain record for an individual player, linked to a confirmed Person under an approved policy.                                | Organization, roster membership, or the authentication account.                          |
| Football ID / NFI                     | Stable opaque identifier for one Player identity; an identifier, not a credential or proof of access.                                  | Player internal primary key, Auth subject, affiliation, or competition eligibility.      |
| Player affiliation                    | Dated Player-Organization/Team relationship with source and history.                                                                   | Player identity ownership or ID issuance authority.                                      |
| Account link                          | Audited association between a verified Auth subject/account and a Person/Player under the approved linking policy.                     | Proof that a matching name, DOB, email, or supplied Football ID belongs to that account. |

One Player has at most one active canonical Football ID; once issued, the Player retains that ID across every organization, team, competition, transfer, and affiliation change. A pending Player candidate may have no ID yet. This does not decide whether every Person must have a Player or whether a Person may have multiple Player records; D-33 remains pending.

## Proposed Lifecycle Model

The lifecycle below is a design proposal. `Under review` is a controlled review/hold state, and `Recovery pending` belongs to the account-link workflow; those concerns may be represented as overlays/cases rather than mutually exclusive identity states. This separation prevents account loss from silently changing or replacing a Football ID.

```mermaid
stateDiagram-v2
  [*] --> Pending
  Pending --> Verified: prerequisites reviewed
  Pending --> UnderReview: duplicate or conflict signal
  Verified --> Active: authorized issuance and unique assignment
  Verified --> UnderReview: new inconsistency
  Active --> UnderReview: conflict or correction case
  Active --> Suspended: authorized temporary restriction
  UnderReview --> Active: reviewed and cleared
  UnderReview --> Suspended: justified restriction
  UnderReview --> Merged: authorized resolution, if supported
  UnderReview --> Retired: formal retirement decision
  Suspended --> UnderReview: investigation or appeal
  Suspended --> Active: authorized restriction lifted
  Suspended --> Retired: formal retirement decision
  Merged --> [*]
  Retired --> [*]
```

| State              | Entry meaning                                                                                                                                                          | Allowed actions / exit gate                                                                                                                                                                                                                                                                                                  |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Pending`          | Candidate Player/application exists, but identity prerequisites are incomplete or not approved. No canonical NFI is assigned.                                          | Collect only approved minimum data; run duplicate checks. Move to `Verified` only after the confirmed Person-Player relationship, application, required factual checks, and approvals are complete; otherwise route a conflict to review.                                                                                    |
| `Verified`         | Identity/application prerequisites for issuance are recorded as satisfied for the stated purpose. This is not a competition eligibility decision.                      | Await an authorized issuance action. Move to `Active` only after atomic global uniqueness succeeds and the issuance event is recorded. Any unresolved collision returns to review; no speculative ID is displayed as issued.                                                                                                 |
| `Active`           | One canonical opaque NFI is assigned to the Player. It remains stable and non-reusable.                                                                                | Read/write operations still require authentication, purpose, role/scope, and authorization. Ordinary profile, name, role, or affiliation changes do not alter the NFI. A report alone does not automatically suspend or retire it.                                                                                           |
| `Under review`     | A duplicate, conflicting association, contested correction, suspected compromise, or verification inconsistency has an open review case. It does not imply wrongdoing. | Pause new issuance, merge, or affected changes. Apply only temporary, proportionate restrictions authorized by policy. Record evidence references and decision history; independent reviewer/approver for high-risk outcomes. Resolve to `Active`, `Suspended`, `Merged` (if approved/supported), or `Retired` as justified. |
| `Suspended`        | An authorized temporary restriction limits use/lookup because of a substantiated policy basis or review decision. The identity record and history remain.              | Record scope, reason code, actor, start, review/expiry trigger, and appeal route. Lift to `Active` after authorized review, continue under review, or retire only through formal resolution. Suspension is not deletion, ID replacement, or automatic account suspension.                                                    |
| `Recovery pending` | An account-link recovery case is open because account access/link control is lost or suspected compromised. It is not, by itself, a Player/NFI lifecycle transition.   | Verify the requester through an approved independent recovery process. Revoke compromised sessions/links as appropriate. Restore/link an Auth subject only after approval and audit; keep the same Player and NFI. Escalate identity conflict separately.                                                                    |
| `Merged`           | A source identity/record was resolved as a duplicate of a canonical target through an authorized, audited resolution, and merge is supported by approved policy.       | Terminal for the source record. Preserve source IDs/references and target link for protected history. Any duplicate NFI is retired, never reused. Do not merge two distinct people merely because fields match; do not transfer grants, consent, roles, or affiliations automatically.                                       |
| `Retired`          | A specific erroneous NFI/identity association is formally retired under OR-03.4 with reason, evidence reference, authority, and audit history.                         | Terminal and never reusable. Keep protected historical references under approved retention. Retirement does not automatically delete, merge, close, or suspend the Player or account.                                                                                                                                        |

`Verified` and `Active` are deliberately separate: verified facts do not themselves issue an ID. If the eventual approved workflow performs both in one transaction, both events/states must still be auditable even if the intermediate state is not user-visible.

### Account-link lifecycle (separate from Football ID)

```mermaid
stateDiagram-v2
  [*] --> Unlinked
  Unlinked --> LinkPending: authenticated request
  LinkPending --> Linked: approved proof and decision
  LinkPending --> Unlinked: denied or withdrawn
  Linked --> RecoveryPending: account recovery request
  RecoveryPending --> Linked: authorized recovery to same Player identity
  RecoveryPending --> LinkPending: new Auth subject requires review
  Linked --> Unlinked: authorized unlink/revocation
```

This is also conceptual, not an approved Account-Person state machine. P-05 and P-11 must settle account cardinality, guardian-managed/minor accounts, multiple login identities, and authority to link/unlink. Auth subject changes do not alter or reissue the NFI. Link/unlink/recovery must append an auditable event, keep credential material with the Auth provider, and require independent review for high-risk cases. Never move an identity based only on possession of an NFI or matching name/DOB.

## Issuance and Uniqueness Rules

1. **No issuance on organization registration.** An organization registration/roster request references an existing Player when confidently resolved. If no Player is found, create an application/review case, not a new identity or NFI. Membership is not issuance authority.
2. **No issuance on sign-up/sign-in alone.** Auth creates or verifies an account subject; it does not establish a Person-Player relationship or automatically create an NFI. Sign-in must resolve the existing approved link or return an appropriate account/link recovery path.
3. **Required gates before issuance:** confirmed Person-Player relationship under an approved policy; Player application approval; required factual identity verification; duplicate/conflict checks resolved or appropriately escalated; DOB/age checks only where required for the stated purpose; authorized issuance approval; and global uniqueness under retries/concurrency.
4. **Issuance authority:** a future identity-registry service/authorized identity workflow, never an organization membership or client-side form. The actual authorized role/issuer and independent approver remain D-24 owner decisions.
5. **Format:** remain unselected. The eventual NFI must be opaque and must not encode DOB/birth year, sex, location, organization, or category. It is public-ish identifying data, not a secret, password, credential, or recovery factor. Do not adopt the current preview/fixture shape as the production format.
6. **Global uniqueness:** compare a canonical normalized value using an owner-approved normalization rule and enforce a global unique constraint/atomic allocation in the system of record. Concurrent requests and retries must return the already-authorized result or a conflict; they must not create another ID. The exact encoding/generator is a separate approved technical decision.
7. **Non-reuse:** preserve a retired value as a protected tombstone/reference for history and reject it for every future issuance. A correction does not erase the old mapping or let another Player claim that value.
8. **Affiliation independence:** organization, team, competition, age-category, and primary-context changes never update or replace the NFI. Affiliation correction is handled in its own dated source history.

## Duplicate and Conflict Resolution

Matching on a name and DOB alone is not sufficient to establish identity, account link, or merge. Those fields may be incomplete, shared, mistyped, transliterated, or changed. Verification evidence must be risk-based and purpose-bound; submission is not verification. Avoid collecting full birth dates or documents unless an approved purpose requires them. Use synthetic records during development.

| Case                                                     | Required handling                                                                                                                                                                                                                                       |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Same/similar name and birth year, no other verified link | Keep records separate. Do not auto-link, auto-merge, expose arbitrary existence, or choose a “best match.” Escalate only through approved resolution.                                                                                                   |
| One person may have multiple NFI values                  | Open a review case; preserve both references. Independent authorized review selects whether a correction/merge is justified. If supported, retain one canonical active ID and formally retire the duplicate without reuse.                              |
| One NFI may be linked to multiple different people       | Do not merge the people. Restrict only the affected identifier operations as justified, investigate the erroneous association, preserve evidence/history, and resolve each Player separately. Any new issuance follows the full gate.                   |
| Account holder claims an existing Player/NFI             | Auth session proves control of the account only. Verify the account-Person-Player link under approved policy; do not treat the supplied NFI, email, name, or DOB as sufficient proof.                                                                   |
| Lost or compromised account                              | Enter account `Recovery pending`; verify independently, revoke compromised sessions/links as necessary, and recover access to the same Player/NFI. Do not create a replacement ID as account recovery.                                                  |
| Lost, disclosed, or disputed NFI                         | Since NFI is not a secret, disclosure alone is not proof of account compromise. Review lookup/access risk and apply proportionate policy controls. Reissue/retirement is only a separately authorized formal resolution; never silently replace the ID. |
| Name, profile, affiliation, or organization changes      | Correct the relevant source field/relationship with provenance. The stable NFI remains unchanged.                                                                                                                                                       |

All review cases record a case ID, reason code, source/evidence references (not unnecessary copies), claimant/requester, reviewer and independent approver where required, timestamps, decision, affected identity/IDs, and appeal/correction link. Organizations may report suspected conflicts but may not independently approve identity changes. Never transfer existing permissions, guardian grants, consent, organization memberships, or access scope automatically as a merge/recovery side effect.

## Account Linking and Recovery Rules

- Keep authentication identity/provider credential, platform account, Person, Player, and NFI as separate concepts. An authenticated `sub` is not an identity-resolution result.
- A Person/Player may exist without a login account. Multiple roles must not create multiple Players or IDs. Whether one Person may have multiple accounts/login identities is unresolved under P-05.
- Account linking is an explicit, purpose-recorded workflow with verified control of the new Auth subject and a separate, approved proof that it belongs to the already-established Person/Player. Avoid email/name/DOB-only matching.
- Link event includes old/new provider subject references, initiator, verification method/result reference, reviewer/approver, time, reason, and outcome; keep provider tokens/passwords out of domain records and audit metadata.
- Recovery begins as `Recovery pending` on the account-link case. It must not mint a new Player or NFI, change the stable ID, or silently transfer grants. A recovery decision and identity correction/merge are separate workflows.
- Account compromise may require session revocation and account security actions at the provider. Any temporary NFI lookup restriction is a separate, scoped identity decision with a reason and review path.
- Child account, guardian-managed account, adulthood/assent transition, multiple-guardian conflict, and account-sharing rules remain blocked on P-11/P-12/P-13/P-15 decisions. Do not infer an age threshold.

## Audit and Release Gates

Before implementation, the owner/domain/identity-security stakeholders must decide:

1. D-24 issuance authority, approval separation, identifier format, collision/retry behavior, lost/compromised-ID response, lookup projection, retirement, and whether merge is supported.
2. D-33 Person-Player creation/cardinality, verification authority/timing, duplicate resolution, and merge/split semantics.
3. P-05 account-Person cardinality, linked providers, and unlink/recovery authority; P-11 child/minor account behavior and control transition.
4. Which states are persisted versus derived from review/recovery cases, who may transition them, and which actions are temporarily restricted in `Under review`/`Suspended`.
5. Retention and deletion/correction policy for identity and audit events, appeal/review path, and access/lookup minimization under OR-03.5/.7.

No production NFI issuance, real-person lookup, real child identity testing, schema/migration, or account-link implementation is authorized by this proposal. For future tests, use synthetic IDs that are unmistakably fixtures and never claim they are registry-issued. The development restriction in DECISION-002 remains in force: adult test accounts for Auth testing and synthetic/dummy Player data only.

## NEXT TASK RECOMMENDATION

Request owner approval on the P5.1 lifecycle proposal and resolve D-24/D-33 plus P-05/P-11/P-12 before implementation. Then specify a provider-neutral identity registry contract and state-transition/duplicate/account-link/recovery test matrix using synthetic records. Do not generate IDs or alter schema until issuance authority, format, merge support, and recovery rules are explicitly approved.
