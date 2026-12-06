import type { Metadata } from "next";
import { PostMutationsProvider } from "@/components/post-mutations-provider";
import { ProfileAppearanceProvider } from "@/components/profile-appearance-provider";
import { RootBackground } from "@/components/root-background";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nativ",
  description: "A healthy social platform built around community, privacy, and intentional connection."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <script
          // Apply the saved theme before the first paint, so light mode
          // does not flash dark while React hydrates.
          dangerouslySetInnerHTML={{
            __html:
              'try{var t=localStorage.getItem("nativ-theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}'
          }}
        />
        <ProfileAppearanceProvider>
          <PostMutationsProvider>{children}</PostMutationsProvider>
        </ProfileAppearanceProvider>
        <RootBackground />
      </body>
    </html>
  );
}
