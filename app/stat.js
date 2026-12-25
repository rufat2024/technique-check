/* NookFit 5.63: «Анализ» — подходы по мышцам за неделю и месяц, топ упражнений, «ещё не пробовал».
   Всё считается из истории тренировок (S.hist), своих данных не хранит. */
const STV={mp:7,tp:30,all:false};
const ST_BIG=['chest','lats','shoulders','quads','glutes','hams'];
const ST_HI=20,ST_MAX=24;
const stLo=m=>ST_BIG.includes(m)?10:6;
/* подходы на мышцу за отрезок дат: основная мышца 1, вспомогательная 0,5; кардио и несделанные подходы не считаются */
function stSets(from,to){const r={};let n=0,wo=0;S.hist.forEach(h=>{if(!h.date||h.date<from||h.date>to)return;let any=0;(h.ex||[]).forEach(e=>{const E=EX(e.id);if(!E||!E.m)return;if((e.kind||kindOf(E))==='cardio'||E.t==='stretch')return;
  const dn=(e.sets||[]).filter(s=>s.done!==false).length;if(!dn)return;any=1;n+=dn;E.m.forEach(m=>{if(MUS[m])r[m]=(r[m]||0)+dn});(E.m2||[]).forEach(m=>{if(MUS[m])r[m]=(r[m]||0)+dn*.5})});wo+=any});return{r,n,wo}}
function stMus(days){const t=today(),A=stSets(dShift(t,-(days-1)),t),B=stSets(dShift(t,-(2*days-1)),dShift(t,-days)),k=7/days;
 const L=Object.keys(MUS).map(m=>{const v=A.r[m]||0,p=B.r[m]||0,w=v*k,lo=stLo(m);return{m,v,p,w,lo,st:!v?'no':w<lo?'low':w>ST_HI?'hi':'ok'}}).sort((a,b)=>b.v-a.v||MUS[a.m].n.localeCompare(MUS[b.m].n,'ru'));
 return{L,n:A.n,pn:B.n,wo:A.wo,days}}
const ST_CH={no:['нет','#8b93a1'],low:['мало','#f5a623'],ok:['в норме','#35c26b'],hi:['много','#5b6cf0']};
const stN=v=>num(Math.round(v*10)/10);
function stSeg(key,cur,opts){return`<div class="seg stseg" style="margin-top:12px">${opts.map(([v,n])=>`<button data-${key}="${v}" class="${cur===v?'on':''}">${n}</button>`).join('')}</div>`}
function stMusHtml(){const R=stMus(STV.mp),ok=R.L.filter(x=>x.st==='ok'||x.st==='hi').length,low=R.L.filter(x=>x.st==='low'),no=R.L.filter(x=>x.st==='no'),top=R.L[0];
 const head=stSeg('stmp',STV.mp,[[7,'7 дней'],[30,'30 дней']]);
 if(!R.n)return head+`<div class="emp"><span>💪</span><b>За ${STV.mp} дней силовых тренировок нет</b><div class="mut sm">Здесь будет видно, сколько подходов досталось каждой мышце и каким не хватает.</div></div>`;
 const d=R.n-R.pn,dl=R.pn&&d?`<span class="mut xs" style="margin-left:6px;color:${d>0?'var(--ok)':'var(--warn)'}">${d>0?'▲':'▼'} ${Math.abs(d)}</span>`:'';
 const T=[anTile('🏋','Подходы','#5b6cf0',String(R.n),dl,R.wo+' '+plur(R.wo,'тренировка','тренировки','тренировок')+(R.pn?' · было '+R.pn:'')),
  anTile('✓','В норме','#35c26b',ok+' из '+R.L.length,'','мышц получают достаточно'),
  anTile('🏆','Больше всего','#19b5a5',esc(MUS[top.m].n),'',stN(top.v)+' '+plur(Math.round(top.v),'подход','подхода','подходов')),
  low.length||no.length?anTile('!','Не хватает','#f5a623',String(low.length+no.length),'',esc(low.concat(no).slice(0,3).map(x=>MUS[x.m].n).join(', '))):''].filter(Boolean);
 const row=x=>{const c=ST_CH[x.st],dd=x.v-x.p;return`<div class="strow" data-msh="${x.m}"><div class="row" style="gap:8px"><b class="sp sm">${esc(MUS[x.m].n)}</b>${x.p&&dd?`<span class="xs" style="color:${dd>0?'var(--ok)':'var(--warn)'}">${dd>0?'▲':'▼'}${stN(Math.abs(dd))}</span>`:''}<b>${stN(x.v)}</b><span class="pill" style="background:${mixA(c[1],16)};color:${c[1]}">${c[0]}</span></div>
  <div class="stb"><i style="width:${Math.min(100,x.w/ST_MAX*100).toFixed(1)}%;background:${c[1]}"></i><em style="left:${(x.lo/ST_MAX*100).toFixed(1)}%"></em><em style="left:${(ST_HI/ST_MAX*100).toFixed(1)}%"></em></div>${STV.mp>7&&x.v?`<div class="mut xs" style="margin-top:3px">около ${stN(x.w)} в неделю</div>`:''}</div>`};
 return head+`<div class="pqg" style="margin-top:10px">${T.join('')}</div>
 <div class="card" style="margin-top:12px" id="stMus"><h3>Подходы по мышцам</h3>${R.L.map(row).join('')}</div>
 <div class="mut xs" style="margin:10px 2px">Ориентир для роста: 10–20 подходов в неделю на крупную мышцу и от 6 на мелкую, он отмечен чёрточками. Упражнение даёт главной мышце целый подход, вспомогательной половину. Нажми на мышцу, чтобы увидеть упражнения для неё.</div>`}

