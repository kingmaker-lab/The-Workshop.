import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import worker from '../_worker.js';

const base = 'https://workshop-labs.pages.dev';
const request = (path, method = 'GET') => worker.fetch(new Request(base + path, {method}));

test('NEXUS results route serves measured evidence from its mirrored HTML', async () => {
 const mirror = await readFile(new URL('../nexus/resultados/index.html', import.meta.url), 'utf8');
 const page = await request('/nexus/resultados/');
 assert.equal(page.status, 200);
 assert.equal(await page.text(), mirror);
 assert.equal(await (await request('/nexus/resultados/index.html')).text(), mirror);
 assert.match(mirror, /0,9568/);
 assert.match(mirror, /24,56% para 1,02%/);
 assert.match(mirror, /255,2 MiB/);
 assert.match(mirror, /id="exp012"/);
 assert.match(mirror, /−0,0126 \[−0,0265, 0,0031\]/);
 assert.match(mirror, /releases\/tag\/nexus06-research-2026-12-14/);
 assert.doesNotMatch(mirror, /<(?:script|iframe|form)\b/i);
 assert.match(page.headers.get('content-security-policy'), /script-src 'none'/);
 assert.match(page.headers.get('content-security-policy'), /connect-src 'none'/);
 assert.match(await (await request('/nexus/')).text(), /href="\/nexus\/resultados\/"/);
});

test('NEXUS results route redirects, supports HEAD and refuses writes', async () => {
 const redirect = await request('/nexus/resultados');
 assert.equal(redirect.status, 308);
 assert.equal(redirect.headers.get('location'), '/nexus/resultados/');
 const head = await request('/nexus/resultados/', 'HEAD');
 assert.equal(head.status, 200);
 assert.equal(await head.text(), '');
 const post = await request('/nexus/resultados/', 'POST');
 assert.equal(post.status, 405);
 assert.equal(post.headers.get('allow'), 'GET, HEAD');
 assert.equal((await request('/nexus/resultados/sensitive')).status, 404);
});
