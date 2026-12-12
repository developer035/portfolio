import { revalidateTag } from "next/cache";
import { ObjectId, type Db } from "mongodb";
import { COLLECTIONS, getDb, isMongoConfigured } from "@/lib/db/mongo";
import type { RevisionRecord, RevisionScope, SiteSnapshotRecord } from "@/lib/types";

export const PORTFOLIO_CACHE_TAGS = {
  all: "portfolio",
  site: "portfolio:site",
  socials: "portfolio:socials",
  skills: "portfolio:skills",
  projects: "portfolio:projects",
  experience: "portfolio:experience",
  achievements: "portfolio:achievements",
  featured: "portfolio:featured",
} as const;

export function revalidatePortfolioCache(tags: string[] = [PORTFOLIO_CACHE_TAGS.all]): void {
  const uniqueTags = Array.from(new Set([PORTFOLIO_CACHE_TAGS.all, ...tags]));
  for (const tag of uniqueTags) {
    try {
      revalidateTag(tag, { expire: 0 });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      // CLI scripts such as `pnpm seed:db` run outside Next's request store.
      if (!message.includes("static generation store missing")) {
        throw error;
      }
    }
  }
}

export interface RevisionDoc {
  _id?: ObjectId;
  scope: RevisionScope;
  entityKey: string;
  version: number;
  changeNote?: string;
  snapshot: unknown;
  createdAt: Date;
}

export interface SiteSnapshotDoc {
  _id?: ObjectId;
  label: string;
  note?: string;
  createdAt: Date;
  bundle: SiteSnapshotRecord["bundle"];
}

export function serializeRevision(doc: RevisionDoc): RevisionRecord {
  return {
    id: doc._id ? doc._id.toHexString() : "",
    scope: doc.scope,
    entityKey: doc.entityKey,
    version: doc.version,
    changeNote: doc.changeNote,
    snapshot: doc.snapshot,
    createdAt: doc.createdAt.toISOString(),
  };
}

export function serializeSiteSnapshot(doc: SiteSnapshotDoc): SiteSnapshotRecord {
  return {
    id: doc._id ? doc._id.toHexString() : "",
    label: doc.label,
    note: doc.note,
    createdAt: doc.createdAt.toISOString(),
    bundle: doc.bundle,
  };
}

export async function getNextRevisionVersion(
  db: Db,
  scope: RevisionScope,
  entityKey: string
): Promise<number> {
  const latest = await db
    .collection<RevisionDoc>(COLLECTIONS.revisions)
    .find({ scope, entityKey })
    .sort({ version: -1 })
    .limit(1)
    .next();

  return (latest?.version ?? 0) + 1;
}

export async function recordRevision(
  db: Db,
  params: {
    scope: RevisionScope;
    entityKey: string;
    snapshot: unknown;
    changeNote?: string;
    version?: number;
  }
): Promise<RevisionRecord> {
  const version =
    params.version ?? (await getNextRevisionVersion(db, params.scope, params.entityKey));
  const doc: Omit<RevisionDoc, "_id"> = {
    scope: params.scope,
    entityKey: params.entityKey,
    version,
    ...(params.changeNote ? { changeNote: params.changeNote } : {}),
    snapshot: structuredClone(params.snapshot),
    createdAt: new Date(),
  };

  const result = await db
    .collection<Omit<RevisionDoc, "_id">>(COLLECTIONS.revisions)
    .insertOne(doc);

  return serializeRevision({ ...doc, _id: result.insertedId });
}

export async function listRevisions(params?: {
  scope?: RevisionScope;
  entityKey?: string;
  limit?: number;
}): Promise<RevisionRecord[]> {
  if (!isMongoConfigured()) return [];
  const db = await getDb();
  const filter: Partial<Pick<RevisionDoc, "scope" | "entityKey">> = {};
  if (params?.scope) filter.scope = params.scope;
  if (params?.entityKey) filter.entityKey = params.entityKey;

  const limit = Math.min(Math.max(params?.limit ?? 50, 1), 200);
  const docs = await db
    .collection<RevisionDoc>(COLLECTIONS.revisions)
    .find(filter)
    .sort({ createdAt: -1, version: -1 })
    .limit(limit)
    .toArray();

  return docs.map(serializeRevision);
}

export async function getRevisionById(revisionId: string): Promise<RevisionRecord | null> {
  if (!ObjectId.isValid(revisionId)) return null;
  const db = await getDb();
  const doc = await db
    .collection<RevisionDoc>(COLLECTIONS.revisions)
    .findOne({ _id: new ObjectId(revisionId) });
  return doc ? serializeRevision(doc) : null;
}

export async function insertSiteSnapshotDoc(
  db: Db,
  params: {
    label: string;
    note?: string;
    bundle: SiteSnapshotRecord["bundle"];
  }
): Promise<SiteSnapshotRecord> {
  const doc: Omit<SiteSnapshotDoc, "_id"> = {
    label: params.label,
    ...(params.note ? { note: params.note } : {}),
    createdAt: new Date(),
    bundle: structuredClone(params.bundle),
  };

  const result = await db
    .collection<Omit<SiteSnapshotDoc, "_id">>(COLLECTIONS.siteSnapshots)
    .insertOne(doc);

  return serializeSiteSnapshot({ ...doc, _id: result.insertedId });
}

export async function listSiteSnapshots(limit = 30): Promise<SiteSnapshotRecord[]> {
  if (!isMongoConfigured()) return [];
  const db = await getDb();
  const bounded = Math.min(Math.max(limit, 1), 100);
  const docs = await db
    .collection<SiteSnapshotDoc>(COLLECTIONS.siteSnapshots)
    .find({})
    .sort({ createdAt: -1 })
    .limit(bounded)
    .toArray();
  return docs.map(serializeSiteSnapshot);
}

export async function getSiteSnapshotById(snapshotId: string): Promise<SiteSnapshotRecord | null> {
  if (!ObjectId.isValid(snapshotId)) return null;
  const db = await getDb();
  const doc = await db
    .collection<SiteSnapshotDoc>(COLLECTIONS.siteSnapshots)
    .findOne({ _id: new ObjectId(snapshotId) });
  return doc ? serializeSiteSnapshot(doc) : null;
}
