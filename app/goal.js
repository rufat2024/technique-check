/* NookFit 5.37, «План к цели по весу»: прогноз даты по реальной динамике веса, недельные вехи, калории под выбранный темп,
   предложение сменить программу тренировок каждые 4–6 недель (только по кнопке, старые комплексы — в корзину или в список, на выбор).
   План хранится в S.settings.wplan, смена программы в S.settings.rot: синхронизируются с сервером вместе с настройками. */

const GL_PACE={lose:[['soft','Мягко',.5],['mid','Обычно',.75],['fast','Быстро',1]],muscle:[['soft','Мягко',.15],['mid','Обычно',.25],['fast','Быстро',.4]]};
const glDir=()=>{try{return goalUp()?1:-1}catch(e){return S.profile.goal==='muscle'?1:-1}};
/* средний вес за 7 дней до d: один утренний скачок не двигает прогноз */
/* 5.39: тот же «вес сейчас», что и на остальных экранах (calc.js) */
function glW(d){return wNow(d)}
/* темп по реальным взвешиваниям за 4 недели: наклон прямой, кг в неделю */
function glTrend(){const W=S.meas.filter(m=>m.weight&&m.date>=dAgo(28)).map(m=>({x:anDiff(dAgo(28),m.date),y:+m.weight}));if(W.length<3||W[W.length-1].x-W[0].x<10)return null;
 const n=W.length,mx=W.reduce((a,q)=>a+q.x,0)/n,my=W.reduce((a,q)=>a+q.y,0)/n;let sxy=0,sxx=0;W.forEach(q=>{sxy+=(q.x-mx)*(q.y-my);sxx+=(q.x-mx)**2});return{wk:sxx?sxy/sxx*7:0,n}}
function glDate(d){const x=new Date(d+'T12:00');return x.toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:x.getFullYear()!==new Date().getFullYear()?'numeric':undefined})}
/* 6.28: план годится, пока цель ведёт в ту же сторону. Старый план «90 → 80» после «Набрать мышцы» давал вехи от чужого старта и лишние сотни ккал */
function glPlan(){const p=S.settings.wplan;if(!(p&&p.from&&p.w0&&p.rate>0))return null;const d=glDir(),G=+S.settings.goalWeight||p.goal||0;return(p.dir||Math.sign((p.goal||0)&&p.goal-p.w0)||d)===d&&(!G||(G-p.w0)*d>0)?p:null}
/* план закончился: другая цель, целевой вес убрали, «Начать заново». Норма калорий, которую поставил он, уходит вместе с ним (вписанную человеком не трогаем) */
function glKcalOff(){const p=S.settings.wplan,g=foodState().goals;if(!p||!p.kcal)return false;const on=g.kcal===p.kcal;if(on)g.kcal=p.kcal0||0;delete p.kcal;delete p.kcal0;return on}
function glDrop(){const k=glKcalOff();delete S.settings.wplan;return k}
/* цель меняют профиль, мастер плана и мастер настройки: все через эту функцию. true = норма калорий вернулась к расчёту */
function goalSet(v){if(!v||S.profile.goal===v)return false;S.profile.goal=v;return glDrop()}
/* всё про цель одним объектом: сколько осталось, план, вехи, прогноз */
function glCalc(){const G=+S.settings.goalWeight||0,goal=S.profile.goal,cw=glW();if(!G||!cw||(goal!=='lose'&&goal!=='muscle'))return{G,cw,none:goal!=='lose'&&goal!=='muscle'?'keep':!G?'goal':'weight'};
 const dir=glDir(),left=+(G-cw).toFixed(1),done=dir<0?cw<=G+.05:cw>=G-.05,P=glPlan(),T=glTrend();const R={G,cw,dir,left,done,P,T};
 if(T){const toward=T.wk*dir>.05;R.toward=toward;if(toward){const wks=Math.abs(left)/Math.abs(T.wk);R.eta=dShift(today(),Math.round(wks*7));R.etaW=Math.ceil(wks)}}
 if(P){const tot=Math.max(1,Math.ceil(Math.abs(G-P.w0)/P.rate));R.planEnd=dShift(P.from,tot*7);R.weeks=tot;const M=[];
  for(let k=1;k<=tot;k++){const d=dShift(P.from,7*k),tg=k===tot?G:+(P.w0+dir*P.rate*k).toFixed(1);let act=null;if(d<=today()){const L=S.meas.filter(m=>m.weight&&m.date>=dShift(d,-3)&&m.date<=dShift(d,3)).map(m=>m.weight);act=L.length?+(L.reduce((s,x)=>s+x,0)/L.length).toFixed(1):null}
   M.push({k,d,tg,act,ok:act==null?null:dir<0?act<=tg+.3:act>=tg-.3,past:d<=today()})}
  R.M=M;R.wkNow=Math.min(tot,Math.max(1,Math.floor(anDiff(P.from,today())/7)+1));R.tgNow=+(P.w0+dir*P.rate*anDiff(P.from,today())/7).toFixed(1);if(dir<0?R.tgNow<G:R.tgNow>G)R.tgNow=G;
  if(R.eta)R.late=Math.round(anDiff(R.planEnd,R.eta)/7)}
 return R}
