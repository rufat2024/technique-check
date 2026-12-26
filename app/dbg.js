/* ===== Режим отладки: журнал ошибок и замеров камеры, который можно отправить разработчику ===== */
function dbgErr(m){try{try{dbgLog('ошибка',m)}catch(e){}const L=JSON.parse(localStorage.getItem('podhod-errs')||'[]');L.push([new Date().toISOString().slice(5,19),String(m).slice(0,240)]);localStorage.setItem('podhod-errs',JSON.stringify(L.slice(-30)))}catch(e){}}
window.addEventListener('error',e=>dbgErr((e.message||'error')+' @'+String(e.filename||'').split('/').pop()+':'+(e.lineno||0)));
window.addEventListener('unhandledrejection',e=>dbgErr('promise: '+(e.reason&&e.reason.message||e.reason)));
/* общий журнал событий (только при включённой отладке): голос, пульс, устройства, сторонние данные, сервер, уведомления, экраны */
function dbgLog(cat,msg){try{if(!S.settings.debug)return;const L=JSON.parse(localStorage.getItem('podhod-evs')||'[]');const t=new Date();L.push([t.toTimeString().slice(0,8),cat,String(msg).slice(0,300)]);localStorage.setItem('podhod-evs',JSON.stringify(L.slice(-600)))}catch(e){}}
function dbgEvs(){try{return JSON.parse(localStorage.getItem('podhod-evs')||'[]')}catch(e){return[]}}
/* текст тоста для журнала: журнал читает ИИ, поэтому еда, вес, настроение и цикл туда не идут. Убираем числа, слова в кавычках и всё после двоеточия; причины ошибок оставляем */
function dbgTx(t){t=String(t).replace(/^[^А-Яа-яЁёA-Za-z«]+/,'');if($('life').classList.contains('on')||/месячн|цикл|отметк|день начала|близост|беременн/i.test(t))return'…';if(/^Не |ошибк|сервер|Bluetooth/i.test(t))return t;
 return t.replace(/«[^»]*»/g,'«…»').replace(/:\s[\s\S]*$/,': …').replace(/\d+([.,]\d+)?/g,'#')}
/* показания весов и состава тела остаются на экране источника, в журнале только сколько записей пришло */
function dbgDiag(d){if(!d||!d.types)return d||null;d=clone(d);const own=k=>/weight|fat|mass|body|bmi/i.test(k);for(const k in d.types)if(own(k)&&d.types[k])delete d.types[k].tail;for(const k in d.agg||{})if(own(k))delete d.agg[k];return d}
/* стереть журнал с телефона и из облака: пустая отметка свежее прежнего журнала, поэтому слияние его не вернёт */
function dbgWipe(){try{['podhod-dbg','podhod-errs','podhod-evs'].forEach(k=>localStorage.removeItem(k))}catch(x){}if(S.dbgLog)S.dbgLog={ts:Date.now()}}
function dbgState(){const o={};try{o.hr={device:!!S.settings.hrDevice,connected:!!HR.id,bpm:HR.bpm,ageSec:HR.at?Math.round((Date.now()-HR.at)/1000):null,log:HR.log.length}}catch(e){}
 try{const h=hcState();o.health={on:!!h.on,msg:typeof hcMsg==='string'?hcMsg:'',diag:dbgDiag(h.diag)}}catch(e){}
 try{o.sync={on:syncOn(),msg:typeof syncMsg==='string'?syncMsg:'',dirty:!!S.dirty,google:!!S.sync.google}}catch(e){}
 try{o.voice={set:!!S.settings.vc,plugin:!!vcPlug(),on:VC.on,err:VC.err||0,heard:VC.heard||''}}catch(e){}
 try{o.plugins=Object.keys(window.Capacitor&&Capacitor.Plugins||{})}catch(e){}
 try{o.hrBg={set:!!S.settings.hrBg,st:(typeof HBGS!=='undefined'&&HBGS.st)||null,checked:(typeof HBGS!=='undefined'&&HBGS.last)||0,own:((S.health||{}).own||[]).length,ownLast:(((S.health||{}).own||[]).slice(-3)).map(x=>[new Date(x[0]*1000).toISOString().slice(5,16),x[1]])};o.online=navigator.onLine}catch(e){}
 try{o.devices=(S.devices||[]).map(d=>({type:d.type,name:[d.brand,d.model].filter(Boolean).join(' '),bid:!!d.bid,seen:d.seen||null,bat:d.bat}));o.scale={name:S.settings.scaleName||'',lastBle:(S.meas.filter(m=>m.src&&m.src.weight==='ble').slice(-1)[0]||{}).date||null}}catch(e){}
 try{o.workout=S.active?{title:S.active.title,min:Math.round((Date.now()-S.active.start)/60000),rest:$('rest').classList.contains('on'),set:typeof SR==='object'&&!!SR}:null}catch(e){}return o}
