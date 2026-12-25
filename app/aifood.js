'use strict';
/* ===== Еда по фото через встроенный ИИ =====
   Снял → короткое ожидание → список блюд с весом → поправил → «Записать». Пока не нажато «Записать», в дневнике ничего не меняется.
   Модель (server/src/aifood.js) называет блюда и граммы, калории берём из справочника; её собственная оценка идёт в дело, только если пары нет, и так и подписана.
   Снимок уменьшаем на телефоне, вместе с ним уходят только согласия. Снимок, пока разбор не записан, и согласие лежат в localStorage этого телефона, в S их нет.
   Прежний путь (снимок ждёт своего ИИ, foodSnapSheet) остался запасным. */
const AF_KEY='nf-aifood',AF_KEEP=2*864e5,AF_SURE={3:'высокая',2:'средняя',1:'низкая, проверь'};WIPE_LS.push(AF_KEY);
/* on: null — ещё не спрашивали, false — на сервере выключено; want: чей снимок сейчас выбирают (1 — встроенного ИИ); d — день, в который пойдёт запись; res — ответ сервера, чтобы разбор пережил закрытие приложения; seen — ответ «еды нет» человек уже видел */
const FSN={own:null,ok:0,on:null,left:null,max:null,reset:0,want:0,img:'',kept:0,d:'',step:'',err:null,run:null,rows:null,many:0,mul:1,div:1,oil:0,ml:'',n:0,res:null,seen:0,bad:0};
const afDrop=()=>{FSN.img='';FSN.kept=0;FSN.rows=null;FSN.err=null;FSN.res=null;FSN.step=''};
/* просроченный снимок стираем при запуске: сам человек мог сюда больше не заглянуть */
{try{const d=JSON.parse(localStorage.getItem(AF_KEY)||'null');if(d&&d.pend&&!(Math.abs(Date.now()-d.pend.ts)<AF_KEEP)){delete d.pend;localStorage.setItem(AF_KEY,JSON.stringify(d))}}catch(e){}}
function afLoad(){const own=chOwn();if(FSN.own===own&&own)return;afStop();afDrop();FSN.on=FSN.left=FSN.max=null;FSN.own=own;FSN.ok=0;let d=null;try{d=JSON.parse(localStorage.getItem(AF_KEY)||'null')}catch(e){}
 if(!own||!d||d.own!==own)return;FSN.ok=+d.ok||0;const p=d.pend;if(p&&typeof p.img==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p.img)&&Math.abs(Date.now()-p.ts)<AF_KEEP){FSN.img=p.img;FSN.kept=+p.ts;FSN.d=/^\d{4}-\d\d-\d\d$/.test(p.d)?p.d:today();if(p.res)afRows(p.res)}}
/* keep: снимок ждёт повтора и переживёт закрытие приложения. Не поместился — остаётся в памяти, об этом скажет экран */
function afSave(keep){if(!FSN.own||FSN.own!==chOwn())return;if(keep!=null)FSN.kept=keep&&FSN.img?Date.now():0;const o={own:FSN.own,ok:FSN.ok};if(FSN.kept)o.pend={img:FSN.img,d:FSN.d,ts:FSN.kept,res:FSN.rows?FSN.res:undefined};
 try{localStorage.setItem(AF_KEY,JSON.stringify(o))}catch(e){FSN.kept=0;try{localStorage.setItem(AF_KEY,JSON.stringify({own:FSN.own,ok:FSN.ok}))}catch(x){}}}
async function afState(){if(!syncOn())return;const own=FSN.own;let r;try{r=await api('/api/chat',{ms:15000})}catch(e){return}if(own!==FSN.own)return;const f=r.body&&r.body.food;
 if(r.status===200&&r.body&&r.body.on&&f){FSN.on=true;FSN.left=+f.left||0;FSN.max=+f.max||0;FSN.reset=+r.body.reset||0}else if(r.status===200||r.status===404)FSN.on=false;else return;
 /* пока спрашивали, окно могли закрыть или сменить: чужое не трогаем */if($('sheet').classList.contains('on')&&$('afS')){if(FSN.on===false)foodSnapSheet();else if($('afS').dataset.s==='start')afStart()}}

