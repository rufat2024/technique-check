'use strict';
/* ===== 6.27: облако, которое встало: что случилось и что сделать; вход под другим аккаунтом; стирание данных с телефона ===== */
/* почему облако не обновляется: [заголовок, пояснение, кнопка, действие]; null — всё идёт как надо */
function syncTrouble(){if(!syncOn())return null;const y=S.sync,own='Записи целы и лежат на телефоне.';
 if(y.out)return y.google?['Облако не обновляется','Аккаунт просит войти заново. '+own,'Войти заново','login']:['Облако не обновляется','Твой сервер не принимает токен. '+own,'Проверить токен','cloud'];
 if(y.big&&S.dirty)return['Данные не помещаются в облако','Новые записи остаются только на телефоне: здесь они целы.','Что сделать','big'];
 if(S.dirty&&y.at&&Date.now()-y.at>864e5&&syncBad())return['Облако не обновлялось: последний раз '+bkWhen(y.at),syncMsg+'. '+own,'Повторить','now'];return null}
function syncCardHtml(x){return`<div class="card syncErr" role="status" style="border:2px solid var(--warn)"><b>⚠️ ${esc(x[0])}</b><div class="mut sm" style="margin-top:4px">${esc(x[1])}</div><button class="btn s" data-syfix="${x[3]}" style="margin-top:10px">${esc(x[2])}</button></div>`}
/* карточка вверху «Сводки» (на любой её вкладке) и в «Облако и ИИ» */
function syncCards(){const x=syncTrouble(),h=x?syncCardHtml(x):'';[['#sumPage .sban','#sumPage'],['#cloudBox>.row','#cloudBox']].forEach(([at,box])=>{const b=document.querySelector(box),a=document.querySelector(at);if(!b||!a)return;const o=b.querySelector('.syncErr');if(o){if(x&&o.dataset.h===h)return;o.remove()}
 if(x){a.insertAdjacentHTML('afterend',h);a.nextElementSibling.dataset.h=h}})}
{const f=window.renderSum;window.renderSum=function(){const r=f.apply(this,arguments);try{syncCards()}catch(e){}return r}}
document.addEventListener('click',async e=>{const b=e.target.closest&&e.target.closest('[data-syfix]');if(!b)return;const k=b.dataset.syfix;
 if(k==='login'){b.disabled=true;try{await googleLogin()}finally{b.disabled=false;updSync();if(view==='me')renderCloud()}}
 else if(k==='cloud')tipGo('go:cloud');else if(k==='big')syncBigSheet();else{toast('Обновляю облако…');const ok=await pull();toast(ok?'Облако обновлено':syncMsg||'Не получилось')}});

/* данных больше, чем принимает облако: что занимает место и чем помочь */
function syncBigSheet(near){const o=forServer(),mb=n=>num((n/1048576).toFixed(2))+' МБ',L=[['photos','Фото прогресса'],['food','Питание'],['hist','Тренировки'],['health','Здоровье'],['himp','Загруженная история'],['trash','Корзина'],['dbgLog','Журнал отладки']].map(([k,n])=>[n,o[k]?JSON.stringify(o[k]).length:0]).filter(x=>x[1]>20000).sort((a,b)=>b[1]-a[1]).slice(0,4);
 const btn=(k,t,d,c)=>`<button class="btn ${c||'sec'}" data-big="${k}" style="margin-top:12px">${t}</button>${d?`<div class="mut xs" style="margin-top:4px">${d}</div>`:''}`;
 sheet(`<h2>${near?'Место в облаке заканчивается':'Данные не помещаются в облако'}</h2><div class="mut sm">У облака есть предел размера. ${near?'Пока всё сохраняется. Когда место кончится, новые записи останутся только на телефоне.':'На телефоне всё сохраняется как обычно, но в облако и на другие телефоны новые записи не уходят.'}</div>${L.length?`<div class="mut sm" style="margin-top:8px">Больше всего занимают: ${L.map(x=>x[0].toLowerCase()+' '+mb(x[1])).join(', ')}.</div>`:''}
 ${btn('file','Сохранить копию в файл','Чтобы данные не остались только на этом телефоне.',' ')}${o.photos?btn('ph','Убрать фото прогресса из облака','На телефоне фото останутся.'):''}${(S.trash||[]).length?btn('trash','Открыть корзину'):''}${S.dbgLog&&S.dbgLog.data?btn('dbg','Убрать журнал отладки'):''}${near?'':btn('try','Попробовать ещё раз')}<button class="btn sec" data-close style="margin-top:12px">Закрыть</button>`,
 el=>el.addEventListener('click',async e=>{const b=e.target.closest('[data-big]');if(!b)return;const k=b.dataset.big;if(k==='file'){closeSheet();$('exp').onclick();return}if(k==='trash')return trashSheet();
  if(k==='ph'){S.share.photos=false;save()}if(k==='dbg'){S.dbgLog={ts:Date.now()};save()}delete S.sync.big;closeSheet();toast('Отправляю в облако…');await push();render();toast(S.dirty?syncMsg||'Не получилось':'Облако обновлено')}))}

