"use client";

import type { ReactNode } from "react";
import { SidebarAd, useAdvertising } from "./banner-ad";

export function PageAdRails({ children }: { children: ReactNode }) {
  const advertising = useAdvertising();
  const adFree = Boolean(advertising?.adFree);

  return (
    <div className={adFree ? "page-ad-rails page-ad-rails-ad-free" : "page-ad-rails"}>
      <aside className="page-ad-rail page-ad-rail-left" hidden={adFree}>
        <SidebarAd placement="following-left" />
      </aside>
      <main className="page-ad-main">{children}</main>
      <aside className="page-ad-rail page-ad-rail-right" hidden={adFree}>
        <SidebarAd placement="following-right" />
      </aside>
    </div>
  );
}
