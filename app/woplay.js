/* ===== Экран тренировки-плеер: анимация сверху, лента упражнений, подсказки, таблица подходов, отдых поверх анимации ===== */
const WOP={cue:0,t:null};
function curSet(){const a=S.active;if(!a)return null;if(a.cur!=null&&a.ex[a.cur]){const j=a.ex[a.cur].sets.findIndex(s=>!s.done);if(j>=0)return[a.cur,j]}return nextSet()}
function woCues(E){const L=[];(E.tips||[]).forEach(t=>L.push(['💡',t]));(E.bad||[]).forEach(t=>L.push(['⚠️','Ошибка: '+String(t).charAt(0).toLowerCase()+String(t).slice(1)]));return L}
function woCueHtml(E){const L=woCues(E);if(!L.length)return'';const c=L[WOP.cue%L.length];return`<span>${c[0]}</span> ${esc(c[1])}`}
function woPrev(id,j){const l=lastFor(id);const s=l&&l.sets&&l.sets[j];return s?(s.w?`${s.reps}×${wn(s.w)}`:String(s.reps)):'—'}
function woAnim(E){return EX_ANI.has(E.id)?`<img class="exani" src="img/an/${E.id}.webp" alt="">`:EX_ART.has(E.id)?artAnim(E):`<div class="woth">${thumb(E)}</div>`}
function woHero(a,nx){const sr=typeof SR==='object'&&SR?SR:null;const di=sr?sr.i:a.cur!=null&&a.ex[a.cur]?a.cur:nx?nx[0]:a.ex.length-1;const e=a.ex[di],E=EX(e.id);
 const cj=sr?sr.j:nx&&nx[0]===di?nx[1]:-1;const hr=typeof hrLive==='function'?hrLive():0,z=hr?hrZone(hr):null;const cid=typeof srCamId==='function'?srCamId(E,e):null;
 const stage=sr&&sr.cam?`<iframe id="srFr" allow="camera; microphone" src="${CHECK_URL}?embed=1&ex=${encodeURIComponent(sr.cid)}&name=${encodeURIComponent(E.n)}&delay=${S.settings.camDelay||0}&auto=1"></iframe>`:woAnim(E);
 const isT=e.kind==='time',isC=e.kind==='cardio';
 const rows=e.sets.map((s,j)=>{const cur=j===cj;return`<div class="wor ${s.done?'done':''} ${cur?'cur':''}">${s.done||isC?`<span class="won">${s.done?'✓':j+1}</span>`:`<button class="won" data-i="${di}" data-j="${j}" aria-label="отметить подход ${j+1}">${j+1}</button>`}<span class="wop0">${woPrev(e.id,j)}</span>
  <button class="wov" data-wed="${di},${j}"><b>${typeof sdRep==='function'?sdRep(s,1):s.reps}</b></button>${isC?`<button class="wov" data-wed="${di},${j}"><b>${e.km?num(e.km):'—'}</b></button>`:isT?'':`<button class="wov" data-wed="${di},${j}"><b>${s.w?num(Math.abs(s.w)):'—'}</b></button>`}
  <span class="wogo">${s.done?(s.rpe?rateDot(s.rpe):''):isC?`<button class="ib" data-bike="${di}" aria-label="таймер">${bike.item===di&&(bike.run||bike.paused)?'⏱':'▶'}</button>`:''}</span></div>`}).join('');
 const allDone=!nx;
 return`<div class="wohero wop ${sr?'srun':''}">
 <div class="wostage ${sr&&sr.cam?'cam':''}" id="woStage"><div class="woan srv ${sr&&sr.cam?'cam':''}" ${sr?'':`data-ex="${E.id}"`}>${stage}</div>
  ${sr&&sr.cam?'':`<div class="wocue" id="woCue">${woCueHtml(E)}</div>`}
  <div class="wolft"><button class="wic" id="woTip" data-l="Совет" aria-label="следующая подсказка">💡</button><button class="wic vcp ${typeof VC==='object'&&VC.on?'on':''}" data-vc="tg" data-l="Голос" aria-label="голосовое управление">🎙</button>${cid?`<button class="wic ${(sr?sr.cam:S.settings.camIn!==false&&!a.nocam)?'act':''}" id="srCamT" data-l="Камера" aria-label="камера">📷</button>`:''}<button class="wic" id="woRestGo" data-l="Отдых" aria-label="запустить отдых">⏱</button></div>
  <div class="worgt"><button class="wth rst" id="woRestT" hidden aria-label="отдых: открыть или свернуть"><span>Отдых</span><b></b></button>${a.ex.map((x,i)=>{const X=EX(x.id),d=x.sets.every(s=>s.done);return`<button class="wth ${i===di?'cur':''} ${d?'done':''}" data-cur="${i}" aria-label="${esc(X.n)}">${thumb(X)}${d?'<i>✓</i>':''}</button>`}).join('')}<button class="wth add" id="woAdd2" aria-label="добавить упражнение">＋</button></div>
  <button class="wohr hrp big" data-hr style="${z?'color:'+z[1]:''}">❤ <b>${hr||'—'}</b></button>
 </div>
 <div class="woinf"><div class="row"><h2 class="sp" data-ex="${E.id}" style="cursor:pointer">${esc(E.n)} <span class="mut">›</span></h2>${/* посреди подхода ни менять упражнение, ни править подход нельзя: запись ушла бы не туда */sr?'':`<button class="pill" data-wsw="${di}" aria-label="заменить упражнение" title="Заменить упражнение">⇄</button>`}${isC||sr?'':`<button class="pill" data-wed="${di},${Math.max(0,cj)}">✎ Изменить</button>`}</div>${invLimit(E).length?`<div class="xs" id="woLim" style="color:#f5a623;margin:2px 0">⚠ Осторожно, ты указал: ${invLimit(E).join(', ').toLowerCase()}</div>`:''}
  <div class="mut sm"><span class="wolv">${[1,2,3].map(k=>`<i class="${k<=(E.lv||1)?'on':''}"></i>`).join('')}</span> ⏱ ${e.rest?e.rest+' с':'без отдыха'} · упр. ${di+1}/${a.ex.length}${cj>=0&&!isC?` · подход ${cj+1}/${e.sets.length}`:''}</div>
  <div class="mut xs" id="woHrL" style="min-height:14px;margin-top:2px">${typeof hrLine==='function'?hrLine():''}</div>
  ${sr?`<div class="wotr srt"><div class="wot"><span class="mut xs">⏱ ${isT?'осталось':'время подхода'}</span><b id="srT">${isT?fmt(e.sets[sr.j].reps):'0:00'}</b></div>${sr.cam||sr.reps>0?`<div class="wot"><span class="mut xs">повторы</span><b id="srR">${sr.reps||0} из ${e.sets[sr.j].reps}</b></div>`:''}</div><div class="tip" id="srTip" style="margin-top:8px"></div>`:''}
  <div class="wotb"><div class="wor head"><span>Подход</span><span>Ранее</span><span>${isC?'Мин':isT?'Сек':'Повт'}</span>${isC?'<span>Км</span>':isT?'':isAsst(EX(e.id))?'<span>Помощь</span>':'<span>Кг</span>'}<span></span></div>${rows}</div>
  ${isC?'':`<button class="btn sec s" data-add="${di}" style="margin-top:10px">＋ Добавить подход</button><button class="btn sec s" data-swo style="margin:10px 0 0 8px">⏱ <span class="swL">${typeof swTxt==='function'?swTxt():'Секундомер'}</span></button>`}
 </div>
 <div class="wobar${!sr&&!allDone&&cj>=0&&!isC?' go1':''}">${sr?`<button class="btn sec" id="srCancel" style="flex:none;width:auto;padding:0 18px">Отмена</button><button class="btn" id="srDone">✓ Записать подход</button>`
  :allDone?`<button class="btn" id="woFin2">🏁 Все подходы сделаны · Закончить</button>`
  :cj<0?`<button class="btn" data-cur="">▶ К следующему: ${esc(EX(a.ex[nx[0]].id).n)}</button>`
  :isC?(bike.item===di&&(bike.run||bike.paused)?`<button class="btn" data-bike="${di}" id="woBkOpen">⏱ <span id="woBkLive">${bike.run?'Идёт':'Пауза'}</span> · открыть таймер</button>`:`<button class="btn" data-bike="${di}">▶ Запустить таймер</button>`)
  :`<button class="btn" id="woGo" data-go="${di},${cj}">▶ Начать подход</button>`}</div></div>`}
