/* NookFit: «Навыки». Пошаговый путь к цели (отжиматься, подтягиваться и т. п.): от простого упражнения к сложному.
   Шаг засчитывается сам: в одной тренировке сделано s подходов не меньше чем по r повторов (секунд) этого упражнения.
   Пройденный более трудный шаг засчитывает и все предыдущие. «Уже умею» ставит отметку вручную.
   Хранится в S.settings.sklSt={on:[id навыка],m:{id:шагов пройдено вручную}}; умолчания при показе не пишем.
   Шаг с упражнением, которого нет в справочнике, пропускается. Выключатель: S.settings.skl (нет ключа = включено). */
const SKL=[
 {id:'push',n:'Отжимания',ic:'💪',c:'#f5683c',g:'10 отжиманий от пола в трёх подходах',steps:[
  {ex:'x_incline_push_up_medium',s:3,r:12,t:'Руки на скамье или диване: так легче всего'},{ex:'kneepush',s:3,r:12,t:'С колен, тело прямое от колен до головы'},
  {ex:'pushup',s:3,r:3,t:'Первые отжимания от пола: мало, но чисто'},{ex:'pushup',s:3,r:10,t:'Цель: три подхода по десять'}]},
 {id:'pull',n:'Подтягивания',ic:'🧗',c:'#5b6cf0',g:'5 подтягиваний в трёх подходах',steps:[
  {ex:'row',s:3,r:12,t:'Тяга гантели укрепляет спину для первых подтягиваний'},{ex:'x_scapular_pull_up',s:3,r:8,t:'Вис и движение одними лопатками, руки прямые'},
  {ex:'x_inverted_row',s:3,r:10,t:'Низкая перекладина, пятки на полу'},{ex:'x_band_assisted_pull_up',s:3,r:6,t:'Резинка под колено или стопу снимает часть веса'},
  {ex:'pullup',s:1,r:1,t:'Первое чистое подтягивание'},{ex:'pullup',s:3,r:5,t:'Цель: три подхода по пять'}]},
 {id:'plank',n:'Планка',ic:'🧱',c:'#19b5a5',g:'планка 2 минуты',steps:[
  {ex:'plank',s:3,r:20,t:'Коротко, но ровно: таз не провисает'},{ex:'plank',s:3,r:40},{ex:'plank',s:3,r:60},{ex:'plank',s:1,r:120,t:'Цель: две минуты без перерыва'}]},
 {id:'squat',n:'Приседания',ic:'🦵',c:'#35c26b',g:'50 приседаний без остановки',steps:[
  {ex:'squat',s:3,r:10,t:'Пятки на полу, колени смотрят туда же, куда носки'},{ex:'squat',s:3,r:20},{ex:'squat',s:2,r:30},{ex:'squat',s:1,r:50,t:'Цель: пятьдесят подряд'}]},
 {id:'dips',n:'Брусья',ic:'🤸',c:'#f5a623',g:'8 отжиманий на брусьях в трёх подходах',steps:[
  {ex:'dips',s:3,r:12,t:'Обратные отжимания от скамьи, ноги согнуты'},{ex:'x_dip_machine',s:3,r:10,t:'В тренажёре: то же движение с помощью'},
  {ex:'x_m_dips',s:3,r:3,t:'Первые отжимания на брусьях, опускайся плавно'},{ex:'x_m_dips',s:3,r:8,t:'Цель: три подхода по восемь'}]},
 {id:'legs',n:'Ноги в висе',ic:'🪢',c:'#8b7cf6',g:'10 подъёмов ног в висе в трёх подходах',steps:[
  {ex:'legraise',s:3,r:15,t:'Лёжа: поясница прижата к полу'},{ex:'x_m_kneeraise',s:3,r:12,t:'Колени к груди в упоре на брусьях'},
  {ex:'x_hanging_leg_raise',s:3,r:5,t:'В висе, без раскачки'},{ex:'x_hanging_leg_raise',s:3,r:10,t:'Цель: три подхода по десять'}]}];
