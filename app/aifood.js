'use strict';
/* ===== Еда по фото и словами через встроенный ИИ =====
   Снял → короткое ожидание → список блюд с весом → поправил → «Записать». Пока не нажато «Записать», в дневнике ничего не меняется.
   Модель (server/src/aifood.js) называет блюда и граммы, калории берём из справочника; её собственная оценка идёт в дело, только если пары нет, и так и подписана.
   Снимок уменьшаем на телефоне, вместе с ним уходят только согласия. Снимок, пока разбор не записан, и согласие лежат в localStorage этого телефона, в S их нет.
   Прежний путь (снимок ждёт своего ИИ, foodSnapSheet) остался запасным.
   Еда словами (afText, внизу файла) показывает разбор на том же экране: AF это либо снимок (FSN), либо текст (AFX). */
/* AF_V: версия согласия на снимки. 6.35: маленькая копия остаётся у блюд и в аккаунте, спрашиваем заново */
const AF_V=2,AF_KEY='nf-aifood',AF_KEEP=2*864e5,AF_SURE={3:'высокая',2:'средняя',1:'низкая, проверь'};WIPE_LS.push(AF_KEY);
const AFT_Q=400,afMlOk=m=>FOOD_ML.some(q=>q[0]===m)?m:'',afTmOk=t=>/^\d\d:\d\d$/.test(t)?t:'';
/* on: null — ещё не спрашивали, false — на сервере выключено; want: чей снимок сейчас выбирают (1 — встроенного ИИ); d — день, в который пойдёт запись; res — ответ сервера, чтобы разбор пережил закрытие приложения; seen — ответ «еды нет» человек уже видел */
const FSN={own:null,ok:0,on:null,left:null,max:null,reset:0,want:0,img:'',kept:0,d:'',step:'',err:null,run:null,rows:null,many:0,mul:1,div:1,oil:0,ml:'',n:0,res:null,seen:0,bad:0,pic:1};
/* разбор текста живёт отдельно от снимка: одно другое не стирает. okt: согласие на текст еды (-1 — отозвано), on, left, max, reset — вопросы к ИИ, они общие с чатом;
   draft — что в поле ввода, day, mlw, tm — день, приём и время того места, откуда открыли; ml0, d0 — что вышло вместе со словами «на завтрак», «вчера» */
const AFX={t:1,txt:'',draft:'',okt:0,on:null,left:null,max:null,reset:0,day:'',mlw:'',tmw:'',tm:'',ml0:'',d0:'',more:0,hard:'',kept:0,d:'',step:'',err:null,run:null,rows:null,many:0,mul:1,div:1,oil:0,ml:'',res:null,seen:0,bad:0};
let AF=FSN;
const afDrop=(F=AF)=>{F.img=F.txt=F.hard='';F.kept=0;F.rows=null;F.err=null;F.res=null;F.step='';F.pic=1};
/* просроченный снимок стираем при запуске: сам человек мог сюда больше не заглянуть */
{try{const d=JSON.parse(localStorage.getItem(AF_KEY)||'null');let x=0;['pend','txt'].forEach(k=>{if(d&&d[k]&&!(Math.abs(Date.now()-d[k].ts)<AF_KEEP)){delete d[k];x=1}});if(x)localStorage.setItem(AF_KEY,JSON.stringify(d))}catch(e){}}
function afLoad(){const own=chOwn();if(FSN.own===own&&own)return;[FSN,AFX].forEach(F=>{afStop(F);afDrop(F);F.on=F.left=F.max=null});AFX.draft='';FSN.own=own;FSN.ok=AFX.okt=0;let d=null;try{d=JSON.parse(localStorage.getItem(AF_KEY)||'null')}catch(e){}
 if(!own||!d||d.own!==own)return;FSN.ok=d.pv===AF_V?+d.ok||0:0;AFX.okt=+d.okt||0;const p=d.pend,w=d.txt;if(p&&typeof p.img==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p.img)&&Math.abs(Date.now()-p.ts)<AF_KEEP){FSN.img=p.img;FSN.kept=+p.ts;FSN.d=/^\d{4}-\d\d-\d\d$/.test(p.d)?p.d:today();if(p.res)afRows(p.res,FSN);FSN.pic=p.pic===0?0:1}
 if(w&&typeof w.q==='string'&&w.q.trim()&&Math.abs(Date.now()-w.ts)<AF_KEEP){AFX.txt=w.q.slice(0,AFT_Q);AFX.kept=+w.ts;AFX.d=AFX.d0=/^\d{4}-\d\d-\d\d$/.test(w.d)?w.d:today();AFX.ml0=afMlOk(w.ml);AFX.tm=afTmOk(w.t);AFX.more=w.more?1:0;if(w.res)afRows(w.res,AFX)}}
/* keep: снимок или текст ждёт повтора и переживёт закрытие приложения. Не поместился — остаётся в памяти, об этом скажет экран */
function afSave(keep,F=AF){if(!FSN.own||FSN.own!==chOwn())return;if(keep!=null)F.kept=keep&&(F.img||F.txt)?Date.now():0;const o={own:FSN.own,ok:FSN.ok,pv:AF_V};if(AFX.okt)o.okt=AFX.okt;if(AFX.kept)o.txt={q:AFX.txt,d:AFX.d,ml:AFX.ml0,t:AFX.tm,more:AFX.more,ts:AFX.kept,res:AFX.rows?AFX.res:undefined};const s=JSON.stringify(o);if(FSN.kept)o.pend={pic:FSN.pic,img:FSN.img,d:FSN.d,ts:FSN.kept,res:FSN.rows?FSN.res:undefined};
 try{localStorage.setItem(AF_KEY,JSON.stringify(o))}catch(e){FSN.kept=0;try{localStorage.setItem(AF_KEY,s)}catch(x){AFX.kept=0}}}
async function afState(T){if(!syncOn())return;const own=FSN.own;let r;try{r=await api('/api/chat',{ms:15000})}catch(e){return}if(own!==FSN.own)return;const f=r.body&&r.body.food;
 if(T){if(r.status===200&&r.body&&r.body.on){AFX.on=true;AFX.left=+r.body.left||0;AFX.max=+r.body.max||0;AFX.reset=+r.body.reset||0}else if(r.status===200||r.status===404)AFX.on=false;else return;afPaintT();return}
 if(r.status===200&&r.body&&r.body.on&&f){FSN.on=true;FSN.left=+f.left||0;FSN.max=+f.max||0;FSN.reset=+r.body.reset||0}else if(r.status===200||r.status===404)FSN.on=false;else return;
 /* пока спрашивали, окно могли закрыть или сменить: чужое не трогаем */if($('sheet').classList.contains('on')&&$('afS')){if(FSN.on===false)foodSnapSheet();else if($('afS').dataset.s==='start')afStart()}}

