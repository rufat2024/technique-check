/* «Сводка»: главная страница со всем сразу + настройка блоков на страницах */
/* ---------- раскладка блоков: порядок и скрытие, для каждой страницы своя ---------- */
const LAY_N={sum:'Сводка',hl:'Здоровье',home:'Тренировки',eat:'Питание'};
function layGet(p){S.layout=S.layout||{};const L=S.layout[p]=S.layout[p]||{};L.ord=L.ord||[];L.off=L.off||[];return L}
function layBlocks(p){return[...document.querySelectorAll('#v-'+p+' [data-blk]')]}
function layApply(p){const root=$('v-'+p);if(!root)return;const L=(S.layout&&S.layout[p])||null;const els=layBlocks(p);
 els.forEach(e=>e.classList.toggle('blkOff',!!L&&L.off.includes(e.dataset.blk)));if(!L||!L.ord.length)return;
 const par=new Map();els.forEach(e=>{if(!par.has(e.parentNode))par.set(e.parentNode,[]);par.get(e.parentNode).push(e)});
 par.forEach(list=>{const key=(e,i)=>{const k=L.ord.indexOf(e.dataset.blk);return k<0?1000+i:k};const sorted=list.map((e,i)=>[key(e,i),i,e]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(x=>x[2]);
  if(sorted.every((e,i)=>e===list[i]))return;const marks=list.map(e=>{const m=document.createComment('');e.parentNode.insertBefore(m,e);return m});sorted.forEach((e,i)=>marks[i].parentNode.replaceChild(e,marks[i]))})}
function layGroups(p){const g=new Map();layBlocks(p).forEach(e=>{if(!g.has(e.parentNode))g.set(e.parentNode,[]);g.get(e.parentNode).push(e)});return[...g.values()]}
function layEdit(p){const L=layGet(p);const G=layGroups(p);const many=G.length>1;
 const row=(e,i,n)=>{const id=e.dataset.blk,off=L.off.includes(id);return`<div class="layRow ${off?'off':''}"><button class="tg ${off?'':'on'}" data-lt="${id}" aria-label="${off?'Показать':'Скрыть'}"></button><span class="sp">${esc(e.dataset.bn||id)}</span><button class="ib" data-lm="${id}" data-dir="-1" ${i?'':'disabled style="opacity:.25"'} aria-label="Выше">↑</button><button class="ib" data-lm="${id}" data-dir="1" ${i<n-1?'':'disabled style="opacity:.25"'} aria-label="Ниже">↓</button></div>`};
 sheet(`<h2>✎ Страница «${LAY_N[p]}»</h2><div class="mut sm">Переставь блоки стрелками, лишние выключи. Скрытый блок можно вернуть в любой момент, сами данные никуда не деваются.</div>
 ${G.map((list,gi)=>`${many?`<div class="mut xs" style="margin-top:12px;text-transform:uppercase;letter-spacing:.05em">${list[0].classList.contains('hcd')?'Карточки показателей':'Блоки страницы'}</div>`:''}<div id="layG${gi}">${list.map((e,i)=>row(e,i,list.length)).join('')}</div>`).join('')}
 <div class="grid2" style="margin-top:14px"><button class="btn sec" id="layReset">Вернуть по умолчанию</button><button class="btn" data-close>Готово</button></div>`,el=>el.onclick=ev=>{let b;
  if((b=ev.target.closest('[data-lt]'))){const id=b.dataset.lt;const k=L.off.indexOf(id);if(k<0)L.off.push(id);else L.off.splice(k,1)}
  else if((b=ev.target.closest('[data-lm]'))){if(b.disabled)return;const id=b.dataset.lm,dir=+b.dataset.dir;const GG=layGroups(p);const list=GG.find(l=>l.some(e=>e.dataset.blk===id));const ids=list.map(e=>e.dataset.blk);const i=ids.indexOf(id),j=i+dir;if(j<0||j>=ids.length)return;[ids[i],ids[j]]=[ids[j],ids[i]];
   const all=GG.map(l=>l===list?ids:l.map(e=>e.dataset.blk));L.ord=[].concat(...all)}
  else if(ev.target.closest('#layReset')){delete S.layout[p]}
  else return;
  save();const y=el.scrollTop;if(view===p)render();layEdit(p);const n=$('sheetIn');if(n)n.scrollTop=y})}
document.addEventListener('click',e=>{const b=e.target.closest('[data-layedit]');if(b)layEdit(b.dataset.layedit)});
/* после каждой отрисовки страницы применяем раскладку */
{const w=(name,p)=>{const f=window[name];if(typeof f!=='function')return;window[name]=function(){const r=f.apply(this,arguments);try{layApply(p)}catch(e){}return r}};
 w('renderHealth','hl');w('renderHome','home');w('renderFood','eat')}

/* ---------- что требует внимания ---------- */
function sumAttn(){const A=[];const add=(i,bg,t,sub,go)=>A.push({i,bg,t,sub,go});const td=today();
 if(S.active)add('▶','#5b8def','Тренировка не закончена',S.active.title,'now:resume');
 let R=null;try{R=healthReport()}catch(e){}
 if(R)R.cards.filter(c=>/warn|bad/.test(c.col)&&c.k!=='wo').forEach(c=>add(c.ico,/bad/.test(c.col)?'#f0564f':'#f5a623',c.n+': '+String(c.v).replace(/<[^>]+>/g,''),c.tips[0]||'',c.k==='body'?'body:weight':'met:'+c.k));
 try{const ws=S.meas.filter(m=>m.weight);if(ws.length){const days=Math.round((Date.now()-new Date(ws[ws.length-1].date+'T12:00'))/864e5);if(days>=7)add('⚖','#35c26b','Давно не взвешивался','Последний раз '+days+' '+plur(days,'день','дня','дней')+' назад','now:meas')}
  else add('⚖','#35c26b','Нет веса','Запиши вес: от него считаются калории и прогресс','now:meas')}catch(e){}
 try{const noPlan=!Object.values(S.week).some(Boolean);if(noPlan&&!S.active)add('🪄','#ef6b5e','Нет плана на неделю','Соберу за минуту под цель и инвентарь','now:plan')}catch(e){}
 try{const rec=recovery();const cid=S.week[dow()];const c=S.cx.find(x=>x.id===cid);if(c&&!doneOn(td).length){const tired=[...new Set(c.items.flatMap(i=>EX(i.ex).m||[]))].filter(m=>rec[m]!=null&&rec[m]<50);if(tired.length)add('💪','#19b5a5','Мышцы ещё не отдохнули',tired.slice(0,3).map(m=>MUS[m]?MUS[m].n:m).join(', ')+': сегодня лучше полегче','go:rec')}}catch(e){}
 try{const fs=foodSum(),fg=foodGoals(),hr=new Date().getHours();if(fs.n&&fs.kcal>fg.kcal*1.08)add('🔥','#f5a623','Перебор по калориям',`${fs.kcal} из ${fg.kcal} ккал`,'go:eat');else if((fs.n||fs.water)&&fs.water<fg.water*.5&&hr>=15)add('💧','#38bdf8','Мало воды',`${num((fs.water/1000).toFixed(1))} из ${num((fg.water/1000).toFixed(1))} л`,'go:eat')}catch(e){}
 try{const h=hcState();if(h.on&&h.last&&Date.now()-h.last>36*36e5)add('⌚','#8b7cf6','Данные давно не обновлялись','Открой приложение своего устройства и нажми «Обновить»','go:hl')}catch(e){}
 return A}
function sumGo(go){tipGo(go)}
function sumHelp(){sheet(`<h2>Как всё устроено</h2><div class="list" style="margin-top:6px">
 <div class="row"><span style="font-size:22px">🧩</span><div class="sp"><b>Сводка</b><div class="mut sm">Всё главное за день. Сверху то, что требует внимания.</div></div></div>
 <div class="row"><span style="font-size:22px">❤</span><div class="sp"><b>Здоровье</b><div class="mut sm">Сон, пульс, шаги, вес. Нажми на любую карточку, чтобы увидеть график и разбор.</div></div></div>
 <div class="row"><span style="font-size:22px">🏋</span><div class="sp"><b>Тренировки</b><div class="mut sm">План дня, комплексы и упражнения. Камера проверяет технику и считает повторы.</div></div></div>
 <div class="row"><span style="font-size:22px">🥗</span><div class="sp"><b>Питание</b><div class="mut sm">Дневник еды и воды. Достаточно названия и калорий.</div></div></div>
 <div class="row"><span style="font-size:22px">👤</span><div class="sp"><b>Аккаунт</b><div class="mut sm">Профиль, устройства, история, копия данных и настройки.</div></div></div>
 <div class="row"><span style="font-size:22px">✎</span><div class="sp"><b>Свои страницы</b><div class="mut sm">Внизу каждой страницы есть «Настроить страницу»: блоки можно переставить и скрыть.</div></div></div></div>
 <div class="grid2" style="margin-top:14px"><button class="btn sec" id="shOnb">Мастер настройки</button><button class="btn" data-close>Понятно</button></div>`,el=>el.querySelector('#shOnb').onclick=()=>{closeSheet();if(typeof onbStart==='function')onbStart()})}
/* своя картинка в шапке: солнце или луна, холмы и гантель */
function sumArt(hr){const night=hr<6||hr>=21;return`<svg viewBox="0 0 160 120" width="160" height="120" aria-hidden="true"><circle cx="112" cy="38" r="22" fill="${night?'#e8e6ff':'#ffd666'}" opacity=".95"/>${night?'<circle cx="122" cy="32" r="19" fill="#6a5cf0"/>':'<circle cx="112" cy="38" r="31" fill="#ffd666" opacity=".25"/>'}<path d="M0 120V92c22-16 44-18 66-6 20 11 40 8 60-6 14-10 26-10 34-6v46z" fill="#fff" opacity=".2"/><path d="M0 120v-14c28-12 52-12 78-2 30 12 56 6 82-8v24z" fill="#fff" opacity=".28"/><g transform="translate(34 70) rotate(-18)"><rect x="12" y="9" width="46" height="6" rx="3" fill="#fff"/><rect x="2" y="0" width="9" height="24" rx="4" fill="#fff"/><rect x="59" y="0" width="9" height="24" rx="4" fill="#fff"/><rect x="-5" y="5" width="6" height="14" rx="3" fill="#fff" opacity=".8"/><rect x="69" y="5" width="6" height="14" rx="3" fill="#fff" opacity=".8"/></g></svg>`}
function renderSum(){const box=$('sumPage');if(!box)return;const hr=new Date().getHours();const nf=n=>n.toLocaleString('ru-RU');
 const N=dayNow('hl');const A=sumAttn();let t={kcal:0,steps:0,min:0,burn:{total:0}},g={kcal:1,steps:1,min:1};try{t=hlToday();g=hlGoals()}catch(e){}
 let R=null;try{R=healthReport()}catch(e){}const C=k=>R&&R.cards.find(c=>c.k===k);
 /* тренировка дня */
 const td=today(),st=streaks(),cid=S.week[dow()],c=S.cx.find(x=>x.id===cid),done=doneOn(td).length>0,noPlan=!Object.values(S.week).some(Boolean);
 let tr;if(S.active)tr=`<b>${esc(S.active.title)}</b><div class="mut sm">тренировка идёт</div><button class="btn" style="margin-top:10px" data-act="resume">Продолжить</button>`;
 else if(done)tr=`<b>Тренировка сделана ✓</b><div class="mut sm">${st.thisWeek} из ${S.profile.freq||3} за неделю</div>`;
 else if(c)tr=`<b>${esc(c.name)}</b><div class="mut sm">${c.items.length} упр. · по плану на сегодня</div><button class="btn" style="margin-top:10px" data-act="start" data-cx="${c.id}">▶ Начать тренировку</button>`;
 else if(noPlan)tr=`<b>Плана пока нет</b><div class="mut sm">Пара вопросов, и комплексы готовы</div><button class="btn" style="margin-top:10px" data-sm="now:plan">🪄 Собрать план</button>`;
 else tr=`<b>День отдыха</b><div class="mut sm">Прогулка 30–40 минут будет кстати · ${st.thisWeek} из ${S.profile.freq||3} за неделю</div>`;
 const sl=C('sleep'),hrC=C('hr'),w=curWeight();const cell=(go,ic,col,v,n)=>`<button data-sm="${go}" style="--c:${col}"><i>${ic}</i><b>${v}</b><span>${n}</span></button>`;let rest=null,hrLast=0,hrLastT='';try{const hd=(hcState().hr||[]).slice(-1)[0];rest=hd&&hd.d>=dAgo(2)?restHr(hd):null;if(hd&&hd.last&&hd.lastT&&hd.d>=dAgo(1)){hrLast=hd.last;const t=new Date(hd.lastT);hrLastT=(hd.d===today()?'':'вчера ')+t.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})}}catch(e){}
 let fs={kcal:0,p:0,f:0,c:0,water:0,n:0},fg={kcal:1,p:1,water:1};try{fs=foodSum();fg=foodGoals()}catch(e){}
 const tips=N.all.slice(0,4);const n=S.coachNote;const ai=syncOn();
 box.innerHTML=`<div class="sban"><div class="sbi">${sumArt(hr)}</div><div class="row"><div class="sp"><div class="sm" style="opacity:.85">${(hr<5?'Доброй ночи':hr<12?'Доброе утро':hr<18?'Добрый день':'Добрый вечер')+(S.profile.name?', '+esc(S.profile.name):'')}</div><h1 style="color:#fff">Сводка</h1></div><button class="pill" id="sumHelp" aria-label="Помощь" style="background:rgba(255,255,255,.22);color:#fff">? Помощь</button></div>
  <b style="display:block;margin-top:10px;font-size:16px;max-width:68%">${esc(N.head)}</b><div class="row" style="gap:6px;margin-top:10px;flex-wrap:wrap;max-width:66%"><button class="sbp" data-sm="me:hist" style="color:#fff">🔥 серия ${st.cur} нед. ›</button><button class="sbp" data-sm="go:home" style="color:#fff">🏋 ${st.thisWeek} из ${S.profile.freq||3} за неделю ›</button>${R&&R.ready?`<button class="sbp" data-sm="go:rec" style="color:#fff">⚡ готовность ${R.ready.v} ›</button>`:''}</div></div>
 <div class="attn" data-blk="attn" data-bn="Требует внимания"><div class="row"><div class="hd sp" style="font-size:12px;letter-spacing:.06em;font-weight:700;color:${A.length?'var(--warn)':'var(--ok)'}">${A.length?'ТРЕБУЕТ ВНИМАНИЯ · '+A.length:'ВСЁ В ПОРЯДКЕ'}</div></div>
  ${A.length?A.slice(0,5).map(a=>`<button class="ar" data-sm="${a.go}"><span class="ai" style="background:${a.bg};color:#fff">${a.i}</span><span class="sp"><b>${esc(a.t)}</b><div class="mut xs">${esc(a.sub||'')}</div></span><span class="mut">›</span></button>`).join(''):`<b style="display:block;margin-top:6px;font-size:17px">${esc(N.head)}</b><div class="mut sm">Ничего срочного. Продолжай в том же духе.</div>`}</div>
 <div class="card sgc" data-blk="day" data-bn="День: кольца и цели" style="--c:#f0564f"><div class="row"><span class="sgi">🎯</span><h3 class="sp">Сегодня</h3><button class="lnk" data-sm="go:hl">Здоровье ›</button></div>
  <div class="row" style="gap:12px;margin-top:6px"><button data-hc="kcal" style="flex:none;transform:scale(.62);transform-origin:left center;margin:-34px -70px -34px 0" aria-label="Кольца дня">${typeof hlRings==='function'?hlRings(t,g):''}</button>
  <div class="sp" style="display:grid;gap:6px"><button data-hc="kcal" style="text-align:left"><span class="mut xs">🔥 Калории</span><div><b style="font-size:19px">${nf(t.kcal)}</b> <span class="mut xs">/ ${nf(g.kcal)}</span></div></button><button data-hx="steps" style="text-align:left"><span class="mut xs">👟 Шаги</span><div><b style="font-size:19px">${nf(t.steps)}</b> <span class="mut xs">/ ${nf(g.steps)}</span></div></button><button data-hx="min" style="text-align:left"><span class="mut xs">⏱ Минуты</span><div><b style="font-size:19px">${t.min}</b> <span class="mut xs">/ ${g.min}</span></div></button></div></div></div>
 <div class="card sgc" data-blk="tr" data-bn="Тренировка дня" style="--c:#5b6cf0"><div class="row"><span class="sgi">🏋</span><h3 class="sp">Тренировка</h3><button class="lnk" data-sm="go:home">Тренировки ›</button></div><div style="margin-top:8px">${tr}</div>${c&&!done&&!S.active?`<div class="sth">${c.items.slice(0,4).map(i=>`<div class="th">${thumb(EX(i.ex))}</div>`).join('')}</div>`:''}</div>
 <div data-blk="nums" data-bn="Показатели здоровья"><div class="snm">${cell('met:sleep','🌙','#8b7cf6',sl?String(sl.v).replace(/<[^>]+>/g,''):'—','сон')}${cell('met:hr','❤','#f0564f',rest||hrLast||'—',rest?'пульс покоя':hrLast?'пульс · '+hrLastT:'пульс: нет данных')}${cell('body:weight','⚖','#35c26b',w?num(w):'—','вес, кг')}${cell('go:hl','⚡','#f5a623',R&&R.ready?R.ready.v:'—','готовность')}</div></div>
 <div class="card sgc" data-blk="food" data-bn="Питание" style="--c:#f2a33c"><div class="row"><span class="sgi">🥗</span><h3 class="sp">Питание</h3><button class="lnk" data-sm="go:eat">Дневник ›</button></div>
  <div class="row" style="margin-top:6px"><span class="sp"><b style="font-size:19px">${nf(fs.kcal)}</b> <span class="mut xs">из ${nf(fg.kcal)} ккал</span></span><span class="mut sm">осталось ${nf(Math.max(0,fg.kcal-fs.kcal))}</span></div>
  <div class="bar" style="margin-top:8px"><i style="width:${Math.min(100,fs.kcal/fg.kcal*100)}%;background:${fs.kcal>fg.kcal*1.08?'var(--warn)':'#f2a33c'}"></i></div>
  <div class="smt">${[['p','Белок','г','#ec6ead'],['f','Жиры','г','#f5a623'],['c','Углев.','г','#58b947'],['water','Вода','л','#38bdf8']].map(q=>{const v=fs[q[0]]||0,g=fg[q[0]]||1;return`<button data-sm="go:eat" style="--c:${q[3]}"><b>${q[0]==='water'?num((v/1000).toFixed(1)):Math.round(v)}<small> ${q[2]}</small></b><span>${q[1]}</span><div class="bar"><i style="width:${Math.min(100,v/g*100)}%;background:${q[3]}"></i></div></button>`}).join('')}</div>
  <div class="grid2" style="margin-top:10px"><button class="btn sec s" id="smFood">+ Еда</button><button class="btn sec s" id="smWater">💧 +250 мл</button></div></div>
 <div class="now" data-blk="tips" data-bn="Подсказки"><div class="row"><div class="hd sp">ПОДСКАЗКИ</div><button class="nowAll mut xs" data-scope="hl">все советы ›</button></div>${tips.length?tips.map(tipRow).join(''):'<div class="mut sm" style="margin-top:6px">Подсказки появятся, когда накопятся данные.</div>'}</div>
 <div class="coach" data-blk="ai" data-bn="Помощь ИИ"><div class="hd">✦ ПОМОЩЬ ИИ</div>${n&&n.text?`<div class="mut xs">${new Date(n.ts).toLocaleDateString('ru-RU')}</div><div style="margin:6px 0 2px;font-size:14px;white-space:pre-wrap">${md(n.text)}</div>`:`<div class="mut sm" style="margin-top:6px">${ai?'Здесь появится ответ твоего ИИ. Выбери просьбу ниже и отправь ему.':'Подключи своего ИИ-помощника: он разберёт сон, нагрузку и питание и поправит план. Ты сам выбираешь, какие данные ему видны.'}</div>`}${ai?aiAsks():'<button class="btn sec s" data-sm="go:cloud" style="margin-top:10px">Подключить свой ИИ</button>'}</div>
 <button class="layBtn" data-layedit="sum">✎ Настроить страницу</button>`;
 $('sumHelp').onclick=sumHelp;$('smFood').onclick=()=>{show('eat');if(typeof foodEdit==='function')foodEdit(-1)};$('smWater').onclick=()=>{if(typeof foodWater==='function'){FD=today();foodWater(250);renderSum()}};
 layApply('sum');const at=box.querySelector('[data-blk=attn]'),f0=box.querySelector('[data-blk]');if(at&&f0&&at!==f0)f0.parentNode.insertBefore(at,f0)}
document.addEventListener('click',e=>{const b=e.target.closest('#sumPage [data-sm]');if(b)sumGo(b.dataset.sm)});
