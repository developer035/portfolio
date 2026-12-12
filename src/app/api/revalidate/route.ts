import type { NextRequest } from "next/server";
import { z } from "zod";
import { isValidRevalidateSecret } from "@/lib/auth/admin";
import { PORTFOLIO_CACHE_TAGS, revalidatePortfolioCache } from "@/lib/cms/revisions";

const RevalidateBodySchema = z
  .object({
    tags: z.array(z.string().trim().min(1)).optional(),
  })
  .strict();

export async function POST(request: NextRequest) {
  const configured = Boolean(
    process.env.REVALIDATE_SECRET?.trim() || process.env.ADMIN_API_SECRET?.trim()
  );
  if (!configured) {
    return Response.json(
      { ok: false, error: "REVALIDATE_SECRET or ADMIN_API_SECRET is not configured." },
      { status: 503 }
    );
  }

  if (!isValidRevalidateSecret(request)) {
    return Response.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  let tags: string[] = [PORTFOLIO_CACHE_TAGS.all];
  const rawText = await request.text();
  if (rawText.trim().length > 0) {
    try {
      const json = JSON.parse(rawText);
      const parsed = RevalidateBodySchema.parse(json);
      if (parsed.tags && parsed.tags.length > 0) {
        tags = parsed.tags;
      }
    } catch {
      return Response.json({ ok: false, error: "Invalid JSON payload." }, { status: 400 });
    }
  }

  revalidatePortfolioCache(tags);
  return Response.json({
    ok: true,
    revalidated: tags,
    timestamp: new Date().toISOString(),
  });
}
