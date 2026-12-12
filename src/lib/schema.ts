import { z } from "zod";

const optionalUrlSchema = z.union([
  z.literal(""),
  z
    .string()
    .trim()
    .url("Must be a full valid URL (including https://)")
    .refine((value) => value.startsWith("https://") || value.startsWith("http://"), {
      message: "URL must start with https:// or http://",
    }),
]);

const optionalAssetPathSchema = z.union([z.literal(""), z.string().trim().min(1)]);

const envBooleanSchema = z
  .union([z.boolean(), z.enum(["true", "false", "1", "0", ""])])
  .transform((value) => value === true || value === "true" || value === "1");

export const SiteEnvSchema = z.object({
  PORTFOLIO_NAME: z.string().trim().min(1, "PORTFOLIO_NAME cannot be empty"),
  PORTFOLIO_HANDLE: z.string().trim().min(1, "PORTFOLIO_HANDLE cannot be empty"),
  PORTFOLIO_DESIGNATION: z.string().trim(),
  PORTFOLIO_HEADLINE: z.string().trim(),
  PORTFOLIO_DESCRIPTION: z.string().trim(),
  PORTFOLIO_EDUCATION: z.string().trim(),
  PORTFOLIO_WEBSITE: z.string().trim(),
  PORTFOLIO_AVAILABILITY_TEXT: z.string().trim(),
  PORTFOLIO_AVAILABILITY_SHOW: envBooleanSchema,

  PORTFOLIO_CONTACT_EMAIL: z.union([
    z.literal(""),
    z.string().trim().email("PORTFOLIO_CONTACT_EMAIL must be a valid email address"),
  ]),
  PORTFOLIO_RESUME_PATH: z.string().trim(),

  PORTFOLIO_DEFAULT_THEME: z.enum(["dark", "light"]),
  PORTFOLIO_HIDE_UNCONFIGURED: envBooleanSchema,

  PORTFOLIO_SLOT_TYPE: z.enum(["none", "video", "image", "embed"]),
  PORTFOLIO_SLOT_SRC: z.string().trim(),
  PORTFOLIO_SLOT_TITLE: z.string().trim(),

  TURNSTILE_SITE_KEY: z.string().trim(),
});

export const MailEnvSchema = z.object({
  MAIL_PROVIDER: z.enum(["resend"]),
  MAIL_API_KEY: z.string().trim(),
  MAIL_FROM: z.string().trim(),
  MAIL_TO: z.union([
    z.literal(""),
    z.string().trim().email("MAIL_TO must be a valid email address"),
  ]),
  TURNSTILE_SECRET: z.string().trim(),
});

export const ProjectHighlightSchema = z
  .object({
    title: z.string().trim().min(1),
    detail: z.string().trim().min(1),
  })
  .strict();

export const ProjectDetailSectionSchema = z
  .object({
    heading: z.string().trim().min(1),
    body: z.string().trim().min(1).max(1200).optional(),
    bullets: z.array(z.string().trim().min(1)).min(1).optional(),
    highlights: z.array(ProjectHighlightSchema).min(1).optional(),
  })
  .strict();

export const ProjectDetailsSchema = z
  .object({
    tagline: z.string().trim().min(1).max(140).optional(),
    role: z.string().trim().min(1).max(100).optional(),
    overview: z.string().trim().min(1).max(1200),
    sections: z.array(ProjectDetailSectionSchema).min(1).optional(),
    fullTech: z.array(z.string().trim().min(1)).min(1).optional(),
    statusNote: z.string().trim().min(1).max(500).optional(),
  })
  .strict();