/* ---------- окна до снимка ---------- */
const afWay=(k,i,n,s)=>`<button class="srow" data-af="${k}" style="width:100%;text-align:left;min-height:44px"><span style="width:30px;flex:none;font-size:20px" aria-hidden="true">${i}</span><span class="sp"><b>${n}</b>${s?`<div class="mut xs">${s}</div>`:''}</span><span class="mut">›</span></button>`;
/* свой ИИ стоит рядом, пока в «Облако и ИИ» с него не сняли еду по фото (aiwho.js) */
const afWays=own=>`<div class="afw">${own&&(typeof aiwOk!=='function'||aiwOk('photo'))?afWay('own','🤖','Спросить своего ИИ','Claude, ChatGPT и другие'):''}${afWay('hand','✎','Найти по названию')}${afWay('scan',BC_I,'Штрихкод на упаковке')}</div>`;
function afLogin(){sheet(`<div id="afS"></div><h2>📷 Еда по фото</h2><div class="mut">Сними тарелку, и ИИ назовёт блюда, примерный вес и калории. Для этого нужен вход в аккаунт.</div><button class="btn" data-af="login" style="margin-top:14px">Войти через Google</button><button class="btn sec" id="fsGo" style="margin-top:8px">Подключить свой ИИ</button><h3 style="margin:16px 0 0">Без входа</h3>${afWays()}<button class="btn sec" data-close style="margin-top:12px">Позже</button>`,el=>{el.onclick=afClick})}
const AF_ABOUT=()=>chDot(1,'<b>Уходит:</b> только сам снимок, уменьшенный, без места и даты съёмки. Он идёт на сервер NookFit и в Cloudflare Workers AI, где работает открытая модель')+chDot(0,'<b>Не хранится:</b> ни сервер NookFit, ни Cloudflare отправленный снимок после ответа не оставляют и модели на нём не обучают')+chDot(1,'<b>Остаётся у тебя:</b> маленькая копия снимка рядом с блюдом в дневнике. Она лежит с твоими данными: на телефоне и в облаке аккаунта. Перед записью её можно убрать')+chDot(0,'<b>Не уходит:</b> имя, почта, дневник, вес и всё остальное')+'<p class="mut sm" style="margin-top:8px">Вес по снимку приблизительный, ошибка бывает в полтора раза. Масла и соуса внутри блюда не видно. Людей и документы лучше не снимать.</p>';
function afAgree(){sheet(`<div id="afS" data-s="agree"></div><h2>📷 Еда по фото</h2><div class="chc">${AF_ABOUT()}</div><button class="btn" data-af="ok" style="margin-top:6px">Понятно, продолжить</button>${afWays(1)}<button class="btn sec" data-close style="margin-top:12px">Не сейчас</button>`,el=>{el.onclick=afClick})}
function afInfo(){sheet(`<div id="afS"></div><h2>Как работает разбор</h2><div class="chc">${AF_ABOUT()}<p class="mut sm">Калории считаются по справочнику приложения. Если блюда там нет, показана оценка ИИ с пометкой «примерно».</p></div><button class="btn sec" data-af="off">Отозвать согласие</button><button class="btn" data-af="start" style="margin-top:8px">Назад</button>`,el=>{el.onclick=afClick})}
const afLeft=()=>FSN.left==null?'':`Осталось ${num(FSN.left)}${FSN.max?' из '+num(FSN.max):''} фото на сегодня.`;
/* ночью счёт начинается заново: вчерашний ноль без связи ничего не значит */
const afOut=(F=FSN)=>F.left===0&&!(F.reset&&F.reset<=Date.now());
function afStart(){AF=FSN;FSN.want=1;/* «еды нет» пришло, когда экран уже закрыли: показываем один раз, второй раз снимок не держим */if(AF_TXT[FSN.step]&&!FSN.err){if(!FSN.seen){closeSheet();afOpen();FSN.seen=1;return}afDrop();afSave(0)}const out=afOut(),no=foodSnapNoCam();sheet(`<div id="afS" data-s="start"></div><h2>📷 Еда по фото</h2><div class="mut sm">ИИ назовёт блюда, примерный вес и калории. Ты проверишь и запишешь.</div>
 ${FSN.rows?'<button class="btn" data-af="open" style="margin-top:12px">Вернуться к разбору</button><button class="lnk" data-af="drop" style="min-height:44px">Убрать разбор и снимок</button>':FSN.img?`<div class="row" style="gap:12px;margin-top:12px"><img class="afth" src="${esc(FSN.img)}" alt="Снимок еды"><div class="sp"><b>${FSN.run?'Снимок разбирается':'Снимок ещё не разобран'}</b><div class="row wrapf" style="gap:8px;margin-top:6px">${FSN.run?'<button class="chip on" data-af="again">Показать</button>':out?'':'<button class="chip on" data-af="again">Разобрать</button>'}<button class="chip" data-af="drop">Убрать</button></div></div></div>`:''}
 ${out?`<div class="tip" style="margin-top:12px">Фото на сегодня закончились.${FSN.reset>Date.now()?' Новые появятся в '+hm(FSN.reset)+'.':''} Остальные способы работают.</div>`:`<div class="grid2" style="margin-top:12px"><button class="btn${FSN.rows||FSN.img?' sec':''}" id="fsCam" style="position:relative">📷 Снять${no?'<i class="pmb">🔒</i>':''}</button><button class="btn sec" id="fsGal">🖼 Из галереи</button></div>${no?'<div class="mut xs" id="fsNoCam" style="margin-top:8px">🔒 Камера: нет доступа. Нажми «Снять», чтобы разрешить, или выбери готовое фото из галереи.</div>':''}
 <div class="mut xs" style="margin-top:8px">Снимай сверху, чтобы была видна вся тарелка. Вилка рядом поможет понять размер. ${afLeft()}</div>`}
 <h3 style="margin:16px 0 0">Другие способы</h3>${afWays(1)}<button class="lnk" data-af="info" style="min-height:44px">Что происходит со снимком</button><button class="btn sec" data-close style="margin-top:4px">Закрыть</button>`,el=>{el.onclick=afClick})}
foodSnapStart=function(){AF=FSN;afLoad();if(!syncOn()){afLogin();return}if(FSN.on===false)foodSnapSheet();else if(FSN.ok)afStart();else afAgree();afState()};
/* прежнее окно: снимок ждёт своего ИИ. Встроенный выключен — говорим об этом и там же оставляем остальные способы */
{const f=foodSnapSheet;foodSnapSheet=function(){AF=FSN;FSN.want=0;const r=f.apply(this,arguments),h=document.querySelector('#sheetIn h2');if(FSN.on===false&&h){h.insertAdjacentHTML('afterend','<div class="tip" id="afOff" style="margin:4px 0 8px">Встроенный ИИ сейчас выключен. Снимок посчитает твой ИИ, а ещё еду можно найти по названию или штрихкоду.</div>');$('fsList').insertAdjacentHTML('afterend',(FSN.img?'<div class="afw">'+afWay('own','🖼','Отправить своему ИИ прошлый снимок','он остался неразобранным')+'</div>':'')+afWays());$('sheetIn').querySelectorAll('.afw').forEach(w=>w.onclick=e=>{if(e.target.closest('[data-af]')){e.stopPropagation();afClick(e)}})}return r}}
{const f=foodSnapAdd;foodSnapAdd=function(file){if(!FSN.want)return f.apply(this,arguments);if(file)return afTake(file)}}

