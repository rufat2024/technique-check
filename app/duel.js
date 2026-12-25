/* ===== Вызов с другом =====
   До пяти человек со входом неделю считают что-то одно: тренировки, минуты активности, шаги или дни подряд с движением.
   Друзьям уходит только имя, которое человек сам выбрал для вызова, и одно число за день. Числа считает этот телефон (duDay), сервер их хранит
   и раздаёт участникам (server/src/duel.js); еда, вес, цикл, названия тренировок и время туда не попадают.
   В S этого раздела нет: он не уходит в облако с дневником, в копии и к ИИ. Своё хранилище DU_KEY подписано аккаунтом (duWho): под другим
   аккаунтом или без входа оно не читается, «Выйти и стереть данные» его удаляет.
   Обмен: при открытии приложения и «Тренировок», не чаще раза в DU_GAP, если вызов идёт; без вызовов раз в сутки. Очереди нет намеренно:
   на отправку идёт всё, что за сегодня и вчера отличается от ответа сервера, поэтому после сбоя связи ничего не теряется и не дублируется.
   Подгонять здесь никого не нужно: нет мест, «отстаёшь» и напоминаний. На паузе, при беременности, после родов и до 18 лет не показываем и сравнение на карточке. */
const DU_KEY='nf-duel',DU_GAP=3e5,DU_IDLE=864e5,DU_NAME=24,DU_MAXP=5,DU_MOVE={min:20,st:5000};
const DU_M={wo:{n:'Тренировки',ic:'🏋',c:'#5b6cf0',max:5,d:'каждая тренировка от 3 минут, силовая или кардио, до 5 в день',sees:'сколько тренировок сделано за день',u:n=>plur(n,'тренировка','тренировки','тренировок')},
 min:{n:'Минуты активности',ic:'⏱',c:'#3a9be8',max:1440,d:'минуты тренировок и активности с браслета',sees:'минуты активности за день',u:()=>'мин'},
 st:{n:'Шаги',ic:'👟',c:'#4caf50',max:100000,d:'шаги из подключённых данных',sees:'шаги за день',u:n=>plur(n,'шаг','шага','шагов')},
 mv:{n:'Дни подряд с движением',ic:'🔥',c:'#f5683c',max:1,d:`день, в котором была тренировка, ${DU_MOVE.min} минут активности или ${DU_MOVE.st} шагов`,sees:'был ли день с движением',u:n=>plur(n,'день подряд','дня подряд','дней подряд')}};

/* ---------- своё хранилище ---------- */
let DU=null,duBusy=false,duT=0,duMut=0;
/* чей это раздел: отпечаток аккаунта, а не сама почта */
function duWho(){if(!syncOn())return'';const y=S.sync,u=y.google?'g:'+String((y.user&&y.user.email)||y.token).toLowerCase():'t:'+y.url+y.token;return String(rvHash(u))}
const duNew0=w=>({k:w,at:0,L:[],code:{},seen:{},name:''});
function duS(){const w=duWho();if(!w)return null;if(DU&&DU.k===w)return DU;let o=null;try{o=JSON.parse(localStorage.getItem(DU_KEY))}catch(e){}
 DU=duNew0(w);if(o&&o.k===w){DU.at=+o.at||0;DU.L=duFix(o.L);DU.name=typeof o.name==='string'?o.name.slice(0,DU_NAME):'';if(o.code&&typeof o.code==='object')DU.code=o.code;if(o.seen&&typeof o.seen==='object')DU.seen=o.seen}return DU}
function duKeep(){if(DU)try{localStorage.setItem(DU_KEY,JSON.stringify({k:DU.k,at:DU.at,L:DU.L,code:DU.code,seen:DU.seen,name:DU.name}))}catch(e){}}
function duDrop(){DU=null;clearTimeout(duT);try{localStorage.removeItem(DU_KEY)}catch(e){}}
/* ответ сервера и своя копия: только известные поля, числа в границах показателя */
const DU_D=/^\d{4}-\d\d-\d\d$/,DU_ID=/^[0-9a-z]{12}$/;
function duFix(L){return(Array.isArray(L)?L:[]).filter(b=>b&&DU_ID.test(b.id)&&Object.prototype.hasOwnProperty.call(DU_M,b.metric)&&DU_D.test(b.start)&&!isNaN(new Date(b.start+'T12:00'))).slice(0,60).map(b=>{const M=DU_M[b.metric],o={id:b.id,metric:b.metric,start:b.start,days:Math.max(1,Math.min(31,Math.round(+b.days)||7)),mine:!!b.mine,me:String(b.me||''),invite:+b.invite>0?+b.invite:0};
 o.people=(Array.isArray(b.people)?b.people:[]).filter(p=>p&&DU_ID.test(p.id)).slice(0,20).map(p=>{const D={};for(const d in(p.days||{}))if(DU_D.test(d)&&p.days[d]>=0)D[d]=Math.min(M.max,Math.round(+p.days[d])||0);return{id:p.id,name:String(p.name||'').slice(0,DU_NAME)||'Без имени',days:D}});return o})}
{WIPE_LS.push(DU_KEY);const f=accDelete;accDelete=async function(){const r=await f.apply(this,arguments);if(!syncOn()){duDrop();duDraw()}return r}}