/* калории под темп: из реального расхода (как норма по динамике веса 5.34), иначе из расчётной нормы */
/* 6.28: записи берём, только если fadCalc сам считает их похожими на правду (why), и не дальше 150 ккал от текущей нормы, как в fadTick:
   при неполном дневнике «расход» выходил на сотни ккал ниже настоящего. 6.29: дневнику, который вёлся почти каждый день, верим целиком. why — почему расход по формуле */
function glKcal(rate){const dir=glDir(),g=S.profile.goal,up=g==='lose'?500:g==='muscle'?-250:0;let td=null,src='формула',why='';
 try{const r=fadCalc();why=r.why||'';if(r.tdee&&!why){const n=foodAuto().kcal+up;td=r.full?r.tdee:Math.min(n+150,Math.max(n-150,r.tdee));src=td===r.tdee?'данные':'поправка'}}catch(e){}
 if(!td){try{/* принятая норма по весу уже учла записи */const a=foodAuto();td=a.kcal+up;if(a.ad)src='поправка'}catch(e){}}if(!td)return null;
 let bmr=0;try{bmr=Math.round(foodBmr())}catch(e){}const k=Math.round(Math.max(bmr||0,td+dir*rate*7700/7)/50)*50;return{k,td:Math.round(td),src,bmr,why}}

/* ===== экран «Цель» ===== */
function openGoal(){if(!$('gol')){const d=document.createElement('div');d.className='full';d.id='gol';document.body.appendChild(d);d.addEventListener('click',glClick)}openFull('gol');renderGoal()}
function renderGoal(){let b='';try{b=glHtml()}catch(e){b=`<div class="emp"><span>⚠</span><b>Не получилось посчитать</b><div class="mut sm">${esc(e.message)}</div></div>`;if(typeof dbgLog==='function')try{dbgLog('err','Цель: '+e.message)}catch(x){}}
 $('gol').innerHTML=`<div class="topbar"><button class="ib" id="glBack" aria-label="назад">←</button><div class="sp" style="text-align:center"><h2 style="margin:0">Цель</h2></div><span style="width:40px"></span></div><div class="wrap" style="padding-top:0">${b}${rotSection()}</div>`}
