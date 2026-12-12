import type { ReactNode } from "react";

interface MaybeLinkProps {
  href?: string;
  hideUnconfigured?: boolean;
  external?: boolean;
  className?: string;
  activeClassName?: string;
  inertClassName?: string;
  title?: string;
  unconfiguredTitle?: string;
  ariaLabel?: string;
  children: ReactNode;
}

/**
 * Renders a link when `href` is configured, or an inert `aria-disabled="true"` element
 * when missing (unless `hideUnconfigured` is true, in which case nothing is rendered).
 */
export function MaybeLink({
  href,
  hideUnconfigured = false,
  external = false,
  className = "",
  activeClassName = "",
  inertClassName = "",
  title,
  unconfiguredTitle = "Not configured yet",
  ariaLabel,
  children,
}: MaybeLinkProps) {
  const cleanHref = href?.trim() ?? "";

  if (!cleanHref) {
    if (hideUnconfigured) {
      return null;
    }

    return (
      <span
        role="link"
        aria-disabled="true"
        aria-label={ariaLabel}
        title={unconfiguredTitle}
        className={`cursor-not-allowed text-[var(--text-inert)] ${className} ${inertClassName}`.trim()}
      >
        {children}
      </span>
    );
  }

  const activeClasses = `${className} ${activeClassName}`.trim();

  if (external) {
    return (
      <a
        href={cleanHref}
        target="_blank"
        rel="noopener noreferrer"
        title={title}
        aria-label={ariaLabel}
        className={activeClasses}
      >
        {children}
      </a>
    );
  }

  return (
    <a href={cleanHref} title={title} aria-label={ariaLabel} className={activeClasses}>
      {children}
    </a>
  );
}
