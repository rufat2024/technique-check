/* NookFit 5.36, этап «Аналитика»: недельный отчёт, связи сна, еды, тренировок и самочувствия, причины застоя в силе и в весе.
   Всё считается на телефоне из уже записанных данных (они и так хранятся на сервере). Своё здесь только отметка «отчёт недели открыт»
   (на этом телефоне) и галочка напоминания в S.settings.rem.week. */

const AN={tab:'week',wk:null};
const anAvg=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:0;
function anDays(a,b){const o=[];for(let d=a;d<=b&&o.length<400;d=dShift(d,1))o.push(d);return o}
function anSleep(d){try{return +metVal('sleep',d).v||0}catch(e){return 0}}
function anSteps(d){try{return +metVal('steps',d).v||0}catch(e){return 0}}
function anRest(d){try{return +metVal('hr',d).rest||0}catch(e){return 0}}
function anFood(d){try{const f=foodState().days[d];if(!f||!(f.items||[]).length)return null;return foodSum(d)}catch(e){return null}}
function anMood(d){try{const L=lifeState().mood.filter(x=>x.d===d&&MOODS[x.m]);return L.length?anAvg(L.map(x=>MOODS[x.m][2])):0}catch(e){return 0}}
const anTrain=d=>S.hist.some(h=>h.date===d&&!h.part);
function anMed(a){const s=a.slice().sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2}
const anDiff=(a,b)=>Math.round((Date.parse(b+'T12:00')-Date.parse(a+'T12:00'))/864e5);
const nk=v=>Math.round(v).toLocaleString('ru-RU');
const anSign=(v,s)=>(v>0?'+':v<0?'−':'')+s;

/* сила в упражнении за тренировку: с весом расчётный максимум (вес × (1 + повторы/30)), без веса число повторов */
function anTop(e){if(!e||!e.sets||!e.sets.length||e.kind==='cardio'||e.kind==='time')return 0;let k='reps';try{k=kindOf(EX(e.id))}catch(x){}if(k!=='reps')return 0;
 /* гравитрон: нагрузка = свой вес минус помощь, иначе убавление помощи не видно как рост */const as=isAsst(EX(e.id)),bwt=as?(curWeight()||+S.profile.weight||75):0;let v=0;e.sets.forEach(s=>{const w=as?Math.max(1,bwt+(+s.w||0)):+s.w||0,r=+s.reps||0;/* выше 15 повторов формула врёт, но 25 вместо 20 с тем же весом тоже рост: считаем его вчетверо слабее */if(r>0)v=Math.max(v,w>0?w*(1+Math.min(r,15)/30+Math.max(0,Math.min(r,50)-15)/120):r)});return v}
/* ряды по упражнениям: с весом и без веса отдельно, одна точка на день (лучшая). 6.28: облегчённые (лёгкая неделя, низкая готовность, вес снижен по ходу)
   пропускаем: вес там убавило само приложение, и упражнение выглядело падающим. 6.31: в неделю программы, где числа упражнения другие (e.pg), сила
   берётся по комплексу (pgVal, prog.js); pl: такая неделя, raw и re: что поднято на самом деле, для рекордов */
function anSeries(from){const by={};
 S.hist.filter(h=>!h.part&&h.date>=from).slice().sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:(a.ts||0)-(b.ts||0)).forEach(h=>(h.ex||[]).forEach(e=>{if(e.soft||e.low)return;const raw=anTop(e),pl=!!e.pg&&typeof pgVal==='function',v=pl?pgVal(e):raw;if(!(v>0))return;
  const bw=!isAsst(EX(e.id))&&!e.sets.some(s=>(+s.w||0)>0),k=e.id+(bw?'#bw':'');const x=by[k]=by[k]||{id:e.id,bw,L:[]};const last=x.L[x.L.length-1];
  if(last&&last.d===h.date){if(raw>last.raw)Object.assign(last,{raw,re:e});if(v>last.v)Object.assign(last,{v,h,e,pl});return}x.L.push({d:h.date,v,h,e,pl,raw,re:e})}));return by}
/* насколько тренировка дня сильнее обычного, в %: каждое упражнение сравниваем с соседними тренировками (±2), чтобы рост силы со временем не мешал */
function anPerf(){const by=anSeries(dAgo(150)),P={};
 Object.values(by).forEach(x=>{if(x.L.length<3)return;x.L.forEach((p,i)=>{const nb=x.L.slice(Math.max(0,i-2),i).concat(x.L.slice(i+1,i+3)).map(q=>q.v);if(nb.length<2)return;(P[p.d]=P[p.d]||[]).push(p.v/anMed(nb)*100-100)})});
 const out={};for(const d in P)out[d]=anAvg(P[d]);return out}

/* ===== Связи ===== */
/* 6.28: не меньше 8 дней в каждой группе и разница больше двух стандартных ошибок. При трёх днях «связью» становился обычный разброс еды и сна */
const AN_MIN=8;
const anSe=a=>{const m=anAvg(a);return a.reduce((s,x)=>s+(x-m)*(x-m),0)/(a.length-1)/a.length};
function anLink(o){const a=o.a.filter(v=>v!=null&&isFinite(v)),b=o.b.filter(v=>v!=null&&isFinite(v));const ok=a.length>=AN_MIN&&b.length>=AN_MIN;
 const d=ok?anAvg(a)-anAvg(b):0,far=ok&&Math.abs(d)>=o.thr,big=far&&Math.abs(d)>=2*Math.sqrt(anSe(a)+anSe(b));
 return Object.assign(o,{na:a.length,nb:b.length,ok,d,big,good:big?(d>0)===(o.dir>0):null,txt:ok?big?(d>0?o.up:o.down)(Math.abs(d)):far?'Разница есть, но пока похожа на случайную.':o.same(Math.abs(d)):o.need(Math.max(0,AN_MIN-a.length),Math.max(0,AN_MIN-b.length))})}
