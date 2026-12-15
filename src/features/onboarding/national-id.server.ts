export interface NationalIdKeyMaterial {
  encryptionKey: string;
  fingerprintKey: string;
}

export interface ProtectedNationalId {
  ciphertext: string;
  fingerprint: string;
}

function parseHexKey(value: string, keyName: string): Uint8Array {
  if (!/^[0-9a-f]{64}$/i.test(value)) {
    throw new Error(`${keyName} must contain exactly 64 hexadecimal characters.`);
  }
  return Uint8Array.from(value.match(/.{2}/g)!, (byte) => Number.parseInt(byte, 16));
}

function asArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.slice().buffer as ArrayBuffer;
}

function toHex(bytes: Uint8Array): string {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function normalizeNationalId(value: string): string {
  const normalized = value.trim();
  if (!/^\d{16}$/.test(normalized)) {
    throw new Error("NIK harus terdiri dari 16 angka.");
  }
  return normalized;
}

export function maskNationalId(value: string): string {
  const normalized = normalizeNationalId(value);
  return `${"*".repeat(12)}${normalized.slice(-4)}`;
}

export async function protectNationalId(
  value: string,
  keyMaterial: NationalIdKeyMaterial,
): Promise<ProtectedNationalId> {
  const normalized = normalizeNationalId(value);
  const encryptionKeyBytes = parseHexKey(keyMaterial.encryptionKey, "NIK_ENCRYPTION_KEY");
  const fingerprintKeyBytes = parseHexKey(keyMaterial.fingerprintKey, "NIK_FINGERPRINT_KEY");
  const encryptionKey = await crypto.subtle.importKey(
    "raw",
    asArrayBuffer(encryptionKeyBytes),
    { name: "AES-GCM" },
    false,
    ["encrypt"],
  );
  const fingerprintKey = await crypto.subtle.importKey(
    "raw",
    asArrayBuffer(fingerprintKeyBytes),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plaintext = new TextEncoder().encode(normalized);
  const [encrypted, fingerprint] = await Promise.all([
    crypto.subtle.encrypt(
      { name: "AES-GCM", iv: asArrayBuffer(iv) },
      encryptionKey,
      asArrayBuffer(plaintext),
    ),
    crypto.subtle.sign("HMAC", fingerprintKey, asArrayBuffer(plaintext)),
  ]);

  return {
    ciphertext: `${toHex(iv)}:${toHex(new Uint8Array(encrypted))}`,
    fingerprint: toHex(new Uint8Array(fingerprint)),
  };
}

export function getNationalIdKeyMaterial(
  environment: Record<string, string | undefined> = process.env,
): NationalIdKeyMaterial {
  const encryptionKey = environment["NIK_ENCRYPTION_KEY"];
  const fingerprintKey = environment["NIK_FINGERPRINT_KEY"];
  if (!encryptionKey || !fingerprintKey) {
    throw new Error("NIK encryption is not configured.");
  }
  return { encryptionKey, fingerprintKey };
}
