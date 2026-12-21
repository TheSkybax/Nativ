import {
  isValidFirstName,
  isValidFullLastName,
  normalizeNameText
} from "./account-settings";

export const IDENTITY_VERIFICATION_STORAGE_KEY = "nativ-demo-identity-verifications";
export const IDENTITY_PAYMENT_STORAGE_KEY = "nativ-demo-identity-payments";

export const IDENTITY_VERIFICATION_FEE_CENTS = 300;
export const IDENTITY_VERIFICATION_CURRENCY = "USD";
export const IDENTITY_VERIFICATION_PURPOSE = "identity-verification";
export const IDENTITY_ONE_STRIKE_POLICY_VERSION = "one-strike-v1";

export const IDENTITY_VERIFICATION_FEE_DISCLOSURE =
  "We charge a one-time $3 fee strictly to cover third-party identity verification costs and prevent spam. We never profit from or store your ID.";

export const IDENTITY_ONE_STRIKE_RULE_COPY =
  "Verification permanently locks your profile to your legal name. If your account is banned for violating the Terms, the $3 fee is non-refundable and your identity cannot be used to verify a new account.";

export const IDENTITY_ONE_STRIKE_CHECKBOX_COPY =
  "I understand the One-Strike rule: verification permanently locks my profile to my legal name. If my account is banned for violating the Terms, the $3 fee is non-refundable and my identity cannot be used to verify a new account.";

/**
 * Proof that the user accepted the One-Strike rule before paying. A real
 * payment provider would issue this after a successful charge; the app never
 * receives or stores card details.
 */
export type IdentityVerificationPayment = {
  accountId: string;
  paymentId: string;
  amountCents: typeof IDENTITY_VERIFICATION_FEE_CENTS;
  currency: typeof IDENTITY_VERIFICATION_CURRENCY;
  purpose: typeof IDENTITY_VERIFICATION_PURPOSE;
  paidAt: string;
  oneStrikePolicyVersion: typeof IDENTITY_ONE_STRIKE_POLICY_VERSION;
  oneStrikeAcceptedAt: string;
};

/**
 * The only identity data Nativ keeps after a check: the vendor-verified legal
 * name, the vendor's non-reversible deduplication fingerprint, and the payment
 * receipt. Raw ID numbers, photos, and selfies never pass through this app.
 */
export type IdentityVerificationRecord = {
  accountId: string;
  status: "verified";
  method: "vendor-kyc";
  vendor: string;
  verifiedName: string;
  dedupFingerprint: string;
  payment: IdentityVerificationPayment;
  verifiedAt: string;
};

export type IdentityVerificationMap = Record<string, IdentityVerificationRecord>;
export type IdentityPaymentMap = Record<string, IdentityVerificationPayment>;

export type VendorKycVerifiedResult = {
  sessionId: string;
  status: "verified";
  /** The legal name returned by the identity vendor. */
  verified_name: string;
  /** The vendor's one-way duplicate-detection token. */
  dedup_fingerprint: string;
  verified_at: string;
};

export type VendorKycResult =
  | VendorKycVerifiedResult
  | { sessionId: string; status: "failed" | "cancelled"; reason?: string };

export type VerificationStorage = Pick<Storage, "getItem" | "setItem">;

const ACCOUNT_ID_PATTERN = /^[A-Za-z0-9_-]{1,80}$/;
const RESERVED_ACCOUNT_IDS = new Set(["__proto__"]);
const VENDOR_ID_PATTERN = /^[a-z0-9][a-z0-9-]{1,39}$/;
const PAYMENT_ID_PATTERN = /^[A-Za-z0-9_-]{8,100}$/;
const SESSION_ID_PATTERN = /^[A-Za-z0-9_-]{8,100}$/;
const VENDOR_FINGERPRINT_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{23,199}$/;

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

function normalizeTimestamp(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) {
    return null;
  }

  const time = Date.parse(value);
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function isValidIdentityAccountId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    ACCOUNT_ID_PATTERN.test(value) &&
    !RESERVED_ACCOUNT_IDS.has(value)
  );
}

export function normalizeVerifiedName(value: string) {
  return normalizeNameText(value.normalize("NFKC"));
}

/**
 * The app shows verified people as a first name plus a full last name (or a
 * last initial). Returns null when the vendor name cannot follow that rule.
 */
