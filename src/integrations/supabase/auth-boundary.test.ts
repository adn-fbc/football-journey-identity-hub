import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { assertAuthorized, authenticateRequest, type ClaimsVerifier } from "./auth-boundary";

function request(headers?: HeadersInit, body?: string) {
  const init: RequestInit = { method: "POST" };
  if (headers !== undefined) init.headers = headers;
  if (body !== undefined) init.body = body;
  return new Request("https://app.example.test/_serverFn/test", {
    ...init,
  });
}

async function responseFrom(action: Promise<unknown>): Promise<Response> {
  const error = await action.then(
    () => undefined,
    (caught: unknown) => caught,
  );
  expect(error).toBeInstanceOf(Response);
  return error as Response;
}

function claimsVerifier(sub: string): ClaimsVerifier {
  return vi.fn(async () => ({ data: { claims: { sub } }, error: null }));
}

describe("Supabase server authentication boundary", () => {
  it("rejects an anonymous request with 401", async () => {
    const response = await responseFrom(authenticateRequest(request(), claimsVerifier("user-1")));
    expect(response.status).toBe(401);
  });

  it("rejects an invalid token with 401", async () => {
    const verify = vi.fn(async () => ({
      data: null,
      error: { name: "AuthInvalidJwtError", code: "invalid_jwt", status: 400 },
    }));
    const response = await responseFrom(
      authenticateRequest(request({ authorization: "Bearer invalid-token" }), verify),
    );
    expect(response.status).toBe(401);
  });

  it("rejects an expired token with 401", async () => {
    const verify = vi.fn(async () => ({
      data: null,
      error: {
        name: "AuthInvalidJwtError",
        code: "invalid_jwt",
        status: 400,
        message: "JWT expired",
      },
    }));
    const response = await responseFrom(
      authenticateRequest(request({ authorization: "Bearer expired-token" }), verify),
    );
    expect(response.status).toBe(401);
  });

  it("returns 503 and logs only safe metadata when Supabase Auth is unavailable", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const verify = vi.fn(async () => ({
      data: null,
      error: {
        name: "AuthApiError",
        code: "service_unavailable",
        status: 503,
        message: "Bearer token must not appear in logs",
      },
    }));

    const response = await responseFrom(
      authenticateRequest(request({ authorization: "Bearer sensitive-token" }), verify),
    );

    expect(response.status).toBe(503);
    expect(log).toHaveBeenCalledWith("[SupabaseAuth] Claims verification unavailable", {
      source: "auth_response",
      errorType: "object",
      name: "AuthApiError",
      code: "service_unavailable",
      status: 503,
    });
    expect(JSON.stringify(log.mock.calls)).not.toContain("sensitive-token");
    expect(JSON.stringify(log.mock.calls)).not.toContain("Bearer token must not appear");
    log.mockRestore();
  });

  it("derives the actor from verified claims for a valid token", async () => {
    const actor = await authenticateRequest(
      request({ authorization: "Bearer valid-token" }),
      claimsVerifier("verified-user-7"),
    );
    expect(actor.userId).toBe("verified-user-7");
  });

  it("ignores a client-supplied actor identity", async () => {
    const actor = await authenticateRequest(
      request(
        { authorization: "Bearer valid-token", "x-actor-id": "spoofed-user" },
        JSON.stringify({ actorId: "spoofed-user" }),
      ),
      claimsVerifier("verified-user-7"),
    );
    expect(actor.userId).toBe("verified-user-7");
  });

  it("returns 403 for an authenticated actor denied by authorization", async () => {
    const actor = { userId: "verified-user-7" };
    const policy = vi.fn(() => false);
    const response = await responseFrom(assertAuthorized(actor, policy));
    expect(policy).toHaveBeenCalledWith(actor);
    expect(response.status).toBe(403);
  });

  it("keeps the service-role client outside the authentication boundary source", () => {
    const boundarySource = readFileSync(
      resolve(process.cwd(), "src/integrations/supabase/auth-boundary.ts"),
      "utf8",
    );
    const startSource = readFileSync(resolve(process.cwd(), "src/start.ts"), "utf8");
    expect(boundarySource).not.toMatch(/client\.server|supabaseAdmin|SUPABASE_SERVICE_ROLE_KEY/);
    expect(startSource).not.toMatch(/client\.server|supabaseAdmin|SUPABASE_SERVICE_ROLE_KEY/);
    expect(startSource).toMatch(/functionMiddleware:\s*\[supabaseAuthBoundary\]/);
  });
});
