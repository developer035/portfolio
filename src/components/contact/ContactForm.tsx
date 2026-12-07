"use client";

import { Send } from "lucide-react";
import type { FormEvent } from "react";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";

declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement,
        options: {
          sitekey: string;
          callback: (token: string) => void;
          "expired-callback"?: () => void;
        }
      ) => string;
      reset: (widgetId: string) => void;
    };
  }
}

type FormStatus = "idle" | "sending" | "success" | "error";

interface ContactFormProps {
  initialSubject: string;
  turnstileSiteKey: string;
  onClose: () => void;
}

export function ContactForm({
  initialSubject,
  turnstileSiteKey,
  onClose,
}: ContactFormProps) {
  const idPrefix = useId();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState(initialSubject);
  const [message, setMessage] = useState("");
  const [company, setCompany] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [status, setStatus] = useState<FormStatus>("idle");
  const [errorText, setErrorText] = useState("");
  const [formStartedAt] = useState(() => Date.now());
  const turnstileContainerRef = useRef<HTMLDivElement>(null);
  const turnstileWidgetIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!turnstileSiteKey) return;

    const mountWidget = () => {
      if (!turnstileContainerRef.current || !window.turnstile) return;
      if (turnstileWidgetIdRef.current) return;
      turnstileWidgetIdRef.current = window.turnstile.render(turnstileContainerRef.current, {
        sitekey: turnstileSiteKey,
        callback: (token: string) => setTurnstileToken(token),
        "expired-callback": () => setTurnstileToken(""),
      });
    };

    if (window.turnstile) {
      mountWidget();
      return;
    }

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src^="https://challenges.cloudflare.com/turnstile/"]'
    );
    if (existingScript) {
      existingScript.addEventListener("load", mountWidget, { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.defer = true;
    script.addEventListener("load", mountWidget, { once: true });
    document.head.appendChild(script);
  }, [turnstileSiteKey]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "sending") return;

    setStatus("sending");
    setErrorText("");

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          subject,
          message,
          company,
          formStartedAt,
          turnstileToken,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };

      if (!response.ok || !payload.ok) {
        setStatus("error");
        setErrorText(
          payload.error ?? "Unable to send your message right now. Please email me directly below."
        );
        if (turnstileWidgetIdRef.current && window.turnstile) {
          window.turnstile.reset(turnstileWidgetIdRef.current);
          setTurnstileToken("");
        }
        return;
      }

      setStatus("success");
    } catch {
      setStatus("error");
      setErrorText("Network error while sending. Please try again or email me directly below.");
    }
  }

  if (status === "success") {
    return (
      <div className="space-y-4 py-2">
        <p role="status" className="font-heading text-sm font-semibold text-[var(--text)]">
          Thanks, I&apos;ll reply soon.
        </p>
        <p className="font-body text-sm text-[var(--text-muted)]">
          Your message has been received.
        </p>
        <div className="flex items-center gap-3 pt-1">
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
      {/* Hidden honeypot field */}
      <div className="sr-only" aria-hidden="true">
        <label htmlFor={`${idPrefix}-company`}>Company</label>
        <input
          id={`${idPrefix}-company`}
          name="company"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={company}
          onChange={(e) => setCompany(e.target.value)}
        />
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-name`}
          className="mb-1 block font-heading text-xs font-medium text-[var(--text-muted)]"
        >
          Name
        </label>
        <input
          id={`${idPrefix}-name`}
          name="name"
          type="text"
          required
          autoComplete="name"
          placeholder="Your name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full rounded-none bg-[var(--chip)] px-3 py-2 font-body text-sm text-[var(--text)] placeholder:text-[var(--text-inert)]"
        />
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-email`}
          className="mb-1 block font-heading text-xs font-medium text-[var(--text-muted)]"
        >
          Email
        </label>
        <input
          id={`${idPrefix}-email`}
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-none bg-[var(--chip)] px-3 py-2 font-body text-sm text-[var(--text)] placeholder:text-[var(--text-inert)]"
        />
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-subject`}
          className="mb-1 block font-heading text-xs font-medium text-[var(--text-muted)]"
        >
          Subject <span className="text-[var(--text-inert)]">(optional)</span>
        </label>
        <input
          id={`${idPrefix}-subject`}
          name="subject"
          type="text"
          placeholder="Hiring, collaboration, or project inquiry"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          className="w-full rounded-none bg-[var(--chip)] px-3 py-2 font-body text-sm text-[var(--text)] placeholder:text-[var(--text-inert)]"
        />
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-message`}
          className="mb-1 block font-heading text-xs font-medium text-[var(--text-muted)]"
        >
          Message
        </label>
        <textarea
          id={`${idPrefix}-message`}
          name="message"
          rows={4}
          required
          placeholder="Tell me about the role, project, or timeline..."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="w-full resize-y rounded-none bg-[var(--chip)] px-3 py-2 font-body text-sm text-[var(--text)] placeholder:text-[var(--text-inert)]"
        />
      </div>

      {turnstileSiteKey ? <div ref={turnstileContainerRef} className="pt-1" /> : null}

      {status === "error" && errorText ? (
        <p role="alert" className="bg-[var(--chip)] px-3 py-2 font-body text-xs text-[var(--text)]">
          {errorText}
        </p>
      ) : null}

      <div className="flex items-center justify-end gap-3 pt-1">
        <Button type="button" variant="secondary" size="sm" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" size="sm" disabled={status === "sending"}>
          <Send className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{status === "sending" ? "Sending..." : "Send Message"}</span>
        </Button>
      </div>
    </form>
  );
}
