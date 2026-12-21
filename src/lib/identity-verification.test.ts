import { describe, expect, it } from "vitest";
import {
  IDENTITY_ONE_STRIKE_CHECKBOX_COPY,
  IDENTITY_ONE_STRIKE_RULE_COPY,
  IDENTITY_PAYMENT_STORAGE_KEY,
  IDENTITY_VERIFICATION_FEE_CENTS,
  IDENTITY_VERIFICATION_FEE_DISCLOSURE,
  IDENTITY_VERIFICATION_STORAGE_KEY,
  cleanupLegacyIdentityVerificationRecords,
  clearPendingIdentityPayment,
  createIdentityPaymentReceipt,
  createIdentityVerificationRecord,
  findDedupFingerprintMatch,
  formatIdentityVerificationFee,
  isIdentityPaymentReceipt,
  isVendorDedupFingerprint,
  isVendorVerifiedResult,
  normalizeVerifiedName,
  parseIdentityPaymentMap,
  parseIdentityVerificationMap,
  readIdentityPaymentMap,
  readIdentityVerificationMap,
  readIdentityVerificationRecord,
  readPendingIdentityPayment,
  splitVerifiedName,
  verifyIdentity,
  writeIdentityVerificationRecord,
  writePendingIdentityPayment,
  type IdentityVerificationPayment,
  type IdentityVerificationRecord,
  type VendorKycVerifiedResult,
  type VerificationStorage
} from "./identity-verification";

function createMemoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const storage: VerificationStorage = {
    getItem(key) {
      return data.get(key) ?? null;
    },
    setItem(key, value) {
      data.set(key, value);
    }
  };
  return storage;
}

function fakePayment(accountId = "demo-river"): IdentityVerificationPayment {
  return createIdentityPaymentReceipt({
    accountId,
    paymentId: "pay_demo_1234567890",
    oneStrikeAccepted: true,
    paidAt: "2026-12-21T12:00:00.000Z",
    oneStrikeAcceptedAt: "2026-12-21T11:59:00.000Z"
  });
}

function fakeVendorResult(
  overrides: Partial<VendorKycVerifiedResult> = {}
): VendorKycVerifiedResult {
  return {
    sessionId: "vs_demo_1234567890",
    status: "verified",
    verified_name: "  Jordan   Lee ",
    dedup_fingerprint: "fp_demo_" + "a".repeat(48),
    verified_at: "2026-12-21T12:05:00.000Z",
    ...overrides
  };
}

function fakeRecord(
  accountId = "demo-river",
  overrides: Partial<IdentityVerificationRecord> = {}
): IdentityVerificationRecord {
  return {
    accountId,
    status: "verified",
    method: "vendor-kyc",
    vendor: "nativ-demo-kyc",
    verifiedName: "Jordan Lee",
    dedupFingerprint: "fp_demo_" + "a".repeat(48),
    payment: fakePayment(accountId),
    verifiedAt: "2026-12-21T12:05:00.000Z",
    ...overrides
  };
}

describe("cost disclosure and One-Strike rule", () => {
  it("uses the exact $3 disclosure copy", () => {
    expect(IDENTITY_VERIFICATION_FEE_CENTS).toBe(300);
    expect(formatIdentityVerificationFee()).toBe("$3.00");
    expect(IDENTITY_VERIFICATION_FEE_DISCLOSURE).toBe(
      "We charge a one-time $3 fee strictly to cover third-party identity verification costs and prevent spam. We never profit from or store your ID."
    );
  });

  it("explains the One-Strike rule in the rule copy and the pre-checkout checkbox", () => {
    expect(IDENTITY_ONE_STRIKE_RULE_COPY).toContain(
      "permanently locks your profile to your legal name"
    );
    expect(IDENTITY_ONE_STRIKE_CHECKBOX_COPY).toContain(
      "permanently locks my profile to my legal name"
    );
    for (const copy of [IDENTITY_ONE_STRIKE_RULE_COPY, IDENTITY_ONE_STRIKE_CHECKBOX_COPY]) {
      expect(copy).toContain("banned for violating the Terms");
      expect(copy).toContain("$3 fee is non-refundable");
      expect(copy).toContain("cannot be used to verify a new account");
    }
    expect(IDENTITY_ONE_STRIKE_CHECKBOX_COPY).toMatch(/^I understand the One-Strike rule:/);
  });
});

