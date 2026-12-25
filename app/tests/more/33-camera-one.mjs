/* 6.30: страница камеры одна на всю тренировку: грузится один раз, между подходами камера погашена, прошлый подход в новый не попадает, сломалась — открывается новая */
export default async({test,ok,ev,real})=>{
 const J=JSON.stringify;
 /* вместо распознавания заглушка: считает загрузки моделей и разобранные кадры */
 const STUB=`const T=top;T.__mdl=T.__mdl||[];T.__det=T.__det||0;export class PoseLandmarker{static async createFromOptions(v,o){if(T.__nomdl)throw new Error('нет модели');T.__mdl.push(/full/.test(o.baseOptions.modelAssetPath)?'full':'lite');window.__gl=o.canvas;return{detectForVideo(){T.__det++;if(window.__bad)throw new Error('сбой');return{landmarks:[]}},close(){}}}}`;
 /* поддельная камера: дорожки всех запусков копятся в окне приложения. __wait: сколько телефон думает, прежде чем отдать камеру */
 const CAM=()=>{if(top===window){window.__trk=[];window.__cons=[]}else window.__born=Math.random();
  Object.defineProperty(document,'hidden',{configurable:true,get:()=>!!top.__hid});Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>top.__hid?'hidden':'visible'});
  const md=navigator.mediaDevices||{};md.getUserMedia=async c=>{top.__cons.push(c.video.facingMode);if(top.__wait)await new Promise(r=>top.setTimeout(r,top.__wait));if(top.__deny)throw new DOMException('нет','NotAllowedError');
   const v=document.createElement('canvas');v.width=72;v.height=128;const g=v.getContext('2d');setInterval(()=>{g.fillStyle='#'+(Math.random()*4096|0).toString(16).padStart(3,'0');g.fillRect(0,0,72,128)},40);const s=v.captureStream(25);top.__trk.push(...s.getTracks());return s};if(!navigator.mediaDevices)Object.defineProperty(navigator,'mediaDevices',{value:md})};
 const prep=async(pg,ex=['squat','curl','incline'])=>{pg.pages=0;await pg.route('**/vision_bundle.js',r=>r.fulfill({contentType:'text/javascript',body:STUB}));pg.on('request',r=>{if(/embed=1/.test(r.url()))pg.pages++});await pg.addInitScript(CAM);await pg.reload();
  await ev(pg,async ex=>{window.T_NOASK=true;S.settings.camIn=true;S.settings.camSet=S.settings.voice=S.settings.rate=S.settings.warm=S.settings.cool=false;S.settings.camDelay=0;await startItems('Тест',ex.map(x=>({ex:x,sets:4,reps:12,w:10,rest:60})),null)},ex)};
 const fr=pg=>pg.frames().find(f=>/embed=1/.test(f.url())),live=pg=>ev(pg,()=>__trk.filter(t=>t.readyState==='live').length);
 /* подход идёт: камера включена, кадры разбираются, отсчёт времени начат */
 const run=async(pg,i,j)=>{await ev(pg,([i,j])=>{window.__det=0;setRun(i,j)},[i,j]);await pg.waitForFunction(()=>SR&&SR.t0&&__det>1,null,{timeout:20000});return fr(pg)};
 const off=async(pg,m)=>{await pg.waitForFunction(()=>!__trk.some(t=>t.readyState==='live'),null,{timeout:4000}).catch(()=>{throw new Error(m+': камера горит')});const d=await ev(pg,()=>__det);await pg.waitForTimeout(500);ok(await ev(pg,()=>__det)===d&&!await live(pg),m+': кадры разбираются');ok(!(await pg.locator('#wo iframe:visible').count()),m+': картинка камеры осталась на экране')};
 const born=pg=>fr(pg)?fr(pg).evaluate(()=>window.__born):null;

 await test('6.30: камера в тренировке грузится один раз: следующие подходы идут на той же странице со своим упражнением, паузой и камерой',async pg=>{
  await prep(pg);await run(pg,0,0);const b=await born(pg);ok(await ev(pg,()=>$('srFr').parentNode===$('wo')&&SR.cam),'страница камеры не в тренировке');
  await ev(pg,()=>{srFinish(true);stopRest()});await off(pg,'после подхода');
  await ev(pg,()=>{S.settings.camFace='user';S.settings.camVoice=false;S.settings.camDelay=10});let f=await run(pg,1,0);let s=await f.evaluate(()=>__chk.dump());
  ok(await born(pg)===b,'страница загрузилась заново');ok(s.ex==='curl'&&s.autoName===await ev(pg,()=>EX('curl').n)&&s.cdSec===10&&s.cdEnd>0&&s.facing==='user'&&s.voice===false,'не те настройки подхода: '+J(s));ok(J(await ev(pg,()=>__cons))==='["environment","user"]','не та камера: '+J(await ev(pg,()=>__cons)));
  /* перерисовка экрана тренировки между подходами страницу не трогает */await ev(pg,()=>{srFinish(true);stopRest();renderWo();renderWo();S.settings.camDelay=0});await run(pg,1,1);await ev(pg,()=>{srCancel()});await off(pg,'после отмены');await run(pg,1,1);
  ok(await born(pg)===b&&pg.pages===1&&J(await ev(pg,()=>__mdl))==='["lite"]','загрузок страницы '+pg.pages+', модели '+J(await ev(pg,()=>__mdl)))});

 await test('6.30: между подходами камера погашена: свернул, закончил, выключил, сменил аккаунт, телефон отдал камеру с опозданием',async pg=>{
  await prep(pg);await run(pg,0,0);
  await ev(pg,()=>closeWorkout());await off(pg,'свернул тренировку');ok(await ev(pg,()=>!!SR&&!SR.cam),'подход отменился');await ev(pg,()=>{openWorkout();srFinish(true);stopRest()});await off(pg,'записал свёрнутый подход');
  /* приложение свернули посреди подхода и вернули; между подходами камера сама не включается */
  await run(pg,0,1);const vis=v=>ev(pg,v=>{window.__hid=v;for(const d of[document,...[...document.querySelectorAll('#wo iframe')].map(f=>f.contentDocument)])d.dispatchEvent(new Event('visibilitychange'))},v);
  await vis(true);await pg.waitForTimeout(150);ok(!await live(pg),'в свёрнутом приложении камера горит');await vis(false);await pg.waitForFunction(()=>__trk.some(t=>t.readyState==='live'));
  await vis(true);await ev(pg,()=>{srFinish(true);stopRest()});await vis(false);await off(pg,'вернулся между подходами');
  /* отменил, пока телефон ещё только включал камеру */
  await ev(pg,()=>{window.__wait=500;setRun(0,2)});const n=await ev(pg,()=>__trk.length);await pg.waitForTimeout(250);await ev(pg,()=>srCancel());await pg.waitForFunction(n=>__trk.length>n,n);await off(pg,'отменил во время запуска');
  /* отменил сразу, страница ещё не загрузилась */
  await ev(pg,()=>{window.__wait=0;srFree();setRun(0,2);srCancel()});await pg.waitForTimeout(700);ok(await pg.locator('#wo iframe').count()===0&&!await live(pg),'страница осталась после быстрой отмены');
  /* страница не ответила на «стоп»: приложение убирает её совсем */
  await run(pg,0,2);await ev(pg,()=>{window.__s=srSend;srSend=()=>{};srCancel()});await pg.waitForFunction(()=>!document.querySelector('#wo iframe'),null,{timeout:4000});await off(pg,'страница молчит');await ev(pg,()=>{srSend=__s});
  /* выключил камеру кнопкой в подходе и между подходами */
  await run(pg,0,2);await pg.click('#srCamT');await off(pg,'выключил в подходе');ok(await pg.locator('#wo iframe').count()===0&&await ev(pg,()=>SR&&!SR.cam),'страница не освобождена');await ev(pg,()=>{srCancel();S.settings.camIn=true});
  await run(pg,0,2);await ev(pg,()=>srCancel());ok(await pg.locator('#wo iframe').count()===1,'страница не дождалась подхода');await pg.click('#srCamT');ok(await pg.locator('#wo iframe').count()===0,'выключил камеру, а страница осталась');await ev(pg,()=>{S.settings.camIn=true});
  /* конец тренировки и смена аккаунта посреди подхода */
  await run(pg,0,2);await ev(pg,()=>woDrop());ok(await pg.locator('#wo iframe').count()===0,'после тренировки страница осталась');await off(pg,'закончил тренировку');
  await ev(pg,()=>startItems('Тест',[{ex:'squat',sets:2,reps:12,w:10,rest:60}],null));await run(pg,0,0);await ev(pg,()=>phoneWipe());ok(await pg.locator('#wo iframe').count()===0,'после смены аккаунта страница осталась');await off(pg,'сменил аккаунт')});

 await test('6.30: новый подход с камерой начинается с чистого листа: счёт, замечания, ракурс, отсчёт, журнал и выбор модели',async pg=>{
  await prep(pg);const still=()=>{const L=Array.from({length:33},(_,i)=>({x:.5+(i%2?.2:-.2),y:.1+i*.025,z:0,visibility:.9}));for(let i=0;i<12;i++)__chk.frame(L,L)};
  /* образец: страница, на которой ещё ничего не было. Камеру держим, чтобы сравнивать до первого кадра */
  const open=async(i,j)=>{await ev(pg,([i,j])=>{window.__wait=1e7;setRun(i,j)},[i,j]);await pg.waitForFunction(()=>SRF.up);await pg.waitForTimeout(300);return fr(pg).evaluate(()=>__chk.dump())};
  const clean=await open(1,0);await ev(pg,()=>{srFree();SR.n=0;srStop();renderWo();window.__wait=0;S.settings.camDelay=10});
  let f=await run(pg,0,0);await f.evaluate(still=>{document.getElementById('oFull').checked=true;(0,eval)('('+still+')')();__chk.setReps(9);__chk.log().push({n:9,lvl:'r',o:[['r','Слишком мелко']]});for(let i=0;i<3;i++)__chk.warn('Не видно: стопы. Отодвинь',5000)},String(still));
  await pg.waitForFunction(()=>SR.reps===9&&/Слишком мелко/.test(SR.last));const dirty=await f.evaluate(()=>__chk.dump());ok(dirty.view==='front'&&dirty.cdEnd>0&&dirty.reps===9&&dirty.started,'первый подход не наследил: '+J(dirty));
  await ev(pg,()=>{srFinish(true);stopRest();S.settings.camDelay=0});const re=await open(1,0),D=Object.keys(clean).filter(k=>J(clean[k])!==J(re[k]));ok(!D.length,'осталось от прошлого подхода: '+D.map(k=>k+' '+J(re[k])+' вместо '+J(clean[k])));ok(await ev(pg,()=>SR.reps===0&&!SR.last&&!SR.warn&&!SR.t0),'прошлое в новом подходе приложения');
  const v=await fr(pg).evaluate(()=>{const g=id=>document.getElementById(id),c=g('cv');return{t:g('reps').textContent,tip:g('tip').offsetHeight,e:g('empty').offsetHeight>0,b:g('eStart').offsetHeight>0,px:Math.max(...c.getContext('2d').getImageData(0,0,c.width,c.height).data)}});ok(v.t==='0'&&!v.tip&&v.e&&v.b&&!v.px,'на экране камеры прошлый подход: '+J(v));
  /* опоздавшее сообщение прошлого подхода не засчитывается, чужие окна и само приложение подделать его не могут */
  const n=await ev(pg,()=>SR.n);await fr(pg).evaluate(n=>{parent.postMessage({src:'podhod-chk',n:n-1,t:'tick',started:true,reps:7},'*');parent.postMessage({src:'podhod-chk',n:n-1,podhod:'nocam'},'*');parent.postMessage({src:'podhod-chk',n:n-1,t:'idle'},'*')},n);
  await ev(pg,async n=>{postMessage({src:'podhod-chk',n,t:'tick',started:true,reps:8},'*');postMessage({src:'podhod-chk',n,podhod:'nocam'},'*');const f=document.createElement('iframe');f.name='alien';document.body.appendChild(f)},n);await pg.frame('alien').evaluate(n=>{parent.postMessage({src:'podhod-chk',n,t:'tick',started:true,reps:6},'*')},n);
  await fr(pg).evaluate(n=>{for(const cmd of['start','stop','open'])postMessage({src:'podhod',cmd,n:cmd==='open'?n+1:n,ex:'squat'},'*')},n);await pg.waitForTimeout(700);ok(await ev(pg,()=>SR.reps===0&&!SR.t0&&SR.cam),'чужое сообщение принято: '+J(await ev(pg,()=>SR)));ok(await fr(pg).evaluate(()=>{const s=__chk.dump();return s.ex==='curl'&&!s.started}),'страница послушалась не приложение');
  /* жим лёжа берёт точную модель, пока телефон успевает; остальным быстрая. Та же модель второй раз не грузится */
  await ev(pg,()=>{srFree();SR.n=0;srStop();renderWo();window.__wait=0;__mdl.length=0});await run(pg,2,0);await ev(pg,()=>srCancel());await run(pg,2,0);await ev(pg,()=>srCancel());await run(pg,1,0);await ev(pg,()=>{srCancel();localStorage.setItem('podhod-chk-slow','1')});await run(pg,2,0);
  ok(J(await ev(pg,()=>__mdl))==='["full","lite"]','модели: '+J(await ev(pg,()=>__mdl)));await ev(pg,()=>{srCancel();localStorage.removeItem('podhod-chk-slow');localStorage.setItem('podhod-debug','1');localStorage.removeItem('podhod-dbg')});
  /* журнал отладки у каждого подхода свой */
  for(const[i,id]of[[0,'squat'],[1,'curl']]){f=await run(pg,i,1);await f.evaluate(async still=>{const g=(0,eval)('('+still+')');g();await new Promise(r=>setTimeout(r,300));g()},String(still));await ev(pg,()=>srCancel());await pg.waitForTimeout(300)}
  const L=await ev(pg,()=>JSON.parse(localStorage.getItem('podhod-dbg')).map(x=>x.ex));ok(J(L)==='["squat","curl"]','журналы: '+J(L))});

 await test('6.30: страница камеры сломалась: открывается новая, счёт подхода цел; не помогло — подход идёт без камеры',async pg=>{
  await prep(pg);await ev(pg,()=>{window.T_KEEPCAM=false});let f=await run(pg,0,0),b=await born(pg);await f.evaluate(()=>__chk.setReps(5));await pg.waitForFunction(()=>SR.reps===5);
  /* видеокарта отобрала холст */await f.evaluate(()=>__gl.dispatchEvent(new Event('webglcontextlost')));await pg.waitForFunction(()=>__mdl.length===2&&__trk.filter(t=>t.readyState==='live').length===1);await pg.waitForTimeout(500);ok(await born(pg)!==b&&await ev(pg,()=>SR.cam&&SR.reps===5),'не открылась новая или счёт пропал: '+J(await ev(pg,()=>[SR.cam,SR.reps])));
  await fr(pg).evaluate(()=>__chk.setReps(2));await pg.waitForFunction(()=>SR.reps===7);
  /* второй раз за подход: без камеры */await fr(pg).evaluate(()=>{window.__bad=1});await pg.waitForFunction(()=>!SR.cam);ok(await ev(pg,()=>S.active.nocam===1&&SR.reps===7&&SR.t0>0)&&await pg.locator('#wo iframe').count()===0&&/Камера недоступна/.test(await pg.innerText('#toast')),'подход не пошёл без камеры');await off(pg,'после сбоя');await ev(pg,()=>{srCancel();delete S.active.nocam});
  /* сбой между подходами: страница освобождается, следующий подход грузит новую */
  f=await run(pg,0,0);await ev(pg,()=>srCancel());await off(pg,'перед сбоем');await f.evaluate(()=>__gl.dispatchEvent(new Event('webglcontextlost')));await pg.waitForFunction(()=>!document.querySelector('#wo iframe'));
  /* готовая страница не отвечает на новый подход */
  await run(pg,0,0);b=await born(pg);await ev(pg,()=>{srCancel()});await pg.waitForTimeout(300);await ev(pg,()=>{const s=srSend;srSend=()=>{srSend=s}});await run(pg,0,0);ok(await born(pg)!==b&&await ev(pg,()=>SR.cam),'молчащая страница не заменена');
  /* страница камеры ушла на другой адрес */await ev(pg,()=>{srCancel();document.querySelector('#wo iframe').src='privacypolicy.html'});await pg.waitForFunction(()=>!document.querySelector('#wo iframe'));
  /* модель не грузится совсем */
  const n=pg.pages;await ev(pg,()=>{window.__nomdl=1;setRun(0,0)});await pg.waitForFunction(()=>SR&&!SR.cam,null,{timeout:20000});ok(pg.pages===n+2,'попыток '+(pg.pages-n));ok(await ev(pg,()=>!S.active.nocam&&SR.t0>0&&S.settings.camIn===true)&&/этот подход без камеры/.test(await pg.innerText('#toast')),'из-за модели камера выключена на всю тренировку');
  /* следующему упражнению хватает другой модели: оно идёт с камерой, и счёт неудач начинается заново */await ev(pg,()=>{srCancel();window.__nomdl=0});await run(pg,1,0);ok(await ev(pg,()=>SR.cam&&!SRF.bad),'следующий подход без камеры');
  /* не загрузилась дважды подряд: дальше без камеры */await ev(pg,()=>{srCancel();srFree();window.__nomdl=1});for(const j of[0,1]){await ev(pg,j=>setRun(0,j),j);await pg.waitForFunction(()=>SR&&!SR.cam,null,{timeout:20000});await ev(pg,()=>srCancel())}ok(await ev(pg,()=>S.active.nocam===1),'после второй неудачи камеру всё ещё ждём');await ev(pg,()=>{delete S.active.nocam;setRun(0,0)});
  /* камеру не дали: как раньше, сразу без неё */await ev(pg,()=>{srCancel();srFree();window.__nomdl=0;window.__deny=1;delete S.active.nocam});const n3=pg.pages;await ev(pg,()=>setRun(0,0));await pg.waitForFunction(()=>SR&&!SR.cam,null,{timeout:20000});ok(pg.pages===n3+1&&await ev(pg,()=>S.active.nocam===1),'лишние попытки')});

 await test('6.30: приложение свёрнуто: камера не включается ни при запуске подхода, ни вместо сломавшейся страницы, а после возвращения подход идёт дальше',async pg=>{
  await prep(pg);const vis=v=>ev(pg,v=>{window.__hid=v;for(const d of[document,...[...document.querySelectorAll('#wo iframe')].map(f=>f.contentDocument)])d.dispatchEvent(new Event('visibilitychange'))},v);
  await ev(pg,()=>{window.T_KEEPCAM=false});await run(pg,0,0);await fr(pg).evaluate(()=>__chk.setReps(4));await pg.waitForFunction(()=>SR.reps===4);await vis(true);await off2('свернули');
  await fr(pg).evaluate(()=>__gl.dispatchEvent(new Event('webglcontextlost')));await pg.waitForTimeout(1200);await off2('страница сломалась в фоне');ok(await ev(pg,()=>SR.cam&&!S.active.nocam),'камера выключена из-за фона');
  await vis(false);await pg.waitForFunction(()=>__trk.filter(t=>t.readyState==='live').length===1,null,{timeout:15000});await fr(pg).waitForFunction(()=>__chk.dump().started);await fr(pg).evaluate(()=>__chk.setReps(1));await pg.waitForFunction(()=>SR.reps===5);
  /* свернули, пока телефон ещё включал камеру */const n=await ev(pg,()=>{srCancel();window.__wait=600;const n=__cons.length;setRun(0,1);return n});await pg.waitForFunction(n=>__cons.length>n,n);await vis(true);await pg.waitForTimeout(1000);await off2('свернули во время запуска');
  await vis(false);await pg.waitForFunction(()=>SR.t0&&__trk.filter(t=>t.readyState==='live').length===1,null,{timeout:15000});
  async function off2(m){await pg.waitForTimeout(150);ok(!await live(pg),m+': камера горит')}});

 await test('6.30: камеру включили посреди подхода: «Встань на место» отсчитывается, телефон ещё в руках',async pg=>{
  await prep(pg);await ev(pg,()=>{S.settings.camDelay=10;S.settings.camIn=false;setRun(0,0)});ok(await ev(pg,()=>SR.t0>0&&!SR.cam),'подход без камеры не начался');await pg.click('#srCamT');await pg.waitForFunction(()=>SRF.up&&SR.hi);ok(await fr(pg).evaluate(()=>__chk.dump().cdSec)===10,'отсчёта нет');
  /* вместо сломавшейся страницы: человек уже на месте, второй раз не ждём */await pg.waitForFunction(()=>__mdl.length>0&&__trk.some(t=>t.readyState==='live'));await fr(pg).evaluate(()=>__gl.dispatchEvent(new Event('webglcontextlost')));await pg.waitForFunction(()=>SR.re&&SRF.up&&SR.hi);ok(await fr(pg).evaluate(()=>__chk.dump().cdSec)===0,'второй отсчёт посреди подхода')});

 await test('6.30: страница камеры освобождает память после пяти минут без дела, а в свёрнутом приложении через минуту',async()=>{
  const pg=await real({demo:true,at:'2026-12-23T12:00:00+05:00'});await prep(pg);const has=()=>pg.locator('#wo iframe').count(),rest=async j=>{await run(pg,0,j);await ev(pg,()=>srCancel());await off(pg,'отдых')};
  await rest(0);await pg.clock.fastForward(4*60e3);ok(await has()===1,'страница убрана раньше времени');await rest(0);await pg.clock.fastForward(4*60e3);ok(await has()===1,'подход не продлил ожидание');await pg.clock.fastForward(70e3);ok(await has()===0,'через пять минут страница осталась');
  await rest(0);await ev(pg,()=>{window.__hid=true;document.dispatchEvent(new Event('visibilitychange'))});await pg.clock.fastForward(65e3);ok(await has()===0,'в свёрнутом приложении страница осталась');
  await ev(pg,()=>{window.__hid=false;document.dispatchEvent(new Event('visibilitychange'))});const b=await run(pg,0,0);/* идущий подход таймер не трогает */await pg.clock.fastForward(6*60e3);ok(await has()===1&&b&&await ev(pg,()=>SR.cam),'страница убрана посреди подхода')});

 await test('6.30: картинка камеры стоит в кадре тренировки, кнопки и отдых над ней нажимаются, кнопка самой камеры тоже',async pg=>{
  await prep(pg);await run(pg,0,0);const at=()=>ev(pg,()=>{const R=e=>e.getBoundingClientRect(),f=R($('srFr')),s=R(document.querySelector('#woStage .srbox')),top=e=>{const r=R(e),q=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return!!q&&(q===e||e.contains(q)||/* лёжа низ кадра закрывает полоса с кнопками подхода */!!q.closest('.wobar'))};
   return{d:Math.max(...['left','top','width','height'].map(k=>Math.abs(f[k]-s[k]))),btn:[...document.querySelectorAll('#woStage .wolft button,#woStage .worgt .wth:not([hidden])')].filter(e=>e.offsetParent&&!top(e)).map(e=>e.id||e.getAttribute('aria-label')),hr:$('rest').classList.contains('on')||top(document.querySelector('#woStage .wohr')),mid:document.elementFromPoint(s.left+s.width*.45,s.top+s.height*.4).id,w:s.width,h:s.height}});
  const good=async m=>{const r=await at();ok(r.d<1&&r.w>200&&r.h>190,m+': картинка не в кадре '+J(r));ok(!r.btn.length&&r.hr,m+': кнопки под картинкой '+J(r));return r};
  ok((await good('подход')).mid==='srFr','картинку закрывает кадр');await ev(pg,()=>{$('wo').scrollTop=40});await good('прокрутка');for(const[w,h]of[[360,640],[844,390],[390,844]]){await pg.setViewportSize({width:w,height:h});await ev(pg,()=>{$('wo').scrollTop=0});await pg.waitForTimeout(400);await good(w+'×'+h)}
  /* кнопка смены камеры внутри картинки */const q=await fr(pg).evaluate(()=>{const r=document.getElementById('eFlip').getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]}),o=await ev(pg,()=>{const r=$('srFr').getBoundingClientRect();return[r.left,r.top]});await pg.mouse.click(q[0]+o[0],q[1]+o[1]);await pg.waitForFunction(()=>__cons.length===2&&__cons[1]==='user');
  await ev(pg,()=>startRest(60));await pg.waitForTimeout(450);await good('отдых');await pg.click('#rPlus');await pg.click('#rMin');await pg.waitForTimeout(200);ok(await ev(pg,()=>$('rest').classList.contains('min')),'отдых не свернулся');await pg.click('#woRestT');await pg.click('#rSkip');ok(!(await pg.isVisible('#rest')),'отдых не закончился');
  /* выбранная в подходе камера помнится и в следующем */await ev(pg,()=>srCancel());await run(pg,0,0);ok(await ev(pg,()=>S.settings.camFace==='user'&&__cons[2]==='user'),'камера не запомнилась: '+J(await ev(pg,()=>__cons)))});

 await test('6.30: камера по старому адресу, без номера подхода, запускается сама; «Назад» в телефоне страницу камеры не трогает',async(pg)=>{
  await prep(pg);const r=await ev(pg,async()=>{const L=[];const h=e=>{if(e.data&&e.data.src==='podhod-chk')L.push(e.data)};addEventListener('message',h);const f=document.createElement('iframe');f.src='../index.html?embed=1&ex=squat&name=%D0%9F&delay=0&auto=1';document.body.appendChild(f);for(let i=0;i<60&&!L.some(d=>d.started&&d.cam);i++)await new Promise(r=>setTimeout(r,100));removeEventListener('message',h);const s=f.contentWindow.__chk.dump();f.remove();return{last:L.pop(),s,sr:!!SR}});
  ok(r.last&&r.last.started&&r.last.cam&&r.s.ex==='squat'&&!r.sr,J(r));const{default:fs}=await import('fs'),py=fs.readFileSync(new URL('../../build/prepare.py',import.meta.url),'utf8');ok(/hook = [^\n]*embed=1[^\n]*<0&&[\s\S]*backButton/.test(py),'скрытая страница камеры слушает «Назад»')});

 await test('6.30: настоящая камера и распознавание: второй подход начинается сразу, без новой загрузки',async()=>{
  const pg=await real({demo:true,cam:true}),got=[];pg.on('request',r=>{const m=/([\w]+\.(?:wasm|task))$/.exec(r.url());if(m)got.push(m[1])});await ev(pg,()=>{window.__cam=0;addEventListener('message',e=>{if(e.data&&e.data.src==='podhod-chk'&&e.data.cam)window.__cam=e.data.n});window.T_NOASK=true;S.settings.camIn=true;S.settings.warm=S.settings.cool=S.settings.voice=false;return startItems('Сила',[{ex:'curl',sets:3,reps:12,w:10,rest:30}],null)});
  const go=async j=>{await ev(pg,j=>setRun(0,j),j);await pg.waitForFunction(()=>SR&&__cam===SR.n&&SR.t0,null,{timeout:60000,polling:100});await fr(pg).waitForFunction(()=>{const c=document.getElementById('cv');return c.getContext('2d').getImageData(c.width>>1,c.height>>1,1,1).data[3]>0},null,{timeout:60000,polling:200})};
  await go(0);const n=got.length,b=await fr(pg).evaluate(()=>window.__b=Math.random());ok(got.join().includes('.wasm'),'распознавание не загрузилось');await ev(pg,()=>{srFinish(true);stopRest()});await pg.waitForTimeout(300);await go(1);ok(got.length===n&&await fr(pg).evaluate(()=>window.__b)===b,'загружено ещё раз: '+got)});
};
