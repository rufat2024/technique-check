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
 b.innerHTML=`<div class="card"><div class="list">${row('how','💡','#f5a623','Как всё устроено','разделы с описанием и шагами')}${row('glos','📖','#35c26b','Словарик','подход, повтор, суперсет и другие слова')}${row('bug','🔧','#8b93a1','Сообщить о проблеме','включить журнал, повторить и отправить его')}${row('pp','📋','#3a9be8','Конфиденциальность','какие данные хранятся и где')}</div></div>
 <div class="card"><h2>О приложении</h2><div class="mut sm" style="margin-top:8px">NookFit ${APP_VER}</div><div class="mut xs" style="margin-top:4px">Тренировки дома, питание и здоровье в одном месте. Данные хранятся на твоём телефоне и в твоём облаке NookFit.</div><details style="margin-top:8px"><summary class="mut xs" style="cursor:pointer">Лицензии открытых компонентов</summary><div class="mut xs" style="margin-top:6px">В приложении используются открытые компоненты, их лицензии требуют сохранять это уведомление: react-body-highlighter (MIT License, © 2020 GV79), MediaPipe (Apache License 2.0), three.js (MIT License, © 2010–2024 three.js authors). 3D-фигура построена на базовой модели MakeHuman (CC0).</div></details></div>`}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('#helpBox [data-help]');if(!b)return;const k=b.dataset.help;
 if(k==='how'){if(typeof sumHelp==='function')sumHelp()}else if(k==='bug'){if(typeof helpBug==='function')helpBug();else openStg('Отладка')}else if(k==='glos'){if(typeof glosSheet==='function')glosSheet('')}});
{const rm=renderMe;renderMe=function(){rm.apply(this,arguments);try{renderData();renderHelp()}catch(e){}}}
