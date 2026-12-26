'use strict';
/* ===== Комплекс по ссылке =====
   Отдать: снимок комплекса уходит на сервер (server/src/cxlink.js), другому человеку достаётся ссылка или короткий код. Что в снимке, видно до
   отправки: название, упражнения, подходы, повторы, отдых, связки; веса и заметки только по выключателям. Без входа тот же снимок уходит
   в самом сообщении: список словами и код «NF1.…», который понимает «Добавить по ссылке».
   Принять: ссылка из другого приложения, код или текст. Всё чужое проходит cxlClean (известные поля известного вида, как catCleanEx), и ничего
   не добавляется, пока человек не нажал «Добавить».
   Снимок не зависит от комплекса: правки автора ссылку не меняют, пока он её не обновит. На телефоне о ссылках ничего не хранится, список живёт на сервере. */
const CXL_MAX=60;
/* название или совет из чужих рук: без разметки, управляющих и невидимых знаков; rows: с переносами строк */
const cxlTx=(v,max,rows)=>typeof v!=='string'||v.length>4000?'':v.replace(/\r\n?/g,'\n').replace(rows?/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/g:/[\u0000-\u001f\u007f-\u009f]/g,' ').replace(/[<>\u200b\u200e\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g,'').replace(/ {2,}/g,' ').trim().slice(0,max).replace(/[\ud800-\udbff]$/,'').trim();
const cxlRows=v=>(Array.isArray(v)?v:[]).slice(0,12).map(x=>cxlTx(x,200)).filter(Boolean);
const cxlInt=(v,lo,hi,d)=>{v=Math.round(+v);return isFinite(v)?Math.max(lo,Math.min(hi,v)):d};

/* ---------- снимок своего комплекса ---------- */
/* o: {w: вместе с весами, note: вместе с заметками}. lost: сколько строк не ушло (упражнение удалено, описания нет), cut: сколько не вошло в предел */
function cxlMake(c,o){const P={v:1,name:cxlTx(c.name,80)||'Комплекс'},own=[],id2={},ss={};let lost=0,g=0;o=o||{};
 if(c.circ){P.circ=1;P.circR=cxlInt(c.circR||90,10,900,90)}if(o.w)P.w=1;P.items=[];
 (c.items||[]).slice(0,CXL_MAX).forEach(i=>{const E=EX(i.ex),k=kindOf(E);let ex=i.ex;
  if(!exLib(ex)){const m=(E.m||[]).filter(q=>catHas(MUS,q));if(!m.length){lost++;return}
   /* своё упражнение едет описанием, под номером: его id на телефоне автора никому не нужен */
   if(!id2[ex]){id2[ex]='o'+(own.length+1);const r=k==='reps',x={id:id2[ex],n:cxlTx(E.n,60)||'Упражнение',t:catHas(TYPES,E.t)?E.t:'strength',k,m,m2:(E.m2||[]).filter(q=>catHas(MUS,q)),eq:(E.eq||[]).filter(q=>catHas(EQUIP,q)).slice(0,16),lv:cxlInt(E.lv||1,1,3,1),p:MYX_PATS[E.p]?E.p:'squat'};if(!x.eq.length)x.eq=['none'];
    if(r&&E.one)x.one=true;if(r&&E.alt)x.alt=true;x.tips=cxlRows(E.tips);x.bad=cxlRows(E.bad);own.push(x)}ex=id2[ex]}
  const x={ex,n:cxlTx(E.n,80),sets:k==='cardio'?1:cxlInt(i.sets,1,20,3),reps:cxlInt(i.reps,1,600,10),rest:cxlInt(i.rest,0,900,90)},nt=o.note?cxlTx(S.notes[i.ex],500,1):'';
  if(i.ss&&k!=='cardio'&&!c.circ)x.ss=ss[i.ss]=ss[i.ss]||'s'+(++g);if(o.w)x.w=k==='reps'?Math.max(-300,Math.min(500,Math.round((+i.w||0)*100)/100)):0;if(nt)x.note=nt;P.items.push(x)});
 if(own.length)P.own=own;/* та же чистка, что у получателя: предпросмотр и сравнение со ссылкой показывают ровно то, что он увидит */return{P:cxlClean(P).P||P,lost,cut:Math.max(0,(c.items||[]).length-CXL_MAX)}}
/* одинаковы ли снимки: названия общих упражнений не в счёт, у сервера они могут быть новее */
const cxlKey=P=>JSON.stringify([P.name,P.circ||0,P.circR||0,P.w||0,P.items.map(i=>[i.ex,i.sets,i.reps,i.rest,i.ss||'',i.w||0,i.note||'']),(P.own||[]).map(e=>[e.id,e.n,e.t,e.k,e.m,e.m2,e.eq,e.lv,e.p,!!e.one,!!e.alt,e.tips,e.bad])]);

/* ---------- чужой снимок ---------- */
function cxlOwnIn(x){if(!x||typeof x!=='object'||typeof x.id!=='string'||!/^o\d{1,2}$/.test(x.id))return null;const n=cxlTx(x.n,60),m=catKeys(x.m,MUS),m2=catKeys(x.m2||[],MUS),eq=catKeys(x.eq,EQUIP);
 if(!n||!m||!m.length||!m2||!eq||!eq.length||typeof x.t!=='string'||!catHas(TYPES,x.t)||!['reps','time','cardio'].includes(x.k))return null;
 const o={id:x.id,n,t:x.t,k:x.k,m:[...new Set(m)],m2:[...new Set(m2)].filter(q=>!m.includes(q)),eq:[...new Set(eq)],lv:Number.isInteger(x.lv)&&x.lv>0&&x.lv<4?x.lv:1,p:typeof x.p==='string'&&catHas(MYX_PATS,x.p)?x.p:'squat',tips:cxlRows(x.tips),bad:cxlRows(x.bad)};
 if(x.k==='reps'){if(x.one===true)o.one=true;if(x.alt===true)o.alt=true}return o}
/* чистый снимок в P или причина в err: bad — не разобрать, new — сделан более новой программой. miss у строки: такого упражнения в этой версии нет */
function cxlClean(x){const bad={err:'bad'};if(!x||typeof x!=='object')return bad;if(typeof x.v==='number'&&x.v>1)return{err:'new'};if(x.v!==1||!Array.isArray(x.items)||!x.items.length||x.items.length>CXL_MAX)return bad;
 const P={v:1,name:cxlTx(x.name,80)||'Комплекс',items:[]},own=new Map();(Array.isArray(x.own)?x.own:[]).slice(0,CXL_MAX).forEach(e=>{const o=cxlOwnIn(e);if(o&&!own.has(o.id))own.set(o.id,o)});if(x.w===1)P.w=1;
 if(x.circ===1){P.circ=1;P.circR=catNum(x.circR,10,900)||90}
 for(const i of x.items){if(!i||typeof i!=='object'||typeof i.ex!=='string'||i.ex.length>80)return bad;const sets=catNum(i.sets,1,20),reps=catNum(i.reps,1,600),rest=catNum(i.rest,0,900);if([sets,reps,rest].some(v=>v==null||v%1))return bad;
  const o=own.get(i.ex),E=o||exLib(i.ex),q={ex:i.ex,n:E?E.n:cxlTx(i.n,80)||'Упражнение без названия',sets,reps,rest},nt=cxlTx(i.note,500,1);if(!E)q.miss=1;
  if(typeof i.ss==='string'&&/^[a-z0-9]{1,12}$/.test(i.ss)&&!P.circ)q.ss=i.ss;if(P.w){q.w=catNum(i.w,-300,500);if(q.w==null)return bad}if(nt)q.note=nt;P.items.push(q)}
 const L=[...own.values()].filter(e=>P.items.some(i=>i.ex===e.id));if(L.length)P.own=L;return{P}}

/* ---------- код и ссылка ---------- */
/* 12 знаков без похожих друг на друга; набранные o, i, l и русские двойники латинских букв читаются как надо */
const cxlCode=t=>{const R='аекмнорстух',L='aekmhopctyx',c=String(t||'').toLowerCase().replace(/[\s\-\u2010-\u2014]/g,'').replace(/[а-я]/g,q=>R.includes(q)?L[R.indexOf(q)]:q).replace(/o/g,'0').replace(/[il]/g,'1');return/^[0-9a-hjkmnp-tv-z]{12}$/.test(c)?c:''};
const cxlShow=c=>c.match(/.{4}/g).join('-');
const cxlOrg=u=>{try{return new URL(u).origin}catch(e){return''}};
const cxlMine=()=>syncOn()?cxlOrg(S.sync.url):'';
/* что вставили: {code, at} (at: сервер из ссылки), {data} (снимок в самом тексте) или {err}: none — ничего похожего, host — чужой сайт, code — код не тот */
function cxlParse(t){t=String(t||'').slice(0,3e5).trim();const d=/NF1\.([A-Za-z0-9_-]+)/.exec(t);if(d)return{data:d[1]};
 const u=/(https?:\/\/[^\s\/]+\/|nookfit:\/\/)k\/([0-9A-Za-z-]+)/i.exec(t);
 if(u){const c=cxlCode(u[2]);if(!c)return{err:'code'};if(/^nookfit/i.test(u[1]))return{code:c};const at=cxlOrg(u[1]);return at&&(at===cxlOrg(SERVER)||at===cxlMine()||at===cxlOrg(SERVER_NEXT))?{code:c,at}:{err:'host'}}
 const c=cxlCode(t);return c?{code:c}:{err:/https?:\/\//i.test(t)?'host':'none'}}
/* название общего упражнения едет в коде: у получателя версия может быть старее, тогда он увидит хотя бы имя. У своих оно уже есть в own */
const cxlEnc=P=>{const Q=Object.assign({},P,{items:P.items.map(i=>{const x=Object.assign({},i);if((P.own||[]).some(e=>e.id===i.ex))delete x.n;return x})});let s='';new TextEncoder().encode(JSON.stringify(Q)).forEach(b=>{s+=String.fromCharCode(b)});return'NF1.'+btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
const cxlDec=t=>{try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(t.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))))}catch(e){return null}};