/* ---------- снимок ---------- */
/* до 960 точек по длинной стороне: больше модель всё равно сожмёт. Новый холст, поэтому EXIF с местом и датой в снимок не попадает. Поворот браузер учитывает сам */
function afShrink(file){return new Promise((ok,no)=>{const img=new Image(),u=URL.createObjectURL(file),end=()=>URL.revokeObjectURL(u);img.onerror=()=>{end();no()};img.onload=()=>{try{const W=img.naturalWidth,H=img.naturalHeight;if(Math.min(W,H)<48)throw 0;const c=document.createElement('canvas'),x=c.getContext('2d');let data='';
  for(const[side,q]of[[960,.8],[960,.6],[720,.55]]){const k=Math.min(1,side/Math.max(W,H));c.width=Math.max(48,Math.round(W*k));c.height=Math.max(48,Math.round(H*k));x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);data=c.toDataURL('image/jpeg',q);if(data.length<420000)break}
  const s=document.createElement('canvas');s.width=s.height=24;const y=s.getContext('2d');y.drawImage(c,0,0,24,24);const p=y.getImageData(0,0,24,24).data;let L=0;for(let i=0;i<p.length;i+=4)L+=p[i]*.3+p[i+1]*.59+p[i+2]*.11;
  end();if(data.length<200)throw 0;ok({data,dark:L/576<16})}catch(e){end();no()}};img.src=u})}
async function afTake(file){afStop(FSN);let r;try{r=await afShrink(file)}catch(e){toast('Не получилось прочитать фото');return}
 /* пока этот снимок уменьшался, мог уйти другой: его ответ к этому не относится */AF=FSN;afStop();afDrop();FSN.img=r.data;FSN.d=FD||today();afSave(0);closeSheet();afOpen();if(r.dark){FSN.step='dark';FSN.err={own:1,near:1};afDraw()}else afRun()}
function afOpen(){if(!$('afd')){const d=document.createElement('div');d.className='full';d.id='afd';document.body.appendChild(d);d.addEventListener('click',afClick);d.addEventListener('change',afInput);d.addEventListener('input',afInput)}openFull('afd');afDraw()}
function afStop(F=AF){const r=F.run;if(r){r.stop=1;F.run=null;r.C.abort()}}
async function afRun(){const F=AF,T=!!F.t,what=T?'текст':'снимок',draw=()=>{if(AF===F)afDraw()};if(F.run||!(T?F.txt:F.img))return;F.rows=null;F.err=null;F.step='wait';
 const fail=(t,again)=>{F.step='fail';F.err={t,again};afSave(1,F);draw();afAgain(F)};if(!(T?afOkT():FSN.ok)||!syncOn()){fail('Сначала войди в аккаунт и дай согласие на отправку '+(T?'текста.':'снимка.'));return}
 if(navigator.onLine===false){fail(`Нет интернета. Разобрать ${what} получится только со связью.`,1);return}
 const run=F.run={C:new AbortController(),stop:0},own=FSN.own,dead=setTimeout(()=>run.C.abort(),80000);/* закроют приложение посреди ожидания: снимок или текст останется */afSave(1,F);draw();
 try{const r=await srvFetch(apiUrl('/api/chat'),{method:'POST',signal:run.C.signal,headers:{Authorization:'Bearer '+S.sync.token,'Content-Type':'application/json'},body:JSON.stringify(T?{kind:'eat',ok:1,q:F.txt}:{kind:'food',okph:1,img:F.img})}),j=await r.json().catch(()=>null)||{};
  if(F.run!==run)return;F.run=null;if(own!==chOwn()){afAlien();return}if(j.left!=null){F.left=+j.left||0;/* вопросы общие с чатом */if(T&&CH.own===own)CH.left=F.left}if(+j.reset)F.reset=+j.reset;
  if(r.status===200&&T&&j.hard)afHard(String(j.hard).slice(0,2000));else if(r.status===200&&j.food)afRes(j.food,F);else if(r.status===401)fail('Сервер не узнал вход. Войди в аккаунт заново.');else if(T&&r.status===200)fail('ИИ не смог разобрать текст. Попробуй ещё раз или напиши по-другому.',1);else if(r.status===404||j.error==='off'||(!T&&j.error==='empty')){F.on=false;fail('Встроенный ИИ сейчас выключен.')}
  else fail(String(j.message||'Сервер ответил ошибкой '+r.status+'.').slice(0,300)+(r.status===429&&F.reset>Date.now()?' Счёт обновится в '+hm(F.reset)+'.':''),r.status!==429&&r.status!==400)}
 catch(e){if(F.run!==run)return;F.run=null;if(own!==chOwn()){afAlien();return}fail(run.C.signal.aborted?'ИИ слишком долго молчит. Попробуй ещё раз.':'Нет связи с сервером. Проверь интернет и повтори.',1)}
 finally{clearTimeout(dead)}}

/* пока ждали, вошли под другим именем: ни снимка, ни ответа новый человек видеть не должен */
function afAlien(){afLoad();if($('afd')&&$('afd').classList.contains('on'))closeFull('afd')}

/* ---------- ответ модели → строки ---------- */
const afN=(v,a,b)=>{v=typeof v==='number'?v:NaN;return v>=a&&v<=b?Math.round(v*10)/10:null};
/* сервер ответ уже проверил, но телефон ему на слово не верит: числа в границах, названия строками */
function afRows(f,F=AF){f=f&&typeof f==='object'?f:{};const L=(Array.isArray(f.items)?f.items:[]).slice(0,12).filter(x=>x&&typeof x==='object'&&typeof x.n==='string'&&x.n.trim()&&afN(x.g,1,3000)!=null);
 if(f.kind!=='food'||!L.length)return false;F.res=f;F.many=f.many&&!F.t?1:0;F.mul=F.div=1;F.oil=0;F.ml=F.ml0||foodMlAuto(F.t&&F.tm||hhmm(new Date()));F.rows=L.map(afRow);/* количество человек назвал сам: «больше» и «меньше» его не трогают */if(F.t)F.rows.forEach(r=>{if(r.sure===3)r.fix=1});F.step='list';return true}
/* окно «По фото» открыто, пока снимок разбирался: показываем в нём новое */
function afAgain(F=AF){if(F.t){if(!$('sheet').classList.contains('on')||!$('afX'))return false;/* в поле уже пишут новое: его не трогаем */if(F.draft&&F.step!=='none'&&F.step!=='hard')afPaintT();else afStartT();return true}if(!$('sheet').classList.contains('on')||!$('afS')||$('afS').dataset.s!=='start')return false;afStart();return true}
function afRes(f,F=AF){const ok=afRows(f,F),E=$('afd'),on=AF===F&&!!E&&E.classList.contains('on');if(!ok)F.step=!F.t&&(f.kind==='label'||f.kind==='dark')?f.kind:'none';F.seen=on?1:0;afSave(ok,F);
 if(on){afDraw();E.scrollTop=0;return}/* экран закрыли, не дождавшись */if(!afAgain(F))toast(F.t?'Еда разобрана, результат ждёт в «Словами»':'Снимок разобран, результат ждёт в «По фото»')}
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
const afVal=r=>r.R?recVals(r.R,r.u,r.a):{kcal:0,p:0,f:0,c:0},afSum=()=>AF.rows.reduce((s,r)=>{const v=afVal(r);['kcal','p','f','c'].forEach(q=>s[q]+=v[q]);return s},{kcal:0,p:0,f:0,c:0});
const afMax=r=>r.u==='por'?30:5000;
/* порцию угадывала модель, поэтому «больше» и «меньше» не трогают граммы, вписанные руками; добавленное руками не делится */
function afScale(k,v){const was=AF.mul/AF.div;AF[k]=v;const m=AF.mul/AF.div/was;AF.rows.forEach(r=>{if(r.hand||(k==='mul'&&r.fix))return;r.a=Math.min(afMax(r),Math.max(.1,r.a*m))});afDraw()}

