/* ===== Голосовое управление тренировкой: слушает только пока открыта тренировка и включено в настройках ===== */
const VC={on:false,busy:false,last:0,mute:0,lis:[],heard:''};
const vcPlug=()=>window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.SpeechRecognition;
const VC_CMDS=[['«Дальше», «Закончить отдых», «Пропустить», «Хватит»','заканчивает отдых'],['«Начать подход», «Старт»','открывает подход с таймером и камерой'],['«Готово», «Подход сделан», «Закончить подход»','отмечает текущий подход'],['«Сделал десять», «Готово, 8 повторов»','отмечает подход с этим числом повторов'],['«Плюс», «Ещё отдых»','добавляет 15 секунд отдыха'],['«Минус»','убирает 15 секунд'],['«Что дальше»','называет следующий подход'],['«Пульс»','называет пульс'],['«Закончить тренировку»','сохраняет тренировку']];
const VC_NUM={один:1,одна:1,раз:1,два:2,две:2,три:3,четыре:4,пять:5,шесть:6,семь:7,восемь:8,девять:9,десять:10,одиннадцать:11,двенадцать:12,тринадцать:13,четырнадцать:14,пятнадцать:15,шестнадцать:16,семнадцать:17,восемнадцать:18,девятнадцать:19,двадцать:20,тридцать:30,сорок:40,пятьдесят:50};
function vcNum(t){const m=t.match(/\d+/);if(m)return +m[0];const L=t.split(/\s+/);for(let i=0;i<L.length;i++){const v=VC_NUM[L[i]],u=VC_NUM[L[i+1]];if(v)return v>=20&&u<10?v+u:v}return 0}
/* команды ищем целыми словами: «шесть» не «есть», «стопы» не «стоп», «импульс» не «пульс» (\b с кириллицей не работает) */
const vcNorm=t=>String(t||'').toLowerCase().replace(/ё/g,'е').replace(/[.,!?]/g,' ').replace(/\s+/g,' ').trim();
const vcW=w=>new RegExp('(?<![а-я])(?:'+w+')(?![а-я])');
const VC_DONE=vcW('готов[оа]?|сделал[аи]?|сделан[оа]?|законч\\S* подход|запиши|запис[аы]\\S*'),VC_FIN=vcW('(?:законч|заверш|сохрани)\\S* трениров\\S*'),VC_PULSE=vcW('пульс'),VC_STOP=vcW('стоп');
/* без слова-маркера команда это короткая фраза (числа не в счёт): в разговоре рядом те же слова звучат внутри длинных */
const vcShort=t=>vcNorm(t).split(' ').filter(w=>w&&!/^\d+$/.test(w)&&!VC_NUM[w]).length<=3;
function vcSay(t){const v=S.settings.voice;S.settings.voice=true;say(t);S.settings.voice=v}
function vcNextText(){const nx=S.active&&curSet();if(!nx)return'Все подходы сделаны';const e=S.active.ex[nx[0]],s=e.sets[nx[1]];return`${EX(e.id).n}, подход ${nx[1]+1} из ${e.sets.length}${e.kind==='cardio'?'':`, ${s.reps} ${e.kind==='time'?'секунд':'повторов'}${e.kind!=='time'&&typeof perSide==='function'&&perSide(EX(e.id))?' на каждую сторону':''}${s.w<0?', помощь '+num(-s.w)+' килограмм':s.w?', '+num(s.w)+' килограмм':''}`}`}
/* разбор фразы; возвращает название выполненной команды или '' */
function vcHandle(raw){const t=vcNorm(raw);if(!t||!S.active)return'';
 const resting=$('rest').classList.contains('on'),timed=resting&&!!rest.cb;let did='';
 if(typeof SR==='object'&&SR){if((VC_DONE.test(t)||VC_STOP.test(t))&&!/трениров/.test(t)){const n=vcNum(t);did='подход сделан'+(n?': '+n:'');srFinish(true,n>0&&n<200?n:0)}else if(vcW('старт|нач\\S* подход|нача(?:ть|л|ла|ли)|начина\\S*|начни|поехали').test(t)){did='старт';const f=$('srFr');if(f)try{f.contentWindow.postMessage({src:'podhod',cmd:'start',n:SR.n},location.origin)}catch(e){}srGo()}else if(vcW('отмен\\S*').test(t)){did='отмена';srCancel()}else if(VC_PULSE.test(t)){did='пульс';const v=hrLive();vcSay(v?'Пульс '+v:'Пульс не подключён')}if(did){VC.last=Date.now();toast('🎙 '+did)}return did}
 if(VC_FIN.test(t)){did='закончить тренировку';if(resting&&!timed)stopRest();finishWorkout()}
 else if(/что дальше|что следующ|сколько остал/.test(t)){did='что дальше';vcSay(vcNextText())}
 else if(VC_PULSE.test(t)){did='пульс';const v=typeof hrLive==='function'?hrLive():0;vcSay(v?'Пульс '+v:'Пульс не подключён')}
 else if(resting&&!timed&&vcW('пропус\\S*|скип|хватит|вперед|следующ\\S*|останов\\S*|стоп|довольно|(?:кон|выключ|убер|прекра|заверш)\\S* отдых\\S*|отдых\\S* (?:законч\\S*|заверш\\S*|конч\\S*|стоп|хватит|все)').test(t)&&!/трениров/.test(t)){did='отдых закончен';$('rSkip').click();vcSay(vcNextText())}
 else if(vcW('плюс|добав\\S*|еще отдых\\S*|подожди').test(t)&&resting){did='+15 с';$('rPlus').click()}
 else if(vcW('минус|убав\\S*|меньше').test(t)&&resting){did='−15 с';$('rMinus').click()}
 else if(VC_DONE.test(t)){
  if(timed){did='готово';$('rSkip').click()}
  else{const nx=curSet();if(nx&&S.active.ex[nx[0]].kind!=='cardio'){if(resting)stopRest();if($('sheet').classList.contains('on'))closeSheet();const s=S.active.ex[nx[0]].sets[nx[1]],n=vcNum(t);ed={i:nx[0],j:nx[1],reps:n>0&&n<200?n:s.reps,w:s.w,rpe:s.rpe||0};did='подход сделан'+(n?': '+n:'');doneSet()}}}
 else if(vcW('дальше|законч\\S* отдых\\S*|хватит|продолж\\S*|нач\\S* подход|начина\\S*|поехали|старт').test(t)){
  if(resting&&!timed){did='дальше';$('rSkip').click();if(/нач\S* подход|поехали|старт/.test(t)){const nx=curSet();if(nx&&S.active.ex[nx[0]].kind!=='cardio')setRun(nx[0],nx[1])}else vcSay(vcNextText())}
  else if(!resting){const nx=curSet();if(nx&&S.active.ex[nx[0]].kind!=='cardio'){did='начать подход';setRun(nx[0],nx[1])}}}
 if(did){VC.last=Date.now();VC.heard=did;toast('🎙 '+did);vcPaint()}return did}