/* ---------- счёт ---------- */
const duEnd=b=>dShift(b.start,b.days-1),duDays=b=>[...Array(b.days)].map((_,i)=>dShift(b.start,i)),duOver=b=>today()>duEnd(b),duMe=b=>b.people.find(p=>p.id===b.me)||{id:b.me,name:'',days:{}};
/* число за день из своих записей; null — данных нет (шаги без источника нулём не считаем) */
function duDay(m,d){const wo=()=>S.hist.filter(h=>h.date===d&&!h.log&&!h.part&&!woFrag(h)&&(h.ex||[]).length).length,st=()=>Math.round(+stepsDay(d).v||0),mn=()=>Math.round(+woMinDay(d)||0);let v=0;
 try{v=m==='wo'?wo():m==='min'?mn():m==='st'?st()||null:wo()||mn()>=DU_MOVE.min||st()>=DU_MOVE.st?1:0}catch(e){return null}return v==null?null:Math.max(0,Math.min(DU_M[m].max,v))}
/* сервер принимает только сегодня и вчера. Что ещё не отправлено: {дата: число}. Сегодняшний ноль не шлём: день не кончился */
const duOpen2=b=>[dAgo(1),today()].filter(d=>d>=b.start&&d<=duEnd(b));
function duPend(b){const D=duMe(b).days,o={};duOpen2(b).forEach(d=>{const v=duDay(b.metric,d);if(v==null||v===D[d]||(!v&&D[d]==null&&d===today()))return;o[d]=v});return o}
/* числа участника для показа: свои за сегодня и вчера берём с телефона, они свежее ответа сервера */
function duNums(b,p){return p.id===b.me?Object.assign({},p.days,duPend(b)):p.days}
/* счёт: сумма, а для «дней подряд» самая длинная цепочка внутри вызова */
function duScore(b,D,days){let s=0,run=0;(days||duDays(b)).forEach(d=>{const v=+D[d]||0;if(b.metric!=='mv')s+=v;else{run=v?run+1:0;s=Math.max(s,run)}});return s}
const duNum=v=>Math.round(v).toLocaleString('ru-RU'),duSay=(b,v)=>duNum(v)+' '+DU_M[b.metric].u(v),duHas=p=>Object.keys(p.days).length>0;
/* время, когда счёт не главное: пауза, беременность и после родов, до 18 лет */
function duSoft(){try{if(typeof carePause==='function'&&carePause())return'pause';if(typeof cycMode==='function'&&cycMode())return'cyc';if(+S.profile.age>0&&+S.profile.age<18)return'teen'}catch(e){}return''}
const DU_SOFT={pause:'Сейчас у тебя пауза. Навёрстывать ничего не нужно: вызов не требует тренировок, а выйти из него можно в любой момент. Про паузу друзья не узнают.',cyc:'Сейчас важнее самочувствие, а не счёт. Нагрузку подбирай по совету врача. Нужен отдых, поставь паузу: друзья про неё не узнают.',teen:'Счёт здесь ради интереса. Тело ещё растёт, поэтому лишние тренировки ради числа ни к чему: отдых и сон важнее.'};

/* ---------- обмен ---------- */
const duTz=()=>-new Date().getTimezoneOffset();
/* ответ: {ok, b} или {err: текст для человека}. Пока ждали, вошли под другим аккаунтом: ответ чужой, выбрасываем */
async function duApi(path,opt){/* фоновый ответ, пока человек создавал вызов или выходил, уже устарел: список из него не берём */const bg=!path&&!(opt&&opt.method)||path==='/days',m0=bg?duMut:++duMut;try{return await duReq(path,opt,()=>!bg||m0===duMut)}finally{if(!bg)duMut++}}
async function duReq(path,opt,fresh){const w=duWho(),tk=S.sync&&S.sync.token;if(!w)return{err:'Нужен вход в аккаунт',login:1};if(S.sync.out)return{err:'Нужно войти в аккаунт заново',login:1};let r;
 try{r=await api('/api/bond'+path,Object.assign({ms:15000},opt,opt&&opt.body?{body:JSON.stringify(opt.body)}:{}))}catch(e){return duWho()===w?{err:'Нет связи с сервером. Проверь интернет и попробуй ещё раз.',net:1}:{gone:1,err:''}}
 if(duWho()!==w||S.sync.token!==tk)return{gone:1,err:''};const b=r.body||{};if(r.status===200&&b&&typeof b==='object'){if(Array.isArray(b.bonds)&&fresh())duTake(b);return{ok:1,b}}
 return r.status===401?{err:'Нужно войти в аккаунт заново',login:1}:{err:typeof b.message==='string'&&b.message?b.message.slice(0,200):r.status===404?'Сервер пока не умеет вызовы. Попробуй позже.':'Сервер не ответил, попробуй позже.',code:b.error}}
function duTake(b){const s=duS();if(!s)return;s.L=duFix(b.bonds);s.at=Date.now();s.fail=0;const ids=new Set(s.L.map(x=>x.id));if(b.code&&DU_ID.test(b.code)&&ids.has(b.id))s.code[b.id]=b.code;
 for(const k in s.code){const x=s.L.find(q=>q.id===k);if(!x||!x.invite)delete s.code[k]}for(const k in s.seen)if(!ids.has(k))delete s.seen[k];duKeep()}
