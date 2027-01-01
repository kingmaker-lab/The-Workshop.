import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker.js';
const get=(path='/',method='GET')=>worker.fetch(new Request('https://workshop-limiar.wolfpackworkshop.workers.dev'+path,{method}));
test('2027 theme uses progressive CSS without JavaScript, external styles or graphics dependencies',async()=>{
  for(const path of ['/','/hades']){
    const response=await get(path);
    const html=await response.text();
    assert.match(html,/Research observatory/);
    assert.match(html,/perspective\(1200px\)/);
    assert.match(html,/prefers-reduced-motion:reduce/);
    assert.match(html,/transition:none!important/);
    assert.doesNotMatch(html,/<script\b|<iframe\b|@import|<link[^>]*rel="stylesheet"/i);
    assert.match(response.headers.get('content-security-policy'),/default-src 'none'/);
    assert.equal(response.headers.get('x-frame-options'),'DENY');
  }
});
test('existing JSON routes remain accessible and HEAD has no body',async()=>{
  for(const path of ['/hades/atlas.json','/hades/medidas.json']){
    const response=await get(path);
    assert.equal(response.status,200);
    assert.match(response.headers.get('content-type'),/application\/json/);
    assert.equal(typeof await response.json(),'object');
    const head=await get(path,'HEAD');
    assert.equal(head.status,200);
    assert.equal(await head.text(),'');
  }
});
