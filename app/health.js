'use strict';
/* ================= ЗДОРОВЬЕ: весы и браслет (Health Connect) + анализ =================
   Приложения браслетов, часов и весов пишут данные в Health Connect, NookFit их читает.
   Чтение работает только в APK; анализ работает и по ручным замерам. */
const HC=()=>window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.Health;
const HC_READ=['weight','bodyFat','steps','distance','heartRate','restingHeartRate','sleep','oxygenSaturation','calories','totalCalories','workouts'];
const HC_NAMES={weight:'Вес',bodyFat:'Жир',steps:'Шаги',distance:'Расстояние',heartRate:'Пульс',restingHeartRate:'Пульс в покое',sleep:'Сон',oxygenSaturation:'Кислород',calories:'Активные калории',totalCalories:'Калории за день',workouts:'Тренировки'};
const WO_N={running:'Бег',walking:'Ходьба',cycling:'Велосипед',biking:'Велосипед',strengthTraining:'Силовая',traditionalStrengthTraining:'Силовая',hiking:'Поход',swimming:'Плавание',yoga:'Йога',elliptical:'Эллипсоид',rowing:'Гребля',stairClimbing:'Лестница',other:'Тренировка'};
const STEP_GOAL=8000;
let hcBusy=false,hcMsg='';
function hcState(){const h=S.health=S.health||{};h.steps=h.steps||[];h.hr=h.hr||[];h.sleep=h.sleep||[];return h}
const isoDay=d=>new Date(d+'T00:00:00').toISOString();
/* по календарю, а не по 24 часа: в ночь перевода часов сутки длятся 23 или 25 часов, и «вчера» оказывалось позавчера */
const dAgo=n=>{const d=new Date(Date.now());d.setDate(d.getDate()-n);return ds(d)};
const fmH=m=>m?Math.floor(m/60)+' ч '+String(Math.round(m%60)).padStart(2,'0')+' мин':'—';
async function hcConnect(){const H=HC();if(!H){toast('Это работает в приложении на телефоне');return}
 try{const a=await H.isAvailable();if(!a.available){sheet(`<h2>Health Connect не найден</h2><div class="mut">На Android 14 и новее он встроен (Настройки → Безопасность и конфиденциальность → Health Connect). На старых версиях установи «Health Connect» из Google Play и вернись сюда.</div><button class="btn" data-close style="margin-top:14px">Понятно</button>`);return}
  const t0=Date.now(),st=await H.requestAuthorization({read:hcNeed(),write:[]});const h=hcState(),got=(st.readAuthorized||[]).length,left=(st.readDenied||[]).length;
  /* после двух отказов Android окно больше не показывает и сразу возвращает отказ: тогда сами открываем разрешения NookFit */
  const noWin=left>0&&Date.now()-t0<1500;
  if(!got){if(noWin){await hcOpenPerm();return}
   sheet(`<h2>Доступ не выдан</h2><div class="mut">Без него шаги, сон, пульс и вес не обновляются. Открой доступ и включи всё для NookFit.</div><button class="btn" id="hcOpenSet" style="margin-top:14px">Открыть доступ</button><button class="btn sec" data-close style="margin-top:10px">Позже</button>`,el=>el.querySelector('#hcOpenSet').onclick=()=>{closeSheet();hcOpenPerm()});return}
  if(noWin)await hcOpenPerm();
  HCR.raw=[];h.on=true;save();await hcSync(true)}catch(e){toast('Health Connect: '+(e.message||'ошибка'))}}
/* разрешения именно NookFit в Health Connect; где такого экрана нет — общий экран Health Connect. После возврата данные читаются сами */
let hcWait=false;
async function hcOpenPerm(){const H=HC();if(!H)return;hcWait=true;const P=Capacitor.Plugins.HcPerm;
 try{await P.open()}catch(e){try{await H.openHealthConnectSettings()}catch(e2){hcWait=false;toast('Не получилось открыть настройки');return}}
 toast('Включи всё для NookFit и вернись сюда')}
async function hcReturn(){hcWait=false;const h=hcState();if(!h.on)try{const a=await HC().checkAuthorization({read:hcNeed(),write:[]});if((a.readAuthorized||[]).length){h.on=true;save()}}catch(e){}
 if(h.on)await hcSync(true)}
/* разбор сырых записей: вынесено отдельно, чтобы проверять автотестами */
function hcParseSleep(samples){
 /* 1) каждая запись -> отрезок сна с минутами по фазам */
 const ss=samples.map(s=>{const o={s:new Date(s.startDate).getTime(),e:new Date(s.endDate).getTime(),sd:s.startDate,ed:s.endDate,src:s.sourceName||'',deep:0,light:0,rem:0,awake:0,tl:[]};
  if(s.stages&&s.stages.length)s.stages.forEach(g=>{const m=g.durationMinutes||0;{const a=Date.parse(g.startDate),b=Date.parse(g.endDate);if(a&&b>a)o.tl.push([a,b,g.stage==='deep'?'d':g.stage==='rem'?'r':g.stage==='awake'||g.stage==='inBed'?'a':'l'])}if(g.stage==='deep')o.deep+=m;else if(g.stage==='rem')o.rem+=m;else if(g.stage==='awake'||g.stage==='inBed')o.awake+=m;else o.light+=m});
  else if(s.sleepState==='awake'||s.sleepState==='inBed')o.awake+=s.value||0;else o.light+=s.value||0;
  o.sum=o.deep+o.light+o.rem+o.awake;o.staged=o.deep+o.rem>0;return o}).filter(o=>o.e>o.s).sort((x,y)=>x.s-y.s);
 /* 2) одну и ту же ночь могут записать два приложения (или запись продублирована): из пересекающихся по времени берём одну, самую подробную.
    Источник берётся целиком: если браслет разбил ночь на части, нужны все его части, а не одна (раньше из 8 часов оставалось 4) */
 const groups=L=>{const g=[];let c=null;L.forEach(o=>{if(c&&o.s<c.e-6e4){c.items.push(o);c.e=Math.max(c.e,o.e)}else g.push(c={e:o.e,items:[o]})});return g};
 const one=c=>c.items.slice().sort((x,y)=>(y.staged-x.staged)||(y.sum-x.sum))[0];
 const best=c=>{const by={};c.items.forEach((o,i)=>(by[o.src||'#'+i]=by[o.src||'#'+i]||[]).push(o));const V=Object.values(by).map(L=>{const p=groups(L).map(one);return{p,sum:p.reduce((a,o)=>a+o.sum,0),st:p.some(o=>o.staged)}}),mx=Math.max(...V.map(v=>v.sum));
  /* фазы важнее, но не ценой половины ночи */V.forEach(v=>{v.ok=v.st&&v.sum>=mx*.6});return V.sort((x,y)=>(y.ok-x.ok)||(y.sum-x.sum))[0].p};
 const keep=[].concat(...groups(ss).map(best));
 /* 3) по ночам. Ночь — это утро, когда проснулся: отрезок, начатый и законченный вечером, относится уже к следующему дню,
    если ночь после него продолжилась (перерыв до 3 часов, а у заснувшего после 21:00 до 6) или он сам длиной с ночь. Иначе это дневной сон своего дня: полтора часа вечером были «всей ночью» следующего утра, с оценкой 30.
    Своей ночи у дня нет — такой сон не показываем: ночью он не был.
    «Заснул» и «проснулся» — от самой длинной части ночи и того, что рядом с ней (перерыв до 3 часов); дневной сон входит в сумму, но время подъёма не сдвигает */
 const days={},eve=o=>{const a=new Date(o.s),b=new Date(o.e);return b.getHours()>=18&&a.getHours()>=18&&ds(a)===ds(b)};keep.sort((x,y)=>x.s-y.s);
 for(let i=keep.length-1;i>=0;i--){const o=keep[i],q=keep[i+1];o.ev=eve(o);if(o.ev)o.nx=!!q&&q.s-o.e<(new Date(o.s).getHours()<21?3:6)*36e5&&(!q.ev||q.nx)||o.sum>=240;const t=new Date(o.e);if(o.nx)t.setDate(t.getDate()+1);const d=ds(t);(days[d]=days[d]||[]).push(o)}
 for(const d in days)if(days[d].every(o=>o.ev&&!o.nx))delete days[d];
 return Object.keys(days).map(d=>{const L=days[d].sort((x,y)=>x.s-y.s);let a=L.reduce((p,o,i)=>o.sum>L[p].sum?i:p,0),b=a;while(a>0&&L[a].s-L[a-1].e<3*36e5)a--;while(b<L.length-1&&L[b+1].s-L[b].e<3*36e5)b++;
  const n={d,min:0,deep:0,light:0,rem:0,awake:0,start:L[a].sd,end:L[b].ed,s:L[a].s,tl:[],len:0,nap:0};
  /* для целей ко времени края строже: самая длинная часть и то, что отделено от неё не больше чем на час. Утренняя дрёма и вечерний сон подъём и отбой не сдвигают */{const g=L.reduce((p,o,i)=>o.sum>L[p].sum?i:p,0);let x=g,y=g;while(x>a&&L[x].s-L[x-1].e<=36e5)x--;while(y<b&&L[y+1].s-L[y].e<=36e5)y++;if(x>a)n.gs=L[x].sd;if(y<b)n.ge=L[y].ed}
  L.forEach((o,i)=>{n.len+=(o.e-o.s)/6e4;if(i<a||i>b)n.nap+=Math.min(o.deep+o.light+o.rem,(o.e-o.s)/6e4);else n.tl=n.tl.concat(o.tl);['deep','light','rem','awake'].forEach(k=>n[k]+=o[k])});return n})
 /* сон не может быть длиннее самих записей */
 .map(n=>{const span=n.len,tot=n.deep+n.light+n.rem+n.awake;if(tot>span*1.02&&tot>0){const k=span/tot;['deep','light','rem','awake'].forEach(x=>n[x]*=k)}
  n.staged=n.deep+n.rem>0;n.tl=n.tl.sort((a,b)=>a[0]-b[0]).map(x=>[Math.round((x[0]-n.s)/6e4),Math.max(1,Math.round((x[1]-x[0])/6e4)),x[2]]);if(!n.tl.length)delete n.tl;n.min=Math.round(n.deep+n.light+n.rem);['deep','light','rem','awake'].forEach(k=>n[k]=Math.round(n[k]));if(n.nap>0)n.nap=Math.round(n.nap);else delete n.nap;delete n.s;delete n.len;return n}).filter(n=>n.min>=60).sort((a,b)=>a.d<b.d?-1:1)}
function hcParseHr(samples,nights,age,wos){const by={};const inWo=t=>(wos||[]).some(w=>t>=w[0]-3e5&&t<=w[1]+18e5);const mx=220-(age||35);samples.forEach(s=>{const v=s.value;if(!(v>25&&v<240))return;const d=ds(new Date(s.startDate));const n=by[d]=by[d]||{d,sum:0,n:0,min:999,max:0,last:0,lastT:'',all:[],hrs:{},sl:[],z:[0,0,0,0,0],zm:[0,0,0,0,0],pt:0};n.sum+=v;n.n++;{const t0=Date.parse(s.startDate);if(!inWo(t0)){n.all.push(v);n.hrs[new Date(t0).getHours()]=1}}const p=v/mx;const zi=p<.6?0:p<.7?1:p<.8?2:p<.9?3:4;n.z[zi]++;
  const tt=Date.parse(s.startDate);const gap=n.pt?Math.min(5,Math.max(0,(tt-n.pt)/6e4)):1;n.pt=tt;n.zm[zi]+=gap;
  const ng=(nights||[]).find(x=>x.d===d);if(ng&&s.startDate>=ng.start&&s.startDate<=ng.end)n.sl.push(v);n.min=Math.min(n.min,v);n.max=Math.max(n.max,v);if(s.startDate>=n.lastT){n.lastT=s.startDate;n.last=v}});
 /* пульс в покое считаем сами: среднее по самым спокойным 20% замеров во сне, а если сна нет, по 10% за день */
 const low=(a,f)=>{if(a.length<5)return null;const s=a.slice().sort((x,y)=>x-y);const k=Math.max(3,Math.round(s.length*f));return Math.round(s.slice(0,k).reduce((x,y)=>x+y,0)/k)};
 return Object.values(by).map(n=>({d:n.d,n:n.n,avg:Math.round(n.sum/n.n),min:Math.round(n.min),max:Math.round(n.max),last:Math.round(n.last),lastT:n.lastT,calc:low(n.sl,.2)||((Object.keys(n.hrs).length>=8&&n.all.length>=40)||(Object.keys(n.hrs).length>=2&&n.all.length>=30)?low(n.all,.1):null),cover:Object.keys(n.hrs).length,zones:n.z.map(x=>Math.round(x/n.n*100)),zmin:n.zm.map(x=>Math.round(x))})).sort((a,b)=>a.d<b.d?-1:1)}
