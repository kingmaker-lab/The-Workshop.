import json, os, selectors, signal, subprocess, tempfile, time
from pathlib import Path

URL="https://orion.wolfpackworkshop.workers.dev/"
TEMP=Path("/sys/class/thermal/thermal_zone7/temp")
def temp(): return round(int(TEMP.read_text()) / 1000,1) if TEMP.exists() else None

class Chrome:
    def __init__(self,profile):
        # Keep pipe source descriptors away from the Chrome CDP descriptor pair.
        import fcntl
        ca,pa=os.pipe(); pb,cb=os.pipe()
        fd1=fcntl.fcntl(ca,fcntl.F_DUPFD_CLOEXEC,20)
        fd2=fcntl.fcntl(cb,fcntl.F_DUPFD_CLOEXEC,20)
        os.close(ca); os.close(cb)
        self.w,self.r=pa,pb
        args=["google-chrome","--headless=new","--remote-debugging-pipe","--no-first-run","--no-default-browser-check","--disable-background-networking","--disable-component-update","--disable-sync","--disable-extensions","--disable-gpu","--user-data-dir="+profile,"about:blank"]
        actions=[(os.POSIX_SPAWN_OPEN,1,"/dev/null",os.O_WRONLY,0),
                 (os.POSIX_SPAWN_OPEN,2,profile+"/chrome.stderr",os.O_WRONLY|os.O_CREAT|os.O_TRUNC,0o600),
                 (os.POSIX_SPAWN_DUP2,fd1,3),(os.POSIX_SPAWN_DUP2,fd2,4)]
        self.pid=os.posix_spawnp("google-chrome",args,os.environ,file_actions=actions,setpgroup=0)
        os.close(fd1);os.close(fd2)
        self.sel=selectors.DefaultSelector();self.sel.register(self.r,selectors.EVENT_READ)
        self.buf=b"";self.i=0;self.response={};self.requests={};self.sample=None
    def send(self,m,p=None,s=None):
        self.i+=1
        a=dict(id=self.i,method=m,params=p or {})
        if s: a["sessionId"]=s
        os.write(self.w,json.dumps(a).encode()+b"\0")
        return self.i
    def step(self,timeout):
        if not self.sel.select(timeout): return
        b=os.read(self.r,65536)
        if not b: raise RuntimeError("Chrome CDP closed")
        self.buf+=b
        while b"\0" in self.buf:
            l,self.buf=self.buf.split(b"\0",1)
            a=json.loads(l); m=a.get("method"); p=a.get("params",{}); s=a.get("sessionId")
            if "id" in a:
                self.response[a["id"]]=a
            elif m=="Target.attachedToTarget" and p["targetInfo"]["type"] in ("worker","shared_worker"):
                worker=p["sessionId"]
                self.send("Network.enable",{},worker)
                if p.get("waitingForDebugger"): self.send("Runtime.runIfWaitingForDebugger",{},worker)
            elif m=="Network.requestWillBeSent" and self.sample is not None and ".wasm" in p["request"]["url"]:
                self.requests[s,p["requestId"]]={"start":p["timestamp"],"epoch":p["wallTime"],"url":p["request"]["url"]}
            elif (s,p.get("requestId")) in self.requests:
                k=self.requests[s,p["requestId"]]
                if m=="Network.requestServedFromCache": k["cache"]=True
                elif m=="Network.responseReceived":
                    z=p["response"];k.update(status=z["status"],cache=bool(k.get("cache") or z.get("fromDiskCache") or z.get("fromPrefetchCache")))
                elif m=="Network.loadingFinished": k.update(end=p["timestamp"],encoded=p["encodedDataLength"])
    def call(self,m,p=None,s=None,timeout=25):
        i=self.send(m,p,s); t=time.monotonic()+timeout
        while i not in self.response:
            left=t-time.monotonic()
            if left<=0: raise RuntimeError("CDP timeout: "+m)
            self.step(left)
        a=self.response.pop(i)
        if "error" in a: raise RuntimeError(m+str(a["error"]))
        return a["result"]
    def js(self,s,code,await_=False,timeout=25):
        x=self.call("Runtime.evaluate",dict(expression=code,returnByValue=True,awaitPromise=await_),s,timeout)
        if "exceptionDetails" in x: raise RuntimeError(str(x["exceptionDetails"].get("text")))
        return x["result"].get("value")
    def stop(self):
        try:
            self.send("Browser.close")
        except OSError: pass
        for _ in range(25):
            try:
                if os.waitpid(self.pid,os.WNOHANG)[0]: break
            except ChildProcessError: break
            time.sleep(.1)
        else:
            try: os.killpg(self.pid,signal.SIGTERM)
            except ProcessLookupError: pass
            os.waitpid(self.pid,0)
        self.sel.close()
        os.close(self.w);os.close(self.r)

