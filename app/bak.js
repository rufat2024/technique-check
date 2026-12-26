/* ===== 5.33: корзина, копии в облаке, правки ИИ с отменой ===== */
const TRASH_T={h:'Тренировка',f:'Еда',m:'Замер',c:'Комплекс',x:'Своё упражнение',lm:'Самочувствие',fr:'Справочник еды',n:'Заметка'};
/* удалённое попадает в корзину на 30 дней: объект берём из прошлой записи состояния. Близости (li) здесь нет намеренно:
   удалённую запись этого раздела никто не должен найти, вернуть её можно только сразу, кнопкой в тосте */
function trashAdd(dead,prevJ){const ids=dead.filter(id=>TRASH_T[id.split(':')[0]]);if(!ids.length||!prevJ)return;let prev;try{prev=JSON.parse(prevJ)}catch(e){return}
 const M=new Map(rvList(prev).map(([t,k,o,x])=>[t+':'+k,t==='h'?o:x]));const now=Date.now();S.trash=(S.trash||[]).filter(q=>q.at>now-30*864e5);
 ids.forEach(id=>{const v=M.get(id);if(v===undefined)return;S.trash=S.trash.filter(q=>q.id!==id);S.trash.unshift({id,at:now,v:clone(v)})});S.trash=S.trash.slice(0,200)}
function trashDesc(q){const[t,...r]=q.id.split(':'),k=r.join(':'),v=q.v;try{
 if(t==='h')return(v.title||'Тренировка')+' · '+dshort(v.date)+' · '+Math.round((v.dur||0)/60)+' мин';if(t==='f')return(v[1].n||'Еда')+' · '+(v[1].kcal||0)+' ккал · '+dshort(v[0]);
 if(t==='m')return dshort(k)+(v.weight?' · '+v.weight+' кг':'');if(t==='c')return v.name||'';if(t==='x')return v.n||'';if(t==='lm'||t==='li')return dshort(v.d)+(v.t?' '+v.t:'');if(t==='fr')return v.n||'';if(t==='n')return String(v).slice(0,40)}catch(e){}return k}
/* вернуть из корзины: новая отметка правки, чтобы возврат победил отметку удаления на других телефонах. q0: запись, которой в корзине нет (кнопка «Вернуть» в тосте) */
function trashRestore(id,q0){const q=q0||(S.trash||[]).find(x=>x.id===id);if(!q)return;const[t,...r]=id.split(':'),k=r.join(':'),now=Date.now();const v=clone(q.v);
 if(t==='f'){v[1].mt=now;const y=foodDay(v[0]);y.items.push(v[1]);y.items.sort((a,b)=>(a.t||'')<(b.t||'')?-1:1)}
 else if(t==='n'){S.notes[k]=v;S.nmt=S.nmt||{};S.nmt[k]=now}
 else{v.mt=now;if(t==='h'){S.hist.push(v);S.hist.sort((a,b)=>(a.ts||Date.parse(a.date))-(b.ts||Date.parse(b.date)))}else if(t==='m'){S.meas=S.meas.filter(x=>x.date!==k);S.meas.push(v);S.meas.sort((a,b)=>a.date<b.date?-1:1)}
  else if(t==='c')S.cx.push(v);else if(t==='x')S.custom.push(v);else if(t==='lm'||t==='li'){S.life=S.life||{};const L=S.life[t==='lm'?'mood':'intim']=S.life[t==='lm'?'mood':'intim']||[];L.push(v)}else if(t==='fr'){S.food=S.food||{};(S.food.ref=S.food.ref||[]).unshift(v)}}
 if(S.tomb)delete S.tomb[id];S.trash=(S.trash||[]).filter(x=>x.id!==id);save();render()}
/* удалить запись и 6 секунд предлагать «Вернуть» (возврат тот же, что из корзины). id: 'тип:ключ' (rv.js), del: само удаление с save(),
   back: что ещё вернуть рядом с записью (место в расписании, открытый экран) */