const hcTail=r=>r.slice(-3).map(x=>[String(x.endDate||x.startDate).slice(5,16),typeof x.value==='number'?Math.round(x.value*10)/10:x.value,x.sourceName||'']);
let hcLastRun=0;
/* сырой пульс источника за сегодня и вчера с последнего чтения: свои замеры с датчика пересчитываются вместе с ним, без нового чтения (hrOwnApply) */
const HCR={raw:[]};
/* всё, что чтение может поменять и что видно на экранах или уходит в облако: не изменилось — не отправляем и не перерисовываем */
const hcSig=()=>{const h=hcState();return JSON.stringify([S.meas,h.steps,h.sleep,h.hr,h.kcal,h.wo,h.spo2,h.spo2D,h.hh,h.arc,!!h.noAcc])};
/* день, посчитанный по большему числу замеров, на обрывок не меняем: свои замеры старше полутора суток прорежены (hrOwnTrim). Края дня только расширяются */
function hrJoin(prev,next){const by={},lim=dAgo(14);(prev||[]).forEach(x=>{if(x.d>=lim)by[x.d]=x});next.forEach(n=>{if(n.d<lim)return;const o=by[n.d];by[n.d]=o&&(o.n!=null?o.n>n.n*1.1:(o.cover||0)>(n.cover||0))?Object.assign({},o,{min:Math.min(o.min||n.min,n.min),max:Math.max(o.max||0,n.max)},n.lastT>(o.lastT||'')?{last:n.last,lastT:n.lastT}:{}):n});return Object.values(by).sort((a,b)=>a.d<b.d?-1:1)}
/* 6.28: сначала всё читаем, потом разом записываем. Чтение идёт десятки обращений, и за это время ответ облака мог заменить S: прочитанное уходило в старую копию и терялось.
   Возвращает true, если данные изменились или обновление просил человек */
async function hcSync(loud,force){const H=HC(),h0=hcState();if(!H||!h0.on||hcBusy)return false;
 /* в свёрнутом виде система не даёт читать данные здоровья: пустой ответ затирал бы сон и шаги; подряд без нужды тоже не читаем */
 if(!loud&&(document.hidden||(!force&&Date.now()-hcLastRun<15000)))return false;hcLastRun=Date.now();hcBusy=true;hcMsg='Обновляю…';renderHealth();
 const diag={at:Date.now(),types:{},auth:null};
 try{const end=new Date().toISOString();
  try{diag.auth=await H.checkAuthorization({read:hcNeed(),write:[]})}catch(e){diag.authErr=String(e.message||e)}
  /* доступа нет ни к чему: проверка доступа одна и дешёвая, опрашивать показатели и отправлять то же самое в облако незачем */
  if(diag.auth&&!(diag.auth.readAuthorized||[]).length&&(diag.auth.readDenied||[]).length){const h=hcState(),was=!!h.noAcc;h.noAcc=true;h.diag=diag;hcMsg='Нет доступа: данные не обновляются';if(!was){save();render()}if(loud)toast('Нет доступа к данным здоровья');return!was}
  const rd=async(t,start,limit,end2,desc)=>{if(hcOffT(t)){diag.types[t]={n:0,off:1};return[]}try{const r=(await H.readSamples({dataType:t,startDate:start,endDate:end2||end,limit:limit||1000,ascending:!desc})).samples||[];
    diag.types[t]={n:r.length,from:start,last:r.length?r[r.length-1].endDate||r[r.length-1].startDate:null,src:[...new Set(r.map(x=>x.sourceName).filter(Boolean))].slice(0,4),tail:hcTail(r)};return r}
   catch(e){diag.types[t]={n:0,err:String(e.message||e).slice(0,120)};return[]}};
  const agg=async(t,start,a)=>{if(hcOffT(t))return[];try{const r=(await H.queryAggregated({dataType:t,startDate:start,endDate:end,bucket:'day',aggregation:a})).samples||[];diag.agg=diag.agg||{};diag.agg[t]=r.slice(-3).map(x=>[String(x.startDate).slice(0,10),x.values?x.values:Math.round(x.value||0)]);return r}catch(e){diag.types[t+'Agg']={n:0,err:String(e.message||e).slice(0,120)};return[]}};
  /* 5.47: отказ в чтении — это не «данных нет». Раньше при отказе шаги, сон и калории за 14 дней затирались пустотой */
  /* выключенный пользователем показатель тоже не читаем и старое не стираем */
  const bad=t=>hcOffT(t)||!!((diag.types[t]&&diag.types[t].err)||(diag.types[t+'Agg']&&diag.types[t+'Agg'].err)),lim14=dAgo(14);
  /* ---- чтение ---- */
  const rW=await rd('weight',isoDay(dAgo(90)),500),rF=await rd('bodyFat',isoDay(dAgo(90)),500);
  const st=await agg('steps',isoDay(dAgo(13)),'sum');const di=await agg('distance',isoDay(dAgo(13)),'sum');
  diag.types.steps={n:st.filter(x=>x.value>0).length};diag.types.distance={n:di.filter(x=>x.value>0).length};
  const rS=await rd('sleep',isoDay(dAgo(14)),3000);
  /* сырой пульс: обычно только сегодня и вчера, все 14 дней — по просьбе человека и раз в 6 часов (часы могли дописать прошлые дни позже) */
  const full=!!(loud||force||!h0.hr.length||Date.now()-(h0.full||0)>6*36e5),k0=full?13:1,since=dAgo(k0);
  /* пульс читаем по дням: одним запросом за 14 дней упирались в предел числа записей, и свежие замеры (сегодня) отрезались */
  let hrRaw=[];{const src=new Set();let err='';for(let k=k0;k>=0;k--){const a=isoDay(dAgo(k)),b=k?isoDay(dAgo(k-1)):end;let from=a,part=[],guard=0,pages=[];
     /* хранилище отдаёт записи порциями: читаем дальше с последней записи, пока порция не станет неполной (тренировка пишет пульс каждую секунду, и день не помещался в одну порцию) */
     do{part=await rd('heartRate',from,10000,b);const x=diag.types.heartRate||{};if(x.err)err=x.err;(x.src||[]).forEach(q=>src.add(q));pages.push(part.length);if(!part.length)break;hrRaw=hrRaw.concat(part);const lt=Date.parse(part[part.length-1].startDate);if(!(lt>=Date.parse(from)))break;from=new Date(lt+1).toISOString()}while(part.length>=500&&++guard<40);
     if(pages.length>1){diag.hrPages=diag.hrPages||{};diag.hrPages[a.slice(0,10)]=pages}}
   const lastS=hrRaw.length?hrRaw[hrRaw.length-1]:null,dayAgo=Date.now()-864e5,was=((h0.diag||{}).types||{}).heartRate;diag.types.heartRate={n:hrRaw.length,last:lastS?lastS.endDate||lastS.startDate:null,src:[...src].slice(0,4),from:isoDay(since),tail:hcTail(hrRaw),day:hrRaw.filter(s=>Date.parse(s.startDate)>=dayAgo).length};if(!full&&!lastS&&was&&was.n)Object.assign(diag.types.heartRate,{n:was.n,last:was.last,src:was.src});if(err&&!hrRaw.length)diag.types.heartRate.err=err}
  let sb=[];if(!hcOffT('steps'))try{sb=(await H.queryAggregated({dataType:'steps',startDate:isoDay(since),endDate:end,bucket:'hour',aggregation:'sum'})).samples||[]}catch(e){diag.types.stepsHour={n:0,err:String(e.message||e).slice(0,120)}}
  const rA=full&&!hrRaw.length&&!(h0.own||[]).length?await agg('heartRate',isoDay(dAgo(13)),['average','min','max']):[];
  const rh=await rd('restingHeartRate',isoDay(dAgo(13)),200);
  const ka=await agg('calories',isoDay(dAgo(13)),'sum'),kt=await agg('totalCalories',isoDay(dAgo(13)),'sum');
  /* предел отрезает конец списка: читаем с новых, чтобы не потерять сегодняшние */
  let w=null;if(!hcOffT('workouts'))try{w=(await H.queryWorkouts({startDate:isoDay(dAgo(29)),endDate:end,limit:100,ascending:false})).workouts||[];diag.types.workouts={n:w.length,src:[...new Set(w.map(x=>x.sourceName).filter(Boolean))].slice(0,3)}}
  catch(e){diag.types.workouts={n:0,err:String(e.message||e).slice(0,120)}}else diag.types.workouts={n:0,off:1};
  const ox=await rd('oxygenSaturation',isoDay(dAgo(13)),20,null,true);
  /* ---- запись: без единого ожидания, в то состояние, которое есть сейчас ---- */
  const h=hcState();if(!h.on){hcMsg='';return false}const sig=hcSig();let added=0;
  /* вес и жир -> замеры (ручные записи не трогаем) */
  rW.forEach(s=>{if(hcPutMeas('weight',s))added++});rF.forEach(s=>{if(hcPutMeas('fat',s))added++});S.meas.sort((a,b)=>a.date<b.date?-1:1);
  /* шаги и расстояние по дням за 14 дней */
  const km={};if(bad('distance'))h.steps.forEach(x=>km[x.d]=x.km||0);else di.forEach(x=>km[ds(new Date(x.startDate))]=Math.round((x.value||0)/100)/10);
  if(bad('steps'))h.steps=h.steps.filter(x=>x.d>=lim14);else h.steps=st.map(x=>{const d=ds(new Date(x.startDate));return{d,v:Math.round(x.value||0),km:km[d]||0}});
  h.sleep=bad('sleep')?h.sleep.filter(x=>x.d>=lim14):hcParseSleep(rS);
  /* тренировки, записанные браслетом: раньше пульса, их отрезки не годятся для пульса покоя */
  if(w){h.wo=w.map(x=>({t:x.workoutType,s:x.startDate,min:Math.round((x.duration||(Date.parse(x.endDate)-Date.parse(x.startDate))/1000)/60),kcal:x.totalEnergyBurned?Math.round(x.totalEnergyBurned):null,km:x.totalDistance?Math.round(x.totalDistance/100)/10:null,src:x.sourceName})).filter(x=>x.min>0).sort((a,b)=>a.s<b.s?-1:1);woFixApply(h)}
  /* пульс: прочитанное и свои замеры вместе */
  const lim0=Date.parse(isoDay(since)),own=hrOwnSamples().filter(x=>Date.parse(x.startDate)>=lim0);if(own.length)diag.types.heartRate.own=own.length;
  const raw=own.length?hrRaw.concat(own).sort((a,b)=>a.startDate<b.startDate?-1:1):hrRaw;
  let hr=hcParseHr(raw,h.sleep,S.profile.age,hrWoSpans());try{hcHours(raw,sb)}catch(e){}
  if(!hr.length)hr=rA.filter(x=>(x.values&&x.values.average)||x.value).map(x=>({d:ds(new Date(x.startDate)),avg:Math.round((x.values&&x.values.average)||x.value),min:Math.round((x.values&&x.values.min)||0),max:Math.round((x.values&&x.values.max)||0)}));
  if(!bad('heartRate'))hr=hrJoin(h.hr,hr);else if(!full)hr=h.hr.filter(x=>x.d<since).concat(hr);
  const rby={},rBad=bad('restingHeartRate');rh.forEach(s=>rby[ds(new Date(s.startDate))]=Math.round(s.value));
  hr.forEach(x=>{const r=rby[x.d];x.rest=(r&&r>=30&&r<=110&&(x.calc||x.cover>=8||r<=x.avg-10)?r:rBad?x.rest:null)||x.calc||null});
  /* пульс не прочитался: день, где раньше замеров было больше, не меняем на обрывок из своих замеров */
  if(bad('heartRate')){const by={};hr.forEach(x=>by[x.d]=x);h.hr.forEach(o=>{const n=by[o.d];if(o.d<lim14)return;if(!n)by[o.d]=o;else if((o.cover||0)>(n.cover||0))by[o.d]=Object.assign({},o,{min:Math.min(o.min||n.min,n.min),max:Math.max(o.max||0,n.max)},n.lastT>(o.lastT||'')?{last:n.last,lastT:n.lastT}:{})});hr=Object.values(by).sort((a,b)=>a.d<b.d?-1:1)}
  else{const y=isoDay(dAgo(1));HCR.raw=hrRaw.filter(s=>Date.parse(s.startDate)>=Date.parse(y));if(full)h.full=Date.now()}
  h.hr=hr;
  /* калории по дням */
  const kby={};ka.forEach(x=>{const d=ds(new Date(x.startDate));(kby[d]=kby[d]||{d}).act=Math.round(x.value||0)});kt.forEach(x=>{const d=ds(new Date(x.startDate));(kby[d]=kby[d]||{d}).total=Math.round(x.value||0)});
  if(bad('calories'))h.kcal=(h.kcal||[]).filter(x=>x.d>=lim14);else h.kcal=Object.values(kby).filter(x=>x.act>0||x.total>0).sort((a,b)=>a.d<b.d?-1:1);diag.types.calories={n:h.kcal.filter(x=>x.act>0).length};diag.types.totalCalories={n:h.kcal.filter(x=>x.total>0).length};
  if(!bad('oxygenSaturation')){const t=x=>Date.parse(x.endDate||x.startDate)||0,o=ox.reduce((p,x)=>!p||t(x)>t(p)?x:p,null);h.spo2=o?Math.round(o.value):null;h.spo2D=o?ds(new Date(t(o))):null}
  if(typeof kcalFix==='function')kcalFix();try{hcArc()}catch(e){}h.last=Date.now();
  /* h.last — когда считали, h.read — когда хоть что-то реально прочитали */
  h.noAcc=diag.auth?!(diag.auth.readAuthorized||[]).length&&(diag.auth.readDenied||[]).length>0:(L=>L.length>0&&L.every(bad))(['weight','steps','sleep','heartRate'].filter(t=>!hcOffT(t)));if(!h.noAcc)h.read=h.last;diag.took=Date.now()-diag.at;diag.hrDays=h.hr.slice(-3).map(x=>({d:x.d,avg:x.avg,rest:x.rest,calc:x.calc,cover:x.cover,last:x.last,lastT:x.lastT}));diag.nights=h.sleep.slice(-2).map(n=>({d:n.d,start:n.start,end:n.end,min:n.min}));diag.today={steps:(h.steps.find(x=>x.d===today())||{}).v,kcal:h.kcal.find(x=>x.d===today())||null,hr:h.hr.find(x=>x.d===today())||null};h.diag=diag;hcMsg=h.noAcc?'Нет доступа: данные не обновляются':'';
  const ch=!!loud||sig!==hcSig();if(ch)save();else persist();
  if(loud)toast(h.noAcc?'Нет доступа к данным здоровья':added?`Из весов добавлено записей: ${added}`:'Данные обновлены');if(ch&&typeof render==='function')render();return ch}
 catch(e){hcMsg='Не получилось прочитать данные: '+String(e.message||e).slice(0,80);hcState().diag=diag;return false}finally{hcBusy=false;hcLastRun=Date.now();renderHealth();srcPaint()}}

