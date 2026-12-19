import { getImageFileError } from "./post-images";

export const PROFILE_AVATAR_STORAGE_KEY = "nativ-demo-profile-avatars";
export const PROFILE_AVATAR_MAX_DATA_URL_LENGTH = 300_000;

const profileAvatarSize = 256;
const startQuality = 0.86;
const minQuality = 0.4;
const qualityStep = 0.08;

export type ProfileAvatarMap = Record<string, string>;

export function isProfileAvatarImage(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= PROFILE_AVATAR_MAX_DATA_URL_LENGTH &&
    /^data:image\/[a-z0-9.+-]+;base64,[a-z0-9+/]+={0,2}$/i.test(value)
  );
}

export function parseProfileAvatarMap(raw: string | null): ProfileAvatarMap {
  if (!raw) {
    return {};
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }

    const map: ProfileAvatarMap = {};
    for (const [accountId, image] of Object.entries(parsed)) {
      if (accountId && isProfileAvatarImage(image)) {
        map[accountId] = image;
      }
    }
    return map;
  } catch {
    return {};
  }
}

export function serializeProfileAvatarMap(map: ProfileAvatarMap) {
  return JSON.stringify(map);
}

export function readProfileAvatarMap(): ProfileAvatarMap {
  if (typeof window === "undefined") {
    return {};
  }

  try {
    return parseProfileAvatarMap(window.localStorage.getItem(PROFILE_AVATAR_STORAGE_KEY));
  } catch {
    return {};
  }
}

export function readProfileAvatarImage(accountId: string): string | null {
  return readProfileAvatarMap()[accountId] ?? null;
}

/**
 * Saves or removes one account's picture. Returns false when the browser will
 * not store it, so the editor can keep the picture pending instead of
 * pretending it was saved.
 */
export function writeProfileAvatarImage(accountId: string, image: string | null): boolean {
  if (typeof window === "undefined" || !accountId) {
    return false;
  }

  if (image !== null && !isProfileAvatarImage(image)) {
    return false;
  }

  try {
    const current = readProfileAvatarMap();
    if (image === null) {
      delete current[accountId];
    } else {
      current[accountId] = image;
    }
    window.localStorage.setItem(
      PROFILE_AVATAR_STORAGE_KEY,
      serializeProfileAvatarMap(current)
    );
    return true;
  } catch {
    return false;
  }
}

function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("That picture could not be read. Try another file."));
      }
    };
    reader.onerror = () => reject(new Error("That picture could not be read. Try another file."));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("That picture could not be read. Try another file."));
    image.src = src;
  });
}

/**
 * Crops a picture to a square from its center and stores a small copy, so it
 * fits in browser storage and stays sharp at profile and header sizes.
 */
export async function prepareProfileAvatarImage(file: File): Promise<string> {
  const fileError = getImageFileError(file);
  if (fileError) {
    throw new Error(fileError);
  }

  const source = await readFileAsDataUrl(file);
  const image = await loadImage(source);
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  if (!width || !height) {
    throw new Error("That picture could not be read. Try another file.");
  }

  const side = Math.min(width, height);
  const sourceX = Math.max(0, (width - side) / 2);
  const sourceY = Math.max(0, (height - side) / 2);
  const canvas = document.createElement("canvas");
  canvas.width = profileAvatarSize;
  canvas.height = profileAvatarSize;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("That picture could not be prepared. Try another file.");
  }

  function drawPicture() {
    if (!context) {
      return;
    }
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(
      image,
      sourceX,
      sourceY,
      side,
      side,
      0,
      0,
      profileAvatarSize,
      profileAvatarSize
    );
  }

  let prepared: string;
  try {
    drawPicture();
    let format = "image/webp";
    let quality = startQuality;
    prepared = canvas.toDataURL(format, quality);
    if (!prepared.startsWith("data:image/webp")) {
      format = "image/jpeg";
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, profileAvatarSize, profileAvatarSize);
      drawPicture();
      prepared = canvas.toDataURL(format, quality);
    }
    while (
      prepared.length > PROFILE_AVATAR_MAX_DATA_URL_LENGTH &&
      quality > minQuality
    ) {
      quality -= qualityStep;
      prepared = canvas.toDataURL(format, quality);
    }
  } catch {
    throw new Error("That picture could not be prepared. Try another file.");
  }

  if (!isProfileAvatarImage(prepared)) {
    throw new Error("That picture is too large. Try a smaller picture.");
  }
  return prepared;
}
