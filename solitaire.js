(function(){
var s=document.createElement('section');
s.innerHTML='<h2>Solitaire Cipher Tool</h2>'
+'<p>Pontifex stream cipher with a 54-card deck (52 cards + 2 jokers). Enter a keyword to key the deck, then encrypt or decrypt. No password gate - this tool is open to use. Test vector: key FOO, plaintext AAAAAAAAAAAAAAA gives ITHZUJiwGRFARMW in Schneier sample groups; unkeyed AAAAAAAAAA gives EXKYIZSGEH. Encrypt HELLO with keyword KEY, then decrypt the result with KEY to get HELLO back.</p>'
+'<label>Message <input id="solMsg" value="HELLO"></label> <label>Keyword <input id="solKey" value="KEY"></label> '
+'<button id="solEnc" type="button">Encrypt</button> <button id="solDec" type="button">Decrypt</button>'
+'<p>Output: <span id="solOut"></span></p>';
document.body.appendChild(s);
function val(c){return c>=53?53:c;}
function moveDown(d,card,n){for(var k=0;k<n;k++){var i=d.indexOf(card);d.splice(i,1);var j=i+1;if(j>d.length)j=1;d.splice(j,0,card);} }
function triple(d){var a=Math.min(d.indexOf(53),d.indexOf(54)),b=Math.max(d.indexOf(53),d.indexOf(54));var top=d.slice(0,a),mid=d.slice(a,b+1),bot=d.slice(b+1);return bot.concat(mid,top);}
function countCut(d){var n=val(d[d.length-1]);if(n>=53)return d;return d.slice(n,-1).concat(d.slice(0,n),[d[d.length-1]]);}
function cutN(d,n){return d.slice(n,-1).concat(d.slice(0,n),[d[d.length-1]]);}
function step(d){moveDown(d,53,1);moveDown(d,54,2);d=triple(d);d=countCut(d);return d;}
function outNum(d){var t=val(d[0]);var c=d[t];return c>=53?null:val(c)%26;}
function keystream(key,len){var d=[];for(var i=1;i<=54;i++)d.push(i);var kw=(key||'').toUpperCase().replace(/[^A-Z]/g,'');for(var i=0;i<kw.length;i++){d=step(d);d=cutN(d,kw.charCodeAt(i)-64);}var out=[];var guard=0;while(out.length<len&&guard++<10000){d=step(d);var v=outNum(d);if(v!==null)out.push(v);}return out;}
function run(dec){var m=document.getElementById('solMsg').value.toUpperCase().replace(/[^A-Z]/g,'');var k=document.getElementById('solKey').value;var ks=keystream(k,m.length);var r='';for(var i=0;i<m.length;i++){var p=m.charCodeAt(i)-65;var c=dec?((p-ks[i])%26+26)%26:(p+ks[i])%26;r+=String.fromCharCode(65+c);}document.getElementById('solOut').textContent=r;}
document.getElementById('solEnc').onclick=function(){run(false);};
document.getElementById('solDec').onclick=function(){run(true);};
})();
