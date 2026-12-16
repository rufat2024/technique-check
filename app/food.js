/* ===== Питание: простой дневник вручную (калории, белок, вода). Без платного ИИ. ===== */
function foodState(){const f=S.food=S.food||{};f.days=f.days||{};f.goals=f.goals||{};f.fav=f.fav||[];return f}
function foodDay(d){const f=foodState();d=d||today();return f.days[d]||(f.days[d]={items:[],water:0})}
function foodSum(d){const f=foodState();const x=f.days[d||today()];if(!x)return{kcal:0,p:0,water:0,n:0};return{kcal:Math.round(x.items.reduce((s,i)=>s+(+i.kcal||0),0)),p:Math.round(x.items.reduce((s,i)=>s+(+i.p||0),0)),water:x.water||0,n:x.items.length}}
/* цели по умолчанию считаются из профиля; свои значения задаются в «Целях» */
function foodAuto(){const p=S.profile,w=curWeight()||80;const f=lastM('fat');const c=f!=null&&typeof bodyComp==='function'?bodyComp(w,f,p):null;
 const bmr=c?c.bmr:Math.round(10*w+6.25*(p.height||175)-5*(p.age||35)+(p.sex==='f'?-161:5));const base=bmr*1.4;
 const kcal=p.goal==='lose'?Math.max(bmr,base-450):p.goal==='muscle'?base+250:base;const tw=S.settings.goalWeight&&p.goal==='lose'?Math.max(S.settings.goalWeight,w*.85):w;
 return{kcal:Math.round(kcal/50)*50,p:Math.round(tw*(p.goal==='keep'?1.2:1.6)/5)*5,water:Math.round(w*30/100)*100}}
