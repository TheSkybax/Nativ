import {
  createIdentityPaymentReceipt,
  isIdentityPaymentReceipt,
  isValidVerifiedName,
  normalizeVerifiedName,
  type IdentityVerificationPayment,
  type VendorKycVerifiedResult
} from "./identity-verification";

/**
 * Demo adapter for the two paid third-party steps. In production, a payment
 * provider creates the receipt after a successful charge, and an identity
 * vendor's hosted modal returns `verified_name` plus its `dedup_fingerprint`.
 * This browser demo simulates both without collecting card, ID, or photo data.
 */
export const IDENTITY_VENDOR_ID = "nativ-demo-kyc";
export const DEMO_VERIFIED_NAME_DEFAULT = "Jordan Lee";
export const DEMO_PAYMENT_DELAY_MS = 650;
export const DEMO_KYC_DELAY_MS = 900;

export type PayIdentityVerificationResult =
  | { ok: true; receipt: IdentityVerificationPayment }
  | { ok: false; reason: "rule-not-accepted" | "payment-failed" };

export type CompleteDemoKycResult =
  | { ok: true; result: VendorKycVerifiedResult }
  | { ok: false; reason: "payment-required" | "invalid-name" | "vendor-failed" };

type DemoVendorOptions = {
  delayMs?: number;
  now?: Date;
  paymentId?: string;
};

function wait(delayMs: number) {
  if (delayMs <= 0) {
    return Promise.resolve();
  }
  return new Promise<void>((resolve) => {
    setTimeout(resolve, delayMs);
  });
}

function bytesToHex(values: Uint8Array) {
  return Array.from(values, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function randomHex(bytes: number) {
  const values = new Uint8Array(bytes);
  globalThis.crypto.getRandomValues(values);
  return bytesToHex(values);
}

/**
 * The demo has no identity document, so the vendor uses the normalized demo
 * name as its sample identity. Real vendors must derive this token from the
 * ID document instead. The same demo identity always returns the same opaque
 * fingerprint so duplicate blocking works across accounts in this browser.
 */
async function deriveDemoDedupFingerprint(verifiedName: string) {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error("The demo partner needs secure browser cryptography.");
  }
  const payload = new TextEncoder().encode(
    `nativ-demo-vendor-dedup-v1\n${verifiedName.toLowerCase()}`
  );
  const digest = await subtle.digest("SHA-256", payload);
  return `fp_demo_${bytesToHex(new Uint8Array(digest))}`;
}

function getNow(options: DemoVendorOptions) {
  const now = options.now ?? new Date();
  return Number.isFinite(now.getTime()) ? now : new Date();
}

export async function payIdentityVerificationFee(
  input: { accountId: string; oneStrikeAccepted: boolean },
  options: DemoVendorOptions = {}
): Promise<PayIdentityVerificationResult> {
  if (!input.oneStrikeAccepted) {
    return { ok: false, reason: "rule-not-accepted" };
  }

  await wait(options.delayMs ?? DEMO_PAYMENT_DELAY_MS);

  try {
    const paidAt = getNow(options).toISOString();
    const receipt = createIdentityPaymentReceipt({
      accountId: input.accountId,
      paymentId: options.paymentId ?? `pay_demo_${randomHex(12).toLowerCase()}`,
      oneStrikeAccepted: true,
      paidAt,
      oneStrikeAcceptedAt: paidAt
    });
    return { ok: true, receipt };
  } catch {
    return { ok: false, reason: "payment-failed" };
  }
}

export async function completeDemoKycCheck(
  input: {
    accountId: string;
    payment: IdentityVerificationPayment | null | undefined;
    verifiedName: string;
  },
  options: DemoVendorOptions = {}
): Promise<CompleteDemoKycResult> {
  // A vendor check can only start for the account that paid for it.
  if (!isIdentityPaymentReceipt(input.payment, input.accountId)) {
    return { ok: false, reason: "payment-required" };
  }
  if (!isValidVerifiedName(input.verifiedName)) {
    return { ok: false, reason: "invalid-name" };
  }

  await wait(options.delayMs ?? DEMO_KYC_DELAY_MS);

  try {
    const verifiedAt = getNow(options).toISOString();
    const verifiedName = normalizeVerifiedName(input.verifiedName);
    return {
      ok: true,
      result: {
        sessionId: `vs_demo_${randomHex(12).toLowerCase()}`,
        status: "verified",
        verified_name: verifiedName,
        dedup_fingerprint: await deriveDemoDedupFingerprint(verifiedName),
        verified_at: verifiedAt
      }
    };
  } catch {
    return { ok: false, reason: "vendor-failed" };
  }
}
