import type { ThemeMode } from "@/lib/types";

export const THEME_STORAGE_KEY = "portfolio-theme";
export const THEME_CHANGE_EVENT = "portfolio-theme-change";

export function getThemeInitScript(defaultTheme: ThemeMode): string {
  const safeDefault = defaultTheme === "light" ? "light" : "dark";
  return `(function(){try{var k=${JSON.stringify(
    THEME_STORAGE_KEY
  )};var s=localStorage.getItem(k);var t=(s==="dark"||s==="light")?s:${JSON.stringify(
    safeDefault
  )};var d=document.documentElement;d.setAttribute("data-theme",t);d.style.colorScheme=t;}catch(e){}})();`;
}