function anLinks(){const from=dShift(dAgo(90),0),days=anDays(from,today()),P=anPerf(),pd=Object.keys(P).filter(d=>d>=from);const g=foodGoals();const L=[];
 const sl=d=>anSleep(d),SH=390,GD=420;
 const cnt=(n,a,b,c)=>n+' '+plur(n,a,b,c);
 /* сон → сила */
 L.push(anLink({k:'slwo',ic:'🌙',c:'#7c6cf0',t:'Сон → сила',dir:1,thr:2,fm:v=>anSign(v,Math.round(Math.abs(v))+'%'),
  a:pd.filter(d=>sl(d)>=GD).map(d=>P[d]),b:pd.filter(d=>sl(d)>0&&sl(d)<SH).map(d=>P[d]),
  up:v=>`После сна 7+ ч ты сильнее на ${Math.round(v)}%, чем после ночи короче 6,5 ч.`,down:v=>`Пока наоборот: после короткой ночи сила выше на ${Math.round(v)}%. Скорее всего, совпадение.`,
  same:()=>'Сила от сна почти не зависит: разница меньше 2%.',need:(x,y)=>`Нужно больше тренировок с данными сна${x?': ещё '+cnt(x,'после хорошей ночи','после хорошей ночи','после хорошей ночи'):''}${y?(x?', ':': ещё ')+cnt(y,'после короткой','после короткой','после короткой'):''}.`}));
 /* сон → еда */
 /* сегодня ещё не доедено, а меньше 800 ккал значит, что записано не всё */const eat=d=>{const f=d<today()?anFood(d):null;return f&&f.kcal>=800?f:null},E={};days.concat(dShift(from,-1)).forEach(d=>E[d]=eat(d));const fdays=days.filter(d=>E[d]&&sl(d)>0);
 L.push(anLink({k:'sleat',ic:'🍽',c:'#f5683c',t:'Сон → аппетит',dir:-1,thr:100,fm:v=>anSign(v,Math.round(Math.abs(v))+' ккал'),
  a:fdays.filter(d=>sl(d)<SH).map(d=>E[d].kcal),b:fdays.filter(d=>sl(d)>=GD).map(d=>E[d].kcal),
  up:v=>`После короткой ночи ты съедаешь на ${Math.round(v)} ккал больше, чем после сна 7+ ч.`,down:v=>`После короткой ночи ешь даже меньше, на ${Math.round(v)} ккал.`,
  same:()=>'Недосып на аппетит почти не влияет.',need:()=>'Нужны дни, где записаны и сон, и еда: и после короткой ночи, и после хорошей.'}));
 /* тренировка → сон */
 const nd=days.filter(d=>d<today()&&sl(dShift(d,1))>0);
 L.push(anLink({k:'wosl',ic:'🏋',c:'#5b6cf0',t:'Тренировка → сон',dir:1,thr:15,fm:v=>anSign(v,Math.round(Math.abs(v))+' мин'),
  a:nd.filter(anTrain).map(d=>sl(dShift(d,1))),b:nd.filter(d=>!anTrain(d)).map(d=>sl(dShift(d,1))),
  up:v=>`В ночь после тренировки спишь на ${Math.round(v)} мин дольше.`,down:v=>`После тренировки спишь на ${Math.round(v)} мин меньше. Если тренируешься вечером, попробуй раньше.`,
  same:()=>'После тренировки спишь так же, как в дни отдыха.',need:()=>'Нужно больше ночей с данными сна после тренировок и после дней отдыха.'}));
 /* белок → сила */
 const gp=g.p||0,bp=pd.filter(d=>E[dShift(d,-1)]);
 if(gp)L.push(anLink({k:'pwo',ic:'🥩',c:'#ec6ead',t:'Белок → сила',dir:1,thr:2,fm:v=>anSign(v,Math.round(Math.abs(v))+'%'),
  a:bp.filter(d=>E[dShift(d,-1)].p>=gp*.9).map(d=>P[d]),b:bp.filter(d=>E[dShift(d,-1)].p<gp*.9).map(d=>P[d]),
  up:v=>`Когда накануне белка по норме (${gp} г), тренировка сильнее на ${Math.round(v)}%.`,down:v=>`Белок накануне на силу пока не влияет (даже −${Math.round(v)}%).`,
  same:()=>'Белок накануне на силу тренировки почти не влияет.',need:()=>'Нужно больше тренировок, перед которыми записана еда за весь день.'}));
 /* шаги → сон */
 const sd=days.filter(d=>d<today()&&anSteps(d)>0&&sl(dShift(d,1))>0);
 L.push(anLink({k:'stsl',ic:'👟',c:'#4caf50',t:'Шаги → сон',dir:1,thr:15,fm:v=>anSign(v,Math.round(Math.abs(v))+' мин'),
  a:sd.filter(d=>anSteps(d)>=8000).map(d=>sl(dShift(d,1))),b:sd.filter(d=>anSteps(d)<5000).map(d=>sl(dShift(d,1))),
  up:v=>`В дни с 8 000+ шагов спишь на ${Math.round(v)} мин дольше, чем после дней меньше 5 000.`,down:v=>`После активных дней спишь на ${Math.round(v)} мин меньше.`,
  same:()=>'Шаги на сон почти не влияют.',need:()=>'Нужно больше дней и с 8 000+ шагов, и меньше 5 000, с данными сна.'}));
 /* тренировка → настроение */
 const md=lifeMods().mood!==false?days.filter(d=>anMood(d)>0):null;
 if(md)L.push(anLink({k:'womd',ic:'😊',c:'#f5a623',t:'Тренировка → настроение',dir:1,thr:.3,fm:v=>anSign(v,num(+Math.abs(v).toFixed(1))+' балла'),
  a:md.filter(anTrain).map(anMood),b:md.filter(d=>!anTrain(d)).map(anMood),
  up:v=>`В дни тренировок самочувствие лучше на ${num(+v.toFixed(1))} балла из 5.`,down:v=>`В дни тренировок самочувствие хуже на ${num(+v.toFixed(1))} балла. Может, нагрузка велика?`,
  same:()=>'В дни тренировок и отдыха самочувствие одинаковое.',need:()=>'Отмечай самочувствие и в дни тренировок, и в дни отдыха.'}));
 return L}

