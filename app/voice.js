/* ===== Голосовое управление тренировкой: слушает только пока открыта тренировка и включено в настройках ===== */
const VC={on:false,busy:false,last:0,mute:0,lis:[],heard:''};
const vcPlug=()=>window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.SpeechRecognition;
const VC_CMDS=[['«Дальше», «Закончить отдых», «Пропустить», «Хватит»','заканчивает отдых'],['«Начать подход», «Старт»','открывает подход с таймером и камерой'],['«Готово», «Подход сделан», «Закончить подход»','отмечает текущий подход'],['«Сделал десять», «Готово, 8 повторов»','отмечает подход с этим числом повторов'],['«Плюс», «Ещё отдых»','добавляет 15 секунд отдыха'],['«Минус»','убирает 15 секунд'],['«Что дальше»','называет следующий подход'],['«Пульс»','называет пульс'],['«Закончить тренировку»','сохраняет тренировку']];
const VC_NUM={один:1,одна:1,раз:1,два:2,две:2,три:3,четыре:4,пять:5,шесть:6,семь:7,восемь:8,девять:9,десять:10,одиннадцать:11,двенадцать:12,тринадцать:13,четырнадцать:14,пятнадцать:15,шестнадцать:16,восемнадцать:18,двадцать:20,тридцать:30};
function vcNum(t){const m=t.match(/\d+/);if(m)return +m[0];for(const w of t.split(/\s+/))if(VC_NUM[w])return VC_NUM[w];return 0}
function vcSay(t){const v=S.settings.voice;S.settings.voice=true;say(t);S.settings.voice=v}
function vcNextText(){const nx=S.active&&curSet();if(!nx)return'Все подходы сделаны';const e=S.active.ex[nx[0]],s=e.sets[nx[1]];return`${EX(e.id).n}, подход ${nx[1]+1} из ${e.sets.length}${e.kind==='cardio'?'':`, ${s.reps} ${e.kind==='time'?'секунд':'повторов'}${e.kind!=='time'&&typeof perSide==='function'&&perSide(EX(e.id))?' на каждую сторону':''}${s.w<0?', помощь '+num(-s.w)+' килограмм':s.w?', '+num(s.w)+' килограмм':''}`}`}
/* разбор фразы; возвращает название выполненной команды или '' */
function vcHandle(raw){const t=String(raw||'').toLowerCase().replace(/ё/g,'е').replace(/[.,!?]/g,' ').trim();if(!t||!S.active)return'';
 const resting=$('rest').classList.contains('on'),timed=resting&&!!rest.cb;let did='';
 if(typeof SR==='object'&&SR){if(/готов|сделал|сделан|законч\S* подход|записа|стоп|есть/.test(t)&&!/трениров/.test(t)){const n=vcNum(t);did='подход сделан'+(n?': '+n:'');srFinish(true,n>0&&n<200?n:0)}else if(/старт|нач|поехали/.test(t)){did='старт';const f=$('srFr');if(f)try{f.contentWindow.postMessage({src:'podhod',cmd:'start'},'*')}catch(e){}srGo()}else if(/отмен/.test(t)){did='отмена';srCancel()}else if(/пульс/.test(t)){did='пульс';const v=hrLive();vcSay(v?'Пульс '+v:'Пульс не подключён')}if(did){VC.last=Date.now();toast('🎙 '+did)}return did}
 if(/(законч|заверш|сохрани)\S* трениров/.test(t)){did='закончить тренировку';if(resting&&!timed)stopRest();finishWorkout()}
 else if(/что дальше|что следующ|сколько остал/.test(t)){did='что дальше';vcSay(vcNextText())}
 else if(/пульс/.test(t)){did='пульс';const v=typeof hrLive==='function'?hrLive():0;vcSay(v?'Пульс '+v:'Пульс не подключён')}
 else if(resting&&!timed&&/пропус|скип|хватит|вперед|следующ|останов|стоп|довольно|(кон\S*|выключ\S*|убер\S*|прекра\S*|заверш\S*) отдых|отдых\S* (законч|заверш|конч|стоп|хватит|все)/.test(t)&&!/трениров/.test(t)){did='отдых закончен';$('rSkip').click();vcSay(vcNextText())}
 else if(/плюс|добав|еще отдых|ещё отдых|подожди/.test(t)&&resting){did='+15 с';$('rPlus').click()}
 else if(/минус|убав|меньше/.test(t)&&resting){did='−15 с';$('rMinus').click()}
 else if(/готов|сделал|сделан|законч\S* подход|записа|есть/.test(t)){
  if(timed){did='готово';$('rSkip').click()}
  else{const nx=curSet();if(nx&&S.active.ex[nx[0]].kind!=='cardio'){if(resting)stopRest();if($('sheet').classList.contains('on'))closeSheet();const s=S.active.ex[nx[0]].sets[nx[1]],n=vcNum(t);ed={i:nx[0],j:nx[1],reps:n>0&&n<200?n:s.reps,w:s.w,rpe:s.rpe||0};did='подход сделан'+(n?': '+n:'');doneSet()}}}
 else if(/дальше|законч\S* отдых|хватит|продолж|нач\S* подход|начина|поехали|старт/.test(t)){
  if(resting&&!timed){did='дальше';$('rSkip').click();if(/нач\S* подход|поехали|старт/.test(t)){const nx=curSet();if(nx&&S.active.ex[nx[0]].kind!=='cardio')setRun(nx[0],nx[1])}else vcSay(vcNextText())}
  else if(!resting){const nx=curSet();if(nx&&S.active.ex[nx[0]].kind!=='cardio'){did='начать подход';setRun(nx[0],nx[1])}}}
 if(did){VC.last=Date.now();VC.heard=did;toast('🎙 '+did);vcPaint()}return did}
