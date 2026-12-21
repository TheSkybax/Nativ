import { describe, expect, it } from "vitest";
import {
  DEMO_KYC_DELAY_MS,
  DEMO_PAYMENT_DELAY_MS,
  DEMO_VERIFIED_NAME_DEFAULT,
  completeDemoKycCheck,
  payIdentityVerificationFee
} from "./identity-vendor";
import {
  IDENTITY_ONE_STRIKE_POLICY_VERSION,
  IDENTITY_VERIFICATION_STORAGE_KEY,
  isIdentityPaymentReceipt,
  isVendorDedupFingerprint,
  isVendorVerifiedResult,
  parseIdentityVerificationMap,
  verifyIdentity,
  writePendingIdentityPayment,
  type VerificationStorage
} from "./identity-verification";

function createMemoryStorage() {
  const data = new Map<string, string>();
  const storage: VerificationStorage = {
    getItem(key) {
      return data.get(key) ?? null;
    },
    setItem(key, value) {
      data.set(key, value);
    }
  };
  return { storage, data };
}

describe("demo payment gate", () => {
  it("does not take a payment until the One-Strike rule is accepted", async () => {
    const result = await payIdentityVerificationFee(
      { accountId: "demo-river", oneStrikeAccepted: false },
      { delayMs: 0 }
    );

    expect(result).toEqual({ ok: false, reason: "rule-not-accepted" });
  });

  it("returns a $3 receipt with the rule acceptance time after payment succeeds", async () => {
    const now = new Date("2026-12-21T13:00:00.000Z");
    const result = await payIdentityVerificationFee(
      { accountId: "demo-river", oneStrikeAccepted: true },
      { delayMs: 0, now, paymentId: "pay_demo_checkout1" }
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.receipt).toEqual({
      accountId: "demo-river",
      paymentId: "pay_demo_checkout1",
      amountCents: 300,
      currency: "USD",
      purpose: "identity-verification",
      paidAt: "2026-12-21T13:00:00.000Z",
      oneStrikePolicyVersion: IDENTITY_ONE_STRIKE_POLICY_VERSION,
      oneStrikeAcceptedAt: "2026-12-21T13:00:00.000Z"
    });
    expect(isIdentityPaymentReceipt(result.receipt, "demo-river")).toBe(true);
  });

  it("fails payment for an invalid account without creating a receipt", async () => {
    expect(
      await payIdentityVerificationFee(
        { accountId: "bad id", oneStrikeAccepted: true },
        { delayMs: 0 }
      )
    ).toEqual({ ok: false, reason: "payment-failed" });
  });
});

describe("demo KYC partner modal", () => {
  it("refuses to run a check without a valid paid receipt for the account", async () => {
    const paid = await payIdentityVerificationFee(
      { accountId: "demo-river", oneStrikeAccepted: true },
      { delayMs: 0 }
    );
    expect(paid.ok).toBe(true);
    if (!paid.ok) {
      return;
    }

    expect(
      await completeDemoKycCheck(
        { accountId: "demo-river", payment: null, verifiedName: DEMO_VERIFIED_NAME_DEFAULT },
        { delayMs: 0 }
      )
    ).toEqual({ ok: false, reason: "payment-required" });
    expect(
      await completeDemoKycCheck(
        {
          accountId: "demo-other",
          payment: paid.receipt,
          verifiedName: DEMO_VERIFIED_NAME_DEFAULT
        },
        { delayMs: 0 }
      )
    ).toEqual({ ok: false, reason: "payment-required" });
    expect(
      await completeDemoKycCheck(
        {
          accountId: "demo-river",
          payment: { ...paid.receipt, amountCents: 299 as 300 },
          verifiedName: DEMO_VERIFIED_NAME_DEFAULT
        },
        { delayMs: 0 }
      )
    ).toEqual({ ok: false, reason: "payment-required" });
  });

  it("returns only verified_name and a one-way fingerprint from the vendor", async () => {
    const paid = await payIdentityVerificationFee(
      { accountId: "demo-river", oneStrikeAccepted: true },
      { delayMs: 0 }
    );
    expect(paid.ok).toBe(true);
    if (!paid.ok) {
      return;
    }

    const verifiedAt = new Date("2026-12-21T13:05:00.000Z");
    const result = await completeDemoKycCheck(
      {
        accountId: "demo-river",
        payment: paid.receipt,
        verifiedName: "  River   Stone "
      },
      { delayMs: 0, now: verifiedAt }
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.result.status).toBe("verified");
    expect(result.result.verified_name).toBe("River Stone");
    expect(result.result.verified_at).toBe(verifiedAt.toISOString());
    expect(isVendorDedupFingerprint(result.result.dedup_fingerprint)).toBe(true);
    expect(isVendorVerifiedResult(result.result)).toBe(true);
    expect(Object.keys(result.result).sort()).toEqual(
      ["dedup_fingerprint", "sessionId", "status", "verified_at", "verified_name"].sort()
    );
    expect(JSON.stringify(result.result)).not.toContain("idNumber");
    expect(JSON.stringify(result.result)).not.toContain("photo");
  });

  it("rejects a name the verified-name rules cannot show", async () => {
    const paid = await payIdentityVerificationFee(
      { accountId: "demo-river", oneStrikeAccepted: true },
      { delayMs: 0 }
    );
    expect(paid.ok).toBe(true);
    if (!paid.ok) {
      return;
    }

    expect(
      await completeDemoKycCheck(
        { accountId: "demo-river", payment: paid.receipt, verifiedName: "River" },
        { delayMs: 0 }
      )
    ).toEqual({ ok: false, reason: "invalid-name" });
  });

  it("returns a stable fingerprint for the same demo identity and a new one for another", async () => {
    const paid = await payIdentityVerificationFee(
      { accountId: "demo-river", oneStrikeAccepted: true },
      { delayMs: 0 }
    );
    expect(paid.ok).toBe(true);
    if (!paid.ok) {
      return;
    }

    const first = await completeDemoKycCheck(
      { accountId: "demo-river", payment: paid.receipt, verifiedName: "Jordan Lee" },
      { delayMs: 0 }
    );
    const same = await completeDemoKycCheck(
      { accountId: "demo-river", payment: paid.receipt, verifiedName: "  jordan   lee " },
      { delayMs: 0 }
    );
    const other = await completeDemoKycCheck(
      { accountId: "demo-river", payment: paid.receipt, verifiedName: "Sam Rivera" },
      { delayMs: 0 }
    );
    expect(first.ok && same.ok && other.ok).toBe(true);
    if (!first.ok || !same.ok || !other.ok) {
      return;
    }
    expect(first.result.dedup_fingerprint).toBe(same.result.dedup_fingerprint);
    expect(first.result.dedup_fingerprint).not.toBe(other.result.dedup_fingerprint);
    expect(isVendorDedupFingerprint(first.result.dedup_fingerprint)).toBe(true);
  });
});

