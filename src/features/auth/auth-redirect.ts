const AUTH_CALLBACK_PATH = "/auth/callback";
export type AuthCallbackMode = "signin" | "recovery";

export function safeAuthReturnTo(candidate: unknown, origin: string): string {
  if (typeof candidate !== "string" || !candidate.startsWith("/") || candidate.startsWith("//")) {
    return "/";
  }

  try {
    const base = new URL(origin);
    const destination = new URL(candidate, base);
    if (
      destination.origin !== base.origin ||
      destination.pathname === AUTH_CALLBACK_PATH ||
      destination.pathname.startsWith(`${AUTH_CALLBACK_PATH}/`)
    ) {
      return "/";
    }
    return `${destination.pathname}${destination.search}${destination.hash}`;
  } catch {
    return "/";
  }
}

export function createAuthCallbackUrl(
  origin: string,
  returnTo: string,
  mode: AuthCallbackMode = "signin",
): string {
  const callback = new URL(AUTH_CALLBACK_PATH, origin);
  callback.searchParams.set("next", safeAuthReturnTo(returnTo, origin));
  if (mode === "recovery") callback.searchParams.set("mode", mode);
  return callback.toString();
}
