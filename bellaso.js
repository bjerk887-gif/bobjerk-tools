(function(){
var sec=document.createElement('section');
sec.innerHTML='<h2>Bellaso cipher</h2><p>Encode or decode text with the Bellaso cipher (1553). Rows of the tabula recta begin with the counter-sign letter; successive keyword letters choose the row for each letter. The shift is the keyword letter position minus the counter-sign position. Runs entirely in your browser - nothing is uploaded.</p><label>Text<br><textarea id="bellasoText" placeholder="Type or paste text here, e.g. HELLO">HELLO</textarea></label><p><label>Keyword<br><input id="bellasoKey" value="BELLASO"></label> <label>Counter-sign (start letter)<br><input id="bellasoStart" value="A" maxlength="1" size="2"></label></p><p><button type="button" id="bellasoEnc">Encrypt</button> <button type="button" id="bellasoDec">Decrypt</button> <button type="button" id="bellasoCopy">Copy result</button> <button type="button" id="bellasoClear">Clear</button></p><label>Result<br><textarea id="bellasoResult" readonly></textarea></label><p id="bellasoCount"></p>';
document.body.appendChild(sec);
function run(dir){
var t=document.getElementById('bellasoText').value;
var k=(document.getElementById('bellasoKey').value||'BELLASO').toUpperCase().replace(/[^A-Z]/g,'');
if(!k){k='BELLASO';}
var s=(document.getElementById('bellasoStart').value||'A').toUpperCase().charCodeAt(0)-65;
if(s<0||s>25){s=0;}
var out='',ki=0;
for(var i=0;i<t.length;i++){
var ch=t[i],up=ch.toUpperCase();
if(up>='A'&&up<='Z'){
var shift=((k.charCodeAt(ki%k.length)-65)-s+26)%26;
var base=up.charCodeAt(0)-65;
var v=dir>0?(base+shift)%26:(base-shift+26)%26;
var oc=String.fromCharCode(65+v);
out+=(ch===ch.toLowerCase())?oc.toLowerCase():oc;
ki++;
}else{out+=ch;}
}
document.getElementById('bellasoResult').value=out;
document.getElementById('bellasoCount').textContent='Characters: '+t.length+' | Keyword: '+k+' | Counter-sign: '+String.fromCharCode(65+s);
}
document.getElementById('bellasoEnc').onclick=function(){run(1);};
document.getElementById('bellasoDec').onclick=function(){run(-1);};
document.getElementById('bellasoClear').onclick=function(){document.getElementById('bellasoText').value='';document.getElementById('bellasoResult').value='';document.getElementById('bellasoCount').textContent='';};
document.getElementById('bellasoCopy').onclick=function(){var r=document.getElementById('bellasoResult');r.select();document.execCommand('copy');};
run(1);
})();
