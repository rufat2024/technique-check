/* ===== 5.33: корзина, копии в облаке, правки ИИ с отменой ===== */
const TRASH_T={h:'Тренировка',f:'Еда',m:'Замер',c:'Комплекс',x:'Своё упражнение',lm:'Самочувствие',li:'Близость',fr:'Справочник еды',n:'Заметка'};
/* удалённое попадает в корзину на 30 дней: объект берём из прошлой записи состояния */
function trashAdd(dead,prevJ){const ids=dead.filter(id=>TRASH_T[id.split(':')[0]]);if(!ids.length||!prevJ)return;let prev;try{prev=JSON.parse(prevJ)}catch(e){return}
 const M=new Map(rvList(prev).map(([t,k,o,x])=>[t+':'+k,t==='h'?o:x]));const now=Date.now();S.trash=(S.trash||[]).filter(q=>q.at>now-30*864e5);
 ids.forEach(id=>{const v=M.get(id);if(v===undefined)return;S.trash=S.trash.filter(q=>q.id!==id);S.trash.unshift({id,at:now,v:clone(v)})});S.trash=S.trash.slice(0,200)}
function trashDesc(q){const[t,...r]=q.id.split(':'),k=r.join(':'),v=q.v;try{
 if(t==='h')return(v.title||'Тренировка')+' · '+dshort(v.date)+' · '+Math.round((v.dur||0)/60)+' мин';if(t==='f')return(v[1].n||'Еда')+' · '+(v[1].kcal||0)+' ккал · '+dshort(v[0]);
 if(t==='m')return dshort(k)+(v.weight?' · '+v.weight+' кг':'');if(t==='c')return v.name||'';if(t==='x')return v.n||'';if(t==='lm'||t==='li')return dshort(v.d)+(v.t?' '+v.t:'');if(t==='fr')return v.n||'';if(t==='n')return String(v).slice(0,40)}catch(e){}return k}
/* вернуть из корзины: новая отметка правки, чтобы возврат победил отметку удаления на других телефонах */
function trashRestore(id){const q=(S.trash||[]).find(x=>x.id===id);if(!q)return;const[t,...r]=id.split(':'),k=r.join(':'),now=Date.now();const v=clone(q.v);
 if(t==='f'){v[1].mt=now;const y=foodDay(v[0]);y.items.push(v[1]);y.items.sort((a,b)=>(a.t||'')<(b.t||'')?-1:1)}
 else if(t==='n'){S.notes[k]=v;S.nmt=S.nmt||{};S.nmt[k]=now}
 else{v.mt=now;if(t==='h'){S.hist.push(v);S.hist.sort((a,b)=>(a.ts||Date.parse(a.date))-(b.ts||Date.parse(b.date)))}else if(t==='m'){S.meas=S.meas.filter(x=>x.date!==k);S.meas.push(v);S.meas.sort((a,b)=>a.date<b.date?-1:1)}
  else if(t==='c')S.cx.push(v);else if(t==='x')S.custom.push(v);else if(t==='lm'||t==='li'){S.life=S.life||{};const L=S.life[t==='lm'?'mood':'intim']=S.life[t==='lm'?'mood':'intim']||[];L.push(v)}else if(t==='fr'){S.food=S.food||{};(S.food.ref=S.food.ref||[]).unshift(v)}}
 if(S.tomb)delete S.tomb[id];S.trash=S.trash.filter(x=>x.id!==id);save();render()}
function trashSheet(){const T=S.tomb||{},L=(S.trash||[]).filter(q=>q.at>Date.now()-30*864e5&&T[q.id]!=null);
 sheet(`<h2>Корзина</h2><div class="mut sm">Удалённое хранится 30 дней, потом исчезает. Можно вернуть.</div>${L.length?`<div class="list" style="margin-top:8px">${L.map(q=>`<div class="row"><div class="sp"><b>${esc(TRASH_T[q.id.split(':')[0]]||'Запись')}</b><div class="mut xs">${esc(trashDesc(q))} · удалено ${esc(bkWhen(q.at))}</div></div><button class="pill acc" data-trr="${esc(q.id)}">Вернуть</button></div>`).join('')}</div>`:'<div class="mut sm" style="margin-top:12px">Пусто.</div>'}<button class="btn sec" data-close style="margin-top:12px">Закрыть</button>`,
  el=>el.addEventListener('click',e=>{const b=e.target.closest('[data-trr]');if(!b)return;trashRestore(b.dataset.trr);toast('Возвращено');trashSheet()}))}