/* слово-маркер: команда выполняется, только если перед ней сказано «Тренер» (приложение само это слово не произносит, поэтому не слышит себя).
   «Тренер» отдельно, а команда следом в течение 8 с, тоже работает (на «Тренер» отвечает коротким сигналом). Выключается в настройках голоса. */
const VC_WAKE='тренер';
/* «Тренер» услышан: озвучка сразу замолкает, чтобы слушать команду */
function vcHush(){try{const T=window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.TextToSpeech;if(T&&T.stop)T.stop().catch(()=>{});if(window.speechSynthesis)speechSynthesis.cancel()}catch(e){}VC.mute=0}
function vcWakeOn(){return S.settings.vcWake!==false}
function vcWake(M){if(!vcWakeOn())return M.filter(vcShort);const out=[];for(const m of M){const t=String(m||'').toLowerCase().replace(/ё/g,'е');const i=t.search(/тренер\S*/);if(i>=0){out.push(t.slice(i).replace(/^тренер\S*[\s,.!?]*/,'').trim());continue}if(VC.armed&&Date.now()-VC.armed<8000&&vcShort(t))out.push(t)}return out}
function vcLog(m){if(typeof dbgLog==='function'&&vcLog.l!==m){vcLog.l=m;dbgLog('голос',m)}}
/* показывает на экране, что услышал микрофон, и сработала ли команда */
function vcHeard(txt,ok){VC.txt=txt;/* в журнал идёт команда или то, что сказано после «Тренер»; посторонний разговор туда не попадает */{const i=vcWakeOn()?txt.toLowerCase().search(/тренер/):-1;vcLog(ok?'команда «'+ok+'»':i>=0?'не понял: '+txt.slice(i,i+60):'услышал фразу без команды')}let e=$('vcHd');if(!e){e=document.createElement('div');e.id='vcHd';document.body.appendChild(e)}e.textContent=ok?'🎙 '+txt+' ✓':'🎙 '+txt;e.classList.toggle('ok',!!ok);e.classList.add('on');clearTimeout(vcHeard.t);vcHeard.t=setTimeout(()=>e.classList.remove('on'),ok?1800:3000)}
function vcWant(){return!!(S.settings.vc&&S.active&&$('wo').classList.contains('on')&&!document.hidden)}
function vcPaint(){const bad=VC.fail>4;document.querySelectorAll('.vcp').forEach(b=>{b.classList.toggle('on',VC.on&&!bad);b.title=bad?'голос сейчас не распознаётся':VC.on?'слушаю':'голос выключен'})}
/* подход, который закроет «готово»: в подходе на повторы за командой часто идёт число, поэтому её не выполняем сразу */
function vcTarget(){const r=$('rest').classList.contains('on')&&!!rest.cb,q=SR?[SR.i,SR.j]:r?null:S.active&&curSet();return q&&S.active.ex[q[0]]?{k:q.join()+(SR?'*':''),reps:S.active.ex[q[0]].kind==='reps'}:null}
const vcIsDone=m=>{const t=vcNorm(m);return(VC_DONE.test(t)||!!SR&&VC_STOP.test(t))&&!/трениров/.test(t)};
/* распознаватель отдаёт фразу по мере речи: «готово», «готово 12», «готово 12 повторов». Ждём, пока она перестанет расти, и берём число */
function vcWait(W,ms){const g=vcTarget(),k=W.join('|');if(VC.pend&&VC.pend.txt===k)return;clearTimeout(VC.pt);VC.pend={txt:k,W,key:g&&g.k};VC.pt=setTimeout(()=>{const p=VC.pend,q=vcTarget();VC.pend=null;/* подход за это время закрыли пальцем: следующий не трогаем */if(p&&vcWant()&&(q&&q.k)===p.key)vcRun(p.W)},ms)}
function vcUnwait(){clearTimeout(VC.pt);VC.pend=null}
function vcRun(W){const P=vcPlug();let ok='',tx='';for(const m of W){if(!m){if(!VC.armed||Date.now()-VC.armed>8000){if(typeof beep==='function')beep(1,1046,.06)}VC.armed=Date.now();continue}ok=vcHandle(m);if(ok){tx=vcNorm(m);VC.armed=0;if(P)P.stop().catch(()=>{});break}}if(ok)VC.done=vcIsDone(tx)?tx:'';return ok}
function vcText(M){VC.act=Date.now();if(!M.length)return;VC.got=true;if(VC.fail){VC.fail=0;vcPaint()}const W=vcWake(M);if(vcWakeOn()&&W.length&&Date.now()<VC.mute){vcHush();vcLog('«Тренер»: озвучка остановлена')}
 if(!W.length){vcUnwait();if(Date.now()<VC.mute)vcLog('пропущено: говорит приложение');else vcLog(vcWakeOn()?'фраза без слова «'+VC_WAKE+'»':'длинная фраза, не команда');return}
 if(!vcWakeOn()&&Date.now()<VC.mute){vcLog('пропущено: говорит приложение');return}
 const since=Date.now()-VC.last;if(since<1800)return;const D=W.filter(vcIsDone),g=vcTarget();
 /* итог той же фразы пришёл ещё раз, когда подход уже записан: он не для следующего подхода */if(D.length&&VC.done&&since<8000&&D.some(m=>vcNorm(m).startsWith(VC.done)||VC.done.startsWith(vcNorm(m))))return;
 if(D.length&&g&&g.reps){const N=D.filter(m=>vcNum(vcNorm(m)));vcWait(N.length?N:D,900);vcHeard(M[0],'');return}
 if(!vcWakeOn()){vcWait(W,500);vcHeard(M[0],'');return}
 vcUnwait();vcHeard(M[0],vcRun(W))}
