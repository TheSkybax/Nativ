export type PostImage = {
  url: string;
  alt?: string;
};

/** Moves through a circular list of images and keeps the index in range. */
export function getAdjacentImageIndex(current: number, direction: -1 | 1, length: number) {
  if (length <= 0) {
    return 0;
  }

  return (current + direction + length) % length;
}
