'use strict';
/* ===== 6.33: встроенный ИИ =====
   Экран «Спросить ИИ». Отвечает открытая модель на нашем же сервере (server/src/aichat.js, Cloudflare Workers AI), сводку данных собирает сервер по галочкам «Доступ ИИ».
   Комплекс и замена упражнения приходят предложением: меняется что-то, только когда человек нажал кнопку.
   История и согласие лежат в localStorage этого телефона: в S, а значит, и в аккаунт они не попадают. */
/* CH_V: версия согласия. 6.34: ИИ может сам дочитать подробности открытых разделов и предлагать изменения, поэтому спрашиваем заново. 6.35: «Близость» можно открыть отдельной галочкой */
const CH_V=3,CH_KEY='nf-aichat',CH_KEEP=40,CH_Q=600;WIPE_LS.push(CH_KEY);
/* on: null — ещё не спрашивали, false — сервер ответил, что ИИ выключен; run: идущий запрос */
const CH={own:null,ok:0,log:[],on:null,left:null,max:null,reset:0,run:null,err:null,draft:''};
const chOwn=()=>!syncOn()?'':((S.sync.user&&S.sync.user.email)||'main').toLowerCase();
/* переписка принадлежит аккаунту: под другим входом её не видно, новая запись её заменит */
function chLoad(){const own=chOwn();/* ответ ещё идёт или предложение записывается: их итог придёт в эту же переписку */if(CH.own===own&&(CH.run||CH.log.some(m=>m.p&&m.p.busy)))return;if(CH.run)chStop();let d=null;try{d=JSON.parse(localStorage.getItem(CH_KEY)||'null')}catch(e){}
 if(!d||d.own!==own||!own)d={};if(CH.own!==own){CH.on=CH.left=CH.max=CH.err=null;CH.draft=''}CH.own=own;CH.ok=d.v===CH_V?+d.ok||0:0;
 CH.log=(Array.isArray(d.log)?d.log:[]).filter(m=>m&&(m.r==='u'||m.r==='a')&&typeof m.t==='string').slice(-CH_KEEP).map(m=>({r:m.r,t:m.t.slice(0,6000),cut:m.cut?1:0,hard:m.hard?1:0,in:m.in?1:0,no:typeof m.no==='string'?m.no.slice(0,300):'',p:chProp(m.p)}))}
function chSave(){if(!CH.own||CH.own!==chOwn())return;try{localStorage.setItem(CH_KEY,JSON.stringify({own:CH.own,v:CH_V,ok:CH.ok,log:CH.log.slice(-CH_KEEP)}))}catch(e){}}