/* ---------- вход: чьи данные на телефоне и что с ними будет ---------- */
const syncCount=s=>{const f=Object.values((s.food&&s.food.days)||{}).filter(d=>d&&((d.items||[]).length||d.water>0)).length;const L=[];const a=(n,...w)=>{if(n)L.push(n+' '+plur(n,...w))};
 a((s.hist||[]).length,'тренировка','тренировки','тренировок');a((s.meas||[]).length,'замер','замера','замеров');a(f,'день питания','дня питания','дней питания');return L.join(', ')||'записей нет'};
/* was: прежний владелец данных на телефоне, если входит другой человек. Ответ: merge, server, local или '' (окно закрыли) */
async function loginAsk(b,was){const me=(b.user&&(b.user.email||b.user.name))||'этот аккаунт';let info='';
 if(b.hasState){try{const r=await netJson(SERVER+'/api/state',{headers:{Authorization:'Bearer '+b.token}},8000);if(r.status===200&&r.body&&r.body.state)info=syncCount(r.body.state)}catch(e){}if(b.updated)info+=(info?', ':'')+'обновлено '+bkWhen(b.updated)}
 const from=was?was.email:'';const T=was?`<h2>Это другой аккаунт</h2><div class="mut sm">На телефоне данные <b>${esc(from)}</b>: ${esc(syncCount(S))}.</div><div class="mut sm" style="margin-top:4px">В аккаунте <b>${esc(me)}</b>: ${b.hasState?esc(info||'есть данные'):'пока пусто'}.</div>${S.dirty?`<div class="tip" style="margin-top:8px">Последние изменения с телефона могли не уйти в аккаунт ${esc(from)}.</div>`:''}`
  :`<h2>В аккаунте уже есть данные</h2><div class="mut sm">В аккаунте <b>${esc(me)}</b>: ${esc(info||'есть данные')}.</div><div class="mut sm" style="margin-top:4px">На телефоне: ${esc(syncCount(S))}. Что сделать?</div>`;
 const btn=(h,t,d,c)=>`<button class="btn ${c}" data-h="${h}" style="margin-top:14px">${t}</button><div class="mut xs" style="margin-top:4px">${d}</div>`;
 const B=was?(b.hasState?[btn('server','Взять данные из аккаунта',`Данные ${esc(from)} сотрутся с этого телефона, в своём аккаунте они останутся.`,''),btn('merge','Объединить',`Данные ${esc(from)} с телефона добавятся в аккаунт ${esc(me)} и останутся там.`,'sec'),btn('local','Оставить с телефона',`Данные ${esc(from)} заменят всё, что есть в аккаунте ${esc(me)}.`,'sec')]
   :[btn('server','Начать с чистого листа',`Данные ${esc(from)} сотрутся с этого телефона, в своём аккаунте они останутся.`,''),btn('local','Перенести данные с телефона',`Всё, что есть на телефоне, вместе с личными разделами, окажется в аккаунте ${esc(me)}.`,'sec')])
  :[btn('merge','Объединить','Записи с телефона и из аккаунта сложатся, ничего не потеряется.',''),btn('server','Взять из аккаунта','Данные на телефоне заменятся данными аккаунта.','sec'),btn('local','Оставить с телефона','Данные аккаунта заменятся данными телефона.','sec')];
 for(;;){const how=await new Promise(res=>{sheet(T+B.join('')+'<button class="btn sec" data-close style="margin-top:18px">Не входить</button>',el=>el.addEventListener('click',e=>{const x=e.target.closest('[data-h]');if(x){ASK_R=null;closeSheet();res(x.dataset.h)}}));ASK_R=()=>res('')});
  if(was&&how==='server'&&S.dirty&&!(await ask('Последние изменения '+esc(from)+' не ушли в облако. Если стереть данные, они пропадут.','Стереть всё равно','Назад')))continue;return how}}
