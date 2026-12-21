import {
  isValidFirstName,
  isValidFullLastName,
  normalizeNameText
} from "./account-settings";

export const IDENTITY_VERIFICATION_STORAGE_KEY = "nativ-demo-identity-verifications";

export const GOVERNMENT_ID_TYPES = [
  { value: "passport", label: "Passport" },
  { value: "drivers-license", label: "Driver's license" },
  { value: "national-id", label: "National ID card" },
  { value: "other", label: "Other government ID" }
] as const;

export type GovernmentIdType = (typeof GOVERNMENT_ID_TYPES)[number]["value"];

export const GOVERNMENT_ID_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp"
] as const;

export const MAX_GOVERNMENT_ID_IMAGE_BYTES = 12 * 1024 * 1024;
export const MIN_GOVERNMENT_ID_IMAGE_LONG_EDGE = 640;
export const MIN_GOVERNMENT_ID_IMAGE_SHORT_EDGE = 400;

export const GOVERNMENT_ID_HASH_ALGORITHM = "PBKDF2-HMAC-SHA-256";
export const GOVERNMENT_ID_HASH_ITERATIONS = 210_000;
export const GOVERNMENT_ID_HASH_SALT_BYTES = 16;
export const GOVERNMENT_ID_HASH_BYTES = 32;

export type GovernmentIdHash = {
  algorithm: typeof GOVERNMENT_ID_HASH_ALGORITHM;
  iterations: number;
  salt: string;
  digest: string;
};

export type IdentityVerificationRecord = {
  accountId: string;
  status: "verified";
  method: "government-id";
  idType: GovernmentIdType;
  legalFirstName: string;
  legalLastName: string;
  idHash: GovernmentIdHash;
  verifiedAt: string;
};

export type IdentityVerificationMap = Record<string, IdentityVerificationRecord>;

export type IdentityVerificationDraft = {
  hasPhoto: boolean;
  idType: GovernmentIdType | "";
  idNumber: string;
  legalFirstName: string;
  legalLastName: string;
  confirmed: boolean;
};

export type IdentityVerificationField =
  | "photo"
  | "idType"
  | "idNumber"
  | "legalFirstName"
  | "legalLastName"
  | "confirmed";

export type IdentityVerificationErrors = Partial<
  Record<IdentityVerificationField, string>
>;

export type VerificationStorage = Pick<Storage, "getItem" | "setItem">;

const ACCOUNT_ID_PATTERN = /^[A-Za-z0-9_-]{1,80}$/;
const RESERVED_ACCOUNT_IDS = new Set(["__proto__"]);
const HEX_PATTERN = /^[0-9a-f]+$/;
const ID_NUMBER_PATTERN = /^[A-Z0-9]{4,40}$/;
const IMAGE_FILE_NAME_PATTERN = /\.(jpe?g|png|webp)$/i;

function getBrowserStorage(): VerificationStorage | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function bytesToHex(bytes: Uint8Array) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(hex: string) {
  const bytes = new Uint8Array(hex.length / 2);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16);
  }
  return bytes;
}

function timingSafeEqual(left: Uint8Array, right: Uint8Array) {
  if (left.length !== right.length) {
    return false;
  }

  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left[index] ^ right[index];
  }
  return difference === 0;
}

function getSubtleCrypto() {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error(
      "Verification needs secure browser cryptography, which is not available here."
    );
  }
  return subtle;
}

async function deriveGovernmentIdDigest(
  normalizedIdNumber: string,
  salt: Uint8Array,
  iterations: number
) {
  const subtle = getSubtleCrypto();
  const saltBytes = new Uint8Array(salt.byteLength);
  saltBytes.set(salt);
  const keyMaterial = await subtle.importKey(
    "raw",
    new TextEncoder().encode(normalizedIdNumber),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: saltBytes,
      iterations
    },
    keyMaterial,
    GOVERNMENT_ID_HASH_BYTES * 8
  );
  return new Uint8Array(bits);
}

function isValidAccountId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    ACCOUNT_ID_PATTERN.test(value) &&
    !RESERVED_ACCOUNT_IDS.has(value)
  );
}

