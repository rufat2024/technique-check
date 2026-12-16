/* Подробный экран показателя: День / Неделя / Месяц, график с нажатием на столбик, сводка и советы */
const MNAME=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
const dLong=d=>+d.slice(8)+' '+MNAME[+d.slice(5,7)-1];
const dShift=(d,n)=>ds(new Date(new Date(d+'T12:00').getTime()+n*864e5));
const nfm=v=>Math.round(v).toLocaleString('ru-RU');
const MET={
 steps:{n:'Шаги',ico:'👟',col:'#4caf50',arc:'st',unit:'шагов',modes:'dwm',goal:()=>hlGoals().steps,fmt:nfm,good:1,sum:1},
 hr:{n:'Пульс',ico:'❤',col:'#f0564f',unit:'уд/мин',modes:'dwm',range:1,fmt:nfm,good:-1},
 sleep:{n:'Сон',ico:'🌙',col:'#7c6cf0',arc:'sl',unit:'',modes:'dwm',goal:()=>420,fmt:v=>fmH(v),good:1},
 kcal:{n:'Расход калорий',ico:'🔥',col:'#f5683c',arc:'kc',unit:'ккал',modes:'dwm',fmt:nfm,good:1,sum:1},
 min:{n:'Активность',ico:'⏱',col:'#3a9be8',arc:'mn',unit:'мин',modes:'dwm',goal:()=>hlGoals().min,fmt:nfm,good:1,sum:1},
 load:{n:'Кардиобаллы',ico:'⚡',col:'#8b6cf0',arc:'ld',unit:'баллов',modes:'dwm',fmt:nfm,good:1,sum:1},
 body:{n:'Вес',ico:'⚖',col:'#3bb273',unit:'кг',modes:'mqy',fmt:v=>num((+v).toFixed(1)),good:0,base:1}};
const MODE_N={d:'День',w:'Неделя',m:'Месяц',q:'3 месяца',y:'Год'},MODE_D={d:1,w:7,m:30,q:90,y:364};
let MT={k:'steps',mode:'d',d:'',sel:-1};
/* значение показателя за день: {v, lo} */
function metVal(k,d){const h=hcState();const a=h.arc||hcArc();
 if(k==='hr'){const x=(h.hr||[]).find(q=>q.d===d);const lo=x?x.min:a.hn[d],hi=x?x.max:a.hx[d];return hi?{v:hi,lo:lo||hi,avg:x?x.avg:a.ha[d],rest:x?restHr(x):a.rh[d]}:{v:0}}
 if(k==='body'){const m=S.meas.filter(q=>q.weight&&q.date===d).pop();return{v:m?m.weight:0}}
 if(k==='kcal'){if(d>dAgo(14)){try{const b=dayBurn(d);if(d===today()||b.steps||b.wo)return{v:b.total,b}}catch(e){}}return{v:a.kc[d]||0}}
 if(k==='min'&&d===today())return{v:hlToday().min};if(k==='load'&&d>dAgo(14))return{v:loadDay(d)};
 return{v:a[MET[k].arc][d]||0}}
function metSeries(k,mode,d){const h=hcState();const out=[];
 if(mode==='d'){const x=(h.hh||{})[d]||{};if(k==='steps')for(let i=0;i<24;i++)out.push({lab:i,v:(x.st||[])[i]||0});else if(k==='hr')for(let i=0;i<24;i++)out.push({lab:i,v:(x.hx||[])[i]||0,lo:(x.hn||[])[i]||0,avg:(x.ha||[])[i]||0});return out}
 if(mode==='y'){for(let w=51;w>=0;w--){const vs=[];let dd='';for(let i=6;i>=0;i--){dd=dShift(d,-(w*7+i));const v=metVal(k,dd).v;if(v)vs.push(v)}out.push({d:dd,v:vs.length?vs.reduce((s,x)=>s+x,0)/vs.length:0})}return out}
 const n=MODE_D[mode];for(let i=n-1;i>=0;i--){const dd=dShift(d,-i);out.push(Object.assign({d:dd},metVal(k,dd)))}return out}