function logoutSheet(){sheet(`<h2>Выйти из аккаунта?</h2><button class="btn" id="loGo" style="margin-top:14px">Выйти</button><div class="mut xs" style="margin-top:4px">Данные на телефоне останутся, синхронизация остановится.</div><button class="btn sec" id="loWipe" style="margin-top:14px">Выйти и стереть данные с телефона</button><div class="mut xs" style="margin-top:4px">Подойдёт, если телефоном будет пользоваться другой человек. В аккаунте всё останется.</div><button class="btn sec" data-close style="margin-top:18px">Отмена</button>`,
 el=>{el.querySelector('#loGo').onclick=()=>{closeSheet();googleLogout()};el.querySelector('#loWipe').onclick=async()=>{closeSheet();if(await ask('Стереть с телефона все записи, фото и авто-копии? Вернуть их можно будет только из аккаунта.','Стереть'))googleLogout(true)}})}
/* стереть всё личное с телефона: записи, авто-копии, фото, миниатюры еды, журналы. Справочники и обновления остаются */
const WIPE_LS=['podhod-v1','podhod-snapth','podhod-thq','podhod-thmig','podhod-thdel','podhod-snapup','podhod-phdel','podhod-dbg','podhod-errs','podhod-evs','podhod-debug','podhod-set','podhod-set-result','podhod-chk-hr','podhod-bkat','podhod-idb','nf-snap-at','nf-ana-seen'];
async function phoneWipe(){/* служба пульса отдаёт накопленное до стирания, иначе замеры прежнего человека придут новому */
 try{if(HBG()&&hbgOn())await hbgSync()}catch(e){}
 /* подход, отдых и таймер кардио прежнего человека не должны всплыть у нового */try{if(typeof SR==='object'&&SR)srStop();srFree();stopRest();bkReset();if(S.active){S.active=null;closeWorkout();wake(false)}}catch(e){}clearTimeout(pushT);clearTimeout(saveT);saveQ=false;
 S=hydrate(defaults());S.updated=Date.now();skinOnce();lastJ='';try{localStorage.removeItem(KEY);WIPE_LS.forEach(k=>localStorage.removeItem(k))}catch(e){}
 try{for(let i=0;i<50&&DBS.busy;i++)await new Promise(r=>setTimeout(r,100));DBS.next=null;DBS.last=null;DBS.snapT=0;await DBS.wipe()}catch(e){}
 try{await phTx('readwrite',s=>s.clear());PH.list=[]}catch(e){}
 DT.v=0;DT.t='';
 syncConf=[];try{THS.miss.clear()}catch(e){}persist();applyTheme();try{setupRemind()}catch(e){}try{if(HBG())await hbgSync()}catch(e){}render()}
