(function(){
var sec=document.createElement('section');
sec.innerHTML='<h2>D\u2019Agapeyeff cipher</h2><p>Encode or decode text with the D\u2019Agapeyeff cipher (1939), the unsolved challenge cipher from Alexander D\u2019Agapeyeff\u2019s Codes and Ciphers. It works as a 5x5 Polybius square with I/J combined: each letter becomes a row-column digit pair (1-5). Runs entirely in your browser - nothing is uploaded, and there is no password gate.</p><p><label>Text<br><textarea id="dagText" placeholder="Type or paste text here, e.g. HELLO">HELLO</textarea></label></p><p><label>Square alphabet (25 letters, I/J combined)<br><input id="dagAlpha" value="ABCDEFGHIKLMNOPQRSTUVWXYZ"></label> <label>Insert null pair 00 every N letters (0=off)<br><input id="dagNulls" value="0" size="2"></label></p><p><button type="button" id="dagEnc">Encrypt</button> <button type="button" id="dagDec">Decrypt</button> <button type="button" id="dagCopy">Copy result</button> <button type="button" id="dagClear">Clear</button></p><p><label>Result<br><textarea id="dagResult" readonly></textarea></label></p><p id="dagCount"></p><p>Default square: 1:ABCDE 2:FGHIK 3:LMNOP 4:QRSTU 5:VWXYZ. Example: HELLO encodes to 23 15 31 31 34. Spaces encode as / and decode back to spaces; 00 pairs inserted as nulls are skipped on decode. The historical 1939 ciphertext is still unsolved and uses digits beyond this square.</p>';
document.body.appendChild(sec);
function getAlpha(){
var def='ABCDEFGHIKLMNOPQRSTUVWXYZ';
var raw=(document.getElementById('dagAlpha').value||def).toUpperCase().replace(/[^A-Z]/g,'');
var seen={},a='';
for(var i=0;i<raw.length;i++){var c=raw[i];if(c==='J'){c='I';}if(!seen[c]){seen[c]=1;a+=c;}}
if(a.length!==25){a=def;}
return a;
}
function run(dir){
var t=document.getElementById('dagText').value;
var a=getAlpha();
var out='';
if(dir>0){
var n=parseInt(document.getElementById('dagNulls').value,10)||0;
var cnt=0,word=[];
function flush(){if(word.length){out+=word.join(' ');word=[];}}
for(var i=0;i<t.length;i++){
var ch=t[i].toUpperCase();
if(ch===' '){flush();out+=' / ';continue;}
if(ch==='J'){ch='I';}
var idx=a.indexOf(ch);
if(idx>=0){word.push((Math.floor(idx/5)+1)+''+((idx%5)+1));cnt++;if(n>0&&cnt%n===0){word.push('00');}}
}
flush();
}else{
var digits=t.replace(/[^0-9]/g,'');
var words=t.split('/');
var wi=0;
for(var w=0;w<words.length;w++){
var d=words[w].replace(/[^0-9]/g,'');
var s='';
for(var j=0;j+1<d.length;j+=2){
var p=d.substr(j,2);
if(p==='00'){continue;}
var r=parseInt(p[0],10),c=parseInt(p[1],10);
if(r>=1&&r<=5&&c>=1&&c<=5){s+=a[(r-1)*5+(c-1)];}else{s+='?';}
}
if(w>0){out+=' ';}
out+=s;
}
}
document.getElementById('dagResult').value=out;
document.getElementById('dagCount').textContent='Characters: '+t.length+' | Mode: '+(dir>0?'Encrypt':'Decrypt')+' | Alphabet: '+a;
}
document.getElementById('dagEnc').onclick=function(){run(1);};
document.getElementById('dagDec').onclick=function(){run(-1);};
document.getElementById('dagClear').onclick=function(){document.getElementById('dagText').value='';document.getElementById('dagResult').value='';document.getElementById('dagCount').textContent='';};
document.getElementById('dagCopy').onclick=function(){var r=document.getElementById('dagResult');r.select();document.execCommand('copy');};
run(1);
})();
