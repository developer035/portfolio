import type { NextRequest } from "next/server";
import { adminJson, handleAdminOptions } from "@/lib/auth/admin";
import { runAdminHandler } from "@/lib/cms/api-helpers";
import { bootstrapLocalContentIntoMongo, getMongoFullySeededStatus } from "@/lib/cms/repository";

export function OPTIONS(request: NextRequest) {
  return handleAdminOptions(request);
}

export async function GET(request: NextRequest) {
  return runAdminHandler(request, {}, async () => {
    const mongoSeeded = await getMongoFullySeededStatus();
    return adminJson(request, { ok: true, data: { mongoSeeded } });
  });
}

export async function POST(request: NextRequest) {
  return runAdminHandler(request, { requireMongo: true }, async () => {
    const result = await bootstrapLocalContentIntoMongo();
    return adminJson(request, { ok: true, data: result });
  });
}