function glHtml(){const R=glCalc(),kgf=v=>num(+(+v).toFixed(1))+' кг';
 if(R.none==='goal')return`<div class="emp"><span>🎯</span><b>Целевой вес не задан</b><div class="mut sm">Задай цель, и здесь появятся прогноз даты, вехи по неделям и калории под нужный темп.</div><button class="btn" data-gl="setgoal" style="margin-top:12px">Задать целевой вес</button></div>`;
 if(R.none==='weight')return`<div class="emp"><span>⚖</span><b>Нет ни одного взвешивания</b><div class="mut sm">Запиши вес, и план к цели ${kgf(R.G)} посчитается.</div><button class="btn" data-gl="weigh" style="margin-top:12px">Записать вес</button></div>`;
 if(R.none==='keep')return`<div class="emp"><span>🎯</span><b>Цель «${esc(GOALS[S.profile.goal]||'')}»</b><div class="mut sm">План к весу нужен для целей «Похудеть» и «Набрать мышцы». Цель меняется в профиле.</div></div>`;
 const P=R.P,pace=GL_PACE[R.dir<0?'lose':'muscle'];
 const tile=(ic,n,c,v,sub)=>`<div class="pqt" style="--c:${c}"><div class="pqh"><i>${ic}</i><span>${n}</span></div><div class="pqv"><b>${v}</b></div><div class="mut xs">${sub||''}</div></div>`;
 const T=[tile('⚖','Сейчас','#3bb273',kgf(R.cw),'по взвешиваниям за 7 дней'),tile('🎯','Цель','#5b6cf0',kgf(R.G),R.done?'взята!':'осталось '+kgf(Math.abs(R.left))),
  R.T?tile('📉','Темп','#f5a623',(R.T.wk>0?'+':R.T.wk<0?'−':'')+num(+Math.abs(R.T.wk).toFixed(2))+' кг',`в неделю, ${R.T.n} ${plur(R.T.n,'взвешивание','взвешивания','взвешиваний')} за 4 нед.`):tile('📉','Темп','#f5a623','—','нужно 3 взвешивания за 10+ дней'),
  tile('📅','Прогноз','#ec6ead',R.done?'✓':R.eta?glDate(R.eta).replace(/ \d{4}.*/,''):'—',R.done?'цель достигнута':R.eta?'через '+R.etaW+' '+plur(R.etaW,'неделю','недели','недель')+' по твоему темпу':R.T?'вес идёт не к цели':'по реальному темпу')];
 let verdict='';if(!R.done&&P&&R.eta){verdict=R.late>0?`По нынешнему темпу цель на ${R.late} ${plur(R.late,'неделю','недели','недель')} позже плана (${glDate(R.planEnd)}).`:R.late<0?`Идёшь быстрее плана на ${-R.late} ${plur(-R.late,'неделю','недели','недель')}.`:'Идёшь точно по плану.'}
 else if(!R.done&&R.T&&!R.toward)verdict=Math.abs(R.T.wk)<=.05?'Вес стоит. Причины смотри в «Анализ → Застой».':'Вес идёт в обратную сторону. Причины смотри в «Анализ → Застой».';
 let plan='';
 if(R.done)plan=`<div class="card sgc" style="--c:#35c26b;margin-top:12px"><h3>🎉 Цель взята</h3><div class="mut sm">Задай новую цель или держи вес: норма калорий станет поддерживающей, если сменить цель в профиле.</div>${glKcalLine()}<button class="btn sec" data-gl="setgoal" style="margin-top:10px">Новая цель</button></div>`;
 else if(!P){plan=`<div class="card sgc" style="--c:#5b6cf0;margin-top:12px"><h3>План к цели</h3><div class="mut sm">Выбери темп: появятся вехи на каждую неделю и калории под него.</div><div class="grid3" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:10px">${pace.map(([k,n,v])=>{const r=R.dir<0?R.cw*v/100:v;const w=Math.ceil(Math.abs(R.left)/r);return`<button class="glp" data-glp="${k}"><b>${n}</b><span>${num(+r.toFixed(2))} кг/нед</span><span class="mut xs">${w} ${plur(w,'неделя','недели','недель')}</span></button>`}).join('')}</div></div>`}
 else{const K=glKcal(P.rate),fg=foodGoals().kcal;const M=R.M,past=M.filter(m=>m.past&&m.ok!=null),hit=past.filter(m=>m.ok).length;
  const cur=M.findIndex(m=>!m.past);const show=M.filter((m,i)=>i>=Math.max(0,(cur<0?M.length:cur)-3)&&i<=(cur<0?M.length:cur)+2);if(M.length&&!show.includes(M[M.length-1]))show.push(M[M.length-1]);
  plan=`<div class="card sgc" style="--c:#5b6cf0;margin-top:12px"><div class="row"><h3 class="sp">Вехи по неделям</h3>${past.length?(c=>`<span class="pill" style="background:${mixA(c,15)};color:${inkA(c)}">${hit} из ${past.length}</span>`)(hit/past.length>=.6?'var(--ok)':'var(--warn)'):''}</div>
  <div class="mut xs" style="margin-top:2px">План с ${dshort(P.from)}: ${kgf(P.w0)} → ${kgf(R.G)}, ${num(+P.rate.toFixed(2))} кг в неделю, до ${glDate(R.planEnd)}</div>
  ${glChart(R)}
  <div style="margin-top:6px">${show.map((m,i)=>{const gap=i&&show[i-1].k<m.k-1?'<div class="mut xs" style="text-align:center">⋯</div>':'';const col=m.ok===true?'var(--ok)':m.ok===false?'var(--warn)':m.past?'var(--mut)':'var(--line)';
   return gap+`<div class="row glm ${!m.past&&(i===0||show[i-1].past)?'now':''}"><span class="gld" style="background:${col};${m.past?'':'color:var(--mut);background:var(--card2)'}">${m.ok===true?'✓':m.ok===false?'!':m.k}</span><span class="sp"><b>Неделя ${m.k}</b> <span class="mut xs">${dshort(m.d)}</span></span><span class="sm">${m.past?(m.act!=null?`<b>${kgf(m.act)}</b> <span class="mut xs">из ${kgf(m.tg)}</span>`:'<span class="mut xs">нет взвешивания · план '+kgf(m.tg)+'</span>'):`<span class="mut">цель</span> <b>${kgf(m.tg)}</b>`}</span></div>`}).join('')}</div></div>
  ${K?`<div class="card sgc" style="--c:#f5683c;margin-top:12px"><h3>Калории под этот темп</h3><div class="row" style="margin-top:6px"><span class="sp"><b style="font-size:22px">${K.k.toLocaleString('ru-RU')}</b> <span class="mut xs">ккал в день</span></span><span class="mut sm">сейчас норма ${fg.toLocaleString('ru-RU')}</span></div>
   <div class="mut xs" style="margin-top:4px">Расход ≈ ${K.td.toLocaleString('ru-RU')} ккал (${K.src==='данные'?'по твоим записям еды и веса':K.src==='поправка'?'по формуле с поправкой на твои записи':K.why==='odd'?'по формуле: расчёт по записям вышел странным':K.why==='weight'?'по формуле, точнее станет после 4 взвешиваний за 2 недели':'по формуле, точнее станет после 10 дней записей еды'}) ${R.dir<0?'−':'+'} ${Math.round(P.rate*1100)} ккал на темп.${K.k===Math.round(K.bmr/50)*50?' Ниже основного обмена не опускаю.'+(R.dir<0&&(K.td-K.k)*7/7700<P.rate-.05?' <b id="glSlow">На одной еде при такой норме выйдет около '+num(+Math.max(0,(K.td-K.k)*7/7700).toFixed(1))+' кг в неделю</b>, остальное добирай движением: шаги и кардио.':''):''}</div>
   ${Math.abs(K.k-fg)>=50?`<button class="btn sec s" data-gl="kcal" data-k="${K.k}" style="margin-top:10px">Сделать нормой: ${K.k.toLocaleString('ru-RU')} ккал</button>`:'<div class="mut xs" style="margin-top:6px">✓ Норма уже такая.</div>'}${glKcalLine()}</div>`:''}
  <div class="row" style="gap:8px;margin-top:10px">${pace.map(([k,n,v])=>`<button class="chip ${P.pace===k?'on':''}" data-glp="${k}">${n}</button>`).join('')}<span class="sp"></span><button class="lnk" data-gl="reset">Начать заново</button></div>`}
 return`<div class="pqg" style="margin-top:12px">${T.join('')}</div>${verdict?`<div class="tip" style="margin-top:10px">${esc(verdict)}</div>`:''}${plan}<button class="lnk" data-gl="setgoal" style="display:block;margin:12px auto 0">Изменить целевой вес</button>`}
