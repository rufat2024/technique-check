/* итог прошлой недели всегда первым среди общих советов */
{const cw=coachTips;coachTips=function(){const t=cw();const i=t.findIndex(x=>/^Прошлая неделя/.test(x));if(i>0)t.unshift(t.splice(i,1)[0]);return t}}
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
 box.insertAdjacentHTML('afterend',`<div class="card" id="cycCard"><div class="row"><h3 class="sp" style="margin:0">Подсказки по фазе</h3></div><div class="row wrapf" style="gap:6px;margin-top:8px">${[['wo','Тренировки'],['food','Еда'],['weight','Вес']].map(([k,n])=>`<button class="chip ${cycSet()[k]?'on':''}" data-cyc="${k}"${k==='wo'?' id="cycWo"':''}>${cycSet()[k]?'✓ ':''}${n}</button>`).join('')}</div>${(f=>f?`<div class="tip" style="margin-top:10px">${f.ico} ${f.t}</div>`:'')(cycFoodTip())}${cycSet().weight&&cycWater(today())?'<div class="tip" style="margin-top:10px">⚖️ '+CYC_W+'</div>':''}${on?(w?`<div class="tip" style="margin-top:10px">${w.ico} <b>${w.n}.</b> ${w.t}</div>`:'<div class="mut sm" style="margin-top:8px">'+(cycMode()?'В этом режиме фазы цикла не считаются.':'Появятся, когда отмечены последние месячные и нет задержки.')+'</div>'):'<div class="mut sm" style="margin-top:8px">Выключено: советы и прибавка веса не зависят от цикла.</div>'}<div class="mut xs" style="margin-top:6px">Это общие ориентиры, а не медицинский совет: слушай своё самочувствие.</div></div>`);
 document.querySelectorAll('#cycCard [data-cyc]').forEach(b=>b.onclick=()=>{const k=b.dataset.cyc;cycSet()[k]=!cycSet()[k];save();renderLife()})}catch(e){}}}

/* еда по фазе: перед месячными норма калорий выше на 100 (только расчётная, своя цель не трогается), в месячные напоминание про железо и воду */
const CYC_K=100;
function cycFoodTip(){const p=cycPhase();if(!p||!cycSet().food)return null;if(p.k==='mens')return{k:p.k,ico:'🩸',t:'Цикл: месячные. Добавь еду с железом (мясо, печень, гречка, фасоль, шпинат) и пей больше воды.'};
 if(p.k==='pms')return{k:p.k,ico:'🍂',add:CYC_K,t:`Цикл: скоро месячные. Тело тратит чуть больше${foodState().goals.kcal?'. Норму калорий ты задала сама, поэтому её не меняю':', поэтому норма сегодня выше на '+CYC_K+' ккал'}. Тяга к сладкому в эти дни обычна: помогают белок и каши.`};return null}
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
const dfull=d=>d.slice(8,10)+'.'+d.slice(5,7)+'.'+d.slice(0,4);
function cycReport(){const I=cyInfo(),c=lifeState().cycle,from=dAgo(183);const P=I.P.filter(p=>p.s>=from);const L=[];L.push('Отчёт по циклу за 6 месяцев (на '+dfull(today())+')');{const m=cycMode(),st=cycSet();if(m&&m.k==='preg')L.push('Сейчас беременность, '+m.w+' нед. (ПДР '+dfull(st.due)+')');/* дата родов остаётся в настройках и после возврата в обычный режим, поэтому печатаем её только в своём режиме */if(m&&m.k==='post')L.push('Роды: '+dfull(st.birth))}
 if(!P.length){L.push('Отметок месячных за этот срок нет.');return L.join('\n')}
 const bd=cycSet().birth,own=x=>x.b>=from&&!(bd&&x.a<=bd&&x.b>=bd),G=cyLens(cyGaps(I.P),c.len),ok=G.ok.filter(own).map(x=>x.n),miss=G.miss.filter(own).map(x=>x.n);
 L.push('Циклов отмечено: '+P.length);if(ok.length)L.push(`Длина цикла: в среднем ${Math.round(ok.reduce((a,b)=>a+b,0)/ok.length)} дн., от ${Math.min(...ok)} до ${Math.max(...ok)} дн.`);
 const durs=P.filter(p=>p.e).map(p=>dDiff(p.e,p.s)+1);if(durs.length)L.push(`Длительность месячных: в среднем ${Math.round(durs.reduce((a,b)=>a+b,0)/durs.length)} дн.`);
 const late=ok.filter(x=>x>I.len+7).length;L.push('Циклов длиннее обычного больше чем на неделю: '+late);if(miss.length)L.push('Длинных промежутков, где месячные могли быть не отмечены: '+miss.length+' ('+miss.join(', ')+' дн.), в среднее не входят');if(I.late>0&&!cycMode())L.push(I.old?'Последние отмеченные месячные: '+dfull(I.last.s):'Сейчас задержка: '+I.late+' дн.');
 L.push('','Начало месячных:');P.forEach((p,i)=>L.push('  '+dfull(p.s)+(p.e?' – '+dfull(p.e):'')));
 const sy={};let pain=0,heavy=0;for(const d in c.days){if(d<from)continue;const x=c.days[d];(x.sym||[]).forEach(k=>sy[k]=(sy[k]||0)+1);if(x.pain>=2)pain++;if(x.flow>=3)heavy++}
 L.push('','Дней со средней или сильной болью: '+pain,'Дней с обильными выделениями: '+heavy);const ks=Object.keys(sy).sort((a,b)=>sy[b]-sy[a]);if(ks.length){L.push('Симптомы (дней):');ks.forEach(k=>L.push('  '+(CY_SYM[k]||k)+': '+sy[k]))}
 L.push('','Записи ведёт сама пользовательница в приложении. Это не медицинское заключение.');return L.join('\n')}
