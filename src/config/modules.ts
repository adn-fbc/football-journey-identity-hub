/**
 * Module registry — the single source of truth for navigation.
 * The sidebar, mobile bottom bar, "More" sheet and global search all read from here.
 * To prototype a future module: set `status` to "preview" and point `path` at its route.
 * To ship a future module: flip `status` to "live", set `path` to its route, and list its roles.
 */
import {
  LayoutDashboard,
  Fingerprint,
  Users,
  Building2,
  Shield,
  Trophy,
  Swords,
  CalendarDays,
  Bell,
  Settings,
  Baby,
  Dumbbell,
  ClipboardCheck,
  TrendingUp,
  Wallet,
  Megaphone,
  Flag,
  Telescope,
  Sparkles,
  BarChart3,
  Landmark,
  Globe2,
  Bot,
  type LucideIcon,
} from "lucide-react";
import type { RoleId } from "./roles";

/** "preview" = interactive prototype with mock data; still listed under Coming soon and keeps its blueprint. */
export type ModuleStatus = "live" | "preview" | "soon";
export type ModuleGroup = "core" | "manage" | "personal" | "future";

export interface AppModule {
  id: string;
  title: string;
  description: string;
  icon: LucideIcon;
  path: string;
  group: ModuleGroup;
  status: ModuleStatus;
  roles: RoleId[];
  /** Appears in the mobile bottom bar for these roles (max 4 per role). */
  mobileFor?: RoleId[] | undefined;
}

const ALL: RoleId[] = [
  "player",
  "parent",
  "coach",
  "org_admin",
  "competition_organizer",
  "referee",
  "scout",
];

