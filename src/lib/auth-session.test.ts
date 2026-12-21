import { describe, expect, it } from "vitest";
import {
  applyIdentityVerification,
  buildSession,
  isValidEmail,
  normalizeEmail,
  readStoredSessionEmail,
  serializeSession,
  signInWithCredentials,
  VERIFIED_DEMO_EMAIL
} from "./auth-session";
import type { AuthSession } from "./auth-session";

describe("demo session identities", () => {
  it("signs the founder email in as the verified founder account", () => {
    const session = buildSession("  Calvin@Nativ.app ");

    expect(session).toMatchObject({
      id: "user-1",
      email: VERIFIED_DEMO_EMAIL,
      username: "calvinm",
      displayName: "Calvin M.",
      avatar: "CM",
      verified: true,
      verificationType: "founder",
      createdAt: "2024-08-18T00:00:00.000Z"
    });
  });

  it("signs in the verified person and Verified Creator demo accounts", () => {
    expect(buildSession("maya@nativ.app")).toMatchObject({
      id: "user-3",
      username: "horizon",
      displayName: "Maya H.",
      avatar: "MH",
      verified: true,
      verificationType: "standard",
      createdAt: "2023-06-02T00:00:00.000Z"
    });
    expect(buildSession("studio@nativ.app")).toMatchObject({
      id: "user-5",
      username: "studionorth",
      displayName: "Studio North",
      avatar: "SN",
      verified: true,
      verificationType: "creator",
      createdAt: "2023-02-21T00:00:00.000Z"
    });
  });

  it("creates an unverified account for every other email", () => {
    const session = buildSession("sam.rivera@example.com");

    expect(session).toMatchObject({
      id: "demo-samrivera",
      email: "sam.rivera@example.com",
      username: "samrivera",
      displayName: "Sam Rivera",
      avatar: "SR",
      verified: false
    });
    expect(session.verificationType).toBeUndefined();
    expect(session.createdAt).toBeUndefined();
  });

  it("uses the saved username, display name, and creation time for a created account", () => {
    const session = buildSession("river@example.com", {
      username: "riverstone",
      displayName: "River Stone",
      createdAt: "2026-12-20T18:00:00Z"
    });

    expect(session).toMatchObject({
      id: "demo-riverstone",
      email: "river@example.com",
      username: "riverstone",
      displayName: "River Stone",
      avatar: "RS",
      verified: false,
      createdAt: "2026-12-20T18:00:00.000Z"
    });
    expect(
      buildSession("legacy@example.com", {
        username: "legacy",
        displayName: "Legacy",
        createdAt: "not-a-date"
      }).createdAt
    ).toBeUndefined();
  });

  it("does not treat lookalike addresses as the verified account", () => {
    const session = buildSession("calvin@nativ.app.example.com");

    expect(session.verified).toBe(false);
    expect(session.id).not.toBe("user-1");
  });

  it("locks a blue Verified person's display name to the vendor verified_name", () => {
    const base = buildSession("river@example.com", {
      username: "river",
      displayName: "River"
    });
    const record = {
      accountId: base.id,
      status: "verified" as const,
      method: "vendor-kyc" as const,
      vendor: "nativ-demo-kyc",
      verifiedName: "Mary Jane O'Neil-Smith",
      dedupFingerprint: "fp_demo_" + "a".repeat(48),
      payment: {
        accountId: base.id,
        paymentId: "pay_demo_1234567890",
        amountCents: 300 as const,
        currency: "USD" as const,
        purpose: "identity-verification" as const,
        paidAt: "2026-12-21T12:00:00.000Z",
        oneStrikePolicyVersion: "one-strike-v1" as const,
        oneStrikeAcceptedAt: "2026-12-21T11:59:00.000Z"
      },
      verifiedAt: "2026-12-21T12:05:00.000Z"
    };

    expect(applyIdentityVerification(base, record)).toMatchObject({
      ...base,
      displayName: "Mary Jane O'Neil-Smith",
      avatar: "MJ",
      verified: true,
      verificationType: "standard",
      fullLastName: "Jane O'Neil-Smith"
    });
    expect(applyIdentityVerification(base, { ...record, accountId: "demo-other" })).toBe(base);
    expect(applyIdentityVerification(base, null)).toBe(base);
    expect(applyIdentityVerification(base, { ...record, verifiedName: "River" })).toBe(base);

    const founder = buildSession(VERIFIED_DEMO_EMAIL);
    expect(applyIdentityVerification(founder, { ...record, accountId: founder.id })).toBe(founder);
    const alreadyVerified: AuthSession = { ...base, verified: true, verificationType: "standard" };
    expect(applyIdentityVerification(alreadyVerified, record)).toBe(alreadyVerified);
  });
});

describe("demo sign-in validation", () => {
  it("accepts any non-empty password once the email is present", () => {
    const result = signInWithCredentials({ email: "alex@example.com", password: "x" });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.user.verified).toBe(false);
    }
  });

  it("signs in a created account with its saved username and display name", () => {
    const result = signInWithCredentials(
      { email: "river@example.com", password: "x" },
      { username: "riverstone", displayName: "River Stone" }
    );

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.user).toMatchObject({
        id: "demo-riverstone",
        username: "riverstone",
        displayName: "River Stone",
        avatar: "RS",
        verified: false
      });
    }
  });

  it("requires a valid email", () => {
    expect(signInWithCredentials({ email: "", password: "anything" })).toEqual({
      ok: false,
      errors: { email: "Enter your email." }
    });

    expect(signInWithCredentials({ email: "not-an-email", password: "anything" })).toEqual({
      ok: false,
      errors: { email: "Enter a valid email address." }
    });
  });

  it("requires a password", () => {
    expect(signInWithCredentials({ email: "alex@example.com", password: "   " })).toEqual({
      ok: false,
      errors: { password: "Enter a password." }
    });
  });

  it("reports both missing fields together", () => {
    const result = signInWithCredentials({ email: "", password: "" });

    expect(result).toEqual({
      ok: false,
      errors: {
        email: "Enter your email.",
        password: "Enter a password."
      }
    });
  });

  it("validates and normalizes email shape", () => {
    expect(normalizeEmail("  Alex@Example.com ")).toBe("alex@example.com");
    expect(isValidEmail("alex@example.com")).toBe(true);
    expect(isValidEmail("alex@example")).toBe(false);
    expect(isValidEmail("alex example.com")).toBe(false);
  });
});

describe("stored demo session", () => {
  it("stores only the email and restores it", () => {
    const stored = serializeSession(buildSession("sam@example.com"));

    expect(JSON.parse(stored)).toEqual({ email: "sam@example.com" });
    expect(readStoredSessionEmail(stored)).toBe("sam@example.com");
  });

  it("rejects missing, malformed, or invalid stored sessions", () => {
    expect(readStoredSessionEmail(null)).toBeNull();
    expect(readStoredSessionEmail("not json")).toBeNull();
    expect(readStoredSessionEmail(JSON.stringify({ email: 42 }))).toBeNull();
    expect(readStoredSessionEmail(JSON.stringify({ email: "not-an-email" }))).toBeNull();
  });
});
