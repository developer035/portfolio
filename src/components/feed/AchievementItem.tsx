import { Award, Medal, Trophy } from "lucide-react";
import type { Achievement, AchievementIcon } from "@/lib/types";

function renderAchievementIcon(icon: AchievementIcon | undefined, highlight: boolean | undefined) {
  const colorClass = highlight ? "text-[var(--accent)]" : "text-[var(--text-muted)]";
  const sizeClass = "h-4 w-4 shrink-0";

  if (icon === "trophy" || highlight) {
    return <Trophy className={`${sizeClass} ${colorClass}`} aria-hidden="true" />;
  }
  if (icon === "medal") {
    return <Medal className={`${sizeClass} ${colorClass}`} aria-hidden="true" />;
  }
  return <Award className={`${sizeClass} ${colorClass}`} aria-hidden="true" />;
}

interface AchievementItemProps {
  item: Achievement;
  compact?: boolean;
}

export function AchievementItem({ item, compact = false }: AchievementItemProps) {
  if (compact) {
    return (
      <div className="flex items-start gap-2.5 py-2 first:pt-0 last:pb-0">
        <span className="mt-0.5">{renderAchievementIcon(item.icon, item.highlight)}</span>
        <div className="min-w-0 flex-1">
          <p className="font-heading text-xs font-semibold text-[var(--text)]">{item.title}</p>
          {item.detail ? (
            <p className="mt-0.5 font-body text-xs text-[var(--text-muted)]">{item.detail}</p>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <article className="border-b border-[var(--divider)] px-4 py-4 transition-colors duration-150 hover:bg-[var(--hover)] sm:px-6">
      <div className="flex items-start gap-3">
        <span className="mt-0.5">{renderAchievementIcon(item.icon, item.highlight)}</span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-heading text-[15px] font-semibold text-[var(--text)]">
              {item.title}
            </h3>
            {item.year ? (
              <span className="font-heading text-xs text-[var(--text-muted)]">{item.year}</span>
            ) : null}
          </div>
          {item.detail ? (
            <p className="mt-1 font-body text-sm text-[var(--text-muted)]">{item.detail}</p>
          ) : null}
        </div>
      </div>
    </article>
  );
}
