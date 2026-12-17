import { createClient } from "@supabase/supabase-js";
import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

export interface PlayerIdentityStatusSnapshot {
  source: "mock" | "supabase";
  player: {
    id: string;
    verificationStatus: string;
    birthYear: number;
  } | null;
  consentGrants: {
    scope: string;
    granted: boolean;
    expiresAt: string | null;
  }[];
}

async function getMockIdentityStatus(playerId: string): Promise<PlayerIdentityStatusSnapshot> {
  if (playerId !== "p-123") {
    return { source: "mock", player: null, consentGrants: [] };
  }
  const { getPlayer, listPlayerConsentGrants } = await import("@/data/repository");
  const player = getPlayer(playerId);
  return {
    source: "mock",
    player: player
      ? {
          id: player.id,
          verificationStatus: player.verification,
          birthYear: player.birthYear,
        }
      : null,
    consentGrants: listPlayerConsentGrants(playerId).flatMap((grant) =>
      grant.scopes.map((scope) => ({
        scope,
        granted: grant.granted,
        expiresAt: grant.expiresAt,
      })),
    ),
  };
}

export const getPlayerIdentityStatusServerFn = createServerFn({ method: "GET" })
  .validator((data: string) => z.string().trim().min(1).parse(data))
  .handler(async ({ data: playerId }): Promise<PlayerIdentityStatusSnapshot> => {
    setResponseHeader("Cache-Control", "private, no-store");
    const authorization = getRequest().headers.get("authorization");
    if (!authorization) return getMockIdentityStatus(playerId);
    if (!authorization.startsWith("Bearer ")) {
      throw new Response("Unauthorized", { status: 401 });
    }

    const token = authorization.slice("Bearer ".length).trim();
    const supabaseUrl = process.env["SUPABASE_URL"];
    const publishableKey = process.env["SUPABASE_PUBLISHABLE_KEY"];
    if (!token || !supabaseUrl || !publishableKey) {
      throw new Response("Identity verification service unavailable", { status: 503 });
    }

    const supabase = createClient<Database>(supabaseUrl, publishableKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: {
        storage: undefined,
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims(token);
    if (claimsError || typeof claimsData?.claims.sub !== "string") {
      throw new Response("Unauthorized", { status: 401 });
    }

    const { data: player, error: playerError } = await supabase
      .from("players")
      .select("id, verification_status, birth_year, date_of_birth")
      .eq("id", playerId)
      .maybeSingle();
    if (playerError) throw new Response("Identity status could not be loaded", { status: 503 });
    if (!player) return { source: "supabase", player: null, consentGrants: [] };

    const { data: grants, error: grantError } = await supabase
      .from("consent_grants")
      .select("scope, granted, expires_at")
      .eq("player_id", playerId);
    if (grantError) throw new Response("Consent status could not be loaded", { status: 503 });

    return {
      source: "supabase",
      player: {
        id: player.id,
        verificationStatus: player.verification_status,
        birthYear: player.birth_year ?? Number.parseInt(player.date_of_birth.slice(0, 4), 10),
      },
      consentGrants: grants.map((grant) => ({
        scope: grant.scope,
        granted: grant.granted,
        expiresAt: grant.expires_at,
      })),
    };
  });

const identityDocumentPathSchema = z
  .string()
  .regex(
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/(birth_certificate|family_card)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|jpg|png)$/i,
  );

export const getIdentityDocumentSignedUrlServerFn = createServerFn({ method: "POST" })
  .validator((data: { storagePath: string }) =>
    z.object({ storagePath: identityDocumentPathSchema }).parse(data),
  )
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const authorization = getRequest().headers.get("authorization");
    if (!authorization?.startsWith("Bearer ")) {
      throw new Response("Unauthorized", { status: 401 });
    }

    const token = authorization.slice("Bearer ".length).trim();
    const supabaseUrl = process.env["SUPABASE_URL"];
    const publishableKey = process.env["SUPABASE_PUBLISHABLE_KEY"];
    if (!token || !supabaseUrl || !publishableKey) {
      throw new Response("Identity verification service unavailable", { status: 503 });
    }

    const supabase = createClient<Database>(supabaseUrl, publishableKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: {
        storage: undefined,
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims(token);
    const actorId = claimsData?.claims.sub;
    if (claimsError || typeof actorId !== "string") {
      throw new Response("Unauthorized", { status: 401 });
    }

    const { data: reviewerRole, error: roleError } = await supabase
      .from("user_roles")
      .select("user_id")
      .eq("user_id", actorId)
      .eq("role", "association")
      .maybeSingle();
    if (roleError) throw new Response("Reviewer access could not be verified", { status: 503 });
    if (!reviewerRole) throw new Response("Forbidden", { status: 403 });

    const { data: signedUrl, error: signingError } = await supabase.storage
      .from("identity-documents")
      .createSignedUrl(data.storagePath, 10 * 60);
    if (signingError || !signedUrl) {
      throw new Response("Document access is not allowed", { status: 403 });
    }

    return { signedUrl: signedUrl.signedUrl, expiresIn: 10 * 60 };
  });
