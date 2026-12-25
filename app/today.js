/* ===== «Главное»: три вопроса дня на «Сводке» + облегчение тренировки при низкой готовности + прогноз восстановления мышц =====
   Как я себя чувствую? Что мне сегодня делать? Становлюсь ли я лучше? Всё считается из уже собранных данных, без сети и ИИ. */

/* готовность сегодня и из чего она сложилась */
function q3Ready(){let R=null;try{R=healthReport()}catch(e){}if(!R||!R.ready)return null;const why=[];
 try{const h=hcState();const n=nightsLast(2).pop();if(n&&n.min)why.push('сон '+fmH(n.min));
  const rN=restNow(),rB=restBase();
  if(rN)why.push('пульс покоя '+rN+(rB?', обычно '+Math.round(rB):''))}catch(e){}
 return{v:R.ready.v,t:R.ready.t,why:why.join(' · ')}}

/* 6.25: окно «Готовность»: само число, из чего оно сложилось и что советует. Открывается из всех мест, где показана готовность
   (раньше плитка на «Сводке» вела на «Здоровье» с последней вкладкой, и Rufat попадал в «Личное») */
function readySheet(){let R=null;try{R=healthReport()}catch(e){}const rd=R&&R.ready;
 const go=(to,t)=>`<button class="btn sec s" data-rg="${to}">${t}</button>`;
 if(!rd){sheet(`<h2>⚡ Готовность</h2><div class="mut sm">Готовность показывает числом от 10 до 100, насколько ты восстановился к тренировке. Она считается каждое утро из сна за ночь и пульса покоя.</div><div class="fat" style="--c:#8b93a1;margin-top:12px"><b>Пока не считается</b><div class="mut sm" style="margin-top:4px">Нет сна за прошлую ночь и пульса покоя хотя бы за три дня. Добавь браслет или часы либо подключи сторонние данные.</div></div><div class="grid2" style="gap:8px;margin-top:12px">${go('now:dev','⌚ Устройства')}${go('now:hc','📊 Данные')}</div><button class="btn" data-close style="margin-top:10px">Понятно</button>`,rsBind);return}
 const col=rd.v>=75?'#35c26b':rd.v>=55?'#f5a623':'#f0564f',n=rd.night;
 const tile=(to,c,ic,nm,v,sub,pts)=>`<button class="fat rsT" data-rg="${to}" style="--c:${c}"><div class="row"><span class="tpi" style="width:30px;height:30px;border-radius:15px;background:${c};font-size:15px">${ic}</span><span class="sp mut sm" style="margin-left:8px;text-align:left">${nm}</span><b style="color:${c}">${pts}</b></div><b style="font-size:20px;display:block;margin-top:6px;text-align:left">${v}</b><div class="mut xs" style="text-align:left">${sub}</div></button>`;
 const tS=n?tile('met:sleep','#8b7cf6','🌙','Сон за ночь',fmH(n.min),'оценка сна '+rd.sc+' из 100: '+scoreWord(rd.sc),rd.sc):tile('met:sleep','#8b7cf6','🌙','Сон за ночь','нет данных','без сна берём среднее: 75',75);
 /* с одним знаком: 11,7 удара по −3 дают показанные −35, а «на 12» с этим числом спорило */const d=rd.rN?num(+(rd.rN-rd.rB).toFixed(1)):0;
 const tH=rd.rN?tile('met:hr','#f0564f','❤','Пульс покоя',rd.rN+' уд/мин','обычно '+num(+rd.rB.toFixed(1))+(rd.pen?': выше на '+d+', это −3 за каждый удар':': не выше обычного, баллы не снимаются'),rd.pen?'−'+rd.pen:'0'):tile('met:hr','#f0564f','❤','Пульс покоя','нет данных','нужен пульс покоя хотя бы за три дня','0');
 const sc=[[75,100,'#35c26b','Полная тренировка'],[55,74,'#f5a623','Тренируйся, но без рекордов'],[10,54,'#f0564f','Лёгкая нагрузка или отдых']];
 sheet(`<h2>⚡ Готовность</h2><div class="rdy" id="rsTop" style="margin-top:6px"><div class="rdn" style="color:${col}">${rd.v}</div><div><b>${esc(rd.t)}</b><div class="mut sm">из 100 · насколько ты восстановился к тренировке</div></div></div>
 <div class="rsH">ИЗ ЧЕГО СЛОЖИЛАСЬ</div><div class="grid2" style="gap:8px" id="rsParts">${tS}${tH}</div>
 <div class="mut sm" style="margin-top:8px">${n?'Оценка сна '+rd.sc:'Среднее 75'}${rd.pen?' минус '+rd.pen+' за пульс':''} = <b>${rd.v}</b>. Оценка сна учитывает длительность, глубокий и быстрый сон и пробуждения.${rd.v===10&&((n?rd.sc:75)-rd.pen)<10?' Ниже 10 число не опускается.':''}</div>
 <div class="rsH">ЧТО ЭТО ЗНАЧИТ</div><div id="rsScale">${sc.map(q=>{const on=rd.v>=q[0]&&rd.v<=q[1];return`<div class="row rsS${on?' on':''}" style="--c:${q[2]}"><b style="min-width:62px;color:${q[2]}">${q[0]===10?'до 54':q[0]+'–'+q[1]}</b><span class="sp">${q[3]}</span>${on?'<span class="pill xs" style="background:'+q[2]+';color:#fff">сейчас</span>':''}</div>`}).join('')}</div>
 <div class="mut xs" style="margin-top:8px">${rd.v<55?'При старте тренировки приложение предложит облегчить её. План при этом не меняется.':'Число обновляется каждое утро, когда приходят сон и пульс.'}</div>
 <div class="grid2" style="gap:8px;margin-top:12px">${go('go:rec','💪 Мышцы')}${go('now:trends','📋 Сводка здоровья')}</div><button class="btn" data-close style="margin-top:10px">Понятно</button>`,rsBind)}
