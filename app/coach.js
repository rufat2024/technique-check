/* ===== 5.61: «Умная тренировка»: вес после перерыва, цель на каждый подход, разбор комплекса, мышцы после тренировки.
   Всё считается правилами на телефоне, без ИИ. План меняется только по кнопке. ===== */

/* ---------- 1. вес после перерыва ---------- */
const CO_GAP=[14,28];/* дней без этой мышцы: на шаг легче, на два шага легче */
/* сколько дней не работала главная мышца упражнения; null: упражнение ещё ни разу не делали */
function coGap(id){if(!lastFor(id))return null;const m=EX(id).m[0];let d='';S.hist.forEach(h=>{if(h.date>d&&(h.ex||[]).some(e=>e.id===id||EX(e.id).m[0]===m))d=h.date});
 return d?Math.max(0,Math.round((new Date(today()+'T12:00')-new Date(d+'T12:00'))/864e5)):null}
/* шаг веса, когда инвентарь не описан (зал): из комплекса, из справочника, иначе штанга 2,5 и остальное 1 кг */
const wtStep=(E,st)=>st>0?+st:E.stp||(E.eq.some(q=>q==='bb'||q==='ez'||q==='smith')?2.5:1);
/* вес на n шагов инвентаря ниже (в зале примерно на 10% за шаг, целыми шагами веса), но не ниже доли min от исходного; 0: подходящего веса нет */
function coLower(E,w,n,min,step){const o=invOptions(E);if(!o){const st=wtStep(E,step),v=+(w-Math.max(1,Math.round(w*.1*n/st))*st).toFixed(2);return v>0&&v>=w*min-.01?v:0}
 let r=w;for(let i=0;i<n;i++){const v=o.filter(x=>x<r-.01&&x>0&&x>=w*min-.01).pop();if(v==null)break;r=v}return r<w?r:0}
function coBackLevel(id){const g=coGap(id);if(g==null)return 0;if(g>=CO_GAP[1])return 2;if(g>=CO_GAP[0])return 1;/* после долгого перерыва возвращаемся за две тренировки */const l=lastFor(id);return l&&l.back===2?1:0}
function coBack(items){return items.map(i=>{const E=EX(i.ex),k=kindOf(E),o=Object.assign({},i),n=k==='cardio'?0:coBackLevel(i.ex);if(!n)return o;o.back=n;
 const w=k==='reps'&&i.w>0?coLower(E,i.w,n,n>1?.7:.8,i.step):0;if(w)o.w=w;else o.reps=Math.max(k==='time'?10:3,Math.round(i.reps*(n>1?.7:.8)));return o})}
function coBackAsk(L,ch){const g=Math.max(...L.filter(i=>i.back).map(i=>coGap(i.ex)||0)),long=g>=CO_GAP[0];
 return new Promise(res=>sheet(`<h2>${long?'👋 С возвращением!':'👋 Ещё чуть легче'}</h2><div class="mut sm" id="coBk">${long?`Перерыв ${g} ${plur(g,'день','дня','дней')}. Начни легче, чтобы мышцы и связки привыкли.`:'Это вторая тренировка после долгого перерыва, на следующей вернётся обычный вес.'} План не меняется:</div>
 <div class="list" style="margin-top:8px">${ch.slice(0,8).map(x=>`<div class="sm">${esc(x)}</div>`).join('')}${ch.length>8?`<div class="mut xs">и ещё ${ch.length-8}</div>`:''}</div>
 <button class="btn" id="coY" style="margin-top:12px">Начать легче</button><button class="btn sec" id="coN" style="margin-top:10px">Как в плане</button>`,el=>{el.querySelector('#coY').onclick=()=>{closeSheet();res(true)};el.querySelector('#coN').onclick=()=>{closeSheet();res(false)}}))}

