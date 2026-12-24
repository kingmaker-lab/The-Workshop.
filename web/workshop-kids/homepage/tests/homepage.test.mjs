import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
import {JSDOM,VirtualConsole} from 'jsdom';
const source=fs.readFileSync(new URL('../../worker.js',import.meta.url),'utf8').replace(/export default \{ fetch\(request,env\)\{return respond\(request,env\);\} \};\s*$/,'');
const ctx=vm.createContext({Request,Response,URL,TextDecoder,Uint8Array,atob,addEventListener(){}});
vm.runInContext(source,ctx,{timeout:5000});
const route=(p,method='GET')=>ctx.respond(new Request('https://workshop-kids.test'+p,{method}));
const delay=()=>new Promise(r=>setTimeout(r,40));
test('Homepage serves SSR and local script under existing restrictive CSP; old anchors/activities retained',async()=>{
 const home=route('/');const html=await home.text();
 assert.match(html,/Estação de descobertas/i);
 const csp=home.headers.get('Content-Security-Policy');
 assert.match(csp,/script-src 'self'/);
 assert.match(csp,/connect-src 'none'/);
 assert.doesNotMatch(csp,/unsafe-inline|unsafe-eval/);
 assert.match(html,/src="\/home-2027.js" defer/);
 assert.match(html,/src="\/app.js" defer/);
 for(const id of ['conteudo','game-lab','explorar','jogar','conversar','blade','novidades-mascotes','responsaveis'])assert.match(html,new RegExp('id="'+id+'"'));
 const script=route('/home-2027.js');assert.equal(script.status,200);
 assert.match(script.headers.get('Content-Type'),/javascript/);
 assert.equal(script.headers.get('Content-Security-Policy'),csp);
 assert.equal(route('/home-2027.js','POST').status,405);
 assert.equal(await route('/home-2027.js','HEAD').text(),'');
 assert.doesNotMatch(html,/<script[^>]+src="https?:/);
 assert.doesNotMatch(html,/data:image/);
 for(const p of ['/jogos/','/jogos/robot-factory/','/jogos/cyber-guardian/','/jogos/mini-circuit/','/jogar/','/criar/','/heart/','/blade/','/blade/conversar/'])assert.equal(route(p).status,200,p);
});
test('Hydrated mission selector works and existing four-level bonus still completes and restarts',async()=>{
 const errors=[];const virtualConsole=new VirtualConsole();virtualConsole.on('jsdomError',e=>errors.push(e));
 const dom=new JSDOM(await route('/').text(),{url:'https://workshop-kids.test/',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole});
 const w=dom.window,d=w.document;
 try{
  assert.equal(d.querySelectorAll('.mission').length,6,'SSR missions must exist even without scripts');
  w.eval(await route('/home-2027.js').text());w.eval(await route('/app.js').text());
  await delay();
  d.querySelectorAll('.filters button')[2].click();await delay();
  assert.equal(d.querySelectorAll('.mission').length,1);
  assert.match(d.querySelector('.mission h3').textContent,/Cyber Guardian/);
  assert.equal(d.querySelector('.filters button[aria-pressed=true]').textContent,'Segurança');
  d.querySelector('.filters button').click();await delay();
  assert.equal(d.querySelectorAll('.mission').length,6);
  assert.equal(d.querySelector('#stage').textContent,'Desafio 1 de 4');
  const wrong=d.querySelector('#choices button[data-answer="1"]');wrong.click();
  assert.match(d.querySelector('#feedback').textContent,/Quase/);
  for(const [i,answer] of [0,1,2,1].entries()){
   d.querySelector('#choices button[data-answer="'+answer+'"]').click();
   if(i<3){assert.equal(d.querySelector('#next').hidden,false);d.querySelector('#next').click();}
  }
  assert.match(d.querySelector('#feedback').textContent,/Parabéns/);
  assert.equal(d.querySelector('#restart').hidden,false);
  d.querySelector('#restart').click();assert.equal(d.querySelector('#stage').textContent,'Desafio 1 de 4');
  assert.equal(errors.length,0);
  assert.equal(w.localStorage.length,0);
 }finally{w.close();}
});
