import { createClient } from "@supabase/supabase-js";
import { createMiddleware } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { supabase } from "./client";
import type { Database } from "./types";

export type VerifiedClaims = { sub?: unknown };

export interface AuthenticatedActor {
  userId: string;
}

interface ClaimsVerificationResult {
  data: { claims: VerifiedClaims } | null;
  error: unknown | null;
}

export type ClaimsVerifier = (token: string) => Promise<ClaimsVerificationResult>;

function unauthorized(): never {
  throw new Response("Unauthorized", {
    status: 401,
    headers: {
      "Cache-Control": "no-store",
      "WWW-Authenticate": "Bearer",
    },
  });
}

function serviceUnavailable(): never {
  throw new Response("Authentication service unavailable", {
    status: 503,
    headers: { "Cache-Control": "no-store" },
  });
}

function logClaimsVerificationFailure(source: string, error: unknown) {
  const details =
    typeof error === "object" && error !== null
      ? (error as { code?: unknown; name?: unknown; status?: unknown })
      : undefined;
  console.error("[SupabaseAuth] Claims verification unavailable", {
    source,
    errorType: error instanceof Error ? error.name : typeof error,
    ...(typeof details?.name === "string" ? { name: details.name } : {}),
    ...(typeof details?.code === "string" ? { code: details.code } : {}),
    ...(typeof details?.status === "number" ? { status: details.status } : {}),
  });
}

function isInvalidTokenError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const details = error as { code?: unknown; name?: unknown; status?: unknown };
  return (
    details.code === "invalid_jwt" ||
    details.name === "AuthInvalidJwtError" ||
    details.status === 401
  );
}

function bearerToken(request: Request): string {
  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) return unauthorized();

  const token = authorization.slice("Bearer ".length).trim();
  if (!token || /\s/.test(token)) return unauthorized();
  return token;
}

export async function authenticateRequest(
  request: Request,
  verifyClaims: ClaimsVerifier,
): Promise<AuthenticatedActor> {
  const token = bearerToken(request);
  let result: ClaimsVerificationResult;

  try {
    result = await verifyClaims(token);
  } catch (error) {
    if (error instanceof Response) throw error;
    logClaimsVerificationFailure("thrown_error", error);
    return serviceUnavailable();
  }

  if (result.error) {
    if (isInvalidTokenError(result.error)) return unauthorized();
    logClaimsVerificationFailure("auth_response", result.error);
    return serviceUnavailable();
  }

  const claims = result.data?.claims;
  if (!claims || typeof claims.sub !== "string" || !claims.sub) return unauthorized();

  return { userId: claims.sub };
}

async function verifySupabaseClaims(token: string): Promise<ClaimsVerificationResult> {
  const supabaseUrl = process.env["SUPABASE_URL"];
  const publishableKey = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!supabaseUrl || !publishableKey) {
    throw new Response("Authentication is not configured", {
      status: 500,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const client = createClient<Database>(supabaseUrl, publishableKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: {
      storage: undefined,
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  return client.auth.getClaims(token);
}

export async function assertAuthorized(
  actor: AuthenticatedActor,
  isAllowed: (actor: AuthenticatedActor) => boolean | Promise<boolean>,
): Promise<void> {
  if (!(await isAllowed(actor))) {
    throw new Response("Forbidden", {
      status: 403,
      headers: { "Cache-Control": "no-store" },
    });
  }
}

export const supabaseAuthBoundary = createMiddleware({ type: "function" })
  .client(async ({ next }) => {
    const { data, error } = await supabase.auth.getSession();
    const accessToken = error ? undefined : data.session?.access_token;
    return next(accessToken ? { headers: { Authorization: `Bearer ${accessToken}` } } : undefined);
  })
  .server(async ({ next, serverFnMeta }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const sourceFile = serverFnMeta.filename.replaceAll("\\", "/");
    const isIdentityStatusFunction =
      serverFnMeta.name === "getPlayerIdentityStatusServerFn" &&
      sourceFile.endsWith("src/features/identity/identity.server.ts");
    const request = getRequest();
    const actor =
      isIdentityStatusFunction && !request.headers.get("authorization")
        ? undefined
        : await authenticateRequest(request, verifySupabaseClaims);
    return next({ context: { auth: actor } });
  });