function foodGoals(){const a=foodAuto(),g=foodState().goals;return{kcal:g.kcal||a.kcal,p:g.p||a.p,water:g.water||a.water,auto:a}}
function foodLine(){const s=foodSum(),g=foodGoals();return s.n||s.water?`${s.kcal} из ${g.kcal} ккал · белок ${s.p} из ${g.p} г · вода ${num((s.water/1000).toFixed(1))} л`:'записать еду и воду'}
let FD=null;
function openFood(d){FD=d||today();show('eat')}
function foodBar(n,v,g,unit,col,over){const pc=Math.min(100,g?v/g*100:0);return`<div style="margin:12px 0"><div class="row"><span class="tpi" style="width:34px;height:34px;border-radius:17px;background:${col==='var(--acc)'?'#f5683c':col==='var(--acc2)'?'#ec6ead':col};color:#fff;margin-right:8px">${n.split(' ')[0]}</span><span class="sp">${n.split(' ').slice(1).join(' ')}</span><b>${v.toLocaleString('ru-RU')}</b><span class="mut sm">из ${g.toLocaleString('ru-RU')} ${unit}</span></div><div class="bar" style="height:12px;border-radius:6px;margin-top:6px"><i style="width:${pc}%;background:${over&&v>g*1.08?'var(--warn)':col==='var(--acc)'?'#f5683c':col==='var(--acc2)'?'#ec6ead':col}"></i></div></div>`}
function renderFood(){if(!FD)FD=today();const f=foodState(),s=foodSum(FD),g=foodGoals(),x=f.days[FD]||{items:[],water:0};const isT=FD===today();const burn=dayBurn(FD);const left=g.kcal-s.kcal;
 const wk=[];for(let i=6;i>=0;i--){const d=ds(new Date(Date.now()-i*864e5));wk.push({d,v:foodSum(d).kcal})}const mx=Math.max(g.kcal,...wk.map(q=>q.v))||1;
 $('food').innerHTML=`<div class="row" style="margin-top:6px"><h1 class="sp">Питание</h1><button class="pill acc" id="fdGoals">Цели</button></div><div>
 <div class="row" style="justify-content:center;gap:14px"><button class="ib" id="fdPrev" style="background:var(--card)">‹</button><b style="min-width:150px;text-align:center">${isT?'Сегодня':DAYN[dow(FD)]+', '+dshort(FD)}</b><button class="ib" id="fdNext" style="background:var(--card);${isT?'opacity:.3':''}">›</button></div>
 <div class="card sgc" style="--c:#f2a33c" data-blk="goal" data-bn="Калории, белок, вода">${foodBar('🔥 Калории',s.kcal,g.kcal,'ккал','var(--acc)',true)}${foodBar('🥩 Белок',s.p,g.p,'г','var(--acc2)')}${foodBar('💧 Вода',s.water,g.water,'мл','#38bdf8')}
  <div class="tip ${left>=0?'up':''}" style="margin-top:4px">${s.n?(left>=0?`До цели осталось ${left} ккал.`:`Перебор на ${-left} ккал.`)+` Расход за день ${burn.total.toLocaleString('ru-RU')} ккал, баланс ${s.kcal-burn.total>0?'+':''}${s.kcal-burn.total}.`:'Записывай всё, что ешь: достаточно названия и калорий с упаковки.'}</div></div>
 <div data-blk="add" data-bn="Кнопки записи"><div class="grid2"><button class="btn" id="fdAdd">+ Еда</button><button class="btn sec" id="fdW">💧 +250 мл</button></div>
 <div class="row" style="gap:8px;margin-top:10px"><button class="btn sec s sp" data-fw="500">+500 мл</button><button class="btn sec s sp" data-fw="-250">−250 мл</button></div></div>
 ${f.fav.length?`<div class="card" data-blk="fav" data-bn="Часто ем"><h3>Часто ем</h3><div class="row wrapf" style="gap:8px;margin-top:8px">${f.fav.slice(0,10).map((q,i)=>`<button class="chip" data-ffav="${i}">${esc(q.n)} · ${q.kcal}</button>`).join('')}</div></div>`:''}
 <div class="card" data-blk="eaten" data-bn="Съедено"><h3>Съедено</h3>${x.items.length?`<div class="list">${x.items.map((i,k)=>`<div class="row" data-fi="${k}" style="cursor:pointer"><div class="sp"><b>${esc(i.n||'Еда')}</b><div class="mut xs">${i.t||''}${i.p?' · белок '+i.p+' г':''}</div></div><b>${i.kcal||0}</b><span class="mut xs">ккал</span></div>`).join('')}</div>`:'<div class="emp"><span>🍽</span><b>Пока пусто.</b><div class="mut sm">Добавь первый приём пищи</div></div>'}</div>
 <div class="card" data-blk="wk" data-bn="Неделя"><h3>Неделя</h3><div class="stp">${wk.map(q=>`<div><i style="height:${Math.max(3,q.v/mx*100)}%;${q.v>g.kcal*1.08?'background:var(--warn)':q.v?'':'opacity:.25'}"></i><span>${DAYN[dow(q.d)]}</span></div>`).join('')}</div><div class="mut xs">Цель ${g.kcal} ккал в день. Оранжевым отмечены дни с перебором.</div></div></div>`;
 const E=$('food');E.querySelector('#fdGoals').onclick=foodGoalsSheet;E.querySelector('#fdAdd').onclick=()=>foodEdit(-1);
 E.querySelector('#fdPrev').onclick=()=>{FD=ds(new Date(new Date(FD+'T12:00').getTime()-864e5));renderFood()};E.querySelector('#fdNext').onclick=()=>{if(isT)return;FD=ds(new Date(new Date(FD+'T12:00').getTime()+864e5));renderFood()};
 E.querySelector('#fdW').onclick=()=>foodWater(250)}