/* ---------- 2. цель на каждый подход ---------- */
/* в прошлый раз часть подходов не дошла до плана при том же весе: цель на повтор больше прошлого, а не сразу весь план */
function coGoals(a){if(a.light)return;a.ex.forEach(e=>{if(e.kind!=='reps'||e.back)return;const l=lastFor(e.id);if(!l||l.full||l.soft||l.target!==e.target)return;/* в неделю программы повторов было меньше по плану, а не потому что не вышло */if(l.pg&&(l.pg.k==='s'||pgDone(l)))return;let n=0;
 e.sets.forEach((s,j)=>{const p=l.sets[j];if(!p||s.done||!(p.reps>0)||p.reps>=e.target||Math.abs((p.w||0)-(s.w||0))>.01)return;const r=Math.max(Math.ceil(e.target/2),Math.min(e.target,p.reps+1));if(r<s.reps){s.reps=r;n++}});
 if(n)e.why=`В прошлый раз не все подходы дошли до ${e.target}. Цель на сегодня: на повтор больше, чем тогда.`})}
/* после сделанного подхода: g0 и w0 цель этого подхода до записи. Меняются только ещё не сделанные подходы */
function coAdjust(e,j,g0,w0){if(S.settings.coAdj===false||e.noAdj||e.kind==='cardio')return;const s=e.sets[j],left=e.sets.filter((x,k)=>k>j&&!x.done);if(!left.length)return;const E=EX(e.id),r=s.reps,w=s.w||0,rp=s.rpe||0,miss=g0-r,u=e.kind==='time'?' с':' повт.';

 /* подход записан почти сразу (меньше четверти цели): это оговорка или случайное нажатие, план по нему не режем */if(r<g0*.25)return;
 /* вес оставшихся подходов человек вписал сам: вес не трогаем, меняем только повторы, чтобы подсказка совпадала со строкой */const man=left.some(x=>x.wm);
 const prev=e.sets.map(x=>({reps:x.reps,w:x.w})),wasLow=e.low;let nw=w,ng=left.map(x=>x.reps),t='';
 /* подходы бывают разными (план на дату: 12×20, 10×25, 4×30): каждый меняется от своих повторов, иначе самый тяжёлый получал повторы лёгкого */const to=f=>{ng=ng.map(f)};
 if(miss>=Math.max(2,g0*.2)||rp>=9&&miss>0||rp===10){t='Подход вышел тяжёлым';
  /* человек сам взял вес больше плана: вес не трогаем, снижаем повторы */
  const lw=!man&&e.kind==='reps'&&w>0&&w<=w0+.01?coLower(E,w,1,.75):0;if(lw){nw=lw;e.low=1}else to(g=>Math.max(1,Math.min(g,Math.round(miss>0?g*r/g0:g*.8))))}
 else if(rp===9){t='Было на пределе';to(g=>Math.max(1,Math.min(g-1,Math.round(g*.9))))}
 else if(rp&&rp<=4&&miss<=0&&e.kind==='reps'&&!e.up&&!e.back&&!S.active.light&&/* неделя программы сама задала вес легче или тяжелее */!(e.pb&&'isL'.includes(e.pb.k))){t='Пошло легко';e.up=1;const lim=invLimit(E).length;let up=0;
  if(w>0&&!lim&&!man){const nx=invNext(E,w,1),v=nx?(nx.max?0:nx.v):w+wtStep(E);if(v>w&&v<=w*1.15+.01)up=v}
  if(up)nw=up;else to(g=>Math.max(g,Math.min(30,g+Math.max(1,Math.round(g*.15)))))}
 if(!t||nw===w&&left.every((x,k)=>x.reps===ng[k]))return;
 left.forEach((x,k)=>{if(!x.wm)x.w=nw;x.reps=ng[k]});const one=ng.every(v=>v===ng[0]),nt=one?ng[0]:ng.slice(0,-1).join(', ')+' и '+ng[ng.length-1];e.adj={t:(t+'. Дальше '+(nw!==w?`${num(nw)} кг × ${nt}`:(one?'по ':'')+nt+u)+'.').replace('..','.'),prev,low:wasLow}}
function coUndo(i){const e=S.active&&S.active.ex[i];if(!e||!e.adj)return;e.sets.forEach((s,k)=>{const p=e.adj.prev[k];if(!s.done&&p){s.reps=p.reps;s.w=p.w}});if(!e.adj.low)delete e.low;delete e.adj;e.noAdj=1;save();renderWo();
 const b=$('rNextBox');if(b&&$('rest').classList.contains('on')&&b.innerHTML)b.innerHTML=restNextCard();toast('Вернул как было, это упражнение больше не меняю')}