/* ---------- анализ ---------- */
const avgOf=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
/* 5.39: пульс покоя не берём из дня, где браслет записал только тренировку или прогулку (минимум за день 75+ или «покой» 90+):
   иначе 19.12 давал «покой 90», и «Пульс покоя» в Анализе выходил 70 при обычных 51–63 */
function restHr(x){if(!x||!x.rest)return null;if(x.rest>=90||(x.min&&x.min>=75))return null;return x.rest}
/* отрезки тренировок (свои и записанные браслетом): замеры в них не годятся для пульса покоя */
function hrWoSpans(){const a=[];(S.hist||[]).forEach(h=>{if(h.ts&&h.dur)a.push([h.ts-h.dur*1000,h.ts])});((S.health&&S.health.wo)||[]).forEach(w=>{const t=Date.parse(w.s);if(t)a.push([t,t+(w.min||0)*6e4])});return a}
/* старые записи сна: не длиннее времени от засыпания до подъёма */
function sleepFix(){const h=S.health;if(!h||!h.sleep)return;h.sleep.forEach(n=>{const span=(Date.parse(n.end)-Date.parse(n.start))/6e4+(n.nap||0);const tot=(n.deep||0)+(n.light||0)+(n.rem||0)+(n.awake||0);if(span>0&&(tot>span*1.02||n.min>span*1.02)){const k=span/Math.max(tot,n.min);['deep','light','rem','awake'].forEach(x=>n[x]=Math.round((n[x]||0)*k));n.min=Math.min(Math.round(span),tot>0?n.deep+n.light+n.rem:Math.round(n.min*k))}});
 (h.hr||[]).forEach(x=>{if(x.rest&&x.cover==null&&(x.rest>90||x.rest>=x.avg-3))x.rest=null})}
function sleepScore(n){if(!n)return null;const h=n.min/60;let s=h>=7&&h<=9?60:h<7?Math.max(0,60-(7-h)*22):Math.max(40,60-(h-9)*10);
 if(n.staged){const dp=n.deep/n.min,rm=n.rem/n.min;s+=dp>=.15?16:dp>=.1?10:dp>=.05?5:0;s+=!(n.rem>0)?8:rm>=.18?12:rm>=.12?8:rm>=.06?4:0}else s+=18;
 const aw=n.awake||0;s+=aw<=15?12:aw<=40?7:aw<=70?3:0;return Math.max(0,Math.min(100,Math.round(s)))}