function delUndo(t,id,del,back){saveFlush();const x=rvList(S).find(([k,n])=>k+':'+n===id),v=x&&clone(x[0]==='h'?x[2]:x[3]);del();saveFlush();if(!x){toast(t);return}
 toastAct(t,'Вернуть',()=>{trashRestore(id,{id,v});if(back)back();save();render();if($('life').classList.contains('on'))renderLife();toast('Возвращено')})}
/* очистить корзину: отметка времени нужна, чтобы записи не вернулись при слиянии с облаком и другим телефоном */
function trashClear(){S.trash=[];S.trashCl=Date.now();save();saveFlush()}
function trashSheet(){const T=S.tomb||{},L=(S.trash||[]).filter(q=>q.at>Date.now()-30*864e5&&T[q.id]!=null&&TRASH_T[q.id.split(':')[0]]&&!(/^lm:/.test(q.id)&&lifeMods().mood===false));
 sheet(`<h2>Корзина</h2><div class="mut sm">Удалённое хранится 30 дней, потом исчезает. Можно вернуть.</div>${L.length?`<div class="list" style="margin-top:8px">${L.map(q=>`<div class="row"><div class="sp"><b>${esc(TRASH_T[q.id.split(':')[0]]||'Запись')}</b><div class="mut xs">${esc(trashDesc(q))} · удалено ${esc(bkWhen(q.at))}</div></div><button class="pill acc" data-trr="${esc(q.id)}">Вернуть</button></div>`).join('')}</div>`:'<div class="mut sm" style="margin-top:12px">Пусто.</div>'}${L.length?'<button class="btn sec danger" id="trClr" style="margin-top:12px">Очистить корзину</button>':''}<button class="btn sec" data-close style="margin-top:12px">Закрыть</button>`,
  el=>el.addEventListener('click',async e=>{if(e.target.closest('#trClr')){if(await ask('Очистить корзину?<br><span class="mut sm" style="font-weight:400">Вернуть эти записи из корзины будет нельзя. В копиях за прошлые дни они остаются до 30 дней.</span>','Очистить','Отмена',true)){trashClear();toast('Корзина пуста');trashSheet()}return}const b=e.target.closest('[data-trr]');if(!b)return;trashRestore(b.dataset.trr);toast('Возвращено');trashSheet()}))}

/* копии в облаке: версии за 30 дней, вернуть любую (текущее тоже останется в истории) */
const AI_TOOL={log_workout:'записал тренировку',log_food:'записал еду',add_measurement:'записал замер',update_profile:'изменил профиль',save_complex:'изменил комплекс',delete_complex:'удалил комплекс',save_exercise:'сохранил своё упражнение',delete_exercise:'удалил своё упражнение',set_schedule:'изменил расписание',
 save_food_item:'изменил справочник еды',update_shopping_list:'изменил список покупок',set_food_photo:'поставил фото блюду',log_habit:'отметил привычку',set_habit_goal:'изменил цель по привычке',save_habit:'изменил свою привычку',import_health_history:'загрузил старую историю',log_mood:'записал самочувствие',log_cycle_periods:'записал цикл',log_intimacy:'записал близость',set_app_settings:'изменил настройки',set_coach_note:'оставил сообщение'};
const srcName=s=>s==='app'?'Телефон':s==='undo'?'Отмена правки ИИ':/^ai:/.test(s)?'ИИ: '+(AI_TOOL[s.slice(3)]||s.slice(3)):s||'';
/* 5.55: из копии только настройки и избранная еда. Записи не трогаются, избранное дополняется тем, чего сейчас нет;
   настройки этого телефона (браслет, камера, окно) остаются своими, программа на недели тоже: это не настройка, а то, где человек сейчас */