/* ---------- окна до снимка ---------- */
const afWay=(k,i,n,s)=>`<button class="srow" data-af="${k}" style="width:100%;text-align:left;min-height:44px"><span style="width:30px;flex:none;font-size:20px" aria-hidden="true">${i}</span><span class="sp"><b>${n}</b>${s?`<div class="mut xs">${s}</div>`:''}</span><span class="mut">›</span></button>`;
/* свой ИИ стоит рядом, пока в «Облако и ИИ» с него не сняли еду по фото (aiwho.js) */
const afWays=own=>`<div class="afw">${own&&(typeof aiwOk!=='function'||aiwOk('photo'))?afWay('own','🤖','Спросить своего ИИ','Claude, ChatGPT и другие'):''}${afWay('hand','✎','Найти по названию')}${afWay('scan',BC_I,'Штрихкод на упаковке')}</div>`;
function afLogin(){sheet(`<div id="afS"></div><h2>📷 Еда по фото</h2><div class="mut">Сними тарелку, и ИИ назовёт блюда, примерный вес и калории. Для этого нужен вход в аккаунт.</div><button class="btn" data-af="login" style="margin-top:14px">Войти через Google</button><button class="btn sec" id="fsGo" style="margin-top:8px">Подключить свой ИИ</button><h3 style="margin:16px 0 0">Без входа</h3>${afWays()}<button class="btn sec" data-close style="margin-top:12px">Позже</button>`,el=>{el.onclick=afClick})}
const AF_ABOUT=()=>chDot(1,'<b>Уходит:</b> только сам снимок, уменьшенный, без места и даты съёмки. Он идёт на сервер NookFit и в Cloudflare Workers AI, где работает открытая модель')+chDot(0,'<b>Не хранится:</b> ни сервер NookFit, ни Cloudflare снимок после ответа не оставляют и модели на нём не обучают')+chDot(0,'<b>Не уходит:</b> имя, почта, дневник, вес и всё остальное')+'<p class="mut sm" style="margin-top:8px">Вес по снимку приблизительный, ошибка бывает в полтора раза. Масла и соуса внутри блюда не видно. Людей и документы лучше не снимать.</p>';
function afAgree(){sheet(`<div id="afS" data-s="agree"></div><h2>📷 Еда по фото</h2><div class="chc">${AF_ABOUT()}</div><button class="btn" data-af="ok" style="margin-top:6px">Понятно, продолжить</button>${afWays(1)}<button class="btn sec" data-close style="margin-top:12px">Не сейчас</button>`,el=>{el.onclick=afClick})}
function afInfo(){sheet(`<div id="afS"></div><h2>Как работает разбор</h2><div class="chc">${AF_ABOUT()}<p class="mut sm">Калории считаются по справочнику приложения. Если блюда там нет, показана оценка ИИ с пометкой «примерно».</p></div><button class="btn sec" data-af="off">Отозвать согласие</button><button class="btn" data-af="start" style="margin-top:8px">Назад</button>`,el=>{el.onclick=afClick})}
const afLeft=()=>FSN.left==null?'':`Осталось ${num(FSN.left)}${FSN.max?' из '+num(FSN.max):''} фото на сегодня.`;
/* ночью счёт начинается заново: вчерашний ноль без связи ничего не значит */
const afOut=()=>FSN.left===0&&!(FSN.reset&&FSN.reset<=Date.now());
function afStart(){FSN.want=1;/* «еды нет» пришло, когда экран уже закрыли: показываем один раз, второй раз снимок не держим */if(AF_TXT[FSN.step]&&!FSN.err){if(!FSN.seen){closeSheet();afOpen();FSN.seen=1;return}afDrop();afSave(0)}const out=afOut(),no=foodSnapNoCam();sheet(`<div id="afS" data-s="start"></div><h2>📷 Еда по фото</h2><div class="mut sm">ИИ назовёт блюда, примерный вес и калории. Ты проверишь и запишешь.</div>
 ${FSN.rows?'<button class="btn" data-af="open" style="margin-top:12px">Вернуться к разбору</button><button class="lnk" data-af="drop" style="min-height:44px">Убрать разбор и снимок</button>':FSN.img?`<div class="row" style="gap:12px;margin-top:12px"><img class="afth" src="${esc(FSN.img)}" alt="Снимок еды"><div class="sp"><b>${FSN.run?'Снимок разбирается':'Снимок ещё не разобран'}</b><div class="row wrapf" style="gap:8px;margin-top:6px">${FSN.run?'<button class="chip on" data-af="again">Показать</button>':out?'':'<button class="chip on" data-af="again">Разобрать</button>'}<button class="chip" data-af="drop">Убрать</button></div></div></div>`:''}
 ${out?`<div class="tip" style="margin-top:12px">Фото на сегодня закончились.${FSN.reset>Date.now()?' Новые появятся в '+hm(FSN.reset)+'.':''} Остальные способы работают.</div>`:`<div class="grid2" style="margin-top:12px"><button class="btn${FSN.rows||FSN.img?' sec':''}" id="fsCam" style="position:relative">📷 Снять${no?'<i class="pmb">🔒</i>':''}</button><button class="btn sec" id="fsGal">🖼 Из галереи</button></div>${no?'<div class="mut xs" id="fsNoCam" style="margin-top:8px">🔒 Камера: нет доступа. Нажми «Снять», чтобы разрешить, или выбери готовое фото из галереи.</div>':''}
 <div class="mut xs" style="margin-top:8px">Снимай сверху, чтобы была видна вся тарелка. Вилка рядом поможет понять размер. ${afLeft()}</div>`}
 <h3 style="margin:16px 0 0">Другие способы</h3>${afWays(1)}<button class="lnk" data-af="info" style="min-height:44px">Что происходит со снимком</button><button class="btn sec" data-close style="margin-top:4px">Закрыть</button>`,el=>{el.onclick=afClick})}