/* отдых не блокирует экран (Rufat 23.12): плитка с таймером первой в ленте упражнений, окно сворачивается в неё и открывается обратно */
function restTile(){const t=$('woRestT');if(!t)return;const R=$('rest'),on=R.classList.contains('on');t.hidden=!on;if(!on)return;const left=(rest.end-Date.now())/1000;t.classList.toggle('min',R.classList.contains('min'));t.classList.toggle('over',left<=0);
 t.querySelector('span').textContent=rest.cb?'Время':'Отдых';t.querySelector('b').textContent=left>0?fmt(Math.ceil(left)):'+'+fmt(Math.floor(-left))}
function restMin(v){const R=$('rest');R.classList.toggle('min',v==null?!R.classList.contains('min'):!!v);restTile()}
document.addEventListener('click',e=>{if(e.target.closest('#woRestT'))restMin();else if(e.target.closest('#rMin'))restMin(true)});
function woAfter(){const st=$('woStage');if(!st)return;const r=$('rest');if(r&&r.parentNode!==st)st.appendChild(r);restTile();/* подпись «Дальше» в окне отдыха: вес и повторы могли поменять во время отдыха */{const nb=$('rNextBox');if(r&&nb&&r.classList.contains('on')&&nb.innerHTML)nb.innerHTML=restNextCard()}
 const b=id=>$(id);if(b('woTip'))b('woTip').onclick=()=>{WOP.cue++;woCueTick(true)};
 if(b('woRestGo'))b('woRestGo').onclick=()=>{const nx=curSet();const e=nx?S.active.ex[nx[0]]:null;startRest(e&&e.rest||60,nx?`Дальше: ${EX(e.id).n}, подход ${nx[1]+1}`:'')};
 if(b('woAdd2'))b('woAdd2').onclick=()=>$('woAddEx').click();if(b('woFin2'))b('woFin2').onclick=finishWorkout;
 if(b('woSnd'))b('woSnd').onclick=()=>{S.settings.voice=!S.settings.voice;save();toast(S.settings.voice?'Голос включён':'Голос выключен');renderWo()};if(b('woFinTop'))b('woFinTop').onclick=finishWorkout;
 if(b('srCamT')&&!(typeof SR==='object'&&SR))b('srCamT').onclick=()=>{const a=S.active;S.settings.camIn=S.settings.camIn===false||!!a.nocam;delete a.nocam;save();toast(S.settings.camIn?'Камера включена: считает повторы в подходе':'Камера выключена');renderWo()};
 clearInterval(WOP.t);WOP.t=setInterval(()=>{WOP.cue++;woCueTick()},7000)}