/* норма от плана стоит как вписанная вручную: говорим об этом и даём вернуть прежнюю */
function glKcalLine(){const p=S.settings.wplan;return p&&p.kcal&&foodState().goals.kcal===p.kcal?`<div class="mut xs" id="glKc" style="margin-top:8px">Норму ${p.kcal.toLocaleString('ru-RU')} ккал поставил план, сама она не меняется. <button class="lnk" data-gl="kcal0">Вернуть прежнюю</button></div>`:''}
/* график: взвешивания, линия плана и прогноз пунктиром */
function glChart(R){const P=R.P,from=P.from,to=R.planEnd>today()?R.planEnd:today();const span=Math.max(7,anDiff(from,to));const W=320,H=110;
 const pts=S.meas.filter(m=>m.weight&&m.date>=from).map(m=>({x:anDiff(from,m.date),y:m.weight}));const ys=pts.map(p=>p.y).concat([P.w0,R.G]);const mx=Math.max(...ys)+.5,mn=Math.min(...ys)-.5,sp=mx-mn||1;
 const X=x=>(x/span*(W-16)+8).toFixed(1),Y=y=>(H-8-(y-mn)/sp*(H-16)).toFixed(1);let fc='';
 if(R.T&&R.toward){const x0=anDiff(from,today()),x1=Math.min(span,anDiff(from,R.eta));fc=`<line x1="${X(x0)}" y1="${Y(R.cw)}" x2="${X(x1)}" y2="${Y(R.cw+R.T.wk*(x1-x0)/7)}" stroke="#ec6ead" stroke-width="2" stroke-dasharray="5 4"/>`}
 return`<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:${H}px;margin-top:8px"><line x1="${X(0)}" y1="${Y(R.G)}" x2="${X(span)}" y2="${Y(R.G)}" stroke="var(--line)" stroke-dasharray="2 3"/><line x1="${X(0)}" y1="${Y(P.w0)}" x2="${X(anDiff(from,R.planEnd))}" y2="${Y(R.G)}" stroke="#5b6cf0" stroke-width="2" opacity=".55"/>${fc}
 ${pts.map(p=>`<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="3.2" fill="#3bb273"/>`).join('')}<text x="${W-8}" y="${(+Y(R.G)-4).toFixed(1)}" text-anchor="end" font-size="10" fill="var(--mut)">цель ${num(R.G)}</text></svg>
 <div class="row xs mut" style="gap:12px"><span><span class="pqdot" style="background:#3bb273"></span>вес</span><span><span class="pqdot" style="background:#5b6cf0"></span>план</span>${fc?'<span><span class="pqdot" style="background:#ec6ead"></span>прогноз</span>':''}</div>`}