foodSnapStart=function(){afLoad();if(!syncOn()){afLogin();return}if(FSN.on===false)foodSnapSheet();else if(FSN.ok)afStart();else afAgree();afState()};
/* прежнее окно: снимок ждёт своего ИИ. Встроенный выключен — говорим об этом и там же оставляем остальные способы */
{const f=foodSnapSheet;foodSnapSheet=function(){FSN.want=0;const r=f.apply(this,arguments),h=document.querySelector('#sheetIn h2');if(FSN.on===false&&h){h.insertAdjacentHTML('afterend','<div class="tip" id="afOff" style="margin:4px 0 8px">Встроенный ИИ сейчас выключен. Снимок посчитает твой ИИ, а ещё еду можно найти по названию или штрихкоду.</div>');$('fsList').insertAdjacentHTML('afterend',(FSN.img?'<div class="afw">'+afWay('own','🖼','Отправить своему ИИ прошлый снимок','он остался неразобранным')+'</div>':'')+afWays());$('sheetIn').querySelectorAll('.afw').forEach(w=>w.onclick=e=>{if(e.target.closest('[data-af]')){e.stopPropagation();afClick(e)}})}return r}}
{const f=foodSnapAdd;foodSnapAdd=function(file){if(!FSN.want)return f.apply(this,arguments);if(file)return afTake(file)}}

/* ---------- снимок ---------- */
/* до 960 точек по длинной стороне: больше модель всё равно сожмёт. Новый холст, поэтому EXIF с местом и датой в снимок не попадает. Поворот браузер учитывает сам */
function afShrink(file){return new Promise((ok,no)=>{const img=new Image(),u=URL.createObjectURL(file),end=()=>URL.revokeObjectURL(u);img.onerror=()=>{end();no()};img.onload=()=>{try{const W=img.naturalWidth,H=img.naturalHeight;if(Math.min(W,H)<48)throw 0;const c=document.createElement('canvas'),x=c.getContext('2d');let data='';
  for(const[side,q]of[[960,.8],[960,.6],[720,.55]]){const k=Math.min(1,side/Math.max(W,H));c.width=Math.max(48,Math.round(W*k));c.height=Math.max(48,Math.round(H*k));x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);data=c.toDataURL('image/jpeg',q);if(data.length<420000)break}
  const s=document.createElement('canvas');s.width=s.height=24;const y=s.getContext('2d');y.drawImage(c,0,0,24,24);const p=y.getImageData(0,0,24,24).data;let L=0;for(let i=0;i<p.length;i+=4)L+=p[i]*.3+p[i+1]*.59+p[i+2]*.11;
  end();if(data.length<200)throw 0;ok({data,dark:L/576<16})}catch(e){end();no()}};img.src=u})}
async function afTake(file){afStop();let r;try{r=await afShrink(file)}catch(e){toast('Не получилось прочитать фото');return}
 /* пока этот снимок уменьшался, мог уйти другой: его ответ к этому не относится */afStop();afDrop();FSN.img=r.data;FSN.d=FD||today();afSave(0);closeSheet();afOpen();if(r.dark){FSN.step='dark';FSN.err={own:1,near:1};afDraw()}else afRun()}