describe("payment receipts and pending payments", () => {
  it("creates a $3 one-time receipt that records acceptance of the One-Strike rule", () => {
    const payment = fakePayment();

    expect(payment).toEqual({
      accountId: "demo-river",
      paymentId: "pay_demo_1234567890",
      amountCents: 300,
      currency: "USD",
      purpose: "identity-verification",
      paidAt: "2026-12-21T12:00:00.000Z",
      oneStrikePolicyVersion: "one-strike-v1",
      oneStrikeAcceptedAt: "2026-12-21T11:59:00.000Z"
    });
    expect(formatIdentityVerificationFee(payment)).toBe("$3.00");
    expect(isIdentityPaymentReceipt(payment)).toBe(true);
    expect(isIdentityPaymentReceipt(payment, "demo-river")).toBe(true);
    expect(isIdentityPaymentReceipt(payment, "demo-other")).toBe(false);
  });

  it("refuses to create a receipt before the rule is accepted", () => {
    expect(() =>
      createIdentityPaymentReceipt({
        accountId: "demo-river",
        paymentId: "pay_demo_1234567890",
        oneStrikeAccepted: false
      })
    ).toThrow("Confirm the One-Strike rule before checkout.");
    expect(() =>
      createIdentityPaymentReceipt({
        accountId: "bad id",
        paymentId: "pay_demo_1234567890",
        oneStrikeAccepted: true
      })
    ).toThrow("linked to this account");
    expect(() =>
      createIdentityPaymentReceipt({
        accountId: "demo-river",
        paymentId: "short",
        oneStrikeAccepted: true
      })
    ).toThrow("payment reference");
    expect(() =>
      createIdentityPaymentReceipt({
        accountId: "demo-river",
        paymentId: "pay_demo_1234567890",
        oneStrikeAccepted: true,
        paidAt: "not-a-date"
      })
    ).toThrow("payment time");
  });

  it("rejects changed amounts, currencies, purposes, or missing rule acceptance", () => {
    const payment = fakePayment();

    expect(isIdentityPaymentReceipt({ ...payment, amountCents: 299 })).toBe(false);
    expect(isIdentityPaymentReceipt({ ...payment, currency: "EUR" })).toBe(false);
    expect(isIdentityPaymentReceipt({ ...payment, purpose: "subscription" })).toBe(false);
    expect(isIdentityPaymentReceipt({ ...payment, oneStrikePolicyVersion: "old" })).toBe(false);
    expect(isIdentityPaymentReceipt({ ...payment, oneStrikeAcceptedAt: "" })).toBe(false);
    expect(isIdentityPaymentReceipt(null)).toBe(false);
    expect(isIdentityPaymentReceipt([])).toBe(false);
  });

  it("saves, reads, and clears a pending payment per account", () => {
    const storage = createMemoryStorage();
    const first = fakePayment("demo-first");
    const second = fakePayment("demo-second");

    expect(writePendingIdentityPayment(first, storage)).toBe(true);
    expect(readPendingIdentityPayment("demo-first", storage)).toEqual(first);
    expect(readPendingIdentityPayment("demo-second", storage)).toBeNull();

    expect(writePendingIdentityPayment(second, storage)).toBe(true);
    expect(readIdentityPaymentMap(storage)).toEqual({
      "demo-first": first,
      "demo-second": second
    });

    expect(clearPendingIdentityPayment("demo-first", storage)).toBe(true);
    expect(readPendingIdentityPayment("demo-first", storage)).toBeNull();
    expect(readPendingIdentityPayment("demo-second", storage)).toEqual(second);
    expect(clearPendingIdentityPayment("demo-missing", storage)).toBe(true);
    expect(clearPendingIdentityPayment("__proto__", storage)).toBe(false);
    expect(writePendingIdentityPayment({ ...first, amountCents: 100 as 300 }, storage)).toBe(false);

    const blockedStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
      removeItem: () => {}
    };
    expect(writePendingIdentityPayment(first, blockedStorage)).toBe(false);
    expect(writePendingIdentityPayment(first, null)).toBe(false);
  });

  it("ignores malformed stored payments", () => {
    const valid = fakePayment();
    expect(
      parseIdentityPaymentMap(
        `{` +
          `"demo-river":${JSON.stringify(valid)},` +
          `"bad":${JSON.stringify({ ...valid, accountId: "bad", amountCents: 5 })},` +
          `"__proto__":${JSON.stringify({ ...valid, accountId: "__proto__" })}` +
          `}`
      )
    ).toEqual({ "demo-river": valid });
    expect(parseIdentityPaymentMap("{oops")).toEqual({});
    expect(parseIdentityPaymentMap("[]")).toEqual({});
    expect(readIdentityPaymentMap(null)).toEqual({});
    expect(parseIdentityPaymentMap(JSON.stringify({ bad: { accountId: "demo-river" } }))).toEqual({});
    expect(IDENTITY_PAYMENT_STORAGE_KEY).toBe("nativ-demo-identity-payments");
  });
});

