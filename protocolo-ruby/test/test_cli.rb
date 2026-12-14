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
    "empty-zip.zip" => ["PK\x05\x06".b + ("\x00".b * 18), "zip-empty"],
    "prefix incompleto.png" => ["\x89PNG\r\n\x1a".b, "unknown"],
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

  File.binwrite(File.join(dir, "cópia com espaços.txt"), "abc".b)
  check("same contents, different filenames") do
    first = run_cli("plain.txt", cwd: dir)
    second = run_cli("cópia com espaços.txt", cwd: dir)
    first[2].success? && second[2].success? && first[1].empty? && second[1].empty? &&
      first.first == second.first && !second.first.include?("cópia com espaços.txt")
  end

  File.truncate(File.join(dir, "empty.txt"), 32 * 1024 * 1024)
  check("exact 32 MiB limit") do
    out, err, process = run_cli("empty.txt", cwd: dir)
    report = JSON.parse(out)
    process.success? && err.empty? && report["size_bytes"] == 32 * 1024 * 1024 &&
      report["sha256"] == "83ee47245398adee79bd9c0a8bc57b821e92aba10f5f9ade8a5d1fae4d8c4302" &&
      report["format_hint"] == "unknown" && report["verdict"] == "indeterminate"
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
