/* подсказки по фазе цикла (только свой цикл, профиль sex='f'); каждая часть отключается: S.settings.cyc {wo} */
function cycSet(){const s=S.settings.cyc=S.settings.cyc||{};if(s.wo==null)s.wo=true;return s}
function cycPhase(){try{if(S.profile.sex!=='f'||typeof cyInfo!=='function'||typeof lifeMods!=='function')return null;const m=lifeMods();if(!m.cycle||m.partner)return null;const I=cyInfo();if(!I.last||I.late>0||I.day>I.len+1)return null;
 const k=I.on?'mens':I.day<=I.len-19?'foll':I.day<=I.len-12?'ovu':I.day>I.len-5?'pms':'lut';return{k,day:I.day,len:I.len}}catch(e){return null}}
const CYC_WO={mens:['🩸','Месячные','Сегодня можно легче: меньше вес или на подход меньше, без упражнений вниз головой. Если чувствуешь себя хорошо, тренируйся как обычно.'],
 foll:['🌱','Первая половина цикла','Силы обычно на подъёме: хорошее время прибавлять вес и повторы.'],
 ovu:['⚡','Середина цикла','Обычно это пик сил. Разомнись тщательнее: связки в эти дни подвижнее.'],
 lut:['🌙','Вторая половина цикла','Выносливость бывает чуть ниже, пульс выше обычного. Держи привычные веса, прибавляй без спешки.'],
 pms:['🍂','Скоро месячные','Без рекордов: ровный темп, привычные веса. Растяжка и прогулка тоже считаются.']};
function cycWoTip(){const p=cycPhase();if(!p||!cycSet().wo)return null;const T=CYC_WO[p.k];return{k:p.k,ico:T[0],n:T[1],t:T[2],day:p.day}}
/* совет на «Сводке» */
{const c0=coachTips;coachTips=function(){const t=c0();const w=cycWoTip();if(w)t.splice(Math.min(1,t.length),0,`Цикл, день ${w.day}: ${w.n.toLowerCase()}. ${w.t}`);return t}}
/* в месячные и перед ними прибавку веса не предлагаем */
{const s0=suggestion;suggestion=function(item){const r=s0(item);const w=cycWoTip();if(r&&r.up&&w&&(w.k==='mens'||w.k==='pms'))return{t:`Цикл: ${w.n.toLowerCase()}. Всё сделано чисто, но прибавку отложим на несколько дней.`};return r}}
/* карточка на экране цикла: подсказка и выключатель */
{const r0=renderCycle;renderCycle=function(){r0();try{if(S.profile.sex!=='f'||lifeMods().partner)return;const w=cycWoTip(),on=cycSet().wo;const box=document.querySelector('#life .mhero');if(!box)return;
 box.insertAdjacentHTML('afterend',`<div class="card" id="cycCard"><div class="row"><h3 class="sp" style="margin:0">Подсказки по фазе</h3><button class="chip ${on?'on':''}" id="cycWo">${on?'✓ ':''}Тренировки</button></div>${on?(w?`<div class="tip" style="margin-top:10px">${w.ico} <b>${w.n}.</b> ${w.t}</div>`:'<div class="mut sm" style="margin-top:8px">Появятся, когда отмечены последние месячные и нет задержки.</div>'):'<div class="mut sm" style="margin-top:8px">Выключено: советы и прибавка веса не зависят от цикла.</div>'}<div class="mut xs" style="margin-top:6px">Это общие ориентиры, а не медицинский совет: слушай своё самочувствие.</div></div>`);
 document.querySelector('#cycWo').onclick=()=>{cycSet().wo=!cycSet().wo;save();renderCycle()}}catch(e){}}}
