import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';

const productionHost = 'workshop-labs.pages.dev';
const routes = ['/', '/nexus/', '/nexus/exp009/', '/nexus/exp009/report.css'];
const extendedResults = '/nexus/resultados/';

export async function verifyWorkshopLabs(base, artifact, fetcher = fetch) {
 const origin = new URL(base);
 if (origin.protocol !== 'https:' ||
     !(origin.hostname === productionHost || origin.hostname.endsWith('.' + productionHost))) {
  throw new Error('Expected a Workshop Labs Pages URL');
 }
 const root = resolve(artifact);
 const manifest = JSON.parse(await readFile(resolve(root, 'release-manifest.json'), 'utf8'));
 if (manifest.app !== 'workshop-labs' || !/^[a-f0-9]{40}$/.test(manifest.commit)) {
  throw new Error('Expected the Workshop Labs release manifest for a commit');
 }
 const {default: worker} = await import(pathToFileURL(resolve(root, 'deploy/_worker.js')));
 const hasResults = (await worker.fetch(new Request(new URL(extendedResults, origin)))).status === 200;
 for (const route of hasResults ? [...routes, extendedResults] : routes) {
  const url = new URL(route, origin);
  url.searchParams.set('release', manifest.commit);
  const expected = await worker.fetch(new Request(url));
  const live = await fetcher(url, {redirect: 'error', signal: AbortSignal.timeout(10_000)});
  if (expected.status !== 200 || live.status !== 200 || await expected.text() !== await live.text()) {
   throw new Error(`Published content differs from the approved artifact at ${route}`);
  }
  for (const name of ['content-security-policy', 'x-content-type-options', 'x-frame-options']) {
   if (!expected.headers.has(name) || live.headers.get(name) !== expected.headers.get(name)) {
    throw new Error(`Published ${name} differs from the approved artifact at ${route}`);
   }
  }
 }
 const post = await fetcher(new URL('/nexus/exp009/', origin), {
  method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10_000),
 });
 if (post.status !== 405 || post.headers.get('allow') !== 'GET, HEAD') {
  throw new Error('Expected the EXP-009 route to reject POST');
 }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
 const [base, artifact] = process.argv.slice(2);
 let failure;
 for (let attempt = 0; attempt < 6; attempt++) {
  try {
   await verifyWorkshopLabs(base, artifact);
   console.log('Verified Workshop Labs artifact content, security headers and method restrictions');
   failure = undefined;
   break;
  } catch (error) {
   failure = error;
   if (attempt < 5) await delay(2500);
  }
 }
 if (failure) throw failure;
}