function woCueTick(force){const c=$('woCue');if(!c||!S.active){clearInterval(WOP.t);return}const nx=curSet(),a=S.active,di=a.cur!=null&&a.ex[a.cur]?a.cur:nx?nx[0]:a.ex.length-1;c.innerHTML=woCueHtml(EX(a.ex[di].id));if(force){c.classList.remove('pop');void c.offsetWidth;c.classList.add('pop')}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-cur]');if(!b||!S.active)return;S.active.cur=b.dataset.cur===''?null:+b.dataset.cur;WOP.cue=0;save();renderWo()});
{const rw=renderWo;renderWo=function(){const r=$('rest');if(r&&r.parentNode!==document.body)document.body.appendChild(r);const x=rw.apply(this,arguments);woAfter();return x};
 const ds=doneSet;doneSet=function(){const a=S.active,i=ed&&ed.i;const x=ds.apply(this,arguments);if(a&&a.cur!=null&&a.ex[a.cur]&&a.ex[a.cur].sets.every(s=>s.done)){a.cur=null;save();if(!(typeof SR==='object'&&SR))renderWo()}return x};
 const cw=closeWorkout;closeWorkout=function(){clearInterval(WOP.t);return cw.apply(this,arguments)}}

/* после перезагрузки страницы тренировка была нарисована старым видом (до загрузки этого файла): перерисовываем */
window.addEventListener('load',()=>setTimeout(()=>{try{if(S.active&&$('wo').classList.contains('on')){renderWo();restoreRest()}}catch(e){}},60));
/* замена упражнения прямо в тренировке: выбираешь другое из списка, несделанные подходы переходят к нему */
document.addEventListener('click',e=>{const b=e.target.closest('[data-wsw]');if(!b||!S.active)return;const di=+b.dataset.wsw,old=S.active.ex[di];if(!old)return;if(di===bike.item&&(bike.run||bike.paused>0)){toast('Сначала заверши таймер кардио');return}
 openPicker(async ids=>{const id=ids[0];{const lm=typeof invLimit==='function'?invLimit(EX(id)):[];if(lm.length&&!(await ask('«'+esc(EX(id).n)+'» отмечено ⚠ при твоих ограничениях. Всё равно взять?','Взять')))return}const i=newItem(id),k=kindOf(EX(id)),dn=old.sets.filter(q=>q.done);
  const ne={id,kind:k,rest:i.rest,target:i.reps,sets:[...Array(k==='cardio'?1:Math.max(1,old.kind==='cardio'?i.sets:old.sets.length-dn.length))].map(()=>({reps:i.reps,w:i.w,done:false}))};
  if(dn.length){old.sets=dn;S.active.ex.splice(di+1,0,ne);woShift(di+1,1);S.active.cur=di+1}else S.active.ex[di]=ne;save();renderWo();toast(dn.length?'Сделанные подходы остались за прежним упражнением, оставшиеся перешли к «'+EX(id).n+'»':'Заменено: '+EX(id).n)},{one:1,base:old.id,title:'Заменить: '+EX(old.id).n,ok:'Заменить',skip:S.active.ex.map(q=>q.id),near:EX(old.id).m[0]})});