/* ---------- экран разбора ---------- */
/* один вопрос за раз и только если ответ заметно меняет итог */
function afAsk(){if(!AF.oil&&AF.rows.some(r=>r.oil&&r.R&&(r.R.f||0)<5)){const o=refGet('Масло подсолнечное'),m=refGet('Майонез'),b=(x,g)=>x?`<button class="chip" data-af="add" data-n="${esc(x.n)}" data-g="${g}">+ ${g===15?'ложка майонеза':'ложка масла'}, ${num(Math.round(x.k*g/100))} ккал</button>`:'';return`<div class="tip" id="afQ"><b>Было масло или заправка?</b> ${AF.t?'В тексте о них ни слова.':'На снимке их не видно.'}<div class="row wrapf" style="gap:8px;margin-top:8px">${b(o,10)}${b(m,15)}<button class="chip" data-af="nooil">Нет</button></div></div>`}
 if(AF.mul!==1||(AF.rows.reduce((s,r)=>s+(r.hand||r.fix?0:afVal(r).kcal),0)*.4>=100&&AF.rows.some(r=>!r.fix&&(r.sure===1||r.sure===2))))return`<div class="tip" id="afQ"><b>Какая порция?</b> ${AF.t?'Где количество не названо, взята обычная.':'По снимку размер тарелки виден не всегда.'}<div class="row wrapf" style="gap:8px;margin-top:8px">${[[.7,'Меньше'],[1,'Как посчитано'],[1.4,'Больше']].map(q=>`<button class="chip ${AF.mul===q[0]?'on':''}" data-af="mul" data-v="${q[0]}" aria-pressed="${AF.mul===q[0]}">${q[1]}</button>`).join('')}</div></div>`;return''}
const afBju=v=>`Б ${num(Math.round(v.p))} · Ж ${num(Math.round(v.f))} · У ${num(Math.round(v.c))}`,afTot=s=>`<b class="aft">≈ ${num(Math.round(s.kcal))} ккал</b><div class="mut sm">${afBju(s)}</div>`,afKc=r=>{const v=afVal(r);return`<b>${r.R?num(Math.round(v.kcal)):'?'} ккал</b><div class="mut xs">${afBju(v)}</div>`};
function afCard(r){const nm=r.R?r.R.n:r.see,u=r.u==='por'?'порц.':r.u==='ml'?'мл':'г';
 return`<div class="card afr" data-r="${r.id}"><div class="row"><button class="sp afn" data-af="pick" aria-label="Изменить: ${esc(nm)}"><b>${esc(nm)}</b> <span class="mut" aria-hidden="true">✎</span>${r.see&&fnorm(r.see)!==fnorm(nm)?`<div class="mut xs">${AF.t?'ИИ понял':'на снимке'}: ${esc(r.see)}</div>`:''}</button><button class="ib" data-af="del" aria-label="Убрать: ${esc(nm)}">✕</button></div>
 <div class="mut xs">${r.sure?(AF.t?'Количество: '+AFT_SURE[r.sure]:'Уверенность: '+AF_SURE[r.sure])+'. ':''}${!r.R?'<b>Калорий нет: нажми на название и выбери похожее.</b>':r.est?'<b>Калории примерно</b>, это оценка ИИ':'Калории из справочника'}</div>
 <div class="row afq"><div class="afs"><button class="btn sec" data-af="step" data-v="-1" aria-label="Меньше">−</button><input type="number" inputmode="decimal" data-ng-off="1" data-afa value="${recQ(r.u,r.a)}" aria-label="Сколько, ${u}: ${esc(nm)}"><span class="mut">${u}</span><button class="btn sec" data-af="step" data-v="1" aria-label="Больше">＋</button></div><div class="sp afk">${afKc(r)}</div></div></div>`}
