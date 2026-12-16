/* ===== Режим отладки: журнал ошибок и замеров камеры, который можно отправить разработчику ===== */
function dbgErr(m){try{const L=JSON.parse(localStorage.getItem('podhod-errs')||'[]');L.push([new Date().toISOString().slice(5,19),String(m).slice(0,240)]);localStorage.setItem('podhod-errs',JSON.stringify(L.slice(-30)))}catch(e){}}
window.addEventListener('error',e=>dbgErr((e.message||'error')+' @'+String(e.filename||'').split('/').pop()+':'+(e.lineno||0)));
window.addEventListener('unhandledrejection',e=>dbgErr('promise: '+(e.reason&&e.reason.message||e.reason)));
function dbgCam(){try{return JSON.parse(localStorage.getItem('podhod-dbg')||'[]')}catch(e){return[]}}
function dbgJournal(){const s=S.settings;let errs=[];try{errs=JSON.parse(localStorage.getItem('podhod-errs')||'[]')}catch(e){}
 return{app:(document.body.innerHTML.match(/Подход (\d[\d.]*)/)||[])[1]||'',made:new Date().toISOString(),ua:navigator.userAgent,screen:innerWidth+'x'+innerHeight+'@'+devicePixelRatio,
  settings:{camSet:s.camSet,camDelay:s.camDelay,camFace:s.camFace,quickSet:s.quickSet,mode:s.mode,hr:!!s.hrDevice},
  note:'cam[].s: [сек, угол, фаза, okStreak, видимость %, повторы, предупреждение, вид, сторона]',errs,cam:dbgCam()}}
const dbgText=()=>JSON.stringify(dbgJournal());
function dbgSync(){try{if(S.settings.debug)localStorage.setItem('podhod-debug','1');else localStorage.removeItem('podhod-debug')}catch(e){}}
function dbgCard(){const on=!!S.settings.debug,C=dbgCam(),n=C.reduce((a,x)=>a+(x.s||[]).length,0);
 return`<div class="card" id="dbgCard"><h3>Отладка</h3><div class="srow"><div class="sp">Режим отладки<div class="mut xs">камера копит замеры (угол, видимость, фазы), приложение записывает ошибки. Видео и фото в журнал не попадают.</div></div><button class="tg ${on?'on':''}" data-dbg="tg" aria-label="переключить"></button></div>
 ${on||n?`<div class="mut sm" style="margin:8px 0">В журнале: записей камеры ${C.length}, замеров ${n}. Хранятся две последние съёмки.</div><div class="grid2"><button class="btn s" data-dbg="copy">Скопировать журнал</button><button class="btn s sec" data-dbg="share">Поделиться файлом</button></div>
 <div class="grid2" style="margin-top:8px">${typeof syncOn==='function'&&syncOn()?'<button class="btn s sec" data-dbg="cloud">Отправить в облако</button>':'<span></span>'}<button class="btn s sec" data-dbg="clear">Очистить</button></div>`:''}</div>`}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-dbg]');if(!b)return;const k=b.dataset.dbg;
 if(k==='tg'){S.settings.debug=!S.settings.debug;save();dbgSync();renderSet();if(S.settings.debug)toast('Отладка включена: открой камеру и сделай подход')}
 else if(k==='copy'){try{await navigator.clipboard.writeText(dbgText());toast('Журнал скопирован, вставь его в чат')}catch(x){sheet(`<h2>Журнал</h2><textarea style="width:100%;height:220px" readonly>${esc(dbgText())}</textarea><button class="btn sec" data-close style="margin-top:10px">Закрыть</button>`)}}
 else if(k==='share'){const t=dbgText();try{const f=new File([t],'podhod-log.json',{type:'application/json'});if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:'Журнал Подхода'});return}}catch(x){if(x&&x.name==='AbortError')return}
  try{await navigator.share({text:t,title:'Журнал Подхода'})}catch(x){try{await navigator.clipboard.writeText(t);toast('Поделиться не вышло, журнал скопирован')}catch(y){toast('Не получилось, нажми «Скопировать журнал»')}}}
 else if(k==='cloud'){S.dbgLog={ts:Date.now(),data:dbgJournal()};save();try{S.dirty=true;await push();toast(S.dirty?'Не отправилось, попробуй ещё раз':'Журнал в облаке: твой ИИ прочитает его командой get_debug_log')}catch(x){toast('Не отправилось')}}
 else if(k==='clear'){try{localStorage.removeItem('podhod-dbg');localStorage.removeItem('podhod-errs')}catch(x){}delete S.dbgLog;save();renderSet();toast('Журнал очищен')}});
dbgSync();
