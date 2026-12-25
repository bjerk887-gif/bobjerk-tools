(function(){
var PASS='Bellaso';
try{if(sessionStorage.getItem('bellaso-ok')==='1'){return;}}catch(e){}
var st=document.createElement('style');
st.textContent='body>*:not(#bellasoGate){display:none!important}';
document.head.appendChild(st);
var d=document.createElement('div');
d.id='bellasoGate';
d.style.cssText='position:fixed;inset:0;background:#111;color:#fff;display:flex;align-items:center;justify-content:center;z-index:99999;font-family:sans-serif';
d.innerHTML='<div style="text-align:center"><h1>bobjerk tools</h1><p>Enter password to continue</p><input id="bellasoInput" type="password" placeholder="Password" style="padding:10px;font-size:16px"><button id="bellasoBtn" style="padding:10px 18px;font-size:16px;margin-left:8px">Unlock</button><p id="bellasoMsg" style="color:#f66"></p></div>';
document.body.appendChild(d);
function unlock(){
var v=document.getElementById('bellasoInput').value;
if(v===PASS){try{sessionStorage.setItem('bellaso-ok','1');}catch(e){} st.remove(); d.remove();}
else{document.getElementById('bellasoMsg').textContent='Incorrect password';}
}
document.getElementById('bellasoBtn').onclick=unlock;
document.getElementById('bellasoInput').onkeydown=function(ev){if(ev.key==='Enter'){unlock();}};
document.getElementById('bellasoInput').focus();
})();