const sklOn=()=>S.settings.skl!==false;
function sklSt(){return S.settings.sklSt||{}}
function sklSet(p){S.settings.sklSt=Object.assign({},sklSt(),p);save()}
function sklHas(id){return allEx().some(e=>e.id===id)}
function sklSteps(k){return k.steps.filter(s=>sklHas(s.ex))}
function sklList(){return SKL.filter(k=>sklSteps(k).length>=2)}
const sklUnit=st=>kindOf(EX(st.ex))==='time'?' с':'';
const sklNorm=st=>(st.s>1?st.s+' × ':'')+st.r+sklUnit(st)+(st.s>1||sklUnit(st)?'':' подряд');
/* лучший результат по шагу: доля нормы 0..1 (по лучшей тренировке) и сколько подходов дотянули до нормы */
function sklBest(st){let p=0,ok=0,top=0;S.hist.forEach(h=>(h.ex||[]).forEach(e=>{if(e.id!==st.ex)return;const R=(e.sets||[]).map(s=>+s.reps||0).sort((a,b)=>b-a);if(!R.length)return;top=Math.max(top,R[0]);
  const n=R.filter(x=>x>=st.r).length,q=R.slice(0,st.s).reduce((a,x)=>a+Math.min(x,st.r),0)/(st.s*st.r);ok=Math.max(ok,Math.min(n,st.s));p=Math.max(p,q)}));return{p:ok>=st.s?1:Math.min(p,.99),ok,top}}
/* сколько шагов пройдено */
function sklLevel(k){const L=sklSteps(k);let lv=Math.min(L.length,(sklSt().m||{})[k.id]||0);for(let i=L.length-1;i>=lv;i--)if(sklBest(L[i]).ok>=L[i].s){lv=i+1;break}return lv}
function sklActive(){const on=sklSt().on||[];return sklList().filter(k=>on.includes(k.id))}
function sklNeed(st){const E=EX(st.ex);return(E.eq||[]).filter(q=>q!=='none'&&!S.profile.equip.includes(q)).map(q=>EQUIP[q]||q)}
function sklPin(id,on){const L=(sklSt().on||[]).filter(x=>x!==id);if(on)L.push(id);sklSet({on:L})}
async function sklTrain(id){const k=SKL.find(x=>x.id===id);if(!k)return;const L=sklSteps(k),lv=sklLevel(k),st=L[Math.min(lv,L.length-1)],it=newItem(st.ex);it.sets=Math.max(st.s,kindOf(EX(st.ex))==='cardio'?1:st.s);it.reps=st.r;
 if(S.active){toast('Сначала закончи текущую тренировку');return}sklPin(id,true);closeSheet();await startItems('Навык: '+k.n,[it],null);if(S.active){S.active.skl=id;save()}}

/* ----- список навыков ----- */
const sklBar=(p,c)=>`<div class="bar" style="margin:8px 0 0;height:6px"><i style="width:${Math.round(p*100)}%;background:${c}"></i></div>`;
function sklOpen(){const L=sklList();
 sheet(`<h2>Навыки</h2><div class="mut sm">Пошаговый путь к цели. Шаг засчитывается сам, когда выполнишь его норму в тренировке.</div>
 <div id="sklGrid" style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px">${L.map(k=>{const n=sklSteps(k).length,lv=sklLevel(k),done=lv>=n;
  return`<button data-skl="${k.id}" style="border:0;border-radius:18px;padding:14px 12px;text-align:left;color:var(--tx);font:inherit;background:${mixA(k.c,16)}"><div style="font-size:28px">${k.ic}</div><b style="display:block;margin-top:4px">${k.n}</b><span class="mut xs">${done?'✓ освоен':lv?`шаг ${lv+1} из ${n}`:n+' '+plur(n,'шаг','шага','шагов')}</span>${sklBar(lv/n,k.c)}</button>`}).join('')}</div>
 <button class="btn sec" data-close style="margin-top:14px">Закрыть</button>`,el=>{el.onclick=e=>{const b=e.target.closest('[data-skl]');if(b)sklPath(b.dataset.skl)}})}
