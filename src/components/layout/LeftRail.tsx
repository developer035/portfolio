import { ArrowUpRight, Code2 } from "lucide-react";
import { SidebarSlot } from "@/components/layout/SidebarSlot";
import { BrandIcon } from "@/components/ui/BrandIcon";
import { Divider } from "@/components/ui/Divider";
import { MaybeLink } from "@/components/ui/MaybeLink";
import type { SiteConfig } from "@/lib/types";

interface LeftRailProps {
  config: SiteConfig;
}

export function LeftRail({ config }: LeftRailProps) {
  const { identity, socialLinks, appearance, slot } = config;

  return (
    <aside
      aria-label="Identity and social links"
      className="flex flex-col px-4 py-6 lg:sticky lg:top-0 lg:h-dvh lg:px-5 lg:py-6"
    >
      {/* Top-left identity: </> mark, name, designation */}
      <div className="flex items-start gap-2.5">
        <span
          aria-hidden="true"
          className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center bg-[var(--chip)] text-[var(--accent)]"
        >
          <Code2 className="h-3.5 w-3.5" />
        </span>
        <div className="min-w-0">
          <p className="truncate font-heading text-sm font-bold tracking-tight text-[var(--text)]">
            {identity.name}
          </p>
          <p className="mt-0.5 font-heading text-xs leading-snug text-[var(--text-muted)]">
            {identity.designation}
          </p>
        </div>
      </div>

      <Divider className="my-5" />

      {/* Social links — appear only in the left rail */}
      <nav aria-label="Social links" className="flex flex-col gap-1">
        {socialLinks.map((item) => (
          <MaybeLink
            key={item.platform}
            href={item.url}
            hideUnconfigured={appearance.hideUnconfigured}
            external
            ariaLabel={item.url ? `${item.label} (opens in a new tab)` : `${item.label} (not configured yet)`}
            className="group flex items-center justify-between rounded-none px-2 py-2 font-heading text-sm font-medium text-[var(--text)] transition-colors duration-150 hover:bg-[var(--hover)]"
            inertClassName="text-[var(--text-inert)] hover:bg-transparent"
          >
            <span className="flex items-center gap-2.5">
              <BrandIcon
                name={item.platform}
                className={
                  item.url
                    ? "h-4 w-4 text-[var(--text-muted)] transition-colors duration-150 group-hover:text-[var(--text)]"
                    : "h-4 w-4 text-[var(--text-inert)]"
                }
              />
              <span>{item.label}</span>
            </span>
            <ArrowUpRight
              aria-hidden="true"
              className={
                item.url
                  ? "h-3.5 w-3.5 text-[var(--text-muted)] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--text)]"
                  : "h-3.5 w-3.5 text-[var(--text-inert)]"
              }
            />
          </MaybeLink>
        ))}
      </nav>

      {/* Availability indicator */}
      {identity.availabilityShow && identity.availabilityText ? (
        <div className="mt-5 flex items-center gap-2 px-2">
          <span
            aria-hidden="true"
            className="inline-block h-2 w-2 shrink-0 rounded-full bg-[var(--status-ok)]"
          />
          <span className="font-heading text-xs leading-snug text-[var(--text-muted)]">
            {identity.availabilityText}
          </span>
        </div>
      ) : null}

      {/* Reserved empty space bottom-left */}
      <SidebarSlot slot={slot} />
    </aside>
  );
}