function glClick(e){let b;const t=e.target;
 if(t.closest('#glBack')){closeFull('gol');try{render()}catch(x){}return}
 if((b=t.closest('[data-glp]'))){const R=glCalc(),v=(GL_PACE[R.dir<0?'lose':'muscle'].find(q=>q[0]===b.dataset.glp)||[])[2];if(!v)return;const old=glPlan();if(!old)glDrop();
  const rate=R.dir<0?(old?old.w0:R.cw)*v/100:v;S.settings.wplan=old?Object.assign({},old,{pace:b.dataset.glp,rate:+rate.toFixed(3)}):{from:today(),w0:+R.cw.toFixed(1),pace:b.dataset.glp,rate:+rate.toFixed(3),goal:R.G,dir:R.dir};save();renderGoal();return}
 if((b=t.closest('[data-gl]'))){const k=b.dataset.gl;
  if(k==='setgoal'){/* прежняя цель взята: новый план начинается с нового веса, а не со старого старта */const was=glCalc().done;return setGoalW(()=>{const P=glPlan(),G=S.settings.goalWeight;if(P&&P.goal!==G&&!was)P.goal=G;else if(!P||P.goal!==G)glDrop();save();renderGoal()})}
  if(k==='weigh'){if(typeof qaWeight==='function')return qaWeight();return addMeas()}
  if(k==='kcal'){const K=+b.dataset.k;if(K>0){const g=foodState().goals,P=S.settings.wplan;if(P){if(!(P.kcal&&g.kcal===P.kcal))P.kcal0=g.kcal||0;P.kcal=K}g.kcal=K;save();toast('Норма калорий: '+K.toLocaleString('ru-RU')+' ккал');renderGoal()}return}
  if(k==='kcal0'){glKcalOff();save();toast('Норма калорий: '+foodGoals().kcal.toLocaleString('ru-RU')+' ккал');renderGoal();return}
  if(k==='reset'){(async()=>{if(!(await ask('Начать план заново с сегодняшнего веса? Прошлые вехи пропадут из списка, взвешивания останутся.','Начать заново')))return;glDrop();save();renderGoal()})();return}}
 if((b=t.closest('[data-rot]'))){const k=b.dataset.rot;if(k==='see')return rotSheet();if(k==='later'){S.settings.rot=Object.assign({},S.settings.rot||{},{snooze:dShift(today(),14)});save();toast('Напомню через 2 недели');renderGoal()}}}

/* ===== смена программы каждые 4–6 недель ===== */
function rotState(){const r=S.settings.rot||{};const st=[r.at,S.planFrom].filter(Boolean).sort().pop()||null;const ids=[...new Set(Object.values(S.week||{}).filter(Boolean))].filter(id=>{const c=S.cx.find(x=>x.id===id);return c&&c.items.some(i=>kindOf(EX(i.ex))==='reps')});
 if(!st||!ids.length)return{ids,st,wk:0};const wk=Math.floor(anDiff(st,today())/7);let stl=0,all=0;try{const L=anStalls();const ex=new Set();ids.forEach(id=>S.cx.find(x=>x.id===id).items.forEach(i=>ex.add(i.ex)));L.filter(s=>ex.has(s.id)).forEach(s=>{all++;if(s.st==='stall'||s.st==='down')stl++})}catch(e){}
 const due=wk>=6||(wk>=4&&all>=2&&stl/all>=.5);return{ids,st,wk,stl,all,due,snoozed:!!(r.snooze&&r.snooze>today()),n:r.n||0}}
