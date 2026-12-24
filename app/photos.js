'use strict';
/* ================= ФОТО ПРОГРЕССА =================
   Хранятся на телефоне (IndexedDB), на сервер не уходят. */
const PH={db:null,list:[],pose:'front'};
const POSES={front:'Спереди',side:'Сбоку',back:'Сзади'};
function phDb(){return PH.db||(PH.db=new Promise((ok,no)=>{const r=indexedDB.open('podhod-photos',1);
 r.onupgradeneeded=()=>r.result.createObjectStore('p',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}))}
async function phTx(mode,fn){const db=await phDb();return new Promise((ok,no)=>{const t=db.transaction('p',mode);const st=t.objectStore('p');const r=fn(st);t.oncomplete=()=>ok(r&&r.result);t.onerror=()=>no(t.error)})}
/* в памяти только дата, ракурс и миниатюра; полный снимок читается по id, когда его открывают (phFull). Раньше вся коллекция лежала в памяти
   и целиком вставлялась в страницу при каждой отрисовке */
async function phLoad(){try{const L=[];await phTx('readonly',s=>{const r=s.openCursor();r.onsuccess=()=>{const c=r.result;if(!c)return;const p=c.value;L.push({id:p.id,date:p.date,pose:p.pose,ts:p.ts,small:p.small||p.data});c.continue()};return null});PH.list=L;PH.list.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:a.ts-b.ts)}catch(e){PH.list=[]}}
async function phFull(id){try{const p=await phTx('readonly',s=>s.get(id));return p&&(p.data||p.small)||''}catch(e){return''}}
/* в окне сначала миниатюра, полный снимок подставляется, когда прочитан */
function phShow(box){box.querySelectorAll('img[data-phf]').forEach(async i=>{const d=await phFull(i.dataset.phf);if(d&&i.isConnected)i.src=d})}
function phResize(file){return new Promise((ok,no)=>{const img=new Image();img.onload=()=>{const mk=(mx,q)=>{const k=Math.min(1,mx/Math.max(img.width,img.height));const c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);
 c.getContext('2d').drawImage(img,0,0,c.width,c.height);return c.toDataURL('image/jpeg',q)};const r={data:mk(900,.8),small:mk(420,.65)};URL.revokeObjectURL(img.src);ok(r)};img.onerror=no;img.src=URL.createObjectURL(file)})}
function wOn(d){let w=null;S.meas.forEach(m=>{if(m.weight&&m.date<=d)w=m.weight});return w}
function renderPhotos(){const box=$('photoBox');if(!box)return;const L=PH.list;const byDate={};L.forEach(p=>(byDate[p.date]=byDate[p.date]||[]).push(p));const dates=Object.keys(byDate).sort().reverse();
 box.innerHTML=`<div class="row"><h2 class="sp" style="margin:0">Фото прогресса</h2><button class="btn s" id="phAdd">+ Фото</button></div>
 <div class="mut sm" style="margin-top:4px">Снимайся раз в 2–4 недели при одном свете и в одной позе. <span id="phWhere">${S.share&&S.share.photos&&typeof syncOn==='function'&&syncOn()?'Последние 12 фото в уменьшенном виде хранятся и в аккаунте (галочка «Фото прогресса» в «Облако и ИИ»).':'Фото хранятся только на телефоне.'}</span></div>
 ${L.length>1?`<button class="btn out" id="phCmp" style="margin-top:12px">⇆ Сравнить «до / после»</button>`:''}
 ${dates.length?dates.map(d=>`<div style="margin-top:14px"><div class="row sm"><b class="sp">${dshort(d)}.${d.slice(0,4)}</b><span class="mut">${wOn(d)?num(wOn(d))+' кг':''}</span></div>
  <div class="phg">${byDate[d].map(p=>`<button data-ph="${p.id}"><img src="${p.small}" alt="" loading="lazy"><span>${POSES[p.pose]||''}</span></button>`).join('')}</div></div>`).join('')
  :'<div class="mut" style="text-align:center;padding:18px 0">Пока нет фото. Сделай первое: потом будет видно, как меняется тело.</div>'}
 <input type="file" id="phFile" accept="image/*" class="hidden">`;
 $('phAdd').onclick=phAddSheet;if($('phCmp'))$('phCmp').onclick=()=>phCompare()}