function afOpen(){if(!$('afd')){const d=document.createElement('div');d.className='full';d.id='afd';document.body.appendChild(d);d.addEventListener('click',afClick);d.addEventListener('change',afInput);d.addEventListener('input',afInput)}openFull('afd');afDraw()}
function afStop(){const r=FSN.run;if(r){r.stop=1;FSN.run=null;r.C.abort()}}
async function afRun(){if(FSN.run||!FSN.img)return;FSN.rows=null;FSN.err=null;FSN.step='wait';
 const fail=(t,again)=>{FSN.step='fail';FSN.err={t,again};afSave(1);afDraw();afAgain()};if(!FSN.ok||!syncOn()){fail('Сначала войди в аккаунт и дай согласие на отправку снимка.');return}
 if(navigator.onLine===false){fail('Нет интернета. Разобрать снимок получится только со связью.',1);return}
 const run=FSN.run={C:new AbortController(),stop:0},own=FSN.own,dead=setTimeout(()=>run.C.abort(),80000);/* закроют приложение посреди ожидания: снимок останется */afSave(1);afDraw();
 try{const r=await fetch(apiUrl('/api/chat'),{method:'POST',signal:run.C.signal,headers:{Authorization:'Bearer '+S.sync.token,'Content-Type':'application/json'},body:JSON.stringify({kind:'food',okph:1,img:FSN.img})}),j=await r.json().catch(()=>null)||{};
  if(FSN.run!==run)return;FSN.run=null;if(own!==chOwn()){afAlien();return}if(j.left!=null)FSN.left=+j.left||0;if(+j.reset)FSN.reset=+j.reset;
  if(r.status===200&&j.food)afRes(j.food);else if(r.status===401)fail('Сервер не узнал вход. Войди в аккаунт заново.');else if(r.status===404||j.error==='off'||j.error==='empty'){FSN.on=false;fail('Встроенный ИИ сейчас выключен.')}
  else fail(String(j.message||'Сервер ответил ошибкой '+r.status+'.').slice(0,300)+(r.status===429&&FSN.reset>Date.now()?' Счёт обновится в '+hm(FSN.reset)+'.':''),r.status!==429&&r.status!==400)}
 catch(e){if(FSN.run!==run)return;FSN.run=null;if(own!==chOwn()){afAlien();return}fail(run.C.signal.aborted?'ИИ слишком долго молчит. Попробуй ещё раз.':'Нет связи с сервером. Проверь интернет и повтори.',1)}
 finally{clearTimeout(dead)}}

/* пока ждали, вошли под другим именем: ни снимка, ни ответа новый человек видеть не должен */
function afAlien(){afLoad();if($('afd')&&$('afd').classList.contains('on'))closeFull('afd')}

/* ---------- ответ модели → строки ---------- */
const afN=(v,a,b)=>{v=typeof v==='number'?v:NaN;return v>=a&&v<=b?Math.round(v*10)/10:null};
/* сервер ответ уже проверил, но телефон ему на слово не верит: числа в границах, названия строками */
function afRows(f){f=f&&typeof f==='object'?f:{};const L=(Array.isArray(f.items)?f.items:[]).slice(0,12).filter(x=>x&&typeof x==='object'&&typeof x.n==='string'&&x.n.trim()&&afN(x.g,1,3000)!=null);
 if(f.kind!=='food'||!L.length)return false;FSN.res=f;FSN.many=f.many?1:0;FSN.mul=FSN.div=1;FSN.oil=0;FSN.ml=foodMlAuto(hhmm(new Date()));FSN.rows=L.map(afRow);FSN.step='list';return true}
/* окно «По фото» открыто, пока снимок разбирался: показываем в нём новое */
function afAgain(){if(!$('sheet').classList.contains('on')||!$('afS')||$('afS').dataset.s!=='start')return false;afStart();return true}
function afRes(f){const ok=afRows(f),E=$('afd'),on=!!E&&E.classList.contains('on');if(!ok)FSN.step=f.kind==='label'||f.kind==='dark'?f.kind:'none';FSN.seen=on?1:0;afSave(ok);
 if(on){afDraw();E.scrollTop=0;return}/* экран закрыли, не дождавшись */if(!afAgain())toast('Снимок разобран, результат ждёт в «По фото»')}
/* пара в справочнике: сырое и сухое не берём, если на снимке готовое; калории на 100 г не должны расходиться с оценкой модели в разы: «Салат» бывает и 15, и 200 ккал.
   Позиции «на порцию» без веса сюда не годятся. Из первых подходящих выигрывает та, что ближе и по названию, и по калориям */
/* в названии позиции не должно быть продукта, которого модель не назвала: «Блины» это не «Блинчики с мясом», «Мясо тушёное» не «Картофель с мясом» */
function afSame(q,x){if(x.my)return true;const Q=ffTok(q),hit=t=>Q.some(z=>ffSim(z,t)>=.65);if(ffAls(x.al).some(a=>{const T=ffTok(a);return T.length&&T.every(hit)}))return true;
 const W=String(x.n).split(/\s(?:с|со|и|из)\s/i),h=ffTok(W[0]).find(t=>!FF_ADJ.test(t.w));return(!h||hit(h))&&W.slice(1).every(s=>ffTok(s).every(t=>FF_ADJ.test(t.w)||hit(t)))}
function afFind(q,it,all,base){if(!q||q.length<2)return null;const z=fnorm(q),L=ffFind(q,all,{add:foodMyAdd,typo:false,soft:false}).filter(x=>!x.auto&&x.k>=0&&(it.raw||!ffRaw(x)||/^сух(ар|оф)/i.test(x.n))&&/* простое слово («рис», «курица») годится, только если позиция так и называется */(!base||fnorm(x.n)===z||ffAls(x.al).some(a=>fnorm(a)===z))&&afSame(q,x)).slice(0,8);let b=null,w=9;
 L.forEach((x,i)=>{const d=it.k==null?0:Math.abs(Math.log((x.k+30)/(it.k+30))),v=d+i*.12;if((d<=(base?.3:.36)||/* свою позицию человек считал сам: ей верим больше, чем модели */x.my&&fnorm(x.n)===z)&&v<w){w=v;b=x}});return b}
