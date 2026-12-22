import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { SiteWarning } from "@/lib/site-moderation";
import { AccountStanding } from "./account-standing";

function makeWarning(overrides: Partial<SiteWarning> = {}): SiteWarning {
  return {
    id: "warning-abc123-def456",
    targetId: "demo-member",
    reason: "Spam links.",
    issuedById: "demo-maya",
    issuedByName: "Maya H.",
    issuedAt: "2026-12-20T12:00:00.000Z",
    ...overrides
  };
}

describe("AccountStanding", () => {
  it("shows good standing and zero warnings when there are no warnings", () => {
    const markup = renderToStaticMarkup(<AccountStanding warnings={[]} />);

    expect(markup).toContain("account-settings-standing");
    expect(markup).toContain('role="region"');
    expect(markup).not.toContain("role=\"status\"");
    expect(markup).not.toContain("aria-live");
    expect(markup).not.toContain("has-warnings");
    expect(markup).toContain("Account standing");
    expect(markup).toContain("Good standing");
    expect(markup).toContain("You have 0 warnings. Your account is in good standing.");
    expect(markup).toContain(">0 warnings<");
    expect(markup).not.toContain("account-standing-warning-list");
  });

  it("shows the warning count and each reason, newest first", () => {
    const markup = renderToStaticMarkup(
      <AccountStanding
        warnings={[
          makeWarning({
            id: "warning-older-000001",
            reason: "Keep replies civil.",
            issuedByName: "Calvin M.",
            issuedAt: "2026-12-18T12:00:00.000Z"
          }),
          makeWarning({
            id: "warning-newer-000002",
            reason: "Spam links.",
            issuedByName: "Maya H."
          })
        ]}
      />
    );

    expect(markup).toContain("has-warnings");
    expect(markup).toContain("2 warnings on your account");
    expect(markup).toContain(
      "Site Moderators gave you these warnings. The reasons are listed below."
    );
    expect(markup).toContain(">2 warnings<");
    expect(markup).toContain("account-standing-warning-list");
    expect(markup).toContain("Spam links.");
    expect(markup).toContain("Keep replies civil.");
    expect(markup).toContain("From Maya H.");
    expect(markup).toContain("From Calvin M.");
    expect(markup.indexOf("Spam links.")).toBeLessThan(
      markup.indexOf("Keep replies civil.")
    );
  });

  it("uses singular wording for one warning", () => {
    const markup = renderToStaticMarkup(
      <AccountStanding warnings={[makeWarning()]} />
    );

    expect(markup).toContain("1 warning on your account");
    expect(markup).toContain(
      "Site Moderators gave you this warning. The reason is listed below."
    );
    expect(markup).toContain(">1 warning<");
    expect(markup).not.toContain("1 warnings");
    expect(markup).toContain("From Maya H.");
  });
});
