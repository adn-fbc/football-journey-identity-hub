# Authorization Enforcement Coverage Audit

## 1. Executive summary

This repository contains a credible authentication boundary prototype and a policy engine for authorization, but the repository does not yet show a production-ready, operational enforcement layer for protected or organization-scoped data.

The strongest evidence is:

- `src/start.ts` registers the Supabase auth middleware as a function middleware at [src/start.ts](src/start.ts#L20-L39).
- `src/integrations/supabase/auth-boundary.ts` verifies bearer tokens and extracts the authenticated user ID from server-side claims at [src/integrations/supabase/auth-boundary.ts](src/integrations/supabase/auth-boundary.ts#L18-L63) and [src/integrations/supabase/auth-boundary.ts](src/integrations/supabase/auth-boundary.ts#L68-L124).
- `src/lib/authorization.server.ts` defines a permission model and a fail-closed authorization service at [src/lib/authorization.server.ts](src/lib/authorization.server.ts#L1-L66), [src/lib/authorization.server.ts](src/lib/authorization.server.ts#L227-L314), and [src/lib/authorization.server.ts](src/lib/authorization.server.ts#L379-L442).

However, the repository currently shows no real trusted authorization source wired to actual server routes or a live DB/RLS layer. The default source in `authorizationService` is intentionally unconfigured and throws when used, which means the policy logic is implemented but not operationally active in production. The project relies heavily on client-side role state and in-memory/mock data for route-level access behavior, which is good for prototypes but not sufficient for secure release.

## 2. Authentication boundary findings

### 2.1 Middleware registration and enforcement

| Finding | Evidence | Observed implementation | Security implication | Confidence |
| --- | --- | --- | --- | --- |
| Supabase auth middleware is registered as a function middleware | [src/start.ts](src/start.ts#L20-L39) | `functionMiddleware: [supabaseAuthBoundary]` is present in the app start configuration. | This protects server functions that use the TanStack middleware chain, but it is not proof that every sensitive operation is protected. | VERIFIED |
| Missing or invalid tokens are rejected | [src/integrations/supabase/auth-boundary.ts](src/integrations/supabase/auth-boundary.ts#L18-L63) | `bearerToken()` rejects missing or malformed tokens; `authenticateRequest()` rejects invalid claims and missing `sub`. | This is a proper fail-closed pattern for authentication. | VERIFIED |
| Authenticated identity is derived from verified claims | [src/integrations/supabase/auth-boundary.ts](src/integrations/supabase/auth-boundary.ts#L69-L101) and [src/integrations/supabase/auth-boundary.ts](src/integrations/supabase/auth-boundary.ts#L116-L124) | The code obtains `claims.sub` from `client.auth.getClaims(token)` and uses it as `userId`, ignoring client-supplied identity values. | This prevents a request from spoofing a user ID through headers or request bodies. | VERIFIED |
| The boundary is limited to middleware-based server functions | [src/start.ts](src/start.ts#L20-L39), [src/integrations/supabase/auth-boundary.ts](src/integrations/supabase/auth-boundary.ts#L116-L124) | No application server functions were found using `requirePermission` or `authorizeServerContext` in live code paths. | The repo shows auth scaffolding, not a fully enforced live backend boundary. | VERIFIED |
| The code fails closed on missing auth config | [src/integrations/supabase/auth-boundary.ts](src/integrations/supabase/auth-boundary.ts#L79-L101) | If `SUPABASE_URL` or `SUPABASE_PUBLISHABLE_KEY` is missing, it throws `Response("Authentication is not configured", { status: 500 })`. | This fails safely if the environment is not configured, but it does not make the feature production-ready. | VERIFIED |

### 2.2 Important nuance

The auth boundary is real at the middleware layer, but the repository does not demonstrate a complete protected server-side app. The code uses mock data and route-local access checks rather than a real server API. The app therefore has an auth boundary pattern, but not an operationally configured production auth enforcement layer.

### 2.3 Client-side auth client usage

- Browser client creation is in [src/integrations/supabase/client.ts](src/integrations/supabase/client.ts#L1-L87).
- Server admin client creation is in [src/integrations/supabase/client.server.ts](src/integrations/supabase/client.server.ts#L1-L69).
- The generated auth middleware alternative is in [src/integrations/supabase/auth-middleware.ts](src/integrations/supabase/auth-middleware.ts#L1-L92).

The admin client explicitly bypasses RLS and is marked as server-only. This is not a vulnerability in itself, but it is a reminder that the repository has server-side integration scaffolding without a real app-level policy layer wired to it.

## 3. Authorization enforcement inventory

### 3.1 Inventory of relevant entry points

| Entry point | File / function | Auth enforced? | Authorization enforced? | Tenant/org scope checked? | Trusted source? | Classification | Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Supabase auth boundary middleware | `supabaseAuthBoundary` in [src/integrations/supabase/auth-boundary.ts](src/integrations/supabase/auth-boundary.ts#L116-L124) | Yes | No direct permission check | Not applicable | Verified token claims from server | VERIFIED_PROTECTED | [src/integrations/supabase/auth-boundary.ts](src/integrations/supabase/auth-boundary.ts#L69-L124) |
| Auth helper | `authenticateRequest()` | Yes | No | No | Verified claims only | AUTHENTICATION_ONLY | [src/integrations/supabase/auth-boundary.ts](src/integrations/supabase/auth-boundary.ts#L39-L63) |
| Auth helper | `assertAuthorized()` | Yes (as caller contract) | Yes, by callback | Depends on callback | Callback is caller-controlled | AUTHENTICATION_ONLY | [src/integrations/supabase/auth-boundary.ts](src/integrations/supabase/auth-boundary.ts#L103-L114) |
| Policy service factory | `createAuthorizationService()` | Delegated to caller | Yes, if source is configured | Yes, via scope comparison | Depends on `TrustedAuthorizationSource` | AUTHORIZATION_MISSING | [src/lib/authorization.server.ts](src/lib/authorization.server.ts#L227-L314), [src/lib/authorization.server.ts](src/lib/authorization.server.ts#L379-L442) |
| Default live service | `authorizationService` | N/A | No operational source | No | Not configured | AUTHORIZATION_MISSING | [src/lib/authorization.server.ts](src/lib/authorization.server.ts#L417-L442) |
| Policy helper | `requirePermission()` | Not on its own | Definition only | Depends on request object | Not bound to a trusted source in app | AUTHORIZATION_MISSING | [src/lib/authorization.server.ts](src/lib/authorization.server.ts#L435-L442) |
| Policy helper | `authorizeServerContext()` | Needs `context.auth` | Policy logic only | Depends on source | Not bound to a trusted source in app | AUTHORIZATION_MISSING | [src/lib/authorization.server.ts](src/lib/authorization.server.ts#L427-L442) |
| Route access logic using role context | `loadPlayerProfileRouteData()` + `resolvePlayerProfileAccess()` | No server auth | UI-layer access filtering only | Role and `WorkspaceActor` are derived from client context | Not trusted server-side | AUTHENTICATION_ONLY / TENANT_SCOPE_MISSING | [src/routes/players.$playerId.tsx](src/routes/players.$playerId.tsx#L18-L44), [src/routes/players.$playerId.tsx](src/routes/players.$playerId.tsx#L46-L97) |

### 3.2 Key audit conclusion

No actual protected server-side entry point was found in the repository that invokes a configured authorization source for real data access. The auth boundary is present as a middleware, but the authorization service is not materially wired to a trusted data source. This means the repo does not currently provide evidence of server-side enforcement for organization-scoped access.

## 4. Trusted authorization source findings

### 4.1 Policy logic is implemented

The authorization service is implemented in [src/lib/authorization.server.ts](src/lib/authorization.server.ts#L227-L314) and [src/lib/authorization.server.ts](src/lib/authorization.server.ts#L379-L442). The logic checks:

- whether the actor is authenticated,
- whether a permission exists,
- whether a grant matches the role and the request’s resource/scope,
- whether the grant is still active and valid,
- whether the request falls within the grant’s organization/team/player/competition scope.

This is sound policy logic in isolation.

### 4.2 Operationally configured source is missing

The repository sets:

- `export const authorizationService = createAuthorizationService(unconfiguredSource);` at [src/lib/authorization.server.ts](src/lib/authorization.server.ts#L417-L442)
- `const unconfiguredSource: TrustedAuthorizationSource = { async loadForUser() { throw new Error("No trusted organization membership source is configured"); } };` at [src/lib/authorization.server.ts](src/lib/authorization.server.ts#L414-L416)

This means the default server authorization behavior is intentionally fail-closed, but it is also not operationally configured. In other words, the policy engine exists, but no real membership or permission source is currently mounted.

### 4.3 No trusted source for org membership or tenant scope

The authorization service accepts a `TrustedAuthorizationSource`. A trusted source would need to return server-side membership, role, and scope data. No such implementation was found in the repo. The code uses fixture-backed and mock data paths instead of a server-sourced permission dataset. This is a substantive security gap.

## 5. Client-side role trust findings

### 5.1 Role is read from browser localStorage

`RoleProvider` in [src/lib/role-context.tsx](src/lib/role-context.tsx#L1-L35) stores the active role in `localStorage` under the key `fid.activeRole` and hydrates it after mount:

- `const STORAGE_KEY = "fid.activeRole";`
- `window.localStorage.getItem(STORAGE_KEY)`
- `window.localStorage.setItem(STORAGE_KEY, next)`

This is a client-side convenience mechanism for UI state and is not server trust. It should never be treated as an authorization or authentication source.

### 5.2 UI role state influences route-level access checks, but not server enforcement

A concrete example is in [src/routes/players.$playerId.tsx](src/routes/players.$playerId.tsx#L19-L44) and [src/routes/players.$playerId.tsx](src/routes/players.$playerId.tsx#L46-L97):

- `const { role, ready } = useRole();`
- `const decision = resolvePlayerProfileAccess(playerId, getWorkspaceActor(role), ready);`
- `getWorkspaceActor()` is read from the repository and uses the role value to construct an actor object.

This is presentation-layer access filtering in a prototype, not a production authorization system. It is not server-enforced access control.

### 5.3 No evidence of server-side trust in client role or organization values

The tests explicitly encode this protection model in [src/lib/authorization.test.ts](src/lib/authorization.test.ts#L80-L120):

- `it("does not accept a client-selected organization in place of trusted membership", ...)`
- It verifies that `authorizeServerContext({ auth: { userId: "auth-user-1" }, ...request }, request, service)` is rejected when the requested organization does not match the trusted grant.

This shows the intended security model, but the repo does not yet wire it into a real app data path.

## 6. Test coverage and actual execution results

### 6.1 Commands executed

The audit executed the following commands:

1. `git status --short --branch && git log -1 --oneline --decorate --no-abbrev-commit && git rev-parse --short HEAD`
   - Result: repo is on `main`, current HEAD is `271c461`, working tree clean.
2. `npm test -- --run`
   - Result: passed.
   - Observed output: `42 passed (42)` and `195 passed (195)`.
3. `npm run build`
   - Result: passed.
4. `npm run lint`
   - Result: failed.
   - Observed output: `prettier/prettier` errors with CRLF/line-ending failures across the repository.

### 6.2 Security behavior coverage in tests

| Behavior | Test file | Result | Evidence | Confidence |
| --- | --- | --- | --- | --- |
| Missing token → 401 | [src/integrations/supabase/auth-boundary.test.ts](src/integrations/supabase/auth-boundary.test.ts#L27-L31) | Covered, passed in suite | `rejects an anonymous request with 401` | VERIFIED |
| Invalid token → 401 | [src/integrations/supabase/auth-boundary.test.ts](src/integrations/supabase/auth-boundary.test.ts#L32-L39) | Covered, passed in suite | `rejects an invalid token with 401` | VERIFIED |
| Valid user authenticates | [src/integrations/supabase/auth-boundary.test.ts](src/integrations/supabase/auth-boundary.test.ts#L50-L58) | Covered, passed in suite | `derives the actor from verified claims for a valid token` | VERIFIED |
| Authenticated user without permission → 403 | [src/integrations/supabase/auth-boundary.test.ts](src/integrations/supabase/auth-boundary.test.ts#L60-L67), [src/lib/authorization.test.ts](src/lib/authorization.test.ts#L41-L120) | Covered, passed in suite | `returns 403 for an authenticated actor denied by authorization` and related authorization tests | VERIFIED |
| Cross-organization access denied | [src/lib/authorization.test.ts](src/lib/authorization.test.ts#L67-L120) | Covered, passed in suite | `allows an active organization member only in their assigned organization` | VERIFIED |
| Missing auth config fails closed | Not directly tested in repository | Not fully covered | Auth boundary code fails closed, but no explicit test asserts the missing-config path | PARTIAL |
| Forged client role cannot elevate privileges | [src/lib/authorization.test.ts](src/lib/authorization.test.ts#L80-L120) | Covered in policy logic | `does not accept a client-selected organization in place of trusted membership` | VERIFIED |

### 6.3 Important limitation

Passing unit tests validate the implemented policy logic under mock conditions. They do not prove live production authorization or DB-backed tenant isolation. This report treats the tests as necessary but not sufficient evidence for release readiness.

## 7. Critical and high-risk gaps

### Critical gaps

1. `authorizationService` is not connected to a real authorization source.
   - Evidence: [src/lib/authorization.server.ts](src/lib/authorization.server.ts#L417-L442)
   - Risk: no real organization membership or permission enforcement exists in app operations.

2. No real server-side entry points were discovered that call the authorization service on protected data access.
   - Risk: access is enforced in UI logic and mock logic, not at the server boundary.

3. The app uses client-side role state from `localStorage` as a UX control.
   - Evidence: [src/lib/role-context.tsx](src/lib/role-context.tsx#L1-L35)
   - Risk: this is not an authorization control and must not be trusted as one.

4. No production database and RLS model is visible in the repo.
   - Evidence: [src/integrations/supabase/types.ts](src/integrations/supabase/types.ts#L1-L36) defines no tables; [supabase/config.toml](supabase/config.toml#L1-L1) is only project config.
   - Risk: tenant isolation and data integrity cannot be verified.

### High-risk gaps

1. The auth boundary is only registered as a function middleware and not verified against all real server functions.
2. The lint step fails due to formatting issues, which complicates reliable CI and release quality control.
3. The project still relies on fixtures and mock data for access-sensitive behavior, rather than real persisted server authorization.

## 8. Prioritized remediation plan

### P0: Required before production release

1. Wire a trusted server-side authorization source to real membership, role, and tenant data.
2. Enforce authorization on every protected server-side operation.
3. Remove or disable any path that relies on client-side role or org values as access control.
4. Define and enforce tenant isolation using a database-backed model with row-level controls.
5. Keep all child-related workflows disabled until guardian verification and consent controls are validated.

### P1: Required for safe initial release

1. Normalize repo formatting so `npm run lint` is stable and CI is reliable.
2. Add release pipeline gates for lint, build, and critical tests.
3. Add monitoring, error tracking, and rollback procedures.
4. Validate the auth and authorization flows in a real environment with synthetic adult-only data.

### P2: Follow-up improvements

1. Extend policy tests to cover missing configuration and server-side enforcement integration.
2. Add DB-backed integration tests for multi-tenant isolation.
3. Add secure document and media access controls once the backend model exists.

## 9. Recommended next task only

### Next task: AUTH-01B — Wire a real authorization source and gate the first critical server route

- Objective: Replace the unconfigured authorization source with a real, server-trusted membership source and enforce authorization on the first protected server-side resource.
- Likely affected files: [src/lib/authorization.server.ts](src/lib/authorization.server.ts), [src/integrations/supabase/auth-boundary.ts](src/integrations/supabase/auth-boundary.ts), [src/start.ts](src/start.ts), and the first route/handler that exposes organization-scoped data.
- Acceptance criteria:
  - the service uses a trusted server-side source rather than mock or UI state,
  - unauthorized requests return 403,
  - missing configuration fails closed,
  - tenant-scoped requests are checked against trusted membership data,
  - tests cover the enforced path.
- This is an implementation task, not an audit-only task.
- Must not be changed in this task: no UI redesign, no broad refactor, no DB migration changes, no child-related workflow changes, no secret or env mutation.

## 10. Summary of inspected scope, commands executed, and limitations

### Inspected scope

- Authentication boundary and middleware registration: [src/start.ts](src/start.ts), [src/integrations/supabase/auth-boundary.ts](src/integrations/supabase/auth-boundary.ts), [src/integrations/supabase/client.ts](src/integrations/supabase/client.ts), [src/integrations/supabase/client.server.ts](src/integrations/supabase/client.server.ts)
- Authorization service and policy engine: [src/lib/authorization.server.ts](src/lib/authorization.server.ts)
- Client-side role trust and UI context: [src/lib/role-context.tsx](src/lib/role-context.tsx)
- Relevant tests: [src/integrations/supabase/auth-boundary.test.ts](src/integrations/supabase/auth-boundary.test.ts), [src/lib/authorization.test.ts](src/lib/authorization.test.ts)
- Route-level access patterns: [src/routes/players.$playerId.tsx](src/routes/players.$playerId.tsx)

### Commands executed

- `git status --short --branch && git log -1 --oneline --decorate --no-abbrev-commit && git rev-parse --short HEAD`
- `npm test -- --run`
- `npm run build`
- `npm run lint`

### Limitations

- This task was read-only and did not modify repository state.
- No production services, DB, or Supabase project configuration were accessed or changed.
- The repository contains prototype auth and authorization logic, but not a verified production-enforced authorization deployment.
- Any production security claim beyond the implemented unit-tested logic would be unsupported by the repository evidence.