/* force: человек сам нажал «Обновить» или связь вернулась */
async function duSync(force){const s=duS();if(!s||S.sync.out||duBusy||storeLost)return false;const /* числа друзей за последний день доходят ещё сутки-двое */live=s.L.filter(b=>today()<=dShift(duEnd(b),2)),gap=live.length?DU_GAP:DU_IDLE,wait=Math.max(s.at,s.try||0)+gap-Date.now();clearTimeout(duT);
 if(!force&&wait>0&&wait<=gap){/* новое число появилось раньше срока: одна отправка, когда он выйдет */if(live.some(b=>Object.keys(duPend(b)).length))duT=setTimeout(()=>{if(!document.hidden)duSync()},wait+500);return false}
 duBusy=true;s.try=Date.now();try{/* сначала дневник: число со второго телефона должно учесть тренировку с первого */for(let i=0;i<100&&syncBusy;i++)await new Promise(r=>setTimeout(r,100));
  const set={};live.forEach(b=>{const p=duPend(b);if(Object.keys(p).length)set[b.id]=p});const r=await duApi(...(Object.keys(set).length?['/days',{method:'PUT',body:{tz:duTz(),set}}]:['',{}]));
  if(r.gone)return false;if(!r.ok){s.fail=1;s.err=r.err}else s.clk=(Array.isArray(r.b.skip)?r.b.skip:[]).some(x=>x&&x.why==='day');return!!r.ok}finally{duBusy=false;duDraw();duRedraw()}}
storeReady.then(()=>setTimeout(()=>duSync(),3500));
document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(()=>duSync(),4000)});
window.addEventListener('online',()=>{if(DU&&DU.fail)duSync(true)});

/* ---------- карточка на «Тренировках» ---------- */
const duWhen=b=>today()<b.start?(b.start===dShift(today(),1)?'начнётся завтра':'начнётся '+careDay(b.start)):duOver(b)?'неделя закончилась':'день '+(anDiff(b.start,today())+1)+' из '+b.days;
const duNm=n=>`<span class="duW" data-own>${esc(n)}</span>`;
function duLine(b){const oth=b.people.filter(p=>p.id!==b.me),me=duScore(b,duNums(b,duMe(b)));if(duOver(b))return'посмотреть итог';if(!oth.length)return b.mine?b.invite?'ждём друга':'пока без друзей':'пока без друзей';
 if(today()<b.start)return'вместе с: '+oth.map(p=>duNm(p.name)).join(', ');if(duSoft())return'у тебя '+duSay(b,me);
 return'ты '+duNum(me)+oth.map(p=>' · '+duNm(p.name)+' '+(duHas(p)?duNum(duScore(b,p.days)):'пока без данных')).join('')}
function duCard(){const s=duS();if(!s)return'';const L=s.L.filter(b=>!duOver(b)||(!s.seen[b.id]&&today()<=dShift(duEnd(b),14)));if(!L.length)return'';
 return`<div class="card" id="duCard"><div class="row"><h3 class="sp" style="margin:0">Вызов с другом</h3><button class="lnk" data-du="all">все ›</button></div>${L.slice(0,3).map(b=>{const M=DU_M[b.metric];return`<button class="duR" data-du="open" data-id="${b.id}"><span class="duI" style="background:${mixA(M.c,18)}" aria-hidden="true">${M.ic}</span><span class="sp"><b>${M.n}</b> <span class="mut xs">${duWhen(b)}</span><span class="sm duL">${duLine(b)}</span></span><span class="mut" aria-hidden="true">›</span></button>`}).join('')}${L.length>3?`<div class="mut xs" style="margin-top:6px">и ещё ${L.length-3}</div>`:''}</div>`}
function duDraw(){try{const b=$('duBox');if(b)b.innerHTML=duCard()}catch(e){if(typeof dbgLog==='function')try{dbgLog('err','Вызов: '+e.message)}catch(x){}}}
{const f=window.renderHome;window.renderHome=function(){const r=f.apply(this,arguments);duDraw();setTimeout(()=>duSync(),50);return r}}

/* ---------- окна ---------- */
const duHere=id=>$('sheet').classList.contains('on')&&$(id);
/* данные пришли, а окно вызова открыто: рисуем заново на том же месте. Поля ввода в этих окнах нет */
function duRedraw(){const o=duHere('duV'),l=duHere('duAll');if(!o&&!l)return;const t=$('sheetIn').scrollTop;if(o)duView(o.dataset.id,true);else duMenu(true);$('sheetIn').scrollTop=t}
const duAsOf=()=>{const s=duS();if(!s||!s.at)return'Числа ещё не загружались.';const d=ds(new Date(s.at));return(s.fail?'Не обновилось: '+(navigator.onLine===false?'нет связи':'сервер не ответил')+'. Числа на ':'Обновлено ')+(d===today()?'':careDay(d)+', ')+hm(s.at)+'.'};
/* вход: без аккаунта ни создать, ни принять. then продолжает с того же места */
function duLogin(why,then){sheet(`<h2>Нужен аккаунт</h2><div class="mut sm">${why} Числа друзьям передаёт сервер NookFit, поэтому обоим нужен вход. Почту друзья не увидят.</div><button class="btn" id="duIn" style="margin-top:14px">Войти через Google</button><button class="btn sec" data-close style="margin-top:10px">Не сейчас</button>`,
 el=>{el.querySelector('#duIn').onclick=async e=>{const b=e.currentTarget;b.disabled=true;let ok=false;try{ok=await googleLogin()}finally{b.disabled=false}if(ok){if(S.onb===false&&$('onb').classList.contains('on'))return;then()}}})}
