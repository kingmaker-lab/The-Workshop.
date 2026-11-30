import test from "node:test";
import assert from "node:assert/strict";
import {OrionExecutionFacade,ENGINE_MINTAKA,ENGINE_LEGACY}
  from "../runtime/mintaka-ui/execution-facade.js";

function stub(response) {
  const calls=[];
  const coordinator={
    calls,
    async execute(args){calls.push(args);if(response instanceof Error)throw response;return response;},
    getDiagnostics(){return [{code:"RUNTIME_APPROVED"}]}
  };
  return coordinator;
}

test("completed response keeps requestId/stdout/duration and engine attribution",async()=>{
  const fake=stub({status:"ok",requestId:"case-001",stdout:"hello\n",stderr:"",
    durationMs:16,truncated:false});
  const f=new OrionExecutionFacade({coordinator:fake});
  const result=await f.execute({code:'puts "hello"',stdin:"input",timeoutMs:14000});
  assert.equal(result.engine,ENGINE_MINTAKA);
  assert.equal(result.status,"completed");
  assert.equal(result.stdout,"hello\n");
  assert.equal(result.requestId,"case-001");
  assert.equal(result.durationMs,16);
  assert.equal(fake.calls[0].timeoutMs,9000);
  assert.deepEqual(f.getDiagnostics(),[{code:"RUNTIME_APPROVED"}]);
  assert.equal(f.getHistory().length,1);
});

test("Ruby error is an execution result, never quarantine or fallback",async()=>{
  let fallback=0;
  const f=new OrionExecutionFacade({coordinator:stub({status:"ruby_error",
    stdout:"",stderr:"SyntaxError",durationMs:8}),
    legacyRunner:{run(){fallback++;return {status:"completed"}}},
    allowLegacyFallbackOnRuntimeError:true});
  const result=await f.execute({code:"("});
  assert.equal(result.status,"runtime_error");
  assert.equal(result.stderr,"SyntaxError");
  assert.equal(fallback,0);
});

test("real timeout and explicit cancellation remain separate statuses",async()=>{
  for(const [native,expected] of [["timeout","timeout"],["cancelled","cancelled"]]){
    const f=new OrionExecutionFacade({coordinator:stub({status:native,
      faultCode:native==="timeout"?"EXEC_TIMEOUT":"USER_CANCELLED"})});
    assert.equal((await f.execute({code:"loop {}"})).status,expected);
  }
});

test("integrity failure never executes stale legacy code, even with fallback enabled",async()=>{
  let fallback=0;
  const f=new OrionExecutionFacade({
    coordinator:stub(new Error("NO_TRUSTED_RUNTIME_AVAILABLE")),
    allowLegacyFallbackOnRuntimeError:true,
    legacyRunner:{run(){fallback++;return {status:"completed"}}}
  });
  const result=await f.execute({code:"puts 'never'"});
  assert.equal(result.engine,ENGINE_MINTAKA);
  assert.equal(result.status,"integrity_failure");
  assert.equal(fallback,0);
});

test("explicit nonintegrity contingency must mark fallback with original error",async()=>{
  const f=new OrionExecutionFacade({
    coordinator:stub(new Error("NETWORK_UNAVAILABLE")),
    allowLegacyFallbackOnRuntimeError:true,
    legacyRunner:{async run({code}){return {engine:ENGINE_LEGACY,status:"completed",stdout:code}}}
  });
  const result=await f.execute({code:"puts :legacy"});
  assert.equal(result.fallbackUsed,true);
  assert.equal(result.engine,ENGINE_LEGACY);
  assert.equal(result.mintakaFailure.status,"runtime_unavailable");
  assert.equal(result.stdout,"puts :legacy");
});

test("legacy mode requires an explicit runner, not a silent default",async()=>{
  const f=new OrionExecutionFacade({coordinator:stub({}),mode:ENGINE_LEGACY});
  await assert.rejects(f.execute({code:"puts 1"}),/EXPLICIT_LEGACY_RUNNER_UNAVAILABLE/);
});
