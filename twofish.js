// Twofish password cipher tool for bobjerk-tools.
// Uses the Twofish block cipher (ECB/CBC JavaScript implementation by
// wouldgo, MIT licensed, loaded from CDN with a raw-GitHub fallback).
// A 256-bit key is derived from the password with SHA-256. Encryption is
// CBC mode with PKCS7 padding and a random 16-byte IV prepended to the
// ciphertext, which is then Base64 encoded. Everything runs locally in
// the browser; nothing is uploaded.
(function () {
  'use strict';
  var LIB_URLS = [
    'https://cdn.jsdelivr.net/gh/wouldgo/twofish@master/dist/twofish.min.js',
    'https://raw.githubusercontent.com/wouldgo/twofish/master/src/twofish.js'
  ];
  var libReady = false;
  var libPromise = null;
  function loadLib(index) {
    if (typeof window.twofish === 'function') { libReady = true; return Promise.resolve(); }
    if (index >= LIB_URLS.length) { return Promise.reject(new Error('Twofish library failed to load.')); }
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = LIB_URLS[index];
      s.onload = function () {
        if (typeof window.twofish === 'function') { libReady = true; resolve(); }
        else { loadLib(index + 1).then(resolve, reject); }
      };
      s.onerror = function () { loadLib(index + 1).then(resolve, reject); };
      document.head.appendChild(s);
    });
  }
  function ensureLib() {
    if (!libPromise) { libPromise = loadLib(0); }
    return libPromise;
  }
  function keyFromPassword(pw) {
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(pw)).then(function (buf) {
      return Array.from(new Uint8Array(buf));
    });
  }
  function pad(bytes) {
    var n = 16 - (bytes.length % 16);
    var out = new Uint8Array(bytes.length + n);
    out.set(bytes);
    for (var i = bytes.length; i < out.length; i++) { out[i] = n; }
    return out;
  }
  function unpad(bytes) {
    if (!bytes.length) { throw new Error('Bad padding.'); }
    var n = bytes[bytes.length - 1];
    if (n < 1 || n > 16) { throw new Error('Bad padding: wrong password?'); }
    for (var i = bytes.length - n; i < bytes.length; i++) {
      if (bytes[i] !== n) { throw new Error('Bad padding: wrong password?'); }
    }
    return bytes.slice(0, bytes.length - n);
  }
  function b64encode(bytes) {
    var s = '';
    bytes.forEach(function (b) { s += String.fromCharCode(b); });
    return btoa(s);
  }
  function b64decode(text) {
    var s = atob(text.trim());
    var out = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) { out[i] = s.charCodeAt(i); }
    return out;
  }
  var sec = document.createElement('section');
  sec.innerHTML =
    '<h2>Twofish Password Cipher</h2>' +
    '<p>Type or paste text, then choose Encrypt or Decrypt. The 256-bit key is derived from the password with SHA-256. Encryption uses CBC mode with a random IV prepended to the ciphertext, output as Base64. It runs entirely in your browser \u2014 nothing is uploaded.</p>' +
    '<label>Password: <input type="password" id="twofishPass" autocomplete="current-password"></label><br><br>' +
    '<label>Plaintext: <textarea id="twofishPlain" placeholder="Type text to encrypt..."></textarea></label><br>' +
    '<button type="button" id="twofishEncrypt">Encrypt with Twofish</button> <button type="button" id="twofishDecrypt">Decrypt with Twofish</button><br><br>' +
    '<label>Ciphertext (Base64): <textarea id="twofishCipher" placeholder="Twofish ciphertext appears here..."></textarea></label>' +
    '<p id="twofishStatus" class="count">Loading Twofish library\u2026</p>';
  document.body.appendChild(sec);
  var passEl = sec.querySelector('#twofishPass');
  var plainEl = sec.querySelector('#twofishPlain');
  var cipherEl = sec.querySelector('#twofishCipher');
  var statusEl = sec.querySelector('#twofishStatus');
  function setStatus(msg) { statusEl.textContent = msg; }
  ensureLib().then(function () {
    setStatus('Twofish ready.');
  }).catch(function (e) {
    setStatus('Error: ' + e.message);
  });
  sec.querySelector('#twofishEncrypt').addEventListener('click', function () {
    var pw = passEl.value;
    var text = plainEl.value;
    if (!pw) { setStatus('Error: enter a password first.'); return; }
    if (!text) { setStatus('Error: enter plaintext first.'); return; }
    ensureLib().then(function () { return keyFromPassword(pw); }).then(function (key) {
      var iv = Array.from(crypto.getRandomValues(new Uint8Array(16)));
      var data = pad(new TextEncoder().encode(text));
      var cipher = Array.from(window.twofish(iv).encryptCBC(key, Array.from(data)));
      cipherEl.value = b64encode(new Uint8Array(iv.concat(cipher)));
      setStatus('Encrypted with Twofish (CBC, random IV prepended).');
    }).catch(function (e) { setStatus('Error: ' + e.message); });
  });
  sec.querySelector('#twofishDecrypt').addEventListener('click', function () {
    var pw = passEl.value;
    var text = cipherEl.value.trim();
    if (!pw) { setStatus('Error: enter a password first.'); return; }
    if (!text) { setStatus('Error: paste ciphertext first.'); return; }
    ensureLib().then(function () { return keyFromPassword(pw); }).then(function (key) {
      var all = b64decode(text);
      if (all.length <= 16 || all.length % 16 !== 0) { throw new Error('Ciphertext is too short or corrupted.'); }
      var iv = Array.from(all.slice(0, 16));
      var data = Array.from(all.slice(16));
      var plain = unpad(new Uint8Array(Array.from(window.twofish(iv).decryptCBC(key, data))));
      plainEl.value = new TextDecoder().decode(plain);
      setStatus('Decrypted with Twofish.');
    }).catch(function (e) { setStatus('Error: ' + e.message); });
  });
})();