/* ===== Застой ===== */
function anStalls(){const by=anSeries(dAgo(150)),out=[];
 Object.values(by).forEach(x=>{const L=x.L;if(L.length<4||L[L.length-1].d<dAgo(28))return;
  let best=0,bi=0;L.forEach((p,i)=>{if(p.v>best*1.005){best=p.v;bi=i}});
  /* 6.31: застой и спад видно только по тренировкам с числами комплекса: неделю, где их поменяла программа, за «стоит» не считаем */const U=L.filter(p=>!p.pl),since=U.filter(p=>L.indexOf(p)>bi).length,pr=L[bi].d,days=anDiff(pr,today()),last3=anAvg(U.slice(-3).map(p=>p.v));
  let st='up';if(since>=3&&days>=14&&(U.length===L.length||anDiff(pr,U[U.length-1].d)>=14))st=last3<best*.95?'down':'stall';else if(since>0)st='hold';
  /* недели программы держат прежний уровень, а ниже только лёгкие тренировки не из плана: это не спад */if(st==='down'){const P=L.slice(bi+1).filter(p=>p.pl).slice(-3);if(P.length&&anAvg(P.map(p=>p.v))>=best*.95)st='hold'}
  out.push({id:x.id,bw:x.bw,L,st,pr,days,wk:Math.floor(days/7),best,since,why:st==='stall'||st==='down'?anWhy(x,pr,days):[]})});
 const ord={down:0,stall:1,hold:2,up:3};return out.sort((a,b)=>ord[a.st]-ord[b.st]||b.days-a.days)}
function anWhy(x,from,days){const C=[],to=today(),pd=anDays(from,to);
 const sl=pd.map(anSleep).filter(v=>v>0);if(sl.length>=4&&anAvg(sl)<420)C.push(['🌙','Мало сна',`В среднем ${fmH(anAvg(sl))} за ночь. Сила растёт, когда сна 7 ч и больше.`]);
 const fd=pd.map(anFood).filter(Boolean),w=curWeight()||+S.profile.weight||0;
 if(fd.length>=4&&w){const p=anAvg(fd.map(f=>f.p)),need=Math.round(w*1.6);if(p<need*.85)C.push(['🥩','Мало белка',`${Math.round(p)} г в день, а для роста силы нужно около ${need} г (1,6 г на кг веса).`])}
 const ws=S.meas.filter(m=>m.weight&&m.date>=dShift(from,-7));if(ws.length>=2){const a=ws[0],b=ws[ws.length-1],wk=anDiff(a.date,b.date)/7;if(wk>=1.5){const r=(b.weight-a.weight)/a.weight*100/wk;
  if(r<=-.8)C.push(['⚖','Быстро худеешь',`Вес уходит на ${num(+(-r).toFixed(1))}% в неделю. На большом дефиците сила обычно стоит: удержать вес на снаряде уже хорошо.`])}}
 const ps=x.L.filter(p=>p.d>=from&&!p.pl),s0=ps[0]&&ps[0].e.sets[0];
 if(s0&&ps.length>=3&&ps.every(p=>p.e.sets.every(s=>(+s.w||0)===(+s0.w||0)&&s.reps===s0.reps))){let nx=null;try{nx=s0.w>0?invNext(EX(x.id),s0.w,1):null}catch(e){}
  C.push(['📈','Одно и то же',`${ps.length} ${plur(ps.length,'тренировка','тренировки','тренировок')} подряд ${s0.w>0?num(s0.w)+' кг':s0.w<0?'с помощью '+num(-s0.w)+' кг':'без веса'} на ${s0.reps} повт. Тело привыкло: добавь 1–2 повтора${nx&&nx.v>s0.w&&!nx.max?' или возьми '+num(nx.v)+' кг':''}.`])}
 const rt=ps.map(p=>exRate(p.e)).filter(Boolean);if(rt.length>=2&&anAvg(rt)>=8.5)C.push(['🥵','На пределе',`Подходы ощущаются на ${num(+anAvg(rt).toFixed(1))} из 10. Нужна лёгкая неделя: вес −10%, потом снова вверх.`]);
 const gap=a=>a.length>=2?anDiff(a[0].d,a[a.length-1].d)/(a.length-1):0;const pre=x.L.filter(p=>p.d<=from&&p.d>=dShift(from,-42));const gN=gap(ps),gB=gap(pre);
 if(gN&&gB&&gN>gB*1.4&&gN>=9)C.push(['📅','Реже, чем раньше',`Сейчас раз в ${Math.round(gN)} дн., раньше раз в ${Math.round(gB)}.`]);
 if(!C.length)C.push(days>=28?['🔄','Нужна смена','Сон, еда и частота в порядке. Сделай лёгкую неделю (−10%), потом поменяй диапазон: например 6–8 повторов вместо 12.']:['⏳','Подожди','Застой короче месяца бывает у всех. Ещё 1–2 недели, и станет ясно.']);
 return C}
