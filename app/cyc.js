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
/* прогноз самочувствия: симптомы, которые в прошлых циклах (не меньше двух) приходились на этот же день цикла ±1 */
function cycDayOf(d,P){let s=null;P.forEach(p=>{if(p.s<=d)s=p.s});return s?{n:dDiff(d,s)+1,s}:null}
function cycForecast(off){try{if(cycSet().fc===false)return null;const p=cycPhase();if(!p)return null;const I=cyInfo(),c=lifeState().cycle;const target=p.day+(off||0);const cur=I.last.s;const hit={};
 for(const d in c.days){const x=c.days[d],q=cycDayOf(d,I.P);if(!q||q.s===cur||Math.abs(q.n-target)>1)continue;const L=(x.sym||[]).slice();if(x.pain>=2)L.push('_pain');L.forEach(k=>{(hit[k]=hit[k]||new Set()).add(q.s)})}
 const out=Object.keys(hit).filter(k=>hit[k].size>=2).map(k=>k==='_pain'?'боль':(CY_SYM[k]||k).toLowerCase());return out.length?{day:target,list:out}:null}catch(e){return null}}
{const c2=coachTips;coachTips=function(){const t=c2();const f=cycForecast(1);if(f)t.splice(Math.min(2,t.length),0,`Цикл: завтра день ${f.day}. В прошлых циклах в эти дни бывало: ${f.list.join(', ')}. Запланируй день полегче.`);return t}}
/* отчёт для врача: циклы, задержки и симптомы за полгода */
function cycReport(){const I=cyInfo(),c=lifeState().cycle,from=dAgo(183);const P=I.P.filter(p=>p.s>=from);const L=[];L.push('Отчёт по циклу за 6 месяцев (на '+dshort(today())+')');
 if(!P.length){L.push('Отметок месячных за этот срок нет.');return L.join('\n')}
 const lens=[];for(let i=1;i<I.P.length;i++)if(I.P[i].s>=from)lens.push(dDiff(I.P[i].s,I.P[i-1].s));const ok=lens.filter(x=>x>=15&&x<=60);
 L.push('Циклов отмечено: '+P.length);if(ok.length)L.push(`Длина цикла: в среднем ${Math.round(ok.reduce((a,b)=>a+b,0)/ok.length)} дн., от ${Math.min(...ok)} до ${Math.max(...ok)} дн.`);
 const durs=P.filter(p=>p.e).map(p=>dDiff(p.e,p.s)+1);if(durs.length)L.push(`Длительность месячных: в среднем ${Math.round(durs.reduce((a,b)=>a+b,0)/durs.length)} дн.`);
 const late=lens.filter(x=>x>I.len+7).length;L.push('Циклов длиннее обычного больше чем на неделю: '+late);if(I.late>0)L.push('Сейчас задержка: '+I.late+' дн.');
 L.push('','Начало месячных:');P.forEach((p,i)=>L.push('  '+dshort(p.s)+(p.e?' – '+dshort(p.e):'')));
 const sy={};let pain=0,heavy=0;for(const d in c.days){if(d<from)continue;const x=c.days[d];(x.sym||[]).forEach(k=>sy[k]=(sy[k]||0)+1);if(x.pain>=2)pain++;if(x.flow>=3)heavy++}
 L.push('','Дней со средней или сильной болью: '+pain,'Дней с обильными выделениями: '+heavy);const ks=Object.keys(sy).sort((a,b)=>sy[b]-sy[a]);if(ks.length){L.push('Симптомы (дней):');ks.forEach(k=>L.push('  '+(CY_SYM[k]||k)+': '+sy[k]))}
 L.push('','Записи ведёт сама пользовательница в приложении. Это не медицинское заключение.');return L.join('\n')}
function cycReportSheet(){const txt=cycReport();sheet(`<h2>Отчёт для врача</h2><pre id="cycRep" style="white-space:pre-wrap;font:inherit;font-size:14px;margin:8px 0;max-height:52vh;overflow:auto">${esc(txt)}</pre><div class="grid2"><button class="btn" id="cycRepCp">Скопировать</button><button class="btn sec" id="cycRepSh">Поделиться</button></div><button class="btn sec" data-close style="margin-top:10px">Закрыть</button>`,el=>{
 el.querySelector('#cycRepCp').onclick=async()=>{try{await navigator.clipboard.writeText(txt);toast('Скопировано')}catch(e){toast('Не получилось скопировать: выдели текст вручную')}};
 el.querySelector('#cycRepSh').onclick=async()=>{try{if(navigator.share)await navigator.share({text:txt});else{await navigator.clipboard.writeText(txt);toast('Скопировано: вставь в сообщение')}}catch(e){}}})}
{const r1=renderCycle;renderCycle=function(){r1();try{if(lifeMods().partner)return;const cd=document.querySelector('#cycCard');if(!cd)return;const f0=cycSet().fc!==false?(cycForecast(0)||cycForecast(1)):null;
 cd.querySelector('.row.wrapf').insertAdjacentHTML('beforeend',`<button class="chip ${cycSet().fc!==false?'on':''}" data-cyc="fc">${cycSet().fc!==false?'✓ ':''}Прогноз</button>`);
 cd.querySelector('[data-cyc=fc]').onclick=()=>{cycSet().fc=cycSet().fc===false;save();renderCycle()};
 if(f0)cd.querySelector('.mut.xs').insertAdjacentHTML('beforebegin',`<div class="tip" style="margin-top:10px">🔮 В прошлых циклах около дня ${f0.day} бывало: ${f0.list.join(', ')}.</div>`);
 cd.insertAdjacentHTML('afterend','<button class="btn sec" id="cycRepBtn" style="margin:0 0 12px">📄 Отчёт для врача</button>');document.querySelector('#cycRepBtn').onclick=cycReportSheet}catch(e){}}}
