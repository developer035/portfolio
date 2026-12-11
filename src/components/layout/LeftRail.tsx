import { ArrowUpRight } from "lucide-react";
import { SidebarSlot } from "@/components/layout/SidebarSlot";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { BrandIcon } from "@/components/ui/BrandIcon";
import { Divider } from "@/components/ui/Divider";
import { MaybeLink } from "@/components/ui/MaybeLink";
import type { SiteConfig } from "@/lib/types";

interface LeftRailProps {
  config: SiteConfig;
}

export function LeftRail({ config }: LeftRailProps) {
  const { socialLinks, appearance, slot } = config;

  return (
    <aside
      aria-label="Theme and social links"
      className="no-scrollbar flex flex-col px-4 py-6 lg:sticky lg:top-0 lg:min-h-dvh lg:max-h-dvh lg:overflow-y-auto lg:px-4 lg:py-6"
    >
      {/* Top-left theme switcher */}
      <div className="flex items-center">
        <ThemeToggle defaultTheme={appearance.defaultTheme} />
      </div>

      <Divider className="my-4" />

      {/* Social links — appear only in the left rail */}
      <nav aria-label="Social links" className="mx-auto flex w-full max-w-[230px] flex-col gap-1">
        {socialLinks.map((item) => (
          <MaybeLink
            key={item.key}
            href={item.url}
            hideUnconfigured={appearance.hideUnconfigured}
            external
            ariaLabel={
              item.url ? `${item.label} (opens in a new tab)` : `${item.label} (not configured yet)`
            }
            className="group -mx-2 flex items-center justify-between rounded-none px-2 py-2 font-heading text-sm font-medium text-[var(--text)] transition-colors duration-150 hover:bg-[var(--hover)]"
            inertClassName="text-[var(--text-inert)] hover:bg-transparent"
          >
            <span className="flex items-center gap-2.5">
              <BrandIcon
                name={item.icon}
                fallback="globe"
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

      {/* Reserved empty space bottom-left */}
      <SidebarSlot slot={slot} />
    </aside>
  );
}