function anWeight(){const goal=S.profile.goal;if(goal!=='lose'&&goal!=='muscle')return null;const ws=S.meas.filter(m=>m.weight&&m.date>=dAgo(60));if(ws.length<3)return null;
 const dw=wChange(21);if(dw==null)return null;const dir=wDir(dw,goal);
 if(dir>0)return{st:'up',dw,goal,why:[]};
 const pd=anDays(dAgo(20),today()),fd=pd.map(d=>[d,anFood(d)]).filter(x=>x[1]),g=foodGoals(),C=[];
 if(fd.length<12)C.push(['📝','Еда записана не вся',`Записано ${fd.length} ${plur(fd.length,'день','дня','дней')} из 21. Без полного дневника не видно, где лишнее.`]);
 if(fd.length>=5){const k=anAvg(fd.map(x=>x[1].kcal));
  if(goal==='lose'&&k>g.kcal*1.05)C.push(['🔥','Калорий больше нормы',`В среднем ${nk(k)} ккал в день при норме ${nk(g.kcal)}.`]);
  if(goal==='muscle'&&k<g.kcal*.95)C.push(['🍽','Мало еды',`В среднем ${nk(k)} ккал при норме ${nk(g.kcal)}: для набора нужно есть больше.`]);
  const we=fd.filter(x=>dow(x[0])>=5),wd=fd.filter(x=>dow(x[0])<5);if(goal==='lose'&&we.length>=2&&wd.length>=3){const df=anAvg(we.map(x=>x[1].kcal))-anAvg(wd.map(x=>x[1].kcal));if(df>=300)C.push(['🎉','Выходные',`В субботу и воскресенье ты ешь на ${Math.round(df)} ккал больше, чем в будни.`])}}
 if(goal==='lose'){const st=pd.map(anSteps).filter(v=>v>0),sb=anDays(dAgo(41),dAgo(21)).map(anSteps).filter(v=>v>0);if(st.length>=7&&sb.length>=7&&anAvg(st)<anAvg(sb)*.8)C.push(['👟','Меньше движения',`Шагов в среднем ${Math.round(anAvg(st)).toLocaleString('ru-RU')}, раньше было ${Math.round(anAvg(sb)).toLocaleString('ru-RU')}.`])}
 const sl=pd.map(anSleep).filter(v=>v>0);if(sl.length>=7&&anAvg(sl)<390)C.push(['🌙','Мало сна',`${fmH(anAvg(sl))} за ночь. Недосып усиливает аппетит и задерживает воду.`]);
 if(!C.length)C.push(['💧','Это может быть вода',goal==='lose'?'Еда и движение в порядке. Плато 2–3 недели бывает: вода и рост мышц прячут потерю жира. Смотри и на замер талии.':'Прибавь 150–200 ккал и следи за весом ещё 2 недели.']);
 return{st:dir<0?'back':'stall',dw,goal,why:C}}

/* ===== Неделя ===== */
function anPRs(a,b){const by=anSeries('0000'),out=[];Object.values(by).forEach(x=>{let best=0;x.L.forEach((p,i)=>{if(i&&p.raw>best*1.005&&p.d>=a&&p.d<=b){const top=p.re.sets.slice().sort((q,r)=>(r.w||0)-(q.w||0)||(r.reps||0)-(q.reps||0))[0];out.push({id:x.id,t:x.bw?top.reps+' повт.':top.w<0?'помощь '+num(-top.w)+' кг × '+top.reps:num(top.w)+' кг × '+top.reps})}best=Math.max(best,p.raw)})});
 const seen=new Set();return out.reverse().filter(p=>!seen.has(p.id)&&seen.add(p.id))}
