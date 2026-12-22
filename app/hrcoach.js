'use strict';
/* ================= ПОДСКАЗКИ В ТРЕНИРОВКЕ =================
   1) кардио: пульс выше или ниже целевой зоны → «сбавь темп» / «ускорься»;
   2) упражнения на время: «прошло 50%, 100%, 150%…».
   Всё настраивается: S.settings.coach {hr, zone, lo, hi, every, ok, pct, step}. */
const CO_DEF={hr:true,zone:'auto',lo:110,hi:140,every:60,ok:false,pct:true,step:50};
const CO=()=>Object.assign({},CO_DEF,S.settings.coach||{});
function coSet(k,v){(S.settings.coach=S.settings.coach||{})[k]=v;save()}
const COS={last:0,idx:-2,at:0,pk:0,msgs:[]};
function coRange(ph){const mx=hrMax(),c=CO(),r=f=>Math.round(mx*f);const easy=!!ph&&/Разминка|Заминка/.test(ph.n),fast=!!ph&&ph.c==='#ef4444';
 if(c.zone==='own')return easy?[0,c.hi]:[c.lo,c.hi];if(c.zone==='fat')return easy?[0,r(.7)]:[r(.6),r(.7)];if(c.zone==='cardio')return easy?[0,r(.8)]:[r(.7),r(.8)];
 if(typeof careful==='function'&&careful())return easy?[0,r(.6)]:[r(.55),r(.7)];/* бережный режим: без высокой зоны */return easy?[0,r(.65)]:fast?[r(.75),r(.9)]:[r(.6),r(.75)]}
function coMsg(t,kind){COS.msgs.push(t);if(COS.msgs.length>30)COS.msgs.shift();const v=bike.run?bkVoiceOn():S.settings.voice;if(v)say(t);else toast(t);if(kind==='hi'){beep(2,440,.22);buzz([350,120,350])}else if(kind==='lo'){beep(2,1175,.12);buzz([150,80,150])}else beep(1,880,.1);if(typeof dbgLog==='function')try{dbgLog('подсказка: '+t)}catch(e){}}
function coPulse(){const now=Date.now();const L=HR.log.filter(x=>now-x[0]<15000);return L.length?Math.round(L.reduce((a,x)=>a+x[1],0)/L.length):(typeof hrLive==='function'?hrLive():0)}
/* отметки времени: k-я отметка шага step; 100% объявляет сам таймер */
function coPct(el,total,st,short){const c=CO();if(!c.pct||!(total>0))return;const k=Math.floor(el/total*100/c.step+1e-6);if(k<=st.pk){if(k<st.pk&&el<1)st.pk=k;return}st.pk=k;const p=k*c.step;if(p===100||(p<100&&short))return;
 coMsg(p===50?'Половина времени позади':p<100?`Прошло ${p} процентов времени`:`Прошло ${p} процентов от плана`,'t')}
function coBikeTick(){if(!bike.run)return;const now=Date.now(),el=(now-bike.start)/1000;const total=bike.phases.reduce((a,x)=>a+x.s,0);if(el<1)COS.pk=0;coPct(el,total,COS,false);
 const c=CO();const ph=bike.phases[bike.idx]||null;if(bike.idx!==COS.idx){COS.idx=bike.idx;COS.at=now}const box=$('bkCoach');const v=coPulse();const R=coRange(bike.over?null:ph);
 if(box){box.innerHTML=c.hr?`<button class="pill" data-coach style="font-size:12.5px">${v?(v>R[1]?'<b style="color:#ef4444">↓ сбавь</b> · ':v<R[0]?'<b style="color:#3a9be8">↑ ускорься</b> · ':'<b style="color:#22c55e">✓ в зоне</b> · '):''}цель ${R[0]?R[0]+'–':'до '}${R[1]} уд/мин ⚙</button>`:'<button class="pill" data-coach style="font-size:12.5px">⚙ Подсказки по пульсу выключены</button>'}
 if(!c.hr||!v||now-COS.last<c.every*1000||now-COS.at<45000)return;
 if(v>R[1]){COS.last=now;coMsg(`Пульс ${v}, выше зоны. Сбавь темп`,'hi')}else if(v<R[0]){COS.last=now;coMsg(`Пульс ${v}, ниже зоны. Ускорься`,'lo')}else if(c.ok){COS.last=now;coMsg(`Пульс ${v}, в зоне. Так держать`,'ok')}}
{const t0=tickBike;tickBike=function(){t0();try{coBikeTick()}catch(e){}};
 const s0=srTick;srTick=function(){s0();try{if(!SR||!SR.t0||!S.active)return;const e=S.active.ex[SR.i];if(!e||e.kind!=='time')return;const s=e.sets[SR.j];if(SR.pk==null)SR.pk=0;coPct((Date.now()-SR.t0)/1000,+s.reps||0,SR,(+s.reps||0)<20)}catch(e){}}}
