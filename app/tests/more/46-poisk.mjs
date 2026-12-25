/* 6.32: поиск еды и упражнений: формы слов, слова-замены, другие названия, опечатки, порядок, «точного нет, похожее» */
export default async({test,ok,ev})=>{
const J=JSON.stringify;
const top=(pg,L)=>ev(pg,L=>L.map(q=>{const r=foodFind(q);return[r.soft?1:0,r[0]?r[0].n:'',r.soft]}),L);

await test('6.32: еду находит по обычным словам, марке, другому языку и с опечаткой',async pg=>{
 const W={'картошка':'Картофель варёный','яйца':'Яйцо куриное','огурцы':'Огурец','куриная грудка':'Курица грудка варёная','шаверма':'Шаурма','греча':'Гречка варёная','ГРЕЧКА':'Гречка варёная','варёная гречка':'Гречка варёная','печенка куриная':'Печень куриная',
  'сникерс':'Шоколадный батончик','coca cola':'Кола','геркулес':'Овсянка на воде','шуба':'Селёдка под шубой','маслины':'Оливки','сомса':'Самса с мясом','plov':'Плов узбекский','гричка':'Гречка варёная','бананн':'Банан','хотдог':'Хот-дог',
  'молоко 3.2':'Молоко 3,2%','кефир 1':'Кефир 1%','сыр российский':'Сыр твёрдый','докторская колбаса':'Колбаса варёная','рис':'Рис белый варёный','чай':'Чай без сахара','печенье':'Печенье','сухая гречка':'Гречка сухая','картош':'Картофель варёный'};
 const r=await top(pg,Object.keys(W));Object.keys(W).forEach((q,i)=>ok(r[i][1]===W[q]&&r[i][2]===(['гричка'].includes(q)?2:0),`«${q}»: ${J(r[i])}, ждали ${W[q]}`));
 const e=await top(pg,['щщщщ','абракадабра','xyzzy','','  ','%','(']);ok(e.every(x=>x[1]===''),'пустые: '+J(e));
 const s=await top(pg,['омлет с сыром','борщ украинский']);ok(s[0][0]===1&&s[0][1]==='Омлет'&&s[1][0]===1&&s[1][1]==='Борщ','похожее: '+J(s))});

await test('6.32: другие названия в базе: без повторов и чужих, не длиннее 200 знаков, «печень» и «печенье» не путаются',async pg=>{
 const r=await ev(pg,()=>{const N=new Map(FOOD_DB.map(x=>[fnorm(x.n),x.n])),bad=[];let c=0;FOOD_DB.forEach(x=>{if(!x.al)return;c++;if(x.al.length>200)bad.push('длинно '+x.n);const L=x.al.split(';');if(L.some(a=>!a.trim()||a!==a.trim()))bad.push('пусто '+x.n);if(new Set(L.map(fnorm)).size!==L.length)bad.push('повтор '+x.n);
   L.forEach(a=>{const o=N.get(fnorm(a));if(o&&o!==x.n)bad.push(x.n+' зовётся как '+o)})});return{c,bad,p:foodFind('печень').slice(0,2).map(x=>x.n),q:foodFind('печенье').map(x=>x.n).filter(n=>/^Печень /.test(n)),dup:FOOD_DB.length-N.size}});
 ok(r.c>180&&!r.bad.length&&!r.dup,J(r));ok(r.p.every(n=>/^Печень /.test(n))&&!r.q.length,'печень: '+J(r))});

await test('6.32: своё и избранное выше общего, но точное совпадение не уступает',async pg=>{
 const r=await ev(pg,()=>{S.food={};const f=foodState();f.ref=[{id:'a',n:'Творог домашний',k:180,p:16,f:12,c:2,g:200,kind:'p',ts:1}];f.star=[{id:'s',t:'p',n:'Гречка с курицей',k:140,p:10,f:3.5,c:17,g:300}];save();const o={t:foodFind('творог дом')[0],g:foodFind('гречка').slice(0,2).map(x=>x.n),v:foodFind('гречка вареная')[0].n,n:foodFind('творог').filter(x=>x.n==='Творог домашний').length};return o});
 ok(r.t.n==='Творог домашний'&&r.t.my===1&&r.n===1,J(r));ok(r.g[0]==='Гречка с курицей'&&r.v==='Гречка варёная',J(r))});

await test('6.32: окна «Что съел», «Справочник» и рецепт ищут одинаково, похожее подписано, вес сырого и готового назван',async pg=>{
 await ev(pg,()=>{S.food={};FD=today();show('eat');foodEdit(-1)});const f=await pg.waitForSelector('#rcpQ');
 await pg.fill('#rcpQ','картошка жареная');ok(await pg.locator('#rcpL [data-rcp]').first().getAttribute('data-rcp')==='Картофель жареный'&&!await pg.locator('#rcpL .ffsoft').count(),'что съел');
 await pg.fill('#rcpQ','омлет с сыром');ok((await pg.innerText('#rcpL')).startsWith('Точного нет, вот похожее'),'нет подписи: '+await pg.innerText('#rcpL'));
 await pg.fill('#rcpQ','щщщщ');ok((await pg.innerText('#rcpL')).includes('такого нет'),'пусто');
 await pg.fill('#rcpQ','минтай');ok((await pg.innerText('#rcpL [data-rcp="Минтай"]')).includes('на 100 г сырого'),'сырое: '+await pg.innerText('#rcpL'));await pg.click('#rcpL [data-rcp="Минтай"]');ok((await pg.innerText('#recOpen')).includes('на 100 г сырого'),'в записи: '+await pg.innerText('#recOpen'));
 await ev(pg,()=>{closeSheet();openRef()});await pg.fill('#frQ','огурцы');ok(await pg.locator('#frList [data-rf]').first().getAttribute('data-rf')==='Огурец','справочник');await pg.fill('#frQ','омлет с сыром');ok(await pg.locator('#frList .ffsoft').count()===1,'справочник, похожее');
 await pg.fill('#frQ','говядина постная');ok((await pg.innerText('#frList')).includes('на 100 г готового'),'готовое');
 await pg.fill('#frQ','');ok(await pg.locator('#frList .frg').count()===3,'без запроса должны быть разделы');
 await ev(pg,()=>{closeFull('fref');fxRecipe(null)});await pg.fill('#rbQ','морковка');ok(await pg.locator('#rbR [data-rba]').first().getAttribute('data-rba')==='Морковь','рецепт: '+await pg.innerText('#rbR'))});

await test('6.32: убранные повторы: старые записи находят позицию, скачанная раньше копия справочника их не возвращает и не стирает названия',async pg=>{
 const r=await ev(pg,()=>{const o={};o.a=(refGet('Зелёный чай')||{}).n;o.b=(refGet('чебуреки с мясом')||{}).n;const n=FOOD_DB.length;
  catApply('food',[{id:'f_zelenyy_chay',n:'Зелёный чай',k:1,p:0,f:0,c:.2,g:250},{id:'f_'+catSlug('Гречка варёная'),n:'Гречка варёная',k:110,p:4,f:1,c:21,g:200},{id:'f_novoe',n:'Новинка с сервера',k:90,p:1,f:1,c:1,g:100,al:'диковина;чудо-каша'}]);
  o.n=FOOD_DB.length-n;o.g=foodFind('греча')[0].n;o.al=FOOD_DB.find(x=>x.n==='Гречка варёная').al;o.w=foodFind('диковина')[0].n;S.food={};foodDay(today()).items=[{id:'q',n:'Зелёный чай',kcal:2,g:250,t:'10:00'}];o.sg=nutOf(foodDay(today()).items[0]).un;return o});
 ok(r.a==='Чай зелёный'&&r.b==='Чебурек',J(r));ok(r.n===1&&r.g==='Гречка варёная'&&r.al.includes('каша'),J(r));ok(r.w==='Новинка с сервера'&&!r.sg,J(r))});

await test('6.32: упражнения: точное выше, зал и английские слова, мышца важнее похожего слова, фильтры работают вместе с поиском',async pg=>{
 const r=await ev(pg,()=>{const F=(q,o)=>libFilter(allEx(),Object.assign({q,t:[],eq:[],m:[]},o)).map(e=>e.n),W={};['приседания','хаммер','хип траст','жим лежа','мертвая тяга','bench press','пек дек','бицепс','подтягивания','скручевания','становая'].forEach(q=>W[q]=F(q)[0]);
  return{W,all:F('').length===allEx().length,stop:F('упражнения для').length===allEx().length,no:F('щщщщ').length,bi:F('бицепс').slice(0,5),ham:libFilter(allEx(),{q:'бицепс бедра',t:[],eq:[],m:[]}).slice(0,4).map(e=>e.m[0]),eq:libFilter(allEx(),{q:'жим',t:[],eq:['db'],m:[]}).every(e=>e.eq.includes('db')),uniq:new Set(F('спина')).size===F('спина').length}});
 const E={'приседания':/^Присед/,'хаммер':/тренажёре|Рычажная/,'хип траст':/^Ягодичный мост со штангой$/,'жим лежа':/^Жим штанги лёжа$/,'мертвая тяга':/^Румынская тяга/,'bench press':/^Жим штанги лёжа$/,'пек дек':/^Бабочка$/,'бицепс':/^Бицепс/,'подтягивания':/^Подтягивания$/,'скручевания':/^Скручивания$/,'становая':/^Становая тяга$/};
 for(const q in E)ok(E[q].test(r.W[q]||''),`«${q}»: ${r.W[q]}`);ok(r.all&&r.stop&&!r.no&&r.eq&&r.uniq,J(r));ok(!r.bi.some(n=>/тяга/i.test(n)),'бицепс: '+r.bi);ok(r.ham.every(m=>m==='hams'),'бицепс бедра: '+r.ham)});

await test('6.32: второе имя упражнения не меняет счёт сторон и видно в карточке, слова для поиска не видны',async pg=>{
 const r=await ev(pg,()=>{const bad=allEx().filter(e=>EX_AKA[e.id]&&perSide(e)!==perSide(Object.assign({},e,{aka:''}))).map(e=>e.n);return{bad,long:Object.keys(EX_AKA).filter(k=>EX_AKA[k][0].length>120||EX_AKA[k][1].length>200),lost:Object.keys(EX_AKA).filter(k=>!allEx().some(e=>e.id===k))}});
 ok(!r.bad.length&&!r.long.length&&!r.lost.length,J(r));
 await ev(pg,()=>{const e=allEx().find(x=>x.n==='Жим ногами');openEx(e.id)});await pg.waitForTimeout(200);const t=await ev(pg,()=>document.body.innerText);ok(/Также называют: .*leg press/i.test(t)&&!/Также называют: .*жим ногами лёжа/i.test(t),'карточка')});

await test('6.32: база продуктов не противоречит себе: калории сходятся с БЖУ, сахара не больше углеводов, у каждой позиции клетчатка, сахар и соль',async pg=>{
 const r=await ev(pg,()=>{const bad=[],alc=/^(Пиво|Вино|Водка|Крепкий алкоголь|Квас|Лимон$)/;FOOD_DB.forEach(x=>{const u=NUT_BASE.get(fnorm(x.n)),e=4*x.p+9*x.f+4*x.c+2*(u?u.fb:0);if(!u){bad.push('нет клетчатки: '+x.n);return}
   if(!alc.test(x.n)&&Math.abs(e-x.k)>Math.max(9,x.k*.1))bad.push(`${x.n}: ${x.k} и ${Math.round(e)}`);if(u.sg>x.c+.5)bad.push('сахар: '+x.n);if(x.p+x.f+x.c+u.fb+u.sl>101)bad.push('больше 100 г: '+x.n);if(!(x.g>0&&x.g<=600))bad.push('порция: '+x.n)});return{n:FOOD_DB.length,bad}});
 ok(!r.bad.length,J(r))});

await test('6.32: новые продукты: сырое, выпечка, фастфуд, спиртное и напитки относятся куда надо',async pg=>{
 const r=await ev(pg,()=>{const k=n=>(refGet(n)||{}).kind;return{n:FOOD_DB.length,w:['спагетти сухие','чизбургер','нутелла','сулугуни','коньяк','тан','стевия','лазанья','несквик','тушенка','шарлотка','эчпочмак'].map(q=>{const f=foodFind(q);return(f.soft?'~':'')+(f[0]||{}).n}),
  kind:['Тан','Кисель','Йогурт питьевой','Молоко овсяное','Крепкий алкоголь 40% (коньяк, виски)','Лазанья','Чизбургер','Шоколадно-ореховая паста'].map(k),alc:hbAuto('Крепкий алкоголь 40% (коньяк, виски)').join(),beer:hbAuto('Пиво безалкогольное').join(),fast:hbAuto('Чизбургер').join(),sw:hbAuto('Чизкейк').join()+hbAuto('Протеиновое печенье').join(),ml:['Крепкий алкоголь 40% (коньяк, виски)','Пиво безалкогольное','Пиво','Тан'].map(n=>foodDrinkMl({items:[{n,g:100}]})).join()}});
 ok(r.n>500,'позиций: '+r.n);ok(J(r.w)===J(['Макароны сухие','Чизбургер','Шоколадно-ореховая паста','Сыр сулугуни','Крепкий алкоголь 40% (коньяк, виски)','Тан','Подсластитель без калорий','Лазанья','Хлопья шоколадные','Тушёнка говяжья','Шарлотка с яблоками','Эчпочмак']),J(r.w));
 ok(r.kind.join('')==='nnnnnddp',J(r.kind));ok(r.alc==='alc'&&r.beer===''&&r.fast==='fast'&&r.sw==='sweet'&&r.ml==='0,100,0,100',J(r))});

await test('6.32: сколько съел или поднял — не помеха поиску, пишут на слух — тоже',async pg=>{
 const W={'гречка 200г':'Гречка варёная','2 яйца':'Яйцо куриное','куриная грудка 200 гр':'Курица грудка варёная','сникерс 1 шт':'Шоколадный батончик','доширак 1 пачка':'Лапша быстрого приготовления','пепси 0.33':'Кола','кефир стакан':'Кефир 1%','чай 2 сахара':'Чай с сахаром','творог 5%':'Творог 5%','кофе 3 в 1':'Кофе 3 в 1','кока кола зеро':'Кола без сахара','растворимый кофе':'Кофе чёрный'};
 const r=await top(pg,Object.keys(W));Object.keys(W).forEach((q,i)=>ok(r[i][1]===W[q]&&!r[i][0],`«${q}»: ${J(r[i])}, ждали ${W[q]}`));
 const E={'малако':/^Молоко/,'борш':/^Борщ$/,'агурец':/^Огур/,'снеккерс':/батончик/,'плоф':/^Плов/};const e=await top(pg,Object.keys(E));Object.keys(E).forEach((q,i)=>ok(E[q].test(e[i][1])&&e[i][2]===2,`«${q}»: ${J(e[i])}`));
 const v=await ev(pg,()=>({v:foodFind('варенье').map(x=>x.n).filter(n=>/вар[её]н[ыа]/i.test(n)),x:(()=>{const F=q=>(libFilter(allEx(),{q,t:[],eq:[],m:[]})[0]||{}).n;return['жим лежа 80 кг','планка 1 мин','присед 100кг','жим лежа 3х10','подтягивание','разгибания ног','бокс','ноги','задняя поверхность бедра'].map(F)})()}));
 ok(!v.v.length,'варенье: '+v.v);ok(v.x[0]==='Жим штанги лёжа'&&v.x[1]==='Планка'&&/^Присед/.test(v.x[2])&&v.x[3]==='Жим штанги лёжа'&&v.x[4]==='Подтягивания'&&/^Разгибание ног/.test(v.x[5])&&/ящик/.test(v.x[6])&&/^Присед/.test(v.x[7])&&v.x[8],J(v.x))});

await test('6.32: замороженное не сладкое, вода в списке сходится с суммой, сырое не предлагается съесть, покупки ищут по-новому',async pg=>{
 const r=await ev(pg,()=>{const h=n=>hbAuto(n).join();return{a:h('Овощная смесь замороженная'),b:h('Мороженое пломбир'),c:h('Снеки в тесте замороженные (чебупели)'),d:['Макароны сухие','Картофельное пюре сухое','Макароны с сыром','Рассольник','Эскимо в глазури','Салат листовой'].map(n=>refGet(n).kind).join('')}});
 ok(r.a===''&&r.b==='sweet'&&r.c==='fast'&&r.d==='ppddpp',J(r));
 const w=await ev(pg,()=>{S.food={};FD=today();const x=foodDay(today());x.items=[{id:'a',n:'Пиво безалкогольное',g:500,kcal:125,t:'19:00'},{id:'b',n:'Крепкий алкоголь 40% (коньяк, виски)',g:50,kcal:118,t:'20:00'}];const h=wlCard(x);return{s:foodSum(today()).water,z:h.includes('безалкогольное'),k:h.includes('Крепкий')}});ok(w.s===500&&w.z&&!w.k,J(w));
 await ev(pg,()=>{closeSheet();fxShop()});await pg.fill('#shQ','яйца');ok((await pg.innerText('#shSug')).includes('Яйцо куриное'),'покупки: '+await pg.innerText('#shSug'));await pg.fill('#shQ','огурцы');ok(await pg.locator('#shSug [data-shs]').first().getAttribute('data-shs')==='Огурец','покупки, огурцы: '+await pg.innerText('#shSug'))});

await test('6.32: своя изменённая позиция находится по маркам, убранные названия складываются в «Часто ем» и держат звезду',async pg=>{
 const r=await ev(pg,()=>{S.food={};const f=foodState(),o={};f.ref=[{id:'e',n:'Энергетик',k:47,p:0,f:0,c:11,g:250,kind:'n',ts:1,al:'red bull редбулл burn monster'},{id:'g',n:'Гречка варёная',k:105,p:4,f:1,c:20,g:200,kind:'p',ts:1}];o.m=['монстр','burn','греча'].map(q=>{const x=foodFind(q)[0]||{};return x.n+x.k});
  const d=foodDay(today());d.items=['Чебуреки с мясом','Чебуреки с мясом','Чебурек','Чебурек'].map((n,i)=>({id:'q'+i,n,kcal:280,g:100,t:'1'+i+':00'}));f.star=[{id:'s',t:'p',n:'Чебуреки с мясом',k:280,p:9,f:16,c:26,g:150}];const L=refFreq().filter(x=>/Чебур/.test(x.n));o.f=L.map(x=>x.n+x.cnt);o.st=refStarred('Чебурек')&&refStarred('Чебуреки с мясом');refStarTg('Чебурек');o.off=!refStarred('Чебурек')&&!f.star.length;return o});
 ok(J(r.m)===J(['Энергетик47','Энергетик47','Гречка варёная105']),J(r));ok(J(r.f)===J(['Чебурек4'])&&r.st&&r.off,J(r))});

await test('6.32: копия справочника от прошлой версии только добавляет, исправленные числа не затирает; свежая — обновляет',async pg=>{
 const r=await ev(pg,()=>{const o={v:CAT_APP===APP_VER},id=n=>'f_'+catSlug(n),it=[{id:id('Черешня'),n:'Черешня',k:52,p:1.1,f:.4,c:10.6,g:150,fb:2.1,sg:12.8,sl:0},{id:'f_tolko_na_servere',n:'Только на сервере',k:77,p:1,f:1,c:16,g:100,fb:1,sg:2,sl:.5}],k=()=>refGet('Черешня').k;const was=k();
  catUse('food',{items:it});o.old=k()===was;o.add=(refGet('Только на сервере')||{}).k;o.nut=nutRef('Только на сервере');const e=allEx().find(x=>x.n==='Жим ногами'),a=e.aka;catUse('ex',{items:[{id:e.id,n:'Старое имя',t:e.t,eq:e.eq,m:e.m,m2:[],lv:1,tips:[],bad:[]}],av:'6.31'});o.ex=e.n==='Жим ногами'&&e.aka===a;
  catUse('food',{items:it,av:CAT_APP});o.now=k();return o});
 ok(r.v&&r.old&&r.add===77&&r.nut&&r.nut.sl===.5&&r.ex&&r.now===52,J(r))});

await test('6.32: набор по буквам: нужное не пропадает посередине слова, одна буква и цифра в конце понятны, избранное находится по маркам',async pg=>{
 const r=await ev(pg,()=>{const bad=[];let steps=0;/* каждая третья позиция, все начала названия */FOOD_DB.forEach((x,k)=>{if(k%3)return;for(let i=2;i<=x.n.length;i++){const q=x.n.slice(0,i);if(/[ (,]$|(^|\s)(п|по|с|со|в|на|из|и|под|для|к|от|за|до)$/i.test(q))continue;steps++;const R=ffFind(q,FOOD_DB);if(!R.includes(x)||R.soft)bad.push(q+' → '+(R[0]||{}).n+(R.soft?' ~':''))}});
  const F=q=>(foodFind(q)[0]||{}).n,o={steps,bad:bad.slice(0,20),nb:bad.length,a:['молоко 3','хлеб р','суп ч','печень к','кураг','сырни','трес','со','5%','syr','kuritsa','yaytso'].map(F)};
  const f=foodState();f.star=['Шоколадный батончик','Кола','Чипсы'].map((n,i)=>{const x=refGet(n);return{id:'s'+i,t:'p',n,k:x.k,p:x.p,f:x.f,c:x.c,g:x.g}});o.b=['сникерс','пепси','лейс'].map(F);FR.q='сникерс';FR.tab='star';o.c=refQuickRows().includes('Шоколадный батончик');FR.q='';FR.tab='all';
  const t=performance.now();for(let i=0;i<20;i++)foodFind('куриная грудка запеченая с овощами на гриле'+i);o.ms=(performance.now()-t)/20;return o});
 ok(r.steps>1500&&!r.nb,'набор: '+J([r.steps,r.nb,r.bad]));ok(J(r.a)===J(['Молоко 3,2%','Хлеб ржаной','Суп чечевичный','Печень говяжья тушёная','Курага','Сырники','Треска','Сосиски','Творог 5%','Сыр твёрдый','Курица грудка варёная','Яйцо куриное']),J(r.a));ok(J(r.b)===J(['Шоколадный батончик','Кола','Чипсы'])&&r.c,'избранное: '+J([r.b,r.c]));ok(r.ms<80,'медленно: '+r.ms)});
};
