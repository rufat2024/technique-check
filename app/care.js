/* ===== 5.83: бережный режим. Три маленькие функции, каждая выключается отдельно:
   «Без прыжков» (S.settings.noJump), «Лёгкая неделя» (S.settings.careDl, по умолчанию предлагается), «Пауза» (меню «Ещё»).
   Состояние в S.settings.care = {dl:{wk,last,prev,no}, pz:[{f,t,why,rem,soft}], njNo}; умолчания при показе не пишем (см. stockSettings). ===== */
function careS(){return S.settings.care||{}}
function careSet(p){S.settings.care=Object.assign({},careS(),p);save()}
const careDay=d=>new Date(d+'T12:00').toLocaleDateString('ru-RU',{day:'numeric',month:'long'});

/* ---------- 1. без прыжков ---------- */
/* прыжки, бег на месте и отжимания от пола; отжимания с колен, от скамьи, на брусьях, в тренажёре и гравитроне остаются */
const CARE_NJ=/прыж|запрыг|выпрыг|скакалк|конькобеж|б[её]рпи|скалолаз|спринт|^отжимани[ея](?! с колен)(?!.*( от скамьи|брусь|тренаж[её]р|гравитрон))/i;
function careNj(E){return!!(S.settings.noJump&&E&&CARE_NJ.test(E.n||''))}
{const f=window.invLimit;if(typeof f==='function')window.invLimit=function(E){const L=f.apply(this,arguments);return careNj(E)?L.concat('Без прыжков'):L}}
/* замена одному упражнению комплекса: такое же по виду и мышце, без пометок; для прыжкового кардио запасной вариант — ходьба */
function careNjSwap(items,k){const i=items[k],E=EX(i.ex),kd=kindOf(E),busy=items.map(x=>x.ex),own=e=>e.eq.every(q=>q==='none'||S.profile.equip.includes(q))&&machOk(e);let n=null;
 if(E.t!=='cardio'){if(/^отжим/i.test(E.n)&&!busy.includes('kneepush'))n=EX('kneepush');
  if(!n)n=planCands(E.m[0],Math.max(S.profile.lv||2,E.lv||1),1).find(e=>!busy.includes(e.id)&&kindOf(e)===kd);
  if(!n)n=allEx().find(e=>e.t===E.t&&kindOf(e)===kd&&!busy.includes(e.id)&&own(e)&&!invLimit(e).length&&(e.lv||1)<=(E.lv||2))}
 else n=allEx().find(e=>e.t==='cardio'&&kindOf(e)===kd&&!busy.includes(e.id)&&own(e)&&!invLimit(e).length&&(e.lv||1)<=(E.lv||2));
 if(n){const it=newItem(n.id);it.sets=i.sets;it.reps=i.reps;it.rest=i.rest;return it}
 if(E.t==='cardio'&&!busy.includes('walk')){const it=newItem('walk');it.reps=kd==='cardio'?i.reps:Math.max(5,Math.round(i.sets*i.reps/(kd==='time'?60:20)));return it}
 return null}
/* что поменяется в комплексах: [{c, k, from, to(item|null)}] */
function careNjFind(){const out=[];S.cx.forEach(c=>{let items=c.items.slice();c.items.forEach((i,k)=>{const E=EX(i.ex);if(!E||!careNj(E))return;const to=careNjSwap(items,k);if(to)items[k]=to;out.push({c:c.id,cn:c.name,k,from:E.n,to})})});return out}
function careNjApply(F){let n=0;F.forEach(x=>{const c=S.cx.find(q=>q.id===x.c);if(c&&x.to&&c.items[x.k]){c.items[x.k]=x.to;n++}});if(n)save();return n}
/* после включения: показать замены и спросить */
function careNjReview(){const F=careNjFind(),ok=F.filter(x=>x.to);
 if(!F.length){toast('Без прыжков: такие упражнения помечены ⚠ и не попадут в новый план');return}
 sheet(`<h2>🪶 Без прыжков</h2><div class="mut sm">В твоих комплексах есть упражнения с прыжками или отжиманиями от пола. Вот спокойные замены:</div>
 <div class="list" style="margin-top:8px">${F.map(x=>`<div><div class="mut xs">${esc(x.cn)}</div><div class="sm"><s class="mut">${esc(x.from)}</s> → <b>${x.to?esc(EX(x.to.ex).n):'замены нет, останется с пометкой ⚠'}</b></div></div>`).join('')}</div>
 ${ok.length?`<button class="btn" id="cnjY" style="margin-top:12px">Заменить (${ok.length})</button>`:''}<button class="btn sec" data-close style="margin-top:10px">${ok.length?'Оставить как есть':'Понятно'}</button>`,el=>{
  const b=el.querySelector('#cnjY');if(b)b.onclick=()=>{const n=careNjApply(ok);closeSheet();render();toast('Заменил упражнений: '+n)}})}