describe("verified names and vendor fingerprints", () => {
  it("normalizes the vendor verified_name and splits it into the locked name parts", () => {
    expect(normalizeVerifiedName("  Jordan   Lee ")).toBe("Jordan Lee");
    expect(splitVerifiedName("Jordan Lee")).toEqual({ firstName: "Jordan", lastName: "Lee" });
    expect(splitVerifiedName("  Mary  Jane  O'Neil-Smith ")).toEqual({
      firstName: "Mary",
      lastName: "Jane O'Neil-Smith"
    });
    expect(splitVerifiedName("")).toBeNull();
    expect(splitVerifiedName("Jordan")).toBeNull();
    expect(splitVerifiedName("J0rdan Lee")).toBeNull();
    expect(splitVerifiedName("Jordan L")).toBeNull();
  });

  it("accepts a long opaque vendor fingerprint and rejects empty or raw-ID-like values", () => {
    expect(isVendorDedupFingerprint("fp_demo_" + "a".repeat(48))).toBe(true);
    expect(isVendorDedupFingerprint("vendor:dedup:AbCdEf0123456789")).toBe(true);
    expect(isVendorDedupFingerprint("P-9988 7766")).toBe(false);
    expect(isVendorDedupFingerprint("")).toBe(false);
    expect(isVendorDedupFingerprint("short")).toBe(false);
    expect(isVendorDedupFingerprint("fp with spaces 1234567890123456")).toBe(false);
  });

  it("validates a verified vendor response", () => {
    const result = fakeVendorResult();
    expect(isVendorVerifiedResult(result)).toBe(true);
    expect(isVendorVerifiedResult({ ...result, status: "failed" })).toBe(false);
    expect(isVendorVerifiedResult({ ...result, verified_name: "Jordan" })).toBe(false);
    expect(isVendorVerifiedResult({ ...result, dedup_fingerprint: "12345678" })).toBe(false);
    expect(isVendorVerifiedResult({ ...result, verified_at: "never" })).toBe(false);
    expect(isVendorVerifiedResult({ ...result, sessionId: "bad id" })).toBe(false);
  });
});

