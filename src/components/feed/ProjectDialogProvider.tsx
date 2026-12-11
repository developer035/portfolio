"use client";

import dynamic from "next/dynamic";
import { createContext, useCallback, useContext, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { Project } from "@/lib/types";

const LazyProjectDialog = dynamic(
  () => import("@/components/feed/ProjectDialog").then((mod) => mod.ProjectDialog),
  { ssr: false }
);

interface ProjectDialogContextValue {
  openProject: (project: Project, trigger?: HTMLElement | null) => void;
  closeProject: () => void;
}

const ProjectDialogContext = createContext<ProjectDialogContextValue | null>(null);

export function ProjectDialogProvider({ children }: { children: ReactNode }) {
  const [activeProject, setActiveProject] = useState<Project | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [hasLoadedDialog, setHasLoadedDialog] = useState(false);
  const [sessionId, setSessionId] = useState(0);
  const lastTriggerRef = useRef<HTMLElement | null>(null);

  const openProject = useCallback((project: Project, trigger?: HTMLElement | null) => {
    lastTriggerRef.current = trigger ?? (document.activeElement as HTMLElement | null);
    setActiveProject(project);
    setSessionId((prev) => prev + 1);
    setHasLoadedDialog(true);
    setIsOpen(true);
  }, []);

  const closeProject = useCallback(() => {
    setIsOpen(false);
    const trigger = lastTriggerRef.current;
    if (trigger && trigger.isConnected) {
      requestAnimationFrame(() => trigger.focus());
    }
  }, []);

  return (
    <ProjectDialogContext.Provider value={{ openProject, closeProject }}>
      {children}
      {hasLoadedDialog ? (
        <LazyProjectDialog
          isOpen={isOpen}
          sessionId={sessionId}
          project={activeProject}
          onClose={closeProject}
        />
      ) : null}
    </ProjectDialogContext.Provider>
  );
}

export function useProjectDialog(): ProjectDialogContextValue {
  const ctx = useContext(ProjectDialogContext);
  if (!ctx) {
    throw new Error("useProjectDialog must be used inside ProjectDialogProvider");
  }
  return ctx;
}