function rotSection(){/* 6.31: пока идёт программа на недели, менять упражнения не зовём */if(typeof pgOn==='function'&&pgOn())return'';const R=rotState();if(!R.ids.length||!R.st)return'';
 return`<div class="card sgc" style="--c:#8b6cf0;margin-top:12px"><div class="row"><span class="sgi">🔄</span><h3 class="sp">Программа</h3><span class="pill">неделя ${R.wk+1}</span></div>
 <div class="mut sm" style="margin-top:6px">${R.due?(R.wk>=6?`Программе ${R.wk} ${plur(R.wk,'неделя','недели','недель')}: тело привыкло. Новые упражнения на те же мышцы дадут новый стимул.`:`Застой в ${R.stl} из ${R.all} упражнений программы. Можно обновить раньше, уже на ${R.wk}-й неделе.`):`Обновить упражнения предложу через ${Math.max(1,6-R.wk)} ${plur(Math.max(1,6-R.wk),'неделю','недели','недель')} (или раньше, если начнётся застой).`}</div>
 <div class="row" style="gap:8px;margin-top:10px"><button class="btn s ${R.due?'':'sec'}" data-rot="see" style="width:auto;flex:1">${R.due?'Посмотреть новую':'Обновить сейчас'}</button>${R.due&&!R.snoozed?'<button class="btn s sec" data-rot="later" style="width:auto">Позже</button>':''}</div></div>`}
/* замена: та же главная мышца, под инвентарь; сначала то, чего не было 12 недель */
/* wk: что стоит в остальных днях недели. 6.28: без него каждый комплекс брал одну и ту же «лучшую» замену, и дни выходили почти одинаковыми */
function rotPick(items,k,skip,wk){const E=EX(items[k].ex);if(kindOf(E)!=='reps')return null;const busy=new Set(items.map(i=>i.ex).concat(skip||[]));
 const rec=new Set();S.hist.filter(h=>h.date>=dAgo(84)).forEach(h=>(h.ex||[]).forEach(e=>rec.add(e.id)));const lv=Math.max(1,E.lv||1),sd=((S.settings.rot||{}).n||0)+1;
 const c=allEx().filter(e=>e.m[0]===E.m[0]&&e.id!==E.id&&kindOf(e)==='reps'&&planOk(e,lv)&&!busy.has(e.id)).sort((a,b)=>(rec.has(a.id)-rec.has(b.id))||(planScore(b,sd)-planScore(a,sd)));
 return c.find(e=>!(wk||[]).includes(e.id))||c[0]||null}
const rotWk=ci=>ROT.L.flatMap((x,i)=>i===ci?[]:x.rows.map(r=>r.cur.ex));
let ROT=null;
/* базовые упражнения: по ним видно рост силы, поэтому в режиме 'base' меняется только диапазон повторов */
const ROT_BASE=['bbsquat','squat','bench','bbbench','deadlift'];
const rotMode=()=>S.settings.rotMode||'base';
/* без веса «меньше повторов, вес побольше» не сделать: там повторов становится больше */
function rotReps(old){const it=clone(old);const r=+old.reps||10;if(!old.w){it.reps=Math.max(r,Math.min(20,r+(r>=10?4:2)));return it}it.reps=r>=10?Math.max(6,r-4):Math.min(15,r+4);return it}
function rotBuild(){const R=rotState(),md=rotMode();const W=R.ids.map(id=>clone(S.cx.find(x=>x.id===id).items));ROT={trash:true,L:R.ids.map((id,ci)=>{const c=S.cx.find(x=>x.id===id);const items=W[ci],wk=()=>W.flatMap((L,i)=>i===ci?[]:L.map(q=>q.ex));
 const rows=items.map((it,k)=>{const rk=kindOf(EX(it.ex))==='reps';if(rk&&(md==='reps'||md==='base'&&ROT_BASE.includes(it.ex))){const ni=rotReps(it);if(ni.reps===it.reps)return{keep:true,max:true,old:it,cur:it,alt:[]};return{keep:false,reps:true,old:it,cur:ni,alt:[]}}
  const n=md==='reps'?null:rotPick(items,k,null,wk());if(!n)return{keep:true,old:it,cur:it,alt:[]};const ni=rotItem(it,n);items[k]=ni;return{keep:false,old:it,cur:ni,alt:[n.id]}});return{c,rows}})}}
