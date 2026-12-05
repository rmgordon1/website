/**
 * Global site configuration.
 *
 * Media (images/videos) live in AWS S3 and are served through a CloudFront
 * distribution. Reference assets via `mediaUrl()` so the base can be swapped
 * (e.g. local `/static/...` during early dev vs. the CDN in production).
 */

// CloudFront distribution base (from media_mapping.txt).
export const CDN_BASE = 'https://dx09qkoz6th2f.cloudfront.net';

// Homepage videos live at `${CDN_BASE}/homepage/<file>.webm` (and matching .mp4).
// Set to '' to fall back to files in /public during local-only work.
// PUBLIC_MEDIA_BASE overrides it for a build or dev run, e.g. to preview media
// before it's uploaded: PUBLIC_MEDIA_BASE=http://localhost:4400 npm run dev
export const MEDIA_BASE: string = import.meta.env.PUBLIC_MEDIA_BASE ?? CDN_BASE;

/** Build an absolute URL for a media asset (CloudFront in production). */
export function mediaUrl(path: string): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${MEDIA_BASE}${clean}`;
}

/**
 * Prefix a site-internal path with the configured `base` (now '/').
 * Use for every link/asset that lives in this site (not CDN media).
 */
export function url(path: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${base}${clean}`;
}

/**
 * The three.js game (the elephant simulator). nginx serves it at
 * /elephant-simulator/ in production. In `npm run dev` it is on Vite's own
 * server (`npm run dev` in threejs/, port 5173), on the same host this site
 * was opened from.
 */
export function gameUrl(hostname: string): string {
  const path = '/elephant-simulator/';
  return import.meta.env.DEV ? `http://${hostname}:5173${path}` : path;
}

export const site = {
  title: 'Bert — Art Portfolio',
  description: 'A static, media-driven art portfolio.',
} as const;
