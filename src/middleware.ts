import { defineMiddleware } from 'astro:middleware';

// A QR is scanned before its photo finishes uploading, so the first hit on /captures/<id>.png is a 404.
// Without this, Cloudflare caches that 404 (edge + 4h browser TTL) and the photo link stays broken after the upload lands.
export const onRequest = defineMiddleware(async (_, next) => {
  const res = await next();
  if (res.status === 404) res.headers.set('Cache-Control', 'no-store');
  return res;
});
