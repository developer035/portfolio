"use client";

import { m, useReducedMotion } from "framer-motion";
import { ArrowUpRight, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { Divider } from "@/components/ui/Divider";
import { FormattedText } from "@/components/ui/FormattedText";
import type { Project } from "@/lib/types";

interface ProjectDialogProps {
  isOpen: boolean;
  sessionId: number;
  project: Project | null;
  onClose: () => void;
}

export function ProjectDialog({ isOpen, sessionId, project, onClose }: ProjectDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  const details = project?.details;
  const stack = details?.fullTech && details.fullTech.length > 0 ? details.fullTech : project?.tech;
  const liveUrl = project?.links?.live?.trim() ?? "";
  const githubUrl = project?.links?.github?.trim() ?? "";
  const otherLinks = project?.links?.other?.filter((link) => link.url.trim().length > 0) ?? [];
  const metaParts = [project?.status, project?.year].filter(Boolean);

  return (
    <dialog
      ref={dialogRef}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) {
          onClose();
        }
      }}
      aria-labelledby="project-dialog-title"
      className="m-auto max-h-[86dvh] w-[calc(100%-2rem)] max-w-2xl overflow-hidden rounded-none bg-[var(--bg-subtle)] p-0 text-[var(--text)]"
    >
      {isOpen && project && details ? (
        <m.div
          key={`${project.slug}-${sessionId}`}
          initial={prefersReduced ? false : { opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: prefersReduced ? 0 : 0.15, ease: "easeOut" }}
          className="flex max-h-[86dvh] flex-col"
        >
          <div className="flex items-start justify-between gap-4 px-6 py-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-2.5">
                <h2
                  id="project-dialog-title"
                  className="font-heading text-lg font-bold tracking-tight text-[var(--text)]"
                >
                  {project.name}
                </h2>
                {metaParts.length > 0 ? (
                  <span className="font-heading text-xs text-[var(--text-muted)]">
                    {metaParts.join(" · ")}
                  </span>
                ) : null}
              </div>

              {details.tagline || details.role ? (
                <p className="mt-1 font-heading text-xs text-[var(--text-muted)]">
                  {[details.tagline, details.role].filter(Boolean).join(" · ")}
                </p>
              ) : null}
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {liveUrl ? (
                <a
                  href={liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 items-center gap-1 rounded-none bg-[var(--chip)] px-2.5 font-heading text-xs font-medium text-[var(--link)] transition-colors duration-150 hover:bg-[var(--hover)]"
                >
                  <span>Live</span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </a>
              ) : null}

              {githubUrl ? (
                <a
                  href={githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 items-center gap-1 rounded-none bg-[var(--chip)] px-2.5 font-heading text-xs font-medium text-[var(--link)] transition-colors duration-150 hover:bg-[var(--hover)]"
                >
                  <span>GitHub</span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </a>
              ) : null}

              {otherLinks.map((other) => (
                <a
                  key={other.label}
                  href={other.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 items-center gap-1 rounded-none bg-[var(--chip)] px-2.5 font-heading text-xs font-medium text-[var(--link)] transition-colors duration-150 hover:bg-[var(--hover)]"
                >
                  <span>{other.label}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </a>
              ))}

              <button
                type="button"
                onClick={onClose}
                aria-label={`Close ${project.name} details`}
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-none bg-[var(--chip)] text-[var(--text)] transition-colors duration-150 hover:bg-[var(--hover)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <Divider />

          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
            <p className="font-body text-sm leading-relaxed text-[var(--text-muted)]">
              <FormattedText text={details.overview} />
            </p>

            {details.sections?.map((section) => (
              <section key={section.heading} className="space-y-2.5">
                <h3 className="font-heading text-xs font-semibold tracking-wide text-[var(--text)] uppercase">
                  {section.heading}
                </h3>

                {section.body ? (
                  <p className="font-body text-sm leading-relaxed text-[var(--text-muted)]">
                    <FormattedText text={section.body} />
                  </p>
                ) : null}

                {section.bullets && section.bullets.length > 0 ? (
                  <ul className="space-y-1.5 font-body text-sm leading-relaxed text-[var(--text-muted)]">
                    {section.bullets.map((bullet) => (
                      <li key={bullet} className="flex gap-2">
                        <span aria-hidden="true" className="text-[var(--text-inert)]">
                          ·
                        </span>
                        <span>
                          <FormattedText text={bullet} />
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}

                {section.highlights && section.highlights.length > 0 ? (
                  <div className="space-y-2.5">
                    {section.highlights.map((item) => (
                      <div key={item.title} className="space-y-0.5">
                        <p className="font-heading text-xs font-semibold text-[var(--text)]">
                          {item.title}
                        </p>
                        <p className="font-body text-xs leading-relaxed text-[var(--text-muted)]">
                          <FormattedText text={item.detail} />
                        </p>
                      </div>
                    ))}
                  </div>
                ) : null}
              </section>
            ))}

            {stack && stack.length > 0 ? (
              <section className="space-y-2">
                <h3 className="font-heading text-xs font-semibold tracking-wide text-[var(--text)] uppercase">
                  Stack
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {stack.map((techName) => (
                    <span
                      key={techName}
                      className="inline-flex items-center rounded-none bg-[var(--chip)] px-2.5 py-1 font-chip text-xs text-[var(--text)]"
                    >
                      {techName}
                    </span>
                  ))}
                </div>
              </section>
            ) : null}

            {details.statusNote ? (
              <div className="border-l-2 border-[var(--accent)] pl-3 font-body text-xs leading-relaxed text-[var(--text-muted)]">
                <FormattedText text={details.statusNote} />
              </div>
            ) : null}
          </div>
        </m.div>
      ) : null}
    </dialog>
  );
}