/* ---------- как комплекс выглядит у другого человека ---------- */
const cxlSec=s=>s>=60&&s%60===0?s/60+' мин':s+' с';
function cxlLine(P,i,E){const k=E?kindOf(E):'reps',L=[k==='cardio'?i.reps+' мин':i.sets+'×'+i.reps+(k==='time'?' с':E&&perSide(E)?(sideLeg(E)?' на ногу':' на руку'):'')];
 if(i.w)L.push(kg(i.w)+(i.w>0&&E&&!perSide(E)&&(E.eq||[]).includes('db')&&!E.one?' ×2':''));if(k!=='cardio'&&!P.circ&&i.rest)L.push('отдых '+cxlSec(i.rest));return L.join(' · ')}
const cxlEx=(P,i)=>(P.own||[]).find(e=>e.id===i.ex)||exLib(i.ex);
const cxlHead=P=>P.items.length+' '+plur(P.items.length,'упражнение','упражнения','упражнений')+(P.circ?' · по кругу, отдых после круга '+cxlSec(P.circR):'');
/* mine: предпросмотр у автора. Пометки ⚠ о его здоровье получатель не увидит, поэтому их там нет */
function cxlHtml(P,mine){const tag=t=>` <span class="pill ssp">${t}</span>`;
 return`<div class="cxlP"><b style="font-size:17px;overflow-wrap:anywhere">${esc(P.name)}</b><div class="mut sm">${esc(cxlHead(P))}</div>${P.items.map(i=>{const E=cxlEx(P,i),o=E&&!exLib(i.ex);
  return`<div class="exr"${i.miss?' style="opacity:.75"':''}><div class="th">${E?thumb(E):''}</div><div class="sp" style="min-width:0"><h3 style="overflow-wrap:anywhere">${esc(i.n)}${o?tag('упражнение автора'):''}${i.ss?tag('суперсет'):''}${E&&!mine?invLimMark(E):''}</h3><div class="mut sm">${i.miss?'⚠ В твоей версии NookFit такого упражнения нет, оно не добавится':esc(cxlLine(P,i,E))}</div>${o&&E.tips.length?`<div class="mut xs" style="margin-top:4px">${E.tips.map(esc).join('<br>')}</div>`:''}${o&&E.bad.length?`<div class="mut xs" style="margin-top:4px">Ошибки:<br>${E.bad.map(esc).join('<br>')}</div>`:''}${i.note?`<div class="xs" style="margin-top:4px;white-space:pre-line;overflow-wrap:anywhere">📝 ${esc(i.note)}</div>`:''}</div></div>`}).join('')}</div>`}