export function splitVerifiedName(value: string) {
  if (typeof value !== "string") {
    return null;
  }

  const normalized = normalizeVerifiedName(value);
  const [firstName = "", ...remaining] = normalized.split(" ");
  const lastName = remaining.join(" ");
  if (!isValidFirstName(firstName) || !isValidFullLastName(lastName)) {
    return null;
  }

  return { firstName, lastName };
}

export function isValidVerifiedName(value: unknown): value is string {
  return typeof value === "string" && splitVerifiedName(value) !== null;
}

export function isVendorDedupFingerprint(value: unknown): value is string {
  return typeof value === "string" && VENDOR_FINGERPRINT_PATTERN.test(value);
}

export function formatIdentityVerificationFee(
  payment: Pick<IdentityVerificationPayment, "amountCents" | "currency"> = {
    amountCents: IDENTITY_VERIFICATION_FEE_CENTS,
    currency: IDENTITY_VERIFICATION_CURRENCY
  }
) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: payment.currency
  }).format(payment.amountCents / 100);
}

export type CreateIdentityPaymentInput = {
  accountId: string;
  paymentId: string;
  oneStrikeAccepted: boolean;
  paidAt?: string;
  oneStrikeAcceptedAt?: string;
};

export function createIdentityPaymentReceipt({
  accountId,
  paymentId,
  oneStrikeAccepted,
  paidAt,
  oneStrikeAcceptedAt
}: CreateIdentityPaymentInput): IdentityVerificationPayment {
  if (!isValidIdentityAccountId(accountId)) {
    throw new Error("The payment could not be linked to this account.");
  }
  if (!oneStrikeAccepted) {
    throw new Error("Confirm the One-Strike rule before checkout.");
  }
  if (!PAYMENT_ID_PATTERN.test(paymentId)) {
    throw new Error("The payment reference is not valid.");
  }

  const normalizedPaidAt = normalizeTimestamp(paidAt ?? new Date().toISOString());
  if (!normalizedPaidAt) {
    throw new Error("The payment time is not valid.");
  }
  const normalizedAcceptedAt = normalizeTimestamp(oneStrikeAcceptedAt ?? normalizedPaidAt);
  if (!normalizedAcceptedAt) {
    throw new Error("The One-Strike acceptance time is not valid.");
  }

  return {
    accountId,
    paymentId,
    amountCents: IDENTITY_VERIFICATION_FEE_CENTS,
    currency: IDENTITY_VERIFICATION_CURRENCY,
    purpose: IDENTITY_VERIFICATION_PURPOSE,
    paidAt: normalizedPaidAt,
    oneStrikePolicyVersion: IDENTITY_ONE_STRIKE_POLICY_VERSION,
    oneStrikeAcceptedAt: normalizedAcceptedAt
  };
}

export function isIdentityPaymentReceipt(
  value: unknown,
  expectedAccountId?: string
): value is IdentityVerificationPayment {
  if (!isPlainObject(value)) {
    return false;
  }

  return (
    isValidIdentityAccountId(value.accountId) &&
    (expectedAccountId === undefined || value.accountId === expectedAccountId) &&
    typeof value.paymentId === "string" &&
    PAYMENT_ID_PATTERN.test(value.paymentId) &&
    value.amountCents === IDENTITY_VERIFICATION_FEE_CENTS &&
    value.currency === IDENTITY_VERIFICATION_CURRENCY &&
    value.purpose === IDENTITY_VERIFICATION_PURPOSE &&
    normalizeTimestamp(value.paidAt) === value.paidAt &&
    value.oneStrikePolicyVersion === IDENTITY_ONE_STRIKE_POLICY_VERSION &&
    normalizeTimestamp(value.oneStrikeAcceptedAt) === value.oneStrikeAcceptedAt
  );
}

export function isVendorVerifiedResult(value: unknown): value is VendorKycVerifiedResult {
  if (!isPlainObject(value)) {
    return false;
  }

  return (
    typeof value.sessionId === "string" &&
    SESSION_ID_PATTERN.test(value.sessionId) &&
    value.status === "verified" &&
    isValidVerifiedName(value.verified_name) &&
    isVendorDedupFingerprint(value.dedup_fingerprint) &&
    normalizeTimestamp(value.verified_at) !== null
  );
}

export type CreateIdentityVerificationRecordInput = {
  accountId: string;
  payment: IdentityVerificationPayment;
  vendorResult: VendorKycVerifiedResult;
  vendor: string;
};

