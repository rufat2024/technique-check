/* ===== 5.28: «Мало времени» (тренировка под 15/20/30 мин), подсказка на следующий раз, итоги месяца и года ===== */

/* ---------- «Мало времени»: сжать тренировку на этот раз, план не меняется ---------- */
/* оценка как на Главной: подход = отдых + 40 с, минута на смену упражнения, 5 минут разминки */
function woxEst(items){const s=items.reduce((a,i)=>a+(kindOf(EX(i.ex))==='cardio'?(i.reps||0)*60:(i.sets||0)*((i.rest||0)+40)+60),0);return Math.round(s/60)+(items.length?5:0)}
/* главное упражнение (первое силовое) остаётся; сначала меньше подходов у остальных (до 2), потом у главного (до 3),
   потом остальные убираются с конца, в конце главное до 2 подходов. Отдых не ужимается. Не помещается: возвращается минимум и over=true */
function shortItems(items,m){const L=items.map(i=>Object.assign({},i));const fits=()=>woxEst(L)<=m;const isC=i=>kindOf(EX(i.ex))==='cardio';
 let mi=L.findIndex(i=>!isC(i));if(mi<0)mi=0;const main=L[mi];
 for(let g=0;g<300&&!fits();g++){let did=false;for(let k=L.length-1;k>=0;k--){const i=L[k];if(i===main)continue;if(isC(i)?i.reps>10:i.sets>2){if(isC(i))i.reps=Math.max(10,i.reps-5);else i.sets--;did=true;break}}if(!did)break}
 /* главное до 3 подходов раньше, чем убирать упражнения: две части по 2–3 подхода полезнее одной */
 if(main&&!isC(main))while(!fits()&&main.sets>3)main.sets--;
 for(let k=L.length-1;k>=0&&!fits();k--)if(L[k]!==main)L.splice(k,1);
 if(main)while(!fits()&&(isC(main)?main.reps>5:main.sets>2)){if(isC(main))main.reps=Math.max(5,Math.min(main.reps-5,m-5));else main.sets--}
 return{items:L,est:woxEst(L),over:!fits()}}
function woxDesc(a,b){const ch=[];a.forEach(i=>{const E=EX(i.ex),o=b.find(x=>x.ex===i.ex);if(!o)ch.push(`${E.n}: в этот раз без него`);
 else if(kindOf(E)==='cardio'){if(o.reps!==i.reps)ch.push(`${E.n}: ${i.reps} → ${o.reps} мин`)}else if(o.sets!==i.sets)ch.push(`${E.n}: подходов ${i.sets} → ${o.sets}`)});return ch}
function shortSheet(c){if(S.active){toast('Сначала закончи текущую тренировку');return}/* 6.31: ужимаем числа недели программы, если она идёт */const V=typeof pgFor==='function'?pgFor(c):null,IT=V?V.items:c.items,from=woxEst(IT);const opts=[15,20,30].filter(x=>x<from);
 if(!opts.length){toast(`Тренировка и так короткая, примерно ${from} мин`);return}let m=opts.includes(20)?20:opts[opts.length-1];
 const draw=()=>{const r=shortItems(IT,m),ch=woxDesc(IT,r.items);const mn=r.items[0]?EX(r.items[0].ex).n:'';
  sheet(`<h2>⏱ Сколько есть времени?</h2><div class="mut sm">Только на этот раз. Комплекс и план не меняются, отдых между подходами тоже.</div>
  <div class="row wrapf" style="gap:6px;margin-top:10px">${opts.map(x=>`<button class="chip ${x===m?'on':''}" data-shm="${x}">${x} мин</button>`).join('')}</div>
  <div class="tip" id="shSum" style="margin-top:10px">Было ~${from} мин, станет ~${r.est} мин.${r.over?` Быстрее не выйдет: это минимум, главное упражнение «${esc(mn)}» остаётся.`:''}</div>
  <div class="list" style="margin-top:8px">${ch.map(x=>`<div class="sm">${esc(x)}</div>`).join('')||'<div class="mut sm">Менять ничего не нужно.</div>'}</div>
  <button class="btn" id="shGo" style="margin-top:12px">▶ Начать, ~${r.est} мин</button><button class="btn sec" data-close style="margin-top:10px">Отмена</button>`,el=>{
   el.querySelectorAll('[data-shm]').forEach(b=>b.onclick=()=>{m=+b.dataset.shm;draw()});
   el.querySelector('#shGo').onclick=async()=>{closeSheet();await startItems(c.name,r.items,c.id);
    /* цель упражнения остаётся плановой: короткая тренировка не повод менять веса */
    if(S.active){S.active.short={from,to:r.est};S.active.ex.forEach(e=>{const o=IT.find(i=>i.ex===e.id);if(o&&e.kind!=='cardio'){e.target=o.reps;/* подходов меньше, чем в плане: «всё чисто» по такому упражнению не засчитываем */if(e.sets.length<(e.pb?e.pb.s:o.sets))e.cut=1}});save()}}})};
 draw()}
{const f=window.renderHome;if(typeof f==='function')window.renderHome=function(){const r=f.apply(this,arguments);
 try{document.querySelectorAll('#v-home [data-act="start"][data-cx]').forEach(b=>{const nx=b.nextElementSibling;if(nx&&nx.dataset&&nx.dataset.short!=null)return;/* повтор уже сделанного: без «Мало времени», только через подтверждение */if(b.dataset.again!=null)return;const c=S.cx.find(x=>x.id===b.dataset.cx);if(!c||woxEst(c.items)<=15)return;
  b.insertAdjacentHTML('afterend',`<button class="btn sec s" data-short="${c.id}" style="margin-top:8px">⏱ Мало времени?</button>`)})}catch(e){}return r}}

