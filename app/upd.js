'use strict';
/* ===== «Обновления» (5.96): новая версия приложения из самого приложения; с 5.99 ещё и общие справочники (cat.js) =====
   Сервер (/api/app/latest) отдаёт номер свежей сборки, адрес файла, отпечаток SHA-256 и «что нового».
   Сборка вне магазина: файл качается только с нашего сайта nookfit.app, сверяется по отпечатку и по подписи
   (модуль NfUpdate), дальше обычное окно установки Android.
   Сборка из Google Play: права на установку нет, «Обновить» открывает страницу магазина (правило магазина).
   Запись о версии хранится на телефоне (localStorage nf-upd) и в облако не уходит: у каждого телефона своя сборка. */
const UPD_KEY='nf-upd',UPD_AT=[c=>'https://nookfit.app/apk/podhod-'+c+'.apk',c=>'https://nookfit-site.rufat2005.workers.dev/apk/podhod-'+c+'.apk',c=>'https://github.com/rufat2024/technique-check/releases/download/podhod-'+c+'/podhod.apk'],/* 6.36: файлы на нашем сайте (site/). Второй адрес тот же сайт, если с доменом беда; третий не на Cloudflare: часть провайдеров большие файлы оттуда не докачивает */UPD_PKG='com.rufat.podhod';
const UPD_ERR={net:'Нет связи. Проверь интернет и попробуй ещё раз.',http:'Файл пока недоступен. Попробуй позже.',hash:'Файл скачался с ошибкой и не прошёл проверку. Попробуй ещё раз.',sign:'Файл подписан не нами. Установка отменена.',package:'Это не NookFit. Установка отменена.',broken:'Файл повреждён. Попробуй ещё раз.',older:'На телефоне уже версия новее.',url:'Адрес файла не наш. Установка отменена.',busy:'Уже скачивается.',nofile:'Файл не найден, скачай ещё раз.',fail:'Не получилось открыть установку.',space:'На телефоне не хватает места. Освободи память и попробуй ещё раз.'};
/* UPD_MEM — запись о версии в памяти: проверка работает, даже если телефон не дал её сохранить; UPD_RUN — проверка идёт; UPD_RES — чем закончилась */
let UPD_ME=null,UPD_BUSY=false,UPD_MEM=null,UPD_RUN=false,UPD_RES=null,UPD_P=null;/* UPD_P — ход загрузки: окно можно закрыть и открыть снова */
const updLog=(k,t)=>{if(typeof dbgLog==='function')try{dbgLog(k,t)}catch(e){}};
/* запрос к серверу с предельным временем: без него повисший запрос оставлял экран без ответа */
async function updFetch(url){const c=typeof AbortController!=='undefined'?new AbortController():null,t=setTimeout(()=>{try{if(c)c.abort()}catch(e){}},window.UPD_TMO||15000);
 try{const r=await srvFetch(url,c?{cache:'no-store',signal:c.signal}:{cache:'no-store'});if(!r.ok)throw new Error('http '+r.status);return await r.json()}
 catch(e){throw new Error(e&&e.name==='AbortError'?'timeout':String(e&&e.message||'net'))}finally{clearTimeout(t)}}
function updSt(){if(UPD_MEM)return UPD_MEM;try{const o=JSON.parse(localStorage.getItem(UPD_KEY)||'{}');return o&&typeof o==='object'?o:{}}catch(e){return{}}}
function updPut(o){UPD_MEM=o;try{localStorage.setItem(UPD_KEY,JSON.stringify(o))}catch(e){updLog('err','Обновления: запись о версии не сохранилась на телефоне: '+(e&&e.name||e))}}
const updP=()=>window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.NfUpdate||null;
/* адрес файла знаем сами, по номеру сборки: чужой с сервера не возьмём */
const updUrl=(code,i)=>UPD_AT[i||0](code);
/* запись сервера принимаем, только если номер, версия и отпечаток на месте */
function updClean(r){if(!r||typeof r!=='object')return null;const code=+r.code,size=+r.size;
 if(!Number.isInteger(code)||code<1||!/^\d+(\.\d+){1,2}$/.test(String(r.ver||''))||!/^[0-9a-f]{64}$/.test(String(r.sha256||'')))return null;
 return{code,ver:String(r.ver),url:updUrl(code),sha256:String(r.sha256),size:size>0?size:0,notes:updNotes(r.notes)}}