function rsBind(){$('sheetIn').onclick=e=>{const b=e.target.closest('[data-rg]');if(b)return tipGo(b.dataset.rg);if(e.target.closest('[data-close]'))closeSheet()}}
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('[data-rdy]'))readySheet()});

/* прогресс за 4 недели: вес, рекорды в упражнениях, число тренировок */
function q3Prog(){const from=dAgo(28),goal=S.profile.goal;
 const ws=S.meas.filter(m=>m.weight);const dw=wChange(28);/* 5.39: как на остальных экранах (calc.js) */
 const best={},pr=new Set();
 S.hist.slice().sort((a,b)=>(a.ts||0)-(b.ts||0)||(a.date<b.date?-1:a.date>b.date?1:0)).forEach(h=>(h.ex||[]).forEach(e=>{if(kindOf(EX(e.id))!=='reps'||!e.sets||!e.sets.length)return;
  const v=Math.max(...e.sets.map(s=>(s.w||0)>0?s.w*(1+(s.reps||0)/30):(s.reps||0)/100));if(!(v>0))return;
  if(best[e.id]!=null&&v>best[e.id]*1.001&&h.date>=from)pr.add(e.id);best[e.id]=Math.max(best[e.id]||0,v)}));
 const n=new Set(S.hist.filter(h=>h.date>=from&&woCounts(h)).map(h=>h.date)).size;
 const wd=wDir(dw,goal),wGood=wd>0,wBad=wd<0;
 const parts=[];if(dw!=null)parts.push('вес '+wSigned(dw));if(pr.size)parts.push('рекорды в '+pr.size+' '+plur(pr.size,'упражнении','упражнениях','упражнениях'));parts.push(n+' '+plur(n,'тренировка','тренировки','тренировок'));
 if(!S.hist.length&&ws.length<2)return{t:'Пока мало данных',sub:'После пары тренировок и взвешиваний здесь будет ответ',col:'#8b93a1'};
 /* 5.39: набор веса при цели «похудеть» (и наоборот) не прячем за рекордами */
 if(wBad&&pr.size)return{t:'Сила растёт, а вес против цели',sub:parts.join(' · ')+' за 4 недели',col:'#f5a623'};
 if(wBad)return{t:goal==='lose'?'Вес растёт, а цель похудеть':'Вес идёт против цели',sub:parts.join(' · ')+' за 4 недели',col:'#f0564f'};
 if(pr.size||wGood)return{t:'Да, становишься лучше',sub:parts.join(' · ')+' за 4 недели',col:'#35c26b'};
 if(n>=4)return{t:'Держишь ритм',sub:parts.join(' · ')+' за 4 недели',col:'#f5a623'};
 /* 6.28: в первые две недели вывод делать рано: после одной тренировки было красное «без сдвигов» */
 const f=S.hist.concat(ws).reduce((a,x)=>x.date<a?x.date:a,today());if(f>dAgo(14)){const k=anDiff(dAgo(14),f);return{t:'Начало положено',sub:parts.join(' · ')+'. Первые выводы через '+k+' '+plur(k,'день','дня','дней'),col:'#8b93a1'}}
 return{t:'Пока без сдвигов',sub:parts.join(' · ')+' за 4 недели',col:'#f0564f'}}