export const MODULES: AppModule[] = [
  {
    id: "overview",
    title: "Overview",
    description: "Your role-aware home",
    icon: LayoutDashboard,
    path: "/",
    group: "core",
    status: "live",
    roles: [...ALL, "association"],
    mobileFor: [...ALL, "association"],
  },
  {
    id: "children",
    title: "My Children",
    description: "Guardian view of your children",
    icon: Baby,
    path: "/children",
    group: "personal",
    status: "live",
    roles: ["parent"],
    mobileFor: ["parent"],
  },
  {
    id: "football-id",
    title: "Football ID",
    description: "Persistent football identity",
    icon: Fingerprint,
    path: "/football-id",
    group: "core",
    status: "live",
    roles: ALL,
    mobileFor: ["player"],
  },
  {
    id: "players",
    title: "Players",
    description: "Members & relationships",
    icon: Users,
    path: "/players",
    group: "manage",
    status: "live",
    roles: ["org_admin", "coach"],
    mobileFor: ["org_admin"],
  },
  {
    id: "members",
    title: "Members",
    description: "Member directory",
    icon: Users,
    path: "/members",
    group: "manage",
    status: "live",
    roles: ["association"],
    mobileFor: ["association"],
  },
  {
    id: "organizations",
    title: "Organizations",
    description: "SSB, academies & clubs",
    icon: Building2,
    path: "/organizations",
    group: "manage",
    status: "live",
    roles: ["org_admin", "competition_organizer", "parent"],
  },
  {
    id: "teams",
    title: "Teams",
    description: "Squads & rosters",
    icon: Shield,
    path: "/teams",
    group: "manage",
    status: "live",
    roles: ["org_admin", "coach", "player"],
    mobileFor: ["coach"],
  },
  {
    id: "competitions",
    title: "Competitions",
    description: "Tournaments & leagues",
    icon: Trophy,
    path: "/competitions",
    group: "manage",
    status: "live",
    roles: ALL,
    mobileFor: ["competition_organizer"],
  },
  {
    id: "matches",
    title: "Matches",
    description: "Fixtures & results",
    icon: Swords,
    path: "/matches",
    group: "core",
    status: "live",
    roles: ALL,
    mobileFor: ["player", "competition_organizer", "referee", "scout"],
  },
  {
    id: "schedule",
    title: "Schedule",
    description: "Training, matches & events",
    icon: CalendarDays,
    path: "/schedule",
    group: "core",
    status: "live",
    roles: ALL,
    mobileFor: ["parent", "coach", "player", "org_admin"],
  },
  {
    id: "notifications",
    title: "Notifications",
    description: "Updates & requests",
    icon: Bell,
    path: "/notifications",
    group: "core",
    status: "live",
    roles: [...ALL, "association"],
  },
  {
    id: "settings",
    title: "Settings",
    description: "Account, roles & privacy",
    icon: Settings,
    path: "/settings",
    group: "core",
    status: "live",
    roles: [...ALL, "association"],
  },

  // ---- Future modules (architecture prepared, UI placeholder only) ----
  {
    id: "training",
    title: "Training",
    description: "Session plans & drills",
    icon: Dumbbell,
    path: "/training",
    group: "future",
    status: "live",
    roles: ["coach", "org_admin"],
  },
  {
    id: "attendance",
    title: "Attendance",
    description: "Check-ins & attendance rates",
    icon: ClipboardCheck,
    path: "/attendance",
    group: "future",
    status: "live",
    roles: ["coach", "org_admin", "parent", "player"],
  },
  {
    id: "development",
    title: "Player Development",
    description: "Skills, goals & progress",
    icon: TrendingUp,
    path: "/development",
    group: "future",
    status: "live",
    roles: ["coach", "parent", "player", "org_admin"],
  },
  {
    id: "finance",
    title: "Finance & Payments",
    description: "Fees, invoices & payouts",
    icon: Wallet,
    path: "/finance",
    group: "future",
    status: "live",
    roles: ["org_admin", "parent"],
  },
  {
    id: "coach",
    title: "Coach Platform",
    description: "Licences & coaching career",
    icon: Megaphone,
    path: "/coach",
    group: "future",
    status: "preview",
    roles: ["coach"],
  },
  {
    id: "referee",
    title: "Referee Platform",
    description: "Assignments & match reports",
    icon: Flag,
    path: "/referee",
    group: "future",
    status: "preview",
    roles: ["referee", "competition_organizer"],
  },
  {
    id: "scouting",
    title: "Scouting",
    description: "Consent-based talent discovery",
    icon: Telescope,
    path: "/scouting",
    group: "future",
    status: "preview",
    roles: ["scout", "org_admin", "parent"],
  },
  {
    id: "opportunities",
    title: "Opportunities",
    description: "Trials, camps & scholarships",
    icon: Sparkles,
    path: "/opportunities",
    group: "future",
    status: "preview",
    roles: ["player", "parent", "org_admin"],
  },
  {
    id: "analytics",
    title: "Analytics",
    description: "Insights across your data",
    icon: BarChart3,
    path: "/analytics",
    group: "future",
    status: "preview",
    roles: ["org_admin", "competition_organizer"],
  },
  {
    id: "association",
    title: "Association",
    description: "Regional governance",
    icon: Landmark,
    path: "/association",
    group: "future",
    status: "preview",
    roles: ["org_admin", "competition_organizer", "association"],
  },
  {
    id: "federation",
    title: "Federation",
    description: "National registry & licensing",
    icon: Globe2,
    path: "/federation",
    group: "future",
    status: "preview",
    roles: [...ALL, "association"],
  },
  {
    id: "ai",
    title: "AI Assistant",
    description: "Ask anything about your football data",
    icon: Bot,
    path: "/assistant",
    group: "future",
    status: "preview",
    roles: [...ALL, "association"],
  },
];

export const GROUP_LABELS: Record<ModuleGroup, string> = {
  core: "Platform",
  personal: "Family",
  manage: "Manage",
  future: "Coming soon",
};

export const modulesForRole = (role: RoleId) =>
  MODULES.filter(
    (module) =>
      module.roles.includes(role) && !(role === "association" && module.id === "overview"),
  );
export const mobileModulesForRole = (role: RoleId) => {
  const modules = MODULES.filter((module) => module.mobileFor?.includes(role));
  if (role !== "association") return modules.slice(0, 4);

  const associationWorkspace = MODULES.find((module) => module.id === "association");
  const otherModules = modules.filter((module) => module.id !== "overview");
  return [...(associationWorkspace ? [associationWorkspace] : []), ...otherModules].slice(0, 4);
};
export const getModule = (id: string) => MODULES.find((m) => m.id === id);
