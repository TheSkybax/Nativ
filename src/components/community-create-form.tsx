"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { FormEvent } from "react";
import type { CommunityVisibility } from "@/lib/community-rules";
import { getCommunityHref } from "@/lib/communities";
import {
  communityDescriptionMaxLength,
  communityNameMaxLength,
  findExactCommunityMatch,
  findSimilarCommunities,
  parseCommunityTags,
  validateCommunityDraft,
  type CommunityDraft,
  type CommunityDraftErrors,
  type SimilarCommunityMatch
} from "@/lib/community-creation";
import {
  communityAdminCapabilities,
  getCommunitiesVisibleToViewer,
  isCommunityBanned
} from "@/lib/community-admin";
import { isCommunityOwnerBlocked } from "@/lib/community-blocks";
import { useAuth } from "./auth-provider";
import { useBlocks } from "./block-provider";
import { useCommunityMembership } from "./community-membership-provider";
import { useCommunityStore } from "./community-store-provider";
import { SimilarCommunityDialog } from "./similar-community-dialog";

type CreateDraft = CommunityDraft & { visibility: CommunityVisibility };

const visibilityHelp: Record<CommunityVisibility, string> = {
  public: "Anyone can find and open this community.",
  restricted: "People can find it, but only verified accounts can join and take part.",
  private: "A quieter space for a smaller, closer group. Only invited people can find and join it."
};

