/* ===== 6.31: «Программа» на 8–12 недель поверх плана на неделю. Неделя и этап считаются в progc.js; здесь числа тренировки (первая часть, без экрана) и окна.
   Комплексы не меняются никогда: числа недели считаются при показе «Сегодня» и при старте из комплекса плана (pgFor), поэтому до и после «Начать» они одни.
   Программа меняет только комплексы, которые стоят в плане недели. Комплекс не из плана, тренировка на дату, повтор из истории, навык и быстрый старт идут
   с теми числами, которые человек видит на кнопке. Изменённому упражнению ставится pb={k этап,s,r,w,t подходы, повторы, вес и отдых комплекса}:
   по нему история судит о прогрессе. Программы нет — pgFor отвечает null, и всё работает как раньше. ===== */

/* ---------- состояние ---------- */
function pgS(){const p=S.settings.prog;return p&&typeof p==='object'?p:{}}
function pgSet(p){S.settings.prog=p;save()}
const pgDays=from=>S.hist.filter(h=>h.date>=from&&woCounts(h)).map(h=>h.date);
const pgPz=()=>typeof carePzList==='function'?carePzList():[];
const pgWho=()=>pgWhoOf(S,today());
/* где мы сейчас: ответ pgWalk и st — буква этапа; null: программы нет */
function pgNow(){const c=pgS().cur;if(!c)return null;const W=pgWalk(c,pgDays(c.s),pgPz(),today()),sch=pgSch(c.n,pgWho());return Object.assign(W,{sch,st:sch[W.w-1],c})}
function pgOn(){const W=pgNow();return!!W&&W.k==='run'}
/* понедельник последней лёгкой недели программы: счёт «недель без передышки» (careWeeks) начинается после неё */
function pgLight(){const p=pgS(),L=(p.old||[]).map(x=>x.l||''),W=pgNow();if(W&&W.k!=='wait'){const sch=W.sch;W.done.forEach(x=>{if(sch[x.w-1]==='L')L.push(x.k)})}return L.sort().pop()||''}
const pgPlanCx=()=>[...new Set(Object.values(S.week||{}).filter(Boolean))].map(id=>S.cx.find(c=>c.id===id)).filter(c=>c&&c.items.length);

/* ---------- числа недели ---------- */
/* вес на шаг выше: только такой, какой можно собрать, и не больше чем на 15%. 0: такого нет */
function pgUp(E,w,step){const o=invOptions(E),v=w<0?Math.min(0,+(w+(step||5)).toFixed(2)):o?o.find(x=>x>w+.01)||0:+(w+wtStep(E,step)).toFixed(2);return w<0?v:v>w&&v<=w*1.15+.01?v:0}
const pgMain=E=>E.t==='strength'&&((E.m||[]).length>1||(E.m2||[]).length>0);
/* секунды тренировки. pair: суперсет и круговая отдыхают только после круга; без него — та же оценка, что «~N мин» в приложении (woxEst) */
function pgSec(c,L,pair){const car=i=>kindOf(EX(i.ex))==='cardio';let s=0;const G={};L.forEach(i=>{s+=60;if(car(i)){s+=(i.reps||0)*60;return}const n=i.sets||0,g=pair&&(c.circ?'*':i.ss);s+=n*40;if(!g){s+=n*(i.rest||0);return}const q=G[g]=G[g]||{n:0,r:0};q.n=Math.max(q.n,n);q.r=Math.max(q.r,c.circ?c.circR||90:i.rest||0)});for(const g in G)s+=G[g].n*G[g].r;return s}
const pgFits=(c,A,B)=>pgSec(c,B)<=pgSec(c,A)*1.2&&pgSec(c,B,1)<=pgSec(c,A,1)*1.2;
/* упражнения комплекса c под этап k: новый список, сам комплекс не трогаем. who: {goal,lv,soft} */
function pgAdapt(c,k,who){const A=c.items,B=A.map(i=>Object.assign({},i)),KD=A.map(i=>kindOf(EX(i.ex)));if(who.soft&&k==='s')k='r';
 if(k==='L')lightItems(A,39).forEach((o,q)=>{if(KD[q]!=='cardio')B[q]=Object.assign({},A[q],o)});
 /* больше повторов при том же весе (на время — секунд): этап «Больше повторов» и запасной ход там, где веса или подхода прибавить нельзя */
 const more=q=>{const i=A[q],o=B[q];if(KD[q]==='reps'){if(i.reps<(i.w>0?20:30))o.reps=i.reps+(i.reps>8?2:1)}else if(KD[q]==='time'&&!who.soft&&i.reps<120)o.reps=i.reps+Math.max(5,Math.round(i.reps*.02)*5)};
 const each=f=>A.forEach((i,q)=>{if(KD[q]!=='cardio'&&i.sets>0&&i.reps>0)f(i,q,EX(i.ex),B[q])});
 if(k==='i')each((i,q,E,o)=>{if(KD[q]!=='reps'||!i.w)return;const w=i.w<0?+(i.w-(i.step||5)).toFixed(2):coLower(E,i.w,1,.85,i.step);if(!w)return;o.w=w;if(i.reps<20)o.reps=Math.min(20,i.reps+2)});
 if(k==='r')each((i,q)=>more(q));
 if(k==='t'){each((i,q,E,o)=>{if(!c.circ&&i.rest>=60)o.rest=Math.max(45,i.rest-15)});if(c.circ)each((i,q)=>more(q))}
 if(k==='s')each((i,q,E,o)=>{if(KD[q]==='reps'&&E.t==='core')return;const up=KD[q]==='reps'&&i.w?pgUp(E,i.w,i.step):0;if(KD[q]!=='reps'||!i.w||!(i.w<0?up>i.w:up))return more(q);
  /* меньше шести повторов только при цели «сила», мелким мышцам не меньше восьми */const lo=!pgMain(E)?8:who.goal==='strength'&&who.lv>1?4:6,r=Math.max(lo,Math.round(i.reps*.75));if(r>=i.reps)return;
  o.w=up;o.reps=r;if(who.goal!=='lose'&&!c.circ&&i.rest>0&&i.rest<180){o.rest=Math.min(180,i.rest+30);if(!pgFits(c,A,B))o.rest=i.rest}});
 if(k==='v'){/* подход сверху: сначала большим упражнениям, пока тренировка не длиннее на 20%. Суперсет и круговая получают его целиком */
  const top=who.soft?3:who.lv<2?4:5,U=[];each((i,q)=>{if(KD[q]==='time'&&who.soft)return;const g=c.circ?'*':i.ss,u=g&&U.find(x=>x.g===g);if(u)u.q.push(q);else U.push({g,q:[q],m:0})});U.forEach(u=>u.m=u.q.some(q=>pgMain(EX(A[q].ex)))?0:1);let n=0;
  [0,1].forEach(m=>U.filter(u=>u.m===m).forEach(u=>{if(u.q.some(q=>A[q].sets>=top))return;u.q.forEach(q=>B[q].sets++);if(pgFits(c,A,B))n++;else u.q.forEach(q=>B[q].sets--)}));if(!n)each((i,q)=>more(q))}
 A.forEach((i,q)=>{const o=B[q];if(['sets','reps','w','rest'].some(f=>(o[f]||0)!==(i[f]||0)))o.pb={k,s:i.sets,r:i.reps,w:i.w||0,t:i.rest||0}});return B}
