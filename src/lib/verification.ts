import { storageDelete, storageGet, storageSet } from "./secureStorage";

function keyFor(email: string) {
  // Storage keys may only use letters, numbers, ".", "-", and "_".
  const safe = email.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "_");
  return `swift.identity.v1.${safe}`;
}

export type IdentityProof = {
  verified: true;
  email: string;
  fullName: string;
  idNumber: string;
  idCapturedAt: number;
  faceCapturedAt: number;
  verifiedAt: number;
};

function maskId(idNumber: string) {
  const digits = idNumber.replace(/\D/g, "");
  if (digits.length < 4) return "••••";
  return `${"•".repeat(Math.max(0, digits.length - 4))}${digits.slice(-4)}`;
}

export function isValidSaId(value: string) {
  const digits = value.replace(/\D/g, "");
  if (digits.length !== 13) return false;
  const month = Number(digits.slice(2, 4));
  const day = Number(digits.slice(4, 6));
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  let evenSum = 0;
  let oddSum = 0;
  let evenDigits = "";
  for (let index = 0; index < 12; index += 1) {
    const digit = Number(digits[index]);
    if (index % 2 === 0) oddSum += digit;
    else evenDigits += String(digit);
  }
  const doubled = String(Number(evenDigits) * 2);
  for (const char of doubled) evenSum += Number(char);
  const check = (10 - ((oddSum + evenSum) % 10)) % 10;
  return check === Number(digits[12]);
}

export function formatIdInput(value: string) {
  return value.replace(/\D/g, "").slice(0, 13);
}

export function displayMaskedId(idNumber: string) {
  return maskId(idNumber);
}

export async function loadIdentity(email: string): Promise<IdentityProof | null> {
  try {
    const raw = await storageGet(keyFor(email));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as IdentityProof;
    if (!parsed?.verified || typeof parsed.idNumber !== "string" || typeof parsed.fullName !== "string") return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function saveIdentity(proof: IdentityProof) {
  await storageSet(keyFor(proof.email), JSON.stringify(proof));
}

export async function clearIdentity(email: string) {
  await storageDelete(keyFor(email));
}