function metChart(k,mode,L){const M=MET[k];if(!L.length)return'';const goal=M.goal&&mode!=='d'?M.goal():0;const have=L.filter(x=>x.v>0);const mx=Math.max(goal,...L.map(x=>x.v),1)*1.05;
 const base=(M.range||M.base)&&have.length?Math.max(0,Math.min(...have.map(x=>x.lo||x.v))*.92):0;const span=mx-base||1;const pc=v=>Math.max(0,Math.min(100,(v-base)/span*100));
 const xl=mode==='d'?['00:00','06:00','12:00','18:00','24:00']:mode==='w'?L.map(x=>DAYN[dow(x.d)]):[0,.25,.5,.75,1].map(f=>dshort(L[Math.min(L.length-1,Math.round(f*(L.length-1)))].d));
 return`<div class="mch"><div class="mpl">${[1,.5].map(f=>`<div class="mgl" style="bottom:${f*100/1.05}%"><span>${M.fmt(base+(mx/1.05-base)*f)}</span></div>`).join('')}${goal?`<div class="mgl goal" style="bottom:${pc(goal)}%"></div>`:''}
 <div class="mbs" style="gap:${L.length<=7?10:L.length<=31?3:1}px">${L.map((x,i)=>{const lo=M.range&&x.lo?pc(x.lo):0,hi=pc(x.v);return`<button class="mb${i===MT.sel?' on':''}" data-mb="${i}" aria-label="${x.d||x.lab}">${x.v?`<i style="bottom:${lo}%;height:${Math.max(2,hi-lo)}%;background:${goal&&x.v>=goal?'var(--ok)':M.col}"></i>`:''}</button>`}).join('')}</div></div>
 <div class="mxl${mode==='w'?' wk':''}">${xl.map(t=>`<span>${t}</span>`).join('')}</div></div>`}
function metPeriodLabel(mode,d){if(mode==='d')return d===today()?'Сегодня, '+dLong(d):d===dAgo(1)?'Вчера, '+dLong(d):DAYN[dow(d)]+', '+dLong(d);return dshort(dShift(d,-(MODE_D[mode]-1)))+' – '+dshort(d)}
function metRow(n,v){return`<div class="msr"><b>${v}</b><span class="mut xs">${n}</span></div>`}
function metDaySummary(k,d){const h=hcState();const M=MET[k];const v=metVal(k,d);const R=[];let extra='';
 if(k==='steps'){const s=(h.steps||[]).find(x=>x.d===d);const g=M.goal();R.push(['Шаги',nfm(v.v)],['Расстояние',s&&s.km?num(s.km)+' км':'—'],['Цель дня',Math.round(v.v/g*100)+'%']);try{R.push(['Ккал за шаги',nfm(dayBurn(d).steps)])}catch(e){}}
 if(k==='hr'){R.push(['В покое',v.rest||'нет данных'],['Средний',v.avg||'—'],['Минимум',v.lo||'—'],['Максимум',v.v||'—']);const x=(h.hr||[]).find(q=>q.d===d);
  if(x&&x.zones){const zn=['Покой','Жиросжигание','Кардио','Высокая','Максимум'],zc=['#7cc4ff','#7ed957','#f5b82e','#fb923c','#ef5350'];extra=`<div class="slb" style="margin-top:12px">${x.zones.map((z,i)=>`<i style="flex:${Math.max(.5,z)};background:${zc[i]}"></i>`).join('')}</div><div class="grid2 sm">${x.zones.map((z,i)=>`<span><span style="color:${zc[i]}">●</span> ${zn[i]} ${z}%${x.zmin?' · '+x.zmin[i]+' мин':''}</span>`).join('')}</div>`}
  if(!v.rest&&v.v)extra+=`<div class="tip" style="margin-top:10px">Пульса покоя за этот день нет: замеры есть только за короткие отрезки. Включи на браслете постоянный замер пульса и замер во сне.</div>`}
 if(k==='sleep'){const n=(h.sleep||[]).find(x=>x.d===d);if(n){const tm=s=>new Date(s).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});const sc=sleepScore(n);R.push(['Заснул',tm(n.start)],['Проснулся',tm(n.end)],['Оценка',sc+' из 100'],['Не спал',n.awake+' мин']);
   if(n.staged)extra=`${sleepHyp(n)}<div class="slb" style="margin-top:12px"><i style="flex:${n.deep};background:#5b6cf0"></i><i style="flex:${n.light};background:#8fb4ff"></i><i style="flex:${n.rem||0};background:#c084fc"></i><i style="flex:${Math.max(1,n.awake)};background:#f59e0b"></i></div><div class="grid2 sm"><span>● Глубокий ${fmH(n.deep)}</span><span>● Лёгкий ${fmH(n.light)}</span><span>● Быстрый (REM) ${n.rem>0?fmH(n.rem):'нет данных'}</span><span>● Не спал ${n.awake} мин</span></div>`}
  else if(v.v)R.push(['Сон',fmH(v.v)]);}
 if(k==='kcal'){const b=v.b;if(b)R.push(['Основной обмен',nfm(b.bmr)],['Шаги',nfm(b.steps)],['Тренировки',nfm(b.wo)],['Всего',nfm(b.total)]);else if(v.v)R.push(['Всего',nfm(v.v)])}
 if(k==='min'||k==='load'||k==='kcal'){const L=S.hist.filter(x=>x.date===d).map(x=>`<div class="row"><span class="sp"><b>${esc(x.title)}</b></span><span class="sm">${Math.round((x.dur||0)/60)} мин${histKcal(x)?' · '+histKcal(x)+' ккал':''}</span></div>`).concat((h.wo||[]).filter(x=>ds(new Date(x.s))===d).map(x=>`<div class="row"><span class="sp"><b>${WO_N[x.t]||'Тренировка'}</b><div class="mut xs">с браслета</div></span><span class="sm">${x.min} мин${x.kcal?' · '+x.kcal+' ккал':''}</span></div>`));
  if(k==='min')R.push(['Минут активности',nfm(v.v)],['Цель дня',Math.round(v.v/M.goal()*100)+'%']);if(k==='load')R.push(['Баллов за день',nfm(v.v)],['За 7 дней',loadWeek().total+' из 100']);
  extra+=`<h3 style="margin-top:14px">Тренировки за день</h3><div class="list">${L.join('')||'<div class="mut sm">В этот день тренировок не было.</div>'}</div>`}
 return{rows:R,extra,v}}
