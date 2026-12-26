'use strict';
/* ===== «Аккаунт»: разделы «Данные» и «Помощь» (5.80) =====
   «Данные»: копии и корзина (карточка из «Облако и ИИ»), выгрузка в таблицу (CSV), удаление аккаунта.
   «Помощь»: справка, сообщение о проблеме, «О приложении» (перенесено из настроек). */
/* название, которое начинается с =, +, - или @, Excel счёл бы формулой: апостроф оставляет его текстом. Числа не трогаем */
const csvCell=v=>{v=v==null?'':String(v);if(/^[=+\-@\t\r]/.test(v)&&!/^-?\d+(,\d+)?$/.test(v))v="'"+v;return/[";\r\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
const csvNum=v=>v==null||v===''||!isFinite(+v)?'':String(+v).replace('.',',');
/* разделитель «;» и запятая в дробях: так таблицу сразу открывают Excel и Google Таблицы с русскими настройками */
function csvMake(rows){return'\ufeff'+rows.map(r=>r.map(csvCell).join(';')).join('\r\n')}
function csvRows(kind){
 if(kind==='hist'){const R=[['Дата','Тренировка','Минут','Ккал','Упражнение','Подход','Повторы','Вес, кг','Тяжесть 1–10']];
  S.hist.forEach(h=>(h.ex||[]).forEach(e=>{const E=EX(e.id);(e.sets||[]).forEach((s,i)=>R.push([h.date,h.title||'',h.dur?Math.round(h.dur/60):'',h.kcal||'',E?E.n:e.id,i+1,csvNum(s.reps),csvNum(s.w),csvNum(s.rpe)]))}));return R}
 if(kind==='meas'){const K=Object.keys(MKEYS);const R=[['Дата',...K.map(k=>MKEYS[k][0]+', '+MKEYS[k][1])]];
  S.meas.slice().sort((a,b)=>a.date<b.date?-1:1).forEach(m=>{if(K.some(k=>m[k]!=null))R.push([m.date,...K.map(k=>csvNum(m[k]))])});return R}
 const f=typeof foodState==='function'?foodState():{days:{}};const R=[['Дата','Время','Название','Ккал','Белки, г','Жиры, г','Углеводы, г','Вода за день, мл']];
 Object.keys(f.days).sort().forEach(d=>{const x=f.days[d];(x.items||[]).forEach(i=>R.push([d,i.t||'',i.n||'',csvNum(i.kcal),csvNum(i.p),csvNum(i.f),csvNum(i.c),'']));if(x.water)R.push([d,'','Вода','','','','',csvNum(x.water)])});return R}
const CSV_K=[['hist','Тренировки','каждый подход отдельной строкой','🏋','#5b6cf0'],['meas','Вес и замеры','по датам','⚖','#35c26b'],['food','Питание','записи еды и вода по дням','🥗','#f5a623']];
async function csvSave(kind){const R=csvRows(kind);if(R.length<2){toast('Пока нечего выгружать');return}const name='nookfit-'+kind+'-'+today()+'.csv',t=csvMake(R);
 return fileOut(name,t,'text/csv','Таблица')}
function csvSheet(){sheet(`<h2>Выгрузить в таблицу</h2><div class="mut sm">Файл открывается в Excel и Google Таблицах.</div><div class="list" style="margin-top:10px">${CSV_K.map(k=>`<button class="srow" data-csv="${k[0]}" style="width:100%;text-align:left;color:inherit;font:inherit;background:none;border:0;cursor:pointer"><span class="sgi" style="--c:${k[4]}">${k[3]}</span><div class="sp"><b>${k[1]}</b><div class="mut xs">${k[2]} · строк: ${csvRows(k[0]).length-1}</div></div><span class="mut">›</span></button>`).join('')}</div><button class="btn sec" data-close style="margin-top:12px">Закрыть</button>`,el=>el.addEventListener('click',e=>{const b=e.target.closest('[data-csv]');if(b)csvSave(b.dataset.csv)}))}
async function accDelete(){if(!(await ask('Удалить аккаунт и все данные на сервере? Это нельзя отменить. Данные на этом телефоне останутся.','Удалить навсегда')))return;const r=await api('/api/account',{method:'DELETE'});if(r.status===200){const u=syncOwner();S.sync={url:'',token:'',base:0};if(u)S.sync.last={email:u.email,name:u.name};persist();render();toast('Аккаунт удалён')}else toast('Не получилось, попробуй позже')}
function renderData(){const b=$('dataBox');if(!b)return;const g=!!(S.sync&&S.sync.google);
 b.innerHTML=`<h2>Таблица</h2><div class="mut sm" style="margin-top:4px">Тренировки, вес и питание файлом, чтобы открыть на компьютере или показать тренеру и врачу.</div><button class="btn sec" id="csvBtn" style="margin-top:12px">Выгрузить в таблицу</button>
 ${g?`<h2 style="margin-top:20px">Аккаунт на сервере</h2><div class="mut sm" style="margin-top:4px">Удаление стирает копию твоих данных на сервере. На этом телефоне всё останется.</div><button class="btn sec" id="accDel" style="margin-top:12px;color:#ef5350">Удалить аккаунт</button>`:''}`;
 $('csvBtn').onclick=csvSheet;if($('accDel'))$('accDel').onclick=accDelete}
function renderHelp(){const b=$('helpBox');if(!b)return;const row=(k,ic,c,n,s)=>`<button class="srow" data-help="${k}"${k==='pp'?' data-pp':''} style="width:100%;text-align:left;color:inherit;font:inherit;background:none;border:0;cursor:pointer"><span class="sgi" style="--c:${c}">${ic}</span><div class="sp"><b>${n}</b><div class="mut xs">${s}</div></div><span class="mut">›</span></button>`;
 b.innerHTML=`<div class="card"><div class="list">${row('how','💡','#f5a623','Как всё устроено','разделы с описанием и шагами')}${row('glos','📖','#35c26b','Словарик','подход, повтор, суперсет и другие слова')}${row('sup','✉️','#5b6cf0','Написать в поддержку','ошибка, предложение или вопрос; можно приложить отладку')}${row('bug','🔧','#8b93a1','Как записать отладку','включить журнал, повторить и отправить его')}${row('pp','📋','#3a9be8','Конфиденциальность','какие данные хранятся и где')}</div></div>
 <div class="card"><h2>О приложении</h2><div class="mut sm" style="margin-top:8px">NookFit ${APP_VER}</div><div class="mut xs" style="margin-top:4px">Тренировки дома, питание и здоровье в одном месте. Данные хранятся на твоём телефоне и в твоём облаке NookFit.</div><details style="margin-top:8px"><summary class="mut xs" style="cursor:pointer">Лицензии открытых компонентов</summary><div class="mut xs" style="margin-top:6px">В приложении используются открытые компоненты, их лицензии требуют сохранять это уведомление: react-body-highlighter (MIT License, © 2020 GV79), MediaPipe (Apache License 2.0)${/* в APK 3D нет (app/build/prepare.py) */M3D.three?', three.js (MIT License, © 2010–2024 three.js authors). 3D-фигура построена на базовой модели MakeHuman (CC0)':''}.</div><button class="lnk" data-lic style="margin-top:6px">Все лицензии целиком ›</button></details></div>`}
/* список с текстами лежит в самом приложении: лицензии Capacitor и плагинов дописывает сборка (app/build/licenses.mjs) */
document.addEventListener('click',async e=>{if(!e.target.closest||!e.target.closest('[data-lic]'))return;let t='';try{const r=await fetch('LICENSES.txt');if(r.ok)t=await r.text()}catch(x){}if(!t){toast('Список лицензий не открылся');return}
 sheet(`<h2>Лицензии</h2><pre id="licT" class="mut xs" style="white-space:pre-wrap;overflow-wrap:anywhere;font-family:inherit;margin:10px 0">${esc(t)}</pre><button class="btn sec" data-close>Закрыть</button>`)});
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('#helpBox [data-help]');if(!b)return;const k=b.dataset.help;
 if(k==='how'){if(typeof sumHelp==='function')sumHelp()}else if(k==='bug'){if(typeof helpBug==='function')helpBug();else openStg('Отладка')}else if(k==='glos'){if(typeof glosSheet==='function')glosSheet('')}});
{const rm=renderMe;renderMe=function(){rm.apply(this,arguments);try{renderData();renderHelp()}catch(e){}}}
/* ===== 6.28: где выполнен вход. Потерянный или проданный телефон можно закрыть с другого: раньше для этого пришлось бы удалять аккаунт ===== */
const sessDay=t=>{const d=ds(new Date(t));return d===today()?'сегодня':d===ds(new Date(Date.now()-864e5))?'вчера':dfull(d)};
async function sessSheet(){let r;try{r=await api('/api/sessions')}catch(e){toast('Нет связи с сервером');return}if(r.status!==200||!r.body||!Array.isArray(r.body.sessions)){toast('Сервер не отдал список устройств');return}
 const L=r.body.sessions,other=L.filter(x=>!x.cur).length,ai=r.body.mcpSeen;
 sheet(`<h2>Где выполнен вход</h2><div class="mut sm">Потерял или продал телефон? Выйди на нём отсюда: новых данных он больше не получит. Записи, которые на нём уже есть, там останутся.</div>
 <div class="list" style="margin-top:8px" id="seL">${L.map(x=>`<div class="row"><div class="sp"><b>${esc(x.dev||'Устройство')}</b><div class="mut xs">${x.cur?'это устройство':'последний раз: '+esc(sessDay(x.seen))}${x.first?' · вход: '+esc(sessDay(x.first)):''}</div></div>${x.cur?'':`<button class="pill" data-sex="${esc(x.id)}">Выйти</button>`}</div>`).join('')}
 <div class="row"><div class="sp"><b>ИИ по адресу MCP</b><div class="mut xs">${ai?'последний раз: '+esc(bkWhen(ai)):/* до 6.28 обращения не записывались: «не подключался» было бы неправдой */'данных о подключении нет'}</div></div></div></div>
 ${other?'<button class="btn" id="seAll" style="margin-top:14px">Выйти на остальных устройствах</button>':'<div class="mut sm" style="margin-top:12px">На других устройствах входа нет.</div>'}<button class="btn sec" data-close style="margin-top:12px">Закрыть</button>`,
  el=>{el.querySelector('#seL').onclick=e=>{const b=e.target.closest('[data-sex]');if(b)sessClose(b.dataset.sex,L.find(x=>x.id===b.dataset.sex).dev)};const a=el.querySelector('#seAll');if(a)a.onclick=()=>sessClose()})}
