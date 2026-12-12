import type { ReactNode } from "react";
import { MaybeLink } from "@/components/ui/MaybeLink";

interface TextLinkProps {
  href?: string;
  hideUnconfigured?: boolean;
  external?: boolean;
  className?: string;
  unconfiguredTitle?: string;
  children: ReactNode;
}

export function TextLink({
  href,
  hideUnconfigured = false,
  external = false,
  className = "",
  unconfiguredTitle = "Not configured yet",
  children,
}: TextLinkProps) {
  return (
    <MaybeLink
      href={href}
      hideUnconfigured={hideUnconfigured}
      external={external}
      unconfiguredTitle={unconfiguredTitle}
      className={`inline-flex items-center gap-1 font-heading text-xs font-medium underline-offset-4 transition-colors duration-150 ${className}`.trim()}
      activeClassName="text-[var(--text-muted)] group-hover:text-[var(--link)] group-focus-within:text-[var(--link)] hover:underline"
      inertClassName="hover:no-underline"
    >
      {children}
    </MaybeLink>
  );
}