/* числа сегодняшней недели для комплекса плана: {w,n,k,items,ch есть ли отличия}; null — как в комплексе (программы нет, не началась или пройдена, комплекс не из плана).
   Не складываем облегчения: лёгкая неделя «руками» и первая тренировка после болезни важнее программы (care.js). После перерыва от двух недель упражнение
   остаётся с числами комплекса, и «С возвращением» (coach.js) снижает уже их; в лёгкую неделю сразу берём сниженное после перерыва вместо лёгкого */
function pgFor(c){if(!c||!pgS().cur||!Object.values(S.week||{}).includes(c.id))return null;const W=pgNow();if(!W||W.k!=='run'||careLight()||careSoft())return null;
 const L=pgAdapt(c,W.st,pgWho()),bk=c.items.some(i=>i.ex&&kindOf(EX(i.ex))!=='cardio'&&coBackLevel(i.ex)>0)?coBack(c.items):null;if(bk)bk.forEach((o,q)=>{if(o.back)L[q]=W.st==='L'?o:Object.assign({},c.items[q])});
 return{w:W.w,n:W.n,k:W.st,items:L,ch:L.some(i=>i.pb||i.back)}}
/* упражнение в неделю программы сделано чисто, если набралась норма комплекса: столько же подходов, повторов и вес не меньше. Лишний подход недели объёма
   не портит «чисто», а лёгкая и тяжёлая неделя сами по себе ни прогрессом, ни спадом не считаются */
function pgFull(e){const p=e.pb||e.pg;return!e.low&&!e.cut&&e.sets.filter(s=>s.done!==false&&s.reps>=p.r&&(s.w||0)>=p.w-.01).length>=p.s}
/* «прошлый раз» для прибавки веса: недели, где программа сама изменила вес, пропускаем */
function pgLast(id){for(let i=S.hist.length-1;i>=0;i--){const e=(S.hist[i].ex||[]).find(x=>x.id===id);if(e&&!(e.pg&&!e.full&&'isL'.includes(e.pg.k)))return e}return null}
/* на неделе легче или тяжелее комплекса «пора прибавить» молчит: сегодня делаются другие числа */
function pgMute(i){if(!pgS().cur||!pgPlanCx().some(c=>c.items.includes(i)))return false;const W=pgNow();return W.k==='run'&&'isL'.includes(W.st)}