const updNotes=a=>(Array.isArray(a)?a:[]).map(x=>String(x).slice(0,300).replace(/^NookFit\s+[\d.]+:\s*/,'').trim()).map(x=>x.charAt(0).toUpperCase()+x.slice(1)).filter(Boolean).slice(0,5);
/* ===== Описания версий (6.20) =====
   Сервер вместе со свежей сборкой отдаёт описания прошлых (hist). Телефон хранит их в той же записи nf-upd:
   описание установленной версии открывается без интернета, а пропущенные версии показываются по порядку. */
function updHistClean(h){return(Array.isArray(h)?h:[]).map(x=>{const code=+(x&&x.code);if(!Number.isInteger(code)||code<1||!/^\d+(\.\d+){1,2}$/.test(String(x.ver||'')))return null;return{code,ver:String(x.ver),notes:updNotes(x.notes)}}).filter(Boolean).slice(0,40)}
/* описания, сгруппированные по версии, новые сверху. pick(запись) решает, какие сборки брать */
function updGroups(pick){const st=updSt(),all=updHistClean(st.hist),r=updClean(st.rel);if(r&&!all.some(x=>x.code===r.code))all.push({code:r.code,ver:r.ver,notes:r.notes});
 const g=new Map();all.filter(pick).sort((a,b)=>b.code-a.code).forEach(x=>{const L=g.get(x.ver)||[];x.notes.forEach(n=>{if(!L.includes(n))L.push(n)});g.set(x.ver,L)});
 return[...g].map(([ver,notes])=>({ver,notes})).filter(x=>x.notes.length).sort((a,b)=>updVerCmp(b.ver,a.ver))}
const updGroupsHtml=(G,one)=>G.map(x=>`${one&&G.length===1?'':`<div class="mut xs" style="margin-top:12px"><b>${esc(x.ver)}</b></div>`}<ul class="sm" style="margin:6px 0 0;padding-left:18px">${x.notes.map(n=>`<li style="margin-top:4px">${esc(n)}</li>`).join('')}</ul>`).join('');
/* окно версии: у свежей — что изменилось в установленной и «Проверить обновления»; у новой — её описание (и пропущенных версий) и «Обновить» */
function updInfoSheet(){const n=updNew(),me=UPD_ME||{ver:APP_VER,code:0},st=updSt();
 if(n){const G=updGroups(x=>me.code?x.code>me.code:updVerCmp(x.ver,me.ver)>0);
  sheet(`<div id="updInfo"><h2>NookFit ${esc(updVer(n,me))}</h2><div class="mut xs">у тебя ${esc(updVer(me,n))}${n.size?' · '+updMb(n.size):''}</div>
  ${G.length?`<div class="mut xs" style="margin-top:12px">Что нового</div>${updGroupsHtml(G,true)}`:'<div class="mut sm" style="margin-top:12px">Описание этой версии не пришло.</div>'}
  <button class="btn" id="updGo" style="margin-top:16px">Обновить</button><div class="mut xs" style="margin-top:8px">Твои данные остаются на месте.${me.store?' В Google Play новая версия иногда появляется на день-два позже.':''}</div><button class="btn sec" data-close style="margin-top:8px">Позже</button></div>`);return}
 const G=updGroups(x=>me.code?x.code===me.code||x.ver===me.ver&&x.code<=me.code:x.ver===me.ver);
 sheet(`<div id="updInfo"><h2>NookFit ${esc(me.ver)}</h2><div class="mut xs">установлена · ${updWhen(st.at)}</div>
 ${G.length?`<div class="mut xs" style="margin-top:12px">Что изменилось в этой версии</div>${updGroupsHtml(G,true)}`:`<div class="mut sm" style="margin-top:12px">Описания этой версии на телефоне пока нет. Оно появится после проверки.</div>`}
 <button class="btn sec" id="updChk2" ${UPD_RUN?'disabled':''} style="margin-top:16px;color:var(--acc);border:1.5px solid var(--acc);background:transparent;font-weight:700">${UPD_RUN?'Проверяю…':'Проверить обновления'}</button>
 ${UPD_RES&&!UPD_RUN?`<div id="updRes2" class="xs" style="text-align:center;margin-top:8px;color:var(--${UPD_RES.bad?'bad':'mut'})">${esc(UPD_RES.t)} · ${updWhen(UPD_RES.at).replace(/^.* в /,'')}</div>`:''}</div>`)}
