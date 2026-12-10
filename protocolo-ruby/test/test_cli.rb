# frozen_string_literal: true

require "digest"
require "fileutils"
require "json"
require "open3"
require "rbconfig"
require "tempfile"
require "tmpdir"

CLI = File.expand_path("../bin/protocolo-ruby", __dir__)

def run_cli(*args, cwd:)
  Open3.capture3(RbConfig.ruby, CLI, *args, chdir: cwd)
end

def check(label)
  raise "FAIL #{label}" unless yield

  puts "PASS #{label}"
end

def error_is(result, code, status = 1)
  out, err, process = result
  out.empty? && process.exitstatus == status && JSON.parse(err)["error"] == code
end

Dir.mktmpdir("ruby-triage-test-") do |dir|
  fixtures = {
    "plain.txt" => ["abc".b, "unknown"],
    "empty.txt" => ["".b, "unknown"],
    "-arquivo.pdf" => ["%PDF-1.0\nsynthetic fixture".b, "pdf"],
    "header.png" => ["\x89PNG\r\n\x1a\nfixture".b, "png"],
    "header.jpg" => ["\xff\xd8\xfffixture".b, "jpeg"],
    "header.zip" => ["PK\x03\x04fixture".b, "zip"],
    "header.elf" => ["\x7fELFfixture".b, "elf"],
    "header.mz" => ["MZfixture".b, "dos-mz"],
    "multi-chunk.dat" => ["z".b * (192 * 1024 + 7), "unknown"]
  }

  fixtures.each do |name, (bytes, hint)|
    File.binwrite(File.join(dir, name), bytes)
    result = run_cli("--", name, cwd: dir)
    check(name) do
      out, err, process = result
      report = JSON.parse(out)
      process.success? && err.empty? && report == {
        "schema" => 1, "version" => "1.0.0", "size_bytes" => bytes.bytesize,
        "sha256" => Digest::SHA256.hexdigest(bytes), "format_hint" => hint,
        "verdict" => "indeterminate"
      } && run_cli("--", name, cwd: dir).first == out &&
        (name != "plain.txt" || report["sha256"] ==
          "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")
    end
  end

  File.symlink("plain.txt", File.join(dir, "linked"))
  File.truncate(File.join(dir, "plain.txt"), 32 * 1024 * 1024 + 1)
  check("oversized") { error_is(run_cli("plain.txt", cwd: dir), "size_limit") }
  check("symlink") { error_is(run_cli("linked", cwd: dir), "not_regular_file") }
  check("directory") { error_is(run_cli(".", cwd: dir), "not_regular_file") }
  check("missing") { error_is(run_cli("no-file", cwd: dir), "cannot_read") }
  check("unknown option") { error_is(run_cli("--fake", cwd: dir), "usage", 2) }
  check("missing argument") { error_is(run_cli(cwd: dir), "usage", 2) }
  check("version") { run_cli("--version", cwd: dir).first == "protocolo-ruby 1.0.0\n" }
end