/* ---------- старт ---------- */
/* готовность низкая: облегчаем числа комплекса, а не уже поднятые программой */
{const f=window.lightItems;window.lightItems=function(items,v){return f(items.map(i=>{if(!i||!i.pb)return i;const o=Object.assign({},i,{sets:i.pb.s,reps:i.pb.r,w:i.pb.w,rest:i.pb.t});delete o.pb;return o}),v)}}
{const f=window.startItems;window.startItems=async function(title,items,cxId){const c=cxId&&S.cx.find(x=>x.id===cxId),V=!window.PG_PLAIN&&c&&Array.isArray(items)&&(items===c.items||items.some(i=>i&&(i.pb||i.back)))?pgFor(c):null;
 if(!V)return f.apply(this,arguments);if(!(await woReady(items)))return;
 const L=items===c.items?V.items:items,lt=V.k==='L',t0=Date.now(),sk=window.CO_SKIP,sf=window.CARE_SOFT;/* лёгкая неделя уже облегчила: ни про готовность, ни про перерыв не спрашиваем */if(lt)window.CO_SKIP=window.CARE_SOFT=1;
 let r;try{r=await f.call(this,title,L,cxId)}finally{window.CO_SKIP=sk;window.CARE_SOFT=sf}
 const a=S.active;if(!a||a.start<t0)return r;const M=L.filter(i=>i&&i.ex),low=!lt&&a.light;
 M.forEach((o,q)=>{const e=a.ex[q];if(!e||e.id!==o.ex)return;if(o.back&&lt){e.back=o.back;const b=c.items.find(i=>i.ex===o.ex);if(b&&e.kind!=='cardio')e.target=b.reps}if(!o.pb)return;/* облегчили по готовности: дальше это обычная облегчённая тренировка */if(low){if(e.kind!=='cardio')e.target=o.pb.r}else e.pb=o.pb});
 if(!low)a.pg={w:V.w,n:V.n,k:V.k};if(lt)a.light=50;save();if($('wo').classList.contains('on'))renderWo();return r}}
async function pgPlainStart(id){window.PG_PLAIN=1;try{await startCx(id)}finally{window.PG_PLAIN=0}}
/* в начатой тренировке вернуть числа комплекса, пока не сделан ни один подход */
function pgPlain(){const a=S.active;if(!a||a.ex.some(e=>e.sets.some(s=>s.done)))return;a.ex.forEach(e=>{const p=e.pb;if(!p)return;e.target=p.r;e.rest=p.t;e.sets=[...Array(p.s)].map(()=>({reps:p.r,w:p.w,done:false}));delete e.pb;delete e.why});if(a.pg&&a.pg.k==='L')delete a.light;delete a.pg;save();renderWo();toast('Числа как в комплексе')}

/* ---------- слова ---------- */
const PG_C={i:'#3a9be8',b:'#5b6cf0',v:'#8b6cf0',r:'#19a596',t:'#e08a1e',s:'#f0603a',L:'#35b069'},PG_H={i:45,b:58,r:70,t:74,v:86,s:100,L:30};
const pgIt=(s,r,w,k)=>k==='time'?s+'×'+r+' с':s+'×'+r+(w?' · '+kg(w):'');
/* строка под упражнением: что стоит в комплексе, если на этой неделе иначе */
function pgWas(i,o){const p=o&&o.pb,E=EX(i.ex);if(!p)return'';const t=p.s!==o.sets||p.r!==o.reps||p.w!==(o.w||0)?pgIt(p.s,p.r,p.w,kindOf(E)):'отдых '+p.t+' с, сейчас '+o.rest+' с';return`<div class="mut xs pgWas">в комплексе ${t}</div>`}
/* что этап меняет на самом деле: по комплексам плана, а не по обещанию (без весов «вес на шаг больше» превращается в повторы) */
function pgWhat(k){const who=pgWho(),n={up:0,dn:0,set:0,less:0,rep:0,rest:0};let all=0;pgPlanCx().forEach(c=>pgAdapt(c,k,who).forEach(o=>{const p=o.pb;if(kindOf(EX(o.ex))!=='cardio')all++;if(!p)return;if((o.w||0)>p.w)n.up++;else if((o.w||0)<p.w)n.dn++;else if(o.sets>p.s)n.set++;else if(o.sets<p.s||o.reps<p.r)n.less++;else if(o.reps>p.r)n.rep++;else n.rest++}));
 if(!all||k==='b')return PG_ST[k][1];const key={i:'dn',v:'set',r:'rep',t:'rest',s:'up',L:'dn'}[k],any=Object.values(n).some(Boolean);
 if(n[key])return PG_ST[k][1]+(k==='s'&&n.rep?'. Где веса не прибавить, чуть больше повторов':'');return!any?'всё как в комплексе'+(k==='i'?', войти в ритм':''):n.rep?'вес тот же, повторов чуть больше':n.less?'подходов и повторов меньше':PG_ST[k][1]}
