import Link from "next/link";

export function SignInPrompt({
  title,
  description,
  actionLabel = "Sign in",
  eyebrow = "Members only"
}: {
  title: string;
  description: string;
  actionLabel?: string;
  eyebrow?: string;
}) {
  return (
    <section className="sign-in-prompt panel">
      <div className="sign-in-prompt-mark" aria-hidden="true">n</div>
      <div className="sign-in-prompt-copy">
        <p className="eyebrow">{eyebrow}</p>
        <h2>{title}</h2>
        <p className="muted">{description}</p>
      </div>
      <Link className="primary-action sign-in-prompt-action" href="/login">
        {actionLabel}
      </Link>
    </section>
  );
}