function restoreSettings(st){const now=Date.now(),from=st.settings||{};S.fmt=S.fmt||{};S.tomb=S.tomb||{};
 for(const k in from)if(!RV_SET_LOCAL.includes(k)&&k!=='prog'&&JSON.stringify(S.settings[k])!==JSON.stringify(from[k])){S.settings[k]=clone(from[k]);S.fmt['s:'+k]=now;delete S.tomb['s:'+k]}
 const f=foodState(),sf=st.food||{},add=(t,cur,old,key)=>{const have=new Set(cur.map(key));(old||[]).forEach(o=>{const k=o&&key(o);if(!k||have.has(k))return;have.add(k);cur.push(Object.assign(clone(o),{mt:now}));delete S.tomb[t+':'+k]})};
 add('fs',f.star,sf.star,o=>o.n&&(o.t||'')+'|'+rvLow(o.n));add('fm',f.meals,sf.meals,o=>o.id);
 fixSettings(S);save();applyTheme();render();setupRemind()}
const askRestore=()=>new Promise(res=>{let done=0;const end=v=>{if(!done){done=1;res(v)}};sheet(`<h2>Что вернуть?</h2><button class="btn" data-rw="set" style="margin-top:14px">Настройки</button><div class="mut xs" style="margin-top:6px">Разделы, тема, напоминания, цели и избранная еда. Записи останутся как сейчас.</div><button class="btn sec" data-rw="all" style="margin-top:14px">Всё целиком</button><div class="mut xs" style="margin-top:6px">Записи и настройки на момент копии.</div><button class="btn sec" data-rw="" style="margin-top:14px">Отмена</button>`,
 el=>el.addEventListener('click',e=>{const b=e.target.closest('[data-rw]');if(b){closeSheet();end(b.dataset.rw)}}))});
/* ===== Замена данных копией: из файла, из авто-копии, из облака (6.26) =====
   Вход, номер правки и хеши записей остаются от этого телефона. По хешам сохранение отметит удалённым всё, чего в копии нет,
   а записям копии ставятся свежие отметки. Поэтому облако и другие телефоны принимают возврат, а не отменяют его слиянием */
const COPY_OWN=['sync','_rv','rev','dirty','updated','active','photos'];
/* файл-копия: без входа в аккаунт и адреса MCP, по ним чужой человек открыл бы все данные в облаке */
function stateFile(){saveFlush();const o=clone(S);COPY_OWN.forEach(k=>delete o[k]);return JSON.stringify(o)}
/* копия годится, если в ней есть тренировки списком; разделы не того вида отбрасываются, чтобы не сломать запуск */
function copyClean(d){if(!d||typeof d!=='object'||!Array.isArray(d.hist))return null;d=Object.assign({},d);COPY_OWN.forEach(k=>delete d[k]);
 const D=defaults(),kind=v=>Array.isArray(v)?'a':v===null?'n':typeof v,obj=x=>!!x&&typeof x==='object'&&!Array.isArray(x),day=x=>/^\d{4}-\d\d-\d\d$/.test(String(x));
 for(const k in d)if(d[k]==null||k in D&&D[k]!==null&&kind(D[k])!==kind(d[k]))delete d[k];
 ['food','life','habits','health','himp','share','fmt','nmt','tomb','inv'].forEach(k=>{if(d[k]!=null&&!obj(d[k]))delete d[k]});
 d.hist=d.hist.filter(h=>obj(h)&&day(h.date)).map(h=>Array.isArray(h.ex)?h:Object.assign({},h,{ex:[]}));
 if(d.meas)d.meas=d.meas.filter(m=>obj(m)&&day(m.date));if(d.cx)d.cx=d.cx.filter(c=>obj(c)&&c.id&&Array.isArray(c.items));if(d.custom)d.custom=d.custom.filter(x=>obj(x)&&x.id&&x.n);
 if(d.food&&d.food.days){const o={};for(const k in d.food.days){const y=d.food.days[k];if(day(k)&&obj(y))o[k]=Array.isArray(y.items)?y:Object.assign({},y,{items:[]})}d.food=Object.assign({},d.food,{days:o})}
 return d}