const pgCap=t=>t[0].toUpperCase()+t.slice(1),pgDt=d=>new Date(d+'T12:00').toLocaleDateString('ru-RU',{day:'numeric',month:'long'});
const pgDtS=d=>new Date(d+'T12:00').toLocaleDateString('ru-RU',{day:'numeric',month:'short'}).replace('.','');
const pgWk=n=>n+' '+plur(n,'неделя','недели','недель'),pgWo=n=>n+' '+plur(n,'тренировка','тренировки','тренировок');
/* «Сводка»: хвост к строке тренировки дня */
function pgShort(c){const V=pgFor(c);return V?` · неделя ${V.w}: ${PG_ST[V.k][0].toLowerCase()}`:''}
/* столбики недель. cur 0 — просто показать схему */
function pgBars(sch,cur,h,num,lab){return`<div class="pgw${cur?'':' all'}" role="img" aria-label="${esc(lab)}">${[...sch].map((k,i)=>`<span class="${cur&&i+1<cur?'d':i+1===cur?'cur':''}"><i style="--c:${PG_C[k]};height:${Math.round(h*PG_H[k]/100)}px"></i>${num?i+1:''}</span>`).join('')}</div>`}
function pgSub(){const W=pgNow();return!W?'8–12 недель: нагрузка растёт волнами':W.k==='wait'?'начнётся '+pgDt(W.s):W.k==='fin'?'пройдена, посмотри итог':`неделя ${W.w} из ${W.n}: ${PG_ST[W.st][0].toLowerCase()}`}

/* ---------- карточка на «Сегодня» ---------- */
function pgCard(){const W=pgNow(),top=(c,ic,b,t)=>`<button class="pgT" data-pg="open"><span class="sgi" style="--c:${c}">${ic}</span><span class="sp"><b>${b}</b><span class="mut sm" style="display:block">${t}</span></span><span class="mut">›</span></button>`,box=(c,h)=>`<div class="card sgc" id="pgCard" style="--c:${c}">${h}</div>`;
 if(!W)return'';const plan=pgPlanCx().length>0,goal=S.profile.freq||3;
 if(W.k==='wait')return box(PG_C.i,top(PG_C.i,'📈','Программа начнётся '+pgDt(W.s),pgWk(W.n)+'. До этого тренируйся как обычно.'));
 if(W.k==='fin'){const d=new Set(pgDays(W.s).filter(x=>x<=W.end)).size;return box(PG_C.L,`${top(PG_C.L,'🏁','Программа пройдена',pgWk(W.n)+', '+pgWo(d))}<button class="btn" data-pg="sum" style="margin-top:12px">Посмотреть итог</button>`)}
 const last=W.w===W.n&&W.d>=goal,c=PG_C[W.st];
 return box(c,`${top(c,'📈',`Неделя ${W.w} из ${W.n} · ${PG_ST[W.st][0]}`,pgCap(plan?pgWhat(W.st):'плана на неделю нет, программа подождёт')+'.')}
 ${pgBars(W.sch,W.w,34,0,`Неделя ${W.w} из ${W.n}, пройдено ${W.done.length}`)}
 <div class="mut xs" id="pgCnt" style="margin-top:10px">${carePause()?'Пауза: программа подождёт.':`На этой неделе ${W.d} из ${goal} ${plur(goal,'тренировки','тренировок','тренировок')}.`}${W.rep?' Неделю повторим.':W.miss?` ${W.miss===1?'Прошлая неделя не засчитана':'Пропущено '+pgWk(W.miss)}, программа сдвинулась.`:''}</div>
 ${plan?last?'<button class="btn s" data-pg="sum" style="margin-top:10px">Подвести итог</button>':'':'<button class="btn s" data-pg="plan" style="margin-top:10px">Собрать план</button>'}`)}
/* предложение: одна тихая строка под тренировкой дня, ✕ убирает её насовсем (вход остаётся в меню «⋯»). Без плана на неделю и в бережное время не показываем */
function pgAsk(){const p=pgS();if(p.cur||p.no||S.active||!pgPlanCx().length||pgWho().off)return'';
 return`<div class="card" id="pgAsk" style="padding:10px 14px;display:flex;gap:8px;align-items:center"><button class="pgT sp" data-pg="new"><span style="font-size:20px" aria-hidden="true">📈</span><span class="sp"><b class="sm">Программа на 8–12 недель</b><span class="mut xs" style="display:block">нагрузка растёт волнами, план остаётся твоим</span></span></button><button class="ib" data-pg="no" aria-label="Не предлагать">✕</button></div>`}
