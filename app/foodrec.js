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
/* количество для поля и записи: кг и л до грамма, штуки и порции до сотых. Раньше всё шло через recR1, и 250 г по кнопке «кг» становились 300 */
const recQ=(u,v)=>{const m=u==='kg'||u==='l'?1000:u==='pc'||u==='por'?100:10;return Math.round(v*m)/m};
/* 6.27: позиция по самой записи. Правка записи считает от её значений (у ИИ и у давних записей они свои), справочник даёт только вид,
   вес порции и штуки; взять из него калории можно кнопкой. k100 берём, если он сходится с калориями записи, иначе делим их на вес */
function recOwn(it,nm){const n=nm||it.n,r=refGet(n),W=r&&!r.auto?r:{},g=+it.g>0?+it.g:0,q=+it.q>0?+it.q:1,o={n,own:1,kind:r?r.kind:foodIsDrink(n)?'n':'d'};if(!r)o.tmp=1;if(Array.isArray(it.hb))o.hb=it.hb;
 [['k','kcal','k100'],['p','p','p100'],['f','f','f100'],['c','c','c100']].forEach(([a,b,h])=>{const v=+it[b]||0,x=it[h];o[a]=!g?v/q:x!=null&&Math.abs(x*g/100-v)<=.55?+x:v*100/g});
 if(!g){o.auto=1;return o}
 /* порцию или штуку в справочнике могли поменять: в записи остаётся тот вес, с которым её сделали */
 const per=(u,x)=>it.u===u&&it.a>0&&!(x>0&&Math.abs(x*it.a-g)<=x*.05+1)?g/it.a:x>0?x:0;o.g=per('por',W.g)||Math.round(g/q);const pc=per('pc',W.pc);if(pc)o.pc=pc;return o}
/* единица и количество, с которыми сделана запись */
function recAmt(R,it){const U=recUnits(R);if(R.auto)return['por',+it.q>0?+it.q:1];if(!(it.u&&it.a>0&&U.includes(it.u)))return[U[0],it.g>0?+it.g:R.g||100];
 /* округлённое количество не сходится с весом записи (0,3 кг при 250 г): верим весу */const per=recGrams(R,it.u,1);return[it.u,it.g>0&&per>0&&Math.round(it.a*per)!==Math.round(it.g)&&Math.abs(it.g/per-it.a)<.06?it.g/per:it.a]}
/* то же количество записи (R,u,v) в единицах позиции справочника Q */
function recAmtRef(Q,R,u,v){if(R.auto)return['por',v];const g=recGrams(R,u,v);if(Q.auto)return['por',u==='por'?v:recQ('por',g/(R.g||100))||1];return recUnits(Q).includes(u)&&Math.abs(recGrams(Q,u,v)-g)<1?[u,v]:[recUnits(Q)[0],g]}
/* записать в z количество v в единицах u. same: количество не трогали, значит всё остаётся до единицы как было в src */
const REC_F=['kcal','p','f','c','g','q','u','a','k100','p100','f100','c100','hb','fb','sg','sl'];
function recFill(z,R,u,v,src,same){if(same){if(z!==src)REC_F.forEach(q=>{if(src[q]!=null)z[q]=src[q];else delete z[q]});return z}
 const V=recVals(R,u,v),o={kcal:Math.round(V.kcal),p:Math.round(V.p),f:Math.round(V.f),c:Math.round(V.c),u,a:recQ(u,v)};if(R.auto)o.q=recQ('por',V.q);else Object.assign(o,{g:Math.round(V.g),k100:recR1(R.k),p100:recR1(R.p),f100:recR1(R.f||0),c100:recR1(R.c||0)});
 if(R.own&&src){/* свои клетчатка, сахар и соль растут вместе с количеством, отметки привычек остаются */const m=R.auto?v/(+src.q>0?+src.q:1):V.g/src.g;['fb','sg','sl'].forEach(q=>{if(src[q]!=null)o[q]=Math.round(src[q]*m*100)/100});if(Array.isArray(src.hb))o.hb=src.hb}
 REC_F.forEach(q=>delete z[q]);return Object.assign(z,o)}
