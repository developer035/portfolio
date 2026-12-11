export type ThemeMode = "dark" | "light";

export interface SocialLink {
  key: string;
  label: string;
  url: string;
  icon: string;
  hidden?: boolean;
}

export type SlotType = "none" | "video" | "image" | "embed";

export interface SlotConfig {
  type: SlotType;
  src: string;
  title: string;
}

export interface MediaAsset {
  src: string;
  staticSrc?: string;
  isPlaceholder: boolean;
}

export interface SiteConfig {
  identity: {
    name: string;
    handle: string;
    designation: string;
    headline: string;
    description: string;
    education: string;
    website: string;
    websiteUrl: string;
    availabilityText: string;
    availabilityShow: boolean;
  };
  socialLinks: SocialLink[];
  contact: {
    email: string;
    resumePath: string;
    resumeExists: boolean;
  };
  appearance: {
    defaultTheme: ThemeMode;
    hideUnconfigured: boolean;
  };
  slot: SlotConfig;
  assets: {
    avatar: MediaAsset;
    banner: MediaAsset;
  };
  turnstileSiteKey: string;
}

export interface MailConfig {
  provider: "resend";
  apiKey: string;
  from: string;
  to: string;
  turnstileSecret: string;
}

export interface ProjectOtherLink {
  label: string;
  url: string;
}

export interface ProjectLinks {
  live?: string;
  github?: string;
  other?: ProjectOtherLink[];
}

export type ProjectStatus = "live" | "building" | "archived";

export interface ProjectHighlight {
  title: string;
  detail: string;
}

export interface ProjectDetailSection {
  heading: string;
  body?: string;
  bullets?: string[];
  highlights?: ProjectHighlight[];
}

export interface ProjectDetails {
  tagline?: string;
  role?: string;
  overview: string;
  sections?: ProjectDetailSection[];
  fullTech?: string[];
  statusNote?: string;
}

export interface Project {
  slug: string;
  name: string;
  summary: string;
  icon?: string;
  thumbnail?: string;
  tech: string[];
  links?: ProjectLinks;
  featured: boolean;
  order: number;
  status?: ProjectStatus;
  year?: number;
  hidden?: boolean;
  details?: ProjectDetails;
}

export interface Experience {
  org: string;
  role: string;
  project?: string;
  start: string;
  end: string;
  summary?: string;
  link?: string;
}

export type AchievementIcon = "trophy" | "medal" | "award";

export interface Achievement {
  title: string;
  detail?: string;
  year?: number;
  highlight?: boolean;
  icon?: AchievementIcon;
}

export type StackGroup = "mobile" | "web" | "backend" | "infra";

export interface StackItem {
  key: string;
  label: string;
  icon: string;
  group: StackGroup;
}

export interface PortfolioContent {
  allProjects: Project[];
  featuredProjects: Project[];
  experience: Experience[];
  achievements: Achievement[];
  stack: StackItem[];
}

export type FeedTabId = "featured" | "projects" | "experience" | "achievements";
