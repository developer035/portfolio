import { ContactProvider } from "@/components/contact/ContactProvider";
import { AchievementItem } from "@/components/feed/AchievementItem";
import { ExperienceItem } from "@/components/feed/ExperienceItem";
import { FeaturedMediaCard } from "@/components/feed/FeaturedMediaCard";
import { ProjectDialogProvider } from "@/components/feed/ProjectDialogProvider";
import { ProjectRow } from "@/components/feed/ProjectRow";
import { Tabs } from "@/components/feed/Tabs";
import { LeftRail } from "@/components/layout/LeftRail";
import { MobileTopBarAndDrawer } from "@/components/layout/MobileTopBarAndDrawer";
import { RightColumn } from "@/components/layout/RightColumn";
import { ScrollPrompt } from "@/components/layout/ScrollPrompt";
import { StickyHeaderShell } from "@/components/layout/StickyHeader";
import { MotionProvider } from "@/components/motion/MotionProvider";
import { HireMeButton } from "@/components/profile/HireMeButton";
import { ProfileInfo } from "@/components/profile/ProfileInfo";
import { getSiteConfig } from "@/lib/config";
import { loadPortfolioContent } from "@/lib/content";

export default async function HomePage() {
  const config = await getSiteConfig();
  const content = await loadPortfolioContent();
  const hideUnconfigured = config.appearance.hideUnconfigured;

  const featuredPanel = (
    <div>
      {content.featuredFeed.length > 0 ? (
        content.featuredFeed.map((entry) => {
          if (entry.kind === "project") {
            return (
              <ProjectRow
                key={entry.slug}
                project={entry.project}
                hideUnconfigured={hideUnconfigured}
              />
            );
          }
          if (entry.kind === "experience") {
            return (
              <ExperienceItem
                key={entry.slug}
                item={entry.experience}
                hideUnconfigured={hideUnconfigured}
              />
            );
          }
          return <FeaturedMediaCard key={entry.slug} entry={entry} />;
        })
      ) : (
        <p className="border-b border-[var(--divider)] px-4 py-8 font-body text-sm text-[var(--text-muted)] sm:px-6">
          No featured items configured yet.
        </p>
      )}
    </div>
  );

  const projectsPanel = (
    <div>
      {content.allProjects.length > 0 ? (
        content.allProjects.map((project) => (
          <ProjectRow key={project.slug} project={project} hideUnconfigured={hideUnconfigured} />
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
        <ProjectDialogProvider>
          <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
            <div className="grid w-full grid-cols-1 lg:grid-cols-[minmax(240px,1fr)_minmax(0,780px)_minmax(360px,1.2fr)]">
              <MobileTopBarAndDrawer config={config} stack={content.stack} />
              <LeftRail config={config} />

              <main className="min-w-0 border-[var(--divider)] lg:border-x">
                <StickyHeaderShell ownerName={config.identity.name}>
                  <ProfileInfo
                    config={config}
                    hireMeControl={
                      <HireMeButton size="md" label="Hire Me" subject="Hiring" observeVisibility />
                    }
                  />

                  <ScrollPrompt direction="down" />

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
        </ProjectDialogProvider>
      </ContactProvider>
    </MotionProvider>
  );
}