function phAddSheet(){sheet(`<h2>Новое фото</h2><label class="f">Дата</label><input id="phD" type="date" value="${today()}" max="${today()}">
 <label class="f">Ракурс</label><div class="seg" id="phPose">${Object.entries(POSES).map(([k,t])=>`<button data-pose="${k}" class="${k===PH.pose?'on':''}">${t}</button>`).join('')}</div>
 <div class="mut sm" style="margin-top:8px">Поставь телефон на уровне груди в 2–3 метрах, стой прямо, руки чуть в стороны.</div>
 <button class="btn" id="phPick" style="margin-top:14px">📷 Снять или выбрать фото</button><button class="btn sec" data-close style="margin-top:10px">Отмена</button>`,el=>{
 el.querySelector('#phPose').onclick=e=>{const b=e.target.closest('[data-pose]');if(!b)return;PH.pose=b.dataset.pose;el.querySelectorAll('[data-pose]').forEach(x=>x.classList.toggle('on',x===b))};
 el.querySelector('#phPick').onclick=()=>{PH.date=el.querySelector('#phD').value||today();$('phFile').click()}})}
document.addEventListener('change',async e=>{if(e.target.id!=='phFile')return;const f=e.target.files[0];e.target.value='';if(!f)return;
 try{const im=await phResize(f);const p={id:uid(),date:PH.date||today(),pose:PH.pose,ts:Date.now(),data:im.data,small:im.small};await phTx('readwrite',s=>s.put(p));closeSheet();await phLoad();renderPhotos();if(S.share.photos)save();toast('Фото сохранено')}
 catch(x){toast('Не получилось сохранить фото')}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-ph]');if(!b)return;const p=PH.list.find(x=>x.id===b.dataset.ph);if(!p)return;
 sheet(`<div class="row"><h2 class="sp" style="margin:0">${dshort(p.date)}.${p.date.slice(0,4)} · ${POSES[p.pose]||''}</h2><span class="mut">${wOn(p.date)?num(wOn(p.date))+' кг':''}</span></div>
 <img src="${p.small}" data-phf="${p.id}" alt="" style="width:100%;border-radius:14px;margin-top:10px;display:block">
 <div class="grid2" style="margin-top:12px"><button class="btn danger" id="phDel">Удалить</button><button class="btn sec" data-close>Закрыть</button></div>`,el=>{phShow(el);
  /* корзины для фото нет, копии тоже: спрашиваем и несколько секунд даём вернуть */
  el.querySelector('#phDel').onclick=async()=>{if(!(await ask('Удалить фото за '+dshort(p.date)+'.'+p.date.slice(0,4)+'?<br><span class="mut sm" style="font-weight:400">В корзину фото не попадает.</span>','Удалить','Отмена',true)))return;
   const full=await phTx('readonly',s=>s.get(p.id)).catch(()=>null);const put=async()=>{await phLoad();renderPhotos();if(S.share&&S.share.photos)save()};
   await phTx('readwrite',s=>s.delete(p.id));phGone(p.id);await put();phUndo('Фото удалено',full&&(async()=>{await phTx('readwrite',s=>s.put(full));phGone(p.id,1);await put();toast('Фото возвращено')}))}})});
/* сообщение с кнопкой «Отменить» на 7 секунд */
function phUndo(t,fn){toast(t);if(!fn)return;const e=$('toast'),u=document.createElement('button'),off=()=>{e.classList.remove('on');e.style.pointerEvents=''};u.id='phUndo';u.textContent='Отменить';u.style.cssText='margin-left:12px;padding:4px 10px;border-radius:10px;border:0;background:rgba(255,255,255,.22);color:inherit;font:inherit;font-weight:700;pointer-events:auto;cursor:pointer';
 u.onclick=ev=>{ev.stopPropagation();u.disabled=true;off();fn().catch(()=>toast('Не получилось вернуть фото'))};e.appendChild(u);e.style.pointerEvents='auto';clearTimeout(toast.t);toast.t=setTimeout(off,7000)}
