/* ===== Запись еды (Rufat 20.12): запись = выбор позиции из справочника + количество.
   Калории и БЖУ в записи только для чтения; вес порции и штуки, вид, привычки, фото позиции живут в справочнике.
   Фото в записи = снимок съеденного. Количество записи справочник не меняет. ===== */
const REC_LIKE=[['😖','фу','#ef4444'],['🙁','так себе','#f5683c'],['😐','норм','#f5a623'],['🙂','вкусно','#58b947'],['😍','обожаю','#ec6ead']],REC_FULL=[['😟','голоден','#f5683c'],['🙂','немного','#f5a623'],['😊','сыт','#58b947'],['🥴','переел','#8b6cf0']];
const REC_U={g:['г',1],kg:['кг',1000],ml:['мл',1],l:['л',1000],pc:['шт',0],por:['порц.',0]};
/* единицы для позиции: напитки в мл и л, остальное в г и кг; шт если в справочнике есть вес штуки; порции всегда */
function recUnits(R){if(R.auto)return['por'].concat(R.pc>0?[]:[]);const w=R.kind==='n'?['ml','l']:['g','kg'];if(R.pc>0)w.push('pc');w.push('por');return w}
function recGrams(R,u,a){if(R.auto)return 0;return u==='pc'?a*(R.pc||0):u==='por'?a*(R.g||100):a*REC_U[u][1]}
function recVals(R,u,a){if(R.auto){const m=u==='por'?a:a;return{kcal:R.k*m,p:R.p*m,f:(R.f||0)*m,c:(R.c||0)*m,g:0,q:m}}const g=recGrams(R,u,a),m=g/100;return{kcal:R.k*m,p:R.p*m,f:(R.f||0)*m,c:(R.c||0)*m,g}}
const recR1=v=>Math.round(v*10)/10;
/* позиция справочника для записи; у старых записей без позиции строим временную по самой записи */
function recRefOf(it){const r=it&&it.n?refGet(it.n):null;if(r)return Object.assign({},r);if(!it)return null;
 if(it.k100)return{n:it.n,k:it.k100,p:it.p100||0,f:it.f100||0,c:it.c100||0,g:it.g||100,kind:foodIsDrink(it.n)?'n':'d',tmp:1};
 if(it.g>0&&it.kcal>0){const per=v=>recR1((+v||0)*100/it.g);return{n:it.n,k:per(it.kcal),p:per(it.p),f:per(it.f),c:per(it.c),g:it.g,kind:foodIsDrink(it.n)?'n':'d',tmp:1}}
 const q=it.q||1;return{n:it.n,k:recR1((+it.kcal||0)/q),p:recR1((+it.p||0)/q),f:recR1((+it.f||0)/q),c:recR1((+it.c||0)/q),auto:1,kind:foodIsDrink(it.n)?'n':'d',tmp:1}}