/* сессия распознавания кончилась. Падает сразу и без слов (нет сети, микрофон занят звонком): слушаем снова всё реже и говорим об этом один раз */
function vcEnd(sid){if(sid!==VC.sid||VC.over===sid)return;VC.over=sid;VC.on=false;VC.fail=!VC.got&&Date.now()-VC.t0<1200?(VC.fail||0)+1:0;const f=VC.fail,d=f<3?500:f<5?2000:f<8?5000:15000;VC.next=Date.now()+d-50;
 if(f===5&&vcWant())toast('Голос сейчас не распознаётся: нет сети или занят микрофон. Кнопки работают');vcPaint();setTimeout(vcListen,d)}
async function vcListen(){const P=vcPlug();if(!P||VC.busy||!vcWant()||Date.now()<(VC.next||0))return;VC.busy=true;const sid=VC.sid=(VC.sid||0)+1;VC.got=false;VC.t0=Date.now();
 try{if(!VC.lis.length){VC.lis.push(await P.addListener('partialResults',d=>vcText((d&&d.matches)||[])));
   VC.lis.push(await P.addListener('listeningState',d=>{VC.act=Date.now();vcLog('микрофон: '+(d&&d.status));if(d&&d.status==='stopped')vcEnd(VC.sid)}))}
  const pr=P.start({language:'ru-RU',maxResults:3,partialResults:true,popup:false});if(pr&&pr.catch)pr.catch(e=>{vcLog('распознавание оборвалось: '+String(e&&e.message||e).slice(0,60));vcEnd(sid)});VC.on=true;VC.t0=VC.act=Date.now()}
 catch(e){vcLog('ошибка запуска: '+(e&&e.message||e));vcEnd(sid)}
 finally{VC.busy=false;vcPaint()}}
