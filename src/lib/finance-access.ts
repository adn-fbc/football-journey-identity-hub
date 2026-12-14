import type { RoleId } from "@/config/roles";

export function canAccessFinance(role: RoleId) {
  return role === "org_admin" || role === "parent";
}

export function canManageFinance(role: RoleId) {
  return role === "org_admin";
}

export function canViewGuardianFinance(role: RoleId) {
  return role === "parent";
}
