import {
  Geist,
  Geist_Mono,
  Inter,
  Montserrat,
  Newsreader,
  Roboto_Serif,
  Source_Serif_4,
} from "next/font/google";

export type FontPreset = "spec" | "quiet" | "editorial" | "all-sans" | "mono-accent";

/**
 * Change this single value to swap the typography across the entire portfolio:
 * - "spec"        : Montserrat (headings/UI) + Roboto Serif (body) [DEFAULT]
 * - "quiet"       : Geist Sans (headings/UI) + Source Serif 4 (body)
 * - "editorial"   : Inter (headings/UI) + Newsreader (body)
 * - "all-sans"    : Geist Sans (headings/UI & body)
 * - "mono-accent" : Geist Sans (headings/UI & body) + Geist Mono (chips)
 */
export const ACTIVE_PRESET: FontPreset = "spec";

const montserrat = Montserrat({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-montserrat",
  preload: true,
});

const robotoSerif = Roboto_Serif({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-roboto-serif",
  preload: true,
});

const geistSans = Geist({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-geist-sans",
  preload: false,
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-geist-mono",
  preload: false,
});

const sourceSerif = Source_Serif_4({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-source-serif",
  preload: false,
});

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
  preload: false,
});

const newsreader = Newsreader({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-newsreader",
  preload: false,
});

const PRESET_CLASS_MAP: Record<FontPreset, string> = {
  spec: `${montserrat.variable} ${robotoSerif.variable}`,
  quiet: `${geistSans.variable} ${sourceSerif.variable}`,
  editorial: `${inter.variable} ${newsreader.variable}`,
  "all-sans": `${geistSans.variable}`,
  "mono-accent": `${geistSans.variable} ${geistMono.variable}`,
};

export function getActiveFontConfig() {
  return {
    preset: ACTIVE_PRESET,
    htmlClassName: PRESET_CLASS_MAP[ACTIVE_PRESET],
  };
}
