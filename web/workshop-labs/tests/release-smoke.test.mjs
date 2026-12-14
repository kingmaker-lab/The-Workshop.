import test from 'node:test';
import assert from 'node:assert/strict';
import {copyFile, mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {verifyWorkshopLabs} from '../../../scripts/workshop-labs-release-smoke.mjs';
import worker from '../_worker.js';

const origin = 'https://preview.workshop-labs.pages.dev';
const workerFetch = (url, options) => worker.fetch(new Request(url, options));

async function artifact(t) {
 const dir = await mkdtemp(join(tmpdir(), 'workshop-smoke-'));
 t.after(() => rm(dir, {recursive: true, force: true}));
 await mkdir(join(dir, 'deploy'));
 await copyFile(new URL('../_worker.js', import.meta.url), join(dir, 'deploy', '_worker.js'));
 await writeFile(join(dir, 'release-manifest.json'), JSON.stringify({
  app: 'workshop-labs', commit: 'a'.repeat(40),
 }));
 return dir;
}

test('release smoke distinguishes stale content from the approved artifact', async t => {
 const dir = await artifact(t);
 await assert.rejects(verifyWorkshopLabs(origin, dir, () => new Response('stale')),
                      /content differs/);
 await verifyWorkshopLabs(origin, dir, workerFetch);
});

test('release smoke detects security header regressions', async t => {
 const dir = await artifact(t);
 await assert.rejects(verifyWorkshopLabs(origin, dir, async (url, options) => {
  const live = await workerFetch(url, options);
  const headers = new Headers(live.headers);
  headers.delete('content-security-policy');
  return new Response(live.body, {status: live.status, headers});
 }), /content-security-policy differs/);
});

test('release smoke rejects an unexpected method or deployment origin', async t => {
 const dir = await artifact(t);
 await assert.rejects(verifyWorkshopLabs(origin, dir, (url, options) => (
  options.method === 'POST' ? new Response('accepted') : workerFetch(url, options)
 )), /reject POST/);
 await assert.rejects(verifyWorkshopLabs('https://example.test', dir, workerFetch),
                      /Expected a Workshop Labs Pages URL/);
});
