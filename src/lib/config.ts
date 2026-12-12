import { getCachedSiteConfig } from "@/lib/cms/cached";
import { getLocalSiteConfig, getMailConfig } from "@/lib/local-fallback";
import type { SiteConfig } from "@/lib/types";

export { getLocalSiteConfig, getMailConfig };

export async function getSiteConfig(): Promise<SiteConfig> {
  return getCachedSiteConfig();
}