/* копии в облаке: версии за 30 дней, вернуть любую (текущее тоже останется в истории) */
const AI_TOOL={log_workout:'записал тренировку',log_food:'записал еду',add_measurement:'записал замер',update_profile:'изменил профиль',save_complex:'изменил комплекс',delete_complex:'удалил комплекс',save_exercise:'сохранил своё упражнение',delete_exercise:'удалил своё упражнение',set_schedule:'изменил расписание',
 save_food_item:'изменил справочник еды',update_shopping_list:'изменил список покупок',set_food_photo:'поставил фото блюду',log_habit:'отметил привычку',import_health_history:'загрузил старую историю',log_mood:'записал самочувствие',log_cycle_periods:'записал цикл',log_intimacy:'записал близость',set_app_settings:'изменил настройки',set_coach_note:'оставил сообщение'};
const srcName=s=>s==='app'?'Телефон':s==='undo'?'Отмена правки ИИ':/^ai:/.test(s)?'ИИ: '+(AI_TOOL[s.slice(3)]||s.slice(3)):s||'';
/* 5.55: из копии только настройки и избранная еда. Записи не трогаются, избранное дополняется тем, чего сейчас нет;
   настройки этого телефона (браслет, камера, окно) остаются своими */
function restoreSettings(st){const now=Date.now(),from=st.settings||{};S.fmt=S.fmt||{};S.tomb=S.tomb||{};
 for(const k in from)if(!RV_SET_LOCAL.includes(k)&&JSON.stringify(S.settings[k])!==JSON.stringify(from[k])){S.settings[k]=clone(from[k]);S.fmt['s:'+k]=now;delete S.tomb['s:'+k]}
 const f=foodState(),sf=st.food||{},add=(t,cur,old,key)=>{const have=new Set(cur.map(key));(old||[]).forEach(o=>{const k=o&&key(o);if(!k||have.has(k))return;have.add(k);cur.push(Object.assign(clone(o),{mt:now}));delete S.tomb[t+':'+k]})};
 add('fs',f.star,sf.star,o=>o.n&&(o.t||'')+'|'+rvLow(o.n));add('fm',f.meals,sf.meals,o=>o.id);
 fixSettings(S);save();applyTheme();render();setupRemind()}
const askRestore=()=>new Promise(res=>{let done=0;const end=v=>{if(!done){done=1;res(v)}};sheet(`<h2>Что вернуть?</h2><button class="btn" data-rw="set" style="margin-top:14px">Настройки</button><div class="mut xs" style="margin-top:6px">Разделы, тема, напоминания, цели и избранная еда. Записи останутся как сейчас.</div><button class="btn sec" data-rw="all" style="margin-top:14px">Всё целиком</button><div class="mut xs" style="margin-top:6px">Записи и настройки на момент копии.</div><button class="btn sec" data-rw="" style="margin-top:14px">Отмена</button>`,
 el=>el.addEventListener('click',e=>{const b=e.target.closest('[data-rw]');if(b){closeSheet();end(b.dataset.rw)}}))});