const afUnit=R=>recUnits(R)[0];
function afRow(it){const n=it.n.trim().slice(0,60),k=afN(it.k,0,900),x={k,raw:it.raw===true},base=typeof it.base==='string'?it.base.trim().slice(0,40):'',all=refAll(),g=afN(it.g,1,3000),own=afFind(n,x,all)||afFind(base,x,all,1),r={id:++FSN.n,see:n,a:g,sure:it.sure===3||it.sure===1?it.sure:2,oil:it.oil===true};
 if(own){r.R=own;r.u=afUnit(own);return r}
 /* пары нет: числа модели, подписаны «примерно». Нет и их — человек выберет позицию сам */r.est=1;r.u=foodIsDrink(n)?'ml':'g';r.R=k==null?null:{n,k,p:afN(it.p,0,100)||0,f:afN(it.f,0,100)||0,c:afN(it.c,0,100)||0,g,kind:foodIsDrink(n)?'n':'d',tmp:1};return r}
const afVal=r=>r.R?recVals(r.R,r.u,r.a):{kcal:0,p:0,f:0,c:0},afSum=()=>FSN.rows.reduce((s,r)=>{const v=afVal(r);['kcal','p','f','c'].forEach(q=>s[q]+=v[q]);return s},{kcal:0,p:0,f:0,c:0});
const afMax=r=>r.u==='por'?30:5000;
/* порцию угадывала модель, поэтому «больше» и «меньше» не трогают граммы, вписанные руками; добавленное руками не делится */
function afScale(k,v){const was=FSN.mul/FSN.div;FSN[k]=v;const m=FSN.mul/FSN.div/was;FSN.rows.forEach(r=>{if(r.hand||(k==='mul'&&r.fix))return;r.a=Math.min(afMax(r),Math.max(.1,r.a*m))});afDraw()}

/* ---------- экран разбора ---------- */
/* один вопрос за раз и только если ответ заметно меняет итог */
function afAsk(){if(!FSN.oil&&FSN.rows.some(r=>r.oil&&r.R&&(r.R.f||0)<5)){const o=refGet('Масло подсолнечное'),m=refGet('Майонез'),b=(x,g)=>x?`<button class="chip" data-af="add" data-n="${esc(x.n)}" data-g="${g}">+ ${g===15?'ложка майонеза':'ложка масла'}, ${num(Math.round(x.k*g/100))} ккал</button>`:'';return`<div class="tip" id="afQ"><b>Было масло или заправка?</b> На снимке их не видно.<div class="row wrapf" style="gap:8px;margin-top:8px">${b(o,10)}${b(m,15)}<button class="chip" data-af="nooil">Нет</button></div></div>`}
 if(FSN.mul!==1||(FSN.rows.reduce((s,r)=>s+(r.hand||r.fix?0:afVal(r).kcal),0)*.4>=100&&FSN.rows.some(r=>!r.fix&&(r.sure===1||r.sure===2))))return`<div class="tip" id="afQ"><b>Какая порция?</b> По снимку размер тарелки виден не всегда.<div class="row wrapf" style="gap:8px;margin-top:8px">${[[.7,'Меньше'],[1,'Как посчитано'],[1.4,'Больше']].map(q=>`<button class="chip ${FSN.mul===q[0]?'on':''}" data-af="mul" data-v="${q[0]}" aria-pressed="${FSN.mul===q[0]}">${q[1]}</button>`).join('')}</div></div>`;return''}
const afBju=v=>`Б ${num(Math.round(v.p))} · Ж ${num(Math.round(v.f))} · У ${num(Math.round(v.c))}`,afTot=s=>`<b class="aft">≈ ${num(Math.round(s.kcal))} ккал</b><div class="mut sm">${afBju(s)}</div>`,afKc=r=>{const v=afVal(r);return`<b>${r.R?num(Math.round(v.kcal)):'?'} ккал</b><div class="mut xs">${afBju(v)}</div>`};
function afCard(r){const nm=r.R?r.R.n:r.see,u=r.u==='por'?'порц.':r.u==='ml'?'мл':'г';
 return`<div class="card afr" data-r="${r.id}"><div class="row"><button class="sp afn" data-af="pick" aria-label="Изменить: ${esc(nm)}"><b>${esc(nm)}</b> <span class="mut" aria-hidden="true">✎</span>${r.see&&fnorm(r.see)!==fnorm(nm)?`<div class="mut xs">на снимке: ${esc(r.see)}</div>`:''}</button><button class="ib" data-af="del" aria-label="Убрать: ${esc(nm)}">✕</button></div>
 <div class="mut xs">${r.sure?'Уверенность: '+AF_SURE[r.sure]+'. ':''}${!r.R?'<b>Калорий нет: нажми на название и выбери похожее.</b>':r.est?'<b>Калории примерно</b>, это оценка ИИ':'Калории из справочника'}</div>
 <div class="row afq"><div class="afs"><button class="btn sec" data-af="step" data-v="-1" aria-label="Меньше">−</button><input type="number" inputmode="decimal" data-ng-off="1" data-afa value="${recQ(r.u,r.a)}" aria-label="Сколько, ${u}: ${esc(nm)}"><span class="mut">${u}</span><button class="btn sec" data-af="step" data-v="1" aria-label="Больше">＋</button></div><div class="sp afk">${afKc(r)}</div></div></div>`}