function metPeriodSummary(k,mode,d,L){const M=MET[k];const n=MODE_D[mode];const have=L.filter(x=>x.v>0);if(!have.length)return{rows:[],extra:`<div class="mut sm">За этот период данных пока нет. История копится с момента подключения.</div>`,avg:0};
 const val=x=>k==='hr'?(x.rest||x.avg||x.v):x.v;const avg=a=>a.reduce((s,x)=>s+val(x),0)/a.length;const a=avg(have);const R=[];let extra='';
 if(k==='body'){const ch=have[have.length-1].v-have[0].v;R.push(['Сейчас',M.fmt(have[have.length-1].v)+' кг'],['Изменение',(ch>0?'+':ch<0?'−':'')+num(Math.abs(ch).toFixed(1))+' кг'],['Минимум',M.fmt(Math.min(...have.map(x=>x.v)))+' кг'],['Замеров',have.length+'']);
  const gw=S.settings.goalWeight;if(gw)extra=`<div class="tip ${ch<0?'up':''}" style="margin-top:10px">До целевого веса ${num(gw)} кг осталось ${num(Math.max(0,have[have.length-1].v-gw).toFixed(1))} кг.${ch<0?' Вес идёт вниз, продолжай!':''}</div>`;return{rows:R,extra,avg:have[have.length-1].v}}
 const best=have.reduce((p,x)=>(M.good<0?val(x)<val(p):val(x)>val(p))?x:p);R.push(['В среднем за день',M.fmt(a)]);if(M.sum)R.push(['Всего за период',M.fmt(have.reduce((s,x)=>s+x.v,0))]);
 if(k==='hr'){R.push(['Минимум',nfm(Math.min(...have.map(x=>x.lo||x.v)))],['Максимум',nfm(Math.max(...have.map(x=>x.v)))])}
 R.push([M.good<0?'Лучший день (ниже)':'Лучший день',M.fmt(val(best))+' · '+dshort(best.d)]);const g=M.goal?M.goal():0;R.push(g?['Цель выполнена',have.filter(x=>x.v>=g).length+' из '+n+' дн.']:['Дней с данными',have.length+' из '+n]);
 const prev=metSeries(k,mode,dShift(d,-n)).filter(x=>x.v>0);if(prev.length>=Math.min(3,n/3)&&have.length>=Math.min(3,n/3)){const pa=avg(prev),df=(a-pa)/pa*100,up=df>0,ok=M.good>0?up:!up;
  extra=Math.abs(df)<3?`<div class="tip" style="margin-top:10px">Почти как в предыдущий такой же период: стабильно.</div>`:`<div class="tip ${ok?'up':''}" style="margin-top:10px">${up?'На '+Math.round(df)+'% больше':'На '+Math.round(-df)+'% меньше'}, чем в предыдущий такой же период. ${ok?'Хорошая динамика, продолжай!':k==='hr'?'Пульс вырос: добавь сна и отдыха.':'Есть куда расти: начни с малого шага сегодня.'}</div>`}
 return{rows:R,extra,avg:a}}
