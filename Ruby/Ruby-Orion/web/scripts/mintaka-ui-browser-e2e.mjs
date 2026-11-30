#!/usr/bin/env node
/**
 * Browser E2E of ACTUAL Mintaka Playground and Test Bench DOM in Chromium.
 * Local mode serves the exact Cloudflare additive facade and pinned Wasm through simulated KV or R2 bindings
 * through an ephemeral same-origin test server. Remote mode targets /mintaka/
 * on an already deployed preview or the official Orion domain.
 */
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import path from "node:path";
import {chromium} from "playwright-core";
import cloudflareWorker from "../dist/mintaka/main.mjs";

const root=path.resolve(import.meta.dirname,"..");
const sha256=bytes=>createHash("sha256").update(bytes).digest("hex");
const wasm=await readFile(path.join(root,"node_modules/@ruby/3.4-wasm-wasi/dist/ruby+stdlib.wasm"));
assert.equal(wasm.byteLength,30635497);
assert.equal(sha256(wasm),"4b814fc9d13505ea5b4c1f3bd3a7cc7ccca137f551196b9b21f0a7caf9cc5878");
const prefix="orion/v041/ruby-3.4/4b814fc9d13505ea5b4c1f3bd3a7cc7ccca137f551196b9b21f0a7caf9cc5878";
const toBuffer = view=>view.buffer.slice(view.byteOffset,view.byteOffset+view.byteLength);
const kv={
  async get(key,kind){
    if(key===prefix+"/status"){
      assert.equal(kind,"json");
      return {state:"verified",sha256:sha256(wasm),bytes:wasm.byteLength};
    }
    if(kind!=="arrayBuffer") return null;
    if(key===prefix+"/part-0")return toBuffer(wasm.subarray(0,16777216));
    if(key===prefix+"/part-1")return toBuffer(wasm.subarray(16777216));
    return null;
  }
};
const testSource=process.env.ORION_TEST_STORAGE || "kv";
assert(["kv","r2"].includes(testSource),"Unsupported test storage source");
const r2Object={
  size:wasm.byteLength,httpMetadata:{contentType:"application/wasm"},
  async arrayBuffer(){return toBuffer(wasm);}
};
const r2={
  async head(key){return key===prefix+"/ruby-orion.wasm"?r2Object:null;},
  async get(key){return key===prefix+"/ruby-orion.wasm"?r2Object:null;}
};
const testEnv=testSource==="kv"
  ?{RUNTIME_ARTIFACT_SOURCE:"kv",RUNTIME_KV:kv}
  :{RUNTIME_ARTIFACT_SOURCE:"r2",RUNTIME_R2:r2};
