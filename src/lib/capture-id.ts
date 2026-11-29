// '<YYYY-MM-DD>/<uuid>': the id (and photo link) of a capture, reserved before the photo exists
export const newCaptureId = () =>
  `${new Date().toLocaleDateString('sv', { timeZone: 'Asia/Kuala_Lumpur' })}/${crypto.randomUUID()}`;
export const validCaptureId = (id: unknown): id is string =>
  typeof id === 'string' && /^\d{4}-\d{2}-\d{2}\/[0-9a-f-]{36}$/.test(id);