/* ----- путь одного навыка ----- */
function sklPath(id){const k=SKL.find(x=>x.id===id);if(!k)return;const L=sklSteps(k),lv=sklLevel(k),done=lv>=L.length,pin=(sklSt().on||[]).includes(id);
 sheet(`<div class="row" style="gap:12px"><span style="width:52px;height:52px;border-radius:16px;display:flex;align-items:center;justify-content:center;font-size:28px;flex:none;background:${mixA(k.c,18)}">${k.ic}</span><div class="sp"><h2 style="margin:0">${k.n}</h2><div class="mut sm">Цель: ${k.g}</div></div></div>
 <div id="sklSteps" style="margin-top:12px">${L.map((st,i)=>{const E=EX(st.ex),ok=i<lv,cur=i===lv,B=cur?sklBest(st):null,need=ok?[]:sklNeed(st);
  return`<div class="row" data-skst="${i}" style="gap:10px;align-items:flex-start;padding:10px 0;${i?'border-top:1px solid var(--line,rgba(128,128,128,.18))':''};${ok||cur?'':'opacity:.55'}">
  <span style="width:30px;height:30px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:14px;color:#fff;background:${ok?'#35c26b':cur?k.c:'#9aa3ad'}">${ok?'✓':i+1}</span>
  <div class="sp"><b>${esc(E.n)}</b> <span class="pill" style="font-size:11px;padding:1px 7px">${sklNorm(st)}</span>${st.t?`<div class="mut xs" style="margin-top:2px">${st.t}</div>`:''}${need.length?`<div class="xs" style="margin-top:2px;color:var(--warn)">нужно: ${esc(need.join(', ').toLowerCase())}</div>`:''}
  ${cur?`${sklBar(B.p,k.c)}<div class="mut xs" style="margin-top:4px">${B.top?`лучшее: ${B.top}${sklUnit(st)}${st.s>1?`, до нормы дотянул ${B.ok} из ${st.s} подх.`:''}`:'ещё не пробовал'}</div>`:''}</div></div>`}).join('')}</div>
 ${done?`<div class="tip up" id="sklDone" style="margin-top:8px">🎉 Навык освоен. Можно закреплять в обычных тренировках.</div>`:`<button class="btn" id="sklGo" style="margin-top:12px">▶ Тренировать шаг ${lv+1}</button><button class="btn sec" id="sklCan" style="margin-top:10px">Уже умею, дальше</button>`}
 <div class="row" style="gap:8px;margin-top:10px"><button class="btn sec s sp" id="sklAll">← Все навыки</button>${done?'':`<button class="btn sec s sp" id="sklPin">${pin?'Убрать с главной':'На главную'}</button>`}</div>`,el=>{
  el.onclick=e=>{const t=e.target;if(t.closest('#sklGo'))sklTrain(id);else if(t.closest('#sklAll'))sklOpen();
   else if(t.closest('#sklCan')){sklSet({m:Object.assign({},sklSt().m,{[id]:lv+1})});sklPin(id,lv+1<L.length);sklPath(id);render()}
   else if(t.closest('#sklPin')){sklPin(id,!pin);sklPath(id);render()}
   else{const r=t.closest('[data-skst]');if(r){const st=L[+r.dataset.skst];closeSheet();openEx(st.ex)}}}})}

/* ----- главная: начатые навыки ----- */
function sklHome(){if(!sklOn())return'';const A=sklActive().filter(k=>sklLevel(k)<sklSteps(k).length).slice(0,3);if(!A.length)return'';
 return`<div class="card" id="sklCard"><div class="row"><h3 class="sp" style="margin:0">Навыки</h3><button class="lnk" data-sklall>все ›</button></div>${A.map(k=>{const L=sklSteps(k),lv=sklLevel(k),st=L[lv],B=sklBest(st);
  return`<div class="row" data-skl="${k.id}" style="gap:10px;margin-top:10px;cursor:pointer"><span style="width:40px;height:40px;border-radius:13px;display:flex;align-items:center;justify-content:center;font-size:21px;flex:none;background:${mixA(k.c,18)}">${k.ic}</span>
  <div class="sp"><b>${k.n}</b> <span class="mut xs">шаг ${lv+1} из ${L.length}</span><div class="mut xs">${esc(EX(st.ex).n)} · ${sklNorm(st)}</div>${sklBar((lv+B.p)/L.length,k.c)}</div>${S.active?'':`<button class="ib" data-sklgo="${k.id}" aria-label="тренировать шаг" style="color:${k.c}">▶</button>`}</div>`}).join('')}</div>`}
