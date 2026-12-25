(function(){
var sec=document.createElement('section');
sec.innerHTML='<h2>VIC cipher</h2><p>Encode or decode text with the VIC cipher. A 20-digit key drives a lagged-Fibonacci digit chain (each new digit is the sum mod 10 of the digits 20 and 19 places back). The first 10 distinct chain digits order the columns of a straddling checkerboard (single letters use digits 0 and 3-9; digits 1 and 2 prefix the two-digit rows). Plaintext letters become checkerboard digits, then chain digits are added mod 10 with no carry; ciphertext is grouped in 5s. Runs entirely in your browser - nothing is uploaded. No password gate: anyone can use this tool directly.</p>'
+'<p><label>Text<br><textarea id="vicText" rows="3" style="width:100%">HELLO</textarea></label></p>'
+'<p><label>Key (20 digits)<br><input id="vicKey" value="12345678901234567890" style="width:100%"></label></p>'
+'<p><button id="vicEnc">Encode</button> <button id="vicDec">Decode</button> <button id="vicCopy">Copy result</button> <button id="vicClear">Clear</button> <button id="vicUse">Use result as text</button></p>'
+'<p><label>Result<br><textarea id="vicResult" rows="3" style="width:100%" readonly></textarea></label></p>'
+'<p id="vicCount"></p><pre id="vicBoard"></pre>';
document.body.appendChild(sec);
var FREQ='ETAOINSHRDLCUMFPGWYBVKXJQZ';
function keyDigits(){
var k=(document.getElementById('vicKey').value||'').replace(/[^0-9]/g,'');
if(!k)k='12345678901234567890';
while(k.length<20)k+=k;
return k.slice(0,20);
}
function chain(seed,n){
var a=seed.split('').map(Number);
while(a.length<n){var i=a.length;a.push((a[i-20]+a[i-19])%10);}
return a;
}
function build(){
var seed=keyDigits();
var ch=chain(seed,200);
var cols=[];
for(var i=0;i<ch.length&&cols.length<10;i++){if(cols.indexOf(ch[i])<0)cols.push(ch[i]);}
for(var d=0;d<10&&cols.length<10;d++){if(cols.indexOf(d)<0)cols.push(d);}
var singles=[];
cols.forEach(function(h){if(h!==1&&h!==2)singles.push(h);});
var enc={},dec={},pos=[];
singles.forEach(function(h){pos.push(String(h));});
cols.forEach(function(h){pos.push('1'+h);});
singles.forEach(function(h){pos.push('2'+h);});
for(var j=0;j<26;j++){enc[FREQ[j]]=pos[j];dec[pos[j]]=FREQ[j];}
var board='Checkerboard columns (left to right): '+cols.join(' ')+'\nSingles (digits 0,3-9): '+singles.map(function(h){return h+'='+dec[String(h)];}).join(' ')+'\nRow 1 (prefix 1): '+cols.map(function(h){return '1'+h+'='+dec['1'+h];}).join(' ')+'\nRow 2 (prefix 2): '+singles.map(function(h){return '2'+h+'='+dec['2'+h];}).join(' ');
return{seed:seed,chain:ch,cols:cols,enc:enc,dec:dec,board:board};
}
function group5(s){var o='';for(var i=0;i<s.length;i++){if(i&&i%5===0)o+=' ';o+=s[i];}return o;}
function fail(b,msg){document.getElementById('vicResult').value=msg;document.getElementById('vicCount').textContent='';document.getElementById('vicBoard').textContent=b.board;}
function run(dir){
var b=build();
var t=document.getElementById('vicText').value||'';
var out='',info='';
if(dir>0){
var plain=t.toUpperCase().replace(/[^A-Z]/g,''),dig='';
for(var i=0;i<plain.length;i++)dig+=b.enc[plain[i]];
var cipher='';
for(var j=0;j<dig.length;j++)cipher+=String((Number(dig[j])+b.chain[j])%10);
out=group5(cipher);
info='Encoded '+plain.length+' letters to '+dig.length+' checkerboard digits. Key: '+b.seed+' | Checkerboard digits: '+dig;
}else{
var cd=t.replace(/[^0-9]/g,''),pd='';
for(var k=0;k<cd.length;k++)pd+=String((Number(cd[k])-b.chain[k]+10)%10);
var txt='',p=0;
while(p<pd.length){
var code;
if(pd[p]==='1'||pd[p]==='2'){
if(p+1>=pd.length){fail(b,'Error: incomplete two-digit code at end of input.');return;}
code=pd.substr(p,2);p+=2;
}else{code=pd[p];p+=1;}
if(!b.dec[code]){fail(b,'Error: code '+code+' is not on the board.');return;}
txt+=b.dec[code];
}
out=txt;
info='Decoded '+cd.length+' cipher digits via checkerboard digits '+pd+'. Key: '+b.seed;
}
document.getElementById('vicResult').value=out;
document.getElementById('vicCount').textContent=info;
document.getElementById('vicBoard').textContent=b.board;
}
document.getElementById('vicEnc').onclick=function(){run(1);};
document.getElementById('vicDec').onclick=function(){run(-1);};
document.getElementById('vicClear').onclick=function(){document.getElementById('vicText').value='';document.getElementById('vicResult').value='';document.getElementById('vicCount').textContent='';};
document.getElementById('vicUse').onclick=function(){document.getElementById('vicText').value=document.getElementById('vicResult').value;};
document.getElementById('vicCopy').onclick=function(){var r=document.getElementById('vicResult');r.select();document.execCommand('copy');};
run(1);
})();