function cxlText(P){return'Комплекс «'+P.name+'», '+cxlHead(P)+'\n\n'+P.items.map((i,k)=>(k+1)+'. '+i.n+': '+cxlLine(P,i,cxlEx(P,i))+(i.ss?' (суперсет)':'')+(i.note?'\n   '+i.note.replace(/\n/g,'\n   '):'')).join('\n')+'\n\nЧтобы добавить его в NookFit, скопируй всё сообщение и открой «Тренировки», «Комплексы», «Готовые программы», «Добавить по ссылке».\n'+cxlEnc(P)}

/* ---------- отправить и скопировать ---------- */
async function cxlCopy(t,ok){try{await navigator.clipboard.writeText(t);toast(ok);return true}catch(e){toast('Не получилось скопировать');return false}}
async function cxlSend(o,ok){const P=window.Capacitor&&Capacitor.Plugins;
 try{if(P&&P.Share&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform()){await P.Share.share(Object.assign({dialogTitle:'Поделиться комплексом'},o));return}if(navigator.share){await navigator.share(o);return}}catch(e){if(e&&(e.name==='AbortError'||/cancel/i.test(String(e.message))))return}
 return cxlCopy([o.text,o.url].filter(Boolean).join('\n'),ok)}
/* запрос о своих ссылках: {ok, b} или {err: сообщение, login: нужен вход заново} */
async function cxlApi(path,opt){let r;try{r=await api(path,Object.assign({ms:15000},opt))}catch(e){return{err:'Нет связи с сервером. Проверь интернет и попробуй ещё раз.',net:1}}
 if(r.status===200&&r.body)return{ok:1,b:r.body};if(r.status===401)return{err:'Аккаунт просит войти заново.',login:1};
 return{st:r.status,err:cxlTx(r.body&&r.body.message,200)||(r.status===404?'Сервер пока не умеет делиться комплексами.':'Сервер не ответил, попробуй позже.')}}

