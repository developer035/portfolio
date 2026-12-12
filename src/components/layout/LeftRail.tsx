import { GithubActivity } from "@/components/layout/GithubActivity";
import { SidebarSlot } from "@/components/layout/SidebarSlot";
import { SocialLinksNav } from "@/components/layout/SocialLinksNav";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { Divider } from "@/components/ui/Divider";
import type { SiteConfig } from "@/lib/types";

interface LeftRailProps {
  config: SiteConfig;
}

export function LeftRail({ config }: LeftRailProps) {
  const { appearance, slot } = config;

  return (
    <aside
      aria-label="Theme and social links"
      className="no-scrollbar hidden flex-col px-4 py-6 lg:flex lg:sticky lg:top-0 lg:min-h-dvh lg:max-h-dvh lg:overflow-y-auto lg:px-4 lg:py-6"
    >
      {/* Top-left theme switcher */}
      <div className="flex items-center">
        <ThemeToggle defaultTheme={appearance.defaultTheme} />
      </div>

      <Divider className="my-4" />

      {/* Social links — appear only in the left rail */}
      <SocialLinksNav
        socialLinks={config.socialLinks}
        hideUnconfigured={appearance.hideUnconfigured}
      />

      <GithubActivity
        username={config.integrations.githubUsername}
        defaultTheme={appearance.defaultTheme}
        headingId="left-rail-github-activity-heading"
      />

      {/* Reserved empty space bottom-left */}
      <SidebarSlot slot={slot} />
    </aside>
  );
}