/* позиция справочника для записи; у старых записей без позиции строим временную по самой записи */
function recRefOf(it){const r=it&&it.n?refGet(it.n):null;if(r||!it)return r;const o=recOwn(it);delete o.own;o.tmp=1;['k','p','f','c'].forEach(q=>o[q]=recR1(o[q]));if(o.g)o.g=Math.round(o.g);return o}
function recPic(R,sz){const ph=refPh(R.n),K=FR_KIND[R.kind||'d']||FR_KIND.d;return ph?`<img src="${ph}" alt="" style="width:${sz}px;height:${sz}px;border-radius:${sz/3.5}px;object-fit:cover;flex:none">`:`<span class="tpi" style="width:${sz}px;height:${sz}px;border-radius:${sz/3.5}px;background:${K[2]};font-size:${sz/2.2}px;flex:none">${K[0]}</span>`}
/* шаг 1: выбор позиции из справочника. at — что уже известно о записи: приём ml, время t, черновик keep; идёт параметром до самой записи,
   поэтому закрытое окно ничего не оставляет следующей */
let RECQ='';
function recPick(at){at=at||{};const f=foodState();
 const list=()=>{let L;if(RECQ.trim())L=ffFind(RECQ,refAll(),{add:foodMyAdd});
  else{const seen=new Set(),out=[];const put=x=>{if(x&&!seen.has(fnorm(x.n))){seen.add(fnorm(x.n));out.push(x)}};f.star.forEach(s=>put(refGet(s.n)));{const hide=f.favHide||[];f.fav.filter(q=>!hide.includes(q.n)).slice(0,S.settings.favN||10).forEach(q=>put(refGet(q.n)||recRefOf({n:q.n,kcal:q.kcal,p:q.p,f:q.f,c:q.cb,g:q.g})))}refState().slice(0,20).forEach(x=>put(refGet(x.n)));L=out}
  const o=L.slice(0,40);o.soft=L.soft;return o};
 const tile=x=>`<button class="tl" data-rcp="${esc(x.n)}" style="--c:${(FR_KIND[x.kind]||FR_KIND.d)[2]};text-align:left;position:relative;display:flex;flex-direction:column;align-items:flex-start">${recPic(x,40)}<b style="display:block;font-size:15px;margin-top:6px;line-height:1.2">${refStarred(x.n)?'<span style="color:#f5a623">★</span> ':''}${esc(x.n)}</b><span class="mut xs" style="margin-top:auto;padding-top:4px">${num(x.k)} ккал ${x.auto?'на порцию':'на 100 '+(x.kind==='n'?'мл':'г')+foodPer(x.n)}</span></button>`;
 const draw=el=>{const L=list();el._L=L;el.querySelector('#rcpL').innerHTML=L.length?`${ffSoft(L)}<div class="tlg">${L.map(tile).join('')}</div>`:!RECQ.trim()?'':`<div class="mut sm" style="margin:12px 0">В справочнике такого нет. Добавь позицию, и она сразу попадёт в запись.</div>`;if(typeof artPass==='function')artPass()};
 sheet(`<h2>Что съел</h2><input id="rcpQ" placeholder="Поиск по справочнику" value="${esc(RECQ)}" autocomplete="off"><div class="mut xs" style="margin-top:6px">${RECQ?'':'Избранное, частое и твои позиции. Начни писать, чтобы искать по всему справочнику.'}</div><div id="rcpL"></div>
  ${at.draft?'':'<button class="btn sec" id="rcpAi" style="margin-top:12px">💬 Описать словами</button>'}<button class="btn sec" id="rcpNew" style="margin-top:12px">＋ Новая позиция в справочник</button><button class="btn sec" data-close style="margin-top:10px">Отмена</button>`,el=>{draw(el);const q=el.querySelector('#rcpQ');
  q.oninput=()=>{RECQ=q.value;draw(el)};
  /* еда словами (aifood.js): набранное в поиске идёт в поле, приём и время те же */const ai=el.querySelector('#rcpAi');if(ai)ai.onclick=()=>{const t=RECQ;RECQ='';afText('',FD,{ml:at.ml,t:at.t,draft:t})};
  el.querySelector('#rcpL').onclick=e=>{const b=e.target.closest('[data-rcp]');if(!b)return;const x=(el._L||[]).find(q=>q.n===b.dataset.rcp)||{n:b.dataset.rcp};RECQ='';foodEdit(-1,refGet(x.n)?{n:x.n}:Object.assign({},x),at)};
  el.querySelector('#rcpNew').onclick=()=>{FR.q=RECQ;const nx=n=>{RECQ='';foodEdit(-1,{n},at)};nx.back=()=>recPick(at);refEdit(null,nx)}})}
