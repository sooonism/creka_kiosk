export const prerender = false;

import type { APIRoute } from 'astro';
import { appendFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { newCaptureId, validCaptureId } from '../../lib/capture-id';
import { CAPTURES_ROOT, backend, capturesDir, validId } from '../../lib/kiosks';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

export const POST: APIRoute = async ({ request, url }) => {
  const kiosk = url.searchParams.get('kiosk');
  if (kiosk && !validId(kiosk)) return json({ error: 'Bad kiosk id' }, 400);
  const event = url.searchParams.get('event'); // event photos live in their own folder, not the shared photobooth one
  if (event && !validId(event)) return json({ error: 'Bad event' }, 400);

  // raw image/jpeg body (id + pose in the query, for slow uplinks: ~8x smaller than base64 png), else the json data-url png
  let png: Buffer, meta: unknown, given: unknown;
  const { default: sharp } = await import('sharp').catch(() => ({ default: null }));
  if (request.headers.get('content-type') === 'image/jpeg') {
    const jpeg = Buffer.from(await request.arrayBuffer());
    if (!jpeg.length) return json({ error: 'Empty image' }, 400);
    // stored as png so every `${id}.png` consumer stays as is; no sharp: keep the jpeg bytes (browsers sniff the type)
    png = sharp ? await sharp(jpeg).png().toBuffer().catch(() => jpeg) : jpeg;
    given = url.searchParams.get('id');
    meta = { pose: Number(url.searchParams.get('pose')) };
  } else {
    const body = await request.json();
    const match = typeof body.image === 'string' && body.image.match(/^data:image\/png;base64,(.+)$/);
    if (!match) return json({ error: 'Expected a data:image/png;base64 URL' }, 400);
    png = Buffer.from(match[1], 'base64');
    ({ meta, id: given } = body);
  }

  // <kiosk>/<YYYY-MM-DD>/<uuid>.png; the id is '<date>/<uuid>' so every consumer's `${kioskDir}${id}.png` still resolves
  // the id was reserved at countdown start (minted on the kiosk, or /api/reserve-capture) so the kiosk's QR already shows it
  const id = validCaptureId(given) ? given : newCaptureId();
  await mkdir(path.join(capturesDir(kiosk, event), id.split('/')[0]), { recursive: true });
  await writeFile(path.join(capturesDir(kiosk, event), `${id}.png`), png);
  // one json line per photo; lives in the persisted captures mount (so it is also served statically)
  // small jpeg for the idle slideshow / recent strip, so they don't decode full pngs. Best effort.
  try {
    await sharp!(png).resize(400).jpeg({ quality: 80 }).toFile(path.join(capturesDir(kiosk, event), `${id}.thumb.jpg`));
  } catch {}
  await appendFile(path.join(CAPTURES_ROOT, 'index.jsonl'), JSON.stringify({ id, kiosk, event, ts: Date.now(), meta }) + '\n');
  // creka_backend keeps the registry/log: it stores its own copy and logs the link. Best effort, never fails the capture.
  // ponytail: dual-write while the photo page/QR still read the local copy; drop the local file once they use the backend link
  if (kiosk && !event) await backend(`/kiosks/${kiosk}/captures`, { method: 'POST', body: JSON.stringify({ image: `data:image/png;base64,${png.toString('base64')}`, meta }) }).catch(() => {});

  return json({ id });
};
