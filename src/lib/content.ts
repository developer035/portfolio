import { getCachedPortfolioContent } from "@/lib/cms/cached";
import {
  loadLocalAbout,
  loadLocalAchievements,
  loadLocalExperience,
  loadLocalPortfolioContent,
  loadLocalProjects,
  loadLocalSocials,
  loadLocalStack,
} from "@/lib/local-fallback";
import type { PortfolioContent } from "@/lib/types";

export {
  loadLocalAbout as loadAbout,
  loadLocalAchievements as loadAchievements,
  loadLocalExperience as loadExperience,
  loadLocalPortfolioContent,
  loadLocalProjects as loadProjects,
  loadLocalSocials as loadSocials,
  loadLocalStack as loadStack,
};

export async function loadPortfolioContent(): Promise<PortfolioContent> {
  return getCachedPortfolioContent();
}
