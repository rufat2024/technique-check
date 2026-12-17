/* ===== Справочник еды, блюд и напитков: общая база + личные правки и свои позиции (S.food.ref, уходит на сервер с данными пользователя; фото остаются на телефоне) ===== */
let FR={q:'',tab:'all'};
const FR_KIND={p:['🥗','Продукт','#58b947'],d:['🍲','Блюдо','#f2a33c'],n:['🥤','Напиток','#38bdf8']};
function refState(){const f=foodState();if(!Array.isArray(f.ref))f.ref=[];return f.ref}
const refKind=x=>x.kind||(foodIsDrink(x.n)?'n':foodIsDish(x.n)?'d':'p');
function refBase(n){n=fnorm(n);return(typeof FOOD_DB!=='undefined'?FOOD_DB:[]).find(x=>fnorm(x.n)===n)||null}
/* всё вместе: личные позиции заменяют одноимённые из общей базы */
function refAll(){const mine=refState(),seen={};const out=mine.map(x=>{seen[fnorm(x.n)]=1;return Object.assign({},x,{my:1,edited:!!refBase(x.n),kind:refKind(x)})});
 (typeof FOOD_DB!=='undefined'?FOOD_DB:[]).forEach(x=>{if(!seen[fnorm(x.n)])out.push(Object.assign({},x,{kind:refKind(x)}))});return out}
function refGet(n){n=fnorm(n);return refAll().find(x=>fnorm(x.n)===n)||null}
function refPh(n){const r=refState().find(x=>fnorm(x.n)===fnorm(n));return r&&r.ph?snapTh(r.ph):''}
/* фото записи дневника: своё, а если нет, то из справочника */
function foodPh(i){return(i.ph&&snapTh(i.ph))||refPh(i.n)||''}
/* поиск при добавлении еды: сначала личный справочник, потом избранное и общая база */
{const ff=foodFind;foodFind=function(q){const qq=fnorm(q);if(qq.length<2)return[];const tk=qq.split(/\s+/);const mine=refState().map(x=>({n:x.n,k:x.k,p:x.p,f:x.f||0,c:x.c||0,g:x.g||100,my:1,al:x.al||''})).filter(x=>{const na=fnorm(x.n)+' '+fnorm(x.al);return tk.every(t=>na.includes(t))});
  const names=new Set(mine.map(x=>fnorm(x.n)));return mine.concat(ff(q).filter(x=>!names.has(fnorm(x.n)))).slice(0,8)}}
function openRef(q){FR={q:q||'',tab:'all'};openFull('fref');renderRef()}
function refList(){const tk=fnorm(FR.q).split(/\s+/).filter(Boolean);let L=refAll();if(FR.tab==='my')L=L.filter(x=>x.my);else if(FR.tab!=='all')L=L.filter(x=>x.kind===FR.tab);
 if(tk.length)L=L.filter(x=>{const na=fnorm(x.n)+' '+fnorm(x.al||'');return tk.every(t=>na.includes(t))});return L.sort((a,b)=>(b.my?1:0)-(a.my?1:0)||a.n.localeCompare(b.n,'ru'))}