function q3Html(){const rd=q3Ready();const td=today(),cid=S.week[dow()],c=S.cx.find(x=>x.id===cid),done=woOn(td).length>0,dp=dpOn(td)[0],noPlan=!Object.values(S.week).some(Boolean);
 const row=(go,ic,col,q,t,sub,btn)=>`<div class="row" style="gap:10px;padding:9px 0;border-top:1px solid var(--line)"><button class="ar" data-sm="${go}" style="display:flex;gap:10px;align-items:center;text-align:left;border:0;padding:0;flex:1;min-width:0"><span class="ai" style="width:34px;height:34px;border-radius:17px;overflow:hidden;display:grid;place-items:center;font-size:16px;flex:none;background:${col};color:#fff">${ic}</span><span class="sp"><span class="mut xs">${q}</span><b style="display:block">${esc(t)}</b><div class="mut xs">${esc(sub||'')}</div></span>${btn?'':'<span class="mut">›</span>'}</button>${btn||''}</div>`;
 /* 1. самочувствие */
 const r1=rd?row('now:ready','⚡',rd.v>=75?'#35c26b':rd.v>=55?'#f5a623':'#f0564f','Как я себя чувствую?',`Готовность ${rd.v} из 100: ${rd.t.toLowerCase()}`,rd.why):row('now:ready','⚡','#8b93a1','Как я себя чувствую?','Нет данных сна и пульса','Подключи устройство или сторонние данные, и готовность будет считаться каждое утро');
 /* 2. что делать */
 let t2,s2='',b2='',go2='go:home';
 if(S.active){t2='Тренировка идёт: '+S.active.title;b2=`<button class="btn s" data-q3="resume" style="flex:none;width:auto;padding:8px 14px">▶</button>`}
 else if(done){t2=woPartDay(td)?'Тренировка сделана частично':'Тренировка сделана ✓';s2='Дальше отдых, вода и сон'}
 else if(typeof carePause==='function'&&carePause()){t2='Пауза: сегодня без тренировки';s2=carePause().why==='sick'?'Выздоравливай, серии не сгорят':'Отдыхай, серии не сгорят'}
 else if(dp){t2=dp.title+(rd&&rd.v<55?' · полегче':'');s2=dp.ex.length+' упр. · запланировано на сегодня';b2=`<button class="btn s" data-dps="${esc(dp.id)}" style="flex:none;width:auto;padding:8px 14px" aria-label="Начать тренировку">▶</button>`}
 else if(c){t2=c.name+(rd&&rd.v<55?' · полегче':'');s2=c.items.length+' упр.'+(typeof pgShort==='function'?pgShort(c):'')+(rd&&rd.v<55?' · при старте предложу облегчить':'');b2=`<button class="btn s" data-q3="start" data-cx="${c.id}" style="flex:none;width:auto;padding:8px 14px" aria-label="Начать тренировку">▶</button>`}
 else if(noPlan){t2='Собрать план на неделю';s2='Пара вопросов, и комплексы готовы';go2='now:plan'}
 else{t2='День отдыха';s2='Прогулка 30–40 минут будет кстати'}
 try{const fs=foodSum(),fg=foodGoals();const left=fg.kcal-fs.kcal;s2=(s2?s2+' · ':'')+(left>=0?'еда: осталось '+left.toLocaleString('ru-RU')+' ккал':'еда: перебор '+(-left).toLocaleString('ru-RU')+' ккал')}catch(e){}
 const r2=row(go2,'🎯','#5b6cf0','Что мне сегодня делать?',t2,s2,b2);
 /* 3. прогресс */
 const P=q3Prog();const r3=row('me:hist','📈',P.col,'Становлюсь ли я лучше?',P.t,P.sub);
 return`<div class="card sgc" id="q3" data-blk="q3" data-bn="Главное" style="--c:#5b6cf0"><div class="row"><span class="sgi">✨</span><h3 class="sp">Главное</h3></div><div style="margin-top:4px">${r1}${r2}${r3}</div></div>`}

/* карточка встаёт первой на «Сводке»; если её переставили в «Настроить страницу», слушаемся раскладки */
{const f=window.renderSum;if(typeof f==='function')window.renderSum=function(){const r=f.apply(this,arguments);try{const box=$('sumPage');if(box&&!box.querySelector('#q3')){const f0=box.querySelector('[data-blk]');if(f0){f0.insertAdjacentHTML('beforebegin',q3Html());
  const q=box.querySelector('#q3');const L=S.layout&&S.layout.sum;if(L&&L.off.includes('q3'))q.classList.add('blkOff');if(L&&L.ord.includes('q3'))layApply('sum');
  q.querySelectorAll('[data-q3]').forEach(b=>b.onclick=ev=>{ev.stopPropagation();if(b.dataset.q3==='resume')openWorkout();else startCx(b.dataset.cx)})}}}catch(e){if(typeof dbgLog==='function')try{dbgLog('err','Главное: '+e.message)}catch(x){}}return r}}