function rotItem(old,E){const it=newItem(E.id);it.sets=old.sets;it.reps=old.reps;it.rest=old.rest;return it}
function rotSheet(){if(!ROT)rotBuild();const ch=ROT.L.reduce((s,x)=>s+x.rows.filter(r=>!r.keep).length,0);
 sheet(`<h2>Новая программа</h2><div class="mut sm">${rotMode()==='reps'?'Те же упражнения, новый диапазон повторов.':rotMode()==='base'?'Те же дни и мышцы. У базовых упражнений меняются повторы, остальные меняются на новые.':'Те же дни и мышцы, подходы и повторы, новые упражнения.'} ⇄ другой вариант, ↺ оставить как было.</div>
 ${ROT.L.map((x,ci)=>`<div class="card" style="margin-top:10px"><h3>${esc(x.c.name)}</h3>${x.rows.map((r,k)=>`<div class="row" style="margin:7px 0;gap:6px"><div class="sp">${r.keep?`<b>${esc(EX(r.old.ex).n)}</b><div class="mut xs">${r.alt.length?'оставлено':r.max?'повторов уже много, остаётся':kindOf(EX(r.old.ex))!=='reps'?'на время, остаётся':'замены под инвентарь нет'}</div>`:(r.cur.ex===r.old.ex?`<b>${esc(EX(r.cur.ex).n)}</b><div class="xs" style="color:var(--acc)">повторы ${r.old.reps} → ${r.cur.reps}${!(r.cur.w>0)?'':r.cur.reps<r.old.reps?', вес побольше':', вес поменьше'}</div>`:`<div class="mut xs" style="text-decoration:line-through">${esc(EX(r.old.ex).n)}</div><b>${esc(EX(r.cur.ex).n)}</b>`)}</div>${r.alt.length||!r.keep||r.reps?`<button class="ib" data-rsw="${ci}:${k}" aria-label="другой вариант">⇄</button><button class="ib" data-rkp="${ci}:${k}" aria-label="${r.keep?'заменить':'оставить прежнее'}" style="${r.keep?'opacity:.4':''}">↺</button>`:''}</div>`).join('')}</div>`).join('')}
 <label class="row" style="gap:10px;margin-top:12px"><input type="checkbox" id="rotTr" ${ROT.trash?'checked':''} style="width:auto"><span class="sm">Старые комплексы убрать в корзину <span class="mut xs">(вернуть можно 30 дней)</span></span></label>
 <button class="btn" id="rotOk" style="margin-top:12px" ${ch?'':'disabled'}>Сменить программу${ch?' · '+ch+' '+plur(ch,'замена','замены','замен'):''}</button><button class="btn sec" id="rotNo" style="margin-top:10px">Отмена</button>`,el=>{
  el.addEventListener('click',e=>{let b;
   if((b=e.target.closest('[data-rsw]'))){const[ci,k]=b.dataset.rsw.split(':').map(Number),x=ROT.L[ci],r=x.rows[k];const items=x.rows.map(q=>q.cur);items[k]=r.old;
    let n=rotPick(items,k,r.alt,rotWk(ci));if(!n&&r.alt.length>1){r.alt=[r.cur.ex];n=rotPick(items,k,r.alt,rotWk(ci));if(n)r.alt=[]}
    if(n){r.alt.push(n.id);r.cur=rotItem(r.old,n);r.keep=false}else toast('Других вариантов под твой инвентарь нет');return rotSheet()}
   if((b=e.target.closest('[data-rkp]'))){const[ci,k]=b.dataset.rkp.split(':').map(Number),r=ROT.L[ci].rows[k];if(r.keep){if(r.reps){r.cur=rotReps(r.old);r.keep=false}else{const items=ROT.L[ci].rows.map(q=>q.cur);const n=rotPick(items,k,null,rotWk(ci));if(n){r.cur=rotItem(r.old,n);r.alt=[n.id];r.keep=false}}}else{r.keep=true;r.cur=r.old}return rotSheet()}
   if(e.target.closest('#rotTr')){ROT.trash=e.target.closest('#rotTr').checked;return}
   if(e.target.closest('#rotNo')){ROT=null;closeSheet();return}
   if(e.target.closest('#rotOk')){rotApply();closeSheet();toast('Программа обновлена');try{if($('gol')&&$('gol').classList.contains('on'))renderGoal();render()}catch(x){}}})})}