function recPic(R,sz){const ph=refPh(R.n),K=FR_KIND[R.kind||'d']||FR_KIND.d;return ph?`<img src="${ph}" alt="" style="width:${sz}px;height:${sz}px;border-radius:${sz/3.5}px;object-fit:cover;flex:none">`:`<span class="tpi" style="width:${sz}px;height:${sz}px;border-radius:${sz/3.5}px;background:${K[2]};font-size:${sz/2.2}px;flex:none">${K[0]}</span>`}
/* шаг 1: выбор позиции из справочника */
let RECQ='';
function recPick(opt){opt=opt||{};window.REC_DRAFT=null;const f=foodState();
 const list=()=>{const tk=fnorm(RECQ).split(/\s+/).filter(Boolean);let L;if(tk.length)L=refAll().filter(x=>{const na=fnorm(x.n)+' '+fnorm(x.al||'');return tk.every(t=>na.includes(t))}).sort((a,b)=>(refStarred(b.n)?2:0)+(b.my?1:0)-(refStarred(a.n)?2:0)-(a.my?1:0)||a.n.length-b.n.length);
  else{const seen=new Set(),out=[];const put=x=>{if(x&&!seen.has(fnorm(x.n))){seen.add(fnorm(x.n));out.push(x)}};f.star.forEach(s=>put(refGet(s.n)));{const hide=f.favHide||[];f.fav.filter(q=>!hide.includes(q.n)).slice(0,S.settings.favN||10).forEach(q=>put(refGet(q.n)||recRefOf({n:q.n,kcal:q.kcal,p:q.p,f:q.f,c:q.cb,g:q.g})))}refState().slice(0,20).forEach(x=>put(refGet(x.n)));L=out}
  return L.slice(0,40)};
 const tile=x=>`<button class="tl" data-rcp="${esc(x.n)}" style="--c:${(FR_KIND[x.kind]||FR_KIND.d)[2]};text-align:left;position:relative;display:flex;flex-direction:column;align-items:flex-start">${recPic(x,40)}<b style="display:block;font-size:15px;margin-top:6px;line-height:1.2">${refStarred(x.n)?'<span style="color:#f5a623">★</span> ':''}${esc(x.n)}</b><span class="mut xs" style="margin-top:auto;padding-top:4px">${num(x.k)} ккал ${x.auto?'на порцию':'на 100 '+(x.kind==='n'?'мл':'г')}</span></button>`;
 const draw=el=>{const L=list();el._L=L;el.querySelector('#rcpL').innerHTML=L.length?`<div class="tlg">${L.map(tile).join('')}</div>`:!RECQ.trim()?'':`<div class="mut sm" style="margin:12px 0">В справочнике такого нет. Добавь позицию, и она сразу попадёт в запись.</div>`;if(typeof artPass==='function')artPass()};
 sheet(`<h2>Что съел</h2><input id="rcpQ" placeholder="Поиск по справочнику" value="${esc(RECQ)}" autocomplete="off"><div class="mut xs" style="margin-top:6px">${RECQ?'':'Избранное, частое и твои позиции. Начни писать, чтобы искать по всему справочнику.'}</div><div id="rcpL"></div>
  <button class="btn sec" id="rcpNew" style="margin-top:12px">＋ Новая позиция в справочник</button><button class="btn sec" data-close style="margin-top:10px">Отмена</button>`,el=>{draw(el);const q=el.querySelector('#rcpQ');
  q.oninput=()=>{RECQ=q.value;draw(el)};
  el.querySelector('#rcpL').onclick=e=>{const b=e.target.closest('[data-rcp]');if(!b)return;const x=(el._L||[]).find(q=>q.n===b.dataset.rcp)||{n:b.dataset.rcp};RECQ='';foodEdit(-1,refGet(x.n)?{n:x.n}:Object.assign({},x))};
  el.querySelector('#rcpNew').onclick=()=>{FR.q=RECQ;const ml=window.REC_ML;refEdit(null,n=>{RECQ='';window.REC_ML=ml;foodEdit(-1,{n})})}})}