export function isGovernmentIdType(value: unknown): value is GovernmentIdType {
  return GOVERNMENT_ID_TYPES.some((type) => type.value === value);
}

export function getGovernmentIdTypeLabel(value: GovernmentIdType) {
  return GOVERNMENT_ID_TYPES.find((type) => type.value === value)?.label ?? "Government ID";
}

/** Spaces, hyphens, and case do not change the stored hash. */
export function normalizeGovernmentIdNumber(value: string) {
  return value.normalize("NFKC").replace(/[\s-]+/g, "").toUpperCase();
}

export function getGovernmentIdNumberError(value: string) {
  const normalized = normalizeGovernmentIdNumber(value);
  if (!normalized) {
    return "Enter your government ID number.";
  }
  if (!ID_NUMBER_PATTERN.test(normalized)) {
    return "Use 4 to 40 letters and numbers. Spaces and hyphens are ignored.";
  }
  return null;
}

export function getGovernmentIdImageFileError(file: {
  name: string;
  type: string;
  size: number;
}) {
  const type = file.type.toLowerCase();
  const allowedType = (GOVERNMENT_ID_IMAGE_TYPES as readonly string[]).includes(type);
  const allowedByName = !type && IMAGE_FILE_NAME_PATTERN.test(file.name);
  if (!allowedType && !allowedByName) {
    return "Choose a JPG, PNG, or WebP photo of your government ID.";
  }
  if (file.size <= 0) {
    return "That photo is empty. Choose another file.";
  }
  if (file.size > MAX_GOVERNMENT_ID_IMAGE_BYTES) {
    return `That photo is larger than ${MAX_GOVERNMENT_ID_IMAGE_BYTES / (1024 * 1024)} MB. Choose a smaller photo.`;
  }
  return null;
}

/** Rejects photos too small to show the details on an ID clearly. */
export function getGovernmentIdImageSizeError(width: number, height: number) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return "That photo could not be read. Choose a clear JPG, PNG, or WebP photo.";
  }

  const longEdge = Math.max(width, height);
  const shortEdge = Math.min(width, height);
  if (
    longEdge < MIN_GOVERNMENT_ID_IMAGE_LONG_EDGE ||
    shortEdge < MIN_GOVERNMENT_ID_IMAGE_SHORT_EDGE
  ) {
    return `That photo is too small to read clearly. Use at least ${MIN_GOVERNMENT_ID_IMAGE_LONG_EDGE} × ${MIN_GOVERNMENT_ID_IMAGE_SHORT_EDGE} pixels.`;
  }

  return null;
}

export function validateIdentityVerificationDraft(
  draft: IdentityVerificationDraft
): IdentityVerificationErrors {
  const errors: IdentityVerificationErrors = {};

  if (!draft.hasPhoto) {
    errors.photo = "Add a clear photo of your government ID.";
  }

  if (!draft.idType) {
    errors.idType = "Choose the type of government ID.";
  } else if (!isGovernmentIdType(draft.idType)) {
    errors.idType = "Choose a valid type of government ID.";
  }

  const idNumberError = getGovernmentIdNumberError(draft.idNumber);
  if (idNumberError) {
    errors.idNumber = idNumberError;
  }

  if (!normalizeNameText(draft.legalFirstName)) {
    errors.legalFirstName = "Enter your first name as it appears on your ID.";
  } else if (!isValidFirstName(draft.legalFirstName)) {
    errors.legalFirstName = "Use a first name with letters, hyphens, or apostrophes only.";
  }

  if (!normalizeNameText(draft.legalLastName)) {
    errors.legalLastName = "Enter your last name as it appears on your ID.";
  } else if (!isValidFullLastName(draft.legalLastName)) {
    errors.legalLastName = "Enter your full last name with at least two letters.";
  }

  if (!draft.confirmed) {
    errors.confirmed = "Confirm that the photo is clear and belongs to you.";
  }

  return errors;
}

/**
 * Creates a one-way PBKDF2 hash of the ID number with a random salt. The raw ID
 * number cannot be recovered from the stored salt and digest.
 */