function refRows(){const L=refList();const cut=L.slice(0,80);return(cut.map(x=>{const K=FR_KIND[x.kind],ph=x.my?refPh(x.n):'';return`<div class="tp" data-rf="${esc(x.n)}" role="button" style="cursor:pointer">${ph?`<img src="${ph}" alt="" style="width:44px;height:44px;border-radius:12px;object-fit:cover;flex:none">`:`<span class="tpi" style="background:${K[2]}">${K[0]}</span>`}<div class="sp"><b>${esc(x.n)}</b><div class="mut sm">${num(x.k)} ккал · Б ${num(x.p)} · Ж ${num(x.f||0)} · У ${num(x.c||0)} на 100 ${x.kind==='n'?'мл':'г'}${x.my?(x.edited?' · <span style="color:var(--acc)">изменено</span>':' · <span style="color:var(--acc)">своё</span>'):''}</div></div><span class="mut">›</span></div>`}).join('')||`<div class="emp"><span>🔎</span><b>Ничего не нашлось</b><div class="mut sm">Добавь свою позицию кнопкой ниже.</div></div>`)+(L.length>cut.length?`<div class="mut xs" style="text-align:center;margin-top:8px">Показано ${cut.length} из ${L.length}. Уточни поиск.</div>`:'')}
function renderRef(){const n=refAll(),mine=refState().length;
 $('fref').innerHTML=`<div class="topbar"><button class="ib" id="frBack">←</button><div class="sp" style="text-align:center"><h2 style="margin:0">📖 Справочник</h2></div><span style="width:40px"></span></div><div class="wrap" style="padding-top:0">
 <div class="mhero" style="--c:#f2a33c"><div class="row"><span class="sgi" style="width:44px;height:44px;border-radius:22px;font-size:22px">📖</span><div class="sp"><span style="font-size:28px;font-weight:800">${n.length}</span> <span class="mut">позиций</span><div class="mut sm">${mine?'твоих и изменённых: '+mine:'нажми на позицию: карточка, параметры, фото'}</div></div></div><button class="btn" id="frAdd" style="margin-top:12px;background:#f2a33c;color:#fff">+ Своя позиция</button></div>
 <input id="frQ" value="${esc(FR.q)}" placeholder="Поиск: манты, кофе, творог" autocomplete="off" style="margin-top:10px">
 <div class="seg" id="frTabs" style="margin-top:10px">${[['all','Все'],['p','Продукты'],['d','Блюда'],['n','Напитки'],['my','Мои']].map(t=>`<button data-frt="${t[0]}" class="${FR.tab===t[0]?'on':''}">${t[1]}</button>`).join('')}</div>
 <div class="card" id="frList" style="margin-top:10px">${refRows()}</div></div>`;if(typeof artPass==='function')artPass()}
/* карточка позиции */
function refCard(name){const x=refGet(name);if(!x)return;const K=FR_KIND[x.kind],ph=x.my?refPh(x.n):'',u=x.kind==='n'?'мл':'г',g=x.g||100,base=refBase(x.n);const pv=v=>num((v*g/100).toFixed(v*g/100>=10?0:1));
 const bar=(n,v,col,mx)=>`<div style="margin:8px 0"><div class="row"><span class="sp">${n}</span><b>${num(v)} г</b></div><div class="bar" style="margin-top:4px"><i style="width:${Math.min(100,Math.round(v/mx*100))}%;background:${col}"></i></div></div>`;const mx=Math.max(10,x.p,x.f||0,x.c||0);
 sheet(`<div style="text-align:center">${ph?`<img id="rcPh" src="${ph}" alt="" style="width:132px;height:132px;border-radius:28px;object-fit:cover">`:`<span id="rcPh" style="display:inline-grid;place-items:center;width:96px;height:96px;border-radius:28px;font-size:44px;background:color-mix(in srgb,${K[2]} 18%,var(--card2))">${K[0]}</span>`}
 <h2 style="margin:10px 0 2px">${esc(x.n)}</h2><div class="mut sm">${K[1]}${x.my?(x.edited?' · изменено тобой':' · твоя позиция'):' · общая база'}</div></div>
 <div class="msg" style="margin-top:12px"><div class="msr" style="--c:#f5683c"><i>🔥</i><div><b id="rcK">${num(x.k)}</b><span class="mut xs">ккал на 100 ${u}</span></div></div><div class="msr" style="--c:#f2a33c"><i>🍽</i><div><b>${Math.round(x.k*g/100)}</b><span class="mut xs">ккал в порции ${g} ${u}</span></div></div></div>
 <div class="card" style="margin-top:10px"><h3>На 100 ${u}</h3>${bar('Белки',x.p,'#ec6ead',mx)}${bar('Жиры',x.f||0,'#f5a623',mx)}${bar('Углеводы',x.c||0,'#58b947',mx)}<div class="mut xs">В порции ${g} ${u}: белки ${pv(x.p)}, жиры ${pv(x.f||0)}, углеводы ${pv(x.c||0)} г.</div></div>
 ${x.edited&&base?`<div class="tip" style="margin-top:10px">В общей базе: ${num(base.k)} ккал · Б ${num(base.p)} · Ж ${num(base.f)} · У ${num(base.c)}. При выборе подставляются твои значения.</div>`:''}
 <button class="btn" id="rcAdd" style="margin-top:14px">+ В дневник</button><div class="grid2" style="margin-top:10px"><button class="btn sec" id="rcEdit">✎ Изменить</button><button class="btn sec" data-close>Закрыть</button></div>
 ${x.my?`<button class="lnk danger" id="rcDel" style="display:block;margin:12px auto 0">${x.edited?'Вернуть значения общей базы':'Удалить из справочника'}</button>`:''}`,el=>{
  el.querySelector('#rcAdd').onclick=()=>{closeSheet();closeFull('fref');show('eat');foodEdit(-1,{n:x.n,k:x.k,p:x.p,f:x.f||0,c:x.c||0,g})};
  el.querySelector('#rcEdit').onclick=()=>refEdit(x.n);
  if(el.querySelector('#rcDel'))el.querySelector('#rcDel').onclick=()=>{const f=foodState();f.ref=refState().filter(q=>fnorm(q.n)!==fnorm(x.n));save();closeSheet();renderRef();toast(x.edited?'Вернул значения общей базы':'Удалено из справочника')}})}
