import { ArrowUpRight, Code2 } from "lucide-react";
import Image from "next/image";
import { MaybeLink } from "@/components/ui/MaybeLink";
import { TechChip } from "@/components/ui/TechChip";
import { TextLink } from "@/components/ui/TextLink";
import type { Project } from "@/lib/types";

interface ProjectRowProps {
  project: Project;
  hideUnconfigured: boolean;
}

export function ProjectRow({ project, hideUnconfigured }: ProjectRowProps) {
  const primaryUrl = project.links?.live || project.links?.github || "";
  const liveUrl = project.links?.live || "";
  const githubUrl = project.links?.github || "";
  const otherLinks = project.links?.other ?? [];

  return (
    <article className="border-b border-[var(--divider)] px-4 py-5 transition-colors duration-150 hover:bg-[var(--hover)] sm:px-6">
      <div className="flex items-start gap-3.5">
        {/* Project icon */}
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-none bg-[var(--chip)] text-[var(--text-muted)]">
          {project.icon ? (
            <Image
              src={project.icon}
              alt={`${project.name} icon`}
              width={36}
              height={36}
              loading="lazy"
              className="h-9 w-9 rounded-none object-cover"
            />
          ) : (
            <Code2 className="h-4 w-4" aria-hidden="true" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          {/* Header row: name + external indicator + optional metadata */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <h3 className="font-heading text-[15px] font-semibold tracking-tight text-[var(--text)]">
                {project.name}
              </h3>

              <MaybeLink
                href={primaryUrl}
                hideUnconfigured={hideUnconfigured}
                external
                ariaLabel={
                  primaryUrl
                    ? `Open ${project.name} (opens in a new tab)`
                    : `${project.name} link not configured yet`
                }
                className="inline-flex items-center text-[var(--text-muted)] transition-colors duration-150 hover:text-[var(--text)]"
                inertClassName="text-[var(--text-inert)]"
              >
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </MaybeLink>
            </div>

            {project.status || project.year ? (
              <span className="font-heading text-xs text-[var(--text-muted)]">
                {[project.status, project.year].filter(Boolean).join(" · ")}
              </span>
            ) : null}
          </div>

          {/* 1-2 line summary */}
          {project.summary ? (
            <p className="mt-1.5 line-clamp-2 font-body text-sm leading-relaxed text-[var(--text-muted)]">
              {project.summary}
            </p>
          ) : !hideUnconfigured ? (
            <p className="mt-1.5 font-body text-sm italic text-[var(--text-inert)]">
              Description not configured yet.
            </p>
          ) : null}

          {/* Optional lazy-loaded project thumbnail */}
          {project.thumbnail ? (
            <div className="mt-3 overflow-hidden rounded-none bg-[var(--bg-subtle)]">
              <Image
                src={project.thumbnail}
                alt={`${project.name} preview`}
                width={720}
                height={405}
                loading="lazy"
                sizes="(max-width: 1024px) 100vw, 660px"
                className="h-auto w-full rounded-none object-cover"
              />
            </div>
          ) : null}

          {/* Tech chips */}
          {project.tech.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {project.tech.map((techName) => (
                <TechChip key={techName} label={techName} />
              ))}
            </div>
          ) : null}

          {/* Live / GitHub / Other text links */}
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <TextLink
              href={liveUrl}
              hideUnconfigured={hideUnconfigured}
              external
              unconfiguredTitle="Live URL not configured yet"
            >
              <span>Live</span>
              <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
            </TextLink>

            <TextLink
              href={githubUrl}
              hideUnconfigured={hideUnconfigured}
              external
              unconfiguredTitle="GitHub repository URL not configured yet"
            >
              <span>GitHub</span>
              <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
            </TextLink>

            {otherLinks.map((other) => (
              <TextLink
                key={other.label}
                href={other.url}
                hideUnconfigured={hideUnconfigured}
                external
              >
                <span>{other.label}</span>
                <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
              </TextLink>
            ))}
          </div>
        </div>
      </div>
    </article>
  );
}