function cycReportSheet(){const txt=cycReport();sheet(`<h2>Отчёт для врача</h2><pre id="cycRep" style="white-space:pre-wrap;font:inherit;font-size:14px;margin:8px 0;max-height:52vh;overflow:auto">${esc(txt)}</pre><div class="grid2"><button class="btn" id="cycRepCp">Скопировать</button><button class="btn sec" id="cycRepSh">Поделиться</button></div><button class="btn sec" data-close style="margin-top:10px">Закрыть</button>`,el=>{
 el.querySelector('#cycRepCp').onclick=async()=>{try{await navigator.clipboard.writeText(txt);toast('Скопировано')}catch(e){toast('Не получилось скопировать: выдели текст вручную')}};
 el.querySelector('#cycRepSh').onclick=async()=>{try{if(navigator.share)await navigator.share({text:txt});else{await navigator.clipboard.writeText(txt);toast('Скопировано: вставь в сообщение')}}catch(e){}}})}
{const r1=renderCycle;renderCycle=function(){r1();try{if(lifeMods().partner)return;const cd=document.querySelector('#cycCard');if(!cd)return;const f0=cycSet().fc!==false?(cycForecast(0)||cycForecast(1)):null;
 cd.querySelector('.row.wrapf').insertAdjacentHTML('beforeend',`<button class="chip ${cycSet().fc!==false?'on':''}" data-cyc="fc">${cycSet().fc!==false?'✓ ':''}Прогноз</button>`);
 cd.querySelector('[data-cyc=fc]').onclick=()=>{cycSet().fc=cycSet().fc===false;save();renderLife()};
 if(f0)cd.querySelector('.mut.xs').insertAdjacentHTML('beforebegin',`<div class="tip" style="margin-top:10px">🔮 В прошлых циклах около дня ${f0.day} бывало: ${f0.list.join(', ')}.</div>`);
 cd.insertAdjacentHTML('afterend','<button class="btn sec" id="cycRepBtn" style="margin:0 0 12px">📄 Отчёт для врача</button>');document.querySelector('#cycRepBtn').onclick=cycReportSheet}catch(e){}}}