/* ---------- окно «Поделиться комплексом» ---------- */
function cxlShare(id){const c=S.cx.find(x=>x.id===id);if(!c)return;if(!(c.items||[]).length){toast('Сначала добавь упражнения');return}
 /* link: undefined — ещё спрашиваем сервер, null — ссылки нет */
 const st={w:false,note:false,link:syncOn()?undefined:null,err:null,busy:false},make=()=>cxlMake(c,st),url=()=>apiUrl('/k/'+st.link.code);let box=null;const here=()=>box&&box.isConnected&&$('sheet').classList.contains('on');
 if(!make().P.items.length){toast('Этих упражнений больше нет, делиться нечем');return}
 const has={w:c.items.some(i=>i.w&&kindOf(EX(i.ex))==='reps'),note:c.items.some(i=>cxlTx(S.notes[i.ex],500,1))};
 const tg=(k,n,d)=>`<div class="srow"><div class="sp">${n}<div class="mut xs">${d}</div></div><button class="tg ${st[k]?'on':''}" data-clt="${k}" aria-label="${n}"></button></div>`;
 const txt=`<button class="btn sec" data-cl="text" style="margin-top:10px">Отправить текстом</button><button class="btn sec" data-cl="textc" style="margin-top:10px">Скопировать текст</button>`;
 const acts=ch=>{if(!syncOn()||st.err&&st.err.login)return`<div class="tip" style="margin-top:12px">${st.err?esc(st.err.err):'Ссылка хранится на сервере, для неё нужен вход в аккаунт.'} Текстом можно отправить и без входа.</div>${syncOn()&&!S.sync.google?'':'<button class="btn" data-cl="login" style="margin-top:12px">Войти через Google</button>'}${txt}`;
  if(st.err)return`<div class="tip" role="alert" style="margin-top:12px">${esc(st.err.err)}</div><button class="btn" data-cl="retry" style="margin-top:12px">Повторить</button>${txt}`;
  if(st.link===undefined)return'<div class="mut sm" style="margin-top:12px" role="status">Проверяю, есть ли ссылка…</div>';
  if(!st.link)return`<button class="btn" data-cl="make" style="margin-top:14px"${st.busy?' disabled':''}>${st.busy?'Создаю…':'🔗 Создать ссылку'}</button><div class="mut xs" style="margin-top:6px">Комплекс увидит каждый, у кого есть ссылка. Закрыть её можно в любой момент.</div>${txt}`;
  return`<div class="card" style="background:var(--card2);margin-top:12px"><b>Ссылка работает</b><div class="sm" id="clUrl" style="margin-top:4px;overflow-wrap:anywhere;user-select:all;-webkit-user-select:all">${esc(url())}</div><div class="mut sm" style="margin-top:4px">Код: <b>${esc(cxlShow(st.link.code))}</b></div><div class="mut xs" style="margin-top:4px">Работает до ${esc(dfull(ds(new Date(st.link.exp))))}. Когда ссылку открывают, срок продлевается.</div></div>
   ${ch?`<div class="tip" id="clOld" style="margin-top:10px">По ссылке виден прежний вариант. Ниже то, что будет после обновления.</div><button class="btn" data-cl="make" style="margin-top:10px"${st.busy?' disabled':''}>${st.busy?'Обновляю…':'Обновить ссылку'}</button>`:''}
   <div class="grid2" style="margin-top:10px;grid-template-columns:repeat(auto-fit,minmax(8.4em,1fr))"><button class="btn ${ch?'sec':''}" data-cl="send">Отправить</button><button class="btn sec" data-cl="copy">Скопировать</button></div>`};
 const draw=()=>{if(!here())return;const M=make(),ch=!!st.link&&cxlKey(st.link.P)!==cxlKey(M.P),live=!!st.link,A=acts(ch);
  box.innerHTML=`<h2>Поделиться комплексом</h2><div class="mut sm">Имя, почта, вес тела и история тренировок не уходят.</div>${live?A:''}
   ${has.w||has.note?`<div class="list" style="margin-top:12px">${has.w?tg('w','Вместе с весами','без них вес подставится под получателя'):''}${has.note?tg('note','Вместе с заметками','твои заметки к этим упражнениям'):''}</div>`:''}
   <div class="mut sm" style="margin:14px 0 6px">${live&&!ch?'По ссылке видно это:':'Получатель увидит это:'}</div>${cxlHtml(M.P,true)}${M.lost?`<div class="mut xs" style="margin-top:6px">Удалённые упражнения не уйдут: ${M.lost}.</div>`:''}${M.cut?`<div class="tip" id="clCut" style="margin-top:6px">Уйдут первые ${CXL_MAX} упражнений, больше в ссылку не входит. Не уйдёт: ${M.cut}.</div>`:''}${live?'':A}
   ${live?`${txt}<button class="btn sec" data-cl="close" style="margin-top:10px;color:var(--bad)">Закрыть ссылку</button>`:''}${syncOn()?'<button class="lnk" data-cl="all" style="margin-top:6px;min-height:44px">Мои ссылки ›</button>':''}<button class="btn sec" data-close style="margin-top:10px">Готово</button>`};
 const take=r=>{const q=cxlClean(r.link);if(!q.P)return null;return Object.assign({},r,{P:q.P})};
 const ask0=async()=>{if(!syncOn())return;st.link=undefined;st.err=null;draw();const r=await cxlApi('/api/cxlinks?cx='+encodeURIComponent(c.id));if(!r.ok){st.err=r;draw();return}
  const L=(r.b.links||[]).map(take).filter(Boolean)[0];st.link=L||null;if(L){st.w=!!L.P.w;st.note=L.P.items.some(i=>i.note)}draw()};
 const go={async make(){if(st.busy)return;st.busy=true;draw();const was=!!st.link,r=await cxlApi('/api/cxlink',{method:'POST',body:JSON.stringify({cx:c.id,link:make().P})});st.busy=false;
   if(r.ok){const L=take(r.b);if(L){st.link=L;draw();if(here())$('sheetIn').scrollTop=0;toast(was?'Ссылка обновлена':'Ссылка готова');return}}
   /* отказ по существу (предел, размер) говорим поверх, связь и вход — в самом окне, с кнопкой */if(r.login||r.net&&!was)st.err=r;else toast(r.err||'Не получилось, попробуй позже');draw()},
  send(){return cxlSend({title:'Комплекс «'+st.link.P.name+'»',text:'Комплекс «'+st.link.P.name+'» для NookFit',url:url()},'Ссылка скопирована')},copy(){return cxlCopy(url(),'Ссылка скопирована')},
  text(){return cxlSend({title:'Комплекс «'+make().P.name+'»',text:cxlText(make().P)},'Комплекс скопирован текстом')},textc(){return cxlCopy(cxlText(make().P),'Комплекс скопирован текстом')},retry:ask0,all:()=>cxlList(),
  async login(){if(await googleLogin()){if(S.cx.some(x=>x.id===id))cxlShare(id);else toast('Комплексы загружены из аккаунта, выбери нужный')}},
  async close(){if(await cxlClose(st.link.code,st.link.P.name)!==null)cxlShare(id)}};
 sheet('<div id="clShare" data-cxl><h2>Поделиться комплексом</h2></div>',el=>{box=el.querySelector('#clShare');el.addEventListener('click',e=>{const t=e.target.closest('[data-clt]'),b=e.target.closest('[data-cl]');if(t){st[t.dataset.clt]=!st[t.dataset.clt];draw()}else if(b&&!b.disabled)go[b.dataset.cl]()})});draw();ask0()}