const AF_TXT={none:['🍽','Еды на снимке не видно','Сними тарелку сверху и поближе. Или добавь еду другим способом.'],dark:['🌙','Снимок не разобрать','Он слишком тёмный или смазанный. Включи свет и сними ещё раз.'],label:['🏷','Похоже, это этикетка','Точнее взять калории с неё самой: отсканируй штрихкод или впиши числа с упаковки.']};
function afDraw(){const E=$('afd');if(!E||!E.classList.contains('on'))return;const st=FSN.step,im=FSN.img?`<img src="${esc(FSN.img)}" alt="Снимок еды" class="${st==='list'?'afth':'afph'}">`:'',top=E.scrollTop;let b='';
 if(st==='list'&&FSN.rows){const s=afSum(),q=afAsk();b=`<div class="row" style="gap:12px;margin-bottom:10px">${im}<div class="sp" id="afT" aria-live="polite">${afTot(s)}</div></div>
  <div class="mut xs">Вес по снимку приблизительный, ошибка бывает в полтора раза. Масла и соуса внутри блюда не видно. Проверь граммы.</div>
  ${FSN.many?`<div class="tip" id="afMany"><b>Похоже, еды тут на нескольких.</b> Убери чужое или раздели поровну.<div class="row wrapf" style="gap:8px;margin-top:8px">${[1,2,3,4].map(n=>`<button class="chip ${FSN.div===n?'on':''}" data-af="div" data-v="${n}" aria-pressed="${FSN.div===n}">${n===1?'Всё моё':'На '+n}</button>`).join('')}</div></div>`:''}${q}
  ${FSN.rows.map(afCard).join('')||'<div class="mut" style="margin:14px 0">Список пуст. Добавь еду или закрой разбор.</div>'}
  <button class="btn sec" data-af="plus" style="margin-top:10px">＋ Добавить строку</button>
  <label class="f">Приём пищи${FSN.d!==today()?', '+dshort(FSN.d):''}</label><div class="row wrapf" style="gap:6px">${FOOD_ML.map(([m,n,i])=>`<button class="chip ${m===FSN.ml?'on':''}" data-af="ml" data-v="${m}" aria-pressed="${m===FSN.ml}">${i} ${n}</button>`).join('')}</div>
  <button class="btn" data-af="save" style="margin-top:16px"${FSN.rows.length?'':' disabled'}>Записать в дневник</button>`}
 else if(st==='wait')b=`${im}<div class="emp" role="status"><b>Смотрю, что на тарелке…</b><div class="mut sm" style="margin-top:6px">Обычно это несколько секунд.</div><div class="afl" aria-hidden="true"><i></i></div></div><button class="btn sec" data-af="stop">Отменить</button>`;
 else if(AF_TXT[st]){const t=AF_TXT[st];b=`${im}<div class="emp" role="status"><span>${t[0]}</span><b>${t[1]}</b><div class="mut sm" style="margin-top:6px">${t[2]}</div></div>${st==='label'?'<button class="btn" data-af="scan">Сканировать штрихкод</button><button class="btn sec" data-af="pack" style="margin-top:8px">Вписать с упаковки</button><button class="btn sec" data-af="start" style="margin-top:8px">Другое фото</button>':`<button class="btn" data-af="start">Снять ещё раз</button>${FSN.err&&FSN.err.near?'<button class="btn sec" data-af="again" style="margin-top:8px">Всё равно разобрать</button>':''}<h3 style="margin:16px 0 0">Другие способы</h3>${afWays(1)}`}`}
 else if(FSN.err)b=`${im}<div class="emp" role="alert"><b>${esc(FSN.err.t)}</b><div class="mut sm" style="margin-top:6px">${FSN.kept?'Снимок сохранён на этом телефоне, он ждёт в «По фото».':'Снимок не пропал, пока приложение открыто.'}</div></div>${FSN.err.again?'<button class="btn" data-af="again">Повторить</button>':''}<h3 style="margin:16px 0 0">Другие способы</h3>${afWays(1)}`;
 E.innerHTML=`<div class="topbar"><button class="ib" data-af="back" aria-label="Назад">←</button><h2 style="text-align:center">${st==='list'?'Проверь и запиши':'Еда по фото'}</h2><span style="width:44px"></span></div><div class="wrap">${b}</div>`;E.scrollTop=top}