function updVerCmp(a,b){const x=String(a).split('.').map(Number),y=String(b).split('.').map(Number);for(let i=0;i<3;i++){const d=(x[i]||0)-(y[i]||0);if(d)return d>0?1:-1}return 0}
/* что стоит на телефоне: номер сборки и можно ли ставить самим */
async function updMine(){if(UPD_ME)return UPD_ME;const me={code:0,ver:APP_VER,canInstall:false,store:false,native:false};
 try{const A=window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.App;if(A&&A.getInfo&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform()){const i=await A.getInfo();me.code=+i.build||0;me.native=true}}catch(e){}
 try{const P=updP();if(P&&me.native){const i=await P.info();me.canInstall=!!i.canInstall;me.store=!!i.store}}catch(e){}
 return UPD_ME=me}
function updNew(){const r=updClean(updSt().rel),me=UPD_ME;if(!r||!me)return null;return(me.code?r.code>me.code:updVerCmp(r.ver,me.ver)>0)?r:null}
/* в версии номер мог не поменяться: тогда показываем ещё и номер сборки, иначе «вышла 6.25» при стоящей 6.25 */
const updVer=(x,y)=>x.ver+(y&&x.code&&y.code&&x.ver===y.ver&&x.code!==y.code?' (сборка '+x.code+')':'');
async function updCheck(manual){if(UPD_RUN)return false;UPD_RUN=true;if(manual){UPD_RES=null;updDraw()}
 try{const me=await updMine();
  try{const j=await updFetch(SERVER+'/api/app/latest');const st=updSt();st.rel=updClean(j&&j.rel);{const h=updHistClean(j&&j.hist);if(h.length)st.hist=h}st.at=Date.now();updPut(st);updLog('info','Обновления: на сервере сборка '+(st.rel?st.rel.code+' ('+st.rel.ver+')':'не названа')+', здесь '+(me.code||me.ver))}
  catch(e){const k=String(e&&e.message||'net'),t=k==='timeout'?'Сервер не ответил':/^http/.test(k)?'Сервер ответил ошибкой':'Нет связи с сервером';updLog('err','Обновления: проверка не прошла: '+k);
   if(manual){UPD_RES={bad:1,t:t+'. Попробуй ещё раз.',at:Date.now()};toast(t)}return false}
  const cs=await catCheck(false);const n=updNew(),t=n?'Вышла NookFit '+updVer(n,UPD_ME):cs&&cs.got?'Справочники обновлены':cs&&catStale().length?'Есть новое в справочниках':cs?'Всё свежее':'Версия свежая, справочники проверить не вышло';
  if(manual){UPD_RES={t,at:Date.now(),bad:cs?0:1};if(!n)toast(cs?t:'Всё свежее')}
  /* установленное догнало скачанное: файл больше не нужен */
  if(!n)try{const P=updP();if(P&&UPD_ME.canInstall)P.clean().catch(()=>{})}catch(e){}
  return true}
 finally{UPD_RUN=false;updDraw();/* окно версии ждало итога */try{if($('updChk2')&&$('sheet').classList.contains('on'))updInfoSheet()}catch(e){}}}
