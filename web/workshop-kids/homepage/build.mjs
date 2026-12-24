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
if(!source.includes('const HOME_2027_JS = ')){
 source=`const HOME_2027_JS = ${JSON.stringify(client)};\n`+source;
 const existing='  else if (path === "/app.js") {body = APP; type = "application/javascript; charset=utf-8";}';
 if(!source.includes(existing))throw Error('Missing existing route');
 source=source.replace(existing,existing+'\n  else if (path === "/home-2027.js") {body = HOME_2027_JS; type = "application/javascript; charset=utf-8";}');
}else replaceConstant('HOME_2027_JS',client);
fs.writeFileSync(worker,source);
console.log('Homepage HTML, CSS and React client embedded in',worker);
