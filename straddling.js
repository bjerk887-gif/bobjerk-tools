(function () {
  var sec = document.createElement('section');
  sec.innerHTML =
    '<h2>Straddling Checkerboard cipher</h2>' +
    '<p>Encode or decode text with a straddling checkerboard. The most frequent letters are in the top row and use a single digit (0, 3-9; 1 and 2 are reserved as row prefixes). The next rows use two digits: prefix 1 or 2 plus the column 0-9. Example with the default board: HELLO encodes to 9011115. Runs entirely in your browser - nothing is uploaded.</p>' +
    '<p><label>Text<br><textarea id="straddleText" rows="3" style="width:100%">HELLO</textarea></label></p>' +
    '<p><label>Top row - 8 letters for digits 0, 3, 4, 5, 6, 7, 8, 9<br><input id="straddleTop" value="ETAOINSH" style="width:100%"></label></p>' +
    '<p><label>Row 1 (prefix 1) - 10 letters for 10-19<br><input id="straddleRow1" value="RLDCUMFPGW" style="width:100%"></label></p>' +
    '<p><label>Row 2 (prefix 2) - 10 letters for 20-29<br><input id="straddleRow2" value="YBVKXJQZ.," style="width:100%"></label></p>' +
    '<p><button id="straddleEncode">Encode</button> <button id="straddleDecode">Decode</button> <button id="straddleCopy">Copy result</button> <button id="straddleClear">Clear</button> <button id="straddleUse">Use result as text</button></p>' +
    '<p><label>Result<br><textarea id="straddleResult" rows="3" style="width:100%" readonly></textarea></label></p>' +
    '<p id="straddleCount"></p>' +
    '<pre>Default board:\n  0 1 2 3 4 5 6 7 8 9\n  E . . T A O I N S H\n1 R L D C U M F P G W\n2 Y B V K X J Q Z . ,</pre>';
  document.body.appendChild(sec);
  var topDigits = [0, 3, 4, 5, 6, 7, 8, 9];
  function clean(s) { return (s || '').toUpperCase().replace(/\s+/g, ''); }
  function build() {
    var top = clean(document.getElementById('straddleTop').value);
    var row1 = clean(document.getElementById('straddleRow1').value);
    var row2 = clean(document.getElementById('straddleRow2').value);
    if (top.length !== 8) return { error: 'Top row must be exactly 8 letters.' };
    if (row1.length !== 10) return { error: 'Row 1 must be exactly 10 letters.' };
    if (row2.length !== 10) return { error: 'Row 2 must be exactly 10 letters.' };
    var enc = {}, dec = {}, all = top + row1 + row2;
    for (var i = 0; i < all.length; i++) {
      if (enc[all[i]]) return { error: 'Duplicate character in board: ' + all[i] };
    }
    var j;
    for (j = 0; j < top.length; j++) { enc[top[j]] = String(topDigits[j]); dec[String(topDigits[j])] = top[j]; }
    for (j = 0; j < row1.length; j++) { enc[row1[j]] = '1' + j; dec['1' + j] = row1[j]; }
    for (j = 0; j < row2.length; j++) { enc[row2[j]] = '2' + j; dec['2' + j] = row2[j]; }
    return { enc: enc, dec: dec };
  }
  function show(msg) { document.getElementById('straddleResult').value = msg; }
  function count(msg) { document.getElementById('straddleCount').textContent = msg; }
  document.getElementById('straddleEncode').addEventListener('click', function () {
    var b = build();
    if (b.error) { show('Error: ' + b.error); count(''); return; }
    var text = (document.getElementById('straddleText').value || '').toUpperCase();
    var out = '', skipped = 0;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (ch === ' ') { out += ' '; continue; }
      if (b.enc[ch]) out += b.enc[ch]; else skipped++;
    }
    show(out.trim());
    count('Encoded ' + text.replace(/\s/g, '').length + ' characters' + (skipped ? '; skipped ' + skipped + ' character(s) not on the board.' : '.'));
  });
  document.getElementById('straddleDecode').addEventListener('click', function () {
    var b = build();
    if (b.error) { show('Error: ' + b.error); count(''); return; }
    var digits = (document.getElementById('straddleText').value || '').replace(/[^0-9]/g, '');
    var out = '', i = 0;
    while (i < digits.length) {
      var code;
      if (digits[i] === '1' || digits[i] === '2') {
        if (i + 1 >= digits.length) { show('Error: incomplete two-digit code at end of input.'); count(''); return; }
        code = digits.substr(i, 2); i += 2;
      } else { code = digits[i]; i += 1; }
      if (!b.dec[code]) { show('Error: code ' + code + ' is not on the board (digits 1 and 2 alone are prefixes, not single codes).'); count(''); return; }
      out += b.dec[code];
    }
    show(out);
    count('Decoded ' + digits.length + ' digits to ' + out.length + ' characters.');
  });
  document.getElementById('straddleCopy').addEventListener('click', function () {
    var r = document.getElementById('straddleResult');
    r.select();
    if (navigator.clipboard) navigator.clipboard.writeText(r.value);
    count('Result copied.');
  });
  document.getElementById('straddleClear').addEventListener('click', function () {
    document.getElementById('straddleText').value = '';
    show(''); count('');
  });
  document.getElementById('straddleUse').addEventListener('click', function () {
    document.getElementById('straddleText').value = document.getElementById('straddleResult').value;
  });
})();
