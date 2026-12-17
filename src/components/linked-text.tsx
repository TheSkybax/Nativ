"use client";

import { useMemo } from "react";
import { useAuth } from "@/components/auth-provider";
import { PersonLink } from "@/components/person-link";
import { useCommunityStore } from "@/components/community-store-provider";
import { useProfileAppearance } from "@/components/profile-appearance-provider";
import { getKnownPeople } from "@/lib/known-people";
import { splitPersonMentions } from "@/lib/person-mentions";

/**
 * Shows free text with known people's names and @handles linked to profiles.
 * Seeded people, community names, invited people, and the viewer are included.
 */
export function LinkedText({ text }: { text: string }) {
  const { user } = useAuth();
  const { communities } = useCommunityStore();
  const { displayName } = useProfileAppearance();
  const people = useMemo(
    () =>
      getKnownPeople(
        communities,
        user
          ? {
              userId: user.id,
              displayName: displayName ?? user.displayName,
              username: user.username
            }
          : null
      ),
    [communities, displayName, user]
  );
  const parts = useMemo(() => splitPersonMentions(text, people), [people, text]);

  return (
    <>
      {parts.map((part, index) =>
        part.type === "person" ? (
          <PersonLink key={`${part.userId}-${index}`} userId={part.userId}>
            {part.text}
          </PersonLink>
        ) : (
          part.text
        )
      )}
    </>
  );
}
