export type PostImage = {
  url: string;
  alt?: string;
};

/** Largest image file a post may carry. */
export const maxPostImageBytes = 20 * 1024 * 1024;

/** Describes why an upload is refused, or null when the file is allowed. */
export function getImageFileError(file: { name: string; type: string; size: number }): string | null {
  if (!file.type.startsWith("image/")) {
    return `"${file.name}" is not an image.`;
  }

  if (file.size > maxPostImageBytes) {
    return `"${file.name}" is larger than ${maxPostImageBytes / (1024 * 1024)} MB.`;
  }

  return null;
}

/** Moves through a circular list of images and keeps the index in range. */
export function getAdjacentImageIndex(current: number, direction: -1 | 1, length: number) {
  if (length <= 0) {
    return 0;
  }

  return (current + direction + length) % length;
}
