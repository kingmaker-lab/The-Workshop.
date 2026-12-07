import test from 'node:test';
import assert from 'node:assert/strict';
import current from '../_worker.js';
import legacy from '../../ares-site/_worker.js';

const origin = 'https://workshop-labs.pages.dev';
const req = (path, method='GET') => new Request(origin + path,{method});
const pages = [
 '/projects/ares', '/projects/ares/tcp-foundation', '/projects/ares/http-parser',
 '/projects/ares/responses-routing', '/projects/ares/static-files', '/projects/wolf-vm',
 '/ares', '/ares/tcp-foundation', '/ares/http-parser',
 '/ares/responses-routing', '/ares/static-files', '/wolf-vm',
];
const assets = ['/assets/ares.css', '/assets/ares.js', '/assets/tcp.css',
 '/assets/http-parser.css', '/favicon.svg'];

test('ARES and WOLF-VM preserve their original routes and assets, no GitHub redirect', async () => {
 for (const path of [...pages.flatMap(p=>[p,p+'/']),...assets]) {
   const [a,b] = await Promise.all([current.fetch(req(path)),legacy.fetch(req(path))]);
   assert.equal(a.status,200,path);
   assert.equal(a.headers.get('location'),null,path);
   for (const h of ['Content-Type','Content-Security-Policy','X-Frame-Options','X-Content-Type-Options']) {
     assert.equal(a.headers.get(h),b.headers.get(h),path+' '+h);
   }
   const actual=await a.text(), original=await b.text();
   if (/^\/(?:projects\/)?(?:ares|wolf-vm)\/?$/.test(path)) {
     // Only the two landing pages can differ from the archived site.
     for (const link of (original.match(/href="[^"]+"/g)||[])) assert.ok(actual.includes(link), path+' lost '+link);
   } else assert.equal(actual,original,path);
   const head=await current.fetch(req(path,'HEAD'));
   assert.equal(head.status,200,path);
   assert.equal(await head.text(),'',path);
 }
});

test('unknown project paths stay 404; no server-side execution routes are added', async () => {
 for (const path of ['/projects/ares/no-such-page','/projects/wolf-vm/execute','/_worker.js']) {
   assert.equal((await current.fetch(req(path))).status,404,path);
 }
});
