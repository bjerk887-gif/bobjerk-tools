// Serpent password cipher tool (open tool, no access gate)
(function () {
  var SBOX = [
    [3,8,15,1,10,6,5,11,14,13,4,2,7,0,9,12],
    [15,12,2,7,9,0,5,10,1,11,14,8,6,13,3,4],
    [8,6,7,9,3,12,10,15,13,1,14,4,0,11,5,2],
    [0,15,11,8,12,9,6,3,13,1,2,4,10,7,5,14],
    [1,15,8,3,12,10,6,7,4,0,11,13,14,2,5,9],
    [15,5,2,11,4,10,9,12,0,3,14,8,13,6,7,1],
    [7,2,12,5,8,4,6,11,14,9,1,15,13,3,10,0],
    [1,13,14,3,2,8,11,6,15,12,0,5,9,4,7,10]
  ];
  var INV = SBOX.map(function (s) { var t = new Array(16); s.forEach(function (v, i) { t[v] = i; }); return t; });
  function rotl(x, n) { return ((x << n) | (x >>> (32 - n))) >>> 0; }
  function rotr(x, n) { return ((x >>> n) | (x << (32 - n))) >>> 0; }
  function applyS(x, idx, inv) {
    var T = inv ? INV[idx] : SBOX[idx], y = [0, 0, 0, 0];
    for (var k = 0; k < 32; k++) {
      var n = ((x[0] >>> k) & 1) | (((x[1] >>> k) & 1) << 1) | (((x[2] >>> k) & 1) << 2) | (((x[3] >>> k) & 1) << 3);
      var o = T[n];
      y[0] |= (o & 1) << k; y[1] |= ((o >> 1) & 1) << k; y[2] |= ((o >> 2) & 1) << k; y[3] |= ((o >> 3) & 1) << k;
    }
    return y.map(function (v) { return v >>> 0; });
  }
  function LT(x) {
    var x0 = rotl(x[0], 13), x1 = x[1], x2 = rotl(x[2], 3), x3 = x[3];
    x1 = (x1 ^ x0 ^ x2) >>> 0; x3 = (x3 ^ x2 ^ (x0 << 3)) >>> 0;
    x1 = rotl(x1, 1); x3 = rotl(x3, 7);
    x0 = (x0 ^ x1 ^ x3) >>> 0; x2 = (x2 ^ x3 ^ (x1 << 7)) >>> 0;
    x0 = rotl(x0, 5); x2 = rotl(x2, 22);
    return [x0, x1, x2, x3];
  }
  function invLT(x) {
    var x0 = x[0], x1 = x[1], x2 = rotr(x[2], 22), x3 = x[3];
    x0 = rotr(x0, 5);
    x2 = (x2 ^ x3 ^ (x1 << 7)) >>> 0; x0 = (x0 ^ x1 ^ x3) >>> 0;
    x3 = rotr(x3, 7); x1 = rotr(x1, 1);
    x3 = (x3 ^ x2 ^ (x0 << 3)) >>> 0; x1 = (x1 ^ x0 ^ x2) >>> 0;
    x2 = rotr(x2, 3); x0 = rotr(x0, 13);
    return [x0, x1, x2, x3];
  }
  function subkeys(keyBytes) {
    var x = new Array(140);
    for (var i = 0; i < 8; i++) x[i] = (keyBytes[4*i] | (keyBytes[4*i+1] << 8) | (keyBytes[4*i+2] << 16) | (keyBytes[4*i+3] << 24)) >>> 0;
    for (var j = 8; j < 140; j++) x[j] = rotl((x[j-8] ^ x[j-5] ^ x[j-3] ^ x[j-1] ^ 0x9E3779B9 ^ (j - 8)) >>> 0, 11);
    var sk = [];
    for (var i2 = 0; i2 < 33; i2++) {
      var p = 35 - i2;
      sk.push(applyS(x.slice(4*i2, 4*i2 + 4), p % 8, false));
    }
    return sk;
  }
  function xorK(s, k) { return s.map(function (v, i) { return (v ^ k[i]) >>> 0; }); }
  function encBlock(bytes, off, sk) {
    var s = [];
    for (var i = 0; i < 4; i++) s.push((bytes[off+4*i] | (bytes[off+4*i+1] << 8) | (bytes[off+4*i+2] << 16) | (bytes[off+4*i+3] << 24)) >>> 0);
    s = xorK(s, sk[0]);
    for (var r = 0; r < 31; r++) { s = applyS(s, r % 8, false); s = LT(s); s = xorK(s, sk[r + 1]); }
    s = applyS(s, 31 % 8, false); s = xorK(s, sk[32]);
    for (var i2 = 0; i2 < 4; i2++) { bytes[off+4*i2] = s[i2] & 255; bytes[off+4*i2+1] = (s[i2] >> 8) & 255; bytes[off+4*i2+2] = (s[i2] >> 16) & 255; bytes[off+4*i2+3] = (s[i2] >> 24) & 255; }
  }
  function decBlock(bytes, off, sk) {
    var s = [];
    for (var i = 0; i < 4; i++) s.push((bytes[off+4*i] | (bytes[off+4*i+1] << 8) | (bytes[off+4*i+2] << 16) | (bytes[off+4*i+3] << 24)) >>> 0);
    s = xorK(s, sk[32]); s = applyS(s, 31 % 8, true);
    for (var r = 30; r >= 0; r--) { s = xorK(s, sk[r + 1]); s = invLT(s); s = applyS(s, r % 8, true); }
    s = xorK(s, sk[0]);
    for (var i2 = 0; i2 < 4; i2++) { bytes[off+4*i2] = s[i2] & 255; bytes[off+4*i2+1] = (s[i2] >> 8) & 255; bytes[off+4*i2+2] = (s[i2] >> 16) & 255; bytes[off+4*i2+3] = (s[i2] >> 24) & 255; }
  }
  function b64enc(bytes) { var s = ''; for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return btoa(s); }
  function b64dec(str) { var bin = atob(str.replace(/\s+/g, '')); var out = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; }
  function keyFromPassword(pw) {
    var data = new TextEncoder().encode(pw);
    if (window.crypto && crypto.subtle) {
      return crypto.subtle.digest('SHA-256', data).then(function (buf) { return new Uint8Array(buf); });
    }
    var out = new Uint8Array(32), h = 2166136261;
    for (var r = 0; r < 32; r++) { for (var i = 0; i < data.length; i++) { h ^= data[i] + r; h = Math.imul(h, 16777619); } out[r] = (h >>> (r % 24)) & 255; }
    return Promise.resolve(out);
  }
  var sec = document.createElement('section');
  sec.innerHTML =
    '<h2>Serpent Password Cipher</h2>' +
    '<p>Encrypt or decrypt text with the Serpent block cipher (32 rounds, 128-bit blocks). Your password is hashed with SHA-256 to make the 256-bit key; encryption uses CBC mode with a random IV, prepended to the output. Everything runs locally in your browser - nothing is sent anywhere. This tool is open to everyone, with no access password gate.</p>' +
    '<label>Password<br><input id="serpentPass" type="password" autocomplete="off" style="width:100%;box-sizing:border-box"></label><br><br>' +
    '<label>Text<br><textarea id="serpentText" rows="4" style="width:100%;box-sizing:border-box"></textarea></label><br><br>' +
    '<button id="serpentEnc" type="button">Encrypt</button> <button id="serpentDec" type="button">Decrypt</button> ' +
    '<button id="serpentUse" type="button">Use result as text</button> <button id="serpentCopy" type="button">Copy result</button> ' +
    '<button id="serpentClear" type="button">Clear</button><br><br>' +
    '<label>Result<br><textarea id="serpentOut" rows="4" readonly style="width:100%;box-sizing:border-box"></textarea></label>' +
    '<p id="serpentMsg" aria-live="polite"></p>';
  document.body.appendChild(sec);
  var $ = function (id) { return document.getElementById(id); };
  function msg(t) { $('serpentMsg').textContent = t; }
  $('serpentEnc').addEventListener('click', function () {
    var pw = $('serpentPass').value;
    if (!pw) { msg('Enter a password first.'); return; }
    keyFromPassword(pw).then(function (key) {
      var sk = subkeys(key);
      var plain = new TextEncoder().encode($('serpentText').value);
      var pad = 16 - (plain.length % 16), data = new Uint8Array(plain.length + pad + 16);
      data.set(plain, 16);
      for (var i = 0; i < pad; i++) data[16 + plain.length + i] = pad;
      window.crypto.getRandomValues(data.subarray(0, 16));
      var prev = data.slice(0, 16);
      for (var off = 16; off < data.length; off += 16) {
        for (var j = 0; j < 16; j++) data[off + j] ^= prev[j];
        encBlock(data, off, sk);
        prev = data.slice(off, off + 16);
      }
      $('serpentOut').value = b64enc(data);
      msg('Encrypted.');
    });
  });
  $('serpentDec').addEventListener('click', function () {
    var pw = $('serpentPass').value;
    if (!pw) { msg('Enter a password first.'); return; }
    var data;
    try { data = b64dec($('serpentText').value); } catch (e) { msg('That is not valid Base64 ciphertext.'); return; }
    if (data.length < 32 || data.length % 16 !== 0) { msg('Ciphertext is too short or corrupted.'); return; }
    keyFromPassword(pw).then(function (key) {
      var sk = subkeys(key);
      var out = data.slice();
      var prev = data.slice(0, 16);
      for (var off = 16; off < out.length; off += 16) {
        var saved = out.slice(off, off + 16);
        decBlock(out, off, sk);
        for (var j = 0; j < 16; j++) out[off + j] ^= prev[j];
        prev = saved;
      }
      var pad = out[out.length - 1];
      if (pad < 1 || pad > 16) { msg('Decryption failed - wrong password or corrupted ciphertext.'); return; }
      for (var i = 0; i < pad; i++) if (out[out.length - 1 - i] !== pad) { msg('Decryption failed - wrong password or corrupted ciphertext.'); return; }
      $('serpentOut').value = new TextDecoder().decode(out.subarray(16, out.length - pad));
      msg('Decrypted.');
    });
  });
  $('serpentUse').addEventListener('click', function () { $('serpentText').value = $('serpentOut').value; });
  $('serpentCopy').addEventListener('click', function () { $('serpentOut').select(); if (navigator.clipboard) navigator.clipboard.writeText($('serpentOut').value); msg('Result copied.'); });
  $('serpentClear').addEventListener('click', function () { $('serpentText').value = ''; $('serpentOut').value = ''; $('serpentPass').value = ''; msg(''); });
})();