function openMet(k,mode,d){if(!MET[k])return;const M=MET[k];MT={k,mode:mode&&M.modes.includes(mode)?mode:M.modes[0],d:d||today(),sel:-1};openFull('met');renderMet()}
function renderMet(){if(MT.k==='trends')return openTrends();hcArc();const{k,mode,d}=MT;const M=MET[k];const L=metSeries(k,mode,d);const isNow=d===today();let big='',cap='',S0;
 if(mode==='d'){S0=metDaySummary(k,d);const v=S0.v;big=k==='hr'?(v.rest||v.avg||'—'):v.v?M.fmt(v.v):'—';cap=k==='hr'?(v.rest?'уд/мин в покое':v.avg?'уд/мин, средний за замеры':'нет данных'):(v.v?M.unit:'нет данных')}
 else{S0=metPeriodSummary(k,mode,d,L);big=S0.avg?M.fmt(S0.avg):'—';cap=k==='body'?'кг, последний замер':S0.avg?(M.unit?M.unit+' ':'')+'в среднем за день':'нет данных'}
 let selT='';if(MT.sel>=0&&L[MT.sel]){const x=L[MT.sel];selT=mode==='d'?`${String(x.lab).padStart(2,'0')}:00–${String(x.lab+1).padStart(2,'0')}:00 · ${x.v?(k==='hr'?`${x.lo}–${x.v} уд/мин, средний ${x.avg}`:M.fmt(x.v)+' '+M.unit):'нет данных'}`:`${mode==='y'?'неделя до ':''}${dLong(x.d)} · ${x.v?M.fmt(k==='hr'?(x.rest||x.avg||x.v):x.v)+' '+M.unit:'нет данных'}`}
 const noHour=mode==='d'&&!L.some(x=>x.v>0)&&(k==='steps'||k==='hr');let tips='';if(isNow){try{const c=healthReport().cards.find(x=>x.k===k);if(c&&c.tips.length)tips=`<div class="card"><h3>Что это значит и что делать</h3><ul style="margin:8px 0 0;padding-left:18px">${c.tips.map(t=>`<li style="margin:6px 0">${esc(t)}</li>`).join('')}</ul></div>`}catch(e){}}
 $('met').innerHTML=`<div class="topbar"><button class="ib" id="mtBack">←</button><div class="sp" style="text-align:center"><h2 style="margin:0">${M.ico} ${M.n}</h2></div><span style="width:40px"></span></div><div class="wrap" style="padding-top:0">
 <div class="row" style="justify-content:center;gap:6px"><button class="ib" id="mtPrev" aria-label="Раньше">‹</button><b id="mtDate" style="min-width:190px;text-align:center">${metPeriodLabel(mode,d)}</b><button class="ib" id="mtNext" aria-label="Позже" ${isNow?'disabled style="opacity:.25"':''}>›</button></div>
 <div class="seg" style="margin-top:8px">${M.modes.split('').map(m=>`<button data-mm="${m}" class="${m===mode?'on':''}">${MODE_N[m]}</button>`).join('')}</div>
 <div style="margin:14px 2px 0"><span id="mtBig" style="font-size:44px;font-weight:800;line-height:1;color:var(--tx)">${big}</span> <span class="mut">${cap}</span></div>
 <div class="mut sm" id="mtSel" style="min-height:20px;margin:4px 2px">${selT||(L.length?(mode==='d'?'Нажми на столбик, чтобы увидеть час':mode==='y'||!M.modes.includes('d')?'Нажми на столбик, чтобы увидеть значение':'Нажми на столбик, чтобы открыть день'):'')}</div>
 ${L.length?metChart(k,mode,L):''}${noHour?`<div class="mut xs" style="margin:6px 2px">Почасовых данных за этот день нет: они копятся после нажатия «Обновить» и хранятся 35 дней.</div>`:''}
 <div class="card" style="margin-top:14px"><h3>${mode==='d'?'Сводка за день':'Сводка за период'}</h3>${S0.rows.length?`<div class="msg">${S0.rows.map(([n,v])=>metRow(n,v)).join('')}</div>`:(S0.extra?'':'<div class="mut sm" style="margin-top:8px">За этот день данных нет.</div>')}${S0.extra||''}</div>
 ${metExtra(k,mode,d)}${tips}${k==='body'?`<button class="btn sec" data-hgo="body" style="margin-top:4px">Все замеры, графики и состав тела</button>`:''}${k==='min'||k==='load'?`<button class="btn sec" id="mtTrain" style="margin-top:4px">К тренировкам</button>`:''}</div>`;
 $('mtBack').onclick=()=>closeFull('met');$('mtPrev').onclick=()=>{MT.d=dShift(MT.d,-MODE_D[MT.mode]);MT.sel=-1;renderMet()};$('mtNext').onclick=()=>{if(MT.d>=today())return;const nx=dShift(MT.d,MODE_D[MT.mode]);MT.d=nx>today()?today():nx;MT.sel=-1;renderMet()};
 if($('mtTrain'))$('mtTrain').onclick=()=>{closeFull('met');show('home')}}