/* слово-маркер: команда выполняется, только если перед ней сказано «Тренер» (приложение само это слово не произносит, поэтому не слышит себя).
   «Тренер» отдельно, а команда следом в течение 8 с, тоже работает (на «Тренер» отвечает коротким сигналом). Выключается в настройках голоса. */
const VC_WAKE='тренер';
/* «Тренер» услышан: озвучка сразу замолкает, чтобы слушать команду */
function vcHush(){try{const T=window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.TextToSpeech;if(T&&T.stop)T.stop().catch(()=>{});if(window.speechSynthesis)speechSynthesis.cancel()}catch(e){}VC.mute=0}
function vcWakeOn(){return S.settings.vcWake!==false}
function vcWake(M){if(!vcWakeOn())return M;const out=[];for(const m of M){const t=String(m||'').toLowerCase().replace(/ё/g,'е');const i=t.search(/тренер\S*/);if(i>=0){out.push(t.slice(i).replace(/^тренер\S*[\s,.!?]*/,'').trim());continue}if(VC.armed&&Date.now()-VC.armed<8000)out.push(t)}return out}
function vcLog(m){if(typeof dbgLog==='function'&&vcLog.l!==m){vcLog.l=m;dbgLog('голос',m)}}
/* показывает на экране, что услышал микрофон, и сработала ли команда */
function vcHeard(txt,ok){/* в журнал идёт команда или то, что сказано после «Тренер»; посторонний разговор туда не попадает */{const i=vcWakeOn()?txt.toLowerCase().search(/тренер/):-1;vcLog(ok?'команда «'+ok+'»':i>=0?'не понял: '+txt.slice(i,i+60):'услышал фразу без команды')}let e=$('vcHd');if(!e){e=document.createElement('div');e.id='vcHd';document.body.appendChild(e)}e.textContent=ok?'🎙 '+txt+' ✓':'🎙 '+txt;e.classList.toggle('ok',!!ok);e.classList.add('on');clearTimeout(vcHeard.t);vcHeard.t=setTimeout(()=>e.classList.remove('on'),ok?1800:3000)}
function vcWant(){return!!(S.settings.vc&&S.active&&$('wo').classList.contains('on')&&!document.hidden)}
function vcPaint(){document.querySelectorAll('.vcp').forEach(b=>{b.classList.toggle('on',VC.on);b.title=VC.on?'слушаю':'голос выключен'})}
async function vcListen(){const P=vcPlug();if(!P||VC.busy||!vcWant())return;VC.busy=true;
 try{if(!VC.lis.length){VC.lis.push(await P.addListener('partialResults',d=>{const M=(d&&d.matches)||[];VC.act=Date.now();if(!M.length)return;const W=vcWake(M);if(vcWakeOn()&&W.length&&Date.now()<VC.mute){vcHush();vcLog('«Тренер»: озвучка остановлена')}if(!W.length){if(Date.now()<VC.mute)vcLog('пропущено: говорит приложение');else vcLog('фраза без слова «'+VC_WAKE+'»');return}if(!vcWakeOn()&&Date.now()<VC.mute){vcLog('пропущено: говорит приложение');return}if(Date.now()-VC.last<1800)return;let ok='';for(const m of W){if(!m){if(!VC.armed||Date.now()-VC.armed>8000){if(typeof beep==='function')beep(1,1046,.06)}VC.armed=Date.now();continue}ok=vcHandle(m);if(ok){VC.armed=0;P.stop().catch(()=>{});break}}vcHeard(M[0],ok)}));
   VC.lis.push(await P.addListener('listeningState',d=>{VC.act=Date.now();vcLog('микрофон: '+(d&&d.status));if(d&&d.status==='stopped'){VC.on=false;vcPaint();setTimeout(vcListen,500)}}))}
  const pr=P.start({language:'ru-RU',maxResults:3,partialResults:true,popup:false});if(pr&&pr.catch)pr.catch(e=>{vcLog('распознавание оборвалось: '+String(e&&e.message||e).slice(0,60));VC.on=false;vcPaint();setTimeout(vcListen,400)});VC.on=true;VC.err=0;VC.t0=VC.act=Date.now()}
 catch(e){VC.on=false;VC.err=(VC.err||0)+1;vcLog('ошибка запуска: '+(e&&e.message||e));if(VC.err<40)setTimeout(vcListen,VC.err>5?5000:1200)}
 finally{VC.busy=false;vcPaint()}}