/* окно ожидания ответа. Возвращает проверку: оно ещё на экране. Нет — человек ушёл в другое окно, и ответ его не затирает */
let CXL_N=0;
function cxlWait(h,t,no){const me=++CXL_N;sheet(`<div id="clWait" data-cxl></div><h2>${h}</h2><div class="mut sm" role="status">${t}</div><button class="btn sec" data-close style="margin-top:14px">${no||'Отмена'}</button>`);return()=>me===CXL_N&&!!$('clWait')&&$('sheet').classList.contains('on')}
/* true: закрыта, false: нет, null: пока ждали, человек ушёл в другое окно */
async function cxlClose(code,name){if(!(await ask('Закрыть ссылку на «'+esc(name)+'»?<br><span class="mut sm" style="font-weight:400">По ней больше ничего не откроется. У тех, кто уже добавил комплекс, он останется.</span>','Закрыть ссылку')))return false;
 const here=cxlWait('Мои ссылки','Закрываю ссылку…','Скрыть'),r=await cxlApi('/api/cxlink/'+code,{method:'DELETE'}),ok=!!(r.ok||r.st===404);/* 404: уже закрыта с другого телефона, итог тот же */toast(ok?'Ссылка закрыта':r.err);return here()?ok:null}
async function cxlList(){const here=cxlWait('Мои ссылки','Загружаю…'),r=await cxlApi('/api/cxlinks');if(!here())return;
 if(!r.ok){sheet(`<div data-cxl></div><h2>Мои ссылки</h2><div class="mut sm" role="alert">${esc(r.err)}</div><button class="btn" id="clRe" style="margin-top:14px">Повторить</button><button class="btn sec" data-close style="margin-top:10px">Закрыть</button>`,el=>{el.querySelector('#clRe').onclick=()=>cxlList()});return}const L=r.b.links||[];
 sheet(`<div data-cxl></div><h2>Мои ссылки</h2><div class="mut sm">Комплексы, которыми ты делишься. По закрытой ссылке ничего не откроется.</div><div class="list" id="clL" style="margin-top:10px">${L.map((x,k)=>{const c=S.cx.find(q=>q.id===x.cx);return`<div class="row"><div class="sp" style="min-width:0"><b style="overflow-wrap:anywhere">${esc(x.name)}</b><div class="mut xs">${esc(cxlShow(cxlCode(x.code)||'000000000000'))} · до ${esc(dfull(ds(new Date(+x.exp||0))))}${c?'':' · комплекс удалён'}</div>${c?`<button class="lnk" data-clo="${k}" style="min-height:44px">Открыть ›</button>`:''}</div><button class="btn s sec" data-clx="${k}" aria-label="Закрыть ссылку на ${esc(x.name)}" style="min-height:44px">Закрыть</button></div>`}).join('')||'<div class="mut">Ссылок пока нет. Открой свой комплекс и нажми «Поделиться».</div>'}</div><button class="btn sec" data-close style="margin-top:12px">Готово</button>`,
  el=>{el.querySelector('#clL').onclick=async e=>{const o=e.target.closest('[data-clo]'),x=e.target.closest('[data-clx]');if(o)cxlShare(L[+o.dataset.clo].cx);else if(x){const q=L[+x.dataset.clx];if(await cxlClose(q.code,q.name)!==null)cxlList()}}})}

