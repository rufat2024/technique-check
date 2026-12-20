/* подсказки по фазе цикла (только свой цикл, профиль sex='f'); каждая часть отключается: S.settings.cyc {wo} */
function cycSet(){const s=S.settings.cyc=S.settings.cyc||{};if(s.wo==null)s.wo=true;if(s.food==null)s.food=true;if(s.weight==null)s.weight=true;return s}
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
 box.insertAdjacentHTML('afterend',`<div class="card" id="cycCard"><div class="row"><h3 class="sp" style="margin:0">Подсказки по фазе</h3></div><div class="row wrapf" style="gap:6px;margin-top:8px">${[['wo','Тренировки'],['food','Еда'],['weight','Вес']].map(([k,n])=>`<button class="chip ${cycSet()[k]?'on':''}" data-cyc="${k}"${k==='wo'?' id="cycWo"':''}>${cycSet()[k]?'✓ ':''}${n}</button>`).join('')}</div>${(f=>f?`<div class="tip" style="margin-top:10px">${f.ico} ${f.t}</div>`:'')(cycFoodTip())}${cycSet().weight&&cycWater(today())?'<div class="tip" style="margin-top:10px">⚖️ '+CYC_W+'</div>':''}${on?(w?`<div class="tip" style="margin-top:10px">${w.ico} <b>${w.n}.</b> ${w.t}</div>`:'<div class="mut sm" style="margin-top:8px">Появятся, когда отмечены последние месячные и нет задержки.</div>'):'<div class="mut sm" style="margin-top:8px">Выключено: советы и прибавка веса не зависят от цикла.</div>'}<div class="mut xs" style="margin-top:6px">Это общие ориентиры, а не медицинский совет: слушай своё самочувствие.</div></div>`);
 document.querySelectorAll('#cycCard [data-cyc]').forEach(b=>b.onclick=()=>{const k=b.dataset.cyc;cycSet()[k]=!cycSet()[k];save();renderCycle()})}catch(e){}}}

/* еда по фазе: перед месячными норма калорий выше на 100 (только расчётная, своя цель не трогается), в месячные напоминание про железо и воду */
const CYC_K=100;
function cycFoodTip(){const p=cycPhase();if(!p||!cycSet().food)return null;if(p.k==='mens')return{k:p.k,ico:'🩸',t:'Цикл: месячные. Добавь еду с железом (мясо, печень, гречка, фасоль, шпинат) и пей больше воды.'};
 if(p.k==='pms')return{k:p.k,ico:'🍂',add:CYC_K,t:`Цикл: скоро месячные. Тело тратит чуть больше, поэтому норма сегодня выше на ${CYC_K} ккал. Тяга к сладкому в эти дни обычна: помогают белок и каши.`};return null}
{const g0=foodGoals;foodGoals=function(){const g=g0();try{const t=cycFoodTip();if(t&&t.add&&!foodState().goals.kcal){g.kcal+=t.add;if(!foodState().goals.c)g.c+=Math.round(t.add/4);g.cyc=t.add}}catch(e){}return g}}
{const r0=renderFood;renderFood=function(){r0.apply(this,arguments);try{const t=cycFoodTip(),h=document.querySelector('#food .fhero');if(t&&h&&FD===today()&&!document.querySelector('#cycFood'))h.insertAdjacentHTML('beforebegin',`<div class="tip" id="cycFood" style="margin-bottom:10px">${t.ico} ${t.t} <button class="lnk" id="cycFoodOff">Выключить</button></div>`);const o=document.querySelector('#cycFoodOff');if(o)o.onclick=()=>{cycSet().food=false;save();renderFood();toast('Подсказки по еде выключены. Включить: Здоровье → Личное → Цикл')}}catch(e){}}}
/* вес без паники: за 5 дней до месячных и в первые 3 дня вес выше из-за воды */
const CYC_W='Перед месячными и в первые дни вес часто выше на 0,5–2 кг из-за воды. Это не жир: сравнивай с тем же днём прошлого цикла.';
function cycWater(d){try{if(S.profile.sex!=='f'||!lifeMods().cycle||lifeMods().partner)return false;const I=cyInfo();if(!I.last)return false;const near=s=>{const x=dDiff(d,s);return x>=-5&&x<=2};return I.P.some(p=>near(p.s))||(!(I.late>0)&&near(I.next))}catch(e){return false}}
{const c1=coachTips;coachTips=function(){let t=c1();if(cycSet().weight&&cycWater(today())){const n=t.length;t=t.filter(x=>!/вес вырос|Вес стоит на месте|вес снизился.*цель набрать/.test(x));if(t.length<n)t.push('Цикл: '+CYC_W.charAt(0).toLowerCase()+CYC_W.slice(1))}return t}}
{const b0=bdInfo;bdInfo=function(){let h=b0();try{if(BD.key==='weight'&&BD.sel&&cycSet().weight&&cycWater(BD.sel))h+=`<div class="tip" id="cycW" style="margin-top:10px">⚖️ Цикл: ${CYC_W.charAt(0).toLowerCase()+CYC_W.slice(1)}</div>`}catch(e){}return h}}
