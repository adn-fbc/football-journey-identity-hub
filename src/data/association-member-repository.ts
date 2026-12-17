import { supabase } from "@/integrations/supabase/client";

export type AssociationMemberStatus =
  | "pending"
  | "active"
  | "suspended"
  | "expired"
  | "revoked"
  | "rejected";

export interface AssociationMemberRow {
  id: string;
  memberNumber: string;
  primaryRole: string;
  membershipStatus: AssociationMemberStatus;
  validFrom: string | null;
  validUntil: string | null;
  organizationId: string | null;
  organizationName: string | null;
  fullName: string | null;
  footballId: string | null;
  ktaStatus: "active" | "suspended" | "expired" | "revoked" | null;
}

interface RpcMemberRow {
  id: string;
  member_number: string;
  primary_role: string;
  membership_status: AssociationMemberStatus;
  valid_from: string | null;
  valid_until: string | null;
  organization_id: string | null;
  organization_name: string | null;
  full_name: string | null;
  football_id: string | null;
  kta_status: "active" | "suspended" | "expired" | "revoked" | null;
}

export interface AssociationMemberDetail extends AssociationMemberRow {
  ktaValidUntil: string | null;
  verificationCode: string | null;
}

interface RpcMemberDetailRow extends RpcMemberRow {
  kta_valid_until: string | null;
  verification_code: string | null;
}

export async function listAssociationMembers(options?: {
  search?: string;
  status?: AssociationMemberStatus;
  limit?: number;
}): Promise<AssociationMemberRow[]> {
  const result = (await supabase.rpc("list_association_members" as never, {
    _search: options?.search?.trim() || null,
    _status_filter: options?.status || null,
    _limit: options?.limit ?? 100,
  } as never)) as unknown as {
    data: RpcMemberRow[] | null;
    error: { message: string } | null;
  };

  if (result.error) throw new Error("Directory member tidak dapat dimuat.");

  return (result.data ?? []).map((row) => ({
    id: row.id,
    memberNumber: row.member_number,
    primaryRole: row.primary_role,
    membershipStatus: row.membership_status,
    validFrom: row.valid_from,
    validUntil: row.valid_until,
    organizationId: row.organization_id,
    organizationName: row.organization_name,
    fullName: row.full_name,
    footballId: row.football_id,
    ktaStatus: row.kta_status,
  }));
}

export type AssociationMemberDecision =
  | "approved"
  | "rejected"
  | "suspended"
  | "revoked"
  | "reactivated";

export async function decideAssociationMember(
  memberId: string,
  decision: AssociationMemberDecision,
  note?: string,
): Promise<string> {
  const result = (await supabase.rpc("decide_association_member" as never, {
    _member_id: memberId,
    _decision: decision,
    _review_note: note || null,
  } as never)) as unknown as {
    data: string | null;
    error: { message: string } | null;
  };

  if (result.error) throw new Error("Keputusan keanggotaan gagal disimpan.");
  if (!result.data) throw new Error("Keputusan keanggotaan tidak dikembalikan.");
  return result.data;
}

export async function getAssociationMemberDetail(memberId: string): Promise<AssociationMemberDetail | null> {
  const result = (await supabase.rpc("get_association_member_detail" as never, {
    _member_id: memberId,
  } as never)) as unknown as {
    data: RpcMemberDetailRow[] | null;
    error: { message: string } | null;
  };

  if (result.error) throw new Error("Data member tidak dapat dimuat.");
  const row = result.data?.[0];
  if (!row) return null;

  return {
    id: row.id,
    memberNumber: row.member_number,
    primaryRole: row.primary_role,
    membershipStatus: row.membership_status,
    validFrom: row.valid_from,
    validUntil: row.valid_until,
    organizationId: row.organization_id,
    organizationName: row.organization_name,
    fullName: row.full_name,
    footballId: row.football_id,
    ktaStatus: row.kta_status,
    ktaValidUntil: row.kta_valid_until,
    verificationCode: row.verification_code,
  };
}