const AF_TXT={none:['🍽','Еды на снимке не видно','Сними тарелку сверху и поближе. Или добавь еду другим способом.'],dark:['🌙','Снимок не разобрать','Он слишком тёмный или смазанный. Включи свет и сними ещё раз.'],label:['🏷','Похоже, это этикетка','Точнее взять калории с неё самой: отсканируй штрихкод или впиши числа с упаковки.']};
function afDraw(){const E=$('afd');if(!E||!E.classList.contains('on'))return;const st=AF.step,im=AF.img?`<img src="${esc(AF.img)}" alt="Снимок еды" class="${st==='list'?'afth':'afph'}">`:'',T=AF.t,top=E.scrollTop;let b='';
 if(st==='list'&&AF.rows){const s=afSum(),q=afAsk();b=`<div class="row" style="gap:12px;margin-bottom:10px">${im}<div class="sp" id="afT" aria-live="polite">${afTot(s)}</div></div>
  ${T?afSaid()+`<button class="lnk" data-af="tedit" style="min-height:44px">Изменить текст</button><div class="mut xs">Где количество не названо, взята обычная порция. Проверь граммы.</div>${AF.more?'<div class="tip" id="afMore">В тексте несколько приёмов пищи, а запись уйдёт в один. Лучше писать их по очереди.</div>':''}`:'<div class="mut xs">Вес по снимку приблизительный, ошибка бывает в полтора раза. Масла и соуса внутри блюда не видно. Проверь граммы.</div>'}
  ${AF.many?`<div class="tip" id="afMany"><b>Похоже, еды тут на нескольких.</b> Убери чужое или раздели поровну.<div class="row wrapf" style="gap:8px;margin-top:8px">${[1,2,3,4].map(n=>`<button class="chip ${AF.div===n?'on':''}" data-af="div" data-v="${n}" aria-pressed="${AF.div===n}">${n===1?'Всё моё':'На '+n}</button>`).join('')}</div></div>`:''}${q}
  ${AF.rows.map(afCard).join('')||'<div class="mut" style="margin:14px 0">Список пуст. Добавь еду или закрой разбор.</div>'}
  <button class="btn sec" data-af="plus" style="margin-top:10px">＋ Добавить строку</button>
  ${T?`<label class="f">День</label><div class="row wrapf" style="gap:6px">${[...new Set([today(),dAgo(1),AF.d0,AF.d])].map(d=>`<button class="chip ${d===AF.d?'on':''}" data-af="day" data-v="${esc(d)}" aria-pressed="${d===AF.d}">${d===today()?'Сегодня':d===dAgo(1)?'Вчера':dshort(d)}</button>`).join('')}</div>`:''}<label class="f">Приём пищи${AF.d!==today()?', '+dshort(AF.d):''}</label><div class="row wrapf" style="gap:6px">${FOOD_ML.map(([m,n,i])=>`<button class="chip ${m===AF.ml?'on':''}" data-af="ml" data-v="${m}" aria-pressed="${m===AF.ml}">${i} ${n}</button>`).join('')}</div>
  ${im&&AF.rows.some(r=>r.see)?`<button class="chip ${AF.pic?'on':''}" data-af="pic" aria-pressed="${!!AF.pic}" style="margin-top:14px;min-height:44px">📷 ${AF.pic?'Фото останется у блюд':'Без фото у блюд'}</button>`:''}<button class="btn" data-af="save" style="margin-top:16px"${AF.rows.length?'':' disabled'}>Записать в дневник</button>`}
 else if(st==='wait')b=`${T?afSaid():im}<div class="emp" role="status"><b>${T?'Раскладываю на блюда…':'Смотрю, что на тарелке…'}</b><div class="mut sm" style="margin-top:6px">Обычно это несколько секунд.</div><div class="afl" aria-hidden="true"><i></i></div></div><button class="btn sec" data-af="stop">Отменить</button>`;
 else if(T&&(st==='none'||st==='hard'))b=st==='hard'?`<div class="card chc" role="alert">${chMd(AF.hard)}</div><button class="btn" data-af="back" style="margin-top:12px">Понятно</button><button class="btn sec" data-af="tedit" style="margin-top:8px">Изменить текст</button>`
  :`${afSaid()}<div class="emp" role="status"><span>🍽</span><b>Еды в тексте не нашлось</b><div class="mut sm" style="margin-top:6px">Напиши, что съедено, простыми словами: «2 яйца и кофе с молоком».</div></div><button class="btn" data-af="tedit">Изменить текст</button><h3 style="margin:16px 0 0">Другие способы</h3>${afWays(1)}`;
 else if(AF_TXT[st]){const t=AF_TXT[st];b=`${im}<div class="emp" role="status"><span>${t[0]}</span><b>${t[1]}</b><div class="mut sm" style="margin-top:6px">${t[2]}</div></div>${st==='label'?'<button class="btn" data-af="scan">Сканировать штрихкод</button><button class="btn sec" data-af="pack" style="margin-top:8px">Вписать с упаковки</button><button class="btn sec" data-af="start" style="margin-top:8px">Другое фото</button>':`<button class="btn" data-af="start">Снять ещё раз</button>${AF.err&&AF.err.near?'<button class="btn sec" data-af="again" style="margin-top:8px">Всё равно разобрать</button>':''}<h3 style="margin:16px 0 0">Другие способы</h3>${afWays(1)}`}`}
 else if(AF.err)b=`${T?afSaid():im}<div class="emp" role="alert"><b>${esc(AF.err.t)}</b><div class="mut sm" style="margin-top:6px">${T?AF.kept?'Текст сохранён на этом телефоне, он ждёт в «Словами».':'Текст не пропал, пока приложение открыто.':AF.kept?'Снимок сохранён на этом телефоне, он ждёт в «По фото».':'Снимок не пропал, пока приложение открыто.'}</div></div>${AF.err.again?'<button class="btn" data-af="again">Повторить</button>':''}${T?'<button class="btn sec" data-af="tedit" style="margin-top:8px">Изменить текст</button>':''}<h3 style="margin:16px 0 0">Другие способы</h3>${afWays(1)}`;
 E.innerHTML=`<div class="topbar"><button class="ib" data-af="back" aria-label="Назад">←</button><h2 style="text-align:center">${st==='list'?'Проверь и запиши':T?'Еда словами':'Еда по фото'}</h2><span style="width:44px"></span></div><div class="wrap">${b}</div>`;E.scrollTop=top}

/* ---------- выбор позиции из справочника ---------- */
function afPick(id){const r=AF.rows.find(x=>x.id===id),set=(R,own)=>{closeSheet();if(!AF.rows||!R)return;const o=r&&AF.rows.includes(r)?r:null,u=afUnit(R),keep=o&&o.u!=='por'&&u!=='por',n=Object.assign(o||{id:++FSN.n,see:'',hand:1},{R,u,a:keep?o.a:u==='por'?1:R.g||100,sure:0,est:0,oil:false});if(!o)AF.rows.push(n);afDraw()};
 sheet(`<h2>${r?'Что это на самом деле?':'Добавить еду'}</h2><input id="afF" placeholder="Поиск по справочнику" value="${esc(r?r.see||'':'')}" autocomplete="off" aria-label="Поиск по справочнику"><div id="afL"></div><button class="btn sec" id="afNew" style="margin-top:12px">＋ Новая позиция в справочник</button><button class="btn sec" data-close style="margin-top:8px">Отмена</button>`,el=>{const q=el.querySelector('#afF'),all=refAll();let L=[];
  const draw=()=>{L=q.value.trim()?ffFind(q.value,all,{add:foodMyAdd}):[];if(r&&!L.length&&r.R&&q.value===r.see)L=ffFind(r.see.split(' ')[0],all,{add:foodMyAdd});const o=L.slice(0,30);el.querySelector('#afL').innerHTML=o.length?ffSoft(L)+o.map((x,i)=>`<button class="srow" data-i="${i}" style="width:100%;text-align:left;min-height:44px"><span class="sp"><b>${x.my?'★ ':''}${esc(x.n)}</b><div class="mut xs">${num(x.k)} ккал ${x.auto?'на порцию':'на 100 '+(x.kind==='n'?'мл':'г')+foodPer(x.n)}</div></span><span class="mut">›</span></button>`).join(''):q.value.trim()?'<div class="mut sm" style="margin:12px 0">Такого в справочнике нет. Попробуй короче или добавь свою позицию.</div>':''};
  draw();q.oninput=draw;el.querySelector('#afL').onclick=e=>{const b=e.target.closest('[data-i]');if(b)set(L[+b.dataset.i])};
  el.querySelector('#afNew').onclick=()=>{FR.q=q.value.trim();const nx=n=>{FR.q='';set(refGet(n))};nx.back=()=>{FR.q='';afPick(id)};refEdit(null,nx)}})}

/* ---------- запись ---------- */
/* строки уходят в дневник разом и один раз: список забираем до записи, поэтому второе нажатие писать уже нечего */
function afWrite(){const L=AF.rows;if(!L||!L.length||AF.step!=='list')return;/* число не принято тем же нажатием: в дневник пошло бы не то, что вписано */if(Date.now()-AF.bad<700)return;if(L.some(r=>!r.R)){toast('У одной строки нет калорий: выбери позицию или убери её');return}
 const d=AF.d&&AF.d<=today()?AF.d:today(),t=AF.t&&AF.tm||hhmm(new Date()),D=foodDay(d),ml=AF.ml||foodMlAuto(t),T=AF.t,img=!T&&AF.pic?AF.img:'',ph=img&&L.some(r=>r.see)?'f'+uid():'';AF.rows=null;AF.step='';
 L.forEach(r=>{const z=recFill({id:uid(),n:String(r.R.n).slice(0,60),t,ml},r.R,r.u,r.a);if(r.est)z.note=T?'Калории примерно, оценка ИИ':'Калории примерно, по фото';D.items.push(z);try{foodFav(z)}catch(e){}/* добавленному от руки чужой снимок ни к чему */if(ph&&r.see)z.ph=ph});if(ph)afPic(img,ph);
 D.items.sort((a,b)=>(a.t||'')<(b.t||'')?-1:1);const k=Math.round(L.reduce((s,r)=>s+afVal(r).kcal,0));afDrop();afSave(0);save();FD=d;FT='today';closeFull('afd');/* открыли из чата: дневник под ним не видно */if(T&&$('aich')&&$('aich').classList.contains('on'))closeFull('aich');show('eat');toast(`Записано: ${L.length} ${plur(L.length,'позиция','позиции','позиций')}, ${k} ккал`)}