function dbgWrap(name,cat,fmt){try{const f=window[name];if(typeof f!=='function'||f.__dbg)return;const w=function(){let r;try{r=f.apply(this,arguments)}catch(e){dbgLog(cat,name+' ошибка: '+(e&&e.message||e));throw e}
   const done=x=>{try{dbgLog(cat,name+(fmt?' '+fmt([].slice.call(arguments),x):''))}catch(e){}};if(r&&typeof r.then==='function')r.then(done,e=>dbgLog(cat,name+' ошибка: '+(e&&e.message||e)));else done(r);return r};w.__dbg=1;window[name]=w}catch(e){}}
window.addEventListener('load',()=>{try{
 dbgWrap('hrConnect','пульс',()=>HR.id?'подключён':'не подключён');dbgWrap('hrDisconnect','пульс');
 dbgWrap('scaleStart','весы');dbgWrap('scaleStop','весы');{const w=r=>'вес '+(r&&r.kg?'есть':'нет')+', сопротивление '+(r&&r.imp?'есть':'нет');dbgWrap('scaleSave','весы',a=>w(a[0]));dbgWrap('scaleFinish','весы',()=>'итог: '+w(SC.best))}
 dbgWrap('hcConnect','данные',()=>typeof hcMsg==='string'?hcMsg:'');dbgWrap('hcSync','данные',()=>{const d=dbgDiag(hcState().diag)||{};return(typeof hcMsg==='string'?hcMsg:'')+' '+JSON.stringify({auth:d.auth,authErr:d.authErr,types:d.types,err:d.err}).slice(0,260)});
 try{const hs=window.hcSync;window.hcSync=async function(){const r=await hs.apply(this,arguments);try{if(S.settings.debug&&typeof syncOn==='function'&&syncOn()&&!dbgWrap.busy&&/* чтение ничего не дало (или нет доступа): тот же журнал шлём не чаще раза в час */(r||Date.now()-((S.dbgLog||{}).ts||0)>36e5)){dbgWrap.busy=1;S.dbgLog={ts:Date.now(),data:dbgJournal()};S.dirty=true;save();await push();dbgLog('сервер','журнал отправлен в облако после обновления данных')}}catch(e){}finally{dbgWrap.busy=0}return r};window.hcSync.__dbg=1}catch(e){}
 dbgWrap('push','сервер',()=>typeof syncMsg==='string'?syncMsg:'');dbgWrap('pull','сервер',()=>typeof syncMsg==='string'?syncMsg:'');
 dbgWrap('restNotify','уведомления',a=>a[0]>0?'через '+a[0]+' с':'отмена');dbgWrap('setupRemind','уведомления',(a,r)=>'результат '+r);
 dbgWrap('startRest','тренировка',a=>a[0]+' с');dbgWrap('stopRest','тренировка');dbgWrap('openWorkout','тренировка');dbgWrap('closeWorkout','тренировка');dbgWrap('finishWorkout','тренировка');
 dbgWrap('setRun','тренировка',a=>'упр '+a[0]+' подход '+a[1]+(typeof SR==='object'&&SR?' камера '+(SR.cam?'да':'нет'):''));dbgWrap('srFinish','тренировка',a=>'повторы '+(a[1]||'')+(typeof SR==='object'&&SR?'':' ок'));dbgWrap('srCancel','тренировка');dbgWrap('doneSet','тренировка');
 dbgWrap('toast','экран',a=>'«'+dbgTx(a[0])+'»');dbgWrap('show','экран',a=>a[0]);dbgWrap('openFull','экран',a=>a[0]);dbgWrap('openCheck','камера',a=>a[0]);
 let last='';setInterval(()=>{try{if(!S.settings.debug||!S.settings.hrDevice)return;const st=!HR.id?'нет связи':Date.now()-HR.at<15000?'идёт':'связь есть, значений нет';if(st!==last){last=st;dbgLog('пульс','состояние: '+st+(HR.bpm?' ('+HR.bpm+')':''))}}catch(e){}},4000);
 window.addEventListener('online',()=>dbgLog('сеть','онлайн'));window.addEventListener('offline',()=>dbgLog('сеть','офлайн'));document.addEventListener('visibilitychange',()=>dbgLog('экран',document.hidden?'приложение свёрнуто':'приложение открыто'));
}catch(e){}});
function dbgCam(){try{return JSON.parse(localStorage.getItem('podhod-dbg')||'[]')}catch(e){return[]}}
function dbgJournal(){const s=S.settings;let errs=[];try{errs=JSON.parse(localStorage.getItem('podhod-errs')||'[]')}catch(e){}
 return{app:(document.body.innerHTML.match(/NookFit (\d[\d.]*)/)||[])[1]||'',made:new Date().toISOString(),ua:navigator.userAgent,screen:innerWidth+'x'+innerHeight+'@'+devicePixelRatio,
  settings:{camSet:s.camSet,camDelay:s.camDelay,camFace:s.camFace,quickSet:s.quickSet,mode:s.mode,hr:!!s.hrDevice,pip:!!s.pip,pipKind:s.pipKind||'pip',pipSup:typeof PIP==='object'?PIP.sup:null,pipSent:typeof PIP==='object'?PIP.sent:null,flPerm:typeof PIP==='object'?PIP.flPerm:null,voice:!!s.voice},
  state:dbgState(),ev:dbgEvs(),note:'ev: [время, раздел, событие]; cam[].s: [сек, угол, фаза, okStreak, видимость %, повторы, предупреждение, вид, сторона]',errs,cam:dbgCam()}}
