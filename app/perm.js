/* ===== Доступы телефона (5.97): камера, микрофон, уведомления, устройства рядом.
   Состояние читается при запуске, при возврате в приложение и при открытии тренировки.
   Если функция включена, а доступа нет, её кнопка выглядит выключенной и помечена замком;
   нажатие открывает запрос, а когда Android запрос больше не показывает, настройки приложения.
   То, что человек выключил сам, замком не помечается. */
const PM={st:{},at:0,miss:''};
const PM_L={cam:['📷','Камера','считает повторы и проверяет технику'],mic:['🎙','Микрофон','команды голосом в тренировке'],ntf:['🔔','Уведомления','конец отдыха и напоминания, когда приложение свёрнуто'],bt:['❤','Устройства рядом','пульс с браслета и весы по Bluetooth']};
const pmPlug=()=>window.PM_FAKE||(window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.Perm)||null;
function pmTake(r){PM.st={cam:r.cam,mic:r.mic,ntf:r.ntf,bt:r.bt};PM.miss=r.btMiss}
/* каких пунктов настроек не хватает для Bluetooth: до Android 12 это только местоположение, с Android 12 ещё и «Устройства поблизости» */
function pmBtNames(){const v=+(/Android (\d+)/.exec(navigator.userAgent)||[])[1]||0,m=PM.miss||(v&&v<12?'loc':'near,loc');return m.split(',').map(x=>x==='loc'?'Местоположение':'Устройства поблизости')}
/* true только когда точно известно, что доступа нет (в браузере и на старой сборке состояние неизвестно, ничего не помечаем) */
function pmNo(k){const v=PM.st[k];return!!v&&v!=='granted'}
function pmLog(m){if(typeof dbgLog==='function'&&pmLog.l!==m){pmLog.l=m;dbgLog('доступы',m)}}
async function pmCheck(){const P=pmPlug();if(!P)return PM.st;try{const r=await P.check();const was=JSON.stringify(PM.st);pmTake(r);PM.at=Date.now();pmLog(Object.keys(PM_L).map(k=>PM_L[k][1].toLowerCase()+': '+(PM.st[k]==='granted'?'да':'нет')).join(', '));if(was!==JSON.stringify(PM.st))pmChanged()}catch(e){pmLog('не удалось прочитать: '+String(e&&e.message||e).slice(0,60))}pmPaint();return PM.st}
/* доступ появился или пропал: оживляем то, что его ждало */
function pmChanged(){/* доступ к уведомлениям вернули: план напоминаний ставится сразу, без перезапуска */{const was=PM.ntf0;PM.ntf0=PM.st.ntf;if(was&&was!=='granted'&&PM.ntf0==='granted'&&typeof setupRemind==='function')setupRemind(true);const n=$('remNo');if(n&&!pmNo('ntf'))n.remove()}
 if(!pmNo('mic')&&typeof vcListen==='function')setTimeout(vcListen,300);
 if(!pmNo('bt')&&S.active&&S.settings.hrDevice&&typeof hrConnect==='function'&&typeof HR==='object'&&!HR.id&&$('wo').classList.contains('on'))hrConnect(false,true).catch(()=>{});
 if($('stg').classList.contains('on')&&$('pmCard'))$('pmCard').querySelector('.pmrows').innerHTML=pmRows()}
/* запрос доступа. Возвращает true, если доступ дан */
async function pmAsk(k){const P=pmPlug();if(!P)return false;const was=PM.st[k];let ok=false;
 try{const r=await P.ask({name:k});pmTake(r);ok=PM.st[k]==='granted'}catch(e){pmLog('запрос не прошёл: '+String(e&&e.message||e).slice(0,60))}
 pmLog('запрос «'+PM_L[k][1].toLowerCase()+'»: '+(ok?'дан':'не дан'));
 if(ok){toast(PM_L[k][1]+': доступ дан');pmChanged()}
 else if(was==='denied'||PM.st[k]==='denied')pmSheet(k);
 else toast('Доступ не дан. Нажми ещё раз, когда понадобится');
 pmPaint();return ok}
