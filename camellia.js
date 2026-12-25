(function () {
  if (window.__camelliaLoaded) return;
  window.__camelliaLoaded = true;
  // Camellia-256 (RFC 3713): SHA-256(password) as the 256-bit key, CBC mode,
  // PKCS7 padding, random IV prepended, Base64 output. Runs only locally.
  var M64 = (1n << 64n) - 1n;
  var M128 = (1n << 128n) - 1n;
  var S1 = [112,130,44,236,179,39,192,229,228,133,87,53,234,12,174,65,35,239,107,147,69,25,165,33,237,14,79,78,29,101,146,189,134,184,175,143,124,235,31,206,62,48,220,95,94,197,11,26,166,225,57,202,213,71,93,61,217,1,90,214,81,86,108,77,139,13,154,102,251,204,176,45,116,18,43,32,240,177,132,153,223,76,203,194,52,126,118,5,109,183,169,49,209,23,4,215,20,88,58,97,222,27,17,28,50,15,156,22,83,24,242,34,254,68,207,178,195,181,122,145,36,8,232,168,96,252,105,80,170,208,160,125,161,137,98,151,84,91,30,149,224,255,100,210,16,196,0,72,163,247,117,219,138,3,230,218,9,63,221,148,135,92,131,2,205,74,144,51,115,103,246,243,157,127,191,226,82,155,216,38,200,55,198,59,129,150,111,75,19,190,99,46,233,121,167,140,159,110,188,142,41,245,249,182,47,253,180,89,120,152,6,106,231,70,113,186,212,37,171,66,136,162,141,250,114,7,185,85,248,238,172,10,54,73,42,104,60,56,241,164,64,40,211,123,187,201,67,193,21,227,173,244,119,199,128,158];
  var S2 = new Uint8Array(256), S3 = new Uint8Array(256), S4 = new Uint8Array(256);
  for (var i = 0; i < 256; i++) {
    var s = S1[i];
    S2[i] = ((s << 1) | (s >>> 7)) & 255;
    S3[i] = ((s << 7) | (s >>> 1)) & 255;
    S4[i] = S1[((i << 1) | (i >>> 7)) & 255];
  }
  function rol128(v, n) {
    var nn = BigInt(n) % 128n;
    return ((v << nn) | (v >> (128n - nn))) & M128;
  }
  function fFunc(x, ke) {
    var v = (x ^ ke) & M64;
    var t1 = S1[Number((v >> 56n) & 255n)], t2 = S2[Number((v >> 48n) & 255n)];
    var t3 = S3[Number((v >> 40n) & 255n)], t4 = S4[Number((v >> 32n) & 255n)];
    var t5 = S2[Number((v >> 24n) & 255n)], t6 = S3[Number((v >> 16n) & 255n)];
    var t7 = S4[Number((v >> 8n) & 255n)], t8 = S1[Number(v & 255n)];
    var y1 = t1 ^ t3 ^ t4 ^ t6 ^ t7 ^ t8;
    var y2 = t1 ^ t2 ^ t4 ^ t5 ^ t7 ^ t8;
    var y3 = t1 ^ t2 ^ t3 ^ t5 ^ t6 ^ t8;
    var y4 = t2 ^ t3 ^ t4 ^ t5 ^ t6 ^ t7;
    var y5 = t1 ^ t2 ^ t6 ^ t7 ^ t8;
    var y6 = t2 ^ t3 ^ t5 ^ t7 ^ t8;
    var y7 = t3 ^ t4 ^ t5 ^ t6 ^ t8;
    var y8 = t1 ^ t4 ^ t5 ^ t6 ^ t7;
    return (BigInt(y1) << 56n) | (BigInt(y2) << 48n) | (BigInt(y3) << 40n) | (BigInt(y4) << 32n) | (BigInt(y5) << 24n) | (BigInt(y6) << 16n) | (BigInt(y7) << 8n) | BigInt(y8);
  }
  function rol32(v) { return ((v << 1n) | (v >> 31n)) & 4294967295n; }
  function flFunc(x, ke) {
    var x1 = (x >> 32n) & 4294967295n, x2 = x & 4294967295n;
    var k1 = (ke >> 32n) & 4294967295n, k2 = ke & 4294967295n;
    var n2 = (x2 ^ rol32(x1 & k1)) & 4294967295n;
    var n1 = (x1 ^ (n2 | k2)) & 4294967295n;
    return (n1 << 32n) | n2;
  }
  function flInvFunc(y, ke) {
    var y1 = (y >> 32n) & 4294967295n, y2 = y & 4294967295n;
    var k1 = (ke >> 32n) & 4294967295n, k2 = ke & 4294967295n;
    var n1 = (y1 ^ (y2 | k2)) & 4294967295n;
    var n2 = (y2 ^ rol32(n1 & k1)) & 4294967295n;
    return (n1 << 32n) | n2;
  }
  var SIGMA = [0xA09E667F3BCC908Bn, 0xB67AE8584CAA73B2n, 0xC6EF372FE94F82BEn, 0x54FF53A5F1D36F1Cn, 0x10E527FADE682D1Dn, 0xB05688C2B3E6C1FDn];
  function keySchedule(keyHex) {
    var K = 0n;
    for (var j = 0; j < keyHex.length; j++) K = (K << 4n) | BigInt(parseInt(keyHex[j], 16));
    var KL = K >> 128n, KR = K & M128;
    var d1 = (KL ^ KR) >> 64n, d2 = (KL ^ KR) & M64;
    d2 = (d2 ^ fFunc(d1, SIGMA[0])) & M64;
    d1 = (d1 ^ fFunc(d2, SIGMA[1])) & M64;
    d1 = (d1 ^ (KL >> 64n)) & M64;
    d2 = (d2 ^ (KL & M64)) & M64;
    d2 = (d2 ^ fFunc(d1, SIGMA[2])) & M64;
    d1 = (d1 ^ fFunc(d2, SIGMA[3])) & M64;
    var KA = (d1 << 64n) | d2;
    var e1 = (KA ^ KR) >> 64n, e2 = (KA ^ KR) & M64;
    e2 = (e2 ^ fFunc(e1, SIGMA[4])) & M64;
    e1 = (e1 ^ fFunc(e2, SIGMA[5])) & M64;
    var KB = (e1 << 64n) | e2;
    var sk = { kw: [], k: [], ke: [] };
    function pair(arr, v, rot) { var r = rol128(v, rot); arr.push(r >> 64n, r & M64); }
    pair(sk.kw, KL, 0); pair(sk.k, KB, 0); pair(sk.k, KR, 15); pair(sk.k, KA, 15);
    pair(sk.ke, KR, 30); pair(sk.k, KB, 30); pair(sk.k, KL, 45); pair(sk.k, KA, 45);
    pair(sk.ke, KL, 60); pair(sk.k, KR, 60); pair(sk.k, KB, 60); pair(sk.k, KL, 77);
    pair(sk.ke, KA, 77); pair(sk.k, KR, 94); pair(sk.k, KA, 94); pair(sk.k, KL, 111);
    pair(sk.kw, KB, 111);
    return sk;
  }
  function bytesToBig(bytes) {
    var hex = "";
    for (var j = 0; j < bytes.length; j++) hex += bytes[j].toString(16).padStart(2, "0");
    return BigInt("0x" + hex);
  }
  function bigToBytes(v) {
    var hex = v.toString(16).padStart(32, "0");
    var out = new Uint8Array(16);
    for (var j = 0; j < 16; j++) out[j] = parseInt(hex.substr(j * 2, 2), 16);
    return out;
  }
  function cryptBlock(M, kw, k, ke, decrypt) {
    var d1 = (M >> 64n) & M64, d2 = M & M64;
    d1 ^= kw[0]; d2 ^= kw[1];
    var flAt = [7, 13, 19];
    for (var r = 1; r <= 24; r++) {
      var idx = flAt.indexOf(r);
      if (idx >= 0) {
        d1 = decrypt ? flFunc(d1, ke[idx * 2]) : flFunc(d1, ke[idx * 2]);
        d2 = decrypt ? flInvFunc(d2, ke[idx * 2 + 1]) : flInvFunc(d2, ke[idx * 2 + 1]);
      }
      d2 = (d2 ^ fFunc(d1, k[r - 1])) & M64;
      var tmp = d1; d1 = d2; d2 = tmp;
    }
    d2 ^= kw[2]; d1 ^= kw[3];
    return (d2 << 64n) | d1;
  }
  function encryptBlock(bytes, sk) { return bigToBytes(cryptBlock(bytesToBig(bytes), sk.kw, sk.k, sk.ke, false)); }
  function decryptBlock(bytes, sk) {
    var kwR = [sk.kw[2], sk.kw[3], sk.kw[0], sk.kw[1]];
    var kR = sk.k.slice().reverse(), keR = sk.ke.slice().reverse();
    return bigToBytes(cryptBlock(bytesToBig(bytes), kwR, kR, keR, true));
  }
  function xor16(a, b) { var o = new Uint8Array(16); for (var j = 0; j < 16; j++) o[j] = a[j] ^ b[j]; return o; }
  function pkcs7Pad(data) {
    var padLen = 16 - (data.length % 16);
    var out = new Uint8Array(data.length + padLen);
    out.set(data);
    for (var j = data.length; j < out.length; j++) out[j] = padLen;
    return out;
  }
  function pkcs7Unpad(data) {
    if (!data.length) throw new Error("bad padding");
    var padLen = data[data.length - 1];
    if (padLen < 1 || padLen > 16) throw new Error("bad padding");
    for (var j = data.length - padLen; j < data.length; j++) if (data[j] !== padLen) throw new Error("bad padding");
    return data.slice(0, data.length - padLen);
  }
  function bytesToB64(bytes) {
    var s = "";
    for (var j = 0; j < bytes.length; j += 8192) s += String.fromCharCode.apply(null, bytes.subarray(j, j + 8192));
    return btoa(s);
  }
  function b64ToBytes(str) {
    var bin = atob(str.replace(/\s/g, ""));
    var out = new Uint8Array(bin.length);
    for (var j = 0; j < bin.length; j++) out[j] = bin.charCodeAt(j);
    return out;
  }
  async function deriveKey(password) {
    var data = new TextEncoder().encode(password);
    var hash = await crypto.subtle.digest("SHA-256", data);
    var hex = "";
    var hb = new Uint8Array(hash);
    for (var j = 0; j < hb.length; j++) hex += hb[j].toString(16).padStart(2, "0");
    return keySchedule(hex);
  }
  async function encryptText(text, password) {
    var sk = await deriveKey(password);
    var iv = crypto.getRandomValues(new Uint8Array(16));
    var data = pkcs7Pad(new TextEncoder().encode(text));
    var out = new Uint8Array(16 + data.length);
    out.set(iv, 0);
    var prev = iv;
    for (var off = 0; off < data.length; off += 16) {
      var blk = encryptBlock(xor16(data.subarray(off, off + 16), prev), sk);
      out.set(blk, 16 + off);
      prev = blk;
    }
    return bytesToB64(out);
  }
  async function decryptText(b64, password) {
    var all = b64ToBytes(b64);
    if (all.length < 32 || all.length % 16 !== 0) throw new Error("not a Camellia ciphertext");
    var sk = await deriveKey(password);
    var prev = all.subarray(0, 16);
    var plain = new Uint8Array(all.length - 16);
    for (var off = 16; off < all.length; off += 16) {
      var blk = all.subarray(off, off + 16);
      plain.set(xor16(decryptBlock(blk, sk), prev), off - 16);
      prev = blk;
    }
    return new TextDecoder().decode(pkcs7Unpad(plain));
  }
  var sec = document.createElement("section");
  sec.id = "camellia-card";
  sec.className = "tool-card";
  sec.innerHTML = '<h2>Camellia 加密工具（密码）</h2>' +
    '<p class="tool-desc">Camellia-256 分组密码（RFC 3713）：密码经 SHA-256 派生 256 位密钥，CBC 模式 + PKCS7 填充，随机 IV 前置，Base64 输出。仅在本机浏览器运行，不上传。</p>' +
    '<label>明文 / 密文（Base64）<textarea id="cm-text" rows="4" placeholder="输入要加密的文本，或粘贴 Base64 密文解密"></textarea></label>' +
    '<label>密码<input id="cm-pass" type="password" placeholder="设置或输入密码"></label>' +
    '<div class="btn-row"><button id="cm-enc" type="button">加密</button><button id="cm-dec" type="button">解密</button><button id="cm-copy" type="button">复制结果</button></div>' +
    '<label>结果<textarea id="cm-out" rows="4" readonly placeholder="结果将显示在这里"></textarea></label>' +
    '<p id="cm-hint" class="hint" role="status"></p>';
  var foot = document.querySelector("footer");
  if (foot && foot.parentNode) foot.parentNode.insertBefore(sec, foot); else document.body.appendChild(sec);
  var txt = sec.querySelector("#cm-text"), pass = sec.querySelector("#cm-pass"), out = sec.querySelector("#cm-out"), hint = sec.querySelector("#cm-hint");
  sec.querySelector("#cm-enc").addEventListener("click", async function () {
    hint.textContent = "";
    if (!txt.value) { hint.textContent = "请输入要加密的文本。"; return; }
    if (!pass.value) { hint.textContent = "请输入密码。"; return; }
    try { out.value = await encryptText(txt.value, pass.value); }
    catch (e) { hint.textContent = "加密失败：" + e.message; }
  });
  sec.querySelector("#cm-dec").addEventListener("click", async function () {
    hint.textContent = "";
    if (!txt.value) { hint.textContent = "请粘贴要解密的 Base64 密文。"; return; }
    if (!pass.value) { hint.textContent = "请输入密码。"; return; }
    try { out.value = await decryptText(txt.value.trim(), pass.value); }
    catch (e) { hint.textContent = "解密失败：密码错误或密文无效。"; }
  });
  sec.querySelector("#cm-copy").addEventListener("click", async function () {
    if (!out.value) return;
    try { await navigator.clipboard.writeText(out.value); hint.textContent = "已复制结果。"; }
    catch (e) { out.select(); document.execCommand("copy"); hint.textContent = "已复制结果。"; }
  });
})();