function pgDraw(){try{const b=$('pgBox');if(!b)return;b.innerHTML=pgCard();let q=$('pgAskBox');if(!q){q=document.createElement('div');q.id='pgAskBox';$('nextBox').insertAdjacentElement('afterend',q)}q.innerHTML=pgAsk();
 /* «как в комплексе» под кнопкой старта */const V=!S.active&&selDay!=null&&pgFor(S.cx.find(c=>c.id===S.week[selDay]));if(V&&V.ch){const s=document.querySelector('#nextBox [data-act=start][data-cx]');if(s){const n=s.nextElementSibling,sh=n&&n.dataset&&n.dataset.short!=null;if(sh)n.style.marginRight='8px';(sh?n:s).insertAdjacentHTML('afterend',`<button class="btn sec s" data-pgplain="${s.dataset.cx}" style="margin-top:8px">Как в комплексе</button>`)}}
 }catch(e){if(typeof dbgLog==='function')try{dbgLog('err','Программа: '+e.message)}catch(x){}}}
{const f=window.renderHome;window.renderHome=function(){const r=f.apply(this,arguments);pgDraw();return r}}

/* ---------- окна ---------- */
/* новая программа: сколько недель, когда начать, что будет по неделям */
let PGN=null;
function pgNew(){const td=today();if(pgS().cur&&pgNow().k!=='fin')return pgOpen();
 if(pgWho().off){sheet(`<h2>Программа</h2><div class="mut sm">Сейчас нагрузку лучше подбирать по самочувствию и по совету врача, а не по неделям. Программу можно начать позже.</div><button class="btn" data-close style="margin-top:14px">Понятно</button>`);return}
 if(!pgPlanCx().length){PW=PW||planDefaults();PW.prog=1;planWizard();toast('Сначала соберём план на неделю, программа пойдёт по нему');return}
 PGN={n:8,at:dow()>3?1:0};const mon=pgMon(td),draw=()=>{const g=PGN,who=pgWho(),sch=pgSch(g.n,who),s=pgDay(mon,g.at*7),R=[];[...sch].forEach((k,i)=>{const l=R[R.length-1];if(l&&l.k===k)l.b=i+1;else R.push({k,a:i+1,b:i+1})});const WH={};R.forEach(x=>WH[x.k]=WH[x.k]||pgWhat(x.k));
  $('sheetIn').innerHTML=`<h2>📈 Программа</h2><div class="mut sm">План и комплексы остаются твоими. Программа каждую неделю чуть меняет подходы, повторы и вес, а потом даёт отдохнуть.</div>
  <label class="f">Сколько недель</label><div class="row wrapf" style="gap:6px" id="pgL">${PG_N.map(n=>`<button class="chip ${g.n===n?'on':''}" data-pn="${n}" aria-pressed="${g.n===n}">${pgWk(n)}</button>`).join('')}</div>
  <label class="f">Когда начать</label><div class="row wrapf" style="gap:6px" id="pgS0">${[0,1].map(a=>`<button class="chip ${g.at===a?'on':''}" data-pa="${a}" aria-pressed="${g.at===a}">${a?'Со следующей недели':'С этой недели'}</button>`).join('')}</div>
  <div class="mut xs" style="margin-top:6px">${g.at?`Начнём в понедельник, ${pgDt(s)}.`:`Неделя идёт с понедельника, ${pgDt(s)}: что уже сделано, засчитается.`}</div>
  ${pgBars(sch,0,64,1,`${pgWk(g.n)}, лёгкие: ${[...sch].map((k,i)=>k==='L'?i+1:0).filter(Boolean).join(', ')}`)}
  <div style="margin-top:8px" id="pgList">${R.map(x=>`<div class="pgR"><span class="pgN" style="background:${PG_C[x.k]};${x.a<x.b?'width:auto;padding:0 9px':''}">${x.a<x.b?x.a+'–'+x.b:x.a}</span><div class="sp"><b>${PG_ST[x.k][0]}</b><div class="mut xs">${pgCap(WH[x.k])}</div></div></div>`).join('')}</div>
  <div class="tip" style="margin-top:10px">Цель: ${GOALS[who.goal].toLowerCase()}.${who.soft?' Без тяжёлых недель и не больше трёх подходов: ты указал возраст или ограничения по здоровью.':who.lv<2?' Мягкий вариант для новичка.':''} Пропустил неделю или встал на паузу — программа подождёт.</div>
  <button class="btn" id="pgGo" style="margin-top:12px">Начать</button>${(pgS().old||[]).length?`<div class="mut xs" style="margin-top:14px">Прошлые программы</div>${pgS().old.slice().reverse().map(o=>`<button class="srow" data-po="${esc(o.id)}" style="width:100%;text-align:left"><span class="sp"><b class="sm">${o.w} из ${pgWk(o.n)}</b><span class="mut xs" style="display:block">${pgDtS(o.s)} – ${pgDtS(o.e)} · ${pgWo(o.d)}</span></span><span class="mut">›</span></button>`).join('')}`:''}<button class="btn sec" data-close style="margin-top:10px">Отмена</button>`};
 sheet('',el=>{el.onclick=e=>{let b;if((b=e.target.closest('[data-pn]'))){PGN.n=+b.dataset.pn;draw()}else if((b=e.target.closest('[data-pa]'))){PGN.at=+b.dataset.pa;draw()}else if((b=e.target.closest('[data-po]'))){const o=(pgS().old||[]).find(x=>x.id===b.dataset.po);if(o)pgSum(o)}
  else if(e.target.closest('#pgGo')){const s=pgDay(pgMon(today()),PGN.at*7);pgStart(PGN.n,s);closeSheet();show('home');toast(PGN.at?'Программа начнётся '+pgDt(s):'Программа началась: неделя 1 из '+PGN.n)}}});draw()}