function careNjOn(on){S.settings.noJump=!!on;save();if(on)careNjReview()}

/* ---------- 2. пауза ---------- */
function carePzList(){return careS().pz||[]}
function carePz(d){return carePzList().some(p=>d>=p.f&&(!p.t||d<=p.t))}
function carePause(){const d=today();return carePzList().find(p=>d>=p.f&&(!p.t||d<=p.t))||null}
function carePzWeek(k){const d=new Date(k+'T12:00');for(let i=0;i<7;i++,d.setDate(d.getDate()+1))if(carePz(ds(d)))return true;return false}
/* серия недель: неделя, на которую попала пауза, серию не обрывает (но и не прибавляет, если цель не выполнена) */
{const f=window.streaks;if(typeof f==='function')window.streaks=function(){if(!carePzList().length)return f.apply(this,arguments);
 const byW={};S.hist.forEach(h=>{if(!woCounts(h))return;const w=weekStart(h.date);byW[w]=byW[w]||new Set();byW[w].add(h.date)});
 const goal=S.profile.freq||3,cur=weekStart(today()),keys=Object.keys(byW).sort();if(!keys.length)return{cur:0,best:0,thisWeek:0};
 let best=0,run=0;const end=new Date(cur+'T12:00');
 for(let d=new Date(keys[0]+'T12:00');d<=end;d.setDate(d.getDate()+7)){const k=ds(d),ok=byW[k]&&byW[k].size>=goal;if(ok){run++;best=Math.max(best,run)}else if(k!==cur&&!carePzWeek(k))run=0}
 return{cur:run,best,thisWeek:byW[cur]?byW[cur].size:0}}}