function coachSheet(){const c=CO(),mx=hrMax(),r=f=>Math.round(mx*f);const tg=(k,on)=>`<button class="tg ${on?'on':''}" data-co="${k}" aria-label="переключить"></button>`;const ch=(k,v,t,on)=>`<button class="chip ${on?'on':''}" data-cok="${k}" data-cov="${v}">${t}</button>`;
 sheet(`<h2>🔔 Подсказки в тренировке</h2><div class="mut sm">Как сообщать (голос, звук, вибрация), выбирается в общих настройках звука.</div>
 <div class="srow" style="margin-top:12px"><div class="sp"><b>Пульс в кардио</b><div class="mut xs">«сбавь темп», если пульс выше зоны, и «ускорься», если ниже</div></div>${tg('hr',c.hr)}</div>
 <div id="coHr" style="${c.hr?'':'opacity:.45;pointer-events:none'}"><label class="f">Целевая зона</label><div class="chips" style="flex-wrap:wrap">${ch('zone','auto','По этапу',c.zone==='auto')}${ch('zone','fat',`Жиросжигание ${r(.6)}–${r(.7)}`,c.zone==='fat')}${ch('zone','cardio',`Кардио ${r(.7)}–${r(.8)}`,c.zone==='cardio')}${ch('zone','own','Свои границы',c.zone==='own')}</div>
 ${c.zone==='own'?`<div class="grid2"><div><label class="f">Пульс от</label><input id="coLo" type="number" inputmode="numeric" value="${c.lo}"></div><div><label class="f">Пульс до</label><input id="coHi" type="number" inputmode="numeric" value="${c.hi}"></div></div>`:`<div class="mut xs" style="margin-top:6px">${c.zone==='auto'?`Разминка и заминка до ${r(.65)}, ровный темп ${r(.6)}–${r(.75)}, быстрые отрезки ${r(.75)}–${r(.9)}.`:'На разминке и заминке подсказываю только сбавить.'}</div>`}
 <label class="f">Как часто напоминать</label><div class="chips" style="flex-wrap:wrap">${[[30,'30 с'],[60,'1 мин'],[120,'2 мин'],[300,'5 мин']].map(([v,t])=>ch('every',v,t,c.every===v)).join('')}</div>
 <div class="srow" style="margin-top:10px"><div class="sp">Хвалить, когда в зоне<div class="mut xs">«Пульс 125, в зоне. Так держать»</div></div>${tg('ok',c.ok)}</div></div>
 <div class="srow" style="margin-top:14px"><div class="sp"><b>Сколько времени прошло</b><div class="mut xs">в кардио и упражнениях на время: «прошло 50%», потом 150%, 200% и дальше. 100% объявляет сам таймер</div></div>${tg('pct',c.pct)}</div>
 <div style="${c.pct?'':'opacity:.45;pointer-events:none'}"><label class="f">Шаг отметок</label><div class="chips" style="flex-wrap:wrap">${[[25,'каждые 25%'],[50,'каждые 50%'],[100,'каждые 100%']].map(([v,t])=>ch('step',v,t,c.step===v)).join('')}</div></div>
 <div class="srow" style="margin-top:14px"><div class="sp"><b>Голос в кардио</b><div class="mut xs">«быстро», «спокойно» и другие фразы на таймере. Без голоса остаются сигналы и надписи</div></div><button class="tg ${bkVoiceOn()?'on':''}" data-cobv aria-label="голос в кардио"></button></div>
 <button class="btn" data-close style="margin-top:16px">Готово</button>`,el=>{
  el.addEventListener('click',e=>{if(e.target.closest('[data-cobv]')){bkVoiceSet(!bkVoiceOn());coachSheet();return}let b=e.target.closest('[data-co]');if(b){coSet(b.dataset.co,!CO()[b.dataset.co]);coachSheet();return}b=e.target.closest('[data-cok]');if(b){const v=b.dataset.cov;coSet(b.dataset.cok,isNaN(+v)?v:+v);coachSheet()}});
  ['coLo','coHi'].forEach(id=>{const i=el.querySelector('#'+id);if(i)i.onchange=()=>{const v=Math.round(+i.value);if(v>=40&&v<=230)coSet(id==='coLo'?'lo':'hi',v)}})})}
document.addEventListener('click',e=>{if(e.target.closest('[data-coach]'))coachSheet()});
