// Blowfish password encryption: pure JavaScript, CBC, PKCS7, random IV, Base64.
(function(){
"use strict";
var CONSTS=null;
function constants(){
  if(CONSTS) return CONSTS;
  var digits=1042*8, guard=12, total=digits+guard;
  var scale=1n<<BigInt(4*total);
  function arctanInv(x){
    var xb=BigInt(x), x2=xb*xb, term=scale/xb, sum=term, k=1n, neg=true;
    while(term>0n){
      term/=x2;
      var add=term/(2n*k+1n);
      sum=neg?sum-add:sum+add;
      neg=!neg; k+=1n;
    }
    return sum;
  }
  var piScaled=16n*arctanInv(5)-4n*arctanInv(239);
  var hex=piScaled.toString(16);
  while(hex.length<total+1) hex="0"+hex;
  var frac=hex.slice(1,1+digits);
  var out=new Uint32Array(1042);
  for(var i=0;i<1042;i++) out[i]=parseInt(frac.substr(i*8,8),16)>>>0;
  CONSTS=out; return out;
}
function F(x,S){
  var v=(S[x>>>24]+S[256+((x>>>16)&255)])>>>0;
  v^=S[512+((x>>>8)&255)];
  v=(v+S[768+(x&255)])>>>0;
  return v;
}
function encipher(L,R,P,S){
  for(var i=0;i<16;i++){ L=(L^P[i])>>>0; R=(R^F(L,S))>>>0; var t=L; L=R; R=t; }
  var t=L; L=R; R=t;
  R=(R^P[16])>>>0; L=(L^P[17])>>>0;
  return [L,R];
}
function decipher(L,R,P,S){
  L=(L^P[17])>>>0; R=(R^P[16])>>>0;
  var t=L; L=R; R=t;
  for(var i=15;i>=0;i--){ var u=L; L=R; R=u; R=(R^F(L,S))>>>0; L=(L^P[i])>>>0; }
  return [L,R];
}
function expand(key){
  var c=constants();
  var P=new Uint32Array(c.subarray(0,18));
  var S=new Uint32Array(c.subarray(18));
  for(var i=0;i<18;i++){
    var d=0;
    for(var j=0;j<4;j++) d=((d<<8)|key[(i*4+j)%key.length])>>>0;
    P[i]=(P[i]^d)>>>0;
  }
  var L=0,R=0,r,a,s;
  for(a=0;a<18;a+=2){ r=encipher(L,R,P,S); L=r[0]; R=r[1]; P[a]=L; P[a+1]=R; }
  for(s=0;s<1024;s+=2){ r=encipher(L,R,P,S); L=r[0]; R=r[1]; S[s]=L; S[s+1]=R; }
  return {P:P,S:S};
}
function blockWords(b,off){
  var L=((b[off]<<24)|(b[off+1]<<16)|(b[off+2]<<8)|b[off+3])>>>0;
  var R=((b[off+4]<<24)|(b[off+5]<<16)|(b[off+6]<<8)|b[off+7])>>>0;
  return [L,R];
}
function wordsBlock(L,R,b,off){
  b[off]=(L>>>24)&255; b[off+1]=(L>>>16)&255; b[off+2]=(L>>>8)&255; b[off+3]=L&255;
  b[off+4]=(R>>>24)&255; b[off+5]=(R>>>16)&255; b[off+6]=(R>>>8)&255; b[off+7]=R&255;
}
function selfTest(){
  try{
    var ctx=expand(new Uint8Array(8));
    var blk=new Uint8Array(8);
    var w=blockWords(blk,0), r=encipher(w[0],w[1],ctx.P,ctx.S);
    var out=new Uint8Array(8); wordsBlock(r[0],r[1],out,0);
    var hex="";
    for(var i=0;i<8;i++) hex+=(out[i]<16?"0":"")+out[i].toString(16);
    if(hex!=="4ef997456198dd78") return false;
    var back=decipher(r[0],r[1],ctx.P,ctx.S);
    return back[0]===0 && back[1]===0;
  }catch(e){ return false; }
}
var enc=new TextEncoder(), dec=new TextDecoder();
async function derive(pw){
  var d=await crypto.subtle.digest("SHA-256",enc.encode(pw));
  return new Uint8Array(d);
}
function xorBlock(a,b,off){
  var o=new Uint8Array(8);
  for(var i=0;i<8;i++) o[i]=a[off+i]^b[i];
  return o;
}
async function bfEncrypt(text,pw){
  var ctx=expand(await derive(pw));
  var data=enc.encode(text);
  var padLen=8-(data.length%8);
  var padded=new Uint8Array(data.length+padLen);
  padded.set(data);
  for(var i=data.length;i<padded.length;i++) padded[i]=padLen;
  var iv=new Uint8Array(8);
  crypto.getRandomValues(iv);
  var out=new Uint8Array(padded.length);
  var prev=iv;
  for(var off=0;off<padded.length;off+=8){
    var blk=xorBlock(padded,prev,off);
    var w=blockWords(blk,0);
    var r=encipher(w[0],w[1],ctx.P,ctx.S);
    var cb=new Uint8Array(8); wordsBlock(r[0],r[1],cb,0);
    out.set(cb,off); prev=cb;
  }
  var all=new Uint8Array(8+out.length);
  all.set(iv); all.set(out,8);
  return btoa(String.fromCharCode.apply(null,all));
}
async function bfDecrypt(b64,pw){
  var raw=Uint8Array.from(atob(b64.replace(/\s+/g,"")),function(c){return c.charCodeAt(0);});
  if(raw.length<16||raw.length%8!==0) throw new Error("bad length");
  var ctx=expand(await derive(pw));
  var iv=raw.slice(0,8);
  var out=new Uint8Array(raw.length-8);
  var prev=iv;
  for(var off=0;off<out.length;off+=8){
    var cb=raw.slice(8+off,16+off);
    var w=blockWords(cb,0);
    var r=decipher(w[0],w[1],ctx.P,ctx.S);
    var pb=new Uint8Array(8); wordsBlock(r[0],r[1],pb,0);
    for(var i=0;i<8;i++) out[off+i]=pb[i]^prev[i];
    prev=cb;
  }
  var padLen=out[out.length-1];
  if(padLen<1||padLen>8) throw new Error("bad padding");
  for(var j=out.length-padLen;j<out.length;j++) if(out[j]!==padLen) throw new Error("bad padding");
  return dec.decode(out.slice(0,out.length-padLen));
}
var sec=document.createElement("section");
sec.innerHTML='<h2>Blowfish Password Cipher</h2>'+
 '<p class="hint">Blowfish (64-bit block) in CBC mode with PKCS7 padding and a random IV prepended. Your password is hashed with SHA-256 locally; nothing leaves this page. Self-test (zero key / zero plaintext vector): '+(selfTest()?"PASS":"FAIL")+'</p>'+
 '<label for="bf-pw">Password</label><input id="bf-pw" type="password" autocomplete="off">'+
 '<label for="bf-in">Text to encrypt</label><textarea id="bf-in" rows="3"></textarea>'+
 '<div class="row"><button id="bf-enc" type="button">Encrypt</button><button id="bf-dec" type="button">Decrypt</button></div>'+
 '<label for="bf-out">Result (Base64, IV + ciphertext)</label><textarea id="bf-out" rows="4" readonly></textarea>'+
 '<p class="hint" id="bf-msg"></p>';
var foot=document.querySelector("footer");
if(foot&&foot.parentNode) foot.parentNode.insertBefore(sec,foot); else document.body.appendChild(sec);
var pw=document.getElementById("bf-pw"), inp=document.getElementById("bf-in"), out=document.getElementById("bf-out"), msg=document.getElementById("bf-msg");
document.getElementById("bf-enc").addEventListener("click",async function(){
  if(!pw.value){ msg.textContent="Please enter a password."; return; }
  try{ out.value=await bfEncrypt(inp.value,pw.value); msg.textContent="Encrypted. Copy the Base64 result (IV + ciphertext)."; }
  catch(e){ msg.textContent="Encryption failed: "+e.message; }
});
document.getElementById("bf-dec").addEventListener("click",async function(){
  if(!pw.value){ msg.textContent="Please enter a password."; return; }
  try{ inp.value=await bfDecrypt(out.value||inp.value,pw.value); msg.textContent="Decrypted."; }
  catch(e){ msg.textContent="Decryption failed. Check the password and the Base64 ciphertext."; }
});
})();