/* режимы «беременность» и «после родов»: S.settings.cyc.mode ''|'preg'|'post', due (ПДР), birth (дата родов), bf (кормит грудью) */
function cycMode(){try{if(S.profile.sex!=='f')return null;const s=cycSet();if(s.mode==='preg'&&s.due){const w=Math.max(1,Math.min(42,Math.floor((280-dDiff(s.due,today()))/7)));return{k:'preg',w,tri:w<=13?1:w<=27?2:3}}
 if(s.mode==='post'&&s.birth){const w=Math.max(0,Math.floor(dDiff(today(),s.birth)/7));return{k:'post',w,bf:!!s.bf}}}catch(e){}return null}
/* в этих режимах фазы цикла не считаем: прогноз, подсказки по фазе и дни воды молчат */
{const p0=cycPhase;cycPhase=function(){return cycMode()?null:p0()}}
{const w0=cycWater;cycWater=function(d){return cycMode()?false:w0(d)}}
{const m0=cyMark;cyMark=function(d){const r=m0(d);if(cycMode()&&r&&r.bg&&r.bg!=='#ef5d7a')return lifeState().cycle.days[d]?{dot:'#8b7cf6'}:null;return r}}
const CYC_PREG=/прыж|выпрыг|б[её]рпи|скалолаз|паук|спринт|интервал|вниз головой|скручив|подъ[её]м.*ног|велосипед(?!н)|станов|гудмор|мах.*гир|супермен|дворник|в упоре лёжа.*прыж/i,CYC_PREG16=/лёж|леж|пуловер|ягодичн.*мост/i,
 CYC_POST=/прыж|выпрыг|б[её]рпи|скалолаз|паук|спринт|скручив|подъ[её]м.*ног|велосипед(?!н)|планк|станов|гудмор|мах.*гир/i;
{const l0=invLimit;invLimit=function(E){const L=l0(E);const m=cycMode();if(!m)return L;const n=E.n||'';
 if(m.k==='preg'&&(CYC_PREG.test(n)||m.w>=16&&CYC_PREG16.test(n)))L.push('Беременность');else if(m.k==='post'&&(m.w<6?!/ходьб|дыхан|кегел|растяж/i.test(n):m.w<12&&CYC_POST.test(n)))L.push('После родов');return L}}
/* до 6 недель после родов тренировка только после явного «да» */
{const st0=startItems;startItems=async function(){const m=cycMode();if(m&&m.k==='post'&&m.w<6&&!window.T_NOASK&&!(await ask(`После родов прошло ${m.w} ${plur(m.w,'неделя','недели','недель')}. Силовые обычно начинают с 6–8 недели и после разрешения врача. Сейчас лучше прогулка и упражнения для тазового дна.`,'Врач разрешил, начать','Не сейчас')))return;return st0.apply(this,arguments)}}
/* бережный режим: ровный темп, спокойные зоны пульса */
{const c0=careful;careful=function(){const m=cycMode();return!!(m&&(m.k==='preg'||m.w<12))||c0()}}
const CYC_TRI={1:'Первый триместр: усталость и тошнота бывают часто. Тренируйся коротко, по самочувствию, пей воду.',2:'Второй триместр: обычно сил больше. С 16 недели убираем упражнения лёжа на спине, вместо них сидя и на наклонной.',3:'Третий триместр: короче и легче, больше ходьбы, растяжки и дыхания. Не задерживай дыхание на усилии.'};
function cycModeTip(){const m=cycMode();if(!m)return null;if(m.k==='preg')return`Беременность, ${m.w} нед. ${CYC_TRI[m.tri]} Упражнения с ⚠ лучше пропустить. Нагрузку обсуди с врачом.`;
 return m.w<6?`После родов, ${m.w} нед. Пока только прогулки, дыхание и упражнения для тазового дна. Силовые после разрешения врача, обычно с 6–8 недели.`:m.w<12?`После родов, ${m.w} нед. Возвращайся постепенно: лёгкие веса, без прыжков и скручиваний. Тазовое дно и глубокие мышцы живота первыми.`:`После родов, ${m.w} нед. Можно возвращаться к обычным тренировкам. Если при кашле или прыжках подтекает или тянет внизу живота, сначала покажись врачу.`}
