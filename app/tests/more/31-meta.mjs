/* 6.29: сами тесты (e2e.mjs), сверка сервера с приложением и прогоны «как у человека»: чистый телефон, ни одного служебного флага, поддельные часы, пояс восточнее UTC.
   real() и флаги описаны в e2e.mjs. Проглоченные ошибки на страницах real() проверяет test() */
import {spawnSync} from 'child_process';import os from 'os';import {fileURLToPath} from 'url';
export default async({test,ok,ev,real,fs,path,ROOT})=>{
const J=JSON.stringify,E2E=fileURLToPath(new URL('../e2e.mjs',import.meta.url));

/* ---------- сервер и приложение считают одинаково ---------- */
await test('6.29: восстановление мышц: ИИ видит те же проценты, что и человек, на двухстах разных историях',async pg=>{
 const {recoveryPct}=await import('../../../server/src/recov.js');
 const D=await ev(pg,()=>{let x=20261224;const rnd=()=>(x=(x*1103515245+12345)%2147483648)/2147483648,pick=a=>a[Math.floor(rnd()*a.length)],now=new Date(2026,11,23,18,0).getTime(),old=[S.hist,S.recOv,S.custom,S.gone];
  S.custom=[{id:'u1',n:'Моё',m:['chest'],m2:['tri'],eq:[],t:'strength',p:'press'},{id:'u2',n:'Быстрая ходьба',k:'cardio',m:['quads'],m2:['calves'],eq:[]}];S.gone={u9:{id:'u9',n:'Удалённое',m:['lats'],m2:['biceps'],eq:[],gone:1}};
  const all=allEx(),cardio=all.filter(e=>kindOf(e)==='cardio').map(e=>e.id),ids=all.filter(e=>kindOf(e)!=='cardio').map(e=>e.id).concat('u1','u9'),out=[],R=[];
  for(let n=0;n<200;n++){S.recOv={};if(rnd()<.2)S.recOv[pick(Object.keys(MUS))]=now-rnd()*72*36e5;S.hist=[];
   for(let k=0;k<1+rnd()*4;k++){const t=now-(rnd()*135-3)*36e5/* бывают и старше пяти суток, и «из будущего» */;const h={date:ds(new Date(t)),title:'Т',ex:[]};if(rnd()<.8)h.ts=Math.round(t);
    for(let i=0;i<1+rnd()*6;i++){const c=rnd()<.2,e={id:c?pick(cardio.concat('u2')):rnd()<.05?'нет такого':pick(ids),sets:[]};if(rnd()<.4)e.rate=1+Math.floor(rnd()*10);
     for(let j=0;j<(c?1+rnd()*2:1+rnd()*6);j++){const s={reps:c?Math.round(rnd()*70):10,w:20};if(rnd()<.5)s.rpe=1+Math.floor(rnd()*10);e.sets.push(s)}h.ex.push(e)}S.hist.push(h)}
   out.push(JSON.parse(J2({hist:S.hist,recOv:S.recOv})));R.push(recAt(now))}
  const ex={};for(const o of out)for(const h of o.hist)for(const e of h.ex)ex[e.id]=EX(e.id);[S.hist,S.recOv,S.custom,S.gone]=old;return{now,out,R,ex,MUS};function J2(o){return JSON.stringify(o)}});
 let low=0;D.out.forEach((s,i)=>{const r=recoveryPct(s,{MUS:D.MUS,ex:id=>D.ex[id],at:h=>new Date(h.date+'T19:00').getTime(),now:D.now});ok(J(r)===J(D.R[i]),'история '+i+': на сервере '+J(r)+', в приложении '+J(D.R[i])+' · '+J(s).slice(0,400));if(Math.min(...Object.values(r))<60)low++});
 ok(low>60&&low<200,'истории слишком однообразны: усталых '+low)});

/* ---------- как у человека ---------- */
/* JS, которого нет в WebView 95 (телефоны без обновлений, Nox): убираем, чтобы прогон упал там же, где у человека */
const OLD=()=>{const del=(o,...k)=>k.forEach(x=>{try{delete o[x]}catch(e){}});
 del(Array.prototype,'findLast','findLastIndex','toSorted','toReversed','toSpliced','with');del(Object,'groupBy');del(Map,'groupBy');del(Array,'fromAsync');del(Promise,'withResolvers','try');del(String.prototype,'isWellFormed','toWellFormed');
 del(Set.prototype,'union','intersection','difference','symmetricDifference','isSubsetOf','isSupersetOf','isDisjointFrom');del(window,'structuredClone','scheduler','Iterator','Highlight');del(AbortSignal,'timeout','any');del(URL,'canParse','parse');del(Response,'json');
 del(Element.prototype,'checkVisibility');del(HTMLElement.prototype,'showPopover','hidePopover','togglePopover','popover');del(Document.prototype,'startViewTransition');del(HTMLInputElement.prototype,'showPicker');del(HTMLSelectElement.prototype,'showPicker');
 const s=CSS.supports.bind(CSS);CSS.supports=(a,b)=>/color-mix|:has|dvh/.test(a+' '+(b||''))?false:b===undefined?s(a):s(a,b)};
const WED='2026-12-23T12:00:00+05:00';
const go=async(pg,v)=>{await pg.click(`nav [data-v=${v}]`);ok(await pg.isVisible('#v-'+v),'не открылась вкладка '+v)};

await test('6.29: чистый телефон со старым WebView: из мастера можно выйти, все вкладки, разделы и настройки открываются без ошибок',async()=>{
 const pg=await real({at:WED,init:OLD});ok(await ev(pg,()=>!('T_NOASK' in window)&&!window.PT_ALL&&!window.STG_ALL&&S.settings.quickSet===true&&today()==='2026-12-23'&&new Date().getHours()===12&&!S.hist.length),'это не чистая страница человека');
 ok(await pg.isVisible('#onb.on'),'мастер не открылся');await pg.click('#onb >> text=Закрыть');await pg.click('#askY');ok(!(await pg.isVisible('#onb')),'мастер не закрылся');
 for(const v of ['eat','hl','me','home','sum'])await go(pg,v);
 for(const[v,bar]of[['hl','#hlTabs'],['sum','#smTabs']]){await go(pg,v);const n=await pg.locator(bar+' button').count();ok(n>=3,'нет вкладок в '+v);for(let i=0;i<n;i++){await pg.click(`${bar} button >> nth=${i}`);const t=(await pg.innerText('#v-'+v)).trim();ok(t.length>80&&!/undefined|NaN|\[object/.test(t),v+', вкладка '+i+': '+t.slice(0,200))}}
 await go(pg,'home');for(const v of ['cx','lib','home'])await pg.click(`.trTabs:visible [data-v=${v}]`);
 /* настройки: раздел раскрыт один, «назад» возвращает к списку */
 await go(pg,'me');await pg.click('#meSet');const S='#stg .wrap>details.fold',n=await pg.locator(S).count();ok(n>=6&&await pg.locator(S+'[open]').count()===0,'разделов настроек '+n);
 let seen=0;for(let i=0;i<n;i++){const d=pg.locator(S).nth(i);if(!await d.isVisible())continue;await d.locator('summary').first().click();ok(await pg.locator(S+'[open]').count()===1,'открыт не один раздел');const t=await d.innerText();ok(!/undefined|NaN|\[object/.test(t),'раздел '+i+': '+t.slice(0,200));seen++;await pg.click('#stBack')}
 ok(seen>=6&&await pg.isVisible('#stg.on'),'проверено разделов '+seen)});

await test('6.29: тренировка без служебных флагов: подход одним нажатием, повторный старт и окончание спрашивают, запись верная',async()=>{
 const pg=await real({at:WED,demo:true});await ev(pg,()=>{S.settings.rate=false;S.settings.camIn=false;S.settings.warm=S.settings.cool=false;S.hist=[];save();startItems('Сила',[{ex:'curl',sets:2,reps:12,w:10,rest:30},{ex:'squat',sets:1,reps:10,w:20,rest:30}],null)});
 await pg.click('#wo .set[data-i="0"][data-j="0"]');ok(await ev(pg,()=>S.active.ex[0].sets[0].done)&&!(await pg.locator('#seOk').count()),'подход не отметился одним нажатием');
 await pg.clock.fastForward(20*60e3);await ev(pg,()=>stopRest());await pg.click('#woFinish');ok(/Сделано 1 из 3 подходов/.test(await pg.innerText('#sheetIn')),'нет вопроса: '+await pg.innerText('#sheetIn'));await pg.click('#askN');ok(await ev(pg,()=>!!S.active&&!S.hist.length),'«Продолжить» закончило тренировку');
 await pg.click('#woFinish');await pg.click('#askY');await pg.waitForFunction(()=>!S.active&&S.hist.length===1);const h=await ev(pg,()=>S.hist[0]);ok(h.date==='2026-12-23'&&h.ex[0].sets.length===1&&h.ex[0].sets[0].reps===12,'запись: '+J(h));
 /* та же тренировка второй раз за день: спрашиваем */await ev(pg,()=>{document.querySelectorAll('.full.on').forEach(e=>e.classList.remove('on'));closeSheet();S.hist[0].cx=S.cx[0].id;save();startCx(S.cx[0].id)});await pg.waitForSelector('#askN');ok(/сегодня уже сделан/.test(await pg.innerText('#sheetIn')),await pg.innerText('#sheetIn'));await pg.click('#askN');ok(await ev(pg,()=>!S.active),'началась без согласия')});

await test('6.29: подход с камерой: камера есть — подход идёт с ней, камеры нет — продолжается без неё с сообщением',async()=>{
 const start=async pg=>{await ev(pg,()=>{S.settings.rate=false;S.settings.camIn=true;S.settings.warm=S.settings.cool=false;save();startItems('Сила',[{ex:'curl',sets:2,reps:12,w:10,rest:30}],null)});await pg.click('#woGo')};
 const no=await real({demo:true});await start(no);await no.waitForFunction(()=>/Камера недоступна/.test(document.getElementById('toast').textContent));ok(await ev(no,()=>!!SR&&!SR.cam&&SR.t0>0&&S.active.nocam===1)&&!(await no.locator('#srFr').count()),'подход не пошёл без камеры');/* первые 0,45 с подхода приложение не принимает нажатие: защита от двойного касания */await no.waitForTimeout(500);await no.click('#srDone');await no.click('#seOk');ok(await ev(no,()=>S.active.ex[0].sets[0].done),'подход без камеры не записался');
 const pg=await real({demo:true,cam:true});/* видео страница техники в разметку не кладёт, о кадрах говорит её сообщение cam:true */await ev(pg,()=>addEventListener('message',e=>{if(e.data&&e.data.src==='podhod-chk'&&e.data.cam)window.__cam=1}));await start(pg);await pg.waitForFunction(()=>window.__cam,null,{timeout:45000,polling:200});ok(await ev(pg,()=>SR.cam&&!S.active.nocam),'камера есть, а подход идёт без неё')});

/* ---------- часы и календарь ---------- */
await test('6.29: приложение открыто через полночь: еда, вода и «Сегодня» переходят на новый день, вчерашнее на месте',async()=>{
 const pg=await real({demo:true,at:'2026-12-23T23:58:00+05:00'});await ev(pg,()=>{S.food={days:{}};foodState();save()});await go(pg,'eat');const add=()=>ev(pg,()=>{foodDay(FD).water+=250;foodDay(FD).items.push({id:uid(),n:'Кефир',g:200,kcal:100,t:nowT()});save();function nowT(){return new Date().toTimeString().slice(0,5)}});
 await add();await pg.clock.fastForward(3*60e3);await pg.waitForFunction(()=>FD==='2026-12-24');await add();
 const r=await ev(pg,()=>({t:today(),y:dAgo(1),d:Object.keys(S.food.days).filter(k=>S.food.days[k].items.length).sort().map(k=>k+':'+S.food.days[k].items.map(i=>i.t)+':'+S.food.days[k].water),w:foodSum().water,sel:selDay===dow()}));
 ok(r.t==='2026-12-24'&&r.y==='2026-12-23'&&r.sel&&J(r.d)==='["2026-12-23:23:58:250","2026-12-24:00:01:250"]',J(r))});

await test('6.29: Новый год: неделя с 28 декабря по 3 января одна, серия и «вчера» не рвутся',async()=>{
 const pg=await real({demo:true,at:'2026-12-31T23:30:00+05:00'});await ev(pg,()=>{S.profile.freq=2;S.settings.care={};const h=d=>({id:'h'+d,date:d,ts:Date.parse(d+'T18:00:00+05:00'),title:'Сила',dur:2400,ex:[{id:'squat',kind:'reps',target:10,sets:[{reps:10,w:20}]}]});S.hist=['2026-12-15','2026-12-17','2026-12-22','2026-12-24','2026-12-29'].map(h);save();render()});
 const st=()=>ev(pg,()=>({t:today(),y:dAgo(1),w:weekStart(today()),wd:weekDates().join().slice(0,10)+'…'+weekDates()[6],s:streaks()}));let r=await st();ok(r.w==='2026-12-28'&&r.wd==='2026-12-28…2027-01-03'&&r.s.cur===2&&r.s.thisWeek===1,'31 декабря: '+J(r));
 await pg.clock.fastForward(45*60e3);await ev(pg,()=>{S.hist.push(Object.assign({},S.hist[0],{id:'hn',date:today(),ts:Date.now()}));save();render()});r=await st();ok(r.t==='2027-01-01'&&r.y==='2026-12-31'&&r.w==='2026-12-28'&&r.s.thisWeek===2&&r.s.cur===3,'1 января: '+J(r));
 for(const v of ['sum','hl','eat','home']){await go(pg,v);const t=await pg.innerText('#v-'+v);ok(!/undefined|NaN|Invalid/.test(t),v+': '+t.slice(0,200))}});

await test('6.29: в ночь после перевода часов «вчера» — это вчера, и дни не повторяются',async()=>{
 for(const[tz,at,want]of[['America/New_York','2026-03-09T00:30:00-04:00','2026-03-08'],['Europe/Berlin','2026-03-30T00:20:00+02:00','2026-03-29'],['Europe/Berlin','2026-10-25T23:30:00+01:00','2026-10-24']]){
  const pg=await real({demo:true,tz,at});const r=await ev(pg,()=>({y:dAgo(1),L:[...Array(10)].map((_,i)=>dAgo(i)),t:today()}));ok(r.y===want&&r.L[0]===r.t&&new Set(r.L).size===10,tz+': '+J(r))}});
/* ---------- старый WebView ---------- */
await test('6.29: в исходниках нет того, чего не понимает WebView 95, без запасного варианта',async()=>{
 /* [что, с какой версии Chromium, признак, пример]. Пример проверяет сам признак. Нужна новая возможность — сделай запасной путь и допиши её в MAY с объяснением */
 const CSS=[[':has()',105,/:has\((?!['"`])/,'a:not(:has(b)){}'],['dvh и подобные',108,/\d(?:[dsl]v[hwib]|[dsl]vmin|[dsl]vmax|cq[whib])\b/,'a{height:100dvh}'],['color-mix()',111,/color-mix\(/,'color-mix(in srgb,red,blue)'],['oklch, lab, light-dark, rgb(from',111,/(?<![\w-])(?:(?:oklch|oklab|lch|lab|hwb)\(\s*[\d.]|light-dark\()|(?:rgb|hsl)a?\(from /,'color:oklch(1 0 0)'],
  ['свойства rotate, translate, scale',104,/[{;"'`\s](?:rotate|translate)\s*:\s*-?[\d.]+(?:deg|turn|rad|px|%|r?em|v[wh])|\{to\{scale:|[;{]scale:\s*[\d.]+\s*[;}]/,'to{rotate:360deg}'],['@container, @layer, @scope, @starting-style',99,/@(?:container|layer|scope|starting-style|position-try|view-transition)\b|container-(?:type|name)\s*:/,'@layer a{}'],['вложенные правила CSS',112,/[{;]\s*&[\s:.#[>]/,'a{color:red;&:hover{}}'],
  ['сравнение в @media',104,/@media[^{]*\([^)]*[<>]/,'@media (width >= 400px){}'],['text-wrap, field-sizing, interpolate-size',114,/(?:text-wrap|text-box|field-sizing|interpolate-size)\s*:/,'text-wrap:balance'],['анимация по прокрутке и якоря',115,/(?:animation|view|scroll)-timeline|anchor-name|position-anchor/,'animation-timeline:view()'],['subgrid',117,/:\s*subgrid/,'grid-template-rows:subgrid'],
  ['mask без -webkit-',120,/(?<!-webkit-mask(?:-image)?:[^;]{0,200};\s*)(?<![\w-])mask(?:-image)?\s*:\s*(?:url|linear|radial)/,'a{mask:url(x)}'],['новые псевдоклассы',101,/:(?:user-(?:in)?valid|popover-open|modal|autofill|dir\()|::details-content|:nth-(?:last-)?child\([^)]*\sof\s/,'a:user-valid{}'],['linear() в анимации',113,/(?<![\w-])linear\(/,'transition:all 1s linear(0,1)'],['атрибуты inert и popover',102,/<[^<>]*\s(?:inert|popover)(?=[\s=>])|\.inert\s*=|setAttribute\(['"](?:inert|popover)/,'<div inert>']];
 const JS=[['structuredClone',98,/\bstructuredClone\(/,'structuredClone(a)'],['findLast, toSorted, toReversed, toSpliced, with',97,/\.(?:findLast(?:Index)?|toSorted|toReversed|toSpliced|with)\(/,'a.findLast(x)'],['groupBy, fromAsync, withResolvers, Promise.try',117,/\b(?:Object|Map)\.groupBy|Array\.fromAsync|Promise\.(?:withResolvers|try)\b/,'Object.groupBy(a,f)'],['AbortSignal.timeout и any, URL.canParse, Response.json',103,/AbortSignal\.(?:timeout|any)|URL\.(?:canParse|parse)\(|\bResponse\.json\(/,'AbortSignal.timeout(5)'],
  ['методы итераторов',122,/\.(?:values|keys|entries)\(\)\.(?:map|filter|take|drop|reduce|toArray|some|every|find|flatMap)\(|\bIterator\.from/,'m.values().map(f)'],['объединение и пересечение Set',122,/\.(?:union|intersection|symmetricDifference|isSubsetOf|isSupersetOf|isDisjointFrom)\(/,'a.union(b)'],['checkVisibility, showPicker, showPopover, moveBefore',99,/\.(?:checkVisibility|showPicker|showPopover|hidePopover|togglePopover|moveBefore|setHTML|getHTML|requestClose)\(/,'e.showPicker()'],['startViewTransition',111,/startViewTransition/,'document.startViewTransition()'],
  ['roundRect и createConicGradient у canvas',99,/(?<!\.roundRect\?\w+)\.(?:roundRect|createConicGradient)\(/,'c.roundRect(0,0,1,1,1)'],['событие scrollend',114,/['"]scrollend['"]|onscrollend/,"on('scrollend')"],['RegExp.escape, base64 и прочее новое',122,/RegExp\.escape|\.(?:toBase64|toHex|isWellFormed|toWellFormed)\(|\.from(?:Base64|Hex)\(|Intl\.DurationFormat|scheduler\.yield|\bimport\([^)]*,\s*\{\s*with/,'RegExp.escape(a)'],['флаг v у регулярных выражений',112,/RegExp\([^)]*,\s*['"][a-z]*v/,"new RegExp('a','gv')"]];
 const MAY={'color-mix()':f=>f!=='index.html'/* в приложении без него считает cmix.js; на странице техники его нет */};
 const bare=t=>t.replace(/(?<![\w"'])\/\*[\s\S]*?\*\//g,' '),src=fs.readdirSync(path.join(ROOT,'app')).filter(f=>/\.(js|html)$/.test(f)).map(f=>'app/'+f).concat('index.html').map(f=>[f,bare(fs.readFileSync(path.join(ROOT,f),'utf8'))]),bad=[];
 ok(src.length>60&&src.some(x=>x[0]==='app/cmix.js'),'исходники не прочитаны');
 /* dvh можно, когда то же свойство у того же элемента выше задано без него: старый WebView берёт прежнюю строку */
 const STY=/<style[\s\S]*?<\/style>/g,NEWU=CSS[1][2],css=(src.find(x=>x[0]==='app/index.html')[1].match(STY)||[]).join('\n'),rules=[...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m=>[m[1].trim(),m[2].split(';').map(d=>[d.split(':')[0].trim(),d])]);
 ok(rules.length>500,'стили не прочитаны');rules.forEach((r,i)=>r[1].forEach(([k,d])=>{if(NEWU.test(d)&&!rules.slice(0,i).some(q=>q[0]===r[0]&&q[1].some(x=>x[0]===k&&!NEWU.test(x[1]))))bad.push('app/index.html: у '+r[0]+' нет запасного '+k+' без '+d.trim())}));
 for(const[n,v,re,ex]of CSS.concat(JS)){ok(re.test(ex),'признак «'+n+'» не ловит свой пример');
  for(const[f,t]of src){if(MAY[n]&&MAY[n](f))continue;for(const m of (re===NEWU?t.replace(STY,' '):t).matchAll(new RegExp(re.source,'g')))bad.push(f+': '+n+' (с версии '+v+'): …'+t.slice(Math.max(0,m.index-40),m.index+50).replace(/\s+/g,' ')+'…')}}
 ok(!bad.length,'не поймёт WebView 95: '+bad.join(' | '))});

/* ---------- права на картинки и библиотеки ---------- */
const run=(f,...a)=>spawnSync(process.execPath,[path.join(ROOT,f),...a],{encoding:'utf8'});
await test('6.29: реестр прав совпадает с картинками в app/img, у каждого шрифта есть лицензия',async()=>{const r=run('app/build/resursy.mjs','--check');ok(r.status===0,(r.stdout+r.stderr).trim().replace(/\n/g,' '));
 const md=fs.readFileSync(path.join(ROOT,'app/build/RESURSY.md'),'utf8');for(const f of fs.readdirSync(path.join(ROOT,'app/img/an')))ok(md.includes('| img/an/'+f+' |'),'в реестре нет '+f)});

await test('6.29: лицензии Capacitor и плагинов попадают в APK и читаются в «О приложении»',async pg=>{
 const d=fs.mkdtempSync(path.join(os.tmpdir(),'nf-lic-'));try{const w=(f,t)=>{fs.mkdirSync(path.dirname(path.join(d,f)),{recursive:true});fs.writeFileSync(path.join(d,f),typeof t==='string'?t:J(t))},pk=(n,o,lic)=>{w('node_modules/'+n+'/package.json',{name:n,version:'1.2.3',...o});if(lic)w('node_modules/'+n+'/LICENSE',lic)};
  w('package.json',{dependencies:{'@capacitor/cli':'1','@x/a':'1',b:'1'}});w('LICENSES.txt','Начало\n');pk('@capacitor/cli',{license:'MIT'});pk('@x/a',{license:'MIT',dependencies:{c:'1'}},'Текст MIT, © Икс');pk('b',{license:'MIT'},'Текст MIT, © Икс');pk('c',{license:'Apache-2.0'},'Текст Apache');
  let r=run('app/build/licenses.mjs',d,path.join(d,'LICENSES.txt'));ok(r.status===0,r.stderr);const t=fs.readFileSync(path.join(d,'LICENSES.txt'),'utf8');ok(t.startsWith('Начало')&&/@x\/a 1\.2\.3 \(MIT\)\nb 1\.2\.3 \(MIT\)\n\nТекст MIT, © Икс/.test(t)&&/c 1\.2\.3 \(Apache-2\.0\)\n\nТекст Apache/.test(t)&&t.split('Текст MIT').length===2&&!t.includes('cli'),t);
  pk('b',{});fs.rmSync(path.join(d,'node_modules/b/LICENSE'));r=run('app/build/licenses.mjs',d,path.join(d,'LICENSES.txt'));ok(r.status===1&&/b: лицензия не указана/.test(r.stderr),'пакет без лицензии прошёл: '+r.stderr)}finally{fs.rmSync(d,{recursive:true,force:true})}
 ok(/licenses\.mjs \. www\/LICENSES\.txt/.test(fs.readFileSync(path.join(ROOT,'.github/workflows/apk-podhod.yml'),'utf8')),'сборка APK не собирает лицензии');
 await pg.click('nav [data-v=me]');await ev(pg,()=>meOpen('all'));await pg.click('#helpBox summary:has-text("Лицензии")');await pg.click('#helpBox [data-lic]');await pg.waitForSelector('#licT');const t=await pg.innerText('#licT');ok(/MIT License/.test(t)&&/ML Kit/.test(t)&&/AndroidX/.test(t),'в окне не тот текст: '+t.slice(0,200))});

/* ---------- сам запускатель ---------- */
await test('6.29: запускатель тестов замечает ошибку на второй странице и под catch, переживает падение браузера и останавливается, когда всё сломано',async()=>{
 const d=fs.mkdtempSync(path.join(os.tmpdir(),'nf-probe-')),f=path.join(d,'probe.mjs');
 fs.writeFileSync(f,"export default async({test,ok,ev,fresh,real,part,browser})=>{\n"
  +"await test('проба 1: хороший тест',async pg=>{part('нет видеокарты');ok(Intl.DateTimeFormat().resolvedOptions().timeZone==='Asia/Tashkent'&&await ev(pg,()=>Intl.DateTimeFormat().resolvedOptions().timeZone)==='Asia/Tashkent','пояс')});\n"
  +"await test('проба 2: ошибка на второй странице',async()=>{const p=await fresh();await ev(p,()=>{setTimeout(()=>{throw new Error('вторая страница')},0)});await p.waitForTimeout(100)});\n"
  /* exExtra вызывает openEx внутри try (excard.js): без ловли такой сбой не виден */
  +"await test('проба 3: ошибка под catch',async()=>{const p=await real({demo:true});await ev(p,()=>{window.exExtra=()=>null.x;openEx('squat')});await p.waitForTimeout(100)});\n"
  +"await test('проба 4: браузер закрылся',async()=>{await browser.close();throw new Error('закрыт')});\n"
  +"await test('проба 5: следующий тест идёт',async pg=>{ok(await ev(pg,()=>S.settings.quickSet===true&&!window.PT_ALL&&!window.STG_ALL),'не то, что видит человек')});\n"
  +"await test('проба 6: ещё провал',async()=>{ok(false,'шестой')});await test('проба 7: лишний',async()=>{});await test('проба 8: лишний',async()=>{})};\n");
 try{const env={...process.env,PROBE:f,ONLY:'проба',MAXFAIL:'4'};delete env.SHARD;delete env.VERBOSE;delete env.CATCH;const r=spawnSync(process.execPath,[E2E],{encoding:'utf8',env,cwd:d,timeout:100000}),o=r.stdout+r.stderr,has=(re,m)=>ok(re.test(o),m+': '+o.replace(/\n/g,' | ').slice(0,900));
  ok(r.status===1,'код выхода '+r.status+': '+o.slice(-600));has(/✓ проба 1/,'хороший тест не прошёл');has(/✗ проба 2[^✓✗]*вторая страница/,'ошибка второй страницы не замечена');has(/✗ проба 3[^✓✗]*проглоченные ошибки: TypeError/,'ошибка под catch не замечена');has(/✗ проба 4/,'проба 4');has(/✓ проба 5/,'после падения браузера тесты не идут');has(/✗ проба 6/,'проба 6');ok(!/[✓✗] проба 7/.test(o),'не остановился');
  has(/не запускались ещё 2/,'не сказано, что не запускалось');has(/Проверено не всё \(2\):\s+нет видеокарты/,'пропуск части теста не попал в итог');has(/2 из 6 тестов прошли/,'итог')}finally{fs.rmSync(d,{recursive:true,force:true})}});
};
