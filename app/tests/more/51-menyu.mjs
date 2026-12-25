/* Меню на неделю (app/menu.js): норма, разумные блюда и порции, исключения по составу, замена и закрепление, дневник, покупки, слияние телефонов */
export default async({test,ok,ev,real})=>{
const J=JSON.stringify;
/* случайность с зерном, чистое питание, взрослый с известной нормой; HM.make(настройки, с какого дня) собирает неделю */
const HM=()=>{window.HM={seed(n){let s=n||1;MN_RND=()=>{s=(s*16807)%2147483647;return s/2147483647}},
  who(p,w,g){S.food={days:{}};if(g)foodState().goals=g;Object.assign(S.profile,{sex:'m',goal:'keep',age:35,height:178},p);S.meas=[{date:today(),weight:w||80}];S.settings.goalWeight=null;delete S.settings.cyc;save()},
  week:f=>[0,1,2,3,4,5,6].map(i=>fxD(f||today(),i)),make(o,f){const M=mnW();M.o=mnOpt(o);return mnBuild(HM.week(f))},
  all:()=>mnDays().flatMap(d=>mnDayOf(d).m.flatMap(q=>q.i.map(i=>i[0]))),
  put(d,m){mnW().d[d]={ts:Date.now(),k:2000,p:100,m:m.map(q=>({m:q[0],i:q[1].map(i=>mnItem(i[0],i[1])),...(q[2]||{})}))};save()},
  shop:()=>Object.fromEntries(fxShopLive().map(x=>[x.n,x.g?x.g+(x.dr?' мл':' г'):x.q||'']))};HM.seed(1)};
const go=async pg=>ev(pg,HM);

await test('Меню: у каждого блюда известен состав, сухой и сырой вес сходится с калориями, сырое готовым не считается',async pg=>{await go(pg);
 const r=await ev(pg,()=>{/* чего нет в базе: ккал на 100 г сухого или сырого */const K={'Рис бурый сухой':335,'Кускус сухой':376,'Киноа сухая':368,'Фасоль сухая':300,'Маш сухой':315,'Нут сухой':364,'Ячневая крупа':320,'Пшеничная крупа':335,'Кукурузная крупа':330,'Печень говяжья':127,'Филе белой рыбы':76,'Конина':187,'Виноградные листья':70,'Пельмени замороженные':275,'Вареники с картошкой замороженные':175,'Свёкла':43},bad=[];
  mnTab().forEach(x=>{const R=refBase(x.n);if(!R){bad.push('нет в базе '+x.n);return}if(!(x.lo<=x.b&&x.b<=x.hi&&x.st>0))bad.push('порция '+x.n);if(x.r&&ffRaw(R))bad.push('сырое '+x.n);if(!x.c)return;let k=0;x.c.forEach(([n,g])=>{const q=refBase(n);if(!q&&!K[n])bad.push(x.n+': неизвестно «'+n+'»');k+=(q?q.k:K[n]||0)*g/100});
   /* жир мяса вытапливается, кости и бульон калорий не дают: у мяса сырой вес калорийнее готового */const top=/Голень|Говядина варёная|Шашлык из/.test(x.n)?1.45:1.25;if(k/R.k<.8||k/R.k>top)bad.push(`${x.n}: ${R.k} и ${Math.round(k)}`)});
  return{bad,n:mnTab().size,g:mnRaw('Гречка варёная',200),b:mnRaw('Борщ',300).map(q=>q[0])}});
 ok(!r.bad.length&&r.n>120,J(r.bad));ok(J(r.g)==='[["Гречка сухая",66]]','гречка: '+J(r.g));ok(r.b.includes('Свёкла')&&r.b.includes('Капуста белокочанная'),J(r.b))});

await test('Меню: неделя под норму: ±7% калорий, белок не ниже цели, порции человеческие, завтрак похож на завтрак, повторов мало',async pg=>{await go(pg);
 const r=await ev(pg,()=>{const out=[],T=mnTab();[[{},80,null,{}],[{goal:'lose'},95,null,{n:3}],[{goal:'lose',sex:'f',height:158,age:55},62,null,{}],[{goal:'muscle'},100,null,{n:5}],[{},90,{kcal:4200,p:190},{}],[{},80,null,{b:1}],[{},80,null,{cu:'uz'}],[{},80,null,{cu:'any'}],[{},80,null,{ex:['meat','fish']}]].forEach(([p,w,g,o],k)=>{HM.who(p,w,g);HM.seed(k+3);if(!HM.make(o)){out.push(k+': не собрано');return}
   const N=mnNorm(),use={},D=mnDays();if(D.length!==7)out.push(k+': дней '+D.length);let pv=new Set();D.forEach(d=>{const x=mnDayOf(d),s=mnDaySum(x),now=new Set();if(Math.abs(s.k-N.k)/N.k>.07)out.push(`${k}: ${Math.round(s.k)} из ${N.k}`);if(s.p<N.p)out.push(`${k}: белок ${s.p} из ${N.p}`);if(x.m.length!==(o.n||4))out.push(k+': приёмов '+x.m.length);
    const names=x.m.flatMap(q=>q.i.map(i=>i[0]));if(new Set(names).size!==names.length)out.push(k+': повтор за день '+names);
    x.m.forEach(q=>{const h=T.get(fnorm(q.i[0][0]));if(q.m==='b'&&!/[KOTU]/.test(h.r))out.push(k+': завтрак '+h.n);if((q.m==='l'||q.m==='d')&&!/[PDSOL]/.test(h.r))out.push(k+': обед '+h.n);use[h.n]=(use[h.n]||0)+1;if(pv.has(h.n))out.push(k+': два дня подряд '+h.n);now.add(h.n);
     if((q.m==='l'||q.m==='d')&&!q.i.some(i=>/[VRFDS]/.test(T.get(fnorm(i[0])).r)))out.push(k+': без овощей '+q.i.map(i=>i[0]));q.i.forEach(i=>{const t=T.get(fnorm(i[0]));if(i[1]<t.lo||i[1]>t.hi*(N.k>3000?1.6:1)+t.st)out.push(k+': порция '+i[0]+' '+i[1])})});pv=now});
   const mx=Math.max(...Object.values(use));if(mx>3)out.push(k+': блюдо '+mx+' раза')});return out});ok(!r.length,r.join('; '))});

await test('Меню: исключения смотрят в состав своих рецептов, слова находятся в любой форме, неизвестный состав не предлагается',async pg=>{await go(pg);
 const r=await ev(pg,()=>{HM.who();const L=refState();L.push({id:'r1',n:'Секрет бабушки',k:150,p:12,f:7,c:10,g:300,kind:'d',ts:1,out:600,por:2,rc:[{n:'Свинина сырая',g:300,k:230,p:17,f:18,c:0},{n:'Картофель сырой',g:300,k:77,p:2,f:0,c:15}]},{id:'r2',n:'Салат особый',k:120,p:5,f:8,c:6,g:200,kind:'d',ts:1,out:200,por:1,rc:[{n:'Капуста белокочанная',g:150},{n:'Арахисовая паста',g:30}]},{id:'r3',n:'Двойной секрет',k:150,p:12,f:7,c:10,g:300,kind:'d',ts:1,out:300,por:1,rc:[{n:'Секрет бабушки',g:300}]},{id:'q',n:'Мамино рагу',k:120,p:8,f:5,c:9,g:300,kind:'d',ts:1});
   for(let i=1;i<4;i++)foodDay(dAgo(i)).items=[{id:'z'+i,n:'Мамино рагу',kcal:360,g:300,p:24,t:'13:00',ml:'l'}];
   const B=(n,ex,w)=>mnBad(n,mnOpt({ex,w})),o={own:mnPool(mnOpt({})).D.map(x=>x.n)};
   o.b=[B('Секрет бабушки',['pork']),B('Двойной секрет',['pork']),B('Салат особый',['nut']),B('Секрет бабушки',['fish']),B('Мамино рагу',['nut']),B('Мамино рагу',[]),B('Плов узбекский',['pork']),B('Плов узбекский',['meat']),B('Сырники',['glut']),B('Сырники',['egg']),B('Картофельное пюре',['milk']),B('Харчо',['nut']),B('Салат из капусты',['milk']),B('Картофель сырой',['milk']),B('Хлебцы рисовые',['glut']),B('Печень говяжья тушёная',['glut'])];
   o.w=[B('Борщ',[],['морковка']),B('Гречка с курицей',[],['греча']),B('Борщ',[],['картошку']),B('Гречка варёная',[],['рис']),B('Салат из капусты',[],['лук']),B('Плов узбекский',[],['лука']),B('Рис с овощами',[],['болгарский перец'])];
   o.leak=[];const RX={pork:/свин|пельмен|сосиск/i,meat:/мяс|говя|кур[иао]|индей|конин|фарш|котлета (к|г)|тефт|гуляш|печень|плов|лагман|манты|борщ/i,milk:/молок|творо|кефир|йогурт|сыр(?!ой|ая|ое)|омлет|картофельное пюре|айран|ряженк/i,glut:/хлеб(?!цы рис)|макарон|лапш|булгур|перлов|манн|лепёшк|лаваш|сырник|блин/i,nut:/орех|миндал|арахис/i,fish:/рыб|тунец|^уха/i,egg:/яй|яич|омлет|сырник/i};
   Object.keys(RX).concat('all').forEach((k,i)=>{const ex=k==='all'?Object.keys(RX):[k];HM.seed(i+1);if(!HM.make({ex})){o.leak.push(k+' не собрано');return}HM.all().forEach(n=>ex.forEach(e=>{if(RX[e].test(n)||mnParts(n).some(q=>RX[e].test(q)&&!(e==='meat'&&/огур|яйцо кур/i.test(q))))o.leak.push(k+': '+n)}))});
   return o});
 ok(['Секрет бабушки','Салат особый','Мамино рагу'].every(n=>r.own.includes(n)),'своё не в запасе: '+r.own.slice(-5));
 ok(J(r.b)===J(['pork','pork','nut','','unsure','','','meat','glut','egg','milk','nut','','','','']),J(r.b));
 ok(J(r.w)===J(['морковка','греча','картошку','','','лука','болгарский перец']),J(r.w));ok(!r.leak.length,[...new Set(r.leak)].join('; '))});

await test('Меню: закреплённое и съеденное остаётся при пересборке, замена меняет один приём, на два дня блюда повторяются',async pg=>{await go(pg);
 const r=await ev(pg,()=>{HM.who();const o={},sh=d=>mnDayOf(d).m.map(q=>J(q)),J=JSON.stringify,nm=(d,m)=>mnDayOf(d).m.find(q=>q.m===m).i.map(i=>i[0]).join();HM.make({});const [a,b]=mnDays();
   const x=mnDayOf(b).m.find(q=>q.m==='l');x.x=1;save();mnEat(a,'b');const keep=[nm(b,'l'),nm(a,'b')],was=HM.all().join();HM.seed(99);mnBuild(mnDays());o.keep=J([nm(b,'l'),nm(a,'b')])===J(keep);o.moved=HM.all().join()!==was;
   const near=()=>mnDays().every(d=>{const s=mnDaySum(mnDayOf(d));return Math.abs(s.k-mnDayOf(d).k)/mnDayOf(d).k<=.07&&s.p>=mnDayOf(d).p*.98});o.near=near();
   const A=mnAlts(b,'d',new Set([nm(b,'d').split(',')[0]])),others=['b','af','l'].map(m=>nm(b,m)).join(),lock=J(mnDayOf(b).m.find(q=>q.m==='l').i);o.alts=A.length;mnSwap(b,A[0]);o.swap=nm(b,'d')===A[0].m[A[0].i].i.map(i=>i[0]).join();o.others=['b','af','l'].map(m=>nm(b,m)).join()===others&&J(mnDayOf(b).m.find(q=>q.m==='l').i)===lock;o.near2=near();
   HM.who();HM.seed(5);HM.make({two:1});const D=mnDays();o.two=[0,2,4].every(i=>['l','d'].every(m=>nm(D[i],m)===nm(D[i+1],m)&&mnDayOf(D[i+1]).m.find(q=>q.m===m).y===1))&&nm(D[1],'l')!==nm(D[2],'l');o.nearT=near();
   const V=mnAlts(D[0],'l',new Set([nm(D[0],'l').split(',')[0]]))[0];o.both=mnSwap(D[0],V);o.pair=nm(D[0],'l')===nm(D[1],'l');
   /* накануне блюдо стало другим: «со вчера» больше не верно, продукты нужны */const y=mnDayOf(D[3]).m.find(q=>q.m==='l');mnDayOf(D[2]).m.find(q=>q.m==='l').i=[mnItem('Борщ',300)];o.prev=mnPrev(D[3],y);return o});
 ok(r.keep&&r.moved&&r.near,'пересборка: '+J(r));ok(r.alts>=3&&r.swap&&r.others&&r.near2,'замена: '+J(r));ok(r.two&&r.nearT&&r.both===1&&r.pair&&!r.prev,'на два дня: '+J(r))});

await test('Меню: «Съедено» пишет в свой день и приём один раз, отмена убирает, будущее не записать, два телефона дают одну запись',async pg=>{await go(pg);
 const r=await ev(pg,()=>{HM.who();const t=today(),y=dAgo(1),o={},row=d=>foodDay(d).items.map(i=>[i.ml,i.n,i.g,i.kcal,i.p]);[y,t,fxD(t,1)].forEach(d=>HM.put(d,[['b',[['Овсянка на молоке',250],['Банан',120]]],['l',[['Гречка варёная',200],['Курица грудка варёная',150]]],['af',[['Кефир 1%',250]]]]));
   o.n=[mnEat(t,'l'),mnEat(t,'l'),mnEat(fxD(t,1),'l'),mnEat(y,'b')];o.t=row(t);o.y=row(y);o.tm=foodDay(y).items.map(i=>i.t);o.fut=row(fxD(t,1)).length;saveFlush();
   const A=clone(forServer()),B=clone(A);mnEat(t,'af');saveFlush();const C=clone(forServer());const id=C.food.days[t].items.find(i=>i.ml==='af');B.food.days[t].items.push(Object.assign({},id));const m=mergeAll(B,C,0,[]);o.two=m.food.days[t].items.length;
   mnUneat(t,'l');saveFlush();o.un=row(t).map(q=>q[0]).join();o.again=mnEat(t,'l');saveFlush();const M=mergeAll(m,forServer(),0,[]);o.back=M.food.days[t].items.filter(i=>i.ml==='l').length;
   /* запись перенесли на другой день — приём всё равно записан */const D=foodDay(t),mv=D.items.filter(i=>i.ml==='l');D.items=D.items.filter(i=>i.ml!=='l');foodDay(y).items.push(...mv);o.mv=mnEat(t,'l');return o});
 ok(J(r.n)==='[2,0,0,2]'&&r.fut===0,J(r));ok(J(r.t)===J([['l','Гречка варёная',200,220,8],['l','Курица грудка варёная',150,206,44]]),'сегодня: '+J(r.t));ok(r.y.length===2&&r.y.every(q=>q[0]==='b')&&r.tm.every(q=>q==='08:30'),'вчера: '+J([r.y,r.tm]));
 ok(r.two===3&&r.un==='af'&&r.again===2&&r.back===2&&r.mv===0,J(r))});

await test('Меню: в покупки уходит сухое и сырое, складывается со списком, второе нажатие и купленное не удваивают, ручное не теряется',async pg=>{await go(pg);
 const r=await ev(pg,()=>{HM.who();const t=today(),d2=fxD(t,1),o={},A=[t,d2];const base=()=>{S.food={days:{}};A.forEach(d=>HM.put(d,[['b',[['Яйцо варёное',110],['Хлеб ржаной',50]]],['l',[['Гречка варёная',200],['Курица грудка варёная',150]]],['af',[['Кефир 1%',250]]]]))};base();
   mnShop(A);o.a=HM.shop();mnShop(A);o.b=HM.shop();mnShop([t]);o.c=HM.shop();
   /* уже был список */base();fxShopAdd('Гречка','',500);fxShopAdd('Яйца','10 шт');fxShopAdd('Хлеб ржаной','1 буханка');fxShopAdd('Кефир');fxShopAdd('Чай','1 пачка');mnShop(A);o.m=HM.shop();mnShop(A);o.m2=HM.shop();
   const f=mnDrop();o.del=HM.shop();o.days=mnDays().length;f();o.ret=HM.shop();o.days2=mnDays().length;
   /* поправили руками после меню: своё число не портим и при удалении оставляем */base();mnShop(A);fxShopAdd('Гречка сухая','',1000);mnShop(A);o.ov=HM.shop()['Гречка сухая'];mnDrop();o.ov2=HM.shop();
   /* куплено: снова не добавляем, а новое блюдо — да */base();mnShop(A);fxShopLive().forEach(x=>{x.done=1});o.dn=mnShop(A);o.live=fxShopLive().filter(x=>!x.done).length;mnDayOf(t).m[1].i=[mnItem('Рис белый варёный',200),mnItem('Гречка варёная',300)];mnShop(A);o.more=Object.fromEntries(fxShopLive().filter(x=>!x.done).map(x=>[x.n,x.g]));
   /* заменили блюдо: прежние продукты уходят */base();mnShop(A);A.forEach(d=>mnDayOf(d).m[1].i=[mnItem('Рис белый варёный',200)]);o.st=mnStale().length;mnShop(A);o.sw=HM.shop();o.st2=mnStale().length;
   /* съеденное не покупаем, «есть дома» тоже */base();mnEat(t,'l');mnShop(A,new Set([mnKey('Кефир 1%')]));o.eat=HM.shop();return o});
 const A={'Гречка сухая':'150 г','Куриное филе сырое':'400 г','Кефир 1%':'500 мл','Яйцо куриное':'4 шт','Хлеб ржаной':'100 г'},same=(x,y)=>J(Object.entries(x).sort())===J(Object.entries(y).sort());
 ok(same(r.a,A),'первое: '+J(r.a));ok(same(r.b,A),'второе: '+J(r.b));ok(same(r.c,A),'один день поверх двух: '+J(r.c));
 const M={'Гречка':'650 г','Яйца':'14 шт','Хлеб ржаной':'1 буханка + 100 г','Кефир':'500 мл','Чай':'1 пачка','Куриное филе сырое':'400 г'};ok(same(r.m,M),'со списком: '+J(r.m));ok(same(r.m2,M),'ещё раз: '+J(r.m2));
 ok(same(r.del,{'Гречка':'500 г','Яйца':'10 шт','Хлеб ржаной':'1 буханка','Кефир':'','Чай':'1 пачка'})&&r.days===0,'удалили меню: '+J(r.del));ok(same(r.ret,M)&&r.days2===2,'вернули: '+J(r.ret));
 ok(r.ov==='1000 г'&&same(r.ov2,{'Гречка сухая':'1000 г'}),'поправлено руками: '+J([r.ov,r.ov2]));ok(r.dn===0&&r.live===0&&r.more['Рис сухой']===80&&r.more['Гречка сухая']===40&&Object.keys(r.more).length===2,'куплено: '+J([r.dn,r.live,r.more]));
 ok(r.st===2&&r.st2===0&&!r.sw['Гречка сухая']&&!r.sw['Куриное филе сырое']&&r.sw['Рис сухой']==='200 г','замена: '+J(r.sw));ok(r.eat['Гречка сухая']==='70 г'&&!r.eat['Кефир 1%'],'съеденное: '+J(r.eat))});

await test('Меню: норма как в дневнике, ниже безопасной не опускается; беременность, кормление и подросток; нормы нет — предлагаем посчитать',async pg=>{await go(pg);
 const r=await ev(pg,()=>{const o={},T=()=>{const n=mnNorm();return[n.k,!!n.note,foodGoals().kcal,Math.round(foodBmr())]};HM.who({goal:'lose'},95);o.lose=T();HM.who({},80,{kcal:1000});o.low=T();HM.who({sex:'f',height:150,age:75,goal:'lose'},45);o.mini=T();
   HM.who({age:15},60,{kcal:1500});o.teen=[T(),foodAuto().kcal];const F=(c,g)=>{HM.who({sex:'f',height:165,age:30},62,g);S.settings.cyc=c;return[T(),foodAuto().kcal,mnNorm().preg]};
   o.preg=F({mode:'preg',due:fxD(today(),60)});o.pregLow=F({mode:'preg',due:fxD(today(),60)},{kcal:1300});o.liver=mnPool(mnOpt({})).P.some(x=>/печень/i.test(x.n));o.bf=F({mode:'post',birth:dAgo(60),bf:true},{kcal:1300});
   HM.who();S.meas=[];S.profile.age=null;save();openMenu();o.none=$('menuW').innerText;S.food.goals={kcal:2000};renderMenu();o.own=!!document.querySelector('#menuW [data-mn=make]');return o});
 ok(r.lose[0]===r.lose[2]&&!r.lose[1],'похудение: '+J(r.lose));ok(r.low[1]&&r.low[0]>=r.low[3],'своя норма ниже обмена: '+J(r.low));ok(r.mini[1]&&r.mini[0]>1100&&r.mini[0]<=1200,'минимум: '+J(r.mini));
 ok(r.teen[0][0]===r.teen[1]&&r.teen[0][1],'подросток: '+J(r.teen));ok(r.preg[0][0]===r.preg[1]+450&&r.preg[2]&&!r.liver,'беременность: '+J(r.preg));ok(r.pregLow[0][0]===r.pregLow[1]+450&&r.pregLow[0][1],J(r.pregLow));ok(r.bf[0][0]===r.bf[1]+400,'кормление: '+J(r.bf));
 ok(/Сначала посчитаем норму/.test(r.none)&&/Указать возраст и рост/.test(r.none)&&/Записать вес/.test(r.none)&&r.own,r.none)});

await test('Меню: телефоны складываются по дням, удалённое не возвращается, старые недели чистятся, мусор не ломает, весит мало',async pg=>{await go(pg);
 const r=await ev(pg,()=>{HM.who();HM.make({n:5});saveFlush();const o={},D=mnDays(),A=clone(forServer()),B=clone(A);o.size=JSON.stringify(S.food.menu).length;const at=Date.now()+1000;
   A.food.menu.d[D[1]].m[0].x=1;A.food.menu.d[D[1]].ts=at;B.food.menu.d[D[2]]={ts:at,del:1};B.food.menu.o={...B.food.menu.o,n:3,ts:at};let m=mergeAll(A,B,0,[]).food.menu;o.x=m.d[D[1]].m[0].x;o.del=m.d[D[2]].del;o.n=m.o.n;o.rest=Object.keys(m.d).length;
   m=mergeAll(B,A,0,[]).food.menu;o.sym=m.d[D[1]].m[0].x===1&&m.d[D[2]].del===1&&m.o.n===3;/* прежняя версия меню не знает: оно не пропадает */delete B.food.menu;o.old=!!mergeAll(B,A,0,[]).food.menu.d[D[0]];
   S.food.menu.d['2026-01-05']=clone(S.food.menu.d[D[0]]);S.food.menu=clone(S.food.menu);mnS();o.gone=!S.food.menu.d['2026-01-05'];
   for(const j of [5,'x',[],{d:5},{d:{[today()]:{m:[null,{m:'__proto__',i:[['Суп',100]]},{m:'l',i:[['<img src=x onerror=alert(1)>','200','9',{},null,1],[5,5],['Рис',-1]]},{m:'l',i:[['Повтор',5]]}],k:'много',p:null,ts:'<b>'},junk:{}},o:{ex:['toString','pork',5],w:'x',n:99,cu:'<b>'}}]){S.food.menu=j;const M=mnS();o.j=(o.j||0)+Object.keys(M.d).length;FT='today';FD=today();show('eat');openMenu();closeFull('menuW')}
   o.fix=S.food.menu;o.html=mnCardHtml();o.has=DBS.has({food:{menu:{d:{[today()]:{ts:1,m:[1]}}}}});o.has0=DBS.has({food:{menu:{d:{[today()]:{ts:1,del:1}}}}});return o});
 ok(r.x===1&&r.del===1&&r.n===3&&r.rest===7&&r.sym&&r.old,J(r));ok(r.gone&&r.size<7000,'размер '+r.size);ok(r.j===1&&J(r.fix.o.ex)==='["pork"]'&&r.fix.o.n===4&&r.fix.o.cu==='cis'&&r.fix.d&&Object.values(r.fix.d)[0].m.length===1,J(r.fix));ok(!r.html.includes('<img src=x'),r.html);ok(r.has&&!r.has0,'авто-копия')});

await test('Меню: путь человека: собрать, закрепить, заменить, съесть, купить, удалить и вернуть',async()=>{const pg=await real({at:'2026-12-23T09:00:00',demo:1});await go(pg);await ev(pg,()=>{window.checkAch=()=>{};HM.who();FD=today();FT='today';show('eat')});
 ok((await pg.innerText('#mnCard')).includes('под твою норму'),'нет входа в «Питании»');await pg.click('#mnCard [data-mno]');await pg.click('#mnEx [data-mnx=fish]');await pg.fill('#mnWd','печень');await pg.click('#mnN [data-mnn="3"]');ok(await pg.inputValue('#mnWd')==='печень','слово пропало');ok((await pg.innerText('#mnAl')).includes('аллергии'),'нет предупреждения');
 await pg.click('#menuW [data-mn=make]');ok(await pg.locator('#mnDays button').count()===7&&await pg.locator('#menuW .mnM').count()===3,'неделя не собралась');
 const s=await ev(pg,()=>({bad:HM.all().filter(n=>mnBad(n,mnS().o)),small:[...document.querySelectorAll('#menuW button')].filter(b=>b.offsetParent&&!b.classList.contains('lnk')&&(b.getBoundingClientRect().height<43.5||b.getBoundingClientRect().width<43.5)).map(b=>b.textContent),wide:document.querySelector('#menuW').scrollWidth>innerWidth}));ok(!s.bad.length&&!s.small.length&&!s.wide,J(s));
 await pg.click('#menuW [data-mnl=l]');ok(await pg.getAttribute('#menuW [data-mnl=l]','aria-pressed')==='true','не закрепилось');const l=await pg.innerText('#menuW [data-mnm=l] .mnI >> nth=0');
 await pg.click('#menuW [data-mnr=d]');const v=await pg.innerText('#sheet [data-mnv="1"] b');await pg.click('#sheet [data-mnv="1"]');ok((await pg.innerText('#menuW [data-mnm=d] .mnI >> nth=0')).includes(v),'не заменилось на '+v);
 await pg.click('#menuW [data-mne=b]');ok(await ev(pg,()=>foodDay(today()).items.length>0&&foodDay(today()).items.every(i=>i.ml==='b')),'не записалось');ok((await pg.innerText('#menuW [data-mnm=b]')).includes('В дневнике'),'нет отметки');
 await pg.click('#menuW [data-mn=again]');await pg.click('#askY');ok(await pg.innerText('#menuW [data-mnm=l] .mnI >> nth=0')===l,'закреплённое сменилось');
 await pg.click('#menuW [data-mn=shop]');ok((await pg.innerText('#sheetIn')).includes('Обычно есть дома'),'нет раздела «есть дома»');const n=await pg.locator('#sheet [data-mnk][aria-pressed=true]').count();await pg.click('#sheet [data-mnk] >> nth=0');await pg.click('#mnPut');ok(await ev(pg,()=>fxShopLive().length)===n-1,'в покупках не то число');
 await pg.click('#menuW [data-mn=del]');await pg.click('#askY');ok(await ev(pg,()=>fxShopLive().length+mnDays().length)===0&&await pg.isVisible('#menuW [data-mn=make]'),'не удалилось');await pg.click('#tsAct');ok(await ev(pg,()=>fxShopLive().length)===n-1&&await pg.locator('#menuW .mnM').count()===3,'не вернулось');
 await pg.click('#mnBack');ok(!await ev(pg,()=>$('menuW').classList.contains('on')),'назад');ok((await pg.innerText('#mnCard')).includes('✓ записано'),'карточка дня: '+await pg.innerText('#mnCard'));await pg.click('#mnCard [data-mnt=l]');ok(await ev(pg,()=>foodDay(today()).items.some(i=>i.ml==='l')),'обед с карточки не записался');
 /* завтрашний день съесть нельзя, невозможные условия меню не стирают */await pg.click('#mnCard [data-mno]');await pg.click('#mnDays button >> nth=1');ok(!await pg.locator('#menuW [data-mne]').count(),'завтра уже можно съесть');
 const T=await ev(pg,()=>{const was=J0(),x=mnW().o;function J0(){return JSON.stringify(mnS().d)}x.ex=Object.keys(MN_EX);x.w=['рис','гречка','картофель','овощи','салат','капуста','огурец','помидор','яблоко','банан','груша','киви','хурма','апельсин','мандарин','каша','фасоль','горох','чечевица','маш','нут','перец'];mnAgain(mnDays(),'x');return{same:was===J0(),t:$('toast').textContent}});ok(T.same&&/меню не собрать/.test(T.t),J(T))});
/* ниже то, что нашла проверка 26.12.2026 */
await test('Меню: исключения без дыр: «с сыром» это молочное, куриное яйцо не мясо, блюда базы и вписанные от руки продукты',async pg=>{await go(pg);
 const r=await ev(pg,()=>{HM.who();const B=(n,ex,w)=>mnBad(n,mnOpt({ex,w})),o={},L=refState();
   o.milk=['Тост с сыром','Слойка с сыром','Омлет с сыром','Круассан'].map(n=>B(n,['milk']));o.no=[B('Картофель сырой',['milk']),B('Колбаса сырокопчёная',['milk'])==='milk'?'milk':'',B('Овощная смесь замороженная',['milk']),B('Запеканка творожная',['nut'])];
   o.egg=['Яйцо варёное','Омлет','Яичница'].map(n=>B(n,['meat'])+B(n,[],['курица']));o.egg2=B('Омлет',[],['куриное яйцо']);
   o.meat=['Тандыр-гушт','Манпар','Угра-оши','Гумма','Кутабы','Беляш','Зразы','Пастрома из птицы'].map(n=>B(n,['meat']));o.glut=['Патыр','Катлама','Баурсаки','Шелпек','Чак-чак','Слойка с сыром','Рыба в кляре','Сосиска в тесте'].map(n=>B(n,['glut']));
   /* в рецепте продукт, о котором ничего не известно */L.push({id:'u1',n:'Рис по-домашнему',k:130,p:4,f:3,c:22,g:250,kind:'d',ts:1,out:300,por:1,rc:[{n:'Рис сухой',g:100},{n:'Соус тёти Гали',g:40}]},{id:'u2',n:'Рис с дорадо',k:130,p:9,f:3,c:18,g:250,kind:'d',ts:1,out:300,por:1,rc:[{n:'Рис сухой',g:100},{n:'Дорадо',g:100}]});
   o.un=[B('Рис по-домашнему',['nut']),B('Рис по-домашнему',[]),B('Рис с дорадо',['fish'])];
   /* человек не ест мяса и рыбы: яйца в меню бывают */o.has=false;for(let i=1;i<5&&!o.has;i++){HM.seed(i);HM.make({ex:['meat','fish']});o.has=HM.all().some(n=>/яйцо|омлет|яичниц|шакшука/i.test(n))}return o});
 ok(r.milk.every(x=>x==='milk')&&r.no.every(x=>!x),'молочное: '+J([r.milk,r.no]));ok(r.egg.every(x=>!x)&&r.egg2==='куриное яйцо'&&r.has,'яйца: '+J([r.egg,r.egg2,r.has]));ok(r.meat.every(x=>x==='meat'),'мясо: '+J(r.meat));ok(r.glut.every(x=>x==='glut'),'глютен: '+J(r.glut));{const w=await ev(pg,()=>[['milk','Скир'],['milk','Кумыс'],['nut','Пхали'],['nut','Соус песто'],['meat','Суджук'],['meat','Печёночный торт'],['fish','Форшмак'],['glut','Кулич'],['egg','Эклер']].filter(q=>mnBad(q[1],mnOpt({ex:[q[0]]}))!==q[0]).concat(mnBad('Сельдерей',mnOpt({ex:['fish']}))==='fish'?['Сельдерей']:[]));ok(!w.length,'названия с особым составом: '+J(w))}ok(J(r.un)==='["unsure","","fish"]','неизвестный продукт: '+J(r.un))});

await test('Меню: исключение важнее закрепления, чужие дни с исключённым видны, опечатка в слове заметна',async pg=>{await go(pg);
 const r=await ev(pg,()=>{HM.who();HM.make({});const o={},D=mnDays(),q=()=>mnDayOf(D[1]).m.find(z=>z.m==='l'),nm=()=>q().i.map(i=>i[0]).join();q().i=[mnItem('Свинина тушёная',150),mnItem('Гречка варёная',150)];q().x=1;
   mnBuild(mnDays());o.keep=nm();mnW().o=mnOpt({ex:['pork'],w:['марковь','лук']});openMenu();o.wr=$('mnWrong')?$('mnWrong').innerText:'';o.lost=$('mnLost')?$('mnLost').innerText:'';o.li=!!document.querySelector('#mnWrong img');mnAgain(mnDays(),'Меню пересобрано');o.now=nm();o.msg=$('toast').textContent;o.wr2=!!$('mnWrong');
   /* съеденное не трогаем и о нём не предупреждаем */HM.make({});mnDayOf(today()).m[0].i=[mnItem('Свинина тушёная',150)];mnEat(today(),'b');mnW().o=mnOpt({ex:['pork']});mnBuild(mnDays());o.ate=mnDayOf(today()).m[0].i[0][0];renderMenu();o.wr3=!!$('mnWrong');closeFull('menuW');return o});
 ok(r.keep==='Свинина тушёная,Гречка варёная'&&!/Свинина/.test(r.now)&&/заменено/.test(r.msg),J(r));ok(/Свинина тушёная/.test(r.wr)&&!r.wr2&&!r.wr3&&r.ate==='Свинина тушёная','предупреждение: '+J(r));ok(/марковь/.test(r.lost)&&!/лук/.test(r.lost),'опечатка: '+r.lost)});

await test('Меню: съеденное переживает удаление меню, рецепт без граммов не роняет сборку, полночь, ещё 7 дней и отмена',async pg=>{await go(pg);
 const r=await ev(pg,()=>{HM.who();const o={},t=today(),J=JSON.stringify;HM.make({});mnEat(t,'b');const was=mnDayOf(t).m[0].i.map(i=>[i[0],i[1]]);mnDrop();HM.seed(7);HM.make({});o.back=J(mnDayOf(t).m[0].i.map(i=>[i[0],i[1]]))===J(was)&&foodDay(t).items.length===was.length;
   const s=mnDaySum(mnDayOf(t));o.near=Math.abs(s.k-mnNorm().k)/mnNorm().k<=.07;
   HM.who();refState().push({id:'z',n:'Суп бабушкин',k:60,p:3,f:2,c:7,g:300,kind:'d',ts:1,rc:[{n:'Картофель сырой'}]});o.zero=HM.make({})&&J(mnRaw('Суп бабушкин',300))==='[["Суп бабушкин",300]]';
   /* экран открыли вчера */HM.who();delete S.food.menu;openMenu();MNV.from=dAgo(1);document.querySelector('#menuW [data-mn=make]').click();o.mid=[mnDays().length,mnDays()[0]===t];
   mnShop(mnDays());const n=J(HM.shop());document.querySelector('#menuW [data-mn=more]').click();o.two=mnDays().length;o.sel=MNV.d===fxD(t,7);o.more=!document.querySelector('#menuW [data-mn=more]');document.querySelector('#menuW [data-mn=shop]').click();o.shop=[...document.querySelectorAll('#sheet [data-mnq][aria-pressed=true]')].map(b=>b.dataset.mnq).join()===mnDays().slice(7).join();closeSheet();
   mnShop(mnDays());mnAgain([],'');const D=mnDays().slice(7);mnUnshop(D);o.sh=J(Object.entries(HM.shop()).sort())===J(Object.entries(JSON.parse(n)).sort());return o});
 ok(r.back&&r.near,'съеденное: '+J(r));ok(r.zero,'рецепт без граммов');ok(J(r.mid)==='[7,true]','полночь: '+J(r.mid));ok(r.two===14&&r.sel&&r.more&&r.shop&&r.sh,'ещё 7 дней: '+J(r));
 await ev(pg,()=>{HM.make({});MNV.o=null;openMenu()});await pg.evaluate(()=>{const L=mnDays();L.slice(7).forEach(d=>{delete mnW().d[d]});renderMenu()});await pg.click('#menuW [data-mn=more]');await pg.click('#tsAct');
 ok(await ev(pg,()=>mnDays().length===7&&Object.values(mnS().d).filter(x=>x.del).length===7),'отмена добавленных дней')});

await test('Меню: обновление из облака не стирает набранное в настройках, «Назад» телефона ведёт к меню',async pg=>{await go(pg);await ev(pg,()=>{HM.who();delete S.food.menu;FD=today();FT='today';show('eat');openMenu()});
 await pg.fill('#mnWd','кинза');await ev(pg,()=>render());ok(await pg.inputValue('#mnWd')==='кинза','набранное слово пропало');await pg.fill('#mnWd','лук и морковь');await pg.click('#menuW [data-mn=make]');ok(await ev(pg,()=>JSON.stringify(mnS().o.w))==='["лук","морковь"]','слова через «и»');
 await pg.click('#mnOpt');await ev(pg,()=>backKey());ok(await ev(pg,()=>WIN.on('menuW')&&!!$('mnDays')),'назад из настроек');await ev(pg,()=>backKey());ok(!await ev(pg,()=>WIN.on('menuW')),'назад из меню')});

await test('Меню: бобовые не ставятся к бобовым, белок добирается, когда мяса нет',async pg=>{await go(pg);
 const r=await ev(pg,()=>{const T=mnTab(),o={two:[],low:0,n:0};for(let k=1;k<5;k++){HM.who({sex:'f',goal:'lose',age:55,height:160},72);HM.seed(k);HM.make({ex:['pork'],two:1});mnDays().forEach(d=>{o.n++;if(mnDaySum(mnDayOf(d)).p<mnDayOf(d).p)o.low++});
   HM.who({goal:'lose'},90);HM.make({ex:['meat','fish','milk','egg']});mnDays().forEach(d=>mnDayOf(d).m.forEach(q=>{const L=q.i.filter(i=>/[LG]?L/.test(T.get(fnorm(i[0])).r));if(L.length>1)o.two.push(L.map(i=>i[0]).join('+'))}))}return o});ok(!r.two.length,r.two.join('; '));ok(r.low===0,'белок ниже цели: '+r.low+' из '+r.n)});
};