describe("vendor verification records", () => {
  it("builds a record from the vendor verified_name, fingerprint, and paid receipt", () => {
    const payment = fakePayment();
    const record = createIdentityVerificationRecord({
      accountId: "demo-river",
      payment,
      vendorResult: fakeVendorResult(),
      vendor: "nativ-demo-kyc"
    });

    expect(record).toEqual({
      accountId: "demo-river",
      status: "verified",
      method: "vendor-kyc",
      vendor: "nativ-demo-kyc",
      verifiedName: "Jordan Lee",
      dedupFingerprint: "fp_demo_" + "a".repeat(48),
      payment,
      verifiedAt: "2026-12-21T12:05:00.000Z"
    });
    const serialized = JSON.stringify(record);
    expect(serialized).not.toContain("idHash");
    expect(serialized).not.toContain("legalFirstName");
    expect(serialized).not.toContain("photo");
    expect(serialized).not.toContain("ID number");
    expect(record.payment).not.toBe(payment);
  });

  it("requires valid payment, vendor, and vendor result to build a record", () => {
    const base = {
      accountId: "demo-river",
      payment: fakePayment(),
      vendorResult: fakeVendorResult(),
      vendor: "nativ-demo-kyc"
    };

    expect(() =>
      createIdentityVerificationRecord({ ...base, payment: null as never })
    ).toThrow("completed $3 payment");
    expect(() =>
      createIdentityVerificationRecord({ ...base, payment: fakePayment("demo-other") })
    ).toThrow("completed $3 payment");
    expect(() =>
      createIdentityVerificationRecord({ ...base, vendor: "Bad Vendor!" })
    ).toThrow("verification partner");
    expect(() =>
      createIdentityVerificationRecord({
        ...base,
        vendorResult: fakeVendorResult({ dedup_fingerprint: "P-9988 7766" })
      })
    ).toThrow("valid verified result");
    expect(() =>
      createIdentityVerificationRecord({ ...base, accountId: "bad id" })
    ).toThrow("account could not be verified");
  });

  it("rejects malformed records and legacy free-verification records", () => {
    const valid = fakeRecord();
    const legacy = {
      accountId: "demo-legacy",
      status: "verified",
      method: "government-id",
      idType: "passport",
      legalFirstName: "Jordan",
      legalLastName: "Lee",
      idHash: {
        algorithm: "PBKDF2-HMAC-SHA-256",
        iterations: 210_000,
        salt: "00".repeat(16),
        digest: "11".repeat(32)
      },
      verifiedAt: "2026-12-21T12:00:00.000Z"
    };
    const parsed = parseIdentityVerificationMap(
      `{` +
        `${JSON.stringify("demo-river")}:${JSON.stringify(valid)},` +
        `${JSON.stringify("demo-legacy")}:${JSON.stringify(legacy)},` +
        `${JSON.stringify("bad-fingerprint")}:${JSON.stringify({ ...valid, accountId: "bad-fingerprint", dedupFingerprint: "P-1234" })},` +
        `${JSON.stringify("bad-payment")}:${JSON.stringify({ ...valid, accountId: "bad-payment", payment: { ...valid.payment, accountId: "demo-river" } })},` +
        `${JSON.stringify("bad-name")}:${JSON.stringify({ ...valid, accountId: "bad-name", verifiedName: "Jordan" })},` +
        `"__proto__":${JSON.stringify({ ...valid, accountId: "__proto__" })}` +
        `}`
    );

    expect(Object.keys(parsed)).toEqual(["demo-river"]);
    expect(parsed["demo-river"]).toEqual(valid);
    expect(Object.getPrototypeOf(parsed)).toBe(Object.prototype);
    expect(Object.prototype).not.toHaveProperty("accountId");
    expect(parseIdentityVerificationMap("{oops")).toEqual({});
    expect(parseIdentityVerificationMap("[]")).toEqual({});
  });

  it("removes legacy free-verification records during startup cleanup", () => {
    const valid = fakeRecord();
    const legacy = {
      accountId: "demo-legacy",
      status: "verified",
      method: "government-id",
      legalFirstName: "Jordan",
      legalLastName: "Lee",
      idHash: {
        algorithm: "PBKDF2-HMAC-SHA-256",
        iterations: 210_000,
        salt: "00".repeat(16),
        digest: "11".repeat(32)
      },
      verifiedAt: "2026-12-21T12:00:00.000Z"
    };
    const storage = createMemoryStorage({
      [IDENTITY_VERIFICATION_STORAGE_KEY]: JSON.stringify({
        "demo-legacy": legacy,
        "demo-river": valid
      })
    });

    expect(readIdentityVerificationMap(storage)).toEqual({ "demo-river": valid });
    expect(cleanupLegacyIdentityVerificationRecords(storage)).toBe(true);
    const rewritten = storage.getItem(IDENTITY_VERIFICATION_STORAGE_KEY);
    expect(parseIdentityVerificationMap(rewritten)).toEqual({ "demo-river": valid });
    expect(rewritten).not.toContain("PBKDF2");
    expect(rewritten).not.toContain("demo-legacy");

    const malformed = createMemoryStorage({
      [IDENTITY_VERIFICATION_STORAGE_KEY]: "{broken"
    });
    expect(cleanupLegacyIdentityVerificationRecords(malformed)).toBe(true);
    expect(readIdentityVerificationMap(malformed)).toEqual({});
    expect(malformed.getItem(IDENTITY_VERIFICATION_STORAGE_KEY)).toBe("{}");
    expect(cleanupLegacyIdentityVerificationRecords(createMemoryStorage())).toBe(true);
    expect(cleanupLegacyIdentityVerificationRecords(null)).toBe(false);
  });

  it("saves and reads per-account records", () => {
    const storage = createMemoryStorage();
    const record = fakeRecord();

    expect(writeIdentityVerificationRecord(record, storage)).toBe(true);
    expect(readIdentityVerificationRecord("demo-river", storage)).toEqual(record);
    expect(readIdentityVerificationRecord("demo-other", storage)).toBeNull();
    expect(readIdentityVerificationMap(storage)).toEqual({ "demo-river": record });
    expect(
      readIdentityVerificationMap(
        createMemoryStorage({
          [IDENTITY_VERIFICATION_STORAGE_KEY]: JSON.stringify({ "demo-river": record })
        })
      )
    ).toEqual({ "demo-river": record });

    expect(writeIdentityVerificationRecord({ ...record, accountId: "bad id" }, storage)).toBe(false);
    expect(
      writeIdentityVerificationRecord({ ...record, dedupFingerprint: "P-9988 7766" }, storage)
    ).toBe(false);
    expect(writeIdentityVerificationRecord(record, null)).toBe(false);
    expect(readIdentityVerificationMap(null)).toEqual({});
  });

  it("finds duplicate vendor fingerprints across accounts", () => {
    const records = {
      "demo-first": fakeRecord("demo-first", { dedupFingerprint: "fp_demo_" + "A".repeat(48) })
    };

    expect(findDedupFingerprintMatch("fp_demo_" + "a".repeat(48), records)).toEqual(
      records["demo-first"]
    );
    expect(
      findDedupFingerprintMatch("FP_DEMO_" + "a".repeat(48), records, "demo-second")
    ).toEqual(records["demo-first"]);
    expect(
      findDedupFingerprintMatch("fp_demo_" + "a".repeat(48), records, "demo-first")
    ).toBeNull();
    expect(findDedupFingerprintMatch("fp_demo_" + "b".repeat(48), records)).toBeNull();
    expect(findDedupFingerprintMatch("P-9988 7766", records)).toBeNull();
  });
});

