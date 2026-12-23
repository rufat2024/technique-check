'use strict';
/* ===== «Обновления» (5.93): новая версия приложения из самого приложения =====
   Сервер (/api/app/latest) отдаёт номер свежей сборки, адрес файла, отпечаток SHA-256 и «что нового».
   Сборка вне магазина: файл качается только с адреса наших выпусков, сверяется по отпечатку и по подписи
   (модуль NfUpdate), дальше обычное окно установки Android.
   Сборка из Google Play: права на установку нет, «Обновить» открывает страницу магазина (правило магазина).
   Запись о версии хранится на телефоне (localStorage nf-upd) и в облако не уходит: у каждого телефона своя сборка. */
const UPD_KEY='nf-upd',UPD_URL=/^https:\/\/github\.com\/rufat2024\/technique-check\/releases\/download\/podhod-\d+\/podhod\.apk$/,UPD_PKG='com.rufat.podhod';
const UPD_ERR={net:'Нет связи. Проверь интернет и попробуй ещё раз.',http:'Файл пока недоступен. Попробуй позже.',hash:'Файл скачался с ошибкой и не прошёл проверку. Попробуй ещё раз.',sign:'Файл подписан не нами. Установка отменена.',package:'Это не NookFit. Установка отменена.',broken:'Файл повреждён. Попробуй ещё раз.',older:'На телефоне уже версия новее.',url:'Адрес файла не наш. Установка отменена.',busy:'Уже скачивается.',nofile:'Файл не найден, скачай ещё раз.',fail:'Не получилось открыть установку.'};
let UPD_ME=null,UPD_BUSY=false;
function updSt(){try{const o=JSON.parse(localStorage.getItem(UPD_KEY)||'{}');return o&&typeof o==='object'?o:{}}catch(e){return{}}}
function updPut(o){try{localStorage.setItem(UPD_KEY,JSON.stringify(o))}catch(e){}}
const updP=()=>window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.NfUpdate||null;
/* запись сервера принимаем, только если адрес наш и отпечаток на месте */
function updClean(r){if(!r||typeof r!=='object')return null;const code=+r.code,size=+r.size;
 if(!Number.isInteger(code)||code<1||!/^\d+(\.\d+){1,2}$/.test(String(r.ver||''))||!UPD_URL.test(String(r.url||''))||!/^[0-9a-f]{64}$/.test(String(r.sha256||'')))return null;
 return{code,ver:String(r.ver),url:String(r.url),sha256:String(r.sha256),size:size>0?size:0,notes:(Array.isArray(r.notes)?r.notes:[]).map(x=>String(x).replace(/^NookFit\s+[\d.]+:\s*/,'').trim()).map(x=>x.charAt(0).toUpperCase()+x.slice(1)).filter(Boolean).slice(0,5)}}
function updVerCmp(a,b){const x=String(a).split('.').map(Number),y=String(b).split('.').map(Number);for(let i=0;i<3;i++){const d=(x[i]||0)-(y[i]||0);if(d)return d>0?1:-1}return 0}
/* что стоит на телефоне: номер сборки и можно ли ставить самим */
async function updMine(){if(UPD_ME)return UPD_ME;const me={code:0,ver:APP_VER,canInstall:false,store:false,native:false};
 try{const A=window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.App;if(A&&A.getInfo&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform()){const i=await A.getInfo();me.code=+i.build||0;me.native=true}}catch(e){}
 try{const P=updP();if(P&&me.native){const i=await P.info();me.canInstall=!!i.canInstall;me.store=!!i.store}}catch(e){}
 return UPD_ME=me}
function updNew(){const r=updClean(updSt().rel),me=UPD_ME;if(!r||!me)return null;return(me.code?r.code>me.code:updVerCmp(r.ver,me.ver)>0)?r:null}
async function updCheck(manual){await updMine();
 try{const r=await fetch(SERVER+'/api/app/latest',{cache:'no-store'});if(!r.ok)throw new Error('http');const j=await r.json();const st=updSt();st.rel=updClean(j&&j.rel);st.at=Date.now();updPut(st)}
 catch(e){if(manual)toast('Нет связи с сервером');updDraw();return false}
 const n=updNew();if(manual&&!n)toast('У тебя свежая версия');
 /* установленное догнало скачанное: файл больше не нужен */
 if(!n)try{const P=updP();if(P&&UPD_ME.canInstall)P.clean().catch(()=>{})}catch(e){}
 updDraw();return true}