const scoreWord=s=>s>=85?'отлично':s>=70?'хорошо':s>=55?'средне':'плохо';
const scoreCol=s=>s>=70?'var(--ok)':s>=55?'var(--warn)':'var(--bad)';
function fatCat(f,sex){const T=sex==='f'?[21,33,39]:[8,20,25];return f<T[0]?'очень низкий':f<T[1]?'норма':f<T[2]?'повышен':'высокий'}
function healthReport(){const h=hcState();const td=today();const R={cards:[],tips:[]};
 /* сон */
 const sl=nightsLast(8);const last=sl[sl.length-1];
 if(last){const sc=sleepScore(last);const av=avgOf(sl.map(n=>n.min));const t=[];
  if(last.min<360)t.push('Меньше 6 часов сна: сегодня тренируйся легче или возьми только велик. Мышцы и вес уходят лучше, когда спишь 7–9 часов.');
  else if(last.min<SLEEP_LOW)t.push(sc>=85?'Сон качественный, но короче 7 часов. Попробуй лечь на 30–40 минут раньше.':'Сна чуть меньше нормы. Попробуй лечь на 30–40 минут раньше.');
  else t.push('По длительности сон в норме, организм восстановился.');
  if(last.staged){const dp=Math.round(last.deep/last.min*100);if(dp<10)t.push(`Глубокого сна мало (${dp}%). Помогают: прохладная спальня, без экрана и еды за час до сна, без кофе после обеда.`);else if(dp>=15)t.push(`Глубокий сон ${dp}%: хороший показатель, это главное время восстановления мышц.`)}
  if(last.awake>40)t.push(`Ночью ты не спал около ${last.awake} мин. Частые пробуждения бывают от духоты, алкоголя и плотного ужина.`);
  const slT=sl.filter(n=>n.start);if(slT.length>=4){const st=slT.map(n=>{const x=new Date(n.start);let m=x.getHours()*60+x.getMinutes();if(m<720)m+=1440;return m});const sp=Math.max(...st)-Math.min(...st);if(sp>90)t.push('Ты ложишься в разное время (разброс больше 1,5 часа). Постоянное время отбоя заметно улучшает сон.')}
  if(av&&av<400&&sl.length>=3)t.push(`В среднем за неделю ${fmH(av)}. Хронический недосып повышает аппетит и мешает худеть.`);
  R.cards.push({k:'sleep',ico:'😴',n:'Сон',v:fmH(last.min),sub:`оценка ${sc} из 100 · ${scoreWord(sc)}`,col:scoreCol(sc),score:sc,night:last,week:sl,tips:t})}
 /* шаги */
 const st7=stepsLast(7),stPrev=stepsLast(7,7).filter(x=>x.v>0),SG=hlGoals().steps;
 if(st7.some(x=>x.v>0)){const av=stepsAvg(st7);const pv=stPrev.length>=4?stepsAvg(stPrev):null;const hit=st7.filter(x=>x.v>=SG).length;const t=[];
  if(av<4000)t.push(`В среднем ${av.toLocaleString('ru-RU')} шагов в день: это мало. Для похудения шаги важны не меньше тренировок. Начни с +1 500 шагов в день: 15 минут пешком после еды.`);
  else if(av<SG)t.push(`В среднем ${av.toLocaleString('ru-RU')} шагов в день. До цели ${SG.toLocaleString('ru-RU')} не хватает около ${Math.round((SG-av)/100)} минут ходьбы в день.`);
  else t.push(`В среднем ${av.toLocaleString('ru-RU')} шагов в день: цель выполняется, это около ${Math.round(av*.045)} ккал в день дополнительно.`);
  if(pv){const ch=Math.round((av-pv)/Math.max(1,pv)*100);if(ch>=10)t.push(`Ты ходишь на ${ch}% больше, чем неделей раньше. Так держать!`);else if(ch<=-15)t.push(`Шагов на ${-ch}% меньше, чем неделей раньше.`)}
  const low=st7.filter(x=>x.d!==td&&x.v>0&&x.v<2500).length;if(low>=2)t.push(`${low} дня почти без движения. В дни без тренировки добавь прогулку 30 минут.`);
  const tdS=stepsDay(td);
  R.cards.push({k:'steps',ico:'👟',n:'Шаги',v:tdS.v.toLocaleString('ru-RU'),sub:`сегодня${tdS.km?' · '+num(tdS.km)+' км':''} · среднее ${av.toLocaleString('ru-RU')}`,avg:av,col:av>=SG?'var(--ok)':av>=5000?'var(--warn)':'var(--bad)',week:st7,hit,tips:t})}
 /* пульс */
 const hr=h.hr.filter(x=>x.d>=dAgo(6));const hL=hr[hr.length-1];
 if(hL){const rNow=restHr(hL);const rb=restBase(),base=rb?Math.round(rb):null;const t=[];
  if(rNow){if(rNow<60)t.push(`Пульс в покое ${rNow}: как у тренированного человека.`);else if(rNow<=75)t.push(`Пульс в покое ${rNow}: норма. По мере тренировок он будет снижаться, это признак роста выносливости.`);else t.push(`Пульс в покое ${rNow}: выше желаемого (до 75). Регулярный велотренажёр 3 раза в неделю обычно снижает его на 5–10 ударов за 2–3 месяца.`);
   if(base&&hL.d>=dAgo(1)&&rNow-base>=7)t.push(`${hL.d===td?'Сегодня':'Вчера'} пульс в покое на ${rNow-base} выше обычного. Так бывает при недосыпе, стрессе или начале простуды: снизь нагрузку.`)}
  if(!rNow)t.push('Пульса покоя нет: устройство передало пульс только за короткие отрезки (обычно это тренировки). Включи «Пульс в фоне» в «Аккаунт» → «Мои устройства»: после получаса замеров появится оценка, а после ночи точное значение.');
  const age=S.profile.age||35;const mx=220-age;t.push(`Твои зоны для велотренажёра: жиросжигание ${Math.round(mx*.6)}–${Math.round(mx*.7)}, кардио ${Math.round(mx*.7)}–${Math.round(mx*.8)} ударов в минуту.`);
  if(hL.max>mx*.95)t.push(`Максимум за день ${hL.max}: близко к пределу (${mx}). Если это не интенсивная тренировка, следи за самочувствием.`);
  R.cards.push({k:'hr',ico:'❤️',n:'Пульс',v:(rNow||hL.avg)+'',sub:`${rNow?'в покое':'средний за замеры, покоя нет'}${hL.d===td?'':' · '+dshort(hL.d)} · ${hL.min&&hL.max?'за день '+hL.min+'–'+hL.max:'среднее '+hL.avg}`,col:!rNow||rNow<=75?'var(--ok)':rNow<=85?'var(--warn)':'var(--bad)',week:hr,tips:t})}
 /* расход калорий: свой расчёт (обмен + шаги + тренировки), данные браслета как справка */
 {const b=dayBurn(td);const kc=(h.kcal||[]).filter(x=>x.d>=dAgo(6));const wk=[];for(let i=6;i>=0;i--){const d=dAgo(i);const x=dayBurn(d);wk.push({d,v:x.total,b:x})}const t=[];
  t.push(`Сегодня: основной обмен ${b.bmr.toLocaleString('ru-RU')} + шаги ${b.steps} + тренировки ${b.wo} = ${b.total.toLocaleString('ru-RU')} ккал. Расход растёт в течение дня: к основному обмену прибавляются шаги и тренировки.`);t.push('Основной обмен посчитан по весу, росту, возрасту и полу.');
  {const fg=typeof foodGoals==='function'?foodGoals().kcal:0,nf=x=>x.toLocaleString('ru-RU');/* совет и цель в «Питании» — одно и то же число */
   if(fg)t.push(S.profile.goal==='lose'?`Чтобы худеть, держись цели из «Питания»: ${nf(fg)} ккал в день.${fg<b.bmr?' Это ниже основного обмена ('+nf(b.bmr)+'): так долго есть не стоит, подними цель.':' Ниже основного обмена ('+nf(b.bmr)+') не опускайся.'}`:`Цель из «Питания»: ${nf(fg)} ккал в день.`)}
  const bk=kc.find(x=>x.d===td);if(bk&&(bk.total||bk.act))t.push(`Устройство за сегодня насчитало: ${bk.total?bk.total.toLocaleString('ru-RU')+' ккал всего':''}${bk.total&&bk.act?', ':''}${bk.act?bk.act+' активных':''}.`);
  t.push('Калории за тренировку считаются по пульсу, весу, возрасту и полу, а без пульса по типу нагрузки. Это оценка с точностью 10–20%.');
  R.cards.push({k:'kcal',ico:'🔥',n:'Расход за день',v:b.total.toLocaleString('ru-RU'),sub:`ккал · тренировки ${b.wo} · шаги ${b.steps}`,col:'var(--acc)',week:wk,tips:t})}
 /* кардиобаллы */
 {const L=loadWeek();if(L.total>0||hr.length){const t=[];t.push(L.total>=100?`${L.total} баллов за 7 дней: недельная норма нагрузки на сердце выполнена.`:`${L.total} из 100 баллов за 7 дней. До нормы не хватает примерно ${Math.round((100-L.total)/.667)} минут в зоне жиросжигания${typeof careful==='function'&&careful()?'. Набирай их спокойной ходьбой или ровным темпом, высокая зона пульса тебе не нужна; нагрузку согласуй с врачом.':' или '+Math.round((100-L.total)/1.333)+' минут в высокой зоне.'}`);
  t.push('Баллы начисляются за каждую минуту с повышенным пульсом: 60–80% от максимума дают 0,67 балла, выше 80% дают 1,33. 100 баллов равны 150 минутам умеренной нагрузки в неделю, это рекомендация ВОЗ.');
  t.push(`Твой максимум пульса ${220-(S.profile.age||35)}. Баллы идут от ${Math.round((220-(S.profile.age||35))*.6)} ударов в минуту.`);
  R.cards.push({k:'load',ico:'⚡',n:'Кардиобаллы',v:String(L.total),sub:'из 100 за 7 дней',col:L.total>=100?'var(--ok)':L.total>=50?'var(--warn)':'var(--bad)',week:L.days,tips:t})}}
 /* тренировки, записанные браслетом */
 const wo=(h.wo||[]).filter(x=>x.s.slice(0,10)>=dAgo(29));if(wo.length){const w7=wo.filter(x=>ds(new Date(x.s))>=dAgo(6));const mins=w7.reduce((a,x)=>a+x.min,0);const t=[];
  t.push(mins>=150?`За неделю ${mins} минут активности на устройстве: норма ВОЗ (150 минут) выполнена.`:`За неделю ${mins} минут активности на устройстве. Ориентир ВОЗ: 150 минут в неделю.`);
  t.push('Здесь то, что ты запускал на самом устройстве. Тренировки из NookFit в этот список не входят, они в «Завершённых тренировках».');
  R.cards.push({k:'wo',ico:'⌚',n:'С устройства',v:String(w7.length),sub:`тренировок за неделю · ${mins} мин`,col:'var(--acc)',list:wo.slice().reverse().slice(0,12),tips:t})}
 /* состав тела (работает и по ручным замерам) */
 const w=curWeight();if(w){const b=bmi();const f=lastM('fat')!=null?lastM('fat'):navyFat();const t=[];const G=S.settings.goalWeight;const p=S.profile;
  /* темп и срок те же, что на экране «Цель» */
  const gT=typeof glTrend==='function'?glTrend():null,rate=gT?gT.wk:null;
  if(b)t.push(`ИМТ ${num(b.toFixed(1))}: ${bmiCat(b)}. ${b>=25?'Здоровый вес для твоего роста: до '+Math.round(24.9*(p.height/100)**2)+' кг.':'Вес в здоровом диапазоне.'}`);
  if(f!=null){t.push(`Жир ${Math.round(f)}%: ${fatCat(f,p.sex)}. Это около ${num((w*f/100).toFixed(1))} кг жира и ${num((w*(1-f/100)).toFixed(1))} кг сухой массы.`)}
  if(rate!=null){if(rate<-1.1)t.push(`Вес уходит по ${num(Math.abs(rate).toFixed(1))} кг в неделю: быстрее безопасного темпа. Добавь еды, особенно белка, чтобы не терять мышцы.`);else if(rate<=-.3)t.push(`Темп ${num(Math.abs(rate).toFixed(1))} кг в неделю: идеальный для похудения без потери мышц.`);else if(rate<.2)t.push(p.goal==='lose'?'Вес стоит. Убери 300–400 ккал в день (сладкие напитки, перекусы) или добавь день велика.':'Вес стабилен.');else t.push(`Вес растёт на ${num(rate.toFixed(1))} кг в неделю.${p.goal==='lose'?' Проверь питание: похудение на 80% зависит от него.':''}`);
   if(G&&rate<-.2&&w>G){const wk=glCalc().etaW||Math.ceil((wNow()-G)/Math.abs(rate));t.push(`При таком темпе цель ${num(G)} кг будет примерно через ${wk} нед.`)}}
  else t.push('Взвешивайся раз в неделю утром натощак, тогда появится оценка темпа.');
  t.push(`Белок: ${Math.round((G||w)*1.6)}–${Math.round((G||w)*2)} г в день, чтобы при похудении сохранялись мышцы.`);
  R.cards.push({k:'body',ico:'⚖️',n:'Состав тела',v:num(w)+' кг',sub:(b?'ИМТ '+num(b.toFixed(1)):'')+(f!=null?' · жир '+Math.round(f)+'%':''),col:b&&b<25?'var(--ok)':b&&b<30?'var(--warn)':'var(--bad)',tips:t})}
 /* готовность к тренировке */
 const sc=last&&last.d>=dAgo(1)?sleepScore(last):null;const rN=restNow(),rB=restBase();
 /* штраф за пульс считается один раз целым числом: слагаемые в окне «Готовность» должны давать показанное */
 if(sc!=null||(rN&&rB)){const pen=rN&&rB?Math.round(Math.max(0,rN-rB)*3):0,r=Math.max(10,Math.min(100,(sc!=null?sc:75)-pen));
  R.ready={v:r,t:r>=75?'Готов к полной тренировке':r>=55?'Тренируйся, но без рекордов':'Сегодня лучше лёгкая нагрузка или отдых',/* 6.25: из чего сложилось число, для окна readySheet */sc,night:sc!=null?last:null,rN:rN&&rB?rN:null,rB:rN&&rB?rB:null,pen}}
 R.tips=R.cards.flatMap(c=>c.tips.slice(0,1));return R}

/* ---------- экран ---------- */
function bars(list,val,goal,lab){const mx=Math.max(goal||0,...list.map(val),1);return`<div class="stp">${list.map(x=>`<div><i style="height:${Math.max(3,val(x)/mx*100)}%;${goal&&val(x)>=goal?'background:var(--okF)':''}"></i><span>${lab(x)}</span></div>`).join('')}</div>`}
/* ===== вкладка «Здоровье»: кольца дня, сводка, сетка карточек; всё открывается по нажатию ===== */
const HL_C={kcal:'#f2683c',steps:'#58b947',min:'#3aa0e8'};
function hlGoals(){const g=S.settings.hgoals=S.settings.hgoals||{};return{kcal:g.kcal||500,steps:g.steps||STEP_GOAL,min:g.min||30}}
function hlToday(){const td=today(),b=dayBurn(td),st=stepsDay(td);
 return{kcal:b.steps+b.wo,steps:st.v,km:st.km,min:woMinDay(td),burn:b}}
/* кольцо может идти на второй и третий круг: каждый круг ярче, у конца дуги тень, чтобы было видно, где она сейчас */
const HL_LAP={kcal:['#f2683c','#ff9a3d','#ffd24a','#fff09a'],steps:['#58b947','#8be04e','#d4f25a','#f2ffa0'],min:['#3aa0e8','#4fd0f5','#9af0ff','#d8fbff']};
function hlRings(t,g){const rr=[80,59,38],k=['kcal','steps','min'];return`<svg viewBox="0 0 200 200" width="210" height="210" role="img" aria-label="Кольца дня">${k.map((x,i)=>{const r=rr[i],c=2*Math.PI*r,q=Math.max(0,Math.min(3.999,t[x]/g[x])),lap=Math.floor(q),p=lap?q-lap:q>0?Math.max(.015,q):0,col=n=>HL_LAP[x][Math.min(n,3)];
  const a=(p*360-90)*Math.PI/180,a2=a+.11,hx=(100+r*Math.cos(a2)).toFixed(1),hy=(100+r*Math.sin(a2)).toFixed(1);
  return`<g data-ring="${x}" data-lap="${lap}"><circle cx="100" cy="100" r="${r}" fill="none" stroke="${HL_C[x]}" stroke-opacity=".15" stroke-width="16"/>${lap?`<circle cx="100" cy="100" r="${r}" fill="none" stroke="${col(lap-1)}" stroke-width="16"/><circle cx="${hx}" cy="${hy}" r="8" fill="#000" opacity=".28"/>`:''}${/* ноль — пустое кольцо, без точки */q>0?`<circle cx="100" cy="100" r="${r}" fill="none" stroke="${col(lap)}" stroke-width="16" stroke-linecap="round" stroke-dasharray="${(c*p).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 100 100)"${lap?` style="filter:drop-shadow(0 0 3px ${col(lap)})"`:''}/>`:''}</g>`}).join('')}</svg>`}