const copyNote=()=>'Записанное позже пропадёт с телефона'+(syncOn()?' и из облака':'')+'. Прежние данные останутся в «Авто-копиях».';
const copyDone=(r,t)=>r==='wait'?t+'. В облако уйдёт, когда появится связь':t;
async function copyApply(d,o){o=o||{};saveFlush();
 /* в облаке могло появиться то, чего этот телефон не видел: оно тоже заменяется, а прежнее остаётся в «Копиях в облаке» */
 let cloud=null;if(syncOn())try{const r=await Promise.race([api('/api/state'),new Promise(q=>setTimeout(()=>q(null),8000))]);if(r&&r.status===200&&r.body&&r.body.state)cloud=r.body}catch(e){}
 saveFlush();await DBS.before(JSON.stringify(S));storeBack();
 /* доступ ИИ: на пустом телефоне из копии, иначе копия не открывает того, что сейчас закрыто */
 const share=!d.share?clone(S.share||{}):phoneEmpty()&&!syncOn()?d.share:shKeep(d.share);
 const h0=S.health,own=S.settings||{},keep={sync:S.sync,active:o.active?S.active:null,_rv:S._rv,rev:S.rev},tomb=Object.assign({},d.tomb||{},S.tomb||{}),D=defaults();
 const N=Object.assign(D,clone(d),keep,{share:clone(share)});N.flags=N.flags||{};N.flags.ach=N.flags.ach||[];N.tomb=tomb;S=N;srcKeep(h0);S.onb=true;fixSettings(S);
 /* браслет, весы, камера и окно относятся к этому телефону, из копии берутся, только если здесь их не настраивали */
 RV_SET_LOCAL.forEach(k=>{if(k in own)S.settings[k]=own[k]});
 /* 6.31: программа из копии должна победить и на телефоне, который знает более позднюю */
 {const a=pgFix(own.prog),q=cloud&&cloud.state,b=q&&pgFix((q.settings||{}).prog),p=pgBack(pgFix(S.settings.prog),a&&b?pgMerge(a,b,1,2,()=>null):a||b,uid());if(p)S.settings.prog=p}
 const now=Date.now(),have=new Set();rvList(S).forEach(([t,k,x])=>{const id=t+':'+k;have.add(id);delete S.tomb[id];rvSetMt(S,t,k,x,now)});
 if(cloud&&cloud.updated>(S.sync.base||0)){rvList(cloud.state).forEach(([t,k])=>{const id=t+':'+k;if(!have.has(id))S.tomb[id]=now});S.sync.base=cloud.updated}
 delete S.sync.take;syncConf=[];save();saveFlush();applyTheme();render();try{if(typeof setupRemind==='function')setupRemind()}catch(e){}
 if(!syncOn())return'ok';await push();for(let i=0;i<80&&syncBusy;i++)await new Promise(q=>setTimeout(q,100));return S.dirty?'wait':'ok'}
async function cloudVersions(){if(!syncOn()){toast('Сначала войди в аккаунт');return}let r;try{r=await api('/api/versions')}catch(e){toast('Нет связи с сервером');return}if(r.status!==200){toast('Сервер не отдал копии');return}
 const V=(r.body&&r.body.versions)||[];
 sheet(`<h2>Копии в облаке</h2><div class="mut sm">Сервер хранит копии за 30 дней: самые свежие и по одной на каждый день. Выбери, на какую вернуться.</div>${V.length?`<div class="list" style="margin-top:8px">${V.map((v,i)=>`<div class="row"><div class="sp"><b>${esc(bkWhen(v.updated))}</b><div class="mut xs">${esc(srcName(v.src))} · тренировок ${v.info.hist||0} · замеров ${v.info.meas||0} · дней питания ${v.info.food||0}</div></div>${i?`<button class="pill acc" data-cv="${v.updated}">Вернуть</button>`:'<span class="pill">сейчас</span>'}</div>`).join('')}</div>`:'<div class="mut sm" style="margin-top:12px">Копий пока нет: появятся после следующей синхронизации.</div>'}<button class="btn sec" data-close style="margin-top:12px">Закрыть</button>${V.length?'<button class="lnk danger" id="cvDel" style="display:block;margin:14px auto 0">Удалить все копии</button>':''}`,
  el=>el.addEventListener('click',async e=>{if(e.target.closest('#cvDel'))return cvWipe();const b=e.target.closest('[data-cv]');if(!b)return;closeSheet();const what=await askRestore();if(!what)return;
   if(what==='set'){let g;try{g=await api('/api/versions/'+b.dataset.cv)}catch(x){toast('Нет связи с сервером');return}if(g.status!==200||!g.body||!g.body.state){toast('Копия не нашлась');return}restoreSettings(g.body.state);await push();toast('Настройки возвращены');return}
   if(!(await ask('Вернуть данные на '+bkWhen(+b.dataset.cv)+'? Всё записанное позже уйдёт в историю копий, его можно будет вернуть так же.','Вернуть')))return;
   let g;try{g=await api('/api/versions/'+b.dataset.cv)}catch(x){toast('Нет связи с сервером');return}if(g.status!==200||!g.body||!g.body.state){toast('Копия не нашлась');return}
   const d=copyClean(g.body.state);if(!d){toast('Копия не читается');return}toast(copyDone(await copyApply(d,{active:true}),'Данные возвращены'))}))}

