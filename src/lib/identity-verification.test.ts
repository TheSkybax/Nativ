import { describe, expect, it } from "vitest";
import {
  GOVERNMENT_ID_HASH_ALGORITHM,
  GOVERNMENT_ID_HASH_ITERATIONS,
  IDENTITY_VERIFICATION_STORAGE_KEY,
  createIdentityVerificationRecord,
  findGovernmentIdMatch,
  getGovernmentIdImageFileError,
  getGovernmentIdImageSizeError,
  getGovernmentIdNumberError,
  hashGovernmentIdNumber,
  matchesGovernmentIdHash,
  normalizeGovernmentIdNumber,
  parseIdentityVerificationMap,
  readIdentityVerificationMap,
  readIdentityVerificationRecord,
  serializeIdentityVerificationMap,
  validateIdentityVerificationDraft,
  verifyIdentity,
  writeIdentityVerificationRecord,
  type IdentityVerificationRecord,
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

function fakeHash() {
  return {
    algorithm: GOVERNMENT_ID_HASH_ALGORITHM,
    iterations: GOVERNMENT_ID_HASH_ITERATIONS,
    salt: "00".repeat(16),
    digest: "11".repeat(32)
  } as const;
}

describe("identity verification validation", () => {
  it("normalizes ID numbers and ignores spaces, hyphens, and letter case", () => {
    expect(normalizeGovernmentIdNumber("  x-123  456 ")).toBe("X123456");
    expect(getGovernmentIdNumberError("")).toBe("Enter your government ID number.");
    expect(getGovernmentIdNumberError("ab")).toBeDefined();
    expect(getGovernmentIdNumberError("AB@12345")).toBeDefined();
    expect(getGovernmentIdNumberError("X-123 456")).toBeNull();
  });

  it("checks the photo file type and size", () => {
    expect(
      getGovernmentIdImageFileError({ name: "id.pdf", type: "application/pdf", size: 1000 })
    ).toBe("Choose a JPG, PNG, or WebP photo of your government ID.");
    expect(
      getGovernmentIdImageFileError({ name: "id.svg", type: "image/svg+xml", size: 1000 })
    ).toContain("JPG, PNG, or WebP");
    expect(
      getGovernmentIdImageFileError({ name: "id.jpg", type: "image/svg+xml", size: 1000 })
    ).toContain("JPG, PNG, or WebP");
    expect(
      getGovernmentIdImageFileError({ name: "scan.bin", type: "image/jpeg", size: 1000 })
    ).toBeNull();
    expect(
      getGovernmentIdImageFileError({ name: "id.jpg", type: "image/jpeg", size: 0 })
    ).toBe("That photo is empty. Choose another file.");
    expect(
      getGovernmentIdImageFileError({
        name: "id.jpg",
        type: "image/jpeg",
        size: 13 * 1024 * 1024
      })
    ).toContain("12 MB");
    expect(
      getGovernmentIdImageFileError({ name: "id.png", type: "image/png", size: 250_000 })
    ).toBeNull();
    expect(
      getGovernmentIdImageFileError({ name: "id.webp", type: "", size: 250_000 })
    ).toBeNull();
  });

  it("requires a photo large enough to read an ID clearly", () => {
    expect(getGovernmentIdImageSizeError(639, 500)).toContain("640 × 400");
    expect(getGovernmentIdImageSizeError(900, 399)).toContain("640 × 400");
    expect(getGovernmentIdImageSizeError(640, 400)).toBeNull();
    expect(getGovernmentIdImageSizeError(3024, 4032)).toBeNull();
    expect(getGovernmentIdImageSizeError(0, 0)).toContain("could not be read");
  });

  it("validates every field in the verification draft", () => {
    expect(
      validateIdentityVerificationDraft({
        hasPhoto: false,
        idType: "",
        idNumber: "",
        legalFirstName: "",
        legalLastName: "",
        confirmed: false
      })
    ).toEqual({
      photo: "Add a clear photo of your government ID.",
      idType: "Choose the type of government ID.",
      idNumber: "Enter your government ID number.",
      legalFirstName: "Enter your first name as it appears on your ID.",
      legalLastName: "Enter your last name as it appears on your ID.",
      confirmed: "Confirm that the photo is clear and belongs to you."
    });

    expect(
      validateIdentityVerificationDraft({
        hasPhoto: true,
        idType: "drivers-license",
        idNumber: "D-1234 5678",
        legalFirstName: "Jordan",
        legalLastName: "Lee",
        confirmed: true
      })
    ).toEqual({});

    const invalid = validateIdentityVerificationDraft({
      hasPhoto: true,
      idType: "passport",
      idNumber: "1234",
      legalFirstName: "J0rdan",
      legalLastName: "L",
      confirmed: true
    });
    expect(invalid.legalFirstName).toBeDefined();
    expect(invalid.legalLastName).toBeDefined();
  });
});

describe("government ID hashing and records", () => {
  it("hashes the same ID number consistently with its stored salt", async () => {
    const first = await hashGovernmentIdNumber("x-123 456");
    const second = await hashGovernmentIdNumber("X123456", first.salt);

    expect(first.algorithm).toBe(GOVERNMENT_ID_HASH_ALGORITHM);
    expect(first.iterations).toBe(GOVERNMENT_ID_HASH_ITERATIONS);
    expect(first.salt).toHaveLength(32);
    expect(first.digest).toHaveLength(64);
    expect(second.digest).toBe(first.digest);
    expect(await matchesGovernmentIdHash("x123456", first)).toBe(true);
    expect(await matchesGovernmentIdHash("x123457", first)).toBe(false);
    expect(JSON.stringify(first)).not.toContain("123456");

    const other = await hashGovernmentIdNumber("x123456");
    expect(other.salt).not.toBe(first.salt);
    expect(other.digest).not.toBe(first.digest);
  });

  it("stores only the hash and legal name, never the raw ID number", async () => {
    const record = await createIdentityVerificationRecord({
      accountId: "demo-river",
      idType: "passport",
      idNumber: "P-9988 7766",
      legalFirstName: "  Jordan ",
      legalLastName: " Lee ",
      verifiedAt: "2026-12-21T12:00:00.000Z"
    });

    expect(record).toMatchObject({
      accountId: "demo-river",
      status: "verified",
      method: "government-id",
      idType: "passport",
      legalFirstName: "Jordan",
      legalLastName: "Lee",
      verifiedAt: "2026-12-21T12:00:00.000Z"
    });
    const serialized = JSON.stringify(record);
    expect(serialized).not.toContain("9988");
    expect(serialized).not.toContain("P-9988 7766");
    expect(serialized).not.toContain("photo");
    expect(await matchesGovernmentIdHash("p99887766", record.idHash)).toBe(true);
  });

  it("rejects malformed records and keeps valid ones", () => {
    const valid: IdentityVerificationRecord = {
      accountId: "demo-river",
      status: "verified",
      method: "government-id",
      idType: "national-id",
      legalFirstName: "Jordan",
      legalLastName: "Lee",
      idHash: fakeHash(),
      verifiedAt: "2026-12-21T12:00:00.000Z"
    };
    const parsed = parseIdentityVerificationMap(
      `{` +
        `${JSON.stringify("demo-river")}:${JSON.stringify(valid)},` +
        `${JSON.stringify("bad-account")}:${JSON.stringify({ ...valid, accountId: "bad-account", idHash: { ...valid.idHash, digest: "nope" } })},` +
        `${JSON.stringify("bad-method")}:${JSON.stringify({ ...valid, accountId: "bad-method", method: "email" })},` +
        `${JSON.stringify("bad-name")}:${JSON.stringify({ ...valid, accountId: "bad-name", legalLastName: "L" })},` +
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

  it("saves and reads per-account records", () => {
    const storage = createMemoryStorage();
    const record: IdentityVerificationRecord = {
      accountId: "demo-river",
      status: "verified",
      method: "government-id",
      idType: "other",
      legalFirstName: "Jordan",
      legalLastName: "Lee",
      idHash: fakeHash(),
      verifiedAt: "2026-12-21T12:00:00.000Z"
    };

    expect(writeIdentityVerificationRecord(record, storage)).toBe(true);
    expect(readIdentityVerificationRecord("demo-river", storage)).toEqual(record);
    expect(readIdentityVerificationRecord("demo-other", storage)).toBeNull();
    expect(readIdentityVerificationMap(storage)).toEqual({ "demo-river": record });
    expect(
      readIdentityVerificationMap(
        createMemoryStorage({
          [IDENTITY_VERIFICATION_STORAGE_KEY]: serializeIdentityVerificationMap({
            "demo-river": record
          })
        })
      )
    ).toEqual({ "demo-river": record });

    expect(writeIdentityVerificationRecord({ ...record, accountId: "bad id" }, storage)).toBe(false);
    expect(writeIdentityVerificationRecord({ ...record, accountId: "__proto__" }, storage)).toBe(false);
    expect(writeIdentityVerificationRecord(record, null)).toBe(false);
    expect(readIdentityVerificationMap(null)).toEqual({});
  });

  it("finds duplicate ID numbers across accounts using stored hashes", async () => {
    const record = await createIdentityVerificationRecord({
      accountId: "demo-first",
      idType: "drivers-license",
      idNumber: "D-5555 1111",
      legalFirstName: "Jordan",
      legalLastName: "Lee",
      verifiedAt: "2026-12-21T12:00:00.000Z"
    });
    const records = { "demo-first": record };

    expect(await findGovernmentIdMatch("d55551111", records)).toEqual(record);
    expect(await findGovernmentIdMatch("D 5555 1111", records, "demo-second")).toEqual(record);
    expect(await findGovernmentIdMatch("d55551111", records, "demo-first")).toBeNull();
    expect(await findGovernmentIdMatch("D-5555-2222", records)).toBeNull();
  });

  it("verifies an identity once and keeps the stored map intact", async () => {
    const storage = createMemoryStorage();
    const result = await verifyIdentity(
      {
        accountId: "demo-new",
        idType: "national-id",
        idNumber: "N-7777 8888",
        legalFirstName: "River",
        legalLastName: "Stone",
        verifiedAt: "2026-12-21T12:00:00.000Z"
      },
      storage
    );

    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.record).toMatchObject({
      accountId: "demo-new",
      idType: "national-id",
      legalFirstName: "River",
      legalLastName: "Stone"
    });
    expect(readIdentityVerificationRecord("demo-new", storage)).toEqual(result.record);

    const duplicate = await verifyIdentity(
      {
        accountId: "demo-third",
        idType: "passport",
        idNumber: "n 7777-8888",
        legalFirstName: "Taylor",
        legalLastName: "Smith"
      },
      storage
    );
    expect(duplicate).toEqual({ ok: false, reason: "duplicate" });
    expect(Object.keys(readIdentityVerificationMap(storage))).toEqual(["demo-new"]);

    const unsaved = await verifyIdentity(
      {
        accountId: "demo-fourth",
        idType: "passport",
        idNumber: "P-1234 5678",
        legalFirstName: "Taylor",
        legalLastName: "Smith"
      },
      null
    );
    expect(unsaved).toEqual({ ok: false, reason: "save-failed" });
  });

  it("catches a duplicate saved while the new ID is being hashed", async () => {
    const existing = await createIdentityVerificationRecord({
      accountId: "demo-first",
      idType: "drivers-license",
      idNumber: "D-5555 1111",
      legalFirstName: "Jordan",
      legalLastName: "Lee",
      verifiedAt: "2026-12-21T12:00:00.000Z"
    });
    const stored = createMemoryStorage({
      [IDENTITY_VERIFICATION_STORAGE_KEY]: serializeIdentityVerificationMap({
        "demo-first": existing
      })
    });
    let reads = 0;
    let writes = 0;
    const racingStorage: VerificationStorage = {
      getItem(key) {
        reads += 1;
        return reads === 1 ? null : stored.getItem(key);
      },
      setItem(key, value) {
        writes += 1;
        stored.setItem(key, value);
      }
    };

    const result = await verifyIdentity(
      {
        accountId: "demo-second",
        idType: "passport",
        idNumber: "d 5555-1111",
        legalFirstName: "Taylor",
        legalLastName: "Smith"
      },
      racingStorage
    );

    expect(result).toEqual({ ok: false, reason: "duplicate" });
    expect(writes).toBe(0);
    expect(readIdentityVerificationRecord("demo-first", stored)).toEqual(existing);
  });
});