/* ---------- добавить чужой комплекс ---------- */
const CXL_ERR={none:'Это не похоже на ссылку или код комплекса. Код состоит из 12 знаков.',host:'Эта ссылка ведёт не в NookFit.',code:'В ссылке ошибка: скопируй её целиком.',bad:'Комплекс не разобрать: похоже, текст скопирован не целиком.',new:'Комплекс сделан в более новой версии NookFit. Обнови приложение и открой его ещё раз.'};
function cxlAsk(v,err){sheet(`<div data-cxl></div><h2>Добавить по ссылке</h2><div class="mut sm">Вставь ссылку на комплекс, код из 12 знаков или сообщение с комплексом целиком.</div><textarea id="clIn" aria-label="Ссылка или код" placeholder="Например, 7k2m-9xqa-4hwt" autocapitalize="off" autocomplete="off" spellcheck="false" style="margin-top:12px">${esc(v||'')}</textarea><div id="clErr" role="alert" class="sm" style="color:var(--bad);margin-top:6px">${esc(err||'')}</div>
 <button class="btn" id="clGo" style="margin-top:10px">Открыть</button><button class="btn sec" id="clPaste" style="margin-top:10px">Вставить из буфера</button><button class="btn sec" data-close style="margin-top:10px">Отмена</button>`,el=>{const t=el.querySelector('#clIn'),go=()=>{const p=cxlParse(t.value);if(p.err)el.querySelector('#clErr').textContent=CXL_ERR[p.err];else cxlOpen(t.value)};
  el.querySelector('#clGo').onclick=go;t.oninput=()=>{el.querySelector('#clErr').textContent=''};
  /* буфер читаем только по этой кнопке. WebView сам его не отдаёт, в приложении помогает модуль NfLink: он вернёт текст, только если в нём есть ссылка или код */
  el.querySelector('#clPaste').onclick=async()=>{const P=window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.NfLink;let s='';try{s=P?(await P.paste()).text:await navigator.clipboard.readText()}catch(e){toast('Буфер не открылся: вставь ссылку в поле долгим нажатием');return}
   if(!t.isConnected)return;if(!String(s||'').trim()||cxlParse(s).err){el.querySelector('#clErr').textContent='В буфере нет ссылки на комплекс.';return}t.value=s;go()}})}
/* сервер из ссылки или, если известен только код, наш и свой по очереди. Ответ: {x} — снимок, {err}, {net} — нет связи */
async function cxlGet(p){const H=p.at?[p.at]:[...new Set([cxlOrg(SERVER),cxlMine()])].filter(Boolean);let r;
 for(const h of H){try{r=await netJson(h+'/api/cxlink/'+p.code,{},15000)}catch(e){return{err:'Нет связи с сервером. Проверь интернет и попробуй ещё раз.',net:1}}if(r.status===200&&r.body)return{x:r.body.cx}}
 return{err:r.status===429?'Слишком много запросов подряд. Попробуй через минуту.':[404,401].includes(r.status)?'Ссылку закрыли, её срок вышел или в коде опечатка. Попроси прислать новую.':'Сервер не ответил, попробуй позже.',net:r.status>=500||r.status===429}}
async function cxlOpen(raw){const p=cxlParse(raw);if(p.err){cxlAsk(raw,CXL_ERR[p.err]);return}let x;
 if(p.data)x=cxlDec(p.data);else{const here=cxlWait('Комплекс по ссылке','Открываю…'),r=await cxlGet(p);if(!here())return;
  if(r.err){sheet(`<div data-cxl></div><h2>Комплекс не открылся</h2><div class="mut sm" role="alert">${esc(r.err)}</div>${r.net?'<button class="btn" id="clRe" style="margin-top:14px">Повторить</button>':''}<button class="btn sec" id="clOth" style="margin-top:10px">Ввести другой код</button><button class="btn sec" data-close style="margin-top:10px">Закрыть</button>`,el=>{const b=el.querySelector('#clRe');if(b)b.onclick=()=>cxlOpen(raw);el.querySelector('#clOth').onclick=()=>cxlAsk('')});return}x=r.x}
 const q=cxlClean(x);if(q.err){if(p.data)cxlAsk(raw,CXL_ERR[q.err]);else sheet(`<div data-cxl></div><h2>Комплекс не открылся</h2><div class="mut sm">${esc(q.err==='new'?CXL_ERR.new:'Приложение не понимает этот комплекс. Обнови NookFit и попробуй ещё раз.')}</div><button class="btn sec" data-close style="margin-top:14px">Закрыть</button>`);return}cxlTake(q.P)}
