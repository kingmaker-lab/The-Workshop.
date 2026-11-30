(() => {
  // node_modules/@bjorn3/browser_wasi_shim/dist/wasi_defs.js
  var CLOCKID_REALTIME = 0;
  var CLOCKID_MONOTONIC = 1;
  var ERRNO_SUCCESS = 0;
  var ERRNO_BADF = 8;
  var ERRNO_EXIST = 20;
  var ERRNO_INVAL = 28;
  var ERRNO_ISDIR = 31;
  var ERRNO_NAMETOOLONG = 37;
  var ERRNO_NOENT = 44;
  var ERRNO_NOSYS = 52;
  var ERRNO_NOTDIR = 54;
  var ERRNO_NOTEMPTY = 55;
  var ERRNO_NOTSUP = 58;
  var ERRNO_PERM = 63;
  var ERRNO_NOTCAPABLE = 76;
  var RIGHTS_FD_DATASYNC = 1 << 0;
  var RIGHTS_FD_READ = 1 << 1;
  var RIGHTS_FD_SEEK = 1 << 2;
  var RIGHTS_FD_FDSTAT_SET_FLAGS = 1 << 3;
  var RIGHTS_FD_SYNC = 1 << 4;
  var RIGHTS_FD_TELL = 1 << 5;
  var RIGHTS_FD_WRITE = 1 << 6;
  var RIGHTS_FD_ADVISE = 1 << 7;
  var RIGHTS_FD_ALLOCATE = 1 << 8;
  var RIGHTS_PATH_CREATE_DIRECTORY = 1 << 9;
  var RIGHTS_PATH_CREATE_FILE = 1 << 10;
  var RIGHTS_PATH_LINK_SOURCE = 1 << 11;
  var RIGHTS_PATH_LINK_TARGET = 1 << 12;
  var RIGHTS_PATH_OPEN = 1 << 13;
  var RIGHTS_FD_READDIR = 1 << 14;
  var RIGHTS_PATH_READLINK = 1 << 15;
  var RIGHTS_PATH_RENAME_SOURCE = 1 << 16;
  var RIGHTS_PATH_RENAME_TARGET = 1 << 17;
  var RIGHTS_PATH_FILESTAT_GET = 1 << 18;
  var RIGHTS_PATH_FILESTAT_SET_SIZE = 1 << 19;
  var RIGHTS_PATH_FILESTAT_SET_TIMES = 1 << 20;
  var RIGHTS_FD_FILESTAT_GET = 1 << 21;
  var RIGHTS_FD_FILESTAT_SET_SIZE = 1 << 22;
  var RIGHTS_FD_FILESTAT_SET_TIMES = 1 << 23;
  var RIGHTS_PATH_SYMLINK = 1 << 24;
  var RIGHTS_PATH_REMOVE_DIRECTORY = 1 << 25;
  var RIGHTS_PATH_UNLINK_FILE = 1 << 26;
  var RIGHTS_POLL_FD_READWRITE = 1 << 27;
  var RIGHTS_SOCK_SHUTDOWN = 1 << 28;
  var Iovec = class _Iovec {
    static read_bytes(view, ptr) {
      const iovec = new _Iovec();
      iovec.buf = view.getUint32(ptr, true);
      iovec.buf_len = view.getUint32(ptr + 4, true);
      return iovec;
    }
    static read_bytes_array(view, ptr, len) {
      const iovecs = [];
      for (let i = 0; i < len; i++) {
        iovecs.push(_Iovec.read_bytes(view, ptr + 8 * i));
      }
      return iovecs;
    }
  };
  var Ciovec = class _Ciovec {
    static read_bytes(view, ptr) {
      const iovec = new _Ciovec();
      iovec.buf = view.getUint32(ptr, true);
      iovec.buf_len = view.getUint32(ptr + 4, true);
      return iovec;
    }
    static read_bytes_array(view, ptr, len) {
      const iovecs = [];
      for (let i = 0; i < len; i++) {
        iovecs.push(_Ciovec.read_bytes(view, ptr + 8 * i));
      }
      return iovecs;
    }
  };
  var WHENCE_SET = 0;
  var WHENCE_CUR = 1;
  var WHENCE_END = 2;
  var FILETYPE_DIRECTORY = 3;
  var FILETYPE_REGULAR_FILE = 4;
  var Dirent = class {
    head_length() {
      return 24;
    }
    name_length() {
      return this.dir_name.byteLength;
    }
    write_head_bytes(view, ptr) {
      view.setBigUint64(ptr, this.d_next, true);
      view.setBigUint64(ptr + 8, this.d_ino, true);
      view.setUint32(ptr + 16, this.dir_name.length, true);
      view.setUint8(ptr + 20, this.d_type);
    }
    write_name_bytes(view8, ptr, buf_len) {
      view8.set(this.dir_name.slice(0, Math.min(this.dir_name.byteLength, buf_len)), ptr);
    }
    constructor(next_cookie, d_ino, name, type) {
      const encoded_name = new TextEncoder().encode(name);
      this.d_next = next_cookie;
      this.d_ino = d_ino;
      this.d_namlen = encoded_name.byteLength;
      this.d_type = type;
      this.dir_name = encoded_name;
    }
  };
  var FDFLAGS_APPEND = 1 << 0;
  var FDFLAGS_DSYNC = 1 << 1;
  var FDFLAGS_NONBLOCK = 1 << 2;
  var FDFLAGS_RSYNC = 1 << 3;
  var FDFLAGS_SYNC = 1 << 4;
  var Fdstat = class {
    write_bytes(view, ptr) {
      view.setUint8(ptr, this.fs_filetype);
      view.setUint16(ptr + 2, this.fs_flags, true);
      view.setBigUint64(ptr + 8, this.fs_rights_base, true);
      view.setBigUint64(ptr + 16, this.fs_rights_inherited, true);
    }
    constructor(filetype, flags) {
      this.fs_rights_base = 0n;
      this.fs_rights_inherited = 0n;
      this.fs_filetype = filetype;
      this.fs_flags = flags;
    }
  };
  var FSTFLAGS_ATIM = 1 << 0;
  var FSTFLAGS_ATIM_NOW = 1 << 1;
  var FSTFLAGS_MTIM = 1 << 2;
  var FSTFLAGS_MTIM_NOW = 1 << 3;
  var OFLAGS_CREAT = 1 << 0;
  var OFLAGS_DIRECTORY = 1 << 1;
  var OFLAGS_EXCL = 1 << 2;
  var OFLAGS_TRUNC = 1 << 3;
  var Filestat = class {
    write_bytes(view, ptr) {
      view.setBigUint64(ptr, this.dev, true);
      view.setBigUint64(ptr + 8, this.ino, true);
      view.setUint8(ptr + 16, this.filetype);
      view.setBigUint64(ptr + 24, this.nlink, true);
      view.setBigUint64(ptr + 32, this.size, true);
      view.setBigUint64(ptr + 38, this.atim, true);
      view.setBigUint64(ptr + 46, this.mtim, true);
      view.setBigUint64(ptr + 52, this.ctim, true);
    }
    constructor(ino, filetype, size) {
      this.dev = 0n;
      this.nlink = 0n;
      this.atim = 0n;
      this.mtim = 0n;
      this.ctim = 0n;
      this.ino = ino;
      this.filetype = filetype;
      this.size = size;
    }
  };
  var EVENTTYPE_CLOCK = 0;
  var EVENTRWFLAGS_FD_READWRITE_HANGUP = 1 << 0;
  var SUBCLOCKFLAGS_SUBSCRIPTION_CLOCK_ABSTIME = 1 << 0;
  var Subscription = class _Subscription {
    static read_bytes(view, ptr) {
      return new _Subscription(view.getBigUint64(ptr, true), view.getUint8(ptr + 8), view.getUint32(ptr + 16, true), view.getBigUint64(ptr + 24, true), view.getUint16(ptr + 36, true));
    }
    constructor(userdata, eventtype, clockid, timeout, flags) {
      this.userdata = userdata;
      this.eventtype = eventtype;
      this.clockid = clockid;
      this.timeout = timeout;
      this.flags = flags;
    }
  };
  var Event = class {
    write_bytes(view, ptr) {
      view.setBigUint64(ptr, this.userdata, true);
      view.setUint16(ptr + 8, this.error, true);
      view.setUint8(ptr + 10, this.eventtype);
    }
    constructor(userdata, error, eventtype) {
      this.userdata = userdata;
      this.error = error;
      this.eventtype = eventtype;
    }
  };
  var RIFLAGS_RECV_PEEK = 1 << 0;
  var RIFLAGS_RECV_WAITALL = 1 << 1;
  var ROFLAGS_RECV_DATA_TRUNCATED = 1 << 0;
  var SDFLAGS_RD = 1 << 0;
  var SDFLAGS_WR = 1 << 1;
  var PREOPENTYPE_DIR = 0;
  var PrestatDir = class {
    write_bytes(view, ptr) {
      view.setUint32(ptr, this.pr_name.byteLength, true);
    }
    constructor(name) {
      this.pr_name = new TextEncoder().encode(name);
    }
  };
  var Prestat = class _Prestat {
    static dir(name) {
      const prestat = new _Prestat();
      prestat.tag = PREOPENTYPE_DIR;
      prestat.inner = new PrestatDir(name);
      return prestat;
    }
    write_bytes(view, ptr) {
      view.setUint32(ptr, this.tag, true);
      this.inner.write_bytes(view, ptr + 4);
    }
  };

  // node_modules/@bjorn3/browser_wasi_shim/dist/debug.js
  var Debug = class Debug2 {
    enable(enabled) {
      this.log = createLogger(enabled === void 0 ? true : enabled, this.prefix);
    }
    get enabled() {
      return this.isEnabled;
    }
    constructor(isEnabled) {
      this.isEnabled = isEnabled;
      this.prefix = "wasi:";
      this.enable(isEnabled);
    }
  };
  function createLogger(enabled, prefix) {
    if (enabled) {
      const a = console.log.bind(console, "%c%s", "color: #265BA0", prefix);
      return a;
    } else {
      return () => {
      };
    }
  }
  var debug = new Debug(false);

  // node_modules/@bjorn3/browser_wasi_shim/dist/wasi.js
  var WASIProcExit = class extends Error {
    constructor(code) {
      super("exit with exit code " + code);
      this.code = code;
    }
  };
  var WASI = class WASI2 {
    start(instance) {
      this.inst = instance;
      try {
        instance.exports._start();
        return 0;
      } catch (e) {
        if (e instanceof WASIProcExit) {
          return e.code;
        } else {
          throw e;
        }
      }
    }
    initialize(instance) {
      this.inst = instance;
      if (instance.exports._initialize) {
        instance.exports._initialize();
      }
    }
    constructor(args, env, fds, options = {}) {
      this.args = [];
      this.env = [];
      this.fds = [];
      debug.enable(options.debug);
      this.args = args;
      this.env = env;
      this.fds = fds;
      const self2 = this;
      this.wasiImport = { args_sizes_get(argc, argv_buf_size) {
        const buffer = new DataView(self2.inst.exports.memory.buffer);
        buffer.setUint32(argc, self2.args.length, true);
        let buf_size = 0;
        for (const arg of self2.args) {
          buf_size += arg.length + 1;
        }
        buffer.setUint32(argv_buf_size, buf_size, true);
        debug.log(buffer.getUint32(argc, true), buffer.getUint32(argv_buf_size, true));
        return 0;
      }, args_get(argv, argv_buf) {
        const buffer = new DataView(self2.inst.exports.memory.buffer);
        const buffer8 = new Uint8Array(self2.inst.exports.memory.buffer);
        const orig_argv_buf = argv_buf;
        for (let i = 0; i < self2.args.length; i++) {
          buffer.setUint32(argv, argv_buf, true);
          argv += 4;
          const arg = new TextEncoder().encode(self2.args[i]);
          buffer8.set(arg, argv_buf);
          buffer.setUint8(argv_buf + arg.length, 0);
          argv_buf += arg.length + 1;
        }
        if (debug.enabled) {
          debug.log(new TextDecoder("utf-8").decode(buffer8.slice(orig_argv_buf, argv_buf)));
        }
        return 0;
      }, environ_sizes_get(environ_count, environ_size) {
        const buffer = new DataView(self2.inst.exports.memory.buffer);
        buffer.setUint32(environ_count, self2.env.length, true);
        let buf_size = 0;
        for (const environ of self2.env) {
          buf_size += new TextEncoder().encode(environ).length + 1;
        }
        buffer.setUint32(environ_size, buf_size, true);
        debug.log(buffer.getUint32(environ_count, true), buffer.getUint32(environ_size, true));
        return 0;
      }, environ_get(environ, environ_buf) {
        const buffer = new DataView(self2.inst.exports.memory.buffer);
        const buffer8 = new Uint8Array(self2.inst.exports.memory.buffer);
        const orig_environ_buf = environ_buf;
        for (let i = 0; i < self2.env.length; i++) {
          buffer.setUint32(environ, environ_buf, true);
          environ += 4;
          const e = new TextEncoder().encode(self2.env[i]);
          buffer8.set(e, environ_buf);
          buffer.setUint8(environ_buf + e.length, 0);
          environ_buf += e.length + 1;
        }
        if (debug.enabled) {
          debug.log(new TextDecoder("utf-8").decode(buffer8.slice(orig_environ_buf, environ_buf)));
        }
        return 0;
      }, clock_res_get(id, res_ptr) {
        let resolutionValue;
        switch (id) {
          case CLOCKID_MONOTONIC: {
            resolutionValue = 5000n;
            break;
          }
          case CLOCKID_REALTIME: {
            resolutionValue = 1000000n;
            break;
          }
          default:
            return ERRNO_NOSYS;
        }
        const view = new DataView(self2.inst.exports.memory.buffer);
        view.setBigUint64(res_ptr, resolutionValue, true);
        return ERRNO_SUCCESS;
      }, clock_time_get(id, precision, time) {
        const buffer = new DataView(self2.inst.exports.memory.buffer);
        if (id === CLOCKID_REALTIME) {
          buffer.setBigUint64(time, BigInt((/* @__PURE__ */ new Date()).getTime()) * 1000000n, true);
        } else if (id == CLOCKID_MONOTONIC) {
          let monotonic_time;
          try {
            monotonic_time = BigInt(Math.round(performance.now() * 1e6));
          } catch (e) {
            monotonic_time = 0n;
          }
          buffer.setBigUint64(time, monotonic_time, true);
        } else {
          buffer.setBigUint64(time, 0n, true);
        }
        return 0;
      }, fd_advise(fd, offset, len, advice) {
        if (self2.fds[fd] != void 0) {
          return ERRNO_SUCCESS;
        } else {
          return ERRNO_BADF;
        }
      }, fd_allocate(fd, offset, len) {
        if (self2.fds[fd] != void 0) {
          return self2.fds[fd].fd_allocate(offset, len);
        } else {
          return ERRNO_BADF;
        }
      }, fd_close(fd) {
        if (self2.fds[fd] != void 0) {
          const ret = self2.fds[fd].fd_close();
          self2.fds[fd] = void 0;
          return ret;
        } else {
          return ERRNO_BADF;
        }
      }, fd_datasync(fd) {
        if (self2.fds[fd] != void 0) {
          return self2.fds[fd].fd_sync();
        } else {
          return ERRNO_BADF;
        }
      }, fd_fdstat_get(fd, fdstat_ptr) {
        if (self2.fds[fd] != void 0) {
          const { ret, fdstat } = self2.fds[fd].fd_fdstat_get();
          if (fdstat != null) {
            fdstat.write_bytes(new DataView(self2.inst.exports.memory.buffer), fdstat_ptr);
          }
          return ret;
        } else {
          return ERRNO_BADF;
        }
      }, fd_fdstat_set_flags(fd, flags) {
        if (self2.fds[fd] != void 0) {
          return self2.fds[fd].fd_fdstat_set_flags(flags);
        } else {
          return ERRNO_BADF;
        }
      }, fd_fdstat_set_rights(fd, fs_rights_base, fs_rights_inheriting) {
        if (self2.fds[fd] != void 0) {
          return self2.fds[fd].fd_fdstat_set_rights(fs_rights_base, fs_rights_inheriting);
        } else {
          return ERRNO_BADF;
        }
      }, fd_filestat_get(fd, filestat_ptr) {
        if (self2.fds[fd] != void 0) {
          const { ret, filestat } = self2.fds[fd].fd_filestat_get();
          if (filestat != null) {
            filestat.write_bytes(new DataView(self2.inst.exports.memory.buffer), filestat_ptr);
          }
          return ret;
        } else {
          return ERRNO_BADF;
        }
      }, fd_filestat_set_size(fd, size) {
        if (self2.fds[fd] != void 0) {
          return self2.fds[fd].fd_filestat_set_size(size);
        } else {
          return ERRNO_BADF;
        }
      }, fd_filestat_set_times(fd, atim, mtim, fst_flags) {
        if (self2.fds[fd] != void 0) {
          return self2.fds[fd].fd_filestat_set_times(atim, mtim, fst_flags);
        } else {
          return ERRNO_BADF;
        }
      }, fd_pread(fd, iovs_ptr, iovs_len, offset, nread_ptr) {
        const buffer = new DataView(self2.inst.exports.memory.buffer);
        const buffer8 = new Uint8Array(self2.inst.exports.memory.buffer);
        if (self2.fds[fd] != void 0) {
          const iovecs = Iovec.read_bytes_array(buffer, iovs_ptr, iovs_len);
          let nread = 0;
          for (const iovec of iovecs) {
            const { ret, data } = self2.fds[fd].fd_pread(iovec.buf_len, offset);
            if (ret != ERRNO_SUCCESS) {
              buffer.setUint32(nread_ptr, nread, true);
              return ret;
            }
            buffer8.set(data, iovec.buf);
            nread += data.length;
            offset += BigInt(data.length);
            if (data.length != iovec.buf_len) {
              break;
            }
          }
          buffer.setUint32(nread_ptr, nread, true);
          return ERRNO_SUCCESS;
        } else {
          return ERRNO_BADF;
        }
      }, fd_prestat_get(fd, buf_ptr) {
        const buffer = new DataView(self2.inst.exports.memory.buffer);
        if (self2.fds[fd] != void 0) {
          const { ret, prestat } = self2.fds[fd].fd_prestat_get();
          if (prestat != null) {
            prestat.write_bytes(buffer, buf_ptr);
          }
          return ret;
        } else {
          return ERRNO_BADF;
        }
      }, fd_prestat_dir_name(fd, path_ptr, path_len) {
        if (self2.fds[fd] != void 0) {
          const { ret, prestat } = self2.fds[fd].fd_prestat_get();
          if (prestat == null) {
            return ret;
          }
          const prestat_dir_name = prestat.inner.pr_name;
          const buffer8 = new Uint8Array(self2.inst.exports.memory.buffer);
          buffer8.set(prestat_dir_name.slice(0, path_len), path_ptr);
          return prestat_dir_name.byteLength > path_len ? ERRNO_NAMETOOLONG : ERRNO_SUCCESS;
        } else {
          return ERRNO_BADF;
        }
      }, fd_pwrite(fd, iovs_ptr, iovs_len, offset, nwritten_ptr) {
        const buffer = new DataView(self2.inst.exports.memory.buffer);
        const buffer8 = new Uint8Array(self2.inst.exports.memory.buffer);
        if (self2.fds[fd] != void 0) {
          const iovecs = Ciovec.read_bytes_array(buffer, iovs_ptr, iovs_len);
          let nwritten = 0;
          for (const iovec of iovecs) {
            const data = buffer8.slice(iovec.buf, iovec.buf + iovec.buf_len);
            const { ret, nwritten: nwritten_part } = self2.fds[fd].fd_pwrite(data, offset);
            if (ret != ERRNO_SUCCESS) {
              buffer.setUint32(nwritten_ptr, nwritten, true);
              return ret;
            }
            nwritten += nwritten_part;
            offset += BigInt(nwritten_part);
            if (nwritten_part != data.byteLength) {
              break;
            }
          }
          buffer.setUint32(nwritten_ptr, nwritten, true);
          return ERRNO_SUCCESS;
        } else {
          return ERRNO_BADF;
        }
      }, fd_read(fd, iovs_ptr, iovs_len, nread_ptr) {
        const buffer = new DataView(self2.inst.exports.memory.buffer);
        const buffer8 = new Uint8Array(self2.inst.exports.memory.buffer);
        if (self2.fds[fd] != void 0) {
          const iovecs = Iovec.read_bytes_array(buffer, iovs_ptr, iovs_len);
          let nread = 0;
          for (const iovec of iovecs) {
            const { ret, data } = self2.fds[fd].fd_read(iovec.buf_len);
            if (ret != ERRNO_SUCCESS) {
              buffer.setUint32(nread_ptr, nread, true);
              return ret;
            }
            buffer8.set(data, iovec.buf);
            nread += data.length;
            if (data.length != iovec.buf_len) {
              break;
            }
          }
          buffer.setUint32(nread_ptr, nread, true);
          return ERRNO_SUCCESS;
        } else {
          return ERRNO_BADF;
        }
      }, fd_readdir(fd, buf, buf_len, cookie, bufused_ptr) {
        const buffer = new DataView(self2.inst.exports.memory.buffer);
        const buffer8 = new Uint8Array(self2.inst.exports.memory.buffer);
        if (self2.fds[fd] != void 0) {
          let bufused = 0;
          while (true) {
            const { ret, dirent } = self2.fds[fd].fd_readdir_single(cookie);
            if (ret != 0) {
              buffer.setUint32(bufused_ptr, bufused, true);
              return ret;
            }
            if (dirent == null) {
              break;
            }
            if (buf_len - bufused < dirent.head_length()) {
              bufused = buf_len;
              break;
            }
            const head_bytes = new ArrayBuffer(dirent.head_length());
            dirent.write_head_bytes(new DataView(head_bytes), 0);
            buffer8.set(new Uint8Array(head_bytes).slice(0, Math.min(head_bytes.byteLength, buf_len - bufused)), buf);
            buf += dirent.head_length();
            bufused += dirent.head_length();
            if (buf_len - bufused < dirent.name_length()) {
              bufused = buf_len;
              break;
            }
            dirent.write_name_bytes(buffer8, buf, buf_len - bufused);
            buf += dirent.name_length();
            bufused += dirent.name_length();
            cookie = dirent.d_next;
          }
          buffer.setUint32(bufused_ptr, bufused, true);
          return 0;
        } else {
          return ERRNO_BADF;
        }
      }, fd_renumber(fd, to) {
        if (self2.fds[fd] != void 0 && self2.fds[to] != void 0) {
          const ret = self2.fds[to].fd_close();
          if (ret != 0) {
            return ret;
          }
          self2.fds[to] = self2.fds[fd];
          self2.fds[fd] = void 0;
          return 0;
        } else {
          return ERRNO_BADF;
        }
      }, fd_seek(fd, offset, whence, offset_out_ptr) {
        const buffer = new DataView(self2.inst.exports.memory.buffer);
        if (self2.fds[fd] != void 0) {
          const { ret, offset: offset_out } = self2.fds[fd].fd_seek(offset, whence);
          buffer.setBigInt64(offset_out_ptr, offset_out, true);
          return ret;
        } else {
          return ERRNO_BADF;
        }
      }, fd_sync(fd) {
        if (self2.fds[fd] != void 0) {
          return self2.fds[fd].fd_sync();
        } else {
          return ERRNO_BADF;
        }
      }, fd_tell(fd, offset_ptr) {
        const buffer = new DataView(self2.inst.exports.memory.buffer);
        if (self2.fds[fd] != void 0) {
          const { ret, offset } = self2.fds[fd].fd_tell();
          buffer.setBigUint64(offset_ptr, offset, true);
          return ret;
        } else {
          return ERRNO_BADF;
        }
      }, fd_write(fd, iovs_ptr, iovs_len, nwritten_ptr) {
        const buffer = new DataView(self2.inst.exports.memory.buffer);
        const buffer8 = new Uint8Array(self2.inst.exports.memory.buffer);
        if (self2.fds[fd] != void 0) {
          const iovecs = Ciovec.read_bytes_array(buffer, iovs_ptr, iovs_len);
          let nwritten = 0;
          for (const iovec of iovecs) {
            const data = buffer8.slice(iovec.buf, iovec.buf + iovec.buf_len);
            const { ret, nwritten: nwritten_part } = self2.fds[fd].fd_write(data);
            if (ret != ERRNO_SUCCESS) {
              buffer.setUint32(nwritten_ptr, nwritten, true);
              return ret;
            }
            nwritten += nwritten_part;
            if (nwritten_part != data.byteLength) {
              break;
            }
          }
          buffer.setUint32(nwritten_ptr, nwritten, true);
          return ERRNO_SUCCESS;
        } else {
          return ERRNO_BADF;
        }
      }, path_create_directory(fd, path_ptr, path_len) {
        const buffer8 = new Uint8Array(self2.inst.exports.memory.buffer);
        if (self2.fds[fd] != void 0) {
          const path = new TextDecoder("utf-8").decode(buffer8.slice(path_ptr, path_ptr + path_len));
          return self2.fds[fd].path_create_directory(path);
        } else {
          return ERRNO_BADF;
        }
      }, path_filestat_get(fd, flags, path_ptr, path_len, filestat_ptr) {
        const buffer = new DataView(self2.inst.exports.memory.buffer);
        const buffer8 = new Uint8Array(self2.inst.exports.memory.buffer);
        if (self2.fds[fd] != void 0) {
          const path = new TextDecoder("utf-8").decode(buffer8.slice(path_ptr, path_ptr + path_len));
          const { ret, filestat } = self2.fds[fd].path_filestat_get(flags, path);
          if (filestat != null) {
            filestat.write_bytes(buffer, filestat_ptr);
          }
          return ret;
        } else {
          return ERRNO_BADF;
        }
      }, path_filestat_set_times(fd, flags, path_ptr, path_len, atim, mtim, fst_flags) {
        const buffer8 = new Uint8Array(self2.inst.exports.memory.buffer);
        if (self2.fds[fd] != void 0) {
          const path = new TextDecoder("utf-8").decode(buffer8.slice(path_ptr, path_ptr + path_len));
          return self2.fds[fd].path_filestat_set_times(flags, path, atim, mtim, fst_flags);
        } else {
          return ERRNO_BADF;
        }
      }, path_link(old_fd, old_flags, old_path_ptr, old_path_len, new_fd, new_path_ptr, new_path_len) {
        const buffer8 = new Uint8Array(self2.inst.exports.memory.buffer);
        if (self2.fds[old_fd] != void 0 && self2.fds[new_fd] != void 0) {
          const old_path = new TextDecoder("utf-8").decode(buffer8.slice(old_path_ptr, old_path_ptr + old_path_len));
          const new_path = new TextDecoder("utf-8").decode(buffer8.slice(new_path_ptr, new_path_ptr + new_path_len));
          const { ret, inode_obj } = self2.fds[old_fd].path_lookup(old_path, old_flags);
          if (inode_obj == null) {
            return ret;
          }
          return self2.fds[new_fd].path_link(new_path, inode_obj, false);
        } else {
          return ERRNO_BADF;
        }
      }, path_open(fd, dirflags, path_ptr, path_len, oflags, fs_rights_base, fs_rights_inheriting, fd_flags, opened_fd_ptr) {
        const buffer = new DataView(self2.inst.exports.memory.buffer);
        const buffer8 = new Uint8Array(self2.inst.exports.memory.buffer);
        if (self2.fds[fd] != void 0) {
          const path = new TextDecoder("utf-8").decode(buffer8.slice(path_ptr, path_ptr + path_len));
          debug.log(path);
          const { ret, fd_obj } = self2.fds[fd].path_open(dirflags, path, oflags, fs_rights_base, fs_rights_inheriting, fd_flags);
          if (ret != 0) {
            return ret;
          }
          self2.fds.push(fd_obj);
          const opened_fd = self2.fds.length - 1;
          buffer.setUint32(opened_fd_ptr, opened_fd, true);
          return 0;
        } else {
          return ERRNO_BADF;
        }
      }, path_readlink(fd, path_ptr, path_len, buf_ptr, buf_len, nread_ptr) {
        const buffer = new DataView(self2.inst.exports.memory.buffer);
        const buffer8 = new Uint8Array(self2.inst.exports.memory.buffer);
        if (self2.fds[fd] != void 0) {
          const path = new TextDecoder("utf-8").decode(buffer8.slice(path_ptr, path_ptr + path_len));
          debug.log(path);
          const { ret, data } = self2.fds[fd].path_readlink(path);
          if (data != null) {
            const data_buf = new TextEncoder().encode(data);
            if (data_buf.length > buf_len) {
              buffer.setUint32(nread_ptr, 0, true);
              return ERRNO_BADF;
            }
            buffer8.set(data_buf, buf_ptr);
            buffer.setUint32(nread_ptr, data_buf.length, true);
          }
          return ret;
        } else {
          return ERRNO_BADF;
        }
      }, path_remove_directory(fd, path_ptr, path_len) {
        const buffer8 = new Uint8Array(self2.inst.exports.memory.buffer);
        if (self2.fds[fd] != void 0) {
          const path = new TextDecoder("utf-8").decode(buffer8.slice(path_ptr, path_ptr + path_len));
          return self2.fds[fd].path_remove_directory(path);
        } else {
          return ERRNO_BADF;
        }
      }, path_rename(fd, old_path_ptr, old_path_len, new_fd, new_path_ptr, new_path_len) {
        const buffer8 = new Uint8Array(self2.inst.exports.memory.buffer);
        if (self2.fds[fd] != void 0 && self2.fds[new_fd] != void 0) {
          const old_path = new TextDecoder("utf-8").decode(buffer8.slice(old_path_ptr, old_path_ptr + old_path_len));
          const new_path = new TextDecoder("utf-8").decode(buffer8.slice(new_path_ptr, new_path_ptr + new_path_len));
          let { ret, inode_obj } = self2.fds[fd].path_unlink(old_path);
          if (inode_obj == null) {
            return ret;
          }
          ret = self2.fds[new_fd].path_link(new_path, inode_obj, true);
          if (ret != ERRNO_SUCCESS) {
            if (self2.fds[fd].path_link(old_path, inode_obj, true) != ERRNO_SUCCESS) {
              throw "path_link should always return success when relinking an inode back to the original place";
            }
          }
          return ret;
        } else {
          return ERRNO_BADF;
        }
      }, path_symlink(old_path_ptr, old_path_len, fd, new_path_ptr, new_path_len) {
        const buffer8 = new Uint8Array(self2.inst.exports.memory.buffer);
        if (self2.fds[fd] != void 0) {
          const old_path = new TextDecoder("utf-8").decode(buffer8.slice(old_path_ptr, old_path_ptr + old_path_len));
          const new_path = new TextDecoder("utf-8").decode(buffer8.slice(new_path_ptr, new_path_ptr + new_path_len));
          return ERRNO_NOTSUP;
        } else {
          return ERRNO_BADF;
        }
      }, path_unlink_file(fd, path_ptr, path_len) {
        const buffer8 = new Uint8Array(self2.inst.exports.memory.buffer);
        if (self2.fds[fd] != void 0) {
          const path = new TextDecoder("utf-8").decode(buffer8.slice(path_ptr, path_ptr + path_len));
          return self2.fds[fd].path_unlink_file(path);
        } else {
          return ERRNO_BADF;
        }
      }, poll_oneoff(in_ptr, out_ptr, nsubscriptions) {
        if (nsubscriptions === 0) {
          return ERRNO_INVAL;
        }
        if (nsubscriptions > 1) {
          debug.log("poll_oneoff: only a single subscription is supported");
          return ERRNO_NOTSUP;
        }
        const buffer = new DataView(self2.inst.exports.memory.buffer);
        const s = Subscription.read_bytes(buffer, in_ptr);
        const eventtype = s.eventtype;
        const clockid = s.clockid;
        const timeout = s.timeout;
        if (eventtype !== EVENTTYPE_CLOCK) {
          debug.log("poll_oneoff: only clock subscriptions are supported");
          return ERRNO_NOTSUP;
        }
        let getNow = void 0;
        if (clockid === CLOCKID_MONOTONIC) {
          getNow = () => BigInt(Math.round(performance.now() * 1e6));
        } else if (clockid === CLOCKID_REALTIME) {
          getNow = () => BigInt((/* @__PURE__ */ new Date()).getTime()) * 1000000n;
        } else {
          return ERRNO_INVAL;
        }
        const endTime = (s.flags & SUBCLOCKFLAGS_SUBSCRIPTION_CLOCK_ABSTIME) !== 0 ? timeout : getNow() + timeout;
        while (endTime > getNow()) {
        }
        const event = new Event(s.userdata, ERRNO_SUCCESS, eventtype);
        event.write_bytes(buffer, out_ptr);
        return ERRNO_SUCCESS;
      }, proc_exit(exit_code) {
        throw new WASIProcExit(exit_code);
      }, proc_raise(sig) {
        throw "raised signal " + sig;
      }, sched_yield() {
      }, random_get(buf, buf_len) {
        const buffer8 = new Uint8Array(self2.inst.exports.memory.buffer).subarray(buf, buf + buf_len);
        if ("crypto" in globalThis && (typeof SharedArrayBuffer === "undefined" || !(self2.inst.exports.memory.buffer instanceof SharedArrayBuffer))) {
          for (let i = 0; i < buf_len; i += 65536) {
            crypto.getRandomValues(buffer8.subarray(i, i + 65536));
          }
        } else {
          for (let i = 0; i < buf_len; i++) {
            buffer8[i] = Math.random() * 256 | 0;
          }
        }
      }, sock_recv(fd, ri_data, ri_flags) {
        throw "sockets not supported";
      }, sock_send(fd, si_data, si_flags) {
        throw "sockets not supported";
      }, sock_shutdown(fd, how) {
        throw "sockets not supported";
      }, sock_accept(fd, flags) {
        throw "sockets not supported";
      } };
    }
  };

  // node_modules/@bjorn3/browser_wasi_shim/dist/fd.js
  var Fd = class {
    fd_allocate(offset, len) {
      return ERRNO_NOTSUP;
    }
    fd_close() {
      return 0;
    }
    fd_fdstat_get() {
      return { ret: ERRNO_NOTSUP, fdstat: null };
    }
    fd_fdstat_set_flags(flags) {
      return ERRNO_NOTSUP;
    }
    fd_fdstat_set_rights(fs_rights_base, fs_rights_inheriting) {
      return ERRNO_NOTSUP;
    }
    fd_filestat_get() {
      return { ret: ERRNO_NOTSUP, filestat: null };
    }
    fd_filestat_set_size(size) {
      return ERRNO_NOTSUP;
    }
    fd_filestat_set_times(atim, mtim, fst_flags) {
      return ERRNO_NOTSUP;
    }
    fd_pread(size, offset) {
      return { ret: ERRNO_NOTSUP, data: new Uint8Array() };
    }
    fd_prestat_get() {
      return { ret: ERRNO_NOTSUP, prestat: null };
    }
    fd_pwrite(data, offset) {
      return { ret: ERRNO_NOTSUP, nwritten: 0 };
    }
    fd_read(size) {
      return { ret: ERRNO_NOTSUP, data: new Uint8Array() };
    }
    fd_readdir_single(cookie) {
      return { ret: ERRNO_NOTSUP, dirent: null };
    }
    fd_seek(offset, whence) {
      return { ret: ERRNO_NOTSUP, offset: 0n };
    }
    fd_sync() {
      return 0;
    }
    fd_tell() {
      return { ret: ERRNO_NOTSUP, offset: 0n };
    }
    fd_write(data) {
      return { ret: ERRNO_NOTSUP, nwritten: 0 };
    }
    path_create_directory(path) {
      return ERRNO_NOTSUP;
    }
    path_filestat_get(flags, path) {
      return { ret: ERRNO_NOTSUP, filestat: null };
    }
    path_filestat_set_times(flags, path, atim, mtim, fst_flags) {
      return ERRNO_NOTSUP;
    }
    path_link(path, inode, allow_dir) {
      return ERRNO_NOTSUP;
    }
    path_unlink(path) {
      return { ret: ERRNO_NOTSUP, inode_obj: null };
    }
    path_lookup(path, dirflags) {
      return { ret: ERRNO_NOTSUP, inode_obj: null };
    }
    path_open(dirflags, path, oflags, fs_rights_base, fs_rights_inheriting, fd_flags) {
      return { ret: ERRNO_NOTDIR, fd_obj: null };
    }
    path_readlink(path) {
      return { ret: ERRNO_NOTSUP, data: null };
    }
    path_remove_directory(path) {
      return ERRNO_NOTSUP;
    }
    path_rename(old_path, new_fd, new_path) {
      return ERRNO_NOTSUP;
    }
    path_unlink_file(path) {
      return ERRNO_NOTSUP;
    }
  };
  var Inode = class _Inode {
    static issue_ino() {
      return _Inode.next_ino++;
    }
    static root_ino() {
      return 0n;
    }
    constructor() {
      this.ino = _Inode.issue_ino();
    }
  };
  Inode.next_ino = 1n;

  // node_modules/@bjorn3/browser_wasi_shim/dist/fs_mem.js
  var OpenFile = class extends Fd {
    fd_allocate(offset, len) {
      if (this.file.size > offset + len) {
      } else {
        const new_data = new Uint8Array(Number(offset + len));
        new_data.set(this.file.data, 0);
        this.file.data = new_data;
      }
      return ERRNO_SUCCESS;
    }
    fd_fdstat_get() {
      return { ret: 0, fdstat: new Fdstat(FILETYPE_REGULAR_FILE, 0) };
    }
    fd_filestat_set_size(size) {
      if (this.file.size > size) {
        this.file.data = new Uint8Array(this.file.data.buffer.slice(0, Number(size)));
      } else {
        const new_data = new Uint8Array(Number(size));
        new_data.set(this.file.data, 0);
        this.file.data = new_data;
      }
      return ERRNO_SUCCESS;
    }
    fd_read(size) {
      const slice = this.file.data.slice(Number(this.file_pos), Number(this.file_pos + BigInt(size)));
      this.file_pos += BigInt(slice.length);
      return { ret: 0, data: slice };
    }
    fd_pread(size, offset) {
      const slice = this.file.data.slice(Number(offset), Number(offset + BigInt(size)));
      return { ret: 0, data: slice };
    }
    fd_seek(offset, whence) {
      let calculated_offset;
      switch (whence) {
        case WHENCE_SET:
          calculated_offset = offset;
          break;
        case WHENCE_CUR:
          calculated_offset = this.file_pos + offset;
          break;
        case WHENCE_END:
          calculated_offset = BigInt(this.file.data.byteLength) + offset;
          break;
        default:
          return { ret: ERRNO_INVAL, offset: 0n };
      }
      if (calculated_offset < 0) {
        return { ret: ERRNO_INVAL, offset: 0n };
      }
      this.file_pos = calculated_offset;
      return { ret: 0, offset: this.file_pos };
    }
    fd_tell() {
      return { ret: 0, offset: this.file_pos };
    }
    fd_write(data) {
      if (this.file.readonly) return { ret: ERRNO_BADF, nwritten: 0 };
      if (this.file_pos + BigInt(data.byteLength) > this.file.size) {
        const old = this.file.data;
        this.file.data = new Uint8Array(Number(this.file_pos + BigInt(data.byteLength)));
        this.file.data.set(old);
      }
      this.file.data.set(data, Number(this.file_pos));
      this.file_pos += BigInt(data.byteLength);
      return { ret: 0, nwritten: data.byteLength };
    }
    fd_pwrite(data, offset) {
      if (this.file.readonly) return { ret: ERRNO_BADF, nwritten: 0 };
      if (offset + BigInt(data.byteLength) > this.file.size) {
        const old = this.file.data;
        this.file.data = new Uint8Array(Number(offset + BigInt(data.byteLength)));
        this.file.data.set(old);
      }
      this.file.data.set(data, Number(offset));
      return { ret: 0, nwritten: data.byteLength };
    }
    fd_filestat_get() {
      return { ret: 0, filestat: this.file.stat() };
    }
    constructor(file) {
      super();
      this.file_pos = 0n;
      this.file = file;
    }
  };
  var OpenDirectory = class extends Fd {
    fd_seek(offset, whence) {
      return { ret: ERRNO_BADF, offset: 0n };
    }
    fd_tell() {
      return { ret: ERRNO_BADF, offset: 0n };
    }
    fd_allocate(offset, len) {
      return ERRNO_BADF;
    }
    fd_fdstat_get() {
      return { ret: 0, fdstat: new Fdstat(FILETYPE_DIRECTORY, 0) };
    }
    fd_readdir_single(cookie) {
      if (debug.enabled) {
        debug.log("readdir_single", cookie);
        debug.log(cookie, this.dir.contents.keys());
      }
      if (cookie == 0n) {
        return { ret: ERRNO_SUCCESS, dirent: new Dirent(1n, this.dir.ino, ".", FILETYPE_DIRECTORY) };
      } else if (cookie == 1n) {
        return { ret: ERRNO_SUCCESS, dirent: new Dirent(2n, this.dir.parent_ino(), "..", FILETYPE_DIRECTORY) };
      }
      if (cookie >= BigInt(this.dir.contents.size) + 2n) {
        return { ret: 0, dirent: null };
      }
      const [name, entry] = Array.from(this.dir.contents.entries())[Number(cookie - 2n)];
      return { ret: 0, dirent: new Dirent(cookie + 1n, entry.ino, name, entry.stat().filetype) };
    }
    path_filestat_get(flags, path_str) {
      const { ret: path_err, path } = Path.from(path_str);
      if (path == null) {
        return { ret: path_err, filestat: null };
      }
      const { ret, entry } = this.dir.get_entry_for_path(path);
      if (entry == null) {
        return { ret, filestat: null };
      }
      return { ret: 0, filestat: entry.stat() };
    }
    path_lookup(path_str, dirflags) {
      const { ret: path_ret, path } = Path.from(path_str);
      if (path == null) {
        return { ret: path_ret, inode_obj: null };
      }
      const { ret, entry } = this.dir.get_entry_for_path(path);
      if (entry == null) {
        return { ret, inode_obj: null };
      }
      return { ret: ERRNO_SUCCESS, inode_obj: entry };
    }
    path_open(dirflags, path_str, oflags, fs_rights_base, fs_rights_inheriting, fd_flags) {
      const { ret: path_ret, path } = Path.from(path_str);
      if (path == null) {
        return { ret: path_ret, fd_obj: null };
      }
      let { ret, entry } = this.dir.get_entry_for_path(path);
      if (entry == null) {
        if (ret != ERRNO_NOENT) {
          return { ret, fd_obj: null };
        }
        if ((oflags & OFLAGS_CREAT) == OFLAGS_CREAT) {
          const { ret: ret2, entry: new_entry } = this.dir.create_entry_for_path(path_str, (oflags & OFLAGS_DIRECTORY) == OFLAGS_DIRECTORY);
          if (new_entry == null) {
            return { ret: ret2, fd_obj: null };
          }
          entry = new_entry;
        } else {
          return { ret: ERRNO_NOENT, fd_obj: null };
        }
      } else if ((oflags & OFLAGS_EXCL) == OFLAGS_EXCL) {
        return { ret: ERRNO_EXIST, fd_obj: null };
      }
      if ((oflags & OFLAGS_DIRECTORY) == OFLAGS_DIRECTORY && entry.stat().filetype !== FILETYPE_DIRECTORY) {
        return { ret: ERRNO_NOTDIR, fd_obj: null };
      }
      return entry.path_open(oflags, fs_rights_base, fd_flags);
    }
    path_create_directory(path) {
      return this.path_open(0, path, OFLAGS_CREAT | OFLAGS_DIRECTORY, 0n, 0n, 0).ret;
    }
    path_link(path_str, inode, allow_dir) {
      const { ret: path_ret, path } = Path.from(path_str);
      if (path == null) {
        return path_ret;
      }
      if (path.is_dir) {
        return ERRNO_NOENT;
      }
      const { ret: parent_ret, parent_entry, filename, entry } = this.dir.get_parent_dir_and_entry_for_path(path, true);
      if (parent_entry == null || filename == null) {
        return parent_ret;
      }
      if (entry != null) {
        const source_is_dir = inode.stat().filetype == FILETYPE_DIRECTORY;
        const target_is_dir = entry.stat().filetype == FILETYPE_DIRECTORY;
        if (source_is_dir && target_is_dir) {
          if (allow_dir && entry instanceof Directory) {
            if (entry.contents.size == 0) {
            } else {
              return ERRNO_NOTEMPTY;
            }
          } else {
            return ERRNO_EXIST;
          }
        } else if (source_is_dir && !target_is_dir) {
          return ERRNO_NOTDIR;
        } else if (!source_is_dir && target_is_dir) {
          return ERRNO_ISDIR;
        } else if (inode.stat().filetype == FILETYPE_REGULAR_FILE && entry.stat().filetype == FILETYPE_REGULAR_FILE) {
        } else {
          return ERRNO_EXIST;
        }
      }
      if (!allow_dir && inode.stat().filetype == FILETYPE_DIRECTORY) {
        return ERRNO_PERM;
      }
      parent_entry.contents.set(filename, inode);
      return ERRNO_SUCCESS;
    }
    path_unlink(path_str) {
      const { ret: path_ret, path } = Path.from(path_str);
      if (path == null) {
        return { ret: path_ret, inode_obj: null };
      }
      const { ret: parent_ret, parent_entry, filename, entry } = this.dir.get_parent_dir_and_entry_for_path(path, true);
      if (parent_entry == null || filename == null) {
        return { ret: parent_ret, inode_obj: null };
      }
      if (entry == null) {
        return { ret: ERRNO_NOENT, inode_obj: null };
      }
      parent_entry.contents.delete(filename);
      return { ret: ERRNO_SUCCESS, inode_obj: entry };
    }
    path_unlink_file(path_str) {
      const { ret: path_ret, path } = Path.from(path_str);
      if (path == null) {
        return path_ret;
      }
      const { ret: parent_ret, parent_entry, filename, entry } = this.dir.get_parent_dir_and_entry_for_path(path, false);
      if (parent_entry == null || filename == null || entry == null) {
        return parent_ret;
      }
      if (entry.stat().filetype === FILETYPE_DIRECTORY) {
        return ERRNO_ISDIR;
      }
      parent_entry.contents.delete(filename);
      return ERRNO_SUCCESS;
    }
    path_remove_directory(path_str) {
      const { ret: path_ret, path } = Path.from(path_str);
      if (path == null) {
        return path_ret;
      }
      const { ret: parent_ret, parent_entry, filename, entry } = this.dir.get_parent_dir_and_entry_for_path(path, false);
      if (parent_entry == null || filename == null || entry == null) {
        return parent_ret;
      }
      if (!(entry instanceof Directory) || entry.stat().filetype !== FILETYPE_DIRECTORY) {
        return ERRNO_NOTDIR;
      }
      if (entry.contents.size !== 0) {
        return ERRNO_NOTEMPTY;
      }
      if (!parent_entry.contents.delete(filename)) {
        return ERRNO_NOENT;
      }
      return ERRNO_SUCCESS;
    }
    fd_filestat_get() {
      return { ret: 0, filestat: this.dir.stat() };
    }
    fd_filestat_set_size(size) {
      return ERRNO_BADF;
    }
    fd_read(size) {
      return { ret: ERRNO_BADF, data: new Uint8Array() };
    }
    fd_pread(size, offset) {
      return { ret: ERRNO_BADF, data: new Uint8Array() };
    }
    fd_write(data) {
      return { ret: ERRNO_BADF, nwritten: 0 };
    }
    fd_pwrite(data, offset) {
      return { ret: ERRNO_BADF, nwritten: 0 };
    }
    constructor(dir) {
      super();
      this.dir = dir;
    }
  };
  var PreopenDirectory = class extends OpenDirectory {
    fd_prestat_get() {
      return { ret: 0, prestat: Prestat.dir(this.prestat_name) };
    }
    constructor(name, contents) {
      super(new Directory(contents));
      this.prestat_name = name;
    }
  };
  var File = class extends Inode {
    path_open(oflags, fs_rights_base, fd_flags) {
      if (this.readonly && (fs_rights_base & BigInt(RIGHTS_FD_WRITE)) == BigInt(RIGHTS_FD_WRITE)) {
        return { ret: ERRNO_PERM, fd_obj: null };
      }
      if ((oflags & OFLAGS_TRUNC) == OFLAGS_TRUNC) {
        if (this.readonly) return { ret: ERRNO_PERM, fd_obj: null };
        this.data = new Uint8Array([]);
      }
      const file = new OpenFile(this);
      if (fd_flags & FDFLAGS_APPEND) file.fd_seek(0n, WHENCE_END);
      return { ret: ERRNO_SUCCESS, fd_obj: file };
    }
    get size() {
      return BigInt(this.data.byteLength);
    }
    stat() {
      return new Filestat(this.ino, FILETYPE_REGULAR_FILE, this.size);
    }
    constructor(data, options) {
      super();
      this.data = new Uint8Array(data);
      this.readonly = !!options?.readonly;
    }
  };
  var Path = class Path2 {
    static from(path) {
      const self2 = new Path2();
      self2.is_dir = path.endsWith("/");
      if (path.startsWith("/")) {
        return { ret: ERRNO_NOTCAPABLE, path: null };
      }
      if (path.includes("\0")) {
        return { ret: ERRNO_INVAL, path: null };
      }
      for (const component of path.split("/")) {
        if (component === "" || component === ".") {
          continue;
        }
        if (component === "..") {
          if (self2.parts.pop() == void 0) {
            return { ret: ERRNO_NOTCAPABLE, path: null };
          }
          continue;
        }
        self2.parts.push(component);
      }
      return { ret: ERRNO_SUCCESS, path: self2 };
    }
    to_path_string() {
      let s = this.parts.join("/");
      if (this.is_dir) {
        s += "/";
      }
      return s;
    }
    constructor() {
      this.parts = [];
      this.is_dir = false;
    }
  };
  var Directory = class _Directory extends Inode {
    parent_ino() {
      if (this.parent == null) {
        return Inode.root_ino();
      }
      return this.parent.ino;
    }
    path_open(oflags, fs_rights_base, fd_flags) {
      return { ret: ERRNO_SUCCESS, fd_obj: new OpenDirectory(this) };
    }
    stat() {
      return new Filestat(this.ino, FILETYPE_DIRECTORY, 0n);
    }
    get_entry_for_path(path) {
      let entry = this;
      for (const component of path.parts) {
        if (!(entry instanceof _Directory)) {
          return { ret: ERRNO_NOTDIR, entry: null };
        }
        const child = entry.contents.get(component);
        if (child !== void 0) {
          entry = child;
        } else {
          debug.log(component);
          return { ret: ERRNO_NOENT, entry: null };
        }
      }
      if (path.is_dir) {
        if (entry.stat().filetype != FILETYPE_DIRECTORY) {
          return { ret: ERRNO_NOTDIR, entry: null };
        }
      }
      return { ret: ERRNO_SUCCESS, entry };
    }
    get_parent_dir_and_entry_for_path(path, allow_undefined) {
      const filename = path.parts.pop();
      if (filename === void 0) {
        return { ret: ERRNO_INVAL, parent_entry: null, filename: null, entry: null };
      }
      const { ret: entry_ret, entry: parent_entry } = this.get_entry_for_path(path);
      if (parent_entry == null) {
        return { ret: entry_ret, parent_entry: null, filename: null, entry: null };
      }
      if (!(parent_entry instanceof _Directory)) {
        return { ret: ERRNO_NOTDIR, parent_entry: null, filename: null, entry: null };
      }
      const entry = parent_entry.contents.get(filename);
      if (entry === void 0) {
        if (!allow_undefined) {
          return { ret: ERRNO_NOENT, parent_entry: null, filename: null, entry: null };
        } else {
          return { ret: ERRNO_SUCCESS, parent_entry, filename, entry: null };
        }
      }
      if (path.is_dir) {
        if (entry.stat().filetype != FILETYPE_DIRECTORY) {
          return { ret: ERRNO_NOTDIR, parent_entry: null, filename: null, entry: null };
        }
      }
      return { ret: ERRNO_SUCCESS, parent_entry, filename, entry };
    }
    create_entry_for_path(path_str, is_dir) {
      const { ret: path_ret, path } = Path.from(path_str);
      if (path == null) {
        return { ret: path_ret, entry: null };
      }
      let { ret: parent_ret, parent_entry, filename, entry } = this.get_parent_dir_and_entry_for_path(path, true);
      if (parent_entry == null || filename == null) {
        return { ret: parent_ret, entry: null };
      }
      if (entry != null) {
        return { ret: ERRNO_EXIST, entry: null };
      }
      debug.log("create", path);
      let new_child;
      if (!is_dir) {
        new_child = new File(new ArrayBuffer(0));
      } else {
        new_child = new _Directory(/* @__PURE__ */ new Map());
      }
      parent_entry.contents.set(filename, new_child);
      entry = new_child;
      return { ret: ERRNO_SUCCESS, entry };
    }
    constructor(contents) {
      super();
      this.parent = null;
      if (contents instanceof Array) {
        this.contents = new Map(contents);
      } else {
        this.contents = contents;
      }
      for (const entry of this.contents.values()) {
        if (entry instanceof _Directory) {
          entry.parent = this;
        }
      }
    }
  };

  // node_modules/@ruby/wasm-wasi/dist/esm/console.js
  function consolePrinter({ stdout, stderr } = {
    stdout: console.log,
    stderr: console.warn
  }) {
    let memory = void 0;
    let _view = void 0;
    function getMemoryView() {
      if (typeof memory === "undefined") {
        throw new Error("Memory is not set");
      }
      if (_view === void 0 || _view.buffer.byteLength === 0) {
        _view = new DataView(memory.buffer);
      }
      return _view;
    }
    const decoder = new TextDecoder();
    return {
      addToImports(imports) {
        const wasiImport = imports.wasi_snapshot_preview1;
        const original_fd_write = wasiImport.fd_write;
        wasiImport.fd_write = (fd, iovs, iovsLen, nwritten) => {
          if (fd !== 1 && fd !== 2) {
            return original_fd_write(fd, iovs, iovsLen, nwritten);
          }
          const view = getMemoryView();
          const buffers = Array.from({ length: iovsLen }, (_, i) => {
            const ptr = iovs + i * 8;
            const buf = view.getUint32(ptr, true);
            const bufLen = view.getUint32(ptr + 4, true);
            return new Uint8Array(memory.buffer, buf, bufLen);
          });
          let written = 0;
          let str = "";
          for (const buffer of buffers) {
            str += decoder.decode(buffer);
            written += buffer.byteLength;
          }
          view.setUint32(nwritten, written, true);
          const log = fd === 1 ? stdout : stderr;
          log(str);
          return 0;
        };
        const original_fd_filestat_get = wasiImport.fd_filestat_get;
        wasiImport.fd_filestat_get = (fd, filestat) => {
          if (fd !== 1 && fd !== 2) {
            return original_fd_filestat_get(fd, filestat);
          }
          const view = getMemoryView();
          const result = original_fd_filestat_get(fd, filestat);
          if (result !== 0) {
            return result;
          }
          const filetypePtr = filestat + 0;
          view.setUint8(filetypePtr, 2);
          return 0;
        };
        const original_fd_fdstat_get = wasiImport.fd_fdstat_get;
        wasiImport.fd_fdstat_get = (fd, fdstat) => {
          if (fd !== 1 && fd !== 2) {
            return original_fd_fdstat_get(fd, fdstat);
          }
          const view = getMemoryView();
          const fs_filetypePtr = fdstat + 0;
          view.setUint8(fs_filetypePtr, 2);
          const fs_rights_basePtr = fdstat + 8;
          const RIGHTS_FD_WRITE2 = 1 << 6;
          view.setBigUint64(fs_rights_basePtr, BigInt(RIGHTS_FD_WRITE2), true);
          return 0;
        };
      },
      setMemory(m) {
        memory = m;
      }
    };
  }

  // node_modules/@ruby/wasm-wasi/dist/esm/bindgen/legacy/intrinsics.js
  var DATA_VIEW = new DataView(new ArrayBuffer());
  function data_view(mem) {
    if (DATA_VIEW.buffer !== mem.buffer)
      DATA_VIEW = new DataView(mem.buffer);
    return DATA_VIEW;
  }
  function to_uint32(val) {
    return val >>> 0;
  }
  var UTF8_DECODER = new TextDecoder("utf-8");
  var UTF8_ENCODER = new TextEncoder("utf-8");
  function utf8_encode(s, realloc, memory) {
    if (typeof s !== "string")
      throw new TypeError("expected a string");
    if (s.length === 0) {
      UTF8_ENCODED_LEN = 0;
      return 1;
    }
    let alloc_len = 0;
    let ptr = 0;
    let writtenTotal = 0;
    while (s.length > 0) {
      ptr = realloc(ptr, alloc_len, 1, alloc_len + s.length);
      alloc_len += s.length;
      const { read, written } = UTF8_ENCODER.encodeInto(s, new Uint8Array(memory.buffer, ptr + writtenTotal, alloc_len - writtenTotal));
      writtenTotal += written;
      s = s.slice(read);
    }
    if (alloc_len > writtenTotal)
      ptr = realloc(ptr, alloc_len, 1, writtenTotal);
    UTF8_ENCODED_LEN = writtenTotal;
    return ptr;
  }
  var UTF8_ENCODED_LEN = 0;
  var Slab = class {
    constructor() {
      this.list = [];
      this.head = 0;
    }
    insert(val) {
      if (this.head >= this.list.length) {
        this.list.push({
          next: this.list.length + 1,
          val: void 0
        });
      }
      const ret = this.head;
      const slot = this.list[ret];
      this.head = slot.next;
      slot.next = -1;
      slot.val = val;
      return ret;
    }
    get(idx) {
      if (idx >= this.list.length)
        throw new RangeError("handle index not valid");
      const slot = this.list[idx];
      if (slot.next === -1)
        return slot.val;
      throw new RangeError("handle index not valid");
    }
    remove(idx) {
      const ret = this.get(idx);
      const slot = this.list[idx];
      slot.val = void 0;
      slot.next = this.head;
      this.head = idx;
      return ret;
    }
  };
  function throw_invalid_bool() {
    throw new RangeError("invalid variant discriminant for bool");
  }

  // node_modules/@ruby/wasm-wasi/dist/esm/bindgen/legacy/rb-abi-guest.js
  var RbAbiGuest = class {
    constructor() {
      this._resource0_slab = new Slab();
    }
    addToImports(imports) {
      if (!("canonical_abi" in imports))
        imports["canonical_abi"] = {};
      imports.canonical_abi["resource_drop_rb-abi-value"] = (i) => {
        this._resource0_slab.remove(i).drop();
      };
      imports.canonical_abi["resource_clone_rb-abi-value"] = (i) => {
        const obj = this._resource0_slab.get(i);
        return this._resource0_slab.insert(obj.clone());
      };
      imports.canonical_abi["resource_get_rb-abi-value"] = (i) => {
        return this._resource0_slab.get(i)._wasm_val;
      };
      imports.canonical_abi["resource_new_rb-abi-value"] = (i) => {
        const registry = this._registry0;
        return this._resource0_slab.insert(new RbAbiValue(i, this));
      };
    }
    async instantiate(module, imports) {
      imports = imports || {};
      this.addToImports(imports);
      if (module instanceof WebAssembly.Instance) {
        this.instance = module;
      } else if (module instanceof WebAssembly.Module) {
        this.instance = await WebAssembly.instantiate(module, imports);
      } else if (module instanceof ArrayBuffer || module instanceof Uint8Array) {
        const { instance } = await WebAssembly.instantiate(module, imports);
        this.instance = instance;
      } else {
        const { instance } = await WebAssembly.instantiateStreaming(module, imports);
        this.instance = instance;
      }
      this._exports = this.instance.exports;
      this._registry0 = new FinalizationRegistry(this._exports["canonical_abi_drop_rb-abi-value"]);
    }
    rubyShowVersion() {
      this._exports["ruby-show-version: func() -> ()"]();
    }
    rubyInit(arg0) {
      const memory = this._exports.memory;
      const realloc = this._exports["cabi_realloc"];
      const vec1 = arg0;
      const len1 = vec1.length;
      const result1 = realloc(0, 0, 4, len1 * 8);
      for (let i = 0; i < vec1.length; i++) {
        const e = vec1[i];
        const base = result1 + i * 8;
        const ptr0 = utf8_encode(e, realloc, memory);
        const len0 = UTF8_ENCODED_LEN;
        data_view(memory).setInt32(base + 4, len0, true);
        data_view(memory).setInt32(base + 0, ptr0, true);
      }
      this._exports["ruby-init: func(args: list<string>) -> ()"](result1, len1);
    }
    rubyInitLoadpath() {
      this._exports["ruby-init-loadpath: func() -> ()"]();
    }
    rbEvalStringProtect(arg0) {
      const memory = this._exports.memory;
      const realloc = this._exports["cabi_realloc"];
      const ptr0 = utf8_encode(arg0, realloc, memory);
      const len0 = UTF8_ENCODED_LEN;
      const ret = this._exports["rb-eval-string-protect: func(str: string) -> tuple<handle<rb-abi-value>, s32>"](ptr0, len0);
      return [this._resource0_slab.remove(data_view(memory).getInt32(ret + 0, true)), data_view(memory).getInt32(ret + 4, true)];
    }
    rbFuncallvProtect(arg0, arg1, arg2) {
      const memory = this._exports.memory;
      const realloc = this._exports["cabi_realloc"];
      const obj0 = arg0;
      if (!(obj0 instanceof RbAbiValue))
        throw new TypeError("expected instance of RbAbiValue");
      const vec2 = arg2;
      const len2 = vec2.length;
      const result2 = realloc(0, 0, 4, len2 * 4);
      for (let i = 0; i < vec2.length; i++) {
        const e = vec2[i];
        const base = result2 + i * 4;
        const obj1 = e;
        if (!(obj1 instanceof RbAbiValue))
          throw new TypeError("expected instance of RbAbiValue");
        data_view(memory).setInt32(base + 0, this._resource0_slab.insert(obj1.clone()), true);
      }
      const ret = this._exports["rb-funcallv-protect: func(recv: handle<rb-abi-value>, mid: u32, args: list<handle<rb-abi-value>>) -> tuple<handle<rb-abi-value>, s32>"](this._resource0_slab.insert(obj0.clone()), to_uint32(arg1), result2, len2);
      return [this._resource0_slab.remove(data_view(memory).getInt32(ret + 0, true)), data_view(memory).getInt32(ret + 4, true)];
    }
    rbIntern(arg0) {
      const memory = this._exports.memory;
      const realloc = this._exports["cabi_realloc"];
      const ptr0 = utf8_encode(arg0, realloc, memory);
      const len0 = UTF8_ENCODED_LEN;
      const ret = this._exports["rb-intern: func(name: string) -> u32"](ptr0, len0);
      return ret >>> 0;
    }
    rbErrinfo() {
      const ret = this._exports["rb-errinfo: func() -> handle<rb-abi-value>"]();
      return this._resource0_slab.remove(ret);
    }
    rbClearErrinfo() {
      this._exports["rb-clear-errinfo: func() -> ()"]();
    }
    rstringPtr(arg0) {
      const memory = this._exports.memory;
      const obj0 = arg0;
      if (!(obj0 instanceof RbAbiValue))
        throw new TypeError("expected instance of RbAbiValue");
      const ret = this._exports["rstring-ptr: func(value: handle<rb-abi-value>) -> string"](this._resource0_slab.insert(obj0.clone()));
      const ptr1 = data_view(memory).getInt32(ret + 0, true);
      const len1 = data_view(memory).getInt32(ret + 4, true);
      const result1 = UTF8_DECODER.decode(new Uint8Array(memory.buffer, ptr1, len1));
      this._exports["cabi_post_rstring-ptr"](ret);
      return result1;
    }
    rbVmBugreport() {
      this._exports["rb-vm-bugreport: func() -> ()"]();
    }
    rbGcEnable() {
      const ret = this._exports["rb-gc-enable: func() -> bool"]();
      const bool0 = ret;
      return bool0 == 0 ? false : bool0 == 1 ? true : throw_invalid_bool();
    }
    rbGcDisable() {
      const ret = this._exports["rb-gc-disable: func() -> bool"]();
      const bool0 = ret;
      return bool0 == 0 ? false : bool0 == 1 ? true : throw_invalid_bool();
    }
    rbSetShouldProhibitRewind(arg0) {
      const ret = this._exports["rb-set-should-prohibit-rewind: func(new-value: bool) -> bool"](arg0 ? 1 : 0);
      const bool0 = ret;
      return bool0 == 0 ? false : bool0 == 1 ? true : throw_invalid_bool();
    }
  };
  var RbAbiValue = class {
    constructor(wasm_val, obj) {
      this._wasm_val = wasm_val;
      this._obj = obj;
      this._refcnt = 1;
      obj._registry0.register(this, wasm_val, this);
    }
    clone() {
      this._refcnt += 1;
      return this;
    }
    drop() {
      this._refcnt -= 1;
      if (this._refcnt !== 0)
        return;
      this._obj._registry0.unregister(this);
      const dtor = this._obj._exports["canonical_abi_drop_rb-abi-value"];
      const wasm_val = this._wasm_val;
      delete this._obj;
      delete this._refcnt;
      delete this._wasm_val;
      dtor(wasm_val);
    }
  };

  // node_modules/@ruby/wasm-wasi/dist/esm/bindgen/legacy/rb-js-abi-host.js
  function addRbJsAbiHostToImports(imports, obj, get_export) {
    if (!("rb-js-abi-host" in imports))
      imports["rb-js-abi-host"] = {};
    imports["rb-js-abi-host"]["eval-js: func(code: string) -> variant { success(handle<js-abi-value>), failure(handle<js-abi-value>) }"] = function(arg0, arg1, arg2) {
      const memory = get_export("memory");
      const ptr0 = arg0;
      const len0 = arg1;
      const result0 = UTF8_DECODER.decode(new Uint8Array(memory.buffer, ptr0, len0));
      const ret0 = obj.evalJs(result0);
      const variant1 = ret0;
      switch (variant1.tag) {
        case "success": {
          const e = variant1.val;
          data_view(memory).setInt8(arg2 + 0, 0, true);
          data_view(memory).setInt32(arg2 + 4, resources0.insert(e), true);
          break;
        }
        case "failure": {
          const e = variant1.val;
          data_view(memory).setInt8(arg2 + 0, 1, true);
          data_view(memory).setInt32(arg2 + 4, resources0.insert(e), true);
          break;
        }
        default:
          throw new RangeError("invalid variant specified for JsAbiResult");
      }
    };
    imports["rb-js-abi-host"]["is-js: func(value: handle<js-abi-value>) -> bool"] = function(arg0) {
      const ret0 = obj.isJs(resources0.get(arg0));
      return ret0 ? 1 : 0;
    };
    imports["rb-js-abi-host"]["instance-of: func(value: handle<js-abi-value>, klass: handle<js-abi-value>) -> bool"] = function(arg0, arg1) {
      const ret0 = obj.instanceOf(resources0.get(arg0), resources0.get(arg1));
      return ret0 ? 1 : 0;
    };
    imports["rb-js-abi-host"]["global-this: func() -> handle<js-abi-value>"] = function() {
      const ret0 = obj.globalThis();
      return resources0.insert(ret0);
    };
    imports["rb-js-abi-host"]["int-to-js-number: func(value: s32) -> handle<js-abi-value>"] = function(arg0) {
      const ret0 = obj.intToJsNumber(arg0);
      return resources0.insert(ret0);
    };
    imports["rb-js-abi-host"]["float-to-js-number: func(value: float64) -> handle<js-abi-value>"] = function(arg0) {
      const ret0 = obj.floatToJsNumber(arg0);
      return resources0.insert(ret0);
    };
    imports["rb-js-abi-host"]["string-to-js-string: func(value: string) -> handle<js-abi-value>"] = function(arg0, arg1) {
      const memory = get_export("memory");
      const ptr0 = arg0;
      const len0 = arg1;
      const result0 = UTF8_DECODER.decode(new Uint8Array(memory.buffer, ptr0, len0));
      const ret0 = obj.stringToJsString(result0);
      return resources0.insert(ret0);
    };
    imports["rb-js-abi-host"]["bool-to-js-bool: func(value: bool) -> handle<js-abi-value>"] = function(arg0) {
      const bool0 = arg0;
      const ret0 = obj.boolToJsBool(bool0 == 0 ? false : bool0 == 1 ? true : throw_invalid_bool());
      return resources0.insert(ret0);
    };
    imports["rb-js-abi-host"]["proc-to-js-function: func(value: u32) -> handle<js-abi-value>"] = function(arg0) {
      const ret0 = obj.procToJsFunction(arg0 >>> 0);
      return resources0.insert(ret0);
    };
    imports["rb-js-abi-host"]["rb-object-to-js-rb-value: func(raw-rb-abi-value: u32) -> handle<js-abi-value>"] = function(arg0) {
      const ret0 = obj.rbObjectToJsRbValue(arg0 >>> 0);
      return resources0.insert(ret0);
    };
    imports["rb-js-abi-host"]["js-value-to-string: func(value: handle<js-abi-value>) -> string"] = function(arg0, arg1) {
      const memory = get_export("memory");
      const realloc = get_export("cabi_realloc");
      const ret0 = obj.jsValueToString(resources0.get(arg0));
      const ptr0 = utf8_encode(ret0, realloc, memory);
      const len0 = UTF8_ENCODED_LEN;
      data_view(memory).setInt32(arg1 + 4, len0, true);
      data_view(memory).setInt32(arg1 + 0, ptr0, true);
    };
    imports["rb-js-abi-host"]["js-value-to-integer: func(value: handle<js-abi-value>) -> variant { as-float(float64), bignum(string) }"] = function(arg0, arg1) {
      const memory = get_export("memory");
      const realloc = get_export("cabi_realloc");
      const ret0 = obj.jsValueToInteger(resources0.get(arg0));
      const variant1 = ret0;
      switch (variant1.tag) {
        case "as-float": {
          const e = variant1.val;
          data_view(memory).setInt8(arg1 + 0, 0, true);
          data_view(memory).setFloat64(arg1 + 8, +e, true);
          break;
        }
        case "bignum": {
          const e = variant1.val;
          data_view(memory).setInt8(arg1 + 0, 1, true);
          const ptr0 = utf8_encode(e, realloc, memory);
          const len0 = UTF8_ENCODED_LEN;
          data_view(memory).setInt32(arg1 + 12, len0, true);
          data_view(memory).setInt32(arg1 + 8, ptr0, true);
          break;
        }
        default:
          throw new RangeError("invalid variant specified for RawInteger");
      }
    };
    imports["rb-js-abi-host"]["export-js-value-to-host: func(value: handle<js-abi-value>) -> ()"] = function(arg0) {
      obj.exportJsValueToHost(resources0.get(arg0));
    };
    imports["rb-js-abi-host"]["import-js-value-from-host: func() -> handle<js-abi-value>"] = function() {
      const ret0 = obj.importJsValueFromHost();
      return resources0.insert(ret0);
    };
    imports["rb-js-abi-host"]["js-value-typeof: func(value: handle<js-abi-value>) -> string"] = function(arg0, arg1) {
      const memory = get_export("memory");
      const realloc = get_export("cabi_realloc");
      const ret0 = obj.jsValueTypeof(resources0.get(arg0));
      const ptr0 = utf8_encode(ret0, realloc, memory);
      const len0 = UTF8_ENCODED_LEN;
      data_view(memory).setInt32(arg1 + 4, len0, true);
      data_view(memory).setInt32(arg1 + 0, ptr0, true);
    };
    imports["rb-js-abi-host"]["js-value-equal: func(lhs: handle<js-abi-value>, rhs: handle<js-abi-value>) -> bool"] = function(arg0, arg1) {
      const ret0 = obj.jsValueEqual(resources0.get(arg0), resources0.get(arg1));
      return ret0 ? 1 : 0;
    };
    imports["rb-js-abi-host"]["js-value-strictly-equal: func(lhs: handle<js-abi-value>, rhs: handle<js-abi-value>) -> bool"] = function(arg0, arg1) {
      const ret0 = obj.jsValueStrictlyEqual(resources0.get(arg0), resources0.get(arg1));
      return ret0 ? 1 : 0;
    };
    imports["rb-js-abi-host"]["reflect-apply: func(target: handle<js-abi-value>, this-argument: handle<js-abi-value>, arguments: list<handle<js-abi-value>>) -> variant { success(handle<js-abi-value>), failure(handle<js-abi-value>) }"] = function(arg0, arg1, arg2, arg3, arg4) {
      const memory = get_export("memory");
      const len0 = arg3;
      const base0 = arg2;
      const result0 = [];
      for (let i = 0; i < len0; i++) {
        const base = base0 + i * 4;
        result0.push(resources0.get(data_view(memory).getInt32(base + 0, true)));
      }
      const ret0 = obj.reflectApply(resources0.get(arg0), resources0.get(arg1), result0);
      const variant1 = ret0;
      switch (variant1.tag) {
        case "success": {
          const e = variant1.val;
          data_view(memory).setInt8(arg4 + 0, 0, true);
          data_view(memory).setInt32(arg4 + 4, resources0.insert(e), true);
          break;
        }
        case "failure": {
          const e = variant1.val;
          data_view(memory).setInt8(arg4 + 0, 1, true);
          data_view(memory).setInt32(arg4 + 4, resources0.insert(e), true);
          break;
        }
        default:
          throw new RangeError("invalid variant specified for JsAbiResult");
      }
    };
    imports["rb-js-abi-host"]["reflect-construct: func(target: handle<js-abi-value>, arguments: list<handle<js-abi-value>>) -> handle<js-abi-value>"] = function(arg0, arg1, arg2) {
      const memory = get_export("memory");
      const len0 = arg2;
      const base0 = arg1;
      const result0 = [];
      for (let i = 0; i < len0; i++) {
        const base = base0 + i * 4;
        result0.push(resources0.get(data_view(memory).getInt32(base + 0, true)));
      }
      const ret0 = obj.reflectConstruct(resources0.get(arg0), result0);
      return resources0.insert(ret0);
    };
    imports["rb-js-abi-host"]["reflect-delete-property: func(target: handle<js-abi-value>, property-key: string) -> bool"] = function(arg0, arg1, arg2) {
      const memory = get_export("memory");
      const ptr0 = arg1;
      const len0 = arg2;
      const result0 = UTF8_DECODER.decode(new Uint8Array(memory.buffer, ptr0, len0));
      const ret0 = obj.reflectDeleteProperty(resources0.get(arg0), result0);
      return ret0 ? 1 : 0;
    };
    imports["rb-js-abi-host"]["reflect-get: func(target: handle<js-abi-value>, property-key: string) -> variant { success(handle<js-abi-value>), failure(handle<js-abi-value>) }"] = function(arg0, arg1, arg2, arg3) {
      const memory = get_export("memory");
      const ptr0 = arg1;
      const len0 = arg2;
      const result0 = UTF8_DECODER.decode(new Uint8Array(memory.buffer, ptr0, len0));
      const ret0 = obj.reflectGet(resources0.get(arg0), result0);
      const variant1 = ret0;
      switch (variant1.tag) {
        case "success": {
          const e = variant1.val;
          data_view(memory).setInt8(arg3 + 0, 0, true);
          data_view(memory).setInt32(arg3 + 4, resources0.insert(e), true);
          break;
        }
        case "failure": {
          const e = variant1.val;
          data_view(memory).setInt8(arg3 + 0, 1, true);
          data_view(memory).setInt32(arg3 + 4, resources0.insert(e), true);
          break;
        }
        default:
          throw new RangeError("invalid variant specified for JsAbiResult");
      }
    };
    imports["rb-js-abi-host"]["reflect-get-own-property-descriptor: func(target: handle<js-abi-value>, property-key: string) -> handle<js-abi-value>"] = function(arg0, arg1, arg2) {
      const memory = get_export("memory");
      const ptr0 = arg1;
      const len0 = arg2;
      const result0 = UTF8_DECODER.decode(new Uint8Array(memory.buffer, ptr0, len0));
      const ret0 = obj.reflectGetOwnPropertyDescriptor(resources0.get(arg0), result0);
      return resources0.insert(ret0);
    };
    imports["rb-js-abi-host"]["reflect-get-prototype-of: func(target: handle<js-abi-value>) -> handle<js-abi-value>"] = function(arg0) {
      const ret0 = obj.reflectGetPrototypeOf(resources0.get(arg0));
      return resources0.insert(ret0);
    };
    imports["rb-js-abi-host"]["reflect-has: func(target: handle<js-abi-value>, property-key: string) -> bool"] = function(arg0, arg1, arg2) {
      const memory = get_export("memory");
      const ptr0 = arg1;
      const len0 = arg2;
      const result0 = UTF8_DECODER.decode(new Uint8Array(memory.buffer, ptr0, len0));
      const ret0 = obj.reflectHas(resources0.get(arg0), result0);
      return ret0 ? 1 : 0;
    };
    imports["rb-js-abi-host"]["reflect-is-extensible: func(target: handle<js-abi-value>) -> bool"] = function(arg0) {
      const ret0 = obj.reflectIsExtensible(resources0.get(arg0));
      return ret0 ? 1 : 0;
    };
    imports["rb-js-abi-host"]["reflect-own-keys: func(target: handle<js-abi-value>) -> list<handle<js-abi-value>>"] = function(arg0, arg1) {
      const memory = get_export("memory");
      const realloc = get_export("cabi_realloc");
      const ret0 = obj.reflectOwnKeys(resources0.get(arg0));
      const vec0 = ret0;
      const len0 = vec0.length;
      const result0 = realloc(0, 0, 4, len0 * 4);
      for (let i = 0; i < vec0.length; i++) {
        const e = vec0[i];
        const base = result0 + i * 4;
        data_view(memory).setInt32(base + 0, resources0.insert(e), true);
      }
      data_view(memory).setInt32(arg1 + 4, len0, true);
      data_view(memory).setInt32(arg1 + 0, result0, true);
    };
    imports["rb-js-abi-host"]["reflect-prevent-extensions: func(target: handle<js-abi-value>) -> bool"] = function(arg0) {
      const ret0 = obj.reflectPreventExtensions(resources0.get(arg0));
      return ret0 ? 1 : 0;
    };
    imports["rb-js-abi-host"]["reflect-set: func(target: handle<js-abi-value>, property-key: string, value: handle<js-abi-value>) -> variant { success(handle<js-abi-value>), failure(handle<js-abi-value>) }"] = function(arg0, arg1, arg2, arg3, arg4) {
      const memory = get_export("memory");
      const ptr0 = arg1;
      const len0 = arg2;
      const result0 = UTF8_DECODER.decode(new Uint8Array(memory.buffer, ptr0, len0));
      const ret0 = obj.reflectSet(resources0.get(arg0), result0, resources0.get(arg3));
      const variant1 = ret0;
      switch (variant1.tag) {
        case "success": {
          const e = variant1.val;
          data_view(memory).setInt8(arg4 + 0, 0, true);
          data_view(memory).setInt32(arg4 + 4, resources0.insert(e), true);
          break;
        }
        case "failure": {
          const e = variant1.val;
          data_view(memory).setInt8(arg4 + 0, 1, true);
          data_view(memory).setInt32(arg4 + 4, resources0.insert(e), true);
          break;
        }
        default:
          throw new RangeError("invalid variant specified for JsAbiResult");
      }
    };
    imports["rb-js-abi-host"]["reflect-set-prototype-of: func(target: handle<js-abi-value>, prototype: handle<js-abi-value>) -> bool"] = function(arg0, arg1) {
      const ret0 = obj.reflectSetPrototypeOf(resources0.get(arg0), resources0.get(arg1));
      return ret0 ? 1 : 0;
    };
    if (!("canonical_abi" in imports))
      imports["canonical_abi"] = {};
    const resources0 = new Slab();
    imports.canonical_abi["resource_drop_js-abi-value"] = (i) => {
      const val = resources0.remove(i);
      if (obj.dropJsAbiValue)
        obj.dropJsAbiValue(val);
    };
  }

  // node_modules/@ruby/wasm-wasi/dist/esm/binding.js
  var LegacyBinding = class extends RbAbiGuest {
    async setInstance(instance) {
      await this.instantiate(instance);
    }
  };
  var ComponentBinding = class {
    constructor() {
    }
    setUnderlying(underlying) {
      this.underlying = underlying;
    }
    rubyShowVersion() {
      this.underlying.rubyShowVersion();
    }
    rubyInit(args) {
      this.underlying.rubyInit(args);
    }
    rubyInitLoadpath() {
      this.underlying.rubyInitLoadpath();
    }
    rbEvalStringProtect(str) {
      return this.underlying.rbEvalStringProtect(str);
    }
    rbFuncallvProtect(recv, mid, args) {
      return this.underlying.rbFuncallvProtect(recv, mid, args);
    }
    rbIntern(name) {
      return this.underlying.rbIntern(name);
    }
    rbErrinfo() {
      return this.underlying.rbErrinfo();
    }
    rbClearErrinfo() {
      return this.underlying.rbClearErrinfo();
    }
    rstringPtr(value) {
      return this.underlying.rstringPtr(value);
    }
    rbVmBugreport() {
      this.underlying.rbVmBugreport();
    }
    rbGcEnable() {
      return this.underlying.rbGcEnable();
    }
    rbGcDisable() {
      return this.underlying.rbGcDisable();
    }
    rbSetShouldProhibitRewind(newValue) {
      return this.underlying.rbSetShouldProhibitRewind(newValue);
    }
    async setInstance(instance) {
    }
    addToImports(imports) {
    }
  };

  // node_modules/@ruby/wasm-wasi/dist/esm/vm.js
  var RubyVM = class _RubyVM {
    /**
     * Instantiate a Ruby VM with the given WebAssembly Core module with WASI Preview 1 implementation.
     *
     * @param options The options to instantiate the Ruby VM
     * @returns A promise that resolves to the Ruby VM instance and the WebAssembly instance
     * @category Essentials
     *
     * @example
     *
     * import { WASI } from "@bjorn3/browser_wasi_shim";
     * const wasip1 = new WASI([], [], []);
     * const module = await WebAssembly.compile("./path/to/ruby.wasm");
     * const { vm } = await RubyVM.instantiateModule({ module, wasip1 });
     *
     */
    static async instantiateModule(options) {
      var _a, _b;
      const { module, wasip1 } = options;
      const vm2 = new _RubyVM();
      const imports = {
        wasi_snapshot_preview1: wasip1.wasiImport
      };
      vm2.addToImports(imports);
      (_a = options.addToImports) === null || _a === void 0 ? void 0 : _a.call(options, imports);
      const instance = await WebAssembly.instantiate(module, imports);
      try {
        await vm2.setInstance(instance);
      } catch (e) {
        console.error('Failed to instantiate Ruby VM. Please make sure that you have added `gem "js"` to your Gemfile.');
        throw e;
      }
      (_b = options.setMemory) === null || _b === void 0 ? void 0 : _b.call(options, instance.exports.memory);
      wasip1.initialize(instance);
      vm2.initialize(options.args);
      return { vm: vm2, instance };
    }
    /**
     * Instantiate a Ruby VM with the given WebAssembly component with WASI Preview 2 implementation.
     *
     * @param options The options to instantiate the Ruby VM
     * @returns A promise that resolves to the Ruby VM instance
     * @category Essentials
     *
     * @example
     *
     * // First, you need to transpile the Ruby component to a JavaScript module using jco.
     * // $ jco transpile --no-wasi-shim --instantiation --valid-lifting-optimization ./ruby.component.wasm -o ./component
     * // Then, you can instantiate the Ruby VM with the component:
     *
     * import * as wasip2 from "@bytecodealliance/preview2-shim"
     * import fs from "fs/promises";
     * import path from "path";
     *
     * const { instantiate } = await import("./component/ruby.component.js");
     * const getCoreModule = async (relativePath) => {
     *   const buffer = await fs.readFile(path.join("./component", relativePath));
     *   return WebAssembly.compile(buffer);
     * }
     *
     * const { vm } = await RubyVM.instantiateComponent({
     *   instantiate, getCoreModule, wasip2,
     * });
     *
     */
    static async instantiateComponent(options) {
      let initComponent;
      if ("getCoreModule" in options) {
        initComponent = async (jsRuntime) => {
          const { instantiate, getCoreModule, wasip2 } = options;
          const { cli, clocks, filesystem, io, random, sockets, http } = wasip2;
          const environment = options.env ? Object.assign(Object.assign({}, cli.environment), { getEnvironment: () => {
            var _a;
            return Array.from(new Map([
              ...cli.environment.getEnvironment(),
              ...Object.entries((_a = options.env) !== null && _a !== void 0 ? _a : {})
            ]).entries());
          } }) : cli.environment;
          const importObject = {
            "ruby:js/js-runtime": jsRuntime,
            "wasi:cli/environment": environment,
            "wasi:cli/exit": cli.exit,
            "wasi:cli/stderr": cli.stderr,
            "wasi:cli/stdin": cli.stdin,
            "wasi:cli/stdout": cli.stdout,
            "wasi:cli/terminal-input": cli.terminalInput,
            "wasi:cli/terminal-output": cli.terminalOutput,
            "wasi:cli/terminal-stderr": cli.terminalStderr,
            "wasi:cli/terminal-stdin": cli.terminalStdin,
            "wasi:cli/terminal-stdout": cli.terminalStdout,
            "wasi:clocks/monotonic-clock": clocks.monotonicClock,
            "wasi:clocks/wall-clock": clocks.wallClock,
            "wasi:filesystem/preopens": filesystem.preopens,
            "wasi:filesystem/types": filesystem.types,
            "wasi:io/error": io.error,
            "wasi:io/poll": io.poll,
            "wasi:io/streams": io.streams,
            "wasi:random/random": random.random,
            "wasi:sockets/tcp": sockets.tcp,
            "wasi:http/types": http.types,
            "wasi:http/incoming-handler": http.incomingHandler,
            "wasi:http/outgoing-handler": http.outgoingHandler
          };
          const component = await instantiate(getCoreModule, importObject, options.instantiateCore);
          return component.rubyRuntime;
        };
      } else {
        initComponent = options.instantiate;
      }
      const vm2 = await this._instantiate({}, initComponent);
      return { vm: vm2 };
    }
    constructor(binding) {
      this.instance = null;
      this.interfaceState = {
        hasJSFrameAfterRbFrame: false
      };
      const proxyExports = (exports) => {
        const excludedMethods = [
          "setInstance",
          "addToImports",
          "instantiate",
          "rbSetShouldProhibitRewind",
          "rbGcDisable",
          "rbGcEnable"
        ];
        const excluded = ["constructor"].concat(excludedMethods);
        for (const key of Object.getOwnPropertyNames(RbAbiGuest.prototype)) {
          if (excluded.includes(key)) {
            continue;
          }
          const value = exports[key];
          if (typeof value === "function") {
            exports[key] = (...args) => {
              const isNestedVMCall = this.interfaceState.hasJSFrameAfterRbFrame;
              if (isNestedVMCall) {
                const oldShouldProhibitRewind = this.guest.rbSetShouldProhibitRewind(true);
                const oldIsDisabledGc = this.guest.rbGcDisable();
                const result = Reflect.apply(value, exports, args);
                this.guest.rbSetShouldProhibitRewind(oldShouldProhibitRewind);
                if (!oldIsDisabledGc) {
                  this.guest.rbGcEnable();
                }
                return result;
              } else {
                return Reflect.apply(value, exports, args);
              }
            };
          }
        }
        return exports;
      };
      this.guest = proxyExports(binding !== null && binding !== void 0 ? binding : new LegacyBinding());
      this.transport = new JsValueTransport();
      this.exceptionFormatter = new RbExceptionFormatter();
    }
    static async _instantiate(options, initComponent) {
      const binding = new ComponentBinding();
      const vm2 = new _RubyVM(binding);
      class JsAbiValue {
        constructor(underlying) {
          this.underlying = underlying;
        }
      }
      const imports = vm2.getImports((from) => new JsAbiValue(from), (to) => to.underlying);
      const component = await initComponent(Object.assign(Object.assign({}, imports), { throwProhibitRewindException: (message) => {
        vm2.throwProhibitRewindException(message);
      }, procToJsFunction: () => {
        const rbValue = new RbValue(component.exportRbValueToJs(), vm2, vm2.privateObject());
        return new JsAbiValue((...args) => {
          return rbValue.call("call", ...args.map((arg) => vm2.wrap(arg))).toJS();
        });
      }, rbObjectToJsRbValue: () => {
        const rbValue = new RbValue(component.exportRbValueToJs(), vm2, vm2.privateObject());
        return new JsAbiValue(rbValue);
      }, JsAbiValue }));
      binding.setUnderlying(component);
      vm2.initialize(options.args);
      return vm2;
    }
    /**
     * Initialize the Ruby VM with the given command line arguments
     * @param args The command line arguments to pass to Ruby. Must be
     * an array of strings starting with the Ruby program name.
     * @category Low-level initialization
     */
    initialize(args = ["ruby.wasm", "-EUTF-8", "-e_=0"]) {
      const c_args = args.map((arg) => arg + "\0");
      this.guest.rubyInit(c_args);
      try {
        this.eval(`
        # Require Bundler standalone setup
        if File.exist?("/bundle/bundler/setup.rb")
          # Some ruby-head + ruby.wasm revisions return from rubyInit with a partial
          # Gem module: Gem is defined, but RubyGems is not loaded yet and its API
          # helpers are still missing. Bundler standalone treats defined?(Gem) as
          # sufficient, so load RubyGems explicitly before requiring its setup file.
          require "rubygems" if defined?(Gem) && !Gem.respond_to?(:ruby_api_version)
          require "/bundle/bundler/setup.rb"
        elsif File.exist?("/bundle/setup.rb")
          # For non-CM builds, which doesn't use Bundler's standalone mode
          require "/bundle/setup.rb"
        end
      `);
      } catch (e) {
        console.warn("Failed to load /bundle/setup", e);
      }
    }
    /**
     * Set a given instance to interact JavaScript and Ruby's
     * WebAssembly instance. This method must be called before calling
     * Ruby API.
     *
     * @param instance The WebAssembly instance to interact with. Must
     * be instantiated from a Ruby built with JS extension, and built
     * with Reactor ABI instead of command line.
     * @category Low-level initialization
     */
    async setInstance(instance) {
      this.instance = instance;
      await this.guest.setInstance(instance);
    }
    /**
     * Add intrinsic import entries, which is necessary to interact JavaScript
     * and Ruby's WebAssembly instance.
     * @param imports The import object to add to the WebAssembly instance
     * @category Low-level initialization
     */
    addToImports(imports) {
      this.guest.addToImports(imports);
      imports["rb-js-abi-host"] = {
        rb_wasm_throw_prohibit_rewind_exception: (messagePtr, messageLen) => {
          const memory = this.instance.exports.memory;
          const str = new TextDecoder().decode(new Uint8Array(memory.buffer, messagePtr, messageLen));
          this.throwProhibitRewindException(str);
        }
      };
      addRbJsAbiHostToImports(imports, this.getImports((value) => value, (value) => value), (name) => {
        return this.instance.exports[name];
      });
    }
    throwProhibitRewindException(str) {
      let message = `Ruby APIs that may rewind the VM stack are prohibited under nested VM operation (${str})
Nested VM operation means that the call stack has sandwitched JS frames like JS -> Ruby -> JS -> Ruby caused by something like \`window.rubyVM.eval("JS.global[:rubyVM].eval('Fiber.yield')")\`

Please check your call stack and make sure that you are **not** doing any of the following inside the nested Ruby frame:
  1. Switching fibers (e.g. Fiber#resume, Fiber.yield, and Fiber#transfer)
     Note that \`evalAsync\` JS API switches fibers internally
  2. Raising uncaught exceptions
     Please catch all exceptions inside the nested operation
  3. Calling Continuation APIs
`;
      const error = new RbValue(this.guest.rbErrinfo(), this, this.privateObject());
      if (error.call("nil?").toString() === "false") {
        message += "\n" + this.exceptionFormatter.format(error, this, this.privateObject());
      }
      throw new RbFatalError(message);
    }
    getImports(toJSAbiValue, fromJSAbiValue) {
      const proxyImports = (imports) => {
        for (const [key, value] of Object.entries(imports)) {
          if (typeof value === "function") {
            imports[key] = (...args) => {
              const oldValue = this.interfaceState.hasJSFrameAfterRbFrame;
              this.interfaceState.hasJSFrameAfterRbFrame = true;
              const result = Reflect.apply(value, imports, args);
              this.interfaceState.hasJSFrameAfterRbFrame = oldValue;
              return result;
            };
          }
        }
        return imports;
      };
      function wrapTry(f) {
        return (...args) => {
          try {
            return { tag: "success", val: f(...args) };
          } catch (e) {
            if (e instanceof RbFatalError) {
              throw e;
            }
            return { tag: "failure", val: toJSAbiValue(e) };
          }
        };
      }
      return proxyImports({
        evalJs: wrapTry((code) => {
          return toJSAbiValue(Function(code)());
        }),
        isJs: (value) => {
          return true;
        },
        globalThis: () => {
          if (typeof globalThis !== "undefined") {
            return toJSAbiValue(globalThis);
          } else if (typeof global !== "undefined") {
            return toJSAbiValue(global);
          } else if (typeof window !== "undefined") {
            return toJSAbiValue(window);
          }
          throw new Error("unable to locate global object");
        },
        intToJsNumber: (value) => {
          return toJSAbiValue(value);
        },
        floatToJsNumber: (value) => {
          return toJSAbiValue(value);
        },
        stringToJsString: (value) => {
          return toJSAbiValue(value);
        },
        boolToJsBool: (value) => {
          return toJSAbiValue(value);
        },
        procToJsFunction: (rawRbAbiValue) => {
          const rbValue = this.rbValueOfPointer(rawRbAbiValue);
          return toJSAbiValue((...args) => {
            return rbValue.call("call", ...args.map((arg) => this.wrap(arg))).toJS();
          });
        },
        rbObjectToJsRbValue: (rawRbAbiValue) => {
          return toJSAbiValue(this.rbValueOfPointer(rawRbAbiValue));
        },
        jsValueToString: (value) => {
          value = fromJSAbiValue(value);
          return String(value);
        },
        jsValueToInteger(value) {
          value = fromJSAbiValue(value);
          if (typeof value === "number") {
            return { tag: "as-float", val: value };
          } else if (typeof value === "bigint") {
            return { tag: "bignum", val: BigInt(value).toString(10) + "\0" };
          } else if (typeof value === "string") {
            return { tag: "bignum", val: value + "\0" };
          } else if (typeof value === "undefined") {
            return { tag: "as-float", val: 0 };
          } else {
            return { tag: "as-float", val: Number(value) };
          }
        },
        exportJsValueToHost: (value) => {
          this.transport.takeJsValue(fromJSAbiValue(value));
        },
        importJsValueFromHost: () => {
          return toJSAbiValue(this.transport.consumeJsValue());
        },
        instanceOf: (value, klass) => {
          klass = fromJSAbiValue(klass);
          if (typeof klass === "function") {
            return fromJSAbiValue(value) instanceof klass;
          } else {
            return false;
          }
        },
        jsValueTypeof(value) {
          return typeof fromJSAbiValue(value);
        },
        jsValueEqual(lhs, rhs) {
          return fromJSAbiValue(lhs) == fromJSAbiValue(rhs);
        },
        jsValueStrictlyEqual(lhs, rhs) {
          return fromJSAbiValue(lhs) === fromJSAbiValue(rhs);
        },
        reflectApply: wrapTry((target, thisArgument, args) => {
          const jsArgs = args.map((arg) => fromJSAbiValue(arg));
          return toJSAbiValue(Reflect.apply(fromJSAbiValue(target), fromJSAbiValue(thisArgument), jsArgs));
        }),
        reflectConstruct: function(target, args) {
          throw new Error("Function not implemented.");
        },
        reflectDeleteProperty: function(target, propertyKey) {
          throw new Error("Function not implemented.");
        },
        reflectGet: wrapTry((target, propertyKey) => {
          return toJSAbiValue(fromJSAbiValue(target)[propertyKey]);
        }),
        reflectGetOwnPropertyDescriptor: function(target, propertyKey) {
          throw new Error("Function not implemented.");
        },
        reflectGetPrototypeOf: function(target) {
          throw new Error("Function not implemented.");
        },
        reflectHas: function(target, propertyKey) {
          throw new Error("Function not implemented.");
        },
        reflectIsExtensible: function(target) {
          throw new Error("Function not implemented.");
        },
        reflectOwnKeys: function(target) {
          throw new Error("Function not implemented.");
        },
        reflectPreventExtensions: function(target) {
          throw new Error("Function not implemented.");
        },
        reflectSet: wrapTry((target, propertyKey, value) => {
          return toJSAbiValue(Reflect.set(fromJSAbiValue(target), propertyKey, fromJSAbiValue(value)));
        }),
        reflectSetPrototypeOf: function(target, prototype) {
          throw new Error("Function not implemented.");
        }
      });
    }
    /**
     * Print the Ruby version to stdout
     */
    printVersion() {
      this.guest.rubyShowVersion();
    }
    /**
     * Runs a string of Ruby code from JavaScript
     * @param code The Ruby code to run
     * @returns the result of the last expression
     * @category Essentials
     *
     * @example
     * vm.eval("puts 'hello world'");
     * const result = vm.eval("1 + 2");
     * console.log(result.toString()); // 3
     *
     */
    eval(code) {
      return evalRbCode(this, this.privateObject(), code);
    }
    /**
     * Runs a string of Ruby code with top-level `JS::Object#await`
     * Returns a promise that resolves when execution completes.
     * @param code The Ruby code to run
     * @returns a promise that resolves to the result of the last expression
     * @category Essentials
     *
     * @example
     * const text = await vm.evalAsync(`
     *   require 'js'
     *   response = JS.global.fetch('https://example.com').await
     *   response.text.await
     * `);
     * console.log(text.toString()); // <html>...</html>
     */
    evalAsync(code) {
      const JS = this.eval("require 'js'; JS");
      return newRbPromise(this, this.privateObject(), (future) => {
        JS.call("__eval_async_rb", this.wrap(code), future);
      });
    }
    /**
     * Wrap a JavaScript value into a Ruby JS::Object
     * @param value The value to convert to RbValue
     * @returns the RbValue object representing the given JS value
     *
     * @example
     * const hash = vm.eval(`Hash.new`)
     * hash.call("store", vm.eval(`"key1"`), vm.wrap(new Object()));
     */
    wrap(value) {
      return this.transport.importJsValue(value, this);
    }
    /** @private */
    privateObject() {
      return {
        transport: this.transport,
        exceptionFormatter: this.exceptionFormatter
      };
    }
    /** @private */
    rbValueOfPointer(pointer) {
      const abiValue = new RbAbiValue(pointer, this.guest);
      return new RbValue(abiValue, this, this.privateObject());
    }
  };
  var JsValueTransport = class {
    constructor() {
      this._takenJsValue = null;
    }
    takeJsValue(value) {
      this._takenJsValue = value;
    }
    consumeJsValue() {
      return this._takenJsValue;
    }
    exportJsValue(value) {
      value.call("__export_to_js");
      return this._takenJsValue;
    }
    importJsValue(value, vm2) {
      this._takenJsValue = value;
      return vm2.eval('require "js"; JS::Object').call("__import_from_js");
    }
  };
  var RbValue = class _RbValue {
    /**
     * @hideconstructor
     */
    constructor(inner, vm2, privateObject) {
      this.inner = inner;
      this.vm = vm2;
      this.privateObject = privateObject;
    }
    /**
     * Call a given method with given arguments
     *
     * @param callee name of the Ruby method to call
     * @param args arguments to pass to the method. Must be an array of RbValue
     * @returns The result of the method call as a new RbValue.
     *
     * @example
     * const ary = vm.eval("[1, 2, 3]");
     * ary.call("push", 4);
     * console.log(ary.call("sample").toString());
     */
    call(callee, ...args) {
      const innerArgs = args.map((arg) => arg.inner);
      return new _RbValue(callRbMethod(this.vm, this.privateObject, this.inner, callee, innerArgs), this.vm, this.privateObject);
    }
    /**
     * Call a given method that may call `JS::Object#await` with given arguments
     *
     * @param callee name of the Ruby method to call
     * @param args arguments to pass to the method. Must be an array of RbValue
     * @returns A Promise that resolves to the result of the method call as a new RbValue.
     *
     * @example
     * const client = vm.eval(`
     *   require 'js'
     *   class HttpClient
     *     def get(url)
     *       JS.global.fetch(url).await
     *     end
     *   end
     *   HttpClient.new
     * `);
     * const response = await client.callAsync("get", vm.eval(`"https://example.com"`));
     */
    callAsync(callee, ...args) {
      const JS = this.vm.eval("require 'js'; JS");
      return newRbPromise(this.vm, this.privateObject, (future) => {
        JS.call("__call_async_method", this, this.vm.wrap(callee), future, ...args);
      });
    }
    /**
     * @see {@link https://developer.mozilla.org/ja/docs/Web/JavaScript/Reference/Global_Objects/Symbol/toPrimitive}
     * @param hint Preferred type of the result primitive value. `"number"`, `"string"`, or `"default"`.
     */
    [Symbol.toPrimitive](hint) {
      if (hint === "string" || hint === "default") {
        return this.toString();
      } else if (hint === "number") {
        return null;
      }
      return null;
    }
    /**
     * Returns a string representation of the value by calling `to_s`
     */
    toString() {
      const rbString = callRbMethod(this.vm, this.privateObject, this.inner, "to_s", []);
      return this.vm.guest.rstringPtr(rbString);
    }
    /**
     * Returns a JavaScript object representation of the value
     * by calling `to_js`.
     *
     * Returns null if the value is not convertible to a JavaScript object.
     */
    toJS() {
      const JS = this.vm.eval("JS");
      const jsValue = JS.call("try_convert", this);
      if (jsValue.call("nil?").toString() === "true") {
        return null;
      }
      return this.privateObject.transport.exportJsValue(jsValue);
    }
  };
  var ruby_tag_type;
  (function(ruby_tag_type2) {
    ruby_tag_type2[ruby_tag_type2["None"] = 0] = "None";
    ruby_tag_type2[ruby_tag_type2["Return"] = 1] = "Return";
    ruby_tag_type2[ruby_tag_type2["Break"] = 2] = "Break";
    ruby_tag_type2[ruby_tag_type2["Next"] = 3] = "Next";
    ruby_tag_type2[ruby_tag_type2["Retry"] = 4] = "Retry";
    ruby_tag_type2[ruby_tag_type2["Redo"] = 5] = "Redo";
    ruby_tag_type2[ruby_tag_type2["Raise"] = 6] = "Raise";
    ruby_tag_type2[ruby_tag_type2["Throw"] = 7] = "Throw";
    ruby_tag_type2[ruby_tag_type2["Fatal"] = 8] = "Fatal";
    ruby_tag_type2[ruby_tag_type2["Mask"] = 15] = "Mask";
  })(ruby_tag_type || (ruby_tag_type = {}));
  var RbExceptionFormatter = class {
    constructor() {
      this.literalsCache = null;
      this.isFormmatting = false;
    }
    format(error, vm2, privateObject) {
      class RbExceptionFormatterError extends Error {
      }
      if (this.isFormmatting) {
        throw new RbExceptionFormatterError("Unexpected exception occurred during formatting exception message");
      }
      this.isFormmatting = true;
      try {
        return this._format(error, vm2, privateObject);
      } finally {
        this.isFormmatting = false;
      }
    }
    _format(error, vm2, privateObject) {
      const [zeroLiteral, oneLiteral, newLineLiteral] = (() => {
        if (this.literalsCache == null) {
          const zeroOneNewLine = [
            evalRbCode(vm2, privateObject, "0"),
            evalRbCode(vm2, privateObject, "1"),
            evalRbCode(vm2, privateObject, `"
"`)
          ];
          this.literalsCache = zeroOneNewLine;
          return zeroOneNewLine;
        } else {
          return this.literalsCache;
        }
      })();
      let className;
      let backtrace;
      let message;
      try {
        className = error.call("class").toString();
      } catch (e) {
        className = "unknown";
      }
      try {
        message = error.call("message").toString();
      } catch (e) {
        message = "unknown";
      }
      try {
        backtrace = error.call("backtrace");
      } catch (e) {
        return this.formatString(className, message);
      }
      if (backtrace.call("nil?").toString() === "true") {
        return this.formatString(className, message);
      }
      try {
        const firstLine = backtrace.call("at", zeroLiteral);
        const restLines = backtrace.call("drop", oneLiteral).call("join", newLineLiteral);
        return this.formatString(className, message, [
          firstLine.toString(),
          restLines.toString()
        ]);
      } catch (e) {
        return this.formatString(className, message);
      }
    }
    formatString(klass, message, backtrace) {
      if (backtrace) {
        return `${backtrace[0]}: ${message} (${klass})
${backtrace[1]}`;
      } else {
        return `${klass}: ${message}`;
      }
    }
  };
  var checkStatusTag = (rawTag, vm2, privateObject) => {
    switch (rawTag & ruby_tag_type.Mask) {
      case ruby_tag_type.None:
        break;
      case ruby_tag_type.Return:
        throw new RbError("unexpected return");
      case ruby_tag_type.Next:
        throw new RbError("unexpected next");
      case ruby_tag_type.Break:
        throw new RbError("unexpected break");
      case ruby_tag_type.Redo:
        throw new RbError("unexpected redo");
      case ruby_tag_type.Retry:
        throw new RbError("retry outside of rescue clause");
      case ruby_tag_type.Throw:
        throw new RbError("unexpected throw");
      case ruby_tag_type.Raise:
      case ruby_tag_type.Fatal:
        const error = new RbValue(vm2.guest.rbErrinfo(), vm2, privateObject);
        if (error.call("nil?").toString() === "true") {
          throw new RbError("no exception object");
        }
        vm2.guest.rbClearErrinfo();
        throw new RbError(privateObject.exceptionFormatter.format(error, vm2, privateObject));
      default:
        throw new RbError(`unknown error tag: ${rawTag}`);
    }
  };
  function wrapRbOperation(vm2, body) {
    try {
      return body();
    } catch (e) {
      if (e instanceof RbError) {
        throw e;
      }
      try {
        vm2.guest.rbVmBugreport();
      } catch (e2) {
        console.error("Tried to report internal Ruby VM state but failed: ", e2);
      }
      if (e instanceof WebAssembly.RuntimeError && e.message === "unreachable") {
        const error = new RbError(`Something went wrong in Ruby VM: ${e}`);
        error.stack = e.stack;
        throw error;
      } else {
        throw e;
      }
    }
  }
  var callRbMethod = (vm2, privateObject, recv, callee, args) => {
    const mid = vm2.guest.rbIntern(callee + "\0");
    return wrapRbOperation(vm2, () => {
      const [value, status] = vm2.guest.rbFuncallvProtect(recv, mid, args);
      checkStatusTag(status, vm2, privateObject);
      return value;
    });
  };
  var evalRbCode = (vm2, privateObject, code) => {
    return wrapRbOperation(vm2, () => {
      const [value, status] = vm2.guest.rbEvalStringProtect(code + "\0");
      checkStatusTag(status, vm2, privateObject);
      return new RbValue(value, vm2, privateObject);
    });
  };
  function newRbPromise(vm2, privateObject, body) {
    return new Promise((resolve, reject) => {
      const future = vm2.wrap({
        resolve,
        reject: (error) => {
          const rbError = new RbError(privateObject.exceptionFormatter.format(error, vm2, privateObject));
          reject(rbError);
        }
      });
      body(future);
    });
  }
  var RbError = class extends Error {
    /**
     * @hideconstructor
     */
    constructor(message) {
      super(message);
    }
  };
  var RbFatalError = class extends RbError {
    /**
     * @hideconstructor
     */
    constructor(message) {
      super("Ruby Fatal Error: " + message);
    }
  };

  // node_modules/@ruby/wasm-wasi/dist/esm/browser.js
  var DefaultRubyVM = async (rubyModule, options = {}) => {
    var _a, _b;
    const args = [];
    const env = Object.entries((_a = options.env) !== null && _a !== void 0 ? _a : {}).map(([k, v]) => `${k}=${v}`);
    const fds = [
      new OpenFile(new File([])),
      new OpenFile(new File([])),
      new OpenFile(new File([])),
      new PreopenDirectory("/", /* @__PURE__ */ new Map())
    ];
    const wasi = new WASI(args, env, fds, { debug: false });
    const printer = ((_b = options.consolePrint) !== null && _b !== void 0 ? _b : true) ? consolePrinter() : void 0;
    const { vm: vm2, instance } = await RubyVM.instantiateModule({
      module: rubyModule,
      wasip1: wasi,
      addToImports: (imports) => {
        printer === null || printer === void 0 ? void 0 : printer.addToImports(imports);
      },
      setMemory: (memory) => {
        printer === null || printer === void 0 ? void 0 : printer.setMemory(memory);
      }
    });
    return {
      vm: vm2,
      wasi,
      instance
    };
  };

  // assets/execution-worker.js
  var PROTOCOL = "orion-exec/1";
  var MAX_SOURCE = 8e3;
  var MAX_STDIN = 4e3;
  var MAX_OUTPUT = 12e3;
  var state = "NEW";
  var activeId = "";
  var purpose = "";
  var vm = null;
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
      `  args.each { |x| s=x.nil? ? '' : x.to_s; write(s.end_with?("\\n") ? s : s+"\\n") }`,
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
      ' __orion_stderr__.puts "#{e.class}: #{e.message}"',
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
    if (!(module instanceof WebAssembly.Module) || message.purpose !== "smoke" && message.purpose !== "execution") {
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
    if (state !== "READY" || purpose !== "execution" || message.requestId !== activeId) {
      return fault(message.requestId, "RUN_NOT_READY");
    }
    if (typeof message.source !== "string" || message.source.length > MAX_SOURCE || typeof message.stdin !== "string" || message.stdin.length > MAX_STDIN) {
      return fault(activeId, "INVALID_EXECUTION_INPUT");
    }
    state = "RUNNING";
    const begin = performance.now();
    send("STARTED", activeId);
    try {
      const rubyResult = vm.eval(buildRubyProgram(message.source, message.stdin));
      const output = JSON.parse(rubyResult.toString());
      const stdout = String(output.stdout || "").slice(0, MAX_OUTPUT);
      const stderr = String(output.stderr || "").slice(0, MAX_OUTPUT);
      state = "DONE";
      send("RESULT", activeId, {
        status: stderr ? "ruby_error" : "ok",
        stdout,
        stderr,
        truncated: output.truncated === true,
        durationMs: Math.round(performance.now() - begin)
      });
    } catch (error) {
      state = "DONE";
      fault(activeId, "EVALUATION_FAILED", error?.message || error);
    }
  }
  self.onmessage = ({ data }) => {
    if (!data || typeof data !== "object" || data.protocol !== PROTOCOL || typeof data.requestId !== "string" || data.requestId.length > 128 || data.requestId.length === 0) return;
    if (data.type === "INIT") {
      void init(data);
      return;
    }
    if (data.type === "RUN") {
      run(data);
    }
  };
})();
