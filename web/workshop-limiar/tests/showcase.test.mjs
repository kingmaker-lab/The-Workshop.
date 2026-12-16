import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker.js';
const get=(path='/',method='GET')=>worker.fetch(new Request('https://workshop-limiar.wolfpackworkshop.workers.dev'+path,{method}));

test('research comes first: hardware, results and seven browseable cards',async()=>{
 const resp=await get(),html=await resp.text();
 assert.equal(resp.status,200);
 assert.match(html,/BANCADA 001 \/ INTEL CELERON N4020/);
 assert.match(html,/2 núcleos/);
 assert.match(html,/8 GB/);
 assert.match(html,/157 KiB: não se confirmou/);
 assert.match(html,/O piloto não comprova conformidade fiscal/);
 const cards=[...html.matchAll(/<a class="jump-card" href="#([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(cards,['icarus','athena','prometheus-checkpoints','hermes','cerberus-fase-ii','janus']);
 assert.match(html,/<a class="jump-card" href="\/hades">/);
 for(const id of new Set([...html.matchAll(/href="#([^"]+)"/g)].map(m=>m[1]))) {
   assert.ok(html.includes('id="'+id+'"'),'missing #'+id);
 }
 assert.match(html,/prefers-reduced-motion:reduce/);
 assert.match(html,/grid-template-columns:repeat\(auto-fit/);
});

test('HTTP routes and script-free security baseline stay the same',async()=>{
 for(const path of ['/','/index.html','/hades','/hades/']){
  const r=await get(path);
  assert.equal(r.status,200);
  assert.match(r.headers.get('content-security-policy'),/default-src 'none'/);
  assert.doesNotMatch(await r.text(),/<script\b|<iframe\b/);
  const head=await get(path,'HEAD');
  assert.equal(head.status,200);
  assert.equal(await head.text(),'');
 }
 assert.equal((await get('/not-a-project')).status,404);
 assert.equal((await get('/','POST')).status,405);
});

test('HADES public summary distinguishes evidence and pending benchmarks',async()=>{
 const r=await get('/hades'),html=await r.text();
 assert.equal(r.status,200);
 for(const phrase of ['23/23','32/32','448 combinações','nenhuma economia quantificada','HDS-001','HDS-002','HDS-003','HCE-CVE-001']) assert.ok(html.includes(phrase),phrase);
 for(const id of new Set([...html.matchAll(/href="#([^"]+)"/g)].map(m=>m[1]))) assert.ok(html.includes('id="'+id+'"'));
 assert.doesNotMatch(html,/github\.com\/kingmaker-lab\/Protocolo-Hades/);
});