/* шаг 2: запись (новая или правка). at.own — позиция из окна «Скопировать», at.draft — куда её вернуть, at.nm — новое имя после правки справочника */
foodEdit=function(k,pre,at){at=at||{};const x=foodDay(FD);const it=k>=0?x.items[k]:null,src=it||at.own||null,KP=at.keep||{};
 if(!it&&!(pre&&pre.n)){recPick(at);return}
 const RR=src?refGet(at.nm||src.n):null,byRef=!!(RR&&KP.ref);
 let R=src?(byRef?RR:recOwn(src,at.nm)):refGet(pre.n);if(!R){if(pre&&pre.k>=0)R={n:pre.n,k:pre.k,p:pre.p||0,f:pre.f||0,c:pre.c||0,g:pre.g||100,auto:pre.auto,kind:foodIsDrink(pre.n)?'n':'d',tmp:1};else{recPick(at);return}}
 const U=recUnits(R),[u0,a0]=src&&!byRef?recAmt(R,src):[U[0],R.auto?1:R.g||100];/* вид сменили на «Напиток» или обратно: г становятся мл, введённое число то же */const ku=U.includes(KP.u)?KP.u:{g:'ml',ml:'g',kg:'l',l:'kg'}[KP.u];let u=u0,a=a0;if(KP.n&&fnorm(KP.n)===fnorm(R.n)&&U.includes(ku)&&KP.a>0){u=ku;a=KP.a}
 let ph=KP.phCh?KP.ph:it&&it.ph&&/^[mf]/.test(it.ph)?snapTh(it.ph):'',phCh=!!KP.phCh;
 const ml0=KP.ml||(it?foodMl(it):at.ml||foodMlAuto(hhmm(new Date())));/* время из карточки «приём не записан» */const t0=KP.t||(it&&foodItT(it))||at.t||hhmm(new Date()),lk0=KP.n?KP.lk:it&&it.like,fl0=KP.n?KP.fl:it&&it.full;
 const hb=hbOf(R),K=FR_KIND[R.kind||'d']||FR_KIND.d,u100=R.kind==='n'?'мл':'г';
 sheet(`<h2>${it?'Изменить запись':'Записать'}</h2>
  <div class="card" style="margin:8px 0 0;--c:${K[2]};background:${mixA(K[2],10)}"><div class="row" style="gap:12px"><button id="recOpen" class="row sp" style="gap:12px;text-align:left;background:none;border:0;padding:0;color:inherit;font:inherit;cursor:pointer">${recPic(R,56)}<div class="sp"><b style="font-size:18px">${esc(R.n)}${R.tmp?'':' <span class="mut">›</span>'}</b><div class="mut xs">${K[0]} ${K[1]} · ${R.own?'в записи ':''}${R.auto?'на порцию':'на 100 '+u100+foodPer(R.n)}: ${num(recR1(R.k))} ккал · Б ${num(recR1(R.p))} · Ж ${num(recR1(R.f||0))} · У ${num(recR1(R.c||0))}</div>
   <div class="mut xs">${R.auto?'вес порции не указан':'порция '+recR1(R.g||100)+' '+u100}${R.pc>0?' · 1 шт '+recR1(R.pc)+' '+u100:''}</div></div></button>${R.tmp?'':`<button class="ib" id="recStar" aria-label="Избранное" style="font-size:22px;color:${refStarred(R.n)?'#f5a623':'var(--mut)'}">${refStarred(R.n)?'★':'☆'}</button>`}</div>
   ${hb.length?`<div class="row wrapf" style="gap:6px;margin-top:8px">${hb.map(q=>`<span class="chip on bad" style="pointer-events:none">${HB_BAD[q][0]} ${q==='sweet'?'Сладкое':q==='soda'?'Газировка':HB_BAD[q][1]}</span>`).join('')}</div>`:''}
   ${R.tmp?`<div class="tip" style="margin-top:10px">Этой позиции нет в справочнике. Добавь её, чтобы выбирать дальше и менять вид, привычки и фото. <button class="lnk" id="recToRef">Добавить в справочник</button></div>`:`<button class="lnk" id="recEditRef" style="margin-top:8px">✎ Изменить в справочнике</button>`}</div>
  <label class="f">Сколько</label><div class="row" style="gap:8px"><button class="btn sec s" id="recM" style="width:52px">−</button><input id="recA" type="number" inputmode="decimal" data-ng-off value="${recQ(u,a)}" style="flex:1;text-align:center;font-size:20px;margin:0"><button class="btn sec s" id="recP" style="width:52px">＋</button></div>
  <div class="seg" id="recU" style="margin-top:8px">${U.map(q=>`<button data-ru="${q}" class="${q===u?'on':''}">${q==='por'?'порции':REC_U[q][0]}</button>`).join('')}</div>
  <div class="tlg" id="recSum" style="grid-template-columns:repeat(4,1fr)"></div><div id="recDiff"></div>
  <label class="f">Приём пищи</label><div class="row wrapf" id="feMl" style="gap:6px">${FOOD_ML.map(([m,n,i])=>`<button class="chip ${m===ml0?'on':''}" data-ml="${m}">${i} ${n}</button>`).join('')}</div>
  <div class="grid2"><div><label class="f">Дата</label><input id="feD" type="date" value="${KP.d||FD}" max="${today()}"></div><div><label class="f">Время</label><input id="feT" type="time" value="${t0}"></div></div>
  <label class="f">Фото съеденного</label><div class="row" style="gap:10px"><span id="recPh" style="width:64px;height:64px;border-radius:16px;flex:none;display:grid;place-items:center;background:var(--card2);font-size:24px;overflow:hidden">📷</span><div class="row wrapf sp" style="gap:8px"><button class="chip" id="recPhCam">📷 Снять</button><button class="chip" id="recPhGal">🖼 Из галереи</button><button class="chip hidden" id="recPhDel">Убрать</button></div></div><input type="file" id="recPhF1" accept="image/*" capture="environment" class="hidden"><input type="file" id="recPhF2" accept="image/*" class="hidden">
  <label class="f">Насколько понравилось</label><div class="tlg" id="recLk" style="grid-template-columns:repeat(5,1fr);gap:6px;margin-top:4px">${REC_LIKE.map((q,i)=>`<button class="tl ${lk0===i+1?'on':''}" data-lk="${i+1}" style="--c:${q[2]};padding:8px 2px;text-align:center"><span style="font-size:26px">${q[0]}</span><span class="mut xs" style="display:block">${q[1]}</span></button>`).join('')}</div>
  <label class="f">Сытость после еды</label><div class="tlg" id="recFl" style="grid-template-columns:repeat(4,1fr);gap:6px;margin-top:4px">${REC_FULL.map((q,i)=>`<button class="tl ${fl0===i+1?'on':''}" data-fl="${i+1}" style="--c:${q[2]};padding:8px 2px;text-align:center"><span style="font-size:26px">${q[0]}</span><span class="mut xs" style="display:block">${q[1]}</span></button>`).join('')}</div>
  <label class="f">Примечание</label><textarea id="recNote" rows="2" maxlength="300" placeholder="Например: ел в кафе, тяжело после" style="width:100%">${esc((KP.n?KP.note:it&&it.note)||'')}</textarea>
  <button class="btn" id="feOk" style="margin-top:16px">${it?'Сохранить':'Записать'}</button>${it?`<div class="grid2" style="margin-top:10px"><button class="btn sec" id="feDel" style="color:var(--bad)">Удалить</button><button class="btn sec" data-close>Отмена</button></div>`:`<div class="grid2" style="margin-top:10px"><button class="btn sec" id="recBack">‹ Другая позиция</button><button class="btn sec" data-close>Отмена</button></div>`}`,el=>{
  const A=el.querySelector('#recA');/* X: точное количество за показанным числом: 250 г из 300 это 0,83 порции в поле, но по-прежнему 250 г */let X=a;const val=()=>{const v=parseFloat(String(A.value).replace(',','.'));return v>0?(v===recQ(u,X)?X:v):0};
  const step=()=>u==='kg'||u==='l'?0.1:u==='pc'||u==='por'?(R.auto?0.5:0.5):R.kind==='n'?50:10;
  /* количество то же, что в записи: показываем и сохраняем её числа как есть */
  const same=()=>!!R.own&&u===u0&&recQ(u,val())===recQ(u0,a0),cur=()=>same()?{kcal:+src.kcal||0,p:+src.p||0,f:+src.f||0,c:+src.c||0,g:R.auto?0:+src.g||0}:recVals(R,u,val());el._rec=()=>recFill({n:R.n},R,u,val(),src,same());
  const bju=V=>`${num(Math.round(V.kcal))} ккал · Б ${num(Math.round(V.p))} · Ж ${num(Math.round(V.f))} · У ${num(Math.round(V.c))}`;
  /* значения справочника разошлись с записью: разница и кнопка, сами по себе калории записи не меняются */
  const diff=()=>{const D=el.querySelector('#recDiff');if(!RR||!(val()>0)){D.innerHTML='';return}const V=cur();
   if(byRef){D.innerHTML=`<div class="tip" style="margin-top:8px"><div>Взято из справочника.<br>Было: ${bju({kcal:+src.kcal||0,p:+src.p||0,f:+src.f||0,c:+src.c||0})}<br>Стало: <b>${bju(V)}</b></div><button class="lnk" id="recAsWas">Вернуть как было</button></div>`;return}
   const N=recVals(RR,...recAmtRef(RR,R,u,val()));if(Math.abs(N.kcal-V.kcal)<1.5&&['p','f','c'].every(q=>Math.abs(N[q]-V[q])<1)){D.innerHTML='';return}
   D.innerHTML=`<div class="tip" style="margin-top:8px"><div>В справочнике сейчас другие значения.<br>В записи: ${bju(V)}<br>По справочнику: <b>${bju(N)}</b></div><button class="lnk" id="recFromRef">↻ Обновить по справочнику</button></div>`};
  el.querySelector('#recDiff').onclick=e=>{const up=e.target.closest('#recFromRef');if(!up&&!e.target.closest('#recAsWas'))return;const kp=snap(),top=el.scrollTop;delete kp.u;kp.ref=0;if(up){[kp.u,kp.a]=recAmtRef(RR,R,u,val());kp.ref=1}foodEdit(k,pre,Object.assign({},at,{keep:kp}));$('sheetIn').scrollTop=top};
  const draw=()=>{const V=cur();diff();el.querySelector('#recSum').innerHTML=[['🔥','#f5683c',Math.round(V.kcal),'ккал'],['🥩','#ec6ead',recR1(V.p),'белки'],['🧈','#f5a623',recR1(V.f),'жиры'],['🍞','#58b947',recR1(V.c),'углев.']].map(q=>`<div class="tl" style="--c:${q[1]};padding:8px;text-align:center"><b style="font-size:17px">${num(q[2])}</b><span class="mut xs" style="display:block">${q[3]}</span></div>`).join('')+(V.g&&u!=='g'&&u!=='ml'?`<div class="mut xs" style="grid-column:1/5;text-align:center">= ${Math.round(V.g)} ${u100}</div>`:'')};draw();
  A.oninput=draw;el.querySelector('#recM').onclick=()=>{A.value=recQ(u,Math.max(step(),val()-step()));draw()};el.querySelector('#recP').onclick=()=>{A.value=recQ(u,val()+step());draw()};
  el.querySelector('#recU').onclick=e=>{const b=e.target.closest('[data-ru]');if(!b||b.dataset.ru===u)return;const g=same()&&+src.g>0?+src.g:recGrams(R,u,val());u=b.dataset.ru;el.querySelectorAll('#recU [data-ru]').forEach(q=>q.classList.toggle('on',q===b));
   if(!R.auto){const per=u==='pc'?R.pc:u==='por'?(R.g||100):REC_U[u][1];X=g/per;A.value=recQ(u,X)}draw()};
  const M=el.querySelector('#feMl'),T=el.querySelector('#feT');if(KP.man)M.dataset.man='1';M.onclick=e=>{const b=e.target.closest('[data-ml]');if(b){M.dataset.man='1';M.querySelectorAll('[data-ml]').forEach(q=>q.classList.toggle('on',q===b))}};T.onchange=()=>{if(!M.dataset.man&&!it){const m=foodMlAuto(T.value);M.querySelectorAll('[data-ml]').forEach(q=>q.classList.toggle('on',q.dataset.ml===m))}};
  const pd=()=>{el.querySelector('#recPh').innerHTML=ph?`<img src="${ph}" alt="" style="width:100%;height:100%;object-fit:cover">`:'📷';el.querySelector('#recPhDel').classList.toggle('hidden',!ph)};pd();
  el.querySelector('#recPhCam').onclick=()=>el.querySelector('#recPhF1').click();el.querySelector('#recPhGal').onclick=()=>el.querySelector('#recPhF2').click();el.querySelector('#recPhDel').onclick=()=>{ph='';phCh=true;pd()};
  el.querySelector('#recPhF1').onchange=el.querySelector('#recPhF2').onchange=async e=>{const fl=e.target.files[0];e.target.value='';if(!fl)return;try{const m=await snapMini(await snapShrink(fl));if(!m)throw 0;ph=m;phCh=true;pd()}catch(z){toast('Не получилось прочитать фото')}};
  let lk=lk0||0,fl=fl0||0;el.querySelector('#recLk').onclick=e=>{const b=e.target.closest('[data-lk]');if(!b)return;lk=+b.dataset.lk===lk?0:+b.dataset.lk;el.querySelectorAll('#recLk [data-lk]').forEach(q=>q.classList.toggle('on',+q.dataset.lk===lk))};
  el.querySelector('#recFl').onclick=e=>{const b=e.target.closest('[data-fl]');if(!b)return;fl=+b.dataset.fl===fl?0:+b.dataset.fl;el.querySelectorAll('#recFl [data-fl]').forEach(q=>q.classList.toggle('on',+q.dataset.fl===fl))};
  const st=el.querySelector('#recStar');if(st)st.onclick=()=>{const on=refStarTg(R.n);st.textContent=on?'★':'☆';st.style.color=on?'#f5a623':'var(--mut)';toast(on?'В избранном':'Убрано из избранного')};
  /* черновик: всё, что уже введено. С ним окно открывается заново после справочника, сохранил там что-то или отменил */
  const snap=()=>({n:R.n,ref:byRef?1:0,u,a:val()||a,ml:(M.querySelector('.on')||{dataset:{}}).dataset.ml,man:M.dataset.man,d:el.querySelector('#feD').value,t:T.value,note:el.querySelector('#recNote').value,ph,phCh,lk,fl});
  const reopen=()=>{const kp=snap(),f=n=>{const kk=it?x.items.indexOf(it):-1,p=n===R.n?pre:{n};foodEdit(kk,p||{n},Object.assign({},at,{keep:Object.assign(kp,{n}),nm:n}))};f.back=()=>f(R.n);return f};
  el.querySelector('#recOpen').onclick=()=>{if(R.tmp)return;window.REC_BACK=reopen();refCard(R.n)};
  const er=el.querySelector('#recEditRef');if(er)er.onclick=()=>refEdit(R.n,reopen());
  const tr=el.querySelector('#recToRef');if(tr)tr.onclick=()=>{const f=reopen();refAddTmp(R);toast('Добавлено в справочник');f(R.n)};
  const bk=el.querySelector('#recBack');if(bk)bk.onclick=()=>recPick({ml:at.ml,t:at.t,keep:snap()});
  /* правка позиции из окна «Скопировать»: дата, время и приём берутся из того окна, назад возвращает туда же */
  if(at.draft&&!it){['#feMl','#feD','#feT'].forEach(q=>{const n=el.querySelector(q);const w=q==='#feMl'?n:n.parentNode;w.style.display='none';if(q==='#feMl'&&w.previousElementSibling)w.previousElementSibling.style.display='none'});{const g=el.querySelector('#feD').closest('.grid2');if(g)g.style.display='none'}
   el.querySelector('#feOk').textContent='Готово';const back=()=>{closeSheet();fcOpen()};if(bk){bk.textContent='‹ Назад';bk.onclick=back}const cl=el.querySelector('#feOk').parentNode.querySelector('[data-close]');if(cl){cl.removeAttribute('data-close');cl.onclick=back}}
  el.querySelector('#feOk').onclick=()=>{const v=val();if(!(v>0)&&!same()){toast('Укажи количество больше нуля');return}/* явная опечатка: больше 5 кг (5 л) или 30 порций за один приём */if(!same()&&(R.auto?v>30:recGrams(R,u,v)>5000)){toast(R.auto?'Слишком много порций: проверь количество':'Слишком много: за один раз не больше 5 '+(R.kind==='n'?'л':'кг')+'. Проверь количество');return}if(u==='pc'&&!(R.pc>0)){toast('Вес штуки не задан в справочнике');return}
   const tm=T.value||hhmm(new Date()),mlb=M.querySelector('.on'),ml=mlb?mlb.dataset.ml:foodMlAuto(tm);
   const z=it||{id:uid()},eq=same();['like','full','note'].forEach(q=>delete z[q]);{const nt=el.querySelector('#recNote').value.trim().slice(0,300);if(lk)z.like=lk;if(fl)z.full=fl;if(nt)z.note=nt}
   recFill(z,R,u,v,src,eq);Object.assign(z,{n:R.n,t:tm,ml});
   if(phCh){if(ph){/* f…: одно фото на все блюда снимка, у этого блюда теперь своё */const o=z.ph,id=o&&String(o).startsWith('m')?o:'m'+uid();snapTh(id,ph);z.ph=id;if(o&&o!==id)thDrop(o)}else{const o=z.ph;delete z.ph;thDrop(o)}}
   if(at.draft&&!it){closeSheet();at.draft(z);return}
   if(!it){x.items.push(z);try{foodFav(z)}catch(e){}}
   const nd=el.querySelector('#feD').value;let D=x;if(nd&&nd!==FD&&nd<=today()){x.items.splice(x.items.indexOf(z),1);D=foodDay(nd);D.items.push(z);toast('Запись перенесена на '+dshort(nd))}
   D.items.sort((a,b)=>(a.t||'')<(b.t||'')?-1:1);save();closeSheet();renderFood();if(!(nd&&nd!==FD))toast(it?'Сохранено':'Записано: '+R.n)};
  const dl=el.querySelector('#feDel');if(dl)dl.onclick=async()=>{if(!(await ask('Удалить запись «'+esc(it.n||'без названия')+'»?','Удалить','Отмена',true)))return;delUndo('Запись удалена','f:'+it.id,()=>{x.items=x.items.filter(q=>q!==it);save();closeSheet();renderFood()})}})};