const duGate=(why,then)=>!syncOn()||S.sync.out?(duLogin(why,then),true):false;
/* одно и то же перед созданием и перед согласием: что уйдёт друзьям, а что никогда */
const duSees=m=>`<div class="duS"><b>Друзья увидят</b><div>✓ имя, которое ты укажешь ниже</div><div>✓ ${DU_M[m].sees}</div><b style="margin-top:8px">Не увидят никогда</b><div>✕ вес, еду, цикл, здоровье, фото и заметки</div><div>✕ какие упражнения ты делаешь, когда и по какому плану</div><div>✕ почту и другие данные аккаунта</div></div>`;
const duNameDef=()=>{const s=duS(),n=(s&&s.name)||String((S.profile||{}).name||'').trim().split(/\s+/)[0]||'';return/[@\uff20\ufe6b]/.test(n)?'':n.slice(0,DU_NAME)};
/* поле длиннее имени намеренно: вставленную почту поле обрезало бы до знака @, и начало адреса сошло бы за имя */
const duNameIn=v=>`<label class="f" for="duN">Имя для друзей</label><input id="duN" maxlength="254" value="${esc(v)}" placeholder="Имя или прозвище" autocomplete="off" data-own><div class="duE sm" role="alert"></div>`;
const duErr=(el,t)=>{const e=el.querySelector('.duE');if(e){e.textContent=t||'';if(t)e.scrollIntoView({block:'center'})}else if(t)toast(t)};
function duNameOk(el){const v=el.querySelector('#duN').value.replace(/\s+/g,' ').trim();if(!v){duErr(el,'Напиши имя: по нему друзья тебя узнают.');return''}if(/[@\uff20\ufe6b]/.test(v)){duErr(el,'Почту лучше не показывать: напиши имя или прозвище.');return''}if(v.length>DU_NAME){duErr(el,'Имя длинновато: нужно до '+DU_NAME+' знаков.');return''}return v}
/* сервер берёт только сегодня и вчера: об этом честнее сказать до начала */
const DU_SEND='Числа уходят, когда открываешь приложение: за сегодня и за вчера.';
const duSrcTip=m=>(m==='st'||m==='mv')&&!stepsLast(7).some(x=>x.v)?`<div class="tip" style="margin-top:10px">${m==='st'?'Шагов за последние дни нет. Подключи браслет, часы или сторонние данные, иначе считать будет нечего.':'Шагов за последние дни нет, поэтому в счёт пойдут только тренировки и активность.'}</div>`:'';
const duSoftTip=()=>{const k=duSoft();return k?`<div class="tip" id="duSoft" style="margin-top:10px">${DU_SOFT[k]}${k==='teen'?'':` <button class="lnk" data-du="pause">${k==='pause'?'Управлять паузой':'Поставить паузу'}</button>`}</div>`:''};

/* список: идущие, прошлые, новый, ввести код */
function duMenu(keep){const s=duS(),L=s?s.L:[],row=b=>`<button class="duR" data-du="open" data-id="${b.id}"><span class="duI" style="background:${mixA(DU_M[b.metric].c,18)}" aria-hidden="true">${DU_M[b.metric].ic}</span><span class="sp"><b>${DU_M[b.metric].n}</b> <span class="mut xs">${duOver(b)?careDay(b.start)+' – '+careDay(duEnd(b)):duWhen(b)}</span><span class="sm duL">${duLine(b)}</span></span><span class="mut" aria-hidden="true">›</span></button>`,A=L.filter(b=>!duOver(b)),P=L.filter(duOver);
 sheet(`<div id="duAll"></div><h2>Вызов с другом</h2><div class="mut sm">Неделя вместе, до ${DU_MAXP} человек. Друзья видят только имя и одно число за день.</div>${duSoftTip()}
 ${A.map(row).join('')}<button class="btn" data-du="new" style="margin-top:14px">Новый вызов</button><button class="btn sec" data-du="code" style="margin-top:10px">Есть код</button>
 ${P.length?`<h3 style="margin-top:16px">Прошлые</h3>${P.map(row).join('')}`:''}<button class="btn sec" data-close style="margin-top:10px">Закрыть</button>`);if(!keep)duSync()}

/* новый вызов */
function duNew(){if(duGate('Чтобы позвать друга, войди в аккаунт.',duNew))return;const st={m:'wo',at:0},mon=dShift(weekStart(today()),7);let nm=duNameDef(),busy=false,box;/* метка этого окна: повтор после потерянного ответа не создаст второй вызов */const key=[...crypto.getRandomValues(new Uint8Array(12))].map(x=>'0123456789abcdefghjkmnpqrstvwxyz'[x&31]).join('');
 const chip=(on,a,t)=>`<button class="chip ${on?'on':''}" ${a} aria-pressed="${on}">${t}</button>`;
 const draw=()=>{const M=DU_M[st.m];box.innerHTML=`<h2>Новый вызов</h2>${duSoftTip()}<label class="f">Что считаем</label><div class="row wrapf" style="gap:8px">${Object.keys(DU_M).map(k=>chip(k===st.m,`data-dm="${k}"`,DU_M[k].ic+' '+DU_M[k].n)).join('')}</div><div class="mut sm" style="margin-top:6px">В счёт идёт: ${M.d}. ${DU_SEND}</div>${duSrcTip(st.m)}
  <label class="f">Когда начать</label><div class="row wrapf" style="gap:8px">${chip(!st.at,'data-da="0"','Сегодня')}${chip(!!st.at,'data-da="1"','С понедельника, '+careDay(mon))}</div><div class="mut sm" style="margin-top:6px">7 дней, по ${careDay(dShift(st.at?mon:today(),6))} включительно.</div>
  ${duSees(st.m)}${duNameIn(nm)}<button class="btn" id="duGo" style="margin-top:14px" ${busy?'disabled':''}>${busy?'Создаю…':'Создать и позвать друга'}</button><button class="btn sec" data-close style="margin-top:10px">Отмена</button>`};
 sheet('<div id="duMk"></div>',el=>{box=el.querySelector('#duMk');draw();el.addEventListener('input',e=>{if(e.target.id==='duN'){nm=e.target.value;duErr(el,'')}});
  el.addEventListener('click',async e=>{const m=e.target.closest('[data-dm]'),a=e.target.closest('[data-da]');if(m&&DU_M[m.dataset.dm]){st.m=m.dataset.dm;return draw()}if(a){st.at=+a.dataset.da;return draw()}
   if(!e.target.closest('#duGo')||busy)return;const name=duNameOk(el);if(!name)return;busy=true;draw();const r=await duApi('',{method:'POST',body:{metric:st.m,start:st.at?mon:today(),tz:duTz(),name,key}});busy=false;if(!duHere('duMk')){duDraw();return}
   if(r.login)return duLogin('Вход устарел.',duNew);if(!r.ok){draw();duErr(el,r.err);return}const s=duS();s.name=name;duKeep();duDraw();duSync(true);duInvite(r.b.id)})})}