function foodWater(ml){const x=foodDay(FD);x.water=Math.max(0,(x.water||0)+ml);save();renderFood()}
function foodFav(it){const f=foodState();const i=f.fav.findIndex(q=>q.n.toLowerCase()===it.n.toLowerCase());const c=i>=0?f.fav.splice(i,1)[0].c||1:0;f.fav.unshift({n:it.n,kcal:it.kcal,p:it.p||0,c:c+1});f.fav.sort((a,b)=>(b.c||1)-(a.c||1));f.fav=f.fav.slice(0,30)}
function foodAdd(it,d){const x=foodDay(d||FD||today());const n=new Date();x.items.push({id:uid(),t:String(n.getHours()).padStart(2,'0')+':'+String(n.getMinutes()).padStart(2,'0'),n:String(it.n||'Еда').slice(0,60),kcal:Math.max(0,Math.round(+it.kcal||0)),p:Math.max(0,Math.round(+it.p||0))});if(it.n)foodFav(x.items[x.items.length-1]);save()}
function foodEdit(k){const x=foodDay(FD);const it=k>=0?x.items[k]:{n:'',kcal:'',p:''};const pf=v=>parseFloat(String(v).replace(',','.'))||0;
 sheet(`<h2>${k>=0?'Изменить запись':'Что съел'}</h2><label class="f">Название</label><input id="feN" value="${esc(it.n||'')}" placeholder="Например: гречка с курицей">
 <div class="grid2"><div><label class="f">Калории, ккал</label><input id="feK" type="number" inputmode="decimal" value="${it.kcal}"></div><div><label class="f">Белок, г (необязательно)</label><input id="feP" type="number" inputmode="decimal" value="${it.p||''}"></div></div>
 <div class="mut xs" style="margin-top:8px">На упаковке калории указаны на 100 г: умножь на вес порции. Пример: 150 г гречки по 110 ккал = 165 ккал.</div>
 <button class="btn" id="feOk" style="margin-top:14px">Сохранить</button><div class="grid2" style="margin-top:10px">${k>=0?'<button class="btn sec danger" id="feDel">Удалить</button>':'<span></span>'}<button class="btn sec" data-close>Отмена</button></div>`,el=>{
  el.querySelector('#feOk').onclick=()=>{const n=el.querySelector('#feN').value.trim(),kc=pf(el.querySelector('#feK').value),p=pf(el.querySelector('#feP').value);if(!(kc>0)&&!(p>0)){toast('Укажи калории');return}
   if(k>=0){Object.assign(it,{n:n||'Еда',kcal:Math.round(kc),p:Math.round(p)});save()}else foodAdd({n,kcal:kc,p});closeSheet();renderFood()};
  if(el.querySelector('#feDel'))el.querySelector('#feDel').onclick=()=>{x.items.splice(k,1);save();closeSheet();renderFood()}})}
function foodGoalsSheet(){const g=foodGoals(),a=g.auto,f=foodState();
 sheet(`<h2>Цели на день</h2><div class="mut sm">Посчитаны из твоего профиля, веса и цели «${GOALS[S.profile.goal]}». Можно вписать свои. Пустое поле = расчёт приложения.</div>
 <label class="f">Калории, ккал (расчёт: ${a.kcal})</label><input id="fgK" type="number" inputmode="numeric" value="${f.goals.kcal||''}" placeholder="${a.kcal}">
 <label class="f">Белок, г (расчёт: ${a.p})</label><input id="fgP" type="number" inputmode="numeric" value="${f.goals.p||''}" placeholder="${a.p}">
 <label class="f">Вода, мл (расчёт: ${a.water})</label><input id="fgW" type="number" inputmode="numeric" value="${f.goals.water||''}" placeholder="${a.water}">
 <div class="tip" style="margin-top:12px">Это ориентир, а не медицинское назначение. При болезнях согласуй питание с врачом.</div>
 <button class="btn" id="fgOk" style="margin-top:14px">Сохранить</button><button class="btn sec" data-close style="margin-top:10px">Отмена</button>`,el=>el.querySelector('#fgOk').onclick=()=>{const v=id=>Math.max(0,Math.round(+el.querySelector(id).value||0));f.goals={kcal:v('#fgK'),p:v('#fgP'),water:v('#fgW')};save();closeSheet();renderFood()})}
$('food').addEventListener('click',e=>{let b;if((b=e.target.closest('[data-fw]')))foodWater(+b.dataset.fw);else if((b=e.target.closest('[data-ffav]'))){const q=foodState().fav[+b.dataset.ffav];if(q){foodAdd(q);renderFood();toast('Добавлено: '+q.n)}}else if((b=e.target.closest('[data-fi]')))foodEdit(+b.dataset.fi)});
