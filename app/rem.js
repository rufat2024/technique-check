/* ===== Напоминания: еда, вода, вес, самочувствие. Всё настраивается, по умолчанию выключено. ===== */
function remState(){const s=S.settings;const r=s.rem=s.rem||{};r.food=Object.assign({on:false,hint:true,late:30,t:['09:00','13:30','19:30']},r.food||{});r.water=Object.assign({on:false,every:120,from:'09:00',to:'21:00'},r.water||{});r.weigh=Object.assign({on:false,wd:1,time:'08:00'},r.weigh||{});r.mood=Object.assign({on:false,time:'21:00'},r.mood||{});r.food.t=(r.food.t||[]).slice().sort();return r}
const remMin=t=>{const a=String(t||'0:0').split(':');return(+a[0]||0)*60+(+a[1]||0)},remHM=m=>{m=Math.max(0,Math.min(1439,Math.round(m)));return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')};
const remName=t=>{const m=remMin(t);return m<630?'Завтрак':m<720?'Перекус':m<930?'Обед':m<1080?'Перекус':'Ужин'};
/* окно приёма: от середины до предыдущего до середины до следующего */
function remSlots(){const T=remState().food.t;return T.map((t,i)=>{const m=remMin(t);return{i,t,n:remName(t),m,a:i?(remMin(T[i-1])+m)/2:0,b:i<T.length-1?(m+remMin(T[i+1]))/2:1440}})}
function remCovered(sl,d){const x=(foodState().days||{})[d];if(!x)return false;if((x.skip||[]).includes(sl.t))return true;return(x.items||[]).some(it=>{if(it.ml&&typeof FOOD_ML!=='undefined'&&String((FOOD_ML.find(q=>q[0]===it.ml)||[])[1]||'').toLowerCase()===String(sl.n).toLowerCase())return true;const m=remMin(it.t);return m>=sl.a&&m<sl.b})}
function remMissed(){const r=remState();if(r.food.hint===false)return null;const d=today(),n=new Date(),now=n.getHours()*60+n.getMinutes();const L=remSlots().filter(s=>s.m+r.food.late<=now&&!remCovered(s,d));return L.length?L[L.length-1]:null}
function foodMissTip(){if(FD!==today())return'';const s=remMissed();if(!s)return'';
 return`<div class="card" id="fdMiss" style="margin-top:10px;display:flex;gap:12px;align-items:center;background:color-mix(in srgb,#f59e0b 12%,var(--card))"><div class="sgi" style="background:#f59e0b22;flex:none">⏰</div><div class="sp"><b>${s.n} не записан</b><div class="mut sm">По плану в ${s.t}. Добавь, пока помнишь.</div><div class="row" style="gap:8px;margin-top:8px"><button class="btn s" data-miss="add" data-mt="${s.t}">+ Добавить</button><button class="btn s sec" data-miss="skip" data-mt="${s.t}">Пропустил</button></div></div></div>`}
document.addEventListener('click',e=>{let b;
 if((b=e.target.closest('[data-miss]'))){const t=b.dataset.mt;if(b.dataset.miss==='skip'){const x=foodDay(today());x.skip=x.skip||[];x.skip.push(t);save();renderFood()}else{/* запись уйдёт в пропущенный приём и на его время, а не на «сейчас» */FD=today();foodEdit(-1,null,{t,ml:foodMlAuto(t)})}}
 else if((b=e.target.closest('[data-rtg]'))){const r=remState(),k=b.dataset.rtg;if(k==='hint')r.food.hint=r.food.hint===false;else{if(!window.Capacitor&&!r[k].on){toast('Напоминания работают в приложении на телефоне');return}r[k].on=!r[k].on}save();remApply(k!=='hint'&&r[k]&&r[k].on);if($('stg').classList.contains('on'))renderSet()}
 else if((b=e.target.closest('[data-rdel]'))){const r=remState();r.food.t.splice(+b.dataset.rdel,1);save();remApply();renderSet()}
 else if(e.target.closest('#remAdd')){const r=remState();if(r.food.t.length>=6)return toast('Не больше 6 приёмов');r.food.t.push(remHM(Math.min(1380,remMin(r.food.t[r.food.t.length-1]||'08:00')+150)));save();remApply();renderSet()}});
document.addEventListener('change',e=>{const el=e.target.closest('[data-rset]');if(!el)return;const r=remState(),p=el.dataset.rset.split('.'),v=el.value;if(!v)return;
 if(p[0]==='ft'){r.food.t[+p[1]]=v;r.food.t.sort()}else r[p[0]][p[1]]=el.type==='time'?v:+v;save();remApply();if($('stg').classList.contains('on'))renderSet()});
/* без уведомлений Android напоминания молчат, поэтому у тумблеров виден замок с кнопкой */
function remLock(){const r=remState();return typeof pmNo==='function'&&pmNo('ntf')&&(S.settings.remind.on||Object.keys(r).some(k=>r[k]&&r[k].on))?'<button class="tip" id="remNo" data-pm="ntf" style="display:block;width:100%;text-align:left;margin:8px 0">🔒 Уведомления запрещены на телефоне, поэтому напоминания не приходят. <b>Разрешить</b></button>':''}
async function remApply(ask){const ok=await setupRemind();if(ask&&!ok)toast(window.Capacitor?'Разреши уведомления в настройках телефона':'Напоминания работают в приложении на телефоне')}
function remCard(){const r=remState();const tgb=(k,on)=>`<button class="tg ${on?'on':''}" data-rtg="${k}" aria-label="переключить"></button>`,ti=(k,v)=>`<input type="time" data-rset="${k}" value="${v}" style="width:110px">`,sel=(k,v,L)=>`<select data-rset="${k}" style="width:auto">${L.map(o=>`<option value="${o[0]}" ${o[0]==v?'selected':''}>${o[1]}</option>`).join('')}</select>`;
 const WD=[[1,'Понедельник'],[2,'Вторник'],[3,'Среда'],[4,'Четверг'],[5,'Пятница'],[6,'Суббота'],[0,'Воскресенье']];
 return`<div id="remCard">${remLock()}<div class="srow"><div class="sp">Напоминать о еде<div class="mut xs">придёт, если приём не записан к своему времени</div></div>${tgb('food',r.food.on)}</div>
  <div class="srow"><div class="sp">Подсказка на «Питании»<div class="mut xs">карточка «приём не записан» внутри приложения</div></div>${tgb('hint',r.food.hint!==false)}</div>
  ${r.food.t.map((t,i)=>`<div class="srow"><div class="sp">${remName(t)}</div>${ti('ft.'+i,t)}<button class="ib" data-rdel="${i}" aria-label="убрать">✕</button></div>`).join('')}
  <div class="srow"><div class="sp"><button class="btn s sec" id="remAdd">+ Приём пищи</button></div>${sel('food.late',r.food.late,[[0,'сразу'],[15,'через 15 мин'],[30,'через 30 мин'],[60,'через час']])}</div>
  <div class="srow"><div class="sp">Напоминать о воде</div>${tgb('water',r.water.on)}</div>
  <div class="srow ${r.water.on?'':'dim'}"><div class="sp">Как часто</div>${sel('water.every',r.water.every,[[60,'каждый час'],[90,'каждые 1,5 часа'],[120,'каждые 2 часа'],[180,'каждые 3 часа']])}</div>
  <div class="srow ${r.water.on?'':'dim'}"><div class="sp">С и до</div>${ti('water.from',r.water.from)}${ti('water.to',r.water.to)}</div>
  <div class="srow"><div class="sp">Напоминать взвеситься<div class="mut xs">раз в неделю</div></div>${tgb('weigh',r.weigh.on)}</div>
  <div class="srow ${r.weigh.on?'':'dim'}"><div class="sp">${sel('weigh.wd',r.weigh.wd,WD)}</div>${ti('weigh.time',r.weigh.time)}</div>
  <div class="srow"><div class="sp">Напоминать отметить самочувствие<div class="mut xs">каждый день</div></div>${tgb('mood',r.mood.on)}</div>
  <div class="srow ${r.mood.on?'':'dim'}"><div class="sp">Время</div>${ti('mood.time',r.mood.time)}</div></div>`}
/* план уведомлений: 500+ еда (разовые на 14 дней, пересчёт при каждом открытии), 300+ вода, 400 вес, 410 самочувствие */
function remPlan(now){now=now||new Date();const r=remState(),L=[];
 if(r.food.on){const sl=remSlots();for(let d=0;d<14;d++){const dt=new Date(now.getFullYear(),now.getMonth(),now.getDate()+d),ds=typeof dkey==='function'?dkey(dt):dt.getFullYear()+'-'+String(dt.getMonth()+1).padStart(2,'0')+'-'+String(dt.getDate()).padStart(2,'0');
   sl.forEach(s=>{const at=new Date(dt.getTime()+(s.m+r.food.late)*60000);if(at<=now||remCovered(s,ds))return;L.push({id:500+d*10+s.i,title:s.n+' не записан 🍽',body:'Запиши, что ел, пока помнишь. Можно по фото.',schedule:{at,allowWhileIdle:true}})})}}
 if(r.water.on){let a=remMin(r.water.from),b=remMin(r.water.to),i=0;if(b<a)b=a;for(let m=a;m<=b&&i<30;m+=Math.max(30,r.water.every),i++)L.push({id:300+i,title:'Стакан воды 💧',body:'Пара глотков, и дальше по делам.',schedule:{on:{hour:Math.floor(m/60),minute:m%60},allowWhileIdle:true}})}
 if(r.weigh.on){const m=remMin(r.weigh.time);L.push({id:400,title:'Время взвеситься ⚖️',body:'Лучше утром натощак, так цифры честнее.',schedule:{on:{weekday:+r.weigh.wd+1,hour:Math.floor(m/60),minute:m%60},allowWhileIdle:true}})}
 if(r.mood.on&&lifeMods().mood!==false){const m=remMin(r.mood.time);L.push({id:410,title:'Как прошёл день? 🙂',body:'Отметь самочувствие, это одна секунда.',schedule:{on:{hour:Math.floor(m/60),minute:m%60},allowWhileIdle:true}})}
 return L}
{const base=setupRemind;setupRemind=async function(quiet){const N=window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.LocalNotifications;const r0=await base.apply(this,arguments);if(!N)return false;
 try{const L=remPlan();const pend=await N.getPending();const old=(pend.notifications||[]).filter(n=>n.id>=200&&n.id<700);if(old.length)await N.cancel({notifications:old.map(n=>({id:n.id}))});
  if(!L.length)return r0;let p=await N.checkPermissions();if(p.display!=='granted'&&!quiet)p=await N.requestPermissions();if(p.display!=='granted')return false;await N.schedule({notifications:L});return true}catch(e){return false}};
 /* поддержка целей по привычкам: пересобрать план нужно и тогда, когда последнюю такую цель сняли, иначе её уведомления продолжали бы приходить */let hw=false;const hgWas=()=>{const n=typeof hgNtf==='function'&&hgNtf(),r=n||hw;hw=n;return r};
 let q=0;const sv=save;save=function(){const x=sv.apply(this,arguments);const r=S.settings.rem;/* отметили привычку — сегодняшняя поддержка уже не нужна */if((r&&r.food&&r.food.on||hgWas())&&window.Capacitor){clearTimeout(q);q=setTimeout(()=>setupRemind(true),1500)}return x};
 /* при запуске всегда: если всё выключили на другом телефоне, старые уведомления нужно снять */
 if(window.Capacitor)setTimeout(()=>setupRemind(true),2500);
 /* облако принесло другие напоминания или расписание (второй телефон, ИИ): план уведомлений собирается заново */
 const key=()=>JSON.stringify([S.settings.remind,S.settings.rem,S.settings.care,S.habG,S.week,(S.cx||[]).map(c=>c.id+c.name),(S.dated||[]).map(p=>[p.id,p.date,p.tm,p.title])]);let at=0;
 const ad=adopt;adopt=function(){const k=key(),r=ad.apply(this,arguments);if(window.Capacitor&&key()!==k){clearTimeout(at);at=setTimeout(()=>setupRemind(true),300)}return r};
 /* разбор 5.37, Б8: разовые напоминания о еде продлеваются, когда приложение открывают снова (не чаще раза в 3 часа) */
 let lastRe=Date.now();document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible'||Date.now()-lastRe<3*36e5)return;const q=remState();if(!q.food.on&&!(typeof hgNtf==='function'&&hgNtf())||!window.Capacitor)return;lastRe=Date.now();setupRemind(true)})}
