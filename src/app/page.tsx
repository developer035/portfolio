import { ContactProvider } from "@/components/contact/ContactProvider";
import { AchievementItem } from "@/components/feed/AchievementItem";
import { ExperienceItem } from "@/components/feed/ExperienceItem";
import { ProjectRow } from "@/components/feed/ProjectRow";
import { Tabs } from "@/components/feed/Tabs";
import { LeftRail } from "@/components/layout/LeftRail";
import { RightColumn } from "@/components/layout/RightColumn";
import { StickyHeaderShell } from "@/components/layout/StickyHeader";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { MotionProvider } from "@/components/motion/MotionProvider";
import { HireMeButton } from "@/components/profile/HireMeButton";
import { ProfileInfo } from "@/components/profile/ProfileInfo";
import { getSiteConfig } from "@/lib/config";
import { loadPortfolioContent } from "@/lib/content";

export default function HomePage() {
  const config = getSiteConfig();
  const content = loadPortfolioContent();
  const hideUnconfigured = config.appearance.hideUnconfigured;

  const featuredPanel = (
    <div>
      {content.featuredProjects.length > 0 ? (
        content.featuredProjects.map((project) => (
          <ProjectRow
            key={project.slug}
            project={project}
            hideUnconfigured={hideUnconfigured}
          />
        ))
      ) : (
        <p className="border-b border-[var(--divider)] px-4 py-8 font-body text-sm text-[var(--text-muted)] sm:px-6">
          No featured projects configured yet.
        </p>
      )}
    </div>
  );

  const projectsPanel = (
    <div>
      {content.allProjects.length > 0 ? (
        content.allProjects.map((project) => (
          <ProjectRow
            key={project.slug}
            project={project}
            hideUnconfigured={hideUnconfigured}
          />
        ))
      ) : (
        <p className="border-b border-[var(--divider)] px-4 py-8 font-body text-sm text-[var(--text-muted)] sm:px-6">
          No projects configured yet.
        </p>
      )}
    </div>
  );

  const experiencePanel = (
    <div>
      {content.experience.map((item) => (
        <ExperienceItem
          key={`${item.org}-${item.start}`}
          item={item}
          hideUnconfigured={hideUnconfigured}
        />
      ))}
    </div>
  );

  const achievementsPanel = (
    <div>
      {content.achievements.map((item) => (
        <AchievementItem key={item.title} item={item} />
      ))}
    </div>
  );

  return (
    <MotionProvider>
      <ContactProvider
        contactEmail={config.contact.email}
        turnstileSiteKey={config.turnstileSiteKey}
      >
        <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
          <ThemeToggle defaultTheme={config.appearance.defaultTheme} />

          <div className="mx-auto grid max-w-[1500px] grid-cols-1 lg:grid-cols-[250px_minmax(0,780px)_360px] lg:justify-center">
            <LeftRail config={config} />

            <main className="min-w-0 border-[var(--divider)] lg:border-x">
              <StickyHeaderShell ownerName={config.identity.name}>
                <ProfileInfo
                  config={config}
                  hireMeControl={
                    <HireMeButton size="md" label="Hire Me" subject="Hiring" observeVisibility />
                  }
                />

                <Tabs
                  featuredPanel={featuredPanel}
                  projectsPanel={projectsPanel}
                  experiencePanel={experiencePanel}
                  achievementsPanel={achievementsPanel}
                />
              </StickyHeaderShell>
            </main>

            <RightColumn
              experience={content.experience}
              achievements={content.achievements}
              stack={content.stack}
              hideUnconfigured={hideUnconfigured}
            />
          </div>
        </div>
      </ContactProvider>
    </MotionProvider>
  );
}
