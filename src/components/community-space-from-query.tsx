"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { CommunitySpace } from "./community-space";

/**
 * Opens a browser-created community, which has no static page at build time.
 * The query is only read after mount: the exported HTML has no query string,
 * so rendering a different tree during hydration would break the page.
 */
export function CommunitySpaceFromQuery() {
  const searchParams = useSearchParams();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="community-space-page">
        <section className="panel community-missing-panel">
          <p className="muted">Loading community…</p>
        </section>
      </div>
    );
  }

  return <CommunitySpace slug={searchParams.get("slug") ?? ""} />;
}