/* у блюд остаётся миниатюра (150 точек), одна на все блюда снимка: хранит и отправляет её thsync.js, как и фото, снятое в карточке. Не вышло уменьшить или нет места: запись остаётся без фото */
async function afPic(img,ph){let m='';try{m=await snapMini(img)}catch(e){}if(m)m=snapTh(ph,m);if(!m){Object.values(foodState().days).forEach(d=>((d&&d.items)||[]).forEach(i=>{if(i&&i.ph===ph)delete i.ph}));save()}if(view==='eat')renderFood()}
/* снимок уходит к своему ИИ прежним путём. Свой экземпляр убираем, только когда тот путь его принял */
async function afOwn(){afStop();const img=FSN.img;if(!img){closeFull('afd');foodSnapSheet();return}if(foodSnaps().filter(x=>x.st==='wait').length>=4){toast('Уже 4 фото ждут расчёта. Попроси свой ИИ посчитать их.');return}
 const s=atob(img.split(',')[1]),a=new Uint8Array(s.length);for(let i=0;i<s.length;i++)a[i]=s.charCodeAt(i);const n=foodSnaps().length;FSN.want=0;FD=FSN.d||today();closeFull('afd');await foodSnapAdd(new Blob([a],{type:'image/jpeg'}));if(foodSnaps().length>n&&FSN.img===img){afDrop();afSave(0)}}

/* ---------- нажатия ---------- */
/* числа меняем на месте: перерисуй мы экран, нажатие на кнопку сразу после ввода пропало бы вместе с ней */
function afInput(e){const i=e.target.closest('[data-afa]');if(!i)return;const w=i.closest('[data-r]'),r=AF.rows&&AF.rows.find(x=>x.id===+w.dataset.r),v=parseFloat(String(i.value).replace(',','.'));if(!r)return;
 if(!(recQ(r.u,v)>0)||v>afMax(r)){if(e.type==='change'){AF.bad=Date.now();toast(v>0?'Слишком много: проверь количество':'Укажи количество больше нуля');i.value=recQ(r.u,r.a)}return}
 AF.bad=0;if(v!==recQ(r.u,r.a)){r.a=v;r.fix=1;w.querySelector('.afk').innerHTML=afKc(r);$('afT').innerHTML=afTot(afSum())}}
function afClick(e){let b;if(e.target.closest('#fsCam')){foodSnapCam();return}if(e.target.closest('#fsGal')){foodSnapIn(false).click();return}if(e.target.closest('#fsGo')){closeSheet();meGrp='cloud';show('me');return}
 if(!(b=e.target.closest('[data-af]')))return;const k=b.dataset.af,v=+b.dataset.v,w=b.closest('[data-r]'),r=w&&AF.rows&&AF.rows.find(x=>x.id===+w.dataset.r),/* по снимку уже есть ответ «не еда»: хранить его незачем */done=()=>{if(AF_TXT[AF.step]||AF.step==='hard'){if(AF.t&&AF.step==='none')AF.draft=AF.txt;afDrop();afSave(0)}},out=()=>{closeSheet();if($('afd')&&$('afd').classList.contains('on')){done();closeFull('afd')}};
 if(AF.t&&afClickT(k,b,out))return;
 if(k==='ok'){FSN.ok=Date.now();afSave();afStart()}else if(k==='info')afInfo();else if(k==='off'){FSN.ok=0;afStop();afDrop();afSave(0);closeSheet();toast('Согласие отозвано, снимки больше не уходят')}
 else if(k==='start'){if($('afd')&&$('afd').classList.contains('on'))closeFull('afd');if(AF.step!=='list'&&b.closest('#afd')){afDrop();afSave(0)}afStart()}
 else if(k==='login'){(async()=>{if(await googleLogin())foodSnapStart()})()}
 else if(k==='own'){closeSheet();afOwn()}else if(k==='hand'){out();if(!FD)FD=today();foodEdit(-1)}else if(k==='scan'){out();if(!FD)FD=today();fxScan('rec')}
 else if(k==='pack'){out();if(!FD)FD=today();const nx=n=>foodEdit(-1,{n});nx.back=()=>closeSheet();FR.q='';refEdit(null,nx)}
 else if(k==='open'){closeSheet();AF.step='list';afOpen()}else if(k==='again'&&AF.rows){closeSheet();AF.step='list';afOpen()}else if(k==='again'){closeSheet();AF.step='wait';afOpen();afRun()}else if(k==='drop'){afStop();afDrop();afSave(0);AF.t?afStartT():afStart()}
 else if(k==='stop'){afStop();AF.step='';closeFull('afd');afSave(1);if(AF.t){afStartT();afState(1)}else{afStart();afState()}}
 else if(k==='back'){/* «Назад» ожидание не отменяет: попытка уже потрачена, ответ придёт в «По фото» */done();closeFull('afd')}
 else if(!AF.rows)return;
 else if(k==='save')afWrite();else if(k==='pic'){AF.pic=AF.pic?0:1;afSave();afDraw()}else if(k==='plus')afPick(0);else if(k==='nooil'){AF.oil=1;afDraw()}else if(k==='mul'||k==='div')afScale(k,v);else if(k==='ml'){AF.ml=b.dataset.v;afDraw()}
 else if(k==='add'){const R=refGet(b.dataset.n);AF.oil=1;if(R)AF.rows.push({id:++FSN.n,see:'',R,u:afUnit(R),a:+b.dataset.g,sure:0});afDraw()}
 else if(!r)return;else if(k==='pick')afPick(r.id);else if(k==='del'){AF.rows=AF.rows.filter(x=>x!==r);afDraw()}
 else if(k==='step'){const s=r.u==='por'?.5:r.u==='ml'?50:10;r.a=Math.min(afMax(r),Math.max(s,recQ(r.u,r.a)+v*s));r.fix=1;afDraw()}}

/* стёрли телефон, вышли или удалили аккаунт: снимка, текста и согласия не остаётся и в памяти */
function afForget(){[FSN,AFX].forEach(F=>{afStop(F);afDrop(F);F.on=null});AFX.draft='';FSN.own=null;FSN.ok=AFX.okt=0;try{localStorage.removeItem(AF_KEY)}catch(e){}if($('afd')&&$('afd').classList.contains('on'))closeFull('afd')}
{const f=phoneWipe;phoneWipe=async function(){afForget();return f.apply(this,arguments)}}
{const f=accDelete;accDelete=async function(){const r=await f.apply(this,arguments);if(!syncOn())afForget();return r}}

/* ===== еда словами =====
   «2 яйца, кофе с молоком» → server/src/aifood.js (kind: 'eat') → тот же экран разбора. Уходит только сам текст; день и приём пищи из слов «вчера», «на завтрак» телефон понимает сам, без модели.
   Согласие: годится и то, что дано чату, но своё («Понятно, начать» здесь) согласием чата не становится */