/* шаг 2: запись (новая или правка) */
foodEdit=function(k,pre){const x=foodDay(FD);const it=k>=0?x.items[k]:null;
 if(!it&&!(pre&&pre.n)){recPick();return}
 let R=it?recRefOf(it):refGet(pre.n);if(!R){if(pre&&pre.k>=0)R={n:pre.n,k:pre.k,p:pre.p||0,f:pre.f||0,c:pre.c||0,g:pre.g||100,auto:pre.auto,kind:foodIsDrink(pre.n)?'n':'d',tmp:1};else{recPick();return}}R=Object.assign({},R);
 const U=recUnits(R);let u=it&&it.u&&U.includes(it.u)?it.u:R.auto?'por':U[0],a;
 const KP=window.REC_KEEP;window.REC_KEEP=null;if(KP&&KP.n===R.n&&U.includes(KP.u)){u=KP.u;a=KP.a}else if(it){if(R.auto)a=it.q||1;else if(it.u&&it.a>0&&U.includes(it.u))a=it.a;else{u=U[0];a=it.g>0?it.g:(R.g||100)}}else a=R.auto?1:(R.g||100);
 let ph=it&&it.ph&&String(it.ph).startsWith('m')?snapTh(it.ph):'',phCh=false;
 const ml0=it?foodMl(it):window.REC_ML||foodMlAuto(hhmm(new Date()));window.REC_ML=null;
 const hb=hbOf(R),K=FR_KIND[R.kind||'d']||FR_KIND.d,u100=R.kind==='n'?'мл':'г';
 sheet(`<h2>${it?'Изменить запись':'Записать'}</h2>
  <div class="card" style="margin:8px 0 0;--c:${K[2]};background:${mixA(K[2],10)}"><div class="row" style="gap:12px"><button id="recOpen" class="row sp" style="gap:12px;text-align:left;background:none;border:0;padding:0;color:inherit;font:inherit;cursor:pointer">${recPic(R,56)}<div class="sp"><b style="font-size:18px">${esc(R.n)}${R.tmp?'':' <span class="mut">›</span>'}</b><div class="mut xs">${K[0]} ${K[1]} · ${R.auto?'на порцию':'на 100 '+u100}: ${num(R.k)} ккал · Б ${num(R.p)} · Ж ${num(R.f||0)} · У ${num(R.c||0)}</div>
   <div class="mut xs">${R.auto?'вес порции не указан':'порция '+(R.g||100)+' '+u100}${R.pc>0?' · 1 шт '+R.pc+' '+u100:''}</div></div></button>${R.tmp?'':`<button class="ib" id="recStar" aria-label="Избранное" style="font-size:22px;color:${refStarred(R.n)?'#f5a623':'var(--mut)'}">${refStarred(R.n)?'★':'☆'}</button>`}</div>
   ${hb.length?`<div class="row wrapf" style="gap:6px;margin-top:8px">${hb.map(q=>`<span class="chip on bad" style="pointer-events:none">${HB_BAD[q][0]} ${q==='sweet'?'Сладкое':q==='soda'?'Газировка':HB_BAD[q][1]}</span>`).join('')}</div>`:''}
   ${R.tmp?`<div class="tip" style="margin-top:10px">Этой позиции нет в справочнике. Добавь её, чтобы выбирать дальше и менять вид, привычки и фото. <button class="lnk" id="recToRef">Добавить в справочник</button></div>`:`<button class="lnk" id="recEditRef" style="margin-top:8px">✎ Изменить в справочнике</button>`}</div>
  <label class="f">Сколько</label><div class="row" style="gap:8px"><button class="btn sec s" id="recM" style="width:52px">−</button><input id="recA" type="number" inputmode="decimal" data-ng-off value="${recR1(a)}" style="flex:1;text-align:center;font-size:20px;margin:0"><button class="btn sec s" id="recP" style="width:52px">＋</button></div>
  <div class="seg" id="recU" style="margin-top:8px">${U.map(q=>`<button data-ru="${q}" class="${q===u?'on':''}">${q==='por'?'порции':REC_U[q][0]}</button>`).join('')}</div>
  <div class="tlg" id="recSum" style="grid-template-columns:repeat(4,1fr)"></div>
  <label class="f">Приём пищи</label><div class="row wrapf" id="feMl" style="gap:6px">${FOOD_ML.map(([m,n,i])=>`<button class="chip ${m===ml0?'on':''}" data-ml="${m}">${i} ${n}</button>`).join('')}</div>
  <div class="grid2"><div><label class="f">Дата</label><input id="feD" type="date" value="${FD}" max="${today()}"></div><div><label class="f">Время</label><input id="feT" type="time" value="${(it&&foodItT(it))||hhmm(new Date())}"></div></div>
  <label class="f">Фото съеденного</label><div class="row" style="gap:10px"><span id="recPh" style="width:64px;height:64px;border-radius:16px;flex:none;display:grid;place-items:center;background:var(--card2);font-size:24px;overflow:hidden">📷</span><div class="row wrapf sp" style="gap:8px"><button class="chip" id="recPhCam">📷 Снять</button><button class="chip" id="recPhGal">🖼 Из галереи</button><button class="chip hidden" id="recPhDel">Убрать</button></div></div><input type="file" id="recPhF1" accept="image/*" capture="environment" class="hidden"><input type="file" id="recPhF2" accept="image/*" class="hidden">
  <label class="f">Насколько понравилось</label><div class="tlg" id="recLk" style="grid-template-columns:repeat(5,1fr);gap:6px;margin-top:4px">${REC_LIKE.map((q,i)=>`<button class="tl ${it&&it.like===i+1?'on':''}" data-lk="${i+1}" style="--c:${q[2]};padding:8px 2px;text-align:center"><span style="font-size:26px">${q[0]}</span><span class="mut xs" style="display:block">${q[1]}</span></button>`).join('')}</div>
  <label class="f">Сытость после еды</label><div class="tlg" id="recFl" style="grid-template-columns:repeat(4,1fr);gap:6px;margin-top:4px">${REC_FULL.map((q,i)=>`<button class="tl ${it&&it.full===i+1?'on':''}" data-fl="${i+1}" style="--c:${q[2]};padding:8px 2px;text-align:center"><span style="font-size:26px">${q[0]}</span><span class="mut xs" style="display:block">${q[1]}</span></button>`).join('')}</div>
  <label class="f">Примечание</label><textarea id="recNote" rows="2" maxlength="300" placeholder="Например: ел в кафе, тяжело после" style="width:100%">${esc(it&&it.note||'')}</textarea>
  <button class="btn" id="feOk" style="margin-top:16px">${it?'Сохранить':'Записать'}</button>${it?`<div class="grid2" style="margin-top:10px"><button class="btn sec" id="feDel" style="color:var(--bad)">Удалить</button><button class="btn sec" data-close>Отмена</button></div>`:`<div class="grid2" style="margin-top:10px"><button class="btn sec" id="recBack">‹ Другая позиция</button><button class="btn sec" data-close>Отмена</button></div>`}`,el=>{
  const A=el.querySelector('#recA');const val=()=>{const v=parseFloat(String(A.value).replace(',','.'));return v>0?v:0};
  const step=()=>u==='kg'||u==='l'?0.1:u==='pc'||u==='por'?(R.auto?0.5:0.5):R.kind==='n'?50:10;
  const draw=()=>{const V=recVals(R,u,val());el.querySelector('#recSum').innerHTML=[['🔥','#f5683c',Math.round(V.kcal),'ккал'],['🥩','#ec6ead',recR1(V.p),'белки'],['🧈','#f5a623',recR1(V.f),'жиры'],['🍞','#58b947',recR1(V.c),'углев.']].map(q=>`<div class="tl" style="--c:${q[1]};padding:8px;text-align:center"><b style="font-size:17px">${num(q[2])}</b><span class="mut xs" style="display:block">${q[3]}</span></div>`).join('')+(V.g&&u!=='g'&&u!=='ml'?`<div class="mut xs" style="grid-column:1/5;text-align:center">= ${Math.round(V.g)} ${u100}</div>`:'')};draw();
  A.oninput=draw;el.querySelector('#recM').onclick=()=>{A.value=recR1(Math.max(step(),val()-step()));draw()};el.querySelector('#recP').onclick=()=>{A.value=recR1(val()+step());draw()};
  el.querySelector('#recU').onclick=e=>{const b=e.target.closest('[data-ru]');if(!b||b.dataset.ru===u)return;const g=recGrams(R,u,val());u=b.dataset.ru;el.querySelectorAll('#recU [data-ru]').forEach(q=>q.classList.toggle('on',q===b));
   if(!R.auto){const per=u==='pc'?R.pc:u==='por'?(R.g||100):REC_U[u][1];A.value=recR1(g/per)}draw()};
  const M=el.querySelector('#feMl'),T=el.querySelector('#feT');M.onclick=e=>{const b=e.target.closest('[data-ml]');if(b){M.dataset.man='1';M.querySelectorAll('[data-ml]').forEach(q=>q.classList.toggle('on',q===b))}};T.onchange=()=>{if(!M.dataset.man&&!it){const m=foodMlAuto(T.value);M.querySelectorAll('[data-ml]').forEach(q=>q.classList.toggle('on',q.dataset.ml===m))}};
  const pd=()=>{el.querySelector('#recPh').innerHTML=ph?`<img src="${ph}" alt="" style="width:100%;height:100%;object-fit:cover">`:'📷';el.querySelector('#recPhDel').classList.toggle('hidden',!ph)};pd();
  el.querySelector('#recPhCam').onclick=()=>el.querySelector('#recPhF1').click();el.querySelector('#recPhGal').onclick=()=>el.querySelector('#recPhF2').click();el.querySelector('#recPhDel').onclick=()=>{ph='';phCh=true;pd()};
  el.querySelector('#recPhF1').onchange=el.querySelector('#recPhF2').onchange=async e=>{const fl=e.target.files[0];e.target.value='';if(!fl)return;try{const m=await snapMini(await snapShrink(fl));if(!m)throw 0;ph=m;phCh=true;pd()}catch(z){toast('Не получилось прочитать фото')}};
  let lk=it&&it.like||0,fl=it&&it.full||0;el.querySelector('#recLk').onclick=e=>{const b=e.target.closest('[data-lk]');if(!b)return;lk=+b.dataset.lk===lk?0:+b.dataset.lk;el.querySelectorAll('#recLk [data-lk]').forEach(q=>q.classList.toggle('on',+q.dataset.lk===lk))};
  el.querySelector('#recFl').onclick=e=>{const b=e.target.closest('[data-fl]');if(!b)return;fl=+b.dataset.fl===fl?0:+b.dataset.fl;el.querySelectorAll('#recFl [data-fl]').forEach(q=>q.classList.toggle('on',+q.dataset.fl===fl))};
  const st=el.querySelector('#recStar');if(st)st.onclick=()=>{const on=refStarTg(R.n);st.textContent=on?'★':'☆';st.style.color=on?'#f5a623':'var(--mut)';toast(on?'В избранном':'Убрано из избранного')};
  const reopen=()=>{const kk=it?x.items.indexOf(it):-1;return n=>{if(kk>=0){it.n=n;foodEdit(kk)}else foodEdit(-1,{n})}};
  el.querySelector('#recOpen').onclick=()=>{if(R.tmp)return;const back=reopen(),keep={n:R.n,u,a:val()||a};window.REC_BACK=()=>{window.REC_KEEP=keep;back(R.n)};refCard(R.n)};
  const er=el.querySelector('#recEditRef');if(er)er.onclick=()=>refEdit(R.n,reopen());
  const tr=el.querySelector('#recToRef');if(tr)tr.onclick=()=>{const L=refState();if(!L.some(q=>fnorm(q.n)===fnorm(R.n)))L.unshift({id:uid(),n:R.n,k:R.k,p:R.p,f:R.f||0,c:R.c||0,g:R.g||100,kind:R.kind,auto:R.auto?1:undefined,ts:Date.now()});save();toast('Добавлено в справочник');reopen()(R.n)};
  const bk=el.querySelector('#recBack');if(bk)bk.onclick=()=>recPick();
  /* правка позиции из окна «Скопировать»: дата, время и приём берутся из того окна, назад возвращает туда же */
  if(window.REC_DRAFT&&!it&&window.REC_DRAFT.n===R.n){['#feMl','#feD','#feT'].forEach(q=>{const n=el.querySelector(q);const w=q==='#feMl'?n:n.parentNode;w.style.display='none';if(q==='#feMl'&&w.previousElementSibling)w.previousElementSibling.style.display='none'});{const g=el.querySelector('#feD').closest('.grid2');if(g)g.style.display='none'}
   el.querySelector('#feOk').textContent='Готово';const back=()=>{window.REC_DRAFT=null;closeSheet();fcOpen()};if(bk){bk.textContent='‹ Назад';bk.onclick=back}const cl=el.querySelector('#feOk').parentNode.querySelector('[data-close]');if(cl){cl.removeAttribute('data-close');cl.onclick=back}}
  el.querySelector('#feOk').onclick=()=>{const v=val();if(!(v>0)){toast('Укажи количество больше нуля');return}if(u==='pc'&&!(R.pc>0)){toast('Вес штуки не задан в справочнике');return}
   const V=recVals(R,u,v),tm=T.value||hhmm(new Date()),mlb=M.querySelector('.on'),ml=mlb?mlb.dataset.ml:foodMlAuto(tm);
   const z=it||{id:uid()};['g','q','u','a','k100','p100','f100','c100','hb','f','c','like','full','note','fb','sg','sl'].forEach(q=>delete z[q]);{const nt=el.querySelector('#recNote').value.trim().slice(0,300);if(lk)z.like=lk;if(fl)z.full=fl;if(nt)z.note=nt}
   Object.assign(z,{n:R.n,kcal:Math.round(V.kcal),p:Math.round(V.p),f:Math.round(V.f),c:Math.round(V.c),t:tm,ml,u,a:recR1(v)});
   if(R.auto)z.q=recR1(V.q);else Object.assign(z,{g:Math.round(V.g),k100:R.k,p100:R.p,f100:R.f||0,c100:R.c||0});
   if(phCh){if(ph){const id=z.ph&&String(z.ph).startsWith('m')?z.ph:'m'+uid();snapTh(id,ph);z.ph=id}else delete z.ph}
   {const DR=window.REC_DRAFT;if(DR&&!it&&DR.n===R.n){window.REC_DRAFT=null;closeSheet();DR(z);return}}
   if(!it){x.items.push(z);try{foodFav(z)}catch(e){}}
   const nd=el.querySelector('#feD').value;let D=x;if(nd&&nd!==FD&&nd<=today()){x.items.splice(x.items.indexOf(z),1);D=foodDay(nd);D.items.push(z);toast('Запись перенесена на '+dshort(nd))}
   D.items.sort((a,b)=>(a.t||'')<(b.t||'')?-1:1);save();closeSheet();renderFood();if(!(nd&&nd!==FD))toast(it?'Сохранено':'Записано: '+R.n)};
  const dl=el.querySelector('#feDel');if(dl)dl.onclick=async()=>{if(!(await ask('Удалить запись «'+esc(it.n||'без названия')+'»?','Удалить','Отмена',true)))return;x.items=x.items.filter(q=>q!==it);save();closeSheet();renderFood()}})};
