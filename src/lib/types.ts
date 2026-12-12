export type ThemeMode = "dark" | "light";

export interface SocialLink {
  key: string;
  label: string;
  url: string;
  icon: string;
  order?: number;
  visible?: boolean;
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

export type MediaSlot =
  | "avatar"
  | "favicon"
  | "banner"
  | "banner_static"
  | "resume"
  | "project_icon"
  | "project_thumbnail"
  | "featured_media";

export interface MediaAssetRecord {
  id: string;
  slot: MediaSlot;
  entityKey?: string;
  folder: string;
  objectKey: string;
  bucket: string;
  etag?: string;
  version: number;
  url: string;
  resourceType: "image" | "pdf" | "video" | "other";
  mimeType: string;
  format: string;
  width?: number;
  height?: number;
  bytes: number;
  originalFilename: string;
  label?: string;
  createdAt: string;
}

export interface SiteConfig {
  identity: {
    name: string;
    browserTitle: string;
    handle: string;
    designation: string;
    headline: string;
    description: string;
    aboutParagraphs: string[];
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
  integrations: {
    githubUsername: string;
  };
  slot: SlotConfig;
  assets: {
    avatar: MediaAsset;
    banner: MediaAsset;
    favicon: MediaAsset;
  };
  turnstileSiteKey: string;
}

export interface SiteSettingsData {
  identity: {
    name: string;
    browserTitle: string;
    handle: string;
    designation: string;
    headline: string;
    education: string;
    website: string;
    availabilityText: string;
    availabilityShow: boolean;
  };
  about: {
    paragraphs: string[];
  };
  media: {
    avatarAssetId?: string;
    avatarUrl: string;
    bannerAssetId?: string;
    bannerUrl: string;
    bannerStaticAssetId?: string;
    bannerStaticUrl: string;
    resumeAssetId?: string;
    resumeUrl: string;
    faviconAssetId?: string;
    faviconUrl: string;
  };
  contact: {
    email: string;
  };
  appearance: {
    defaultTheme: ThemeMode;
    hideUnconfigured: boolean;
  };
  integrations: {
    githubUsername: string;
  };
  slot: SlotConfig;
  version: number;
  updatedAt: string;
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
  iconAssetId?: string;
  thumbnail?: string;
  thumbnailAssetId?: string;
  tech: string[];
  links?: ProjectLinks;
  featured: boolean;
  order: number;
  status?: ProjectStatus;
  year?: number;
  visible?: boolean;
  hidden?: boolean;
  details?: ProjectDetails;
}

export interface Experience {
  slug?: string;
  org: string;
  role: string;
  project?: string;
  start: string;
  end: string;
  summary?: string;
  link?: string;
  order?: number;
  visible?: boolean;
  hidden?: boolean;
}

export type AchievementIcon = "trophy" | "medal" | "award";

export interface Achievement {
  slug?: string;
  title: string;
  detail?: string;
  year?: number;
  highlight?: boolean;
  icon?: AchievementIcon;
  order?: number;
  visible?: boolean;
  hidden?: boolean;
}

export interface StackSkill {
  key: string;
  label: string;
  icon?: string;
  order?: number;
  visible?: boolean;
  hidden?: boolean;
}

export interface StackCategory {
  key: string;
  label: string;
  order?: number;
  visible?: boolean;
  hidden?: boolean;
  items: StackSkill[];
}

export type FeaturedItemKind = "project" | "experience" | "youtube" | "blog" | "x_post" | "media";

export interface FeaturedItemConfig {
  slug: string;
  kind: FeaturedItemKind;
  refSlug?: string;
  title?: string;
  subtitle?: string;
  summary?: string;
  url?: string;
  embedUrl?: string;
  thumbnail?: string;
  thumbnailAssetId?: string;
  tags?: string[];
  order: number;
  visible: boolean;
}

export type FeaturedFeedEntry =
  | {
      slug: string;
      kind: "project";
      order: number;
      project: Project;
    }
  | {
      slug: string;
      kind: "experience";
      order: number;
      experience: Experience;
    }
  | {
      slug: string;
      kind: "youtube" | "blog" | "x_post" | "media";
      order: number;
      title: string;
      subtitle?: string;
      summary?: string;
      url?: string;
      embedUrl?: string;
      thumbnail?: string;
      tags?: string[];
    };

export type RevisionScope =
  "site_settings" | "socials" | "skills" | "project" | "experience" | "achievement" | "featured";

export interface RevisionRecord<T = unknown> {
  id: string;
  scope: RevisionScope;
  entityKey: string;
  version: number;
  changeNote?: string;
  snapshot: T;
  createdAt: string;
}

export interface SiteSnapshotRecord {
  id: string;
  label: string;
  note?: string;
  createdAt: string;
  bundle: {
    siteSettings: SiteSettingsData;
    socials: SocialLink[];
    stack: StackCategory[];
    projects: Project[];
    experiences: Experience[];
    achievements: Achievement[];
    featuredItems: FeaturedItemConfig[];
  };
}

export interface PortfolioContent {
  allProjects: Project[];
  featuredProjects: Project[];
  featuredFeed: FeaturedFeedEntry[];
  experience: Experience[];
  achievements: Achievement[];
  stack: StackCategory[];
}

export type FeedTabId = "featured" | "projects" | "experience" | "achievements";

export interface AdminStatusSummary {
  mongoConfigured: boolean;
  mongoSeeded: boolean;
  mongoError?: string;
  r2Configured: boolean;
  r2Bucket: string;
  r2PublicUrl: string;
}

export interface AdminBootstrapData {
  status: AdminStatusSummary;
  siteSettings: SiteSettingsData;
  socials: SocialLink[];
  stack: StackCategory[];
  projects: Project[];
  experiences: Experience[];
  achievements: Achievement[];
  featuredItems: FeaturedItemConfig[];
  mediaAssets: MediaAssetRecord[];
  revisions: RevisionRecord[];
  snapshots: SiteSnapshotRecord[];
}