/* ---------- выбор позиции из справочника ---------- */
function afPick(id){const r=FSN.rows.find(x=>x.id===id),set=(R,own)=>{closeSheet();if(!FSN.rows||!R)return;const o=r&&FSN.rows.includes(r)?r:null,u=afUnit(R),keep=o&&o.u!=='por'&&u!=='por',n=Object.assign(o||{id:++FSN.n,see:'',hand:1},{R,u,a:keep?o.a:u==='por'?1:R.g||100,sure:0,est:0,oil:false});if(!o)FSN.rows.push(n);afDraw()};
 sheet(`<h2>${r?'Что это на самом деле?':'Добавить еду'}</h2><input id="afF" placeholder="Поиск по справочнику" value="${esc(r?r.see||'':'')}" autocomplete="off" aria-label="Поиск по справочнику"><div id="afL"></div><button class="btn sec" id="afNew" style="margin-top:12px">＋ Новая позиция в справочник</button><button class="btn sec" data-close style="margin-top:8px">Отмена</button>`,el=>{const q=el.querySelector('#afF'),all=refAll();let L=[];
  const draw=()=>{L=q.value.trim()?ffFind(q.value,all,{add:foodMyAdd}):[];if(r&&!L.length&&r.R&&q.value===r.see)L=ffFind(r.see.split(' ')[0],all,{add:foodMyAdd});const o=L.slice(0,30);el.querySelector('#afL').innerHTML=o.length?ffSoft(L)+o.map((x,i)=>`<button class="srow" data-i="${i}" style="width:100%;text-align:left;min-height:44px"><span class="sp"><b>${x.my?'★ ':''}${esc(x.n)}</b><div class="mut xs">${num(x.k)} ккал ${x.auto?'на порцию':'на 100 '+(x.kind==='n'?'мл':'г')+foodPer(x.n)}</div></span><span class="mut">›</span></button>`).join(''):q.value.trim()?'<div class="mut sm" style="margin:12px 0">Такого в справочнике нет. Попробуй короче или добавь свою позицию.</div>':''};
  draw();q.oninput=draw;el.querySelector('#afL').onclick=e=>{const b=e.target.closest('[data-i]');if(b)set(L[+b.dataset.i])};
  el.querySelector('#afNew').onclick=()=>{FR.q=q.value.trim();const nx=n=>{FR.q='';set(refGet(n))};nx.back=()=>{FR.q='';afPick(id)};refEdit(null,nx)}})}

/* ---------- запись ---------- */
/* строки уходят в дневник разом и один раз: список забираем до записи, поэтому второе нажатие писать уже нечего */
function afWrite(){const L=FSN.rows;if(!L||!L.length||FSN.step!=='list')return;/* число не принято тем же нажатием: в дневник пошло бы не то, что вписано */if(Date.now()-FSN.bad<700)return;if(L.some(r=>!r.R)){toast('У одной строки нет калорий: выбери позицию или убери её');return}
 const d=FSN.d&&FSN.d<=today()?FSN.d:today(),t=hhmm(new Date()),D=foodDay(d),ml=FSN.ml||foodMlAuto(t);FSN.rows=null;FSN.step='';
 L.forEach(r=>{const z=recFill({id:uid(),n:String(r.R.n).slice(0,60),t,ml},r.R,r.u,r.a);if(r.est)z.note='Калории примерно, по фото';D.items.push(z);try{foodFav(z)}catch(e){}});
 D.items.sort((a,b)=>(a.t||'')<(b.t||'')?-1:1);const k=Math.round(L.reduce((s,r)=>s+afVal(r).kcal,0));afDrop();afSave(0);save();FD=d;FT='today';closeFull('afd');show('eat');toast(`Записано: ${L.length} ${plur(L.length,'позиция','позиции','позиций')}, ${k} ккал`)}
/* снимок уходит к своему ИИ прежним путём. Свой экземпляр убираем, только когда тот путь его принял */
async function afOwn(){afStop();const img=FSN.img;if(!img){closeFull('afd');foodSnapSheet();return}if(foodSnaps().filter(x=>x.st==='wait').length>=4){toast('Уже 4 фото ждут расчёта. Попроси свой ИИ посчитать их.');return}
 const s=atob(img.split(',')[1]),a=new Uint8Array(s.length);for(let i=0;i<s.length;i++)a[i]=s.charCodeAt(i);const n=foodSnaps().length;FSN.want=0;FD=FSN.d||today();closeFull('afd');await foodSnapAdd(new Blob([a],{type:'image/jpeg'}));if(foodSnaps().length>n&&FSN.img===img){afDrop();afSave(0)}}

