"use client";

import type { ReactNode } from "react";
import { useAuth } from "./auth-provider";
import { SignInPrompt } from "./sign-in-prompt";

export function MemberGate({
  title,
  description,
  children
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  const { user } = useAuth();

  if (!user) {
    return (
      <SignInPrompt
        eyebrow="Members only"
        title={title}
        description={description}
        actionLabel="Sign in to continue"
      />
    );
  }

  return <>{children}</>;
}