/* подходит ли комплекс этому человеку: то же, что показывают готовые программы */
function cxlWarn(P){const L=[],G=P.items.filter(i=>!i.miss),E=G.map(i=>cxlEx(P,i)),W=pgWhoOf(S,today()),miss=new Set();
 E.forEach(e=>{eqNeed(e).forEach(k=>{if(!S.profile.equip.includes(k))miss.add(EQUIP[k])});if(e.mc&&S.profile.equip.includes('mach')&&!machOk(e))miss.add(MACH[e.mc])});if(miss.size)L.push('Не хватает: '+[...miss].join(', ')+'.');
 const lm=[...new Set(E.flatMap(e=>invLimit(e)))];if(lm.length)L.push('⚠ Осторожно: '+lm.join(', ').toLowerCase()+'. Есть упражнения с нагрузкой на них.');
 const hard=(S.profile.lv||1)<2?E.filter(e=>e.lv===3).map(e=>e.n):[];if(hard.length)L.push('Для опытных: '+hard.join(', ')+'.');
 if(L.length)L.push('Упражнения можно заменить в комплексе.');if(W.off||W.soft||(+S.profile.age||99)<18)L.push('Комплекс собран не под тебя: перед первой тренировкой проверь подходы и веса.');return L}
/* новичок, 50+, ограничения, беременность, подросток: вес незнакомого человека им не указ, без своей истории начинаем со стартового */
function cxlEasy(){const W=pgWhoOf(S,today());return W.lv<2||W.soft||W.off||(+S.profile.age||99)<18}
function cxlTake(P){const n=P.items.filter(i=>!i.miss).length,mis=P.items.length-n,W=n?cxlWarn(P):[],dup=n&&S.cx.some(c=>cxlSameCx(c,P)),nt=P.items.some(i=>i.note&&!i.miss);
 sheet(`<div id="clTake" data-cxl></div><h2>Комплекс по ссылке</h2><div class="mut sm" style="margin-bottom:10px">Посмотри, что внутри. Без твоего нажатия ничего не добавится.</div>${cxlHtml(P)}
 ${mis?`<div class="tip" id="clMiss" style="margin-top:10px">${n?'Не добавится упражнений: '+mis+'.':'Ни одного из этих упражнений в твоей версии нет.'} Они появились в более новой версии: обнови NookFit и открой ссылку ещё раз.</div>`:''}
 ${W.length?`<div class="tip" id="clWarn" style="margin-top:10px">${W.map(esc).join('<br>')}</div>`:''}${dup?'<div class="tip" id="clDup" style="margin-top:10px">Такой комплекс у тебя уже есть.</div>':''}
 ${n?`<div class="mut xs" style="margin-top:10px">${P.w?'Веса возьмём из твоих прошлых тренировок. Где их не было, '+(cxlEasy()?'начнёшь со стартового веса.':'останется вес автора: проверь его перед подходом.'):'Веса подставятся твои: как в прошлый раз, а если их не было, начальные.'}${nt?' Заметки добавятся там, где своих нет.':''}</div><button class="btn" id="clAdd" style="margin-top:12px">${dup?'Добавить ещё раз':'Добавить себе'}</button>`:''}<button class="btn sec" data-close style="margin-top:10px">${n?'Не добавлять':'Закрыть'}</button>`,el=>{const b=el.querySelector('#clAdd');if(b)b.onclick=()=>{const c=cxlAdd(P);if(!c)return;closeSheet();
   /* открыто другое окно (тренировка, редактор): остаёмся в нём */if(!document.querySelector('.full.on:not(.emb)')){cxTab='mine';show('cx')}toast('«'+c.name+'» добавлен в «Мои комплексы»')}})}

/* своё упражнение с тем же названием и тем же смыслом: второй раз не создаём. Номер в скобках ставит cxlName, для сравнения он не в счёт */
const cxlLow=t=>String(t||'').toLowerCase().replace(/ё/g,'е').replace(/ \(\d+\)$/,'').trim(),cxlSig=e=>JSON.stringify([cxlLow(e.n),e.t,kindOf(e),(e.m||[]).slice().sort(),(e.m2||[]).slice().sort(),(e.eq||[]).slice().sort(),!!e.one,!!e.alt]);
const cxlHave=o=>S.custom.find(e=>cxlSig(e)===cxlSig(o));
/* свободное название: «Имя», «Имя (2)», «Имя (3)»… */
function cxlName(n,busy,max){const low=t=>String(t||'').toLowerCase().replace(/ё/g,'е'),B=new Set(busy.map(low));let r=n;for(let k=2;B.has(low(r));k++)r=n.slice(0,max-5).trim()+' ('+k+')';return r}
function cxlSameCx(c,P){const G=P.items.filter(i=>!i.miss),ids=G.map(i=>exLib(i.ex)?i.ex:(cxlHave(cxlEx(P,i))||{}).id);return cxlLow(c.name)===cxlLow(P.name)&&!!c.circ===!!P.circ&&JSON.stringify((c.items||[]).map(i=>[i.ex,kindOf(EX(i.ex))==='cardio'?1:i.sets,i.reps]))===JSON.stringify(G.map((i,k)=>[ids[k],i.sets,i.reps]))}
function cxlAdd(P){const G=P.items.filter(i=>!i.miss);if(!G.length)return null;const easy=cxlEasy(),nw=(P.own||[]).filter(o=>G.some(i=>i.ex===o.id)&&!cxlHave(o)),id={};
 if(S.custom.length+nw.length>MYX_MAX){toast(`Своих упражнений станет больше ${MYX_MAX}, это предел. Удали ненужные и попробуй ещё раз`);return null}
 (P.own||[]).forEach(o=>{if(!G.some(i=>i.ex===o.id))return;let e=cxlHave(o);if(!e){e=Object.assign({},o,{id:'u'+uid(),custom:true,src:'link',n:cxlName(o.n,allEx().map(x=>x.n),60)});if(e.eq.includes('db'))e.w='db';else if(e.eq.includes('bb'))e.w='bb';S.custom.push(e)}id[o.id]=e.id});
 const items=G.map(i=>{const ex=id[i.ex]||i.ex,E=EX(ex),k=kindOf(E),it=newItem(ex);it.sets=k==='cardio'?1:i.sets;it.reps=i.reps;it.rest=k==='cardio'?0:i.rest;if(i.ss)it.ss=i.ss;
  /* it.w здесь уже свой прошлый вес или стартовый. 0 у автора: без веса, если снаряд необязателен, иначе вес просто не записан */
  if(P.w&&k==='reps'){const my=lastWeight(ex);if(isAsst(E)){if(i.w<0&&!my)it.w=easy?Math.min(i.w,it.w):i.w}else if(i.w>0)it.w=my>0||!easy?tplW({ex,w:i.w}):invSnap(E,Math.min(i.w,invStart(E,1)));else if(!my&&(E.eq||[]).includes('none'))it.w=0}
  if(i.note&&!S.notes[ex])S.notes[ex]=i.note;return it});
 /* коды связок свои: у двух комплексов из одной ссылки они не должны совпасть */const ss={};items.forEach(i=>{if(i.ss)i.ss=ss[i.ss]=ss[i.ss]||uid()});
 const c={id:uid(),name:cxlName(P.name,S.cx.map(x=>x.name),80),user:true,items:ssNorm(items)};if(P.circ){c.circ=1;c.circR=P.circR}S.cx.push(c);save();if(view==='cx')renderCx();return c}