const updMb=b=>b>0?Math.round(b/1048576)+' МБ':'';
const updWhen=t=>{if(!t)return'ещё не проверяли';const d=new Date(t),p=n=>String(n).padStart(2,'0');return'проверено '+(new Date().toDateString()===d.toDateString()?'сегодня':p(d.getDate())+'.'+p(d.getMonth()+1))+' в '+p(d.getHours())+':'+p(d.getMinutes())};
function updBoxHtml(){const n=updNew(),st=updSt(),me=UPD_ME||{ver:APP_VER};
 if(n)return`<div class="card sgc" id="updApp" style="--c:#35c26b"><div class="row"><span class="sgi">⬇️</span><div class="sp"><b>NookFit ${esc(n.ver)}</b><div class="mut xs">у тебя ${esc(me.ver)}${n.size?' · '+updMb(n.size):''}</div></div></div>
 ${n.notes.length?`<ul class="mut sm" style="margin:10px 0 0;padding-left:18px">${n.notes.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}
 <button class="btn" id="updGo" style="margin-top:12px">Обновить</button><div class="mut xs" style="margin-top:8px">Твои данные остаются на месте.</div></div>`;
 return`<div class="card sgc" id="updApp" style="--c:#35c26b"><div class="row"><span class="sgi">✅</span><div class="sp"><b>NookFit ${esc(me.ver)}</b><div class="mut xs">свежая версия · ${updWhen(st.at)}</div></div></div><button class="btn sec" id="updChk" style="margin-top:12px">Проверить</button></div>`}
function updDraw(){try{const b=$('updBox');if(b)b.innerHTML=updBoxHtml();if(typeof meGrp!=='undefined'&&!meGrp&&typeof meOpen==='function')meOpen(meGrp);updSumCard()}catch(e){}}
/* «Сводка»: маленькая карточка, пока новая версия не поставлена; «Позже» прячет её до следующей версии */
function updSumCard(){const box=$('sumPage');if(!box)return;const old=$('updCard');if(old)old.remove();const n=updNew();if(!n||updSt().skip===n.code)return;const f0=box.querySelector('[data-blk]');if(!f0)return;
 f0.insertAdjacentHTML('beforebegin',`<div class="tip" id="updCard" style="margin:0 0 10px;display:flex;gap:8px;align-items:center"><span class="sp">⬇️ <b>Вышла NookFit ${esc(n.ver)}</b><div class="mut xs">${esc(n.notes[0]||'есть обновление')}</div></span><button class="pill" data-upd="open">Обновить</button><button class="pill" data-upd="skip" aria-label="Позже">✕</button></div>`)}
function updOpen(){show('me');meOpen('upd')}
function updSheet(n,body){sheet(`<h2>NookFit ${esc(n.ver)}</h2>${body}`)}
async function updGo(){const n=updNew(),me=await updMine();if(!n)return;
 if(!me.canInstall){/* из магазина или в браузере: обновляет магазин */
  if(me.store||me.native){try{window.open('https://play.google.com/store/apps/details?id='+UPD_PKG,'_system')}catch(e){}}else toast('Обновление ставится в приложении на телефоне');return}
 if(UPD_BUSY)return;const P=updP();
 try{const rd=await P.ready();if(rd.ok&&+rd.code===n.code)return updInstall(n)}catch(e){}
 const cell=navigator.connection&&navigator.connection.type==='cellular';
 if(cell&&!(await ask(`Сейчас мобильный интернет. Скачать ${updMb(n.size)||'обновление'}?`,'Скачать')))return;
 UPD_BUSY=true;let h=null;
 updSheet(n,`<div class="mut sm" id="updTxt" style="margin-top:6px">Скачиваю…</div><div style="height:8px;border-radius:99px;background:var(--card2);margin-top:12px;overflow:hidden"><i id="updBar" style="display:block;height:100%;width:0;background:var(--acc);border-radius:99px;transition:width .3s"></i></div>
 <div class="mut xs" style="margin-top:12px">🔒 Файл берётся только с нашего адреса и проверяется перед установкой.</div><button class="btn sec" id="updStop" style="margin-top:12px">Отмена</button>`);
 $('updStop').onclick=()=>{P.cancel().catch(()=>{});closeSheet()};
 try{h=await P.addListener('progress',p=>{const tot=+p.total>0?+p.total:n.size,b=$('updBar'),t=$('updTxt');if(b&&tot)b.style.width=Math.min(100,p.done/tot*100)+'%';if(t)t.textContent=updMb(p.done)+(tot?' из '+updMb(tot):'')});
  await P.get({url:n.url,sha256:n.sha256});UPD_BUSY=false;updInstall(n)}
 catch(e){UPD_BUSY=false;const k=String(e&&e.message||'net');if(k==='cancel')return;if(typeof dbgLog==='function')try{dbgLog('err','Обновление: '+k)}catch(x){}
  updSheet(n,`<div class="mut sm" style="margin-top:6px">${UPD_ERR[k]||UPD_ERR.net}</div><button class="btn sec" data-close style="margin-top:12px">Закрыть</button>`)}
 finally{try{if(h&&h.remove)h.remove()}catch(e){}}}
/* файл скачан и проверен: открываем окно установки; если Android ещё не разрешил NookFit ставить обновления, ведём в это разрешение */
async function updInstall(n){const P=updP();
 try{await P.install();updSheet(n,`<div class="mut sm" style="margin-top:6px">Файл проверен. Нажми «Обновить» в окне Android.</div><button class="btn" id="updAgain" style="margin-top:12px">Открыть установку</button><button class="btn sec" data-close style="margin-top:8px">Закрыть</button>`)}
 catch(e){const k=String(e&&e.message||'fail');
  if(k==='perm')updSheet(n,`<div class="mut sm" style="margin-top:6px">Android спрашивает разрешение один раз: включи «Разрешить установку из этого источника» для NookFit и вернись сюда.</div><button class="btn" id="updAgain" style="margin-top:12px">Установить</button><button class="btn sec" data-close style="margin-top:8px">Закрыть</button>`);
  else{updSheet(n,`<div class="mut sm" style="margin-top:6px">${UPD_ERR[k]||UPD_ERR.fail}</div><button class="btn sec" data-close style="margin-top:12px">Закрыть</button>`);return}}
 const b=$('updAgain');if(b)b.onclick=()=>updInstall(n)}
document.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('#updGo,#updChk,[data-upd]');if(!t)return;
 if(t.id==='updGo')updGo();else if(t.id==='updChk')updCheck(true);else if(t.dataset.upd==='open')updOpen();else if(t.dataset.upd==='skip'){const n=updNew(),st=updSt();if(n){st.skip=n.code;updPut(st)}updSumCard()}});
/* раздел «Обновления» в «Аккаунте» */
try{ME_T.push(['upd','⬇️','Обновления','#35c26b']);ME_G.upd=['⬇️','Обновления'];
 const hb=$('helpBox');if(hb&&!$('updBox'))hb.insertAdjacentHTML('afterend','<div id="updBox" data-grp="upd" class="hidden"></div>');
 const ms=meSub;meSub=function(g){if(g==='upd'){const n=updNew();return n?'вышла NookFit '+n.ver:'NookFit '+APP_VER+', свежая'}return ms.apply(this,arguments)};
 const rm=renderMe;renderMe=function(){rm.apply(this,arguments);try{const b=$('updBox');if(b)b.innerHTML=updBoxHtml()}catch(e){}};
 const rs=window.renderSum;if(typeof rs==='function')window.renderSum=function(){const r=rs.apply(this,arguments);try{updSumCard()}catch(e){}return r}}catch(e){}
/* на телефоне проверяем сами не чаще раза в 6 часов; в браузере только кнопкой */
(async()=>{try{const me=await updMine();updDraw();if(me.native&&Date.now()-(updSt().at||0)>6*36e5)await updCheck(false)}catch(e){}})();
document.addEventListener('visibilitychange',()=>{try{if(!document.hidden&&UPD_ME&&UPD_ME.native&&Date.now()-(updSt().at||0)>6*36e5)updCheck(false)}catch(e){}});
