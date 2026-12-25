/* Проверка техники камерой: счёт и оценка на синтетических позах, голос и подсказки, запуск камеры */
export default async({test,ok,ev,BASE})=>{
 const CHK=BASE.replace('/app/index.html?demo=1','/index.html');
 /* человек сбоку, лицом вправо, метры: x вперёд, y вверх. Часы страницы подменены: повторы проигрываются мгновенно и одинаково на любой машине */
 const kit=()=>{
  let T=window.__T0||5000;const D0=Date.now();performance.now=()=>T;Date.now=()=>D0+T;
  const mix=(a,b,k)=>{const r={};for(const j in a)r[j]=[0,1].map(i=>a[j][i]+(b[j][i]-a[j][i])*k);return r},rad=Math.PI/180;
  /* рука: a = куда смотрит плечо (0 вниз, 90 вперёд, 180 вверх), e = угол в локте */
  const arm=(p,a,e)=>{const d=(o,g,l)=>[o[0]+Math.sin(g*rad)*l,o[1]-Math.cos(g*rad)*l];p.el=d(p.sh,a,.3);p.wr=d(p.el,a+180-e,.27);return p};
  const ST={nose:[.06,1.62],sh:[0,1.42],hip:[0,.92],knee:[.005,.5],ank:[0,.08],heel:[-.06,.03],toe:[.18,.03]};
  const SIT={nose:[.06,1.17],sh:[0,.98],hip:[0,.48],knee:[.42,.5],ank:[.42,.08],heel:[.36,.03],toe:[.6,.03]},st=()=>({...ST}),sit=()=>({...SIT});
  const lean=(p,g)=>{const c=Math.cos(g*rad),s=Math.sin(g*rad);for(const j of['sh','nose']){const x=p[j][0]-p.hip[0],y=p[j][1]-p.hip[1];p[j]=[p.hip[0]+x*c+y*s,p.hip[1]-x*s+y*c]}return p};
  /* поза по упражнению: k = 0 верх, 1 низ (у сгибаний и тяги 1 = согнутая рука) */
  const POSE={
   curl:(k,o)=>arm(lean(st(),o.lean||0),o.ua||0,170-120*k),
   press:k=>arm(sit(),170-95*k,170-95*k),
   row:k=>arm(lean({...ST,hip:[-.2,.85]},75),-10-90*k,170-90*k),
   squat:k=>arm(mix(ST,{nose:[.2,1.05],sh:[.04,.91],hip:[-.25,.5],knee:[.15,.47],ank:[0,.08],heel:[-.06,.03],toe:[.18,.03]},k),80,170),
   lunge:(k,o)=>arm(mix(ST,lean({...ST,nose:[.06,1.25],sh:[0,1.05],hip:[0,.55],knee:[.36,.5],ank:[.33,.08],heel:[.27,.03],toe:[.51,.03]},o.lean||0),k),0,170),
   deadlift:k=>{const p=mix(ST,{nose:[.35,1.03],sh:[.153,.951],hip:[-.3,.74],knee:[.03,.49],ank:[0,.08],heel:[-.06,.03],toe:[.18,.03]},k);p.wr=[.05+.05*k,.84-.49*k];p.el=[(p.sh[0]+p.wr[0])/2,(p.sh[1]+p.wr[1])/2];return p},
   bridge:k=>{const p={xo:.4,nose:[-.2,.15],sh:[0,.1],hip:[.5,.35-.25*k],knee:[.8,.5],ank:[.85,.08],heel:[.82,.03],toe:[1.05,.03]};return arm(p,90,175)},
   /* жим лёжа, вид сбоку: вылет кисти .2 внизу и .5 вверху */
   incline:k=>{const p={nose:[-.2,.55],sh:[0,.5],hip:[.5,.45],knee:[.8,.6],ank:[.8,.08],heel:[.74,.03],toe:[.98,.03]};p.wr=[0,1.02-.32*k];p.el=[.02+.05*k,p.wr[1]-.27];return p}};
  const IDX={sh:11,el:13,wr:15,hip:23,knee:25,ank:27,heel:29,toe:31};
  /* o: tilt = телефон смотрит вверх на столько градусов, size = рост 1,62 м в долях кадра, dt = пауза между кадрами */
  const feed=(p,o)=>{const W=720,H=1280,S=(o.size||.6)*H/1.62,c=Math.cos((o.tilt||0)*rad),s=Math.sin((o.tilt||0)*rad),L=[],WL=[];
   const put=(i,q,z)=>{const x=q[0],y=q[1]-.9,Y=-y*c+z*s,Z=y*s+z*c;WL[i]={x,y:Y,z:Z,visibility:1};L[i]={x:.5+(x-(p.xo||0))*S/W,y:.52+Y*S/H,z:Z,visibility:1}};
   for(let i=0;i<33;i++)put(i,p.nose,0);for(const j in IDX){const w=j==='sh'||j==='el'||j==='wr'?.04:.03;put(IDX[j],p[j],-w);put(IDX[j]+1,p[j],w)}
   if(o.hide)for(const j of o.hide)L[IDX[j]].visibility=L[IDX[j]+1].visibility=.1;__chk.frame(L,o.flat?null:WL,W,H);T+=o.dt||50};
  const hold=(id,k,s,o={})=>{for(const t1=T+s*1000;T<t1;)feed(POSE[id](k,o),o)};
  const go=(id,a,b,s,o={})=>{const t0=T,D=s*1000;while(T<t0+D)feed(POSE[id](a+(b-a)*(T-t0)/D,o),o)};
  /* n повторов: от a к b и обратно */
  const reps=(id,n,o={})=>{const a=o.a??0,b=o.b??1;for(let i=0;i<n;i++){go(id,a,b,o.dn||1.5,o);hold(id,b,o.p??.2,o);go(id,b,a,o.up||1,o);hold(id,a,.4,o)}};
  window.K={POSE,ST,SIT,arm,lean,feed,hold,go,reps,wait:ms=>{T+=ms},t:v=>{if(v!=null)T=v;return T},n:()=>__chk.state().reps,log:()=>__chk.log().map(x=>x.o.map(y=>y[0]+':'+y[1]).join(' | ')),reset:()=>document.getElementById('bReset').click(),tip:()=>{const e=document.getElementById('tip');return e.style.display==='block'?e.textContent:''}}};
 const STUB=`export class PoseLandmarker{static async createFromOptions(){return{detectForVideo:()=>window.__pose?window.__pose():{landmarks:[]},close(){}}}}`;
 const open=async(pg,id,q='')=>{await pg.route('**/vision_bundle.js',r=>r.fulfill({contentType:'text/javascript',body:STUB}));await ev(pg,id=>{localStorage.setItem('fitai-ex',id);localStorage.setItem('fitai-seen-'+id,'1');localStorage.setItem('podhod-chk-voice','1')},id);await pg.goto(CHK+q);await pg.waitForFunction(()=>window.__chk&&/Модель готова/.test(document.getElementById('status').textContent))};
 const syn=async(pg,id)=>{await open(pg,id);await ev(pg,kit)};
 /* поддельная камера: холст как поток; считаем запуски, остановки и блокировки экрана */
 const fakeCam=pg=>pg.addInitScript(()=>{window.__cam=[];window.__lock=0;window.__hid=false;
  Object.defineProperty(document,'hidden',{configurable:true,get:()=>window.__hid});Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>window.__hid?'hidden':'visible'});
  Object.defineProperty(navigator,'wakeLock',{configurable:true,value:{request:async()=>{window.__lock++;let f=null;return{addEventListener:(t,g)=>{f=g},release:async()=>{window.__lock--;f&&f()}}}}});
  const md=navigator.mediaDevices||{};md.getUserMedia=async c=>{window.__cam.push(c.video);if(window.__busy>0){window.__busy--;throw new DOMException('занята','NotReadableError')}const v=document.createElement('canvas');v.width=72;v.height=128;const g=v.getContext('2d');const d=()=>{g.fillStyle='#'+(Math.random()*4096|0).toString(16).padStart(3,'0');g.fillRect(0,0,72,128)};d();setInterval(d,40);window.__str=v.captureStream(25);return window.__str};if(!navigator.mediaDevices)Object.defineProperty(navigator,'mediaDevices',{value:md})});
 const TTS=pg=>pg.addInitScript(()=>{window.__said=[];window.Capacitor={Plugins:{TextToSpeech:{speak:async o=>{window.__said.push(o.text)},stop:async()=>{}}}}});
 const hide=(pg,v)=>ev(pg,v=>{window.__hid=v;document.dispatchEvent(new Event('visibilitychange'))},v);

 await test('6.29: камера, старт снизу: мост, жим сидя, становая с пола и жим от груди считают все 12 повторов',async pg=>{
  for(const id of['bridge','press','deadlift','incline']){await syn(pg,id);
   const r=await ev(pg,id=>{K.hold(id,1,1.5);K.reps(id,12,{a:1,b:0,dn:1,up:2.4,p:.4});return{n:K.n(),log:K.log()}},id);
   ok(r.n===12&&r.log.length===12,id+': посчитано '+r.n+' из 12, в разборе '+r.log.length);ok(r.log.every(x=>!/r:|y:/.test(x)),id+': чистые повторы с замечанием: '+r.log.find(x=>/r:|y:/.test(x)))}
  /* обычный старт сверху считает столько же, сколько сделано */
  for(const id of['press','deadlift','incline']){await syn(pg,id);const n=await ev(pg,id=>{K.hold(id,0,1.5);K.reps(id,5);return K.n()},id);ok(n===5,id+' сверху: '+n+' из 5')}
  /* первый подъём недожатый: он засчитан, но замечание есть */
  await syn(pg,'bridge');const w=await ev(pg,()=>{K.hold('bridge',1,1.5);K.reps('bridge',2,{a:1,b:.31,dn:1,up:1});return{n:K.n(),log:K.log()}});ok(w.n===2&&/Поднимай таз/.test(w.log[0]),'недожатый первый подъём не замечен: '+w.n+' '+w.log[0]);
  /* подготовка к подходу повтором не считается */
  /* сидел, опершись руками о колени, и встал или опустил руки */
  await syn(pg,'deadlift');let r=await ev(pg,()=>{const sit=()=>{const p={...K.SIT};p.el=[.15,.72];p.wr=[.38,.56];return p},st=()=>K.arm({...K.ST},0,170);for(let i=0;i<40;i++)K.feed(sit(),{});for(let i=0;i<40;i++)K.feed(st(),{});const a=K.n();K.reps('deadlift',2);return[a,K.n()]});ok(r[0]===0&&r[1]===2,'вставание со скамьи: '+r);
  await syn(pg,'press');r=await ev(pg,()=>{const p=()=>{const p={...K.SIT};p.el=[.02,.68];p.wr=[.28,.6];return p};for(let i=0;i<40;i++)K.feed(p(),{});for(let i=0;i<40;i++)K.feed(K.arm({...K.SIT},0,172),{});return K.n()});ok(r===0,'руки с колен вниз посчитаны жимом: '+r);
  /* жим лёжа: руки сразу вверху и чуть качаются */
  await syn(pg,'incline');r=await ev(pg,()=>{for(let i=0;i<8;i++){K.go('incline',0,.15,.4);K.go('incline',.15,0,.4)}return[K.n(),K.log().length]});ok(r[0]===0&&r[1]===0,'дрожание рук вверху: '+r)});

 await test('6.29: камера, жим лёжа: медленное опускание не названо броском, быстрое названо',async pg=>{
  await syn(pg,'incline');const run=dn=>ev(pg,dn=>{K.reset();K.hold('incline',0,2);K.reps('incline',4,{dn,up:1.2,p:.3});return{n:K.n(),log:K.log()}},dn);
  const a=await run(3);ok(a.n===4,'повторов '+a.n);ok(a.log.every(x=>/g:Опускание [23]\.\d с/.test(x)&&!/Бросаешь|медленнее/.test(x)),'опускание 3 с: '+a.log.join(' // '));
  const b=await run(.45);ok(b.n===4&&b.log.every(x=>/r:Бросаешь вес/.test(x)),'бросок не замечен: '+b.log.join(' // '))});

 await test('6.29: разбор видео: второй ролик считает с начала, отметки прошлого не мешают',async pg=>{
  await syn(pg,'press');const r=await ev(pg,()=>{K.t(60000);K.hold('press',0,1);K.reps('press',4);const a=K.n();/* новый ролик: счёт сброшен, время снова с нуля */K.reset();K.t(0);K.hold('press',0,1);K.reps('press',4);return[a,K.n()]});ok(r[0]===4&&r[1]===4,'первый и второй ролик: '+r)});

 await test('6.29: камера, рост в кадре 33 %: присед, выпады и становая считаются; слишком далеко по-прежнему нет',async pg=>{
  for(const id of['squat','lunge','deadlift']){await syn(pg,id);const r=await ev(pg,id=>{K.hold(id,0,1.5,{size:.33});K.reps(id,5,{size:.33});return K.n()},id);ok(r===5,id+': '+r+' из 5')}
  const f=await ev(pg,()=>{K.reset();K.wait(11000);K.hold('deadlift',0,1.5,{size:.24});K.reps('deadlift',3,{size:.24});return K.n()});ok(f===0,'24 % кадра приняты: '+f)});

 await test('6.29: камера, слабый телефон: на 4–5 кадрах в секунду повторы не теряются, а если телефон не успевает, он об этом говорит',async pg=>{
  for(const[id,o]of[['curl',{dt:250,dn:1.2,up:1,p:0}],['squat',{dt:250,dn:.8,up:.7,p:0}],['press',{dt:200,dn:1.2,up:1,p:0}]]){await syn(pg,id);
   const r=await ev(pg,([id,o])=>{K.hold(id,0,3,o);K.reps(id,10,o);return K.n()},[id,o]);ok(r===10,id+': '+r+' из 10')}
  /* одиночный сбойный кадр повтором не становится */
  await syn(pg,'curl');const z=await ev(pg,()=>{const o={dt:200};K.hold('curl',0,3,o);for(let i=0;i<8;i++){K.feed(K.POSE.curl(1,o),o);K.hold('curl',0,1,o)}return K.n()});ok(z===0,'сбойные кадры посчитаны: '+z);
  await TTS(pg);await fakeCam(pg);await open(pg,'squat');await ev(pg,()=>{window.__pose=()=>{const t=performance.now();while(performance.now()-t<200);return{landmarks:[]}}});await pg.click('#bCam');await pg.waitForFunction(()=>__said.some(x=>/не успевает/.test(x)),null,{timeout:15000});ok(await ev(pg,()=>sessionStorage.getItem('podhod-chk-weak'))==='1','слабый телефон не запомнен');
  await ev(pg,()=>{window.__pose=null});await pg.click('#bStop');await pg.click('#bCam');await pg.waitForTimeout(200);ok(await ev(pg,()=>__cam[0].width.ideal===1280&&__cam[1].width.ideal===640),'кадр не уменьшен')});

 await test('6.29: камера, неполная амплитуда: повтор не засчитан, и сказано почему',async pg=>{
  const W={press:[.45,/опускай гантели до плеч/],row:[.5,/локоть к поясу/],curl:[.5,/до плеча/],squat:[.3,/садись ниже/],incline:[.38,/до груди/]};
  await TTS(pg);for(const id in W){await syn(pg,id);const r=await ev(pg,([id,b])=>{K.hold(id,0,2);__said.length=0;K.reps(id,1,{b});const tip=K.tip();K.reps(id,3,{b});return{n:K.n(),log:K.log(),tip,said:__said.slice(),h:document.getElementById('log').textContent}},[id,W[id][0]]);
   ok(r.n===0,id+': половинки засчитаны: '+r.n);ok(r.log.length>=3&&r.log.length<=4&&r.log.every(x=>/не засчитан: мало амплитуды/.test(x)&&W[id][1].test(x)),id+': '+JSON.stringify(r.log));ok(/Не засчитан/.test(r.h),id+': в разборе нет заголовка');
   ok(r.said.length>=1&&r.said.length<=2&&r.said.every(x=>/мало амплитуды/.test(x)),id+': вслух '+JSON.stringify(r.said))}
  /* рука внизу не разгибается */
  await syn(pg,'curl');let r=await ev(pg,()=>{K.hold('curl',0,2);K.reps('curl',2);K.go('curl',0,1,1);K.reps('curl',3,{a:1,b:.4});return{n:K.n(),log:K.log()}});ok(r.n===2&&r.log.some(x=>/внизу выпрямляй руку/.test(x)),'недоразгибание: '+JSON.stringify(r));
  /* полные повторы, в том числе с медленным подъёмом и остановкой посередине, замечаний «не засчитан» не дают */
  for(const id in W){await syn(pg,id);r=await ev(pg,id=>{K.hold(id,0,2);K.reps(id,4);K.go(id,0,1,1.5);K.go(id,1,.5,1.2);K.hold(id,.5,.8);K.go(id,.5,0,1.2);K.hold(id,0,2);return{n:K.n(),log:K.log()}},id);ok(r.n===5&&!r.log.some(x=>/не засчитан/.test(x)),id+' полные: '+r.n+' '+r.log.filter(x=>/не засчитан/.test(x)))}});

 await test('6.29: камера, телефон наклонён на 30°: ровный корпус и локоть без замечаний, настоящий наклон виден',async pg=>{
  for(const tilt of[0,30]){await syn(pg,'lunge');let r=await ev(pg,tilt=>{K.hold('lunge',0,2,{tilt});K.reps('lunge',3,{tilt});const a=[K.n(),K.log()];K.reset();K.hold('lunge',0,2,{tilt});K.reps('lunge',2,{tilt,lean:40});return[...a,K.log()]},tilt);
   ok(r[0]===3&&r[1].every(x=>!/Корпус/.test(x)),tilt+'°, выпады ровно: '+r[1]);ok(r[2].length===2&&r[2].every(x=>/r:Корпус заваливается/.test(x)),tilt+'°, наклон 40° не замечен: '+r[2]);
   await syn(pg,'curl');r=await ev(pg,tilt=>{K.hold('curl',0,2,{tilt});K.reps('curl',3,{tilt});const a=[K.n(),K.log()];K.reset();K.hold('curl',0,2,{tilt});K.reps('curl',2,{tilt,ua:40});return[...a,K.log()]},tilt);
   ok(r[0]===3&&r[1].every(x=>!/Локоть|локоть/.test(x)),tilt+'°, сгибания ровно: '+r[1]);ok(r[2].length===2&&r[2].every(x=>/r:Локоть уходит/.test(x)),tilt+'°, локоть вперёд не замечен: '+r[2])}});

 await test('6.29: страница проверки: голос телефона, текст «не вижу» на экране, обещания в тексте верные',async pg=>{
  await TTS(pg);await fakeCam(pg);await open(pg,'squat');ok(!/красная подсказка/.test(await ev(pg,()=>document.body.textContent)),'обещана красная подсказка');
  await pg.click('#bCam');await pg.waitForFunction(()=>window.__said.length>0,null,{timeout:9000});const r=await ev(pg,()=>({s:__said[0],t:document.getElementById('tip').textContent,d:getComputedStyle(document.getElementById('tip')).display}));
  ok(/Не вижу тебя/.test(r.s),'вслух: '+r.s);ok(r.d==='block'&&/Не вижу тебя/.test(r.t),'на экране: '+JSON.stringify(r))});

 await test('6.29: страница проверки держит экран; после сворачивания и сбоя камера возвращается, счёт цел',async pg=>{
  await fakeCam(pg);await open(pg,'squat');await pg.click('#bCam');await pg.waitForFunction(()=>window.__lock===1,null,{timeout:4000});await ev(pg,()=>__chk.setReps(7));
  await hide(pg,true);await pg.waitForTimeout(100);ok(await ev(pg,()=>__str.getTracks()[0].readyState==='ended'&&__lock===0),'в фоне камера или экран заняты');
  /* камеру после звонка отдают не сразу */await ev(pg,()=>{window.__busy=1});await hide(pg,false);await pg.waitForFunction(()=>__cam.length===3&&__lock===1&&/Камера работает/.test(document.getElementById('status').textContent),null,{timeout:5000});ok(await ev(pg,()=>__chk.state().reps)===7,'счёт потерян');
  await ev(pg,()=>__str.getTracks()[0].dispatchEvent(new Event('ended')));await pg.waitForFunction(()=>__cam.length===4,null,{timeout:3000});await pg.waitForTimeout(300);
  await ev(pg,()=>__str.getTracks()[0].dispatchEvent(new Event('ended')));await pg.waitForTimeout(200);ok(/Камера остановилась/.test(await pg.innerText('#status')),'нет сообщения: '+await pg.innerText('#status'));
  await pg.click('#bCam');await pg.waitForTimeout(300);await pg.click('#bStop');await pg.waitForTimeout(100);const n=await ev(pg,()=>[__cam.length,__lock]);ok(n[1]===0,'после «Стоп» экран не отпущен');await hide(pg,true);await hide(pg,false);await pg.waitForTimeout(200);ok(await ev(pg,()=>__cam.length)===n[0],'камера включилась после «Стоп»')});

 await test('6.29: камера в тренировке: голос выключен, а «не вижу» видно под таймером и исчезает; замечание уходит после чистого повтора',async pg=>{
  await ev(pg,async()=>{S.settings.voice=false;S.settings.camIn=true;S.settings.camSet=false;S.settings.camDelay=0;window.__bp=[];const b=beep;beep=(n,f)=>{__bp.push(n+':'+f);return b(n,f)};await startItems('Тест',[{ex:'squat',sets:2,reps:12,w:10,rest:60}],null)});await pg.click('#woGo');await pg.waitForTimeout(700);
  const fr=pg.frames().find(f=>/embed=1/.test(f.url()));await fr.evaluate(()=>{document.getElementById('eStart').click();for(let i=0;i<3;i++)__chk.warn('Не видно: стопы. Отодвинь телефон дальше (2,5–3 м), чтобы тело было целиком в кадре.',5000)});await pg.waitForTimeout(900);
  ok(await pg.isVisible('#srTip')&&/Не вижу: стопы\. Отодвинь телефон дальше/.test(await pg.innerText('#srTip')),'под таймером нет подсказки: '+await ev(pg,()=>$('srTip').textContent));ok(await ev(pg,()=>__bp.filter(x=>x==='2:392').length)===1,'нет сигнала без голоса');
  /* под таймером текст может быть за нижними кнопками, поэтому он и на самом видео: светлый на тёмном, не под плитками справа */
  const v=await fr.evaluate(()=>{const e=document.getElementById('tip'),r=e.getBoundingClientRect();return{t:e.textContent,on:e.offsetHeight>0,c:getComputedStyle(e).color,right:innerWidth-r.right,top:r.top,h:innerHeight}});ok(v.on&&/Не вижу: стопы/.test(v.t)&&v.c==='rgb(255, 255, 255)'&&v.right>=60&&v.top>v.h/2,'на видео не видно: '+JSON.stringify(v));
  await fr.evaluate(async()=>{await new Promise(r=>setTimeout(r,1600));__chk.warn('')});await pg.waitForTimeout(900);ok(!(await pg.isVisible('#srTip')),'подсказка осталась: '+await ev(pg,()=>$('srTip').textContent));
  await fr.evaluate(()=>{window.__log=__chk.log();__log.push({n:1,lvl:'r',o:[['r','Слишком мелко: садись ниже']]})});await pg.waitForTimeout(600);ok(/Слишком мелко/.test(await pg.innerText('#srTip')),'замечание не показано');
  await fr.evaluate(()=>__log.push({n:2,lvl:'g',o:[['g','Глубина хорошая']]}));await pg.waitForTimeout(600);ok(!(await pg.isVisible('#srTip')),'старое замечание висит после чистого повтора')});
};
