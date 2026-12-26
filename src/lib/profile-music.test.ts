import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AUDIUS_BROWSE_QUERY,
  clearAudiusSearchCache,
  getAudiusStreamUrl,
  normalizeAudiusTrack,
  parseProfileMusicSelection,
  searchAudiusTracks,
  toProfileMusicSelection,
  toProfileMusicTrack,
  type ProfileMusicSelection
} from "./profile-music";

const selection: ProfileMusicSelection = {
  trackId: "ng9rl",
  title: "lofi type beat",
  artist: "[bsdu]",
  url: "https://audius.co/bsdu/lofi-type-beat-14815",
  license: "CC BY"
};

function rawTrack(overrides: Record<string, unknown> = {}) {
  return {
    id: "ng9rl",
    title: "lofi type beat",
    license: "Attribution CC BY",
    is_streamable: true,
    is_stream_gated: false,
    permalink: "/bsdu/lofi-type-beat-14815",
    user: { name: "[bsdu]", handle: "bsdu" },
    allowed_api_keys: null,
    ...overrides
  };
}

function jsonResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body
  } as unknown as Response;
}

beforeEach(() => {
  clearAudiusSearchCache();
  vi.stubEnv("NEXT_PUBLIC_AUDIUS_API_KEY", "");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("Audius profile music catalog", () => {
  it("builds the official stream endpoint from a track ID and optional public key", () => {
    expect(getAudiusStreamUrl("ng9rl", null)).toBe(
      "https://api.audius.co/v1/tracks/ng9rl/stream"
    );
    expect(getAudiusStreamUrl("ng9rl", " public-key ")).toBe(
      "https://api.audius.co/v1/tracks/ng9rl/stream?api_key=public-key"
    );
    expect(getAudiusStreamUrl("../bad", null)).toBe("");
    expect(AUDIUS_BROWSE_QUERY).toBe("cc by");
  });

  it("allows only commercial-use license metadata and normalizes the license label", () => {
    const cases = [
      ["Attribution CC BY", "CC BY", "https://creativecommons.org/licenses/by/4.0/"],
      [
        "Attribution-ShareAlike CC BY-SA",
        "CC BY-SA",
        "https://creativecommons.org/licenses/by-sa/4.0/"
      ],
      [
        "Attribution ShareAlike CC BY-SA",
        "CC BY-SA",
        "https://creativecommons.org/licenses/by-sa/4.0/"
      ],
      [
        "Attribution-NoDerivs CC BY-ND",
        "CC BY-ND",
        "https://creativecommons.org/licenses/by-nd/4.0/"
      ]
    ] as const;

    for (const [rawLicense, label, licenseUrl] of cases) {
      expect(normalizeAudiusTrack(rawTrack({ license: rawLicense }))).toMatchObject({
        trackId: "ng9rl",
        title: "lofi type beat",
        artist: "[bsdu]",
        url: "https://audius.co/bsdu/lofi-type-beat-14815",
        license: label,
        licenseUrl,
        src: "https://api.audius.co/v1/tracks/ng9rl/stream"
      });
    }
  });

  it("drops All Rights Reserved, NonCommercial, missing, and unknown licenses", () => {
    const rejected = [
      "All rights reserved",
      "Attribution-NonCommercial CC BY-NC",
      "Attribution-NonCommercial-ShareAlike CC BY-NC-SA",
      "Attribution-NonCommercial-NoDerivs CC BY-NC-ND",
      "CC BY",
      "Attribution CC0",
      null,
      undefined
    ];

    for (const license of rejected) {
      expect(normalizeAudiusTrack(rawTrack({ license }))).toBeNull();
    }
  });

  it("drops gated, non-streamable, key-locked, uncredited, and unsafe tracks", () => {
    expect(normalizeAudiusTrack(rawTrack({ is_streamable: false }))).toBeNull();
    expect(normalizeAudiusTrack(rawTrack({ is_stream_gated: true }))).toBeNull();
    expect(normalizeAudiusTrack(rawTrack({ allowed_api_keys: ["some-key"] }))).toBeNull();
    expect(normalizeAudiusTrack(rawTrack({ user: null }))).toBeNull();
    expect(normalizeAudiusTrack(rawTrack({ title: "   " }))).toBeNull();
    expect(normalizeAudiusTrack(rawTrack({ id: "../bad" }))).toBeNull();
    expect(normalizeAudiusTrack(rawTrack({ permalink: "//evil.example/track" }))).toBeNull();
    expect(normalizeAudiusTrack(rawTrack({ permalink: "https://evil.example/track" }))).toBeNull();
    expect(normalizeAudiusTrack(rawTrack({ permalink: "/" }))).toBeNull();
    expect(
      normalizeAudiusTrack(rawTrack({ permalink: "/bsdu/lofi-type-beat-14815?ref=search" }))
    ).toBeNull();
    expect(
      normalizeAudiusTrack(rawTrack({ permalink: "/bsdu/lofi-type-beat-14815#comments" }))
    ).toBeNull();
    expect(normalizeAudiusTrack(null)).toBeNull();
  });

  it("stores and parses only the allowlisted attribution fields", () => {
    const parsed = parseProfileMusicSelection({
      ...selection,
      src: "https://example.com/should-not-be-saved.mp3",
      licenseUrl: "https://example.com/should-not-be-saved"
    });

    expect(parsed).toEqual(selection);
    expect(parseProfileMusicSelection({ ...selection, license: "All rights reserved" })).toBeNull();
    expect(
      parseProfileMusicSelection({ ...selection, url: "https://audius.co.evil.example/track" })
    ).toBeNull();
    expect(parseProfileMusicSelection({ ...selection, trackId: "../bad" })).toBeNull();
    expect(parseProfileMusicSelection(null)).toBeNull();
  });

  it("adds derived stream and license links without changing the saved selection", () => {
    const track = toProfileMusicTrack(selection);

    expect(track).toEqual({
      ...selection,
      src: "https://api.audius.co/v1/tracks/ng9rl/stream",
      licenseUrl: "https://creativecommons.org/licenses/by/4.0/"
    });
    expect(toProfileMusicSelection(track!)).toEqual(selection);
    expect(toProfileMusicTrack(null)).toBeNull();
  });
});

describe("Audius catalog search", () => {
  it("searches relevant and recent results, filters licenses, and removes duplicates", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
      const sort = new URL(String(input)).searchParams.get("sort_method");
      if (sort === "relevant") {
        return jsonResponse({
          data: [
            rawTrack(),
            rawTrack({ id: "blocked1", title: "All rights track", license: "All rights reserved" })
          ]
        });
      }

      return jsonResponse({
        data: [
          rawTrack(),
          rawTrack({
            id: "share1",
            title: "Share alike",
            license: "Attribution-ShareAlike CC BY-SA",
            permalink: "/artist/share-alike"
          }),
          rawTrack({
            id: "share2",
            title: "Share alike live spelling",
            license: "Attribution ShareAlike CC BY-SA",
            permalink: "/artist/share-alike-live"
          }),
          rawTrack({ id: "gated1", title: "Gated", is_stream_gated: true })
        ]
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const tracks = await searchAudiusTracks(" lofi ", { apiKey: null });

    expect(tracks.map((track) => track.trackId)).toEqual(["ng9rl", "share1", "share2"]);
    expect(tracks[1]).toMatchObject({
      license: "CC BY-SA",
      src: "https://api.audius.co/v1/tracks/share1/stream",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/"
    });
    expect(tracks[2]).toMatchObject({
      license: "CC BY-SA",
      src: "https://api.audius.co/v1/tracks/share2/stream",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/"
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const urls = fetchMock.mock.calls.map(([input]) => new URL(String(input)));
    expect(urls.map((url) => `${url.origin}${url.pathname}`)).toEqual([
      "https://api.audius.co/v1/tracks/search",
      "https://api.audius.co/v1/tracks/search"
    ]);
    expect(urls.map((url) => url.searchParams.get("query"))).toEqual(["lofi", "lofi"]);
    expect(urls.map((url) => url.searchParams.get("limit"))).toEqual(["100", "100"]);
    expect(urls.map((url) => url.searchParams.get("sort_method"))).toEqual(["relevant", "recent"]);
    const headers = fetchMock.mock.calls[0]?.[1]?.headers as Record<string, string>;
    expect(headers["x-api-key"]).toBeUndefined();
  });

  it("sends the optional public API key in the x-api-key header", async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) =>
      jsonResponse({ data: [rawTrack()] })
    );
    vi.stubGlobal("fetch", fetchMock);

    await searchAudiusTracks("lofi", { apiKey: " public-key " });

    for (const [, init] of fetchMock.mock.calls) {
      expect((init?.headers as Record<string, string>)["x-api-key"]).toBe("public-key");
    }
  });

  it("caches only the filtered results and reuses them for the same query", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        data: [
          rawTrack(),
          rawTrack({ id: "blocked1", title: "Blocked", license: "All rights reserved" })
        ]
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    const first = await searchAudiusTracks("lofi", { apiKey: null });
    first.push(toProfileMusicTrack(selection)!);
    const second = await searchAudiusTracks("LOFI", { apiKey: null });

    expect(second).toHaveLength(1);
    expect(second[0]?.trackId).toBe("ng9rl");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("uses the other sort when one request fails and reports failure when both fail", async () => {
    const partialFetch = vi.fn(async (input: RequestInfo | URL) => {
      const sort = new URL(String(input)).searchParams.get("sort_method");
      if (sort === "recent") {
        throw new Error("recent failed");
      }
      return jsonResponse({ data: [rawTrack()] });
    });
    vi.stubGlobal("fetch", partialFetch);

    await expect(searchAudiusTracks("lofi", { apiKey: null })).resolves.toHaveLength(1);
    // A partial result is returned but not cached, so a retry asks both sorts again.
    await expect(searchAudiusTracks("lofi", { apiKey: null })).resolves.toHaveLength(1);
    expect(partialFetch).toHaveBeenCalledTimes(4);

    clearAudiusSearchCache();
    const failingFetch = vi.fn(async () => jsonResponse({}, 500));
    vi.stubGlobal("fetch", failingFetch);
    await expect(searchAudiusTracks("jazz", { apiKey: null })).rejects.toThrow(
      "Audius search failed with status 500."
    );
  });

  it("does not request empty queries and stops on an aborted signal", async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.signal?.aborted) {
        const error = new Error("aborted");
        error.name = "AbortError";
        throw error;
      }
      return jsonResponse({ data: [] });
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(searchAudiusTracks("   ", { apiKey: null })).resolves.toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();

    const controller = new AbortController();
    controller.abort();
    await expect(
      searchAudiusTracks("lofi", { apiKey: null, signal: controller.signal })
    ).rejects.toMatchObject({ name: "AbortError" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