export function CommunityCreateForm() {
  const router = useRouter();
  const { user } = useAuth();
  const { communities, ready, createCommunity } = useCommunityStore();
  const { join, joinedIds } = useCommunityMembership();
  const { blockedPairs } = useBlocks();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [visibility, setVisibility] = useState<CommunityVisibility>("public");
  const [errors, setErrors] = useState<CommunityDraftErrors>({});
  const [pendingDraft, setPendingDraft] = useState<CreateDraft | null>(null);
  const [matches, setMatches] = useState<SimilarCommunityMatch[]>([]);
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  const parsedTags = parseCommunityTags(tagsInput);
  const creating = Boolean(pendingDraft);

  function buildDraft(): CreateDraft {
    return {
      name: name.trim(),
      description: description.trim(),
      tags: parseCommunityTags(tagsInput),
      visibility
    };
  }

  function createDraft(draft: CreateDraft) {
    if (!user || submittingRef.current) {
      return;
    }

    // The ref blocks a second click before React renders the disabled button.
    submittingRef.current = true;
    setSubmitting(true);
    const community = createCommunity(draft, user.id);
    join(community.id);
    router.push(getCommunityHref(community.slug));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) {
      return;
    }

    const draft = buildDraft();
    const nextErrors = validateCommunityDraft(draft);
    setErrors(nextErrors);

    if (!ready || !user) {
      return;
    }

    // An existing name sends the person to that community even when the rest
    // of the form is still incomplete: no second community can share it.
    if (!nextErrors.name) {
      const exactMatch = findExactCommunityMatch(draft.name, communities);
      if (exactMatch) {
        // Do not reveal the name or link of a community this person cannot access.
        const exactCommunity = communities.find((community) => community.id === exactMatch.id);
        if (
          exactCommunity &&
          (isCommunityBanned(exactCommunity, user.id) ||
            isCommunityOwnerBlocked(exactCommunity, user.id, blockedPairs))
        ) {
          setNotice("That community name is not available. Choose another name.");
          return;
        }
        setNotice(`“${exactMatch.name}” already exists. Opening it now.`);
        router.replace(getCommunityHref(exactMatch.slug));
        return;
      }
    }

    if (Object.keys(nextErrors).length) {
      return;
    }

    setNotice("");
    const visibleCommunities = getCommunitiesVisibleToViewer(
      communities,
      user.id,
      joinedIds,
      blockedPairs
    );
    const similar = findSimilarCommunities(draft, visibleCommunities);
    if (similar.length) {
      setPendingDraft(draft);
      setMatches(similar);
      return;
    }

    createDraft(draft);
  }

  function handleCreateAnyway() {
    if (!pendingDraft) {
      return;
    }

    const draft = pendingDraft;
    setMatches([]);
    setPendingDraft(null);
    createDraft(draft);
  }

  return (
    <section className="panel community-create-panel">
      <Link className="back-link" href="/communities">
        ← Communities
      </Link>
      <div className="community-create-intro">
        <p className="eyebrow">Create a space</p>
        <h1>Start a community</h1>
        <p className="muted">
          Give people a clear place to gather. You run the space, set its rules, and decide
          who helps you.
        </p>
      </div>

      <form className="community-create-form" noValidate onSubmit={handleSubmit}>
        <div className="community-field">
          <label htmlFor="community-name">Community name</label>
          <input
            id="community-name"
            value={name}
            maxLength={communityNameMaxLength}
            placeholder="Name your community"
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? "community-name-error" : "community-name-hint"}
            onChange={(event) => setName(event.target.value)}
          />
          <p className="community-field-hint" id="community-name-hint">
            Use a name people can remember. We check it against existing spaces.
          </p>
          {errors.name ? (
            <p className="community-field-error" id="community-name-error" role="alert">
              {errors.name}
            </p>
          ) : null}
        </div>

        <div className="community-field">
          <label htmlFor="community-description">Description</label>
          <textarea
            id="community-description"
            value={description}
            maxLength={communityDescriptionMaxLength}
            rows={4}
            placeholder="What is this space about, and who is it for?"
            aria-invalid={Boolean(errors.description)}
            aria-describedby={
              errors.description ? "community-description-error" : "community-description-hint"
            }
            onChange={(event) => setDescription(event.target.value)}
          />
          <p className="community-field-hint" id="community-description-hint">
            {description.length}/{communityDescriptionMaxLength} characters. A clear purpose
            helps people choose the right space.
          </p>
          {errors.description ? (
            <p
              className="community-field-error"
              id="community-description-error"
              role="alert"
            >
              {errors.description}
            </p>
          ) : null}
        </div>

        <div className="community-field">
          <label htmlFor="community-tags">Tags</label>
          <input
            id="community-tags"
            value={tagsInput}
            maxLength={180}
            placeholder="wellbeing, slow living, support"
            aria-invalid={Boolean(errors.tags)}
            aria-describedby={errors.tags ? "community-tags-error" : "community-tags-hint"}
            onChange={(event) => setTagsInput(event.target.value)}
          />
          <p className="community-field-hint" id="community-tags-hint">
            Add up to 6 tags, separated by commas. These help people find the space and
            help us spot similar communities.
          </p>
          {errors.tags ? (
            <p className="community-field-error" id="community-tags-error" role="alert">
              {errors.tags}
            </p>
          ) : null}
        </div>

        {parsedTags.length ? (
          <div className="tag-row community-create-tag-preview" aria-label="Tags">
            {parsedTags.map((tag) => (
              <span className="tag" key={tag}>
                #{tag}
              </span>
            ))}
          </div>
        ) : null}

        <div className="community-field">
          <label htmlFor="community-visibility">Visibility</label>
          <select
            id="community-visibility"
            value={visibility}
            aria-describedby="community-visibility-hint"
            onChange={(event) => setVisibility(event.target.value as CommunityVisibility)}
          >
            <option value="public">Public</option>
            <option value="restricted">Verified Only</option>
            <option value="private">Private</option>
          </select>
          <p className="community-field-hint" id="community-visibility-hint">
            {visibilityHelp[visibility]}
          </p>
        </div>

        <div className="community-admin-preview">
          <h2>You will run this space</h2>
          <p>As the admin, you can:</p>
          <ul>
            {communityAdminCapabilities.map((capability) => (
              <li key={capability}>{capability}</li>
            ))}
          </ul>
        </div>

        <div className="community-create-actions">
          <button
            className="primary-action"
            type="submit"
            disabled={!ready || !user || creating || submitting}
          >
            Create community
          </button>
          <p className="community-create-status" aria-live="polite">
            {notice || (ready ? "" : "Loading existing communities…")}
          </p>
        </div>
      </form>

      {matches.length && pendingDraft ? (
        <SimilarCommunityDialog
          draftName={pendingDraft.name}
          matches={matches}
          onClose={() => {
            setMatches([]);
            setPendingDraft(null);
          }}
          onCreateAnyway={handleCreateAnyway}
        />
      ) : null}
    </section>
  );
}