/* ---------- подсказка на следующий раз: хранится в заметках под ключом next:<id>, синхронизируется как заметки ---------- */
const nxKey=id=>'next:'+id;
function nxGet(id){return(S.notes&&S.notes[nxKey(id)])||''}
function nxSet(id,t){S.notes=S.notes||{};t=String(t||'').replace(/\s+/g,' ').trim().slice(0,140);if(t)S.notes[nxKey(id)]=t;else delete S.notes[nxKey(id)];save()}
/* в тренировке: перед первым подходом упражнения, рядом с прошлыми результатами */
{const f=window.woHero;if(typeof f==='function')window.woHero=function(a,nx){let h=f.apply(this,arguments);
 try{if(typeof SR==='object'&&SR)return h;const di=a.cur!=null&&a.ex[a.cur]?a.cur:nx?nx[0]:a.ex.length-1;const e=a.ex[di];const t=e&&!e.sets.some(s=>s.done)&&nxGet(e.id);
  if(t)h=h.replace('<div class="mut xs" id="woHrL"',`<div class="tip" id="woNext" style="margin-top:6px;display:flex;gap:8px;align-items:center"><span class="sp">📌 С прошлого раза: ${esc(t)}</span><button class="ib" data-nxdel="${e.id}" aria-label="убрать подсказку">✕</button></div><div class="mut xs" id="woHrL"`)}catch(x){}return h}}
/* в итогах: по строке на каждое силовое упражнение */
function nxRow(id){const t=nxGet(id);return`<div class="row" data-nxr="${id}" style="margin-top:8px;gap:8px"><span class="sp" style="text-align:left"><b class="sm">${esc(EX(id).n)}</b><div class="mut xs">${t?'📌 '+esc(t):'без подсказки'}</div></span><button class="pill" data-nxed="${id}" aria-label="подсказка">${t?'✎':'＋'}</button></div>`}
function nxBlock(rec){const box=document.querySelector('#sheetIn .wfin');if(!box||box.querySelector('#nxCard'))return;const ids=[...new Set((rec.ex||[]).filter(e=>e.kind!=='cardio'&&kindOf(EX(e.id))!=='cardio').map(e=>e.id))];if(!ids.length)return;
 const last=box.lastElementChild;last.insertAdjacentHTML('beforebegin',`<div class="card" id="nxCard" style="text-align:left;margin-top:12px"><h3>📌 На следующий раз</h3><div class="mut xs">Короткая подсказка себе, например «скамья на делении 3». Появится перед первым подходом этого упражнения.</div>${ids.map(nxRow).join('')}</div>`);
 const card=box.querySelector('#nxCard');const ok=R=>{const id=R.dataset.nxr,v=R.querySelector('input').value,row=()=>{const q=card.querySelector('[data-nxr="'+id+'"]');if(q)q.outerHTML=nxRow(id)};if(!v.trim()&&nxGet(id)){delUndo('Подсказка убрана','n:'+nxKey(id),()=>{nxSet(id,'');row()},row);return}nxSet(id,v);row();if(v.trim())toast('Подсказка сохранена')};
 card.addEventListener('click',e=>{const b=e.target.closest('[data-nxed]');if(b){const R=b.closest('[data-nxr]');R.innerHTML=`<input maxlength="140" value="${esc(nxGet(R.dataset.nxr))}" placeholder="${esc(EX(R.dataset.nxr).n)}: подсказка" style="flex:1;margin:0"><button class="pill acc" data-nxok>OK</button>`;R.querySelector('input').focus();return}
  const o=e.target.closest('[data-nxok]');if(o)ok(o.closest('[data-nxr]'))});
 card.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('[data-nxr] input')){e.preventDefault();ok(e.target.closest('[data-nxr]'))}})}
{const f=window.woFinal;if(typeof f==='function')window.woFinal=function(rec){const r=f.apply(this,arguments);try{nxBlock(rec)}catch(e){}return r}}