const updMb=b=>b>0?Math.round(b/1048576)+' МБ':'';
const updWhen=t=>{if(!t)return'ещё не проверяли';const d=new Date(t),p=n=>String(n).padStart(2,'0');return'проверено '+(new Date().toDateString()===d.toDateString()?'сегодня':p(d.getDate())+'.'+p(d.getMonth()+1))+' в '+p(d.getHours())+':'+p(d.getMinutes())};
function updBoxHtml(){const n=updNew(),st=updSt(),me=UPD_ME||{ver:APP_VER};
 if(n)return`<div class="card sgc" id="updApp" style="--c:#35c26b;cursor:pointer"><div class="row"><span class="sgi">⬇️</span><div class="sp"><b>NookFit ${esc(updVer(n,me))}</b><div class="mut xs">у тебя ${esc(updVer(me,n))}${n.size?' · '+updMb(n.size):''}</div></div></div>
 <button class="btn" id="updWhat" style="margin-top:12px">Обновить до ${esc(updVer(n,me))}</button></div>`;
 return`<div class="card sgc" id="updApp" style="--c:#35c26b;cursor:pointer" role="button" aria-label="Что изменилось в этой версии"><div class="row"><span class="sgi">✅</span><div class="sp"><b>NookFit ${esc(me.ver)}</b><div class="mut xs">свежая версия · ${updWhen(st.at)}</div></div><span class="mut" style="font-size:22px">›</span></div></div>`}
/* ---------- справочники ---------- */
const catAuto=()=>S.settings.catAuto!==false;
const catCount=k=>k==='food'?(typeof FOOD_DB!=='undefined'?FOOD_DB.length:0):k==='ex'?ALLX.length:k==='eq'?EQ_SIMPLE.length+EQ_CARDIO.length+MACH_REF.length:TEMPLATES.length;
/* справочник новее программы: n — сколько записей эта версия не поняла и пропустила, fmt — сервер перешёл на формат, которого она не знает */
function catNeed(){const s=catRead().srv||{};return{n:CAT_KINDS.reduce((a,k)=>a+(CAT_SKIP[k]||0),0),fmt:s.fmt>CAT_FMT}}
function catNeedHtml(){const q=catNeed();if(!q.n&&!q.fmt)return'';const nw=updNew();
 return`<div class="tip" id="catNeed" style="margin-top:10px">${q.fmt?'<b>Справочникам нужна новая NookFit</b><div class="mut xs">Они перешли на новый формат, эта версия его не читает.':`<b>${q.n} ${plur(q.n,'запись ждёт','записи ждут','записей ждут')} новую NookFit</b><div class="mut xs">Эта версия их не понимает, остальное обновилось.`} ${nw?'Сначала обнови программу: кнопка «Обновить» выше.':'Появятся, когда выйдет и поставится новая версия.'}</div></div>`}