function anWeek(ws){const we=dShift(ws,6),to=we>today()?today():we,D=anDays(ws,to),pa=dShift(ws,-7),PD=anDays(pa,dShift(ws,-1));
 const m=(days,f)=>{const L=days.map(f).filter(v=>v>0);return{v:anAvg(L),n:L.length}};
 const wo=(a,b)=>{const L=S.hist.filter(h=>h.date>=a&&h.date<=b&&!h.part&&!woFrag(h));let ton=0,min=0;L.forEach(h=>{try{ton+=recVol(h).v}catch(e){}min+=(h.dur||0)/60});return{n:woDaysIn(a,b),ton:Math.round(ton),min:Math.round(min),/* неделя программы: нагрузку задала она */pg:L.some(h=>h.pg)}};
 const A=wo(ws,to),B=wo(pa,dShift(ws,-1)),fr=freqAt(ws),g=foodGoals();
 const wd=wChange(7,to);
 const fA=D.map(anFood).filter(Boolean),fB=PD.map(anFood).filter(Boolean);const fm=(L,k)=>({v:anAvg(L.map(f=>f[k])),n:L.length});
 const R={ws,we,to,done:we<today(),A,B,fr,prs:anPRs(ws,to),sl:m(D,anSleep),slB:m(PD,anSleep),st:m(D.length>1?D.filter(d=>d!==today()):D,anSteps),stB:m(PD,anSteps),rh:m(D,anRest),rhB:m(PD,anRest),
  kc:fm(fA,'kcal'),kcB:fm(fB,'kcal'),pr:fm(fA,'p'),prB:fm(fB,'p'),md:m(D,anMood),mdB:m(PD,anMood),wd,g,fd:fA.length,nd:D.length};
 /* выводы: что хорошо, на что смотреть, что сделать на следующей неделе */
 const good=[],bad=[],next=[];const goal=S.profile.goal;
 if(A.n>=fr)good.push(`Цель по тренировкам: ${A.n} из ${fr}`);else if(R.done||A.n+(6-dow(to))<fr){bad.push(`Тренировок ${A.n} из ${fr}`);next.push('Запланируй тренировки на конкретные дни, хотя бы короткие по 20 минут («Мало времени?» на Главной).')}
 R.prs.slice(0,2).forEach(p=>good.push(`Рекорд: ${EX(p.id).n}, ${p.t}`));
 if(R.sl.n>=3){if(R.sl.v>=420)good.push(`Сон в среднем ${fmH(R.sl.v)}`);else if(R.sl.v<390){bad.push(`Сон в среднем ${fmH(R.sl.v)}: меньше 6,5 ч`);next.push('Ложись на 30 минут раньше: сон влияет и на силу, и на аппетит.')}}
 if(R.st.n>=3&&R.st.v>=hlGoals().steps)good.push(`Шагов в среднем ${Math.round(R.st.v).toLocaleString('ru-RU')}`);
 if(wd!=null&&Math.abs(wd)>=.2){const tw=goal==='lose'?wd<0:goal==='muscle'?wd>0:null;(tw===false?bad:good).push(`Вес ${anSign(wd,num(+Math.abs(wd).toFixed(1))+' кг')} за неделю`)}
 if(R.kc.n>=3){if(goal==='lose'&&R.kc.v>g.kcal*1.1){bad.push(`Калорий в среднем ${nk(R.kc.v)} при норме ${nk(g.kcal)}`);next.push('Смотри, что съедается сверх нормы: «Что съесть» в «Питании» подскажет под остаток.')}
  if(g.p&&R.pr.v<g.p*.8){bad.push(`Белка ${Math.round(R.pr.v)} г при норме ${g.p} г`);next.push('Добавь белка: творог, яйца, курица или рыба в каждый приём.')}else if(g.p&&R.pr.v>=g.p*.9)good.push(`Белок по норме: ${Math.round(R.pr.v)} г`)}
 if(R.fd<4&&R.nd>=4){bad.push(`Еда записана ${R.fd} ${plur(R.fd,'день','дня','дней')} из ${R.nd}`);next.push('Записывай еду каждый день, хотя бы по фото: без этого не видно, что мешает.')}
 let stl=[];try{stl=anStalls().filter(s=>s.st==='stall'||s.st==='down')}catch(e){}
 if(stl.length){bad.push(`Застой: ${stl.slice(0,2).map(s=>EX(s.id).n).join(', ')}${stl.length>2?' и ещё '+(stl.length-2):''}`);const w=stl[0].why[0];if(w)next.push(EX(stl[0].id).n+': '+w[2])}
 R.good=good;R.bad=bad;R.next=next.slice(0,2);return R}
function anTile(ic,n,c,v,dlt,sub){return`<div class="pqt" style="--c:${c}"><div class="pqh"><i>${ic}</i><span>${n}</span></div><div class="pqv"><b>${v}</b>${dlt||''}</div><div class="mut xs">${sub||''}</div></div>`}
/* стрелка к прошлой неделе: зелёная, если в нужную сторону */
function anDlt(a,b,dir,fmt,eps){if(!(b>0)||!(a>0))return'';const d=a-b;if(Math.abs(d)<(eps||0)||!d)return`<em class="pqd" style="color:var(--mut)">≈</em>`;const ok=dir===0?null:(d>0)===(dir>0);
 return`<em class="pqd" style="color:${ok===null?'var(--mut)':ok?'var(--ok)':'var(--warn)'}">${d>0?'▲ +':'▼ −'}${fmt(Math.abs(d))}</em>`}
