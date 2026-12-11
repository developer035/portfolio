import { AchievementItem } from "@/components/feed/AchievementItem";
import { ExperienceItem } from "@/components/feed/ExperienceItem";
import { ViewAllButton } from "@/components/layout/ViewAllButton";
import { HireMeButton } from "@/components/profile/HireMeButton";
import { Divider } from "@/components/ui/Divider";
import { TechChip } from "@/components/ui/TechChip";
import type { Achievement, Experience, StackGroup, StackItem } from "@/lib/types";

const STACK_GROUP_META: readonly { group: StackGroup; label: string }[] = [
  { group: "mobile", label: "Mobile" },
  { group: "web", label: "Web" },
  { group: "backend", label: "Backend" },
  { group: "infra", label: "Infra" },
];

interface RightColumnProps {
  experience: Experience[];
  achievements: Achievement[];
  stack: StackItem[];
  hideUnconfigured: boolean;
}

export function RightColumn({
  experience,
  achievements,
  stack,
  hideUnconfigured,
}: RightColumnProps) {
  return (
    <aside
      aria-label="Experience, stack, achievements, and contact"
      className="no-scrollbar flex flex-col px-4 py-6 lg:sticky lg:top-0 lg:max-h-dvh lg:overflow-y-auto lg:pl-6 lg:pr-4 lg:py-6"
    >
      {/* Experience (compact) */}
      <section aria-labelledby="right-experience-heading">
        <div className="mb-3 flex items-baseline justify-between gap-2">
          <h2
            id="right-experience-heading"
            className="font-heading text-sm font-bold tracking-tight text-[var(--text)]"
          >
            Experience
          </h2>
          <ViewAllButton tab="experience" ariaLabel="View all experience in feed" />
        </div>

        <div className="divide-y divide-[var(--divider)]">
          {experience.map((item) => (
            <ExperienceItem
              key={`${item.org}-${item.start}`}
              item={item}
              compact
              hideUnconfigured={hideUnconfigured}
            />
          ))}
        </div>
      </section>

      <Divider className="my-3.5" />

      {/* Tech Stack — appears ONLY here */}
      <section aria-labelledby="right-stack-heading">
        <h2
          id="right-stack-heading"
          className="mb-3 font-heading text-sm font-bold tracking-tight text-[var(--text)]"
        >
          Tech Stack
        </h2>

        <div className="space-y-3">
          {STACK_GROUP_META.map(({ group, label }) => {
            const items = stack.filter((item) => item.group === group);
            if (items.length === 0) return null;

            return (
              <div key={group}>
                <p className="mb-1.5 font-heading text-[11px] font-medium tracking-wide text-[var(--text-muted)] uppercase">
                  {label}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {items.map((item) => (
                    <TechChip key={item.key} label={item.label} iconKey={item.icon} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <Divider className="my-3.5" />

      {/* Achievements (compact) */}
      <section aria-labelledby="right-achievements-heading">
        <div className="mb-3 flex items-baseline justify-between gap-2">
          <h2
            id="right-achievements-heading"
            className="font-heading text-sm font-bold tracking-tight text-[var(--text)]"
          >
            Achievements
          </h2>
          <ViewAllButton tab="achievements" ariaLabel="View all achievements in feed" />
        </div>

        <div className="divide-y divide-[var(--divider)]">
          {achievements.map((item) => (
            <AchievementItem key={item.title} item={item} compact />
          ))}
        </div>
      </section>

      <Divider className="my-3.5" />

      {/* Contact call-to-action */}
      <section aria-labelledby="right-contact-heading" className="pb-2">
        <h2
          id="right-contact-heading"
          className="font-heading text-sm font-bold tracking-tight text-[var(--text)]"
        >
          Let&apos;s Build Something
        </h2>
        <p className="mt-1.5 font-body text-xs leading-relaxed text-[var(--text-muted)]">
          Open to internships, full-time roles and collaborative projects.
        </p>
        <div className="mt-3">
          <HireMeButton size="sm" label="Get in Touch" subject="" />
        </div>
      </section>
    </aside>
  );
}
