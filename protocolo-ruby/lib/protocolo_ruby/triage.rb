# frozen_string_literal: true

require "digest"

module ProtocoloRuby
  module Triage
    VERSION = "1.0.0"
    MAX_BYTES = 32 * 1024 * 1024
    CHUNK_BYTES = 64 * 1024
    SIGNATURES = {
      "png" => "\x89PNG\r\n\x1a\n".b,
      "jpeg" => "\xff\xd8\xff".b,
      "pdf" => "%PDF-".b,
      "zip" => "PK\x03\x04".b,
      "zip-empty" => "PK\x05\x06".b,
      "elf" => "\x7fELF".b,
      "dos-mz" => "MZ".b
    }.freeze

    class InputError < StandardError
      attr_reader :code

      def initialize(code)
        @code = code
        super(code)
      end
    end

    module_function

    def inspect_file(path)
      raise InputError, "platform_not_supported" unless File.const_defined?(:NOFOLLOW) && File.const_defined?(:NONBLOCK)

      expected = File.lstat(path)
      raise InputError, "not_regular_file" unless expected.file?
      raise InputError, "size_limit" if expected.size > MAX_BYTES

      flags = File::RDONLY | File::NOFOLLOW | File::NONBLOCK
      File.open(path, flags) do |input|
        input.binmode
        opened = input.stat
        raise InputError, "not_regular_file" unless opened.file?
        raise InputError, "input_changed" unless fingerprint(expected) == fingerprint(opened)

        size = 0
        bytes = "".b
        sha = Digest::SHA256.new
        while (chunk = input.read(CHUNK_BYTES))
          size += chunk.bytesize
          raise InputError, "size_limit" if size > MAX_BYTES

          bytes << chunk.byteslice(0, 8 - bytes.bytesize) if bytes.bytesize < 8
          sha.update(chunk)
        end
        raise InputError, "input_changed" unless size == opened.size && fingerprint(opened) == fingerprint(input.stat)

        {
          schema: 1, version: VERSION, size_bytes: size, sha256: sha.hexdigest,
          format_hint: SIGNATURES.find { |_, prefix| bytes.start_with?(prefix) }&.first || "unknown",
          verdict: "indeterminate"
        }
      end
    rescue Errno::ELOOP
      raise InputError, "not_regular_file"
    rescue SystemCallError, IOError
      raise InputError, "cannot_read"
    end

    def fingerprint(st)
      [st.dev, st.ino, st.size, st.mtime, st.ctime]
    end
    private_class_method :fingerprint
  end
end
