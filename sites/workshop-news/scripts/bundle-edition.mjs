import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {buildSync} from 'esbuild';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const result=buildSync({entryPoints:[path.join(root,'edition-2027.jsx')],bundle:true,minify:true,write:false,define:{'process.env.NODE_ENV':'"production"'}});
writeFileSync(path.join(root,'app.js'),readFileSync(path.join(root,'feed-app.js'),'utf8')+'\n// Workshop News 2027 — locally bundled React editorial.\n'+result.outputFiles[0].text+'\n');
