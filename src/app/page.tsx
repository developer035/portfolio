import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { getSiteConfig } from "@/lib/config";

export default function HomePage() {
  const config = getSiteConfig();

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <ThemeToggle defaultTheme={config.appearance.defaultTheme} />
      <main className="mx-auto max-w-[780px] px-6 py-16">
        <h1 className="font-heading text-2xl font-bold tracking-tight">{config.identity.name}</h1>
        <p className="mt-2 font-body text-sm text-[var(--text-muted)]">
          {config.identity.headline}
        </p>
      </main>
    </div>
  );
}
