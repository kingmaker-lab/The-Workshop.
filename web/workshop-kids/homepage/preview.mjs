// A portable copy of the landing page. The games and conversations stay on the official Worker.
import { readFileSync, writeFileSync } from 'node:fs';
import { buildSync } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import worker from '../worker.js';

const here = fileURLToPath(new URL('.',import.meta.url));
const origin = 'https://workshop-kids.wolfpackworkshop.workers.dev';
async function get(path) {
  const res = await worker.fetch(new Request(origin+path), {});
  if (!res.ok) throw Error('Missing route in Worker: '+path);
  return res;
}
const contents = async path => (await get(path)).text();
const data = {};
for (const name of ['estacao.webp','missoes.webp','fredoka-latin.ttf','nunito-latin.ttf','heart.webp','blade.webp']) {
  const path = '/assets/'+name;
  const res = await get(path);
  const b64 = Buffer.from(await res.arrayBuffer()).toString('base64');
  data[path] = 'data:'+res.headers.get('content-type')+';base64,'+b64;
}
const bundle = buildSync({
  absWorkingDir:here,entryPoints:['client.jsx'],bundle:true,write:false,minify:true,format:'iife',
  define:{'process.env.NODE_ENV':'"production"', PREVIEW_ORIGIN:JSON.stringify(origin)},legalComments:'inline'
}).outputFiles[0].text;
const inline = text => '<script>'+text.replaceAll(/<[/]script/gi,'<\\/script')+'</script>';
const styles = (await contents('/styles.css')).replace(/url\("(\/assets\/[^"]+)"\)/g,(_,path)=>{
  if(!data[path]) throw Error('Unknown asset: '+path);
  return 'url("'+data[path]+'")';
});
const licenses = ['fredoka','nunito'].map(f=>readFileSync(join(here,'../assets/'+f+'-OFL.txt'),'utf8')).join('\n');
const html = (await contents('/'))
  .replace(/<link rel="preload"[^>]*>/g,'')
  .replace('<link rel="stylesheet" href="/styles.css">',()=>'<style>'+styles+'</style>')
  .replace(/<a (.*?)href="\//g,(_,attrs)=>'<a '+attrs+'href="'+origin+'/')
  .replace(/src="(\/assets\/[^?"]+)\?v=[^"]+"/g,(_,path)=>'src="'+data[path]+'"')
  .replace('<script src="/home-2027.js" defer></script>',()=>inline(bundle))
  .replace('<script src="/app.js" defer></script>',inline(await contents('/app.js')))
  .replace('</body>',()=>'<!-- Font licenses\n'+licenses.replaceAll('--','–')+'-->\n</body>');
if (/\b(?:src|href)="\/|url\("\/assets|data:undefined/.test(html)) throw Error('Unresolved paths in portable preview');
const target = process.argv[2] || 'Workshop-Kids-Estacao.html';
writeFileSync(target, html);
console.log('Preview:',target,Buffer.byteLength(html),'bytes');
