export const prerender = false;

import type { APIRoute } from 'astro';
import { unlink, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { DESIGNER_COOKIE, DESIGN_DIR, DESIGN_URL, readDesign, sessionEmail, writeDesign } from '../../lib/designer';
import { DEFAULT_DESIGN, DEFAULT_PLACE, type Place, type PlaceKey } from '../../lib/design';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const EXT: Record<string, string> = { 'image/png': 'png', 'image/webp': 'webp', 'image/jpeg': 'jpg' };
const MAX_BYTES = 8 * 1024 * 1024;
const MIN_POSES = 2; // the kiosk picks a new pose different from the last one

// drop an uploaded file once the config no longer points at it (shipped images aren't ours to delete)
const dropUpload = (url: string) => (url.startsWith(`${DESIGN_URL}/`) ? unlink(path.join(DESIGN_DIR, path.basename(url))).catch(() => {}) : undefined);

// the kiosk reads this on load; no login
export const GET: APIRoute = async () => json(await readDesign());

// designer only. POST multipart {kind: bg|pose|idle|alert, file}: bg and alert replace, pose and idle append.
export const POST: APIRoute = async ({ request, cookies }) => {
  if (!sessionEmail(cookies.get(DESIGNER_COOKIE)?.value)) return json({ error: 'sign in required' }, 401);
  const form = await request.formData();
  const kind = form.get('kind'), file = form.get('file');
  const ext = file instanceof File ? EXT[file.type] : undefined;
  if (!['bg', 'pose', 'idle', 'alert'].includes(kind as string) || !(file instanceof File) || !ext) return json({ error: 'send kind=bg|pose and a png/webp/jpeg file' }, 400);
  if (file.size > MAX_BYTES) return json({ error: 'image over 8 MB' }, 413);

  // unique name per upload: the host caches static files, so a reused name would show the old image
  const name = `${kind}-${Date.now()}.${ext}`;
  await mkdir(DESIGN_DIR, { recursive: true });
  await writeFile(path.join(DESIGN_DIR, name), Buffer.from(await file.arrayBuffer()));
  const design = await readDesign();
  const url = `${DESIGN_URL}/${name}`;
  if (kind === 'bg') await writeDesign({ ...design, bg: url });
  else if (kind === 'alert') await writeDesign({ ...design, alert: { ...design.alert, img: url } });
  else if (kind === 'idle') await writeDesign({ ...design, idle: [...design.idle, url] });
  else await writeDesign({ ...design, poses: [...design.poses, url] });
  if (kind === 'bg') await dropUpload(design.bg);
  if (kind === 'alert') await dropUpload(design.alert.img);
  return json(await readDesign());
};

const num = (v: unknown, min: number, max: number, fallback: number) => (Number.isFinite(v) ? Math.min(max, Math.max(min, v as number)) : fallback);

// designer only. JSON {message?: string, captions?: string[], place?: {left,right,multi: {x,y,r,s}}}: the alert text and nkob's positions
export const PUT: APIRoute = async ({ request, cookies }) => {
  if (!sessionEmail(cookies.get(DESIGNER_COOKIE)?.value)) return json({ error: 'sign in required' }, 401);
  const body = await request.json().catch(() => ({}));
  const design = await readDesign();
  if (typeof body.message === 'string') design.alert = { ...design.alert, message: body.message.slice(0, 120) };
  if (Array.isArray(body.captions)) {
    design.captions = body.captions.filter((c: unknown) => typeof c === 'string').map((c: string) => c.trim().slice(0, 80)).filter(Boolean).slice(0, 30);
  }
  if (body.place && typeof body.place === 'object') {
    const place = {} as Record<PlaceKey, Place>;
    for (const k of Object.keys(DEFAULT_PLACE) as PlaceKey[]) {
      const p = body.place[k] ?? {};
      place[k] = { x: num(p.x, -300, 300, DEFAULT_PLACE[k].x), y: num(p.y, -300, 300, DEFAULT_PLACE[k].y), r: num(p.r, -180, 180, DEFAULT_PLACE[k].r), s: num(p.s, 0.5, 10, DEFAULT_PLACE[k].s) };
    }
    design.place = place;
  }
  await writeDesign(design);
  return json(design);
};

// ?kind=bg|alert|place resets to the shipped one; ?kind=idle|pose&url=<url> removes that image (poses keep at least 2, idle may go to 0 = shipped)
export const DELETE: APIRoute = async ({ cookies, url }) => {
  if (!sessionEmail(cookies.get(DESIGNER_COOKIE)?.value)) return json({ error: 'sign in required' }, 401);
  const design = await readDesign();
  let target = url.searchParams.get('url') ?? '';
  const kind = url.searchParams.get('kind');
  if (kind === 'bg') (target = design.bg), (design.bg = DEFAULT_DESIGN.bg);
  else if (kind === 'alert') (target = design.alert.img), (design.alert = DEFAULT_DESIGN.alert);
  else if (kind === 'place') delete design.place;
  else if (kind === 'idle' && design.idle.includes(target)) design.idle = design.idle.filter((p) => p !== target);
  else if (kind === 'pose' && design.poses.includes(target)) {
    if (design.poses.length <= MIN_POSES) return json({ error: `keep at least ${MIN_POSES} expressions` }, 400);
    design.poses = design.poses.filter((p) => p !== target);
  } else return json({ error: 'unknown image' }, 400);
  await writeDesign(design);
  await dropUpload(target);
  return json(design);
};
