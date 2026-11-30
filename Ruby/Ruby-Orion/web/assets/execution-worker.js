/**
 * Orion Mintaka / orion-exec/1 disposable execution worker.
 * Each worker handles exactly one INIT and (execution mode) one RUN.
 *
 * EXPERIMENTAL: the upstream Ruby JS loader is not yet first-party bundled.
 * Keep this worker disconnected from production until its import graph is pinned.
 */
import { DefaultRubyVM } from "https://cdn.jsdelivr.net/npm/@ruby/wasm-wasi@2.10.1/dist/browser/+esm";

const PROTOCOL = "orion-exec/1";
const MAX_SOURCE = 8000;
const MAX_STDIN = 4000;
const MAX_OUTPUT = 12000;
let state = "NEW";
let activeId = "";
let purpose = "";
let vm = null;

function send(type, requestId, fields = {}) {
  self.postMessage({ protocol: PROTOCOL, type, requestId, ...fields });
}
function fault(requestId, code, message = "") {
  send("FAULT", requestId, { code, message: String(message).slice(0, 600) });
}
function toBase64(text) {
  const data = new TextEncoder().encode(text);
  let binary = "";
  for (let i = 0; i < data.length; i += 4096) {
    binary += String.fromCharCode(...data.subarray(i, i + 4096));
  }
  return btoa(binary);
}

function buildRubyProgram(source, stdin) {
  const code = toBase64(source);
  const input = toBase64(stdin);
  return [
    "require 'base64'",
    "require 'json'",
    "require 'stringio'",
    "__orion_src__ = Base64.strict_decode64('" + code + "')",
    "__orion_input__ = Base64.strict_decode64('" + input + "')",
    "__orion_buffer__ = Class.new do",
    " LIMIT = 12000",
    " attr_reader :truncated",
    " def initialize; @chunks=[]; @length=0; @truncated=false; end",
    " def write(value)",
    "  bytes = value.to_s.b",
    "  left = [LIMIT-@length,0].max",
    "  portion = bytes.byteslice(0,left)",
    "  if portion && !portion.empty?; @chunks << portion; @length += portion.bytesize; end",
    "  @truncated = true if bytes.bytesize > left",
    "  bytes.bytesize",
    " end",
    " def puts(*args)",
    "  args=[nil] if args.empty?",
    "  args.each { |x| s=x.nil? ? '' : x.to_s; write(s.end_with?(\"\\n\") ? s : s+\"\\n\") }",
    "  nil",
    " end",
    " def print(*args); args.each { |x| write(x.to_s) }; nil; end",
    " def <<(val); write(val); self; end",
    " def flush; self; end",
    " def tty?; false; end",
    " def sync=(flag); end",
    " def string; @chunks.join.force_encoding('UTF-8').scrub; end",
    "end",
    "__orion_stdout__ = __orion_buffer__.new",
    "__orion_stderr__ = __orion_buffer__.new",
    "__orion_old_in__ = $stdin",
    "__orion_old_const_in__ = STDIN",
    "__orion_old_out__ = $stdout",
    "__orion_old_err__ = $stderr",
    "$stdin = StringIO.new(__orion_input__)",
    "Object.send(:remove_const, :STDIN)",
    "Object.const_set(:STDIN, $stdin)",
    "$stdout=__orion_stdout__",
    "$stderr=__orion_stderr__",
    "begin",
    " TOPLEVEL_BINDING.eval(__orion_src__, 'orion_studio.rb', 1)",
    "rescue Exception => e",
    " __orion_stderr__.puts \"#{e.class}: #{e.message}\"",
    "ensure",
    " Object.send(:remove_const, :STDIN) if Object.const_defined?(:STDIN,false)",
    " Object.const_set(:STDIN,__orion_old_const_in__)",
    " $stdin=__orion_old_in__",
    " $stdout=__orion_old_out__",
    " $stderr=__orion_old_err__",
    "end",
    "JSON.generate({ stdout:__orion_stdout__.string, stderr:__orion_stderr__.string, truncated:(__orion_stdout__.truncated || __orion_stderr__.truncated) })"
  ].join("\n");
}

async function init(message) {
  if (state !== "NEW") return fault(message.requestId, "ALREADY_INITIALIZED");
  const { module, requestId } = message;
  if (!(module instanceof WebAssembly.Module) ||
      (message.purpose !== "smoke" && message.purpose !== "execution")) {
    return fault(requestId, "INVALID_INIT");
  }
  activeId = requestId;
  purpose = message.purpose;
  state = "INITIALIZING";
  try {
    const session = await DefaultRubyVM(module);
    vm = session.vm;
    const rubyVersion = vm.eval("RUBY_VERSION").toString();
    if (purpose === "smoke") {
      const report = vm.eval('require "json"; JSON.generate({ok: 2 + 2 == 4, ruby: RUBY_VERSION})');
      const payload = JSON.parse(report.toString());
      if (payload.ok !== true || payload.ruby !== rubyVersion) {
        state = "DONE";
        fault(requestId, "SMOKE_ASSERTION_FAILED");
        return;
      }
      state = "DONE";
      send("SMOKE_OK", requestId, { rubyVersion });
      return;
    }
    state = "READY";
    send("READY", requestId, { rubyVersion, state: "initialized" });
  } catch (error) {
    state = "DONE";
    fault(requestId, "VM_INIT_FAILED", error?.message || error);
  }
}

function run(message) {
  if (state !== "READY" || purpose !== "execution" ||
      message.requestId !== activeId) {
    return fault(message.requestId, "RUN_NOT_READY");
  }
  if (typeof message.source !== "string" || message.source.length > MAX_SOURCE ||
      typeof message.stdin !== "string" || message.stdin.length > MAX_STDIN) {
    return fault(activeId, "INVALID_EXECUTION_INPUT");
  }
  state = "RUNNING";
  const begin = performance.now();
  send("STARTED", activeId);
  try {
    // The single session created at INIT was not touched by user code;
    // it is used exactly once and discarded with this Worker by the parent.
    const rubyResult = vm.eval(buildRubyProgram(message.source, message.stdin));
    const output = JSON.parse(rubyResult.toString());
    const stdout = String(output.stdout || "").slice(0, MAX_OUTPUT);
    const stderr = String(output.stderr || "").slice(0, MAX_OUTPUT);
    state = "DONE";
    send("RESULT", activeId, {
      status: stderr ? "ruby_error" : "ok",
      stdout, stderr,
      truncated: output.truncated === true,
      durationMs: Math.round(performance.now() - begin)
    });
  } catch (error) {
    state = "DONE";
    fault(activeId, "EVALUATION_FAILED", error?.message || error);
  }
}

self.onmessage = ({ data }) => {
  if (!data || typeof data !== "object" || data.protocol !== PROTOCOL ||
      typeof data.requestId !== "string" || data.requestId.length > 128 ||
      data.requestId.length === 0) return;
  if (data.type === "INIT") { void init(data); return; }
  if (data.type === "RUN") { run(data); }
};