function carePzStart(why,len,rem,soft){const f=today(),t=len>0?dAgo(-(len-1)):null;const L=carePzList().filter(p=>p.t&&p.t<f).slice(-19);L.push({f,t,why,rem:rem?1:0,soft:soft?1:0});careSet({pz:L});careRem()}
function carePzEnd(){const p=carePause();if(!p)return;const y=dAgo(1);let L=carePzList().slice();const i=L.indexOf(p);if(y<p.f)L.splice(i,1);else L[i]=Object.assign({},p,{t:y});careSet({pz:L});careRem()}
function careRem(){try{if(typeof setupRemind==='function')setupRemind()}catch(e){}}
/* пауза сняла напоминания, срок вышел, а приложение так и открыто: ставим их заново, не дожидаясь перезапуска */
let CARE_OFF=false;function careBack(){if(!CARE_OFF)return;const p=carePause();if(!p||!p.rem)careRem()}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)careBack()});setInterval(careBack,6e4);
function carePzSheet(){const cur=carePause();
 if(cur){sheet(`<h2>Пауза${cur.t?' по '+careDay(cur.t):''}</h2><div class="mut sm">Серии не сгорают${cur.rem?', напоминания выключены':''}. Тренироваться можно и на паузе.</div>
  <button class="btn" id="cpzEnd" style="margin-top:14px">Вернуться</button><button class="btn sec" data-close style="margin-top:10px">Закрыть</button>`,el=>{el.querySelector('#cpzEnd').onclick=()=>{carePzEnd();closeSheet();render();toast('С возвращением! Пауза снята')}});return}
 const st={why:'sick',len:7,rem:true,soft:true};const W=[['sick','🤒','Болею','#f5683c'],['trip','✈️','Отпуск','#5b6cf0'],['other','🌙','Другое','#35c26b']],LN=[[3,'3 дня'],[7,'Неделя'],[14,'2 недели'],[0,'Пока не вернусь']];
 const draw=()=>{$('sheetIn').innerHTML=`<h2>Пауза</h2><div class="mut sm">Серии не сгорят, напоминания не побеспокоят.</div>
  <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:12px">${W.map(([k,ic,n,c])=>`<button data-cpw="${k}" style="border:0;border-radius:16px;padding:12px 6px;text-align:center;color:var(--tx);background:${mixA(c,16)};outline:${st.why===k?'2px solid '+c:'0'}"><div style="font-size:24px">${ic}</div><div class="xs" style="margin-top:2px">${n}</div></button>`).join('')}</div>
  <div class="row wrapf" style="gap:6px;margin-top:12px">${LN.map(([v,n])=>`<button class="chip ${st.len===v?'on':''}" data-cpl="${v}">${n}</button>`).join('')}</div>
  <div class="srow" style="margin-top:8px"><div class="sp">Выключить напоминания<div class="mut xs">${st.len?'включатся сами после паузы':'включатся, когда вернёшься'}</div></div><button class="tg ${st.rem?'on':''}" data-cpt="rem" aria-label="переключить"></button></div>
  ${st.why==='sick'?`<div class="srow"><div class="sp">После болезни начать легче<div class="mut xs">первая тренировка на шаг легче</div></div><button class="tg ${st.soft?'on':''}" data-cpt="soft" aria-label="переключить"></button></div>`:''}
  <button class="btn" id="cpzGo" style="margin-top:12px">Поставить на паузу</button><button class="btn sec" data-close style="margin-top:10px">Отмена</button>`};
 sheet('',el=>{el.onclick=e=>{let b;if((b=e.target.closest('[data-cpw]'))){st.why=b.dataset.cpw;draw()}else if((b=e.target.closest('[data-cpl]'))){st.len=+b.dataset.cpl;draw()}else if((b=e.target.closest('[data-cpt]'))){st[b.dataset.cpt]=!st[b.dataset.cpt];draw()}
  else if(e.target.closest('#cpzGo')){carePzStart(st.why,st.len,st.rem,st.why==='sick'&&st.soft);closeSheet();render();toast(st.len?'Пауза по '+careDay(dAgo(-(st.len-1))):'Пауза включена')}}});draw()}
/* после паузы по болезни: первая тренировка (в течение двух недель) на шаг легче */
function careSoft(){const d=today(),p=carePzList().filter(x=>x.t&&x.t<d&&x.why==='sick'&&x.soft).pop();if(!p||carePause())return false;
 if((new Date(d+'T12:00')-new Date(p.t+'T12:00'))/864e5>14)return false;return!S.hist.some(h=>h.date>p.t&&woCounts(h))}
/* напоминания на паузе молчат; в день после паузы одно уведомление зовёт обратно, и приложение при открытии ставит всё заново */
{const base=setupRemind;setupRemind=async function(){const N=window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.LocalNotifications,p=carePause();
 CARE_OFF=!!(N&&p&&p.rem);
 if(!CARE_OFF){if(N)try{await N.cancel({notifications:[{id:480}]})}catch(e){}return base.apply(this,arguments)}
 try{const pend=await N.getPending();const old=(pend.notifications||[]).filter(n=>n.id>=100&&n.id<900);if(old.length)await N.cancel({notifications:old.map(n=>({id:n.id}))});
  if(p.t){const at=new Date(p.t+'T09:00');at.setDate(at.getDate()+1);if(at>new Date())await N.schedule({notifications:[{id:480,title:'Пауза закончилась 👋',body:'С возвращением! Загляни в план на сегодня.',schedule:{at,allowWhileIdle:true}}]})}}catch(e){}
 return true}}
setTimeout(()=>{if(carePzList().length)careRem()},3600);