function coLine(e){return e.sets.every(s=>s.done)?'':e.adj?e.adj.t:e.why&&!e.sets[0].done?e.why:e.back&&!e.sets[0].done?'После перерыва чуть легче обычного.':''}
{const f=window.startItems;window.startItems=async function(title,items,cxId){if(!(await woReady(items)))return;
 if(S.active)return after(await f.apply(this,arguments));
 let L=null;/* care уже облегчил после болезни или в лёгкую неделю: второй раз не снижаем */try{if(!window.T_NOASK&&!window.CO_SKIP){const B=coBack(items),ch=lightDesc(items,B);if(ch.length&&await coBackAsk(B,ch))L=B}}catch(x){}
 if(!L)return after(await f.apply(this,arguments));
 /* уже облегчили: про готовность второй раз не спрашиваем */
 window.CO_SKIP=1;let r;try{r=await f.call(this,title,L,cxId)}finally{window.CO_SKIP=0}
 if(S.active){S.active.ex.forEach((e,k)=>{if(L[k]&&L[k].back){e.back=L[k].back;e.target=items[k].reps}});save()}
 return after(r);
 function after(r){try{const a=S.active;if(a&&!a.goals&&!a.ex.some(e=>e.sets.some(s=>s.done))){a.goals=1;coGoals(a);save();if($('wo').classList.contains('on'))renderWo()}}catch(x){}return r}}}
{const f=window.woHero;window.woHero=function(a,nx){const h=f.apply(this,arguments);if(typeof SR==='object'&&SR)return h;
 const di=a.cur!=null&&a.ex[a.cur]?a.cur:nx?nx[0]:a.ex.length-1,e=a.ex[di],t=e&&coLine(e);if(!t)return h;
 return h.replace('<div class="wotb">',`<div class="tip" id="woGoal" style="display:flex;gap:8px;align-items:center"><span class="sp">🎯 ${esc(t)}</span>${e.adj?`<button class="lnk" data-coundo="${di}" style="flex:none">Как было</button>`:''}</div><div class="wotb">`)}}
{const f=window.restNextCard;window.restNextCard=function(){const h=f.apply(this,arguments),nx=S.active&&curSet(),e=nx&&S.active.ex[nx[0]];return h&&e&&e.adj?h.replace(/<\/div>$/,`<br><span class="xs" style="opacity:.8">🎯 ${esc(e.adj.t.split('. ')[0])}, поэтому так</span></div>`):h}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-coundo]');if(b){e.stopPropagation();coUndo(+b.dataset.coundo)}});

/* ---------- 3. разбор комплекса ---------- */
const CO_PRESS=['chest','shoulders'],CO_ROW=['lats','traps'],CO_LEGS=['quads','glutes','hams'];
const coStr=items=>items.filter(i=>kindOf(EX(i.ex))!=='cardio'&&EX(i.ex).t!=='stretch');
const coSets=(items,ms)=>coStr(items).filter(i=>ms.includes(EX(i.ex).m[0])).reduce((a,i)=>a+(i.sets||0),0);
/* замена на ту же мышцу под инвентарь, травмы и уровень */
function coSwap(items,k){const i=items[k],E=EX(i.ex),busy=items.map(x=>x.ex);const n=planCands(E.m[0],S.profile.lv||E.lv||3,1).find(e=>!busy.includes(e.id)&&kindOf(e)===kindOf(E));if(!n)return null;
 const it=newItem(n.id);it.sets=i.sets;it.reps=i.reps;it.rest=i.rest;return items.map((x,q)=>q===k?it:x)}
function coAdd(items,ms,need){const busy=items.map(x=>x.ex);for(const m of ms){const n=planCands(m,S.profile.lv||2,1).find(e=>!busy.includes(e.id)&&kindOf(e)==='reps');if(n){const it=newItem(n.id);if(need)it.sets=Math.max(3,Math.min(5,need));
 /* перед прессом и кардио, а не в самом конце */
 let p=items.length;while(p>0&&EX(items[p-1].ex).t!=='strength')p--;return items.slice(0,p).concat(it,items.slice(p))}}return null}