function hlMini(vals,col){const mx=Math.max(...vals,1);return`<div class="mini">${vals.map(v=>`<i style="height:${Math.max(8,v/mx*100)}%;${col?'background:'+col:''}${v?'':';opacity:.2'}"></i>`).join('')}</div>`}
function renderHealth(){const box=$('healthBox');if(!box)return;const h=hcState();const nat=!!HC();const R=healthReport();const C=k=>R.cards.find(c=>c.k===k);
 const t=hlToday(),g=hlGoals();const nf=n=>n.toLocaleString('ru-RU');
 const card=(attr,ic,bg,n,v,sub,extra)=>`<button class="hcd" ${attr} style="--c:${bg}"><span class="hci" style="background:${bg}">${ic}</span><b class="hcn">${n}</b><span class="hcv">${v}</span><span class="mut xs">${sub||''}</span>${extra||''}</button>`;
 const none=(k,ic,bg,n,txt)=>card(`data-hn="${k}"`,ic,bg,n,'<span class="mut" style="font-size:15px;font-weight:600">нет данных</span>',txt);
 const warn=R.cards.filter(c=>/warn|bad/.test(c.col)).length;
 let html=`<div class="row" style="margin-top:6px"><h1 class="sp">Здоровье</h1>${h.on?`<button class="pill acc" id="hcNow">${hcBusy?'…':'↻ Обновить'}</button>`:''}<button class="pill" id="hlGoalsB">Цели</button></div>
 <div data-blk="now" data-bn="Сейчас: советы">${typeof nowCard==='function'?nowCard('hl'):''}</div>
 <div data-blk="rings" data-bn="Кольца дня"><button class="hlr" data-hc="kcal" style="width:100%" aria-label="Кольца дня">${hlRings(t,g)}</button>
 <div class="card" style="margin-top:4px"><div class="hl3">
  <button data-hc="kcal"><span class="hk"><i style="background:${HL_C.kcal}"></i>Калории ›</span><b>${nf(t.kcal)}</b><span class="mut xs">/${nf(g.kcal)} ккал</span></button>
  <button data-hx="steps"><span class="hk"><i style="background:${HL_C.steps}"></i>Шаги ›</span><b>${nf(t.steps)}</b><span class="mut xs">/${nf(g.steps)}</span></button>
  <button data-hx="min"><span class="hk"><i style="background:${HL_C.min}"></i>Минуты ›</span><b>${t.min}</b><span class="mut xs">/${g.min} мин</span></button></div>
  <div class="smt" style="grid-template-columns:repeat(3,1fr)">${[['#8b7cf6',t.burn.bmr,'основной обмен'],['#58b947',t.burn.steps,'шаги'],['#f5683c',t.burn.wo,'тренировки']].map(q=>`<button data-hc="kcal" style="--c:${q[0]}"><b>${nf(q[1]||0)}<small> ккал</small></b><span>${q[2]}</span></button>`).join('')}</div><button class="srow" id="hlBurn" data-hc="kcal" style="width:100%;text-align:left;margin-top:8px;padding-bottom:0"><span class="sp">🔥 Всего за день с основным обменом</span><b>${nf(t.burn.total)} ккал</b><span class="mut">›</span></button></div></div>
 <button class="card sgc" id="hlSum" data-blk="sum" data-bn="Сводка по здоровью" style="--c:#19b5a5;display:block;width:100%;text-align:left;margin:10px 0"><div class="row"><span class="sgi">📋</span><div class="sp"><b>Сводка по здоровью</b><div class="mut sm">${R.ready?`Готовность ${R.ready.v} из 100. ${R.ready.t}.`:R.tips.length?'Разбор показателей и советы':'Появится, когда придут данные'}</div></div>${R.ready?`<b style="font-size:26px;color:${scoreCol(R.ready.v)}">${R.ready.v}</b>`:''}<span class="mut">›</span></div>${warn?`<div class="pill" style="margin-top:8px">${warn} ${warn===1?'показатель требует':'показателя требуют'} внимания</div>`:''}</button>
 <div class="hgrid">`;
 let c;
 html+=(c=C('sleep'))?card('data-hc="sleep"','🛏','#8b7cf6','Сон',c.v,dshort(c.night.d)+' · '+scoreWord(c.score),`<div class="qbar"><i style="left:${Math.max(3,Math.min(97,c.score))}%"></i></div>`):none('sleep','🛏','#8b7cf6','Сон','из сторонних данных');
 html+=(c=C('hr'))?card('data-hc="hr"','❤','#f0564f','Пульс',c.v+' <small style="font-size:13px;font-weight:600">уд/мин</small>',c.sub,hlMini(c.week.map(x=>restHr(x)||0),'#f0564f')):none('hr','❤','#f0564f','Пульс','нужно устройство с пульсом');
 html+=h.spo2?card('data-hn="spo2"','O₂','#ef6a5b','Кислород в крови',h.spo2+'%',(h.spo2>=95?'норма':'ниже нормы')+(h.spo2D&&h.spo2D!==today()?' · '+dshort(h.spo2D):'')):none('spo2','O₂','#ef6a5b','Кислород в крови','нужен датчик кислорода');
 {const ws=S.meas.filter(m=>m.weight).slice(-12);const w=ws.length?ws[ws.length-1]:null;const cl=compLast(),bc=cl&&cl.c;
  html+=w?card('data-hc="body"','⚖','#35c26b','Вес',num(w.weight)+' кг',dshort(w.date)+(cl?' · жир '+num(cl.m.fat)+'%'+(cl.m.date!==w.date?' ('+dshort(cl.m.date)+')':''):''),ws.length>1?hlMini(ws.map(x=>x.weight-Math.min(...ws.map(y=>y.weight))+1),'#35c26b'):''):card('data-body="weight" data-x="body"','⚖','#35c26b','Вес','<span class="mut" style="font-size:15px;font-weight:600">нет данных</span>','запиши вес или встань на весы');
  if(bc)html+=card('data-body="score"','🧍','#19b5a5','Оценка тела',bc.score+' <small style="font-size:13px;font-weight:600">из 100</small>',bc.type+' · '+dshort(cl.m.date),`<div class="qbar"><i style="left:${Math.max(3,Math.min(97,bc.score))}%"></i></div>`)}
 html+=(c=C('load'))?card('data-hc="load"','⚡','#8b7cf6','Кардиобаллы',c.v,c.sub,hlMini(c.week.map(x=>x.v),'#8b7cf6')):none('load','⚡','#8b7cf6','Кардиобаллы','нужен пульс или тренировки');
 if((c=C('steps')))html+=card('data-hc="steps"','👟','#58b947','Шаги за неделю',nf(c.avg),'в среднем за день',hlMini(c.week.map(x=>x.v),'#58b947'));
 if(typeof foodSum==='function'){const fs=foodSum(),fg=foodGoals();html+=card('id="homeFood"','🥗','#f2a33c','Питание',`${fs.kcal.toLocaleString('ru-RU')} из ${fg.kcal.toLocaleString('ru-RU')}`,`ккал · белок ${fs.p} г · вода ${litr(fs.water)} л`,`<div class="bar" style="margin-top:auto"><i style="width:${Math.min(100,fs.kcal/fg.kcal*100)}%;background:#f2a33c"></i></div>`)}
 {const rec=recovery();const all=Object.keys(MUS).length,fr=Object.keys(MUS).filter(m=>rec[m]>=90).length;html+=card('data-hgo="rec"','💪','#19b5a5','Мышцы',`${fr} из ${all}`,'свежие, готовы к нагрузке',`<div class="bar" style="margin-top:auto"><i style="width:${fr/all*100}%;background:#19b5a5"></i></div>`)}
 if((c=C('wo')))html+=card('data-hc="wo"','⌚','#3aa0e8','С устройства',c.v,c.sub);
 html+=card('data-hgo="photo"','📸','#e879a6','Фото прогресса',typeof PH!=='undefined'&&PH.list.length?PH.list.length:'<span class="mut" style="font-size:15px;font-weight:600">пока нет</span>','сравнение до и после');
 html+=`</div><div class="card" data-blk="dev" data-bn="Устройства и данные"><h3>Устройства и данные</h3>`;
 {const s=srcOn(),den=s?srcDenied(s):[];if(!s)html+=`<div class="mut sm" style="margin-top:8px">Пульс, сон, шаги и вес могут приходить сами. Выбери, из какого приложения их брать.</div><button class="btn out" id="hcOn" style="margin-top:12px">Выбрать источник</button>`;
 else html+=`<button class="srow" id="hcSrc" style="width:100%;text-align:left">${srcIco(s,40)}<span class="sp"><b>${s.n}</b><span class="mut xs" style="display:block">${esc(hcMsg)||(den.length?'Нет доступа: '+srcNames(den):s.at()?'Обновлено '+hcAgo(s.at()):'Подключено')}</span></span><span class="mut">›</span></button>`}
 html+=`<div class="grid2" style="margin-top:10px"><button class="btn sec s" id="hlScale" style="width:100%">⚖ Взвеситься</button><button class="btn sec s" id="hlMeas" style="width:100%">+ Замер</button></div></div><div class="mut xs" style="text-align:center;margin:8px 0 16px">Это не медицинское заключение.</div>`;
 box.innerHTML=html;box.querySelectorAll('.hgrid>.hcd').forEach(el=>{const d=el.dataset;el.dataset.blk='c_'+(d.x||d.hc||d.hn||d.body||d.hgo||el.id);el.dataset.bn=el.querySelector('.hcn').textContent});const on=(id,f)=>{const e=$(id);if(e)e.onclick=f};
 on('hcOn',()=>openSrc());on('hcSrc',()=>openSrc(srcOn().id));on('hcNow',()=>hcSync(true));
 on('hcOff',async()=>{if(await ask('Отключить сторонние данные? Уже полученные данные останутся.','Отключить')){hcState().on=false;save();renderHealth()}});
 on('hlScale',()=>{if(typeof scaleStart==='function')scaleStart()});on('hlMeas',()=>addMeas());on('hlGoalsB',hlGoalsSheet);
 on('hlSum',()=>{if(typeof openTrends==='function')return openTrends();const R2=healthReport();sheet(`<h2>📋 Сводка по здоровью</h2>${R2.ready?`<div class="rdy"><div class="rdn" style="color:${scoreCol(R2.ready.v)}">${R2.ready.v}</div><div><b>Готовность</b><div class="mut sm">${R2.ready.t}</div></div></div>`:''}
  <div class="list" style="margin-top:8px">${R2.cards.map(c=>`<div class="row" data-hc="${c.k}" style="cursor:pointer"><span style="font-size:22px">${c.ico}</span><div class="sp"><b>${c.n}: <span style="color:${c.col}">${c.v}</span></b><div class="mut sm">${esc(c.tips[0]||'')}</div></div><span class="mut">›</span></div>`).join('')||'<div class="mut">Данных пока нет. Подключи устройство или запиши вес.</div>'}</div><button class="btn" data-close style="margin-top:14px">Закрыть</button>`)})}
function hlGoalsSheet(){const g=hlGoals();sheet(`<h2>Цели на день</h2><div class="mut sm">От них зависят кольца на вкладке «Здоровье».</div>
 <label class="f">Активные калории (шаги и тренировки), ккал</label><input id="hgK" type="number" inputmode="numeric" value="${g.kcal}">
 <label class="f">Шаги</label><input id="hgS" type="number" inputmode="numeric" value="${g.steps}">
 <label class="f">Активность, минут</label><input id="hgM" type="number" inputmode="numeric" value="${g.min}">
 <button class="btn" id="hgOk" style="margin-top:14px">Сохранить</button><button class="btn sec" data-close style="margin-top:10px">Отмена</button>`,el=>el.querySelector('#hgOk').onclick=()=>{const v=id=>Math.max(0,Math.round(+el.querySelector(id).value||0));S.settings.hgoals={kcal:v('#hgK'),steps:v('#hgS'),min:v('#hgM')};save();closeSheet();renderHealth()})}
const HL_NONE={sleep:['🛏 Сон','Сон приходит из приложения, которое ты выбрал в «Сторонних данных». Если ночи ещё нет, открой его утром, чтобы оно передало данные, и обнови их здесь.'],hr:['❤ Пульс','Пульс приходит из «Сторонних данных» или прямо с твоего устройства. Во время тренировки его можно видеть вживую: значок ❤ на экране тренировки.'],
 spo2:['O₂ Кислород в крови','Норма 95–100%. Измеряется часами, браслетом или другим датчиком кислорода: запусти измерение, потом обнови данные здесь. Его приложение передаёт это значение не всегда.'],load:['⚡ Кардиобаллы','Свой индекс нагрузки на сердце: 100 баллов за неделю равны 150 минутам умеренной нагрузки. Считается по пульсу и по тренировкам с пульсом.']};