/* ---------- 3. лёгкая неделя ---------- */
function careDl(){return careS().dl||{}}
function careLight(){return careDl().wk===weekStart(today())}
/* сколько недель подряд были тренировки (текущая считается, если в ней уже тренировался), после прошлой лёгкой недели */
function careWeeks(){const by={};S.hist.forEach(h=>{if(woCounts(h))by[weekStart(h.date)]=1});const cur=weekStart(today()),last=careDl().last||'';let n=0;
 for(let d=new Date(cur+'T12:00'),i=0;i<60;i++,d.setDate(d.getDate()-7)){const k=ds(d);if(k<=last)break;if(by[k])n++;else if(k!==cur)break}return n}
function careDlWhy(){const n=careWeeks();let rd=null,sl=null;try{const r=q3Ready();if(r)rd=r.v}catch(e){}
 try{const N=nightsLast(5).filter(x=>x&&x.min>0);if(N.length>=3)sl=Math.round(N.reduce((a,x)=>a+x.min,0)/N.length)}catch(e){}
 return{n,rd,sl,go:n>=5||n>=3&&(sl!=null&&sl<360||rd!=null&&rd<45)}}
function careDlOffer(){if(S.settings.careDl===false||carePause()||careLight()||careDl().no===weekStart(today()))return null;const w=careDlWhy();return w.go?w:null}
function careDlOn(){const cur=weekStart(today()),D=careDl();careSet({dl:{wk:cur,last:cur,prev:D.last||''}});toast('Лёгкая неделя включена')}
function careDlOff(){const D=careDl();careSet({dl:{last:D.prev||'',no:weekStart(today())}})}
function careDlNo(){careSet({dl:Object.assign({},careDl(),{no:weekStart(today())})})}
/* облегчение: вес на шаг ниже и на подход меньше (deep), либо только на шаг ниже; кардио не трогаем */
function careLightItems(items,deep){const L=lightItems(items,deep?39:50);return L.map((o,k)=>kindOf(EX(items[k].ex))==='cardio'?Object.assign({},items[k]):o)}
{const f=window.coGoals;if(typeof f==='function')window.coGoals=function(){if(window.CARE_SOFT)return;return f.apply(this,arguments)}}
{const f=window.startItems;if(typeof f==='function')window.startItems=async function(title,items,cxId){if(!(await woReady(items)))return;
 let L=null,why='';try{if(!S.active){if(careLight()){L=careLightItems(items,true);why='dl'}else if(careSoft()){/* перерыв такой длины, что и без болезни положено легче (coBack): берём его снижение, а не оба сразу */const B=coBack(items);L=careLightItems(items,false).map((o,k)=>B[k].back?B[k]:o);why='sick'}if(L&&!lightDesc(items,L).length)L=null}}catch(e){L=null}
 if(!L)return f.apply(this,arguments);
 /* уже облегчили: про готовность не спрашиваем, цель на подход не пересчитываем */
 const sk=window.CO_SKIP;window.CO_SKIP=1;window.CARE_SOFT=1;let r;try{r=await f.call(this,title,L,cxId)}finally{window.CO_SKIP=sk;window.CARE_SOFT=0}
 if(S.active){S.active.light=S.active.light||50;S.active.care=why;S.active.ex.forEach((e,k)=>{if(items[k]&&e.kind!=='cardio')e.target=items[k].reps;if(L[k]&&L[k].back)e.back=L[k].back});save();
  toast(why==='dl'?'Лёгкая неделя: вес на шаг легче, на подход меньше':'После болезни: сегодня '+(L.some(i=>i.back>1)?'легче обычного':'на шаг легче'));if($('wo').classList.contains('on'))renderWo()}
 return r}}