/* какие справочники на сервере новее скачанных */
function catStale(){const c=catRead(),sv=(c.srv&&c.srv.v)||{};return CAT_KINDS.filter(k=>sv[k]&&sv[k]!==(c[k]&&c[k].v))}
const catDay=t=>{const d=new Date(t);return d.getDate()+' '+['янв','фев','мар','апр','мая','июн','июл','авг','сен','окт','ноя','дек'][d.getMonth()]};
function catBoxHtml(){const c=catRead(),stale=catStale();
 return`<div class="card" id="catBox"><h2>Справочники</h2><div class="mut xs" style="margin-top:3px">Твои записи и отмеченный инвентарь не меняются</div><div class="list" style="margin-top:6px">${CAT_KINDS.map(k=>{const N=CAT_NAME[k],old=stale.includes(k),at=c[k]&&c[k].at,part=!old&&CAT_SKIP[k]>0;
  return`<div class="srow" data-cat="${k}"><span class="sgi" style="--c:${N[2]}">${N[0]}</span><div class="sp"><b>${N[1]}</b><div class="mut xs">${catCount(k)}${at?' · '+catDay(at):''}</div></div><span class="pill" style="${old?'color:var(--acc);font-weight:700':''}">${old?'новое':part?'частично':'свежие'}</span></div>`}).join('')}</div>${catNeedHtml()}
 ${stale.length?`<button class="btn" id="catGet" style="margin-top:12px">Обновить справочники</button>`:''}</div>
 <button class="btn sec" id="updChk" ${UPD_RUN?'disabled':''} style="color:var(--acc);border:1.5px solid var(--acc);background:transparent;font-weight:700${UPD_RUN?';opacity:.6':''}">${UPD_RUN?'Проверяю…':'Проверить'}</button>${UPD_RES&&!UPD_RUN?`<div id="updRes" class="xs" style="text-align:center;margin-top:8px;color:var(--${UPD_RES.bad?'bad':'mut'})">${esc(UPD_RES.t)} · ${updWhen(UPD_RES.at).replace(/^.* в /,'')}</div>`:''}
 <div class="card" style="margin-top:12px"><div class="srow" style="border-top:0;padding-top:0"><div class="sp"><b>Автообновление</b><div class="mut xs">Справочники обновляются без вопросов</div></div><button class="tg ${catAuto()?'on':''}" id="catAutoTg" aria-label="переключить"></button></div>
 <div class="srow" style="padding-bottom:0"><div class="sp"><b>Только Wi-Fi</b><div class="mut xs">Анимации упражнений не тратят мобильный интернет</div></div><button class="tg ${mediaWifi()?'on':''}" id="mediaWifiTg" aria-label="переключить"></button></div></div><div style="height:88px"></div>`}
/* спросить сервер. get=true: скачать новое; иначе качаем сами только при включённом «Автообновление» */
async function catCheck(get){const c=catRead();let j;
 try{const have=CAT_KINDS.map(k=>k+':'+((c[k]&&c[k].v)||'')).join(',');j=await updFetch(SERVER+'/api/cat?have='+encodeURIComponent(have)+'&get='+(get||catAuto()?1:0))}catch(e){updLog('err','Справочники: проверка не прошла: '+(e&&e.message));return null}
 /* сервер перешёл на формат новее: ничего не берём, но запоминаем, чтобы экран попросил обновить программу */
 if(j&&typeof j.fmt==='number'&&j.fmt>CAT_FMT){c.srv=Object.assign({v:{}},c.srv,{fmt:j.fmt,at:Date.now()});catWrite(c);return{got:0}}
 if(!j||j.fmt!==CAT_FMT||!j.v||typeof j.v!=='object')return{got:0};
 c.srv={v:{},at:Date.now(),fmt:j.fmt};CAT_KINDS.forEach(k=>{if(typeof j.v[k]==='string'&&/^[0-9a-f]{6,64}$/.test(j.v[k]))c.srv.v[k]=j.v[k]});
 let got=0;const res={};CAT_APPLY.forEach(k=>{const it=j.items&&j.items[k];if(!Array.isArray(it)||!c.srv.v[k]||it.length>5000)return;
  if(k==='ex')catKeepGone(c.ex&&c.ex.items,it);
  c[k]={fmt:CAT_FMT,v:c.srv.v[k],at:Date.now(),av:CAT_APP,items:it};res[k]=catApply(k,it);got++});
 /* копия скачана прошлой версией программы, а на сервере и сейчас она же: значит, свежая */
 CAT_APPLY.forEach(k=>{const q=c[k];if(!res[k]&&q&&q.fmt===CAT_FMT&&q.av!==CAT_APP&&q.v===c.srv.v[k]){q.av=CAT_APP;res[k]=catApply(k,q.items);got++}});
 /* пришёл инвентарь или упражнения, а зависящие от них справочники не менялись: накладываем их скачанную копию ещё раз, теперь поймётся больше */
 if(got)['ex','cx'].forEach(k=>{if(!res[k]&&c[k]&&c[k].fmt===CAT_FMT)try{catUse(k,c[k])}catch(e){}});
 if(!catWrite(c)&&typeof dbgLog==='function')try{dbgLog('err','Справочники: не хватило места, чтобы сохранить копию')}catch(e){}
 if(got){try{if(typeof NUT_C!=='undefined')NUT_C=null}catch(e){}try{render()}catch(e){}if(typeof dbgLog==='function')try{dbgLog('info','Справочники обновлены: '+JSON.stringify(res))}catch(e){}}
 return{got,res}}