document.addEventListener('click',e=>{let b;
 if((b=e.target.closest('[data-hn]'))){const x=HL_NONE[b.dataset.hn];if(!x)return;const on=hcState().on;sheet(`<h2>${x[0]}</h2><div class="mut">${x[1]}</div><button class="btn" id="hnGo" style="margin-top:14px">${on?'Обновить данные':'Выбрать источник'}</button><button class="btn sec" data-close style="margin-top:10px">Закрыть</button>`,el=>el.querySelector('#hnGo').onclick=()=>{closeSheet();if(!on){openSrc();return}if(!HC()){toast('Работает в приложении на телефоне');return}hcSync(true)})}
 else if((b=e.target.closest('[data-body]'))){closeSheet();if(typeof openBody==='function')openBody(b.dataset.body)}
 else if((b=e.target.closest('[data-hgo]'))){const g=b.dataset.hgo;closeSheet();if(g==='rec')show('rec');else{window.ME_FROM=view;meGrp=g;show('me')}}
 else if(e.target.closest('#homeFood'))openFood();
 else if((b=e.target.closest("[data-hx]"))){const k=b.dataset.hx,t=hlToday(),g=hlGoals();if(typeof openMet==='function'){openMet(k);return}
  if(k==='steps'){const c=healthReport().cards.find(x=>x.k==='steps');if(c){const d=document.createElement('button');d.dataset.hc='steps';d.style.display='none';document.body.appendChild(d);d.click();d.remove()}else sheet(`<h2>👟 Шаги</h2><div class="mut">Сегодня ${(+t.steps||0).toLocaleString('ru-RU')} из ${g.steps.toLocaleString('ru-RU')}. Шаги приходят из приложения, которое ты выбрал в «Сторонних данных».</div><button class="btn" data-close style="margin-top:14px">Понятно</button>`)}
  else{const td=today();const L=S.hist.filter(x=>x.date===td).map(x=>`<div class="row"><span class="sp"><b>${esc(x.title)}</b></span><span class="sm">${Math.round((x.dur||0)/60)} мин${histKcal(x)?' · '+histKcal(x)+' ккал':''}</span></div>`).concat((hcState().wo||[]).filter(x=>ds(new Date(x.s))===td).map(x=>`<div class="row"><span class="sp"><b>${WO_N[x.t]||'Тренировка'}</b><div class="mut xs">из сторонних данных</div></span><span class="sm">${x.min} мин</span></div>`));
   sheet(`<h2>⏱ Активность</h2><div style="font-size:30px;font-weight:800;color:${HL_C.min}">${t.min} мин</div><div class="mut sm">цель ${g.min} мин в день</div><div class="list" style="margin-top:10px">${L.join('')||'<div class="mut">Сегодня тренировок ещё не было.</div>'}</div><div class="grid2" style="margin-top:14px"><button class="btn sec" id="haGo">К тренировкам</button><button class="btn" data-close>Закрыть</button></div>`,el=>el.querySelector('#haGo').onclick=()=>{closeSheet();show('home')})}}});
/* ---------- длинная история: сводка по дням хранится дольше, чем 14 дней из Health Connect ---------- */
/* минуты: подъём от начала дня n.d, отбой от начала дня перед ним (после полуночи больше 1440) */
function nightT(n){const s=Date.parse(n&&(n.gs||n.start)),e=Date.parse(n&&(n.ge||n.end));if(!s||!e)return null;/* браслет ночью лежал, а днём человек вздремнул: это не ночь */{const h=new Date(s).getHours();if(e-s<108e5&&h>=9&&h<20)return null}const m=(t,d)=>{const x=new Date(t);return Math.round((new Date(ds(x)+'T12:00')-new Date(d+'T12:00'))/864e5)*1440+x.getHours()*60+x.getMinutes()};return{up:m(e,n.d),bed:m(s,dShift(n.d,-1))}}
/* прошлые ночи не переписываем: в другом часовом поясе те же ночи дали бы другое время, а у самой старой уже нет начала */
function nightKeep(a,d,t){if(!t)return;const fr=d>=dAgo(1),old=d<=dAgo(13);if(fr||a.up[d]==null&&!old)a.up[d]=t.up;if(fr||a.bd[d]==null&&!old)a.bd[d]=t.bed}
function hcArc(){const h=hcState();const a=h.arc=h.arc||{};['st','km','sl','rh','kc','hn','hx','ha','mn','ld','ak','up','bd'].forEach(k=>a[k]=a[k]||{});(h.steps||[]).forEach(x=>{if(x.v>0)a.st[x.d]=x.v;if(x.km>0)a.km[x.d]=x.km});(h.sleep||[]).forEach(n=>{if(n.min>0)a.sl[n.d]=n.min;/* подъём и отбой для целей по привычкам: сами ночи хранятся две недели */const t=nightT(n);nightKeep(a,n.d,t)});
 (h.hr||[]).forEach(x=>{const r=restHr(x);if(r)a.rh[x.d]=r;else delete a.rh[x.d];if(x.max){a.hn[x.d]=x.min;a.hx[x.d]=x.max;a.ha[x.d]=x.avg}});/* свежие 14 дней пересчитываем всегда; старые дни с тренировкой дозаполняем, если их нет в архиве; дни с удалённой тренировкой (ARC_X) пересчитываем заново */
 {const DS=new Set(),NEW=new Set(),FX=new Set(window.ARC_X||[]);window.ARC_X=[];for(let i=0;i<14;i++){DS.add(dAgo(i));NEW.add(dAgo(i))}(S.hist||[]).forEach(x=>{/* перенесённое (imp.js): минуты в архив положил сам перенос, а расход за те дни был бы догадкой */if(x.date&&!x.imp&&(a.mn[x.date]==null||a.kc[x.date]==null))DS.add(x.date)});FX.forEach(d=>DS.add(d));
 DS.forEach(d=>{try{const fx=FX.has(d),nw=NEW.has(d)||fx;const b=dayBurn(d);if(a.st[d]||b.wo){if(nw||a.kc[d]==null)a.kc[d]=b.total;if(nw||a.ak[d]==null)a.ak[d]=b.steps+b.wo}else if(fx){delete a.kc[d];delete a.ak[d]}const mn=woMinDay(d);if(mn){if(nw||a.mn[d]==null)a.mn[d]=mn}else if(fx)delete a.mn[d];const ld=loadDay(d);if(ld){if(nw||a.ld[d]==null)a.ld[d]=ld}else if(fx)delete a.ld[d]}catch(e){}})}
 /* история, загруженная через ИИ (S.himp): заполняет только пустые дни, свежие данные с устройства не трогает */
 try{const I=(S.himp||{}).days||{};const KS=['st','km','sl','rh','kc','hn','hx','ha','mn'];for(const d in I){const x=I[d];KS.forEach(k=>{if(x[k]!=null&&x[k]>0&&a[k][d]==null)a[k][d]=x[k]})}
  const W={};((S.himp||{}).wo||[]).forEach(w=>{W[w.d]=(W[w.d]||0)+(w.min||0)});for(const d in W)if(W[d]&&a.mn[d]==null)a.mn[d]=Math.round(W[d])}catch(e){}
 const lim=dAgo(1100);for(const k in a)for(const d in a[k])if(d<lim)delete a[k][d];return a}
const HP={sleep:{n:'Сон',arc:'sl',goal:()=>420,fmt:v=>fmH(v),unit:'',good:1},steps:{n:'Шаги',arc:'st',goal:()=>hlGoals().steps,fmt:v=>Math.round(v).toLocaleString('ru-RU'),unit:'',good:1},
 hr:{n:'Пульс покоя',arc:'rh',goal:()=>0,fmt:v=>Math.round(v)+'',unit:' уд/мин',good:-1},kcal:{n:'Расход',arc:'kc',goal:()=>0,fmt:v=>Math.round(v).toLocaleString('ru-RU'),unit:' ккал',good:1},
 body:{n:'Вес',arc:null,goal:()=>0,fmt:v=>num((+v).toFixed(1)),unit:' кг',good:0}};
function hpSeries(k,days,off){const P=HP[k];let src;if(k==='body'){src={};S.meas.forEach(m=>{if(m.weight)src[m.date]=m.weight})}else src=hcArc()[P.arc];const out=[];for(let i=days-1+(off||0);i>=(off||0);i--){const d=dAgo(i);out.push({d,v:src[d]||0})}return out}
let HP_D=7;
function hpBlock(k,days){const P=HP[k];if(!P)return'';days=days||HP_D;const L=hpSeries(k,days),prev=hpSeries(k,days,days);const have=L.filter(x=>x.v>0),ph=prev.filter(x=>x.v>0);const goal=P.goal();const avg=a=>a.reduce((s,x)=>s+x.v,0)/a.length;
 const mx=Math.max(goal,...L.map(x=>x.v),1),mn=k==='body'||k==='hr'?Math.min(...have.map(x=>x.v),mx)*.9:0;
 const lab=(x,i)=>days<=7?DAYN[dow(x.d)]:(days<=30?(i%5===0?+x.d.slice(8):''):(i%15===0?dshort(x.d):''));
 const chart=`<div class="stp" style="gap:${days<=7?6:days<=30?3:1}px">${L.map((x,i)=>`<div><i style="height:${x.v?Math.max(4,(x.v-mn)/(mx-mn||1)*100):1}%;${x.v?'':'opacity:.2;'}${goal&&x.v>=goal?'background:var(--okF)':''}${days>30?';border-radius:2px':''}"></i><span style="white-space:nowrap">${lab(x,i)}</span></div>`).join('')}</div>`;
 let sum='';if(!have.length)sum=`<div class="mut sm">За этот период данных пока нет. История копится с момента подключения.</div>`;
 else{const a=avg(have),best=have.reduce((p,x)=>(P.good<0?x.v<p.v:x.v>p.v)?x:p),it=[['в среднем',P.fmt(a)+P.unit]];
  if(k==='body'){const ch=have[have.length-1].v-have[0].v;it.push(['изменение',(ch>0?'+':ch<0?'−':'')+num(Math.abs(ch).toFixed(1))+' кг'],['замеров',have.length+''])}
  else{it.push([P.good<0?'лучший (ниже)':'лучший день',P.fmt(best.v)+' · '+dshort(best.d)]);it.push(goal?['цель выполнена',have.filter(x=>x.v>=goal).length+' из '+days+' дн.']:['дней с данными',have.length+' из '+days])}
  sum=`<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:8px">${it.map(([n,v])=>`<div><span class="mut xs">${n}</span><b style="font-size:16px;display:block">${v}</b></div>`).join('')}</div>`;
  if(ph.length>=Math.min(3,days/3)&&have.length>=Math.min(3,days/3)&&k!=='body'){const pa=avg(ph),df=(a-pa)/pa*100;const up=df>0;const ok=P.good>0?up:!up;
   sum+=Math.abs(df)<3?`<div class="tip" style="margin-top:8px">Почти как в предыдущие ${days} дней: стабильно.</div>`:`<div class="tip ${ok?'up':''}" style="margin-top:8px">${up?'На '+Math.round(df)+'% больше':'На '+Math.round(-df)+'% меньше'}, чем в предыдущие ${days} дней. ${ok?'Хорошая динамика, продолжай!':k==='hr'?'Пульс покоя вырос: добавь сна и отдыха.':'Есть куда расти: начни с малого шага сегодня.'}</div>`}}
 return`<div id="hpBox" data-k="${k}"><div class="seg" style="margin-top:12px">${[[7,'Неделя'],[30,'Месяц'],[90,'3 месяца']].map(([d,n])=>`<button data-hp="${d}" class="${d===days?'on':''}">${n}</button>`).join('')}</div>${chart}${sum}</div>`}