const AFT_SURE={3:'как в тексте',2:'обычная порция, проверь',1:'догадка, проверь'},afOkT=()=>AFX.okt>0||(AFX.okt!==-1&&CH.own===chOwn()&&CH.ok>0);
const afSaid=()=>`<div class="afsay">${esc(AF.txt)}</div>`;
const afW=(w,q)=>new RegExp('(?<![а-яё])(?:'+w+')(?![а-яё-])','i').test(q);
/* «сухой завтрак» это хлопья, «после обеда» ещё не обед, «вчерашний суп» съеден не вчера. Назвали два приёма или два дня — решает человек */
const AFT_ML=[['b','(?:по)?завтрак[а-яё]*'],['l','обед(?:а|у|ом|е)?|(?:по)?обедал[аи]?|(?:бизнес-)?ланч(?:а|е|ем)?'],['af','полдник[а-яё]*'],['d','(?:по)?ужин[а-яё]*'],['s','перекус[а-яё]*']],AFT_TM=[['b','утром'],['d','вечером'],['s','ночью']];
function afWhen(q){q=String(q||'').toLowerCase().replace(/(?<![а-яё])(?:сух|готов|после|до|перед)[а-яё]*\s+(?:завтрак|обед|полдник|ужин)[а-яё]*/g,' ');const pick=L=>L.filter(x=>afW(x[1],q)).map(x=>x[0]),M=pick(AFT_ML),T=M.length?M:pick(AFT_TM),D=[['позавчера',2],['вчера',1],['сегодня',0]].filter(x=>afW(x[0],q));
 return{ml:T.length===1?T[0]:'',more:M.length>1?1:0,d:D.length===1?dAgo(D[0][1]):''}}

/* q: готовый текст (уйдёт сразу, если это можно), day: день записи; o: {ml, t} — приём и время, draft — что поставить в поле, не отправляя */
function afText(q,day,o){AF=AFX;afLoad();const own=chOwn();if(own&&CH.own!==own)chLoad();o=o||{};q=String(q==null?'':q).replace(/\s+/g,' ').trim();const big=q.length>AFT_Q;q=q.slice(0,AFT_Q);
 AFX.day=/^\d{4}-\d\d-\d\d$/.test(day)&&day<=today()?day:today();AFX.mlw=afMlOk(o.ml);AFX.tmw=afTmOk(o.t);if(q||o.draft)AFX.draft=q||String(o.draft).slice(0,AFT_Q);
 if(big)toast('Текст длинный: поместились первые '+AFT_Q+' знаков');else if(q&&own&&afOkT()&&AFX.on!==false&&!AFX.run&&!AFX.rows&&!afOut(AFX)){afSendT();return}
 afStartT();afState(1)}
function afSendT(){const q=AFX.draft.replace(/\s+/g,' ').trim().slice(0,AFT_Q);if(!/[a-zа-яё]/i.test(q)){toast('Напиши, что съедено');return}const w=afWhen(q);AF=AFX;afStop();afDrop();
 AFX.txt=q;AFX.draft='';AFX.d=AFX.d0=w.d||AFX.day||today();AFX.ml0=w.ml||AFX.mlw;/* время места, откуда открыли, годится, пока приём и день те же */AFX.tm=!w.d&&(!w.ml||w.ml===AFX.mlw)?AFX.tmw||'':'';AFX.more=w.more;closeSheet();afOpen();afRun()}

const AFT_ABOUT=()=>chDot(1,'<b>Уходит:</b> только этот текст. Он идёт на сервер NookFit и в Cloudflare Workers AI, где работает открытая модель')+chDot(0,'<b>Не хранится:</b> ни сервер NookFit, ни Cloudflare текст после ответа не оставляют и модели на нём не обучают')+chDot(0,'<b>Не уходит:</b> имя, почта, дневник, вес и всё остальное');
/* то, что меняется, лежит в двух блоках вокруг поля: само поле не перерисовываем, иначе пропадут курсор и недописанное слово */
function afPaintT(){const A=$('afXa'),B=$('afXb');if(!A||!B||AF!==AFX||!$('sheet').classList.contains('on'))return;const ok=afOkT(),out=afOut(AFX),old=AFX.rows||AFX.run;
 A.innerHTML=AFX.rows?`<button class="btn" data-af="open" style="margin-top:12px">Вернуться к разбору</button><button class="lnk" data-af="drop" style="min-height:44px">Убрать разбор</button>`:AFX.run?`<div class="tip" style="margin-top:12px"><b>Прошлый текст разбирается</b><div class="row wrapf" style="gap:8px;margin-top:6px"><button class="chip on" data-af="again">Показать</button><button class="chip" data-af="drop">Убрать</button></div></div>`:'';
 B.innerHTML=(AFX.on===false?'<div class="tip" id="afXoff" style="margin-top:12px">Встроенный ИИ сейчас выключен. Текст может разобрать твой ИИ, а ещё еду можно найти по названию.</div>'
  :out?`<div class="tip" style="margin-top:12px">Вопросы к ИИ на сегодня закончились.${AFX.reset>Date.now()?' Новые появятся в '+hm(AFX.reset)+'.':''} Остальные способы работают.</div>`
  :`${ok?'':`<div class="chc">${AFT_ABOUT()}<p class="mut xs">Это согласие только на еду словами. Чат «Спросить ИИ» и фото спрашивают отдельно.</p></div>`}<button class="btn${old?' sec':''}" data-af="${ok?'tsend':'tok'}" style="margin-top:12px">${ok?'Разобрать':'Понятно, начать'}</button><div class="mut xs" id="afXl" style="margin-top:8px">${AFX.left==null?'':`Осталось ${num(AFX.left)}${AFX.max?' из '+num(AFX.max):''} ${plur(AFX.max||AFX.left,'вопроса','вопросов','вопросов')} к ИИ на сегодня, вместе с чатом.`}</div>`)
  +`<h3 style="margin:16px 0 0">Другие способы</h3>${afWays(1)}${ok?'<button class="lnk" data-af="tinfo" style="min-height:44px">Что происходит с текстом</button>':''}`}