/* упражнение убрали из общего справочника, а человек им пользуется: название и вид остаются у него (S.gone, как у удалённых своих) */
function catKeepGone(old,now){try{if(!Array.isArray(old))return;const ids=new Set(now.map(x=>x&&x.id));let ch=false;
  old.forEach(x=>{if(!x||ids.has(x.id)||CAT_BAKED.ex.has(x.id))return;const used=S.cx.some(c=>c.items.some(i=>i.ex===x.id))||S.hist.some(h=>(h.ex||[]).some(e=>e.id===x.id));if(!used)return;const o=catCleanEx(x);if(!o)return;S.gone=S.gone||{};if(!S.gone[x.id]){S.gone[x.id]=o;ch=true}});if(ch)save()}catch(e){}}
function updBoxAll(){return updBoxHtml()+catBoxHtml()}
function updDraw(){try{const b=$('updBox');if(b)b.innerHTML=updBoxAll();if(typeof meGrp!=='undefined'&&!meGrp&&typeof meOpen==='function')meOpen(meGrp);updSumCard()}catch(e){}}
/* «Сводка»: маленькая карточка, пока новая версия не поставлена; «Позже» прячет её на сутки */
function updSumCard(){const box=$('sumPage');if(!box)return;const old=$('updCard');if(old)old.remove();const oc=$('catCard');if(oc)oc.remove();const f0=box.querySelector('[data-blk]');if(!f0)return;
 /* справочники устарели (при выключенном «Автообновление» или когда скачать не вышло) */
 const stl=catStale(),sk=catRead().srv;if(stl.length&&updSt().catSkip!==stl.map(k=>sk.v[k]).join())f0.insertAdjacentHTML('beforebegin',`<div class="tip" id="catCard" style="margin:0 0 10px;display:flex;gap:8px;align-items:center"><span class="sp">📚 <b>Справочники устарели</b><div class="mut xs">${stl.map(k=>CAT_NAME[k][1].toLowerCase()).join(', ')}</div></span><button class="pill" data-upd="catget">Обновить</button><button class="pill" data-upd="catskip" aria-label="Позже">✕</button></div>`);
 /* сборку из Google Play обновляет сам магазин, и новая версия там появляется позже: на «Сводке» о ней не напоминаем */
 const n=updNew();if(!n||updSkip(n)||UPD_ME&&UPD_ME.store)return;
 f0.insertAdjacentHTML('beforebegin',`<div class="tip" id="updCard" style="margin:0 0 10px;display:flex;gap:8px;align-items:center"><span class="sp">⬇️ <b>Вышла NookFit ${esc(updVer(n,UPD_ME))}</b><div class="mut xs">${esc(n.notes[0]||'есть обновление')}</div></span><button class="pill" data-upd="open">Обновить</button><button class="pill" data-upd="skip" aria-label="Позже">✕</button></div>`)}
function updOpen(){show('me');meOpen('upd');if(updNew())updInfoSheet()}
const updSkip=n=>{const s=updSt(),t=Date.now()-(+s.skipAt||0);return s.skip===n.code&&t>=0&&t<864e5};
function updSheet(n,body){sheet(`<h2>NookFit ${esc(n.ver)}</h2>${body}`)}
/* окно хода загрузки: рисуется с того места, где загрузка сейчас. updSeen — человек на него смотрит */
const updSeen=()=>!!$('updBar')&&$('sheet').classList.contains('on');
function updTick(){const q=UPD_P,b=$('updBar'),t=$('updTxt');if(!q||!q.done)return;if(b&&q.tot)b.style.width=Math.min(100,q.done/q.tot*100)+'%';if(t)t.textContent=updMb(q.done)+(q.tot?' из '+updMb(q.tot):'')}
function updProg(n){updSheet(n,`<div class="mut sm" id="updTxt" style="margin-top:6px">Скачиваю…</div><div style="height:8px;border-radius:99px;background:var(--card2);margin-top:12px;overflow:hidden"><i id="updBar" style="display:block;height:100%;width:0;background:var(--acc);border-radius:99px;transition:width .3s"></i></div>
 <div class="mut xs" style="margin-top:12px">🔒 Файл берётся только с нашего адреса и проверяется перед установкой.</div><button class="btn sec" id="updStop" style="margin-top:12px">Отмена</button>`);
 $('updStop').onclick=()=>{if(UPD_P)UPD_P.stop=true;updP().cancel().catch(()=>{});closeSheet()};updTick()}