describe("payment-first flow with vendor deduplication", () => {
  it("blocks a second account when the demo partner returns the same identity fingerprint", async () => {
    const { storage } = createMemoryStorage();
    const identities = [
      { accountId: "demo-first", name: "Taylor Morgan" },
      { accountId: "demo-second", name: "  taylor   morgan " }
    ];
    const results = [];

    for (const identity of identities) {
      const paid = await payIdentityVerificationFee(
        { accountId: identity.accountId, oneStrikeAccepted: true },
        { delayMs: 0 }
      );
      if (!paid.ok) {
        throw new Error("Expected the demo payment to succeed.");
      }
      const vendor = await completeDemoKycCheck(
        { accountId: identity.accountId, payment: paid.receipt, verifiedName: identity.name },
        { delayMs: 0 }
      );
      if (!vendor.ok) {
        throw new Error("Expected the demo vendor check to return a result.");
      }
      results.push(
        await verifyIdentity(
          {
            accountId: identity.accountId,
            payment: paid.receipt,
            vendorResult: vendor.result,
            vendor: "nativ-demo-kyc"
          },
          storage
        )
      );
    }

    expect(results[0].ok).toBe(true);
    expect(results[1]).toEqual({ ok: false, reason: "duplicate" });
  });

  it("uses a short delay so the demo shows pending states", () => {
    expect(DEMO_PAYMENT_DELAY_MS).toBeGreaterThan(0);
    expect(DEMO_KYC_DELAY_MS).toBeGreaterThan(0);
  });

  it("pays, runs the vendor check, and saves only vendor data", async () => {
    const { storage, data } = createMemoryStorage();
    const paid = await payIdentityVerificationFee(
      { accountId: "demo-river", oneStrikeAccepted: true },
      { delayMs: 0, paymentId: "pay_demo_flowcheck" }
    );
    expect(paid.ok).toBe(true);
    if (!paid.ok) {
      return;
    }
    expect(writePendingIdentityPayment(paid.receipt, storage)).toBe(true);

    const vendor = await completeDemoKycCheck(
      {
        accountId: "demo-river",
        payment: paid.receipt,
        verifiedName: "River Stone"
      },
      { delayMs: 0 }
    );
    expect(vendor.ok).toBe(true);
    if (!vendor.ok) {
      return;
    }

    const verified = await verifyIdentity(
      {
        accountId: "demo-river",
        payment: paid.receipt,
        vendorResult: vendor.result,
        vendor: "nativ-demo-kyc"
      },
      storage
    );
    expect(verified.ok).toBe(true);
    if (!verified.ok) {
      return;
    }

    const stored = parseIdentityVerificationMap(
      data.get(IDENTITY_VERIFICATION_STORAGE_KEY) ?? null
    );
    expect(stored["demo-river"]).toEqual(verified.record);
    expect(stored["demo-river"].verifiedName).toBe("River Stone");
    expect(stored["demo-river"].dedupFingerprint).toBe(vendor.result.dedup_fingerprint);
    expect(stored["demo-river"].payment.paymentId).toBe("pay_demo_flowcheck");
    expect(data.get(IDENTITY_VERIFICATION_STORAGE_KEY)).not.toContain("idNumber");
    expect(data.get(IDENTITY_VERIFICATION_STORAGE_KEY)).not.toContain("photo");
    expect(data.get("nativ-demo-identity-payments")).toBe("{}");
  });
});
