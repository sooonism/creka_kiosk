export const prerender = false;

import type { APIRoute } from 'astro';
import { isDesigner } from '../../lib/designer';

export { POST, DELETE } from './auth'; // same Creka OTP login and cookie as the dashboard

export const GET: APIRoute = async ({ cookies }) => {
  const ok = await isDesigner(cookies);
  return new Response(JSON.stringify(ok ? { email: 'admin' } : { error: 'sign in required' }), { status: ok ? 200 : 401, headers: { 'Content-Type': 'application/json' } });
};