/* на том устройстве был виден и адрес MCP: пока он прежний, по нему читают данные и без входа */
async function sessClose(id,dev){if(!(await ask(id?'Выйти на устройстве «'+esc(dev||'Устройство')+'»?':'Выйти на всех устройствах, кроме этого?','Выйти')))return;
 let r;try{r=await api(id?'/api/sessions/'+id:'/api/auth/logout-all',{method:id?'DELETE':'POST'})}catch(e){toast('Нет связи с сервером');return}if(r.status!==200){toast('Не получилось, попробуй позже');return}
 toast('Готово, вход закрыт');if(await ask('Сменить и адрес MCP? Он был виден на том устройстве, по нему можно прочитать данные. В настройках своего ИИ нужно будет вставить новый адрес.','Сменить адрес','Оставить прежний')){
  let m;try{m=await api('/api/mcp/rotate',{method:'POST'})}catch(e){}if(m&&m.status===200&&m.body&&m.body.mcp){S.sync.mcp=m.body.mcp;persist();toast('Адрес MCP сменён')}else toast('Адрес сменить не получилось: попробуй в «Облако и ИИ»')}
 if($('cloudBox')&&view==='me')renderCloud();sessSheet()}
/* свой сервер: отдельный адрес MCP вместо токена сервера. Спрашиваем один раз, старый сервер его не знает */
let ownMcp='';
async function ownMcpGet(){const t=S.sync.token;if(!syncOn()||S.sync.google||S.sync.mcp||S.sync.out||ownMcp===t)return;ownMcp=t;try{const r=await api('/api/me');if(r.status===200&&r.body&&/^\w{40}$/.test(r.body.mcp||'')&&S.sync.token===t){S.sync.mcp=r.body.mcp;persist();renderCloud()}}catch(e){ownMcp=''}}
{const f=renderCloud;renderCloud=function(){const r=f.apply(this,arguments);try{const b=$('aiEdBtn');if(b&&syncOn()){
  if(S.sync.google)b.insertAdjacentHTML('afterend','<button class="btn sec" id="seBtn" style="margin-top:12px">Где выполнен вход</button>');else ownMcpGet();
  if(S.sync.fill>=70&&!S.sync.big)b.insertAdjacentHTML('beforebegin',`<div class="tip" id="clFill" style="margin-top:12px">Место в облаке занято на ${Math.min(100,Math.round(S.sync.fill))}%. <button class="lnk" id="clFillB">Что занимает место</button></div>`)}}catch(e){}return r}}
document.addEventListener('click',e=>{if(!e.target.closest)return;if(e.target.closest('#seBtn'))sessSheet();else if(e.target.closest('#clFillB'))syncBigSheet(true)});