/* ---------- карточка на «Тренировках» и «Сводке»: показываем одну, самую важную ---------- */
function careTile(v,t,c){return`<div style="border-radius:14px;padding:9px 6px;text-align:center;background:${mixA(c,16)}"><b style="display:block;font-size:17px">${v}</b><span class="mut xs">${t}</span></div>`}
function careHero(bg,h,p,btn){return`<div class="card" id="careCard" style="background:${bg};color:#fff;border:0"><b style="font-size:18px;display:block">${h}</b><div class="sm" style="opacity:.92;margin-top:4px">${p}</div><div class="row" style="gap:6px;margin-top:10px;flex-wrap:wrap">${btn}</div></div>`}
const carePill=(k,t,dim)=>`<button data-care="${k}" style="border:0;border-radius:14px;padding:7px 13px;font-weight:700;font-size:13px;color:#fff;background:rgba(255,255,255,${dim?.14:.26})">${t}</button>`;
function careCard(scope){const p=carePause();
 if(p){const st=streaks();return careHero('linear-gradient(135deg,#5b6cf0,#8b7cf6)','Пауза'+(p.t?' по '+careDay(p.t):''),(st.cur?`Серия ${st.cur} нед. сохранена. `:'Серии не сгорают. ')+(p.rem?'Напоминания выключены.':'Напоминания работают.'),carePill('back','Вернуться'))}
 const w=careDlOffer();
 if(w){const tl=[careTile(w.n,plur(w.n,'неделя','недели','недель')+' подряд','#f5683c')];if(w.rd!=null)tl.push(careTile(w.rd,'готовность','#f5a623'));if(w.sl!=null)tl.push(careTile(fmH(w.sl),'сон в среднем','#5b6cf0'));
  return careHero('linear-gradient(135deg,#19b5a5,#35c26b)','🌿 Пора на лёгкую неделю',`${w.n} ${plur(w.n,'неделя','недели','недель')} без передышки${w.n<5?' и мало восстановления':''}. Те же упражнения и дни, вес на шаг легче, на подход меньше. Серия не сгорает.`,carePill('dlon','Включить')+carePill('dlno','Не сейчас',1))
   +(scope==='home'&&tl.length>1?`<div class="card" style="padding:10px"><div style="display:grid;grid-template-columns:repeat(${tl.length},1fr);gap:8px">${tl.join('')}</div></div>`:'')}
 if(careLight())return`<div class="tip" id="careCard" style="margin-top:10px;display:flex;gap:8px;align-items:center"><span class="sp">🌿 <b>Лёгкая неделя</b><div class="mut xs">до воскресенья: вес на шаг легче, на подход меньше</div></span><button class="pill" data-care="dloff">Отменить</button></div>`;
 if(scope==='home'&&!S.settings.noJump&&!careS().njNo){let b=null;try{b=bmi()}catch(e){}
  if(b>=30)return`<div class="tip" id="careCard" style="margin-top:10px;display:flex;gap:8px;align-items:center"><span class="sp">🪶 <b>Без прыжков</b><div class="mut xs">ИМТ ${num(b.toFixed(1))}: прыжки и отжимания от пола сильно грузят суставы. Заменить их спокойными?</div></span><button class="pill acc" data-care="njon">Включить</button><button class="ib" data-care="njno" aria-label="не предлагать">✕</button></div>`}
 return''}
function careDraw(scope){try{const id='careBox_'+scope;let b=$(id);
 if(!b){const at=scope==='home'?$('coachBox'):(document.querySelector('#sumPage #q3')||document.querySelector('#sumPage [data-blk]'));if(!at)return;b=document.createElement('div');b.id=id;at.parentNode.insertBefore(b,at)}
 b.innerHTML=careCard(scope)}catch(e){if(typeof dbgLog==='function')try{dbgLog('err','Бережный режим: '+e.message)}catch(x){}}}
{const f=window.renderHome;if(typeof f==='function')window.renderHome=function(){const r=f.apply(this,arguments);careDraw('home');return r}}
{const f=window.renderSum;if(typeof f==='function')window.renderSum=function(){const r=f.apply(this,arguments);careDraw('sum');return r}}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-care]');if(!b)return;e.stopPropagation();const k=b.dataset.care;
 if(k==='back')carePzSheet();else if(k==='dlon')careDlOn();else if(k==='dlno')careDlNo();else if(k==='dloff'){careDlOff();toast('Лёгкая неделя отменена')}
 else if(k==='njon')careNjOn(true);else if(k==='njno')careSet({njNo:1});
 if(k!=='back'&&!(k==='njon'&&$('sheet').classList.contains('on')))render();else if(k==='njon'){careDraw('home')}});