/* справочник: вес штуки, вид плитками, возврат в запись после сохранения */
{const re0=refEdit;refEdit=function(name,next){re0(name);const el=$('sheetIn');const x=name?refGet(name):null;
 const G=el.querySelector('#reG');if(G&&!el.querySelector('#rePc'))G.insertAdjacentHTML('afterend',`<label class="f">Вес 1 штуки, г (если считаешь штуками)</label><input id="rePc" type="number" inputmode="decimal" value="${x&&x.pc>0?x.pc:''}" placeholder="например 60 для яйца">`);
 const KD=el.querySelector('#reKind');if(KD){KD.className='tlg';KD.style.gridTemplateColumns='repeat(3,1fr)';KD.querySelectorAll('[data-rk]').forEach(b=>{const k=b.dataset.rk,F=FR_KIND[k];b.className='tl'+(b.classList.contains('on')?' on':'');b.style.setProperty('--c',F[2]);b.innerHTML=`<i>${F[0]}</i><b style="font-size:15px">${F[1]}</b>`})}
 const ok=el.querySelector('#reOk');if(!ok)return;const h=ok.onclick;ok.onclick=()=>{const nm=(el.querySelector('#reN').value||'').trim(),pc=parseFloat(String((el.querySelector('#rePc')||{}).value||'').replace(',','.'));window.REC_GO=next||null;
  try{h()}finally{window.REC_GO=null}const r=refState().find(q=>fnorm(q.n)===fnorm(x?x.n:nm));if(r){if(pc>0)r.pc=Math.round(pc);else delete r.pc;save()}if(next&&r&&window.REC_WAIT===r.n){window.REC_WAIT=null;next(r.n)}}}}
