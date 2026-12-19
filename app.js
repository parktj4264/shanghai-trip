'use strict';
const $=s=>document.querySelector(s), frame=$('iframe'), msg=$('#msg'), form=$('form'),pin=$('#pin'),enter=$('#enter'),paste=$('#invite');
let token=location.hash.slice(1),views,mode=0,expire,clock,record;
if(location.hash)history.replaceState(null,'',location.pathname);
const getToken=()=>token||paste.value.trim().split('#').pop();
function vault(op,data){
 return new Promise((ok,fail)=>{
 const db=indexedDB.open('shanghai-private-v1',1);
 db.onupgradeneeded=()=>db.result.createObjectStore('device');
 db.onerror=db.onblocked=()=>fail(Error('storage'));
 db.onsuccess=()=>{const d=db.result,tx=d.transaction('device','readwrite'),s=tx.objectStore('device');
 let req;try{req=op==='get'?s.get(1):op==='set'?s.put(data,1):s.delete(1)}catch(e){d.close();fail(e);return}
 tx.oncomplete=()=>{ok(req.result);d.close()};tx.onabort=()=>{fail(tx.error);d.close()}}
 })
}
async function derive(token,pin,salt){
 const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(token+':'+pin),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},k,{name:'AES-GCM',length:256},false,['decrypt'])
}
async function unpack(key,bytes){
 const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(16,28)},key,bytes.slice(28));
 const [pages,imgs]=await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
 return pages.map(s=>s.replace(/@@PIC(\d+)@@/g,(_,i)=>imgs[i]))
}
function jump(day){frame.contentDocument?.getElementById(day)?.scrollIntoView({block:'start'})}
function show(day){
 $('#switcher').textContent=mode?'일반형':'보고서형';
 frame.onload=()=>{let doc=frame.contentDocument;
 doc.querySelectorAll('a[href^="#"]').forEach(a=>a.onclick=e=>{e.preventDefault();jump(a.getAttribute('href').slice(1))});
 if(day)jump(day)
 };
 frame.srcdoc=views[mode]
}
function today(){
 const local=new Date(Date.now()+28800000).toISOString().slice(0,10);
 const start=views?.[0].match(/20[0-9]{2}[.][01][0-9][.][0-3][0-9] –/);if(!start)return null;const n=(Date.parse(local)-Date.parse(start[0].slice(0,10).replaceAll('.','-')))/86400000;return n>=0&&n<5?'day'+(n+1):null
}
function check(){if(views&&Date.now()>=expire)lockApp()}
async function lockApp(){
 clearInterval(clock);views=null;record=null;frame.onload=null;frame.srcdoc='';$('section').hidden=true;$('main').hidden=false;
 pin.value='';msg.textContent='잠금 상태예요.';paste.hidden=!!token;
 await vault('delete').catch(()=>{})
}
async function unlock(saved){
 enter.disabled=true;msg.textContent='일정을 여는 중…';
 try{
 let res=await fetch('./trip.bin',{cache:'no-store'});if(!res.ok)throw Error('download');
 const bytes=new Uint8Array(await res.arrayBuffer());
 const key=saved?saved.key:await derive(getToken(),pin.value,bytes.slice(0,16));
 const result=await unpack(key,bytes);
 if(!saved){token=getToken();paste.value='';pin.value='';
 const data={key,until:Date.now()+30*86400000};
 if($('#keep').checked){try{await vault('set',data);saved=data}catch{alert('이 기기에는 저장하지 못했어요. 다음에는 전용 링크로 다시 열어 주세요.')}}
 else await vault('delete').catch(()=>{})
 }
 expire=saved?saved.until:Infinity;record=saved;clock=setInterval(check,30000);
 views=result;$('#today').textContent=today()?'오늘':'첫날';mode=0;$('main').hidden=true;$('section').hidden=false;show(today());msg.textContent=''
 }catch(e){msg.textContent=e.name==='OperationError'?'전용 링크와 비밀번호를 확인해 주세요.':'연결을 확인하고 최신 Safari 또는 Chrome에서 다시 열어 주세요.';paste.hidden=!!token;pin.value=''}
 finally{enter.disabled=false}
}
form.onsubmit=e=>{e.preventDefault();if(enter.disabled)return;if(!/^[\w-]{32}$/.test(getToken())){token='';paste.hidden=false;msg.textContent='공유받은 전용 링크를 붙여 넣어 주세요.';return}unlock(null)};
$('#lock').onclick=lockApp;$('#today').onclick=()=>jump(today()||'day1');

$('#switcher').onclick=()=>{let day;for(const d of frame.contentDocument.querySelectorAll('section[id^=day]'))if(d.getBoundingClientRect().top<=135)day=d.id;mode=1-mode;show(day)};
addEventListener('pageshow',check);document.addEventListener('visibilitychange',check);
(async()=>{enter.disabled=true;const saved=await vault('get').catch(()=>null);
 if(saved&&saved.until>Date.now())return unlock(saved);
 if(saved)await vault('delete').catch(()=>{});
 paste.hidden=!!token;enter.disabled=false;})();
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