function rotApply(){if(!ROT)return;const R=rotState(),map={},tag=' (до '+dshort(today())+')';
 ROT.L.forEach(x=>{if(!x.rows.some(r=>!r.keep))return;const nc={id:uid(),name:x.c.name,items:x.rows.map(r=>clone(r.cur)).map(i=>(delete i.sw,i))};if(x.c.gen)nc.gen=true;map[x.c.id]=nc.id;S.cx.push(nc)});
 Object.keys(S.week).forEach(d=>{if(map[S.week[d]])S.week[d]=map[S.week[d]]});
 const old=Object.keys(map);if(ROT.trash)S.cx=S.cx.filter(c=>!old.includes(c.id));else S.cx.forEach(c=>{if(old.includes(c.id)&&!c.name.endsWith(')'))c.name+=tag});
 S.settings.rot={at:today(),n:(R.n||0)+1,snooze:null,prev:old};ROT=null;save();if(typeof setupRemind==='function')try{setupRemind()}catch(e){}}

/* ===== входы: экран веса, «Анализ» на «Сводке», карточка смены программы на «Тренировках» ===== */
function glLine(){const R=glCalc();if(R.none)return R.none==='goal'&&S.profile.goal==='lose'?`<button class="glln" data-glgo="1"><span>🎯</span><span class="sp">Задай целевой вес: будет план и прогноз</span><span class="mut">›</span></button>`:'';
 const t=R.done?'Цель '+num(R.G)+' кг взята 🎉':R.eta?`К ${num(R.G)} кг: прогноз ${glDate(R.eta).replace(/ \d{4}.*/,'')}`:`До ${num(R.G)} кг осталось ${num(+Math.abs(R.left).toFixed(1))} кг`;
 const s=R.P&&R.M?(m=>m?`неделя ${m.k}: план ${num(m.tg)} кг`:'')(R.M.find(m=>!m.past)):'составь план';return`<button class="glln" data-glgo="1"><span>🎯</span><span class="sp"><b>${t}</b><span class="mut xs" style="display:block">${s}</span></span><span class="mut">›</span></button>`}
{const f=window.renderSum;if(typeof f==='function')window.renderSum=function(){const r=f.apply(this,arguments);try{const c=$('anSum');if(c&&!c.querySelector('[data-glgo]')){c.insertAdjacentHTML('beforeend',glLine());const b=c.querySelector('[data-glgo]');if(b)b.onclick=ev=>{ev.stopPropagation();openGoal()}}}catch(e){}return r}}
{const f=window.renderBody;if(typeof f==='function')window.renderBody=function(){const r=f.apply(this,arguments);try{if(BD.key==='weight'&&!$('bdPlan')){const g=$('bdGoal');if(g){g.insertAdjacentHTML('afterend',`<button class="card pqgo" id="bdPlan"><span class="hci" style="background:#5b6cf0">🎯</span><b class="sp">План к цели и прогноз</b><span class="mut">›</span></button>`);$('bdPlan').onclick=()=>openGoal()}}}catch(e){}return r}}
{const f=window.renderHome;if(typeof f==='function')window.renderHome=function(){const r=f.apply(this,arguments);try{const old=$('rotCard');if(old)old.remove();const R=typeof pgOn==='function'&&pgOn()?{}:rotState();if(R.due&&!R.snoozed){const at=document.querySelector('#v-home [data-blk=next]');if(at)at.insertAdjacentHTML('afterend',`<div class="card sgc" id="rotCard" style="--c:#8b6cf0"><div class="row"><span class="sgi">🔄</span><b class="sp">Пора обновить программу</b></div><div class="mut sm" style="margin-top:4px">${R.wk>=6?`Ей ${R.wk} ${plur(R.wk,'неделя','недели','недель')}.`:`Застой в ${R.stl} из ${R.all} упражнений.`} Новые упражнения на те же мышцы, по кнопке.</div><div class="row" style="gap:8px;margin-top:10px"><button class="btn s" data-rot="see" style="width:auto;flex:1">Посмотреть</button><button class="btn s sec" data-rot="later" style="width:auto">Позже</button></div></div>`);
  const c=$('rotCard');if(c)c.onclick=e=>{const b=e.target.closest('[data-rot]');if(!b)return;if(b.dataset.rot==='see')rotSheet();else{S.settings.rot=Object.assign({},S.settings.rot||{},{snooze:dShift(today(),14)});save();toast('Напомню через 2 недели');renderHome()}}}}catch(e){}return r}}