/* после сохранения в справочнике: обратно в запись (если пришли из неё), иначе карточка позиции */
{const rc0=refCard;refCard=function(name){if(window.REC_GO){window.REC_GO=null;window.REC_WAIT=name;return}const bk=window.REC_BACK;window.REC_BACK=null;rc0(name);
 if(bk)try{const el=$('sheetIn'),ad=el.querySelector('#rcAdd');if(ad){ad.textContent='‹ Назад к записи';ad.onclick=bk}const ed=el.querySelector('#rcEdit');if(ed)ed.onclick=()=>refEdit(name,n=>{bk()})}catch(e){}
 try{const el=$('sheetIn'),h=el.querySelector('h2');const x=refGet(name);if(!h||!x)return;const on=refStarred(x.n);h.insertAdjacentHTML('beforeend',` <button class="ib" id="rcStar" aria-label="Избранное" style="font-size:22px;vertical-align:middle;color:${on?'#f5a623':'var(--mut)'}">${on?'★':'☆'}</button>`);
  el.querySelector('#rcStar').onclick=()=>{const v=refStarTg(x.n);const b=el.querySelector('#rcStar');b.textContent=v?'★':'☆';b.style.color=v?'#f5a623':'var(--mut)';toast(v?'В избранном':'Убрано из избранного');if($('fref').classList.contains('on'))renderRef()};
  if(x.pc>0){const m=el.querySelector('.card .mut.xs');if(m)m.insertAdjacentHTML('afterend',`<div class="mut xs">1 шт: ${x.pc} г</div>`)}}catch(e){}}}