export function createIdentityVerificationRecord({
  accountId,
  payment,
  vendorResult,
  vendor
}: CreateIdentityVerificationRecordInput): IdentityVerificationRecord {
  if (!isValidIdentityAccountId(accountId)) {
    throw new Error("The account could not be verified.");
  }
  if (!isIdentityPaymentReceipt(payment, accountId)) {
    throw new Error("A completed $3 payment is required before identity verification.");
  }
  if (!VENDOR_ID_PATTERN.test(vendor)) {
    throw new Error("The verification partner is not valid.");
  }
  if (!isVendorVerifiedResult(vendorResult)) {
    throw new Error("The verification partner did not return a valid verified result.");
  }

  return {
    accountId,
    status: "verified",
    method: "vendor-kyc",
    vendor,
    verifiedName: normalizeVerifiedName(vendorResult.verified_name),
    dedupFingerprint: vendorResult.dedup_fingerprint,
    payment: { ...payment },
    verifiedAt: normalizeTimestamp(vendorResult.verified_at) ?? new Date().toISOString()
  };
}

export function isIdentityVerificationRecord(
  value: unknown
): value is IdentityVerificationRecord {
  if (!isPlainObject(value)) {
    return false;
  }

  return (
    isValidIdentityAccountId(value.accountId) &&
    value.status === "verified" &&
    value.method === "vendor-kyc" &&
    typeof value.vendor === "string" &&
    VENDOR_ID_PATTERN.test(value.vendor) &&
    isValidVerifiedName(value.verifiedName) &&
    isVendorDedupFingerprint(value.dedupFingerprint) &&
    isIdentityPaymentReceipt(value.payment, value.accountId) &&
    normalizeTimestamp(value.verifiedAt) !== null
  );
}