async function updGo(){const n=updNew(),me=await updMine();if(!n)return;
 if(!me.canInstall){/* из магазина или в браузере: обновляет магазин */
  if(me.store||me.native){try{window.open('https://play.google.com/store/apps/details?id='+UPD_PKG,'_system')}catch(e){}}else toast('Обновление ставится в приложении на телефоне');return}
 if(UPD_BUSY){if(UPD_P)updProg(UPD_P.n);return}const P=updP();
 try{const rd=await P.ready();if(rd.ok&&+rd.code===n.code)return updInstall(n)}catch(e){}
 const cell=navigator.connection&&navigator.connection.type==='cellular';
 if(cell&&!(await ask(`Сейчас мобильный интернет. Скачать ${updMb(n.size)||'обновление'}?`,'Скачать')))return;
 UPD_BUSY=true;UPD_P={n,done:0,tot:n.size};let h=null;updProg(n);
 try{h=await P.addListener('progress',p=>{if(!UPD_P)return;UPD_P.done=+p.done||0;if(+p.total>0)UPD_P.tot=+p.total;updTick()});
  /* адреса по очереди. «Отмена» могла прийти, пока адрес молчал: тогда следующий не пробуем */
  for(let i=0;;i++)try{await P.get({url:updUrl(n.code,i),sha256:n.sha256});break}catch(e){const k=String(e&&e.message||'net');if(UPD_P&&UPD_P.stop)throw new Error('cancel');if(i>=UPD_AT.length-1||!/^(net|http)$/.test(k))throw e;updLog('err','Обновление: адрес '+(i+1)+' не отдал файл ('+k+'), пробую следующий');if(UPD_P)UPD_P.done=0}
  UPD_BUSY=false;UPD_P=null;
  /* окно закрыли и заняты другим: установку поверх не открываем, файл уже на телефоне и второй раз не качается */
  if(updSeen())updInstall(n);else toast('Обновление скачано. Чтобы поставить, нажми «Обновить»')}
 catch(e){const seen=updSeen();UPD_BUSY=false;UPD_P=null;const k=String(e&&e.message||'net');if(k==='cancel')return;if(typeof dbgLog==='function')try{dbgLog('err','Обновление: '+k)}catch(x){}
  if(!seen){toast('Обновление не скачалось. '+(UPD_ERR[k]||UPD_ERR.net));return}
  updSheet(n,`<div class="mut sm" style="margin-top:6px">${UPD_ERR[k]||UPD_ERR.net}</div>${/^(sign|package|url|older)$/.test(k)?'':'<button class="btn" id="updRetry" style="margin-top:12px">Повторить</button>'}<button class="btn sec" data-close style="margin-top:8px">Закрыть</button>`);const b=$('updRetry');if(b)b.onclick=()=>updGo()}
 finally{try{if(h&&h.remove)h.remove()}catch(e){}}}