async function vcStop(){const P=vcPlug();VC.on=false;vcUnwait();vcPaint();if(P){try{await P.stop()}catch(e){}}}
async function vcEnable(){const P=vcPlug();if(!P){toast('Голосовое управление работает в приложении на телефоне');return false}
 try{const a=await P.available();if(!a.available){toast('На телефоне нет распознавания речи');return false}let p=await P.checkPermissions();if(p.speechRecognition!=='granted')p=await P.requestPermissions();if(p.speechRecognition!=='granted'){toast('Нужен доступ к микрофону');return false}return true}catch(e){toast('Не удалось включить микрофон');return false}}
function vcCard(){const on=!!S.settings.vc;return`<div class="card" id="vcCard"><h3>Голосовое управление</h3><div class="srow"><div class="sp">Команды голосом в тренировке<div class="mut xs">микрофон слушает только пока открыта тренировка. Запись никуда не сохраняется.</div></div><button class="tg ${on?'on':''}" data-vc="tg" aria-label="переключить"></button></div>
 ${on?`<div class="srow" style="margin-top:8px"><div class="sp">Слово-маркер «Тренер»<div class="mut xs">команда работает, только если сначала сказать «Тренер», например «Тренер, готово». Так приложение не слышит само себя</div></div><button class="tg ${S.settings.vcWake!==false?'on':''}" data-vcw="tg" aria-label="переключить слово-маркер"></button></div><div class="list" style="margin-top:8px">${VC_CMDS.map(c=>`<div><b>${c[0]}</b><div class="mut xs">${c[1]}</div></div>`).join('')}</div>`:''}</div>`}
document.addEventListener('click',e=>{const b=e.target.closest('[data-vcw]');if(!b)return;S.settings.vcWake=S.settings.vcWake===false;save();b.classList.toggle('on',S.settings.vcWake!==false);toast(S.settings.vcWake!==false?'Команды со словом «Тренер»':'Команды без слова-маркера')});
document.addEventListener('click',async e=>{const b=e.target.closest('[data-vc]');if(!b)return;
 if(S.settings.vc){S.settings.vc=false;save();vcStop();toast('Голос выключен')}else{if(!(await vcEnable())&&!window.VC_TEST)return;S.settings.vc=true;VC.fail=VC.next=0;save();toast(S.settings.vcWake!==false?'Голос включён: скажи «Тренер, готово» или «Тренер, дальше»':'Голос включён: скажи «Готово» или «Дальше»');vcListen()}
 if($('stg').classList.contains('on'))renderSet();if($('wo').classList.contains('on'))renderWo()});
/* не слушать собственный голос приложения */
{const say0=say;say=function(t){if(t&&(S.settings.voice||say.force))VC.mute=Date.now()+1200+String(t).length*75;return say0(t)}}
{const ow=openWorkout;openWorkout=function(){const r=ow.apply(this,arguments);setTimeout(vcListen,600);return r};const cw=closeWorkout;closeWorkout=function(){const r=cw.apply(this,arguments);vcStop();return r}}
document.addEventListener('visibilitychange',()=>{if(document.hidden)vcStop();else{VC.next=0;setTimeout(vcListen,500)}});

/* сторож: распознавание на телефоне иногда молча замирает (тишина, ошибка, занятый микрофон) и не сообщает об остановке.
   Раз в 2,5 с проверяем, слушает ли оно на самом деле, и перезапускаем; после 12 с без единого события перезапускаем в любом случае. */
async function vcWatch(){const P=vcPlug();if(!P||VC.busy||!vcWant()||Date.now()<(VC.next||0))return;let on=VC.on;try{const r=await P.isListening();on=!!(r&&r.listening)}catch(e){}
 const idle=Date.now()-(VC.act||0);if(on&&idle<12000)return;if(Date.now()<VC.mute)return;VC.wd=(VC.wd||0)+1;vcLog.l='';vcLog('сторож: перезапуск №'+VC.wd+(on?' (молчит '+Math.round(idle/1000)+' с)':' (не слушает)'));
 if(on){try{await P.stop()}catch(e){}}VC.on=false;VC.act=Date.now();vcListen()}
setInterval(vcWatch,2500);
