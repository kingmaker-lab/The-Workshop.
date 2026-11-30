/**
 * Ruby Orion Mintaka opt-in UI adapter.
 * Loaded ONLY on /mintaka/. Legacy Studio v0.4 scripts and routes are untouched.
 * Capture phase intercepts Run/Bench actions before their legacy handlers,
 * while retaining editor, labs, drafts and File Lab functionality.
 */
import {makeMintakaFacade, ENGINE_MINTAKA} from "./execution-facade.js";

const $ = selector => document.querySelector(selector);
const adapter = await makeMintakaFacade();
const source = $("#source"), stdin = $("#stdin"), run = $("#run-code"),
  stop = $("#stop-code"), benchRun = $("#bench-run"), benchStop = $("#bench-stop"),
  output = $("#stdout"), errorOutput = $("#stderr"), elapsed = $("#elapsed"),
  status = $("#engine-status"), engineDot = $("#engine-dot"), exercise = $("#exercise-check"),
  benchSelect = $("#bench-select"), benchOutput = $("#bench-output"),
  benchState = $("#bench-state"), benchScore = $("#bench-score"),
  benchMeter = $(".bench-meter"), benchMeterFill = $("#bench-meter-fill"),
  failedCount = $("#bench-failed-count"), benchMarker = $("#bench-selftest");

let active = null, generation = 0;
const history = [];
const normalize = value => String(value || "").replace(/\r\n/g, "\n").trimEnd();
const short = value => String(value || "").slice(0, 12000);

function safeText(element, value) { if (element) element.textContent = String(value); }
function markStatus(message, kind) {
  safeText(status, message);
  engineDot.className = "dot-indicator " + (kind || "");
  document.body.dataset.mintakaStatus = kind || "";
}
function buttonState(isActive, kind) {
  const busy = isActive;
  run.disabled = busy;
  stop.disabled = !(busy && kind === "playground");
  benchRun.disabled = busy;
  benchStop.disabled = !(busy && kind === "bench");
  benchSelect.disabled = busy;
  $("#reset-code").disabled = busy;
  document.body.dataset.mintakaRunning = String(busy);
  document.body.dataset.benchRunning = String(busy);
}
function begin(kind) {
  if (active) return null;
  const current = { id: ++generation, kind, controller: new AbortController() };
  active = current;
  buttonState(true, kind);
  return current;
}
function finish(current) {
  if (active?.id !== current.id) return false;
  active = null;
  buttonState(false, "");
  return true;
}
function cancel() {
  if (!active) return;
  const kind = active.kind;
  const current = active;
  current.controller.abort();
  if (!finish(current)) return;
  if (kind === "playground") {
    markStatus("Execução interrompida", "error");
    safeText(output, "(Execução cancelada)");
    safeText(errorOutput, "O Worker da execução foi descartado.");
    safeText(elapsed, "CANCELLED");
  } else {
    safeText(benchState, "SUÍTE INTERROMPIDA");
    safeText(benchScore, "INCOMPLETO");
    benchMarker.dataset.result = "failed";
  }
}
function setIntegrity() {
  const digest = adapter.coordinator.activeRuntime?.release?.wasmSha256;
  if (digest) safeText($("#runtime-integrity"),
    "SHA-256 verificado ✓ · " + digest.slice(0, 16) + "… · origem first-party");
}
function explain(result) {
  if (result.status === "timeout") return "Tempo limite de 9 segundos excedido; Worker encerrado. Próxima execução usará uma VM limpa.";
  if (result.status === "cancelled") return "Execução cancelada e Worker encerrado.";
  if (result.status === "integrity_failure") return "Falha de integridade. Runtime em quarentena, sem fallback automático: " + result.stderr;
  if (result.status === "runtime_unavailable") return "Runtime Mintaka indisponível. O motor legado não será acionado automaticamente: " + result.stderr;
  if (result.status === "runtime_fault") return "Falha do motor Ruby: " + (result.stderr || result.faultCode || "UNKNOWN");
  return result.stderr || "Nenhum erro.";
}
function addHistory(record) {
  history.push({...record});
  if (history.length > 128) history.shift();
}
function validSource() {
  const code = source.value;
  if (!code.trim() || code.length > 8000 || stdin.value.length > 4000) {
    safeText(errorOutput, "Código inválido: máximo 8.000 caracteres e STDIN de 4.000.");
    return false;
  }
  return true;
}