/* советы по списку упражнений: k ключ (его помнит «Оставить»), t текст, fix новый список или null */
function coFind(items,c){const F=[],eq=S.profile.equip,st=coStr(items);if(!st.length)return F;const nm=i=>'«'+EX(i.ex).n+'»';
 items.forEach((i,k)=>{const E=EX(i.ex);if(kindOf(E)==='cardio')return;const lim=invLimit(E),miss=E.eq.filter(q=>!eq.includes(q)&&q!=='none'),noM=!miss.length&&!machOk(E);
  const add=(key,t)=>{const fix=coSwap(items,k);F.push({k:key+':'+i.ex,t:t+(fix?'':'. Замены под твой инвентарь нет'),fix})};
  if(lim.length)add('lim',`${nm(i)}: осторожно, ты указал ${lim.join(', ').toLowerCase()}`);
  else if(miss.length)add('eq',`${nm(i)}: в инвентаре нет (${miss.map(q=>EQUIP[q].toLowerCase()).join(', ')})`);
  else if(noM)add('eq',`${nm(i)}: в твоём зале нет тренажёра «${MACH[E.mc]}»`);
  else if(S.profile.lv&&E.lv>S.profile.lv)add('lv',`${nm(i)}: сложнее твоего уровня`);
  else if(kindOf(E)==='reps'&&i.w>0){const o=(invOptions(E)||[]).filter(v=>v>0);if(o.length>1&&!o.some(v=>Math.abs(v-i.w)<.01)){const w=invSnap(E,i.w);F.push({k:'w:'+i.ex,t:`${nm(i)}: ${kg(i.w)} из инвентаря не собрать, ближе всего ${kg(w)}`,fix:items.map((x,q)=>q===k?Object.assign({},x,{w}):x)})}}});
 /* сначала маленькая мышца, потом упражнение, где она помогает: она уже устала */
 for(let k=0;k<items.length&&!F.some(x=>x.k.startsWith('ord:'));k++){const A=EX(items[k].ex);if(kindOf(A)==='cardio'||A.t==='stretch'||A.m.length>1||(A.m2||[]).length>1)continue;
  for(let q=items.length-1;q>k;q--){const B=EX(items[q].ex);if(B.t==='strength'&&B.m[0]!==A.m[0]&&(B.m2||[]).includes(A.m[0])){const L=items.slice(),x=L.splice(k,1)[0];L.splice(q,0,x);F.push({k:'ord:'+A.id,t:`${nm(items[k])} лучше после ${nm(items[q])}: иначе ${MUS[A.m[0]].n.toLowerCase()} устанет раньше времени`,fix:L});break}}}
 /* баланс: по всей неделе, если комплекс в расписании; иначе только для тренировки на всё тело */
 const inWk=c&&Object.values(S.week).includes(c.id),W=inWk?Object.values(S.week).filter(Boolean).flatMap(id=>id===c.id?items:((S.cx.find(x=>x.id===id)||{}).items||[])):items;
 const P=coSets(W,CO_PRESS),R=coSets(W,CO_ROW),G=coSets(W,CO_LEGS),wh=inWk?'на неделе':'здесь';
 if(inWk||G&&(P||R)){const pair=(a,b,na,nb,ms,key)=>{if(b>=5&&a<b/2){const fix=coAdd(items,ms,Math.ceil(b/2)-a);if(fix)F.push({k:key,t:a?`${na[0]} ${wh} меньше, чем ${nb}: ${a} против ${b} подходов`:`${wh[0].toUpperCase()+wh.slice(1)} нет ${na[1]}, только ${nb==='жимов'?'жимы':'тяги'}`,fix})}};
  pair(R,P,['Тяг','тяг для спины'],'жимов',['lats','traps'],'row');pair(P,R,['Жимов','жимов'],'тяг',['chest','shoulders'],'press')}
 if(inWk&&!G&&P+R>=6){const fix=coAdd(items,['quads','glutes','hams']);if(fix)F.push({k:'legs',t:'На неделе нет упражнений на ноги',fix})}
 const est=woxEst(items);if(est>75)F.push({k:'long',t:`Долго: ~${est} мин. Можно уложиться в час`,fix:shortItems(items,60).items});
 return F}
