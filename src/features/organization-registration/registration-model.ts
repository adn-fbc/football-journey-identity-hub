export type OrganizationKind = "SSB" | "Academy" | "Club";
export type OrganizationLegalForm = "legal_entity" | "community";
export type RegistrationDocumentKind =
  "legal_registration" | "organization_authority" | "board_resolution" | "operational_evidence";
export type RegistrationSubmissionMode = "self" | "association_assisted";

export interface OrganizationBoardMemberInput {
  fullName: string;
  position: string;
  termStart: number;
  termEnd: number;
}

export interface RegistrationDocumentRequirement {
  kind: RegistrationDocumentKind;
  label: string;
}

const LEGAL_ENTITY_DOCUMENTS: RegistrationDocumentRequirement[] = [
  { kind: "legal_registration", label: "Bukti pendaftaran/legalitas organisasi" },
  { kind: "organization_authority", label: "Surat mandat atau surat tugas pemohon" },
];

const COMMUNITY_DOCUMENTS: RegistrationDocumentRequirement[] = [
  { kind: "organization_authority", label: "Surat mandat atau surat tugas pemohon" },
  { kind: "board_resolution", label: "Keputusan atau berita acara kepengurusan" },
  { kind: "operational_evidence", label: "Bukti kegiatan atau lokasi latihan" },
];

export function getRegistrationDocumentRequirements(
  legalForm: OrganizationLegalForm,
): RegistrationDocumentRequirement[] {
  return legalForm === "legal_entity" ? LEGAL_ENTITY_DOCUMENTS : COMMUNITY_DOCUMENTS;
}

export function normalizeOrganizationMatchValue(value: string): string {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase("id-ID")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

export function createOrganizationDuplicateKey(input: {
  name: string;
  city: string;
  province: string;
}): string {
  return [input.name, input.city, input.province].map(normalizeOrganizationMatchValue).join("|");
}

export function validateBoardMembers(
  members: OrganizationBoardMemberInput[],
  currentYear: number,
): string | undefined {
  if (members.length < 1) return "Masukkan minimal satu pengurus organisasi.";
  if (members.length > 30) return "Maksimal 30 pengurus dapat dicantumkan.";
  const positions = new Set<string>();
  for (const member of members) {
    if (member.fullName.trim().length < 2 || member.fullName.trim().length > 120) {
      return "Nama pengurus harus terdiri dari 2 sampai 120 karakter.";
    }
    if (member.position.trim().length < 2 || member.position.trim().length > 80) {
      return "Jabatan pengurus harus terdiri dari 2 sampai 80 karakter.";
    }
    if (
      !Number.isInteger(member.termStart) ||
      !Number.isInteger(member.termEnd) ||
      member.termStart < 1900 ||
      member.termEnd < member.termStart ||
      member.termEnd > currentYear + 10
    ) {
      return "Masa jabatan pengurus tidak valid.";
    }
    positions.add(normalizeOrganizationMatchValue(member.position));
  }
  if (positions.size !== members.length)
    return "Setiap pengurus harus memiliki jabatan yang berbeda.";
  return undefined;
}
