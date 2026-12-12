import type { Metadata } from "next";
import { getActiveFontConfig } from "@/config/fonts";
import { getThemeInitScript } from "@/config/theme";
import { getSiteConfig } from "@/lib/config";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const config = await getSiteConfig();
  return {
    title: config.identity.browserTitle || config.identity.name,
    description: config.identity.description,
    metadataBase: config.identity.websiteUrl ? new URL(config.identity.websiteUrl) : undefined,
    icons: {
      icon: config.assets.favicon.src,
      shortcut: config.assets.favicon.src,
    },
    openGraph: {
      title: config.identity.browserTitle || config.identity.name,
      description: config.identity.description,
      type: "website",
    },
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const config = await getSiteConfig();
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
