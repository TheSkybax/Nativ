export function ProfileAvatar({
  image,
  fallback,
  className = "avatar",
  alt = ""
}: {
  image?: string | null;
  fallback: string;
  className?: string;
  alt?: string;
}) {
  if (!image) {
    return <span className={className}>{fallback}</span>;
  }

  return (
    <span className={`${className} has-image`}>
      <img src={image} alt={alt} />
    </span>
  );
}
