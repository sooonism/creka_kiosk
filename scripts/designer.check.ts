// run: node --experimental-strip-types scripts/designer.check.ts
import assert from 'node:assert';
const { isDesigner } = await import('../src/lib/designer.ts');
assert.equal(await isDesigner({ get: () => undefined } as any), false); // no admin cookie, no backend call
const { DEFAULT_DESIGN } = await import('../src/lib/design.ts');
assert(Array.isArray(DEFAULT_DESIGN.idle) && DEFAULT_DESIGN.alert.img === '' && DEFAULT_DESIGN.place === undefined); // unset = today's kiosk behaviour
console.log('ok');