/* файл скачан и проверен: открываем окно установки; если Android ещё не разрешил NookFit ставить обновления, ведём в это разрешение */
async function updInstall(n){const P=updP();
 try{await P.install();updSheet(n,`<div class="mut sm" style="margin-top:6px">Файл проверен. Нажми «Обновить» в окне Android.</div><button class="btn" id="updAgain" style="margin-top:12px">Открыть установку</button><button class="btn sec" data-close style="margin-top:8px">Закрыть</button>`)}
 catch(e){const k=String(e&&e.message||'fail');
  if(k==='perm')updSheet(n,`<div class="mut sm" style="margin-top:6px">Android спрашивает разрешение один раз: включи «Разрешить установку из этого источника» для NookFit и вернись сюда.</div><button class="btn" id="updAgain" style="margin-top:12px">Установить</button><button class="btn sec" data-close style="margin-top:8px">Закрыть</button>`);
  else{updSheet(n,`<div class="mut sm" style="margin-top:6px">${UPD_ERR[k]||UPD_ERR.fail}</div><button class="btn sec" data-close style="margin-top:12px">Закрыть</button>`);return}}
 const b=$('updAgain');if(b)b.onclick=()=>updInstall(n)}
document.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('#updGo,#updChk,#updChk2,#updWhat,#updApp,#catGet,#catAutoTg,#mediaWifiTg,[data-upd]');if(!t)return;
 if(t.id==='updApp'||t.id==='updWhat'){updInfoSheet();return}
 if(t.id==='updChk2'){t.disabled=true;t.textContent='Проверяю…';updCheck(true).then(()=>{if($('updInfo')&&$('sheet').classList.contains('on'))updInfoSheet()});return}
 if(t.id==='mediaWifiTg'){S.settings.mediaWifi=!mediaWifi();save();updDraw();return}
 if(t.id==='catGet'||t.dataset.upd==='catget'){catCheck(true).then(r=>{toast(r&&r.got?'Справочники обновлены':r?'Справочники уже свежие':'Нет связи с сервером');updDraw()});return}
 if(t.id==='catAutoTg'){S.settings.catAuto=!catAuto();save();updDraw();if(catAuto()&&catStale().length)catCheck(true).then(()=>updDraw());return}
 if(t.dataset.upd==='catskip'){const st=updSt(),sk=catRead().srv;st.catSkip=catStale().map(k=>sk.v[k]).join();updPut(st);updSumCard();return}
 if(t.id==='updGo')updGo();else if(t.id==='updChk')updCheck(true);else if(t.dataset.upd==='open')updOpen();else if(t.dataset.upd==='skip'){const n=updNew(),st=updSt();if(n){st.skip=n.code;st.skipAt=Date.now();updPut(st)}updSumCard()}});
try{catLate()}catch(e){}
/* раздел «Обновления» в «Аккаунте» */
try{ME_T.push(['upd','⬇️','Обновления','#35c26b']);ME_G.upd=['⬇️','Обновления'];
 const hb=$('helpBox');if(hb&&!$('updBox'))hb.insertAdjacentHTML('afterend','<div id="updBox" data-grp="upd" class="hidden"></div>');
 const ms=meSub;meSub=function(g){if(g==='upd'){const n=updNew();return n?'вышла NookFit '+updVer(n,UPD_ME):catStale().length?'есть новое в справочниках':'NookFit '+APP_VER+', свежая'}return ms.apply(this,arguments)};
 const rm=renderMe;renderMe=function(){rm.apply(this,arguments);try{const b=$('updBox');if(b)b.innerHTML=updBoxAll()}catch(e){}};
 const rs=window.renderSum;if(typeof rs==='function')window.renderSum=function(){const r=rs.apply(this,arguments);try{updSumCard()}catch(e){}return r}}catch(e){}
/* 6.35: на телефоне проверяем сами при каждом запуске и при возвращении в приложение, если прошёл час (прежние 6 часов прятали свежий выпуск до вечера). В браузере только кнопкой */
(async()=>{try{const me=await updMine();updDraw();if(me.native)await updCheck(false)}catch(e){}})();
{const again=()=>{try{const t=Date.now()-(updSt().at||0);if(!document.hidden&&UPD_ME&&UPD_ME.native&&(t>36e5||t<0))updCheck(false)}catch(e){}};document.addEventListener('visibilitychange',again);/* запустили без сети: проверим, когда она появится */window.addEventListener('online',again)}