document.addEventListener('click',e=>{const b=e.target.closest('[data-hp]');if(!b)return;const box=b.closest('#hpBox');if(!box)return;HP_D=+b.dataset.hp;box.outerHTML=hpBlock(box.dataset.k,HP_D)});
document.addEventListener('click',e=>{const b=e.target.closest('[data-hc]');if(!b)return;if(typeof MET!=='undefined'&&MET[b.dataset.hc]){closeSheet();openMet(b.dataset.hc,b.closest('#met')?'d':undefined);return}const c=healthReport().cards.find(x=>x.k===b.dataset.hc);if(!c)return;let ex='';HP_D=7;
 if(c.k==='sleep'){const n=c.night;const tm=s=>new Date(s).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
  ex=`<div class="mut sm">${tm(n.start)} – ${tm(n.end)}</div>${n.staged?`<div class="slb"><i style="flex:${n.deep};background:#5b6cf0"></i><i style="flex:${n.light};background:#8fb4ff"></i><i style="flex:${n.rem};background:#c084fc"></i><i style="flex:${Math.max(1,n.awake)};background:#f59e0b"></i></div>
  <div class="grid2 sm"><span>● Глубокий ${fmH(n.deep)}</span><span>● Лёгкий ${fmH(n.light)}</span><span>● Быстрый (REM) ${n.rem>0?fmH(n.rem):'нет данных'}</span><span>● Не спал ${n.awake} мин</span></div>`:''}
  ${hpBlock('sleep')}<div class="mut xs">Зелёные столбики: 7 часов и больше</div>`}
 if(c.k==='steps')ex=`${hpBlock('steps')}<div class="mut xs">Цель ${hlGoals().steps.toLocaleString('ru-RU')} шагов выполнена ${c.hit} из ${c.week.length} дн.</div>`;
 if(c.k==='kcal')ex=`${hpBlock('kcal')}<div class="list sm" style="margin-top:8px"><div class="row mut xs"><span class="sp">день</span><span style="width:54px;text-align:right">обмен</span><span style="width:48px;text-align:right">шаги</span><span style="width:64px;text-align:right">трениров.</span><b style="width:56px;text-align:right">всего</b></div>${c.week.slice().reverse().map(x=>`<div class="row kday"><span class="sp">${DAYN[dow(x.d)]}, ${dshort(x.d)}</span><span style="width:54px;text-align:right">${x.b.bmr}</span><span style="width:48px;text-align:right">${x.b.steps}</span><span style="width:64px;text-align:right">${x.b.wo}</span><b style="width:56px;text-align:right">${x.v}</b></div>`).join('')}</div>
  <div class="tip" style="margin-top:10px">За 7 дней: <b>${c.week.reduce((s,x)=>s+x.v,0).toLocaleString('ru-RU')} ккал</b>. Из них тренировки ${c.week.reduce((s,x)=>s+x.b.wo,0).toLocaleString('ru-RU')}, шаги ${c.week.reduce((s,x)=>s+x.b.steps,0).toLocaleString('ru-RU')}. В среднем ${Math.round(c.week.reduce((s,x)=>s+x.v,0)/7).toLocaleString('ru-RU')} в день.</div>`;
 if(c.k==='load')ex=`${bars(c.week,x=>x.v,0,x=>DAYN[dow(x.d)])}<div class="mut xs">Баллы по дням: ${c.week.map(x=>x.v).join(', ')}</div>`;
 if(c.k==='body')ex=`${hpBlock('body',30)}<button class="btn sec" data-hgo="body" style="margin-top:10px">Все замеры, графики и состав тела</button>`;
 if(c.k==='wo')ex=`<div class="list">${c.list.map(x=>`<div class="row"><span class="sp"><b>${WO_N[x.t]||x.t||'Тренировка'}</b><div class="mut xs">${new Date(x.s).toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}</div></span><span class="sm">${x.min} мин${x.km?' · '+num(x.km)+' км':''}${x.kcal?' · '+x.kcal+' ккал':''}</span></div>`).join('')}</div>`;
 if(c.k==='hr'&&c.week.length&&c.week[c.week.length-1].zones){const zz=c.week[c.week.length-1].zones;const zn=['Покой','Жиросжигание','Кардио','Высокая','Максимум'],zc=['#7cc4ff','#7ed957','#f5b82e','#fb923c','#ef5350'];
  ex=`<div class="slb">${zz.map((v,i)=>`<i style="flex:${Math.max(.5,v)};background:${zc[i]}"></i>`).join('')}</div><div class="grid2 sm">${zz.map((v,i)=>`<span><span style="color:${zc[i]}">●</span> ${zn[i]} ${v}%</span>`).join('')}</div><div class="mut xs">Доля замеров пульса по зонам за ${dshort(c.week[c.week.length-1].d)}</div><h3 style="margin-top:14px">Пульс в покое по дням</h3>`}
 if(c.k==='hr')ex+=`${hpBlock('hr')}<div class="mut xs">Пульс покоя по дням: ${c.week.map(x=>restHr(x)||'нет').join(', ')} · считается по самым спокойным замерам во сне или за весь день, тренировки не в счёт${hcState().spo2?' · кислород '+hcState().spo2+'%':''}</div>`;
 sheet(`<div class="row"><div class="sp"><h2 style="margin:0">${c.ico} ${c.n}</h2><div style="font-size:30px;font-weight:800;color:${c.col}">${c.v}</div><div class="mut sm">${c.sub}</div></div></div>${ex}
 <h3 style="margin-top:14px">Что это значит и что делать</h3><ul style="margin:8px 0 0;padding-left:18px">${c.tips.map(t=>`<li style="margin:6px 0">${esc(t)}</li>`).join('')}</ul><button class="btn" data-close style="margin-top:14px">Понятно</button>`)});
function hcDiagSheet(){const d=hcState().diag;if(!d){toast('Сначала нажми «Обновить»');return}const A=d.auth||{};
 const row=t=>{const x=d.types[t]||{n:0};const den=(A.readDenied||[]).includes(t);return`<div class="row"><span class="sp">${HC_NAMES[t]}</span><b style="color:${den||x.err?'var(--bad)':x.n?'var(--ok)':'var(--warn)'}">${x.off||hcOffT(t)?'выключено':den?'нет доступа':x.err?'ошибка':x.n?x.n+' зап.':(A.readAuthorized||[]).includes(t)?'доступ есть, записей нет':'пусто'}</b></div>${x.err?`<div class="mut xs">${esc(x.err)}</div>`:''}${d.types[t+'Agg']&&d.types[t+'Agg'].err?`<div class="mut xs">сводка: ${esc(d.types[t+'Agg'].err)}</div>`:''}${x.src&&x.src.length?`<div class="mut xs">источник: ${esc(x.src.join(', '))}</div>`:''}`};
 sheet(`<h2>Диагностика Health Connect</h2><div class="mut sm">Сколько записей NookFit смог прочитать при последнем обновлении. «Нет доступа»: нажми «Дать доступ» и включи этот пункт для NookFit. «Доступ есть, записей нет»: источник не записал эти данные за 14 дней, открой его и потяни экран вниз для синхронизации.</div><div class="list" style="margin-top:8px">${HC_READ.map(t=>`<div>${row(t)}</div>`).join('')}</div>
 ${d.authErr?`<div class="mut xs">${esc(d.authErr)}</div>`:''}${(A.readDenied||[]).length?'<button class="btn" id="dgAcc" style="margin-top:14px">Дать доступ</button>':''}<div class="grid2" style="margin-top:14px"><button class="btn sec" id="dgCopy">Скопировать</button><button class="btn" data-close>Закрыть</button></div>`,el=>{
  const ac=el.querySelector('#dgAcc');if(ac)ac.onclick=()=>{closeSheet();hcConnect()};
  el.querySelector('#dgCopy').onclick=async()=>{try{await navigator.clipboard.writeText(JSON.stringify(d));toast('Скопировано')}catch(e){toast('Не получилось скопировать')}}})}
function hcAgo(t){if(!t)return'';const m=Math.round((Date.now()-(typeof t==='number'?t:Date.parse(t)))/6e4);return m<1?'только что':m<60?m+' мин назад':m<1440?Math.round(m/60)+' ч назад':Math.round(m/1440)+' дн назад'}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible')return;if(hcWait)hcReturn();else if(hcState().on&&(hcState().noAcc||Date.now()-(hcState().last||0)>15*6e4))hcSync()});
if(hcState().on)setTimeout(()=>hcSync(),1500);

/* ---------- загрузка истории с выбранной даты ---------- */
let hcHistBusy=false;
async function hcHistory(from){const H=HC();if(!H||!hcState().on)throw new Error('Сторонние данные не подключены');if(hcHistBusy)return null;hcHistBusy=true;
 const R={from,st:0,sl:0,hr:0,rh:0,w:0,wo:0,first:null,err:[]};const end=new Date().toISOString();const start=isoDay(from);
 const seen=d=>{if(!R.first||d<R.first)R.first=d};
 try{
  const ag=async(t,agr)=>{if(hcOffT(t))return[];try{return(await H.queryAggregated({dataType:t,startDate:start,endDate:end,bucket:'day',aggregation:agr})).samples||[]}catch(e){R.err.push(t+': '+String(e.message||e).slice(0,80));return[]}};
  /* сначала всё читаем, потом записываем: за время чтения облако могло заменить S, и загруженное пропадало */const rSt=await ag('steps','sum'),rHr=await ag('heartRate',['average','min','max']);
  /* чтение записей кусками по 30 дней */
  const chunks=[];for(let t=Date.parse(start);t<Date.now();t+=30*864e5)chunks.push([new Date(t).toISOString(),new Date(Math.min(t+30*864e5,Date.now())).toISOString()]);
  const rd=async(t,lim)=>{let out=[];if(hcOffT(t))return out;for(const c of chunks){try{out=out.concat((await H.readSamples({dataType:t,startDate:c[0],endDate:c[1],limit:lim,ascending:true})).samples||[])}catch(e){R.err.push(t+': '+String(e.message||e).slice(0,80));break}}return out};
  const rS=await rd('sleep',5000),rRh=await rd('restingHeartRate',1000),rW=await rd('weight',1000),rF=await rd('bodyFat',1000);let rWo=[];
  if(!hcOffT('workouts'))try{for(const c of chunks)rWo=rWo.concat((await H.queryWorkouts({startDate:c[0],endDate:c[1],limit:1000,ascending:true})).workouts||[])}catch(e){R.err.push('workouts: '+String(e.message||e).slice(0,80))}
  const h=hcState(),a=hcArc();
  rSt.forEach(x=>{const d=ds(new Date(x.startDate)),v=Math.round(x.value||0);if(v>0){if(!a.st[d]||a.st[d]<v){a.st[d]=v}R.st++;seen(d)}});
  rHr.forEach(x=>{const v=x.values||{};const d=ds(new Date(x.startDate));if(v.max>0&&!a.hx[d]){a.ha[d]=Math.round(v.average||0);a.hn[d]=Math.round(v.min||0);a.hx[d]=Math.round(v.max)}if(v.max>0){R.hr++;seen(d)}});
  hcParseSleep(rS).forEach(n=>{if(n.min>0){if(!a.sl[n.d])a.sl[n.d]=n.min;{const t=nightT(n);if(t){a.up=a.up||{};a.bd=a.bd||{};if(a.up[n.d]==null)a.up[n.d]=t.up;if(a.bd[n.d]==null)a.bd[n.d]=t.bed}}R.sl++;seen(n.d)}});
  rRh.forEach(s=>{const d=ds(new Date(s.startDate)),v=Math.round(s.value);if(v>=30&&v<=110){if(!a.rh[d])a.rh[d]=v;R.rh++}});
  const put=key=>s=>{const d=hcPutMeas(key,s);if(d){R.w++;seen(d)}};rW.forEach(put('weight'));rF.forEach(put('fat'));S.meas.sort((x,y)=>x.date<y.date?-1:1);
  {const by={},sn=new Set();/* запись на границе кусков приходит дважды */rWo.filter(x=>!sn.has(x.startDate)&&sn.add(x.startDate)).forEach(x=>{const d=ds(new Date(x.startDate)),m=Math.round((x.duration||(Date.parse(x.endDate)-Date.parse(x.startDate))/1000)/60);if(m>0){by[d]=(by[d]||0)+m;R.wo++;seen(d)}});Object.keys(by).forEach(d=>{if(!a.mn[d]||a.mn[d]<by[d])a.mn[d]=by[d]})}
  h.histFrom=from;h.histRes=R;save();if(typeof dbgLog==='function')dbgLog('health','история с '+from+': '+JSON.stringify(R).slice(0,300));return R}
 finally{hcHistBusy=false}}