function anWeekHtml(){const ws=AN.wk||anWeekDef(),R=anWeek(ws),cur=weekStart(today());
 const t=v=>v>=1000?num((v/1000).toFixed(1))+' т':Math.round(v)+' кг',pct=(a,b)=>b>0?Math.round(Math.abs(a-b)/b*100)+'%':'',goal=S.profile.goal,up=/* 6.31: по программе бывает и больше, и меньше: стрелка без оценки */R.A.pg||R.B.pg?0:1;
 const T=[anTile('🏋','Тренировки','#5b6cf0',R.A.n+' из '+R.fr,anDlt(R.A.n,R.B.n,1,v=>v),'было '+R.B.n),
  anTile('⏳','Время','#8b6cf0',R.A.min?R.A.min+' мин':'—',anDlt(R.A.min,R.B.min,up,v=>Math.round(v)+' мин',5),R.B.min?'было '+R.B.min+' мин':''),
  R.A.ton||R.B.ton?anTile('🏆','Поднято','#19b5a5',R.A.ton?t(R.A.ton):'—',anDlt(R.A.ton,R.B.ton,up,v=>pct(R.A.ton,R.B.ton),R.B.ton*.03),R.B.ton?'было '+t(R.B.ton):''):'',
  anTile('⭐','Рекорды','#f2a33c',String(R.prs.length),'',R.prs[0]?esc(EX(R.prs[0].id).n):'за неделю'),
  R.sl.n?anTile('🌙','Сон','#7c6cf0',fmH(R.sl.v).replace(' мин',''),anDlt(R.sl.v,R.slB.v,1,v=>Math.round(v)+' мин',10),'в среднем за ночь'):'',
  R.st.n?anTile('👟','Шаги','#4caf50',Math.round(R.st.v).toLocaleString('ru-RU'),anDlt(R.st.v,R.stB.v,1,v=>pct(R.st.v,R.stB.v),R.stB.v*.03),'в среднем в день'):'',
  R.kc.n?anTile('🔥','Калории','#f5683c',Math.round(R.kc.v).toLocaleString('ru-RU'),anDlt(R.kc.v,R.kcB.v,goal==='lose'?-1:goal==='muscle'?1:0,v=>Math.round(v)+'',50),'норма '+nk(R.g.kcal)+' · '+R.kc.n+' дн.'):'',
  R.pr.n?anTile('🥩','Белок','#ec6ead',Math.round(R.pr.v)+' г',anDlt(R.pr.v,R.prB.v,1,v=>Math.round(v)+' г',5),'норма '+R.g.p+' г'):'',
  R.wd!=null?anTile('⚖','Вес','#3bb273',wSigned(R.wd),'','за 7 дней, по медиане взвешиваний'):'',
  R.rh.n?anTile('❤','Пульс покоя','#f0564f',Math.round(R.rh.v)+'',anDlt(R.rh.v,R.rhB.v,-1,v=>Math.round(v)+'',1.5),'уд/мин'):'',
  R.md.n?anTile('😊','Самочувствие','#f5a623',num(+R.md.v.toFixed(1))+' из 5',anDlt(R.md.v,R.mdB.v,1,v=>num(+v.toFixed(1)),.2),R.md.n+' '+plur(R.md.n,'отметка','отметки','отметок')):''].filter(Boolean);
 const li=(L,c,ic)=>L.map(x=>`<div class="row" style="gap:8px;align-items:flex-start;margin-top:6px"><span style="color:${c};font-weight:800;flex:none">${ic}</span><span class="sm">${esc(x)}</span></div>`).join('');
 const rw=remWeekOn();
 return`<div class="row" style="margin:12px 2px 0;gap:8px"><button class="ib" data-anw="-1" aria-label="прошлая неделя">‹</button><div class="sp" style="text-align:center"><b>${dshort(R.ws)} – ${dshort(R.we)}</b><div class="mut xs">${R.ws===cur?'эта неделя, идёт':R.ws===dShift(cur,-7)?'прошлая неделя':'неделя'}</div></div><button class="ib" data-anw="1" aria-label="следующая неделя" ${R.ws>=cur?'disabled style="opacity:.3"':''}>›</button></div>
 <div class="pqg" style="margin-top:10px">${T.join('')}</div>
 ${R.good.length||R.bad.length?`<div class="card sgc" style="--c:#35c26b;margin-top:12px">${R.good.length?`<h3>Хорошо</h3>${li(R.good,'var(--ok)','✓')}`:''}${R.bad.length?`<h3 style="margin-top:${R.good.length?12:0}px">Обрати внимание</h3>${li(R.bad,'var(--warn)','!')}`:''}</div>`:''}
 ${R.next.length?`<div class="card sgc" style="--c:#5b6cf0;margin-top:12px"><h3>На следующую неделю</h3>${li(R.next,'var(--acc)','→')}</div>`:''}
 ${!T.length?`<div class="emp"><span>📅</span><b>За эту неделю данных нет</b></div>`:''}
 <div class="srow card" style="margin-top:12px"><div class="sp">🔔 Напоминать об итогах<div class="mut xs">в понедельник в 10:00</div></div><button class="tg ${rw?'on':''}" id="anRem" aria-label="напоминание об итогах недели"></button></div>`}
/* первый день с данными в приложении: неделю до него не показываем и за неё не ругаем */
function anFirst(){let f='';const put=d=>{if(/^\d{4}-\d\d-\d\d$/.test(d)&&(!f||d<f))f=d};try{(S.hist||[]).forEach(h=>put(h.date));(S.meas||[]).forEach(m=>put(m.date));put(S.planFrom);Object.entries((S.food&&S.food.days)||{}).forEach(([d,x])=>{if(x&&((x.items||[]).length||x.water))put(d)})}catch(e){}return f}
function anWeekDef(){const cur=weekStart(today());if(dow()===6)return cur;const f=anFirst();return!f||f>=cur?cur:dShift(cur,-7)}

/* ===== экран «Анализ» ===== */
function anLinksHtml(){const L=anLinks(),found=L.filter(x=>x.big);
 return`<div class="mut sm" style="margin:12px 2px 0">Что связано в твоих данных за 3 месяца. Это совпадения, а не доказательство: чем больше записей, тем точнее.</div>
 <div class="pqg" style="margin-top:10px">${L.map(x=>`<div class="pqt" style="--c:${x.c}" data-ank="${x.k}"><div class="pqh"><i>${x.ic}</i><span>${x.t}</span></div><div class="pqv"><b style="color:${x.good===true?'var(--ok)':x.good===false?'var(--warn)':'inherit'}">${x.ok?(x.big?x.fm(x.d):'≈'):'—'}</b></div><div class="sm" style="margin-top:4px;line-height:1.3">${esc(x.txt)}</div>${x.ok?`<div class="mut xs" style="margin-top:4px">сравнение: ${x.na} ${plur(x.na,'день','дня','дней')} против ${x.nb}</div>`:''}</div>`).join('')}</div>
 ${found.length?'':`<div class="mut xs" style="margin:10px 2px">Пока заметных связей нет. Когда накопятся сон, еда и тренировки, через пару недель они появятся.</div>`}`}
