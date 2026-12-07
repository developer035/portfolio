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
      className={`inline-flex items-center gap-1 font-heading text-xs font-medium text-[var(--link)] underline-offset-4 hover:underline ${className}`.trim()}
      inertClassName="text-[var(--text-inert)] hover:no-underline"
    >
      {children}
    </MaybeLink>
  );
}