describe("verifyIdentity payment and deduplication gate", () => {
  it("verifies only with a paid receipt and valid vendor result, then clears the pending payment", async () => {
    const payment = fakePayment("demo-new");
    const storage = createMemoryStorage();
    expect(writePendingIdentityPayment(payment, storage)).toBe(true);

    const result = await verifyIdentity(
      {
        accountId: "demo-new",
        payment,
        vendorResult: fakeVendorResult({ verified_name: "River Stone" }),
        vendor: "nativ-demo-kyc"
      },
      storage
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.record).toMatchObject({
      accountId: "demo-new",
      status: "verified",
      method: "vendor-kyc",
      verifiedName: "River Stone",
      dedupFingerprint: "fp_demo_" + "a".repeat(48),
      payment
    });
    expect(readIdentityVerificationRecord("demo-new", storage)).toEqual(result.record);
    expect(readPendingIdentityPayment("demo-new", storage)).toBeNull();
  });

  it("blocks verification before a successful payment for this account", async () => {
    const storage = createMemoryStorage();
    const base = {
      accountId: "demo-new",
      vendorResult: fakeVendorResult(),
      vendor: "nativ-demo-kyc"
    };

    expect(await verifyIdentity({ ...base, payment: null }, storage)).toEqual({
      ok: false,
      reason: "payment-required"
    });
    expect(
      await verifyIdentity({ ...base, payment: fakePayment("demo-other") }, storage)
    ).toEqual({ ok: false, reason: "payment-required" });
    expect(
      await verifyIdentity(
        { ...base, payment: { ...fakePayment("demo-new"), amountCents: 299 as 300 } },
        storage
      )
    ).toEqual({ ok: false, reason: "payment-required" });
    expect(
      await verifyIdentity(
        { ...base, payment: { ...fakePayment("demo-new"), currency: "EUR" as "USD" } },
        storage
      )
    ).toEqual({ ok: false, reason: "payment-required" });
    expect(readIdentityVerificationMap(storage)).toEqual({});
  });

  it("rejects failed vendor checks and invalid vendor results", async () => {
    const storage = createMemoryStorage();
    const base = {
      accountId: "demo-new",
      payment: fakePayment("demo-new"),
      vendor: "nativ-demo-kyc"
    };

    expect(
      await verifyIdentity(
        { ...base, vendorResult: { sessionId: "vs_demo_1234567890", status: "failed" } },
        storage
      )
    ).toEqual({ ok: false, reason: "not-verified" });
    expect(await verifyIdentity({ ...base, vendorResult: null }, storage)).toEqual({
      ok: false,
      reason: "not-verified"
    });
    expect(
      await verifyIdentity(
        { ...base, vendorResult: fakeVendorResult({ verified_name: "Jordan" }) },
        storage
      )
    ).toEqual({ ok: false, reason: "invalid-result" });
    expect(
      await verifyIdentity(
        { ...base, vendorResult: fakeVendorResult({ dedup_fingerprint: "P-9988 7766" }) },
        storage
      )
    ).toEqual({ ok: false, reason: "invalid-result" });
    expect(
      await verifyIdentity(
        { ...base, vendor: "Bad Vendor!", vendorResult: fakeVendorResult() },
        storage
      )
    ).toEqual({ ok: false, reason: "invalid-result" });
  });

  it("keeps one vendor fingerprint from verifying a second account", async () => {
    const storage = createMemoryStorage();
    const first = await verifyIdentity(
      {
        accountId: "demo-first",
        payment: fakePayment("demo-first"),
        vendorResult: fakeVendorResult(),
        vendor: "nativ-demo-kyc"
      },
      storage
    );
    expect(first.ok).toBe(true);
    if (!first.ok) {
      return;
    }

    const duplicate = await verifyIdentity(
      {
        accountId: "demo-second",
        payment: fakePayment("demo-second"),
        vendorResult: fakeVendorResult({
          sessionId: "vs_demo_abcdefghij",
          dedup_fingerprint: "FP_DEMO_" + "a".repeat(48),
          verified_name: "Taylor Smith"
        }),
        vendor: "nativ-demo-kyc"
      },
      storage
    );
    expect(duplicate).toEqual({ ok: false, reason: "duplicate" });
    expect(Object.keys(readIdentityVerificationMap(storage))).toEqual(["demo-first"]);
    expect(readIdentityVerificationRecord("demo-first", storage)).toEqual(first.record);
  });

  it("does not verify an account that already has a record", async () => {
    const storage = createMemoryStorage();
    const first = await verifyIdentity(
      {
        accountId: "demo-first",
        payment: fakePayment("demo-first"),
        vendorResult: fakeVendorResult(),
        vendor: "nativ-demo-kyc"
      },
      storage
    );
    expect(first.ok).toBe(true);

    const again = await verifyIdentity(
      {
        accountId: "demo-first",
        payment: fakePayment("demo-first"),
        vendorResult: fakeVendorResult({
          dedup_fingerprint: "fp_demo_" + "b".repeat(48),
          verified_name: "Someone Else"
        }),
        vendor: "nativ-demo-kyc"
      },
      storage
    );
    expect(again).toEqual({ ok: false, reason: "already-verified" });
  });

  it("returns save-failed when browser storage is unavailable", async () => {
    expect(
      await verifyIdentity(
        {
          accountId: "demo-new",
          payment: fakePayment("demo-new"),
          vendorResult: fakeVendorResult(),
          vendor: "nativ-demo-kyc"
        },
        null
      )
    ).toEqual({ ok: false, reason: "save-failed" });
  });
});