async function play() {
  if (active || !validSource()) return;
  const current = begin("playground");
  markStatus("Preparando Mintaka first-party...", "busy");
  safeText(output, "Inicializando a VM isolada...");
  safeText(errorOutput, "Nenhum erro.");
  safeText(elapsed, "BOOTING");
  const code = source.value, input = stdin.value;
  let result;
  try { result = await adapter.execute({code, stdin:input, timeoutMs:9000,
    signal:current.controller.signal}); }
  catch (e) { result = {engine:ENGINE_MINTAKA,status:"runtime_fault",stderr:String(e),stdout:"",durationMs:0}; }
  if (!finish(current)) return;
  addHistory({...result, surface:"playground"});
  setIntegrity();
  safeText(output, result.stdout || "(Sem saída em stdout)");
  safeText(errorOutput, explain(result) +
    (result.truncated ? "\nSaída truncada em 12.000 bytes por canal." : ""));
  safeText(elapsed, Number.isFinite(result.durationMs) ? result.durationMs + " ms" : "ERROR");
  if (result.status === "completed") markStatus("Mintaka Ruby pronto", "ready");
  else if (result.status === "timeout") markStatus("TIMEOUT · Worker descartado", "error");
  else markStatus(result.status.toUpperCase(), "error");
  const lab = window.OrionStudio?.getActiveLab();
  if (result.status === "completed" && lab && !Array.isArray(lab.tests)) {
    const passed = normalize(result.stdout) === normalize(lab.expected) && !result.truncated;
    exercise.className = "exercise-check " + (passed ? "passed" : "failed");
    exercise.textContent = passed
      ? "✓ EXP-" + lab.id + " concluído com Mintaka."
      : "Ainda não corresponde à saída esperada.";
  } else if (result.status !== "completed") {
    exercise.className = "exercise-check failed";
    exercise.textContent = explain(result);
  }
  $("#runtime-selftest").dataset.result = result.status === "completed" ? "passed" : "failed";
}

function builtInTests(lab) {
  if (!lab) return [];
  if (Array.isArray(lab.tests) && lab.tests.length) return lab.tests.slice(0, 5);
  return [{name:"Saída do laboratório", input:"", expected:lab.expected}];
}
function configuredCases() {
  const labs = window.OrionStudio.getLabs();
  const lab = labs.find(x=>x.id === benchSelect.value) || null;
  const cases = builtInTests(lab).map(x=>({
    name:String(x.name),input:String(x.input || ""),expected:String(x.expected || "")
  }));
  if ($("#bench-custom-enabled").checked) cases.push({
    name:"Teste personalizado",input:$("#bench-custom-input").value,
    expected:$("#bench-custom-expected").value
  });
  if (cases.length < 1 || cases.length > 6 ||
      cases.some(x=>x.input.length > 4000 || x.expected.length > 2000)) {
    throw new Error("Escolha entre um e seis casos, com entradas de até 4.000 caracteres.");
  }
  return {lab,cases};
}
function updateMeter(current,total) {
  const percent = Math.round(current*100/total);
  benchMeterFill.style.width = percent+"%";
  benchMeter.setAttribute("aria-valuenow",String(percent));
}
function addBenchRow(test,result,index,passed) {
  const article = document.createElement("article");
  article.className = "bench-report "+(passed?"ok":"bad");
  article.dataset.testIndex = String(index);
  const title = document.createElement("div");
  title.className = "bench-report-header";
  const label = document.createElement("strong");
  label.textContent = "TEST "+String(index+1).padStart(2,"0")+" · "+test.name;
  const details = document.createElement("span");
  details.textContent = (passed?"✓ PASS":"✕ FAIL")+" · "+result.durationMs+" ms";
  title.append(label,details);
  article.append(title);
  const meta = document.createElement("small");
  meta.textContent = "Mintaka · "+result.status+" · "+(result.requestId||"sem ID");
  article.append(meta);
  if (!passed) {
    const expected = document.createElement("pre");
    expected.textContent = "ESPERADO:\n"+(test.expected||"(vazio)");
    const observed = document.createElement("pre");
    observed.textContent = "OBTIDO:\n"+(result.stdout||"(vazio)")+"\n"+explain(result);
    article.append(expected,observed);
  }
  benchOutput.append(article);
}
function syncCompletion(lab) {
  if (!lab) return;
  const key="ruby-orion-studio:v03:completed";
  try {
    const prior=JSON.parse(localStorage.getItem(key)||"[]");
    const ids=new Set(Array.isArray(prior)?prior:[]);
    ids.add(lab.id);
    localStorage.setItem(key,JSON.stringify([...ids].sort()));
    const total=window.OrionStudio.getLabs().length;
    const count=window.OrionStudio.getLabs().filter(x=>ids.has(x.id)).length;
    safeText($("#bench-progress"), count+" / "+total);
    const card=document.querySelector('.lab-card[data-lab-id="'+lab.id+'"]');
    if(card) card.dataset.completed="true";
  } catch { /* local drafts/progress are optional */ }
}

