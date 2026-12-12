"use client";

import { ArrowLeft, KeyRound, Lock } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  ADMIN_BTN_PRIMARY,
  AdminCard,
  AdminField,
  AdminInput,
} from "@/components/admin/AdminPrimitives";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import type { ThemeMode } from "@/lib/types";

interface AdminLoginProps {
  adminConfigured: boolean;
  mongoConfigured: boolean;
  r2Configured: boolean;
  defaultTheme: ThemeMode;
}

export function AdminLogin({
  adminConfigured,
  mongoConfigured,
  r2Configured,
  defaultTheme,
}: AdminLoginProps) {
  const router = useRouter();
  const [secret, setSecret] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!secret.trim() || submitting) return;

    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch("/api/admin/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ secret }),
        credentials: "same-origin",
      });
      const json = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !json.ok) {
        setError(json.error || "Sign in failed.");
        setSubmitting(false);
        return;
      }

      setSecret("");
      router.refresh();
    } catch {
      setError("Network error while verifying admin passphrase.");
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <header className="flex items-center justify-between border-b border-[var(--divider)] px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 font-heading text-xs font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Portfolio</span>
        </Link>

        <ThemeToggle defaultTheme={defaultTheme} />
      </header>

      <main className="mx-auto flex min-h-[calc(100dvh-56px)] max-w-md flex-col justify-center px-4 py-12">
        <AdminCard
          title="Portfolio Admin Studio"
          subtitle="Sign in with ADMIN_API_SECRET to manage content, media, and version rollbacks."
        >
          {!adminConfigured ? (
            <div className="mb-4 border border-amber-500/40 bg-amber-500/10 p-3 font-body text-xs leading-relaxed text-[var(--text)]">
              <p className="font-heading font-semibold">ADMIN_API_SECRET is not configured yet</p>
              <p className="mt-1 text-[var(--text-muted)]">
                Add <code className="bg-[var(--chip)] px-1 font-chip">ADMIN_API_SECRET</code> to
                your environment and restart the server before signing in.
              </p>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-4">
            <AdminField label="Admin Passphrase" htmlFor="admin-secret-input">
              <div className="relative">
                <KeyRound
                  className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-inert)]"
                  aria-hidden="true"
                />
                <AdminInput
                  id="admin-secret-input"
                  type="password"
                  autoComplete="current-password"
                  value={secret}
                  onChange={(event) => setSecret(event.target.value)}
                  placeholder="Enter ADMIN_API_SECRET"
                  className="pl-9"
                  required
                  disabled={!adminConfigured || submitting}
                />
              </div>
            </AdminField>

            {error ? (
              <p
                role="alert"
                className="border border-red-500/40 bg-red-500/10 px-3 py-2 font-body text-xs text-red-400"
              >
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={!adminConfigured || submitting || !secret.trim()}
              className={`${ADMIN_BTN_PRIMARY} w-full py-2.5`}
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{submitting ? "Signing in..." : "Sign in to /admin"}</span>
            </button>
          </form>

          <div className="mt-5 flex flex-wrap gap-2 border-t border-[var(--divider)] pt-4 font-chip text-[11px] text-[var(--text-muted)]">
            <span className="bg-[var(--chip)] px-2 py-1">
              MongoDB: {mongoConfigured ? "Configured" : "Not configured"}
            </span>
            <span className="bg-[var(--chip)] px-2 py-1">
              Cloudflare R2: {r2Configured ? "Configured" : "Not configured"}
            </span>
          </div>
        </AdminCard>
      </main>
    </div>
  );
}
