/* 6.27: единый список окон (WIN в app.js). «Назад», свайпы, прокрутка страницы, окна над мастером */
export default async({test,ok,ev,real,SRVR,fs,path,ROOT})=>{
 /* «Назад» телефона: в браузере это шаг истории, он зовёт тот же backKey */
 const back=async pg=>{await pg.goBack();await pg.waitForTimeout(150)};
 const on=(pg,id)=>ev(pg,i=>!!document.querySelector('#'+i+'.on'),id);
 const J=JSON.stringify;
 /* настоящий жест пальцем */
 const drag=async(pg,x0,y0,x1,y1,hold)=>{const c=await pg.context().newCDPSession(pg),t=(type,x,y)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
  await t('touchStart',x0,y0);for(let i=1;i<=6;i++)await t('touchMove',x0+(x1-x0)*i/6,y0+(y1-y0)*i/6);const v=hold?await hold():null;await t('touchEnd');await c.detach();await pg.waitForTimeout(200);return v};
 /* старый WebView (Chromium 95) выбрасывает правила с :has(): делаем то же */
 const oldWebView=pg=>ev(pg,()=>{let n=0;const cut=o=>{for(let i=o.cssRules.length-1;i>=0;i--){const r=o.cssRules[i];if(r.selectorText&&r.selectorText.includes(':has(')){o.deleteRule(i);n++}else if(r.cssRules&&r.cssRules.length)cut(r)}};for(const s of document.styleSheets)try{cut(s)}catch(e){}return n});
 /* кнопка и правда видна сверху, а не лежит под другим окном */
 const above=(pg,sel)=>ev(pg,s=>{const e=document.querySelector(s);if(!e)return'нет '+s;const r=e.getBoundingClientRect(),t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return!!t&&(t===e||e.contains(t)||t.contains(e)&&!!t.closest('#sheet'))||'сверху '+(t&&(t.id||t.className))},sel);
 const work=pg=>ev(pg,async()=>{await startItems('Тест',[{ex:'curl',sets:3,reps:10,w:10,rest:60}],null);startRest(60)});

 await test('6.27: «Назад» с любой вкладки ведёт на «Сводку», со «Сводки» сворачивает приложение, скрытые разделы не открывает',async pg=>{
  for(const sect of [null,{hl:false,eat:false,hab:false,life:false,ana:false}]){
   const r=await ev(pg,s=>{if(s)S.settings.sect=s;else delete S.settings.sect;save();const o={};show('sum');o.sum=backKey()+':'+view;
    for(const v of ['home','cx','lib','me'].concat(s?[]:['hl','eat'])){meGrp='';show(v);o[v]=backKey()+':'+view}show('rec');backKey();o.rec=view;meGrp='';return o},sect);
   ok(r.sum==='false:sum','со «Сводки» не сворачивает: '+J(r));ok(r.rec==='home','«Восстановление»: '+J(r));for(const v in r)if(v!=='sum'&&v!=='rec')ok(r[v]==='true:sum',v+': '+J(r))}
  /* то же настоящей кнопкой */await pg.click('nav [data-v=me]');await back(pg);ok(await pg.isVisible('#v-sum'),'не на «Сводке»')});

 await test('6.27: плитка кардиобаллов при скрытом «Здоровье» открывает график, а не «Сводку»',async pg=>{
  await ev(pg,()=>{S.settings.sect={hl:false};save();show('home')});const t=pg.locator('#v-home [data-hg=hl]');ok(await t.count()>=1,'нет плитки');await t.first().click();
  ok(await on(pg,'met')&&await ev(pg,()=>view)==='home','открылось не то: '+await ev(pg,()=>view));await back(pg);ok(!(await on(pg,'met'))&&await ev(pg,()=>view)==='home','«Назад» с графика')});

 await test('6.27: старый WebView, мастер первого запуска: вопросы и окна открываются над ним',async pg=>{
  await oldWebView(pg);await ev(pg,()=>{S.onb=false;onbStart()});await pg.waitForTimeout(100);
  await ev(pg,()=>$('obClose').click());await pg.waitForTimeout(100);let a=await above(pg,'#askY');ok(a===true,'вопрос о выходе: '+a);
  await back(pg);ok(!(await on(pg,'sheet'))&&await on(pg,'onb')&&await ev(pg,()=>!S.onb),'«Назад» не вернул к мастеру');
  for(const [i,b] of [[2,'#obInv'],[4,'#obDev']]){await ev(pg,([i,b])=>{OB.i=i;onbDraw();document.querySelector(b).click()},[i,b]);await pg.waitForTimeout(150);a=await above(pg,'#sheetIn');ok(a===true,b+': '+a);
   /* шаги окна закрываются по одному, мастер остаётся */for(let k=0;k<4&&await on(pg,'sheet');k++)await back(pg);ok(!(await on(pg,'sheet'))&&await ev(pg,i=>WIN.top().id==='onb'&&OB.i===i,i),b+': после «Назад» не мастер')}
  /* ошибка шага видна над кнопками мастера */await ev(pg,()=>toast('Проверка'));await pg.waitForTimeout(350);const z=await ev(pg,()=>[+getComputedStyle($('toast')).zIndex,+getComputedStyle($('onb')).zIndex]);ok(z[0]>z[1],'тост под мастером: '+z);
  await back(pg);ok(await ev(pg,()=>OB.i)===3,'«Назад» не на шаг раньше')});

 await test('6.27: свернул тренировку во время отдыха: страницы листаются, свайп и обновление работают, «Назад» отдых не сбрасывает',async pg=>{
  await work(pg);await pg.waitForSelector('#rest.on');ok(await ev(pg,()=>getComputedStyle(document.body).overflowY)==='hidden','во время тренировки страница под ней листается');
  await pg.click('#woClose');await pg.waitForTimeout(100);await ev(pg,()=>{window.PT_ALL=false;SMT='day';show('sum')});ok(await ev(pg,()=>!!S.active.rest),'отдых пропал');
  await pg.mouse.move(195,500);await pg.mouse.wheel(0,400);await pg.waitForTimeout(250);const y=await ev(pg,()=>scrollY);ok(y>50,'страница не прокрутилась: '+y);
  await ev(pg,()=>window.scrollTo(0,0));const tr=await drag(pg,200,250,200,340,()=>ev(pg,()=>$('ptr').style.transform));ok(tr&&!tr.includes('-80px'),'потягивание не началось: '+tr);
  await drag(pg,300,60,120,62);ok(await ev(pg,()=>SMT)==='week','свайп не перелистнул');
  await pg.click('nav [data-v=me]');await back(pg);ok(await ev(pg,()=>view==='sum'&&!!(S.active&&S.active.rest)),'«Назад» на вкладке сбросил отдых');
  await ev(pg,()=>openWorkout());ok(await pg.isVisible('#rest'),'отдых не виден после возврата')});

 await test('6.27: карточка упражнения во время отдыха: «Назад» закрывает её, а тренировка остаётся',async pg=>{
  await work(pg);await ev(pg,()=>openEx('curl'));await back(pg);ok(!(await on(pg,'exd'))&&await on(pg,'wo')&&await on(pg,'rest'),'закрылось не то');
  await back(pg);ok(!(await on(pg,'wo'))&&await ev(pg,()=>!!S.active.rest),'второе «Назад» не свернуло тренировку')});

 await test('6.27: «Назад» закрывает верхнее окно: «Анализ» и «Цель»',async pg=>{
  await ev(pg,()=>{show('sum');openAna('week')});await back(pg);ok(!(await on(pg,'ana'))&&await ev(pg,()=>view)==='sum','«Анализ» остался или сменилась вкладка');
  await ev(pg,()=>openGoal());await back(pg);ok(!(await on(pg,'gol')),'«Цель» осталась');
  ok(await ev(pg,()=>view==='sum'&&backKey()===false),'после окон не «Сводка»')});

 await test('6.27: «Назад» в «Сравнении» закрывает его, а показатель под ним остаётся',async pg=>{
  await ev(pg,()=>{show('sum');openMet('steps')});await pg.click('#cmpGo');ok(await on(pg,'cmp'),'сравнение не открылось');await back(pg);ok(!(await on(pg,'cmp'))&&await on(pg,'met'),'закрылся экран под сравнением');await back(pg);ok(!(await on(pg,'met'))&&await ev(pg,()=>view)==='sum','показатель не закрылся')});

 await test('6.27: слайды итогов листаются свайпом и закрываются «Назад»',async pg=>{
  await ev(pg,()=>{show('sum');slOpen({date:today(),ts:Date.now(),title:'Т',dur:1800,ex:[{id:'curl',sets:[{reps:10,w:10,done:true}]}]},[])});const i=()=>ev(pg,()=>SLD&&SLD.i);
  await drag(pg,300,500,100,505);ok(await on(pg,'sld')&&await i()===1,'свайп влево: слайд '+await i());await drag(pg,100,500,300,505);ok(await on(pg,'sld')&&await i()===0,'свайп вправо: слайд '+await i());
  await drag(pg,100,500,300,505);ok(await on(pg,'sld')&&await i()===0,'на первом слайде свайп назад закрыл показ');await pg.mouse.click(300,500);ok(await i()===1,'нажатие не листает');
  await back(pg);ok(!(await on(pg,'sld'))&&await ev(pg,()=>view==='sum'&&!SLD),'«Назад» не закрыл слайды')});

 await test('6.27: «Назад» из выбора упражнения возвращает в правку тренировки, черновик цел, выход с правками спрашивает',async pg=>{
  await ev(pg,()=>{S.hist=[{id:'e1',ts:Date.now()-864e5,date:dAgo(1),title:'Моя',dur:600,ex:[{id:'curl',target:10,sets:[{w:8,reps:11}]}]}];save();editHist(0)});
  /* без правок закрывается сразу */await back(pg);ok(!(await on(pg,'sheet')),'нетронутое окно не закрылось');await ev(pg,()=>editHist(0));
  await pg.fill('#heN','спина ок');await pg.click('#heAddEx');ok(await on(pg,'pick'),'не открылся выбор');await back(pg);
  ok(!(await on(pg,'pick'))&&await on(pg,'sheet')&&await pg.inputValue('#heN')==='спина ок','правка не вернулась');
  await back(pg);ok(await pg.isVisible('#askY')&&await pg.isVisible('#askN'),'выход с правками не спросил');await pg.click('#askN');ok(await pg.inputValue('#heN')==='спина ок','«Продолжить» потеряло ввод');
  await pg.mouse.click(195,10);ok(await pg.isVisible('#askY'),'касание фона не спросило');await back(pg);ok(await pg.isVisible('#heN'),'«Назад» на вопросе не вернул форму');
  await back(pg);await pg.click('#askY');ok(!(await on(pg,'sheet'))&&await ev(pg,()=>!S.hist[0].note),'выход без сохранения');
  /* быстрая запись: то же правило */await ev(pg,()=>{qlOpen()});if(await pg.locator('#qlEx').count()){await pg.click('#qlEx');await back(pg);ok(!(await on(pg,'pick'))&&await pg.isVisible('#qlOk'),'быстрая запись не вернулась')}});

 await test('6.27: окно выбора при входе закрыли: вход отменён, прежнее состояние и данные на месте, повторный вход работает',async pg=>{
  const srv={state:{v:2,hist:[{id:'c1',ts:1,date:'2026-12-01',title:'Облако',dur:60,ex:[]}],meas:[],cx:[]},updated:5,puts:[],out:[]};
  srv.extra=(u,rq)=>u.pathname==='/api/auth/google'?{o:{token:'sess1',mcp:'M'.repeat(40),user:{name:'Т',email:'user@example.com'},hasState:true,updated:5}}:u.pathname==='/api/auth/logout'?(srv.out.push(rq.headers().authorization),{o:{ok:true}}):null;await SRVR(pg,srv);
  await ev(pg,()=>{window.__gid=async()=>'good';S.hist=[{id:'l1',ts:2,date:'2026-12-02',title:'Телефон',dur:60,ex:[]}];save();saveFlush();window.__s0=JSON.stringify(S.sync);show('me');meOpen('cloud')});
  const login=async()=>{await pg.click('#gIn');await pg.waitForSelector('#sheetIn [data-h=merge]')};
  for(const [n,f] of [['«Назад»',()=>back(pg)],['касание фона',()=>pg.mouse.click(195,10)]]){await login();ok(await ev(pg,()=>!syncOn()),'вход записан до выбора');await f();await pg.waitForTimeout(300);
   const r=await ev(pg,()=>({same:JSON.stringify(S.sync)===__s0,disk:JSON.stringify((JSON.parse(localStorage.getItem(KEY)||'{}').sync))===__s0,h:S.hist.map(x=>x.id).join(),t:$('toast').textContent}));
   ok(r.same&&r.disk&&r.h==='l1'&&/отмен/.test(r.t),n+': '+J(r))}
  ok(srv.out.length===2&&srv.out.every(x=>x==='Bearer sess1')&&!srv.puts.length,'выданный вход не отозван: '+J([srv.out,srv.puts.length]));
  await login();await pg.click('[data-h=merge]');await pg.waitForTimeout(1200);ok(await ev(pg,()=>S.sync.token==='sess1'&&S.hist.map(x=>x.id).sort().join()==='c1,l1'),'«Объединить» не сработало')});

 await test('6.27: окно весов закрыли: поиск остановлен, итог не всплывает поверх другой формы',async pg=>{
  await pg.clock.install();
  await ev(pg,()=>{window.__stop=0;const L={};window.__ble=L;window.Capacitor={Plugins:{BluetoothLe:{initialize:async()=>{},isEnabled:async()=>({value:true}),stopLEScan:async()=>{__stop++},requestLEScan:async()=>{},addListener:async(n,f)=>{L[n]=f;return{remove:async()=>{delete L[n]}}}}}}});
  for(const [n,f] of [['«Назад»',()=>ev(pg,()=>{backKey()})],['касание фона',()=>pg.mouse.click(195,10)],['другое окно',()=>ev(pg,()=>addMeas())]]){
   await ev(pg,()=>scaleStart());ok(await pg.isVisible('#scW')&&await ev(pg,()=>SC.on&&!!__ble.onScanResult),n+': поиск не идёт');const s0=await ev(pg,()=>__stop);
   await f();await ev(pg,()=>Promise.resolve());ok(await ev(pg,s=>!SC.on&&!__ble.onScanResult&&__stop>s,s0),n+': поиск не остановлен');
   await ev(pg,()=>addMeas());await pg.fill('#sheetIn [data-k=waist]','80');await pg.clock.runFor(50000);ok(await pg.locator('#sheetIn [data-k=waist]').count()===1&&await pg.inputValue('#sheetIn [data-k=waist]')==='80',n+': форму замера заменило окно весов');await ev(pg,()=>closeSheet())}
  /* окно не закрывали: итог приходит как раньше */await ev(pg,()=>scaleStart());await pg.clock.runFor(46000);ok(/не найдены/.test(await pg.innerText('#sheetIn')),'нет итога поиска');
  await pg.click('#scRe');await pg.waitForSelector('#scW');ok(await ev(pg,()=>SC.on),'повторный поиск остановился сам')});

 await test('6.27: каждое окно из разметки попадает в список и закрывается «Назад»',async pg=>{
  const r=await ev(pg,()=>[...document.querySelectorAll('.full')].filter(e=>!['onb','wo','bk'].includes(e.id)).map(e=>{e.classList.add('on');const t=WIN.top(),a=t&&t.id===e.id;backKey();return a&&!e.classList.contains('on')&&!WIN.top()?'':e.id}).filter(Boolean));ok(!r.length,'мимо списка: '+r)});

 await test('6.27: в стилях и коде нет нового :has(), dvh и отдельных rotate/scale: старый WebView их не понимает',async()=>{
  const dir=path.join(ROOT,'app'),html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
  /* разрешённое: только украшения, без которых всё работает. Новое правило лучше сделать классом из кода (WIN.sync в app.js) */
  const OK={
   '.wostage .srbox{height:clamp(240px,calc(100dvh - 470px - var(--sab) - var(--sat)),56vh)}':'строкой выше у той же камеры стоит обычная высота 56vh'};
  let css=html;for(const k in OK){ok(html.includes(k),'в списке исключений лишнее: '+k);css=css.split(k).join('')}
  const bad=[/.{0,50}:has\(.{0,40}/,/.{0,50}\d(?:dvh|svh|lvh)\b.{0,20}/,/.{0,50}[;{\s](?:rotate|translate|scale):.{0,20}/];
  for(const b of bad){const m=css.match(b);ok(!m,'index.html: '+(m&&m[0]))}
  for(const f of fs.readdirSync(dir).filter(x=>x.endsWith('.js'))){const m=fs.readFileSync(path.join(dir,f),'utf8').match(/.{0,50}:has\((?=[#.[>+~\w]).{0,40}/);ok(!m,f+': '+(m&&m[0]))}});

await test('Мини-окно: тумблер включается с одного нажатия, и сам, и по строке, и прямо в настройках',async()=>{const pg=await real({at:'2026-12-23T10:00:00',demo:1}),st=()=>ev(pg,()=>[!!S.settings.pip,$('ppOn')&&$('ppOn').classList.contains('on')]);
 await ev(pg,()=>{window.T_FL={ok:false};window.Capacitor={Plugins:{Pip:{set:async()=>({supported:true})},Float:{perm:async()=>T_FL,state:async()=>{},ask:async()=>{}}}};S.settings.pip=false;S.settings.pipKind='pip';save();pipSheet()});await pg.waitForSelector('.srow.tap #ppOn');
 await pg.click('#ppOn');ok(JSON.stringify(await st())==='[true,true]','нажатие сработало дважды');await pg.click('#ppOn');ok(JSON.stringify(await st())==='[false,false]');await pg.click('.srow.tap:has(#ppOn) .sp');ok(JSON.stringify(await st())==='[true,true]','по строке');await ev(pg,()=>{closeSheet();S.settings.pip=false;save();renderSet();for(let e=$('pipRow');e;e=e.parentElement)if(e.tagName==='DETAILS')e.open=true});
 /* в настройках: тумблер включает сразу, текст строки открывает подробности */await ev(pg,()=>$('pipTg').click());ok(await ev(pg,()=>S.settings.pip===true&&$('pipTg').classList.contains('on')&&!$('sheet').classList.contains('on')));await ev(pg,()=>$('pipRow').click());await pg.waitForSelector('#ppOn');await ev(pg,()=>{closeSheet();S.settings.pip=false;S.settings.pipKind='float';save();$('pipTg').click()});
 /* плавающему нужно разрешение: сразу показываем, где его дать */await pg.waitForFunction(()=>$('ppPerm')&&$('ppPerm').style.display==='block');ok((await st())[0]===true)});
};