/* приглашение: код, ссылка, «Поделиться» */
const duShow=c=>c.match(/.{4}/g).join('-'),duUrl=c=>apiUrl('/d#'+duShow(c));
function duText(b,c){return`Давай проведём неделю вместе в NookFit: ${DU_M[b.metric].n.toLowerCase()}, ${today()<b.start?'с '+careDay(b.start):'уже идёт'}. Открой ссылку или введи код ${duShow(c)} в приложении: «Тренировки», меню «⋯», «Вызов с другом», «Есть код».`}
async function duCopy(t,say){try{await navigator.clipboard.writeText(t);toast(say);return true}catch(e){toast('Не скопировалось: выдели код и скопируй долгим нажатием');return false}}
async function duShare(b,c){const P=window.Capacitor&&Capacitor.Plugins,o={title:'Вызов с другом в NookFit',text:duText(b,c),url:duUrl(c)};
 try{if(P&&P.Share&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform()){await P.Share.share(Object.assign({dialogTitle:'Позвать друга'},o));return}if(navigator.share){await navigator.share(o);return}}catch(e){if(/cancel|abort/i.test(String(e&&(e.name+' '+e.message))))return}
 return duCopy(o.text+'\n'+o.url,'Приглашение скопировано')}
async function duInvite(id){const s=duS(),b=s&&s.L.find(x=>x.id===id);if(!b)return duMenu();let c=b.invite>Date.now()?s.code[id]:'';const was=!c&&b.invite>Date.now();
 /* кода на этом телефоне нет (создали на другом) или срок вышел: выдаём новый, прежний перестаёт работать */
 if(!c){const r=await duApi('/'+id+'/code',{method:'POST',body:{}});if(!r.ok){if(r.err)toast(r.err);return}c=r.b.code;if(!DU_ID.test(c||''))return}
 const x=duS().L.find(q=>q.id===id)||b;
 sheet(`<div id="duInv"></div><h2>Позвать друга</h2><div class="mut sm">Отправь ссылку. Друг увидит условия и сам решит, принимать ли вызов.</div><div class="duK" data-own><span class="mut xs">Код приглашения</span><b>${duShow(c)}</b></div>
 ${was?'<div class="tip" id="duNewC" style="margin-top:10px">Это новый код. Прежний, выданный на другом телефоне, больше не работает.</div>':''}<button class="btn" data-dk="send" style="margin-top:12px">📤 Поделиться</button><button class="btn sec" data-dk="copy" style="margin-top:10px">Скопировать ссылку</button><div class="mut xs" style="margin-top:10px">Работает до ${careDay(ds(new Date(x.invite||Date.now()+6048e5)))}. По ссылке войдёт любой, у кого она есть, но всего в вызове не больше ${DU_MAXP} человек. Отозвать можно в самом вызове.</div>
 <button class="btn sec" data-dk="ok" style="margin-top:12px">Готово</button>`,el=>{el.addEventListener('click',e=>{const k=(e.target.closest('[data-dk]')||{dataset:{}}).dataset.dk;if(k==='send')duShare(x,c);else if(k==='copy')duCopy(duUrl(c),'Ссылка скопирована');else if(k==='ok')duView(id)})})}

/* один вызов: числа всех, действия */
function duCells(b,p){const D=duNums(b,p),L=duDays(b),mx=Math.max(1,...L.map(d=>+D[d]||0)),M=DU_M[b.metric],txt=(d,v)=>d>today()?'':v==null?'–':b.metric==='mv'?v?'✓':'0':b.metric==='st'?num(+(v/1000).toFixed(1)):String(v),
 say=L.filter(d=>d<=today()).map(d=>DAYN[dow(d)]+': '+(D[d]==null?'нет данных':b.metric==='mv'?D[d]?'есть движение':'нет движения':duSay(b,D[d]))).join(', ');
 return`<div class="duD" role="img" aria-label="${esc(say||'Ещё не началось')}">${L.map(d=>`<span${d===today()?' class="td"':''}><i style="height:${D[d]>0?Math.max(6,Math.round(30*D[d]/mx)):2}px;background:${D[d]>0?M.c:'var(--line)'}"></i><b>${txt(d,D[d])}</b><em>${DAYN[dow(d)]}</em></span>`).join('')}</div>`}