async function vcStop(){const P=vcPlug();VC.on=false;vcPaint();if(P){try{await P.stop()}catch(e){}}}
async function vcEnable(){const P=vcPlug();if(!P){toast('Голосовое управление работает в приложении на телефоне');return false}
 try{const a=await P.available();if(!a.available){toast('На телефоне нет распознавания речи');return false}let p=await P.checkPermissions();if(p.speechRecognition!=='granted')p=await P.requestPermissions();if(p.speechRecognition!=='granted'){toast('Нужен доступ к микрофону');return false}return true}catch(e){toast('Не удалось включить микрофон');return false}}
function vcCard(){const on=!!S.settings.vc;return`<div class="card" id="vcCard"><h3>Голосовое управление</h3><div class="srow"><div class="sp">Команды голосом в тренировке<div class="mut xs">микрофон слушает только пока открыта тренировка. Запись никуда не сохраняется.</div></div><button class="tg ${on?'on':''}" data-vc="tg" aria-label="переключить"></button></div>
 ${on?`<div class="srow" style="margin-top:8px"><div class="sp">Слово-маркер «Тренер»<div class="mut xs">команда работает, только если сначала сказать «Тренер», например «Тренер, готово». Так приложение не слышит само себя</div></div><button class="tg ${S.settings.vcWake!==false?'on':''}" data-vcw="tg" aria-label="переключить слово-маркер"></button></div><div class="list" style="margin-top:8px">${VC_CMDS.map(c=>`<div><b>${c[0]}</b><div class="mut xs">${c[1]}</div></div>`).join('')}</div>`:''}</div>`}
document.addEventListener('click',e=>{const b=e.target.closest('[data-vcw]');if(!b)return;S.settings.vcWake=S.settings.vcWake===false;save();b.classList.toggle('on',S.settings.vcWake!==false);toast(S.settings.vcWake!==false?'Команды со словом «Тренер»':'Команды без слова-маркера')});
document.addEventListener('click',async e=>{const b=e.target.closest('[data-vc]');if(!b)return;
 if(S.settings.vc){S.settings.vc=false;save();vcStop();toast('Голос выключен')}else{if(!(await vcEnable())&&!window.VC_TEST)return;S.settings.vc=true;save();toast(S.settings.vcWake!==false?'Голос включён: скажи «Тренер, готово» или «Тренер, дальше»':'Голос включён: скажи «Готово» или «Дальше»');vcListen()}
 if($('stg').classList.contains('on'))renderSet();if($('wo').classList.contains('on'))renderWo()});
/* не слушать собственный голос приложения */
{const say0=say;say=function(t){if(t&&(S.settings.voice||say.force))VC.mute=Date.now()+1200+String(t).length*75;return say0(t)}}
{const ow=openWorkout;openWorkout=function(){const r=ow.apply(this,arguments);setTimeout(vcListen,600);return r};const cw=closeWorkout;closeWorkout=function(){const r=cw.apply(this,arguments);vcStop();return r}}
document.addEventListener('visibilitychange',()=>{if(document.hidden)vcStop();else setTimeout(vcListen,500)});

/* сторож: распознавание на телефоне иногда молча замирает (тишина, ошибка, занятый микрофон) и не сообщает об остановке.
   Раз в 2,5 с проверяем, слушает ли оно на самом деле, и перезапускаем; после 12 с без единого события перезапускаем в любом случае. */
async function vcWatch(){const P=vcPlug();if(!P||VC.busy||!vcWant())return;let on=VC.on;try{const r=await P.isListening();on=!!(r&&r.listening)}catch(e){}
 const idle=Date.now()-(VC.act||0);if(on&&idle<12000)return;if(Date.now()<VC.mute)return;VC.wd=(VC.wd||0)+1;vcLog.l='';vcLog('сторож: перезапуск №'+VC.wd+(on?' (молчит '+Math.round(idle/1000)+' с)':' (не слушает)'));
 if(on){try{await P.stop()}catch(e){}}VC.on=false;VC.act=Date.now();vcListen()}
setInterval(vcWatch,2500);
