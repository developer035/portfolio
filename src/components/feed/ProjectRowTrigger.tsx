"use client";

import { useProjectDialog } from "@/components/feed/ProjectDialogProvider";
import type { Project } from "@/lib/types";

interface ProjectRowTriggerProps {
  project: Project;
}

export function ProjectRowTrigger({ project }: ProjectRowTriggerProps) {
  const { openProject } = useProjectDialog();

  return (
    <button
      type="button"
      onClick={(event) => openProject(project, event.currentTarget)}
      aria-label={`View details for ${project.name}`}
      className="cursor-pointer text-left font-heading text-[15px] font-semibold tracking-tight text-[var(--text)] after:absolute after:inset-0 after:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
    >
      {project.name}
    </button>
  );
}
