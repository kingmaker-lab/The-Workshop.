#!/usr/bin/env node
// Diagnostic only: measures the existing Studio in a disposable browser.
// No runtime source, pin, storage setting or deployment is changed.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {arch,platform,release} from "node:os";
import {chromium} from "playwright-core";

const remote = process.env.ORION_PROFILE_ORIGIN;
if (remote && new URL(remote).origin !== remote) throw Error("Expected an origin without a path");
const pairs = Number(process.env.ORION_PROFILE_PAIRS || 3);
assert(Number.isInteger(pairs) && pairs >= 1 && pairs <= 10, "1–10 pairs");
const path = process.env.ORION_PROFILE_PATH || "/";
assert(["/","/mintaka/"].includes(path));
const wasmSha = "4b814fc9d13505ea5b4c1f3bd3a7cc7ccca137f551196b9b21f0a7caf9cc5878";
const wasmLength = 30635497;
let server,origin,browser;

async function localOrigin() {
  const {default: facade} = await import("../dist/mintaka/main.mjs");
  const wasm = await readFile(new URL("../node_modules/@ruby/3.4-wasm-wasi/dist/ruby+stdlib.wasm", import.meta.url));
  assert.equal(wasm.length,wasmLength);
  assert.equal(createHash("sha256").update(wasm).digest("hex"),wasmSha);
  const prefix = "orion/v041/ruby-3.4/"+wasmSha;
  const copy = view => view.buffer.slice(view.byteOffset,view.byteOffset+view.byteLength);
  const env = {RUNTIME_ARTIFACT_SOURCE:"kv",RUNTIME_KV:{async get(key,kind) {
    if (key===prefix+"/status" && kind==="json")
      return {state:"verified",sha256:wasmSha,bytes:wasmLength};
    if (kind==="arrayBuffer" && key===prefix+"/part-0") return copy(wasm.subarray(0,16777216));
    if (kind==="arrayBuffer" && key===prefix+"/part-1") return copy(wasm.subarray(16777216));
    return null;
  }}};
  server=createServer(async (req,res) => {
    try {
      const response=await facade.fetch(new Request("http://127.0.0.1:"+server.address().port+req.url,
        {method:req.method}),env,{});
      res.writeHead(response.status,Object.fromEntries(response.headers));
      if (req.method!=="HEAD" && response.body)
        for await (const chunk of response.body) res.write(Buffer.from(chunk));
      res.end();
    } catch {res.writeHead(500).end();}
  });
  await new Promise((resolve,reject)=>server.once("error",reject).listen(0,"127.0.0.1",resolve));
  return "http://127.0.0.1:"+server.address().port;
}

