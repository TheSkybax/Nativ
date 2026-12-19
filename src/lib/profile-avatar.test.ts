import { describe, expect, it } from "vitest";
import {
  isProfileAvatarImage,
  parseProfileAvatarMap,
  prepareProfileAvatarImage,
  PROFILE_AVATAR_MAX_DATA_URL_LENGTH,
  serializeProfileAvatarMap
} from "./profile-avatar";

const savedPicture = "data:image/webp;base64,UklGRg==";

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

  it("refuses a file that is not an image before reading it", async () => {
    const file = new File(["hello"], "notes.txt", { type: "text/plain" });

    await expect(prepareProfileAvatarImage(file)).rejects.toThrow(
      '"notes.txt" is not an image.'
    );
  });
});