$('met').addEventListener('click',e=>{let b=e.target.closest('[data-mm]');if(b){MT.mode=b.dataset.mm;MT.sel=-1;renderMet();return}
 b=e.target.closest('[data-mb]');if(b&&MET[MT.k]){const i=+b.dataset.mb;const L=metSeries(MT.k,MT.mode,MT.d);if(MT.mode==='d'||MT.mode==='y'||!MET[MT.k].modes.includes('d')){MT.sel=i;const y=$('met').scrollTop;renderMet();$('met').scrollTop=y}else if(L[i]){MT.mode='d';MT.d=L[i].d;MT.sel=-1;renderMet()}return}
 if(e.target.closest('[data-hgo]'))closeFull('met')},true);


/* график фаз сна по времени ночи */
function sleepHyp(n){if(!n||!n.tl||!n.tl.length)return'';const span=Math.max(1,(Date.parse(n.end)-Date.parse(n.start))/6e4);const row={a:0,r:1,l:2,d:3},col={a:'#f59e0b',r:'#c084fc',l:'#8fb4ff',d:'#5b6cf0'},nm=['Не спал','Быстрый','Лёгкий','Глубокий'];
 const tm=s=>new Date(s).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});const mid=new Date((Date.parse(n.start)+Date.parse(n.end))/2);
 return`<div class="hyp"><div class="hypl">${nm.map(x=>`<span>${x}</span>`).join('')}</div><div class="hypp">${[0,1,2,3].map(i=>`<div class="hypg" style="top:${i*25}%"></div>`).join('')}${n.tl.map(x=>`<i style="left:${(x[0]/span*100).toFixed(2)}%;width:${Math.max(.4,x[1]/span*100).toFixed(2)}%;top:${row[x[2]]*25+3}%;background:${col[x[2]]}"></i>`).join('')}</div></div>
 <div class="mxl" style="margin:4px 0 0 62px"><span>${tm(n.start)}</span><span>${tm(mid)}</span><span>${tm(n.end)}</span></div>`}