async function suite() {
  if (active) return;
  let config;
  try { config=configuredCases(); }
  catch (e) { safeText(benchState,"CONFIGURAÇÃO INVÁLIDA");safeText(benchScore,String(e.message));return; }
  const code=source.value;
  if (!code.trim() || code.length > 8000) {
    safeText(benchState,"CÓDIGO INVÁLIDO");
    safeText(benchScore,"Escreva até 8.000 caracteres no Playground.");
    return;
  }
  const current=begin("bench");
  const {lab,cases}=config;
  const results=[];
  benchOutput.replaceChildren();
  safeText(benchState,"EXECUTANDO TESTES · MINTAKA");
  safeText(benchScore,"0 / "+cases.length+" PASS");
  safeText(failedCount,"0");
  updateMeter(0,cases.length);
  benchMarker.dataset.result="pending";
  let failClosed=false;
  for(let i=0;i<cases.length;i++){
    if (active?.id!==current.id) return;
    const item=cases[i];
    const result=await adapter.execute({code,stdin:item.input,timeoutMs:9000,
      signal:current.controller.signal});
    if (active?.id!==current.id) return;
    setIntegrity();
    const passed=result.status==="completed"&&!result.truncated&&
      normalize(result.stdout)===normalize(item.expected);
    addBenchRow(item,result,i,passed);
    const report={...result,surface:"bench",labId:lab?.id||null,
      caseName:item.name,passed};
    results.push(report);
    addHistory(report);
    safeText(benchScore,results.filter(x=>x.passed).length+" / "+cases.length+" PASS");
    safeText(failedCount,String(results.filter(x=>!x.passed).length));
    updateMeter(i+1,cases.length);
    if (["integrity_failure","runtime_unavailable","runtime_fault"].includes(result.status)){
      failClosed=true;break;
    }
  }
  if (!finish(current)) return;
  const passed=results.length===cases.length && results.every(x=>x.passed);
  safeText(benchState,passed?"SUÍTE APROVADA":failClosed?"RUNTIME INDISPONÍVEL":"CORREÇÕES NECESSÁRIAS");
  benchMarker.dataset.result=passed?"passed":"failed";
  window.OrionMintakaUI.lastBenchReport=results.map(x=>({...x}));
  const builtIns=builtInTests(lab).length;
  if (lab && results.slice(0,builtIns).length===builtIns &&
      results.slice(0,builtIns).every(x=>x.passed)) syncCompletion(lab);
}
function capture(button,handler) {
  button.addEventListener("click",event=>{
    event.preventDefault();event.stopImmediatePropagation();
    void handler();
  },true);
}
capture(run,play);
capture(stop,cancel);
capture(benchRun,suite);
capture(benchStop,cancel);
source.addEventListener("keydown",event=>{
  if ((event.ctrlKey||event.metaKey)&&event.key==="Enter"){
    event.preventDefault();event.stopImmediatePropagation();void play();
  }
},true);

const surface={
  engine:ENGINE_MINTAKA,
  facade:adapter,
  coordinator:adapter.coordinator,
  lastBenchReport:[],
  getHistory:()=>history.map(x=>({...x})),
  getDiagnostics:()=>adapter.getDiagnostics(),
  isBusy:()=>!!active,
  cancel,
  runPlayground:play,
  runBench:suite
};
window.OrionMintakaUI=surface;
document.body.dataset.orionEngine=ENGINE_MINTAKA;
markStatus("Mintaka opt-in · runtime sob demanda","ready");
safeText($("#runtime-integrity"),"Mintaka first-party: aguardando verificação SHA-256");