export async function hashGovernmentIdNumber(
  idNumber: string,
  saltHex?: string
): Promise<GovernmentIdHash> {
  const normalized = normalizeGovernmentIdNumber(idNumber);
  if (!normalized) {
    throw new Error("Enter your government ID number.");
  }

  let salt: Uint8Array;
  if (saltHex === undefined) {
    const cryptoApi = globalThis.crypto;
    if (!cryptoApi?.getRandomValues) {
      throw new Error(
        "Verification needs secure browser cryptography, which is not available here."
      );
    }
    salt = cryptoApi.getRandomValues(new Uint8Array(GOVERNMENT_ID_HASH_SALT_BYTES));
  } else {
    if (
      saltHex.length !== GOVERNMENT_ID_HASH_SALT_BYTES * 2 ||
      !HEX_PATTERN.test(saltHex)
    ) {
      throw new Error("The stored ID hash salt is not valid.");
    }
    salt = hexToBytes(saltHex);
  }

  const iterations = GOVERNMENT_ID_HASH_ITERATIONS;
  const digest = await deriveGovernmentIdDigest(normalized, salt, iterations);

  return {
    algorithm: GOVERNMENT_ID_HASH_ALGORITHM,
    iterations,
    salt: bytesToHex(salt),
    digest: bytesToHex(digest)
  };
}

export function isGovernmentIdHash(value: unknown): value is GovernmentIdHash {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }

  const record = value as Record<string, unknown>;
  return (
    record.algorithm === GOVERNMENT_ID_HASH_ALGORITHM &&
    record.iterations === GOVERNMENT_ID_HASH_ITERATIONS &&
    typeof record.salt === "string" &&
    record.salt.length === GOVERNMENT_ID_HASH_SALT_BYTES * 2 &&
    HEX_PATTERN.test(record.salt) &&
    typeof record.digest === "string" &&
    record.digest.length === GOVERNMENT_ID_HASH_BYTES * 2 &&
    HEX_PATTERN.test(record.digest)
  );
}

export async function matchesGovernmentIdHash(
  idNumber: string,
  idHash: GovernmentIdHash
): Promise<boolean> {
  if (!isGovernmentIdHash(idHash)) {
    return false;
  }

  const normalized = normalizeGovernmentIdNumber(idNumber);
  if (!normalized) {
    return false;
  }

  try {
    const derived = await deriveGovernmentIdDigest(
      normalized,
      hexToBytes(idHash.salt),
      idHash.iterations
    );
    return timingSafeEqual(derived, hexToBytes(idHash.digest));
  } catch {
    return false;
  }
}

export type CreateIdentityVerificationRecordInput = {
  accountId: string;
  idType: GovernmentIdType;
  idNumber: string;
  legalFirstName: string;
  legalLastName: string;
  verifiedAt?: string;
};

export type VerifyIdentityResult =
  | { ok: true; record: IdentityVerificationRecord }
  | { ok: false; reason: "duplicate" | "save-failed" };

export async function createIdentityVerificationRecord(
  input: CreateIdentityVerificationRecordInput
): Promise<IdentityVerificationRecord> {
  if (!isValidAccountId(input.accountId)) {
    throw new Error("The account could not be verified.");
  }
  if (!isGovernmentIdType(input.idType)) {
    throw new Error("Choose the type of government ID.");
  }

  const idNumberError = getGovernmentIdNumberError(input.idNumber);
  if (idNumberError) {
    throw new Error(idNumberError);
  }

  const legalFirstName = normalizeNameText(input.legalFirstName);
  const legalLastName = normalizeNameText(input.legalLastName);
  if (!isValidFirstName(legalFirstName) || !isValidFullLastName(legalLastName)) {
    throw new Error("Enter the legal first and last name shown on your ID.");
  }

  const parsedDate = input.verifiedAt ? new Date(input.verifiedAt) : new Date();
  const verifiedAt = Number.isFinite(parsedDate.getTime())
    ? parsedDate.toISOString()
    : new Date().toISOString();

  return {
    accountId: input.accountId,
    status: "verified",
    method: "government-id",
    idType: input.idType,
    legalFirstName,
    legalLastName,
    idHash: await hashGovernmentIdNumber(input.idNumber),
    verifiedAt
  };
}