/* справочник: вес штуки, вид плитками, возврат в запись после сохранения */
{const re0=refEdit;refEdit=function(name,next){re0(name);const el=$('sheetIn');const x=name?refGet(name):null;
 const G=el.querySelector('#reG');if(G&&!el.querySelector('#rePc')){/* у порции уже есть обёртка со стрелками: поле веса штуки встаёт после неё и получает свои */(G.closest('.nbx')||G).insertAdjacentHTML('afterend',`<label class="f">Вес 1 штуки, г (если считаешь штуками)</label><input id="rePc" data-ngr="1,5000" type="number" inputmode="decimal" value="${x&&x.pc>0?x.pc:''}" placeholder="например 60 для яйца">`);nbWrap(el)}
 const KD=el.querySelector('#reKind');if(KD){KD.className='tlg';KD.style.gridTemplateColumns='repeat(3,1fr)';KD.querySelectorAll('[data-rk]').forEach(b=>{const k=b.dataset.rk,F=FR_KIND[k];b.className='tl'+(b.classList.contains('on')?' on':'');b.style.setProperty('--c',F[2]);b.innerHTML=`<i>${F[0]}</i><b style="font-size:15px">${F[1]}</b>`})}
 /* пришли из записи: «Отмена» и «Назад» возвращают в неё, а не закрывают всё */if(next&&next.back){const cl=el.querySelector('[data-close]');if(cl){cl.removeAttribute('data-close');cl.dataset.sback='';cl.onclick=()=>next.back()}}
 const ok=el.querySelector('#reOk');if(!ok)return;const h=ok.onclick;ok.onclick=()=>{const pc=parseFloat(String((el.querySelector('#rePc')||{}).value||'').replace(',','.'));window.REC_GO=next||null;
  let r;try{r=h()}finally{window.REC_GO=null}/* не сохранилось (нет названия, такое уже есть): чужую позицию с этим именем не трогаем */if(!r)return;if(pc>0)r.pc=Math.round(pc);else delete r.pc;save();if(next&&window.REC_WAIT===r.n){window.REC_WAIT=null;next(r.n)}return r}}}