/* итог недели: числа и ни слова о проигрыше. Своё сравнение только с собой и только когда стало больше */
function duFinal(b){const me=duScore(b,duNums(b,duMe(b))),oth=b.people.filter(p=>p.id!==b.me),has=oth.filter(duHas).map(p=>({n:p.name,v:duScore(b,p.days)})),mine='Твой итог: '+duSay(b,me)+'.',L=[];
 if(duSoft())L.push(mine);else if(!oth.length)L.push(mine);else if(!has.length)L.push('От друзей чисел нет, поэтому сравнивать не с чем. '+mine);
 else{const top=Math.max(me,...has.map(x=>x.v)),T=has.filter(x=>x.v===top),n=T.map(x=>duNm(x.n)).join(', ');
  if(!top)L.push('Неделя у всех вышла спокойной. Такие тоже нужны.');else if(me===top&&!T.length)L.push('Больше всех у тебя: '+duSay(b,me)+'.');else if(me===top)L.push('Ничья: ты и '+n+', '+duSay(b,top)+'.');else L.push((T.length>1?'Поровну у ':'')+(T.length>1?n+': ':n+': ')+duSay(b,top)+'. '+mine)}
 const prev={},W=duDays(b).map(d=>dShift(d,-b.days));W.forEach(d=>{prev[d]=duDay(b.metric,d)||0});const was=duScore(b,prev,W);if(me>was&&was>0)L.push(`Это больше, чем у тебя было неделей раньше (${duNum(was)}).`);
 if(today()<=dShift(duEnd(b),1))L.push('Числа за последний день могут уточниться до завтра.');return L.join(' ')}
function duView(id,keep){const s=duS(),b=s&&s.L.find(x=>x.id===id);if(!b)return duMenu(keep);const M=DU_M[b.metric],over=duOver(b),wait=today()<b.start,me=duMe(b),oth=b.people.filter(p=>p.id!==b.me),soft=duSoft(),pend=Object.keys(duPend(b)).length;
 if(over&&!s.seen[id]){s.seen[id]=1;duKeep();duDraw()}
 const P=p=>{const own=p.id===b.me,D=duNums(b,p),no=!Object.keys(D).length;return`<div class="duP"><div class="row"><b class="sp" data-own>${own?'Ты':esc(p.name)}${own&&p.name?` <span class="mut xs" style="font-weight:400">друзьям видно «${esc(p.name)}»</span>`:''}</b>${wait?'':`<b class="duN">${no&&!own?'<span class="mut sm">пока без данных</span>':duSay(b,duScore(b,D))}</b>`}${b.mine&&!own&&!over?`<button class="ib" data-du="kick" data-id="${b.id}" data-p="${p.id}" aria-label="Убрать из вызова: ${esc(p.name)}">✕</button>`:''}</div>${wait?'':duCells(b,p)}</div>`};
 sheet(`<div id="duV" data-id="${b.id}"></div><h2>${M.ic} ${M.n}</h2><div class="mut sm">${careDay(b.start)} – ${careDay(duEnd(b))}, ${duWhen(b)}. ${over?'':'В счёт идёт: '+M.d+'.'}</div>
 ${over?`<div class="tip" id="duFin" style="margin-top:10px">${duFinal(b)}</div>`:''}${over?'':duSoftTip()}
 ${P(me)}${oth.map(P).join('')}${b.metric==='st'&&!wait?'<div class="mut xs">По дням: тысячи шагов.</div>':''}${!oth.length&&!over?`<div class="mut sm" style="margin-top:8px">${b.mine&&b.invite?'Друг появится здесь, когда примет вызов.':'Кроме тебя, в вызове никого.'}</div>`:''}
 <div class="row" style="margin-top:8px"><span class="mut xs sp" id="duAt">${duAsOf()}${pend?s.clk?' Твои числа сервер не принял: проверь дату и часовой пояс на телефоне.':' Твои последние числа уйдут, когда обновится.':''}</span>${over&&today()>dShift(duEnd(b),2)?'':'<button class="lnk" data-du="sync" style="min-height:44px">Обновить</button>'}</div>
 ${b.mine&&!over&&b.people.length<DU_MAXP?`<button class="btn" data-du="inv" data-id="${b.id}" style="margin-top:8px">Позвать ${oth.length?'ещё':'друга'}</button>`:''}${over?'<button class="btn" data-du="new" style="margin-top:8px">Новый вызов</button>':''}
 <div class="list" style="margin-top:10px">${over?'':`<button class="srow duA" data-du="name" data-id="${b.id}"><span class="sp">Изменить имя для друзей</span><span class="mut" aria-hidden="true">›</span></button>`}${b.mine&&b.invite&&!over?`<button class="srow duA" data-du="revoke" data-id="${b.id}"><span class="sp">Отозвать приглашение<span class="mut xs" style="display:block">кто уже принял, останется</span></span><span class="mut" aria-hidden="true">›</span></button>`:''}${over||soft==='pause'||soft==='cyc'?'':`<button class="srow duA" data-du="pause"><span class="sp">Болею или нужен отдых<span class="mut xs" style="display:block">поставить паузу, друзья её не увидят</span></span><span class="mut" aria-hidden="true">›</span></button>`}<button class="srow duA" data-du="leave" data-id="${b.id}"><span class="sp">${over?'Убрать этот вызов':'Выйти из вызова'}<span class="mut xs" style="display:block">твоё имя и числа сотрутся у всех</span></span><span class="mut" aria-hidden="true">›</span></button></div>
 <button class="btn sec" data-close style="margin-top:12px">Закрыть</button>`);if(!keep)duSync()}