/* еда: доп. калории во 2 и 3 триместре и при кормлении грудью (только к расчётной норме) */
{const g1=foodGoals;foodGoals=function(){const g=g1();try{const m=cycMode();const add=m?(m.k==='preg'?[0,0,340,450][m.tri]:m.bf?400:0):0;if(add&&!foodState().goals.kcal){g.kcal+=add;if(!foodState().goals.c)g.c+=Math.round(add*.5/4);if(!foodState().goals.p)g.p+=m.k==='preg'?25:20;g.cycM=add}}catch(e){}return g}}
/* советы: свой режим первым, советы про похудение и прибавку веса в беременность убираем */
{const c3=coachTips;coachTips=function(){let t=c3();const m=cycMode();if(!m)return t;if(m.k==='preg'||m.w<12)t=t.filter(x=>!/сбросил|вес вырос|Вес стоит|дефицит|Пора прибавить|прибавить:/.test(x));const tip=cycModeTip();if(tip)t.unshift(tip);if(m.k==='preg')t.push('Вес в беременность растёт, это нормально. Сколько набирать, подскажет врач.');return t}}
function cycModeSheet(to){const s=cycSet(),m=to||s.mode||'';sheet(`<h2>Режим</h2><div class="row wrapf" style="gap:6px">${[['','Обычный'],['preg','Беременность'],['post','После родов']].map(([k,n])=>`<button class="chip ${m===k?'on':''}" data-cym="${k}">${n}</button>`).join('')}</div>
 <div id="cymPreg" style="${m==='preg'?'':'display:none'}"><label class="f">Предполагаемая дата родов</label><input id="cymDue" type="date" value="${s.due||''}"><div class="mut xs">Не знаешь? Первый день последних месячных плюс 280 дней.</div></div>
 <div id="cymPost" style="${m==='post'?'':'display:none'}"><label class="f">Дата родов</label><input id="cymBirth" type="date" value="${s.birth||''}"><label class="row" style="gap:8px;margin-top:10px"><input type="checkbox" id="cymBf" ${s.bf?'checked':''}> Кормлю грудью</label></div>
 <div class="mut xs" style="margin-top:10px">В этих режимах прогноз цикла выключен, упражнения с прыжками, скручиваниями и (в беременность с 16 недели) лёжа на спине помечаются ⚠, кардио идёт ровным темпом. Это общие ориентиры, нагрузку обсуди с врачом.</div>
 <button class="btn" id="cymOk" style="margin-top:14px">Сохранить</button><button class="btn sec" data-close style="margin-top:10px">Отмена</button>`,el=>{let k=m;
 el.querySelectorAll('[data-cym]').forEach(b=>b.onclick=()=>{k=b.dataset.cym;el.querySelectorAll('[data-cym]').forEach(x=>x.classList.toggle('on',x===b));el.querySelector('#cymPreg').style.display=k==='preg'?'':'none';el.querySelector('#cymPost').style.display=k==='post'?'':'none'});
 el.querySelector('#cymOk').onclick=()=>{if(k==='preg'){const v=el.querySelector('#cymDue').value;if(!v||dDiff(v,today())<-14||dDiff(v,today())>290){toast('Укажи дату родов: не раньше двух недель назад и не позже чем через 41 неделю');return}s.due=v}
  if(k==='post'){const v=el.querySelector('#cymBirth').value;if(!v||v>today()){toast('Укажи дату родов, не позже сегодня');return}s.birth=v;s.bf=el.querySelector('#cymBf').checked}
  s.mode=k;save();closeSheet();renderLife();toast(k?'Режим включён':'Обычный режим')}})}
{const r2=renderCycle;renderCycle=function(){r2();try{if(S.profile.sex!=='f'||lifeMods().partner)return;const m=cycMode(),cd=document.querySelector('#cycCard');const html=`<div class="card" id="cymCard"><div class="row"><h3 class="sp" style="margin:0">${m?(m.k==='preg'?'🤰 Беременность, '+m.w+' нед.':'👶 После родов, '+m.w+' нед.'):'Режим'}</h3><button class="btn sec s" id="cymBtn">${m?'Изменить':'Беременность или после родов'}</button></div>${m?`<div class="tip" style="margin-top:10px">${cycModeTip()}</div>`:''}${cycModeEnd(m)}</div>`;
 if(cd)cd.insertAdjacentHTML('beforebegin',html);else{const h=document.querySelector('#life .mhero');if(h)h.insertAdjacentHTML('afterend',html)}document.querySelector('#cymBtn').onclick=()=>cycModeSheet();const eb=document.querySelector('#cymEnd');if(eb)eb.onclick=()=>{if(m.k==='preg')return cycModeSheet('post');cycSet().mode='';save();renderLife();toast('Обычный режим')}}catch(e){}}}