/* ---------- итоги месяца и года: считаются на телефоне по истории, картинка без имени, веса, пульса и фото ---------- */
const RT_MON=['янв','фев','мар','апр','май','июн','июл','авг','сен','окт','ноя','дек'],RT_MONF=['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
function rtPeriods(){const t=today(),y=+t.slice(0,4),mo=+t.slice(5,7);const pm=mo===1?[y-1,12]:[y,mo-1];const p2=n=>String(n).padStart(2,'0');const end=(yy,mm)=>ds(new Date(yy,mm,0,12));
 return[{k:'m',t:'Этот месяц',name:RT_MONF[mo-1]+' '+y,from:`${y}-${p2(mo)}-01`,to:end(y,mo),mode:'m'},{k:'pm',t:'Прошлый месяц',name:RT_MONF[pm[1]-1]+' '+pm[0],from:`${pm[0]}-${p2(pm[1])}-01`,to:end(pm[0],pm[1]),mode:'m'},
  {k:'y',t:'Этот год',name:String(y),from:`${y}-01-01`,to:`${y}-12-31`,mode:'y'},{k:'py',t:'Прошлый год',name:String(y-1),from:`${y-1}-01-01`,to:`${y-1}-12-31`,mode:'y'}]}
function retro(p){const H=S.hist.filter(h=>h&&h.date>=p.from&&h.date<=p.to&&!h.part&&!woFrag(h)),/* «Записи» идут в тоннаж, но не в число тренировок */T=H.filter(h=>!h.log);const days=new Set(T.map(h=>h.date));let min=0,vol=0,sets=0,kc=0;
 H.forEach(h=>{min+=(h.dur||0)/60;const V=recVol(h);vol+=V.v;sets+=V.n;kc+=histKcal(h)||0});
 const weeks=new Set(T.map(h=>weekStart(h.date))).size;
 let bars;if(p.mode==='y'){bars=RT_MON.map((l,i)=>({l,v:T.filter(h=>+h.date.slice(5,7)===i+1).length}))}
 else{const W=[];for(let d=weekStart(p.from);d<=p.to;){W.push(d);const x=new Date(d+'T12:00');x.setDate(x.getDate()+7);d=ds(x)}bars=W.map(w=>({l:dshort(w<p.from?p.from:w),v:T.filter(h=>weekStart(h.date)===w).length}))}
 const cnt={};H.forEach(h=>new Set((h.ex||[]).map(e=>e.id)).forEach(id=>cnt[id]=(cnt[id]||0)+1));const fav=Object.entries(cnt).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([id,n])=>({id,n}));
 /* прогресс одного и того же упражнения (тот же id): лучший вес в первой и последней тренировке периода */
 const wb={};H.forEach(h=>(h.ex||[]).forEach(e=>{if(e.kind==='cardio'||e.kind==='time')return;const w=Math.max(0,...e.sets.filter(s=>s.done!==false).map(s=>s.w||0));if(w>0)(wb[e.id]=wb[e.id]||[]).push(w)}));
 let prog=null;Object.entries(wb).filter(([,a])=>a.length>=2).sort((a,b)=>b[1].length-a[1].length).slice(0,1).forEach(([id,a])=>prog={id,a:a[0],b:a[a.length-1]});
 return{n:T.length,days:days.size,min:Math.round(min),vol:Math.round(vol),sets,kc:Math.round(kc),weeks,bars,fav,prog}}