const dbgText=()=>JSON.stringify(dbgJournal());
function dbgSync(){try{if(S.settings.debug)localStorage.setItem('podhod-debug','1');else localStorage.removeItem('podhod-debug')}catch(e){}}
function dbgCard(){const on=!!S.settings.debug,C=dbgCam(),n=C.reduce((a,x)=>a+(x.s||[]).length,0);
 return`<div class="card" id="dbgCard"><h3>Отладка</h3><div class="srow"><div class="sp">Режим отладки<div class="mut xs">приложение записывает всё, что помогает найти проблему: камеру (угол, видимость, фазы), голос (только команды), пульс и устройства, сторонние данные, связь с сервером, уведомления, экраны и ошибки. Когда обновились сторонние данные, журнал сам уходит в твоё облако (если оно подключено). Видео, фото, звук, посторонние разговоры, еда, вес, настроение и цикл в журнал не попадают. Когда выключишь отладку, журнал сотрётся с телефона и из облака.</div></div><button class="tg ${on?'on':''}" data-dbg="tg" aria-label="переключить"></button></div>
 ${on||n?`<div class="mut sm" style="margin:8px 0">В журнале: событий ${dbgEvs().length}, записей камеры ${C.length}, замеров ${n}. Хранятся 600 последних событий и две съёмки.</div><div class="grid2"><button class="btn s" data-dbg="copy">Скопировать журнал</button><button class="btn s sec" data-dbg="share">Поделиться файлом</button></div>
 <div class="grid2" style="margin-top:8px">${typeof syncOn==='function'&&syncOn()?'<button class="btn s sec" data-dbg="cloud">Отправить в облако</button>':'<span></span>'}<button class="btn s sec" data-dbg="clear">Очистить</button></div>`:''}</div>`}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-dbg]');if(!b)return;const k=b.dataset.dbg;
 if(k==='tg'){S.settings.debug=!S.settings.debug;if(!S.settings.debug)dbgWipe();save();dbgSync();renderSet();if(S.settings.debug)toast('Отладка включена: повтори проблему и пришли журнал')}
 else if(k==='copy'){try{await navigator.clipboard.writeText(dbgText());toast('Журнал скопирован, вставь его в чат')}catch(x){sheet(`<h2>Журнал</h2><textarea style="width:100%;height:220px" readonly>${esc(dbgText())}</textarea><button class="btn sec" data-close style="margin-top:10px">Закрыть</button>`)}}
 else if(k==='share'){const t=dbgText();/* в приложении на телефоне системного «Поделиться» из страницы нет: журнал идёт файлом, как копия данных */
  if(typeof fileOut==='function'&&window.Capacitor&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform()&&Capacitor.Plugins&&Capacitor.Plugins.Filesystem){await fileOut('nookfit-log-'+today()+'-'+hm(Date.now()).replace(/\D/g,'')+'.json',t,'application/json','Журнал');return}
  try{const f=new File([t],'podhod-log.json',{type:'application/json'});if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:'Журнал NookFit'});return}}catch(x){if(x&&x.name==='AbortError')return}
  try{await navigator.share({text:t,title:'Журнал NookFit'})}catch(x){try{await navigator.clipboard.writeText(t);toast('Поделиться не вышло, журнал скопирован')}catch(y){toast('Не получилось, нажми «Скопировать журнал»')}}}
 else if(k==='cloud'){S.dbgLog={ts:Date.now(),data:dbgJournal()};save();try{S.dirty=true;await push();toast(S.dirty?'Не отправилось, попробуй ещё раз':'Журнал в облаке: твой ИИ прочитает его командой get_debug_log')}catch(x){toast('Не отправилось')}}
 else if(k==='clear'){dbgWipe();save();renderSet();toast('Журнал очищен')}});
dbgSync();
