const $=id=>document.getElementById(id)
const paths={
 arrow:'M4 12h16m-7-7 7 7-7 7',badge:'M12 2 4 5v6c0 5 4 9 8 11 4-2 8-6 8-11V5z M9 12l2 2 4-5',
 clock:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 6v6l4 2',
 speaker:'M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
 mute:'M3 9h4l5-4v14l-5-4H3z M16 9l6 6m0-6-6 6',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 5 2q-2 1-2 3m0 3v.1',
 file:'M5 2h9l5 5v15H5z M14 2v6h5M8 12h8m-8 4h6',
 book:'M5 3h14v18H5z M3 7h4m-4 5h4m-4 5h4M10 8h6m-6 4h5',
 target:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 1v5m0 12v5M1 12h5m12 0h5M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 users:'M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2 M12 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M16 3q7 4 0 8 M18 14q5 1 4 7',
 folder:'M2 7V5q0-2 2-2h5l3 3h8q2 0 2 2v11q0 2-2 2H4q-2 0-2-2zM2 10h20',
 idea:'M9 17q0-2-2-4a7 7 0 1 1 10 0q-2 2-2 4z M10 21h4',
 mic:'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 10v2a7 7 0 0 0 14 0v-2M12 19v3',
 send:'M21 3L3 10l8 3 3 8zM11 13L21 3', close:'M5 5l14 14M19 5 5 19',
 lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3M12 15v2',
 stop:'M6 6h12v12H6z',check:'M4 12l5 5L20 6',chat:'M3 4h18v13H9l-6 4z M8 9h8m-8 4h4'
}
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'
document.querySelectorAll('[data-ico]').forEach(el=>el.innerHTML=icon(el.dataset.ico))
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const bars=n=>Array.from({length:n},(_,k)=>'<b style="height:'+([6,13,9,19,11,16,8,13,6][k%9])+'px;animation-delay:-'+(k%5)*.14+'s"></b>').join('')
$('waves').innerHTML=bars(9)
function art(n){
 const lines=Array.from({length:8},(_,j)=>'<path d="M14 '+(24+6*j)+'h72" stroke="#687580" stroke-width=".65" stroke-dasharray="14 3 25 3 27"/>').join('')
 const record='<g transform="rotate(-12 50 36)"><rect x="4" y="-4" width="94" height="96" fill="#48525a"/><rect x="7" y="0" width="87" height="90" fill="#bdc1be"/><rect x="35" y="-2" width="30" height="9" rx="2" fill="#778080"/><path d="M15 15h28" stroke="#34404a" stroke-width="3"/><path d="M14 42h72" stroke="#ed8957" stroke-width="6"/>'+lines+'</g>'
 const hall='<path fill="#636f70" d="M0 0H100V75H0z"/><path fill="#232f32" d="M0 0h100L59 28H41z"/><path fill="#adb6b2" d="M0 75l42-30h16l42 30z"/><path fill="#354448" d="M42 28h16v18H42zM4 12l15 7v42L4 71zm22 10 8 5v23l-8 6zm68-9-16 7v38l16 12zM72 23l-9 4v23l9 6z"/><path stroke="#e5f8f4" stroke-width="4" d="M34 6h32m-25 9h18m-14 7h10"/><path d="M0 0h100v75H0z" fill="url(#scan)"/><circle cx="9" cy="9" r="2.3" fill="#fb785b"/>'
 const sound='<rect width="100" height="75" fill="#12232b"/>'+Array.from({length:47},(_,k)=>{let a=1+Math.abs(Math.sin(k*3.8)*Math.cos(k*.21))*20;return '<path d="M'+(k*2+4)+' '+(37-a)+'v'+2*a+'" stroke="#8ed2ec" stroke-width="1.1"/>'}).join('')
 const key='<g transform="rotate(-35 50 38)" stroke="#d8b77a" stroke-width="7" fill="none"><circle cx="26" cy="37" r="13"/><path d="M40 37h45m-7 0v13m-11-13v9"/></g>'
 return '<div class="art"><svg viewBox="0 0 100 75" preserveAspectRatio="xMidYMid slice"><defs><pattern id="scan" width="2" height="3" patternUnits="userSpaceOnUse"><path stroke="#081315" opacity=".36" d="M0 0h2"/></pattern></defs>'+[record,hall,sound,'<rect x="13" y="14" width="74" height="49" fill="#8ea7b3"/><path d="M13 14l37 27 37-27M13 63l29-28m45 28L58 35" stroke="#233342" stroke-width="3" fill="none"/>',key,record+'<circle cx="70" cy="52" r="14" fill="none" stroke="#aa4433" stroke-width="4"/>'][n]+'</svg></div>'
}
const clock=v=>[Math.floor(v/3600),Math.floor(v/60)%60,v%60].map(n=>('0'+n).slice(-2)).join(':')
function toast(msg){
 const el=$('toast');($('dialog').open?$('dialog'):document.body).append(el);el.hidden=false;el.textContent=msg;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.hidden=true,3800)
}
function notice(msg){
 const el=$('notice');el.textContent=msg;el.hidden=false;clearTimeout(noteTimer);noteTimer=setTimeout(()=>el.hidden=true,3400)
}
const dialog=$('dialog')
function close(){cancelMic();silence();dialog.close()}
$('close').onclick=close
dialog.oncancel=()=>{cancelMic();silence()}
dialog.onclick=e=>{if(e.target===dialog&&e.clientX<dialog.getBoundingClientRect().left)close()}
function openBox(title,content){
 cancelMic();silence();$('toast').hidden=true;$('dialogTitle').textContent=title;$('inside').innerHTML=content
 if(!dialog.open)dialog.showModal()
 dialog.scrollTop=0
}