function coReview(c){const ok=c.okRv||[];return coFind(c.items,c).filter(f=>!ok.includes(f.k))}
/* все исправления по очереди: после каждого разбор считается заново */
function coFixAll(c){let L=c.items.map(i=>Object.assign({},i));const seen=new Set(c.okRv||[]);for(let n=0;n<20;n++){const f=coFind(L,c).find(x=>x.fix&&!seen.has(x.k));if(!f)break;seen.add(f.k);L=f.fix.map(i=>Object.assign({},i))}return L}
function coDiff(a,b){const A=a.map(i=>i.ex),B=b.map(i=>i.ex),out=[],N=id=>EX(id).n;const gone=a.filter(i=>!B.includes(i.ex)),add=b.filter(i=>!A.includes(i.ex));
 gone.forEach(g=>{const k=add.findIndex(x=>EX(x.ex).m[0]===EX(g.ex).m[0]);out.push(k>=0?['⇄',`${N(g.ex)} → ${N(add[k].ex)}, ${itemLine(add.splice(k,1)[0])}`]:['✕','Убрать: '+N(g.ex)])});
 add.forEach(x=>out.push(['＋',`${N(x.ex)}, ${itemLine(x)}`]));
 a.forEach(i=>{const o=b.find(x=>x.ex===i.ex);if(!o)return;if(o.w!==i.w)out.push(['⚖',`${N(i.ex)}: ${kg(i.w)} → ${kg(o.w)}`]);if(o.sets!==i.sets)out.push(['↓',`${N(i.ex)}: подходов ${i.sets} → ${o.sets}`]);if(o.reps!==i.reps)out.push(['↓',`${N(i.ex)}: ${i.reps} → ${o.reps}`])});
 const s1=A.filter(x=>B.includes(x)),s2=B.filter(x=>A.includes(x));if(s1.join()!==s2.join())out.push(['↕','Порядок: '+B.map(N).join(', ')]);return out}
let CO_U=null;/* прежний состав комплекса: «Вернуть», пока приложение открыто */
function coRevHtml(c){const st=coStr(c.items);if(!st.length)return'';const F=coReview(c),n=st.reduce((a,i)=>a+(i.sets||0),0);
 return`<div class="card" id="coRev"><div class="row"><h3 class="sp">Разбор</h3><span class="mut xs">~${woxEst(c.items)} мин · ${n} ${plur(n,'подход','подхода','подходов')}</span></div>
 ${F.length?F.map((f,k)=>`<div class="row" style="gap:8px;margin-top:8px;align-items:flex-start"><span>⚠️</span><span class="sp sm">${esc(f.t)}</span><button class="lnk" data-cook="${k}" style="flex:none;font-size:13px">Оставить</button></div>`).join(''):'<div class="sm" style="margin-top:6px">✅ Всё в порядке: инвентарь, порядок и баланс подходят.</div>'}
 ${F.some(f=>f.fix)?'<button class="btn" id="coFix" style="margin-top:12px">Исправить</button>':''}${CO_U&&CO_U.id===c.id?'<button class="btn sec s" id="coBackB" style="margin-top:10px">↩ Вернуть как было</button>':''}</div>`}
function coFixSheet(c){const L=coFixAll(c),D=coDiff(c.items,L);if(!D.length){toast('Менять нечего');return}
 sheet(`<h2>Что поменяю</h2><div class="list" id="coD" style="margin-top:8px">${D.map(([i,t])=>`<div class="row sm" style="gap:10px;align-items:flex-start"><b style="width:18px;text-align:center">${i}</b><span class="sp">${esc(t)}</span></div>`).join('')}</div>
 <div class="mut xs" style="margin-top:8px">Было ~${woxEst(c.items)} мин, станет ~${woxEst(L)} мин. Потом можно вернуть.</div>
 <button class="btn" id="coDo" style="margin-top:12px">Применить</button><button class="btn sec" data-close style="margin-top:10px">Отмена</button>`,el=>{el.querySelector('#coDo').onclick=()=>{CO_U={id:c.id,items:c.items.slice()};c.items.splice(0,c.items.length,...L);save();closeSheet();renderCxe();toast('Комплекс исправлен')}})}