WAIT_UI=r"""new Promise((resolve,reject)=>{
 const end=performance.now()+20000;
 const poll=()=>{if(location.hostname==='orion.wolfpackworkshop.workers.dev' &&
 document.readyState==='complete' && document.querySelector('#run-code') &&
 window.OrionMintakaUI && window.OrionStudio?.getLabs().length===8) resolve(performance.now());
 else if(performance.now()>end) reject(Error('Studio unavailable'));
 else setTimeout(poll,50);};poll();})"""
RUN=r"""new Promise((resolve,reject)=>{
 const input=document.querySelector('#source'), output=document.querySelector('#stdout');
 const button=document.querySelector('#run-code');
 input.value='puts "ORION-BENCH-42"';
 input.dispatchEvent(new Event('input',{bubbles:true}));
 const start=performance.now(); let timer;
 const observer=new MutationObserver(()=>{
   if(output.textContent.split(/\r?\n/).some(x=>x.trim()==='ORION-BENCH-42')){
      observer.disconnect();clearTimeout(timer);
      resolve({click:start,output:performance.now(),origin:performance.timeOrigin,status:document.querySelector('#engine-status')?.textContent});
   }
 });
 observer.observe(output,{childList:true,subtree:true,characterData:true});
 timer=setTimeout(()=>{observer.disconnect();reject(Error(JSON.stringify({stdout:output.textContent,stderr:document.querySelector('#stderr')?.textContent,status:document.querySelector('#engine-status')?.textContent,elapsed:document.querySelector('#elapsed')?.textContent})));},35000);
 button.click();
})"""
print(json.dumps(dict(chrome=subprocess.check_output(["google-chrome","--version"],text=True).strip(),mode="headless",temp_before=temp())),flush=True)
for idx in range(3):
    if temp() is not None and temp()>75: print("Stopped at thermal guard before next pair",flush=True); break
    with tempfile.TemporaryDirectory(prefix="orion-benchmark-") as p:
        c=Chrome(p)
        try:
            target=c.call("Target.createTarget",{"url":"about:blank"})["targetId"]
            s=c.call("Target.attachToTarget",{"targetId":target,"flatten":True})["sessionId"]
            c.call("Page.enable",{},s)
            c.call("Network.enable",{},s)
            c.call("Target.setAutoAttach",dict(autoAttach=True,waitForDebuggerOnStart=False,flatten=True),s)
            for mode in ("cold","warm_reload"):
                c.requests={};c.sample=mode
                c.call("Page.navigate",dict(url=URL),s)
                ready=c.js(s,WAIT_UI,True,28)
                x=c.js(s,RUN,True,72)
                c.step(0.1)
                req=[v for v in c.requests.values() if "end" in v and "0.4.1." in v["url"]]
                info=dict(pair=idx+1,mode=mode,ready_ms=round(ready),nav_to_output_ms=round(x["output"]),
                          click_to_output_ms=round(x["output"]-x["click"]),temp=temp(),wasm_requests=len(req))
                if len(req)==1:
                    r=req[0];d=r["end"]-r["start"]
                    end_epoch=r["epoch"]+d
                    info.update(wasm_ms=round(1000*d),post_fetch_to_output_ms=round(x["origin"]+x["output"]-1000*end_epoch),wasm_encoded=r.get("encoded"),wasm_cache=r.get("cache"),wasm_status=r.get("status"))
                print(json.dumps(info),flush=True)
                if temp() is not None and temp()>82: raise RuntimeError("temperature cap reached")
        except Exception:
            print(json.dumps(list(c.requests.values())),flush=True)
            print(Path(p,"chrome.stderr").read_text()[-1700:],flush=True)
            raise
        finally: c.stop()
    time.sleep(2)
