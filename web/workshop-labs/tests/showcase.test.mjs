import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../_worker.js';

const host = 'https://workshop-labs.pages.dev';
const view = (path) => worker.fetch(new Request(host + path));
test('the public showcase links each project to a visual page or demo, not a repository', async () => {
 const r = await view('/');
 assert.equal(r.status,200);
 assert.match(r.headers.get('content-security-policy'),/script-src 'none'/);
 const page=await r.text();
 assert.match(page,/Engenharia em <span>exposição/);
 const cards=[...page.matchAll(/<a\b[^>]*\bclass="([^"]+)"[^>]*>/g)].filter(m=>m[1].split(/\s+/).includes('card'));
 const links=cards.map(m=>m[0].match(/href="([^"]+)"/)?.[1]);
 assert.ok(links.length>=15);
 assert.equal(new Set(links).size,links.length);
 for (const path of links) {
   assert.ok(path,'every card has a destination');
   const url=new URL(path,host);
   assert.equal(url.protocol,'https:');
   assert.doesNotMatch(url.hostname,/(^|\.)(github\.com|gitlab\.com|bitbucket\.org)$/i,path);
   if(url.origin===host) assert.equal((await view(url.pathname)).status,200,path);
 }
 assert.match(page,/href="https:\/\/github\.com\/kingmaker-lab\/The-Workshop\."/);
 assert.doesNotMatch(page,/<script\b/i);
});
test('the WOLF-VM illustration uses expandable fixed examples, not code entered by the visitor', async () => {
 const r=await view('/projects/wolf-vm/');
 const page=await r.text();
 assert.equal(r.status,200);
 assert.match(page,/id="visualizador"/);
 assert.equal((page.match(/<summary>/g)||[]).length,3);
 assert.match(page,/8 em R0/);
 assert.doesNotMatch(page,/<script\b|<form\b|<textarea\b/i);
});
test('ARES still displays the four original studies and the copy control', async () => {
 const page=await (await view('/projects/ares/')).text();
 assert.match(page,/4 ESTUDOS PUBLICADOS/);
 assert.match(page,/id="copycode"/);
 for(const part of ['tcp-foundation','http-parser','responses-routing','static-files']) {
   const path='/projects/ares/'+part+'/';
   assert.ok(page.includes('href="'+path+'"'));
   assert.equal((await view(path)).status,200);
 }
});
