/* Питание: единицы и округление, справочник, фото еды, «Анализ», норма по весу, «Что съесть», рецепт, штрихкод, голодание */
export default async({test,ok,ev,SRVR,idle})=>{
const J=JSON.stringify;
/* день с записями и справочник */
const day=(pg,items,ref=[],o={})=>ev(pg,([L,ref,o])=>{S.food={days:{}};S.tomb={};const f=foodState();Object.assign(f,o.food||{});f.ref=ref;foodDay(today()).items=L.map((x,i)=>Object.assign({id:'z'+i,t:'13:00',ml:'l',mt:1},x));Object.assign(S.settings,o.set||{});FD=today();FT='today';save();show('eat')},[[].concat(items),ref,o]);
const rec=(pg,i=0)=>ev(pg,i=>Object.assign({},foodDay(FD).items[i]),i);
const RIS={id:'r1',n:'Рис бабушкин',k:200,p:20,f:10,c:5,g:400,kind:'d',ts:1},SUP={id:'r2',n:'Суп бабушкин',k:50,p:3,f:2,c:5,g:300,kind:'d',ts:1,pc:80,fb:1};
const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAFElEQVR4nGP8z8DAwMDAxAADgxMAACQBAQ8U3ZkYAAAAAElFTkSuQmCC','base64');

await test('6.28: смена единицы не меняет вес и калории: 250 г это 0,25 кг, 330 мл это 0,33 л',async pg=>{
 await day(pg,[],[RIS,{id:'r3',n:'Напиток тест',k:40,p:0,f:0,c:10,g:250,kind:'n',ts:1}]);
 for(const [n,a,u,b,k,g] of [['Рис бабушкин','250','kg',.25,500,250],['Рис бабушкин','250','por',.63,500,250],['Напиток тест','330','l',.33,132,330]]){
  await ev(pg,n=>foodEdit(-1,{n}),n);await pg.fill('#recA',a);await pg.click(`#recU [data-ru=${u}]`);const v=+(await pg.inputValue('#recA'));ok(v===b,`${a} → ${u}: ${v}`);ok((await pg.innerText('#recSum')).startsWith(String(k)),u+', калории: '+await pg.innerText('#recSum'));
  await pg.click('#feOk');const L=await ev(pg,()=>foodDay(today()).items),z=L[L.length-1];ok(z.g===g&&z.kcal===k&&z.a===b&&z.u===u,'запись: '+J(z));
  /* открыли заново: то же количество, сохранение ничего не меняет */
  await ev(pg,i=>foodEdit(i),L.length-1);ok(+(await pg.inputValue('#recA'))===b,'при открытии: '+await pg.inputValue('#recA'));await pg.click('#recU [data-ru='+(u==='l'?'ml':'g')+']');ok(+(await pg.inputValue('#recA'))===g,'обратно: '+await pg.inputValue('#recA'));await pg.click('#feOk');const y=await rec(pg,L.length-1);ok(y.g===g&&y.kcal===k,'после возврата: '+J(y));await ev(pg,()=>{foodDay(today()).items=[];save()})}
 /* старые записи: количество округлено до 0,1, вес верный */
 await day(pg,[{n:'Рис бабушкин',kcal:500,p:50,f:25,c:13,g:250,u:'kg',a:.3,k100:200},{n:'Рис бабушкин',kcal:600,p:60,f:30,c:15,g:300,u:'por',a:.8,k100:200},{n:'Рис бабушкин',kcal:1200,p:120,f:60,c:30,g:600,u:'por',a:1.5,k100:200}],[RIS]);
 for(const [i,a,k] of [[0,.25,500],[1,.75,600],[2,1.5,1200]]){await ev(pg,i=>foodEdit(i),i);ok(+(await pg.inputValue('#recA'))===a&&(await pg.innerText('#recSum')).startsWith(k<1000?String(k):'1'),i+': '+await pg.inputValue('#recA'));await pg.click('#sheetIn [data-close]')}
 /* то же в «Скопировать» */
 await ev(pg,()=>{foodDay(today()).items.splice(1);foodDay(today()).items[0].u='g';foodDay(today()).items[0].a=250;save();renderFood()});await pg.click('#food [data-fmcp=l]');await pg.click('#sheetIn [data-fcu="0"][data-u=kg]');ok(+(await pg.inputValue('#sheetIn [data-fcq="0"]'))===.25,'копия: '+await pg.inputValue('#sheetIn [data-fcq="0"]'));await pg.click('#fcOk');/* место записи в дне зависит от времени суток: копия получает текущее время */const c=await ev(pg,()=>foodDay(today()).items.find(i=>i.u==='kg')||{});ok(c.g===250&&c.kcal===500&&c.a===.25,'копия: '+J(c))});

await test('6.28: «без сахара» и свёкла не «Сладкое», чай с сахаром и торт остаются',async pg=>{
 const r=await ev(pg,()=>['Чай без сахара','Кола без сахара','Энергетик без сахара','Свекла сахарная','Чай с сахаром','Сахар','Торт','Печенье лайт'].map(n=>hbAuto(n).includes('sweet')?1:0).join(''));ok(r==='00001111','сладкое: '+r);
 await day(pg,{n:'Чай без сахара',kcal:2,p:0,g:200});await pg.click('#food [data-fi="0"]');ok(!(await pg.innerText('#sheetIn')).includes('Сладкое'),'метка в записи');ok(await ev(pg,()=>!habDay(today()).bad.some(b=>b.k==='sweet')&&hbAuto('Энергетик без сахара').includes('energy')),'день испорчен')});

await test('6.28: переименование в справочнике сохраняет вес штуки, клетчатку, сахар и соль и ведёт за собой записи и избранное',async pg=>{
 await day(pg,[{n:'Рис бабушкин',kcal:700,p:70,g:350},{n:'Суп бабушкин',kcal:150,p:9,g:300}],[RIS,SUP],{set:{nut:true},food:{star:[{id:'s1',t:'p',n:'Рис бабушкин',k:200,p:20,f:10,c:5,g:400}],fav:[{n:'Рис бабушкин',kcal:700,c:3}],favHide:['Рис бабушкин']}});
 await pg.click('#food [data-fi="0"]');await pg.click('#recEditRef');await pg.fill('#reN','Рис домашний');await pg.fill('#rePc','60');await pg.fill('#reFb','7');await pg.fill('#reSg','6');await pg.fill('#reSl','5');await pg.click('#reHb [data-fhb=fast]');await pg.click('#reOk');await pg.waitForSelector('#recA');
 let r=await ev(pg,()=>refState().find(x=>x.id==='r1'));ok(r.n==='Рис домашний'&&r.pc===60&&r.fb===7&&r.sg===6&&r.sl===5&&String(r.hb)==='fast','позиция: '+J(r));
 ok(/клетчатка 25 г/.test(await pg.innerText('#recNut')),'в записи: '+await pg.innerText('#recNut'));await pg.click('#sheetIn >> text=Отмена');
 r=await ev(pg,()=>({it:foodDay(today()).items[0],st:foodState().star[0].n,fv:foodState().fav[0].n,h:foodState().favHide.join(),fb:foodSum(today()).fb}));ok(r.it.n==='Рис домашний'&&r.it.kcal===700&&r.it.g===350&&r.st==='Рис домашний'&&r.fv==='Рис домашний'&&r.h==='Рис домашний'&&r.fb===27.5,'записи: '+J(r));
 /* имя занято: ни переименование, ни «Своя позиция» не трогают чужую позицию */
 const was=await ev(pg,()=>JSON.stringify(refState().find(x=>x.id==='r2')));
 await ev(pg,()=>refEdit('Рис домашний'));await pg.fill('#reN','Суп бабушкин');await pg.fill('#rePc','99');await pg.click('#reOk');ok((await pg.innerText('#toast')).includes('уже есть')&&await pg.isVisible('#reOk'),'дубль при переименовании принят');await ev(pg,()=>closeSheet());
 await ev(pg,()=>{openRef();refEdit()});await pg.fill('#reN','Суп бабушкин');await pg.fill('#reK','10');await pg.click('#reHb [data-fhb=alc]');await pg.click('#reOk');await pg.waitForTimeout(50);
 ok(await ev(pg,()=>JSON.stringify(refState().find(x=>x.id==='r2')))===was&&await ev(pg,()=>refState().length)===2,'отказ испортил позицию: '+await ev(pg,()=>JSON.stringify(refState())))});

await test('6.28: у веса штуки свои кнопки: стрелки и крестик не меняют обычную порцию',async pg=>{
 await day(pg,[],[SUP]);await ev(pg,()=>refEdit('Суп бабушкин'));const b=pg.locator('.nbx:has(#rePc)');ok(await b.count()===1&&await pg.locator('.nbx:has(#rePc) input').count()===1,'поле внутри чужой обёртки');
 await b.locator('[data-nb="-1"]').click();ok(await pg.inputValue('#rePc')==='79'&&await pg.inputValue('#reG')==='300','стрелка: '+await pg.inputValue('#rePc')+' '+await pg.inputValue('#reG'));await b.locator('[data-nb=x]').click();ok(await pg.inputValue('#rePc')===''&&await pg.inputValue('#reG')==='300','крестик');
 await pg.locator('.nbx:has(#reG) [data-nb="1"]').click();ok(await pg.inputValue('#reG')==='301','стрелка порции')});

await test('6.28: фото еды уходит, даже если ИИ или второй телефон успели изменить облако',async pg=>{
 const srv={state:{v:2,hist:[],meas:[],cx:[],notes:{bench:'облако'},nmt:{bench:5}},updated:7,puts:[]};await SRVR(pg,srv);
 await day(pg,[]);await ev(pg,()=>{S.sync={url:SERVER,token:'t'.repeat(20),base:3,at:1};window.schedulePush=()=>{}});
 await pg.setInputFiles('#fdSnapFile',{name:'a.png',mimeType:'image/png',buffer:PNG});await pg.waitForSelector('#fsCopy,#fsRe');ok(await pg.isVisible('#fsCopy'),'не отправилось: '+await pg.innerText('#sheetIn'));
 ok(srv.state.food.snaps.length===1&&srv.state.notes.bench==='облако'&&await ev(pg,()=>S.notes.bench)==='облако','слияние: '+J(srv.state.notes));await pg.click('#sheetIn [data-close]');
 /* сервер не ответил, «Позже», потом снимок ушёл с обычной правкой: в истории он отправлен */
 srv.fail=1;await pg.setInputFiles('#fdSnapFile',{name:'b.png',mimeType:'image/png',buffer:PNG});await pg.waitForSelector('#fsRe');await pg.click('#sheetIn [data-close]');await pg.click('#fdSnap');ok((await pg.innerText('#fsList')).includes('Не отправлено'),'нет пометки о сбое');
 await ev(pg,()=>push());await idle(pg);ok(srv.state.food.snaps.length===2&&!(await pg.innerText('#fsList')).includes('Не отправлено'),'история: '+await pg.innerText('#fsList'))});

await test('6.28: еда от ИИ без времени попадает в приём по времени записи, а не в «Обед»',async pg=>{
 const at=h=>{const d=new Date();d.setHours(h,10,0,0);return'ai'+d.getTime().toString(36)+'abc'};
 await day(pg,[{id:at(8),t:'',ml:undefined,n:'Каша тест',kcal:300,p:10},{id:at(19),t:'',ml:undefined,n:'Рыба тест',kcal:400,p:30}]);
 const r=await pg.$$eval('#food .fmc',L=>L.map(c=>c.querySelector('.fmn').textContent+':'+c.querySelector('.fmr b').textContent).join());ok(r==='Завтрак:Каша тест,Ужин:Рыба тест','приёмы: '+r)});

await test('6.28: лишние миниатюры уходят начиная с ненужных, фото справочника остаются; «Убрать» чистит телефон и сервер',async pg=>{
 await day(pg,[{n:'Суп бабушкин',kcal:100,g:200,ph:'mold'}],[Object.assign({ph:'rmy'},SUP)]);
 let r=await ev(pg,()=>{const M={rmy:'R',mold:'D',junk:'J'};for(let i=0;i<247;i++){M['m'+i]='x';foodDay('2026-01-02').items.push({id:'q'+i,n:'е',kcal:1,ph:'m'+i})}localStorage.setItem('podhod-snapth',JSON.stringify(M));snapTh('new1','N');const a=thAll();snapTh('new2','N');const b=thAll();return[a,b].map(m=>[Object.keys(m).length,'rmy'in m,'junk'in m,'mold'in m,'m0'in m,'new1'in m].join())});
 ok(r[0]==='250,true,false,true,true,true','первое лишнее: '+r[0]);/* new1 никому не нужна: следующей уходит она */ok(r[1]==='250,true,false,true,true,false','второе лишнее: '+r[1]);
 /* «Убрать» фото у позиции: телефон и сервер; пока на фото ссылается запись, оно остаётся */
 r=await ev(pg,async()=>{const dels=[];S.sync={url:SERVER,token:'t'};window.schedulePush=()=>{};localStorage.setItem('podhod-thmig','1');thQ([]);window.api=async(p,o)=>{if(o&&o.method==='PUT'&&/thumbs/.test(p))dels.push(...(JSON.parse(o.body).del||[]));return{status:200,body:{th:{}}}};window.__dels=dels;return 1});
 await ev(pg,()=>refEdit('Суп бабушкин'));await pg.click('#rePhDel');await pg.click('#reOk');await ev(pg,async()=>{closeSheet();THS.busy=false;await thSync()});r=await ev(pg,()=>({on:'rmy'in thAll(),dels:window.__dels.join(),q:thDel().length}));ok(!r.on&&r.dels==='rmy'&&!r.q,'после «Убрать»: '+J(r));
 r=await ev(pg,()=>{foodDay(today()).items.push({id:'k2',n:'Копия',kcal:1,ph:'mold',t:'14:00'});const x=foodDay(today()).items.find(i=>i.id==='z0');delete x.ph;thDrop('mold');const a='mold'in thAll();foodDay(today()).items.pop();thDrop('mold');return[a,'mold'in thAll()].join()});ok(r==='true,false','общее фото: '+r);
 /* места нет: говорим, а не молчим */
 r=await ev(pg,()=>{const s=Storage.prototype.setItem;Storage.prototype.setItem=function(k){if(k==='podhod-snapth')throw new Error('quota');return s.apply(this,arguments)};try{return snapTh('zz','Z')}finally{Storage.prototype.setItem=s}});ok(r===''&&(await pg.innerText('#toast')).includes('не хватает места'),'переполнение прошло молча')});

await test('6.28: «частое» не замирает: новая ежедневная еда поднимается, давно забытая уступает',async pg=>{
 const r=await ev(pg,()=>{S.food={days:{}};const f=foodState();for(let i=0;i<30;i++)f.fav.push({n:'Старая '+i,kcal:100,p:1,c:20+i});const now=Date.now,t0=now();let d=0;Date.now=()=>t0+d*864e5;try{for(d=0;d<45;d++)foodFav({n:'Новая каша',kcal:200,p:5});const i=f.fav.findIndex(q=>q.n==='Новая каша');const n=f.fav.length;for(let k=0;k<250;k++)foodFav({n:'Разное '+k,kcal:1});return{i,c:(f.fav.find(q=>q.n==='Новая каша')||{}).c,n,len:f.fav.length}}finally{Date.now=now}});
 ok(r.i===0&&r.c===45&&r.n===31&&r.len===200,'список: '+J(r));
 await ev(pg,()=>{S.food={days:{}};const f=foodState();for(let i=0;i<60;i++)f.fav.push({n:'Еда '+i,kcal:100,p:1,c:60-i});f.favHide=['Еда 50'];save();$('foodSetBox')||document.body.insertAdjacentHTML('beforeend','<div id="foodSetBox"></div>');$('foodSetBox').innerHTML=foodSetCard()});ok(await pg.locator('#foodSetBox [data-favh]').count()===31,'в настройках позиций: '+await pg.locator('#foodSetBox [data-favh]').count())});

await test('6.28: строка истории «Еда по фото», открытой с другой вкладки, ведёт в дневник того дня',async pg=>{
 await day(pg,{n:'Суп',kcal:300,g:200});const d=await ev(pg,()=>{const d=dAgo(1);foodState().snaps=[{id:'sn1',ts:Date.now(),d,st:'done',done:Date.now(),kcal:640,n:2}];foodDay(d).items=[{id:'y1',n:'Плов',kcal:640,ph:'sn1',t:'13:00'}];S.sync={url:'https://x.invalid',token:'t'};window.schedulePush=()=>{};window.api=async()=>({status:500,body:{}});save();FT='anal';show('sum');foodSnapSheet();return d});
 await pg.click('#fsList [data-fsd]');ok(await pg.isVisible('#v-eat [data-blk=eaten]')&&!(await pg.isVisible('#sheet.on'))&&await ev(pg,()=>FD)===d&&(await pg.innerText('#food [data-blk=eaten]')).includes('Плов'),'дневник не открылся')});

await test('6.28: «Анализ» после полуночи идёт до нового дня и не уводит выбранный день назад',async pg=>{
 await pg.clock.install({time:new Date(2026,11,23,23,50)});await pg.reload();await pg.waitForTimeout(300);
 await day(pg,{n:'Суп',kcal:900,g:200});await pg.click('#ftTabs [data-ft=anal]');await pg.click('#ftTabs [data-ft=today]');
 await pg.clock.setSystemTime(new Date(2026,11,24,8,0));await pg.clock.runFor(16000);ok(await ev(pg,()=>FD===today()&&today()==='2026-12-24'),'день не сменился');
 await pg.click('#ftTabs [data-ft=anal]');ok((await pg.innerText('#food')).includes('– сегодня')&&await ev(pg,()=>FD===today()),'период: '+(await pg.innerText('#food')).slice(0,140));
 /* листали назад, вернулись к сегодняшнему дню: анализ снова до сегодня */
 await pg.click('#food [data-fash="-1"]');ok(await ev(pg,()=>FD<today()),'назад не листает');await pg.click('#ftTabs [data-ft=today]');await ev(pg,()=>{FD=today();renderFood()});await pg.click('#ftTabs [data-ft=anal]');ok(await ev(pg,()=>FD===today()),'выбранный день уехал назад')});

/* данные для нормы по весу: 21 день еды и взвешивания [дней назад, кг] */
const fad=(pg,kcal,W,o={})=>ev(pg,([kcal,W,o])=>{Object.assign(S.profile,{goal:'lose',sex:'m',age:35,height:180},o.prof||{});S.settings.foodAdapt=o.mode||'ask';S.food={days:{}};const f=foodState();for(let i=1;i<=21;i++)f.days[dAgo(i)]={items:[{id:'x'+i,n:'Еда',kcal,p:150,f:80,c:250,t:'13:00'}],water:0};
 S.meas=W.map(([d,w])=>({date:dAgo(d),weight:w})).sort((a,b)=>a.date<b.date?-1:1);if(o.ad)f.adapt=o.ad.kd!=null?Object.assign({},o.ad,{kd:dAgo(o.ad.kd),d:dAgo(o.ad.d)}):o.ad;FD=today();FT='today';save();show('eat')},[kcal,W,o]);
const WK=[[21,90],[14,90],[7,90],[1,90]];
await test('6.28: принятая норма по весу не пропадает через 35 дней, а если расчёта давно нет, об этом сказано',async pg=>{
 await fad(pg,2650,WK,{ad:{kcal:2150,kd:33,d:8,ts:1}});let r=await ev(pg,()=>({k:foodGoals().kcal,kd:foodState().adapt.kd===today()}));ok(r.k===2150&&r.kd,'расчёт прошёл, срок не продлён: '+J(r));
 await fad(pg,300,[[21,90]],{ad:{kcal:2150,kd:36,d:3,ts:1}});r=await ev(pg,()=>({k:foodGoals().kcal,b:fadBase(),off:foodState().adapt.off}));ok(r.k===r.b&&r.off===2150,'срок вышел: '+J(r));
 ok((await pg.innerText('#fadTip')).replace(/\s/g,' ').includes('Норма 2 150 ккал по весу больше не действует'),'нет причины');await pg.click('#fadTip');ok(/больше не действует/.test(await pg.innerText('#fadTx')),'в целях: '+await pg.innerText('#fadTx'));await pg.click('#sheetIn [data-close]');ok(await pg.locator('#fadTip').count()===0,'сообщение осталось после просмотра')});

await test('6.28: норма по весу сбрасывается при смене цели и молчит при беременности и до 18 лет',async pg=>{
 await fad(pg,2650,WK,{mode:'auto',ad:{kcal:1800,kd:1,d:1,ts:1}});ok(await ev(pg,()=>foodGoals().kcal)===1800,'прежняя норма не действует');
 let r=await ev(pg,()=>{S.profile.goal='muscle';save();const now=foodGoals().kcal,b=fadBase();renderFood();return{now,b,k:foodGoals().kcal,g:foodState().adapt.goal}});ok(r.now===r.b&&Math.abs(r.k-r.b)<=150&&r.g==='muscle','смена цели: '+J(r));
 const up=[[21,65],[14,65.45],[7,65.9],[1,66.3]];await fad(pg,2200,up,{prof:{sex:'f',goal:'keep',age:30,height:168}});r=await ev(pg,()=>{const A=foodState().adapt||{};return!!A.calc});ok(r,'обычный режим не считает');
 r=await ev(pg,()=>{const c=cycSet();c.mode='preg';c.due=fxD(today(),120);foodState().adapt={kcal:1800,sug:1700,kd:today(),d:today(),ts:1};save();renderFood();const a=foodGoals().kcal,b=fadBase();foodGoalsSheet();return{a,b,tip:!!$('fadTip'),ok:!!$('fadOk'),seg:!!$('fadMode'),t:$('fadTx').innerText}});ok(r.a>=r.b&&!r.tip&&!r.ok&&!r.seg&&/недоступна/.test(r.t),'беременность: '+J(r));
 r=await ev(pg,()=>{closeSheet();cycSet().mode='';S.profile.age=16;save();renderFood();return{off:fadMode()==='off',tip:!!$('fadTip')}});ok(r.off&&!r.tip,'до 18 лет: '+J(r))});

await test('6.28: расход не считается по трём взвешиваниям, странный расчёт не попадает в «Цель»',async pg=>{
 await fad(pg,2650,[[11,80],[6,80.2],[1,80.5]]);let r=await ev(pg,()=>fadCalc());ok(r.why==='weight'&&!r.tdee,'три точки за 10 дней: '+J(r));await ev(pg,()=>foodGoalsSheet());ok(/4 взвешивания/.test(await pg.innerText('#fadTx')),'подпись: '+await pg.innerText('#fadTx'));
 await fad(pg,2650,WK);r=await ev(pg,()=>[fadCalc().why||'',glKcal(.5).src]);ok(J(r)===J(['','данные']),'обычный расчёт: '+J(r));
 await fad(pg,1900,[[21,90],[14,90],[7,90],[1,90]].map(([d,w])=>[d,w+(d===1?1:0)]));r=await ev(pg,()=>[fadCalc().why||'',glKcal(.5).src]);ok(r[0]==='odd'&&r[1]==='формула','странный расчёт: '+J(r)+J(await ev(pg,()=>fadCalc())))});

await test('6.28: «Что съесть» берёт фасоль, виноград и блюда «с маслом», не выходит за «до N ккал»',async pg=>{
 const r=await ev(pg,()=>['Фасоль варёная','Виноград','Шашлык свиной','Гречка с маслом','Курица в соусе','Творог с мёдом','Масло сливочное','Соевый соус','Мёд','Рис сухой','Вино красное','Соль'].map(n=>FX_SKIP.test(n)?1:0).join(''));ok(r==='000000111111','фильтр: '+r);
 for(const k of [417,428,434]){const R=await ev(pg,k=>{window.T_HM='19:10';S.profile.goal='keep';S.food={days:{}};const f=foodState();f.goals={kcal:2000,p:100};f.ref=['Котлета','Рыба','Птица','Омлет'].map((n,i)=>({id:'q'+i,n:n+' тест',k:i%2?k:k/2.5,p:20,f:10,c:20,g:i%2?100:250,kind:'d',auto:i%2?1:undefined,ts:1}));f.ref.forEach(x=>{if(!x.auto)delete x.auto});f.days[today()]={items:[{id:'a',n:'Еда',kcal:1585,p:40,f:20,c:100,t:'13:00',ml:'l'}],water:0};FD=today();FT='today';save();show('eat');renderFood();return{t:$('fxWhy').innerText,L:[...document.querySelectorAll('#fxPick [data-fxp]')].map(b=>+(/· (\d+) ккал/.exec(b.innerText)||[])[1])}},k);
  const lim=+/до (\d+) ккал/.exec(R.t)[1];ok(R.L.length&&R.L.every(v=>v>0&&v<=lim),'предел '+lim+': '+R.L)}});

await test('6.28: рецепт: недостающий продукт создаётся с возвратом, касание фона не стирает состав',async pg=>{
 await day(pg,[],[RIS,SUP,{id:'r5',n:'Соус на порцию',k:90,p:1,f:5,c:6,g:100,auto:1,kind:'d',ts:1}]);await ev(pg,()=>{openRef();fxRecipe(null)});await pg.fill('#rbN','Плов тест');await pg.fill('#rbQ','рис баб');await pg.click('#rbR [data-rba="Рис бабушкин"]');await pg.fill('.rbG[data-i="0"]','300');await pg.fill('#rbPor','4');
 /* фон */
 await pg.mouse.click(5,5);await pg.waitForSelector('#askN');await pg.click('#askN');ok(await pg.inputValue('.rbG[data-i="0"]')==='300'&&await pg.inputValue('#rbN')==='Плов тест','фон стёр состав');
 /* отмена создания возвращает черновик */
 await pg.fill('#rbQ','Зира тест');await pg.click('#rbNew');ok(await pg.inputValue('#reN')==='Зира тест','имя не подставилось');await pg.click('#sheetIn >> text=Отмена');ok(await pg.inputValue('.rbG[data-i="0"]')==='300'&&await pg.inputValue('#rbPor')==='4'&&await pg.inputValue('#rbN')==='Плов тест','отмена стёрла черновик');
 await pg.fill('#rbQ','Зира тест');await pg.click('#rbNew');await pg.fill('#reK','375');await pg.fill('#reG','5');await pg.click('#reOk');await pg.waitForSelector('#rbL');ok(await pg.locator('.rbG').count()===2&&await pg.inputValue('.rbG[data-i="1"]')==='5'&&await pg.inputValue('.rbG[data-i="0"]')==='300','после создания: '+await pg.innerText('#rbL'));
 /* позиция «на порцию»: вписать вес и вернуться */
 await pg.fill('#rbQ','Соус на порцию');await pg.click('#rbR [data-rbw]');await pg.fill('#reG','50');await pg.click('#reOk');await pg.waitForSelector('#rbL');ok(await pg.locator('.rbG').count()===3,'продукт с порцией не попал');
 await pg.click('#rbNo');await pg.waitForSelector('#askN');await pg.click('#askN');await pg.click('#rbOk');const r=await ev(pg,()=>refGet('Плов тест'));ok(r&&r.rc.map(q=>q.n+q.g).join()==='Рис бабушкин300,Зира тест5,Соус на порцию50'&&r.por===4,'рецепт: '+J(r));
 /* пустой рецепт закрывается без вопроса */
 await ev(pg,()=>{closeSheet();fxRecipe(null)});await pg.click('#rbNo');ok(!(await pg.isVisible('#sheet.on')),'пустой рецепт спрашивает')});

await test('6.28: данные ИИ о клетчатке видны сразу после синхронизации и не стираются в окне правки',async pg=>{
 await day(pg,{n:'Суп бабушкин',kcal:150,p:9,g:300},[{id:'r2',n:'Суп бабушкин',k:50,p:3,f:2,c:5,g:300,kind:'d',ts:1}],{set:{nut:true}});ok(await pg.locator('#nutMiss').count()===1,'сначала данных нет');
 await ev(pg,()=>{const st=JSON.parse(JSON.stringify(forServer()));Object.assign(st.food.ref[0],{fb:4,sg:2,sl:1});adopt(st,Date.now()+1,false);render()});ok(await pg.locator('#nutMiss').count()===0&&await ev(pg,()=>foodSum(today()).fb)===12,'сумма дня: '+await ev(pg,()=>foodSum(today()).fb));
 await ev(pg,()=>refEdit('Суп бабушкин'));ok(await pg.inputValue('#reFb')==='4','поле пустое');await pg.click('#reOk');ok(await ev(pg,()=>refState()[0].fb)===4,'значение стёрлось')});

await test('6.28: «Анализ»: сегодняшний неполный день не занижает среднее, день в норме не рвёт серию, числа согласованы',async pg=>{
 const d=new Date();d.setHours(9,0,0,0);await pg.clock.setFixedTime(d);await day(pg,{n:'Кофе чёрный',kcal:50,p:0,g:200,t:'08:30'});
 await ev(pg,()=>{const f=foodState();f.goals={kcal:2000,p:100};for(let i=1;i<=6;i++)f.days[dAgo(i)]={items:[{id:'d'+i,n:i%3?'Обед тест':'Кофе чёрный',kcal:i===2?2050:2000-(i===1?50:0),p:100,f:60,c:200,g:750,t:'13:00'}],water:0};FA={per:7,end:null};FT='anal';save();renderFood()});
 const t=(await pg.innerText('#food')).replace(/[\u00a0\u202f]/g,' ');ok(/2 000 ккал\s+без сегодняшнего, дней: 6/.test(t),'среднее: '+t.slice(t.indexOf('В среднем'),t.indexOf('В среднем')+80));ok(t.includes('серия 7 дн. без перебора'),'серия: '+(/серия.*/.exec(t)||[t.slice(200,500)])[0]);ok(t.includes('записано 4 раза')&&t.includes('записано 3 раза'),'склонение: '+t.match(/записано.*/g));
 const h=await ev(pg,()=>{S.hist=[];return achHtml()+achOf({u:'тренировок'},10)});ok(h.includes('0 из 1 тонны')&&h.includes('0 из 1 прибавки')&&h.endsWith('тренировок'),'достижения: '+h.match(/\d+ из \d+ [а-я]+/g));
 await pg.click('#ftTabs [data-ft=today]');ok((await pg.innerText('#food .fmr')).includes('200 мл'),'напиток в граммах: '+await pg.innerText('#food .fmr'));
 await ev(pg,()=>openFnut('kcal'));ok((await pg.innerText('#fnList')).includes('200 мл'),'на экране калорий: '+await pg.innerText('#fnList'))});

await test('6.28: крестик в поиске справочника очищает его и возвращает весь список',async pg=>{
 await day(pg,[],[RIS]);await ev(pg,()=>openRef());ok(!(await pg.isVisible('#frQx')),'крестик у пустого поиска');await pg.fill('#frQ','бабушкин');const n=await pg.locator('#frList [data-rf]').count();await pg.click('#frQx');ok(n===1&&await pg.inputValue('#frQ')===''&&await pg.locator('#frList [data-rf]').count()>5&&!(await pg.isVisible('#frQx'))&&await ev(pg,()=>document.activeElement.id==='frQ'),'поиск не очистился')});

await test('6.28: штрихкод: странные числа из базы сверяются с упаковкой, поздний ответ не закрывает открытое окно',async pg=>{
 let hold=null;const P={'4600000000001':{product_name_ru:'Печенье кДж',nutriments:{'energy-kcal_100g':1900,proteins_100g:7,fat_100g:18,carbohydrates_100g:65}},'4600000000002':{product_name_ru:'Йогурт долгий',nutriments:{'energy-kcal_100g':85,proteins_100g:3,fat_100g:3,carbohydrates_100g:12}}};
 await pg.route('https://world.openfoodfacts.org/**',async r=>{if(hold)await hold;const c=/product\/(\d+)/.exec(r.request().url())[1];await r.fulfill({contentType:'application/json',body:J({status:1,product:P[c]})}).catch(()=>{})});
 await day(pg,[]);await ev(pg,()=>{fxCode('4600000000001','rec')});await pg.waitForSelector('#reOdd');ok(await ev(pg,()=>!refState().length)&&await pg.inputValue('#reK')==='1900'&&await pg.inputValue('#reN')==='Печенье кДж'&&await pg.inputValue('#reF')==='18','числа приняты молча');
 await pg.fill('#reK','450');await pg.click('#reOk');await pg.waitForSelector('#recA');ok(await ev(pg,()=>{const r=refState()[0];return r.k===450&&r.bc==='4600000000001'&&r.kind==='p'}),'позиция: '+await ev(pg,()=>JSON.stringify(refState())));await ev(pg,()=>closeSheet());
 /* ответ пришёл, когда человек уже занят другим */
 let go;hold=new Promise(r=>go=r);await ev(pg,()=>{fxCode('4600000000002','ref')});await pg.waitForSelector('#bcWait');await pg.click('#bcNo');await ev(pg,()=>{foodGoalsSheet()});go();hold=null;await pg.waitForTimeout(300);ok(await pg.isVisible('#fgOk')&&await ev(pg,()=>refState().length===1),'ответ заменил окно');
 await ev(pg,()=>{closeSheet();fxCode('4600000000002','rec')});await pg.waitForSelector('#recA');ok(await ev(pg,()=>refState().some(x=>x.k===85&&x.bc==='4600000000002')),'обычный продукт не добавился');
 ok(await ev(pg,()=>![{k:235,p:0,f:0,c:0},{k:85,p:0,f:0,c:2.6},{k:43,p:.5,f:0,c:3.5},{k:0,p:0,f:0,c:0},{k:884,p:0,f:100,c:0},{k:240,p:0,f:0,c:98}].some(fxOdd)),'водка, вино, пиво, вода, масло или подсластитель признаны ошибкой')});

await test('6.28: голодание с окном через полночь считается от окна до окна',async pg=>{
 const r=await ev(pg,()=>{S.food={days:{}};const f=foodState(),d=dAgo(2),y=dAgo(3),n=dAgo(1),it=t=>({id:uid(),n:'Еда',kcal:300,g:100,t}),set=(s,h)=>{S.settings.fast={on:true,h,s}},o=[];
  /* окно 18:00–02:00 */set('18:00',16);f.days[y]={items:[it('18:10'),it('23:00')],water:0};f.days[d]={items:[it('01:30'),it('18:05')],water:0};o.push(fastDay(d));
  /* окно 14:00–00:00 и перекус в 00:20 */set('14:00',14);f.days[y]={items:[it('14:10'),it('21:00')],water:0};f.days[d]={items:[it('00:20'),it('14:30')],water:0};o.push(fastDay(d));
  /* обычное окно, как раньше */set('12:00',16);f.days[y]={items:[it('19:40')],water:0};f.days[d]={items:[it('12:10')],water:0};o.push(fastDay(d));
  /* ранний завтрак ломает голодание, без записей накануне считать нечего */f.days[d]={items:[it('08:00'),it('12:10')],water:0};o.push(fastDay(d));delete f.days[y];o.push(fastDay(d));return o});
 ok(J(r)===J([995,850,990,740,null]),'часы: '+J(r))});
};
