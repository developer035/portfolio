import { MongoClient, type Collection, type Db, type Document } from "mongodb";

export const COLLECTIONS = {
  siteSettings: "site_settings",
  socials: "socials",
  skillCategories: "skill_categories",
  skills: "skills",
  projects: "projects",
  experiences: "experiences",
  achievements: "achievements",
  featuredItems: "featured_items",
  mediaAssets: "media_assets",
  revisions: "revisions",
  siteSnapshots: "site_snapshots",
} as const;

interface MongoGlobalCache {
  clientPromise?: Promise<MongoClient>;
  indexesPromise?: Promise<void>;
}

const globalForMongo = globalThis as typeof globalThis & {
  __minimalPortfolioMongo?: MongoGlobalCache;
};

function getGlobalCache(): MongoGlobalCache {
  if (!globalForMongo.__minimalPortfolioMongo) {
    globalForMongo.__minimalPortfolioMongo = {};
  }
  return globalForMongo.__minimalPortfolioMongo;
}

export function isMongoConfigured(): boolean {
  return Boolean(process.env.MONGODB_URI?.trim());
}

export function getMongoDbName(): string {
  return process.env.MONGODB_DB_NAME?.trim() || "minimal_portfolio";
}

export async function getMongoClient(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error("MONGODB_URI is not configured.");
  }

  const cache = getGlobalCache();
  if (!cache.clientPromise) {
    const client = new MongoClient(uri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 8000,
    });
    cache.clientPromise = client.connect().catch((error) => {
      cache.clientPromise = undefined;
      throw error;
    });
  }

  return cache.clientPromise;
}

async function ensureMediaObjectKeyIndex(db: Db): Promise<void> {
  const col = db.collection(COLLECTIONS.mediaAssets);
  const desiredOptions = {
    name: "objectKey_1",
    unique: true,
    partialFilterExpression: { objectKey: { $type: "string" } },
  };

  try {
    const existingIndexes = await col.indexes().catch(() => []);
    const oldObjectKeyIndex = existingIndexes.find((idx) => idx.name === "objectKey_1");
    if (oldObjectKeyIndex && !oldObjectKeyIndex.partialFilterExpression) {
      await col.dropIndex("objectKey_1").catch(() => {});
    }
    await col.createIndex({ objectKey: 1 }, desiredOptions);
  } catch (indexErr: unknown) {
    const errObj = indexErr as { code?: number; message?: string };
    const msg = errObj?.message ?? String(indexErr);
    if (
      errObj?.code === 85 ||
      errObj?.code === 86 ||
      msg.includes("same name") ||
      msg.includes("already exists") ||
      msg.includes("IndexOptionsConflict") ||
      msg.includes("IndexKeySpecsConflict")
    ) {
      await col.dropIndex("objectKey_1").catch(() => {});
      await col.createIndex({ objectKey: 1 }, desiredOptions);
      return;
    }
    throw indexErr;
  }
}

export async function ensureMongoIndexes(db: Db): Promise<void> {
  const cache = getGlobalCache();
  if (!cache.indexesPromise) {
    cache.indexesPromise = (async () => {
      await Promise.all([
        db.collection(COLLECTIONS.socials).createIndex({ key: 1 }, { unique: true }),
        db.collection(COLLECTIONS.socials).createIndex({ order: 1 }),
        db.collection(COLLECTIONS.skillCategories).createIndex({ key: 1 }, { unique: true }),
        db.collection(COLLECTIONS.skillCategories).createIndex({ order: 1 }),
        db.collection(COLLECTIONS.skills).createIndex({ key: 1 }, { unique: true }),
        db.collection(COLLECTIONS.skills).createIndex({ categoryKey: 1, order: 1 }),
        db.collection(COLLECTIONS.projects).createIndex({ slug: 1 }, { unique: true }),
        db.collection(COLLECTIONS.projects).createIndex({ order: 1 }),
        db.collection(COLLECTIONS.experiences).createIndex({ slug: 1 }, { unique: true }),
        db.collection(COLLECTIONS.experiences).createIndex({ order: 1 }),
        db.collection(COLLECTIONS.achievements).createIndex({ slug: 1 }, { unique: true }),
        db.collection(COLLECTIONS.achievements).createIndex({ order: 1 }),
        db.collection(COLLECTIONS.featuredItems).createIndex({ slug: 1 }, { unique: true }),
        db.collection(COLLECTIONS.featuredItems).createIndex({ order: 1 }),
        db.collection(COLLECTIONS.mediaAssets).createIndex({ slot: 1, entityKey: 1, version: -1 }),
        db.collection(COLLECTIONS.mediaAssets).createIndex({ folder: 1, createdAt: -1 }),
        ensureMediaObjectKeyIndex(db),
        db
          .collection(COLLECTIONS.revisions)
          .createIndex({ scope: 1, entityKey: 1, version: -1 }, { unique: true }),
        db.collection(COLLECTIONS.revisions).createIndex({ createdAt: -1 }),
        db.collection(COLLECTIONS.siteSnapshots).createIndex({ createdAt: -1 }),
      ]);
    })().catch((error) => {
      cache.indexesPromise = undefined;
      throw error;
    });
  }

  await cache.indexesPromise;
}

export async function getDb(): Promise<Db> {
  const client = await getMongoClient();
  const db = client.db(getMongoDbName());
  await ensureMongoIndexes(db);
  return db;
}

export async function getCollection<T extends Document = Document>(
  name: (typeof COLLECTIONS)[keyof typeof COLLECTIONS]
): Promise<Collection<T>> {
  const db = await getDb();
  return db.collection<T>(name);
}