/* ---------- текст модели: сначала esc, потом только жирный и списки ---------- */
const chIn=s=>esc(s).replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>').replace(/\*\*/g,'');
function chMd(t){let o='',L='',m;const end=()=>{if(L)o+='</'+L+'>';L=''};
 String(t||'').split('\n').forEach(l=>{const s=l.trim();if(!s)return;const li=(m=/^[-*•]\s+(.+)/.exec(s))?['ul',m[1]]:(m=/^(\d{1,2})[.)]\s+(.+)/.exec(s))?['ol',m[2],+m[1]]:null;
  if(li){if(L!==li[0]){end();/* между пунктами бывают вложенные списки: номер продолжаем, а не начинаем с 1 */o+='<'+li[0]+(li[2]>1?` start="${li[2]}"`:'')+'>';L=li[0]}o+='<li>'+chIn(li[1])+'</li>'}else{end();o+='<p>'+chIn(s.replace(/^#{1,6}\s+/,''))+'</p>'}});end();return o}

/* ---------- готовые вопросы: четыре–шесть, по тому, что сегодня с человеком ---------- */
function chAsks(){const L=[],add=(i,t,k)=>L.push([i,t,k||'']),td=today(),done=woOn(td).length>0,soft=typeof cycMode==='function'&&cycMode(),pause=typeof carePause==='function'&&carePause(),eat=typeof sectOn!=='function'||sectOn('eat');
 if(pause)add('🌿','Как вернуться к тренировкам после паузы?');else if(soft)add('🌿','Какая нагрузка мне сейчас подходит?');else add('🏋',done?'Как лучше восстановиться после тренировки?':'Что сегодня тренировать?');
 if(eat){let low=false;try{const s=foodSum(),g=foodGoals();low=s.p<g.p*.8}catch(e){}add('🥗',low?'Чем добрать белок?':'Что съесть на ужин?')}
 try{const n=nightDay(td)||nightDay(dAgo(1));if(n&&n.min<SLEEP_LOW)add('🌙','Как лучше высыпаться?')}catch(e){}
 if(!pause&&!chRest()){add('📋','Собрать комплекс','cx');if(S.cx.some(c=>(c.items||[]).length))add('🔁','Заменить упражнение','swap');add('🗓','План на неделю','week')}
 add('📊','Разбери мою неделю');if(L.length<4)add('😴','Сколько отдыхать между тренировками?');return L.slice(0,7)}

/* ---------- экран ---------- */
function openChat(){if(!$('aich')){const d=document.createElement('div');d.className='full';d.id='aich';document.body.appendChild(d);d.addEventListener('click',chClick);
  d.addEventListener('input',e=>{if(e.target.id==='chQ'){CH.draft=e.target.value;chGrow()}})}
 chLoad();openFull('aich');chDraw();chState()}
async function chState(){if(!syncOn())return;const own=CH.own;let r;try{r=await api('/api/chat',{ms:15000})}catch(e){return}if(own!==CH.own)return;
 if(r.status===200&&r.body&&r.body.on){CH.on=true;CH.left=+r.body.left||0;CH.max=+r.body.max||0;CH.reset=+r.body.reset||0}else if(r.status===200||r.status===404)CH.on=false;else return;
 if(!CH.run)chDraw()}
/* «Близость» открыта встроенному ИИ: галочка, сам раздел и возраст, как на сервере (lifeOpen). in у сообщения: оно было при открытом разделе, после закрытия ИИ его не увидит */
const chKid=()=>+S.profile.age>0&&+S.profile.age<18,chNear=()=>shR('intimN')&&!!(S.settings.mods&&S.settings.mods.intim)&&!chKid();
const chDot=(ok,t)=>`<div class="chd"><span aria-hidden="true">${ok?'✓':'✕'}</span><span>${t}</span></div>`;
/* что попадёт в сводку при нынешних галочках: тот же список разделов, что digest() на сервере */
function chSees(){const nm=k=>/* ограничения уходят только с «Травмами и болезнями» */k==='inv'?'Инвентарь':SHARE[k]?SHARE[k][0]:shX(k)?shX(k)[1]:k,K=['profile','meas','plan','ex','hist','food','steps','sleep','hr','spo2','inv','med','habits'].concat(['mood','cycle','intimN'].filter(shVis)),y=K.filter(shR).map(nm).concat(SET_W.some(q=>shR(q[0]))?['Настройки приложения']:[]),n=K.filter(k=>!shR(k)).map(nm),low=L=>esc(L.join(', ').toLowerCase());
 return(y.length?chDot(1,'<b>Уходит кратко:</b> '+low(y)):'')+(n.length?chDot(0,'<b>Закрыто для ИИ:</b> '+low(n)):'')+(n.length?'<p class="mut xs">Из закрытого ИИ получает только запрет без причины, например «не предлагать дефицит калорий».</p>':'')+chDot(0,'<b>Фото еды:</b> на снимки из «По фото» согласие отдельное, в чат они не попадают')+chDot(0,'<b>Не уходит никогда:</b> имя, почта, фото прогресса, заметки самочувствия и «Близости»')+(chNear()?'':chDot(0,chKid()?'<b>«Близость»</b> до 18 лет для ИИ закрыта':'<b>«Близость»</b> уходит, только если включить для неё отдельную галочку'))}
const CH_ABOUT='<p>Отвечает программа, а не врач и не тренер. <b>Она ошибается</b>: важное проверяй, при боли и плохом самочувствии иди к врачу.</p><p>Вопрос, последние сообщения и краткая сводка твоих данных уходят на сервер NookFit и в Cloudflare Workers AI, где работает открытая модель. Cloudflare не обучает на них модели и не хранит их после ответа. Мы их тоже не храним. Если для ответа сводки мало, ИИ сам дочитает подробности, но только из открытых ему разделов.</p>';
function chAgree(){return`<div class="card chc"><h2>Прежде чем спросить</h2>${CH_ABOUT}${chSees()}<p class="mut sm">История чата лежит только на этом телефоне. Сам ИИ ничего не меняет: он предлагает, а записывается только то, на что ты согласишься.</p><button class="btn" data-ch="ok">Понятно, начать</button><button class="btn sec" data-ch="share" style="margin-top:8px">Выбрать, что видно ИИ</button></div>`}
const chOwnBtn='<button class="btn sec" data-ch="own" style="margin-top:10px">Спросить своего ИИ</button>';
function chCard(m,i){const p=m.p;if(!p)return'';if(p.k==='act')return aaCard(m,i);
 if(p.k==='cx'){const L=p.items.filter(x=>chOkEx(x.ex));return`<div class="card chc"><div class="mut xs">Предложение: новый комплекс</div><b class="cht">${esc(p.name)}</b><ol>${L.map(x=>`<li>${esc(EX(x.ex).n)} <span class="mut">${itemLine(chItem(x))}</span></li>`).join('')}</ol>${p.drop?`<div class="mut xs">Убрано неподходящих: ${num(p.drop)}</div>`:''}${p.st==='y'?'<div class="chd"><span>✓</span><span>Добавлено в «Комплексы»</span></div>'+(S.cx.some(c=>c.id===p.id)?`<button class="btn sec" data-ch="cx" data-i="${i}">Открыть комплекс</button>`:''):p.st==='n'?'<div class="mut sm">Не добавлено</div>':p.st==='r'?'<div class="mut sm">Прежний вариант</div>':`<div class="mut xs">Вес подставлен по твоей истории. В расписание комплекс сам не встанет.</div><div class="grid2" style="margin-top:10px"><button class="btn sec" data-ch="fix" data-i="${i}">Поправить</button><button class="btn sec" data-ch="no" data-i="${i}">Не надо</button></div><button class="btn" data-ch="yes" data-i="${i}" style="margin-top:8px">Добавить</button>`}</div>`}
 const c=S.cx.find(x=>x.id===p.cx),old=c&&c.items.find(x=>x.ex===p.from);
 return`<div class="card chc"><div class="mut xs">Предложение: замена${c?' в «'+esc(c.name)+'»':''}</div><div class="chd"><span class="mut">Было</span><span>${esc(EX(p.from).n)}${old?` <span class="mut">${itemLine(old)}</span>`:''}</span></div><div class="chd"><span class="mut">Станет</span><b>${esc(EX(p.ex).n)}${old?` <span class="mut">${itemLine(chSwapItem(old,p.ex))}</span>`:''}</b></div>${p.st==='y'?'<div class="chd"><span>✓</span><span>Заменено</span></div>':p.st==='n'?'<div class="mut sm">Оставлено как было</div>':old?`<div class="grid2" style="margin-top:10px"><button class="btn sec" data-ch="no" data-i="${i}">Не надо</button><button class="btn" data-ch="yes" data-i="${i}">Заменить</button></div>`:'<div class="mut sm">Этого упражнения в комплексе уже нет</div>'}</div>`}
const chNow=r=>(r.t?chMd(r.t):'')+(r.step||!r.t?`<span class="mut">${esc(r.step||'Думаю')}…</span>`:'');
const chMsg=(m,i)=>m.r==='u'?`<div class="chu">${esc(m.t)}</div>`:`<div class="cha">${m.t?chMd(m.t):''}${m.cut?'<p class="mut xs">Ответ оборван</p>':''}${m.no?`<div class="tip">${esc(m.no)}</div>`:''}${chCard(m,i)}</div>`;
function chDraw(){const E=$('aich');if(!E||!E.classList.contains('on'))return;if(CH.own!==chOwn())chLoad();const on=syncOn(),need=on&&!CH.ok,open=on&&CH.ok&&CH.on!==false,foc=document.activeElement&&document.activeElement.id==='chQ',last=CH.log[CH.log.length-1];let b='';
 if(!on)b=`<div class="card chc"><h2>Нужен вход</h2><p>Встроенный ИИ отвечает по данным твоего аккаунта, поэтому сначала войди через Google.</p><button class="btn" data-ch="login">Войти</button></div>`;
 else if(CH.on===false)b=`<div class="card chc"><h2>Встроенный ИИ выключен</h2><p>Сервер сейчас на вопросы не отвечает. Можно спросить своего ИИ.</p>${chOwnBtn}</div>`+CH.log.map(chMsg).join('');
 else if(need)b=chAgree();
 else{b=(CH.log.length?CH.log.map(chMsg).join(''):`<div class="mut chh">Спроси про тренировки, питание или восстановление. Ещё могу собрать комплекс или план на неделю, поправить их, записать еду, замеры и покупки: сначала покажу, добавлю только с твоего согласия.</div>`)+(CH.run?`<div class="cha" id="chNow">${chNow(CH.run)}</div>`:'')
  +(CH.err?`<div class="card chc" role="alert"><p>${esc(CH.err.t)}</p>${CH.err.q?'<button class="btn sec" data-ch="again">Повторить</button>':''}${CH.err.own?chOwnBtn:''}</div>`:'');
  if(!CH.run)b+=`<div class="chq${CH.log.length?' chqr':''}">${chAsks().map((a,i)=>`<button class="chip" data-chq="${i}">${a[0]} ${a[1]}</button>`).join('')}</div>`}
 E.innerHTML=`<div class="topbar"><button class="ib" id="chBack" aria-label="Назад">←</button><h2 style="text-align:center">Спросить ИИ</h2>${on&&(CH.ok||CH.log.length)?'<button class="ib" data-ch="info" aria-label="О встроенном ИИ и данных">ⓘ</button>':'<span style="width:44px"></span>'}</div>
 <div id="chL" role="log" aria-label="Переписка с ИИ" aria-busy="${!!CH.run}">${b}</div>
 ${open?`<div class="chf"><div class="chr"><textarea id="chQ" rows="1" maxlength="${CH_Q}" placeholder="Твой вопрос" aria-label="Твой вопрос"></textarea>${CH.run?'<button class="chs" data-ch="stop" aria-label="Остановить ответ">■</button>':'<button class="chs" data-ch="send" aria-label="Отправить вопрос">↑</button>'}</div><div class="mut xs" id="chN">${chLeft()}</div></div>`:''}`;
 const q=$('chQ');if(q){q.value=CH.draft;chGrow();if(foc)q.focus()}const l=$('chL');l.scrollTop=CH.log.length||CH.run||CH.err?l.scrollHeight:0;
 /* длинный готовый ответ читают сначала */if(!CH.run&&last&&last.r==='a'&&!CH.err){const a=[...l.querySelectorAll('.cha')].pop();if(a&&a.offsetHeight>l.clientHeight*.7)l.scrollTop=a.offsetTop-l.offsetTop-8}}
const chLeft=()=>(CH.left==null?'':`Осталось ${num(CH.left)}${CH.max?' из '+num(CH.max):''} ${plur(CH.max||CH.left,'вопроса','вопросов','вопросов')} на сегодня. `)+(CH.left===0&&CH.reset>Date.now()?'Новые появятся в '+hm(CH.reset)+'. ':'')+'ИИ ошибается, важное проверяй.';
function chGrow(){const q=$('chQ');if(!q)return;q.style.height='auto';q.style.height=Math.min(132,q.scrollHeight+2)+'px'}

/* ---------- вопрос ---------- */
const chWait=(p,ms)=>Promise.race([p,new Promise(r=>setTimeout(r,ms))]);
function chStop(){const r=CH.run;if(!r)return;r.stop=1;r.C.abort()}
/* body: kind и его поля; q: что показать как сообщение человека */
async function chSend(q,body,more){if(CH.run)return;q=String(q||'').trim().slice(0,CH_Q);if(!q)return;const b=Object.assign({kind:'ask',q},body);
 if(navigator.onLine===false){CH.draft=CH.draft||(b.kind==='ask'?q:'');CH.err={t:'Нет интернета. ИИ отвечает только со связью, вопрос не отправлен.'};chDraw();return}
 const run=CH.run={C:new AbortController(),t:'',stop:0},own=CH.own,In=chNear()?1:0,prev=CH.log.filter(m=>m.t&&(In||!m.in)).slice(-6).map(m=>Object.assign({r:m.r,t:m.t.slice(0,900)},m.in?{in:1}:null,aaPast(m)));if(b.kind==='ask'){b.acts=1;if(!b.ids&&!chRest()&&aaTopic(q))b.ids=chPool()}
 CH.err=null;CH.draft='';CH.log.push({r:'u',t:q,in:In});chSave();chDraw();
 const fail=(t,ownAi,again)=>{CH.err={t,own:!!ownAi,q:again?{q,body,more}:null}};let ans=null,dead=setTimeout(()=>run.C.abort(),90000);
 try{/* сводку сервер собирает из облака: сначала отдаём ему свежие записи */if(S.dirty)try{await Promise.race([chWait(push(),8000),new Promise(r=>run.C.signal.addEventListener('abort',r))])}catch(e){}
  /* пока ждали, вошли под другим аккаунтом: чужим ключом этот вопрос не отправляем */if(own!==chOwn())return;
  if(run.stop)throw new DOMException('stop','AbortError');
  const r=await srvFetch(apiUrl('/api/chat'),{method:'POST',signal:run.C.signal,headers:{Authorization:'Bearer '+S.sync.token,'Content-Type':'application/json'},body:JSON.stringify(Object.assign(b,{ok:1,cv:CH_V,log:prev}))});
  if(!/event-stream/.test(r.headers.get('Content-Type')||'')){const j=await r.json().catch(()=>null)||{};if(own!==CH.own)return;if(j.left!=null)CH.left=+j.left||0;if(j.reset)CH.reset=+j.reset||0;
   if(r.status===200&&j.hard)ans={r:'a',t:String(j.hard),hard:1};
   else if(r.status===200){const p=chProp(more?more(j):null);if(p)ans={r:'a',t:p.why||'Вот что получилось.',p};else fail('Предложение не подошло к твоему инвентарю или ограничениям. Попробуй ещё раз.',0,1)}
   else if(r.status===401)fail('Сервер не узнал вход. Войди в аккаунт заново.');else if(r.status===404||j.error==='off'){fail('Встроенный ИИ сейчас выключен.',1)}
   else fail(String(j.message||'Сервер ответил ошибкой '+r.status+'.').slice(0,300)+(r.status===429&&+j.reset>Date.now()?' Счёт обновится в '+hm(+j.reset)+'.':''),r.status===429||r.status===503,r.status!==429)}
  else{const D=new TextDecoder(),rd=r.body.getReader();let buf='',end=null,tick=0;
   for(;;){const{done,value}=await rd.read();if(done)break;clearTimeout(dead);dead=setTimeout(()=>run.C.abort(),45000);buf+=D.decode(value,{stream:true});const L=buf.split('\n');buf=L.pop();
    for(const l of L){if(!l.startsWith('data:'))continue;let j;try{j=JSON.parse(l.slice(5))}catch(e){continue}if(typeof j.t==='string'){run.step='';run.t=(run.t+j.t).slice(0,6000)}else if(typeof j.step==='string')run.step=j.step.slice(0,60);else if(Array.isArray(j.acts))run.acts=j.acts;else if(typeof j.no==='string')run.no=j.no.slice(0,300);else if(j.end||j.err)end=j}
    if(!tick)tick=setTimeout(()=>{tick=0;chLive(run)},60)}
   clearTimeout(tick);if(own!==CH.own)return;if(end&&end.left!=null)CH.left=+end.left||0;
   const p=run.acts&&chProp({k:'act',acts:run.acts,fresh:1,q});if(run.acts&&!p)run.no=AA_BAD;/* отказ хранится отдельно от ответа: модели в следующем вопросе он не уходит */if(run.t||p||run.no)ans={r:'a',t:run.t||(p?'Вот что предлагаю.':''),no:run.no||'',cut:!end||end.err||end.cut?1:0,hard:end&&end.hard?1:0,p};else fail(String((end&&end.message)||'ИИ не ответил. Попробуй ещё раз.').slice(0,300),1,1)}
 }catch(e){if(own!==CH.own)return;if(run.t)ans={r:'a',t:run.t,cut:1};else if(run.stop){/* остановлено до ответа */CH.log.pop();if(b.kind==='ask')CH.draft=q}else fail(run.C.signal.aborted?'ИИ слишком долго молчит. Попробуй позже.':'Нет связи с сервером. Проверь интернет и повтори.',0,1);if(run.stop)chState()}
 finally{clearTimeout(dead);if(CH.run===run){CH.run=null;if(own===CH.own){if(ans){if(ans.p&&ans.p.k!=='swap')aaStale();ans.in=In;CH.log.push(ans)}chSave()}chDraw()}}}
/* пока идёт поток, меняем только сам ответ; список едет вниз, если человек не отлистал его вверх */
function chLive(run){const n=$('chNow'),l=$('chL');if(!n||CH.run!==run||!(run.t||run.step))return;const low=l.scrollHeight-l.scrollTop-l.clientHeight<80;n.innerHTML=chNow(run);if(low)l.scrollTop=l.scrollHeight}

/* ---------- комплекс и замена ---------- */
/* предложение из ответа сервера или из истории: только известные поля, числа в границах */
function chProp(p){if(!p||typeof p!=='object')return null;if(p.k==='act')return aaProp(p,p.fresh,p.q);const n=(v,a,b,d)=>{v=Math.round(+v);return v>=a&&v<=b?v:d},s=(v,m)=>typeof v==='string'?v.slice(0,m):'',st=p.st==='y'||p.st==='n'||p.st==='r'?p.st:'';
 if(p.k==='cx'){const had=new Set(),A=Array.isArray(p.items)?p.items:[],items=A.filter(x=>x&&chOkEx(x.ex)&&!had.has(x.ex)&&had.add(x.ex)).slice(0,10).map(x=>({ex:x.ex,sets:n(x.sets,1,10,3),reps:n(x.reps,1,600,12),rest:n(x.rest,0,600,60)}));if(items.length<(st?1:2))return null;
  return{k:'cx',name:s(p.name,40)||'Комплекс от ИИ',why:s(p.why,300),items,drop:n(p.drop,0,99,0)+(st?0:A.length-items.length),st,id:s(p.id,20)}}
 if(p.k==='swap'&&typeof p.cx==='string'&&typeof p.from==='string'&&chOkEx(p.ex))return{k:'swap',cx:p.cx,from:p.from,ex:p.ex,why:s(p.why,300),st};return null}
/* упражнение есть в библиотеке и не отмечено ⚠ при ограничениях человека: сервер про них может не знать, если раздел закрыт от ИИ */
function chOkEx(id){if(typeof id!=='string')return false;const E=allEx().find(e=>e.id===id);return!!E&&!invLimit(E).length}
function chItem(x){const it=newItem(x.ex),k=kindOf(EX(x.ex));it.reps=x.reps;if(k!=='cardio'){it.sets=x.sets;it.rest=x.rest}return it}
function chSwapItem(old,id){const it=newItem(id);if(kindOf(EX(id))===kindOf(EX(old.ex))){it.sets=old.sets;it.reps=old.reps;it.rest=old.rest}if(old.ss)it.ss=old.ss;return it}
const chLv=()=>Math.min(+S.profile.lv||1,planSoft()?2:3);
/* из чего выбирать: то же, из чего собирает план сам мастер (инвентарь, уровень, ограничения), по четыре на мышцу и немного кардио */
function chPool(){const lv=chLv(),L=Object.keys(MUS).flatMap(m=>planCands(m,lv,1).slice(0,4)),c=allEx().filter(e=>e.t==='cardio'&&eqOk(e)&&!invLimit(e).length&&(e.lv||1)<=lv).slice(0,3);return[...new Set(L.concat(c).map(e=>e.id))].slice(0,60)}
/* первые шесть недель после родов комплексы не собираем: силовые только после разрешения врача */
const chRest=()=>{const m=typeof cycMode==='function'&&cycMode();return!!m&&m.k==='post'&&m.w<6},CH_REST='Первые шесть недель после родов лучше прогулки, дыхание и тазовое дно. Силовые начинают после разрешения врача';
function chMake(q){if(chRest()){toast(CH_REST);return}const ids=chPool();if(ids.length<2){toast('Под твой инвентарь и ограничения упражнений не нашлось');return}chSend(q||'Собери мне комплекс',{kind:'cx',ids},j=>j.cx&&Object.assign({k:'cx'},j.cx))}
function chSwap(cid,ex){const c=S.cx.find(x=>x.id===cid),E=EX(ex);if(!c)return;const k=kindOf(E),busy=c.items.map(i=>i.ex),lv=Math.max(chLv(),Math.min(E.lv||1,planSoft()?2:3)),fit=e=>(kindOf(e)==='cardio')===(k==='cardio')&&!busy.includes(e.id)&&(k==='cardio'?eqOk(e)&&!invLimit(e).length:planOk(e,lv)),A=allEx().filter(fit),m=(E.m||[])[0];
 /* сначала та же мышца и тот же счёт (повторы или секунды), потом та же мышца, потом похожее движение */const rk=e=>e.m[0]!==m?e.p===E.p?2:9:kindOf(e)===k?0:1,ids=A.filter(e=>rk(e)<9).sort((a,b)=>rk(a)-rk(b)||planScore(b,1)-planScore(a,1)).map(e=>e.id).slice(0,24);if(!ids.length){toast('Похожих упражнений под твой инвентарь и ограничения нет');return}
 chSend('Чем заменить «'+E.n+'»?',{kind:'swap',ex,ids,q:''},j=>j.swap&&Object.assign({k:'swap',cx:cid},j.swap))}
function chSwapPick(){const td=S.week[dow()],L=S.cx.filter(c=>(c.items||[]).length).sort((a,b)=>(b.id===td)-(a.id===td));
 sheet(`<h2>Что заменить?</h2>${L.map(c=>`<h3 style="margin:14px 0 4px">${esc(c.name)}${c.id===td?' <span class="mut xs">сегодня</span>':''}</h3>${c.items.map(i=>`<button class="srow" data-sw="${esc(i.ex)}" data-c="${esc(c.id)}" style="width:100%;text-align:left;min-height:44px"><span class="sp">${esc(EX(i.ex).n)}</span><span class="mut">›</span></button>`).join('')}`).join('')}<button class="btn sec" data-close style="margin-top:12px">Отмена</button>`,el=>{el.onclick=e=>{const b=e.target.closest('[data-sw]');if(!b)return;closeSheet();chSwap(b.dataset.c,b.dataset.sw)}})}
/* применяем только по кнопке и по тому, что есть сейчас: комплекс могли удалить или поменять */
function chApply(i){const m=CH.log[i],p=m&&m.p;if(!p||p.st)return;if(p.k==='act')return aaApply(i);
 if(p.k==='cx'){const items=p.items.filter(x=>chOkEx(x.ex)).map(chItem);if(!items.length){toast('Этих упражнений больше нет');return}p.id=uid();S.cx.push({id:p.id,name:p.name,user:true,ai:true,items});toast('Комплекс добавлен')}
 else{const c=S.cx.find(x=>x.id===p.cx),k=c?c.items.findIndex(x=>x.ex===p.from):-1;if(k<0||!chOkEx(p.ex)||c.items.some(x=>x.ex===p.ex)){toast('Комплекс уже изменился, замену нужно спросить заново');chDraw();return}c.items[k]=chSwapItem(c.items[k],p.ex);toast('Упражнение заменено')}
 p.st='y';save();chSave();chDraw()}

/* ---------- нажатия ---------- */
function chInfo(){sheet(`<h2>О встроенном ИИ</h2><div class="chc" style="padding:0;margin:8px 0 0">${CH_ABOUT}${chSees()}</div><button class="btn sec" data-ci="share" style="margin-top:12px">Выбрать, что видно ИИ</button><button class="btn sec" data-ci="own" style="margin-top:8px">Спросить своего ИИ</button><button class="btn sec" data-ci="clear" style="margin-top:8px"${CH.log.length?'':' disabled'}>Очистить историю</button>${CH.ok?'<button class="btn sec" data-ci="off" style="margin-top:8px">Отозвать согласие</button>':''}<button class="btn" data-close style="margin-top:8px">Закрыть</button>`,el=>{el.onclick=async e=>{const b=e.target.closest('[data-ci]');if(!b)return;const k=b.dataset.ci;
  if(k==='share')chShare();else if(k==='own')chOther();
  else if(k==='clear'){if(!(await ask('Стереть всю переписку с ИИ на этом телефоне?','Стереть')))return;closeSheet();chStop();CH.log=[];CH.err=null;chSave();chDraw();toast('История стёрта')}
  else{closeSheet();chStop();CH.ok=0;CH.err=null;chSave();chDraw();toast('Согласие отозвано, данные больше не уходят')}}})}
function chShare(){closeSheet();closeFull('aich');meGrp='cloud';show('me');setTimeout(()=>{const h=[...document.querySelectorAll('#cloudBox h3')].find(x=>x.textContent==='Доступ ИИ');if(h)h.scrollIntoView({block:'start'})},80)}
/* прежний способ: Claude, ChatGPT и другие приложения с готовыми просьбами */
function chOther(){sheet(`<h2>Свой ИИ</h2><div class="mut sm">Просьба откроется в твоём приложении. Чтобы оно видело записи, подключи его в «Облако и ИИ».</div>${chAsks0()}<button class="btn sec" data-close style="margin-top:14px">Закрыть</button>`)}
function chClick(e){let b;if(e.target.closest('#chBack')){closeFull('aich');return}
 if((b=e.target.closest('[data-chq]'))){const a=chAsks()[+b.dataset.chq];if(!a)return;if(a[2]==='cx')chMake();else if(a[2]==='swap')chSwapPick();else if(a[2]==='week')aaWish('week');else chSend(a[1]);return}
 if(!(b=e.target.closest('[data-ch]')))return;const k=b.dataset.ch,i=+b.dataset.i;
 if(k==='ok'){CH.ok=Date.now();chSave();chDraw()}else if(k==='share')chShare();else if(k==='own')chOther();else if(k==='info')chInfo();else if(k==='stop')chStop();
 else if(k==='login'){(async()=>{if(await googleLogin()){chLoad();chDraw();chState()}})()}
 else if(k==='again'){const x=CH.err&&CH.err.q;if(!x)return;const l=CH.log[CH.log.length-1];if(l&&l.r==='u')CH.log.pop();chSend(x.q,x.body,x.more)}
 else if(k==='yes')chApply(i);else if(k==='no'){const m=CH.log[i];if(m&&m.p&&!m.p.st){m.p.st='n';chSave();chDraw()}}
 else if(k==='cx'){const m=CH.log[i];if(m&&m.p)editCx(m.p.k==='act'?m.p.made:m.p.id)}else if(k==='undo')aaUndo(i);
 else if(k==='fix'){const n=$('chQ');if(n){n.placeholder='Например: без жима';n.focus();const c=b.closest('.chc');setTimeout(()=>{if(c&&c.isConnected)c.scrollIntoView({block:'start'})},250)}}
 else if(k==='send'){const q=CH.draft.trim();if(!q){toast('Напиши вопрос');return}/* «собери комплекс» словами — то же, что кнопка */if(aaWord(q))return;if(/^(собери|составь)[а-яё]*\s.{0,40}(комплекс|тренировк)/i.test(q)&&!/недел|план|распис|дн(я|ей|ям)|четыр|пять|\d|короч|легч|сложн|длинн|назван|замен|вместо/i.test(q)&&!aaNamed(q)&&aaWait()<0)chMake(q);else chSend(q)}}

/* стёрли телефон или удалили аккаунт: переписки не остаётся и в памяти, идущий ответ её не вернёт */
function chForget(){chStop();CH.own=null;CH.ok=0;CH.log=[];CH.err=null;CH.draft='';try{localStorage.removeItem(CH_KEY)}catch(e){}}
{const f=phoneWipe;phoneWipe=async function(){chForget();return f.apply(this,arguments)}}
{const f=accDelete;accDelete=async function(){const r=await f.apply(this,arguments);if(!syncOn())chForget();return r}}

/* ---------- вход: там же, где прежний ИИ ---------- */
const chAsks0=aiAsks;
aiAsks=function(){return CH.on===false?chAsks0():'<button class="btn" data-openchat style="margin-top:10px">✦ Спросить ИИ</button><div class="mut xs" style="margin-top:12px">Или спроси своего ИИ:</div>'+chAsks0()};
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('[data-openchat]')){closeSheet();openChat()}});
{const f=renderSum;renderSum=function(){const r=f.apply(this,arguments),b=document.querySelector('#sumPage [data-blk=ai] [data-sm="go:cloud"]');if(b&&!syncOn())b.insertAdjacentHTML('beforebegin','<button class="btn" data-openchat style="margin-top:10px">✦ Спросить ИИ</button>');return r}}
{const f=homeMenu;homeMenu=function(){const r=f.apply(this,arguments),b=document.querySelector('#sheetIn [data-hm=cloud]');if(b&&CH.on!==false)b.insertAdjacentHTML('beforebegin','<button class="srow" data-openchat style="width:100%;text-align:left"><span class="tpi" style="width:36px;height:36px;border-radius:12px;background:#5b6cf0;color:#fff;font-size:18px;margin-right:10px;flex:none">💬</span><span class="sp"><b>Спросить ИИ</b><div class="mut xs">тренировка, питание, восстановление</div></span><span class="mut">›</span></button>');return r}}
/* 6.35: окно «+», первой строкой */
{const f=qaHtml;qaHtml=function(){const h=f.apply(this,arguments);return CH.on===false?h:h.replace('</h2>','</h2><button class="srow qaai" data-openchat><span class="tpi">💬</span><span class="sp"><b>Спросить ИИ</b><div class="mut xs">совет, комплекс, план, еда</div></span><span class="mut">›</span></button>')}}
{const f=renderCloud;renderCloud=function(){const r=f.apply(this,arguments);if(syncOn()){const h=[...document.querySelectorAll('#cloudBox h3')].find(x=>x.textContent==='Доступ ИИ'),d=h&&h.nextElementSibling;if(d)d.insertAdjacentHTML('beforeend',' Колонка «Читать» действует и на встроенный ИИ («Спросить ИИ»).')}return r}}
