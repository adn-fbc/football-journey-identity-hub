import type { RoleId } from "@/config/roles";

export type OnboardingDocumentKind =
  | "ktp"
  | "birth_certificate"
  | "family_card"
  | "education_record"
  | "coach_license"
  | "organization_authority"
  | "competition_authority"
  | "referee_license"
  | "scout_credential";

export interface RequiredDocument {
  kind: OnboardingDocumentKind;
  label: string;
}

export const ROLE_APPLICATION_OPTIONS: { id: RoleId; label: string }[] = [
  { id: "player", label: "Pemain" },
  { id: "parent", label: "Orang tua / wali" },
  { id: "coach", label: "Pelatih" },
  { id: "org_admin", label: "Admin SSB / Club" },
  { id: "competition_organizer", label: "Penyelenggara kompetisi" },
  { id: "referee", label: "Wasit" },
  { id: "scout", label: "Scout" },
];

const ROLE_DOCUMENTS: Partial<Record<RoleId, RequiredDocument>> = {
  coach: { kind: "coach_license", label: "Lisensi atau sertifikat pelatih" },
  org_admin: { kind: "organization_authority", label: "Bukti kewenangan organisasi" },
  competition_organizer: {
    kind: "competition_authority",
    label: "Bukti penunjukan penyelenggara kompetisi",
  },
  referee: { kind: "referee_license", label: "Lisensi wasit" },
  scout: { kind: "scout_credential", label: "Kredensial atau bukti afiliasi scout" },
};

export function getAgeOnDate(dateOfBirth: string, asOf: Date): number | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) return undefined;
  const birthDate = new Date(`${dateOfBirth}T00:00:00.000Z`);
  if (Number.isNaN(birthDate.getTime()) || birthDate > asOf) return undefined;

  let age = asOf.getUTCFullYear() - birthDate.getUTCFullYear();
  const birthdayHasPassed =
    asOf.getUTCMonth() > birthDate.getUTCMonth() ||
    (asOf.getUTCMonth() === birthDate.getUTCMonth() && asOf.getUTCDate() >= birthDate.getUTCDate());
  if (!birthdayHasPassed) age--;
  return age;
}

export function getRequiredDocuments(
  role: RoleId,
  subjectDateOfBirth: string,
  asOf: Date,
  applicantDateOfBirth = subjectDateOfBirth,
  hasLinkedMinor = false,
): RequiredDocument[] {
  const applicantAge = getAgeOnDate(applicantDateOfBirth, asOf);
  const subjectAge = getAgeOnDate(subjectDateOfBirth, asOf);
  const includesMinorPlayer =
    hasLinkedMinor || (role === "player" && subjectAge !== undefined && subjectAge < 18);
  const documents: RequiredDocument[] = [];

  if (applicantAge !== undefined && applicantAge >= 18) {
    documents.push({ kind: "ktp", label: "KTP pemegang akun" });
  }

  if (includesMinorPlayer) {
    documents.push(
      { kind: "birth_certificate", label: "Akta kelahiran pemain" },
      { kind: "family_card", label: "Kartu Keluarga (KK)" },
      { kind: "education_record", label: "Rapor atau ijazah terakhir" },
    );
  } else if (documents.length === 0) {
    documents.push({ kind: "ktp", label: "KTP pemegang akun" });
  }

  const roleDocument = ROLE_DOCUMENTS[role];
  if (roleDocument) documents.push(roleDocument);
  return documents;
}