/* правка или новая позиция */
function refEdit(name){const x=name?refGet(name):null;const o=x||{n:FR.q.trim(),k:'',p:'',f:'',c:'',g:100,kind:'d'};const pf=v=>parseFloat(String(v).replace(',','.'))||0;let ph=x&&x.my?refPh(x.n):'',phCh=false;
 sheet(`<h2>${x?'Изменить позицию':'Своя позиция'}</h2><label class="f">Название</label><input id="reN" value="${esc(o.n||'')}" placeholder="Например: манты домашние" ${x&&!x.my||x&&x.edited?'readonly':''}>
 <label class="f">Что это</label><div class="seg" id="reKind">${Object.keys(FR_KIND).map(k=>`<button data-rk="${k}" class="${(o.kind||'p')===k?'on':''}">${FR_KIND[k][0]} ${FR_KIND[k][1]}</button>`).join('')}</div>
 <label class="f">Калории на 100 г (мл)</label><input id="reK" type="number" inputmode="decimal" value="${o.k}">
 <div class="grid3"><div><label class="f">Белки, г</label><input id="reP" type="number" inputmode="decimal" value="${o.p}"></div><div><label class="f">Жиры, г</label><input id="reF" type="number" inputmode="decimal" value="${o.f==null?'':o.f}"></div><div><label class="f">Углеводы, г</label><input id="reC" type="number" inputmode="decimal" value="${o.c==null?'':o.c}"></div></div>
 <label class="f">Обычная порция, г (мл)</label><input id="reG" type="number" inputmode="decimal" value="${o.g||100}">
 <label class="f">Фото</label><div class="row" style="gap:10px"><span id="rePh" style="width:64px;height:64px;border-radius:16px;flex:none;display:grid;place-items:center;background:var(--card2);font-size:24px;overflow:hidden">🍽</span><div class="sp"><div class="row wrapf" style="gap:8px"><button class="chip" id="rePhCam">📷 Снять</button><button class="chip" id="rePhGal">🖼 Из галереи</button><button class="chip hidden" id="rePhDel">Убрать</button></div><div class="mut xs" style="margin-top:6px">Фото остаётся на телефоне.</div></div></div><input type="file" id="rePhF1" accept="image/*" capture="environment" class="hidden"><input type="file" id="rePhF2" accept="image/*" class="hidden">
 <div class="mut xs" style="margin-top:10px">Значения смотри на упаковке или посчитай по рецепту. Дальше при выборе этой позиции подставятся они.</div>
 <button class="btn" id="reOk" style="margin-top:14px">Сохранить</button><button class="btn sec" data-close style="margin-top:10px">Отмена</button>`,el=>{
  const draw=()=>{el.querySelector('#rePh').innerHTML=ph?`<img src="${ph}" alt="" style="width:100%;height:100%;object-fit:cover">`:'🍽';el.querySelector('#rePhDel').classList.toggle('hidden',!ph)};draw();
  el.querySelector('#reKind').onclick=e=>{const b=e.target.closest('[data-rk]');if(b)el.querySelectorAll('[data-rk]').forEach(q=>q.classList.toggle('on',q===b))};
  el.querySelector('#rePhCam').onclick=()=>el.querySelector('#rePhF1').click();el.querySelector('#rePhGal').onclick=()=>el.querySelector('#rePhF2').click();el.querySelector('#rePhDel').onclick=()=>{ph='';phCh=true;draw()};
  el.querySelector('#rePhF1').onchange=el.querySelector('#rePhF2').onchange=async e=>{const fl=e.target.files[0];e.target.value='';if(!fl)return;try{const m=await snapMini(await snapShrink(fl));if(!m)throw 0;ph=m;phCh=true;draw()}catch(z){toast('Не получилось прочитать фото')}};
  el.querySelector('#reOk').onclick=()=>{const n=el.querySelector('#reN').value.trim().slice(0,60),k=pf(el.querySelector('#reK').value);if(n.length<2){toast('Впиши название');return}if(!(k>=0)||el.querySelector('#reK').value===''){toast('Укажи калории на 100 г');return}
   const L=refState();if(!x&&L.some(q=>fnorm(q.n)===fnorm(n))){toast('Такая позиция уже есть в твоём справочнике');return}
   let r=L.find(q=>fnorm(q.n)===fnorm(x?x.n:n));if(!r){r={id:uid(),n:x?x.n:n};L.unshift(r)}if(x&&x.my&&!x.edited)r.n=n;
   Object.assign(r,{k:Math.round(k*10)/10,p:Math.round(pf(el.querySelector('#reP').value)*10)/10,f:Math.round(pf(el.querySelector('#reF').value)*10)/10,c:Math.round(pf(el.querySelector('#reC').value)*10)/10,g:Math.round(pf(el.querySelector('#reG').value))||100,kind:(el.querySelector('#reKind .on')||{dataset:{rk:'p'}}).dataset.rk,ts:Date.now()});
   if(x&&x.al)r.al=x.al;if(phCh){if(ph){r.ph=r.ph||'r'+uid();snapTh(r.ph,ph)}else delete r.ph}
   foodState().ref=L.slice(0,400);save();closeSheet();if($('fref').classList.contains('on'))renderRef();toast('Сохранено в твоём справочнике');refCard(r.n)}})}
