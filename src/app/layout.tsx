import type { Metadata } from "next";
import { AdFreeProvider } from "@/components/ad-free-provider";
import { AuthProvider } from "@/components/auth-provider";
import { BlockProvider } from "@/components/block-provider";
import { CommunityMembershipProvider } from "@/components/community-membership-provider";
import { CommunityStoreProvider } from "@/components/community-store-provider";
import { DailyPictureProvider } from "@/components/daily-picture-provider";
import { DailyPictureReminder } from "@/components/daily-picture-reminder";
import { FollowProvider } from "@/components/follow-provider";
import { MailProvider } from "@/components/mail-provider";
import { NotificationsProvider } from "@/components/notifications-provider";
import { PostCommentsProvider } from "@/components/post-comments-provider";
import { PostLikesProvider } from "@/components/post-likes-provider";
import { PostMutationsProvider } from "@/components/post-mutations-provider";
import { ProfileAppearanceProvider } from "@/components/profile-appearance-provider";
import { ProfileMusicFloatingPlayer } from "@/components/profile-music-widget";
import { ProfileMusicProvider } from "@/components/profile-music-provider";
import { RootBackground } from "@/components/root-background";
import { ViewerBadgeProvider } from "@/components/viewer-badge-provider";
import { VisitorGate } from "@/components/visitor-gate";
import "./globals.css";
import "./community-admin.css";
import "./founder-admin.css";
import "./moderation.css";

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
        <AuthProvider>
          <VisitorGate>
          <AdFreeProvider>
          <BlockProvider>
            <DailyPictureProvider>
            <FollowProvider>
              <CommunityStoreProvider>
                <CommunityMembershipProvider>
                  <ProfileAppearanceProvider>
                    <PostLikesProvider>
                      <PostCommentsProvider>
                        <PostMutationsProvider>
                          <ViewerBadgeProvider>
                            <NotificationsProvider>
                              <MailProvider>
                                <ProfileMusicProvider>
                                  {children}
                                  <ProfileMusicFloatingPlayer />
                                </ProfileMusicProvider>
                              </MailProvider>
                            </NotificationsProvider>
                          </ViewerBadgeProvider>
                        </PostMutationsProvider>
                      </PostCommentsProvider>
                    </PostLikesProvider>
                  </ProfileAppearanceProvider>
                </CommunityMembershipProvider>
              </CommunityStoreProvider>
            </FollowProvider>
            <DailyPictureReminder />
          </DailyPictureProvider>
          </BlockProvider>
          </AdFreeProvider>
          </VisitorGate>
        </AuthProvider>
        <RootBackground />
      </body>
    </html>
  );
}