function isIdentityVerificationRecord(value: unknown): value is IdentityVerificationRecord {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }

  const record = value as Record<string, unknown>;
  return (
    isValidAccountId(record.accountId) &&
    record.status === "verified" &&
    record.method === "government-id" &&
    isGovernmentIdType(record.idType) &&
    typeof record.legalFirstName === "string" &&
    isValidFirstName(record.legalFirstName) &&
    typeof record.legalLastName === "string" &&
    isValidFullLastName(record.legalLastName) &&
    isGovernmentIdHash(record.idHash) &&
    typeof record.verifiedAt === "string" &&
    Number.isFinite(Date.parse(record.verifiedAt))
  );
}

export function parseIdentityVerificationMap(raw: string | null): IdentityVerificationMap {
  if (!raw) {
    return {};
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }

    const map: IdentityVerificationMap = {};
    for (const value of Object.values(parsed)) {
      if (isIdentityVerificationRecord(value)) {
        map[value.accountId] = {
          ...value,
          legalFirstName: normalizeNameText(value.legalFirstName),
          legalLastName: normalizeNameText(value.legalLastName)
        };
      }
    }
    return map;
  } catch {
    return {};
  }
}

export function serializeIdentityVerificationMap(map: IdentityVerificationMap) {
  return JSON.stringify(map);
}

export function readIdentityVerificationMap(
  storage: VerificationStorage | null = getBrowserStorage()
): IdentityVerificationMap {
  if (!storage) {
    return {};
  }

  try {
    return parseIdentityVerificationMap(storage.getItem(IDENTITY_VERIFICATION_STORAGE_KEY));
  } catch {
    return {};
  }
}

export function readIdentityVerificationRecord(
  accountId: string,
  storage: VerificationStorage | null = getBrowserStorage()
): IdentityVerificationRecord | null {
  if (!accountId) {
    return null;
  }
  return readIdentityVerificationMap(storage)[accountId] ?? null;
}

export function writeIdentityVerificationRecord(
  record: IdentityVerificationRecord,
  storage: VerificationStorage | null = getBrowserStorage(),
  existingMap?: IdentityVerificationMap
): boolean {
  if (!storage || !isIdentityVerificationRecord(record)) {
    return false;
  }

  try {
    const current = existingMap ?? readIdentityVerificationMap(storage);
    storage.setItem(
      IDENTITY_VERIFICATION_STORAGE_KEY,
      serializeIdentityVerificationMap({
        ...current,
        [record.accountId]: record
      })
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * Checks an ID number against saved hashes. Each record has its own salt, so
 * one account's hash cannot be looked up without its stored salt.
 */
export async function findGovernmentIdMatch(
  idNumber: string,
  records: IdentityVerificationMap,
  excludeAccountId?: string
): Promise<IdentityVerificationRecord | null> {
  const normalized = normalizeGovernmentIdNumber(idNumber);
  if (!normalized) {
    return null;
  }

  for (const record of Object.values(records)) {
    if (record.accountId === excludeAccountId) {
      continue;
    }
    if (await matchesGovernmentIdHash(normalized, record.idHash)) {
      return record;
    }
  }

  return null;
}

/**
 * Runs the full verification step: rejects an ID number already linked to
 * another account, hashes and saves the new record, then checks again for a
 * record saved while hashing (for example from another tab).
 */
export async function verifyIdentity(
  input: CreateIdentityVerificationRecordInput,
  storage: VerificationStorage | null = getBrowserStorage()
): Promise<VerifyIdentityResult> {
  if (!storage) {
    return { ok: false, reason: "save-failed" };
  }

  const existing = readIdentityVerificationMap(storage);
  const duplicate = await findGovernmentIdMatch(input.idNumber, existing, input.accountId);
  if (duplicate) {
    return { ok: false, reason: "duplicate" };
  }

  const record = await createIdentityVerificationRecord(input);

  // Read again after the slow hash so a record saved meanwhile is not overwritten.
  const latest = readIdentityVerificationMap(storage);
  const lateDuplicate = await findGovernmentIdMatch(input.idNumber, latest, input.accountId);
  if (lateDuplicate) {
    return { ok: false, reason: "duplicate" };
  }

  if (!writeIdentityVerificationRecord(record, storage, latest)) {
    return { ok: false, reason: "save-failed" };
  }

  return { ok: true, record };
}