const localServer=createServer(async (req,res)=>{
  try {
    const url="http://127.0.0.1:"+localServer.address().port+req.url;
    const upstream=await cloudflareWorker.fetch(new Request(url,{method:req.method}),testEnv,{});
    res.writeHead(upstream.status,Object.fromEntries(upstream.headers));
    if(req.method==="HEAD"){res.end();return;}
    if(upstream.body) for await(const part of upstream.body) res.write(Buffer.from(part));
    res.end();
  }catch(err){res.writeHead(500,{"Content-Type":"text/plain"});res.end(String(err));}
});
const remote=process.env.ORION_UI_ORIGIN?.replace(/\/+$/,"")||"";
const uiPath=process.env.ORION_UI_PATH || "/mintaka/";
assert(["/","/mintaka/"].includes(uiPath),"Unsupported opt-in/default UI target");
if(!remote)await new Promise(resolve=>localServer.listen(0,"127.0.0.1",resolve));
const origin=remote||("http://127.0.0.1:"+localServer.address().port);
const references={};
for(const lab of ["004","005","006","007","008"]){
  references[lab]=await readFile(path.join(root,"test/reference",lab+".rb"),"utf8");
}
let browser;
try {
  browser=await chromium.launch({channel:"chrome",headless:true,
    args:["--no-sandbox","--disable-dev-shm-usage"]});
  const page=await browser.newPage();
  page.setDefaultTimeout(90000);
  const external=[],pageErrors=[];
  page.on("request",req=>{
    const url=req.url();
    if(url.startsWith("blob:")||url.startsWith("data:"))return;
    if(new URL(url).origin!==origin) external.push(url);
  });
  page.on("pageerror",error=>pageErrors.push(error.message));
  const loaded=await page.goto(origin+uiPath,{waitUntil:"domcontentloaded"});
  assert.equal(loaded.status(),200,"opt-in page is available");
  await page.waitForFunction(()=>window.OrionMintakaUI &&
    window.OrionStudio?.getLabs().length===8);
  assert.equal(await page.locator("body").getAttribute("data-orion-engine"),"mintaka-0.4.1");
  if (uiPath === "/") {
    assert.equal(await page.getByTestId("legacy-contingency").getAttribute("href"),"/legacy/");
    const rootHeaders=loaded.headers();
    assert(!String(rootHeaders["content-security-policy"]||"").includes("cdn.jsdelivr.net"),
      "Mintaka root must use first-party CSP");
  }

  // Playground isolation and stdin, all through genuine UI controls.
  await page.getByTestId("playground-code").fill(
    'ORION_LEAK_TEST = "dirty"; $g_val = 41; puts "first-pass"');
  await page.getByTestId("playground-run").click();
  await page.waitForFunction(()=>document.querySelector("#stdout").textContent.includes("first-pass")
    &&!window.OrionMintakaUI.isBusy(),null,{timeout:45000});

  await page.getByTestId("playground-stdin").fill("mundo-ruby\n");
  await page.getByTestId("playground-code").fill(
    'leaked_const = defined?(ORION_LEAK_TEST) ? "sim" : "nao"\n' +
    'leaked_global = defined?($g_val) ? "sim" : "nao"\n' +
    'entrada = gets.to_s.strip\n' +
    'puts "const=#{leaked_const} global=#{leaked_global} stdin=#{entrada}"'
  );
  await page.getByTestId("playground-run").click();
  await page.waitForFunction(()=>document.querySelector("#stdout").textContent.includes("stdin=mundo-ruby")
    &&!window.OrionMintakaUI.isBusy(),null,{timeout:45000});
  const isolated=await page.getByTestId("playground-stdout").textContent();
  assert.match(isolated,/const=nao global=nao stdin=mundo-ruby/);

  // Trigger actual 9,000-ms watchdog, ensure immediate recovery without
  // changing the compiled module cache or quarantine.
  const previous=await page.evaluate(()=>({
    moduleCount:window.OrionMintakaUI.coordinator.compiledModules.size,
    quarantined:window.OrionMintakaUI.coordinator.quarantine.size
  }));
  const started=Date.now();
  await page.getByTestId("playground-code").fill("loop {}");
  await page.getByTestId("playground-run").click();
  await page.waitForFunction(()=>document.querySelector("#engine-status")
    .textContent.includes("TIMEOUT")&&!window.OrionMintakaUI.isBusy(),
    null,{timeout:16000});
  const elapsed=Date.now()-started;
  assert(elapsed>=8500 && elapsed<15000,"9s UI watchdog elapsed="+elapsed);
  await page.getByTestId("playground-code").fill('puts "recuperado-pos-timeout"');
  await page.getByTestId("playground-run").click();
  await page.waitForFunction(()=>document.querySelector("#stdout")
    .textContent.includes("recuperado-pos-timeout")&&!window.OrionMintakaUI.isBusy(),
    null,{timeout:30000});
  const recovered=await page.evaluate(()=>({
    count:window.OrionMintakaUI.coordinator.compiledModules.size,
    quarantine:window.OrionMintakaUI.coordinator.quarantine.size
  }));
  assert.equal(recovered.count,previous.moduleCount);
  assert.equal(recovered.quarantine,previous.quarantined);
  assert.equal(recovered.count,1);

  // Repeated watchdog must terminate another infinite loop, then recover.
  const repeatStarted=Date.now();
  await page.getByTestId("playground-code").fill("while true; end");
  await page.getByTestId("playground-run").click();
  await page.waitForFunction(()=>document.querySelector("#engine-status")
    .textContent.includes("TIMEOUT")&&!window.OrionMintakaUI.isBusy(),
    null,{timeout:16000});
  const repeatElapsed=Date.now()-repeatStarted;
  assert(repeatElapsed>=8500&&repeatElapsed<15000,"second watchdog "+repeatElapsed);
  await page.getByTestId("playground-code").fill('puts "recuperado-duas-vezes"');
  await page.getByTestId("playground-run").click();
  await page.waitForFunction(()=>document.querySelector("#stdout")
    .textContent.includes("recuperado-duas-vezes")&&!window.OrionMintakaUI.isBusy(),
    null,{timeout:25000});

  // Ruby exceptions display stderr but never quarantine verified artifacts.
  await page.getByTestId("playground-code").fill('raise "EXPECTED_RUBY_ERROR"');
  await page.getByTestId("playground-run").click();
  await page.waitForFunction(()=>document.querySelector("#engine-status")
    .textContent.includes("RUNTIME_ERROR")&&!window.OrionMintakaUI.isBusy(),
    null,{timeout:25000});
  assert.match(await page.getByTestId("playground-stderr").textContent(),/EXPECTED_RUBY_ERROR/);
  assert.equal(await page.evaluate(()=>window.OrionMintakaUI.coordinator.quarantine.size),0);

  // User Stop aborts the active disposable Worker, then next run succeeds.
  await page.getByTestId("playground-code").fill("loop {}");
  await page.getByTestId("playground-run").click();
  await page.getByTestId("playground-stop").click();
  await page.waitForFunction(()=>document.querySelector("#elapsed").textContent==="CANCELLED"
    &&!window.OrionMintakaUI.isBusy(),null,{timeout:25000});
  await page.getByTestId("playground-code").fill('puts "recuperado-stop"');
  await page.getByTestId("playground-run").click();
  await page.waitForFunction(()=>document.querySelector("#stdout")
    .textContent.includes("recuperado-stop")&&!window.OrionMintakaUI.isBusy(),
    null,{timeout:25000});

  // Test Bench's actual UI executes each lab separately. This is 8 labs,
  // 22 intermediate cases + 3 starters, not the inaccurate 30/30 guess.
  const labs=await page.evaluate(()=>window.OrionStudio.getLabs().map(x=>({
    id:x.id,code:x.code,caseCount:Array.isArray(x.tests)?x.tests.length:1
  })));
  assert.equal(labs.length,8);
  let checked=0,intermediate=0;
  for(const lab of labs){
    const ruby=references[lab.id]||lab.code;
    await page.evaluate(({id,ruby})=>{
      if(!window.OrionStudio.loadLabById(id,true))throw Error("LAB_LOAD_FAILED_"+id);
      if(!window.OrionStudio.setSource(ruby))throw Error("SOURCE_SET_FAILED_"+id);
      window.OrionStudio.setPanel("bench");
    },{id:lab.id,ruby});
    assert.equal(await page.locator("#bench-select").inputValue(),lab.id);
    await page.getByTestId("run-bench-cases").click();
    await page.waitForFunction(()=>["passed","failed"].includes(
      document.querySelector("#bench-selftest").dataset.result) &&
      !window.OrionMintakaUI.isBusy(),null,{timeout:120000});
    const report=await page.evaluate(()=>({
      status:document.querySelector("#bench-state").textContent,
      score:document.querySelector("#bench-score").textContent,
      failed:document.querySelector("#bench-failed-count").textContent,
      cases:window.OrionMintakaUI.lastBenchReport
    }));
    assert.equal(report.status,"SUÍTE APROVADA","lab "+lab.id+" "+JSON.stringify(report).slice(0,550));
    assert.equal(report.cases.length,lab.caseCount,"case count "+lab.id);
    assert(report.cases.every(r=>r.status==="completed"&&r.engine==="mintaka-0.4.1"&&r.passed),
      "all cases must pass in real UI "+lab.id);
    assert.equal(report.failed,"0");
    checked+=report.cases.length;
    if(lab.caseCount>1) intermediate+=report.cases.length;
  }
  assert.equal(checked,25);
  assert.equal(intermediate,22);
  const final=await page.evaluate(()=>({
    compiled:window.OrionMintakaUI.coordinator.compiledModules.size,
    quarantine:window.OrionMintakaUI.coordinator.quarantine.size,
    calls:window.OrionMintakaUI.getHistory().length,
    currentEngine:document.body.dataset.orionEngine
  }));
  assert.equal(final.compiled,1);
  assert.equal(final.quarantine,0);
  assert.deepEqual(external,[],"Mintaka must never load a CDN resource");
  assert.deepEqual(pageErrors,[],"no unhandled UI errors");
  console.log("MINTAKA_OPTIN_UI_E2E_PASS",JSON.stringify({
    origin,uiPath,engines:[final.currentEngine],labs:labs.length,cases:checked,
    intermediate,starter:checked-intermediate,timeoutElapsedMs:elapsed,
    repeatedTimeoutElapsedMs:repeatElapsed,stopRecovered:true,rubyErrorIsolated:true,
    compiled:final.compiled,quarantine:final.quarantine,
    networkExternal:external.length,pageErrors:pageErrors.length
  }));
}finally{
  if(browser)await browser.close();
  if(localServer.listening)await new Promise(resolve=>localServer.close(resolve));
}
