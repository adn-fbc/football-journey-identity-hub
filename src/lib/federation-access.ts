import type { RoleId } from "@/config/roles";

const FEDERATION_MANAGEMENT_ROLES: RoleId[] = ["competition_organizer", "association"];

export function canViewFederation(_role: RoleId) {
  return true;
}

export function canManageFederation(role: RoleId) {
  return FEDERATION_MANAGEMENT_ROLES.includes(role);
}
