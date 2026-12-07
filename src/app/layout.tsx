import type { Metadata } from "next";
import { getActiveFontConfig } from "@/config/fonts";
import { getThemeInitScript } from "@/config/theme";
import { getSiteConfig } from "@/lib/config";
import "./globals.css";

export function generateMetadata(): Metadata {
  const config = getSiteConfig();
  return {
    title: `${config.identity.name} — ${config.identity.designation}`,
    description: config.identity.description,
    metadataBase: config.identity.websiteUrl ? new URL(config.identity.websiteUrl) : undefined,
    openGraph: {
      title: `${config.identity.name} — ${config.identity.designation}`,
      description: config.identity.description,
      type: "website",
    },
  };
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  const config = getSiteConfig();
  const fonts = getActiveFontConfig();
  const defaultTheme = config.appearance.defaultTheme;

  return (
    <html
      lang="en"
      data-theme={defaultTheme}
      data-font-preset={fonts.preset}
      suppressHydrationWarning
      className={`${fonts.htmlClassName} h-full`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: getThemeInitScript(defaultTheme),
          }}
        />
      </head>
      <body className="min-h-full bg-[var(--bg)] text-[var(--text)]">
        {children}
        {/* ANALYTICS: add <Analytics /> from @vercel/analytics here later */}
      </body>
    </html>
  );
}
