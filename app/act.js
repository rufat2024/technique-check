/* NookFit 6.33: «Спорт и занятия» (t:'act' в справочнике): плавание, футбол, йога, уборка. Запись одним окном: что, сколько минут, насколько тяжело.
   Расход: MET занятия × вес × время (MET из Compendium of Physical Activities 2024), оценка «легко» и «тяжело» меняет его на пятую часть.
   Запись обычная (S.hist, log:1): правится, удаляется и сверяется с браслетом так же, как остальные. Шаги прогулки и уборки второй раз не считаются (actSteps в app.js). */
const ACT_RT=[[3,'Легко','дышу спокойно'],[6,'Обычно','дышу чаще, но говорю'],[9,'Тяжело','говорить трудно']];
let ACF=null;
/* бег и велосипед уже есть в справочнике как кардио: здесь их тоже ищут */
const ACT_X={x_trail_running_walking:'🏃',x_bicycling:'🚴'};
const actIco=e=>e.ic||ACT_X[e.id]||'🏃';
const actAll=()=>allEx().filter(e=>e.t==='act'||ACT_X[e.id]).sort((a,b)=>(ACT_X[b.id]?1:0)-(ACT_X[a.id]?1:0));
/* сначала то, что человек уже записывал, свежее выше */
function actList(q){const L=actAll(),at={};S.hist.forEach((h,i)=>(h.ex||[]).forEach(e=>{at[e.id]=i+1}));
 if(q&&q.trim())return libFilter(L,{q,fav:false,own:false,mine:false,t:[],m:[],eq:[]});
 return L.map((e,i)=>[e,i]).sort((a,b)=>(at[b[0].id]||0)-(at[a[0].id]||0)||a[1]-b[1]).map(x=>x[0])}
function actKcal(id,min,rate,d){const w=wAt(d||today())||80;return Math.round(cardMet(id)*(EX(id).t==='act'?actK(rate):1)*w*min/60)}
function actOpen(id,day){ACF={d:/^\d{4}-\d\d-\d\d$/.test(day||'')&&day<today()?day:qlDay0(),t:'',rate:6,min:0};if(ACF.d>today())ACF.d=today();if(id)return actForm(id);
 const tiles=q=>actList(q).map(e=>`<button class="qs acq" data-ac="${e.id}"><span>${esc(actIco(e))}</span><b>${esc(e.n)}</b></button>`).join('')||'<div class="mut sm" style="grid-column:1/-1;padding:12px 0">Такого занятия нет. Попробуй другое слово или запиши похожее.</div>';
 sheet(`<h2>Спорт и занятия</h2><div class="mut sm">Что было? Дальше укажешь время.</div><input class="lq" id="acQ" placeholder="Найти: бассейн, йога, огород" aria-label="Найти занятие" style="margin-top:10px"><div class="acg" id="acG">${tiles('')}</div>`,el=>{
  el.querySelector('#acQ').oninput=e=>{el.querySelector('#acG').innerHTML=tiles(e.target.value)};
  el.querySelector('#acG').onclick=e=>{const b=e.target.closest('[data-ac]');if(b)actForm(b.dataset.ac)}})}