export function parseIdentityVerificationMap(raw: string | null): IdentityVerificationMap {
  if (!raw) {
    return {};
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed)) {
      return {};
    }

    const map: IdentityVerificationMap = {};
    for (const value of Object.values(parsed)) {
      if (isIdentityVerificationRecord(value)) {
        map[value.accountId] = {
          ...value,
          vendor: value.vendor,
          verifiedName: normalizeVerifiedName(value.verifiedName),
          payment: { ...value.payment }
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

/**
 * Rewrites browser storage once at startup when it still holds records from
 * the earlier free ID-photo prototype or malformed values. Returns false when
 * storage is unavailable.
 */
export function cleanupLegacyIdentityVerificationRecords(
  storage: VerificationStorage | null = getBrowserStorage()
): boolean {
  if (!storage) {
    return false;
  }

  try {
    const raw = storage.getItem(IDENTITY_VERIFICATION_STORAGE_KEY);
    if (!raw) {
      return true;
    }

    const map = parseIdentityVerificationMap(raw);
    let shouldRewrite = false;
    try {
      const parsed: unknown = JSON.parse(raw);
      shouldRewrite =
        !isPlainObject(parsed) ||
        Object.keys(parsed).length !== Object.keys(map).length;
    } catch {
      shouldRewrite = true;
    }

    if (shouldRewrite) {
      storage.setItem(
        IDENTITY_VERIFICATION_STORAGE_KEY,
        serializeIdentityVerificationMap(map)
      );
    }
    return true;
  } catch {
    return false;
  }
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

export function parseIdentityPaymentMap(raw: string | null): IdentityPaymentMap {
  if (!raw) {
    return {};
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed)) {
      return {};
    }

    const map: IdentityPaymentMap = {};
    for (const value of Object.values(parsed)) {
      if (isIdentityPaymentReceipt(value)) {
        map[value.accountId] = { ...value };
      }
    }
    return map;
  } catch {
    return {};
  }
}

export function readIdentityPaymentMap(
  storage: VerificationStorage | null = getBrowserStorage()
): IdentityPaymentMap {
  if (!storage) {
    return {};
  }

  try {
    return parseIdentityPaymentMap(storage.getItem(IDENTITY_PAYMENT_STORAGE_KEY));
  } catch {
    return {};
  }
}

export function readPendingIdentityPayment(
  accountId: string,
  storage: VerificationStorage | null = getBrowserStorage()
): IdentityVerificationPayment | null {
  if (!isValidIdentityAccountId(accountId)) {
    return null;
  }
  return readIdentityPaymentMap(storage)[accountId] ?? null;
}

export function writePendingIdentityPayment(
  payment: IdentityVerificationPayment,
  storage: VerificationStorage | null = getBrowserStorage(),
  existingMap?: IdentityPaymentMap
): boolean {
  if (!storage || !isIdentityPaymentReceipt(payment)) {
    return false;
  }

  try {
    const current = existingMap ?? readIdentityPaymentMap(storage);
    storage.setItem(
      IDENTITY_PAYMENT_STORAGE_KEY,
      JSON.stringify({
        ...current,
        [payment.accountId]: payment
      })
    );
    return true;
  } catch {
    return false;
  }
}

export function clearPendingIdentityPayment(
  accountId: string,
  storage: VerificationStorage | null = getBrowserStorage()
): boolean {
  if (!storage || !isValidIdentityAccountId(accountId)) {
    return false;
  }

  try {
    const current = readIdentityPaymentMap(storage);
    if (!(accountId in current)) {
      return true;
    }
    const next = { ...current };
    delete next[accountId];
    storage.setItem(IDENTITY_PAYMENT_STORAGE_KEY, JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}

export function findDedupFingerprintMatch(
  dedupFingerprint: string,
  records: IdentityVerificationMap,
  excludeAccountId?: string
): IdentityVerificationRecord | null {
  if (!isVendorDedupFingerprint(dedupFingerprint)) {
    return null;
  }

  const wanted = dedupFingerprint.toLowerCase();
  for (const record of Object.values(records)) {
    if (record.accountId === excludeAccountId) {
      continue;
    }
    if (record.dedupFingerprint.toLowerCase() === wanted) {
      return record;
    }
  }

  return null;
}

export type VerifyIdentityInput = {
  accountId: string;
  payment: IdentityVerificationPayment | null | undefined;
  vendorResult: VendorKycResult | null | undefined;
  vendor: string;
};

export type VerifyIdentityResult =
  | { ok: true; record: IdentityVerificationRecord }
  | {
      ok: false;
      reason:
        | "payment-required"
        | "not-verified"
        | "invalid-result"
        | "already-verified"
        | "duplicate"
        | "save-failed";
    };

/**
 * Saves a verified result only after a paid One-Strike checkout and a verified
 * vendor result. The vendor supplies both `verified_name` and the one-way
 * `dedup_fingerprint`; Nativ never handles the underlying ID or photo.
 */
export async function verifyIdentity(
  input: VerifyIdentityInput,
  storage: VerificationStorage | null = getBrowserStorage()
): Promise<VerifyIdentityResult> {
  if (
    !isValidIdentityAccountId(input.accountId) ||
    !isIdentityPaymentReceipt(input.payment, input.accountId)
  ) {
    return { ok: false, reason: "payment-required" };
  }

  if (!input.vendorResult) {
    return { ok: false, reason: "not-verified" };
  }
  if (input.vendorResult.status !== "verified") {
    return { ok: false, reason: "not-verified" };
  }
  if (
    !isVendorVerifiedResult(input.vendorResult) ||
    !VENDOR_ID_PATTERN.test(input.vendor)
  ) {
    return { ok: false, reason: "invalid-result" };
  }

  if (!storage) {
    return { ok: false, reason: "save-failed" };
  }

  const existing = readIdentityVerificationMap(storage);
  if (existing[input.accountId]) {
    return { ok: false, reason: "already-verified" };
  }
  if (findDedupFingerprintMatch(input.vendorResult.dedup_fingerprint, existing)) {
    return { ok: false, reason: "duplicate" };
  }

  const record = createIdentityVerificationRecord({
    accountId: input.accountId,
    payment: input.payment,
    vendorResult: input.vendorResult,
    vendor: input.vendor
  });

  // Read again before saving so a record saved meanwhile is not overwritten.
  const latest = readIdentityVerificationMap(storage);
  if (latest[input.accountId]) {
    return { ok: false, reason: "already-verified" };
  }
  if (findDedupFingerprintMatch(input.vendorResult.dedup_fingerprint, latest)) {
    return { ok: false, reason: "duplicate" };
  }
  if (!writeIdentityVerificationRecord(record, storage, latest)) {
    return { ok: false, reason: "save-failed" };
  }

  // The payment is now part of the verified record, so it is no longer pending.
  clearPendingIdentityPayment(input.accountId, storage);
  return { ok: true, record };
}