/* Возврат фото из облака (из ответа сервера, на телефоне S.photos не хранится): после переустановки или на новом телефоне последние 12 фото (уменьшенные, галочка «Фото прогресса»)
   снова попадают в «Фото прогресса». Удалённые на этом телефоне не возвращаются (список podhod-phdel). */
function phGone(id,back){let L=[];try{L=JSON.parse(localStorage.getItem('podhod-phdel')||'[]')}catch(e){}L=L.filter(x=>x!==id);if(!back)L.push(id);try{localStorage.setItem('podhod-phdel',JSON.stringify(L.slice(-200)))}catch(e){}
}
async function phRestore(C){C=Array.isArray(C)?C:[];if(!C.length)return 0;let del=[];try{del=JSON.parse(localStorage.getItem('podhod-phdel')||'[]')}catch(e){}
 const have=new Set(PH.list.map(p=>p.id));const add=C.filter(p=>p&&p.id&&p.data&&p.date&&!have.has(p.id)&&!del.includes(p.id));if(!add.length)return 0;
 try{await phTx('readwrite',st=>{add.forEach(p=>st.put({id:p.id,date:p.date,pose:p.pose||'front',ts:Date.parse(p.date)||Date.now(),data:p.data,small:p.data,cloud:1}));return null})}catch(e){return 0}
 await phLoad();if(phOpen())renderPhotos();return add.length}
const phOpen=()=>typeof view!=='undefined'&&view==='me'&&['photo','all'].includes(meGrp);
{const ad=adopt;adopt=function(st){const C=st&&st.photos;const r=ad.apply(this,arguments);if(Array.isArray(C)&&C.length)phLoad().then(()=>phRestore(C)).catch(()=>{});return r}}
function phCompare(pose){const poses=[...new Set(PH.list.map(p=>p.pose))];pose=pose&&poses.includes(pose)?pose:poses.includes('front')?'front':poses[0];
 const L=PH.list.filter(p=>p.pose===pose);let a=L[0],b=L[L.length-1];
 const draw=()=>{const wa=wOn(a.date),wb=wOn(b.date);const days=Math.round((Date.parse(b.date)-Date.parse(a.date))/864e5);
  const opt=sel=>L.map(p=>`<option value="${p.id}" ${p===sel?'selected':''}>${dshort(p.date)}.${p.date.slice(0,4)}</option>`).join('');
  sheet(`<h2>До / после</h2>${poses.length>1?`<div class="seg" id="cmpPose">${poses.map(k=>`<button data-cp="${k}" class="${k===pose?'on':''}">${POSES[k]}</button>`).join('')}</div>`:''}
  <div class="cmp"><div><select id="cmpA">${opt(a)}</select><img src="${a.small}" data-phf="${a.id}" alt=""><b>${wa?num(wa)+' кг':'—'}</b></div><div><select id="cmpB">${opt(b)}</select><img src="${b.small}" data-phf="${b.id}" alt=""><b>${wb?num(wb)+' кг':'—'}</b></div></div>
  <div class="tip up" style="text-align:center">${days>0?days+' дн.':'один день'}${wa&&wb?' · '+(wb-wa>0?'+':'')+num((wb-wa).toFixed(1))+' кг':''}</div>
  <button class="btn" data-close style="margin-top:12px">Закрыть</button>`,el=>{phShow(el);
   el.querySelector('#cmpA').onchange=e=>{a=L.find(p=>p.id===e.target.value);draw()};el.querySelector('#cmpB').onchange=e=>{b=L.find(p=>p.id===e.target.value);draw()};
   const cp=el.querySelector('#cmpPose');if(cp)cp.onclick=e=>{const x=e.target.closest('[data-cp]');if(x)phCompare(x.dataset.cp)}})};
 if(L.length<2){sheet(`<h2>Мало фото</h2><div class="mut">Для ракурса «${POSES[pose]}» нужно хотя бы два фото в разные дни.</div><button class="btn" data-close style="margin-top:14px">Понятно</button>`);return}
 draw()}
phLoad().then(()=>{if(phOpen())renderPhotos()});
