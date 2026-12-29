import type { AstroCookies } from 'astro';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { ADMIN_COOKIE, CAPTURES_ROOT, backend } from './kiosks.ts';
import { DEFAULT_DESIGN, type Design } from './design.ts';

// Designer login = the dashboard admin login: the Creka OTP token in the creka_admin cookie, checked by the backend on every call.
// Any backend admin may edit the design.
export async function isDesigner(cookies: AstroCookies): Promise<boolean> {
  const token = cookies.get(ADMIN_COOKIE)?.value;
  return !!token && (await backend('/kiosks', {}, token).catch(() => null))?.ok === true;
}

// uploads sit in the persisted captures mount, so they survive redeploys and the node server serves them statically.
// '_' can't start a kiosk id, so no capture folder collides with it.
export const DESIGN_DIR = path.join(CAPTURES_ROOT, '_design');
export const DESIGN_URL = '/captures/demo/camwithnkob/_design';
const CONFIG = path.join(DESIGN_DIR, 'config.json');

export const readDesign = async (): Promise<Design> => {
  const saved = JSON.parse(await readFile(CONFIG, 'utf8').catch(() => '{}'));
  return { ...DEFAULT_DESIGN, ...saved };
};

export async function writeDesign(d: Design) {
  await mkdir(DESIGN_DIR, { recursive: true });
  await writeFile(`${CONFIG}.tmp`, JSON.stringify(d));
  await rename(`${CONFIG}.tmp`, CONFIG); // atomic: a kiosk never reads half a file
}