function anStallHtml(){const L=anStalls(),W=anWeight(),bad=L.filter(s=>s.st==='stall'||s.st==='down');
 const chip={up:['растёт','#35c26b'],hold:['держится','#8b93a1'],stall:['стоит','#f5a623'],down:['падает','#f0564f']};
 const why=C=>C.map(([ic,t,s])=>`<div class="row" style="gap:10px;align-items:flex-start;margin-top:8px"><span style="font-size:18px;flex:none">${ic}</span><span class="sp"><b class="sm">${t}</b><div class="mut sm">${esc(s)}</div></span></div>`).join('');
 const wTxt=W?(W.st==='up'?`<b>${W.goal==='lose'?'Вес уходит':'Вес растёт'}</b><div class="mut sm">${wSigned(W.dw)} за 3 недели. Так держать.</div>`:`<b>${W.st==='back'?(W.goal==='lose'?'Вес растёт':'Вес уходит'):'Вес стоит'}</b><div class="mut sm">${wSigned(W.dw)} за 3 недели (по медиане взвешиваний) при цели «${W.goal==='lose'?'похудеть':'набрать'}». Возможные причины:</div>${why(W.why)}`):'';
 return`${W?`<div class="card sgc" style="--c:${W.st==='up'?'#35c26b':W.st==='back'?'#f0564f':'#f5a623'};margin-top:12px"><div class="row"><span class="sgi">⚖</span><h3 class="sp">Вес тела</h3></div><div style="margin-top:6px">${wTxt}</div></div>`:''}
 ${bad.map(s=>`<div class="card sgc" style="--c:${chip[s.st][1]};margin-top:12px"><div class="row" style="gap:8px"><b class="sp">${esc(EX(s.id).n)}</b><span class="pill" style="background:${mixA(chip[s.st][1],16)};color:${inkA(chip[s.st][1])}">${chip[s.st][0]} ${s.wk} нед.</span></div>
  <div class="mut xs" style="margin-top:2px">Последний рекорд ${dshort(s.pr)}, после него ${s.since} ${plur(s.since,'тренировка','тренировки','тренировок')}</div>${anSpark(s.L)}<div class="sm" style="margin-top:8px;font-weight:700">Возможные причины</div>${why(s.why)}</div>`).join('')}
 ${L.length?`<div class="card" style="margin-top:12px"><h3>Все упражнения</h3>${L.map(s=>`<div class="row" style="margin-top:8px;gap:8px"><span class="sp sm">${esc(EX(s.id).n)}${s.bw?' <span class="mut xs">без веса</span>':''}</span><span class="pill" style="background:${mixA(chip[s.st][1],16)};color:${inkA(chip[s.st][1])}">${chip[s.st][0]}</span></div>`).join('')}</div>`
 :`<div class="emp"><span>📈</span><b>Пока мало тренировок</b><div class="mut sm">Застой видно, когда упражнение сделано хотя бы 4 раза. Здесь появится, что растёт, что стоит и почему.</div></div>`}
 ${L.length&&!bad.length?`<div class="mut xs" style="margin:10px 2px">Застоя нет: каждое упражнение растёт или держится меньше двух недель.</div>`:''}`}
/* маленький график силы упражнения: последние 10 тренировок */
function anSpark(L){const P=L.slice(-10);if(P.length<2)return'';const mx=Math.max(...P.map(p=>p.v)),mn=Math.min(...P.map(p=>p.v)),sp=mx-mn||1,W=300,H=44;
 const pts=P.map((p,i)=>[i/(P.length-1)*W,mx===mn?H/2:H-4-(p.v-mn)/sp*(H-8)]);return`<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:${H}px;margin-top:8px" preserveAspectRatio="none"><polyline fill="none" stroke="var(--acc)" stroke-width="2.5" stroke-linejoin="round" points="${pts.map(q=>q.map(v=>v.toFixed(1)).join(',')).join(' ')}"/>${pts.map(q=>`<circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="3" fill="var(--acc)"/>`).join('')}</svg>`}
const AN_TABS=[['week','Неделя'],['mus','Мышцы'],['top','Топ'],['links','Связи'],['stall','Застой'],['goals','Цели']];
function openAna(tab){if(tab)AN.tab=tab;if(!$('ana')){const d=document.createElement('div');d.className='full';d.id='ana';document.body.appendChild(d);d.addEventListener('click',anClick)}
 if(AN.tab==='week'){try{localStorage.setItem('nf-ana-seen',anWeekDef())}catch(e){}}openFull('ana');renderAna()}
function renderAna(){let body='';try{body=AN.tab==='mus'?stMusHtml():AN.tab==='top'?stTopHtml():AN.tab==='links'?anLinksHtml():AN.tab==='stall'?anStallHtml():AN.tab==='goals'?egListHtml():anWeekHtml()}catch(e){body=`<div class="emp"><span>⚠</span><b>Не получилось посчитать</b><div class="mut sm">${esc(e.message)}</div></div>`;if(typeof dbgLog==='function')try{dbgLog('err','Анализ: '+e.message)}catch(x){}}
 $('ana').innerHTML=`<div class="topbar"><button class="ib" id="anBack" aria-label="назад">←</button><div class="sp" style="text-align:center"><h2 style="margin:0">Анализ</h2></div><span style="width:40px"></span></div><div class="wrap" style="padding-top:0">
 <div class="seg">${AN_TABS.map(([k,n])=>`<button data-ant="${k}" class="${AN.tab===k?'on':''}">${n}</button>`).join('')}</div>${body}</div>`}
