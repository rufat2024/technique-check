/* Питание: правка записи, скорость справочника, «Часто ем», приём и время, черновик записи, дни дневника (находки 103, 104, 105, 112, 117, 118) */
export default async({test,ok,ev})=>{
const J=JSON.stringify;
/* день с одной записью, справочник с позицией того же названия */
const day=(pg,it,ref=[])=>ev(pg,([it,ref])=>{S.food={days:{}};S.tomb={};const f=foodState();f.ref=ref;foodDay(today()).items=[Object.assign({id:'z1',t:'13:00',ml:'l',mt:1},it)];FD=today();FT='today';save();show('eat')},[it,ref]);
const rec=(pg,i=0)=>ev(pg,i=>Object.assign({},foodDay(FD).items[i]),i);
/* утро: приём по времени — завтрак */
const at805=pg=>{const d=new Date();d.setHours(8,5,0,0);return pg.clock.setFixedTime(d)};
const RIS={id:'r1',n:'Рис бабушкин',k:200,p:20,f:10,c:5,g:400,kind:'d',ts:1};

await test('6.27: правка времени и заметки не меняет калории и БЖУ записи от ИИ',async pg=>{
 for(const [nm,it] of [['с весом',{n:'Рис бабушкин',kcal:453,p:31,f:12,c:57,g:350,fb:4.5,sg:2}],['без веса',{n:'Рис бабушкин',kcal:453,p:31,f:12,c:57}],['давняя',{n:'Рис бабушкин',kcal:260,p:9,f:4,c:44,g:200,k100:130,p100:4.5,f100:2,c100:22,u:'g',a:200,hb:['fast']}],['две порции',{n:'Рис бабушкин',kcal:333,p:7,f:1,c:3,q:2,u:'por',a:2}]]){
  await day(pg,it,[RIS]);await pg.click('#food [data-fi="0"]');ok((await pg.innerText('#recSum')).includes(String(it.kcal)),nm+': в окне другие калории: '+await pg.innerText('#recSum'));
  await pg.fill('#feT','14:20');await pg.click('#feMl [data-ml=d]');await pg.fill('#recNote','в кафе');await pg.click('#feOk');
  const z=await rec(pg);for(const k of ['kcal','p','f','c','g','q','k100','fb','sg'])ok(z[k]===it[k],nm+': '+k+' стало '+z[k]+', было '+it[k]);
  ok(z.t==='14:20'&&z.ml==='d'&&z.note==='в кафе'&&J(z.hb)===J(it.hb),nm+': правка не легла: '+J(z))}});

await test('6.27: другое количество пересчитывает значения самой записи, а не справочника',async pg=>{
 await day(pg,{n:'Рис бабушкин',kcal:300,p:30,f:12,c:18,g:300,fb:3},[RIS]);await pg.click('#food [data-fi="0"]');await pg.fill('#recA','150');ok((await pg.innerText('#recSum')).startsWith('150'),'в окне: '+await pg.innerText('#recSum'));await pg.click('#feOk');
 let z=await rec(pg);ok(z.kcal===150&&z.p===15&&z.f===6&&z.c===9&&z.g===150&&z.fb===1.5&&z.k100===100,'с весом: '+J(z));
 await day(pg,{n:'Рис бабушкин',kcal:333,p:30,f:12,c:18},[RIS]);await pg.click('#food [data-fi="0"]');await pg.click('#recP');await pg.click('#feOk');z=await rec(pg);ok(z.kcal===500&&z.p===45&&z.q===1.5&&!z.g,'без веса: '+J(z));
 /* порцию в справочнике поменяли: запись «2 порции» остаётся со своим весом */
 await day(pg,{n:'Рис бабушкин',kcal:400,p:40,f:20,c:10,g:400,u:'por',a:2,k100:100,p100:10,f100:5,c100:2.5},[RIS]);await pg.click('#food [data-fi="0"]');ok(+(await pg.inputValue('#recA'))===2,'не две порции');await pg.fill('#recA','1');await pg.click('#feOk');z=await rec(pg);ok(z.kcal===200&&z.g===200,'порции: '+J(z))});

await test('6.27: «Обновить по справочнику» показывает разницу, берёт его значения и возвращает обратно',async pg=>{
 await day(pg,{n:'Рис бабушкин',kcal:300,p:30,f:12,c:18,g:300,note:'было'},[RIS]);await pg.click('#food [data-fi="0"]');
 let t=(await pg.innerText('#recDiff')).replace(/\s+/g,' ');ok(/В записи: 300 ккал · Б 30/.test(t)&&/По справочнику: 600 ккал · Б 60/.test(t),'нет разницы: '+t);
 await pg.fill('#feT','15:15');await pg.click('#recFromRef');t=(await pg.innerText('#recDiff')).replace(/\s+/g,' ');ok(/Было: 300 ккал/.test(t)&&/Стало: 600 ккал/.test(t)&&(await pg.innerText('#recSum')).startsWith('600'),'после кнопки: '+t);ok(await pg.inputValue('#feT')==='15:15'&&await pg.inputValue('#recNote')==='было'&&+(await pg.inputValue('#recA'))===300,'введённое сброшено');
 await pg.click('#recAsWas');ok((await pg.innerText('#recSum')).startsWith('300'),'не вернулось как было');await pg.click('#recFromRef');await pg.click('#feOk');let z=await rec(pg);ok(z.kcal===600&&z.p===60&&z.k100===200&&z.g===300&&z.t==='15:15','не сохранилось: '+J(z));
 /* теперь запись совпадает со справочником: предлагать нечего */
 await pg.click('#food [data-fi="0"]');ok(!(await pg.innerText('#recDiff')).trim(),'кнопка без разницы');await pg.click('#sheetIn [data-close]');
 /* у записи нет веса: справочник даёт обычную порцию, и это видно до нажатия */
 await day(pg,{n:'Рис бабушкин',kcal:300,p:30,f:12,c:18},[RIS]);await pg.click('#food [data-fi="0"]');ok((await pg.innerText('#recDiff')).includes('800'),'порция справочника: '+await pg.innerText('#recDiff'));await pg.click('#recFromRef');await pg.click('#feOk');z=await rec(pg);ok(z.kcal===800&&z.g===400&&!z.q,'из справочника: '+J(z))});

await test('6.27: «Скопировать» приём повторяет калории записи, а не пересчитывает их по справочнику',async pg=>{
 await day(pg,{n:'Рис бабушкин',kcal:301,p:31,f:12,c:18,g:300},[RIS]);await pg.click('#food [data-fmcp=l]');ok((await pg.innerText('#sheetIn [data-fck="0"]')).startsWith('301'),'в окне: '+await pg.innerText('#sheetIn [data-fck="0"]'));
 await pg.click('#sheetIn [data-fce="0"]');ok((await pg.innerText('#recSum')).startsWith('301'),'«Изменить» взяло справочник');await pg.fill('#recA','600');await pg.click('#feOk');ok((await pg.innerText('#sheetIn [data-fck="0"]')).startsWith('602'),'после правки: '+await pg.innerText('#sheetIn [data-fck="0"]'));
 await pg.click('#sheetIn [data-close]');await pg.click('#food [data-fmcp=l]');await pg.click('#fcOk');const r=await ev(pg,()=>foodDay(today()).items.map(i=>i.kcal+'/'+i.g+'/'+i.p).join());ok(r==='301/300/31,301/300/31','копия: '+r)});

await test('6.27: справочник ищет позицию без пересборки, а правки, обновление базы и другие данные видны сразу',async pg=>{
 const r=await ev(pg,()=>{const f=foodState(),o={};f.ref=[];f.star=[];f.fav=[];for(let i=0;i<60;i++)f.ref.push({id:'r'+i,n:'Своя еда '+i,k:100+i,p:5,f:3,c:10,g:200,kind:'d',ts:1});for(let i=0;i<25;i++)f.star.push({id:'s'+i,t:'p',n:i%2?f.ref[i].n:FOOD_DB[i*3].n,k:100,p:1,f:1,c:1,g:100});
  /* считаем переборы базы, а не миллисекунды: число не зависит от компьютера */
  let n=0;const M=['find','forEach','map','some','filter'];M.forEach(k=>FOOD_DB[k]=function(){n++;return Array.prototype[k].apply(this,arguments)});refGet('Манты');FD=today();FT='today';n=0;show('eat');renderFood();o.draw=n;n=0;recPick();o.pick=n;closeSheet();M.forEach(k=>delete FOOD_DB[k]);
  const t0=performance.now();for(let i=0;i<50;i++)refGet('Своя еда 30');o.ms=performance.now()-t0;
  const B=FOOD_DB[0],n0=B.n;refGet(n0).k=9999;refAll()[0].k=9999;o.copy=B.k!==9999&&f.ref[0].k===100;
  f.ref[5].k=777;o.edit=refGet('Своя еда 5').k;f.ref[6].n='Новое имя';o.ren=refGet('новое имя').k+'|'+refGet('Своя еда 6');f.ref.unshift({id:'q',n:n0,k:1,p:0,f:0,c:0,g:100,kind:'d'});o.mine=refGet(n0).k+'|'+refGet(n0).edited;f.ref.shift();o.back=refGet(n0).k===B.k&&!refGet(n0).my;
  const id=catFoodId(FOOD_DB[1]),c={n:'Каша с сервера',k:55,p:1,f:1,c:9,g:150};catApply('food',[Object.assign({id:'srv_new_1'},c)]);o.add=(refGet('каша с сервера')||{}).k;
  const old=FOOD_DB[1].n;catApply('food',[{id,n:'Переименовано в базе',k:66,p:1,f:1,c:9,g:150}]);o.rn=(refGet('Переименовано в базе')||{}).k+'|'+refGet(old);
  const S0=S;S=Object.assign({},S,{food:{ref:[{id:'x',n:'Чужая',k:5,p:0,f:0,c:0,g:100,kind:'d'}]}});o.other=(refGet('Чужая')||{}).k+'|'+refGet('Своя еда 5');S=S0;return o});
 ok(r.draw<=12&&r.pick<=6,'справочник перебирается заново: '+r.draw+' и '+r.pick);ok(r.ms<60,'50 поисков за '+Math.round(r.ms)+' мс');ok(r.copy,'правка копии портит справочник');
 ok(r.edit===777&&r.ren==='106|null'&&r.mine==='1|true'&&r.back,'своя правка не видна: '+J(r));ok(r.add===55&&r.rn==='66|null','обновление базы не видно: '+J(r));ok(r.other==='5|null','после смены данных остались прежние: '+r.other)});

const eat2=(pg,it,o={})=>ev(pg,([it,o])=>{S.food={days:{}};S.tomb={};const f=foodState();f.ref=o.ref||[];for(let i=0;i<2;i++)f.days[dAgo(i)]={items:[Object.assign({id:'a'+i,t:'13:00',ml:'l'},it)],water:0};FD=today();save();saveFlush();show('eat');openRef()},[it,o]);
await test('6.27: «Часто ем» только показывает, блюдо с весом попадает в справочник на 100 г по кнопке',async pg=>{
 await eat2(pg,{n:'Лапша тест',kcal:390,p:18,f:9,c:60,g:300});const j=await ev(pg,()=>JSON.stringify(S.food)+S.rev);await pg.click('#frTabs [data-frt=fav]');const t=await pg.innerText('#frList');
 ok(t.includes('Лапша тест')&&/130 ккал[\s\S]*на 100 г/.test(t),'строка: '+t);ok(await ev(pg,()=>JSON.stringify(S.food)+S.rev)===j,'показ вкладки что-то записал');
 await pg.click('#frList [data-rf="Лапша тест"]');ok((await pg.innerText('#sheetIn')).includes('390'),'в карточке нет порции');await pg.click('#rcEdit');const r=await ev(pg,()=>refState()[0]);ok(r&&r.k===130&&r.p===6&&r.g===300&&!r.auto,'позиция: '+J(r));
 await pg.click('#rcAdd');ok((await pg.innerText('#recSum')).startsWith('390')&&+(await pg.inputValue('#recA'))===300,'запись из позиции: '+await pg.innerText('#recSum'));await pg.click('#sheetIn [data-close]');
 /* веса нет: остаётся позицией на порцию */
 await eat2(pg,{n:'Пирог тест',kcal:390,p:18,f:9,c:60});await pg.click('#frTabs [data-frt=fav]');ok(/390 ккал[\s\S]*на порцию/.test(await pg.innerText('#frList')),'без веса: '+await pg.innerText('#frList'));await pg.click('#frList [data-rf="Пирог тест"]');await pg.click('#rcEdit');const q=await ev(pg,()=>refState()[0]);ok(q.auto===1&&q.k===390&&q.g===100,'без веса: '+J(q))});

await test('6.27: удалённое из справочника не возвращается через «Часто ем»',async pg=>{
 await eat2(pg,{n:'Лапша тест',kcal:390,p:18,g:300},{ref:[{id:'r1',n:'Лапша тест',k:130,p:6,f:3,c:20,g:300,kind:'d',ts:1,mt:1}]});await pg.click('#frTabs [data-frt=fav]');await pg.click('#frList [data-rf="Лапша тест"]');await pg.click('#rcDel');
 ok(!(await pg.innerText('#frList')).includes('Лапша тест'),'осталась в списке');await pg.click('#frTabs [data-frt=my]');await pg.click('#frTabs [data-frt=fav]');await pg.waitForTimeout(500);await pg.click('#frTabs [data-frt=fav]');ok(!(await pg.innerText('#frList')).includes('Лапша тест')&&await ev(pg,()=>!refState().length),'позиция вернулась')});

await test('6.27: старые позиции «Часто ем» с неверной пометкой исправляются, настоящие «на порцию» не меняются',async pg=>{
 await ev(pg,()=>{S.food={days:{}};foodState().ref=[{id:'b1',n:'Лапша тест',k:130,p:6,f:3,c:20,g:300,kind:'d',auto:1,ts:5},{id:'b2',n:'Пирог тест',k:390,p:18,f:9,c:60,g:100,kind:'d',auto:1,ts:5}];S.updated=Date.now();persist()});await pg.goto(pg.url());await pg.waitForTimeout(700);
 const r=await ev(pg,()=>{const a=refGet('Лапша тест'),b=refGet('Пирог тест');return{a:a.auto||0,ts:a.ts,b:b.auto,bt:b.ts}});ok(!r.a&&r.ts===6&&r.b===1&&r.bt===5,'пометки: '+J(r));
 await ev(pg,()=>{show('eat');foodEdit(-1)});await pg.fill('#rcpQ','Лапша тест');await pg.click('#rcpL [data-rcp="Лапша тест"]');ok((await pg.innerText('#recSum')).startsWith('390')&&+(await pg.inputValue('#recA'))===300,'порция: '+await pg.innerText('#recSum'))});

await test('6.27: закрытое окно выбора не оставляет приём и время следующей записи',async pg=>{
 await day(pg,{n:'Ужин тест',kcal:300,g:100,t:'19:00',ml:'d'},[RIS]);await at805(pg);const now=await ev(pg,()=>{foodState().star=[{id:'s1',t:'p',n:'Рис бабушкин',k:200,p:20,f:10,c:5,g:400}];renderFood();return foodMlAuto(hhmm(new Date()))});ok(now==='b','время теста: '+now);
 const on=()=>pg.getAttribute('#feMl .on','data-ml');
 await pg.click('#food [data-fmadd=d]');await pg.click('#rcpL [data-rcp="Рис бабушкин"]');ok(await on()==='d','кнопка карточки не поставила приём');await pg.click('#sheetIn [data-close]');
 for(const how of ['add','star']){await pg.click('#food [data-fmadd=d]');await pg.click('#sheetIn [data-close]');if(how==='add'){await pg.click('#fdAdd');await pg.click('#rcpL [data-rcp="Рис бабушкин"]')}else await ev(pg,()=>foodStarTap('s1'));ok(await on()==='b',how+': остался чужой приём '+await on());await pg.click('#sheetIn [data-close]')}
 /* время из напоминания о пропущенном приёме */
 await ev(pg,()=>{const b=document.createElement('button');b.dataset.miss='add';b.dataset.mt='19:30';b.id='tMiss';document.getElementById('food').appendChild(b);b.click()});await pg.click('#sheetIn [data-close]');await pg.click('#fdAdd');await pg.click('#rcpL [data-rcp="Рис бабушкин"]');ok(await pg.inputValue('#feT')==='08:05'&&await on()==='b','время осталось: '+await pg.inputValue('#feT'));await pg.click('#sheetIn [data-close]');
 await pg.click('#food [data-fmadd=d]');await pg.click('#rcpL [data-rcp="Рис бабушкин"]');await pg.click('#sheetIn #recBack');await pg.click('#rcpL [data-rcp="Рис бабушкин"]');ok(await on()==='d','«Другая позиция» потеряла приём');await pg.click('#sheetIn [data-close]')});

await test('6.27: штрихкод из карточки приёма пишет в этот приём и не трогает следующую запись',async pg=>{
 await day(pg,{n:'Ужин тест',kcal:300,g:100,t:'19:00',ml:'d'},[Object.assign({bc:'4600000000001'},RIS)]);await at805(pg);const on=()=>pg.getAttribute('#feMl .on','data-ml');
 await pg.click('#food [data-fmadd=d]');await ev(pg,()=>{window.Capacitor={isNativePlatform:()=>true,Plugins:{BarcodeScanner:{isGoogleBarcodeScannerModuleAvailable:async()=>({available:true}),scan:async()=>({barcodes:[{rawValue:'4600000000001'}]})}}}});await pg.click('#rcpBc');await pg.waitForSelector('#recA');ok(await on()==='d','скан потерял приём');await ev(pg,()=>{window.Capacitor=undefined});await pg.click('#feOk');await pg.click('#fdAdd');await pg.click('#rcpL [data-rcp="Рис бабушкин"]');ok(await on()==='b','приём остался после скана: '+await on())});

const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAFElEQVR4nGP8z8DAwMDAxAADgxMAACQBAQ8U3ZkYAAAAAElFTkSuQmCC','base64');
await test('6.27: «Изменить в справочнике» из записи: отмена, «Назад» и сохранение возвращают всё введённое',async pg=>{
 await day(pg,{n:'Обед тест',kcal:300,g:100},[RIS]);await pg.click('#food [data-fmadd=d]');await pg.click('#rcpL [data-rcp="Рис бабушкин"]');const y=await ev(pg,()=>dAgo(1));
 await pg.fill('#recA','350');await pg.fill('#feT','19:40');await pg.fill('#feD',y);await pg.fill('#recNote','у мамы');await pg.click('#recLk [data-lk="4"]');await pg.click('#recFl [data-fl="3"]');await pg.setInputFiles('#recPhF2',{name:'a.png',mimeType:'image/png',buffer:PNG});await pg.waitForSelector('#recPh img');
 const chk=async(w,k)=>{await pg.waitForSelector('#sheet.on #recA');const r=await ev(pg,()=>[$('recA').value,$('feT').value,$('feD').value,$('recNote').value,(document.querySelector('#feMl .on')||{dataset:{}}).dataset.ml,(document.querySelector('#recLk .on')||{dataset:{}}).dataset.lk,(document.querySelector('#recFl .on')||{dataset:{}}).dataset.fl,document.querySelector('#recPh img')?1:0].join('|'));ok(r==='350|19:40|'+y+'|у мамы|d|4|3|1',w+': '+r);ok((await pg.innerText('#recSum')).startsWith(k),w+', калории: '+await pg.innerText('#recSum'))};
 await pg.click('#recEditRef');await pg.click('#sheetIn >> text=Отмена');await chk('отмена','700');
 await pg.click('#recEditRef');await pg.waitForSelector('#reK');await ev(pg,()=>backKey());await chk('кнопка «Назад» телефона','700');
 await pg.click('#recOpen');await pg.click('#rcEdit');await pg.click('#sheetIn >> text=Отмена');await pg.click('#rcAdd');await chk('карточка','700');
 await pg.click('#recOpen');await pg.click('#rcKind [data-rck=p]');await pg.waitForTimeout(50);await pg.click('#rcAdd');await chk('смена вида','700');
 await pg.click('#recEditRef');await pg.fill('#reK','100');await pg.fill('#reN','Рис домашний');await pg.click('#reOk');await chk('сохранение с новым именем','350');
 await pg.click('#feOk');const z=await ev(pg,y=>foodState().days[y].items[0],y);ok(z&&z.n==='Рис домашний'&&z.kcal===350&&z.g===350&&z.note==='у мамы'&&z.ml==='d'&&z.like===4&&z.full===3&&/^m/.test(z.ph),'запись: '+J(z))});

await test('6.27: правка справочника из сохранённой записи не меняет её калории; новое название (6.28) переходит и на запись',async pg=>{
 await day(pg,{n:'Рис бабушкин',kcal:700,p:70,f:35,c:18,g:350,k100:200,p100:20,f100:10,c100:5,u:'g',a:350},[RIS]);await pg.click('#food [data-fi="0"]');await pg.click('#recEditRef');await pg.fill('#reK','100');await pg.fill('#reN','Рис домашний');await pg.click('#reOk');await pg.waitForSelector('#recA');
 ok((await pg.innerText('#recSum')).startsWith('700')&&/350 ккал/.test(await pg.innerText('#recDiff')),'окно: '+await pg.innerText('#recDiff'));await pg.click('#sheetIn >> text=Отмена');let z=await rec(pg);ok(z.n==='Рис домашний'&&z.kcal===700&&z.g===350,'закрытое окно поменяло запись: '+J(z))});

await test('6.27: день дневника с неверным ключом не попадает в списки и не ломает вёрстку',async pg=>{
 await day(pg,{n:'Суп тест',kcal:300,g:100});await ev(pg,()=>{const f=foodState(),x=n=>({items:[{id:'g'+n,n:'Суп тест',kcal:100,g:100}],water:0});f.days['завтра <b id=tBad>x</b>']=x(1);f.days['2026-1-5']=x(2);f.days['2026-99-99']=x(3);save()});await pg.click('#ftTabs [data-ft=cal]');
 const r=await ev(pg,()=>({n:document.querySelectorAll('#food .fmr[data-fday]').length,bad:!!document.getElementById('tBad'),t:document.getElementById('food').innerText}));ok(r.n===1&&!r.bad&&!/undefined|завтра/.test(r.t),'дни: '+J(r));
 ok(await ev(pg,()=>!anFirst()||/^\d{4}-\d\d-\d\d$/.test(anFirst())),'первый день анализа: '+await ev(pg,()=>anFirst()));await ev(pg,()=>openRef());await pg.click('#frTabs [data-frt=fav]');ok(!(await pg.innerText('#frList')).includes('Суп тест'),'записи неверных дней посчитаны')});
};