function sklDraw(){try{let b=$('sklBox');if(!b){const at=$('quickBox');if(!at)return;b=document.createElement('div');b.id='sklBox';at.parentNode.insertBefore(b,at)}b.innerHTML=sklHome()}catch(e){if(typeof dbgLog==='function')try{dbgLog('err','Навыки: '+e.message)}catch(x){}}}
{const f=window.renderHome;if(typeof f==='function')window.renderHome=function(){const r=f.apply(this,arguments);sklDraw();return r}}
document.addEventListener('click',e=>{if(!e.target.closest)return;const g=e.target.closest('[data-sklgo]');if(g){e.stopPropagation();sklTrain(g.dataset.sklgo);return}
 if(e.target.closest('#sklCard [data-sklall]')){sklOpen();return}const r=e.target.closest('#sklCard [data-skl]');if(r)sklPath(r.dataset.skl)});

/* ----- меню «Ещё» ----- */
{const f=window.homeMenu;if(typeof f==='function'){window.homeMenu=function(){const r=f.apply(this,arguments);try{if(!sklOn())return r;const at=document.querySelector('#sheetIn [data-hm=cx]');if(!at)return r;const A=sklActive().length;
  at.insertAdjacentHTML('afterend',`<button class="srow" id="hmSkl" style="width:100%;text-align:left"><span class="tpi" style="width:36px;height:36px;border-radius:12px;background:#f5683c;color:#fff;font-size:18px;margin-right:10px;flex:none">🎯</span><span class="sp"><b>Навыки</b><div class="mut xs">${A?'в работе: '+A:'шаг за шагом: отжиматься, подтягиваться'}</div></span><span class="mut">›</span></button>`);
  $('hmSkl').onclick=e=>{e.stopPropagation();sklOpen()}}catch(e){}return r};
 const b=$('homeMore');if(b)b.onclick=()=>homeMenu()}}

/* ----- после тренировки: шаг пройден (только у начатых навыков) ----- */
let SKL_WAS=null;
{const f=finishWorkout;finishWorkout=async function(){SKL_WAS=null;try{if(sklOn()&&S.active)SKL_WAS={lv:sklActive().map(k=>[k,sklLevel(k)])}}catch(e){}return f.apply(this,arguments)}}
{const f=window.woFinal;window.woFinal=function(rec,prs,view){const r=f.apply(this,arguments);try{const W=SKL_WAS;if(view||!W)return r;if(!W.rec){W.rec=rec;W.up=W.lv.map(([k,l])=>[k,sklLevel(k)]).filter((x,i)=>x[1]>W.lv[i][1]);W.up.forEach(([k,v])=>{if(v>=sklSteps(k).length)sklPin(k.id,false)})}
  const box=document.querySelector('#sheetIn .wfin');if(W.rec!==rec||!W.up.length||!box||box.querySelector('[data-sklup]'))return r;
  const html=W.up.map(([k,v])=>{const L=sklSteps(k),end=v>=L.length;return`<div class="tip up" data-sklup="${k.id}" style="margin-top:10px;cursor:pointer;text-align:left">${k.ic} <b>${k.n}: ${end?'навык освоен 🎉':'шаг '+v+' пройден'}</b>${end?'':`<div class="mut xs">Дальше: ${esc(EX(L[v].ex).n)}, ${sklNorm(L[v])}</div>`}</div>`}).join('');
  const tr=box.querySelector('.wotr');(tr||box.firstElementChild).insertAdjacentHTML('afterend',html)}catch(e){}return r}}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-sklup]');if(b)sklPath(b.dataset.sklup)});

/* ----- настройки ----- */
{const f=window.renderSet;if(typeof f==='function')window.renderSet=function(){const r=f.apply(this,arguments);try{const at=$('stCirc')||$('stRestLog');if(at&&!$('stSkl'))at.insertAdjacentHTML('afterend',`<div class="srow" id="stSkl"><span class="sgi" style="width:32px;height:32px;border-radius:10px;font-size:16px;flex:none;margin-right:2px;--c:#f5683c">🎯</span><div class="sp">Навыки<div class="mut xs">пошаговый путь к цели: отжиматься, подтягиваться; в меню «Ещё»</div></div><button class="tg ${sklOn()?'on':''}" data-xtg="skl" aria-label="переключить"></button></div>`)}catch(e){}return r}}
/* справка */
try{const H=HELP.find(x=>x.k==='home');H.h.push('Хочешь научиться отжиматься или подтягиваться? Меню «⋯», затем «Навыки»: путь из шагов от простого к сложному, шаг засчитывается сам.');H.a.push(['Навыки',()=>sklOpen()])}catch(e){}
