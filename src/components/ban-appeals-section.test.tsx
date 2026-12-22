import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { SiteBanAppeal } from "@/lib/ban-appeals";
import type { AdminAccountRecord } from "@/lib/founder-admin";
import type { SiteBan } from "@/lib/site-moderation";
import { BanAppealsSection } from "./ban-appeals-section";

function makeAccount(overrides: Partial<AdminAccountRecord> = {}): AdminAccountRecord {
  return {
    id: "demo-alex",
    username: "alex",
    displayName: "Alex Rivera",
    email: "alex@example.com",
    avatar: "AR",
    source: "created",
    baseVerified: false,
    isPrimaryFounder: false,
    founderGranted: false,
    hasFounderBadge: false,
    ...overrides
  };
}

function makeBan(overrides: Partial<SiteBan> = {}): SiteBan {
  return {
    id: "ban-abc123-def456",
    targetId: "demo-alex",
    reason: "Spam links.",
    issuedById: "user-1",
    issuedByName: "Calvin M.",
    issuedAt: "2026-12-21T12:00:00.000Z",
    ...overrides
  };
}

function makeAppeal(overrides: Partial<SiteBanAppeal> = {}): SiteBanAppeal {
  return {
    id: "appeal-abc123-def456",
    targetId: "demo-alex",
    banId: "ban-abc123-def456",
    email: "alex@example.com",
    message: "Please review my ban.",
    createdAt: "2026-12-22T12:00:00.000Z",
    ...overrides
  };
}

describe("BanAppealsSection", () => {
  it("shows an empty state when there are no appeals", () => {
    const markup = renderToStaticMarkup(
      <BanAppealsSection appeals={[]} accounts={[]} bans={[]} />
    );

    expect(markup).toContain("Ban appeals");
    expect(markup).toContain("No ban appeals yet.");
    expect(markup).toContain(">0 appeals<");
    expect(markup).not.toContain("ban-appeals-list");
  });

  it("lists appeals newest first with account, reason, and ban details", () => {
    const markup = renderToStaticMarkup(
      <BanAppealsSection
        appeals={[
          makeAppeal({
            id: "appeal-older-000001",
            targetId: "user-5",
            banId: "ban-removed-000001",
            email: "studio@nativ.app",
            message: "My older appeal.",
            createdAt: "2026-12-20T12:00:00.000Z"
          }),
          makeAppeal({ message: "My newest appeal." })
        ]}
        accounts={[
          makeAccount(),
          makeAccount({
            id: "user-5",
            username: "studionorth",
            displayName: "Studio North",
            email: "studio@nativ.app"
          })
        ]}
        bans={[makeBan()]}
      />
    );

    expect(markup).toContain(">2 appeals<");
    expect(markup).toContain("Alex Rivera");
    expect(markup).toContain("@alex · alex@example.com");
    expect(markup).toContain("Studio North");
    expect(markup).toContain("My newest appeal.");
    expect(markup).toContain("My older appeal.");
    expect(markup.indexOf("My newest appeal.")).toBeLessThan(
      markup.indexOf("My older appeal.")
    );
    expect(markup).toContain("Ban reason: Spam links. — Calvin M.");
    expect(markup).toContain("This ban has been removed.");
    expect(markup).toContain(">Banned<");
    expect(markup).toContain(">Ban removed<");
    expect(markup).toContain("Submitted ");
  });

  it("matches each appeal to the ban it appealed after an unban and re-ban", () => {
    const markup = renderToStaticMarkup(
      <BanAppealsSection
        appeals={[
          makeAppeal({
            id: "appeal-older-000001",
            banId: "ban-older-000001",
            message: "My old appeal.",
            createdAt: "2026-12-20T12:00:00.000Z"
          }),
          makeAppeal({
            id: "appeal-newer-000002",
            banId: "ban-newer-000002",
            message: "My new appeal.",
            createdAt: "2026-12-22T12:00:00.000Z"
          })
        ]}
        accounts={[makeAccount()]}
        bans={[
          makeBan({
            id: "ban-newer-000002",
            reason: "New spam links."
          })
        ]}
      />
    );

    expect(markup).toContain(">2 appeals<");
    expect(markup).toContain("My new appeal.");
    expect(markup).toContain("My old appeal.");
    expect(markup).toContain("Ban reason: New spam links. — Calvin M.");
    expect(markup).toContain("This ban has been removed.");
    expect(markup).not.toContain("Spam links.");
    expect(markup.match(/>Banned</g)).toHaveLength(1);
    expect(markup.match(/>Ban removed</g)).toHaveLength(1);
  });

  it("falls back to the appeal email when the account is not in the list", () => {
    const markup = renderToStaticMarkup(
      <BanAppealsSection
        appeals={[makeAppeal()]}
        accounts={[]}
        bans={[makeBan()]}
      />
    );

    expect(markup).toContain(">1 appeal<");
    expect(markup).toContain("alex@example.com");
    expect(markup).toContain("Please review my ban.");
  });
});