function hcHistSheet(){const h=hcState();const def=h.histFrom||dAgo(90);const fd=d=>d.slice(8)+'.'+d.slice(5,7)+'.'+d.slice(0,4);
 sheet(`<h2>📅 Загрузить за период</h2><div class="mut sm">Обычно читаются последние 14 дней. Здесь можно один раз подтянуть более старые данные: шаги, сон, пульс, вес, тренировки. Уже сохранённое не затирается.</div>
 <label class="mut sm" style="display:block;margin-top:12px">С какой даты</label><input type="date" id="hhD" value="${def}" max="${today()}" style="width:100%;margin-top:4px">
 <div class="chips" style="margin-top:10px">${[[30,'30 дней'],[90,'3 месяца'],[180,'Полгода'],[365,'Год']].map(x=>`<button class="chip" data-hhq="${x[0]}">${x[1]}</button>`).join('')}</div>
 <div id="hhRes" class="mut sm" style="margin-top:10px"></div>
 <div class="grid2" style="margin-top:14px"><button class="btn sec" data-close>Закрыть</button><button class="btn" id="hhGo">Загрузить</button></div>`,el=>{
  el.querySelectorAll('[data-hhq]').forEach(b=>b.onclick=()=>{el.querySelector('#hhD').value=dAgo(+b.dataset.hhq)});
  el.querySelector('#hhGo').onclick=async()=>{const d=el.querySelector('#hhD').value;const out=el.querySelector('#hhRes');if(!d||d>today()){toast('Выбери дату');return}if(d<dAgo(1100)){toast('Не дальше трёх лет');return}
   if(!HC()){toast('Работает в приложении на телефоне');return}if(!h.on){toast('Сначала подключи сторонние данные');return}
   out.textContent='Читаю данные…';try{const R=await hcHistory(d);if(!R)return;const tot=R.st+R.sl+R.hr+R.w+R.wo;
    out.innerHTML=tot?`<b>Готово.</b> Дней с шагами: ${R.st}, ночей сна: ${R.sl}, дней с пульсом: ${R.hr}, записей веса: ${R.w}, тренировок: ${R.wo}.<br>Самая ранняя запись: ${R.first?fd(R.first):'нет'}.${R.first&&R.first>d?' Раньше этой даты в хранилище данных нет или система их не отдаёт.':''}`:'За этот период данных не нашлось. Система может не отдавать записи старше 30 дней до выдачи доступа.';
    if(R.err.length)out.innerHTML+=`<br><span class="mut xs">Не прочиталось: ${R.err.slice(0,3).join('; ')}</span>`;if(typeof render==='function')render()}
   catch(e){out.textContent='Не получилось: '+String(e.message||e).slice(0,100)}}})}
document.addEventListener('click',e=>{if(e.target.closest('[data-dev=hcHist]')||e.target.closest('#hcHist'))hcHistSheet()});

/* тренировки с браслета: правка и удаление. Браслет при каждом чтении присылает список заново, поэтому правки хранятся в S.woFix по времени начала и накладываются снова */
function woFixApply(h){const F=S.woFix||{};if(!h||!h.wo)return;h.wo=h.wo.filter(w=>!(F[w.s]&&F[w.s].del)).map(w=>{const f=F[w.s];if(!f)return w;const o=Object.assign({},w,f);o.fx=1;return o})}
/* похоже на ошибку браслета: долго, но почти без калорий */
const woOdd=w=>w.min>=150&&(!w.kcal||w.kcal/w.min<1.5);
/* 6.28: тренировки, которые записало только устройство: в истории NookFit их нет, но энергию на них потратили. Калории берём с устройства,
   а без них оцениваем по виду и минутам. Совпавшие по времени с историей не считаем второй раз: их калории уже в histKcal.
   steps — сколько шагов прошло внутри ходьбы или бега (темп в минуту): эти шаги в расходе за шаги не повторяются */
const WO_MET={running:8,walking:3.5,cycling:6,biking:6,hiking:5.5,swimming:6,yoga:2.5,elliptical:5,rowing:6,stairClimbing:6,other:4},WO_CAD={walking:100,hiking:100,running:160};
/* 6.29: когда шла тренировка из истории, [начало, конец]. У законченной в приложении ts это конец. У вписанной руками (окно правки, «Запись», ИИ) в ts
   лежит то начало, то конец, то полдень или минута записи: раньше она не совпадала с записью браслета, и одна тренировка считалась дважды.
   Время вписано: берём ту сторону от него, где есть запись браслета. Времени нет: подходит запись за тот же день, ближайшая по длительности.
   Одной записи браслета — одна своя: сначала раздаём тем, у кого нет выбора */
const woByHand=h=>h.src==='ai'||!!h.log||/^d[a-z0-9]{8}$/.test(h.id||'')||h.ts%6e4===0;
const woNoTime=h=>{const t=new Date(h.ts);return woByHand(h)&&(t.getHours()===12&&!t.getMinutes()||h.src!=='ai'&&h.ts%6e4!==0)};
const spLap=(p,q)=>Math.min(p[1],q[1])-Math.max(p[0],q[0]),spSame=(p,q)=>spLap(p,q)>=Math.min(p[1]-p[0],q[1]-q[0],6e5)*.5;
function woSpan(h){const end=[h.ts-(h.dur||0)*1000,h.ts];if(!(h.dur>0)||!woByHand(h))return end;const near=t=>Math.abs(t-h.ts)<1.5*864e5;
 const B=((S.health&&S.health.wo)||[]).filter(x=>x.s&&x.min>0&&!(woOdd(x)&&!x.kcal)).map(x=>{const a=Date.parse(x.s);return[a,a+x.min*6e4]}).filter(b=>near(b[0]));if(!B.length)return end;
 /* h бывает черновиком из окна правки: в списке он стоит на месте своей записи, порядок у всех один */const id=rvIdH(h),L=S.hist.filter(x=>x.ts&&near(x.ts)).map(x=>rvIdH(x)===id?h:x).filter(x=>x.dur>0);if(!L.includes(h))L.push(h);const used=L.filter(x=>!woByHand(x)).map(x=>[x.ts-x.dur*1000,x.ts]),free=()=>B.filter(b=>!used.some(u=>spSame(u,b)));
 const sides=(x,F)=>[[x.ts-x.dur*1000,x.ts],[x.ts,x.ts+x.dur*1000]].map(p=>({p,k:F.reduce((s,b)=>s+Math.max(0,spLap(p,b)),0)})),side=x=>{const[a,b]=sides(x,free());return b.k&&b.k>=a.k?b.p:a.p},one=x=>Math.min(...sides(x,B).map(q=>q.k));
 for(const x of L.filter(x=>woByHand(x)&&!woNoTime(x)).sort((p,q)=>one(p)-one(q))){const p=side(x);if(x===h)return p;used.push(p)}
 for(const x of L.filter(woNoTime)){const m=x.dur*1000,far=b=>Math.abs(b[1]-b[0]-m),b=free().filter(b=>ds(new Date(b[0]))===x.date&&Math.min(m,b[1]-b[0])>=Math.max(m,b[1]-b[0])*.5).sort((p,q)=>far(p)-far(q))[0]||side(x);if(x===h)return b;used.push(b)}
 return end}
function bandOnly(d,all){/* all — без сверки с историей, только без повторов из двух приложений */const L=((S.health&&S.health.wo)||[]).filter(x=>x.s&&x.min>0&&ds(new Date(x.s))===d&&(all||!(woOdd(x)&&!x.kcal)));if(!L.length)return[];
 /* у записи без времени (вписана вручную) пересечение не проверить: считаем, что это она и есть */if(!all&&S.hist.some(h=>h.date===d&&!h.ts))return[];
 const T=all?[]:S.hist.filter(h=>h.ts&&h.dur&&Math.abs(h.ts-Date.parse(d+'T12:00'))<2*864e5).map(woSpan),out=[],w=wAt(d)||80;
 L.map(x=>({x,a:Date.parse(x.s),b:Date.parse(x.s)+x.min*6e4})).sort((p,q)=>(q.x.kcal||0)-(p.x.kcal||0)).forEach(({x,a,b})=>{if(T.some(t=>spSame(t,[a,b])))return;T.push([a,b]);
  out.push({min:x.min,kcal:x.kcal||Math.round((WO_MET[x.t]||4.5)*w*x.min/60),steps:(WO_CAD[x.t]||0)*x.min})});return out}
/* минуты активности за день: свои тренировки и то, что записало только устройство */
function woMinDay(d){const ap=S.hist.filter(x=>x.date===d).reduce((s,x)=>s+(x.dur||0)/60,0)+bandOnly(d).reduce((s,x)=>s+x.min,0),bd=bandOnly(d,1).reduce((s,x)=>s+x.min,0);return Math.round(Math.max(ap,bd))}
/* замеры, которые человек удалил или исправил: источник отдаёт их при каждом чтении заново, поэтому помним «день|показатель|значение» (S.measX) */
function measGone(m,keep){['weight','fat'].forEach(k=>{if(m[k]!=null&&m[k]!==keep[k])(S.measX=S.measX||{})[m.date+'|'+k+'|'+m[k]]=1})}
/* вес и жир из источника в замеры; ручные записи не трогаем. Возвращает дату, если что-то записано */
function hcPutMeas(key,s){const d=ds(new Date(s.startDate));let v=s.value;if(!(v>0))return'';v=Math.round(v*10)/10;if((S.measX||{})[d+'|'+key+'|'+v])return'';
 let r=S.meas.find(m=>m.date===d);if(!r){r={date:d};S.meas.push(r)}r.src=r.src||{};/* запомненное значение, которое снова стоит в записи, вернули из корзины: оно уже решение человека */if(r[key]!=null&&(r.src[key]!=='hc'||(S.measX||{})[d+'|'+key+'|'+r[key]]))return'';const ch=r[key]!==v;r[key]=v;r.src[key]='hc';return ch?d:''}
function bandWoEdit(s){const h=hcState(),w=(h.wo||[]).find(x=>x.s===s);if(!w)return;const d=ds(new Date(w.s)),T=['running','walking','cycling','strengthTraining','hiking','swimming','yoga','elliptical','rowing','stairClimbing','other'];let t=WO_N[w.t]?w.t:'other';
 const tm=new Date(w.s).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
 sheet(`<h2>Тренировка</h2><div class="mut sm">${dshort(d)}, начало ${tm}${w.src?' · '+esc(w.src):''}. Пришла из сторонних данных. Устройства иногда пишут лишнее: правка или удаление сохранятся и при следующей загрузке данных.</div>
 ${woOdd(w)?`<div class="tip" style="margin-top:10px">⚠ ${w.min} мин и всего ${w.kcal||0} ккал: похоже на ошибку устройства. Если такой тренировки не было, удали её.</div>`:''}
 <label class="f">Вид</label><div class="tlg" id="bwT" style="grid-template-columns:repeat(3,1fr);gap:6px">${T.map(q=>`<button class="tl ${q===t?'on':''}" data-bwt="${q}" style="--c:#3a9be8;padding:10px 4px;text-align:center">${WO_N[q]}</button>`).join('')}</div>
 <div class="grid2"><div><label class="f">Минут</label><input id="bwM" type="number" inputmode="numeric" value="${w.min}"></div><div><label class="f">Ккал</label><input id="bwK" type="number" inputmode="numeric" value="${w.kcal||''}"></div></div>
 <button class="btn" id="bwOk" style="margin-top:14px">Сохранить</button><div class="grid2" style="margin-top:10px"><button class="btn sec" id="bwDel" style="color:var(--bad)">Удалить</button><button class="btn sec" data-close>Отмена</button></div>`,el=>{
  el.querySelector('#bwT').onclick=e=>{const b=e.target.closest('[data-bwt]');if(!b)return;t=b.dataset.bwt;el.querySelectorAll('[data-bwt]').forEach(q=>q.classList.toggle('on',q===b))};
  const done=msg=>{(window.ARC_X=window.ARC_X||[]).push(d);woFixApply(h);save();closeSheet();try{hcArc()}catch(e){}if(typeof renderMet==='function'&&document.querySelector('#met.on,#met.full.on'))renderMet();render();toast(msg)};
  el.querySelector('#bwOk').onclick=()=>{const m=Math.round(+el.querySelector('#bwM').value),k=Math.round(+el.querySelector('#bwK').value||0);if(!(m>0&&m<=600)){toast('Минут: от 1 до 600');return}if(k<0||k>5000){toast('Ккал: от 0 до 5000');return}
   S.woFix=S.woFix||{};S.woFix[s]={t,min:m,kcal:k||null};done('Сохранено')};
  el.querySelector('#bwDel').onclick=async()=>{if(!(await ask('Удалить эту тренировку? Она не вернётся и при следующей загрузке данных.','Удалить')))return;S.woFix=S.woFix||{};S.woFix[s]={del:1};done('Удалено')}})}
document.addEventListener('click',e=>{const b=e.target.closest('[data-bwo]');if(b)bandWoEdit(b.dataset.bwo)});