function pgStart(n,s){const p=pgEnd();p.cur={id:uid(),s,n};pgSet(p)}
/* объект без текущей программы: она уходит в пройденные */
function pgEnd(){const c=pgS().cur;return pgClose(pgS(),c?pgDays(c.s):[],pgPz(),today(),pgWho())}
/* идущая программа: недели, что в каждой, действия */
function pgOpen(){const W=pgNow();if(!W)return pgNew();if(W.k==='fin')return pgSum();const wait=W.k==='wait',WH={},what=k=>WH[k]=WH[k]||pgCap(pgWhat(k));
 const row=(k,i)=>{const w=i+1,dn=W.done[i],cur=!wait&&w===W.w,d=dn?dn.k:pgDay(wait?W.s:W.cw,(w-W.w)*7+(W.rep&&w>W.w?7:0));
  return`<div class="pgR"${cur?' id="pgCur"':''}><span class="pgN" style="background:${dn||cur?PG_C[k]:mixA(PG_C[k],22)};${dn||cur?'':'color:var(--tx)'}">${dn?'✓':w}</span><div class="sp"><b>${PG_ST[k][0]}</b>${cur?' <span class="pill acc">сейчас</span>':''}<div class="mut xs">${what(k)}</div></div><span class="mut xs" style="white-space:nowrap;padding-top:3px">${dn||cur||wait?'':'≈ '}${pgDtS(d)}</span></div>`};
 sheet(`<h2>📈 ${wait?'Программа: '+pgWk(W.n):`Неделя ${W.w} из ${W.n}`}</h2><div class="mut sm">${wait?'Начнётся '+pgDt(W.s)+'.':PG_ST[W.st][0]+': '+pgWhat(W.st)+'. Комплексы при этом не меняются.'}</div>
 ${pgBars(W.sch,wait?0:W.w,56,1,wait?pgWk(W.n):`Неделя ${W.w} из ${W.n}, пройдено ${W.done.length}`)}
 ${W.skip?`<div class="tip" style="margin-top:10px">Не засчитано: ${pgWk(W.skip)}. Неделя без тренировок и на паузе не сгорает, программа сдвигается.</div>`:''}
 <div style="margin-top:8px">${[...W.sch].map(row).join('')}</div>
 ${wait?'':`<div class="grid2" style="margin-top:12px"><button class="btn sec" id="pgPz">⏸ Пауза</button><button class="btn sec" id="pgRp">${W.rep?'Не повторять':'↻ Повторить'}</button></div><div class="mut xs" style="margin-top:6px">${W.rep?`Следующая неделя снова будет ${W.w}-й.`:'«Повторить»: следующая неделя будет такой же, остальные сдвинутся.'}</div>`}
 <button class="btn sec" id="pgStop" style="margin-top:10px">${wait?'Отменить программу':'Закончить раньше'}</button><button class="btn" data-close style="margin-top:10px">Закрыть</button>`,el=>{const q=id=>el.querySelector(id);
  if(!wait){q('#pgPz').onclick=()=>carePzSheet();q('#pgRp').onclick=()=>{const p=pgS(),c=p.cur,rp=(c.rp||[]).filter(x=>x!==W.cw);if(!W.rep)rp.push(W.cw);pgSet(Object.assign({},p,{cur:Object.assign({},c,{rp})}));render();pgOpen();toast(W.rep?'Программа пойдёт дальше':'Неделю '+W.w+' повторим')}}
  q('#pgStop').onclick=async()=>{if(!(await ask(wait?'Отменить программу?':`Закончить программу на неделе ${W.w} из ${W.n}?<br><span class="mut sm" style="font-weight:400">Тренировки и комплексы останутся. Дальше всё пойдёт по обычному плану.</span>`,wait?'Отменить':'Закончить','Продолжить',true)))return;
   const n0=(pgS().old||[]).length,p=pgEnd(),o=(p.old||[]).find(x=>x.id===W.c.id);pgSet(p);closeSheet();render();if(o)pgSum(o);else toast('Программа отменена')}})}
