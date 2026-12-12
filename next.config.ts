import type { NextConfig } from "next";
import type { RemotePattern } from "next/dist/shared/lib/image-config";

function buildImageRemotePatterns(): RemotePattern[] {
  const patterns: RemotePattern[] = [
    {
      protocol: "https",
      hostname: "**.r2.dev",
    },
    {
      protocol: "https",
      hostname: "**.rohantewari.dev",
    },
  ];

  const r2PublicUrl = process.env.R2_PUBLIC_URL?.trim();
  if (r2PublicUrl) {
    try {
      const parsed = new URL(r2PublicUrl);
      const protocol = parsed.protocol === "http:" ? "http" : "https";
      const alreadyIncluded = patterns.some(
        (entry) => entry.protocol === protocol && entry.hostname === parsed.hostname
      );
      if (!alreadyIncluded && parsed.hostname) {
        patterns.push({
          protocol,
          hostname: parsed.hostname,
          ...(parsed.port ? { port: parsed.port } : {}),
        });
      }
    } catch {
      // Ignore malformed env value during config evaluation; runtime R2 helpers validate strictly.
    }
  }

  return patterns;
}

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  serverExternalPackages: ["@aws-sdk/s3-request-presigner"],
  experimental: {
    optimizePackageImports: ["lucide-react", "simple-icons"],
  },
  images: {
    remotePatterns: buildImageRemotePatterns(),
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