/* 6.28: удалённое и личное не обязано лежать в копиях ещё месяц */
async function cvWipe(){if(!(await ask('Удалить с сервера все копии и список правок ИИ? Вернуться к прежним данным и отменить правки будет нельзя. Сами данные останутся.','Удалить')))return;
 let r;try{r=await api('/api/versions',{method:'DELETE'})}catch(e){toast('Нет связи с сервером');return}toast(r.status===200?'Копии удалены':'Не получилось, попробуй позже')}
/* правки ИИ: что изменила каждая, отмена на 30 дней */
async function aiEdits(){if(!syncOn()){toast('Сначала войди в аккаунт');return}if(S.dirty)await push();let r;try{r=await api('/api/ai-edits')}catch(e){toast('Нет связи с сервером');return}if(r.status!==200){toast('Сервер не отдал правки');return}
 const E=(r.body&&r.body.edits)||[];
 sheet(`<h2>Правки ИИ</h2><div class="mut sm">Всё, что за 30 дней поменял твой ИИ через MCP и что записал ИИ NookFit с твоего согласия. Отмена возвращает как было, но не трогает то, что ты сам поменял позже.</div>${E.length?E.map(e=>`<div class="card" style="background:var(--card2);margin-top:10px"><div class="row"><div class="sp"><b>${esc(AI_TOOL[e.tool]?'ИИ '+AI_TOOL[e.tool]:e.tool)}</b><div class="mut xs">${esc(bkWhen(e.ts))} · изменений ${e.count}</div></div>${e.undone?'<span class="pill">отменено</span>':`<button class="pill acc" data-aiu="${e.id}">Отменить</button>`}</div><div class="mut xs" style="margin-top:6px;white-space:pre-line">${esc(e.lines.join('\n'))}</div></div>`).join(''):'<div class="mut sm" style="margin-top:12px">Пока ИИ ничего не менял.</div>'}<button class="btn sec" data-close style="margin-top:12px">Закрыть</button>`,
  el=>el.addEventListener('click',async e=>{const b=e.target.closest('[data-aiu]');if(!b)return;b.disabled=true;let u;try{u=await api('/api/ai-edits/'+b.dataset.aiu+'/undo',{method:'POST'})}catch(x){toast('Нет связи с сервером');b.disabled=false;return}
   if(u.status!==200){toast('Не получилось отменить');b.disabled=false;return}await pull(true);const d=u.body||{};toast(d.already?'Уже отменено':d.done?'Отменено: '+d.done+(d.skipped?', не тронуто '+d.skipped+' (ты менял позже)':''):'Не отменено. '+(d.why||'Ты менял это позже, оставлено как есть'));aiEdits()}))}
document.addEventListener('click',e=>{if(e.target.closest('#trashBtn'))trashSheet();else if(e.target.closest('#cvBtn'))cloudVersions();else if(e.target.closest('#aiEdBtn'))aiEdits()});