function actForm(id){const E=EX(id),l=lastFor(id),s0=l&&l.sets&&l.sets[0];if(!ACF.min)ACF.min=Math.min(600,Math.max(1,Math.round(+(s0&&s0.reps)||45)));
 const lim=invLimit(E),info=()=>{const k=actKcal(id,ACF.min,ACF.rate,ACF.d);return`Примерно <b>${num(k)} ккал</b>${bandWoLine(ACF.d)}`};
 sheet(`<div class="row" style="gap:12px">${actIc({ic:actIco(E)})}<h2 class="sp" style="margin:0">${esc(E.n)}</h2><button class="pill" id="acBack">Другое</button></div>
 ${lim.length?`<div class="tip" id="acWarn" style="margin-top:10px;border-color:#f5a623">⚠ Осторожно, у тебя отмечено: ${esc(lim.join(', ').toLowerCase())}. Нагрузку лучше согласовать с врачом.</div>`:''}
 <label class="f">Сколько минут</label><div class="qaw"><button class="qwb" data-am="-15">−15</button><button class="qwb" data-am="-5">−5</button><input id="acM" type="number" inputmode="numeric" min="1" max="600" aria-label="Минуты" value="${ACF.min}"><button class="qwb" data-am="5">+5</button><button class="qwb" data-am="15">+15</button></div>
 ${E.t!=='act'?'':`<label class="f">Насколько тяжело</label><div class="acr" role="radiogroup" aria-label="Насколько тяжело">${ACT_RT.map(([v,n,t])=>`<button role="radio" aria-checked="${ACF.rate===v}" class="chip ${ACF.rate===v?'on':''}" data-ar="${v}"><b>${n}</b><span class="xs">${t}</span></button>`).join('')}</div>`}
 <div class="grid2"><div><label class="f">День</label><input id="acD" type="date" value="${ACF.d}" max="${today()}"></div><div><label class="f">Закончилось в</label><input id="acT" type="time" value="${ACF.t}"></div></div>
 <div class="tip" id="acK" style="margin-top:12px" aria-live="polite">${info()}</div>
 ${E.spm?'<div class="mut xs" style="margin-top:6px">Шаги за это время уже входят в расход, второй раз их не посчитаем.</div>':''}${E.tips&&E.tips[0]?`<div class="mut xs" style="margin-top:6px">${esc(E.tips[0])}</div>`:''}
 <button class="btn" id="acOk" style="margin-top:14px">Записать</button>`,el=>{const M=el.querySelector('#acM'),up=()=>{el.querySelector('#acK').innerHTML=info()},rd=()=>{const v=Math.round(parseFloat(String(M.value).replace(',','.')));ACF.min=v>=1&&v<=600?v:0};
  M.oninput=()=>{rd();if(ACF.min)up()};el.querySelector('#acBack').onclick=()=>{const d=ACF.d;actOpen('',d)};
  el.querySelector('#acD').onchange=e=>{const v=e.target.value;if(/^\d{4}-\d\d-\d\d$/.test(v)&&v<=today()){ACF.d=v;up()}else e.target.value=ACF.d};el.querySelector('#acT').onchange=e=>{ACF.t=/^\d\d:\d\d/.test(e.target.value)?e.target.value.slice(0,5):''};
  el.onclick=e=>{let b;if((b=e.target.closest('[data-am]'))){rd();ACF.min=Math.min(600,Math.max(1,(ACF.min||0)+ +b.dataset.am));M.value=ACF.min;up()}
   else if((b=e.target.closest('[data-ar]'))){ACF.rate=+b.dataset.ar;el.querySelectorAll('[data-ar]').forEach(x=>{const on=x===b;x.classList.toggle('on',on);x.setAttribute('aria-checked',on)});up()}
   else if(e.target.closest('#acOk')){rd();if(!ACF.min){toast('Минуты: от 1 до 600');return}actSave(id)}}})}
/* в этот день браслет уже записал тренировку: предупреждаем, что её калории возьмутся вместо расчёта, если время совпадёт */
function bandWoLine(d){try{const n=bandOnly(d).length;return n?`<div class="mut xs">Браслет в этот день уже записал ${n} ${plur(n,'тренировку','тренировки','тренировок')}. Если это она, поставь то же время: дважды не посчитаем.</div>`:''}catch(e){return''}}
function actSave(id){QLD=ACF.d<today()?ACF.d:'';QLT=ACF.t;QLX={};QLR=null;QL={id,k:'cardio',sets:1,reps:ACF.min,w:0,rate:EX(id).t==='act'?ACF.rate:0,last:null};const r=qlSave();if(r){ACF=null;toast(r)}return r}
{const f=qaTiles;qaTiles=function(){const T=f(),i=T.findIndex(t=>t[0]==='cardio');T.splice(i+1,0,['act','⚽','Спорт','#19b5a5','tr']);return T}}
{const f=qaAction;qaAction=function(k){if(k==='act'){closeSheet();return actOpen()}return f.apply(this,arguments)}}
/* карточка занятия: вместо анимации значок, вместо «Начать тренировку» главная кнопка «Записать занятие» */
{const f=openEx;openEx=function(id){const r=f.apply(this,arguments);try{const E=EX(id),x=$('exd');if(E.t==='act'){x.querySelector('#exAnim').innerHTML=`<div class="acbig">${actIc(E)}</div>`;const n=x.querySelector('#noChk');if(n)n.remove();
  const b=document.createElement('button');b.className='btn';b.id='exAct';b.textContent='Записать занятие';b.style.marginBottom='12px';b.onclick=()=>{closeFull('exd');actOpen(id)};const st=x.querySelector('#exStart');if(st)st.replaceWith(b);else x.querySelector('#exAnim').after(b)}
  else if(E.t==='stretch'){const n=x.querySelector('#noChk');if(n)n.textContent='Держи по таймеру, дыши ровно. Тянуть должно мягко, без боли.'}}catch(e){}return r}}