/* ---------- нажатия ---------- */
/* числа меняем на месте: перерисуй мы экран, нажатие на кнопку сразу после ввода пропало бы вместе с ней */
function afInput(e){const i=e.target.closest('[data-afa]');if(!i)return;const w=i.closest('[data-r]'),r=FSN.rows&&FSN.rows.find(x=>x.id===+w.dataset.r),v=parseFloat(String(i.value).replace(',','.'));if(!r)return;
 if(!(recQ(r.u,v)>0)||v>afMax(r)){if(e.type==='change'){FSN.bad=Date.now();toast(v>0?'Слишком много: проверь количество':'Укажи количество больше нуля');i.value=recQ(r.u,r.a)}return}
 FSN.bad=0;if(v!==recQ(r.u,r.a)){r.a=v;r.fix=1;w.querySelector('.afk').innerHTML=afKc(r);$('afT').innerHTML=afTot(afSum())}}
function afClick(e){let b;if(e.target.closest('#fsCam')){foodSnapCam();return}if(e.target.closest('#fsGal')){foodSnapIn(false).click();return}if(e.target.closest('#fsGo')){closeSheet();meGrp='cloud';show('me');return}
 if(!(b=e.target.closest('[data-af]')))return;const k=b.dataset.af,v=+b.dataset.v,w=b.closest('[data-r]'),r=w&&FSN.rows&&FSN.rows.find(x=>x.id===+w.dataset.r),/* по снимку уже есть ответ «не еда»: хранить его незачем */done=()=>{if(AF_TXT[FSN.step]){afDrop();afSave(0)}},out=()=>{closeSheet();if($('afd')&&$('afd').classList.contains('on')){done();closeFull('afd')}};
 if(k==='ok'){FSN.ok=Date.now();afSave();afStart()}else if(k==='info')afInfo();else if(k==='off'){FSN.ok=0;afStop();afDrop();afSave(0);closeSheet();toast('Согласие отозвано, снимки больше не уходят')}
 else if(k==='start'){if($('afd')&&$('afd').classList.contains('on'))closeFull('afd');if(FSN.step!=='list'&&b.closest('#afd')){afDrop();afSave(0)}afStart()}
 else if(k==='login'){(async()=>{if(await googleLogin())foodSnapStart()})()}
 else if(k==='own'){closeSheet();afOwn()}else if(k==='hand'){out();if(!FD)FD=today();foodEdit(-1)}else if(k==='scan'){out();if(!FD)FD=today();fxScan('rec')}
 else if(k==='pack'){out();if(!FD)FD=today();const nx=n=>foodEdit(-1,{n});nx.back=()=>closeSheet();FR.q='';refEdit(null,nx)}
 else if(k==='open'){closeSheet();FSN.step='list';afOpen()}else if(k==='again'&&FSN.rows){closeSheet();FSN.step='list';afOpen()}else if(k==='again'){closeSheet();FSN.step='wait';afOpen();afRun()}else if(k==='drop'){afStop();afDrop();afSave(0);afStart()}
 else if(k==='stop'){afStop();FSN.step='';closeFull('afd');afSave(1);afStart();afState()}
 else if(k==='back'){/* «Назад» ожидание не отменяет: попытка уже потрачена, ответ придёт в «По фото» */done();closeFull('afd')}
 else if(!FSN.rows)return;
 else if(k==='save')afWrite();else if(k==='plus')afPick(0);else if(k==='nooil'){FSN.oil=1;afDraw()}else if(k==='mul'||k==='div')afScale(k,v);else if(k==='ml'){FSN.ml=b.dataset.v;afDraw()}
 else if(k==='add'){const R=refGet(b.dataset.n);FSN.oil=1;if(R)FSN.rows.push({id:++FSN.n,see:'',R,u:afUnit(R),a:+b.dataset.g,sure:0});afDraw()}
 else if(!r)return;else if(k==='pick')afPick(r.id);else if(k==='del'){FSN.rows=FSN.rows.filter(x=>x!==r);afDraw()}
 else if(k==='step'){const s=r.u==='por'?.5:r.u==='ml'?50:10;r.a=Math.min(afMax(r),Math.max(s,recQ(r.u,r.a)+v*s));r.fix=1;afDraw()}}

/* стёрли телефон, вышли или удалили аккаунт: снимка и согласия не остаётся и в памяти */
function afForget(){afStop();afDrop();FSN.own=null;FSN.ok=0;FSN.on=null;try{localStorage.removeItem(AF_KEY)}catch(e){}if($('afd')&&$('afd').classList.contains('on'))closeFull('afd')}
{const f=phoneWipe;phoneWipe=async function(){afForget();return f.apply(this,arguments)}}
{const f=accDelete;accDelete=async function(){const r=await f.apply(this,arguments);if(!syncOn())afForget();return r}}