/* ---------- облегчение тренировки при низкой готовности ---------- */
/* до 55: вес на шаг ниже (без веса: повторов на 20% меньше); до 40 ещё и на подход меньше. Сам план не меняется. */
function lightItems(items,v){return items.map(i=>{const E=EX(i.ex),k=kindOf(E);const o=Object.assign({},i);
 if(k==='cardio'){if(v<40)o.reps=Math.max(5,Math.round(i.reps*.8));return o}
 if(i.w>0){/* вес только такой, какой можно собрать; подходящего нет, тогда меньше повторов */const w=coLower(E,i.w,1,.75,i.step);if(w>0)o.w=w;else o.reps=Math.max(3,Math.round(i.reps*.8))}
 else o.reps=Math.max(k==='time'?10:3,Math.round(i.reps*.8));
 if(v<40&&i.sets>2)o.sets=i.sets-1;return o})}
function lightDesc(items,L){const ch=[];items.forEach((i,k)=>{const o=L[k];if(o.w!==i.w)ch.push(`${EX(i.ex).n}: ${kg(i.w)} → ${kg(o.w)}`);else if(o.reps!==i.reps)ch.push(`${EX(i.ex).n}: ${i.reps} → ${o.reps}`+(kindOf(EX(i.ex))==='cardio'?' мин':kindOf(EX(i.ex))==='time'?' с':' повт.'));if(o.sets!==i.sets)ch.push(`${EX(i.ex).n}: подходов ${i.sets} → ${o.sets}`)});return ch}
function lightAsk(rd,ch){return new Promise(res=>{sheet(`<h2>⚡ Готовность ${rd.v} из 100</h2><div class="mut sm">${esc(rd.why?rd.why[0].toUpperCase()+rd.why.slice(1)+'. ':'')}Сегодня лучше полегче. Только эта тренировка, план не меняется:</div>
 <div class="list" style="margin-top:8px">${ch.slice(0,8).map(x=>`<div class="sm">${esc(x)}</div>`).join('')}${ch.length>8?`<div class="mut xs">и ещё ${ch.length-8}</div>`:''}</div>
 <button class="btn" id="lgY" style="margin-top:12px">Облегчить</button><button class="btn sec" style="margin-top:10px" id="lgN">Как в плане</button>`,el=>{el.querySelector('#lgY').onclick=()=>{closeSheet();res(true)};el.querySelector('#lgN').onclick=()=>{closeSheet();res(false)}})})}
{const f=window.startItems;if(typeof f==='function')window.startItems=async function(title,items,cxId){if(!(await woReady(items)))return;
 try{if(!S.active&&!window.CO_SKIP&&S.settings.readyLight!==false&&!woOn(today()).length){const rd=q3Ready();if(rd&&rd.v<55){const L=lightItems(items,rd.v);const ch=lightDesc(items,L);
  if(ch.length&&await lightAsk(rd,ch)){const r=await f.call(this,title,L,cxId);
   /* цель упражнения оставляем плановой: облегчённая тренировка не станет поводом прибавлять */
   if(S.active){S.active.light=rd.v;S.active.ex.forEach((e,k)=>{if(items[k]&&e.kind!=='cardio')e.target=items[k].reps});save()}return r}}}}catch(e){}
 return f.apply(this,arguments)}}

/* ---------- прогноз восстановления мышц: через сколько часов мышца снова свежая (90%+) ---------- */
function recAt(ms){const o=Date.now;Date.now=()=>ms;try{return recovery()}finally{Date.now=o}}
function recEta(){const now=Date.now(),r0=recovery(),out={};let left=Object.keys(r0).filter(m=>r0[m]<90);
 for(let h=1;h<=120&&left.length;h++){const r=recAt(now+h*36e5);left=left.filter(m=>{if(r[m]>=90){out[m]=h;return false}return true})}
 left.forEach(m=>out[m]=121);return out}
function etaTxt(h){if(h==null)return'';if(h>120)return'свежая не раньше чем через 5 дней';if(h<=12)return'свежая через '+h+' ч';const at=new Date(Date.now()+h*36e5);const dd=Math.round((new Date(ds(at)+'T12:00')-new Date(today()+'T12:00'))/864e5);
 const W=['в воскресенье','в понедельник','во вторник','в среду','в четверг','в пятницу','в субботу'];return'свежая '+(dd===0?'сегодня к '+at.getHours()+':00':dd===1?'завтра к '+at.getHours()+':00':dd===2?'послезавтра':W[at.getDay()])}
{const f=window.renderRec;if(typeof f==='function')window.renderRec=function(){const r=f.apply(this,arguments);try{const E=recEta();document.querySelectorAll('#recList [data-mu]').forEach(b=>{const h=E[b.dataset.mu];const em=b.querySelector('em');if(h!=null&&em)em.textContent=etaTxt(h)})}catch(e){}return r}}
