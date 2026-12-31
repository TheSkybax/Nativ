import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CustomizeHandle } from "./profile-customize-target";

describe("CustomizeHandle", () => {
  it("marks the section handle for focus return and gives it an action label", () => {
    const markup = renderToStaticMarkup(
      <CustomizeHandle section="header" label="Customize header color" onOpen={() => {}} />
    );

    expect(markup).toContain('class="profile-customize-handle"');
    expect(markup).toContain('data-customize-handle="header"');
    expect(markup).toContain('type="button"');
    expect(markup).toContain('aria-label="Customize header color"');
    expect(markup).toContain('title="Customize header color"');
  });
});
