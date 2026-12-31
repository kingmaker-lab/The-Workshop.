import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildSync} from 'esbuild';
const here=path.dirname(fileURLToPath(import.meta.url));
const output=(entry,platform)=>buildSync({absWorkingDir:here,entryPoints:[entry],bundle:true,write:false,minify:platform==='browser',platform,format:platform==='node'?'cjs':'iife',define:{'process.env.NODE_ENV':'"production"'},external:[],legalComments:'inline'}).outputFiles[0].text;
const server=output('server.jsx','node');
const module={exports:{}};
import {createRequire} from 'node:module';
new Function('module','exports','require',server)(module,module.exports,createRequire(import.meta.url));
const markup=module.exports.default();
const tpl=fs.readFileSync(path.join(here,'template.html'),'utf8');
if(tpl.split('<!--REACT_LANDING-->').length!==2)throw Error('Invalid template');
const html=tpl.replace('<!--REACT_LANDING-->',markup);
const css=fs.readFileSync(path.join(here,'base.css'),'utf8')+fs.readFileSync(path.join(here,'extra.css'),'utf8');
const client=output('client.jsx','browser');
const worker=path.join(here,'../worker.js');
let source=fs.readFileSync(worker,'utf8');
function replaceConstant(name,value){
 const pattern=new RegExp('^const '+name+' = .*;$','m');
 if(!pattern.test(source))throw Error('Missing '+name);
 source=source.replace(pattern,()=>`const ${name} = ${JSON.stringify(value)};`);
}
replaceConstant('HTML',html);
replaceConstant('CSS',css);
replaceConstant('HOME_2027_JS',client);
const media = {};
for (const file of ['estacao.webp','missoes.webp','fredoka-latin.ttf','nunito-latin.ttf','fredoka-OFL.txt','nunito-OFL.txt']) {
  const mime = {'.webp':'image/webp','.ttf':'font/ttf','.txt':'text/plain; charset=utf-8'}[path.extname(file)];
  media['/assets/'+file] = [mime,fs.readFileSync(path.join(here,'../assets',file)).toString('base64')];
}
replaceConstant('HOME_MEDIA',media);
fs.writeFileSync(worker,source);
console.log('Homepage HTML, CSS, media and React client embedded in',worker);