/* ---------- где это лежит ---------- */
{const f=window.renderCx;window.renderCx=function(){const r=f.apply(this,arguments);try{$('cxTpl').insertAdjacentHTML('afterbegin',`<div class="card" id="cxlCard"><b>Комплекс от другого человека</b><div class="mut sm" style="margin-top:4px">Есть ссылка или код? Посмотри, что внутри, и добавь себе.</div><button class="btn out" id="cxlBtn" style="margin-top:10px">🔗 Добавить по ссылке</button>${syncOn()?'<button class="lnk" id="cxlMy" style="margin-top:4px;min-height:44px">Мои ссылки ›</button>':''}</div>`);
  $('cxlBtn').onclick=()=>cxlAsk('');if($('cxlMy'))$('cxlMy').onclick=()=>cxlList()}catch(e){}return r}}
{const f=window.cxView;window.cxView=function(id){const r=f.apply(this,arguments);try{const g=document.querySelector('#sheetIn .grid2 #cvEdit'),c=S.cx.find(x=>x.id===id);if(g&&c&&c.items.length&&!$('cvShare')){g.closest('.grid2').insertAdjacentHTML('afterend','<button class="btn sec" id="cvShare" style="margin-top:10px">📤 Поделиться</button>');$('cvShare').onclick=()=>cxlShare(id)}}catch(e){}return r}}
{const f=window.renderCxe;window.renderCxe=function(){const r=f.apply(this,arguments);try{const d=$('cxeDel');if(d&&!$('cxeShare')){d.insertAdjacentHTML('beforebegin','<button class="ib" id="cxeShare" title="Поделиться" aria-label="поделиться комплексом">📤</button>');
  $('cxeShare').onclick=()=>{const c=cxEdit;c.name=$('cxeName').value.trim()||c.name;save();cxlShare(c.id)}}}catch(e){}return r}}

/* ---------- ссылка из другого приложения ---------- */
/* первая настройка или открытое окно: ждём, пока человек закончит */
function cxlIn(u){const p=cxlParse(u);if(p.err&&p.err!=='code')return;clearTimeout(cxlIn.t);let told=false;const go=()=>{const s=$('sheet').classList.contains('on')&&!$('sheetIn').querySelector('[data-cxl]');if(S.onb===false||$('onb').classList.contains('on')||s){if(!told){told=true;toast('Комплекс по ссылке откроется, когда закончишь здесь')}cxlIn.t=setTimeout(go,400);return}cxlOpen(u)};go()}
try{const A=window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.App;if(A&&A.addListener){A.addListener('appUrlOpen',e=>{storeReady.then(()=>cxlIn(e&&e.url))});
 /* приложение открыли самой ссылкой. Страница внутри него перезагружается (проверка техники), а ссылка запуска остаётся: показываем её один раз */
 if(A.getLaunchUrl)storeReady.then(()=>A.getLaunchUrl()).then(r=>{const u=r&&r.url;if(!u||sessionStorage.getItem('nf-link')===u)return;sessionStorage.setItem('nf-link',u);cxlIn(u)}).catch(()=>{})}}catch(e){}
try{HELP.find(x=>x.k==='home').h.push('Поделиться комплексом: открой его и нажми «Поделиться». Чужой комплекс добавляется в «Готовых программах» кнопкой «Добавить по ссылке».')}catch(e){}