function anClick(e){let b;if(typeof stClick==='function'&&stClick(e))return;if(e.target.closest('#anBack')){closeFull('ana');try{if(view==='sum')renderSum()}catch(x){}return}
 if((b=e.target.closest('[data-ant]'))){AN.tab=b.dataset.ant;if(AN.tab==='week')try{localStorage.setItem('nf-ana-seen',anWeekDef())}catch(x){}renderAna();return}
 if((b=e.target.closest('[data-anw]'))){const cur=weekStart(today());let w=dShift(AN.wk||anWeekDef(),7*+b.dataset.anw);if(w>cur)w=cur;AN.wk=w;renderAna();return}
 if(e.target.closest('#anRem')){const r=remState();if(!window.Capacitor&&!r.week.on){toast('Напоминания работают в приложении на телефоне');return}r.week.on=!r.week.on;save();try{remApply(r.week.on)}catch(x){}renderAna()}}

/* ===== напоминание об итогах: понедельник 10:00, по умолчанию выключено (как остальные напоминания) ===== */
function remWeekOn(){try{return !!remState().week.on}catch(e){return false}}
if(typeof remState==='function'){const f=remState;remState=function(){const r=f.apply(this,arguments);r.week=Object.assign({on:false,time:'10:00'},r.week||{});return r}}
if(typeof remPlan==='function'){const f=remPlan;remPlan=function(){const L=f.apply(this,arguments);const r=remState();if(r.week.on){const m=remMin(r.week.time);L.push({id:420,title:'Итоги недели готовы 📊',body:'Сколько тренировок, сон, еда и что поправить на этой неделе.',schedule:{on:{weekday:2,hour:Math.floor(m/60),minute:m%60},allowWhileIdle:true}})}return L}}
setTimeout(()=>{try{if(remWeekOn()&&typeof setupRemind==='function')setupRemind(true)}catch(e){}},3200);
try{const N=window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.LocalNotifications;if(N&&N.addListener)N.addListener('localNotificationActionPerformed',a=>{try{if(a&&a.notification&&a.notification.id===420)setTimeout(()=>openAna('week'),400)}catch(e){}})}catch(e){}

/* ===== блок «Анализ» на «Сводке»: три плитки ===== */
function anSumHtml(){let R=null,L=[],S0=[];try{R=anWeek(anWeekDef())}catch(e){}try{L=anLinks().filter(x=>x.big)}catch(e){}try{S0=anStalls().filter(s=>s.st==='stall'||s.st==='down')}catch(e){}
 let seen='';try{seen=localStorage.getItem('nf-ana-seen')||''}catch(e){}const fresh=R&&R.done&&seen!==R.ws;
 const top=L.sort((a,b)=>(b.good===true)-(a.good===true))[0];
 const cell=(tab,ic,c,v,n,dot)=>`<button data-ana="${tab}" style="--c:${c}">${dot?'<em class="andot"></em>':''}<i>${ic}</i><b>${v}</b><span>${n}</span></button>`;
 return`<div class="card sgc" id="anSum" data-blk="ana" data-bn="Анализ" style="--c:#8b6cf0"><div class="row"><span class="sgi">📊</span><h3 class="sp">Анализ</h3><button class="lnk" data-ana="week">Подробно ›</button></div>
 <div class="snm ansm">${cell('week','📅','#5b6cf0',R?R.A.n+' из '+R.fr:'—',R?(R.ws!==weekStart(today())?(fresh?'итоги прошлой недели':'за прошлую неделю'):fresh?'итоги недели':'тренировок за неделю'):'неделя',fresh)}${cell('links','🔗','#7c6cf0',top?top.fm(top.d):L.length||'—',top?top.t.toLowerCase():'связи')}${(()=>{let W=null;try{W=anWeight()}catch(e){}const wb=W&&W.st!=='up',n=S0.length;/* вес тоже: «Застой: нет» на Сводке, а внутри «Вес стоит» — так было в 5.37 */
  return cell('stall','📈',n||wb?'#f5a623':'#35c26b',n?String(n)+(wb?' + вес':''):wb?'вес':'нет',n?plur(n,'упражнение стоит','упражнения стоят','упражнений стоят'):wb?(W.st==='back'?'идёт против цели':'стоит 3 недели'):'застоя')})()}</div></div>`}
{const f=window.renderSum;if(typeof f==='function')window.renderSum=function(){const r=f.apply(this,arguments);try{const box=$('sumPage');if(box&&!box.querySelector('#anSum')){
  /* после «Питания», перед подсказками: важное и сегодняшнее остаются наверху */
  const tp=box.querySelector('[data-blk=tips]'),f0=box.querySelector('[data-blk]');const at=tp||f0;if(at){at.insertAdjacentHTML('beforebegin',anSumHtml());
  const c=box.querySelector('#anSum');const L=S.layout&&S.layout.sum;if(L&&L.off.includes('ana'))c.classList.add('blkOff');if(L&&L.ord.includes('ana'))layApply('sum');
  c.querySelectorAll('[data-ana]').forEach(b=>b.onclick=ev=>{ev.stopPropagation();openAna(b.dataset.ana)})}}}catch(e){if(typeof dbgLog==='function')try{dbgLog('err','Анализ на Сводке: '+e.message)}catch(x){}}return r}}