/* регулярность: время засыпания по последним ночам */
function sleepReg(d){const L=(hcState().sleep||[]).filter(x=>x.d<=d).slice(-7);if(L.length<3)return'';const bm=x=>{const t=new Date(x.start);let m=t.getHours()*60+t.getMinutes();if(m<12*60)m+=1440;return m};const hm=m=>{m=((Math.round(m)%1440)+1440)%1440;return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')};
 const v=L.map(bm);const avg=v.reduce((a,b)=>a+b,0)/v.length;const cur=L[L.length-1].d===d?v[v.length-1]:null;const sd=Math.sqrt(v.reduce((a,b)=>a+(b-avg)**2,0)/v.length);const mn=Math.min(...v)-20,mx=Math.max(...v)+20;
 const pts=v.map((x,i)=>`${(i/(v.length-1)*100).toFixed(1)},${((x-mn)/(mx-mn)*100).toFixed(1)}`).join(' ');const df=cur!=null?Math.round(cur-avg):0;
 return`<div class="card"><h3>Регулярность сна</h3><div class="msg"><div class="msr"><b>${hm(avg)}</b><span class="mut xs">среднее время засыпания</span></div><div class="msr"><b>${cur==null?'—':Math.abs(df)<10?'как обычно':(df<0?'на '+(-df)+' мин раньше':'на '+df+' мин позже')}</b><span class="mut xs">эта ночь</span></div></div>
 <svg viewBox="-4 -8 108 116" preserveAspectRatio="none" style="width:100%;height:70px;margin-top:8px"><polyline points="${pts}" fill="none" stroke="#7c6cf0" stroke-width="2" vector-effect="non-scaling-stroke"/>${v.map((x,i)=>`<circle cx="${(i/(v.length-1)*100).toFixed(1)}" cy="${((x-mn)/(mx-mn)*100).toFixed(1)}" r="2.2" fill="#fff" stroke="#7c6cf0" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`).join('')}</svg>
 <div class="mxl" style="margin:2px 0 0">${L.map(x=>`<span>${dshort(x.d)}</span>`).join('')}</div><div class="tip ${sd<=30?'up':''}" style="margin-top:8px">${sd<=30?'Ты ложишься примерно в одно время: это помогает высыпаться.':'Время засыпания гуляет больше чем на '+Math.round(sd)+' мин. Старайся ложиться в одно время, даже в выходные.'}</div></div>`}
/* шкала-индекс: цветные отрезки, метка значения и подписи */
function metScale(v,stops,labels,cols){const n=labels.length;let seg=stops.findIndex(s=>v<s);if(seg<0)seg=n-1;const lo=seg?stops[seg-1]:Math.min(v,stops[0]-(stops[1]-stops[0]||stops[0]*.3)),hi=seg<n-1?stops[seg]:Math.max(v,stops[n-2]+(stops[n-2]-(stops[n-3]||0)));
 const pos=Math.max(1,Math.min(99,(seg+Math.max(0,Math.min(1,(v-lo)/((hi-lo)||1))))/n*100));
 return`<div class="msc"><div class="mscm" style="left:${pos}%">▼</div><div class="mscb">${cols.map(c=>`<i style="background:${c}"></i>`).join('')}</div><div class="mscl">${labels.map((l,i)=>`<span class="${i===seg?'on':''}">${l}</span>`).join('')}</div></div>`}
const SC4=['#ef6b5e','#f5b82e','#8fd16a','#3bb273'];
const MET_ABOUT={steps:'Шаги показывают бытовую активность за день. Для здоровья сердца и контроля веса ориентир 7–10 тысяч шагов. Если сейчас меньше, прибавляй по 1–1,5 тысячи в день: это 10–15 минут ходьбы.',
 hr:'Пульс покоя измеряется в состоянии полного покоя, лучше всего во сне. У взрослых норма 60–75 ударов в минуту, у тренированных людей ниже. Рост пульса покоя на 7 и больше ударов относительно обычного говорит о недосыпе, стрессе или начале болезни.',
 sleep:'Взрослому нужно 7–9 часов сна. Глубокий сон восстанавливает мышцы, быстрый (REM) отвечает за память и настроение. Оценка сна учитывает длительность, долю фаз и пробуждения. Ложись и вставай в одно время: регулярность важнее одной длинной ночи.',
 kcal:'Расход за день складывается из основного обмена (энергия на работу организма в покое), шагов и тренировок. Чтобы худеть, съедай на 300–500 ккал меньше расхода: это примерно 0,3–0,5 кг в неделю без потери мышц.',
 min:'Минуты активности: время тренировок и нагрузки средней и высокой интенсивности. Ориентир 150 минут в неделю умеренной нагрузки или 75 минут интенсивной, то есть около 30 минут в день.',
 load:'Кардиобаллы показывают, сколько полезной для сердца нагрузки набрано за 7 дней. 100 баллов соответствуют 150 минутам умеренного пульса или 75 минутам высокого. Держи 100 и больше, чтобы росла выносливость.',
 body:'Вес лучше измерять утром натощак в одно время. Смотри на тренд за недели, а не на отдельные дни: за сутки вес гуляет на 1–2 кг из-за воды и еды. Безопасный темп похудения 0,5–1% веса в неделю.'};
function metExtra(k,mode,d){let x='';try{
 if(k==='sleep'&&mode==='d'){const n=(hcState().sleep||[]).find(q=>q.d===d);if(n){const sc=sleepScore(n);x+=`<div class="card"><h3>Оценка сна: ${sc} из 100</h3>${metScale(sc,[55,70,85],['Плохо','Средне','Хорошо','Отлично'],SC4)}</div>`}x+=sleepReg(d)}
 if(k==='hr'){const r=mode==='d'?metVal('hr',d).rest:null;if(r)x+=`<div class="card"><h3>Пульс покоя: ${r} уд/мин</h3>${metScale(r,[60,75,85],['Отлично','Норма','Повышен','Высокий'],SC4.slice().reverse())}</div>`}
 if(k==='load'){const t=loadWeek().total;x+=`<div class="card"><h3>Нагрузка за 7 дней: ${t} баллов</h3>${metScale(t,[50,100,150],['Низкая','Средняя','Хорошая','Высокая'],['#7cc4ff','#8fd16a','#3bb273','#f5b82e'])}</div>`}
 if(k==='steps'&&mode==='d'){const v=metVal('steps',d).v,g=hlGoals().steps;if(v)x+=`<div class="card"><h3>Активность по шагам</h3>${metScale(v,[g*.4,g*.75,g],['Мало','Ниже цели','Почти цель','Цель'],SC4)}</div>`}
 if(k==='body'){const w=curWeight(),h=S.profile.height;if(w&&h){const b=w/(h/100)**2;x+=`<div class="card"><h3>Индекс массы тела: ${num(b.toFixed(1))}</h3>${metScale(b,[18.5,25,30],['Низкий','Норма','Высокий','Очень высокий'],['#7cc4ff','#3bb273','#f5b82e','#ef6b5e'])}</div>`}}
 }catch(e){}
 return x+`<details class="card fold"><summary><span class="sp"><b>О показателе</b></span><span class="mut ch">›</span></summary><div class="mut sm" style="line-height:1.45">${MET_ABOUT[k]||''}</div></details>`}
/* ===== «Сводка о здоровье»: лента изменений и трендов ===== */
const TR_N={steps:['Шаги','шагов',v=>nfm(v)],kcal:['Расход калорий','ккал',v=>nfm(v)],min:['Активность','мин',v=>nfm(v)],sleep:['Сон','',v=>fmH(v)],hr:['Пульс покоя','уд/мин',v=>nfm(v)]};
function trendItems(){hcArc();const out=[];const td=today();for(const k of ['steps','sleep','hr','kcal','min'])for(const n of [7,30]){const val=x=>k==='hr'?(x.rest||0):x.v;
  const cur=metSeries(k,n===7?'w':'m',td).map(x=>({d:x.d,v:val(x)})),prev=metSeries(k,n===7?'w':'m',dShift(td,-n)).map(x=>({d:x.d,v:val(x)}));const ch=cur.filter(x=>x.v>0),ph=prev.filter(x=>x.v>0);const need=n===7?3:8;if(ch.length<need||ph.length<need)continue;
  const av=a=>a.reduce((s,x)=>s+x.v,0)/a.length;const a=av(ch),p=av(ph),df=a-p,pc=df/p*100;const M=MET[k],T=TR_N[k];const stable=Math.abs(pc)<5;const good=stable||(M.good>0?df>0:df<0);
  const per=n===7?'За последние 7 дней':'За последние 30 дней',was=n===7?'неделей раньше':'месяцем раньше';const dv=k==='sleep'?fmH(Math.abs(df)):nfm(Math.abs(df))+(T[1]?' '+T[1]:'');
  const t=stable?`${per}: в среднем ${T[2](a)}${T[1]&&k!=='sleep'?' '+T[1]:''} в день. Почти как ${was}, стабильно.`:`${per}: в среднем ${T[2](a)}${T[1]&&k!=='sleep'?' '+T[1]:''} в день. Это на ${dv} ${df>0?'больше':'меньше'}, чем ${was}.`;
  out.push({k,n,good,stable,t,a,p,cur,prev,mag:Math.abs(pc)})}
 return out.sort((x,y)=>(x.good-y.good)||(y.mag-x.mag))}
function trendMini(it){const M=MET[it.k],T=TR_N[it.k];const all=it.prev.concat(it.cur);const mx=Math.max(...all.map(x=>x.v),1);const bars=(L,col)=>`<div class="trb">${L.map(x=>`<i style="height:${x.v?Math.max(6,x.v/mx*100):2}%;background:${col}"></i>`).join('')}</div>`;
 return`<div class="trm"><div><span class="mut xs">${T[2](it.p)}</span>${bars(it.prev,'rgba(128,128,128,.3)')}<span class="mut xs">${dshort(it.prev[0].d)} – ${dshort(it.prev[it.prev.length-1].d)}</span></div><div><span class="xs" style="color:${M.col};font-weight:700">${T[2](it.a)}</span>${bars(it.cur,M.col)}<span class="mut xs">${dshort(it.cur[0].d)} – ${dshort(it.cur[it.cur.length-1].d)}</span></div></div>`}
function trendCounts(){const L=trendItems();return{all:L.length,bad:L.filter(x=>!x.good).length,ok:L.filter(x=>x.good).length}}
function openTrends(){MT={k:'trends',mode:'w',d:today(),sel:-1};const L=trendItems();const R=healthReport();const bad=L.filter(x=>!x.good).length;openFull('met');
 $('met').innerHTML=`<div class="topbar"><button class="ib" id="mtBack">←</button><div class="sp" style="text-align:center"><h2 style="margin:0">Сводка о здоровье</h2></div><span style="width:40px"></span></div><div class="wrap" style="padding-top:0">
 <div class="card"><b style="font-size:22px">${L.length?L.length+' '+(L.length%10===1&&L.length!==11?'изменение':L.length%10>=2&&L.length%10<=4&&(L.length<10||L.length>20)?'изменения':'изменений'):'Пока без изменений'}</b><div class="row wrapf" style="gap:6px;margin-top:8px">${bad?`<span class="pill" style="background:rgba(245,158,11,.16);color:#b45309">${bad} требуют внимания</span>`:''}${L.length-bad?`<span class="pill" style="background:rgba(34,197,94,.14);color:#15803d">${L.length-bad} в норме</span>`:''}</div>
 ${R.ready?`<div class="rdy" style="margin-top:10px"><div class="rdn" style="color:${scoreCol(R.ready.v)}">${R.ready.v}</div><div><b>Готовность</b><div class="mut sm">${R.ready.t}</div></div></div>`:''}${L.length?'':'<div class="mut sm" style="margin-top:8px">Сравнения появятся, когда накопится хотя бы неделя данных и ещё неделя до неё. История копится после подключения браслета.</div>'}</div>
 ${L.map(it=>`<button class="card trc" data-tr="${it.k}|${it.n===7?'w':'m'}"><div class="row"><span class="hci" style="background:${MET[it.k].col};width:26px;height:26px;font-size:14px">${MET[it.k].ico}</span><b class="sp" style="margin-left:8px">${TR_N[it.k][0]}</b><span class="pill xs" style="${it.good?'background:rgba(34,197,94,.14);color:#15803d':'background:rgba(245,158,11,.16);color:#b45309'}">${it.stable?'Стабильно':it.good?'Всё хорошо':'Требует внимания'}</span><span class="mut" style="margin-left:6px">›</span></div><div style="font-weight:600;margin:10px 0 6px;line-height:1.35">${esc(it.t)}</div>${trendMini(it)}</button>`).join('')}
 <h3 style="margin:16px 2px 6px">Показатели сейчас</h3><div class="card"><div class="list">${R.cards.map(c=>`<div class="row" data-hc="${c.k}" style="cursor:pointer"><span style="font-size:22px">${c.ico}</span><div class="sp"><b>${c.n}: <span style="color:${c.col}">${c.v}</span></b><div class="mut sm">${esc(c.tips[0]||'')}</div></div><span class="mut">›</span></div>`).join('')||'<div class="mut">Данных пока нет. Подключи браслет или запиши вес.</div>'}</div></div></div>`;
 $('mtBack').onclick=()=>closeFull('met')}
$('met').addEventListener('click',e=>{const b=e.target.closest('[data-tr]');if(!b)return;const[k,m]=b.dataset.tr.split('|');openMet(k,m)});
/* почасовые данные (шаги и пульс) за последние дни: для вида «День» */
function hcHours(hrSamples,stepBuckets){const h=hcState();const H=h.hh=h.hh||{};const day=d=>H[d]=H[d]||{};
 if(stepBuckets&&stepBuckets.length){const seen={};stepBuckets.forEach(b=>{const t=new Date(b.startDate);const d=ds(t);if(!seen[d]){seen[d]=1;day(d).st=Array(24).fill(0)}day(d).st[t.getHours()]+=Math.round(b.value||0)})}
 if(hrSamples&&hrSamples.length){const acc={};hrSamples.forEach(s=>{const v=s.value;if(!(v>25&&v<240))return;const t=new Date(s.startDate);const key=ds(t)+'|'+t.getHours();const a=acc[key]=acc[key]||{s:0,n:0,lo:999,hi:0};a.s+=v;a.n++;a.lo=Math.min(a.lo,v);a.hi=Math.max(a.hi,v)});
  const seen={};for(const key in acc){const[d,hh]=key.split('|');if(!seen[d]){seen[d]=1;const x=day(d);x.ha=Array(24).fill(0);x.hn=Array(24).fill(0);x.hx=Array(24).fill(0)}const a=acc[key],x=H[d];x.ha[+hh]=Math.round(a.s/a.n);x.hn[+hh]=Math.round(a.lo);x.hx[+hh]=Math.round(a.hi)}}
 const lim=dAgo(35);for(const d in H)if(d<lim)delete H[d]}
