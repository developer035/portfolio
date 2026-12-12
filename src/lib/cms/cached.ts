import { cacheTag } from "next/cache";
import { PORTFOLIO_CACHE_TAGS } from "@/lib/cms/revisions";
import { readLivePortfolioContent, readLiveSiteConfig } from "@/lib/cms/repository";
import type { PortfolioContent, SiteConfig } from "@/lib/types";

export async function getCachedSiteConfig(): Promise<SiteConfig> {
  "use cache";
  cacheTag(PORTFOLIO_CACHE_TAGS.all, PORTFOLIO_CACHE_TAGS.site, PORTFOLIO_CACHE_TAGS.socials);
  return readLiveSiteConfig();
}

export async function getCachedPortfolioContent(): Promise<PortfolioContent> {
  "use cache";
  cacheTag(
    PORTFOLIO_CACHE_TAGS.all,
    PORTFOLIO_CACHE_TAGS.projects,
    PORTFOLIO_CACHE_TAGS.experience,
    PORTFOLIO_CACHE_TAGS.achievements,
    PORTFOLIO_CACHE_TAGS.skills,
    PORTFOLIO_CACHE_TAGS.featured
  );
  return readLivePortfolioContent();
}
