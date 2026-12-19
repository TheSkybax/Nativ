import { afterEach, describe, expect, it, vi } from "vitest";
import {
  isProfileAvatarImage,
  parseProfileAvatarMap,
  prepareProfileAvatarImage,
  PROFILE_AVATAR_MAX_DATA_URL_LENGTH,
  readProfileAvatarImage,
  readProfileAvatarMap,
  serializeProfileAvatarMap,
  writeProfileAvatarImage
} from "./profile-avatar";

const savedPicture = "data:image/webp;base64,UklGRg==";
const otherPicture = "data:image/webp;base64,V2ViUA==";

function stubBrowserStorage(failWrites = false) {
  const values = new Map<string, string>();
  const localStorage = {
    getItem(key: string) {
      return values.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      if (failWrites) {
        throw new Error("Storage is full.");
      }
      values.set(key, value);
    }
  };
  vi.stubGlobal("window", { localStorage });
  return { localStorage, values };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("profile pictures", () => {
  it("keeps saved pictures per account and drops invalid entries", () => {
    const map = parseProfileAvatarMap(
      JSON.stringify({
        "user-1": savedPicture,
        "user-2": "javascript:alert(1)",
        "user-3": "data:text/html;base64,PHNjcmlwdD4=",
        "": savedPicture,
        "user-4": 42
      })
    );

    expect(map).toEqual({ "user-1": savedPicture });
  });

  it("handles empty or broken stored data", () => {
    expect(parseProfileAvatarMap(null)).toEqual({});
    expect(parseProfileAvatarMap("not json")).toEqual({});
    expect(parseProfileAvatarMap("[]")).toEqual({});
    expect(parseProfileAvatarMap(JSON.stringify({ "user-1": null }))).toEqual({});
  });

  it("refuses a picture over the stored size limit", () => {
    const tooLong = `data:image/webp;base64,${"A".repeat(PROFILE_AVATAR_MAX_DATA_URL_LENGTH)}`;

    expect(isProfileAvatarImage(tooLong)).toBe(false);
    expect(isProfileAvatarImage(savedPicture)).toBe(true);
  });

  it("round-trips a valid saved map", () => {
    const map = { "user-1": savedPicture, "user-3": savedPicture };

    expect(parseProfileAvatarMap(serializeProfileAvatarMap(map))).toEqual(map);
  });

  it("saves, keeps, and removes pictures for each account", () => {
    const { localStorage } = stubBrowserStorage();

    expect(writeProfileAvatarImage("user-1", savedPicture)).toBe(true);
    expect(writeProfileAvatarImage("user-3", otherPicture)).toBe(true);
    expect(readProfileAvatarImage("user-1")).toBe(savedPicture);
    expect(readProfileAvatarImage("user-3")).toBe(otherPicture);
    expect(readProfileAvatarMap()).toEqual({
      "user-1": savedPicture,
      "user-3": otherPicture
    });

    expect(writeProfileAvatarImage("user-1", null)).toBe(true);
    expect(readProfileAvatarImage("user-1")).toBeNull();
    expect(readProfileAvatarImage("user-3")).toBe(otherPicture);
    expect(localStorage.getItem("nativ-demo-profile-avatars")).toBe(
      JSON.stringify({ "user-3": otherPicture })
    );
  });

  it("refuses invalid pictures without changing storage", () => {
    const { localStorage } = stubBrowserStorage();

    expect(writeProfileAvatarImage("user-1", savedPicture)).toBe(true);
    expect(writeProfileAvatarImage("user-1", "javascript:alert(1)")).toBe(false);
    expect(readProfileAvatarImage("user-1")).toBe(savedPicture);
    expect(localStorage.getItem("nativ-demo-profile-avatars")).toBe(
      JSON.stringify({ "user-1": savedPicture })
    );
  });

  it("reports a full browser store instead of pretending to save", () => {
    stubBrowserStorage(true);

    expect(writeProfileAvatarImage("user-1", savedPicture)).toBe(false);
    expect(readProfileAvatarImage("user-1")).toBeNull();
  });

  it("refuses a file that is not an image before reading it", async () => {
    const file = new File(["hello"], "notes.txt", { type: "text/plain" });

    await expect(prepareProfileAvatarImage(file)).rejects.toThrow(
      '"notes.txt" is not an image.'
    );
  });
});