/* что выросло за программу: лучший подход первой и последней обычной тренировки. Лёгкие и облегчённые не считаем, между ними должно быть не меньше двух недель */
function pgGrow(s,e){const by={};S.hist.filter(h=>h.date>=s&&h.date<=e&&!h.part).slice().sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:(a.ts||0)-(b.ts||0)).forEach(h=>(h.ex||[]).forEach(x=>{if(pgSkip(x))return;let v=0,t=null;x.sets.forEach(q=>{const a=anTop(Object.assign({},x,{sets:[q]}));if(a>v){v=a;t=q}});if(t)(by[x.id]=by[x.id]||[]).push({d:h.date,v,r:+t.reps||0,w:+t.w||0})}));
 const R=[];let few=0;for(const id in by){const L=by[id],a=L[0],b=L[L.length-1];if(L.length<2||pgDiff(a.d,b.d)<14){few++;continue}const same=!!a.w===!!b.w||isAsst(EX(id)),dw=+(b.w-a.w).toFixed(2),p=same&&a.v>0?Math.round((b.v/a.v-1)*100):0;
  const t=!same?dw>0?['+'+num(dw)+' кг',1]:['без веса',0]:dw>0&&b.r>=a.r?['+'+num(dw)+' кг',1]:!dw&&b.r>a.r?[`+${b.r-a.r} повт.`,1]:p>=2?[`сила +${p}%`,1]:p<=-2?[`−${-p}%`,-1]:['так же',0];R.push({id,n:L.length,a,b,t:t[0],up:t[1],m:pgMain(EX(id))?1:0})}
 R.sort((x,y)=>y.m-x.m||y.n-x.n);return{L:R.slice(0,6),up:R.filter(x=>x.up>0).length,all:R.length,few}}
const pgSkip=x=>x.soft||x.low||x.kind==='cardio'||x.kind==='time'||!(x.sets||[]).length;
/* итог. o — запись о пройденной; без неё подводим итог текущей: она уходит в пройденные, когда выбран следующий шаг */
function pgSum(o){const live=!o,W=live?pgNow():null;if(live){if(!W||W.k==='wait')return pgOpen();o=(pgEnd().old||[]).find(x=>x.id===W.c.id);if(!o)return pgOpen();if(W.k==='run')o=Object.assign({},o,{w:W.w})}
 const G=pgGrow(o.s,o.e),h=Math.round(S.hist.filter(x=>x.date>=o.s&&x.date<=o.e&&!x.log).reduce((q,x)=>q+(x.dur||0),0)/3600),full=o.w>=o.n,free=!pgS().cur||live,tile=(v,t,c)=>`<div class="wot" style="--c:${c}"><span class="mut xs">${t}</span><b>${v}</b></div>`,st=x=>x.w<0?`${x.r}, помощь ${num(-x.w)} кг`:x.w?`${x.r} × ${num(x.w)} кг`:x.r+' повт.';
 sheet(`<h2>${full?'🏁 Программа пройдена':'Итог программы'}</h2><div class="mut sm">${pgDt(o.s)} – ${pgDt(o.e)}${full?'':`. Пройдено ${o.w} из ${pgWk(o.n)}`}</div>
 <div class="wotr" style="margin-top:12px">${tile(o.w,plur(o.w,'неделя','недели','недель'),'#5b6cf0')}${tile(o.d,plur(o.d,'тренировка','тренировки','тренировок'),'#35c26b')}${h?tile(h+' ч','время','#3a9be8'):''}</div>
 <h3 style="margin-top:16px">Что выросло</h3>${G.L.length?`<div class="mut xs" id="pgHow">Первая и последняя обычная тренировка, лучший подход. Лёгкие недели не считаю.</div>${G.L.map(x=>`<div class="pgR"><div class="sp"><b class="sm">${esc(EX(x.id).n)}</b><div class="mut xs">${st(x.a)} → ${st(x.b)}</div></div><span class="pill" style="${x.up>0?`background:${mixA('#35b069',20)};color:var(--tx)`:''}">${x.t}</span></div>`).join('')}${G.few?`<div class="mut xs" style="margin-top:8px">Ещё ${G.few} ${plur(G.few,'упражнение','упражнения','упражнений')}: данных мало, сравнить нечего.</div>`:''}`
 :`<div class="tip" id="pgFew">Данных мало: нужно хотя бы две обычные тренировки с одним упражнением и две недели между ними.</div>`}
 ${free?`<button class="btn" id="pgAg" style="margin-top:14px">Новая программа</button><button class="btn sec" id="pgJust" style="margin-top:10px">Просто тренироваться</button>`:'<button class="btn sec" data-close style="margin-top:14px">Закрыть</button>'}`,el=>{if(!free)return;const end=()=>{if(live)pgSet(pgEnd())};
  el.querySelector('#pgAg').onclick=()=>{end();closeSheet();render();pgNew()};el.querySelector('#pgJust').onclick=()=>{end();closeSheet();render();if(live)toast('Программа закончена. Новую можно начать в меню «⋯»')}})}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-pg],[data-pgplain]');if(!b)return;e.stopPropagation();if(b.dataset.pgplain!=null){pgPlainStart(b.dataset.pgplain);return}const k=b.dataset.pg;
 if(k==='open')pgOpen();else if(k==='new')pgNew();else if(k==='sum')pgSum();else if(k==='plan')planWizard();else if(k==='plain')pgPlain();
 else if(k==='no'){pgSet(Object.assign({},pgS(),{no:1}));render();toast('Убрал. Программа есть в меню «⋯»')}});

