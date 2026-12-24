/* 6.28: «Сводка», переходы, скорость, серии и привычки прошлых недель */
export default async({test,ok,ev,recAdd,BASE,fs,path,ROOT})=>{
 const J=JSON.stringify,flush=pg=>ev(pg,()=>{save();saveFlush()});
 /* общие заготовки в странице: понедельник недели n недель назад, запись силовой и кардио */
 const seed=pg=>ev(pg,()=>{window.T_MON=n=>dShift(weekStart(today()),-7*n);
  window.T_WO=(d,x)=>Object.assign({date:d,ts:Date.parse(d+'T18:00'),title:'Сила',cx:'c1',dur:2400,ex:[{id:'squat',kind:'reps',target:10,sets:[{reps:10,w:20}]}]},x);
  window.T_CARD=(d,x)=>T_WO(d,Object.assign({title:'Кардио',cx:'c4',ex:[{id:'bike',kind:'cardio',target:30,sets:[{reps:30}]}]},x))});

 await test('6.28: новая цель и новый план не обнуляют серию прошлых недель',async pg=>{await seed(pg);
  await ev(pg,()=>{S.profile.freq=3;S.hist=[];for(let w=10;w>=1;w--)for(const i of[0,2])S.hist.push(T_WO(dShift(T_MON(w),i)));/* третий день недели — кардио из плана */for(let w=10;w>=1;w--)S.hist.push(T_CARD(dShift(T_MON(w),4)));S.hist.sort((a,b)=>a.ts-b.ts)});await flush(pg);
  const a=await ev(pg,()=>streaks());ok(a.cur===10&&a.best===10,'исходная серия: '+J(a));
  /* цель меняем в профиле, как человек */await pg.click('nav [data-v=me]');await pg.click('#profEdit');await pg.waitForSelector('#sheet.on');
  await ev(pg,()=>{closeSheet();S.profile.freq=4;save()});let r=await ev(pg,()=>streaks());ok(r.cur===10&&r.best===10,'после новой цели: '+J(r));
  /* новый план: другие комплексы, кардио больше нет */
  await ev(pg,()=>{saveFlush();const a=planDefaults();a.freq=4;a.days=null;a.seed=3;a.plan=planBuild(a);planApply(a);saveFlush()});r=await ev(pg,()=>({s:streaks(),f:S.profile.freq,q:q3Prog(),ach:ACH.find(a=>a.id==='streak8').f(S,{bestStreak:streaks().best})}));ok(r.s.cur===10&&r.s.best===10&&r.ach,'после нового плана: '+J(r));
  /* прошлая неделя в «Анализе» — по старой цели, эта по новой */const fr=await ev(pg,()=>[anWeek(T_MON(1)).fr,anWeek(T_MON(0)).fr,S.profile.freq]);ok(fr[0]===3&&fr[1]===fr[2],'цели недель: '+fr);
  /* слияние с облаком, где этих отметок нет */
  r=await ev(pg,()=>{const cl=JSON.parse(JSON.stringify(forServer()));delete cl.norms;cl.hist.forEach(h=>delete h.wc);S=Object.assign(defaults(),mergeAll(cl,JSON.parse(JSON.stringify(S)),0,[]),{sync:S.sync});return streaks()});ok(r.cur===10,'после слияния: '+J(r));
  /* и после перезапуска */await flush(pg);await pg.reload();await pg.waitForTimeout(500);r=await ev(pg,()=>streaks());ok(r.cur===10&&r.best===10,'после перезапуска: '+J(r))});

 await test('6.28: повышенная цель действует с этой недели, пауза серию держит, лишнего журнал не копит',async pg=>{await seed(pg);
  const r=await ev(pg,async()=>{S.profile.freq=2;S.hist=[];for(const w of[5,4,2,1])for(const i of[0,2])S.hist.push(T_WO(dShift(T_MON(w),i)));S.settings.care={pz:[{f:T_MON(3),t:dShift(T_MON(3),6),why:'trip'}]};save();saveFlush();const a=streaks();
   for(let i=0;i<5;i++){S.notes['k'+i]='x';save();saveFlush()}const n=Object.keys(S.norms).length;S.profile.freq=5;save();saveFlush();const b=streaks();S.hist.push(T_WO(today()));save();saveFlush();const c=streaks();S.settings.care={};return{a,b,c,n,m:Object.keys(S.norms).length,bad:nzState({norms:{0:{f:'3',w:'<b>',pf:'x'},'zz':{}},hist:[]}).norms,no:streaks().best}});
  ok(r.a.cur===4&&r.b.cur===4&&r.c.cur===4&&r.no===2,'серия: '+J(r));ok(r.n===1&&r.m===2,'записей в журнале: '+J(r));ok(J(r.bad)==='{"0":{"f":3,"w":"0000000","pf":""}}','чистка журнала: '+J(r.bad))});

 await test('6.28: привычки прошлых дней не меняются от нового плана и новой нормы калорий',async pg=>{await seed(pg);
  const st=()=>ev(pg,()=>{const s=habStats();return{bal:s.bal,bad:s.bad,skip:habAll().filter(x=>x.bad.some(b=>b.k==='skip')).length,over:habAll().filter(x=>x.bad.some(b=>b.k==='over')).length}});
  await ev(pg,()=>{S.hist=[];S.week={0:'c1',1:null,2:'c2',3:null,4:'c3',5:null,6:null};S.planFrom=T_MON(4);habState().since=dAgo(60);S.food={days:{},goals:{kcal:2200}};
   for(let i=60;i>=1;i--){const d=dAgo(i);if([0,2,4].includes(dow(d))&&d>=S.planFrom&&d!==dShift(T_MON(2),2))S.hist.push(T_WO(d));foodDay(d).items=[{id:'f'+i,n:'Рис',kcal:2100,p:50,g:100,t:'13:00'}]}});await flush(pg);
  const a=await st();ok(a.skip===1&&a.over===0,'до плана пропусков быть не должно, пропуск один: '+J(a));
  await ev(pg,()=>{S.week={0:null,1:'c1',2:null,3:'c2',4:null,5:'c3',6:null};S.planFrom=today();S.food.goals.kcal=1500;save();saveFlush()});const b=await st();
  ok(J(a)===J(b),'прошлое пересчиталось: '+J([a,b]));
  /* сегодняшний день уже по новой норме */ok(await ev(pg,()=>{foodDay(today()).items=[{id:'z',n:'Рис',kcal:1800,p:5,g:100,t:'13:00'}];save();return habDay(today()).bad.some(x=>x.k==='over')}),'новая норма не действует сегодня')});

 await test('6.28: нажатие не ждёт пересчёта достижений, награда приходит следом, упражнения находятся быстро',async pg=>{/* как в приложении на телефоне: в браузере запись идёт сразу, ради второй вкладки (woplay.js) */await pg.addInitScript(()=>{window.T_NOASK=true});await pg.reload();await pg.waitForTimeout(500);await seed(pg);
  const r=await ev(pg,async()=>{let T=0,L=0;const t0=totals;totals=function(){T++;return t0.apply(this,arguments)};S.flags.ach=[];S.hist=[T_WO(dAgo(1))];
   const find=Array.prototype.find;Array.prototype.find=function(){if(this.length>200)L++;return find.apply(this,arguments)};for(let i=0;i<50;i++)EX('x_reverse_flyes');const slow=L;Array.prototype.find=find;
   save();const now=T,had=S.flags.ach.length;await new Promise(q=>setTimeout(q,1100));const o={now,had,slow,later:T,ach:S.flags.ach.includes('first'),toast:$('toast').textContent};
   S.custom.push({id:'uq1',n:'Моё',m:['chest'],m2:[],eq:['none'],t:'strength',p:'squat'});o.mine=EX('uq1').n;S.custom=[];S.gone={uq1:{id:'uq1',n:'Было',m:[],eq:[]}};o.gone=EX('uq1').n;ALLX.push({id:'zz_new',n:'Новое',m:[],m2:[],eq:[]});o.cat=EX('zz_new').n;ALLX.pop();o.none=EX('нет').n;return o});
  ok(r.now===0&&r.had===0,'save() считает всю историю сразу: '+J(r));ok(r.later>=1&&r.ach&&/Новое достижение/.test(r.toast),'награда не пришла: '+J(r));ok(r.slow===0,'EX перебирает справочник: '+r.slow);
  ok(r.mine==='Моё'&&r.gone==='Было'&&r.cat==='Новое'&&r.none==='нет','поиск упражнения: '+J(r))});

 await test('6.28: база не прочиталась при запуске: данные не затираются, «Повторить» возвращает всё',async pg=>{
  await ev(pg,()=>{S.meas=[{date:'2026-12-01',weight:80}];save();saveFlush()});await pg.waitForTimeout(400);
  await pg.addInitScript(()=>{const g=IDBObjectStore.prototype.get;IDBObjectStore.prototype.get=function(k){if(k==='state'&&localStorage.getItem('t-fail'))throw new Error('read failed');return g.apply(this,arguments)}});
  await ev(pg,()=>{localStorage.setItem('podhod-idb','1');localStorage.setItem('t-fail','1');localStorage.removeItem(KEY);window.saveFlush=()=>{};saveQ=false});await pg.reload();await pg.waitForTimeout(1100);
  let r=await ev(pg,()=>({n:S.meas.length,t:($('saveErr')||{}).textContent||'',onb:$('onb').classList.contains('on'),mark:localStorage.getItem('podhod-idb')}));ok(/Данные не прочитались/.test(r.t)&&!r.onb&&r.mark==='1','нет плашки: '+J(r));
  await ev(pg,()=>{S.notes.squat='x';save();saveFlush()});await pg.waitForTimeout(300);await ev(pg,()=>localStorage.removeItem('t-fail'));
  await pg.click('#slRe');await pg.waitForTimeout(1000);r=await ev(pg,()=>({n:S.meas.length,bad:!!$('saveErr')}));ok(r.n===1&&!r.bad,'данные затёрты пустыми: '+J(r));
  /* копия дня из плашки, запись снова работает */
  await ev(pg,()=>{localStorage.setItem('podhod-idb','1');localStorage.setItem('t-fail','1');localStorage.removeItem(KEY);saveQ=false});await pg.reload();await pg.waitForTimeout(1100);await pg.click('#slCp');await pg.click('#sheet [data-snap]');await pg.click('#askY');await pg.waitForTimeout(700);
  r=await ev(pg,async()=>{localStorage.removeItem('t-fail');return{n:S.meas.length,bad:!!$('saveErr'),db:JSON.parse(await DBS.get('state')).meas.length}});ok(r.n===1&&!r.bad&&r.db===1,'копия: '+J(r));
  /* записи в базе и правда нет: обычный запуск без плашки */
  await ev(pg,async()=>{await DBS.wipe();localStorage.setItem('podhod-idb','1');localStorage.removeItem(KEY);saveQ=false});await pg.reload();await pg.waitForTimeout(1100);ok(await ev(pg,()=>!$('saveErr')),'плашка при пустой базе')});

 await test('6.28: конец отдыха в фоне слышен и с выключенным звуком, канал по настройкам',async pg=>{
  const r=await ev(pg,()=>{const L=[],C=[];window.Capacitor={Plugins:{LocalNotifications:{cancel:async()=>{},removeDeliveredNotifications:async()=>{},schedule:async o=>{L.push(o.notifications[0].channelId)},createChannel:async c=>{C.push(c)},checkPermissions:async()=>({display:'granted'})}}};
   for(const[s,v]of[[true,true],[true,false],[false,true],[false,true],[false,false]]){S.settings.sound=s;S.settings.vibro=v;const n=L.length;restNotify(60,'Дальше: жим');if(L.length===n)L.push('')}window.Capacitor=undefined;return{L,C}});
  ok(J(r.L)===J(['rest2','rest3s','rest3v','rest3v','']),'каналы: '+J(r.L));const c=id=>r.C.filter(x=>x.id===id);ok(r.C.length===3&&c('rest2')[0].vibration===true&&!c('rest2')[0].sound&&c('rest3s')[0].vibration===false&&c('rest3v')[0].vibration===true&&c('rest3v')[0].sound==='nf_silent.wav','настройки каналов: '+J(r.C));
  ok(fs.existsSync(path.join(ROOT,'app/build/native/res/raw/nf_silent.wav')),'нет файла тишины')});

 await test('6.28: после тренировки, начатой с кардио, экран снова гаснет',async pg=>{
  const r=await ev(pg,async()=>{let on=0;const W={request:async()=>{await new Promise(q=>setTimeout(q,40));on++;const L=[];return{addEventListener:(t,f)=>L.push(f),release:async()=>{on--;L.forEach(f=>f())}}}};Object.defineProperty(navigator,'wakeLock',{value:W,configurable:true});S.settings.awake=true;
   const wait=t=>new Promise(q=>setTimeout(q,t));await startItems('Кардио',[newItem('bike')]);openBike(0);await wait(120);const mid=on;await wake(false);await wait(60);const end=on;
   /* закончил раньше, чем телефон ответил */wake(true);wake(false);await wait(120);const quick=on;wake(true);await wait(80);const again=on;await wake(false);return{mid,end,quick,again,z:on}});
  ok(r.mid===1&&r.end===0&&r.quick===0&&r.again===1&&r.z===0,'блокировки экрана: '+J(r))});

 await test('6.28: «Комплекс» без комплексов предлагает, что делать, и закрывается кнопкой',async pg=>{
  await ev(pg,()=>{S.cx=[];S.week={};show('home')});await pg.click('#freeBtn');ok(await pg.isVisible('#fbPlan'),'пустое окно');await pg.click('#sheet [data-close]');ok(!(await pg.isVisible('#sheet.on')),'«Отмена»');
  await pg.click('#freeBtn');await pg.click('#fbTpl');ok(await pg.isVisible('#cxTpl [data-tpl]'),'готовые программы не открылись');
  await ev(pg,()=>show('home'));await pg.click('#freeBtn');await pg.click('#fbPlan');await pg.waitForTimeout(100);ok(await pg.isVisible('#sheet.on'),'мастер плана не открылся');
  await ev(pg,()=>{closeSheet();S.cx=demoDefaults().cx;show('home')});await pg.click('#freeBtn');ok(await pg.locator('#sheet [data-go]').count()===4&&await pg.isVisible('#sheet [data-close]'),'список комплексов')});

 await test('6.28: советы про вес и технику ведут к весу и к камере',async pg=>{
  await ev(pg,()=>{S.meas=[];S.flags.checked=0;S.hist=[];show('home')});await pg.click('#coachBox .nowAll');let t=await pg.innerText('#sheetIn');ok(!t.includes('во вкладке «Здоровье»'),'зовёт на вкладку');ok((t.match(/Запиши вес/g)||[]).length===1,'вес не один раз: '+t);
  await pg.click('#sheetIn .tpb[data-now=chk]');ok((await pg.innerText('#sheetIn')).includes('Что проверяем?'),'не выбор упражнения для камеры');
  await ev(pg,()=>closeSheet());await pg.click('#coachBox .nowAll');await pg.click('#sheetIn .tpb[data-now=meas]');ok(await pg.locator('#sheetIn [data-k=weight]').count()===1,'не окно веса');
  const to=await ev(pg,()=>{closeSheet();S.meas=[{date:dAgo(40),weight:90},{date:dAgo(36),weight:90},{date:dAgo(10),weight:88}];return dayNow('home').tips.find(x=>/взвешивание/.test(x.t)).to});ok(to==='body:weight','давнее взвешивание: '+to)});

 await test('6.28: восстановление считает минуты любого кардио',async pg=>{
  const r=await ev(pg,()=>{const q=(id,m,k)=>{S.hist=[{date:today(),ts:Date.now(),title:'к',dur:m*60,ex:[{id,kind:'cardio',sets:k?Array(k).fill({reps:m/k}):[{reps:m}]}]}];return recovery().quads};return{bike:q('bike',60),run:q('x_m_run',120),run2:q('x_m_run',120,4),short:q('walk',5),walk:q('walk',60),ell:q('x_m_ellip',60)}});
  ok(r.bike===50&&r.run<50&&r.run===r.run2&&r.short>=95&&r.walk>r.ell&&r.walk<95&&r.ell===50,'проценты: '+J(r))});

 await test('6.28: в конце недели совет про цель честный',async pg=>{
  const at=(d,n)=>ev(pg,([n])=>{S.profile.freq=3;S.week={};S.hist=[];for(let i=0;i<n;i++)S.hist.push({date:dShift(weekStart(today()),i),ts:Date.parse(dShift(weekStart(today()),i)+'T10:00'),title:'т',cx:'c1',dur:1800,ex:[{id:'squat',sets:[{reps:10}]}]});return coachTips().find(t=>/На этой неделе/.test(t))},[n]);
  await pg.clock.setFixedTime(new Date(2026,11,27,12));let t=await at(0,2);ok(/нужна тренировка сегодня/.test(t)&&!/другие дни/.test(t),'воскресенье, 2 из 3: '+t);t=await at(0,1);ok(/уже не закрыть/.test(t),'воскресенье, 1 из 3: '+t);
  await pg.clock.setFixedTime(new Date(2026,11,26,12));t=await at(0,1);ok(/сегодня и каждый день/.test(t),'суббота, 1 из 3: '+t);await pg.clock.setFixedTime(new Date(2026,11,23,12));t=await at(0,1);ok(/Осталось 2, впереди 5 дней/.test(t),'среда: '+t)});

 await test('6.28: подсказка «До достижения…»: названия как в списке, склонение, без уже полученного',async pg=>{await seed(pg);
  const r=await ev(pg,()=>{const o={};S.hist=[];for(let i=0;i<9;i++)S.hist.push(T_WO(dAgo(9-i),{ex:[{id:'squat',sets:[{reps:1}]}]}));S.profile.freq=7;o.w=achNext();
   S.hist=[];for(let i=0;i<11;i++)S.hist.push(T_WO(dAgo(11-i),{ex:[{id:'deadlift',sets:[{reps:1,w:i?0:700}]}]}));o.ton=achNext();
   /* рекорд 10 недель, сейчас 3: к «4 неделям» не зовём */S.profile.freq=1;S.hist=[];for(let w=16;w>=1;w--)if(w!==4&&w!==5&&w!==6)S.hist.push(T_WO(T_MON(w),{ex:[{id:'squat',sets:[{reps:1}]}]}));o.s=streaks();o.old=achNext();return o});
  ok(r.w==='До достижения «10 тренировок»: ещё 1 тренировка.','тренировки: '+r.w);ok(/^До достижения «Первая тонна»: ещё 0,3 тонны\.$/.test(r.ton),'тонны: '+r.ton);ok(r.s.best===10&&r.s.cur===3&&!r.old,'серия: '+J([r.s,r.old]))});

 await test('6.28: данные самой первой версии переносятся вместе с историей и замерами',async pg=>{
  await pg.route('**/*',r=>new URL(r.request().url()).hostname==='localhost'?r.continue():r.abort());
  await pg.goto(BASE.replace('?demo=1',''));await ev(pg,async()=>{saveQ=false;localStorage.clear();await DBS.wipe();saveQ=false;localStorage.setItem('podhod-v1',JSON.stringify({plan:{0:{items:[{id:'squat',sets:4,reps:9,w:5,rest:60,step:1}]},1:{bike:25}},hist:[{date:'2025-01-06',title:'Ноги',day:0,dur:1800,ex:[{id:'squat',target:9,full:true,sets:[{reps:9,w:5,done:true}]}]},{type:'bike',date:'2025-01-07',dur:1500}],body:[{date:'2025-01-06',kg:90}]}))});
  await pg.reload();await pg.waitForTimeout(700);const r=await ev(pg,()=>({h:S.hist.length,m:S.meas[0]&&S.meas[0].weight,c1:S.cx.length&&S.cx[0].items[0].reps,c4:S.cx.length&&S.cx[3].items[0].reps,wk:S.week[0]}));ok(r.h===2&&r.m===90&&r.c1===9&&r.c4===25&&r.wk==='c1','перенос: '+J(r))});

 await test('6.28: кнопки «Устройства» и «Данные» открывают свои окна, а не пустой «Аккаунт»',async pg=>{
  await ev(pg,()=>{S.health={steps:[],hr:[],sleep:[]};show('sum')});for(const[n,t]of[['Устройства','Мои устройства'],['Данные','Сторонние данные']]){await ev(pg,()=>{closeFull('stg');readySheet()});await pg.click(`#sheetIn [data-rg]:has-text("${n}")`);await pg.waitForTimeout(100);ok(await pg.isVisible('#stg.on')&&(await pg.innerText('#stg')).includes(t),n+' из «Готовности»')}
  for(const n of['Устройства','Сторонние данные']){await ev(pg,()=>{closeFull('stg');helpOpen('hl')});await pg.click(`#sheetIn [data-hla]:has-text("${n}")`);await pg.waitForTimeout(100);ok(await pg.isVisible('#stg.on')&&await ev(pg,()=>view)==='sum',n+' из справки')}});

 await test('6.28: свайп перешагивает выключенные разделы',async pg=>{
  const st=()=>ev(pg,()=>view+':'+(view==='sum'?SMT:view==='hl'?HLT:view==='eat'?FT:''));
  await ev(pg,()=>{window.PT_ALL=false;S.settings.sect={hl:false,eat:false};save();SMT='ach';show('sum')});await ev(pg,()=>swipe(1));ok(await st()==='home:','со «Сводки»: '+await st());await ev(pg,()=>swipe(-1));ok(await st()==='sum:ach','обратно: '+await st());
  await ev(pg,()=>{show('lib');swipe(1)});ok(await st()==='me:','с «Упражнений»: '+await st());await ev(pg,()=>swipe(-1));ok(await st()==='lib:','с «Аккаунта»: '+await st());
  await ev(pg,()=>{S.settings.sect={hab:false,life:false};save();HLT='body';show('hl');swipe(1)});ok(await st()==='home:','пустое «Личное»: '+await st())});

 await test('6.28: «+ Еда» и переходы со «Сводки» открывают сегодняшний день дневника',async pg=>{
  const y=()=>ev(pg,()=>{closeSheet();FD=dAgo(1);FT='ref';show('sum')});
  await y();await pg.click('#smFood');await pg.waitForSelector('#sheet.on');ok(await ev(pg,()=>FD===today()&&FT==='today'),'«+ Еда» пишет в '+await ev(pg,()=>FD));
  await recAdd(pg,'Тест каша',200,5,{noOpen:1});await pg.waitForTimeout(150);ok(await ev(pg,()=>(S.food.days[today()].items||[]).some(i=>i.n==='Тест каша')&&!((S.food.days[dAgo(1)]||{}).items||[]).length),'еда ушла не в сегодня');
  await y();await pg.click('#sumPage [data-blk=food] .lnk');ok(await ev(pg,()=>view==='eat'&&FD===today()&&FT==='today'),'«Дневник ›»');
  await y();await ev(pg,()=>helpOpen('eat'));await pg.click('#sheetIn [data-hla="1"]');await pg.waitForTimeout(100);ok(await ev(pg,()=>FD===today()),'«Записать еду» из справки')});

 await test('6.28: на «Неделе» и «Достижениях» нет карточек вкладки «День»',async pg=>{
  await ev(pg,()=>{window.PT_ALL=false;SMT='day';show('sum')});ok(await pg.isVisible('#q3')&&await pg.isVisible('#anSum'),'на «Дне» нет блоков');
  for(const t of['week','ach']){await pg.click(`#smTabs [data-smt=${t}]`);ok(await pg.isVisible('#smExtra'),t+': нет своего блока');const L=await ev(pg,()=>[...document.querySelectorAll('#sumPage [data-blk],#careBox_sum')].filter(e=>e.offsetHeight).map(e=>e.dataset.blk||e.id));ok(!L.length,t+': видны '+L)}
  await pg.click('#smTabs [data-smt=day]');ok(await pg.isVisible('#q3')&&await pg.isVisible('#anSum')&&await pg.isVisible('#sumPage .layBtn'),'«День» не вернулся')});

 await test('6.28: «Связи» не делают выводов по трём дням и по случайному разбросу',async pg=>{
  const r=await ev(pg,()=>{const mk=(a,b)=>anLink({k:'t',thr:100,dir:-1,a,b,up:v=>'больше на '+Math.round(v),down:v=>'меньше',same:()=>'почти не влияет',need:(x,y)=>'нужно '+x+','+y});const n=(c,m,s)=>Array.from({length:c},(_,i)=>m+(i%2?s:-s));
   return{three:mk(n(3,2400,50),n(3,2200,50)),noise:mk(n(10,2380,450),n(10,2200,450)),real:mk(n(12,2500,150),n(12,2200,150)),same:mk(n(10,2210,100),n(10,2200,100))}});
  ok(!r.three.big&&r.three.txt==='нужно 5,5','три дня: '+J(r.three));ok(!r.noise.big&&/случайную/.test(r.noise.txt),'разброс: '+J(r.noise));ok(r.real.big&&/больше на 300/.test(r.real.txt),'настоящая связь: '+J(r.real));ok(!r.same.big&&/не влияет/.test(r.same.txt),'нет разницы');
  /* сегодняшний недоеденный день и дни с огрызком дневника не считаются */
  const e=await ev(pg,()=>{const h=hcState();h.sleep=[];h.arc=null;S.food={days:{},goals:{}};S.hist=[];for(let i=20;i>=0;i--){const d=dAgo(i),sh=i%2===0;h.sleep.push({d,min:sh?330:460});foodDay(d).items=[{id:'q'+i,n:'Еда',kcal:i===0?300:i===2?200:2000+(i%3)*20,p:90,t:'12:00'}]}const x=anLinks().find(q=>q.k==='sleat');return[x.na,x.nb,x.big,/разгоняет/.test(String(x.up(150)))]});ok(e[0]===9&&e[1]===10&&!e[2]&&!e[3],'дни еды: '+J(e))});

 await test('6.28: лёгкая неделя не делает упражнение «падающим», прирост повторов выше 15 виден',async pg=>{await seed(pg);
  const r=await ev(pg,()=>{const e=(w,r,x)=>({ex:[Object.assign({id:'bench',kind:'reps',target:r,sets:[{reps:r,w}]},x)]});S.hist=[];for(let i=0;i<6;i++)S.hist.push(T_WO(dAgo(40-i*4),e(40+i,10)));for(const i of[9,6,3])S.hist.push(T_WO(dAgo(i),e(30,10,{soft:1})));
   const st=(anStalls().find(x=>x.id==='bench')||{}).st;S.hist=[];for(let i=0;i<6;i++)S.hist.push(T_WO(dAgo(40-i*7),e(10,16+i*2)));const up=(anStalls().find(x=>x.id==='bench')||{}).st;return{st,up}});ok(r.st&&r.st!=='down'&&r.st!=='stall','после лёгкой недели: '+J(r));ok(r.up==='up','рост повторов: '+J(r))});

 await test('6.28: «Требует внимания»: сегодняшнее выше постоянного, лишнее под «Ещё N»',async pg=>{
  await ev(pg,()=>{const hr=healthReport;healthReport=function(){const R=hr.apply(this,arguments);R.cards=['steps','load','min','body','spo2','x'].map(k=>({k,n:'Показатель '+k,v:1,ico:'•',col:'var(--warn)',tips:['совет']}));return R};S.week={};foodDay(today()).items=[{id:'z',n:'Торт',kcal:6000,p:1,g:100,t:'12:00'}];save();show('sum')});
  const T=()=>pg.locator('#sumPage .attn .ar b').allInnerTexts();let L=await T();const N=await ev(pg,()=>sumAttn().length);ok(N>5&&L.length===5,'строк '+L.length+' из '+N);ok(L[0]==='Перебор по калориям','первой должна быть еда: '+L);ok(L.indexOf('Нет плана на неделю')<L.findIndex(x=>/^Показатель/.test(x)),'постоянное выше дела: '+L);
  ok((await pg.innerText('[data-attall]')).includes('Ещё '+(N-5)),'нет «Ещё»');await pg.click('[data-attall]');ok((await T()).length===N,'не раскрылось');await pg.click('[data-attall]');ok((await T()).length===5,'не свернулось')});

 await test('6.28: сброс возвращает порядок «Тренировок», «Привычки» на «Здоровье» скрываются',async pg=>{
  const ord=()=>ev(pg,()=>layBlocks('home').map(e=>e.dataset.blk).join());await ev(pg,()=>show('home'));const o0=await ord();await pg.click('#v-home [data-layedit]');await pg.click('#sheetIn [data-lm=next][data-dir="-1"]');await pg.click('#sheetIn [data-lt=hist]');const o1=await ord();ok(o1!==o0,'блок не переставился');
  await pg.click('#layReset');ok(await ord()===o0&&await pg.isVisible('#histBox'),'порядок не вернулся: '+await ord());await pg.click('#sheetIn [data-close]');
  await ev(pg,()=>{window.PT_ALL=false;HLT='life';show('hl')});ok(await pg.isVisible('#healthBox [data-blk=c_hab]'),'карточки нет');await ev(pg,()=>layEdit('hl'));await pg.click('#sheetIn [data-lt=c_hab]');await pg.click('#sheetIn [data-close]');ok(!(await pg.isVisible('#healthBox [data-blk=c_hab]')),'карточка осталась видна')});

 await test('6.28: новичку в день отдыха не советуют тренироваться и не хвалят впустую, красного вывода в первые недели нет',async pg=>{await seed(pg);
  const r=await ev(pg,()=>{S.health={steps:[],hr:[],sleep:[]};S.hist=[];S.meas=[{date:today(),weight:80}];S.food={days:{},goals:{}};S.week={};const n=(dow()+2)%7;S.week[n]='c1';S.settings.mods=Object.assign({},S.settings.mods,{cycle:false});save();show('sum');const o={head:dayNow('hl').head,attn:document.querySelector('#sumPage .attn').innerText,day:n};
   S.hist=[T_WO(dAgo(2),{dur:400})];S.profile.goal='keep';o.q=q3Prog();S.hist=[T_WO(dAgo(40)),T_WO(dAgo(2),{dur:400})];o.q2=q3Prog();return o});
  ok(/отдыха/.test(r.head)&&!/хороший день/.test(r.head),'заголовок: '+r.head);ok(/ВСЁ В ПОРЯДКЕ/.test(r.attn)&&/Первая тренировка/.test(r.attn)&&!/в том же духе/.test(r.attn),'блок: '+r.attn);
  ok(r.q.t==='Начало положено'&&r.q.col==='#8b93a1'&&/через 12 дней/.test(r.q.sub),'вывод: '+J(r.q));ok(r.q2.t==='Пока без сдвигов','через месяц вывод нужен: '+J(r.q2))});
};
