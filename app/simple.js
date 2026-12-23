/* NookFit 5.73, простой режим: разделы приложения включаются и выключаются. Новичок в мастере выбирает, с чего начать,
   остальное включает позже: Настройки, «Разделы». Выключенный раздел только скрыт, его данные не удаляются.
   Хранится в S.settings.sect {eat,hl,hab,life,ana}; ключа нет или значение не false: раздел показан (у прежних пользователей всё как было). */
const SECTS=[['eat','Питание','калории, вода, штрихкод','🥗','#f2a33c'],['hl','Здоровье','шаги, сон, пульс с браслета','❤','#f0564f'],['hab','Привычки','полезные и вредные, серии','🌿','#35c26b'],['life','Самочувствие','настроение, цикл','😊','#f5a623'],['ana','Анализ','связи и причины застоя','📊','#8b6cf0']];
function sectOn(k){const s=S.settings.sect;return!s||s[k]!==false}
function sectSet(k,on){const s=S.settings.sect=S.settings.sect||{};s[k]=!!on;save();sectApply()}
/* с чего начинает новичок: питание сразу только тем, кто пришёл менять вес */
function sectStart(goal){return new Set(goal==='lose'||goal==='muscle'?['eat']:[])}
function sectApply(){SECTS.forEach(s=>document.body.classList.toggle('no-'+s[0],!sectOn(s[0])));
 /* открытая вкладка выключена: уходим на «Сводку» */if((view==='eat'&&!sectOn('eat'))||(view==='hl'&&!sectOn('hl'))){show('sum');render()}}
function sectRows(has){return SECTS.map(s=>`<div class="srow"><span class="sgi" style="--c:${s[4]}">${s[3]}</span><div class="sp"><b>${s[1]}</b><div class="mut xs">${s[2]}</div></div><button class="tg ${has(s[0])?'on':''}" data-sct="${s[0]}" role="switch" aria-checked="${has(s[0])}" aria-label="${s[1]}"></button></div>`).join('')}
const SECT_FIX=`<div class="srow"><span class="sgi" style="--c:#5b6cf0">🏋</span><div class="sp"><b>Тренировки и Сводка</b><div class="mut xs">есть всегда</div></div></div>`;
function sectSheet(){const draw=()=>sheet(`<h2 style="margin-bottom:4px">Разделы</h2><div class="mut sm">Выключенный раздел скрыт с экранов. Его данные не удаляются.</div><div class="card" style="margin-top:12px">${SECT_FIX}${sectRows(sectOn)}</div><button class="btn sec" id="sctAll" style="margin-top:12px">Показать всё</button><button class="btn" id="sctOk" style="margin-top:8px">Готово</button>`,el=>{
  el.onclick=e=>{const b=e.target.closest('[data-sct]');if(b){sectSet(b.dataset.sct,!sectOn(b.dataset.sct));draw();return}
   if(e.target.id==='sctAll'){delete S.settings.sect;save();sectApply();draw();return}if(e.target.id==='sctOk'){closeSheet();render();if($('stg').classList.contains('on'))renderSet()}}});draw()}
{const r0=render;render=function(){r0.apply(this,arguments);try{sectApply.busy||(sectApply.busy=1,sectApply(),sectApply.busy=0)}catch(e){sectApply.busy=0}}}
{const rs=renderSet;renderSet=function(){rs.apply(this,arguments);try{const w=document.querySelector('#stg .wrap');if(w&&!w.querySelector('#stSect')){const off=SECTS.filter(s=>!sectOn(s[0])).length;
  w.insertAdjacentHTML('afterbegin',`<button class="card" id="stSect" style="display:flex;align-items:center;gap:10px;width:100%;text-align:left;color:inherit;font:inherit;cursor:pointer"><span class="sp"><b>Разделы</b><div class="mut xs">${off?'скрыто: '+off+' из '+SECTS.length:'показаны все'}</div></span><span class="mut">›</span></button>`);w.querySelector('#stSect').onclick=sectSheet}}catch(e){}}}

/* ===== «Твой результат» на последнем шаге мастера: цель и дата при обычном темпе ===== */
function onbResHtml(){const G=+S.settings.goalWeight||0,cw=curWeight(),goal=S.profile.goal,dk=Object.keys(S.week).filter(x=>S.week[x]);
 const mins=dk.length*(typeof OB!=='undefined'&&OB.d&&+OB.d.dur||0);
 const tile=(c,t,v,s)=>`<div class="fat" style="--c:${c}"><div class="mut xs" style="font-weight:600">${t}</div><b style="font-size:20px;display:block;margin-top:4px">${v}</b><div class="mut xs">${s}</div></div>`;
 let T='';
 if(G&&cw&&(goal==='lose'||goal==='muscle')&&(goal==='lose'?G<cw:G>cw)){/* темп обещаем тот, что даёт норма калорий из «Питания» (расход минус норма), а не круглые 0,75% веса */let rate=goal==='lose'?cw*.75/100:.25,kc=0;if(goal==='lose')try{const fa=foodAuto();kc=fa.kcal;const bmr=Math.round(foodBmr()),df=bmr*1.4-kc;if(df>0)rate=Math.max(.1,Math.min(rate,df*7/7700))}catch(e){}const left=Math.abs(G-cw),wk=Math.max(1,Math.ceil(left/rate)),eta=dShift(today(),wk*7);
  T=tile('#3bb273','Сейчас',num(cw)+' кг','по анкете')+tile('#5b6cf0','Цель',num(G)+' кг','осталось '+num(left.toFixed(1))+' кг')+tile('#f5a623','Темп',(goal==='lose'?'−':'+')+num(rate.toFixed(1))+' кг',kc?'в неделю при норме '+kc.toLocaleString('ru-RU')+' ккал':'в неделю, обычный')+tile('#ec6ead','Прогноз',glDate(eta),'через '+wk+' нед.');
  T=`<div class="grid2" id="obRes" style="margin-top:14px">${T}</div><div class="mut xs" style="margin-top:6px">Дата примерная. Она уточнится по твоим взвешиваниям на экране «Цель».</div>`}
 else if(dk.length)T=`<div class="grid2" id="obRes" style="margin-top:14px">${tile('#5b6cf0','Тренировок',dk.length,'в неделю')}${mins?tile('#f5a623','Времени','~'+mins+' мин','в неделю'):tile('#3bb273','Цель',GOALS[goal]||'форма','из анкеты')}</div>`;
 return T}