/* ---------- мастер плана ---------- */
{const f=planPreview;planPreview=function(){const r=f.apply(this,arguments);try{const a=PW,b=$('ppSave');if(!a||!b||$('ppProg')||pgWho().off)return r;const W=pgNow();
 b.insertAdjacentHTML('beforebegin',W&&W.k==='run'?`<div class="tip" id="ppProg">📈 Программа продолжится по новому плану: неделя ${W.w} из ${W.n}.</div>`:W&&W.k==='wait'?'':`<div class="srow"><div class="sp"><b>Программа на 8–12 недель</b><div class="mut xs">нагрузка растёт волнами; недели выберешь после сохранения</div></div><button class="tg ${a.prog?'on':''}" id="ppProg" role="switch" aria-checked="${!!a.prog}" aria-label="Программа на 8–12 недель"></button></div>`);
 const t=$('ppProg');if(t&&t.classList.contains('tg'))t.onclick=()=>{a.prog=a.prog?0:1;t.classList.toggle('on',!!a.prog);t.setAttribute('aria-checked',!!a.prog)}}catch(e){}return r}}
{const f=planApply;planApply=function(a){const on=a&&a.prog,r=f.apply(this,arguments);if(on)setTimeout(()=>{if(!WIN.top()&&!S.active)pgNew()},400);return r}}

/* ---------- тренировка: почему числа другие ---------- */
{const f=window.woHero;window.woHero=function(a,nx){const h=f.apply(this,arguments);try{if(!a.pg||typeof SR==='object'&&SR)return h;const none=!a.ex.some(e=>e.sets.some(s=>s.done)),di=a.cur!=null&&a.ex[a.cur]?a.cur:nx?nx[0]:a.ex.length-1,e=a.ex[di],p=e&&e.pb,ch=a.ex.some(x=>x.pb);if(!ch||!p&&!none)return h;
 const s0=p&&e.sets[0],dif=p&&(e.sets.length!==p.s||e.target!==p.r||(s0.w||0)!==p.w),dw=p?(s0.w||0)-p.w:0,t=!p?'числа чуть другие, чем в комплексе':dif?`${/* этап обещал вес или подход, а прибавились повторы: говорим об этом */(p.k==='s'&&!dw||p.k==='v'&&e.sets.length===p.s)?'повторов больше, ':''}в комплексе ${pgIt(p.s,p.r,p.w,e.kind)}`:p.t!==e.rest?`отдых короче, в комплексе ${p.t} с`:'';if(!t&&!none)return h;
 return h.replace('<div class="wotb">',`<div class="tip" id="woPg" style="display:flex;gap:8px;align-items:center"><span class="sp">📈 Неделя ${+a.pg.w} · ${PG_ST[a.pg.k][0]}${t?': '+esc(t):''}</span>${none?'<button class="lnk" data-pg="plain" style="flex:none">Как в комплексе</button>':''}</div><div class="wotb">`)}catch(x){return h}}}

/* справка */
try{HELP.splice(HELP.findIndex(x=>x.k==='home')+1,0,{k:'prog',i:'📈',c:'#3bb273',n:'Программа',s:'8–12 недель: нагрузка растёт волнами',
 d:'Программа идёт поверх твоего плана на неделю. Она знает, какая сейчас неделя, и чуть меняет подходы, повторы, вес и отдых. Комплексы остаются прежними.',
 p:[['Втягиваемся','вес чуть легче, повторов больше'],['Набираем объём','подход сверху в главных упражнениях'],['Сила','вес на шаг больше, повторов меньше. Новичкам, после 50 и при ограничениях по здоровью вместо неё больше повторов'],['Лёгкая неделя','раз в 3–4 недели: вес легче, подходов меньше']],
 h:['Собери план на неделю, потом открой меню «⋯», «Программа». Выбери 8, 10 или 12 недель.','Начинай тренировку как обычно: числа недели уже стоят, рядом видно, сколько в комплексе.','Хочешь без изменений? Нажми «Как в комплексе».','Неделя без тренировок и неделя на паузе не сгорают: программа сдвигается. Неделя, где была хоть одна тренировка, засчитывается.','Программа меняет только комплексы из плана недели. Тренировки на дату, повтор из истории и быстрый старт идут со своими числами.','В конце будет итог: что выросло в главных упражнениях.'],
 a:[['Открыть программу',()=>{show('home');pgOpen()}]]})}catch(e){}
