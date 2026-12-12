import type { NextRequest } from "next/server";
import { z } from "zod";
import { adminJson, handleAdminOptions } from "@/lib/auth/admin";
import { runAdminHandler } from "@/lib/cms/api-helpers";
import { activateMediaAsset } from "@/lib/cms/repository";

const ActivateBodySchema = z
  .object({
    entityKey: z.string().trim().min(1).optional(),
    changeNote: z.string().trim().max(240).optional(),
  })
  .strict();

export function OPTIONS(request: NextRequest) {
  return handleAdminOptions(request);
}

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  return runAdminHandler(request, { requireMongo: true }, async () => {
    const { id } = await context.params;
    let options: { entityKey?: string; changeNote?: string } = {};

    const rawText = await request.text();
    if (rawText.trim().length > 0) {
      let json: unknown;
      try {
        json = JSON.parse(rawText);
      } catch {
        return adminJson(request, { ok: false, error: "Invalid JSON body." }, { status: 400 });
      }
      options = ActivateBodySchema.parse(json);
    }

    const result = await activateMediaAsset(id, options);
    return adminJson(request, { ok: true, data: result });
  });
}