/* топ упражнений за период; days=0 — за всё время */
function stTop(days){const from=days?dShift(today(),-(days-1)):'';const M={};S.hist.forEach(h=>{if(!h.date||(from&&h.date<from))return;(h.ex||[]).forEach(e=>{const E=EX(e.id);if(!E||!E.n)return;const dn=(e.sets||[]).filter(s=>s.done!==false);if(!dn.length)return;
  const x=M[e.id]||(M[e.id]={id:e.id,n:0,sets:0,ton:0,min:0,last:''});x.n++;if((e.kind||kindOf(E))==='cardio')x.min+=dn.reduce((a,s)=>a+(s.reps||0),0);else{x.sets+=dn.length;x.ton+=dn.reduce((a,s)=>a+(s.w||0)*repsMul(s,e.id),0)}if(h.date>x.last)x.last=h.date})});
 return Object.values(M).sort((a,b)=>b.n-a.n||b.sets-a.sets||b.ton-a.ton)}
/* чего ещё не делал, но можно с твоим инвентарём: сначала для мышц, которым за месяц досталось меньше */
function stNew(){const done=new Set();S.hist.forEach(h=>(h.ex||[]).forEach(e=>done.add(e.id)));const lv=S.profile.lv||2;const w={};stMus(30).L.forEach(x=>w[x.m]=x.w);
 const L=allEx().filter(e=>{try{return e.m&&e.m.length&&!done.has(e.id)&&planOk(e,lv)}catch(x){return false}});
 L.sort((a,b)=>(w[a.m[0]]||0)-(w[b.m[0]]||0)||a.lv-b.lv||a.n.localeCompare(b.n,'ru'));
 /* в коротком списке не больше двух на одну мышцу */
 const cnt={},short=L.filter(e=>(cnt[e.m[0]]=(cnt[e.m[0]]||0)+1)<=2).slice(0,6);return{L,short}}
function stTopHtml(){const L=stTop(STV.tp),N=stNew(),t=v=>v>=1000?num((v/1000).toFixed(1))+' т':Math.round(v)+' кг';
 const head=stSeg('sttp',STV.tp,[[30,'30 дней'],[90,'90 дней'],[0,'Всё время']]);
 const row=(x,i)=>{const E=EX(x.id);return`<div class="exr" data-ex="${E.id}" style="cursor:pointer"><b class="stnum">${i+1}</b><div class="th">${thumb(E)}</div><div class="sp"><h3>${esc(E.n)}</h3><div class="mut sm">${x.n} ${plur(x.n,'тренировка','тренировки','тренировок')}${x.sets?' · '+x.sets+' '+plur(x.sets,'подход','подхода','подходов'):''}${x.min?' · '+x.min+' мин':''}${x.ton?' · '+t(x.ton):''}</div></div></div>`};
 const nrow=e=>`<div class="exr" data-ex="${e.id}" style="cursor:pointer"><div class="th">${thumb(e)}</div><div class="sp"><h3>${esc(e.n)}</h3><div class="mut sm">${esc(MUS[e.m[0]].n)} · ${esc(LEVELS[e.lv]||'')}</div></div></div>`;
 const show=STV.all?N.L:N.short;
 return head+(L.length?`<div class="pqg" style="margin-top:10px">${anTile('⭐','Любимое','#f2a33c',`<span style="font-size:16px;line-height:1.2;display:block">${esc(EX(L[0].id).n)}</span>`,'',L[0].n+' '+plur(L[0].n,'раз','раза','раз'))}${anTile('🧩','Упражнений','#8b6cf0',String(L.length),'','разных за период')}</div>
 <div class="card" style="margin-top:12px" id="stTop"><h3>Топ упражнений</h3>${L.slice(0,10).map(row).join('')}</div>`
 :`<div class="emp"><span>🏋</span><b>За этот период тренировок нет</b></div>`)+
 (N.L.length?`<div class="card" style="margin-top:12px" id="stNew"><div class="row"><h3 class="sp">Ещё не пробовал</h3><span class="mut xs">${N.L.length} доступно</span></div><div class="mut xs" style="margin-top:2px">Подходят под твой инвентарь и уровень. Сначала для мышц, которым достаётся меньше.</div>${show.map(nrow).join('')}${N.L.length>N.short.length?`<button class="btn sec" id="stAll" style="margin-top:10px;width:100%">${STV.all?'Свернуть':'Показать все'}</button>`:''}</div>`:'')}
function stClick(e){let b;if((b=e.target.closest('[data-stmp]'))){STV.mp=+b.dataset.stmp;renderAna();return true}
 if((b=e.target.closest('[data-sttp]'))){STV.tp=+b.dataset.sttp;renderAna();return true}
 if(e.target.closest('#stAll')){STV.all=!STV.all;renderAna();return true}return false}