/* Android запрос уже не покажет: ведём в настройки приложения */
function pmSheet(k){const L=PM_L[k],N=k==='bt'?pmBtNames():[L[1]],loc=N.includes('Местоположение');sheet(`<h3>${L[0]} ${L[1]}: нет доступа</h3><div class="mut" style="margin:6px 0 12px">Телефон больше не показывает запрос. Открой настройки приложения, зайди в «Разрешения» и разреши ${N.length>1?'пункты':'пункт'} ${N.map(x=>'«'+x+'»').join(' и ')}${loc?' (точное)':''}.${loc?' Без него Android не даёт искать Bluetooth-устройства; где ты находишься, NookFit не записывает.':''} Когда вернёшься, кнопка включится сама.</div><button class="btn" id="pmSet">Открыть настройки</button><button class="btn out" data-close style="margin-top:8px">Не сейчас</button>`,el=>{el.querySelector('#pmSet').onclick=async()=>{closeSheet();const P=pmPlug();try{await P.settings()}catch(e){toast('Открой: Настройки телефона → Приложения → NookFit → Разрешения')}}})}
/* какие функции включены человеком и ждут доступа */
function pmWant(k){const s=S.settings;if(k==='mic')return!!s.vc;if(k==='cam')return s.camIn!==false;if(k==='bt')return!!s.hrDevice;return true}
function pmBadge(b){if(!b.querySelector('.pmb')){const i=document.createElement('i');i.className='pmb';i.textContent='🔒';b.appendChild(i)}}
function pmMark(b,k,on){if(!b)return;if(on){b.classList.add('nop');b.dataset.pm=k;if(b.dataset.l&&!b.dataset.l0){b.dataset.l0=b.dataset.l;b.dataset.l='Доступ'}b.title='нет доступа: нажми, чтобы разрешить';{const t=b.firstChild;if(t&&t.nodeType===3&&b.classList.contains('wic')){const e=document.createElement('span');e.className='pme';e.textContent=t.textContent;b.replaceChild(e,t)}}pmBadge(b)}
 else if(b.classList.contains('nop')){b.classList.remove('nop');delete b.dataset.pm;if(b.dataset.l0){b.dataset.l=b.dataset.l0;delete b.dataset.l0}const i=b.querySelector('.pmb');if(i)i.remove();const e=b.querySelector('.pme');if(e)b.replaceChild(document.createTextNode(e.textContent),e)}}
/* пометки на экране тренировки */
function pmPaint(){const w=$('wo');if(!w||!w.classList.contains('on'))return;
 w.querySelectorAll('.wic.vcp').forEach(b=>pmMark(b,'mic',pmWant('mic')&&pmNo('mic')));
 {const c=$('srCamT'),no=pmWant('cam')&&pmNo('cam');if(c){if(no)c.classList.remove('act');pmMark(c,'cam',no)}}
 w.querySelectorAll('.wohr').forEach(b=>{const no=pmWant('bt')&&pmNo('bt');pmMark(b,'bt',no);const t=b.querySelector('b');if(t&&no)t.textContent='доступ'});
 const st=$('woStage');let bar=$('pmBar');const no=pmNo('ntf');if(no&&st&&!bar){bar=document.createElement('button');bar.id='pmBar';bar.className='pmbar';bar.dataset.pm='ntf';bar.innerHTML='<span>🔒</span><span class="sp">Уведомления выключены: при свёрнутом приложении конец отдыха не прозвучит</span><b>Разрешить</b>';st.insertAdjacentElement('afterend',bar)}else if(bar&&(!no||!st))bar.remove()}
/* нажатие на помеченную кнопку: сначала доступ, обычное действие кнопки не выполняется */
document.addEventListener('click',async e=>{const b=e.target.closest&&e.target.closest('[data-pm]');if(!b)return;e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();const k=b.dataset.pm;if(!(await pmAsk(k)))return;
 if(k==='cam'&&typeof SR==='object'&&SR&&!SR.cam&&SR.cid&&$('srCamT'))$('srCamT').click();else if($('wo').classList.contains('on')&&!(typeof SR==='object'&&SR))renderWo();
 if(k==='bt'&&S.settings.hrDevice&&typeof hrConnect==='function')hrConnect().catch(()=>{})},true);
/* карточка в настройках */
function pmRows(){return Object.keys(PM_L).map(k=>{const L=PM_L[k],ok=!pmNo(k);return`<div class="srow pmrow"><div class="sp">${L[1]}<div class="mut xs">${L[2]}${k==='bt'&&!ok?' · нужно: '+pmBtNames().map(x=>x.toLowerCase()).join(' и '):''}</div></div>${ok?'<span class="pill pmok">разрешён</span>':`<button class="pill pmno" data-pmr="${k}">🔒 Разрешить</button>`}</div>`}).join('')}
function pmCard(){if(!pmPlug())return'';return`<div class="card" id="pmCard"><h3>Доступы</h3><div class="mut xs" style="margin-bottom:6px">Без доступа функция выключена и помечена замком. Разрешить можно здесь или нажатием на саму кнопку.</div><div class="pmrows">${pmRows()}</div></div>`}
document.addEventListener('click',async e=>{const b=e.target.closest&&e.target.closest('[data-pmr]');if(!b)return;await pmAsk(b.dataset.pmr);const c=$('pmCard');if(c)c.querySelector('.pmrows').innerHTML=pmRows()});
/* голос: без доступа к микрофону не слушаем и не крутим перезапуски вхолостую */
if(typeof vcWant==='function'){const w=vcWant;vcWant=function(){return w()&&!pmNo('mic')}}
if(typeof vcEnable==='function'){const en=vcEnable;vcEnable=async function(){const r=await en.apply(this,arguments);if(pmPlug()){const was=PM.st.mic;await pmCheck();if(!r&&was==='denied'&&PM.st.mic==='denied')pmSheet('mic')}return r}}
if(typeof woAfter==='function'){const wa=woAfter;woAfter=function(){const r=wa.apply(this,arguments);pmPaint();return r}}
if(typeof openWorkout==='function'){const ow=openWorkout;openWorkout=function(){const r=ow.apply(this,arguments);pmCheck();return r}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)pmCheck()});
setTimeout(pmCheck,800);
