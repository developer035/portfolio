import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminShell } from "@/components/admin/AdminShell";

export const metadata: Metadata = {
  title: "Admin — Rohan Tewari",
  description: "Portfolio CMS & version control console",
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] px-4 font-heading text-xs text-[var(--text-muted)]">
          Loading admin workspace...
        </div>
      }
    >
      <AdminShell />
    </Suspense>
  );
}