export const ProjectSchema = z
  .object({
    slug: z
      .string()
      .regex(/^[a-z0-9-]+$/, "slug must use lowercase alphanumeric characters and hyphens only"),
    name: z.string().trim().min(1, "Project name is required"),
    summary: z.string().max(750, "Project summary must be 750 characters or fewer"),
    icon: optionalAssetPathSchema.optional(),
    thumbnail: optionalAssetPathSchema.optional(),
    tech: z.array(z.string().trim().min(1)),
    links: z
      .object({
        live: optionalUrlSchema.optional(),
        github: optionalUrlSchema.optional(),
        other: z
          .array(
            z.object({
              label: z.string().trim().min(1),
              url: optionalUrlSchema,
            })
          )
          .optional(),
      })
      .optional(),
    featured: z.boolean(),
    order: z.number().int(),
    status: z.enum(["live", "building", "archived"]).optional(),
    year: z.number().int().min(2000).max(2100).optional(),
    hidden: z.boolean().optional(),
    details: ProjectDetailsSchema.optional(),
  })
  .strict();

export const ExperienceSchema = z
  .object({
    org: z.string().trim().min(1, "Organization is required"),
    role: z.string().trim().min(1, "Role is required"),
    project: z.string().trim().min(1).optional(),
    start: z.string().regex(/^\d{4}-\d{2}$/, "start must be formatted as YYYY-MM"),
    end: z.union([
      z.literal("present"),
      z.string().regex(/^\d{4}-\d{2}$/, "end must be YYYY-MM or 'present'"),
    ]),
    summary: z.string().max(400).optional(),
    link: optionalUrlSchema.optional(),
  })
  .strict();

export const ExperienceListSchema = z.array(ExperienceSchema);

export const AchievementSchema = z
  .object({
    title: z.string().trim().min(1, "Achievement title is required"),
    detail: z.string().trim().optional(),
    year: z.number().int().min(2000).max(2100).optional(),
    highlight: z.boolean().optional(),
    icon: z.enum(["trophy", "medal", "award"]).optional(),
  })
  .strict();

export const AchievementListSchema = z.array(AchievementSchema);

export const StackSkillSchema = z
  .object({
    key: z
      .string()
      .trim()
      .regex(/^[a-z0-9-]+$/, "key must use lowercase alphanumeric characters and hyphens only"),
    label: z.string().trim().min(1, "Skill label is required"),
    icon: z.string().trim().min(1).optional(),
    hidden: z.boolean().optional(),
  })
  .strict();

export const StackCategorySchema = z
  .object({
    key: z
      .string()
      .trim()
      .regex(/^[a-z0-9-]+$/, "key must use lowercase alphanumeric characters and hyphens only"),
    label: z.string().trim().min(1, "Category label is required"),
    hidden: z.boolean().optional(),
    items: z.array(StackSkillSchema),
  })
  .strict();

export const StackListSchema = z.array(StackCategorySchema);

export const AboutSchema = z
  .object({
    paragraphs: z
      .array(z.string().trim().min(1))
      .min(1, "At least one about paragraph is required"),
  })
  .strict();

export const SocialItemSchema = z
  .object({
    key: z
      .string()
      .trim()
      .regex(/^[a-z0-9-]+$/, "key must use lowercase alphanumeric characters and hyphens only"),
    label: z.string().trim().min(1, "Social label is required"),
    url: optionalUrlSchema,
    icon: z.string().trim().min(1).optional(),
    hidden: z.boolean().optional(),
  })
  .strict();

export const SocialListSchema = z.array(SocialItemSchema);

export const ContactSubmissionSchema = z.object({
  name: z.string().trim().min(2, "Please enter your name.").max(100, "Name is too long."),
  email: z.string().trim().email("Please enter a valid email address.").max(160),
  subject: z.string().trim().max(120).optional().default(""),
  message: z
    .string()
    .trim()
    .min(10, "Please write at least 10 characters.")
    .max(3000, "Message must be under 3000 characters."),
  company: z.string().optional().default(""),
  formStartedAt: z.number().finite(),
  turnstileToken: z.string().optional().default(""),
});

export function formatZodError(error: z.ZodError, contextLabel: string): string {
  const details = error.issues
    .map((issue) => {
      const path = issue.path.length > 0 ? issue.path.join(".") : "(root)";
      return `  - ${path}: ${issue.message}`;
    })
    .join("\n");
  return `Validation failed for ${contextLabel}:\n${details}`;
}
