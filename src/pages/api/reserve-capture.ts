export const prerender = false;

import type { APIRoute } from 'astro';
import { newCaptureId } from '../../lib/capture-id';

// called when the countdown starts: the kiosk shows the QR for this id while the photo is still being taken,
// then save-capture binds the uploaded image to it
export const POST: APIRoute = async () =>
  new Response(JSON.stringify({ id: newCaptureId() }), { headers: { 'Content-Type': 'application/json' } });