function duRename(id){const s=duS(),b=s&&s.L.find(x=>x.id===id);if(!b)return;sheet(`<div id="duRn"></div><h2>Имя для друзей</h2><div class="mut sm">Только для этого вызова. Имя в профиле не изменится.</div>${duNameIn(duMe(b).name)}<button class="btn" id="duOk" style="margin-top:14px">Сохранить</button><button class="btn sec" id="duNo" style="margin-top:10px">Отмена</button>`,el=>{el.querySelector('#duNo').onclick=()=>duView(id);
 el.querySelector('#duOk').onclick=async e=>{const n=duNameOk(el),t=e.currentTarget;if(!n)return;t.disabled=true;const r=await duApi('/'+id+'/name',{method:'PUT',body:{name:n}});if(!duHere('duRn'))return;t.disabled=false;if(!r.ok)return duErr(el,r.err);duS().name=n;duKeep();duView(id)}})}
const duSub=t=>`<br><span class="mut sm" style="font-weight:400">${t}</span>`;
/* вопрос, запрос, ответ. Отказался: возвращаемся в вызов */
async function duDo(id,q,yes,path,opt,done,back){if(q&&!(await ask(q,yes))){if(!document.querySelector('#sheet.on'))duView(id);return}const r=await duApi('/'+id+path,opt);if(r.gone)return;if(!r.ok)toast(r.err);else toast(done);duDraw();/* пока ждали ответ, открыли другое окно */if($('sheet').classList.contains('on'))return;if(back&&r.ok)duMenu();else duView(id)}
document.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('[data-du]');if(!t)return;e.stopPropagation();const k=t.dataset.du,id=t.dataset.id,s=duS(),b=s&&s.L.find(x=>x.id===id);
 if(k==='all')duMenu();else if(k==='open')duView(id);else if(k==='new')duNew();else if(k==='code')duCode('');else if(k==='pause')carePzSheet();else if(k==='inv')duInvite(id);else if(k==='name')duRename(id);
 else if(k==='sync'){t.disabled=true;duSync(true).then(ok=>{if(!ok&&s&&s.fail)toast(s.err||'Не получилось обновить')})}
 else if(!b)return;else if(k==='revoke')duDo(id,'Отозвать приглашение?'+duSub('Ссылка и код перестанут работать. Потом можно выдать новые.'),'Отозвать','/code',{method:'DELETE'},'Приглашение отозвано');
 else if(k==='kick'){const p=b.people.find(x=>x.id===t.dataset.p);if(p)duDo(id,'Убрать из вызова: '+duNm(p.name)+'?'+duSub('Числа этого человека сотрутся, приглашение перестанет работать.'),'Убрать','/who/'+p.id,{method:'DELETE'},'Готово')}
 else if(k==='leave')duDo(id,(duOver(b)?'Убрать этот вызов?':'Выйти из вызова?')+duSub('Твоё имя и числа сразу сотрутся с сервера. Твои тренировки и записи останутся.'),duOver(b)?'Убрать':'Выйти','',{method:'DELETE'},duOver(b)?'Вызов убран':'Ты больше не в вызове',true)});

