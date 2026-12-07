"use client";

import dynamic from "next/dynamic";
import { createContext, useCallback, useContext, useRef, useState } from "react";
import type { ReactNode } from "react";

const LazyContactDialog = dynamic(
  () => import("@/components/contact/ContactDialog").then((mod) => mod.ContactDialog),
  { ssr: false }
);

interface OpenContactOptions {
  subject?: string;
  trigger?: HTMLElement | null;
}

interface ContactContextValue {
  isOpen: boolean;
  openContact: (options?: OpenContactOptions) => void;
  closeContact: () => void;
}

const ContactContext = createContext<ContactContextValue | null>(null);

interface ContactProviderProps {
  contactEmail: string;
  turnstileSiteKey: string;
  children: ReactNode;
}

export function ContactProvider({
  contactEmail,
  turnstileSiteKey,
  children,
}: ContactProviderProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [hasLoadedDialog, setHasLoadedDialog] = useState(false);
  const [initialSubject, setInitialSubject] = useState("");
  const [sessionId, setSessionId] = useState(0);
  const lastTriggerRef = useRef<HTMLElement | null>(null);

  const openContact = useCallback((options?: OpenContactOptions) => {
    lastTriggerRef.current =
      options?.trigger ?? (document.activeElement as HTMLElement | null);
    setInitialSubject(options?.subject ?? "");
    setSessionId((prev) => prev + 1);
    setHasLoadedDialog(true);
    setIsOpen(true);
  }, []);

  const closeContact = useCallback(() => {
    setIsOpen(false);
    const trigger = lastTriggerRef.current;
    if (trigger && trigger.isConnected) {
      requestAnimationFrame(() => trigger.focus());
    }
  }, []);

  return (
    <ContactContext.Provider value={{ isOpen, openContact, closeContact }}>
      {children}
      {hasLoadedDialog ? (
        <LazyContactDialog
          isOpen={isOpen}
          sessionId={sessionId}
          initialSubject={initialSubject}
          contactEmail={contactEmail}
          turnstileSiteKey={turnstileSiteKey}
          onClose={closeContact}
        />
      ) : null}
    </ContactContext.Provider>
  );
}

export function useContactDialog(): ContactContextValue {
  const ctx = useContext(ContactContext);
  if (!ctx) {
    throw new Error("useContactDialog must be used inside ContactProvider");
  }
  return ctx;
}