/* после сохранения в справочнике: обратно в запись (если пришли из неё), иначе карточка позиции */
{const rc0=refCard;refCard=function(name){if(window.REC_GO){window.REC_GO=null;window.REC_WAIT=name;return}const bk=window.REC_BACK;window.REC_BACK=null;rc0(name);
 if(bk)try{const el=$('sheetIn'),ad=el.querySelector('#rcAdd');if(ad){ad.textContent='‹ Назад к записи';ad.dataset.sback='';ad.onclick=()=>bk(name)}const cl=el.querySelector('[data-close]');if(cl){cl.removeAttribute('data-close');cl.onclick=()=>bk(name)}const nx=n=>bk(n);nx.back=()=>{window.REC_BACK=bk;refCard(name)};el._bk=nx;const ed=el.querySelector('#rcEdit');if(ed)ed.onclick=()=>refEdit(name,nx);
  /* смена вида рисует карточку заново: дорога к записи остаётся */const K=el.querySelector('#rcKind'),h=K&&K.onclick;if(h)K.onclick=e=>{window.REC_BACK=bk;try{h.call(K,e)}finally{window.REC_BACK=null}}}catch(e){}
 try{const el=$('sheetIn'),h=el.querySelector('h2');const x=refGet(name);if(!h||!x)return;const on=refStarred(x.n);h.insertAdjacentHTML('beforeend',` <button class="ib" id="rcStar" aria-label="Избранное" style="font-size:22px;vertical-align:middle;color:${on?'#f5a623':'var(--mut)'}">${on?'★':'☆'}</button>`);
  el.querySelector('#rcStar').onclick=()=>{const v=refStarTg(x.n);const b=el.querySelector('#rcStar');b.textContent=v?'★':'☆';b.style.color=v?'#f5a623':'var(--mut)';toast(v?'В избранном':'Убрано из избранного');if($('fref').classList.contains('on'))renderRef()};
  if(x.pc>0){const m=el.querySelector('.card .mut.xs');if(m)m.insertAdjacentHTML('afterend',`<div class="mut xs">1 шт: ${x.pc} г</div>`)}}catch(e){}}}