/* ---------- принять приглашение ---------- */
/* код из ссылки, сообщения целиком или набранный руками, в том числе похожими русскими буквами. Пусто: кода нет */
const DU_RU={а:'a',в:'b',е:'e',к:'k',м:'m',н:'h',о:'0',р:'p',с:'c',т:'t',х:'x',у:'y'};
function duParse(t){t=String(t==null?'':t).slice(0,4000).toLowerCase();const fix=x=>{const c=x.replace(/[авекмнорстху]/g,q=>DU_RU[q]).replace(/[\s\-–—]/g,'').replace(/o/g,'0').replace(/[il]/g,'1');return/^[0-9a-hjkmnp-tv-z]{12}$/.test(c)?c:''};
 const u=/\/d\/?(?:#|(?<=\/))([0-9a-z-]{12,20})/.exec(t);if(u)return fix(u[1]);const m=/(?:^|[^0-9a-zа-яё])([0-9a-zа-яё]{4}-[0-9a-zа-яё]{4}-[0-9a-zа-яё]{4})(?![0-9a-zа-яё-])/.exec(t);return m?fix(m[1]):t.trim().length<=24?fix(t.trim()):''}
function duCode(v,err){sheet(`<div id="duCd"></div><h2>Принять вызов</h2><div class="mut sm">Вставь ссылку от друга или код из 12 знаков.</div><input id="duC" aria-label="Ссылка или код" placeholder="7k2m-9xqa-4hwt" value="${esc(v||'')}" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" style="margin-top:12px"><div class="duE sm" role="alert">${esc(err||'')}</div><button class="btn" id="duGo" style="margin-top:12px">Дальше</button><button class="btn sec" data-close style="margin-top:10px">Отмена</button>`,
 el=>{const i=el.querySelector('#duC'),go=()=>{const c=duParse(i.value);if(c)duLook(c);else duErr(el,'Это не похоже на код. В нём 12 букв и цифр, например 7k2m-9xqa-4hwt.')};i.oninput=()=>duErr(el,'');i.onkeydown=e=>{if(e.key==='Enter')go()};el.querySelector('#duGo').onclick=go})}
let duLn=0;
async function duLook(c){if(duGate('Чтобы принять вызов, войди в аккаунт.',()=>duLook(c)))return;const n=++duLn;sheet('<div id="duWt"></div><h2>Вызов с другом</h2><div class="mut sm" role="status">Открываю приглашение…</div><button class="btn sec" data-close style="margin-top:14px">Отмена</button>');
 const r=await duApi('/look',{method:'POST',body:{code:c}});if(n!==duLn||!duHere('duWt'))return;if(r.login)return duLogin('Вход устарел.',()=>duLook(c));if(!r.ok)return duCode(duShow(c),r.err);const x=r.b;
 if(!Object.prototype.hasOwnProperty.call(DU_M,x.metric)||!DU_D.test(x.start))return duCode(duShow(c),'Приложение не понимает этот вызов. Обнови NookFit и попробуй ещё раз.');
 if(DU_ID.test(x.id||'')){await duSync(true);if(duHere('duWt')){toast('Ты уже в этом вызове');duView(x.id)}return}
 if(x.full)return duCode(duShow(c),`Мест больше нет: в вызове до ${DU_MAXP} человек.`);duAsk(c,x)}
/* согласие: условия, что станет видно, под каким именем */
function duAsk(c,x){const M=DU_M[x.metric],end=dShift(x.start,Math.max(1,Math.min(31,Math.round(+x.days)||7))-1),k=anDiff(x.start,today())+1,n=Math.max(1,Math.min(20,Math.round(+x.n)||1));
 if(today()>end)return duCode(duShow(c),'Этот вызов уже закончился.');
 sheet(`<div id="duJn"></div><h2>${x.from?duNm(String(x.from).slice(0,DU_NAME))+' зовёт провести неделю вместе':'Тебя зовут провести неделю вместе'}</h2><div class="row" style="gap:10px;margin-top:6px"><span class="duI" style="background:${mixA(M.c,18)}" aria-hidden="true">${M.ic}</span><span class="sp"><b>${M.n}</b><span class="mut sm" style="display:block">${careDay(x.start)} – ${careDay(end)}${n>1?', в вызове уже '+n+' '+plur(n,'человек','человека','человек'):''}</span></span></div>
 <div class="mut sm" style="margin-top:6px">В счёт идёт: ${M.d}. ${DU_SEND}</div>${k>2?`<div class="tip" id="duLate" style="margin-top:10px">Идёт ${k}-й день. Тебе зачтутся вчерашний, сегодняшний и следующие дни, более ранние уже нет.</div>`:''}${duSrcTip(x.metric)}${duSoftTip()}
 ${duSees(x.metric)}${duNameIn(duNameDef())}<button class="btn" id="duYes" style="margin-top:14px">Принять вызов</button><button class="btn sec" data-close style="margin-top:10px">Не сейчас</button><div class="mut xs" style="margin-top:10px">Выйти можно в любой момент: имя и числа сотрутся.</div>`,
 el=>{el.addEventListener('input',()=>duErr(el,''));el.querySelector('#duYes').onclick=async e=>{const name=duNameOk(el),t=e.currentTarget;if(!name)return;t.disabled=true;const r=await duApi('/join',{method:'POST',body:{code:c,name}});if(!duHere('duJn')){duDraw();return}t.disabled=false;
  if(r.login)return duLogin('Вход устарел.',()=>duLook(c));if(!r.ok)return duErr(el,r.err);const s=duS();s.name=name;duKeep();duDraw();toast('Вызов принят');duSync(true);duView(r.b.id)}})}

/* ссылка открыла приложение. Первая настройка, тренировка или другое окно: ждём, пока человек закончит */
function duIn(u){if(!/^(?:nookfit:\/\/d\/|https?:\/\/[^/]+\/d\/?#)/i.test(String(u||'')))return;const c=duParse(u);if(!c)return toast('В ссылке нет кода приглашения');clearTimeout(duIn.t);let told=false;
 const go=()=>{if(S.onb===false||$('onb').classList.contains('on')||$('sheet').classList.contains('on')&&!$('sheetIn').querySelector('[id^=du]')||$('wo').classList.contains('on')){if(!told){told=true;toast('Приглашение откроется, когда закончишь здесь')}duIn.t=setTimeout(go,500);return}duLook(c)};go()}
try{const A=window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.App;if(A&&A.addListener){A.addListener('appUrlOpen',e=>{storeReady.then(()=>duIn(e&&e.url))});
 /* приложение открыли самой ссылкой. Страница внутри него перезагружается (проверка техники), а ссылка запуска остаётся: показываем её один раз */
 if(A.getLaunchUrl)storeReady.then(()=>A.getLaunchUrl()).then(r=>{const u=r&&r.url;if(!u||sessionStorage.getItem('nf-duel-url')===u)return;sessionStorage.setItem('nf-duel-url',u);duIn(u)}).catch(()=>{})}}catch(e){}

/* ---------- вход в раздел: меню «⋯» ---------- */
{const f=window.homeMenu;window.homeMenu=function(){const r=f.apply(this,arguments);try{const at=document.querySelector('#sheetIn [data-hm=prog]')||document.querySelector('#sheetIn [data-hm=plan]'),s=duS(),n=s?s.L.filter(b=>!duOver(b)).length:0;
 if(at)at.insertAdjacentHTML('afterend',`<button class="srow" data-du="all" id="hmDu" style="width:100%;text-align:left"><span class="tpi" style="width:36px;height:36px;border-radius:12px;background:#ef6b5e;color:#fff;font-size:18px;margin-right:10px;flex:none">🤝</span><span class="sp"><b>Вызов с другом</b><div class="mut xs">${n?'идёт: '+n:'неделя вместе: тренировки, шаги или минуты'}</div></span><span class="mut">›</span></button>`)}catch(e){}return r};
 const b=$('homeMore');if(b)b.onclick=()=>homeMenu()}
try{const H=HELP.find(x=>x.k==='home');H.h.push('Вызов с другом: меню «⋯», затем «Вызов с другом». Неделю вместе считаете тренировки, минуты активности, шаги или дни подряд с движением. Друзья видят только имя, которое ты выберешь, и одно число за день; прошлый день можно исправить в течение суток.');H.a.push(['Вызов с другом',()=>{show('home');duMenu()}])}catch(e){}