/* режим сам не выключаем, но предлагаем сменить: после предполагаемой даты родов и после первых месячных */
function cycModeEnd(m){if(!m)return'';const s=cycSet();if(m.k==='preg')return s.due<today()?'<div class="mut sm" style="margin-top:10px">Предполагаемая дата родов прошла.</div><button class="btn s" id="cymEnd" style="margin-top:8px">Включить «После родов»</button>':'';
 return lifeState().cycle.periods.some(p=>p.s>s.birth)?'<div class="mut sm" style="margin-top:10px">Месячные после родов отмечены, прогноз снова можно считать.</div><button class="btn s" id="cymEnd" style="margin-top:8px">Вернуть обычный режим</button>':''}

/* экран цикла в режимах: вместо «Задержка N дн.» неделя режима, кнопки начала месячных и полоса цикла скрыты */
{const r3=renderCycle;renderCycle=function(){r3();try{const m=cycMode();if(!m)return;const b=$('cyBig');if(b){b.textContent=m.k==='preg'?m.w+' нед.':m.w+' нед. после родов';const sub=b.parentNode.querySelector('.mut.sm');if(sub)sub.textContent=m.k==='preg'?'Беременность, '+m.tri+' триместр · прогноз цикла выключен':'Прогноз цикла выключен до первых месячных'}
 const h=document.querySelector('#life .mhero');if(h){h.querySelectorAll('.cybar,.cybar+.row').forEach(x=>x.remove());const n=h.querySelector('#cyNow');if(n&&m.k==='preg')n.style.display='none'}}catch(e){}}}
/* беременность: нормы веса и «идеальный вес» не применяются */
{const b1=bdInfo;bdInfo=function(){let h=b1();try{const m=cycMode();if(m&&m.k==='preg'&&BD.key==='weight')h=`<div class="tip" style="margin-bottom:10px">🤰 В беременность нормы и «идеальный вес» не применяются. Сколько набирать, подскажет врач.</div>`+h.replace(/<[^<]*[Ии]деальн[^<]*<\/[a-z0-9]+>/g,'')}catch(e){}return h}}
/* итог прошлой недели первым: последняя обёртка */
{const cw2=coachTips;coachTips=function(){const t=cw2();const i=t.findIndex(x=>/^Прошлая неделя/.test(x));if(i>0)t.unshift(t.splice(i,1)[0]);return t}}
function cycModeHead(){const m=cycMode();if(!m)return'';return m.k==='post'&&m.w<6?'Сегодня лучше прогулка и тазовое дно':m.k==='preg'?'Тренируйся по самочувствию':''}