function rtHtml(p,R){if(!R.n&&!R.sets)return`<div class="mut" style="padding:16px 0;text-align:center">За ${p.mode==='y'?'этот год':'этот месяц'} тренировок нет.</div>`;
 const tile=(e,v,s,c)=>`<div class="wot" style="--c:${c}"><span class="mut xs">${e} ${s}</span><b>${v}</b></div>`;const mx=Math.max(1,...R.bars.map(b=>b.v));
 return`<div class="wotr" style="margin-top:10px">${tile('🏋',R.n,plur(R.n,'тренировка','тренировки','тренировок'),'#5b6cf0')}${tile('⏱',R.min>=120?Math.round(R.min/60)+' ч':R.min+' мин','всего','#3a9be8')}${tile('📅',R.weeks,plur(R.weeks,'неделя','недели','недель')+' с занятиями','#35c26b')}</div>
 ${R.vol?`<div class="wotr">${tile('🏋',R.vol>=1000?num((R.vol/1000).toFixed(1))+' т':R.vol+' кг','поднято','#8b6cf0')}${tile('🔥',R.kc?R.kc.toLocaleString('ru-RU'):'—','ккал','#f5683c')}${tile('✓',R.sets,'подходов','#f2a33c')}</div>`:''}
 <div class="card" style="text-align:left"><h3>Регулярность</h3><div style="display:flex;gap:4px;align-items:flex-end;height:90px;margin-top:8px">${R.bars.map(b=>`<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%"><span class="xs">${b.v||''}</span><i style="display:block;width:100%;border-radius:6px;height:${b.v?Math.max(8,b.v/mx*70):3}px;background:${b.v?'#5b6cf0':'rgba(128,128,128,.25)'}"></i></div>`).join('')}</div>
 <div style="display:flex;gap:4px;margin-top:4px">${R.bars.map(b=>`<span class="mut" style="flex:1;text-align:center;font-size:${R.bars.length>8?9:11}px">${b.l}</span>`).join('')}</div></div>
 ${R.fav.length?`<div class="card" style="text-align:left"><h3>Любимые упражнения</h3>${R.fav.map((f,i)=>`<div class="row" style="margin-top:6px"><span class="sp">${['🥇','🥈','🥉'][i]} ${esc(EX(f.id).n)}</span><b>${f.n} ${plur(f.n,'раз','раза','раз')}</b></div>`).join('')}</div>`:''}
 ${R.prog?`<div class="tip">📈 ${esc(EX(R.prog.id).n)}: ${num(R.prog.a)} → ${num(R.prog.b)} кг${R.prog.b>R.prog.a?', прибавка '+num(+(R.prog.b-R.prog.a).toFixed(1))+' кг':R.prog.b===R.prog.a?', вес держится':''}</div>`:''}`}
/* картинка 1080×1350: только числа тренировок, без имени, веса тела, пульса, фото и заметок */
function rtCanvas(p,R){const c=document.createElement('canvas');c.width=1080;c.height=1350;const g=c.getContext('2d');
 const gr=g.createLinearGradient(0,0,1080,1350);gr.addColorStop(0,'#1f2340');gr.addColorStop(1,'#3b2f6b');g.fillStyle=gr;g.fillRect(0,0,1080,1350);
 const T=(t,x,y,sz,col,w,al)=>{g.font=`${w||600} ${sz}px system-ui,-apple-system,Roboto,sans-serif`;g.fillStyle=col||'#fff';g.textAlign=al||'left';g.fillText(t,x,y)};
 T('NookFit',80,120,40,'#c8f04a',800);T('Итоги · '+p.name,80,200,64,'#fff',800);
 const big=[[R.n,plur(R.n,'тренировка','тренировки','тренировок'),'#8fa2ff'],[R.min>=120?Math.round(R.min/60)+' ч':R.min+' мин','в тренировках','#7cc4ff'],[R.weeks,plur(R.weeks,'неделя','недели','недель')+' с занятиями','#7be39a'],[R.vol>=1000?num((R.vol/1000).toFixed(1))+' т':R.vol+' кг','поднято','#c9a7ff']];
 big.forEach((b,i)=>{const x=80+(i%2)*470,y=330+Math.floor(i/2)*200;T(String(b[0]),x,y,96,b[2],800);T(b[1],x,y+50,34,'rgba(255,255,255,.75)',500)});
 T('Регулярность',80,760,40,'#fff',700);const bw=920/R.bars.length,mx=Math.max(1,...R.bars.map(b=>b.v));
 R.bars.forEach((b,i)=>{const h=b.v?Math.max(12,b.v/mx*220):6;g.fillStyle=b.v?'#8fa2ff':'rgba(255,255,255,.18)';const x=80+i*bw+bw*.15,w=bw*.7;g.beginPath();g.roundRect?g.roundRect(x,1020-h,w,h,10):g.rect(x,1020-h,w,h);g.fill();T(b.l,x+w/2,1060,R.bars.length>8?22:26,'rgba(255,255,255,.7)',500,'center')});
 if(R.fav.length){T('Любимое',80,1150,40,'#fff',700);R.fav.forEach((f,i)=>T(`${i+1}. ${EX(f.id).n}`,80,1205+i*48,34,'rgba(255,255,255,.85)',500))}
 return c}
function retroSheet(k){const P=rtPeriods();let p=P.find(x=>x.k===k)||P[2];const R=retro(p);
 sheet(`<h2>📅 Итоги</h2><div class="row wrapf" style="gap:6px;margin-top:8px">${P.map(x=>`<button class="chip ${x.k===p.k?'on':''}" data-rtk="${x.k}">${x.t}</button>`).join('')}</div>
 <div class="mut sm" style="margin-top:8px">${p.name}</div><div id="rtBody">${rtHtml(p,R)}</div>
 ${R.n?`<button class="btn" id="rtImg" style="margin-top:12px">🖼 Картинка</button>`:''}<button class="btn sec" data-close style="margin-top:10px">Закрыть</button>`,el=>{
  el.querySelectorAll('[data-rtk]').forEach(b=>b.onclick=()=>retroSheet(b.dataset.rtk));
  const ib=el.querySelector('#rtImg');if(ib)ib.onclick=()=>{let url='';try{url=rtCanvas(p,R).toDataURL('image/png')}catch(e){toast('Не получилось нарисовать картинку');return}
   sheet(`<h2>Картинка итогов</h2><div class="mut sm">Без имени, веса тела, пульса, фото и заметок.</div><img id="rtPrev" src="${url}" alt="итоги" style="width:100%;border-radius:16px;margin-top:10px"><button class="btn" id="rtSave" style="margin-top:12px">⬇ Сохранить</button><button class="btn sec" id="rtBack" style="margin-top:10px">Назад</button>`,e2=>{
    e2.querySelector('#rtBack').onclick=()=>retroSheet(p.k);
    e2.querySelector('#rtSave').onclick=()=>{const a=document.createElement('a');a.href=url;a.download='nookfit-itogi-'+p.name.replace(/\s+/g,'-')+'.png';document.body.appendChild(a);a.click();a.remove();toast('Картинка сохранена в «Загрузки»')}})}})}
/* вход: кнопка в «Завершённых тренировках» */
{const f=window.renderMe;if(typeof f==='function')window.renderMe=function(){const r=f.apply(this,arguments);try{const b=document.getElementById('doneBox'),h=b&&b.querySelector('h2');if(h&&S.hist.length&&!b.querySelector('#rtOpen'))h.insertAdjacentHTML('afterend',`<button class="btn sec s" id="rtOpen" style="margin:0 0 10px">📅 Итоги месяца и года</button>`)}catch(e){}return r}}

/* общие обработчики */
document.addEventListener('click',e=>{const t=e.target;if(!t.closest)return;
 const s=t.closest('[data-short]');if(s){e.stopPropagation();const c=S.cx.find(x=>x.id===s.dataset.short);if(c)shortSheet(c);return}
 const d=t.closest('[data-nxdel]');if(d){e.stopPropagation();const id=d.dataset.nxdel,re=()=>{if(typeof renderWo==='function')renderWo()};delUndo('Подсказка убрана','n:'+nxKey(id),()=>{nxSet(id,'');re()},re);return}
 if(t.closest('#rtOpen')){e.stopPropagation();retroSheet('y')}},true);
