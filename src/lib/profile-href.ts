export function getProfileHref(userId: string) {
  return `/profile?user=${encodeURIComponent(userId)}`;
}