/* ---------- 4. мышцы после тренировки ---------- */
/* будущая тренировка на миг добавляется в историю, и считается тем же расчётом, что и «Восстановление» */
function coForecast(items){const L=items.filter(i=>i.sets||kindOf(EX(i.ex))==='cardio');const a=recovery();const h={ts:Date.now(),date:today(),ex:L.map(i=>({id:i.ex,sets:[...Array(kindOf(EX(i.ex))==='cardio'?1:i.sets)].map(()=>({reps:i.reps,w:i.w}))}))};
 S.hist.push(h);let b,eta;try{b=recovery();eta=recEta()}finally{S.hist.splice(S.hist.indexOf(h),1)}
 return Object.keys(MUS).filter(m=>b[m]<a[m]).map(m=>({m,a:a[m],b:b[m],h:eta[m]})).sort((x,y)=>(y.a-y.b)-(x.a-x.b))}
function coFcHtml(c){const F=coForecast(c.items);if(!F.length)return'';const top=F.slice(0,6),tired=F.filter(x=>x.a<60&&x.a-x.b>=8),mx=F.filter(x=>x.h).sort((x,y)=>y.h-x.h)[0];
 return`<div id="coFc" style="margin-top:12px"><div class="row"><h3 class="sp">Мышцы после</h3>${mx?`<span class="mut xs">все ${etaTxt(mx.h).replace('свежая','свежие')}</span>`:''}</div>
 <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:8px">${top.map(x=>`<button class="wot" data-msh="${x.m}" style="--c:${recColor(x.b)};min-width:0"><span class="mut xs" style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${MUS[x.m].n}</span><b>${x.b}%</b><span class="mut xs" style="display:block">сейчас ${x.a}%</span></button>`).join('')}</div>
 ${tired.length?`<div class="tip" style="margin-top:8px">Ещё не отдохнули: ${tired.slice(0,3).map(x=>`${MUS[x.m].n.toLowerCase()} ${x.a}%`).join(', ')}. Лучше позже или полегче.</div>`:''}</div>`}

{const f=window.renderCxe;window.renderCxe=function(){const r=f.apply(this,arguments);try{const c=cxEdit,b=$('cxeAdd');if(c&&b&&c.items.length){const fc=coFcHtml(c);b.insertAdjacentHTML('afterend',coRevHtml(c)+(fc?`<div class="card">${fc.replace('margin-top:12px','')}</div>`:''));
  const x=$('coRev');if(x)x.addEventListener('click',e=>{const o=e.target.closest('[data-cook]');if(o){const fd=coReview(c)[+o.dataset.cook];if(fd){c.okRv=(c.okRv||[]).concat(fd.k);save();renderCxe()}}
   else if(e.target.closest('#coFix'))coFixSheet(c);else if(e.target.closest('#coBackB')){c.items.splice(0,c.items.length,...CO_U.items);CO_U=null;save();renderCxe();toast('Вернул как было')}})}}catch(e){if(typeof dbgLog==='function')try{dbgLog('err','Разбор: '+e.message)}catch(x){}}return r}}
{const f=window.cxView;window.cxView=function(id){const r=f.apply(this,arguments);try{const c=S.cx.find(x=>x.id===id),l=document.querySelector('#sheetIn #cvList');if(c&&l&&c.items.length){const n=coReview(c).length;l.insertAdjacentHTML('afterend',coFcHtml(c)+(n?`<button class="btn sec s" id="cvRev" style="margin-top:10px">⚠️ Разбор: ${n} ${plur(n,'совет','совета','советов')}</button>`:''));
  const b=document.querySelector('#sheetIn #cvRev');if(b)b.onclick=()=>{closeSheet();setTimeout(()=>{editCx(id);const x=$('coRev');if(x)x.scrollIntoView({block:'center'})},150)}}}catch(e){}return r}}
