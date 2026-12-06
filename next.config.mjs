import fs from "node:fs";
import path from "node:path";

/**
 * The wallpaper folders hold ~3 GB of originals. `/api/img/[id]` resolves paths
 * dynamically from `process.cwd()`, which makes Next.js fall back to tracing the
 * *whole* project into that serverless function (6.4 GB on Vercel, over the 5 GB
 * limit). Excluding the media folders keeps the function small; at runtime they
 * are served from NEXT_PUBLIC_MEDIA_BASE (see lib/wallpapers.ts).
 */
const MEDIA_EXT = new Set([
  ".png", ".jpg", ".jpeg", ".webp", ".gif", ".avif", ".bmp",
  ".mp4", ".webm", ".mov", ".m4v",
]);
const NOT_MEDIA = new Set([
  "app", "components", "lib", "scripts", "public", "node_modules", "out",
]);

const mediaGlobs = fs
  .readdirSync(process.cwd(), { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && !entry.name.startsWith(".") && !NOT_MEDIA.has(entry.name))
  .filter((entry) => {
    try {
      return fs
        .readdirSync(path.join(process.cwd(), entry.name))
        .some((file) => MEDIA_EXT.has(path.extname(file).toLowerCase()));
    } catch {
      return false;
    }
  })
  .map((entry) => `./${entry.name}/**/*`);

/** Never bundle media, the git object store or build caches into a function. */
const TRACE_EXCLUDES = [...mediaGlobs, "./.git/**/*", "./.next/cache/**/*", "./out/**/*"];

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Resolved here so both the server and the client bundle see the same value.
  env: {
    NEXT_PUBLIC_MEDIA_BASE: (
      process.env.NEXT_PUBLIC_MEDIA_BASE ||
      (process.env.VERCEL ? "https://raw.githubusercontent.com/HOTHEAD01TH/Infinitile/main" : "")
    ).replace(/\/+$/, ""),
  },
  images: {
    unoptimized: true,
  },
  outputFileTracingExcludes: {
    // Route globs use picomatch: `*` does not cross "/", so list the nested
    // route explicitly and keep `/**` as a catch-all for future routes.
    "/api/img/*": TRACE_EXCLUDES,
    "/**": TRACE_EXCLUDES,
    "next-server": TRACE_EXCLUDES,
  },
  outputFileTracingIncludes: {
    "/api/img/*": ["./public/data/wallpapers.json"],
  },
};

export default nextConfig;
