import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Session } from "@supabase/supabase-js";
import { DEFAULT_ROLE, ROLES, type RoleId } from "@/config/roles";
import { hydrateReferenceData, resetReferenceData } from "@/data/repository";
import { supabase } from "@/integrations/supabase/client";

interface RoleContextValue {
  role: RoleId;
  availableRoles: RoleId[];
  authenticated: boolean;
  email?: string | undefined;
  profile?: { fullName: string; avatarUrl?: string | null | undefined } | undefined;
  roleLoadError: boolean;
  ready: boolean;
  setRole: (role: RoleId) => void;
  refreshAccess: () => Promise<void>;
}

const RoleContext = createContext<RoleContextValue | null>(null);
const STORAGE_KEY = "fid.activeRole";
const PREVIEW_ROLES = ROLES.map((role) => role.id);

function isRoleId(value: string): value is RoleId {
  return ROLES.some((role) => role.id === value);
}

function readSavedRole(): RoleId | undefined {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved && isRoleId(saved) ? saved : undefined;
  } catch {
    return undefined;
  }
}

function saveRole(role: RoleId) {
  try {
    window.localStorage.setItem(STORAGE_KEY, role);
  } catch {
    return;
  }
}

export function RoleProvider({ children }: { children: ReactNode }) {
  const syncSessionRef = useRef<
    ((session: Session | null, forceHydration?: boolean) => Promise<void>) | undefined
  >(undefined);
  const [role, setRoleState] = useState<RoleId>(DEFAULT_ROLE);
  const [availableRoles, setAvailableRoles] = useState<RoleId[]>(PREVIEW_ROLES);
  const [authenticated, setAuthenticated] = useState(false);
  const [email, setEmail] = useState<string>();
  const [profile, setProfile] = useState<RoleContextValue["profile"]>();
  const [roleLoadError, setRoleLoadError] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    let generation = 0;
    let activeUserId: string | undefined;

    const syncSession = async (session: Session | null, forceHydration = false) => {
      const requestGeneration = ++generation;
      if (!session) {
        if (activeUserId) resetReferenceData();
        activeUserId = undefined;
        setAuthenticated(false);
        setAvailableRoles(PREVIEW_ROLES);
        setEmail(undefined);
        setProfile(undefined);
        setRoleLoadError(false);
        setRoleState(readSavedRole() ?? DEFAULT_ROLE);
        setReady(true);
        return;
      }

      const shouldHydrate = forceHydration || activeUserId !== session.user.id;
      if (shouldHydrate) {
        resetReferenceData();
        activeUserId = session.user.id;
      }

      setAuthenticated(true);
      setAvailableRoles([]);
      setEmail(session.user.email ?? undefined);
      setProfile(undefined);
      setRoleLoadError(false);
      setReady(false);

      try {
        const [roleResult, profileResult] = await Promise.all([
          supabase.from("user_roles").select("role").eq("user_id", session.user.id),
          supabase
            .from("profiles")
            .select("full_name, avatar_url")
            .eq("id", session.user.id)
            .maybeSingle(),
        ]);
        if (!active || requestGeneration !== generation) return;

        const assignedRoles = roleResult.error
          ? []
          : [...new Set(roleResult.data.map(({ role: assignedRole }) => assignedRole))].filter(
              isRoleId,
            );
        setRoleLoadError(Boolean(roleResult.error));
        setAvailableRoles(assignedRoles);
        if (!profileResult.error && profileResult.data) {
          setProfile({
            fullName: profileResult.data.full_name,
            avatarUrl: profileResult.data.avatar_url,
          });
        }

        const savedRole = readSavedRole();
        const nextRole =
          assignedRoles.length === 1
            ? assignedRoles[0]!
            : savedRole && assignedRoles.includes(savedRole)
              ? savedRole
              : (assignedRoles[0] ?? DEFAULT_ROLE);
        setRoleState(nextRole);
        if (roleResult.error === null && assignedRoles.length > 0 && shouldHydrate) {
          await hydrateReferenceData();
        }
        if (!active || requestGeneration !== generation) return;
        setReady(true);
      } catch {
        if (!active || requestGeneration !== generation) return;
        setAvailableRoles([]);
        setRoleLoadError(true);
        setRoleState(DEFAULT_ROLE);
        setReady(true);
      }
    };
    syncSessionRef.current = syncSession;

    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      queueMicrotask(() => void syncSession(session));
    });

    void supabase.auth
      .getSession()
      .then(({ data: sessionData }) => syncSession(sessionData.session))
      .catch(() => syncSession(null));

    return () => {
      active = false;
      generation++;
      syncSessionRef.current = undefined;
      data.subscription.unsubscribe();
    };
  }, []);

  const refreshAccess = useCallback(async () => {
    const { data: sessionData, error } = await supabase.auth.getSession();
    if (error) throw error;
    await syncSessionRef.current?.(sessionData.session, true);
  }, []);

  const setRole = useCallback(
    (next: RoleId) => {
      if (authenticated && !availableRoles.includes(next)) return;
      setRoleState(next);
      saveRole(next);
      setReady(true);
    },
    [authenticated, availableRoles],
  );

  return (
    <RoleContext.Provider
      value={{
        role,
        availableRoles,
        authenticated,
        email,
        profile,
        roleLoadError,
        ready,
        setRole,
        refreshAccess,
      }}
    >
      {children}
    </RoleContext.Provider>
  );
}

export function useRole() {
  const ctx = useContext(RoleContext);
  if (!ctx) throw new Error("useRole must be used inside <RoleProvider>");
  return ctx;
}
