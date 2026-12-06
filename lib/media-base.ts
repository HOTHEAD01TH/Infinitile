/**
 * Where the original wallpaper files are served from — shared by client and
 * server code, so this module must not import anything from node.
 *
 * On serverless hosts (Vercel) the ~3 GB of media folders cannot be bundled into
 * the function, so originals are redirected to a media host instead. The value is
 * resolved in next.config.mjs and inlined here through NEXT_PUBLIC_MEDIA_BASE.
 */
export const MEDIA_BASE = (process.env.NEXT_PUBLIC_MEDIA_BASE ?? "").replace(/\/+$/, "");

/** True when originals come from MEDIA_BASE instead of the local filesystem. */
export const REMOTE_MEDIA = MEDIA_BASE.length > 0;

type MediaRef = { id: number; c: string; f: string };

/** Public URL of the untouched original file. */
export function originalUrl(item: MediaRef) {
  if (!REMOTE_MEDIA) return `/api/img/${item.id}`;
  return `${MEDIA_BASE}/${item.c}/${encodeURIComponent(item.f)}`;
}