/* таймер велотренажёра идёт: экран тренировки показывает его время, а не предлагает запустить заново */
setInterval(()=>{const o=$('woBkLive');if(!o)return;const t=id=>{const x=$(id);return x?x.textContent.trim():''};o.textContent=bike.run?(t('bkPhase')+' '+t('bkLeft')):'Пауза '+t('bkLeft')},500);

/* кардио переживает перезагрузку: состояние таймера лежит в S.active.bk, пока он идёт или на паузе, свёрнут его экран или нет (open).
   podhod-bkat: когда приложение последний раз видело таймер живым. Отдельно от S, чтобы каждые 15 с не будить облако */
let BK_AT=0;
function bkAlive(){const n=Date.now(),was=BK_AT;if(was&&n-was<15e3)return;BK_AT=n;try{localStorage.setItem('podhod-bkat',n)}catch(e){}if(was)bkForgot(was)}
/* приложения не было больше 20 минут, а таймер ушёл далеко за план: его забыли, и ночь в кардио не идёт.
   Перерыв в пределах плана не трогаем: телефон лежал с погашенным экраном, а человек занимался */
function bkForgot(at){const n=Date.now(),plan=bike.phases.reduce((q,x)=>q+x.s,0);if(!bike.run||n-at<20*6e4||(n-bike.start)/1000<plan+1200)return false;
 const seen=Math.max(0,(at-bike.start)/1000),min=s=>Math.max(1,Math.round((s-(bike.skip||0))/60));bike.paused=Math.max(plan,seen);bike.run=false;clearInterval(bike.t);if(S.active)S.active.last=Math.min(n,bike.start+bike.paused*1000);bike.start=n-bike.paused*1000;bike.over=true;tickBike();$('bkGo').textContent='Продолжить';$('bkPhase').textContent='Пауза';
 const it=bike.item,a=S.active,m=min(bike.paused),s=min(seen);sheet(`<h2>Сколько длилось кардио?</h2><div class="mut sm">Таймер остался включённым, а приложение было закрыто. Впиши, сколько занимался.</div>
 <div class="row wrapf" style="gap:10px;margin-top:12px"><input id="bfMin" type="number" inputmode="numeric" data-ngr="1,600" aria-label="Минуты" value="${m}" style="width:110px;margin:0"><span class="mut">мин</span>${s<m&&seen>=60?`<button class="chip" id="bfSeen">До закрытия, ${s} мин</button>`:''}</div>
 <button class="btn" id="bfOk" style="margin-top:14px">Записать</button><button class="btn sec" data-close style="margin-top:10px">Позже, таймер на паузе</button>`,el=>{const i=el.querySelector('#bfMin'),b=el.querySelector('#bfSeen');if(b)b.onclick=()=>{i.value=s};
  el.querySelector('#bfOk').onclick=()=>{const v=Math.round(+i.value);if(!(v>=1&&v<=600)){toast('Минуты: от 1 до 600');return}closeSheet();if(S.active!==a||bike.item!==it||bike.run)return;bike.paused=v*60+(bike.skip||0);finishBike(false)}});return true}
function bkKeep(){try{const a=S.active;if(!a)return;const e=a.ex[bike.item],on=(bike.run||bike.paused>0)&&!!e&&e.kind==='cardio'&&!e.sets[0].done;if(on&&bike.run)bkAlive();else BK_AT=0;
 if(!on){if(a.bk&&!BK_REST){delete a.bk;save()}return}
 const st={item:bike.item,open:$('bk').classList.contains('on')?1:0,mode:bike.mode,run:bike.run,start:bike.run?bike.start:0,paused:bike.run?0:bike.paused,skip:bike.skip||0,t0:bike.t0||0,km:$('bkKm').value||''};if(JSON.stringify(st)!==JSON.stringify(a.bk||null)){a.bk=st;save()}}catch(e){}}