// One observer and one coordinator trace per sample. Clock is the page's
// monotonic clock. VM lifecycle timestamps bracket protocol, not worker internals.
async function capture(page, marker) {
  return page.evaluate(marker => {
    const ui=window.OrionMintakaUI, c=ui.coordinator;
    const t=()=>performance.now();
    const durations={}, busy=[];
    const method=(k,label)=> {
      const original=c[k];
      c[k]=async function(...args) {
        const name=label(...args), start=t();
        try {return await original.apply(this,args);}
        finally {if(name) (durations[name] ||= []).push(t()-start);}
      };
      busy.push(()=>{c[k]=original;});
    };
    method("readManifest",()=> "manifest");
    method("fetchBytes",url=>url.endsWith(".wasm")?"wasm_fetch_body":url.endsWith(".js")?"loader_fetch_body":null);
    method("digestImpl",bytes=>bytes.byteLength===30635497?"wasm_sha256":"loader_sha256");
    method("compileImpl",()=> "wasm_compile");
    const original=c.workerFactory;
    const workerSpans=[];
    c.workerFactory=opts=>{
      const worker=original(opts), span={purpose:opts.purpose};
      workerSpans.push(span);
      return {
        set onmessage(handler) {
          worker.onmessage=handler?event=>{
            const msg=event.data;
            if(msg.type==="SMOKE_OK" || msg.type==="READY"){
              span.init_to_ready_ms=t()-span.init_at;
            }
            if (msg.type==="RESULT"){
              span.run_to_result_ms=t()-span.run_at;
              span.worker_eval_and_capture_reported_ms=msg.durationMs;
            }
            handler(event);
          }:null;
        },
        set onerror(handler){worker.onerror=handler;},
        set onmessageerror(handler){worker.onmessageerror=handler;},
        postMessage(msg){
          if (msg.type==="INIT") span.init_at=t();
          if (msg.type==="RUN") span.run_at=t();
          worker.postMessage(msg);
        },
        terminate(){worker.terminate();}
      };
    };
    busy.push(()=>{c.workerFactory=original;});
    return new Promise((resolve,reject)=>{
      const source=document.querySelector("#source"), output=document.querySelector("#stdout");
      const button=document.querySelector("#run-code");
      const previous=performance.getEntriesByType("resource").length;
      source.value="puts "+JSON.stringify(marker);
      source.dispatchEvent(new Event("input",{bubbles:true}));
      let clicked, timer;
      const finish=error=>{
        clearTimeout(timer);watch.disconnect();
        busy.forEach(restore=>restore());
        if(error) {reject(error);return;}
        resolve({
          status:document.querySelector("#elapsed")?.textContent,
          click_to_first_dom_output_ms:t()-clicked,
          from_navigation_to_output_ms:t(),
          durations,
          workers:workerSpans.map(({init_at,run_at,...item})=>item),
          wasm_resources:performance.getEntriesByType("resource").slice(previous)
            .filter(x=>x.name.endsWith(".wasm")).map(x=>({
              transfer_bytes:x.transferSize,encoded_body_bytes:x.encodedBodySize
            })),
          compiled_modules:c.compiledModules.size,
          runtime:c.activeRuntime?.release?.version
        });
      };
      const watch=new MutationObserver(()=>{
        if (output.textContent.split(/\r?\n/).some(line=>line.trim()===marker)) finish();
      });
      watch.observe(output,{childList:true,characterData:true,subtree:true});
      timer=setTimeout(()=>finish(Error("No verified Ruby output: "+document.querySelector("#engine-status")?.textContent)),45000);
      clicked=t();button.click();
    });
  }, marker);
}

try {
  origin=remote||await localOrigin();
  browser=await chromium.launch({
    ...(process.env.ORION_CHROMIUM?{executablePath:process.env.ORION_CHROMIUM}:{channel:"chrome"}),
    headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]
  });
  console.log(JSON.stringify({kind:"environment",browser:browser.version(),platform:platform(),arch:arch(),
    kernel:release(),delivery:remote?"remote-origin":"loopback-kv-fixture",origin,path,pairs}));
  for (let pair=1;pair<=pairs;pair++){
    const context=await browser.newContext();
    try {
      const page=await context.newPage();
      const errors=[],external=[];
      page.on("pageerror",error=>errors.push(error.message));
      page.on("request",request=>{
        const url=new URL(request.url());
        if (["http:","https:"].includes(url.protocol) && url.origin!==origin) external.push(url.origin);
      });
      let index=0;
      for(const mode of ["cold","reload_same_context","same_page_repeat"]){
        if(mode!=="same_page_repeat"){
          const response=await page.goto(origin+path,{waitUntil:"load"});
          assert.equal(response.status(),200);
        }
        await page.waitForFunction(()=>window.OrionMintakaUI && window.OrionStudio?.getLabs().length===8
          && !window.OrionMintakaUI.isBusy());
        const out=await capture(page,"ORION-PHASE-"+pair+"-"+(++index));
        assert.equal(out.runtime,"0.4.1");
        assert.equal(out.compiled_modules,1);
        const repeat=mode==="same_page_repeat";
        assert.equal(out.workers.filter(x=>x.purpose==="smoke").length,repeat?0:1);
        assert.equal(out.workers.filter(x=>x.purpose==="execution").length,1);
        assert(out.workers.every(x=>Number.isFinite(x.init_to_ready_ms)&&x.init_to_ready_ms>=0));
        assert(Number.isFinite(out.workers.find(x=>x.purpose==="execution").run_to_result_ms));
        for (const stage of ["wasm_sha256","loader_sha256","wasm_compile","wasm_fetch_body"])
          assert.equal(out.durations[stage]?.length||0,repeat?0:1,mode+" "+stage);
        assert.deepEqual(errors,[]);
        assert.deepEqual(external,[]);
        console.log(JSON.stringify({kind:"sample",pair,mode,...out}));
      }
    } finally {await context.close();}
  }
} finally {
  if(browser) await browser.close();
  if(server?.listening) await new Promise(resolve=>server.close(resolve));
}