async function cloudVersions(){if(!syncOn()){toast('Сначала войди в аккаунт');return}let r;try{r=await api('/api/versions')}catch(e){toast('Нет связи с сервером');return}if(r.status!==200){toast('Сервер не отдал копии');return}
 const V=(r.body&&r.body.versions)||[];
 sheet(`<h2>Копии в облаке</h2><div class="mut sm">Сервер хранит копии за 30 дней: последние 40 и по одной на каждый день. Выбери, на какую вернуться.</div>${V.length?`<div class="list" style="margin-top:8px">${V.map((v,i)=>`<div class="row"><div class="sp"><b>${esc(bkWhen(v.updated))}</b><div class="mut xs">${esc(srcName(v.src))} · тренировок ${v.info.hist||0} · замеров ${v.info.meas||0} · дней питания ${v.info.food||0}</div></div>${i?`<button class="pill acc" data-cv="${v.updated}">Вернуть</button>`:'<span class="pill">сейчас</span>'}</div>`).join('')}</div>`:'<div class="mut sm" style="margin-top:12px">Копий пока нет: появятся после следующей синхронизации.</div>'}<button class="btn sec" data-close style="margin-top:12px">Закрыть</button>`,
  el=>el.addEventListener('click',async e=>{const b=e.target.closest('[data-cv]');if(!b)return;closeSheet();const what=await askRestore();if(!what)return;
   if(what==='set'){let g;try{g=await api('/api/versions/'+b.dataset.cv)}catch(x){toast('Нет связи с сервером');return}if(g.status!==200||!g.body||!g.body.state){toast('Копия не нашлась');return}restoreSettings(g.body.state);await push();toast('Настройки возвращены');return}
   if(!(await ask('Вернуть данные на '+bkWhen(+b.dataset.cv)+'? Всё записанное позже уйдёт в историю копий, его можно будет вернуть так же.','Вернуть')))return;
   let g;try{g=await api('/api/versions/'+b.dataset.cv)}catch(x){toast('Нет связи с сервером');return}if(g.status!==200||!g.body||!g.body.state){toast('Копия не нашлась');return}
   const keep={sync:S.sync,active:S.active,_rv:S._rv,rev:S.rev,tomb:S.tomb},h0=S.health;S=Object.assign(defaults(),g.body.state,{sync:keep.sync,active:keep.active,_rv:keep._rv,rev:keep.rev});S.tomb=Object.assign({},g.body.state.tomb||{},keep.tomb||{});srcKeep(h0);S.onb=true;fixSettings(S);
   {const now=Date.now();rvList(S).forEach(([t,k,o])=>{const id=t+':'+k;delete S.tomb[id];rvSetMt(S,t,k,o,now)})}
   /* сохранение отметит удалённое и изменённое свежими отметками: другие телефоны примут возврат */
   save();applyTheme();render();await push();toast('Данные возвращены')}))}

/* правки ИИ: что изменила каждая, отмена на 30 дней */
async function aiEdits(){if(!syncOn()){toast('Сначала войди в аккаунт');return}if(S.dirty)await push();let r;try{r=await api('/api/ai-edits')}catch(e){toast('Нет связи с сервером');return}if(r.status!==200){toast('Сервер не отдал правки');return}
 const E=(r.body&&r.body.edits)||[];
 sheet(`<h2>Правки ИИ</h2><div class="mut sm">Всё, что твой ИИ поменял через MCP за 30 дней. Отмена возвращает как было, но не трогает то, что ты сам поменял позже.</div>${E.length?E.map(e=>`<div class="card" style="background:var(--card2);margin-top:10px"><div class="row"><div class="sp"><b>${esc(AI_TOOL[e.tool]?'ИИ '+AI_TOOL[e.tool]:e.tool)}</b><div class="mut xs">${esc(bkWhen(e.ts))} · изменений ${e.count}</div></div>${e.undone?'<span class="pill">отменено</span>':`<button class="pill acc" data-aiu="${e.id}">Отменить</button>`}</div><div class="mut xs" style="margin-top:6px;white-space:pre-line">${esc(e.lines.join('\n'))}</div></div>`).join(''):'<div class="mut sm" style="margin-top:12px">Пока ИИ ничего не менял.</div>'}<button class="btn sec" data-close style="margin-top:12px">Закрыть</button>`,
  el=>el.addEventListener('click',async e=>{const b=e.target.closest('[data-aiu]');if(!b)return;b.disabled=true;let u;try{u=await api('/api/ai-edits/'+b.dataset.aiu+'/undo',{method:'POST'})}catch(x){toast('Нет связи с сервером');b.disabled=false;return}
   if(u.status!==200){toast('Не получилось отменить');b.disabled=false;return}await pull(true);const d=u.body||{};toast(d.already?'Уже отменено':'Отменено: '+(d.done||0)+(d.skipped?', не тронуто '+d.skipped+' (ты менял позже)':''));aiEdits()}))}
document.addEventListener('click',e=>{if(e.target.closest('#trashBtn'))trashSheet();else if(e.target.closest('#cvBtn'))cloudVersions();else if(e.target.closest('#aiEdBtn'))aiEdits()});