let BK_REST=true;setInterval(bkKeep,1500);
window.addEventListener('load',()=>setTimeout(()=>{try{const a=S.active,b=a&&a.bk;if(b&&a.ex[b.item]&&a.ex[b.item].kind==='cardio'&&!a.ex[b.item].sets[0].done){if(b.open!==0&&!$('wo').classList.contains('on'))openWorkout();openBike(b.item);setBikeMode(b.mode);bike.skip=b.skip||0;bike.t0=b.t0||0;$('bkKm').value=b.km||'';
  if(b.run){bike.run=true;bike.start=b.start;bike.idx=-1;if(!bkForgot(+localStorage.getItem('podhod-bkat')||b.start)){clearInterval(bike.t);bike.t=setInterval(tickBike,300);$('bkGo').textContent='Пауза';tickBike()}}else if(b.paused>0){bike.paused=b.paused;bike.start=Date.now()-b.paused*1000;tickBike();$('bkGo').textContent='Продолжить';$('bkPhase').textContent='Пауза'}
  /* экран таймера был свёрнут: только таймер, окно не открываем */if(b.open===0){bkHide();if($('wo').classList.contains('on'))renderWo()}}}catch(e){}BK_REST=false},120));
/* «Мин» и «Км» в строке кардио. До старта меняют план на сегодня, после записи поправляют итог; пока таймер идёт, минуты считает он */
function bkEdit(i){const E=S.active&&S.active.ex[i];if(!E)return;const s=E.sets[0];if(!s.done&&bike.item===i&&(bike.run||bike.paused>0)){toast('Таймер уже идёт: минуты посчитает он');openBike(i);return}
 const m0=s.done?s.reps:E.target||s.reps;sheet(`<h2>${esc(EX(E.id).n)}</h2><div class="mut sm">${s.done?'Поправь, если записалось не так.':'Только на сегодня, в комплексе останется как было.'}</div>
 <div class="grid2"><div><label class="f">Минуты</label><input id="ceMin" type="number" inputmode="numeric" data-ngr="1,600" data-req value="${m0||''}"></div><div><label class="f">Км</label><input id="ceKm" type="number" inputmode="decimal" step="0.1" data-ngr="0,200" value="${E.km||''}" placeholder="если знаешь"></div></div>
 <button class="btn" id="ceOk" style="margin-top:14px">Сохранить</button><button class="btn sec" data-close style="margin-top:10px">Отмена</button>`,el=>{el.querySelector('#ceOk').onclick=()=>{const m=Math.round(+el.querySelector('#ceMin').value),k=parseFloat(String(el.querySelector('#ceKm').value).replace(',','.'));if(!(m>=1&&m<=600)){toast('Минуты: от 1 до 600');return}
  if(m!==m0){s.reps=m;if(s.done)E.sec=m*60;else E.target=m}if(k>0&&k<=200)E.km=k;else delete E.km;save();closeSheet();renderWo();toast(s.done?'Кардио исправлено':'План на сегодня изменён')}})}

/* карточка упражнения, открытая из окна плана дня: «назад» возвращает в это окно */
{const cf=closeFull;closeFull=function(id){const r=cf.apply(this,arguments);if(id==='exd'&&window.CV_RET){const c=window.CV_RET;window.CV_RET=null;setTimeout(()=>{if(!$('exd').classList.contains('on'))cxView(c)},60)}return r}}
/* то же приложение открыто в другой вкладке браузера: берём её свежие данные, чтобы не затереть записи */
try{if(!(window.Capacitor&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform())&&'BroadcastChannel' in window&&!window.T_NOASK){const bc=new BroadcastChannel('nookfit'),me=Math.random();let stale=false;const sv=save;save=function(){const r=sv.apply(this,arguments);try{if(typeof saveFlush==='function')saveFlush();bc.postMessage(me)}catch(e){}return r};
 const re=()=>{if(stale&&!document.querySelector('#sheet.on')&&!S.active)location.reload()};const born=Date.now();bc.onmessage=e=>{if(e.data!==me&&Date.now()-born>3000){stale=true;setTimeout(re,400)}};document.addEventListener('visibilitychange',()=>{if(!document.hidden)re()})}}catch(e){}
