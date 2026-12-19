import * as Crypto from "expo-crypto";
import { storageDelete, storageGet, storageSet } from "./secureStorage";

const ACCOUNTS_KEY = "swift.accounts.v1";
const SESSION_KEY = "swift.session.v1";

export type StoredAccount = {
  email: string;
  name: string;
  phone: string;
  passwordHash: string;
  createdAt: number;
};

export type AuthSession = {
  email: string;
  signedInAt: number;
};

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(email));
}

export function isValidPassword(password: string) {
  return password.length >= 6;
}

async function hashPassword(email: string, password: string) {
  return Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `${normalizeEmail(email)}::${password}::swift`,
  );
}

async function readAccounts(): Promise<StoredAccount[]> {
  try {
    const raw = await storageGet(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StoredAccount[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeAccounts(accounts: StoredAccount[]) {
  await storageSet(ACCOUNTS_KEY, JSON.stringify(accounts));
}

export async function loadSession(): Promise<AuthSession | null> {
  try {
    const raw = await storageGet(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed?.email || typeof parsed.email !== "string") return null;
    return { email: normalizeEmail(parsed.email), signedInAt: parsed.signedInAt };
  } catch {
    return null;
  }
}

export async function clearSession() {
  await storageDelete(SESSION_KEY);
}

async function writeSession(email: string) {
  const session: AuthSession = { email: normalizeEmail(email), signedInAt: Date.now() };
  await storageSet(SESSION_KEY, JSON.stringify(session));
  return session;
}

export async function findAccount(email: string) {
  const accounts = await readAccounts();
  return accounts.find((account) => account.email === normalizeEmail(email)) ?? null;
}

export async function signUpAccount(input: {
  name: string;
  phone: string;
  email: string;
  password: string;
}): Promise<{ ok: true; session: AuthSession; account: StoredAccount } | { ok: false; message: string }> {
  const email = normalizeEmail(input.email);
  const name = input.name.trim();
  const phone = input.phone.trim();
  if (name.length < 2) return { ok: false, message: "Enter your full name." };
  if (phone.length < 9) return { ok: false, message: "Enter a valid phone number." };
  if (!isValidEmail(email)) return { ok: false, message: "Enter a valid email address." };
  if (!isValidPassword(input.password)) return { ok: false, message: "Password must be at least 6 characters." };

  const accounts = await readAccounts();
  if (accounts.some((account) => account.email === email)) {
    return { ok: false, message: "An account with that email already exists. Log in instead." };
  }

  const account: StoredAccount = {
    email,
    name,
    phone,
    passwordHash: await hashPassword(email, input.password),
    createdAt: Date.now(),
  };
  await writeAccounts([...accounts, account]);
  const session = await writeSession(email);
  return { ok: true, session, account };
}

export async function signInAccount(input: {
  email: string;
  password: string;
}): Promise<{ ok: true; session: AuthSession; account: StoredAccount } | { ok: false; message: string }> {
  const email = normalizeEmail(input.email);
  if (!isValidEmail(email)) return { ok: false, message: "Enter a valid email address." };
  if (!input.password) return { ok: false, message: "Enter your password." };

  const account = await findAccount(email);
  if (!account) return { ok: false, message: "No account found for that email. Sign up first." };

  const passwordHash = await hashPassword(email, input.password);
  if (passwordHash !== account.passwordHash) {
    return { ok: false, message: "Email or password is incorrect." };
  }

  const session = await writeSession(email);
  return { ok: true, session, account };
}
