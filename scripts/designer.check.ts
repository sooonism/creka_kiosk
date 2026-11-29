// run: node --experimental-strip-types scripts/designer.check.ts
import assert from 'node:assert';
process.env.DESIGNER_SECRET = 'x';
const { makeSession, sessionEmail, isDesignerEmail } = await import('../src/lib/designer.ts');
assert(isDesignerEmail('Boonelee@gmail.com') && !isDesignerEmail('z@z.z'));
const ok = makeSession('sooonism@gmail.com');
assert.equal(sessionEmail(ok), 'sooonism@gmail.com');
assert.equal(sessionEmail(ok.slice(0, -2) + 'xx'), null); // bad signature
assert.equal(sessionEmail(makeSession('z@z.z')), null); // not on the list
assert.equal(sessionEmail(undefined), null);
const { DEFAULT_DESIGN } = await import('../src/lib/design.ts');
assert(Array.isArray(DEFAULT_DESIGN.idle) && DEFAULT_DESIGN.alert.img === '' && DEFAULT_DESIGN.place === undefined); // unset = today's kiosk behaviour
console.log('ok');