function afStartT(){AF=AFX;/* «еды нет» и ответ без разбора показываем один раз */if((AFX.step==='none'||AFX.step==='hard')&&!AFX.run){if(!AFX.seen){closeSheet();afOpen();AFX.seen=1;return}if(AFX.step==='none')AFX.draft=AFX.draft||AFX.txt;afDrop();afSave(0)}
 if(!syncOn()){sheet(`<div id="afX"></div><h2>💬 Еда словами</h2><div class="mut">Напиши, что съедено, и ИИ разложит это на блюда с граммами и калориями. Для этого нужен вход в аккаунт.</div><button class="btn" data-af="tlogin" style="margin-top:14px">Войти через Google</button><h3 style="margin:16px 0 0">Без входа</h3>${afWays()}<button class="btn sec" data-close style="margin-top:12px">Позже</button>`,el=>{el.onclick=afClick});return}
 if(!AFX.draft&&!AFX.run&&!AFX.rows)AFX.draft=AFX.txt;
 sheet(`<div id="afX"></div><h2>💬 Еда словами</h2><div class="mut sm">ИИ разложит текст на блюда с граммами. Ты проверишь и запишешь.</div><div id="afXa"></div>
 <textarea id="afQt" rows="3" maxlength="${AFT_Q}" placeholder="Например: 2 яйца, кофе с молоком и бутерброд с сыром" aria-label="Что съедено" style="width:100%;margin-top:12px"></textarea>
 ${afMicOk()?'<button class="btn sec" data-af="mic" id="afMic" style="margin-top:8px" aria-pressed="false">🎙 Надиктовать</button>':''}
 <div class="mut xs" style="margin-top:8px">С количеством точнее: «200 г риса», «полтарелки супа». Можно добавить «на завтрак» или «вчера».</div><div id="afXb"></div><button class="btn sec" data-close style="margin-top:4px">Закрыть</button>`,el=>{el.onclick=afClick;const q=$('afQt');q.value=AFX.draft;q.oninput=()=>{AFX.draft=q.value;/* правят руками — диктовка больше не вписывает своё */if(AFM.on)afMicOff()}});sheetOff(afMicOff);afPaintT()}
function afInfoT(){sheet(`<div id="afXi"></div><h2>Как работает разбор</h2><div class="chc">${AFT_ABOUT()}<p class="mut sm">Калории считаются по справочнику приложения. Если блюда там нет, показана оценка ИИ с пометкой «примерно».${AFX.okt>0?'':' Сейчас действует согласие, которое дано в «Спросить ИИ».'}</p></div><button class="btn sec" data-af="toff">Отозвать согласие</button><button class="btn" data-af="tstart" style="margin-top:8px">Назад</button>`,el=>{el.onclick=afClick})}
/* вместо разбора пришёл готовый ответ: человеку плохо, и считать калории не время */
function afHard(t){const E=$('afd'),on=AF===AFX&&!!E&&E.classList.contains('on');AFX.hard=t;AFX.step='hard';AFX.seen=on?1:0;afSave(0,AFX);if(on){afDraw();E.scrollTop=0}else if(!afAgain(AFX))toast('ИИ ответил, ответ ждёт в «Словами»')}
/* просьба своему ИИ с самим текстом: дневник он видит и пишет по MCP */
function afOwnT(){const q=(AFX.draft||AFX.txt).replace(/\s+/g,' ').trim();if(!q){toast('Сначала напиши, что съедено');return}const w=afWhen(q),d=AFX.txt===q&&AFX.d||w.d||AFX.day||today();afStop();AFX.draft=q;if(AFX.step==='wait')AFX.step='';
 AI_ASK.txt=['💬','Запиши еду',`Запиши еду в мой дневник питания в приложении NookFit за ${d}: «${q}». Разложи на блюда с граммами, калориями и БЖУ, покажи список и запиши, когда я соглашусь.`];closeSheet();aiAsk('txt')}
/* true — нажатие относится к тексту и здесь закончено; остальное у текста и снимка общее */
function afClickT(k,b,out){
 if(k==='tsend')afSendT();else if(k==='tok'){AFX.okt=Date.now();afSave();if(AFX.draft.trim())afSendT();else{afPaintT();$('afQt').focus()}}
 else if(k==='tinfo')afInfoT();else if(k==='tstart')afStartT();else if(k==='toff'){AFX.okt=-1;afStop();afDrop();afSave(0);closeSheet();toast('Согласие отозвано, текст больше не уходит')}
 else if(k==='tedit'){const q=AFX.txt;if(!AFX.rows){afStop();afDrop();afSave(0)}AFX.draft=q;closeFull('afd');afStartT();afState(1)}
 else if(k==='tlogin'){(async()=>{const q=AFX.draft;if(await googleLogin()){afText('',AFX.day,{ml:AFX.mlw,t:AFX.tmw,draft:q})}})()}
 else if(k==='own')afOwnT();else if(k==='mic')afMic();else if(k==='day'){if(b.dataset.v<=today())AFX.d=b.dataset.v;afDraw()}
 else if(k==='hand'||k==='scan'){const s=!!AFX.txt,d=s&&AFX.d||AFX.day||today(),ml=s?AFX.ml0:AFX.mlw;out();FD=d;if(k==='hand')foodEdit(-1,null,ml?{ml}:undefined);else fxScan('rec')}
 else return false;return true}

/* ---------- диктовка: распознаватель тот же, что слушает команды в тренировке (voice.js) ---------- */
const AFM={on:0,end:0,L:[],base:'',tm:0},afMicOk=()=>typeof vcPlug==='function'&&!!vcPlug();
function afMicPaint(){const b=$('afMic');if(b){b.textContent=AFM.end?'Дописываю…':AFM.on?'■ Закончить':'🎙 Надиктовать';b.setAttribute('aria-pressed',!!AFM.on)}}
function afMicOff(){if(!AFM.on)return;AFM.on=AFM.end=0;clearTimeout(AFM.tm);AFM.L.forEach(h=>{try{h.remove()}catch(e){}});AFM.L=[];const P=vcPlug();try{const r=P&&P.stop();if(r&&r.catch)r.catch(()=>{})}catch(e){}afMicPaint()}
async function afMic(){const P=vcPlug();/* «Закончить»: распознаватель ещё отдаст последние слова */if(AFM.on){if(AFM.end){afMicOff();return}AFM.end=1;clearTimeout(AFM.tm);AFM.tm=setTimeout(afMicOff,1000);try{const r=P.stop();if(r&&r.catch)r.catch(()=>{})}catch(e){}afMicPaint();return}if(!P||!(await vcEnable())||!$('afQt')||AFM.on)return;const my=AFM.on=Date.now()+Math.random(),wait=ms=>{if(AFM.end)return;clearTimeout(AFM.tm);AFM.tm=setTimeout(()=>{if(AFM.on===my)afMicOff()},ms)};AFM.base=AFX.draft.trim();afMicPaint();
 try{const L=[await P.addListener('partialResults',d=>{const m=d&&Array.isArray(d.matches)&&d.matches[0],q=$('afQt');if(AFM.on!==my||!q||typeof m!=='string'||!m.trim())return;AFX.draft=q.value=((AFM.base?AFM.base.replace(/[\s,]+$/,'')+', ':'')+m.trim()).slice(0,AFT_Q);wait(15000)}),
   /* последние слова приходят уже после остановки */await P.addListener('listeningState',d=>{if(AFM.on===my&&d&&d.status==='stopped')wait(1500)})];
  if(AFM.on!==my){L.forEach(h=>h.remove());return}AFM.L=L;wait(15000);const r=P.start({language:'ru-RU',maxResults:1,partialResults:true,popup:false});
  if(r&&r.catch)r.catch(()=>{if(AFM.on!==my)return;const none=AFX.draft.trim()===AFM.base;afMicOff();if(none)toast('Слов не слышно. Попробуй ещё раз или напиши')})}
 catch(e){if(AFM.on===my)afMicOff();toast('Не удалось включить микрофон')}}
/* пока диктуют еду, команды тренировки молчат */
if(typeof vcText==='function'){const f=vcText,w=vcWant;vcText=function(){if(AFM.on)return;return f.apply(this,arguments)};vcWant=function(){return!AFM.on&&w()}}
