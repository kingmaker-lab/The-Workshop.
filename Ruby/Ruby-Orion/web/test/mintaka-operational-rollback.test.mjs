import test from "node:test";
import assert from "node:assert/strict";
import facade from "../dist/mintaka/main.mjs";
import legacy from "../dist/mintaka/legacy.mjs";

const make = path => new Request("https://orion.wolfpackworkshop.workers.dev"+path);
test("rollback build returns stable v0.4 at root, as well as legacy route", async()=>{
  const canonical=await (await legacy.fetch(make("/"),{})).text();
  for(const path of ["/","/legacy/","/?engine=v0.4.0"]){
    const resp=await facade.fetch(make(path),{});
    assert.equal(resp.status,200);
    assert.equal(await resp.text(),canonical);
    assert.match(resp.headers.get("content-security-policy"),/cdn\.jsdelivr/);
  }
});
test("explicit Mintaka override and isolated path survive operational rollback", async()=>{
  for(const path of ["/?engine=mintaka-0.4.1","/mintaka/"]){
    const resp=await facade.fetch(make(path),{});
    assert.equal(resp.status,200);
    const html=await resp.text();
    assert.match(html,/\/mintaka\/ui-adapter\.js/);
    assert.match(resp.headers.get("content-security-policy"),/worker-src 'self' blob:/);
  }
});
test("pinned first-party release manifest retains null previous during rollback",async()=>{
  const resp=await facade.fetch(make("/runtime/releases.v1.json"),{});
  assert.equal(resp.status,200);
  assert.equal((await resp.json()).channels.previous,null);
});