$('fref').addEventListener('click',e=>{let b;if(e.target.closest('#frBack'))closeFull('fref');else if(e.target.closest('#frAdd'))refEdit();else if((b=e.target.closest('[data-frt]'))){FR.tab=b.dataset.frt;document.querySelectorAll('#frTabs button').forEach(q=>q.classList.toggle('on',q===b));$('frList').innerHTML=refRows();if(typeof artPass==='function')artPass()}else if((b=e.target.closest('[data-rf]')))refCard(b.dataset.rf)});
$('fref').addEventListener('input',e=>{if(e.target.id==='frQ'){FR.q=e.target.value;$('frList').innerHTML=refRows();if(typeof artPass==='function')artPass()}});
/* вход: кнопка на экране питания; объединение при синхронизации: по названию, новее побеждает */
{const rf=renderFood;renderFood=function(){rf.apply(this,arguments);try{const a=document.querySelector('#food [data-blk=add]');if(a&&!a.querySelector('#fdRef'))a.insertAdjacentHTML('beforeend',`<button class="btn sec s" id="fdRef" style="margin-top:10px;width:100%">📖 Справочник еды, блюд и напитков</button>`)}catch(e){}}}
document.addEventListener('click',e=>{if(e.target.closest('#fdRef'))openRef()});
{const mg=merge;merge=function(server,local){const m=mg.apply(this,arguments);try{const a=((server.food||{}).ref)||[],b=((local.food||{}).ref)||[];if(a.length||b.length){const M=new Map();a.concat(b).forEach(x=>{const k=fnorm(x.n),o=M.get(k);if(!o||(x.ts||0)>=(o.ts||0))M.set(k,x)});m.food=m.food||{};m.food.ref=[...M.values()]}}catch(e){}return m}}
