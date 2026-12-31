import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker from '../worker.js';
import { categories, matching, missions, pickMission } from '../homepage/missions.js';

const site = 'https://workshop-kids.test';
const get = (path,method='GET') => worker.fetch(new Request(site+path,{method}),{});

test('Todos os destinos das missões, do menu e das famílias funcionam sem JS', async()=>{
  const html = await get('/').text();
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(ids.length,new Set(ids).size);
  for (const id of ['inicio','conteudo','game-lab','explorar','conversar','jogar','blade','novidades-mascotes','responsaveis'])
    assert.ok(ids.includes(id),id);
  const hrefs = Array.from(html.matchAll(/<a [^>]*?href="([^"]+)"/g),m=>m[1]);
  for (const url of new Set(hrefs)) {
    if (url.startsWith('#')) assert.ok(ids.includes(url.slice(1)),url);
    else if (url.startsWith('/')) {
      const [path,fragment] = url.split('#');
      const response=get(path);
      assert.equal(response.status,200,path);
      if (fragment) assert.ok((await response.text()).includes('id="'+fragment+'"'));
    } else assert.equal(url,'https://workshop-news.pages.dev/#workshop');
  }
  assert.equal(html.match(/class="missionlink"/g).length,6);
  for (const m of missions) assert.ok(hrefs.includes(m.url),m.title);
});

test('Categorias mantêm a ordem e todas as atividades acessíveis', ()=>{
  assert.deepEqual(categories,['Todas','Programação','Segurança','Ciência','Criação','Lógica']);
  assert.deepEqual(categories.map(c=>matching(c).length),[6,2,1,1,1,1]);
  assert.deepEqual(matching('Todas'),missions);
  assert.equal(matching('Segurança')[0].id,'guardian');
  assert.deepEqual(matching('Programação').map(m=>m.id),['robot','algo']);
});

test('O sorteio alcança as seis missões e nunca repete a anterior', ()=>{
  for (const previous of [null,...missions]) {
    const options = missions.filter(m=>m!==previous);
    const samples = options.map((_,i)=>pickMission(previous,()=> (i+.5)/options.length));
    assert.deepEqual(samples,options);
    assert.equal(pickMission(previous,()=>0),options[0]);
    assert.equal(pickMission(previous,()=>1-Number.EPSILON),options.at(-1));
  }
});

test('Imagens, fontes e licenças são idênticas às fontes locais e atendem só a GET e HEAD',async()=>{
  for (const name of ['estacao.webp','missoes.webp','fredoka-latin.ttf','nunito-latin.ttf','fredoka-OFL.txt','nunito-OFL.txt']) {
    const path='/assets/'+name;
    const res = get(path);
    const mime = name.endsWith('.webp')?'image/webp':name.endsWith('.ttf')?'font/ttf':'text/plain';
    assert.equal(res.status,200);
    assert.equal(res.headers.get('content-type').split(';')[0],mime);
    assert.deepEqual(Buffer.from(await res.arrayBuffer()),readFileSync(new URL('..'+path,import.meta.url)));
    assert.equal(get(path,'HEAD').status,200);
    assert.equal((await get(path,'HEAD').arrayBuffer()).byteLength,0);
    assert.equal(get(path,'POST').status,405);
  }
  assert.equal(get('/assets/desconhecido.webp').status,404);
});

test('Início mantém o conteúdo na mesma origem, os jogos e chats conservam as políticas originais',async()=>{
  const policy = path => get(path).headers.get('Content-Security-Policy');
  assert.equal(policy('/'),policy('/index.html'));
  assert.equal(policy('/'),policy('/home-2027.js'));
  assert.match(policy('/'),/font-src 'self'/);
  assert.match(policy('/'),/script-src 'self'/);
  assert.match(policy('/'),/connect-src 'none'/);
  assert.doesNotMatch(policy('/'),/unsafe-inline|unsafe-eval|data:/);
  assert.doesNotMatch(await get('/').text(),/<(?:script|img|link)\s[^>]*(?:src|href)="(?:https?:|\/\/|data:)/);
  assert.doesNotMatch(await get('/styles.css').text(),/@import|https?:\/\//);
  for (const path of ['/jogar/','/jogos/','/heart/','/blade/conversar/','/criar/'])
    assert.match(policy(path), /font-src 'none'/);
  assert.match(policy('/heart/'),/connect-src 'self'/);
  assert.match(policy('/blade/conversar/'),/connect-src 'self'/);
  assert.match(policy('/jogos/'),/connect-src 'none'/);
  for (const file of ['entry.jsx','missions.js','client.jsx']) {
    const source = readFileSync(new URL('../homepage/'+file,import.meta.url),'utf8');
    assert.doesNotMatch(source,/localStorage|sessionStorage|document\.cookie|\bfetch\s*\(|XMLHttpRequest/);
  }
});
