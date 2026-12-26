// Автотесты Подхода. Запуск: node app/tests/e2e.mjs  (из корня репозитория, нужен playwright)
// ONLY="часть названия" (несколько через |), SHARD=1/4, VERBOSE=1 (подробности и время), CATCH=1 (ловить и ошибки, проглоченные пустым catch), MAXFAIL=15 (после стольких провалов остановиться)
import {createRequire} from 'module';import {fileURLToPath,pathToFileURL} from 'url';import http from 'http';import fs from 'fs';import path from 'path';
const require=createRequire(import.meta.url);
let pw;try{pw=require('playwright')}catch(e){pw=require(process.env.PW_PATH||'/opt/node-tools/node_modules/playwright')}
/* пояс как у пользователя, восточнее UTC: в CI часы стоят по UTC, и сдвиг даты на день там не виден. Node и страница должны жить в одном поясе */
const TZ='Asia/Tashkent';process.env.TZ=TZ;
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');/* fileURLToPath: путь верный и в Windows */
const MIME={'.html':'text/html','.js':'text/javascript','.json':'application/json','.jpg':'image/jpeg','.png':'image/png','.wasm':'application/wasm','.css':'text/css'};
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);r.end();return}
 r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)});
await new Promise(r=>srv.listen(0,r));const BASE=`http://localhost:${srv.address().port}/app/index.html?demo=1`;
/* сеть закрыта вся, кроме своего сервера: тест не зависит от чужих сайтов и ничего туда не шлёт. */
const NET='--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost';
const launch=async args=>{const b=await pw.chromium.launch({args:[NET,...args]}),nc=b.newContext.bind(b);b.newContext=o=>nc({timezoneId:TZ,...o});return b};
/* браузер упал (не хватило памяти): страдает тест, на котором это случилось, для следующих открываем новый */
let mainB=await launch([]);const browser={newContext:async o=>{if(!mainB.isConnected())mainB=await launch([]);return mainB.newContext(o)},close:()=>mainB.close()};
/* браузер с поддельной камерой, нужен одному-двум тестам: в каждом тесте она не годится, распознавание позы без видеокарты занимает весь процессор. В обычном браузере камеры нет, это путь «камера недоступна» */
let camB=null;const camBrowser=async()=>camB=camB||await launch(['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']);
let fails=0,n=0,left=0;const PART=[],OPEN=[];
function ok(c,m){if(!c)throw new Error(m)}
/* часть теста проверить нельзя (нет WebGL и подобное): пишем это в итог, а не выдаём за полный проход */
const part=m=>{PART.push(m);console.log('   ◐ проверено не всё:',m)};
/* новая страница. Ошибки всех страниц, открытых тестом, проверяет test(), сам он их и закрывает */
async function open(opt,b=browser){const ctx=await b.newContext({viewport:{width:390,height:844},...opt});const pg=await ctx.newPage();pg.setDefaultTimeout(15000);pg.setDefaultNavigationTimeout(30000);pg.errs=[];pg.on('pageerror',e=>pg.errs.push(e.message));/* политика страниц (app/build/csp.mjs) что-то запретила: значит, это не работает и у человека */pg.on('console',m=>{if(/Content Security Policy/.test(m.text()))pg.errs.push(m.text().slice(0,300))});OPEN.push(pg);
 /* после перезагрузки ждём, пока приложение прочитает данные: на медленной машине паузы в 400 мс на это не хватало */const rl=pg.reload.bind(pg);pg.reload=async o=>{const r=await rl(o);await pg.evaluate(()=>typeof storeReady==='object'?Promise.race([storeReady,new Promise(q=>setTimeout(q,5000))]).then(()=>1,()=>1):1).catch(()=>{});return r};if(process.env.CATCH)await catches(pg);
  /* WIDE=0.4: буквы шире, как у шрифтов Linux и части телефонов: ловит вёрстку, которая держится впритык */if(process.env.WIDE)await pg.addInitScript(w=>addEventListener('DOMContentLoaded',()=>document.head.insertAdjacentHTML('beforeend',`<style>body *{letter-spacing:${w}px}</style>`)),process.env.WIDE);return pg}
/* приложение загрузилось: данные прочитаны и прошли отложенные на 50–120 мс шаги запуска. Первый обход миниатюр (thsync.js, через 0,4 с) снимаем: без синхронизации он пустой, а тест, который её тут же включил, получил бы лишний запрос */
const ready=pg=>pg.evaluate(async()=>{await storeReady;if(typeof THS==='object')clearTimeout(THS.t)}).then(()=>pg.waitForTimeout(150));
/* страница обычного теста: демо-данные, вкладки разделов, окно настроек и быстрый подход как у человека (до 6.29 их выключали всем тестам сразу).
   Остались два флага: без вопросов при старте и окончании тренировки и без ответа «камера недоступна» (камеры в тестовом браузере нет). И то и другое проверяют тесты на real() */
async function fresh(){const pg=await open();await pg.goto(BASE);await ready(pg);await pg.evaluate(()=>{window.T_NOASK=true;window.T_KEEPCAM=true;show('home')});return pg}
/* отступить от обычного вида, если тест про сами блоки: tabs — все блоки «Здоровья» и «Сводки» сразу, stg — все разделы настроек на одном экране, set — подход отмечается в окне, а не одним нажатием */
const MODE={tabs:()=>{window.PT_ALL=true},stg:()=>{window.STG_ALL=true},set:()=>{S.settings.quickSet=false}};
async function mode(pg,...k){for(const x of k){if(x==='tabs')await pg.addInitScript(MODE.tabs);await pg.evaluate(MODE[x])}}
/* страница как у человека: ни одного служебного флага. at: сколько сейчас времени (часы идут дальше сами), tz: пояс, demo: с готовыми данными, иначе первый запуск; init: что подставить до загрузки; cam: с камерой */
async function real({at,tz,demo,init,cam}={}){const pg=await open({locale:'ru-RU',...(tz?{timezoneId:tz}:{})},cam?await camBrowser():browser);await catches(pg);if(at)await pg.clock.install({time:new Date(at)});if(init)await pg.addInitScript(init);await pg.goto(demo?BASE:BASE.replace('?demo=1',''));await ready(pg);return pg}
/* ошибки, которые проглотил catch: сбой обёртки виден, даже если функция молча не сработала. Только ошибки в самом коде (нет такой переменной, не функция), обычные отказы сети и разбора сюда не идут */
async function catches(pg){if(pg.caught)return;pg.caught=[];const c=await pg.context().newCDPSession(pg);await c.send('Debugger.enable');await c.send('Debugger.setPauseOnExceptions',{state:'all'});
 c.on('Debugger.paused',e=>{const d=(e.data&&e.data.description)||'',f=/\/app\/([\w.]+\.(?:js|html))[^:\s]*:(\d+)/.exec(d);if(f&&/^(TypeError|ReferenceError|RangeError)\b/.test(d)){const t=d.split('\n')[0]+' ('+f[1]+':'+f[2]+')';if(!pg.caught.includes(t))pg.caught.push(t)}c.send('Debugger.resume').catch(()=>{})})}
/* SHARD=1/4: каждый четвёртый тест, чтобы гонять части параллельно */
let sh=0;const SHARD=(process.env.SHARD||'').split('/').map(Number),ONLY=(process.env.ONLY||'').split('|').filter(Boolean),MAXFAIL=+process.env.MAXFAIL||15;
async function test(name,fn){if(ONLY.length&&!ONLY.some(o=>name.includes(o)))return;if(SHARD[1]&&sh++%SHARD[1]!==SHARD[0]-1)return;
 /* сломано что-то общее: дальше каждый тест только ждал бы своё время */if(fails>=MAXFAIL){left++;return}
 n++;/* RETRY=1 (на GitHub): упавший тест повторяется один раз. Прошёл со второго — в отчёте остаётся предупреждение с причиной, а настоящая ошибка упадёт оба раза */for(let left=+process.env.RETRY||0;;left--){const t0=Date.now();let again=false;try{/* страница открывается внутри try: сбой загрузки проваливает один тест, а не весь прогон */const pg=await fresh();await fn(pg);for(const p of OPEN){ok(!p.errs.length,'ошибки JS: '+p.errs.join(' | '));ok(!(p.caught&&p.caught.length),'проглоченные ошибки: '+(p.caught||[]).join(' | '))}console.log('✓',name+(process.env.VERBOSE?' · '+((Date.now()-t0)/1000).toFixed(1)+' с':''))}
 catch(e){if(left>0){again=true;if(process.env.GITHUB_ACTIONS)console.log('::warning::Нестабильный тест, повторяю: '+(name+' — '+e.message.split('\n').slice(0,3).join(' | ')).replace(/%/g,'%25').slice(0,900));console.log('↻',name,'\n   ',e.message.split('\n')[0])}else{fails++;/* на GitHub имя и причина видны прямо в отчёте о сборке, без скачивания журнала */if(process.env.GITHUB_ACTIONS)console.log('::error::'+(name+' — '+e.message.split('\n').slice(0,3).join(' | ')).replace(/%/g,'%25').slice(0,900));console.log('✗',name,'\n   ',e.message.split('\n').slice(0,process.env.VERBOSE?4:1).join(' | '));/* снимок последней открытой страницы: на ней тест и остановился */try{const p=OPEN.filter(x=>!x.isClosed()).pop();fs.mkdirSync('test-shots',{recursive:true});await p.screenshot({path:`test-shots/${n}.png`,timeout:5000})}catch(x){}}}
 for(const p of OPEN.splice(0))await p.context().close().catch(()=>{});if(!again)return}}
const ev=(pg,f,a)=>pg.evaluate(f,a);
/* кнопки «Уже сделан» больше нет: тесты отмечают текущий подход тем же обработчиком */
const mark=pg=>pg.evaluate(()=>{const g=document.getElementById('woGo').dataset.go.split(','),b=document.createElement('button');b.dataset.i=g[0];b.dataset.j=g[1];b.style.display='none';document.querySelector('#wo .wrap').appendChild(b);b.click();b.remove()});

await test('Приложение открывается, 4 вкладки рисуются, восстановление открывается с Главной',async pg=>{
 ok(await pg.locator('nav button').count()===5,'вкладок не 5');
 for(const v of ['eat','me','hl','sum','home']){await pg.click(`nav [data-v=${v}]`);ok(await pg.isVisible('#v-'+v),'не видна вкладка '+v)}
 for(const v of ['cx','lib','home']){await pg.click(`.trTabs:visible [data-v=${v}]`);ok(await pg.isVisible('#v-'+v)&&(await pg.getAttribute('nav [data-v=home]','class')).includes('on'),'не видна подвкладка '+v)}
 await pg.click('#homeTiles [data-hg=rec]');ok(await pg.isVisible('#v-rec'),'восстановление не открылось');await pg.click('#recBack');ok(await pg.isVisible('#v-home'),'назад не работает')});

await test('Библиотека: 175+ упражнений, поиск работает',async pg=>{
 await pg.click('nav [data-v=home]');await pg.click('#v-home .trTabs [data-v=lib]');const c=await pg.locator('#libBox .libl [data-ex]').count();ok(c>=175,'упражнений '+c);
 await pg.fill('#libBox .lq','становая');await pg.waitForTimeout(200);ok(await pg.locator('#libBox .libl [data-ex="deadlift"]').count()===1,'поиск не нашёл становую')});

await test('Все картинки упражнений на месте',async pg=>{const L=await ev(pg,()=>allEx().filter(e=>e.img).map(e=>e.img));ok(L.length>=170,'мало фото');
 for(const i of new Set(L))for(const k of [0,1])ok(fs.existsSync(path.join(ROOT,'app/img',i,k+'.jpg')),`нет фото ${i}/${k}`)});

await test('Проверка техники: блок в «Упражнениях» с 7 упражнениями',async pg=>{
 await pg.click('nav [data-v=home]');await pg.click('#v-home .trTabs [data-v=lib]');ok(await pg.locator('#libBox [data-act=check]').count()===0,'в каталоге остались кнопки камеры');await pg.click('#libChk');const ids=await pg.locator('#sheet [data-act=check]').evaluateAll(b=>b.map(x=>x.dataset.id));
 for(const id of ['squat','press','row','incline','triceps','deadlift','curl','bike','lunge','pushup','bridge'])ok(ids.includes(id),'нет кнопки '+id)});

await test('Проверка техники: кнопка есть в карточке каждого упражнения с камерой',async pg=>{
 const ids=await ev(pg,()=>LIB.filter(e=>e.chk).map(e=>e.id));ok(ids.length>=22,'упражнений с камерой '+ids.length);
 for(const id of ids){await ev(pg,i=>{window.EX_ALL=true;openEx(i)},id);ok(await pg.isVisible('#exd [data-act=check]'),'нет кнопки камеры у '+id);await pg.click('#exBack')}});

await test('Проверка техники: кнопка открывает камеру с нужным упражнением',async pg=>{
 await ev(pg,()=>openEx('row'));await pg.click('#exd [data-act=check]');await pg.waitForURL(/\/index\.html$/);await pg.waitForTimeout(500);
 ok(!pg.url().includes('/app/'),'не перешли на страницу проверки');ok(await ev(pg,()=>localStorage.getItem('fitai-ex'))==='row','не выбрано упражнение row')});

await test('Проверка техники: на главной и во время тренировки',async pg=>{
 await ev(pg,()=>{selDay=0;renderHome()});ok(await pg.locator('#v-home [data-chkcx],#homeChk').count()===0&&await pg.isVisible('#qsChk'),'кнопка техники не одна');
 await pg.click('#qsChk');ok(await pg.locator('#sheet .list [data-act=check]').count()>=2&&await pg.locator('#sheet .chip[data-act=check]').count()>=11,'нет упражнений дня или общего списка');await pg.click('#sheet [data-close]');
 await ev(pg,()=>startCx('c1'));ok(await pg.locator('#wo [data-act=check]').count()>=2,'нет кнопок «Техника» в тренировке')});

await test('Остатки 5.59: один значок в строке, одиночный переключатель скрыт, ИМТ 22 одинаков, камера с 3D-анимацией',async pg=>{
 await ev(pg,()=>{window.Capacitor=undefined;openSettings()});
 const R=await ev(pg,()=>[...document.querySelectorAll('#remCard .srow,#lifeCard .srow')].map(r=>({n:r.querySelectorAll(':scope>.sgi').length,t:r.querySelector('.sp').innerText,sel:!!r.querySelector('.sp>select')})));
 ok(R.length>10&&R.every(x=>x.n<=1&&!/^\p{Extended_Pictographic}/u.test(x.t)&&!(x.sel&&x.n)),'лишние значки: '+JSON.stringify(R));
 await ev(pg,()=>{closeFull('stg');openEx('bench')});ok(!(await pg.isVisible('#exMode')),'переключатель из одной кнопки виден');await ev(pg,()=>closeFull('exd'));
 await ev(pg,()=>{S.profile.height=181;S.meas=[{date:today(),weight:97,fat:28}];show('me');meOpen('body')});ok((await pg.textContent('#measBox [data-ck=ideal]')).includes('72,1'),'ИМТ 22');
 await ev(pg,()=>openBody('weight'));ok((await pg.textContent('#met')).includes('72,1'),'ИМТ 22 на «Теле»');
 await ev(pg,()=>openCheck('incline',EX('bench').n));await pg.waitForURL(/\/index\.html$/);await pg.waitForFunction(()=>{const m=document.getElementById('dimg');return m&&m.naturalWidth>0&&m.offsetHeight>0});
 ok(await ev(pg,()=>document.getElementById('dimg').src.endsWith('/img/an/bench.webp')&&!document.getElementById('dcv').offsetHeight),'в камере не та анимация')});

await test('Анимация: у базовых упражнений главная и двигается, фото переключается',async pg=>{
 const ids=await ev(pg,()=>LIB.map(e=>e.id));
 for(const id of ids){await ev(pg,i=>{window.EX_ALL=true;openEx(i)},id);await pg.click('#exMode [data-md=a]');await pg.waitForFunction(()=>{const s=document.querySelector('#exAnim svg');return s&&s.innerHTML.includes('<line')},null,{timeout:3000}).catch(()=>{});const a=await pg.locator('#exAnim svg').innerHTML().catch(()=>'');ok(a.includes('<line'),'нет анимации у '+id);
  if(id==='squat'){await pg.waitForTimeout(600);ok(a!==await pg.locator('#exAnim svg').innerHTML(),'анимация не двигается')}
  await pg.click('#exBack')}
 await ev(pg,()=>openEx('bench'));await pg.click('#exMode [data-md=p]');ok(await pg.locator('#exAnim img').count()===2,'нет двух кадров фото');
 await pg.click('#exMode [data-md=a]');ok(await pg.locator('#exAnim svg').count()===1,'анимация не вернулась')});

await test('Тренировка: подход, отдых, завершение и история',async pg=>{await mode(pg,'set');
 await ev(pg,()=>startCx('c2'));await pg.click('#wo .set[data-i="0"][data-j="0"]');await pg.click('#seOk');
 ok(await pg.isVisible('#rest'),'не открылся таймер отдыха');await pg.click('#rSkip');
 await pg.click('#woFinish');await pg.waitForTimeout(300);if(await pg.isVisible('#askN'))await pg.click('#askN');
 const h=await ev(pg,()=>({n:S.hist.length,active:S.active,sets:S.hist[0]&&S.hist[0].ex[0].sets.length}));ok(h.n===1&&!h.active&&h.sets===1,'история не сохранилась '+JSON.stringify(h))});

await test('Восстановление: карта мышц спереди и сзади',async pg=>{
 await ev(pg,()=>show('rec'));const ms=await pg.locator('#bodyMap [data-m]').evaluateAll(p=>[...new Set(p.map(x=>x.dataset.m))]);ok(ms.length===14,'мышц на карте '+ms.length);
 await pg.locator('#bodyMap [data-m=chest]').first().click();ok(await pg.isVisible('#sheet.on h2'),'не открылась мышца')});

await test('Замеры: запись, цель, правка, удаление, ИМТ',async pg=>{
 await pg.click('nav [data-v=me]');await ev(pg,()=>meOpen('all'));await pg.click('#measAdd');await pg.fill('#sheetIn [data-k=weight]','99');await pg.fill('#sheetIn [data-k=waist]','108');await pg.fill('#sheetIn [data-k=neck]','42');await pg.click('#mOk');
 ok(await ev(pg,()=>S.meas.length===1&&S.meas[0].weight===99),'замер не записан');ok((await pg.textContent('#measBox')).includes('ИМТ'),'нет ИМТ');
 await pg.click('#measBox [data-goalw]');await pg.fill('#gw','88');await pg.click('#gwOk');ok(await ev(pg,()=>S.settings.goalWeight===88),'цель не сохранилась');
 await pg.click('#measBox [data-bodyopen]');ok(await pg.isVisible('#met #bdSc'),'экран «Тело» не открылся');await pg.click('#bdEdit');await pg.fill('#sheetIn [data-k=weight]','98.5');await pg.click('#mOk');ok(await ev(pg,()=>S.meas[0].weight===98.5),'правка не сохранилась');ok((await pg.innerText('#bdBig')).includes('98,5'),'экран «Тело» не обновился');
 await pg.click('#bdAll summary');await pg.click('#bdAll [data-bedit]');await pg.click('#mDel');await pg.click('#askY');ok(await ev(pg,()=>S.meas.length===0),'запись не удалилась')});

await test('Настройки: переключатели и тема сохраняются после перезапуска',async pg=>{await mode(pg,'stg');
 await pg.click('nav [data-v=me]');await ev(pg,()=>meOpen('all'));await pg.click('#meSet');await pg.click('#stg [data-tg=voice]');await pg.click('#stg [data-th=light]');await pg.click('#stg [data-rest="120"]');
 await pg.reload();await pg.waitForTimeout(400);const s=await ev(pg,()=>({v:S.settings.voice,t:document.documentElement.dataset.theme,r:S.settings.rest}));
 ok(s.v===true&&s.t==='light'&&s.r===120,'настройки не сохранились '+JSON.stringify(s))});

await test('Комплексы: готовая программа сохраняется, редактор открывается',async pg=>{
 await pg.click('nav [data-v=home]');await pg.click('#v-home .trTabs [data-v=cx]');await pg.click('#cxTabs [data-t=tpl]');const n0=await ev(pg,()=>S.cx.length);await pg.click('#cxTpl [data-tpl="0"]');
 ok(await ev(pg,()=>S.cx.length)===n0+1,'программа не сохранилась');await pg.locator('#cxList [data-edit]').first().click();ok(await pg.isVisible('#cxeAdd'),'редактор не открылся')});

await test('Фото прогресса: добавить два, сравнить, удалить',async pg=>{
 await ev(pg,()=>{S.meas=[{date:'2026-11-01',weight:99},{date:today(),weight:97}];save()});await pg.click('nav [data-v=me]');await ev(pg,()=>meOpen('all'));
 for(const [i,d] of [[0,'2026-11-01'],[1,null]]){await pg.click('#phAdd');if(d)await pg.fill('#phD',d);
  const [fc]=await Promise.all([pg.waitForEvent('filechooser'),pg.click('#phPick')]);await fc.setFiles(path.join(ROOT,`app/tests/ph${i}.jpg`));await pg.waitForTimeout(700)}
 ok(await pg.locator('#photoBox [data-ph]').count()===2,'фото не сохранились');
 await pg.click('#phCmp');ok(await pg.locator('#sheetIn .cmp img').count()===2,'нет сравнения');ok((await pg.textContent('#sheetIn')).includes('−2')||(await pg.textContent('#sheetIn')).includes('-2'),'нет разницы веса');await pg.click('#sheetIn [data-close]');
 await pg.reload();await pg.waitForTimeout(600);await pg.click('nav [data-v=me]');await ev(pg,()=>meOpen('all'));await pg.waitForTimeout(300);ok(await pg.locator('#photoBox [data-ph]').count()===2,'фото пропали после перезапуска');
 await pg.locator('#photoBox [data-ph]').first().click();await pg.click('#phDel');await pg.click('#askY');await pg.waitForTimeout(300);ok(await pg.locator('#photoBox [data-ph]').count()===1,'фото не удалилось')});

await test('Здоровье: карточка есть, без телефона не ломается',async pg=>{
 await pg.click('nav [data-v=hl]');ok(await pg.isVisible('#healthBox #hcOn'),'нет кнопки выбора источника');ok(!/Health Connect/.test(await pg.textContent('#healthBox')),'источник навязан');await pg.click('#hcOn');ok(await pg.isVisible('#srcCard [data-srcset=hc]'),'нет списка приложений');await ev(pg,()=>closeFull('stg'));await pg.click('nav [data-v=me]');await ev(pg,()=>meOpen('all'));ok(await pg.isVisible('#measBox [data-scale]'),'нет кнопки весов');await pg.click('#measBox [data-scale]')});

await test('Здоровье: пульс, сон и шаги разбираются, есть оценки и советы',async pg=>{await mode(pg,'tabs');
 const r=await ev(pg,()=>{const iso=(d,h,m)=>new Date(d+'T'+String(h).padStart(2,'0')+':'+String(m||0).padStart(2,'0')+':00').toISOString();const td=today(),yd=dAgo(1);
  const hr=hcParseHr([{value:58,startDate:iso(td,4)},{value:95,startDate:iso(td,10)},{value:72,startDate:iso(td,11)},{value:300,startDate:iso(td,12)}]);
  const sl=hcParseSleep([{startDate:iso(yd,23,30),endDate:iso(td,7),value:450,stages:[{stage:'deep',durationMinutes:80},{stage:'light',durationMinutes:250},{stage:'rem',durationMinutes:90},{stage:'awake',durationMinutes:30}]}]);
  S.health={on:true,last:Date.now(),hr,sleep:sl,steps:[...Array(7)].map((_,i)=>({d:dAgo(6-i),v:3000+i*500,km:2})),spo2:97};
  S.meas=[{date:dAgo(21),weight:99},{date:td,weight:97.8,waist:106,neck:42}];S.settings.goalWeight=88;save();renderHealth();
  const R=healthReport();return{hr:hr[0],sl:sl[0],keys:R.cards.map(c=>c.k),ready:R.ready,score:R.cards[0].score,tips:R.cards.map(c=>c.tips.length)}});
 ok(r.hr.min===58&&r.hr.max===95&&r.hr.last===72,'пульс разобран неверно '+JSON.stringify(r.hr));
 ok(r.sl.min===420&&r.sl.deep===80&&r.sl.staged,'сон разобран неверно '+JSON.stringify(r.sl));
 ok(['sleep','steps','hr','kcal','body'].every(k=>r.keys.includes(k)),'нет карточек: '+r.keys);ok(r.score>=70&&r.score<=100,'оценка сна '+r.score);ok(r.ready&&r.ready.v>0,'нет готовности');ok(r.tips.every(n=>n>0),'нет советов');
 await pg.click('nav [data-v=hl]');for(const k of r.keys){await pg.click(`#healthBox [data-hc=${k}]`);const big=await pg.isVisible('#met.on');ok(k==='body'?await pg.isVisible('#bdBig'):(await pg.textContent(big?'#met':'#sheetIn')).includes('Что это значит'),'не открылся разбор '+k);await pg.click(big?'#mtBack':'#sheetIn [data-close]')}
 ok((await pg.textContent('#healthBox')).includes('58'),'пульс не показан в карточке');
 await ev(pg,()=>{S.health.diag={at:1,types:{heartRate:{n:3},weight:{n:0}},auth:{readDenied:['bodyFat']}};renderHealth()});ok(!(await pg.isVisible('#hcDiag')),'редкие кнопки не спрятаны');await ev(pg,()=>openSrc('hc'));await pg.click('#hcDiag');
 const d=await pg.textContent('#sheetIn');ok(d.includes('3 зап.')&&d.includes('нет доступа')&&d.includes('пусто'),'диагностика неверна')});

await test('Умные весы по Bluetooth: пакеты разбираются, вес и жир записываются',async pg=>{
 const r=await ev(pg,()=>{const a=parseMiScale('0000181b-0000-1000-8000-00805f9b34fb','0226ea070c0f0b2a00f401684c');const b=parseMiScale('0000181d-0000-1000-8000-00805f9b34fb','22684cea070c0f0b2a00');
  const c=parseMiScale('0000181d-0000-1000-8000-00805f9b34fb','82684c');const o=scaleSave(a);return{a,b,c,o,m:S.meas[S.meas.length-1]}});
 ok(Math.abs(r.a.kg-97.8)<.01&&r.a.stable&&!r.a.removed&&r.a.imp===500,'181B '+JSON.stringify(r.a));ok(Math.abs(r.b.kg-97.8)<.01&&r.b.stable,'181D '+JSON.stringify(r.b));ok(r.c.removed&&!r.c.stable,'снятие с весов');
 ok(r.m.weight===97.8&&r.m.fat>15&&r.m.fat<45&&r.m.src.weight==='ble','не записалось '+JSON.stringify(r.m))});

await test('Проверка техники: у велотренажёра есть, где нет — понятная подпись',async pg=>{
 await ev(pg,()=>openEx('bike'));ok(await pg.isVisible('#exd [data-act=check][data-id=bike]'),'нет камеры у велотренажёра');await pg.click('#exBack');
 await ev(pg,()=>openEx('plank'));ok(await pg.isVisible('#noChk')&&!(await pg.isVisible('#exd [data-act=check]')),'планка: должна быть подпись без камеры');await pg.click('#exBack');
 await ev(pg,()=>openEx('lateral'));ok(await pg.isVisible('#exd [data-act=check][data-id=auto]'),'нет универсальной камеры у махов');await pg.click('#exd [data-act=check]');await pg.waitForURL(/\/index\.html$/);await pg.waitForTimeout(400);
 ok((await pg.textContent('#exName')).includes('Махи'),'название упражнения не передано в камеру');await pg.goto(BASE);await pg.waitForTimeout(300);
 const n=await ev(pg,()=>allEx().filter(e=>e.chk).length);ok(n>=60,'мало упражнений с камерой: '+n)});

await test('Страница проверки техники: все упражнения на месте и открываются',async pg=>{
 const ids=await ev(pg,()=>Object.keys(CHK_NAMES));
 for(const id of ids){await pg.goto(BASE);await ev(pg,i=>localStorage.setItem('fitai-ex',i),id);await pg.goto(BASE.replace('/app/index.html','/index.html'));await pg.waitForTimeout(300);
  const on=await pg.evaluate(()=>{const b=document.querySelector('#chips button[aria-pressed=true]');return b?b.dataset.id:null});ok(on===id,`на странице проверки не выбралось ${id} (выбрано ${on})`)}});

await test('Проверка техники: движение из демо считается повтором и без красных ошибок',async pg=>{
 const s=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');const a=s.indexOf('const C={g:'),b=s.indexOf('let demoOn=');
 const code=s.slice(a,b).replace(/const \$=.*\n/,'').replace(/\/\* landmarks \*\/[\s\S]*?(?=\/\* demo)/,'');const {EX,DEMO}=new Function(code+';return{EX,DEMO}')();
 ok(EX.length>=12,'упражнений в проверке '+EX.length);
 for(const ex of EX){if(ex.auto){ok(DEMO.auto,'нет демо auto');continue}const d=DEMO[ex.id];ok(d,'нет демо '+ex.id);const acc={},st={};
  for(let i0=0;i0<=60;i0++){const i=i0<=20?i0:i0<=40?40-i0:i0-40,k=i/20,[A,B]=d.poses,P={};for(const j in A){const q=B[j]||A[j];P[j]={x:A[j][0]+(q[0]-A[j][0])*k,y:A[j][1]+(q[1]-A[j][1])*k}}P.nose=P.head;
   const m=ex.metrics(P,st);for(const q in m){const x=acc[q]||(acc[q]={min:1e9,max:-1e9});x.min=Math.min(x.min,m[q]);x.max=Math.max(x.max,m[q])}}
  const r=acc[ex.rep.m];ok(r.max>ex.rep.hi&&r.min<ex.rep.lo,'не считается повтор: '+ex.id);
  const red=ex.judge(acc).filter(x=>x[0]==='r');ok(!red.length,ex.id+': '+red.map(x=>x[1]).join('; '))}});

await test('Живой пульс: пакеты браслета, зоны, запись в тренировку',async pg=>{await mode(pg,'set');
 const r=await ev(pg,()=>({a:parseHrm('0048'),b:parseHrm('012c01'),c:parseHrm('00'),z:hrZone(120)[0]}));ok(r.a===72&&r.b===null&&r.c===null&&r.z==='жиросжигание','разбор '+JSON.stringify(r));
 await ev(pg,()=>startCx('c2'));ok(await pg.isVisible('#wo [data-hr]'),'нет кнопки пульса в тренировке');
 await ev(pg,()=>{HR.id='x';for(const h of ['0064','0078','008c','0082','0078','0070'])hrOnValue(h)});ok((await pg.textContent('#wo .hrp'))?.includes('112'),'пульс не показан');
 await pg.click('#wo .set[data-i="0"][data-j="0"]');await pg.click('#seOk');await pg.click('#rSkip');await pg.click('#woFinish');await pg.waitForTimeout(300);if(await pg.isVisible('#askN'))await pg.click('#askN');
 const h=await ev(pg,()=>S.hist[0]);ok(h.hrAvg===120&&h.hrMax===140,'пульс не записан в тренировку '+JSON.stringify([h.hrAvg,h.hrMax]));ok(h.hrMin===100&&h.hrZ&&h.hrZ.length===5&&h.hrS.length>=5,'нет мин. пульса, зон или графика');await pg.waitForTimeout(500);{const t=await pg.innerText('.wfin');ok(/средний/.test(t)&&/мин/.test(t)&&/макс/.test(t)&&await pg.locator('.wfin .hrblk svg').count()===1,'в итогах нет блока пульса: '+t)}
 await pg.waitForTimeout(600);await ev(pg,()=>{HR.id=null;closeSheet()});await pg.click('nav [data-v=home]');await ev(pg,()=>startCx('c1'));await pg.click('#wo [data-hr]');ok((await pg.textContent('#sheetIn')).includes('Трансляция пульса'),'нет инструкции')});

await test('Камера, универсальный режим: сам находит сустав, считает повторы, ловит короткую амплитуду и спешку',async pg=>{
 const s=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');const a=s.indexOf('const C={g:'),b=s.indexOf('let demoOn=');
 const code=s.slice(a,b).replace(/const \$=.*\n/,'').replace(/\/\* landmarks \*\/[\s\S]*?(?=\/\* demo)/,'');
 const run=(angleOf,jointPose,dur)=>{let now=0;const {EX}=new Function('performance',code+';return{EX}')({now:()=>now});const ex=EX.find(e=>e.auto);
  let st={},hist=[],phase=null,acc=null,repStart=0,lastRep=0,lo=0;const out=[];
  for(let f=0;f<dur*25;f++){now=f*40;const t=now/1000;const P=jointPose(angleOf(t)*Math.PI/180);for(const k in P)P[k].v=1;P.nose={x:P.sh.x,y:P.sh.y-25};
   ex.pre(P,st);const m=ex.metrics(P,st);const r=ex.rep;hist.push(m[r.m]);if(hist.length>5)hist.shift();const v=hist.slice().sort((q,w)=>q-w)[hist.length>>1];
   if(!acc)acc={};for(const k in m){const q=acc[k]||(acc[k]={min:Infinity,max:-Infinity});q.min=Math.min(q.min,m[k]);q.max=Math.max(q.max,m[k])}
   if(v>r.hi){if(phase==='lo'&&now-repStart>700&&now-lastRep>500){out.push(ex.judge(acc));acc=null;lastRep=now}if(phase!=='hi')acc=null;phase='hi';repStart=now;lo=0}
   else if(v<r.lo&&phase==='hi'){if(++lo>=3)phase='lo'}}
  return{out,main:st.main}};
 const base={sh:{x:100,y:50},hip:{x:100,y:105},knee:{x:102,y:148},ank:{x:100,y:190}};
 /* сгибание руки: 6 полных повторов по 3 с, потом 3 коротких, потом 3 быстрых */
 const curl=run(t=>t<18?105+65*Math.cos(t/3*2*Math.PI):t<27?140+30*Math.cos(t/3*2*Math.PI):105+65*Math.cos((t-27)/1.1*2*Math.PI),
  th=>({...base,el:{x:100,y:80},wr:{x:100+26*Math.sin(Math.PI-th),y:80-26*Math.cos(Math.PI-th)}}),31.6);
 ok(curl.main==='el','главный сустав '+curl.main);ok(curl.out.length>=9&&curl.out.length<=13,'повторов '+curl.out.length);
 const lv=curl.out.map(o=>o.map(x=>x[0]).join(''));ok(lv.slice(1,5).every(x=>x==='gg'),'полные повторы должны быть зелёными: '+lv);
 ok(curl.out.some(o=>o[0][0]!=='g'&&/мплитуд/.test(o[0][1])),'короткая амплитуда не замечена: '+lv);ok(curl.out.slice(-3).some(o=>o.some(x=>/быстро/.test(x[1]))),'спешка не замечена: '+lv);
 /* присед: работает колено */
 const sq=run(t=>125+50*Math.cos(t/3*2*Math.PI),th=>{const k={x:102,y:148};return{...base,el:{x:100,y:80},wr:{x:100,y:106},knee:k,hip:{x:k.x-45*Math.sin(Math.PI-th),y:k.y-45*Math.cos(Math.PI-th)},ank:{x:102,y:190}}},16);
 ok(sq.main==='knee'||sq.main==='hipA','присед: сустав '+sq.main);ok(sq.out.length>=3,'присед: повторов '+sq.out.length)});

await test('Инвентарь: веса из блинов, шаг прибавки, максимум, «Мой инвентарь» в выборе упражнения',async pg=>{
 const r=await ev(pg,()=>{S.inv.plates=[{w:5,n:4},{w:2.5,n:4},{w:1.25,n:4}];S.inv.dbHandle=2;S.inv.dbCount=2;S.inv.bbBar=5;S.profile.equip=['db','bb','bench','none'];
  const d=invOptions(EX('curl')),b=invOptions(EX('deadlift'));return{d,b,n:invNext(EX('curl'),12,1),mx:invNext(EX('curl'),d[d.length-1],1),sg:suggestion({ex:'curl',w:d[d.length-1],reps:12})}});
 ok(r.d[0]===2&&r.d.includes(4.5)&&r.d.includes(19.5)&&!r.d.includes(3),'гантели '+r.d);ok(r.b.includes(40)&&r.b[r.b.length-1]===40,'штанга '+r.b);ok(r.n.v===12.5||r.n.v===14.5,'след. вес '+JSON.stringify(r.n));ok(r.mx.max,'нет признака максимума');
 await pg.click('nav [data-v=me]');await ev(pg,()=>meOpen('all'));ok((await pg.innerText('#invBox')).includes('гантели до 19,5'),'сводка инвентаря: '+await pg.innerText('#invBox'));
 await pg.click('#invEdit');await pg.click('#ivE [data-e=bar]');await pg.fill('#ivK','16 24');await pg.click('#ivOk');
 ok(await ev(pg,()=>S.profile.equip.includes('bar')&&S.inv.kb.join()==='16,24'),'инвентарь не сохранился');
 await ev(pg,()=>{S.profile.equip=['none'];openPicker(()=>{})});const eqs=await pg.locator('#pick .libl [data-ex]').evaluateAll(a=>a.map(x=>x.dataset.ex));
 ok(eqs.length>5&&await ev(pg,ids=>ids.every(i=>EX(i).eq.includes('none')/* гантели могут быть по желанию */),eqs),'в выборе есть упражнения не под инвентарь');
 await pg.click('#pick [data-mineq]');ok(await pg.locator('#pick .libl [data-ex]').count()>eqs.length,'фильтр «Мой инвентарь» не снимается')});

await test('Травмы: пометка упражнений, предупреждение в карточке, не попадают в план',async pg=>{
 await pg.click('nav [data-v=me]');await ev(pg,()=>meOpen('all'));await pg.click('#medEdit');await pg.click('#mdL [data-l=knee]');await pg.fill('#mdN','мениск');ok((await pg.innerText('#sheetIn')).includes('не медицинская'),'нет оговорки');await pg.click('#mdOk');
 ok((await pg.innerText('#medBox')).includes('Колени'),'не сохранилось');await ev(pg,()=>openEx('squat'));ok(await pg.isVisible('#exWarn'),'нет предупреждения у приседа');await pg.click('#exBack');
 const bad=await ev(pg,()=>{PW=planDefaults();PW.freq=3;return planBuild(PW).flatMap(p=>p.c.items).filter(i=>invLimit(EX(i.ex)).length).map(i=>EX(i.ex).n)});ok(!bad.length,'в плане опасные: '+bad);
 ok(await ev(pg,()=>S.share.med===false),'травмы должны быть скрыты от ИИ по умолчанию')});

await test('Мастер «План на неделю»: вопросы, сборка под инвентарь и время, замена, дни, сохранение',async pg=>{
 await pg.click('nav [data-v=home]');await pg.click('#v-home .trTabs [data-v=cx]');await pg.click('#cxPlan');await pg.click('#pwG [data-v=muscle]');await pg.click('#pwF [data-v="4"]');await pg.click('#pwT [data-v="30"]');await pg.click('#pwC [data-v=rest]');await pg.click('#pwGo');
 const pl=await ev(pg,()=>PW.plan.map(p=>({d:p.day,n:p.c.name,k:p.c.items.length,min:planMin(p.c),bad:p.c.items.some(i=>!EX(i.ex).eq.every(x=>S.profile.equip.includes(x)))})));
 const st=pl.filter(p=>p.n!=='Кардио');ok(st.length===4,'силовых '+st.length);ok(pl.some(p=>p.n==='Кардио'),'нет кардио');ok(pl.every(p=>!p.bad),'есть упражнения не под инвентарь');ok(st.every(p=>p.k>=3&&p.min<=36),'длительность '+JSON.stringify(st));
 const before=await ev(pg,()=>PW.plan[0].c.items[0].ex);await pg.locator('#sheetIn [data-pc="0"] [data-ps="0"]').click();const after=await ev(pg,()=>PW.plan[0].c.items[0].ex);
 ok(before!==after&&await ev(pg,([a,b])=>EX(a).m[0]===EX(b).m[0],[before,after]),'замена на аналог не сработала');
 await pg.click('#ppAgain');await pg.click('#ppSave');await pg.click('#sheetIn .btn');await pg.waitForTimeout(300);
 const sv=await ev(pg,()=>({w:Object.values(S.week).filter(Boolean).length,g:S.cx.filter(c=>c.gen).length,goal:S.profile.goal,old:S.cx.some(c=>c.id==='c1')}));
 ok(sv.w>=5&&sv.g>=4&&sv.goal==='muscle'&&sv.old,'план не сохранён: '+JSON.stringify(sv));
 await ev(pg,()=>editCx(S.cx.find(c=>c.gen).id));const b2=await ev(pg,()=>cxEdit.items[0].ex);await pg.click('#cxe [data-sw="0"]');await pg.click('#pick .libl [data-pk]');await pg.click('#pkOk');ok(await ev(pg,b=>cxEdit.items[0].ex!==b,b2),'⇄ в редакторе не работает')});

await test('Оценка 1–10: ползунок подхода и упражнения, история, подсказка по весу',async pg=>{await mode(pg,'set');
 await ev(pg,()=>startItems('Тест',[{ex:'curl',sets:1,reps:12,w:12,rest:0,step:1}],null));await pg.waitForTimeout(200);await pg.click('#wo .set[data-i="0"]');
 ok(await pg.isVisible('#seRate input[type=range]'),'нет ползунка');await pg.fill('#seRate input','9');ok((await pg.innerText('#seRate')).includes('9 из 10'),'ползунок не обновил подпись');
 await pg.click('#seOk');await pg.waitForTimeout(600);ok(await pg.isVisible('#rtEx'),'нет оценки упражнения');await pg.fill('#rtEx input','10');await pg.click('#rtOk');
 ok(await pg.locator('#wo .set .rdot').count()===1,'нет цветной метки на подходе');await ev(pg,()=>finishWorkout());await pg.waitForTimeout(300);
 const h=await ev(pg,()=>{const e=S.hist[S.hist.length-1].ex[0];return{rate:e.rate,rpe:e.sets[0].rpe,sg:suggestion({ex:'curl',w:12,reps:12,step:1})}});
 ok(h.rate===10&&h.rpe===9,'оценки не в истории '+JSON.stringify(h));ok(h.sg&&!h.sg.up&&/пределе/.test(h.sg.t),'подсказка не учла оценку: '+JSON.stringify(h.sg))});

await test('Камера при старте подхода: настройка, пауза, повторы возвращаются в подход',async pg=>{await mode(pg,'stg');
 await pg.click('nav [data-v=me]');await ev(pg,()=>meOpen('all'));await pg.click('#meSet');await pg.click('#stg [data-tg=camSet]');await pg.selectOption('#stCamD','10');ok(await ev(pg,()=>S.settings.camSet&&S.settings.camDelay===10),'настройки не сохранились');await pg.click('#stBack');
 await ev(pg,()=>startItems('Тест',[{ex:'curl',sets:2,reps:12,w:12,rest:0,step:1}],null));await pg.waitForTimeout(200);await pg.click('#wo .set[data-i="0"][data-j="0"]');await pg.waitForTimeout(600);
 ok(pg.url().includes('/app/')&&await pg.locator('#srFr').count()===1,'камера не открылась внутри тренировки');const src=await pg.getAttribute('#srFr','src');ok(/ex=curl/.test(src)&&/delay=10/.test(src),'камера не получила упражнение и паузу: '+src);
 const fr=pg.frames().find(f=>/embed=1/.test(f.url()));await fr.evaluate(()=>document.getElementById('eStart').click());const st=await fr.evaluate(()=>({...__chk.state(),demo:getComputedStyle(document.getElementById('demo')).display}));ok(st.ex==='curl'&&st.demo==='none','режим подхода: '+JSON.stringify(st));
 await fr.evaluate(()=>__chk.setReps(11));await pg.waitForTimeout(900);await pg.click('#srDone');await pg.waitForTimeout(300);
 ok(await pg.isVisible('#seOk')&&(await pg.innerText('#seReps')).trim()==='11','повторы не вернулись в подход: '+await pg.innerText('#sheetIn'));await pg.click('#seOk');
 ok(await ev(pg,()=>S.active.ex[0].sets[0].done&&S.active.ex[0].sets[0].reps===11),'подход не записан')});

await test('Галочки «Что видит ИИ»: сохраняются, сервер скрывает выключенное',async pg=>{
 const src=fs.readFileSync(path.join(ROOT,'server/src/index.js'),'utf8');for(const k of await ev(pg,()=>Object.keys(SHARE)))ok(new RegExp('\\b'+k+': (true|false)').test(src),'сервер не знает галочку '+k);
 ok(await ev(pg,()=>S.share.hist&&S.share.inv&&!S.share.photos&&!S.share.med),'значения по умолчанию');
 await ev(pg,()=>{S.sync.url='https://x.invalid';S.sync.token='t';renderCloud()});await pg.click('nav [data-v=me]');await ev(pg,()=>meOpen('all'));await pg.click('#cloudBox [data-share=sleep]');
 ok(await ev(pg,()=>S.share.sleep===false&&JSON.parse(localStorage.getItem('podhod-v2')).share.sleep===false),'галочка не сохранилась');ok(await ev(pg,()=>!('photos' in forServer())),'фото уходят без разрешения')});

await test('Состав тела: расчёт сходится с эталоном, шкалы раскрываются, сравнение и графики',async pg=>{await mode(pg,'tabs');
 const c=await ev(pg,()=>bodyComp(97.05,30.8,{sex:'m',height:181,age:37}));
 ok(c.score===47&&c.bmi===29.6&&Math.abs(c.water-49.3)<=.15&&Math.abs(c.bmr-1861)<=1&&c.visc===13&&Math.abs(c.protein-16.2)<=.15&&Math.abs(c.muscle-63.66)<=.1&&Math.abs(c.bone-3.42)<=.02&&c.bodyAge===46&&c.ideal===70.7&&c.type==='Плотное'&&c.bmrGoal===2038,'расхождение с эталоном: '+JSON.stringify(c));
 await ev(pg,()=>{S.profile.height=181;S.profile.age=36;const d=n=>ds(new Date(Date.now()-n*864e5));S.meas=[{date:d(62),weight:102,fat:33},{date:d(5),weight:99.6,fat:31.6},{date:d(0),weight:99.3,fat:31.4}];save()});
 await pg.click('nav [data-v=me]');await ev(pg,()=>meOpen('all'));ok(await pg.isVisible('#compBox'),'нет блока состава тела');ok(+(await pg.innerText('#compScore'))>0,'нет оценки');
 ok(await pg.locator('#compBox details').count()===9,'показателей '+await pg.locator('#compBox details').count());
 await pg.click('#compBox [data-ck=fat] summary');ok(await pg.isVisible('#compBox [data-ck=fat] .zb .zm')&&(await pg.innerText('#compBox [data-ck=fat]')).includes('сбросить'),'шкала жира не раскрылась');
 const tx=await pg.innerText('#compBox');ok(tx.includes('С прошлого раза')&&tx.includes('За 60 дней')&&tx.includes('Плотное'),'нет сравнения: '+tx.slice(-300));
 await pg.click('#measBox [data-bodyopen]');ok(!(await pg.isVisible('#bdMenu')),'список показателей раскрыт сразу');await pg.click('#bdSel');await pg.click('#bdMenu [data-bk=muscle]');ok(!(await pg.isVisible('#bdMenu'))&&(await pg.innerText('#bdSel')).includes('Мышцы'),'выбор из списка не сработал');await pg.click('#met [data-bper=all]');ok(await pg.locator('#bdSc .bdp').count()===3,'нет графика мышц');
 const bx=await pg.locator('#bdSc').boundingBox();const big0=await pg.innerText('#bdBig');await pg.mouse.move(bx.x+bx.width*.9,bx.y+40);await pg.mouse.down();await pg.mouse.move(bx.x+bx.width*.5,bx.y+40,{steps:5});await pg.mouse.move(bx.x+8,bx.y+40,{steps:5});await pg.mouse.up();
 ok(await ev(pg,()=>BD.sel===S.meas[0].date),'график не двигается пальцем');ok((await pg.innerText('#bdBig'))!==big0,'значение не пересчиталось');await pg.click('#bdSel');await pg.click('#bdMenu [data-bk=weight]');ok((await pg.innerText('#bdInfo')).includes('Ты легче, чем')&&(await pg.innerText('#bdInfo')).includes('Вес при ИМТ 22')&&(await pg.innerText('#bdInfo')).includes('Последние изменения'),'нет блоков веса');
 ok(await pg.locator('#bdInfo #compBox details').count()===9,'нет состава тела на выбранную дату');await pg.click('#mtBack');
 await pg.click('nav [data-v=hl]');await pg.click('#healthBox [data-body=score]');ok(await pg.isVisible('#met #bdSc')&&await pg.isVisible('#v-hl'),'«Оценка тела» увела со «Здоровья»');await pg.click('#mtBack');ok(await pg.isVisible('#v-hl'),'назад не вернул на «Здоровье»')});

await test('Велотренажёр: этап можно пропустить, пропущенное время не засчитывается',async pg=>{
 await ev(pg,()=>startItems('Вело',[{ex:'bike',sets:1,reps:30,w:0,rest:0}],null));await pg.waitForTimeout(200);await ev(pg,()=>openBike(0));await pg.click('#bkGo');await pg.waitForTimeout(400);
 const p0=await pg.innerText('#bkPhase');await pg.click('#bkSkip');await pg.waitForTimeout(400);const p1=await pg.innerText('#bkPhase');ok(p0!==p1&&/азминк/.test(p0),`этап не сменился: ${p0} → ${p1}`);
 ok(await ev(pg,()=>bike.skip>=200&&bike.idx===1),'пропуск не учтён')});

await test('Итоги тренировки: открываются после окончания, правятся и из истории',async pg=>{await mode(pg,'set');
 await ev(pg,()=>{S.settings.rate=false;return startItems('Тест',[{ex:'curl',sets:2,reps:12,w:12,rest:0,step:1}],null)});await pg.waitForTimeout(200);
 await pg.click('#wo .set[data-i="0"][data-j="0"]');await pg.click('#seOk');await ev(pg,()=>finishWorkout());await pg.waitForTimeout(900);
 ok(await pg.isVisible('.wfin')&&/подходов/.test(await pg.innerText('.wfin')),'нет праздничного экрана итогов');await pg.click('#wfEdit');await pg.waitForTimeout(400);ok(await pg.isVisible('#heOk'),'нет экрана итогов');await pg.fill('#heDur','42');await pg.fill('#heKc','310');await pg.fill('#heHa','128');await pg.fill('[data-hs="0.0.reps"]','10');await pg.fill('[data-hs="0.0.w"]','14');await pg.click('[data-ha="0"]');await pg.click('#heOk');
 const h=await ev(pg,()=>S.hist[S.hist.length-1]);ok(h.dur===2520&&h.kcal===310&&h.hrAvg===128&&h.ex[0].sets.length===2&&h.ex[0].sets[0].reps===10&&h.ex[0].sets[0].w===14,'правки не сохранились '+JSON.stringify(h));
 await pg.click('nav [data-v=me]');await ev(pg,()=>meOpen('all'));await pg.click('#doneBox [data-hed]');await pg.fill('#heDur','45');await pg.click('#heOk');ok(await ev(pg,()=>S.hist[S.hist.length-1].dur===2700),'правка из истории не сохранилась')});

await test('Ничего не завершается само: отдых, таймер подхода, велотренажёр и тренировка ждут кнопку',async pg=>{await mode(pg,'set');
 await ev(pg,()=>{S.settings.rate=false;return startItems('Тест',[{ex:'curl',sets:2,reps:12,w:12,rest:60,step:1},{ex:'bike',sets:1,reps:1,w:0,rest:0}],null)});await pg.waitForTimeout(200);
 await pg.click('#wo .set[data-i="0"][data-j="0"]');await pg.click('#seOk');ok(await pg.isVisible('#rest'),'нет таймера отдыха');
 await ev(pg,()=>{rest.end=Date.now()-3000});await pg.waitForTimeout(700);ok(await pg.isVisible('#rest'),'отдых закрылся сам');ok((await pg.innerText('#rLeft')).startsWith('+'),'нет счёта сверх времени: '+await pg.innerText('#rLeft'));
 ok(await ev(pg,()=>!S.active.ex[0].sets[1].done),'следующий подход отметился сам');await pg.click('#rSkip');ok(!(await pg.isVisible('#rest')),'кнопка «Дальше» не закрыла отдых');
 await pg.click('#wo .set[data-i="0"][data-j="1"]');await pg.click('#seOk');if(await pg.isVisible('#rest'))await pg.click('#rSkip');
 await ev(pg,()=>openBike(1));await pg.click('#bkGo');await ev(pg,()=>{bike.start=Date.now()-(bike.phases.reduce((a,x)=>a+x.s,0)+125)*1000});await pg.waitForTimeout(800);
 ok(await ev(pg,()=>document.getElementById('bk').classList.contains('on')&&bike.run&&!!S.active),'велотренажёр завершился сам');ok((await pg.innerText('#bkPhase')).includes('Сверх плана')&&(await pg.innerText('#bkLeft')).startsWith('+2:0'),'нет счёта сверх плана: '+await pg.innerText('#bkLeft'));
 await pg.click('#bkEnd');await pg.waitForTimeout(700);ok(await ev(pg,()=>!!S.active&&S.active.ex[1].sets[0].done&&S.active.ex[1].sets[0].reps>=3),'велик не записался с фактическим временем');
 ok(await ev(pg,()=>S.hist.length===0),'тренировка завершилась сама');await ev(pg,()=>finishWorkout());await pg.waitForTimeout(300);ok(await ev(pg,()=>S.hist.length===1),'кнопка «Закончить» не сработала')});

await test('Здоровье: пульс в покое считается по сну, зоны, калории и тренировки с браслета',async pg=>{await mode(pg,'tabs');
 const r=await ev(pg,()=>{const d=today();const st=new Date(d+'T01:00:00'),en=new Date(d+'T07:00:00');const sm=[];for(let i=0;i<120;i++)sm.push({startDate:new Date(st.getTime()+i*180000).toISOString(),value:52+(i%7)});
  for(let i=0;i<60;i++)sm.push({startDate:new Date(en.getTime()+i*600000).toISOString(),value:i<50?80+(i%20):150});
  const hr=hcParseHr(sm,[{d,start:st.toISOString(),end:en.toISOString()}],36);const h=hcState();h.on=true;h.last=Date.now();hr.forEach(x=>x.rest=x.calc);h.hr=hr;h.kcal=[{d,act:420,total:2650}];h.wo=[{t:'cycling',s:new Date().toISOString(),min:35,kcal:310,km:12.4}];save();renderHealth();return hr[hr.length-1]});
 ok(r.calc>=52&&r.calc<=54,'пульс в покое '+r.calc);ok(r.zones.reduce((a,b)=>a+b,0)>=98&&r.zones[3]>0,'зоны '+r.zones);
 await pg.click('nav [data-v=hl]');ok(await pg.isVisible('#healthBox [data-hc=kcal]')&&await pg.isVisible('#healthBox [data-hc=wo]'),'нет карточек калорий и тренировок');
 await pg.click('#healthBox [data-hc=wo]');ok((await pg.innerText('#sheetIn')).includes('Велосипед')&&(await pg.innerText('#sheetIn')).includes('12,4 км'),'нет списка тренировок');await pg.click('#sheetIn [data-close]');
 await pg.click('#healthBox [data-hc=hr]');ok((await pg.innerText('#met')).includes('Жиросжигание'),'нет зон пульса')});

await test('Калории и кардиобаллы: по пульсу, без пульса, расход за день, индекс за неделю',async pg=>{await mode(pg,'tabs');
 const r=await ev(pg,()=>{S.profile.age=36;S.profile.sex='m';S.profile.height=181;S.meas=[{date:today(),weight:99.3,fat:31.4}];
  const a=kcalEst({dur:2400,hrAvg:130,ex:[]}),b=kcalEst({dur:2400,ex:[{id:'curl',sets:[{reps:12,w:12}]}]}),c=kcalEst({dur:1800,ex:[{id:'bike',sets:[{reps:30}]}]});
  S.hist=[{date:today(),ts:Date.now(),title:'Вело',dur:2400,hrAvg:135,hrMax:150,ex:[{id:'bike',kind:'cardio',sets:[{reps:40}]}]}];const h=hcState();h.on=true;h.last=Date.now();h.steps=[{d:today(),v:6000,km:4}];h.hr=[];save();renderHealth();
  return{a,b,c,burn:dayBurn(),load:loadWeek().total}});
 ok(r.a>=480&&r.a<=560,'по пульсу '+r.a);ok(r.b>=250&&r.b<=330,'силовая без пульса '+r.b);ok(r.c>=330&&r.c<=365,'велик без пульса '+r.c);
 ok(r.burn.bmr>1850&&r.burn.bmr<1950&&r.burn.steps>=280&&r.burn.steps<=298&&r.burn.wo>450&&r.burn.total===r.burn.bmr+r.burn.steps+r.burn.wo,'расход за день '+JSON.stringify(r.burn));ok(r.load===27,'кардиобаллы '+r.load);
 await pg.click('nav [data-v=hl]');ok(await pg.isVisible('#healthBox [data-hc=load]')&&await pg.isVisible('#healthBox [data-hc=kcal]'),'нет карточек');
 await pg.click('#healthBox [data-hc=kcal]');const kt=await pg.innerText('#met');ok(kt.includes('Основной обмен')&&kt.includes('Тренировки'),'нет разбора расхода за день');await pg.click('#met [data-mm=w]');ok((await pg.innerText('#met')).includes('Всего за период')&&await pg.locator('#met .mb').count()===7,'нет расхода по дням');await pg.click('#mtBack');
 await ev(pg,()=>{closeSheet();show('me');meOpen('all')});ok((await pg.innerText('#doneBox')).includes('ккал'),'в истории нет калорий')});

await test('Аккаунт: в меню только свои разделы, дубли открываются с других вкладок и возвращают туда же',async pg=>{
 await pg.click('nav [data-v=me]');ok(await pg.isVisible('#profBox')&&await pg.locator('#meTiles [data-meg]').count()===8,'плиток не восемь (семь разделов и «Обновления»)');
 for(const g of ['body','photo','hist','stg'])ok(!(await pg.locator(`#meTiles [data-meg=${g}]`).count()),'в меню остался дубль: '+g);
 for(const id of ['measBox','doneBox','cloudBox','invBox','photoBox'])ok(!(await pg.isVisible('#'+id)),'в меню виден раздел '+id);
 const h=await ev(pg,()=>document.getElementById('v-me').scrollHeight);ok(h<1500,'вкладка всё ещё длинная: '+h);
 for(const [g,id] of [['inv','invBox'],['cloud','cloudBox'],['data','dataBox'],['help','helpBox']]){await pg.click(`#meTiles [data-meg=${g}]`);ok(await pg.isVisible('#'+id)&&!(await pg.isVisible('#profBox'))&&await pg.isVisible('#meBack'),'раздел не открылся: '+g);await pg.click('#meBack');ok(await pg.isVisible('#meTiles'),'назад не вернул меню')}
 await pg.click('#meTiles [data-meg=inv]');await pg.click('#invEdit');await pg.click('#ivOk');ok(await pg.isVisible('#invBox')&&!(await pg.isVisible('#meTiles')),'после сохранения раздел закрылся');
 await pg.click('nav [data-v=home]');await pg.click('nav [data-v=me]');ok(await pg.isVisible('#meTiles'),'вкладка не вернулась к меню');
 /* устройства и сторонние данные: отдельным окном из «Аккаунта», в списке настроек их нет */
 await ev(pg,()=>{window.STG_ALL=false});
 await pg.click('#meTiles [data-meg=dev]');ok(await pg.isVisible('#stg.on #devCard')&&(await pg.innerText('#stg .topbar h2'))==='Мои устройства','устройства не открылись из «Аккаунта»');
 await pg.click('#stBack');ok(!(await pg.isVisible('#stg'))&&await pg.isVisible('#meTiles'),'назад из устройств не вернул в «Аккаунт»');
 await pg.click('#meTiles [data-meg=src]');ok(await pg.isVisible('#stg.on #srcCard'),'сторонние данные не открылись из «Аккаунта»');
 await pg.click('#stBack');ok(!(await pg.isVisible('#stg'))&&await pg.isVisible('#meTiles'),'назад из сторонних данных не вернул в «Аккаунт»');
 await pg.click('#meSet');ok(await pg.isVisible('#stBack')&&!(await pg.isVisible('#devCard'))&&!(await pg.isVisible('#srcCard'))&&await pg.locator('#stg details.fold:visible').count()>=6,'в списке настроек остались устройства или сторонние данные');
 const t=await pg.innerText('#stg');ok(!t.includes('Мои устройства')&&!t.includes('Сторонние данные'),'в настройках видны перенесённые разделы');await pg.click('#stBack');
 /* дубли: путь с других вкладок цел, стрелка возвращает на ту же вкладку */
 await ev(pg,()=>{show('hl');document.querySelector('#v-hl [data-hgo=photo]').click()});ok(await pg.isVisible('#photoBox'),'фото прогресса не открылись со «Здоровья»');await pg.click('#meBack');ok(await pg.isVisible('#v-hl'),'назад из фото не вернул на «Здоровье»');
 await ev(pg,()=>{show('home');document.getElementById('streakPill').click()});ok(await pg.isVisible('#doneBox'),'история не открылась с «Тренировок»');await pg.click('#meBack');ok(await pg.isVisible('#v-home'),'назад из истории не вернул на «Тренировки»');
 await ev(pg,()=>{window.STG_ALL=true})});
await test('Аккаунт 5.80: «Данные» с выгрузкой в таблицу и удалением аккаунта, «Помощь» со справкой и «О приложении»',async pg=>{
 await ev(pg,()=>{S.hist=[{id:'h1',ts:1,date:'2026-12-01',title:'Грудь; "тест"',dur:1800,kcal:210,ex:[{id:'squat',kind:'w',sets:[{reps:12,w:17.5,rpe:7},{reps:10,w:17.5}]}]}];S.meas=[{date:'2026-12-01',weight:97.8,waist:101}];foodState().days={'2026-12-01':{items:[{t:'08:10',n:'Овсянка',kcal:310,p:11,f:6,c:52}],water:750}};save()});
 await pg.click('nav [data-v=me]');await pg.click('#meTiles [data-meg=data]');ok(await pg.isVisible('#exp')&&await pg.isVisible('#trashBtn')&&await pg.isVisible('#csvBtn'),'в «Данных» нет копий, корзины или таблицы');
 ok(!(await pg.locator('#accDel').count()),'удаление аккаунта видно без входа');
 const c=await ev(pg,()=>({h:csvMake(csvRows('hist')),m:csvRows('meas'),f:csvRows('food')}));
 ok(c.h.startsWith('\ufeffДата;')&&c.h.includes('"Грудь; ""тест""";30;210;')&&c.h.includes(';1;12;17,5;7')&&c.h.includes(';2;10;17,5;'),'таблица тренировок: '+c.h);
 ok(c.m.length===2&&c.m[1][0]==='2026-12-01'&&c.m[1].includes('97,8')&&c.m[1].includes('101'),'таблица замеров: '+JSON.stringify(c.m));
 ok(c.f.length===3&&c.f[1][2]==='Овсянка'&&c.f[1][3]==='310'&&c.f[2][7]==='750','таблица питания: '+JSON.stringify(c.f));
 await pg.click('#csvBtn');ok(await pg.locator('#sheetIn [data-csv]').count()===3&&(await pg.innerText('#sheetIn')).includes('строк: 2'),'нет выбора таблицы');
 const [dl]=await Promise.all([pg.waitForEvent('download'),pg.click('#sheetIn [data-csv=hist]')]);ok(/^nookfit-hist-.*\.csv$/.test(dl.suggestedFilename()),'файл таблицы: '+dl.suggestedFilename());await ev(pg,()=>closeSheet());
 await ev(pg,()=>{S.sync={url:'https://x.example',token:'t'.repeat(20),base:1,google:true,user:{name:'Тест'}};clearTimeout(pushT);renderMe()});ok(await pg.isVisible('#accDel'),'нет удаления аккаунта в «Данных»');
 await pg.click('#accDel');await pg.waitForTimeout(200);ok((await pg.innerText('body')).includes('Удалить аккаунт и все данные на сервере'),'удаление без подтверждения');
 await ev(pg,()=>{const b=[...document.querySelectorAll('button')].filter(x=>x.offsetParent&&/^(Отмена|Нет)$/.test(x.textContent.trim()))[0];if(b)b.click();S.sync={url:'',token:'',base:0};clearTimeout(pushT);renderMe()});
 await pg.click('#meBack');await pg.click('#meTiles [data-meg=help]');const ht=await pg.innerText('#helpBox');ok(ht.includes('NookFit '+await ev(pg,()=>APP_VER))&&ht.includes('Лицензии'),'в «Помощи» нет «О приложении»');
 await pg.click('#helpBox [data-help=how]');ok((await pg.innerText('#sheetIn')).includes('Как всё устроено'),'справка не открылась');await ev(pg,()=>closeSheet());
 await pg.click('#helpBox [data-help=pp]');ok(await pg.locator('#sheetIn iframe').count()===1,'политика не открылась');await ev(pg,()=>closeSheet());
 await ev(pg,()=>{window.STG_ALL=false});await pg.click('#helpBox [data-help=bug]');ok((await pg.innerText('#sheetIn')).includes('Включить журнал'),'нет инструкции о проблеме');await pg.click('#sheetIn [data-hla="1"]');ok(await pg.isVisible('#stg.on #dbgCard')&&(await pg.innerText('#stg .topbar h2'))==='Отладка','журнал не открылся из «Помощи»');
 await pg.click('#stBack');await pg.click('#stBack');await pg.click('#meSet');ok(!(await pg.innerText('#stg')).includes('О приложении'),'«О приложении» осталось в настройках');await ev(pg,()=>{window.STG_ALL=true})});

await test('Новый пользователь: чистый старт и мастер первого запуска до готового плана',async pg=>{
 await pg.goto(BASE.replace('?demo=1',''));await pg.evaluate(async()=>{localStorage.clear();await DBS.wipe()});await pg.reload();await pg.waitForTimeout(500);
 ok(await ev(pg,()=>S.cx.length===0&&!S.profile.name&&!S.onb&&S.hist.length===0),'у нового пользователя есть чужие данные');ok(await pg.isVisible('#onb #obNext'),'мастер не открылся');
 await pg.click('#obNext');await pg.click('#obNext');ok(await pg.isVisible('[data-ob=age]'),'пустой профиль пропустили без возраста и роста');
 await pg.fill('[data-ob=name]','Аня');await pg.click('#obSex [data-v=f]');await pg.fill('[data-ob=age]','29');await pg.fill('[data-ob=height]','166');await pg.fill('[data-ob=weight]','64.5');await pg.click('#obGoal [data-v=muscle]');await pg.click('#obNext');
 await pg.click('#obEq [data-v=db]');await pg.click('#obEq [data-v=bench]');await pg.click('#obNext');await pg.click('#obMed [data-v=knee]');await pg.click('#obNext');
 ok(await pg.isVisible('#obHc')&&await pg.isVisible('#obDev'),'нет шага устройств');await pg.click('#obSkip');await pg.fill('[data-ob=waist]','72');await pg.fill('[data-ob=goalW]','68');await pg.click('#obNext');
 /* 5.73: шаг «Что показывать»: цель про вес, поэтому питание включено, остальное выключено; здоровье включаем сами */
 ok(await pg.isVisible('#obSect')&&(await pg.getAttribute('#obSect [data-sct=eat]','class')).includes('on')&&!(await pg.getAttribute('#obSect [data-sct=hl]','class')).includes('on'),'нет шага разделов или не те умолчания');await pg.click('#obSect [data-sct=hab]');await pg.click('#obNext');
 await pg.click('#obFr [data-v="3"]');await pg.click('#obDu [data-v="30"]');await pg.click('#obNext');ok((await pg.innerText('#onb')).includes('План на неделю собран'),'план не собран: '+(await pg.innerText('#onb')).slice(0,200));
 {const t=await pg.innerText('#obRes');ok(t.includes('68 кг')&&t.includes('осталось 3,5 кг')&&t.includes('+0,3 кг')&&t.includes('через 14 нед.'),'нет прогноза цели на итоговом шаге: '+t.replace(/\n/g,' '))}await pg.click('#obNext');
 {const v=await ev(pg,()=>({s:S.settings.sect,nav:[...document.querySelectorAll('nav button')].filter(x=>getComputedStyle(x).display!=='none').map(x=>x.dataset.v).join()}));ok(v.s.eat&&v.s.hab&&!v.s.hl&&!v.s.ana&&v.nav==='sum,home,eat,me','разделы после мастера: '+JSON.stringify(v))}
 const r=await ev(pg,()=>({p:S.profile,w:curWeight(),waist:S.meas[0].waist,g:S.settings.goalWeight,med:S.med.limits,cx:S.cx.length,days:Object.values(S.week).filter(Boolean).length,onb:S.onb,bad:S.cx.flatMap(c=>c.items).filter(i=>!EX(i.ex).eq.every(x=>S.profile.equip.includes(x))||invLimit(EX(i.ex)).length).length,vis:document.getElementById('onb').classList.contains('on')}));
 ok(r.p.name==='Аня'&&r.p.sex==='f'&&r.p.age===29&&r.p.height===166&&r.p.goal==='muscle'&&r.w===64.5&&r.waist===72&&r.g===68&&r.med.join()==='knee'&&r.cx>=3&&r.days===3&&r.onb&&!r.bad&&!r.vis,'итог мастера: '+JSON.stringify(r));
 await pg.reload();await pg.waitForTimeout(400);ok(!(await pg.isVisible('#onb #obNext')),'мастер открылся повторно');await ev(pg,()=>show('home'));ok((await pg.innerText('#hello')).includes('Аня'),'нет приветствия по имени')});

await test('Вход через Google: первый вход переносит данные в аккаунт, MCP-адрес свой, выход и смена адреса',async pg=>{
 const srv={state:null,puts:0,rot:0};await pg.route('https://podhod.rufat2005.workers.dev/**',async rt=>{const rq=rt.request(),u=new URL(rq.url()),J=(o,s=200)=>rt.fulfill({status:s,contentType:'application/json',body:JSON.stringify(o)});
  if(u.pathname==='/api/auth/google'){const b=rq.postDataJSON();return b.idToken==='good'?J({token:'sess1',mcp:'M'.repeat(40),user:{email:'user@example.com',name:'Аня Тест'},hasState:!!srv.state,updated:srv.state?5:0}):J({error:'auth_failed',reason:'wrong_audience'},401)}
  if(rq.headers().authorization!=='Bearer sess1')return J({error:'unauthorized'},401);
  if(u.pathname==='/api/state'&&rq.method()==='PUT'){srv.state=rq.postDataJSON().state;srv.puts++;return J({updated:Date.now()})}
  if(u.pathname==='/api/state')return J({state:srv.state,updated:srv.state?5:0});if(u.pathname==='/api/mcp/rotate'){srv.rot++;return J({mcp:'N'.repeat(40)})}return J({ok:true})});
 await pg.click('nav [data-v=me]');await ev(pg,()=>meOpen('all'));ok(await pg.isVisible('#gIn'),'нет кнопки входа');
 await ev(pg,()=>{window.__gid=async()=>'bad'});await pg.click('#gIn');await pg.waitForTimeout(400);ok(await ev(pg,()=>!syncOn()),'вход прошёл с плохим токеном');
 await ev(pg,()=>{S.meas=[{date:today(),weight:80}];save();window.__gid=async()=>'good'});await pg.click('#gIn');await pg.waitForTimeout(800);
 ok(await ev(pg,()=>S.sync.google&&S.sync.token==='sess1'&&S.sync.mcp.length===40),'не вошёл');ok(srv.puts>=1&&srv.state&&srv.state.meas[0].weight===80&&srv.state.cx.length===4,'данные телефона не ушли в аккаунт');ok(!('sync' in srv.state),'на сервер ушли токены');
 const tx=await pg.innerText('#cloudBox');ok(tx.includes('user@example.com')&&tx.includes('/mcp/'+'M'.repeat(40))&&!tx.includes('sess1'),'карточка аккаунта: '+tx.slice(0,300));
 await pg.click('#cRot');await pg.click('#sheetIn .btn');await pg.waitForTimeout(400);ok(srv.rot===1&&(await pg.innerText('#cloudBox')).includes('N'.repeat(40)),'адрес MCP не сменился');
 await pg.click('#gOut');await pg.click('#sheetIn .btn');await pg.waitForTimeout(400);ok(await ev(pg,()=>!syncOn()&&S.meas.length===1),'выход стёр данные или не вышел');
 /* новый телефон: пусто, вход подтягивает данные из аккаунта и мастер не нужен */
 await pg.goto(BASE.replace('?demo=1',''));await pg.evaluate(async()=>{localStorage.clear();await DBS.wipe()});await pg.reload();await pg.waitForTimeout(500);await ev(pg,()=>{window.__gid=async()=>'good'});
 await pg.click('#obG');await pg.waitForTimeout(900);ok(await ev(pg,()=>S.onb&&S.meas.length===1&&S.cx.length===4&&!document.getElementById('onb').classList.contains('on')),'данные аккаунта не загрузились на новый телефон')});

await test('Главная: сводка дня, плитки разделов, кнопка старта, пустой план у нового',async pg=>{
 ok(await pg.locator('#sumBox .sum button').count()===4,'нет сводки дня');ok(await pg.locator('#homeTiles .tile').count()===1,'на «Тренировках» не одна плитка');ok(await pg.isVisible('#v-home .now .nh'),'нет блока «Сейчас»');
 await ev(pg,()=>{S.week[dow()]='c1';selDay=dow();render()});ok(await pg.isVisible('#nextBox [data-act=start]'),'нет кнопки «Начать тренировку»');
 await pg.click('#qsChk');ok(await pg.locator('#sheet [data-act=check]').count()>=8,'плитка камеры не открыла выбор');await ev(pg,()=>closeSheet());
 await pg.click('#v-home .nowAll');ok(await pg.isVisible('#sheet .sban')&&await pg.locator('#sheetIn .tp').count()>0,'советы тренера не открылись');await ev(pg,()=>closeSheet());
 await pg.click('#homeMore');ok(await pg.locator('#sheet [data-hm]').count()>=6,'меню «Ещё» пустое');await pg.click('#sheet [data-hm=hist]');ok(await pg.isVisible('#v-me'),'меню не открыло историю');await pg.click('nav [data-v=hl]');ok(await pg.isVisible('#v-hl .now .nh'),'нет блока «Сейчас» на «Здоровье»');
 await ev(pg,()=>{window.STG_ALL=false;openSettings()});ok(await pg.locator('#stg details.fold').count()>=6&&await pg.locator('#stg details.fold[open]').count()===0,'настройки не свёрнуты');await pg.click('#stg details.fold >> nth=0');ok(await pg.locator('#stg details.fold[open]').count()===1,'раздел настроек не раскрылся');await ev(pg,()=>{window.STG_ALL=true;closeFull('stg')});
 ok(await pg.locator('#coachBox2').count()===0,'дубль ИИ-тренера в аккаунте');
 await ev(pg,()=>{[0,1,2,3,4,5,6].forEach(d=>S.week[d]=null);show('home')});ok(await pg.isVisible('#homePlan'),'нет предложения собрать план');});

await test('Быстрая отметка подхода: одно нажатие, долгое нажатие открывает правку',async pg=>{
 await ev(pg,()=>{S.settings.quickSet=true;startItems('Тест',[{ex:'curl',sets:3,reps:12,w:12,rest:60,step:1}],null)});await pg.waitForTimeout(200);
 await pg.click('#wo .set[data-i="0"][data-j="0"]');ok(await ev(pg,()=>S.active.ex[0].sets[0].done),'подход не отметился одним нажатием');ok(!(await pg.isVisible('#seOk')),'открылась шторка');
 ok(await pg.isVisible('#rest'),'отдых не пошёл');await pg.click('#rSkip');
 await ev(pg,()=>document.querySelector('#wo .set[data-i="0"][data-j="1"]').scrollIntoView({block:'center'}));await pg.waitForTimeout(150);const b=await pg.locator('#wo .set[data-i="0"][data-j="1"]').boundingBox();await pg.mouse.move(b.x+10,b.y+10);await pg.mouse.down();await pg.waitForTimeout(650);await pg.mouse.up();
 ok(await pg.isVisible('#seOk'),'долгое нажатие не открыло правку');ok(await ev(pg,()=>!S.active.ex[0].sets[1].done),'долгое нажатие отметило подход');
 await ev(pg,()=>{closeSheet();S.settings.quickSet=false;renderWo()});await pg.click('#wo .set[data-i="0"][data-j="1"]');ok(await pg.isVisible('#seOk'),'переключатель не вернул шторку')});

await test('Мастер плана: веса из инвентаря, спина и ноги в каждом плане',async pg=>{
 const r=await ev(pg,()=>{S.hist=[];S.profile.equip=['db','bb','bench','none'];const a=planDefaults();a.freq=3;a.dur=45;a.plan=planBuild(a);
  const its=a.plan.flatMap(p=>p.c.items);const bad=its.filter(i=>{const E=EX(i.ex);return kindOf(E)==='reps'&&invOptions(E)&&!(i.w>0)}).map(i=>EX(i.ex).n);
  const days=a.plan.filter(p=>p.c.name!=='Кардио').map(p=>{const m=p.c.items.map(i=>EX(i.ex).m[0]);return m.some(x=>['lats','traps','lowback'].includes(x))&&m.some(x=>['quads','hams','glutes'].includes(x))});
  const b=planDefaults();b.freq=4;b.plan=planBuild(b);const up=b.plan.find(p=>/Верх/.test(p.c.name));
  return{bad,days,upBack:up?up.c.items.filter(i=>EX(i.ex).m[0]==='lats').length:-1}});
 ok(!r.bad.length,'без веса: '+r.bad.join(', '));ok(r.days.length===3&&r.days.every(Boolean),'в дне нет спины или ног');ok(r.upBack>=2||r.upBack===-1,'мало спины в дне верха: '+r.upBack)});

await test('Восстановление: лёгкие подходы не уводят в красное, тяжёлые восстанавливаются дольше',async pg=>{
 const r=await ev(pg,()=>{const mk=(rpe,h)=>{S.hist=[{date:today(),ts:Date.now()-h*36e5,title:'т',dur:1800,ex:[{id:'squat',sets:[1,2,3,4].map(()=>({reps:12,w:20,rpe}))}]}];return recovery().quads};
  return{easy:mk(4,1),hard:mk(9,1),hard80:mk(9,80),norm80:mk(6,80),bi:MUS.biceps.h,qd:MUS.quads.h}});
 ok(r.easy>=50,'лёгкие подходы увели в красное: '+r.easy);ok(r.hard<r.easy,'тяжёлые не тяжелее лёгких');ok(r.hard80<100&&r.norm80===100,'тяжёлая работа не дольше: '+r.hard80+'/'+r.norm80);ok(r.bi<r.qd,'мелкие мышцы не быстрее крупных');
 await ev(pg,()=>{S.hist=[];muscleSheet('quads')});ok(await pg.locator('#msFresh').count()===0,'кнопка «свежая» при 100%')});

await test('Мелочи: время 24 ч, фильтры переносятся, шаг профиля без пропуска, оформления',async pg=>{await mode(pg,'stg');
 await ev(pg,()=>openSettings());const tv=await pg.locator('#stTime option').allTextContents();ok(tv.includes('18:00')&&!tv.some(x=>/AM|PM/i.test(x)),'время не в 24 ч');
 ok(await pg.locator('#stg [data-th]').count()===3&&!(await pg.locator('[data-skin-k],[data-acc]').count()),'режимов оформления не три или остались старые темы');
 await pg.click('#stg [data-th=dark]');ok(await ev(pg,()=>document.documentElement.dataset.theme==='dark'&&document.documentElement.dataset.skin==='airD'&&getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()==='#0f1115'),'тёмная не применилась');
 await pg.emulateMedia({colorScheme:'dark'});await pg.click('#stg [data-th=auto]');ok(await ev(pg,()=>document.documentElement.dataset.theme==='dark'),'«как в телефоне» не взяло тёмную');await pg.emulateMedia({colorScheme:'light'});await pg.waitForTimeout(150);ok(await ev(pg,()=>document.documentElement.dataset.theme==='light'&&document.documentElement.dataset.skin==='air'),'«как в телефоне» не переключилось на светлую');
 await pg.click('#stg [data-th=light]');await ev(pg,()=>{S.settings.skin='oceanS';S.settings.accent='#7da3c4';applyTheme()});ok(await ev(pg,()=>S.settings.skin==='air'&&S.settings.accent==='#4f5fe8'),'старая тема не перешла на новую');await ev(pg,()=>closeFull('stg'));
 await pg.click('nav [data-v=home]');await pg.click('#v-home .trTabs [data-v=lib]');await ev(pg,()=>{LF.t=['strength','core'];LF.eq=['bar'];LF.mine=true;renderLib()});
 const w=await ev(pg,()=>{const c=document.querySelector('#libBox .chips');return c.scrollWidth<=c.clientWidth+1});ok(w,'фильтры не помещаются');
 await ev(pg,()=>{LF.eq=['kb'];LF.t=['cardio'];renderLib()});ok(await pg.isVisible('#libBox .libl [data-clr]'),'нет кнопки сброса при пустом результате');
 await ev(pg,()=>{onbStart();OB.i=1;onbDraw()});ok(await pg.locator('#obSkip').count()===0,'на шаге профиля осталась кнопка пропуска')});

await test('Жим лёжа 5.90: счёт по размаху (журнал Rufat 23.12): завышенный максимум, разные верхние точки, пропуски кадров',async pg=>{
 await ev(pg,()=>{localStorage.setItem('fitai-ex','incline');localStorage.setItem('fitai-seen-incline','1')});await pg.goto(BASE.replace('/app/index.html','/index.html'));await pg.waitForTimeout(500);
 const run=o=>ev(pg,async o=>{const sl=ms=>new Promise(r=>setTimeout(r,ms));
   /* вид со стороны ног: d = вылет кисти от плеча в долях кадра; gone = кадр, где кисть не видна */
   const fr=(d,gone)=>{const L=[];for(let i=0;i<33;i++)L.push({x:.5,y:.6,z:0,visibility:.1});
    for(const[s,e,w,sg]of[[11,13,15,1],[12,14,16,-1]]){L[s]={x:.5+sg*.18,y:.8,z:0,visibility:.7};L[e]={x:.5+sg*.3,y:.8-d/2,z:0,visibility:.6};L[w]={x:.5+sg*.18,y:.8-d,z:0,visibility:gone?.05:.6}}
    L[23]={x:.55,y:.95,z:0,visibility:.4};L[24]={x:.45,y:.95,z:0,visibility:.4};__chk.frame(L,null,720,1280)};
   const r0=__chk.state().reps;let n=0;const f=async d=>{n++;fr(d,o.flick&&n%2===0);await sl(35)};
   if(o.pre)for(let i=0;i<14;i++)await f(o.pre);/* до подхода руки ближе к камере: вылет в кадре больше, чем будет лёжа */
   for(let i=0;i<14;i++)await f(o.tops[0]);
   for(const top of o.tops){for(let k=0;k<=12;k++)await f(top+(o.bot-top)*k/12);for(let k=0;k<=12;k++)await f(o.bot+(top-o.bot)*k/12);for(let i=0;i<4;i++)await f(top)}
   return __chk.state().reps-r0},o);
 const tops=[.3,.27,.255,.285,.265,.3];
 let r=await run({tops,bot:.12});ok(r===6,'разные верхние точки: '+r+' из 6');
 r=await run({tops,bot:.12,pre:.48});ok(r===6,'завышенный максимум перед подходом: '+r+' из 6');
 r=await run({tops,bot:.12,flick:true});ok(r===6,'пропуски кадров: '+r+' из 6');
 r=await run({tops:[.3,.3,.3],bot:.27});ok(r===0,'дрожание руки посчитано как повторы: '+r)});

await test('Трицепс из-за головы 5.90: счёт по размаху на настоящем журнале Rufat 23.12 (угол 98–145°, раньше 0 повторов)',async pg=>{
 await ev(pg,()=>{localStorage.setItem('fitai-ex','triceps');localStorage.setItem('fitai-seen-triceps','1')});await pg.goto(BASE.replace('/app/index.html','/index.html'));await pg.waitForTimeout(500);
 /* [сек, угол локтя] из журнала отладки, 2 замера в секунду; проигрываем вдвое быстрее */
 const D=[[15.1,142],[15.4,141],[15.6,143],[15.9,146],[16.1,146],[16.4,148],[16.6,145],[16.9,146],[17.1,141],[17.4,141],[17.7,133],[17.9,139],[18.2,143],[18.5,136],[18.7,119],[19,106],[19.2,110],[19.5,114],[19.8,133],[20.1,146],[20.3,144],[20.6,139],[20.9,130],[21.1,126],[21.4,111],[21.6,104],[21.9,102],[22.1,116],[22.4,128],[22.6,141],[22.9,143],[23.2,138],[23.4,141],[23.7,134],[23.9,125],[24.2,100],[24.5,103],[24.7,101],[25,116],[25.3,131],[25.5,143],[25.8,144],[26.1,144],[26.3,141],[26.6,123],[26.8,109],[27.1,100],[27.4,102],[27.6,108],[27.9,115],[28.1,131],[28.4,139],[28.6,138],[28.9,135],[29.1,128],[29.4,114],[29.7,103],[29.9,102],[30.1,103],[30.4,111],[30.6,124],[30.9,135],[31.2,141],[31.4,139],[31.7,138],[31.9,127],[32.2,112],[32.4,105],[32.7,99],[32.9,101],[33.2,107],[33.5,112],[33.7,130],[34,141],[34.3,140],[34.5,137],[34.7,131],[35,118],[35.2,102],[35.5,98],[35.8,103],[36,107],[36.3,117],[36.5,138],[36.8,139],[37,138],[37.3,137],[37.5,134],[37.8,124],[38,110],[38.3,98],[38.6,95],[38.8,100],[39,110],[39.3,122],[39.6,133],[39.8,138],[40.1,137],[40.3,131],[40.6,121],[40.8,113],[41.1,95],[41.4,92],[41.7,101],[41.9,108],[42.2,125],[42.4,138],[42.7,139],[42.9,133],[43.2,130],[43.5,124],[43.7,110],[44,101],[44.2,99],[44.5,96],[44.7,95],[45,101],[45.2,111],[45.5,128],[45.7,134],[46,136],[46.2,131],[46.5,124],[46.7,115],[47,104],[47.2,100],[47.5,98],[47.8,100],[48,104],[48.3,106],[48.5,127],[48.8,141],[49,136],[49.3,136],[49.5,127],[49.8,130],[50,132],[50.3,111],[50.5,136]];
 const r=await ev(pg,async D=>{const sl=ms=>new Promise(r=>setTimeout(r,ms));const W=720,H=1280,U=150;
  const fr=a=>{const L=[];for(let i=0;i<33;i++)L.push({x:.5,y:.3,z:0,visibility:.9});const px=(i,x,y)=>L[i]={x:x/W,y:y/H,z:0,visibility:.9};const t=a*Math.PI/180;
   /* вид сбоку: плечо над тазом, локоть над плечом, кисть под углом a к плечу */
   for(const[s,e,w,h]of[[11,13,15,23],[12,14,16,24]]){px(s,360,500);px(h,360,900);px(e,360,500-U);px(w,360-U*Math.sin(t),500-U+U*Math.cos(t))}px(0,400,400);__chk.frame(L,null,W,H)};
  const at=t=>{let i=0;while(i<D.length-2&&D[i+1][0]<t)i++;const[a,b]=[D[i],D[i+1]];return a[1]+(b[1]-a[1])*Math.min(1,Math.max(0,(t-a[0])/(b[0]-a[0])))};
  for(let i=0;i<12;i++){fr(D[0][1]);await sl(30)}
  const t0=performance.now(),T0=D[0][0],T1=D[D.length-1][0];let t;while((t=T0+(performance.now()-t0)/1000*2)<T1){fr(at(t));await sl(30)}
  const still0=__chk.state().reps;for(let i=0;i<40;i++){fr(140+(i%2)*6);await sl(30)}
  return{reps:still0,still:__chk.state().reps-still0,log:__chk.log().map(x=>x.o[0][0]).join('')}},D);
 ok(r.reps>=11&&r.reps<=13,'трицепс: повторов '+r.reps+', в записи около 12');ok(r.still===0,'дрожание посчитано: '+r.still);ok(!/r/.test(r.log),'глубина красная на каждом повторе: '+r.log)});

await test('Тренер голосом 5.90: в тренировке говорит приложение, называет чего не видно, замечание только уверенное и не частит',async pg=>{
 const r=await ev(pg,async()=>{const L=[];const h=e=>{if(e.data&&e.data.say)L.push(e.data.say)};window.addEventListener('message',h);const f=document.createElement('iframe');f.src='../index.html?embed=1&ex=triceps';document.body.appendChild(f);
  await new Promise(r=>f.onload=r);const C=f.contentWindow.__chk,sl=ms=>new Promise(r=>setTimeout(r,ms)),W=720,H=1280,U=150;
  /* вид сбоку; tilt = насколько плечо (верх руки) ушло вперёд от вертикали, vis = уверенность точек */
  const fr=(a,tilt,vis)=>{const P=[];for(let i=0;i<33;i++)P.push({x:.5,y:.3,z:0,visibility:vis});const px=(i,x,y)=>P[i]={x:x/W,y:y/H,z:0,visibility:vis};const t=a*Math.PI/180,u=tilt*Math.PI/180;
   const ex=360+U*Math.sin(u),ey=500-U*Math.cos(u);for(const[s,e,w,hp]of[[11,13,15,23],[12,14,16,24]]){px(s,360,500);px(hp,360,900);px(e,ex,ey);px(w,ex+U*Math.sin(u+Math.PI-t),ey-U*Math.cos(u+Math.PI-t))}px(0,400,400);C.frame(P,null,W,H)};
  const reps=async(n,tilt,vis)=>{for(let i=0;i<10;i++){fr(160,tilt,vis);await sl(30)}for(let k=0;k<n;k++){for(let a=160;a>=70;a-=6){fr(a,tilt,vis);await sl(30)}for(let a=70;a<=160;a+=6){fr(a,tilt,vis);await sl(30)}for(let i=0;i<5;i++){fr(160,tilt,vis);await sl(30)}}};
  await reps(3,45,.9);await sl(100);const before=L.slice();/* до старта подхода тренер молчит */
  C.warn('');await reps(4,45,.52);await sl(100);const weak=L.slice();/* точки видны неуверенно: замечаний по повторам нет, только живая подсказка не чаще раза в 8 с */
  C.warn('Не видно: кисть. Отодвинь телефон дальше (2,5–3 м), чтобы тело было целиком в кадре.',5000);await sl(100);const lost=L.slice(weak.length);C.warn('');
  window.removeEventListener('message',h);const n=C.state().reps;f.remove();return{before,weak,lost,n}});
 ok(r.before.length===0,'тренер говорит до старта подхода: '+JSON.stringify(r.before));ok(r.n>=6,'повторы не посчитаны: '+r.n);
 ok(r.weak.length<=1&&r.weak.every(x=>/Локти к голове/.test(x)),'при неуверенных точках тренер частит или судит повторы: '+JSON.stringify(r.weak));
 ok(r.lost.length===1&&r.lost[0]==='Не вижу: кисть. Отодвинь телефон дальше','не назвал, чего не видно: '+JSON.stringify(r.lost));
 /* уверенные точки, одна и та же ошибка два повтора подряд: замечание звучит, но не на каждом повторе */
 const q=await ev(pg,async()=>{const L=[];const h=e=>{if(e.data&&e.data.say)L.push(e.data.say)};window.addEventListener('message',h);const f=document.createElement('iframe');f.src='../index.html?embed=1&ex=triceps';document.body.appendChild(f);
  await new Promise(r=>f.onload=r);const C=f.contentWindow.__chk,sl=ms=>new Promise(r=>setTimeout(r,ms)),W=720,H=1280,U=150;
  const fr=(a,tilt)=>{const P=[];for(let i=0;i<33;i++)P.push({x:.5,y:.3,z:0,visibility:.9});const px=(i,x,y)=>P[i]={x:x/W,y:y/H,z:0,visibility:.9};const t=a*Math.PI/180,u=tilt*Math.PI/180;
   const ex=360+U*Math.sin(u),ey=500-U*Math.cos(u);for(const[s,e,w,hp]of[[11,13,15,23],[12,14,16,24]]){px(s,360,500);px(hp,360,900);px(e,ex,ey);px(w,ex+U*Math.sin(u+Math.PI-t),ey-U*Math.cos(u+Math.PI-t))}px(0,400,400);C.frame(P,null,W,H)};
  C.warn('');for(let i=0;i<10;i++){fr(160,0);await sl(30)}
  /* плечо уходит вперёд только в нижней точке: живая подсказка не успевает, замечание даёт разбор повтора */
  for(let k=0;k<5;k++){for(let a=160;a>=70;a-=6){fr(a,a<90?45:0);await sl(30)}for(let a=70;a<=160;a+=6){fr(a,a<90?45:0);await sl(30)}for(let i=0;i<5;i++){fr(160,0);await sl(30)}}
  await sl(100);window.removeEventListener('message',h);const n=C.state().reps;f.remove();return{L,n}});
 ok(q.n===5,'повторов '+q.n);ok(q.L.length>=1&&q.L.length<=2&&q.L.every(x=>/Плечо гуляет/.test(x)),'замечание по технике: '+JSON.stringify(q.L))});

await test('Умная камера: ракурс спереди, завал коленей, темп опускания',async pg=>{
 await ev(pg,()=>{localStorage.setItem('fitai-ex','squat');localStorage.setItem('fitai-seen-squat','1')});await pg.goto(BASE.replace('/app/index.html','/index.html'));await pg.waitForTimeout(500);
 /* синтетический человек: 33 точки, вид спереди (kx=1) или сбоку (kx=.15); cave = завал коленей; dn/up = секунды вниз и вверх */
 const run=(o)=>ev(pg,async o=>{const W=720,H=1280,S=560;const fig=(th,cave)=>{const c=Math.cos(th),sn=Math.sin(th),T=.45;const w={};const set=(i,x,y,z)=>w[i]={x,y,z:z||0,visibility:1};
   const hipY=T*2*(1-c)+0;/* таз опускается */set(23,.1,hipY);set(24,-.1,hipY);set(11,.2,hipY-.5);set(12,-.2,hipY-.5);set(0,0,hipY-.68);
   for(const [h,k,a,he,to,sg] of [[23,25,27,29,31,1],[24,26,28,30,32,-1]]){const kx=sg*(.12-cave*sn);set(k,kx,hipY+T*c,-T*sn);set(a,sg*.13,hipY+2*T*c,0);set(he,sg*.13,hipY+2*T*c+.04,.03);set(to,sg*.15,hipY+2*T*c+.05,-.12)}
   set(13,.24,hipY-.25);set(14,-.24,hipY-.25);set(15,.24,hipY-.02);set(16,-.24,hipY-.02);for(let i=0;i<33;i++)if(!w[i])set(i,0,hipY-.68);
   const L=[],WL=[];for(let i=0;i<33;i++){const q=w[i];const x=o.kx===1?q.x:q.x*o.kx-q.z;L.push({x:.5+x*S/W,y:.42+q.y*S/H,z:0,visibility:1});WL.push({x:x,y:q.y,z:o.kx===1?q.z:q.x})}return[L,WL]};
  const sl=ms=>new Promise(r=>setTimeout(r,ms));const feed=async(th)=>{const[L,WL]=fig(th,o.cave);__chk.frame(L,WL,W,H);await sl(30)};
  for(let i=0;i<25;i++)await feed(0);
  for(let r=0;r<o.reps;r++){let t0=performance.now(),t;while((t=(performance.now()-t0)/1000)<o.dn)await feed(t/o.dn*.9);t0=performance.now();while((t=(performance.now()-t0)/1000)<o.up)await feed((1-t/o.up)*.9);for(let i=0;i<12;i++)await feed(0)}
  return{st:__chk.state(),log:__chk.log().map(x=>x.o.map(y=>y[0]+':'+y[1]).join(' | '))}},o);
 const a=await run({kx:1,cave:.16,dn:.45,up:.9,reps:2});
 ok(a.st.view==='front','ракурс не «спереди»: '+a.st.view);ok(a.st.reps===2,'повторов '+a.st.reps);ok(a.log.every(x=>/внутрь/.test(x)),'завал коленей не замечен: '+a.log[0]);ok(a.log.every(x=>/Бросаешь|медленнее/.test(x)),'быстрое опускание не замечено: '+a.log[0]);
 await ev(pg,()=>document.getElementById('bReset').click());const b=await run({kx:1,cave:0,dn:1.8,up:.9,reps:1});ok(b.st.reps===1&&/ровно/.test(b.log[0])&&/Опускание/.test(b.log[0])&&!/внутрь/.test(b.log[0]),'чистый повтор оценён неверно: '+b.log[0]);
 await ev(pg,()=>document.getElementById('bReset').click());const c=await run({kx:.15,cave:0,dn:1.6,up:.9,reps:1});ok(c.st.view==='side','ракурс не «сбоку»: '+c.st.view);ok(c.st.reps===1&&/Глубина/.test(c.log[0])&&!/ровно над стопами/.test(c.log[0]),'сбоку включились проверки вида спереди: '+c.log[0]);
 ok((await ev(pg,()=>__chk.tempo(.5,2.2,'curl')))[0][0]==='g','бицепс: опускание это обратная фаза')});

await test('Жим сидя лицом к камере: обе руки, без «встань боком» и без прогиба',async pg=>{
 await ev(pg,()=>{localStorage.setItem('fitai-ex','press');localStorage.setItem('fitai-seen-press','1')});await pg.goto(BASE.replace('/app/index.html','/index.html'));await pg.waitForTimeout(500);
 /* сидит лицом: плечи широко, локти в стороны; th 0 = руки вверху, 1 = гантели у плеч; lag = насколько правая рука отстаёт */
 const run=o=>ev(pg,async o=>{const W=720,H=1280;const fig=(a,b)=>{const L=[];for(let i=0;i<33;i++)L.push({x:.5,y:.3,z:0,visibility:1});const P=(i,x,y)=>L[i]={x,y,z:0,visibility:1};
   P(0,.5,.3);P(11,.62,.4);P(12,.38,.4);P(23,.56,.58);P(24,.44,.58);
   const arm=(sg,th,e,w)=>{P(e,.5+sg*(.18+.06*th),.30+.12*th);P(w,.5+sg*(.20+.04*th),.18+.12*th)};arm(1,a,13,15);arm(-1,b,14,16);return L};
  const sl=ms=>new Promise(r=>setTimeout(r,ms));const warns=new Set();const feed=async(a,b)=>{__chk.frame(fig(a,b),null,W,H);const w=document.getElementById('warn');if(w&&w.textContent)warns.add(w.textContent);await sl(30)};
  for(let i=0;i<25;i++)await feed(0,0);
  for(let r=0;r<o.reps;r++){for(const dir of [1,-1]){const t0=performance.now();let t;while((t=(performance.now()-t0)/1000)<1.4){const k=dir>0?t/1.4:1-t/1.4;await feed(k,Math.max(0,Math.min(1,k-o.lag*dir)))}}for(let i=0;i<12;i++)await feed(0,0)}
  return{st:__chk.state(),log:__chk.log().map(x=>x.o.map(y=>y[0]+':'+y[1]).join(' | ')),warns:[...warns]}},o);
 const a=await run({reps:2,lag:0});
 ok(a.st.view==='front','ракурс не «спереди»: '+a.st.view);ok(a.st.reps===2,'повторов '+a.st.reps+' '+JSON.stringify(a.log));ok(!a.warns.some(w=>/боком/.test(w)),'просит встать боком: '+a.warns);
 ok(a.log.every(x=>/Амплитуда полная/.test(x)&&/Руки идут ровно/.test(x)&&!/прогиб/i.test(x)),'ровный жим оценён неверно: '+a.log[0]);
 await ev(pg,()=>document.getElementById('bReset').click());const b=await run({reps:1,lag:.5});ok(b.st.reps===1&&/неровно/.test(b.log[0]),'отстающая рука не замечена: '+b.log[0])});
await test('Хранение: IndexedDB, восстановление без localStorage, переполнение, авто-копии',async pg=>{
 await pg.waitForTimeout(300);await ev(pg,()=>{S.meas.push({date:'2026-12-01',weight:101});save()});await pg.waitForTimeout(400);
 ok(await ev(pg,async()=>JSON.parse(await DBS.get('state')).meas.length===1),'состояние не попало в IndexedDB');
 ok((await ev(pg,()=>DBS.snaps())).length===1,'нет авто-копии дня');
 /* localStorage стёрт: данные возвращаются из IndexedDB, мастер не показывается */
 await ev(pg,()=>localStorage.clear());await pg.reload();await pg.waitForTimeout(700);
 ok(await ev(pg,()=>S.meas.length===1&&S.meas[0].weight===101),'данные не восстановились из IndexedDB');ok(!(await pg.isVisible('#onb')),'после восстановления открылся мастер');
 /* localStorage переполнен: сохраняется только в IndexedDB и после перезапуска всё на месте */
 await ev(pg,()=>{const o=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='podhod-v2')throw new Error('QuotaExceededError');return o.call(this,k,v)};S.meas.push({date:'2026-12-02',weight:100.5});save()});await pg.waitForTimeout(400);
 ok(await ev(pg,()=>localStorage.getItem('podhod-idb')==='1'&&!document.getElementById('toast').classList.contains('on')),'переполнение не обработано');
 await pg.reload();await pg.waitForTimeout(700);ok(await ev(pg,()=>S.meas.length===2),'после переполнения данные потерялись: '+await ev(pg,()=>S.meas.length));
 ok(await ev(pg,()=>!localStorage.getItem('podhod-idb')&&JSON.parse(localStorage.getItem('podhod-v2')).meas.length===2),'быстрая копия не вернулась');
 /* авто-копия прошлого дня с одним замером: возвращаемся к ней */
 await ev(pg,async()=>{const o=JSON.parse(JSON.stringify(S));o.meas=o.meas.slice(0,1);await DBS.put('snap:2026-12-10',JSON.stringify(o))});
 await pg.click('nav [data-v=me]');await ev(pg,()=>meOpen('all'));await pg.click('#snapBtn');await pg.waitForSelector('#sheet [data-snap]');ok(await pg.locator('#sheet [data-snap]').count()===2,'в списке не две копии: '+await pg.locator('#sheet [data-snap]').count());await pg.click('#sheet [data-snap="snap:2026-12-10"]');await pg.click('#askY');await pg.waitForTimeout(400);
 ok(await ev(pg,()=>S.meas.length===1),'авто-копия не вернула данные')});

/* запись еды через справочник: позиция (создаётся при надобности) → плитка → количество → «Записать» */
async function recAdd(pg,n,k,p,o={}){await ev(pg,([n,k,p,o])=>{if(!o.keepRef){const L=refState();const r=L.find(q=>fnorm(q.n)===fnorm(n));const v={id:uid(),n,k,p,f:o.f||0,c:o.c||0,g:o.g||100,kind:o.kind||'d',auto:o.auto?1:undefined};if(r)Object.assign(r,v);else L.unshift(v);save()}},[n,k,p,o]);
 if(!o.noOpen){await ev(pg,()=>{closeSheet();foodEdit(-1)})}await pg.fill('#rcpQ',n);await pg.click(`#rcpL [data-rcp="${n}"]`);if(o.a!=null)await pg.fill('#recA',String(o.a));if(o.t){await pg.fill('#feT',o.t)}if(o.ml)await pg.click(`#feMl [data-ml=${o.ml}]`);if(!o.keep)await pg.click('#feOk')}
await test('Питание: еда, вода, цели, частое, плитка на Главной',async pg=>{await mode(pg,'tabs');
 await pg.click('nav [data-v=hl]');await pg.click('#homeFood');ok(await pg.isVisible('#v-eat #fdAdd')&&(await pg.getAttribute('nav [data-v=eat]','class')).includes('on'),'питание не открылось');
 await pg.click('#fdAdd');ok(await pg.isVisible('#rcpQ'),'«+ Еда» не открыло выбор из справочника');await recAdd(pg,'Гречка с курицей',450,35,{noOpen:1,a:100});
 await pg.click('#fdW');await pg.click('#food [data-fw="500"]');
 let r=await ev(pg,()=>foodSum());ok(r.kcal===450&&r.p===35&&r.water===750,'сумма дня неверная: '+JSON.stringify(r));
 await pg.click('#fdAdd');ok(await pg.locator('#rcpL [data-rcp="Гречка с курицей"]').count()===1,'частое не показано в выборе');await pg.click('#rcpL [data-rcp="Гречка с курицей"]');ok(await ev(pg,()=>foodSum().n)===1&&!(await pg.locator('#sheetIn #feN,#sheetIn #feK').count()),'выбор добавил сразу или есть ручные поля');await pg.click('#feOk');r=await ev(pg,()=>foodSum());ok(r.kcal===900&&r.n===2,'повтор не добавил: '+JSON.stringify(r));
 await recAdd(pg,'Плов',100,5,{keep:1,a:100});const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAFElEQVR4nGP8z8DAwMDAxAADgxMAACQBAQ8U3ZkYAAAAAElFTkSuQmCC','base64');await pg.setInputFiles('#recPhF2',{name:'a.png',mimeType:'image/png',buffer:png});await pg.waitForSelector('#recPh img');await pg.click('#feOk');
 await pg.waitForSelector('#food .fiph');r=await ev(pg,()=>{const x=foodDay(FD).items.find(i=>i.n==='Плов');const o={ph:String(x.ph||''),th:snapTh(x.ph).slice(0,10),srv:JSON.stringify(forServer()).includes('data:image')};x.kcal=0;foodDay(FD).items=foodDay(FD).items.filter(i=>i!==x);save();renderFood();return o});ok(r.ph.startsWith('m')&&r.th.startsWith('data:image')&&!r.srv,'фото блюда: '+JSON.stringify(r));
 await pg.click('#food [data-fi="1"]');await pg.click('#feDel');await pg.click('#askY');ok((await ev(pg,()=>foodSum())).kcal===450,'удаление не сработало');
 const g=await ev(pg,()=>foodGoals());ok(g.kcal>=1200&&g.kcal<=4000&&g.p>=60&&g.water>=1500,'цели по умолчанию странные: '+JSON.stringify(g));
 await pg.click('#fdGoals');await pg.fill('#fgK','2000');await pg.click('#fgOk');ok((await ev(pg,()=>foodGoals())).kcal===2000,'своя цель не сохранилась');
 await pg.click('#fdPrev');ok((await pg.innerText('#food')).includes('Пока пусто'),'вчера не пусто');await pg.click('nav [data-v=sum]');ok((await pg.innerText('#sumPage [data-blk=food]')).includes('450'),'сводка не показывает питание');await pg.click('nav [data-v=hl]');
 ok(/450 из 2\s000/.test(await pg.innerText('#homeFood')),'плитка не показывает итог: '+await pg.innerText('#homeFood'));
 const m=await ev(pg,()=>{const a={food:{days:{'2026-12-01':{items:[{id:'a',n:'A',kcal:100}],water:500}}}},b={food:{days:{'2026-12-01':{items:[{id:'a',n:'A',kcal:100},{id:'b',n:'B',kcal:200}],water:250}}}};const x=merge(a,b).food.days['2026-12-01'];return[x.items.length,x.water]});
 ok(m[0]===2&&m[1]===500,'слияние питания теряет записи: '+m)});

await test('Сон: дубли из двух источников не складываются, сон не длиннее ночи',async pg=>{
 const r=await ev(pg,()=>{const A={startDate:'2026-12-15T22:31:00',endDate:'2026-12-16T06:16:00',value:465,stages:[{stage:'deep',durationMinutes:107},{stage:'light',durationMinutes:335},{stage:'awake',durationMinutes:3}]};
  const dup=hcParseSleep([A,JSON.parse(JSON.stringify(A)),{startDate:'2026-12-15T22:40:00',endDate:'2026-12-16T06:10:00',value:450}]);
  const nap=hcParseSleep([A,{startDate:'2026-12-16T14:00:00',endDate:'2026-12-16T15:10:00',value:70}]);
  const over=hcParseSleep([{startDate:'2026-12-15T23:00:00',endDate:'2026-12-16T06:00:00',value:420,stages:[{stage:'deep',durationMinutes:300},{stage:'light',durationMinutes:540}]}]);
  return{dup:dup[0],n:dup.length,nap:nap[0].min,over:over[0].min}});
 ok(r.n===1&&r.dup.min===442&&r.dup.deep===107&&r.dup.light===335,'дубли сложились: '+JSON.stringify(r.dup));ok(r.nap===442+70,'дневной сон потерялся: '+r.nap);ok(r.over<=420,'сон длиннее ночи: '+r.over)});

await test('Вкладка «Здоровье»: кольца, цели, сводка, все карточки открываются',async pg=>{await mode(pg,'tabs');
 await pg.click('nav [data-v=hl]');ok(await pg.locator('#healthBox .hlr svg [data-ring]').count()===3,'нет колец');ok(await pg.locator('#healthBox .hcd').count()>=7,'мало карточек');
 await pg.click('#healthBox .hl3 [data-hc=kcal]');ok((await pg.innerText('#met')).includes('Основной обмен'),'калории не открылись');await pg.click('#mtBack');
 await pg.click('#healthBox [data-hx=steps]');ok(await pg.isVisible('#met.on'),'шаги не открылись');await pg.click('#mtBack');
 await pg.click('#healthBox [data-hx=min]');ok((await pg.innerText('#met')).includes('Активность'),'минуты не открылись');await pg.click('#mtBack');
 await pg.click('#hlSum');ok((await pg.innerText('#met')).includes('Сводка о здоровье'),'сводка не открылась');await pg.click('#mtBack');
 for(const k of await pg.locator('#healthBox [data-hn]').evaluateAll(b=>b.map(x=>x.dataset.hn))){await pg.click(`#healthBox [data-hn=${k}]`);ok(await pg.isVisible('#sheet #hnGo'),'пустая карточка не объясняет: '+k);await ev(pg,()=>closeSheet())}
 await pg.click('#hlGoalsB');await pg.fill('#hgS','6000');await pg.click('#hgOk');ok((await pg.innerText('#healthBox .hl3')).replace(/\s/g,'').includes('/6000'),'цель шагов не применилась');
 await pg.click('#healthBox [data-hgo=rec]');ok(await pg.isVisible('#v-rec'),'мышцы не открылись');await pg.click('nav [data-v=hl]');
 await pg.click('#healthBox [data-body]');ok(await pg.isVisible('#met.on')&&(await pg.innerText('#met')).includes('Тело'),'вес не открыл экран «Тело»')});

await test('Личные разделы: самочувствие, цикл, близость включаются в настройках',async pg=>{await mode(pg,'tabs');
 await pg.click('nav [data-v=hl]');ok(await pg.isVisible('#healthBox [data-blk=mood]'),'нет карточки самочувствия');ok(await pg.locator('#healthBox [data-life=cycle].hcd,#healthBox [data-life=intim].hcd').count()===0,'личные разделы видны без включения');
 await pg.click('#healthBox [data-blk=mood] [data-mood=happy]');await pg.click('#healthBox [data-blk=mood] [data-mood=tired]');ok(await ev(pg,()=>S.life.mood.length===2&&moodDay(today()).n===2),'отметки не записались');
 await pg.click('#healthBox [data-blk=mood] [data-life=mood]');ok(await pg.isVisible('#life.on .lcal')&&(await pg.locator('#life .mdg [data-mood]').count())>=14,'нет экрана самочувствия');
 await pg.click('#life .mdg [data-mood=energy]');ok(await ev(pg,()=>S.life.mood.length===3),'отметка с экрана');await pg.click('#life [data-mdel]');ok(await ev(pg,()=>S.life.mood.length===2),'отметка не убралась');await pg.click('#lfBack');
 ok(await pg.isVisible('#healthBox [data-cyask="1"]'),'нет предложения цикла');ok((await pg.innerText('#healthBox [data-blk=cyask]')).includes(await ev(pg,()=>S.profile.sex==='f')?'Вести календарь':'партнёрши'),'текст предложения');
 await pg.click('#healthBox [data-cyask="1"]');ok(await pg.isVisible('#life.on #cyNow')&&await ev(pg,()=>S.settings.mods.cycle===true&&S.settings.mods.partner===(S.profile.sex!=='f')),'цикл не включился');
 ok((await pg.innerText('#life')).includes('не способ контрацепции'),'нет оговорки');
 await ev(pg,()=>{S.life.cycle.periods=[{s:dAgo(60),e:dAgo(56)},{s:dAgo(32),e:dAgo(28)}];LFS.ym=today().slice(0,7);renderLife()});
 let I=await ev(pg,()=>{const i=cyInfo();return{len:i.len,dur:i.dur,late:i.late,day:i.day,ph:i.phase}});ok(I.len===28&&I.dur===5&&I.late===4&&I.ph==='Задержка','расчёт цикла: '+JSON.stringify(I));ok((await pg.innerText('#cyBig')).includes('Задержка 4'),'задержка не показана');
 await pg.click('#cyNow');I=await ev(pg,()=>{const i=cyInfo();return{on:i.on,day:i.day,n:i.P.length,len:i.len}});ok(I.on&&I.day===1&&I.n===3&&I.len===30,'начало не отмечено: '+JSON.stringify(I));
 await pg.click('#cyDay');ok(await pg.locator('#sheetIn #cyS').count()===0&&await pg.locator('#sheetIn .cysy').count()===10,'в шторке самочувствия лишние кнопки начала');await pg.click('#sheetIn [data-cyp="3"]');await pg.click('#sheetIn [data-cys=cramp]');await pg.click('#cyOk');ok(await ev(pg,()=>{const x=S.life.cycle.days[today()];return x&&x.pain===3&&x.sym[0]==='cramp'}),'боль и симптомы не записались');
 await pg.click('#cyNow');ok(await ev(pg,()=>S.life.cycle.periods.slice(-1)[0].e===today()),'конец не отмечен');await pg.click('#lfBack');
 await ev(pg,()=>{S.life.cycle.periods=[{s:dAgo(18),e:dAgo(15)}];openLife('cycle')});await pg.click('#cySet');for(let i=0;i<3;i++)await pg.click('#sheetIn [data-cyc=len][data-v="1"]');await pg.click('#cySetOk');
 I=await ev(pg,()=>{const i=cyInfo();return{len:i.len,next:i.next,ovu:i.ovu,ph:i.phase,exp:[dShiftL(dAgo(18),31),dShiftL(dAgo(18),17)],man:S.life.cycle.manual}});ok(I.len===31&&I.next===I.exp[0]&&I.ovu===I.exp[1]&&I.man===true,'своя длина цикла: '+JSON.stringify(I));ok(I.ph.includes('Овуляция'),'день 19 из 31 должен быть в фертильном окне: '+I.ph);
 await pg.click('#cyPast');await pg.fill('#cpS',await ev(pg,()=>dAgo(49)));await pg.fill('#cpE',await ev(pg,()=>dAgo(45)));await pg.click('#cpOk');await pg.click('#sheetIn [data-close]');ok(await ev(pg,()=>S.life.cycle.periods.length===2&&S.life.cycle.periods[0].e===dAgo(45)),'прошлые месячные не добавились');
 await pg.click('#life [data-cyset]');await pg.click('#cyAuto');await pg.click('#cySetOk');ok(await ev(pg,()=>cyInfo().len===31&&!S.life.cycle.manual),'по отметкам: '+await ev(pg,()=>cyInfo().len));
 await ev(pg,()=>{S.life.cycle.periods.push({s:today(),e:today()});S.life.cycle.manual=false;renderLife()});await pg.click('#lfBack');
 ok(await pg.isVisible('#healthBox .hcd[data-life=cycle]'),'нет карточки цикла');
 await ev(pg,()=>{window.STG_ALL=true;openFull('stg');renderSet()});await pg.click('#lifeCard [data-lmod=intim]');ok(await ev(pg,()=>S.settings.mods.intim===true),'близость не включилась');await ev(pg,()=>closeFull('stg'));
 await pg.click('#healthBox .hcd[data-life=intim]');await pg.click('#inAdd');await pg.click('#sheetIn [data-inf="5"]');await pg.click('#sheetIn [data-inc=pn][data-v="1"]');await pg.fill('#inDur','30');await pg.click('#inOk');
 const r=await ev(pg,()=>{const x=S.life.intim[0];return{x,k:intimKcal(x),b0:dayBurn().total}});ok(r.x.type==='sex'&&r.x.feel===5&&r.x.n===1&&r.x.pn===2&&r.x.dur===30&&r.x.d&&r.x.t,'запись: '+JSON.stringify(r.x));ok(r.k>50&&r.k<300,'ккал '+r.k);
 ok((await pg.innerText('#inBig'))==='1','счётчик за период');await pg.click('#inKc');ok(await ev(pg,b0=>dayBurn().total===b0+intimKcal(S.life.intim[0])&&dayBurn().intim>0,r.b0),'ккал не добавились к расходу');
 await pg.click('#life [data-inid]');await pg.click('#sheetIn [data-int=solo]');await pg.click('#inOk');ok(await ev(pg,()=>S.life.intim.length===1&&S.life.intim[0].type==='solo'&&S.life.intim[0].pn===undefined),'правка записи');
 await pg.click('#life [data-inid]');await pg.click('#inDel');ok(await ev(pg,()=>S.life.intim.length===0),'запись не удалилась');await pg.click('#lfBack');
 await pg.click('nav [data-v=sum]');ok(await pg.isVisible('#sumPage [data-blk=mood]')&&await pg.isVisible('#sumPage [data-blk=life] [data-life=cycle]')&&await pg.isVisible('#sumPage [data-blk=life] [data-life=intim]'),'нет блоков на сводке');
 ok(await ev(pg,()=>{const a={life:{mood:[{id:'a',d:'2026-01-01',t:'10:00',m:'ok'}],intim:[],cycle:{periods:[]}}},b={life:{mood:[{id:'b',d:'2026-01-02',t:'10:00',m:'sad'}],intim:[{id:'i',d:'2026-01-02',t:'1'}],cycle:{periods:[{s:'2026-01-01'}]}}};const base=JSON.parse(JSON.stringify(S));const m=merge(Object.assign({},base,b),Object.assign({},base,a));return m.life.mood.length===2&&m.life.intim.length===1}),'слияние теряет личные записи');
 await ev(pg,()=>{S.settings.mods={mood:false,cycle:false,intim:false,cycleAsked:true};save();render()});ok(await pg.locator('#sumPage [data-blk=mood],#sumPage [data-blk=life]').count()===0,'выключенные разделы видны');});
await test('Достижения: значок растёт по уровням',async pg=>{
 await ev(pg,()=>{show('me');meOpen('hist')});const n0=await ev(pg,()=>S.hist.length);const lv=await ev(pg,()=>achFam(ACH_FAM[0],Object.assign({bestStreak:0},totals())));
 ok(lv.lv===(n0>=500?6:n0>=250?5:n0>=100?4:n0>=50?3:n0>=10?2:n0>=1?1:0),'уровень '+JSON.stringify(lv)+' при '+n0);
 const t0=await pg.innerText('#achBox [data-fam=w]');ok(t0.includes(lv.lv+'/6'),'нет уровня на значке: '+t0);ok((await pg.innerText('#achBox [data-fam=mood]')).includes('0/4'),'самочувствие не с нуля');
 await ev(pg,()=>{lifeState();for(let i=0;i<50;i++)S.life.mood.push({id:'q'+i,d:today(),t:'10:00',m:'ok'});renderMe()});
 const t1=await pg.innerText('#achBox [data-fam=mood]');ok(t1.includes('2/4')&&t1.includes('50 отметок состояния')&&t1.includes('50 из 200'),'значок не вырос: '+t1);
 await pg.click('#achBox [data-fam=mood]');const s=await pg.innerText('#sheetIn');ok(s.includes('уровень 2 из 4')&&s.includes('200 отметок')&&s.includes('500 отметок'),'нет списка уровней: '+s.slice(0,200));});
await test('Восстановление: фигура по телосложению и зоны мышц',async pg=>{
 await ev(pg,()=>{S.profile.sex='m';S.profile.height=181;S.meas=[{date:today(),weight:98,fat:28}];show('rec')});ok(await ev(pg,()=>document.querySelector('#bodyMap .bm').dataset.bd)==='m9','фигура '+await ev(pg,()=>document.querySelector('#bodyMap .bm').dataset.bd));
 ok(await ev(pg,()=>[...document.querySelectorAll('#bodyMap .bdf img')].map(i=>i.getAttribute('src')).join())==='img/bd/mf9.webp,img/bd/mb9.webp','картинки фигуры');
 ok(await pg.innerText('#bodyMap .bdcap')==='Телосложение: плотное','подпись типа: '+await pg.innerText('#bodyMap .bdcap'));
 await ev(pg,()=>{S.meas=[{date:today(),weight:72,fat:11}];renderRec()});ok(await ev(pg,()=>bdType().n)===3,'худой атлет: '+await ev(pg,()=>bdType().n));
 await ev(pg,()=>{S.profile.sex='f';S.profile.height=165;S.meas=[{date:today(),weight:60,fat:27}];renderRec()});ok(await ev(pg,()=>document.querySelector('#bodyMap .bm').dataset.bd)==='f2','женская фигура');
 /* 6.17: тип для картинки и слово в «Составе тела» считаются одним расчётом */
 for(const [w,f] of [[98,28],[72,11],[80,20],[60,30],[110,35]]){const r=await ev(pg,([w,f])=>{S.profile.sex='m';S.meas=[{date:today(),weight:w,fat:f}];return[bdName(),compLast().c.type]},[w,f]);ok(r[0]===r[1],'тип расходится: '+r)}
 await ev(pg,()=>{S.profile.sex='f'});
 await ev(pg,()=>{S.meas=[];renderRec()});ok(await ev(pg,()=>bdType().n)===5,'без данных средняя');
 ok(await ev(pg,async()=>{const r=await fetch('img/bd/fb9.webp');return r.ok}),'файл фигуры не найден');
 await pg.locator('#bodyMap [data-m=glutes]').first().click({force:true});ok((await pg.innerText('#sheet.on h2')).includes('Ягодиц'),'не открылась мышца');});
await test('Питание: показатели нажимаются и открывают подробный экран',async pg=>{
 await ev(pg,()=>{S.food={days:{},goals:{},fav:[]};FD=today();[['Плов',650,22,28,75,350],['Куриная грудка',200,38,4,0,170]].forEach(a=>foodAdd({n:a[0],kcal:a[1],p:a[2],f:a[3],c:a[4],g:a[5]}));foodDay(dAgo(1)).items.push({id:'z',t:'12:00',n:'Обед',kcal:9000,p:90,f:80,c:300});save();show('eat')});
 ok(await pg.locator('#food [data-fnut]').count()===5,'строк показателей не 5');await pg.click('#food [data-fnut=kcal]');ok(await pg.isVisible('#fnut.on #fnBig'),'экран не открылся');
 ok((await pg.innerText('#fnBig')).replace(/\s/g,'')==='850'&&(await pg.innerText('#fnSt'))===(new Date().getHours()>=20?'недостаточно':'день идёт'),'калории: '+await pg.innerText('#fnBig')+' '+await pg.innerText('#fnSt'));
 const t=await pg.innerText('#fnut');ok(t.includes('Что съедено')&&t.includes('Плов')&&t.includes('дневная норма')&&t.includes('расход за день')&&t.includes('Из чего калории')&&t.includes('Подсказки'),'нет разделов');
 ok((await pg.innerText('#fnList [data-fni]:first-child')).includes('Плов'),'сортировка по вкладу');
 await pg.click('#fnut [data-fnk=p]');ok((await pg.innerText('#fnBig'))==='60'&&(await pg.innerText('#fnut')).includes('Чем добрать белок')&&(await pg.innerText('#fnList [data-fni]:first-child')).includes('Куриная'),'белок');
 await pg.click('#fnut [data-fnr="0"]');ok(await pg.isVisible('#sheet.on #feOk')&&+(await pg.inputValue('#recA'))>0,'продукт из подсказки не открыл добавление');await pg.click('#feOk');ok(await ev(pg,()=>foodDay(today()).items.length===3),'продукт не добавился');ok((await pg.innerText('#fnBig'))!=='60','экран не обновился');
 await pg.click('#fnList [data-fni]');ok(await pg.isVisible('#sheet.on #feDel'),'запись не открылась');await pg.click('#sheetIn [data-close]');
 await pg.click('#fnPrev');ok((await pg.innerText('#fnut')).includes('Обед'),'вчера');await pg.click('#fnut [data-fnk=kcal]');ok((await pg.innerText('#fnSt'))==='перебор','перебор не показан');await pg.click('#fnNext');
 await pg.click('#fnut [data-fnk=water]');await pg.click('#fnut [data-fnw="500"]');ok((await pg.innerText('#fnBig'))==='500','вода');await pg.click('#fnGoal');ok(await pg.isVisible('#sheet.on'),'цели не открылись');await pg.click('#sheetIn [data-close]');
 await pg.click('#fnBack');ok(!(await pg.isVisible('#fnut.on'))&&await pg.isVisible('#food'),'назад');});
await test('Картинки упражнений в два кадра и жест обновления',async pg=>{
 await ev(pg,()=>{openEx('squat')});ok(await pg.isVisible('#exAnim img.exani')&&await pg.locator('#exMode [data-md=g]').count()===0,'анимация не заменила картинку');ok(await ev(pg,async()=>(await fetch('img/ex/crunch-0.webp')).ok),'нет файла кадра');
 
 /* с 6.22 у всех встроенных упражнений есть анимация: если упражнения без картинки нет, на время проверки убираем анимацию у «Молотков» */const nid=await ev(pg,()=>{const e=allEx().find(e=>hasAnim(e)&&!EX_ANI.has(e.id)&&!EX_ART.has(e.id));if(e)return e.id;EX_ANI.delete('hammer');window.__noAn=1;return 'hammer'});await ev(pg,id=>{window.M3D_OFF=true;openEx(id)},nid);ok(await pg.locator('#exAnim svg').count()===1,'без 3D и картинки должна быть схема');await ev(pg,()=>{window.M3D_OFF=false;if(window.__noAn){EX_ANI.add('hammer');delete window.__noAn}});await ev(pg,()=>{closeFull('exd');show('lib')});ok(await pg.locator('#v-lib img.exart').count()>=10,'нет миниатюр');
 await ev(pg,()=>show('hl'));const r=await ev(pg,async()=>{window.__r=0;const o=render;render=function(){window.__r++;return o.apply(this,arguments)};const d=await refreshAll();return{n:window.__r,d}});ok(r.n>=1&&Array.isArray(r.d),'обновление не сработало');
 ok(await ev(pg,async()=>{const ev1=(t,y)=>document.dispatchEvent(new TouchEvent(t,{touches:t==='touchend'?[]:[new Touch({identifier:1,target:document.body,clientY:y})],bubbles:true}));window.scrollTo(0,0);window.__r=0;ev1('touchstart',100);ev1('touchmove',180);ev1('touchmove',260);ev1('touchend',260);await new Promise(q=>setTimeout(q,300));return window.__r>=1}),'жест не обновил');});
await test('3D-фигура упражнения: модель, поза, пауза, скорость, М и Ж',async pg=>{
 ok(await ev(pg,async()=>(await fetch('img/3d/male.json')).ok&&(await fetch('img/3d/female.bin')).ok&&(await fetch('lib/three.module.min.js')).ok),'нет файлов модели');
 const d=await ev(pg,async()=>{const D=await M3D.data('m');return{n:D.j.n,b:D.j.bones.length,m:D.j.morph.length,mus:D.j.mus.length,q:[...new Set(D.mu)].length}});ok(d.n>10000&&d.b===20&&d.m===5&&d.q>=14,'данные модели: '+JSON.stringify(d));
 ok(JSON.stringify(await ev(pg,()=>{const q=M3D.dirs(POSE.squat[1]);return[q.torso.length,!!q.L.ul,!!q.R.ll]}))==='[3,true,true]','направления костей');
 if(!(await ev(pg,()=>M3D_OK()))){part('3D-фигура: в браузере нет WebGL, проверены только данные');return}
 await ev(pg,()=>{openEx('squat')});ok(await pg.locator('#exMode [data-md="3"]').count()===0,'3D не скрыто');await ev(pg,()=>{window.EX_ALL=window.M3D_SHOW=true;openEx('squat')});await pg.click('#exMode [data-md="3"]');await pg.waitForFunction(()=>M3D.cur&&document.querySelector('#exAnim canvas')&&document.querySelector('#exAnim .m3c'),null,{timeout:15000});
 const a=await ev(pg,async()=>{const s=M3D.cur;s.paused=true;s.ph=0;await new Promise(r=>setTimeout(r,120));const y0=s.bones[0].position.y;s.ph=.5;await new Promise(r=>setTimeout(r,120));return{y0,y1:s.bones[0].position.y,sex:s.sex}});ok(a.y0-a.y1>2,'таз в приседе не опустился: '+JSON.stringify(a));
 await pg.click('#exAnim [data-m3=speed]');ok(await ev(pg,()=>M3D.cur.speed)===.5,'скорость');await pg.click('#exAnim [data-m3=pause]');ok(await ev(pg,()=>M3D.cur.paused)===false,'пауза');
 await pg.click('#exAnim .m3c button:nth-of-type(2)');await pg.waitForFunction(()=>M3D.cur&&M3D.cur.sex==='f',null,{timeout:15000});
 await pg.click('#exMode [data-md=a]');ok(await ev(pg,()=>!M3D.cur)&&await pg.locator('#exAnim svg').count()===1,'схема-запас не открылась');
 await pg.click('#exMode [data-md="3"]');await pg.waitForFunction(()=>M3D.cur,null,{timeout:15000});await ev(pg,()=>closeFull('exd'));ok(await ev(pg,()=>!M3D.cur),'3D не остановилось при закрытии');});
await test('Напитки, время приёма, блюда в избранном, напоминания',async pg=>{
 await ev(pg,()=>{S.food={days:{},goals:{},fav:[],star:[{id:'x',t:'p',n:'Манты',k:225,p:10,f:9,c:25,g:250}]};FD=today();save();show('eat')});
 ok(await ev(pg,()=>{const q=foodState().star[0];return q.t==='d'&&q.kcal===563}),'манты не стали блюдом');
 ok(await ev(pg,()=>foodFind('редбулл').some(x=>x.n==='Энергетик')&&foodFind('red bull').length>0&&foodFind('американо').length>0),'поиск напитков');
 ok(await pg.locator('#food [data-fdr]').count()===0&&await pg.locator('#food [data-fdn]').count()===0,'ряд напитков или «Другой напиток» остался');ok(await ev(pg,()=>{const b=[...document.querySelectorAll('#food [data-blk]')].map(e=>e.dataset.blk);return b.indexOf('star')>=0&&b.indexOf('star')<b.indexOf('add')}),'избранное не выше кнопок записи');ok(await pg.locator('#food [data-fst=n]').count()===1&&await pg.locator('#food [data-fst=m]').count()===0,'нет вкладки «Напитки» или остались «Приёмы»');await ev(pg,()=>foodDrink(0));
 ok(await pg.isVisible('#sheet.on #feT')&&(await pg.innerText('#recU')).includes('мл'),'напиток: нет времени или мл');
 await pg.fill('#feT','07:15');await pg.click('#feOk');ok(await ev(pg,()=>{const i=foodDay(today()).items;return i.length===1&&i[0].t==='07:15'&&/Кофе/.test(i[0].n)}),'время не сохранилось');
 await ev(pg,()=>foodEdit(-1,null));await pg.fill('#rcpQ','Манты');await pg.click('#rcpL [data-rcp="Манты"]');ok((await pg.innerText('#recStar'))==='★','звёздочка не показывает избранное');await pg.fill('#feT','13:40');await pg.click('#feOk');
 ok(await ev(pg,()=>{FST='d';renderFood();return foodDay(today()).items[1].t==='13:40'&&/Манты/.test(document.querySelector('#food [data-blk=star]').innerText)}),'блюдо не в «Блюдах» избранного');
 const r=await ev(pg,()=>{const R=remState();R.food.on=true;R.food.late=30;R.water.on=true;R.weigh.on=true;R.mood.on=true;const n=new Date();const at=new Date(n.getFullYear(),n.getMonth(),n.getDate(),6,0);const L=remPlan(at);
  return{b:L.some(x=>x.id===500),l:L.some(x=>x.id===501),d:L.some(x=>x.id===502),tom:L.some(x=>x.id===510),far:L.some(x=>x.id===630),w:L.filter(x=>x.id>=300&&x.id<400).length,wg:L.some(x=>x.id===400),m:L.some(x=>x.id===410),sl:remSlots().map(s=>s.n).join()}});
 ok(!r.b&&!r.l&&r.d&&r.tom&&r.far,'записанные приёмы не пропущены: '+JSON.stringify(r));ok(r.w===7&&r.wg&&r.m&&r.sl==='Завтрак,Обед,Ужин','план воды/веса: '+JSON.stringify(r));
 await ev(pg,()=>{window.STG_ALL=true;openSettings()});ok(await pg.isVisible('#stg.on #remCard'),'нет настроек напоминаний');
 await pg.click('#remCard [data-rtg=water]');ok(await ev(pg,()=>S.settings.rem.water.on===false),'переключатель воды');await pg.click('#remAdd');ok(await ev(pg,()=>S.settings.rem.food.t.length===4),'приём не добавился');
 await pg.click('#remCard [data-rdel="3"]');await pg.fill('#remCard [data-rset="ft.0"]','08:10');await pg.dispatchEvent('#remCard [data-rset="ft.0"]','change');ok(await ev(pg,()=>S.settings.rem.food.t.join()==='08:10,13:30,19:30'),'время приёма не меняется');
});
await test('Карточка тренировки: картинки и мышцы нажимаются',async pg=>{
 await ev(pg,()=>{selDay=Object.keys(S.week).map(Number).find(d=>S.week[d]);show('home')});
 ok(await pg.locator('#v-home .exr[data-ex] .th').count()>0&&await pg.locator('#v-home [data-msh]').count()>0,'нет нажимаемых картинок');
 await pg.click('#v-home [data-msh]');ok(await pg.isVisible('#sheet.on'),'мышца не открылась');await ev(pg,()=>closeSheet());
 await pg.click('#v-home .exr[data-ex] .th >> nth=0');ok(await pg.isVisible('#exd.on'),'упражнение не открылось');
});
await test('Гифка упражнения и значки цикла',async pg=>{
 await ev(pg,()=>openEx('bench'));ok(await pg.isVisible('#exAnim img.exani')&&await pg.locator('#exMode [data-md=v].on').count()===1,'гифка не показана первой');
 ok(await ev(pg,async()=>(await fetch('img/an/bench.webp')).ok&&(await fetch('img/cy/cramp.webp')).ok&&(await fetch('img/cy/sick.webp')).ok),'нет файлов');
 ok(await pg.locator('#exMode [data-md=a],#exMode [data-md=p]').count()===0&&await pg.locator('#exMode [data-md=g]').count()===0,'схема, фото или картинка не убраны');/* с 6.22 у всех встроенных упражнений есть анимация: если упражнения без картинки нет, на время проверки убираем анимацию у «Молотков» */const nid2=await ev(pg,()=>{const e=allEx().find(e=>hasAnim(e)&&!EX_ANI.has(e.id)&&!EX_ART.has(e.id));if(e)return e.id;EX_ANI.delete('hammer');window.__noAn=1;return 'hammer'});await ev(pg,id=>openEx(id),nid2);ok(await pg.locator('#exMode [data-md=a]').count()===1&&await pg.locator('#exAnim svg').count()===1,'у упражнения без картинки нет схемы');await ev(pg,()=>{if(window.__noAn){EX_ANI.add('hammer');delete window.__noAn}});
 await ev(pg,()=>{closeFull('exd');lifeMods().cycle=true;openLife('cycle');cyDaySheet(today(),1)});ok(await pg.locator('#sheetIn .cysy img').count()===10&&await pg.locator('#sheetIn .seg img.cyi').count()===8,'нет значков симптомов');
 await ev(pg,()=>{closeSheet();openLife('mood')});ok(await pg.locator('#life img.cyi').count()>5,'нет лиц самочувствия');
});
await test('Приём пищи: выбор завтрак, обед, полдник, ужин, перекус и группы в списке',async pg=>{
 await ev(pg,()=>{S.food={days:{},goals:{},fav:[]};FD=today();save();show('eat')});await recAdd(pg,'Овсянка тест',300,10,{keep:1});
 ok(await pg.locator('#feMl [data-ml]').count()===5,'нет выбора приёма');await pg.fill('#feT','08:00');await pg.dispatchEvent('#feT','change');ok(await pg.locator('#feMl [data-ml=b].on').count()===1,'время не выбрало завтрак');
 await pg.click('#feMl [data-ml=s]');await pg.fill('#feT','08:30');await pg.dispatchEvent('#feT','change');ok(await pg.locator('#feMl [data-ml=s].on').count()===1,'ручной выбор сбросился');await pg.click('#feOk');
 await ev(pg,()=>{foodAdd({n:'Суп',kcal:250,p:10});const i=foodDay(today()).items;i[i.length-1].t='13:10';foodAdd({n:'Хлеб',kcal:100,p:3});i[i.length-1].t='13:20';save();renderFood()});
 const t=await pg.innerText('#food [data-blk=eaten]');ok(t.includes('Перекус')&&t.includes('Обед')&&t.includes('350 ккал')&&await pg.locator('#food .fmh').count()===2,'нет групп: '+t.slice(0,200));
 ok(await ev(pg,()=>foodDay(today()).items[0].ml==='s'),'приём не сохранился');
 await pg.click('#food [data-fi="1"]');ok(await pg.locator('#feMl [data-ml=l].on').count()===1,'при правке не тот приём');await pg.click('#feMl [data-ml=d]');await pg.click('#feOk');ok(await ev(pg,()=>foodDay(today()).items.some(i=>i.ml==='d')),'приём не поменялся');
});
await test('Экран тренировки: текущее упражнение крупно, пульс, кнопка подхода',async pg=>{
 await ev(pg,()=>{S.settings.quickSet=true;S.settings.camSet=false;startItems('Тест',[{ex:'bench',sets:2,reps:12,w:20,rest:0,step:1},{ex:'plank',sets:1,reps:30,w:0,rest:0,step:1}],null)});await pg.waitForTimeout(200);
 ok(await pg.isVisible('#wo .wohero img.exani')&&(await pg.innerText('#wo .wohero')).includes('Жим гантелей лёжа')&&(await pg.innerText('#wo .wohero')).includes('подход 1/2'),'нет крупного блока');
 ok(await pg.isVisible('#wo .wohero .hrp[data-hr]'),'нет пульса в блоке');await ev(pg,()=>{HR.id='x';hrOnValue('0078')});ok((await pg.innerText('#wo .wohero .hrp')).includes('120'),'пульс не обновился');await ev(pg,()=>{HR.id=null});
 await mark(pg);if(await pg.isVisible('#rest'))await pg.click('#rSkip');ok(await ev(pg,()=>S.active.ex[0].sets[0].done)&&(await pg.innerText('#wo .wohero')).includes('подход 2/2'),'кнопка не отметила подход');
 await pg.click('#wo [data-wed]');ok(await pg.isVisible('#seOk'),'правка не открылась');await pg.click('#seOk');await mark(pg);if(await pg.isVisible('#rest'))await pg.click('#rSkip');
 ok((await pg.innerText('#wo .wohero')).includes('Планка')&&(await pg.innerText('#wo .wohero')).includes('упр. 2/2'),'не перешло к следующему упражнению');
 await ev(pg,()=>{S.active.ex[1].sets[0].done=true;renderWo()});ok((await pg.innerText('#wo .wohero')).includes('Все подходы сделаны'),'нет итога');await ev(pg,()=>{S.active=null;closeFull('wo')});
});
await test('Камера: меньше кнопок, помнит камеру, отладка копит журнал, крупный пульс',async pg=>{await mode(pg,'stg');
 await ev(pg,()=>{openFull('stg');renderSet()});ok(await pg.locator('#stCamF').count()===1,'нет выбора камеры по умолчанию');await pg.selectOption('#stCamF','user');await pg.click('#stg [data-tg=camVoice]');
 ok(await ev(pg,()=>S.settings.camFace==='user'&&S.settings.camVoice===false),'настройки камеры не сохранились');
 await pg.click('#dbgCard [data-dbg=tg]');ok(await ev(pg,()=>S.settings.debug===true&&localStorage.getItem('podhod-debug')==='1'),'отладка не включилась');ok(await pg.isVisible('#dbgCard [data-dbg=copy]'),'нет кнопки журнала');
 await ev(pg,()=>{localStorage.setItem('fitai-seen-incline','1');S.settings.hrDevice='dev1';save();closeFull('stg');openCheck(EX('bench').chk,'Жим гантелей лёжа')});await pg.waitForURL(/\/index\.html$/);await pg.waitForTimeout(600);
 const st=await ev(pg,()=>({f:localStorage.getItem('podhod-chk-facing'),v:localStorage.getItem('podhod-chk-voice'),more:getComputedStyle(document.getElementById('moreA')).display,rec:document.getElementById('bRec').offsetParent!==null,flip:document.getElementById('bFlip').textContent}));
 ok(st.f==='user'&&st.v==='0','камера не получила настройки: '+JSON.stringify(st));ok(st.more==='none'&&!st.rec,'редкие кнопки не спрятаны');ok(/фронт/i.test(st.flip),'кнопка не показывает фронтальную: '+st.flip);
 await pg.click('#bMore');ok(await pg.isVisible('#bRec')&&await pg.isVisible('#bReset'),'«Ещё» не раскрывает кнопки');
 await pg.click('#bFlip');ok(await ev(pg,()=>localStorage.getItem('podhod-chk-facing')==='environment'&&localStorage.getItem('podhod-chk-facing-ch')==='1'),'переключение камеры не запомнилось');
 /* жим лёжа: локоть сгибается 165° → 85°, часть точек тела не видна */
 const r=await ev(pg,async()=>{const sl=ms=>new Promise(r=>setTimeout(r,ms));const fr=(a,gone)=>{const L=[];for(let i=0;i<33;i++)L.push({x:.5,y:.6,z:0,visibility:.1});const t=a*Math.PI/180,u=.12;
   /* вид со стороны ног: плечи внизу кадра, кисти идут вверх; внизу повтора локти уходят за край кадра */
   for(const[s,e,w,sg]of[[11,13,15,1],[12,14,16,-1]]){const reach=2*u*Math.sin(t/2),ex=.5+sg*(.18+u*Math.cos(t/2)*2.6);L[s]={x:.5+sg*.18,y:.7,z:0,visibility:gone?.05:.7};L[e]={x:ex,y:.7-reach/2,z:0,visibility:.6};L[w]={x:.5+sg*.18,y:.7-reach,z:0,visibility:gone?.05:.5}}
   L[23]={x:.55,y:.9,z:0,visibility:.4};L[24]={x:.45,y:.9,z:0,visibility:.4};__chk.frame(L,null,720,1280)};
  let out=0;for(let k=0;k<3;k++){for(let a=170;a>=80;a-=6){fr(a,k===1&&a>100&&a<125);await sl(40)}for(let a=80;a<=170;a+=6){fr(a);await sl(40)}}for(let i=0;i<6;i++){fr(170);await sl(40)}
  __hrx.fake();__hrx.val('0078');return{reps:__chk.state().reps,dbg:document.getElementById('dbgBox').textContent,hr:document.getElementById('hrBox').textContent,hrFs:parseFloat(getComputedStyle(document.querySelector('#hrBox b')).fontSize)}});
 ok(r.reps>=2,'жим лёжа: повторы не посчитаны: '+r.reps+' '+r.dbg);ok(/ОТЛАДКА/.test(r.dbg),'нет строки отладки');ok(/120/.test(r.hr)&&r.hrFs>=40,'нет крупного пульса: '+r.hr);
 await pg.goBack();await pg.waitForTimeout(700);
 const j=await ev(pg,()=>{const J=dbgJournal();return{n:J.cam.length,s:J.cam[0]&&J.cam[0].s.length,app:J.app,face:S.settings.camFace,hr:HR.log.length}});
 ok(j.n>=1&&j.s>5,'журнал камеры пуст: '+JSON.stringify(j));ok(j.hr>=1,'пульс из камеры не вернулся в приложение')});

await test('Экран-плеер: анимация, лента упражнений, таблица подходов, отдых поверх анимации',async pg=>{
 await ev(pg,()=>{S.settings.rate=false;S.hist.push({date:today(),ts:Date.now()-864e5,title:'Было',dur:600,ex:[{id:'bench',kind:'reps',sets:[{reps:11,w:15}]}]});startItems('Тест',[{ex:'bench',sets:2,reps:12,w:17,rest:60,step:1},{ex:'triceps',sets:1,reps:10,w:12,rest:60,step:1}],null)});await pg.waitForTimeout(250);
 ok(await pg.locator('#woStage .woan img').count()>=1,'нет анимации в верхней части');ok(await pg.locator('#woStage .wth[data-cur]').count()===2&&await pg.isVisible('#woAdd2'),'нет ленты упражнений');
 ok((await pg.innerText('#woCue')).length>5,'нет подсказки поверх анимации');const c0=await pg.innerText('#woCue');await pg.click('#woTip');ok(await pg.innerText('#woCue')!==c0,'подсказка не листается');
 const tb=await pg.innerText('#wo .wotb');ok(/РАНЕЕ|Ранее/.test(tb)&&/11×15/.test(tb)&&await pg.locator('#wo .wotb .wor:not(.head)').count()===2,'нет таблицы подходов с прошлым результатом: '+tb);
 ok(/Время/.test(await pg.innerText('#wo .wotop'))&&await pg.isVisible('#woFinTop')&&await pg.isVisible('#woSnd'),'нет верхней строки с временем и «Готово»');
 await mark(pg);if(await pg.isVisible('#seOk'))await pg.click('#seOk');
 ok(await pg.isVisible('#rest')&&await ev(pg,()=>document.getElementById('rest').parentNode.id==='woStage'),'отдых не поверх анимации');const t=await pg.innerText('#rNextBox');ok(/Жим/.test(t)&&/подход 2 из 2/.test(t)&&/12/.test(t)&&/17/.test(t),'нет строки следующего подхода: '+t);
 ok(await pg.isVisible('#rest .hrp')&&await pg.isVisible('#wo .wotb')&&!(await pg.isVisible('#woGo')),'на отдыхе не видно пульс или таблицу, либо осталась кнопка «Начать подход»');ok(await pg.locator('#wo .wotb .wor.done').count()===1,'сделанный подход не отмечен в таблице');
 await pg.click('#rPlus');ok(await ev(pg,()=>rest.total===75),'+15 не работает');await pg.click('#rSkip');ok(!(await pg.isVisible('#rest')),'«Пропустить» не закрыл отдых');
 await pg.click('#woStage .wth[data-cur="1"]');ok(/Трицепс/i.test(await pg.innerText('#wo .woinf h2'))&&await ev(pg,()=>S.active.cur===1),'лента не переключает упражнение');
 ok(await pg.locator('#wo .wotb [data-go]').count()===0,'в таблице остались кнопки ▶');await pg.click('#woGo');await pg.waitForTimeout(300);ok(await ev(pg,()=>SR&&SR.i===1),'▶ в таблице не начинает подход');await pg.click('#srCancel');
 await pg.click('#woRestGo');ok(await pg.isVisible('#rest'),'кнопка таймера не запускает отдых');await pg.click('#rSkip')});

await test('Подбадривание: фраза на отдыхе, рекорд веса, пульс в блоке «Сейчас»',async pg=>{
 await ev(pg,()=>{S.settings.rate=false;S.hist.push({date:today(),ts:Date.now()-864e5,title:'Было',dur:600,ex:[{id:'curl',kind:'reps',sets:[{reps:12,w:10}]}]});startItems('Тест',[{ex:'curl',sets:3,reps:12,w:12,rest:30,step:1}],null)});await pg.waitForTimeout(200);
 await ev(pg,()=>{HR.id='x';for(const h of ['0064','0078','008c','0082','0078','0070'])hrOnValue(h)});ok(/средний 120 · мин 100 · макс 140/.test(await pg.innerText('#woHrL')),'нет строки пульса в блоке «Сейчас»: '+await pg.innerText('#woHrL'));
 await mark(pg);if(await pg.isVisible('#seOk'))await pg.click('#seOk');ok(/Рекорд веса: 12 кг/.test(await pg.innerText('#rCheer')),'нет рекорда на отдыхе: '+await pg.innerText('#rCheer'));await pg.click('#rSkip');
 await mark(pg);if(await pg.isVisible('#seOk'))await pg.click('#seOk');ok((await pg.innerText('#rCheer')).length>5,'нет подбадривания');await pg.click('#rSkip');
 await ev(pg,()=>finishWorkout());await pg.waitForTimeout(900);if(await pg.isVisible('#askN'))await pg.click('#askN');await pg.waitForTimeout(600);const t=await pg.innerText('.wfin');ok(/Рекорды/.test(t)&&/12 кг/.test(t)&&/поднято/.test(t),'в итогах нет рекорда и объёма: '+t);
 ok(await ev(pg,()=>JSON.parse(localStorage.getItem('podhod-chk-hr')||'[]').length>0),'журнал пульса не сохраняется')});

await test('Голосовое управление: команды отмечают подход, заканчивают отдых, понимают число',async pg=>{await mode(pg,'stg');
 await ev(pg,()=>{window.VC_TEST=true;openFull('stg');renderSet()});await pg.click('#vcCard [data-vc=tg]');await pg.waitForTimeout(200);ok(await ev(pg,()=>S.settings.vc===true),'голос не включился');ok(/Дальше/.test(await pg.innerText('#vcCard')),'нет списка команд');
 await ev(pg,()=>{closeFull('stg');S.settings.rate=false;startItems('Тест',[{ex:'curl',sets:3,reps:12,w:12,rest:30,step:1}],null)});await pg.waitForTimeout(200);ok(await pg.isVisible('#wo .vcp'),'нет значка микрофона');
 ok(await ev(pg,()=>vcHandle('Подход сделан'))&&await ev(pg,()=>S.active.ex[0].sets[0].done&&S.active.ex[0].sets[0].reps===12),'«подход сделан» не сработало');ok(await pg.isVisible('#rest'),'отдых не начался');
 ok(await ev(pg,()=>vcHandle('плюс'))&&await ev(pg,()=>rest.total===45),'«плюс» не добавил отдых');
 ok(await ev(pg,()=>vcHandle('закончить отдых'))&&!(await pg.isVisible('#rest')),'«закончить отдых» не сработало');
 await ev(pg,()=>startRest(30));ok(await ev(pg,()=>vcHandle('пропустить'))&&!(await pg.isVisible('#rest')),'«пропустить» не сработало');await ev(pg,()=>startRest(30));ok(await ev(pg,()=>vcHandle('хватит отдыхать'))&&!(await pg.isVisible('#rest')),'«хватит отдыхать» не сработало');
 ok(await ev(pg,()=>vcHandle('готово десять повторов'))&&await ev(pg,()=>S.active.ex[0].sets[1].reps===10),'число повторов не понято');await ev(pg,()=>vcHandle('дальше'));
 ok(await ev(pg,()=>vcHandle('какая сегодня погода'))==='','лишняя фраза принята за команду');
 /* слово-маркер: своя речь приложения («Отдых 90 секунд. Дальше…») не становится командой */
 ok(await ev(pg,()=>{VC.armed=0;return vcWake(['отдых 90 секунд дальше жим']).length===0&&vcWake(['Тренер, дальше'])[0]==='дальше'&&vcWake(['тренеру готово'])[0]==='готово'}),'слово-маркер не отсекает чужую речь');
 ok(await ev(pg,()=>{const a=vcWake(['тренер']);VC.armed=Date.now();const b=vcWake(['готово']);VC.armed=0;return a[0]===''&&b[0]==='готово'}),'«Тренер», а команда следом, не работает');
 ok(await ev(pg,()=>{let st=0;window.Capacitor={Plugins:{TextToSpeech:{stop:async()=>{st++},speak:async()=>{}}}};VC.mute=Date.now()+5000;vcHush();const r=st===1&&VC.mute===0;delete window.Capacitor;return r}),'«Тренер» не останавливает озвучку');
 ok(await ev(pg,()=>{S.settings.vcWake=false;const r=vcWake(['дальше'])[0]==='дальше';S.settings.vcWake=true;return r}),'без маркера команды не проходят');
 await ev(pg,()=>vcHandle('закончить тренировку'));await pg.waitForTimeout(900);if(await pg.isVisible('#askN'))await pg.click('#askN');ok(await ev(pg,()=>!S.active&&S.hist.length===1),'«закончить тренировку» не сохранило')});

await test('Камера в стиле приложения, «назад» возвращает в тренировку',async pg=>{
 await ev(pg,()=>{S.settings.mode='light';save();startItems('Тест',[{ex:'bench',sets:2,reps:12,w:17,rest:0,step:1}],null)});await pg.waitForTimeout(200);await ev(pg,()=>openCheck(EX('bench').chk,'Жим гантелей лёжа'));await pg.waitForURL(/\/index\.html$/);await pg.waitForTimeout(500);
 const c=await ev(pg,()=>({bg:getComputedStyle(document.body).backgroundColor,cam:getComputedStyle(document.getElementById('bCam')).backgroundColor,chips:getComputedStyle(document.getElementById('chips')).display,n:document.getElementById('exName').textContent}));
 ok(c.bg==='rgb(243, 244, 246)'&&c.cam==='rgb(91, 108, 240)','камера не в цветах приложения: '+JSON.stringify(c));ok(c.chips==='none'&&c.n==='Жим гантелей лёжа','название упражнения не из тренировки: '+JSON.stringify(c));
 await pg.goBack();await pg.waitForTimeout(700);ok(await pg.isVisible('#wo .wohero'),'после камеры не открылась тренировка')});

await test('Подход на одном экране: гифка сменяется камерой, таймер, результат, отдых',async pg=>{
 await ev(pg,()=>{S.settings.rate=false;startItems('Тест',[{ex:'bench',sets:2,reps:12,w:17,rest:30,step:1},{ex:'plank',sets:1,reps:30,w:0,rest:0,step:1}].filter(x=>EX(x.ex)),null)});await pg.waitForTimeout(200);
 ok(await pg.isVisible('#woGo')&&await pg.locator('#woDo').count()===0,'должна быть одна кнопка «Начать подход»');await pg.click('#woGo');await pg.waitForTimeout(500);
 ok(await pg.locator('#wo iframe#srFr').count()===1&&/embed=1&ex=incline/.test(await pg.getAttribute('#srFr','src')),'гифка не сменилась камерой');ok(pg.url().includes('/app/'),'открылась отдельная страница');
 const fr=pg.frames().find(f=>/embed=1/.test(f.url()));ok(fr&&await fr.locator('#eStart').count(),'в камере нет кнопки «Старт»');ok(await fr.evaluate(()=>getComputedStyle(document.getElementById('bCam')).display==='none'||document.getElementById('bCam').offsetParent===null),'в камере лишние кнопки');
 ok(await pg.isVisible('#wo .srun .hrp')&&await pg.isVisible('#srT'),'нет пульса или таймера подхода');ok(await ev(pg,()=>!SR.t0),'таймер пошёл до старта');
 await fr.evaluate(()=>document.getElementById('eStart').click());await fr.evaluate(()=>__chk.setReps(9));await pg.waitForTimeout(900);ok(await ev(pg,()=>SR.t0>0&&SR.reps===9),'старт и повторы не дошли из камеры: '+JSON.stringify(await ev(pg,()=>[SR.t0,SR.reps])));ok(/9 из 12/.test(await pg.innerText('#srR')),'счёт повторов не виден');
 await pg.click('#srDone');await pg.waitForTimeout(300);ok(await pg.isVisible('#seOk')&&(await pg.innerText('#seReps')).trim()==='9','нет окна результата с повторами камеры');ok(await pg.locator('#srFr').count()===0,'камера не выключилась');
 await pg.click('#seOk');ok(await pg.isVisible('#rest')&&/подход 2 из 2/.test(await pg.innerText('#rNextBox')),'после результата нет отдыха со следующим подходом');await pg.click('#rSkip');
 ok(await ev(pg,()=>S.active.ex[0].sets[0].reps===9&&S.active.ex[0].sets[0].done),'подход не записан');
 await pg.click('#woGo');await pg.waitForTimeout(300);await pg.click('#srCamT');await pg.waitForTimeout(300);ok(await pg.locator('#srFr').count()===0&&await pg.locator('#wo .srv img').count()>=1&&await ev(pg,()=>SR.t0>0&&S.settings.camIn===false),'без камеры гифка и таймер не работают');
 await pg.click('#srCancel');ok(await pg.isVisible('#woGo')&&await ev(pg,()=>!S.active.ex[0].sets[1].done),'отмена подхода не сработала');
 await ev(pg,()=>{S.settings.vc=true;vcHandle('начать подход')});await pg.waitForTimeout(300);ok(await ev(pg,()=>!!SR),'голос не начал подход');ok(await ev(pg,()=>vcHandle('готово одиннадцать'))&&await ev(pg,()=>!SR&&S.active.ex[0].sets[1].done&&S.active.ex[0].sets[1].reps===11),'голос не закончил подход')});

await test('Карточка упражнения: старт, рекорды, прогресс, мышцы в процентах, аналоги',async pg=>{
 await ev(pg,()=>{for(let k=3;k>=1;k--)S.hist.push({date:dAgo(k*3),ts:Date.now()-k*3*864e5,title:'Было',dur:600,ex:[{id:'bench',kind:'reps',sets:[{reps:12,w:20-k*2},{reps:10,w:20-k*2}]}]});save();openEx('bench')});await pg.waitForTimeout(300);
 const t=await pg.innerText('#exd');ok(/Рекорды/.test(t)&&/18 кг/.test(t)&&/Прогресс/.test(t)&&/Рост на 4/.test(t),'нет рекордов или прогресса: '+t.slice(0,600));
 ok(await pg.locator('#exd .exm').count()>=2&&/%/.test(await pg.innerText('#exd .exm >> nth=0')),'нет мышц в процентах');ok(await pg.locator('#exAlt [data-ex]').count()>=1,'нет аналогов');ok(await pg.locator('#exProg svg').count()===1,'нет графика');
 await pg.click('#exAlt [data-ex] >> nth=0');await pg.waitForTimeout(300);ok(!/Жим гантелей лёжа/.test(await pg.innerText('#exd h2')),'аналог не открылся');
 await ev(pg,()=>openEx('bench'));await pg.click('#exStart');await pg.waitForTimeout(400);ok(await ev(pg,()=>S.active&&S.active.ex.length===1&&S.active.ex[0].id==='bench'&&S.active.ex[0].sets[0].w===18)&&await pg.isVisible('#woGo'),'тренировка с упражнением не началась')});

await test('Отладка пишет события, плитки профиля и значки настроек, голос «пропустить»', async pg=>{
 await ev(pg,()=>{S.settings.debug=true;save();dbgSync();show('me')});
 ok(await pg.locator('#profBox [data-ptile]').count()===3,'плитки профиля не кнопки');
 await pg.click('#profBox [data-ptile=w]');await pg.waitForTimeout(300);ok(await ev(pg,()=>!!document.querySelector('.full.on')),'плитка веса ничего не открыла');
 await ev(pg,()=>{document.querySelectorAll('.full.on').forEach(e=>e.classList.remove('on'));openSettings()});await pg.waitForTimeout(300);
 ok(await pg.locator('#stg details.fold .sgi').count()>=8,'нет значков в настройках');ok(await pg.locator('#stg .stgh').count()>=3,'нет групп в настройках');
 await ev(pg,()=>{toast('проверка');dbgLog('голос','тест')});
 const j=await ev(pg,()=>dbgJournal());ok(j.ev.some(x=>x[1]==='голос')&&j.ev.some(x=>x[1]==='экран'),'события не пишутся');ok(j.state&&j.state.sync&&j.state.voice,'нет состояния в журнале');
 await ev(pg,()=>{vcHeard('закончить отдых','')});ok(await pg.isVisible('#vcHd.on'),'не показано, что услышано');
});
await test('Устройства: найденные рядом в списке, статус сторонних данных', async pg=>{
 await ev(pg,()=>{show('me');openSettings();devFind()});await pg.waitForTimeout(300);
 await ev(pg,()=>{DV.on=true;dvOnResult({device:{deviceId:'AA',name:'Smart Band 9'},rssi:-55,uuids:['0000180d-0000-1000-8000-00805f9b34fb']});dvOnResult({device:{deviceId:'BB'},localName:'MIBFS',rssi:-70})});
 ok(await pg.locator('#dvList [data-dvid]').count()===2,'найденные устройства не показаны');ok((await pg.textContent('#dvList')).includes('пульс')&&(await pg.textContent('#dvList')).includes('весы'),'вид устройства не определён');
 await pg.click('#dvList [data-dvid=BB]');await pg.waitForTimeout(300);ok(await ev(pg,()=>devList().some(q=>q.type==='scale'&&q.bid==='BB')),'весы не сохранились');ok(await pg.isVisible('#dvW'),'нет проверки взвешиванием');
 await ev(pg,()=>{closeSheet();const h=hcState();h.on=true;h.last=Date.now();h.diag={at:Date.now(),auth:{readDenied:[]},types:{heartRate:{n:0},steps:{n:5},sleep:{n:3,last:new Date().toISOString()}}};openSrc('hc')});
 const t=await pg.textContent('#srcK');ok(t.includes('Пульс')&&t.includes('записей нет'),'нет статуса пульса');ok((await pg.textContent('#srcCard')).includes('передачу данных'),'нет подсказки, что делать с пульсом');
});
/* 5.53: Rufat 22.12 — «должна быть возможность добавления любого»: кнопка, тип, модель; устройств много, прежние не страдают */
const oldDevs=()=>{S.settings.hrDevice='AA';S.settings.hrName='Smart Band 10';S.settings.scaleName='uac088';S.devices=[{id:'a',type:'band',brand:'',model:'Smart Band 10',bid:'AA'},{id:'c',type:'scale',brand:'',model:'uac088',bid:'CC'}];openSettings()};
const fakeBle=()=>{window.__on=[];const L={};window.Capacitor={Plugins:{BluetoothLe:{initialize:async()=>{},isEnabled:async()=>({value:true}),stopLEScan:async()=>{},requestLEScan:async()=>{},addListener:async(n,f)=>{L[n]=f;return{remove:async()=>{}}},connect:async o=>{if(o.deviceId==='BAD')throw new Error('нет связи');__on.push(o.deviceId)},disconnect:async()=>{},startNotifications:async()=>{},stopNotifications:async()=>{},read:async()=>{throw new Error('нет')}}}};window.__ble=L};
await test('Добавить устройство: пустой список, тип, марка, модель, «Назад» по шагам, поиск модели',async pg=>{await mode(pg,'stg');
 await ev(pg,()=>{S.devices=[];S.settings.hrDevice='';S.settings.scaleName='';hcState().on=false;openSettings()});const t=await pg.innerText('#devCard');ok(t.includes('Устройств пока нет')&&t.includes('Добавить')&&!/браслет/i.test(t.replace('браслеты, часы, весы, датчики','')),'в пустом списке не кнопка, а совет: '+t);
 await pg.click('#devAdd');await pg.click('[data-dak=watch]');const B=await pg.locator('#daL [data-dabr] b').allInnerTexts();ok(B.length>8&&B.join()===[...B].sort((a,b)=>a.localeCompare(b)).join(),'марки не по алфавиту: '+B);
 await pg.click('#daL [data-dabr=Samsung]');await pg.click('[data-dam="Galaxy Watch 6"]');ok((await pg.innerText('#sheetIn')).includes('не передаёт')&&!(await pg.locator('#daGo').count()),'нет честного предупреждения');
 await ev(pg,()=>backKey());ok(await pg.isVisible('[data-dam="Galaxy Watch 7"]'),'«Назад» телефона не вернул к моделям');await ev(pg,()=>backKey());await ev(pg,()=>backKey());ok(await pg.isVisible('[data-dak=band]'),'«Назад» не вернул к типам');
 await pg.click('[data-dak=hr]');await pg.fill('#daQ','polar h10');await pg.click('#daL [data-dam=H10]');ok(await pg.isVisible('#daGo'),'нет «Подключить»');await pg.click('#daAdd');
 await pg.click('#devAdd');await pg.click('[data-dak=scale]');await pg.fill('#daQ','Абракадабра 7');await pg.click('[data-daown]');ok(await pg.inputValue('#daM')==='Абракадабра 7','название не перенеслось');await pg.click('#daN');await pg.click('#daAdd');
 await pg.click('#devAdd');await pg.click('[data-dak=bike]');await pg.click('[data-dam="Беговая дорожка"]');await pg.click('#daAdd');
 ok(await pg.locator('#devCard .dvc').count()===3,'не три карточки');await pg.click('#devCard .dvc:has-text("H10") [data-dvlink]');ok((await pg.innerText('#sheetIn')).includes('Polar H10'),'«Подключить» не открыло поиск')});
await test('Добавить устройство: прежние браслет и весы остаются на месте и подключёнными',async pg=>{await mode(pg,'stg');
 await ev(pg,oldDevs);await ev(pg,fakeBle);const st=()=>ev(pg,()=>({hr:S.settings.hrDevice,n:S.settings.hrName,sc:S.settings.scaleName,ids:S.devices.map(x=>x.id+':'+(x.bid||'')).join()}));
 const add=async()=>{await pg.click('#devAdd');await pg.click('[data-dak=hr]');await pg.click('#daL [data-dabr=Polar]');await pg.click('[data-dam=H10]')};
 await add();await pg.click('#daAdd');let r=await st();ok(r.hr==='AA'&&r.n==='Smart Band 10'&&r.sc==='uac088'&&r.ids.startsWith('a:AA,c:CC,')&&r.ids.split(',').length===3,'добавление задело прежние: '+JSON.stringify(r));
 /* новый датчик не подключился: пульс остаётся за прежним */
 await add();await pg.click('#daGo');await pg.waitForTimeout(100);await ev(pg,()=>dvOnResult({device:{deviceId:'BAD',name:'Polar H10 1'},rssi:-50}));await pg.click('[data-dvid=BAD]');await pg.waitForTimeout(300);
 ok((await pg.innerText('#dvHs')).includes('Не удалось'),'нет сообщения о неудаче');r=await st();ok(r.hr==='AA'&&r.n==='Smart Band 10','неудача отключила браслет: '+JSON.stringify(r));await pg.click('#dvX');
 ok((await st()).ids.split(',').length===3,'появился дубль');
 /* подключился, но пульса нет, окно закрыли: тоже прежний */
 await pg.click('#devCard .dvc:has-text("H10") [data-dvtest]').catch(()=>{});await ev(pg,()=>dvHr({id:'OK2',name:'H10'}));await pg.waitForTimeout(200);await pg.click('#dvX');await pg.waitForTimeout(200);ok((await st()).hr==='AA','без пульса браслет не вернулся');
 /* пульс пошёл: активным становится новый, браслет остаётся в списке с «Подключить» */
 await ev(pg,()=>dvHr({id:'OK3',name:'Датчик 3'}));await pg.waitForTimeout(200);await ev(pg,()=>hrOnValue('0050'));await pg.waitForTimeout(900);await pg.click('#dvX');r=await st();ok(r.hr==='OK3'&&r.ids.startsWith('a:AA,c:CC'),'новый не стал активным: '+JSON.stringify(r));
 ok(await pg.isVisible('#devCard .dvc[data-dvc=a] .dvbt.go[data-dvtest]'),'у браслета нет «Подключить»')});
await test('Устройства с двух телефонов складываются, удалённое не возвращается',async pg=>{
 const r=await ev(pg,()=>{const A={id:'a',type:'band',model:'Б',mt:5},C={id:'c',type:'scale',model:'В',mt:5},D={id:'d',type:'hr',model:'Д',mt:9};const g=(sv,lc,tomb)=>merge(Object.assign(defaults(),{devices:sv}),Object.assign(defaults(),{devices:lc,tomb:tomb||{}}),1,[]).devices.map(x=>x.id).join();return[g([A,C],[A,C,D]),g([A,C],[A],{'dv:c':20}),g([A,C],undefined)]});
 ok(r.join('|')==='a,c,d|a|a,c','слияние устройств: '+r.join('|'))});
await test('Взвешивание: результат ждёт «Сохранить», «Отмена» не записывает', async pg=>{
 const n0=await ev(pg,()=>S.meas.length);
 await ev(pg,()=>{SC.on=true;SC.best={kg:91.4,stable:true};return scaleFinish()});await pg.waitForTimeout(300);
 ok(await pg.isVisible('#scOk')&&await pg.isVisible('#scNo'),'нет кнопок Отмена и Сохранить');ok(await ev(pg,()=>!S.meas.some(m=>m.weight===91.4)),'вес записался без подтверждения');
 await pg.click('#scNo');ok(await ev(pg,()=>!S.meas.some(m=>m.weight===91.4)),'отмена записала вес');
 await ev(pg,()=>{SC.on=true;SC.best={kg:91.4,stable:true};return scaleFinish()});await pg.waitForTimeout(300);await pg.click('#scOk');
 ok(await ev(pg,()=>S.meas.some(m=>m.weight===91.4&&m.src.weight==='ble')),'сохранить не записало вес');
});
await test('Пульс за день: свои замеры и загрузка архива', async pg=>{
 
 const r=await ev(pg,()=>{const now=Date.now();let csv='Uid,Sid,Key,Time,Value,UpdateTime\n';for(let i=0;i<600;i++){const t=Math.round((now-i*600e3)/1000);csv+=`1,x,heart_rate,${t},"{""time"":${t},""bpm"":${60+i%30}}",${t}\n`}csv+='1,x,steps,1,"{""steps"":5}",1\n';
  const p=hrdParse(csv);const g=hrdParse('time;bpm\n'+new Date(now-3600e3).toISOString()+';71\n');const res=hrdImport(p.samples);return{n:p.samples.length,g:g.samples.length,res,own:hrOwn().length,hr:hcState().hr.length,last:(hcState().hr.slice(-1)[0]||{}).last}});
 ok(r.n===600&&r.g===1,'архив не разобран: '+JSON.stringify(r));ok(r.res.days>=4&&r.own>100,'замеры не загружены');ok(r.hr>=4&&r.last>0,'дневной пульс не пересчитан');
 await ev(pg,()=>{S.settings.hrDevice='AA';HR.bpm=77;HR.at=Date.now();const n=hrOwn().length;hrOnValue('004d');window.__n=hrOwn().length-n;show('me');openSettings()});
 ok(await ev(pg,()=>window.__n===1),'живой замер не попал в дневной пульс');ok(await pg.locator('#devCard #hrdRow [data-hd=tg].on').count()===1,'нет переключателя пульса за день');
 await pg.evaluate(()=>{document.getElementById('devCard').open=true});await pg.click('#devCard [data-hd=imp]');ok(await pg.isVisible('#hrdPick'),'нет окна загрузки архива');
});
await test('Напитки из дневника прибавляют воду', async pg=>{
 const r=await ev(pg,()=>{const x=foodDay(today());x.water=200;x.items.push({n:'Кофе чёрный',g:250,kcal:5},{n:'Сок апельсиновый',g:200,kcal:90},{n:'Пиво светлое',g:500,kcal:210},{n:'Рис отварной',g:150,kcal:170});return foodSum().water});
 ok(r===650,'вода с напитками: '+r);
});
await test('Близость: записи от ИИ без деталей показываются, галочка в облаке', async pg=>{
 const errs=pg.errs;
 await ev(pg,()=>{S.settings.mods.intim=true;lifeState().intim.push({id:'ai1',d:today(),t:'',type:'sex',src:'ai'},{id:'ai2',d:dAgo(40),t:'',type:'solo',n:1,src:'ai'});save();openLife('intim')});await pg.waitForTimeout(300);
 ok(!errs.length,'ошибка на странице: '+errs[0]);ok(await ev(pg,()=>intimStat(30).n===1&&intimStat(90).n===2),'записи не посчитаны');
});
await test('Привычки: считаются по дневнику, ручные отметки, серии и достижения', async pg=>{await mode(pg,'tabs');
 const errs=pg.errs;
 const r=await ev(pg,()=>{habState().since=dAgo(9);for(let i=1;i<=9;i++)foodDay(dAgo(i)).water=500;const x=foodDay(today());x.items.push({n:'Пиво светлое',g:500,kcal:210,t:'20:00'},{n:'Энергетик',g:250,kcal:110,t:'12:00'},{n:'Рис отварной',g:150,kcal:170,t:'13:00'});x.water=5000;save();const t=habDay(today());return{bad:t.bad.map(b=>b.k),good:t.good.map(g=>g.k),s:habStats()}});
 ok(r.bad.includes('alc')&&r.bad.includes('energy'),'вредные не найдены: '+r.bad);ok(r.good.includes('water')&&r.good.includes('diary'),'полезные не найдены: '+r.good);ok(r.s.alc.cur===0&&r.s.alc.best===9,'серия без алкоголя: '+JSON.stringify(r.s.alc));
 await ev(pg,()=>{show('hl')});await pg.waitForTimeout(300);await pg.click('#healthBox [data-hab]');ok(await pg.isVisible('#life .hbs'),'экран привычек не открылся');
 await pg.click('#life [data-hbm=smoke]');ok(await ev(pg,()=>habDay(today()).bad.some(b=>b.k==='smoke')),'ручная отметка не сработала');
 await pg.click('#hbAdd');await pg.fill('#hbN','Зарядка');await pg.click('#hbOk');ok(await ev(pg,()=>habState().custom.length===1),'своя привычка не добавилась');
 ok(await ev(pg,()=>ACH.find(a=>a.id==='noalc7').f(S,{})===true&&ACH_FAM.some(f=>f.k==='clean')&&forServer().habSum.length===10),'достижения или сводка для ИИ');ok(!errs.length,'ошибка: '+errs[0]);
});
await test('Привычки: карточка на Сводке открывает экран', async p => {
  await p.evaluate(() => show('sum'));
  await p.waitForSelector('#sumPage [data-hab]');
  await p.click('#sumPage [data-hab]');
  await p.waitForFunction(() => document.getElementById('life').classList.contains('on') && LFS.pg === 'hab');
});
await test('Сторонние данные: загрузка истории с выбранной даты', async pg => {
  const r = await ev(pg, async () => {
    const day = k => new Date(dAgo(k) + 'T12:00:00').toISOString();
    window.Capacitor = window.Capacitor || {}; Capacitor.Plugins = Capacitor.Plugins || {};
    Capacitor.Plugins.Health = {
      queryAggregated: async o => o.dataType === 'steps' ? { samples: [{ startDate: day(60), value: 5100 }, { startDate: day(40), value: 7200 }] } : { samples: [{ startDate: day(40), values: { average: 71, min: 52, max: 133 } }] },
      readSamples: async o => o.dataType === 'weight' && Date.parse(o.startDate) <= Date.parse(day(50)) && Date.parse(o.endDate) > Date.parse(day(50)) ? { samples: [{ startDate: day(50), value: 99.4 }] } : { samples: [] },
      queryWorkouts: async () => ({ workouts: [{ startDate: day(45), endDate: day(45), duration: 1800 }] })
    };
    hcState().on = true; const keep = dAgo(40); hcArc().st[keep] = 9000;
    const R = await hcHistory(dAgo(70)); const a = hcArc();
    return { R, st60: a.st[dAgo(60)], st40: a.st[keep], hx: a.hx[dAgo(40)], w: (S.meas.find(m => m.date === dAgo(50)) || {}).weight, mn: a.mn[dAgo(45)] };
  });
  ok(r.st60 === 5100 && r.st40 === 9000, 'шаги: ' + r.st60 + ' ' + r.st40); ok(r.hx === 133, 'пульс'); ok(r.w === 99.4, 'вес ' + r.w); ok(r.mn === 30, 'тренировка ' + r.mn);
  ok(r.R.first && r.R.st === 2, 'итог ' + JSON.stringify(r.R));
  await ev(pg, () => hcHistSheet()); await pg.click('#sheetIn [data-hhq="180"]'); await pg.click('#hhGo');
  await pg.waitForFunction(() => document.getElementById('hhRes').textContent.includes('Готово'));
});
/* 5.47: снимки Rufat 22.12 — «Сводка» 0 шагов, экран «Шаги» 138: Health Connect отказал, свежие записи затёрлись пустотой */
const hcDeny=pg=>ev(pg,()=>{window.Capacitor=window.Capacitor||{};Capacitor.Plugins=Capacitor.Plugins||{};const no=async()=>{throw new Error('SecurityException: Caller requires android.permission.health.READ')};
 Capacitor.Plugins.Health={isAvailable:async()=>({available:true}),checkAuthorization:async()=>({readAuthorized:[],readDenied:HC_READ.slice()}),requestAuthorization:async()=>({readAuthorized:[],readDenied:HC_READ.slice()}),readSamples:no,queryAggregated:no,queryWorkouts:no,openHealthConnectSettings:async()=>{window.T_SET=1}}});
await test('Нет доступа к Health Connect: шаги, сон, калории и пульс не стираются, об отказе сказано',async pg=>{
 await hcDeny(pg);const r=await ev(pg,async()=>{const td=today(),T=dAgo(0)+'T07:00:00';S.hist=[];S.health={on:true,last:Date.now()-36e5,steps:[{d:dAgo(1),v:4000,km:2.5},{d:td,v:1380,km:.9}],sleep:[{d:td,min:441,deep:80,light:261,rem:100,awake:10,staged:true,start:new Date(dAgo(1)+'T23:00').toISOString(),end:new Date(T).toISOString()}],
   hr:[{d:td,avg:70,min:50,max:120,rest:52,cover:12,last:80,lastT:new Date(T).toISOString()}],kcal:[{d:td,act:300}],spo2:97,wo:[],own:[[Math.round(Date.parse(T)/1000),66]],hh:{[td]:{ha:Array(24).fill(70),hn:Array(24).fill(60),hx:Array(24).fill(80)}}};
  await hcSync(false,true);const h=S.health;return{st:h.steps.map(x=>x.v+'/'+x.km).join(),sl:h.sleep.length&&h.sleep[0].deep,hr:h.hr.find(x=>x.d===td).cover,kc:h.kcal.length,ox:h.spo2,hh:h.hh[td].ha[3],no:h.noAcc,read:h.read||0,msg:hcMsg}});
 ok(r.st==='4000/2.5,1380/0.9','шаги затёрты: '+r.st);ok(r.sl===80,'сон затёрт');ok(r.hr===12,'пульс дня заменён обрывком: '+r.hr);ok(r.kc===1&&r.ox===97,'калории или кислород затёрты');ok(r.hh===70,'часы пульса затёрты: '+r.hh);ok(r.no===true&&!r.read&&/Нет доступа/.test(r.msg),'отказ не замечен: '+JSON.stringify(r));
 await ev(pg,()=>show('sum'));const a=pg.locator('#sumPage [data-sm="now:acc"]');ok(await a.count()>=1,'на Сводке нет предупреждения');await a.first().click();ok(await pg.isVisible('#srcPage')&&!(await ev(pg,()=>window.T_SET)),'плашка не открыла источник');await pg.click('#srcPage [data-srca=acc]');await pg.waitForFunction(()=>window.T_SET===1);await ev(pg,()=>closeFull('stg'));
 await ev(pg,()=>openMet('steps','d'));ok(await pg.isVisible('#mtNoAcc'),'на экране «Шаги» нет предупреждения')});
/* 5.49: Rufat 22.12 — доступ нужен сразу с экрана «Сторонние данные», подсказка звала к кнопке, которой там нет */
await test('«Сторонние данные»: «Дать доступ» открывает разрешения, после возврата экран обновляется сам',async pg=>{
 await hcDeny(pg);await ev(pg,async()=>{window.T_ASK=0;window.T_OWN=0;const H=Capacitor.Plugins.Health,rq=H.requestAuthorization;H.requestAuthorization=async o=>{T_ASK++;return rq(o)};Capacitor.Plugins.HcPerm={open:async()=>{T_OWN++}};
  S.health={on:true,steps:[],hr:[],sleep:[]};await hcSync(false,true);openSrc('hc')});
 const t=await pg.textContent('#srcCard');ok(/Нет доступа/.test(t)&&(t.match(/нет доступа/g)||[]).length===7,'состояние: '+t);
 const st=()=>ev(pg,()=>[T_ASK,T_OWN,window.T_SET||0].join());
 await pg.click('#srcPage [data-srca=acc]');await pg.waitForFunction(()=>T_OWN===1);ok(await st()==='1,1,0','кнопка: '+await st());
 ok(await pg.isVisible('#srcPage'),'«Дать доступ» увёл с экрана');
 /* нет экрана приложения (старый Android) — общий экран Health Connect */
 await ev(pg,()=>{Capacitor.Plugins.HcPerm.open=async()=>{throw new Error('old')}});await pg.click('#srcPage [data-srca=acc]');await pg.waitForFunction(()=>window.T_SET===1);
 /* вернулись с выданным доступом */
 await ev(pg,()=>{const n=()=>new Date().toISOString();Object.assign(Capacitor.Plugins.Health,{checkAuthorization:async()=>({readAuthorized:HC_READ.slice(),readDenied:[]}),readSamples:async()=>({samples:[]}),queryAggregated:async o=>({samples:o.bucket==='day'&&o.dataType==='steps'?[{startDate:n(),value:2919}]:[]}),queryWorkouts:async()=>({workouts:[]})});document.dispatchEvent(new Event('visibilitychange'))});
 await pg.waitForFunction(()=>!document.querySelector('#srcPage [data-srca=acc]'));ok(await ev(pg,()=>hlToday().steps===2919),'после возврата не обновилось')});
await test('Отказ в самом окне Android: настройки не выскакивают, предлагаем кнопкой; первое подключение после выдачи включается',async pg=>{
 await hcDeny(pg);await ev(pg,()=>{window.T_OWN=0;Capacitor.Plugins.HcPerm={open:async()=>{T_OWN++}};S.health={steps:[],hr:[],sleep:[]};Capacitor.Plugins.Health.requestAuthorization=()=>new Promise(r=>setTimeout(()=>r({readAuthorized:[],readDenied:HC_READ.slice()}),1700));hcConnect()});
 await pg.waitForSelector('#hcOpenSet');ok(await ev(pg,()=>T_OWN===0),'открылось само');await pg.click('#hcOpenSet');await pg.waitForFunction(()=>T_OWN===1);
 await ev(pg,()=>{const e=async()=>({samples:[]});Object.assign(Capacitor.Plugins.Health,{checkAuthorization:async()=>({readAuthorized:HC_READ.slice(),readDenied:[]}),readSamples:e,queryAggregated:e,queryWorkouts:async()=>({workouts:[]})});document.dispatchEvent(new Event('visibilitychange'))});
 await pg.waitForFunction(()=>S.health.on===true&&S.health.noAcc===false)});
/* 5.54: Rufat 22.12 — источник выбирает и настраивает пользователь, Health Connect не навязываем */
await test('Источник: выбор приложения, что брать, подключение; выключенный показатель не читается и не стирается',async pg=>{
 await ev(pg,()=>{window.STG_ALL=false;window.Capacitor=window.Capacitor||{};Capacitor.Plugins=Capacitor.Plugins||{};window.RQ=[];window.RD=[];const n=()=>new Date().toISOString();
  Capacitor.Plugins.Health={isAvailable:async()=>({available:true}),checkAuthorization:async o=>({readAuthorized:o.read,readDenied:[]}),requestAuthorization:async o=>{RQ=o.read;return{readAuthorized:o.read,readDenied:[]}},readSamples:async o=>{RD.push(o.dataType);return{samples:o.dataType==='weight'?[{startDate:n(),value:70}]:[]}},queryAggregated:async o=>{RD.push(o.dataType);return{samples:o.bucket==='day'&&o.dataType==='steps'?[{startDate:n(),value:2919}]:[]}},queryWorkouts:async()=>({workouts:[]})};
  S.meas=[];S.health={steps:[],hr:[],sleep:[]};openSrc()});
 ok(/Не подключено/.test(await pg.textContent('#srcCard')),'список приложений');
 await pg.click('#srcCard [data-srcset=hc]');ok(await pg.textContent('#stg .topbar h2')==='Health Connect','нет экрана источника');await pg.click('#stBack');ok(await pg.isVisible('#srcCard [data-srcset=hc]')&&await pg.textContent('#stg .topbar h2')==='Сторонние данные','«Назад» не к списку');
 /* то же в шторке: мастер и устройства */
 await ev(pg,()=>{window.SRC_DONE=0;srcPick(()=>SRC_DONE++)});await pg.click('#sheetIn [data-srcp=hc]');await pg.click('#sheetIn [data-srck=weight]');await pg.click('#sheetIn [data-srca=go]');await pg.waitForFunction(()=>S.health.on&&S.health.read>0&&!hcBusy);
 let r=await ev(pg,()=>({rq:RQ,rd:RD,m:S.meas.length,st:hlToday().steps}));ok(!r.rq.includes('weight')&&!r.rq.includes('bodyFat')&&r.rq.includes('steps'),'запрошено лишнее: '+r.rq);ok(!r.rd.includes('weight')&&!r.m&&r.st===2919,'вес прочитан: '+JSON.stringify(r));
 await pg.waitForFunction(()=>SRC_DONE===1);await pg.click('#srcCard [data-srcset=hc]');
 /* выключили шаги: прежние остаются */
 await pg.click('#srcPage [data-srck=steps]');await ev(pg,async()=>{RD=[];await hcSync(false,true)});r=await ev(pg,()=>({rd:RD,st:hlToday().steps}));ok(!r.rd.includes('steps')&&r.st===2919,'шаги: '+JSON.stringify(r));
 /* включили вес: пришёл сразу */
 await pg.click('#srcPage [data-srck=weight]');await pg.waitForFunction(()=>S.meas.some(m=>m.weight===70));
 await pg.click('#srcPage [data-srca=off]');await pg.click('#askY');ok(await pg.isVisible('#srcPage [data-srca=go]')&&await ev(pg,()=>!S.health.on&&hlToday().steps===2919),'отключение')});
await test('Источник относится к телефону: облако его не включает и не выключает, данные приходят',async pg=>{
 const r=await ev(pg,()=>{const H=(on,v,x)=>Object.assign({on,noAcc:on,last:Date.now(),steps:[{d:today(),v}],hr:[],sleep:[]},x);const st=h=>Object.assign(clone(S),{health:h});
  S.health={steps:[],hr:[],sleep:[]};adopt(st(H(true,5000,{src:{hc:{off:['hr']}}})),Date.now());show('sum');const a={on:S.health.on,src:S.health.src,st:hlToday().steps,w:document.querySelectorAll('#sumPage [data-sm="now:acc"]').length};
  S.health=H(true,10,{noAcc:false,src:{hc:{off:['weight']}}});adopt(st(H(false,6000)),Date.now());return{a,b:{on:S.health.on,off:S.health.src.hc.off.join(),st:hlToday().steps}}});
 ok(!r.a.on&&!r.a.src&&r.a.st===5000&&!r.a.w,'новый телефон: '+JSON.stringify(r.a));ok(r.b.on&&r.b.off==='weight'&&r.b.st===6000,'свой источник потерян: '+JSON.stringify(r.b))});
/* 5.57: Rufat 22.12 — подсказки на «Сводке» про оборудование и сторонние данные, пока не подключены */
await test('Подсказки «Сводки»: оборудование и сторонние данные, ведут на свой экран, уходят сами и скрываются',async pg=>{
 await ev(pg,()=>{window.STG_ALL=false;S.devices=[];S.settings.tipOff=undefined;S.health={steps:[],hr:[],sleep:[]};SMT='day';show('sum')});const T='#sumPage [data-blk=tips] ';const n=()=>pg.locator(T+'[data-tipoff]').count();
 ok(await n()===2,'подсказок '+await n());ok(!/Health Connect/.test(await pg.innerText('#sumPage')),'навязан источник');ok(await pg.locator(T+'.tp').count()<=4,'советов больше четырёх');
 const h=()=>pg.textContent('#stg .topbar h2');
 await pg.click(T+'[data-now=dev]');ok(await h()==='Мои устройства'&&await pg.isVisible('#devAdd'),'не «Мои устройства»: '+await h());await ev(pg,()=>closeFull('stg'));
 await pg.click(T+'[data-tip="now:hc"] b');ok(await h()==='Сторонние данные'&&await pg.isVisible('#srcCard [data-srcset=hc]'),'не «Сторонние данные»');await ev(pg,()=>closeFull('stg'));
 /* подключили: ушли сами */
 await ev(pg,()=>{S.health.on=true;S.devices=[{id:'a',type:'scale',brand:'',model:'В'}];show('sum')});ok(await n()===0,'не ушли после подключения');
 /* скрыли одну: вторая остаётся, после перезапуска не вернулась */
 await ev(pg,()=>{S.health.on=false;S.devices=[];show('sum')});await pg.click(T+'[data-tipoff=dev]');ok(await n()===1&&!(await pg.locator('#stg.on').count()),'скрытие');ok(await ev(pg,()=>setupTips().map(x=>x.set).join()==='src'&&S.settings.tipOff.dev===1),'не запомнилось')});
await test('После возврата доступа предупреждение уходит, числа обновляются',async pg=>{
 const r=await ev(pg,async()=>{window.Capacitor=window.Capacitor||{};Capacitor.Plugins=Capacitor.Plugins||{};const n=()=>new Date().toISOString();Capacitor.Plugins.Health={checkAuthorization:async()=>({readAuthorized:HC_READ.slice(),readDenied:[]}),readSamples:async()=>({samples:[]}),queryAggregated:async o=>({samples:o.bucket==='day'&&o.dataType==='steps'?[{startDate:n(),value:2919}]:[]}),queryWorkouts:async()=>({workouts:[]})};
  S.health={on:true,noAcc:true,last:Date.now(),steps:[],hr:[],sleep:[],arc:{st:{[today()]:138}}};await hcSync(false,true);show('sum');return{n:hlToday().steps,m:metVal('steps',today()).v,no:S.health.noAcc,read:S.health.read>0,w:document.querySelectorAll('#sumPage [data-sm="now:acc"]').length}});
 ok(r.n===2919&&r.m===2919&&!r.no&&r.read&&!r.w,JSON.stringify(r))});
await test('Одно число на всех экранах: шаги, сон, калории, средние, тренировки, вес до цели',async pg=>{
 await ev(pg,()=>{const td=today();S.active=null;S.settings.hgoals={kcal:500,steps:7000,min:30};S.profile.goal='lose';S.settings.goalWeight=90;S.meas=[];[100.7,98.5,98.7,98.8,98.6].forEach((w,i)=>S.meas.push({date:dAgo(5-i-(i>3?1:0)),weight:w}));
  S.hist=[{id:'a',date:td,ts:Date.now(),title:'Вело',dur:3600,kcal:639,kcalMan:1,ex:[{id:'bike',kind:'cardio',sets:[{reps:60}]}]},{id:'b',date:td,ts:Date.now()-9e6,title:'Обрывок',dur:70,kcal:6,kcalMan:1,ex:[{id:'bench',kind:'reps',sets:[{reps:12,w:20}]}]}];
  /* как на снимках: свежих записей нет, в архиве есть; вчера и позавчера пусто */
  S.health={on:true,last:Date.now(),steps:[],hr:[],sleep:[],wo:[],arc:{st:{[td]:138,[dAgo(3)]:6200,[dAgo(5)]:6200},km:{[td]:.1},sl:{[td]:441}}};save()});
 const txt=s=>pg.locator(s).first().innerText();const d=s=>s.replace(/[^0-9]/g,'');
 await ev(pg,()=>{SMT='day';show('sum')});const a=d((await txt('#sumPage [data-hx=steps] b'))),sl=await txt('#sumPage [data-sm="met:sleep"] b'),kc=d(await txt('#sumPage [data-blk=day] .sp [data-hc=kcal] b'));
 await ev(pg,()=>show('hl'));const b=d(await txt('#healthBox [data-hx=steps] b')),av1=d(await txt('#healthBox .hcd[data-hc=steps] .hcv'));
 await ev(pg,()=>openMet('steps','d'));const c=d(await txt('#mtBig')),km=await pg.locator('#met .msr',{hasText:'Расстояние'}).innerText(),kk=d(await pg.locator('#met .msr',{hasText:'Ккал за шаги'}).locator('b').innerText());
 await ev(pg,()=>openMet('steps','w'));const av2=d(await txt('#mtBig'));await ev(pg,()=>openMet('sleep','d'));const sl2=await txt('#mtBig');await ev(pg,()=>openMet('kcal','d'));const act=await txt('#mtAct');
 ok(a==='138'&&b==='138'&&c==='138',`шаги: Сводка ${a}, Здоровье ${b}, экран ${c}`);ok(/0,1 км/.test(km)&&+kk>0,'расстояние или ккал за шаги: '+km+' '+kk);ok(sl===sl2&&/7 ч/.test(sl),`сон: ${sl} и ${sl2}`);ok(d(act)===kc,`активные калории: ${kc} и ${act}`);
 const r=await ev(pg,()=>{const av=stepsAvg(stepsLast(7));const w=document.createElement('div');w.innerHTML=sumWeekHtml();const g=glCalc();openMet('kcal','w');const kw=document.getElementById('mtBig').innerText;openBody('weight');const bd=[...document.querySelectorAll('#bdChg .tl')].map(x=>x.innerText).find(x=>/до цели/.test(x));
  return{av,week:w.innerText.replace(/[^0-9а-яё ]/gi,''),avT:healthReport().cards.find(c=>c.k==='steps').tips[0],kw,wk:w.querySelector('.fat:nth-child(2) b').innerText,bd,left:num(Math.abs(g.left).toFixed(1)),cmp:cmpWo([dAgo(6),today()]).n,tot:woTotal(),ret:retro({from:today(),to:today(),mode:'m'}).n}});
 ok(av1===av2&&+av1===r.av&&d(r.avT).startsWith(av1),`средние шаги: ${av1} ${av2} ${r.av} ${r.avT}`);ok(/До цели 7\s?000/.test(r.avT.replace(/\u00a0/g,' ')),'совет считает чужую цель: '+r.avT);ok(d(r.kw)===d(r.wk),`расход за неделю: ${r.kw} и ${r.wk}`);ok(r.bd&&r.bd.includes(r.left+' кг'),`до цели: ${r.bd} и ${r.left}`);ok(r.cmp===1&&r.tot===1&&r.ret===1,'обрывок посчитан тренировкой: '+JSON.stringify([r.cmp,r.tot,r.ret]))});
await test('Перебор калорий: Сводка и привычки судят одинаково',async pg=>{
 const r=await ev(pg,()=>{const g=foodGoals().kcal,t=k=>{foodDay(today()).items=[{n:'Рис',g:100,kcal:Math.round(g*k),t:'13:00'}];save();return[habDay(today()).bad.some(b=>b.k==='over'),sumAttn().some(a=>/Перебор/.test(a.t))].join()};S.profile.goal='lose';return[t(1.05),t(1.1)]});
 ok(r[0]==='false,false'&&r[1]==='true,true',JSON.stringify(r))});
await test('Кольца: при нуле кольцо пустое, старый сон подписан датой',async pg=>{
 const r=await ev(pg,()=>{const e=document.createElement('div');e.innerHTML=hlRings({kcal:10,steps:0,min:0},{kcal:500,steps:8000,min:30});S.health={on:true,last:Date.now(),steps:[],hr:[],sleep:[],arc:{st:{},sl:{[dAgo(3)]:400}}};SMT='day';show('sum');return{n:[...e.querySelectorAll('[data-ring]')].map(g=>g.querySelectorAll('circle').length).join(),t:document.querySelector('#sumPage [data-sm="met:sleep"] span').innerText,d:dshort(dAgo(3))}});
 ok(r.n==='2,1,1','дуги: '+r.n);ok(r.t.includes(r.d),'сон без даты: '+r.t)});
await test('Близость: дни в календаре различаются по виду и числу раз', async pg => {
  const r = await ev(pg, () => {
    S.settings.mods = Object.assign(S.settings.mods || {}, { intim: true }); const L = lifeState().intim; const m = today().slice(0, 8);
    L.push({ id: 'a', d: m + '01', t: '10:00', type: 'sex', feel: 5, n: 1 }, { id: 'b', d: m + '02', t: '10:00', type: 'solo', feel: 3, n: 1 }, { id: 'c', d: m + '03', t: '10:00', type: 'sex', feel: 4, n: 2 }, { id: 'd', d: m + '03', t: '22:00', type: 'solo', feel: 4, n: 1 });
    openLife('intim'); const c = d => document.querySelector('#life [data-lday="' + m + d + '"]');
    return { a: c('01').getAttribute('style'), b: c('02').getAttribute('style'), c: c('03').getAttribute('style'), ea: c('01').querySelector('.lce img').getAttribute('src'), eb: c('02').querySelector('.lce img').getAttribute('src'), n3: c('03').querySelectorAll('.lce img').length, bc: c('03').querySelector('.lcb').textContent, ba: !!c('01').querySelector('.lcb') };
  });
  ok(r.a !== r.b && r.b !== r.c && r.a !== r.c, 'дни одинаковые'); ok(r.ea.includes('p1') && r.eb.includes('s1') && r.n3 === 2, 'значки'); ok(r.bc === '×3' && !r.ba, 'число раз ' + r.bc); ok(r.c.includes('gradient'), 'оба вида');
  await pg.click('#life [data-ins="sex"]'); await pg.waitForSelector('#sheetIn [data-inl]'); ok((await pg.locator('#sheetIn [data-inl]').count()) === 2, 'плитка не показала записи');
  await pg.click('#sheetIn [data-close]'); await pg.click('#life [data-lday$="-03"]'); await pg.waitForSelector('#sheetIn [data-inl]'); ok((await pg.locator('#sheetIn [data-inl]').count()) === 2, 'день не показал записи');
  await pg.click('#sheetIn [data-inl="c"]'); await pg.waitForSelector('#inOk');
});
await test('Тело: график за выбранный период, листание назад', async pg => {
  const r = await ev(pg, () => {
    S.meas = []; for (let i = 0; i < 400; i += 2) S.meas.push({ date: dAgo(i), weight: 95 + i / 100 }); S.meas.sort((a, b) => a.date < b.date ? -1 : 1);
    openBody('weight'); const n = () => document.querySelectorAll('#bdSc .bdp').length; const o = { m: n() };
    document.querySelector('[data-bper="w"]').click(); o.w = n();
    document.querySelector('[data-boff="1"]').click(); o.w2 = n(); o.sel = BD.sel; o.off = BD.off;
    document.querySelector('[data-bper="y"]').click(); o.y = n(); o.vis = [...document.querySelectorAll('#bdSc .bdp')].filter(e => e.style.display !== 'none').length;
    document.querySelector('[data-bper="all"]').click(); o.all = n(); return o;
  });
  ok(r.m === 15 && r.w >= 3 && r.w <= 4, 'месяц/неделя: ' + r.m + ' ' + r.w); ok(r.off === 1 && r.w2 >= 3, 'листание ' + r.sel); ok(r.y > 150 && r.vis === 1, 'год: ' + r.y + ' ' + r.vis); ok(r.all === 200, 'всё ' + r.all);
});
await test('Пульс в фоне: служба запускается, замеры забираются без повторов', async pg => {
  const r = await ev(pg, async () => {
    const now = Math.floor(Date.now() / 1000); const st = { running: false, connected: false, bpm: 0, at: 0, err: '' }; let file = [[now - 600, 61], [now - 540, 63], [now - 540, 64], [now - 480, 300]];
    window.Capacitor = window.Capacitor || {}; Capacitor.Plugins = Capacitor.Plugins || {};
    Capacitor.Plugins.HrBg = { start: async o => { st.running = true; st.connected = true; st.mac = o.deviceId }, stop: async () => { st.running = false }, status: async () => st, take: async () => { const a = file; file = []; return { samples: a } } };
    S.settings.hrDevice = 'AA:BB'; S.settings.hrBg = true; hcState().own = [];
    const n1 = await hbgSync(); const n2 = await hbgSync(); const run1 = st.running, mac = st.mac;
    S.settings.hrBg = false; await hbgSync(); show('me'); meOpen('all'); renderSet();
    return { n1, n2, own: hrOwn().length, run1, mac, run2: st.running, row: !!document.getElementById('hbgRow') };
  });
  ok(r.n1 === 2 && r.n2 === 0 && r.own === 2, 'замеры: ' + JSON.stringify(r)); ok(r.run1 && r.mac === 'AA:BB' && !r.run2, 'служба: ' + JSON.stringify(r)); ok(r.row, 'нет строки в настройках');
});

await test('Пульс в фоне: пакеты удаляются из файла только после сохранения, сбой до подтверждения не теряет замеры',async pg=>{
 const r=await ev(pg,async()=>{const now=Math.floor(Date.now()/1000);const st={running:true,connected:true,bpm:0,at:0,err:''};let file=[];for(let i=0;i<7;i++)file.push([now-6000+i*60,60+i]);let acks=0,fail=true;
  window.Capacitor=window.Capacitor||{};Capacitor.Plugins=Capacitor.Plugins||{};
  Capacitor.Plugins.HrBg={start:async()=>{},stop:async()=>{},status:async()=>st,take:async o=>{const a=file.slice(0,3);return{samples:a,upto:a.length,more:file.length>3}},ack:async o=>{if(fail){fail=false;throw new Error('процесс остановлен')}acks++;file=file.slice(o.upto)}};
  S.settings.hrDevice='AA:BB';S.settings.hrBg=true;hcState().own=[];
  await hbgSync();const left=file.length;await hbgSync();return{left,own:hrOwn().length,file:file.length,acks}});
 ok(r.left===7,'файл почищен до подтверждения: '+JSON.stringify(r));ok(r.own===7&&r.file===0&&r.acks===3,'пакеты: '+JSON.stringify(r))});

await test('Конфиденциальность: политика NookFit открывается из «Облако и ИИ» и честно описывает фото',async pg=>{
 await ev(pg,()=>{show('me');try{meOpen('all')}catch(e){}renderCloud()});await pg.click('#ppLink');await pg.waitForTimeout(500);
 const f=pg.frameLocator('#sheet iframe');const t=await f.locator('body').innerText();ok(t.includes('NookFit')&&!t.includes('Подход'),'старое имя в политике');
 ok(/Фото прогресса/.test(t)&&/галочк/.test(t)&&/Доступ ИИ/.test(t),'нет разделения аккаунта и доступа ИИ');
 ok(await ev(pg,()=>{S.share.photos=false;return!forServer().photos}),'фото уходят без галочки')});
await test('Подсказки «Сейчас» на Тренировках реагируют на нажатие', async pg => {
  await ev(pg, () => { S.hist = []; show('home') });
  const n = await pg.locator('#v-home .now [data-tip]').count(); ok(n >= 1, 'нет строк подсказок');
  for (let i = 0; i < n; i++) {
    await ev(pg, () => { closeSheet(); document.querySelectorAll('.full.on').forEach(e => e.classList.remove('on')); show('home'); window.__fl = 0; if (!window.__tf) { window.__tf = tipFlash; tipFlash = function (e) { window.__fl++; return window.__tf(e) } } });
    const tx = await pg.locator('#v-home .now [data-tip]').nth(i).innerText(); await pg.locator('#v-home .now [data-tip]').nth(i).click(); await pg.waitForTimeout(250);
    const r = await ev(pg, () => ({ v: view, full: document.querySelectorAll('.full.on').length, fl: window.__fl }));
    ok(r.v !== 'home' || r.full > 0 || r.fl > 0, 'строка не реагирует: ' + tx.slice(0, 40));
  }
});
await test('Справочник еды: карточка, правка параметров, своя позиция, поиск берёт новые значения', async pg => {
  await ev(pg, () => show('eat')); await pg.click('#fdRef'); await pg.waitForSelector('#fref.on #frList [data-rf]');
  await pg.fill('#frQ', 'манты'); await pg.click('#frList [data-rf^="Манты"]'); await pg.waitForSelector('#rcEdit');
  const k0 = await pg.innerText('#rcK'); await pg.click('#rcEdit'); await pg.fill('#reK', '321'); await pg.fill('#reP', '14'); await pg.click('#reOk'); await pg.waitForSelector('#rcDel');
  let r = await ev(pg, () => { const x = foodFind('манты')[0]; return { k: x.k, my: x.my, n: refState().length, srv: (forServer().food.ref || []).length } });
  ok(r.k === 321 && r.my === 1 && r.n === 1 && r.srv === 1 && k0 !== '321', 'правка: ' + JSON.stringify(r) + ' было ' + k0);
  await pg.click('#rcAdd'); await pg.waitForSelector('#recA'); ok((await pg.innerText('#sheetIn')).includes('321'), 'в дневник пошли старые значения'); await pg.click('#sheetIn [data-close]');
  await ev(pg, () => openRef()); await pg.click('#frAdd'); await pg.fill('#reN', 'Самса бабушкина'); await pg.fill('#reK', '280'); await pg.click('#reOk'); await pg.waitForSelector('#rcDel'); await pg.click('#sheetIn [data-close]');
  await pg.click('#frTabs [data-frt=my]'); ok(await pg.locator('#frList [data-rf]').count() === 2, 'вкладка «Мои»');
  await pg.click('#frList [data-rf^="Манты"]'); await pg.click('#rcDel'); r = await ev(pg, () => ({ k: foodFind('манты')[0].k, n: refState().length })); ok(r.k !== 321 && r.n === 1, 'сброс к общей базе: ' + JSON.stringify(r));
});
await test('Пульс: вид «Час» по минутам, итог по зонам, подсказки в кардио и по времени', async pg => {
 const r=await ev(pg,()=>{const h=hcState();const d0=Date.parse(today()+'T00:00')/1000;h.own=[];for(let m=8*60;m<8*60+40;m++)h.own.push([d0+m*60,70+m%20]);
  openMet('hr','h');return{h:MT.h,n:document.querySelectorAll('#met .mb').length,dots:document.querySelectorAll('#met .hrd').length,tabs:document.querySelectorAll('#met [data-mm]').length,txt:document.getElementById('met').innerText}});
 ok(r.h===8&&r.n===60&&r.dots===40&&r.tabs===4,'час не построен: '+JSON.stringify({h:r.h,n:r.n,d:r.dots,t:r.tabs}));ok(r.txt.includes('Сводка за час')&&r.txt.includes('40 мин из 60')&&r.txt.includes('08:00–09:00'),'нет сводки за час');
 await pg.click('#met .mb[data-mb="5"]');ok(/08:05 · 75 уд\/мин/.test(await pg.innerText('#mtSel')),'минута не показана: '+await pg.innerText('#mtSel'));
 await pg.click('#mtPrev');ok((await pg.innerText('#mtDate')).includes('07:00–08:00')&&(await pg.innerText('#met')).includes('нет замеров'),'стрелка часа не работает');
 await pg.click('#met [data-mhh="8"]');ok((await pg.innerText('#mtDate')).includes('08:00–09:00'),'чип часа не открыл час');await pg.click('#mtBack');
 const z=await ev(pg,()=>{const t=Date.now();HR.log=[];for(let i=0;i<300;i++)HR.log.push([t-300000+i*1000,i<100?100:i<200?135:160]);const s=hrSummary(t-300001);const html=hrBlock(s);
  /* без живого пульса берём минутные замеры */HR.log=[];const o=hcState().own;o.length=0;const now=Math.floor(Date.now()/1000);for(let i=5;i>=0;i--)o.push([now-i*60,120]);const s2=hrSummary(Date.now()-6*60000);return{z:s.hrZ,html,avg2:s2.hrAvg}});
 ok(z.z.filter(v=>v>0).length>=3&&z.html.includes('Время в зонах пульса')&&z.html.includes('Анаэробная')&&z.html.includes('Жиросжигание'),'нет зон в итоге: '+JSON.stringify(z.z));ok(z.avg2===120,'итог не взял минутные замеры: '+z.avg2);
 const c=await ev(pg,()=>{S.settings.voice=false;S.settings.sound=false;COS.msgs.length=0;const mx=hrMax();bike.phases=bikePhases('even',30);bike.run=true;bike.idx=1;COS.idx=1;COS.at=Date.now()-60000;COS.last=0;bike.start=Date.now()-400000;
  const put=v=>{HR.id='x';HR.bpm=v;HR.at=Date.now();HR.log=[[Date.now(),v]]};put(Math.round(mx*.9));coBikeTick();const hi=COS.msgs.slice(-1)[0];COS.last=0;put(Math.round(mx*.4));coBikeTick();const lo=COS.msgs.slice(-1)[0];
  COS.last=0;coSet('hr',false);const n=COS.msgs.length;coBikeTick();const off=COS.msgs.length===n;coSet('hr',true);
  const st={pk:0};COS.msgs.length=0;coPct(10,100,st);coPct(50,100,st);coPct(100,100,st);coPct(151,100,st);coPct(205,100,st);const pct=COS.msgs.slice();coSet('pct',false);coPct(260,100,st);const pOff=COS.msgs.length===pct.length;coSet('pct',true);bike.run=false;HR.id=null;return{hi,lo,off,pct,pOff}});
 ok(/Сбавь темп/.test(c.hi)&&/Ускорься/.test(c.lo)&&c.off,'подсказки по пульсу: '+JSON.stringify(c));ok(c.pct.length===3&&/Половина/.test(c.pct[0])&&/150/.test(c.pct[1])&&/200/.test(c.pct[2])&&c.pOff,'отметки времени: '+JSON.stringify(c.pct));
 await ev(pg,()=>coachSheet());await pg.click('.sheet [data-cok=zone][data-cov=own]');ok(await pg.isVisible('#coLo'),'свои границы не открылись');await pg.click('.sheet [data-cok=every][data-cov="120"]');
 ok(await ev(pg,()=>CO().zone==='own'&&CO().every===120),'настройки подсказок не сохранились');
});

await test('Шрифт: выбор в настройках применяется и сохраняется', async pg => {
 await ev(pg,()=>{show('me');meOpen('all');renderSet()});ok(await pg.locator('#fntBox [data-fnt]').count()===7,'нет выбора шрифтов');
 await ev(pg,()=>document.querySelector('#fntBox [data-fnt="Manrope"]').click());
 const r=await ev(pg,async()=>{await document.fonts.load("600 16px 'Manrope'",'Пульс');return{set:S.settings.font,v:getComputedStyle(document.documentElement).getPropertyValue('--font'),ff:getComputedStyle(document.body).fontFamily,ok:document.fonts.check("600 16px 'Manrope'",'Пульс'),on:document.querySelector('#fntBox [data-fnt="Manrope"]').classList.contains('on')}});
 ok(r.set==='Manrope'&&/Manrope/.test(r.ff)&&r.ok&&r.on,'шрифт не применился: '+JSON.stringify(r));
 await ev(pg,()=>document.querySelector('#fntBox [data-fnt=""]').click());ok(await ev(pg,()=>!S.settings.font&&!/Manrope/.test(getComputedStyle(document.body).fontFamily)),'системный шрифт не вернулся');
});

await test('Загруженная история (через ИИ): попадает в архив, графики и не затирает свежее', async pg => {
 const r=await ev(pg,()=>{const d1=dAgo(200),d2=dAgo(3);const h=hcState();h.arc=h.arc||{};h.arc.st=h.arc.st||{};h.arc.st[d2]=7777;
  S.himp={ts:5,days:{[d1]:{st:8123,sl:431,rh:61,hn:50,hx:140},[d2]:{st:1}},wo:[{d:d1,t:'бег',min:32,kcal:310,km:5.1}]};const a=hcArc();
  const m=merge({himp:{ts:9,days:{[d1]:{st:9000}},wo:[]},hist:[],meas:[]},{himp:S.himp,hist:[],meas:[]});openMet('min','d',d1);
  return{st:a.st[d1],sl:a.sl[d1],rh:a.rh[d1],keep:a.st[d2],mn:a.mn[d1],mst:m.himp.days[d1].st,msl:m.himp.days[d1].sl,mwo:m.himp.wo.length,txt:document.getElementById('met').innerText}});
 ok(r.st===8123&&r.sl===431&&r.rh===61&&r.mn===32,'история не попала в архив: '+JSON.stringify(r));ok(r.keep===7777,'свежие данные затёрты');ok(r.mst===9000&&r.msl===431&&r.mwo===1,'объединение с сервером: '+JSON.stringify(r));ok(r.txt.includes('Бег')&&r.txt.includes('из загруженной истории'),'тренировка из истории не показана');
});

await test('Справочник: вкладки «Избранное» и «Часто ем» добавляют в дневник', async pg => {
 await ev(pg,()=>{const f=foodState();f.star.unshift({id:'s1',t:'d',n:'Манты домашние',kcal:600,p:30,f:28,c:56,g:300});f.fav.unshift({n:'Кофе с молоком',kcal:60,p:3,f:3,cb:5,c:7});save();show('eat');openRef()});
 ok(await pg.locator('#frList .frg').count()===3&&(await pg.innerText('#frList .frg >> nth=0')).includes('Блюда'),'нет групп в справочнике');await pg.click('#frList [data-frk=n]');ok(await ev(pg,()=>FR.kind==='n'&&FR.tab==='all'&&document.querySelector('#frKinds .on').dataset.frk==='n'&&!document.querySelector('#frList .frg')),'переход ко всей группе не сработал');
 await pg.click('#frTabs [data-frt=star]');ok(!(await pg.innerText('#frList')).includes('Манты домашние'),'избранное не делится по видам');await pg.click('#frKinds [data-frk=d]');ok((await pg.innerText('#frList')).includes('Манты домашние'),'блюда нет в избранном блюд');await pg.click('#frKinds [data-frk=""]');ok(await pg.locator('#frList .frg').count()>=1,'нет групп в избранном');
 await pg.click('#frTabs [data-frt=star]');ok((await pg.innerText('#frList')).includes('Манты домашние'),'избранного нет в справочнике');
 await pg.click('#frTabs [data-frt=fav]');const t=await pg.innerText('#frList');ok(t.includes('Кофе с молоком')&&t.includes('записано 7 раз'),'«часто ем» нет: '+t.slice(0,80));
 await pg.click('#frTabs [data-frt=star]');await pg.click('#frList [data-rfs=s1]');ok(await pg.isVisible('#sheet.on')&&!(await pg.isVisible('#fref.on')),'окно добавления не открылось');
 ok(await ev(pg,()=>/Манты домашние/.test(document.getElementById('sheetIn').innerHTML)||[...document.querySelectorAll('#sheetIn input')].some(i=>/Манты домашние/.test(i.value))),'блюдо не подставилось');
});

await test('Справочник: «Мои» пополняется из дневника, звёздочка в списке, избранное от ИИ', async pg => {
 const r=await ev(pg,()=>{refLearn('Бабушкин пирог тест',320,8,{f:14,c:40},0,null);const P=refBase(FOOD_DB[0].n);refLearn(P.n,P.k*2,10,{f:5,c:5},100,P);refLearn(FOOD_DB[1].n,FOOD_DB[1].k,5,{f:1,c:1},100,FOOD_DB[1]);
  const L=refState();const m=merge({food:{days:{},star:[{id:'ai1',ai:1,t:'p',n:'Лагман',k:120,p:6,f:4,c:14,g:350}]},hist:[],meas:[]},{food:S.food,hist:[],meas:[]});const m2=merge({food:{days:{},star:[{id:'ai1',ai:1,t:'p',n:'Лагман',k:120}]},hist:[],meas:[]},{food:Object.assign({},m.food,{star:[]}),hist:[],meas:[]});
  return{n:L.length,own:L.some(q=>q.n==='Бабушкин пирог тест'),ed:(L.find(q=>q.n===P.n)||{}).k,k2:P.k*2,ai:m.food.star.some(q=>q.n==='Лагман'),once:!m2.food.star.some(q=>q.n==='Лагман')}});
 ok(r.n===2&&r.own&&r.ed===r.k2,'«Мои» не пополнились: '+JSON.stringify(r));ok(r.ai&&r.once,'избранное от ИИ: '+JSON.stringify(r));
 await ev(pg,()=>{show('eat');openRef()});await pg.click('#frTabs [data-frt=my]');ok(await pg.locator('#frList [data-rf]').count()===2,'вкладка «Мои» пустая');
 await pg.click('#frList [data-rfst="Бабушкин пирог тест"]');ok(await ev(pg,()=>foodState().star.some(q=>q.n==='Бабушкин пирог тест')),'звёздочка не добавила в избранное');
 await pg.click('#frTabs [data-frt=star]');ok((await pg.innerText('#frList')).includes('Бабушкин пирог тест'),'нет во вкладке избранного');
});

await test('Велотренажёр: старт дня с кардио открывает таймер, подписи двух времён, разминку можно убрать',async pg=>{
 await ev(pg,()=>{S.active=null;S.settings.bikeWarm=true;return startItems('Вело',[{ex:'bike',sets:1,reps:30,w:0,rest:0}],null)});await pg.waitForTimeout(300);
 ok(await pg.isVisible('#bk.on'),'экран таймера не открылся сам');ok(await ev(pg,()=>!bike.run),'таймер пошёл без кнопки');
 ok(await pg.locator('#bkPlan .bkst3 > div').count()===3&&(await pg.innerText('#bkPlan')).includes('Разминка'),'нет этапов');
 await pg.click('#bkPlan [data-bkwm="0"]');ok(await ev(pg,()=>!bike.phases.some(x=>x.n==='Разминка')&&bike.phases.reduce((a,x)=>a+x.s,0)===1800),'разминка не убралась');ok(!(await pg.innerText('#bkPlan .bkst3')).includes('Разминка'),'разминка осталась в плане');
 await pg.click('#bkPlan [data-bkwm="3"]');ok(await ev(pg,()=>bike.phases[0].n==='Разминка'&&bike.phases[0].s===180),'разминка 3 мин не встала');await pg.click('#bkPlan [data-bkwm="5"]');await pg.click('#bkGo');await pg.waitForTimeout(500);ok((await pg.innerText('#bkLbl')).includes('до конца'),'нет подписи времени тренировки');ok((await pg.innerText('#bkTotal')).includes('Этап 1 из '),'нет общего остатка: '+await pg.innerText('#bkTotal'));
 await ev(pg,()=>{finishBike();document.getElementById('bk').classList.remove('on');S.active=null;closeFull('wo')})});
await test('Кардио: подсказки по пульсу выключены — голос молчит про темп, сигналы остаются; кнопки внизу не висят над текстом',async pg=>{
 await ev(pg,()=>{window.SAID=[];window.BEEPS=0;const s0=say;say=function(t){SAID.push(t);return s0(t)};const b0=beep;beep=function(){BEEPS++;return b0.apply(this,arguments)};document.documentElement.style.setProperty('--sab','48px');
  S.active=null;S.settings.voice=true;S.settings.bikeWarm=false;S.settings.coach={hr:true};S.settings.bikeModes={bike:'int'};return startItems('Вело',[{ex:'bike',sets:1,reps:30,w:0,rest:0}],null)});await pg.waitForTimeout(400);
 const jump=k=>ev(pg,k=>{SAID.length=0;BEEPS=0;bike.start=Date.now()-bike.phases.slice(0,k).reduce((a,x)=>a+x.s,0)*1000-500;tickBike();return{said:SAID.slice(),beeps:BEEPS}},k);
 await pg.click('#bkGo');let r=await jump(1);ok(r.said.some(t=>/^Спокойно/.test(t)),'с подсказками этап не назван: '+JSON.stringify(r));
 await ev(pg,()=>{coachSheet()});await pg.click('.sheet [data-co=hr]');await ev(pg,()=>{closeSheet();HR.bpm=190;HR.at=Date.now();for(let i=0;i<5;i++)HR.log.push([Date.now(),190]);COS.last=0;COS.at=0});
 for(const k of [2,3,4]){r=await jump(k);ok(!r.said.length&&r.beeps>0,'подсказки выключены, этап '+k+': '+JSON.stringify(r))}
 r=await jump(11);ok(r.said.join()==='Половина времени позади','время не должно зависеть от пульса: '+JSON.stringify(r));
 r=await jump(99);ok(r.said.some(t=>/^План выполнен/.test(t))&&r.beeps>0,'конец плана: '+JSON.stringify(r));
 const g=await ev(pg,()=>{const q=document.getElementById('bk');q.scrollTop=40;return{gap:innerHeight-document.querySelector('#bk .wobar').getBoundingClientRect().bottom,more:q.scrollHeight>q.clientHeight+40}});ok(g.more&&Math.abs(g.gap)<1,'под кнопками щель: '+JSON.stringify(g));
 await ev(pg,()=>{finishBike();S.active=null;closeFull('wo')})});
await test('Итог кардио: время по таймеру, пульс свёрнутого приложения из фоновых замеров, без «подходов»',async pg=>{
 const r=await ev(pg,async()=>{S.active=null;S.settings.rate=false;const now=Date.now(),t0=now-30*60000;await startItems('Вело',[{ex:'bike',sets:1,reps:30,w:0,rest:0}],null);S.active.start=now-62*60000;
  const e=S.active.ex[0];e.sets[0].done=true;e.sets[0].reps=30;e.sec=1800;e.t0=t0;document.getElementById('bk').classList.remove('on');
  HR.log=[];for(let i=0;i<60;i++)HR.log.push([t0+i*5000,120]);const h=hcState();h.own=[];for(let m=-20;m<30;m++)h.own.push([Math.round((t0+m*60000)/1000),m<0?90:125]);
  await finishWorkout();const x=S.hist[S.hist.length-1];return{dur:x.dur,z:(x.hrZ||[]).reduce((a,b)=>a+b,0),min:x.hrMin}});
 ok(r.dur===1800,'время не по таймеру: '+r.dur);ok(r.z>1500&&r.z<2000,'зоны не покрывают тренировку: '+r.z);ok(r.min>=120,'в пульс попало время до старта: '+r.min);
 await pg.waitForTimeout(600);const t=await pg.innerText('#sheet');ok(t.includes('30 мин')&&!t.includes('подходов'),'итог: '+t.slice(0,120));await ev(pg,()=>{closeSheet();S.hist.pop();HR.log=[];hcState().own=[];save()})});
await test('Фото еды: ИИ ставит фото блюду, миниатюры уходят на сервер и возвращаются на другом телефоне',async pg=>{
 const r=await ev(pg,async()=>{const c=document.createElement('canvas');c.width=c.height=300;const g=c.getContext('2d');g.fillStyle='#e33';g.fillRect(0,0,300,300);const img=c.toDataURL('image/png');
  S.food={days:{[today()]:{items:[{id:'i1',n:'Манты',kcal:400,p:20}],water:0}},aiph:[{id:'p1',n:'манты',st:'wait',ts:Date.now(),data:img}]};foodState();localStorage.removeItem('podhod-snapth');localStorage.removeItem('podhod-thq');localStorage.setItem('podhod-thmig','1');
  const n=await aiPhApply();const ref=refState().find(q=>fnorm(q.n)==='манты'),it=S.food.days[today()].items[0];
  const srv={};const sy=S.sync,ap=api;S.sync={url:'https://x.invalid',token:'t'};api=async(path,opt)=>{if(opt&&opt.method==='PUT'){Object.assign(srv,JSON.parse(opt.body).set);return{status:200,body:{ok:true}}}const ks=decodeURIComponent(path.split('keys=')[1]||'').split(',');const th={};ks.forEach(k=>{if(srv[k])th[k]=srv[k]});return{status:200,body:{th}}};
  await thSync();const up=Object.keys(srv);localStorage.removeItem('podhod-snapth');const gone=!foodPh(it);await thSync();const back=foodPh(it);S.sync=sy;api=ap;
  return{n,ref:!!(ref&&ref.ph),itph:it.ph,st:S.food.aiph[0].st,data:!!S.food.aiph[0].data,up,gone,back:String(back).slice(0,22),small:String(back).length<40000}});
 ok(r.n===1&&r.ref&&r.itph==='ap1','фото не встало: '+JSON.stringify(r));ok(r.st==='done'&&!r.data,'большая картинка не убрана');ok(r.up.includes('ap1'),'миниатюра не ушла на сервер');ok(r.gone&&r.back.startsWith('data:image/jpeg')&&r.small,'миниатюра не вернулась с сервера: '+r.back);
 await ev(pg,()=>{S.food={};localStorage.removeItem('podhod-snapth');save()})});
await test('Справочник: «Часто ем» показывает позиции справочника, категорию можно сменить в карточке',async pg=>{
 await ev(pg,()=>{S.food={days:{}};const f=foodState();for(let i=0;i<3;i++){const d=new Date(Date.now()-i*864e5).toISOString().slice(0,10);f.days[d]={items:[{id:'a'+i,n:'Огурцы свежие',kcal:15,p:1,g:100},{id:'b'+i,n:'Суп бабушкин тест',kcal:300,p:10,f:8,c:30,g:300}],water:0}}f.days[today()]=f.days[today()]||{items:[],water:0};show('eat');openRef()});
 await pg.click('#frTabs [data-frt=fav]');const t=await pg.innerText('#frList');ok(t.includes('Огурцы свежие')&&t.includes('записано 3 раз')&&t.includes('Суп бабушкин тест'),'нет позиций: '+t.slice(0,120));
 ok(await pg.locator('#frList [data-rf]').count()===2&&await pg.locator('#frList [data-rff]').count()===0,'строки не из справочника');ok(await ev(pg,()=>!refState().length),'показ вкладки записал в справочник');await pg.click('#frList [data-rf="Суп бабушкин тест"]');await pg.click('#rcEdit');ok(await ev(pg,()=>{const r=refState().find(q=>q.n==='Суп бабушкин тест');return r&&r.k===100&&r.g===300&&!r.auto}),'своё блюдо не попало в справочник на 100 г');await pg.click('#sheetIn [data-close]');
 await pg.click('#frList [data-rf="Огурцы свежие"]');await pg.waitForTimeout(300);ok(await pg.isVisible('#sheet #rcKind'),'нет выбора категории');await pg.click('#rcKind [data-rck=p]');await pg.waitForTimeout(300);
 ok(await ev(pg,()=>refGet('Огурцы свежие').kind==='p'),'категория не сменилась');ok(await pg.locator('#rcKind .on[data-rck=p]').count()===1,'карточка не обновилась');await ev(pg,()=>{closeSheet();closeFull('fref');S.food={};save()})});
await test('6.35: плавающее окно считает само: велотренажёр, отдых и подход уходят расписанием, а не текстом',async pg=>{
 const st=()=>ev(pg,()=>{const s=flState();return{...s,hrAt:0,hr:''}}),same=async w=>{const a=await st();await pg.waitForTimeout(1300);const b=await st();ok(JSON.stringify(a)===JSON.stringify(b),w+': состояние меняется само, в фоне оно замрёт: '+JSON.stringify([a,b]));return b};
 await ev(pg,async()=>{S.settings.pip=true;S.settings.pipKind='float';S.active=null;await startItems('Вело',[{ex:'bike',sets:1,reps:30,w:0,rest:0}],null)});await pg.waitForTimeout(300);await pg.click('#bkGo');
 const b=await same('велотренажёр'),P=await ev(pg,()=>({s:bike.start,n:bike.phases.map(p=>p.n),t:bike.phases.reduce((q,p)=>q+p.s,0)}));ok(b.mode==='plan'&&b.ends.length===P.n.length&&b.ends.length>3&&JSON.stringify(b.names)===JSON.stringify(P.n)&&Math.abs(b.ends.at(-1)-P.s-P.t*1000)<2&&b.over==='Сверх плана'&&Math.abs(b.from-P.s)<2,JSON.stringify(b));
 /* пропуск этапа сдвигает расписание, пропущенное в «всего» не идёт */await pg.click('#bkSkip');const c=await st();ok(c.ends[0]<=await ev(pg,()=>Date.now())+50&&Math.abs(c.from-b.from)<50,JSON.stringify([b.from,c.from]));
 /* экран таймера закрыли, а он идёт: окно показывает его же */await pg.click('#bkClose');ok((await st()).mode==='plan'&&(await st()).ends.length===b.ends.length,'закрытый экран таймера');
 await ev(pg,()=>{openBike(bike.item)});await pg.click('#bkGo');const z=await st();ok(z.mode==='text'&&z.t==='Пауза'&&/\d:\d\d/.test(z.big),'пауза: '+JSON.stringify(z));await ev(pg,()=>{bkReset();woDrop&&(S.active=null)});
 await ev(pg,()=>startItems('Сила',[newItem('squat'),newItem('plank')],null));await pg.waitForSelector('#woGo');await ev(pg,()=>startRest(40,''));const r=await same('отдых');ok(r.mode==='plan'&&r.ends.length===1&&r.names[0]==='Отдых'&&r.over==='Пора дальше'&&/дальше/.test(r.sub),JSON.stringify(r));
 await ev(pg,()=>{rest.end=Date.now()-3000});ok(/^\+0:0\d$/.test(await ev(pg,()=>pipInfo().big))&&await ev(pg,()=>pipInfo().t)==='Пора дальше','отдых сверх плана');await ev(pg,()=>{stopRest();const n=nextSet();setRun(n[0],n[1]);srGo()});ok((await same('подход')).mode==='up','подход на повторы');
 await ev(pg,()=>{srCancel();setRun(1,0);srGo()});const t=await same('планка');ok(t.mode==='plan'&&t.over==='Время вышло',JSON.stringify(t));await ev(pg,()=>{srCancel();S.active=null})});
await test('Кольца дня идут на второй круг, мини-окно тренировки показывает таймер и пульс',async pg=>{
 const r=await ev(pg,()=>{const d=document.createElement('div');d.innerHTML=hlRings({kcal:892,steps:3745,min:62},{kcal:500,steps:8000,min:30});return[...d.querySelectorAll('[data-ring]')].map(g=>g.dataset.ring+g.dataset.lap+':'+g.querySelectorAll('circle').length).join(' ')});
 ok(r==='kcal1:4 steps0:2 min2:4','кольца: '+r);
 await ev(pg,async()=>{S.active=null;await startItems('Вело',[{ex:'bike',sets:1,reps:30,w:0,rest:0}],null)});await pg.waitForTimeout(300);await pg.click('#bkGo');await ev(pg,()=>{HR.bpm=121;HR.at=Date.now();window.dispatchEvent(new CustomEvent('pipmode',{detail:{on:true}}))});await pg.waitForTimeout(600);
 const t=await pg.innerText('#pipv');ok(await pg.isVisible('#pipv.on')&&t.includes('Разминка')&&t.includes('121')&&/\d:\d\d/.test(t),'мини-окно: '+t);
 await ev(pg,()=>window.dispatchEvent(new CustomEvent('pipmode',{detail:{on:false}})));ok(!(await pg.isVisible('#pipv')),'мини-окно не закрылось');
 await ev(pg,()=>{renderSet()});ok(await ev(pg,()=>!!document.getElementById('pipRow')||!document.getElementById('coRow')),'нет строки настроек');
 if(await ev(pg,()=>!!document.getElementById('pipRow'))){await ev(pg,()=>{S.settings.pip=true;pipSheet()});await pg.click('#ppKind [data-v=float]');await ev(pg,()=>{const r=document.getElementById('ppA');r.value=40;r.oninput()});const f=await ev(pg,()=>({k:S.settings.pipKind,a:S.settings.pipA,w:pipWant(),st:flState()}));ok(f.k==='float'&&f.a===60&&!f.w&&f.st.on&&f.st.alpha===.6&&f.st.t,'плавающее окно: '+JSON.stringify(f));await pg.click('#ppKind [data-v=pip]');ok(await ev(pg,()=>pipWant()&&!flState().on),'обычное окно не вернулось');await ev(pg,()=>closeSheet())}
 await ev(pg,()=>{clearInterval(bike.t);bike.run=false;bike.paused=0;document.getElementById('bk').classList.remove('on');S.active=null;closeFull('wo');HR.bpm=0})});
await test('Питание: вкладки сверху, карточки приёмов, анализ с нажатием на день, календарь',async pg=>{
 await ev(pg,()=>{S.food={days:{}};const f=foodState(),y=ds(new Date(Date.now()-864e5));f.days[today()]={items:[{id:'a',n:'Каша',kcal:300,p:10,f:5,c:50,t:'08:00'},{id:'b',n:'Плов',kcal:700,p:25,f:30,c:80,t:'13:00'}],water:0};f.days[y]={items:[{id:'c',n:'Плов',kcal:900,p:30,f:40,c:90,t:'13:00'}],water:0};FD=today();FT='today';show('eat')});
 ok(await pg.locator('#ftTabs button').count()===4,'нет вкладок');ok(await pg.locator('#food .fmc').count()===2&&(await pg.innerText('#food .fmc >> nth=0')).includes('Завтрак'),'нет карточек приёмов');
 await pg.click('#food [data-fmadd=d]');await recAdd(pg,'Гречка тест',120,4,{noOpen:1,keep:1});ok(await pg.locator('#feMl [data-ml=d].on').count()===1,'приём не подставился');await ev(pg,()=>closeSheet());
 ok(await pg.locator('#food [data-fmrep]').count()===0,'«Повторить» осталось');await pg.click('#food [data-fmcp=b]');ok(await pg.locator('#sheetIn input[type=checkbox]').count()===0&&await pg.locator('#sheetIn .fiph').count()===0,'в копии галочки или фото записи');await pg.click('#sheetIn [data-fcs="0"][data-d="1"]');ok((await pg.inputValue('#sheetIn [data-fcq="0"]'))==='1.5','кнопка ＋ не прибавила');await pg.fill('#sheetIn [data-fcq="0"]','2');await pg.dispatchEvent('#sheetIn [data-fcq="0"]','input');ok((await pg.innerText('#sheetIn [data-fck="0"]')).startsWith('600'),'количество не пересчитало калории');await pg.click('#fcM [data-fcm=s]');await pg.fill('#fcT','17:30');await pg.click('#fcOk');ok(await ev(pg,()=>{const z=foodDay(today()).items.filter(i=>i.n==='Каша');return foodSum().kcal===1600&&z.length===2&&z[1].ml==='s'&&z[1].t==='17:30'&&z[1].kcal===600&&z[1].id!==z[0].id}),'копия приёма не записалась');
 await pg.click('#food [data-fmcp=b]');await pg.click('#sheetIn [data-fce="0"]');ok(await pg.isVisible('#recA')&&!(await pg.isVisible('#feMl'))&&(await pg.innerText('#feOk'))==='Готово','«Изменить» не открыло окно записи');await pg.fill('#recA','3');await pg.click('#feOk');ok(await pg.isVisible('#fcOk')&&(await pg.inputValue('#sheetIn [data-fcq="0"]'))==='3','после правки не вернулось в копию');
 await pg.click('#sheetIn [data-fcx="0"]');ok(await pg.isDisabled('#fcOk')&&(await ev(pg,()=>foodSum().kcal))===1600,'«Убрать» не убрало');await ev(pg,()=>closeSheet());
 await pg.click('#ftTabs [data-ft=anal]');let t=await pg.innerText('#food');ok(t.includes('Калории по дням')&&t.includes('В среднем')&&t.includes('Больше всего калорий')&&t.includes('Плов'),'анализ: '+t.slice(0,150));ok(await pg.locator('#food .fabar [data-fday]').count()===7,'нет столбиков');
 await pg.click('#food [data-fap="30"]');ok(await pg.locator('#food .fabar [data-fday]').count()===30,'месяц не открылся');
 const y=await ev(pg,()=>ds(new Date(Date.now()-864e5)));await pg.click(`#food .fabar [data-fday="${y}"]`);ok(await ev(pg,y=>FD===y&&FT==='anal',y)&&(await pg.innerText('#fdMini')).includes('900')&&(await pg.innerText('#ftTabs button >> nth=0'))!=='Сегодня','день не показался на месте');
 await pg.click('#food .fat[data-fnut=kcal]');await pg.waitForTimeout(300);ok(await pg.isVisible('#fnut.on,#sheet.on'),'плитка анализа не нажимается');await ev(pg,()=>{try{closeFull('fnut')}catch(e){}closeSheet()});
 await pg.click('#food [data-fash="-1"]');ok(await ev(pg,()=>FA.end<today()&&FD===FA.end),'период не сдвинулся');await pg.click('#food [data-fash="1"]');
 await pg.click('#ftTabs [data-ft=cal]');ok(await pg.locator('#food .fcd').count()>=28&&await pg.locator('#food .fcd[style*="--c"]').count()>=1,'нет календаря');await pg.click(`#food .fcd[data-fday="${y}"]`);ok(await ev(pg,y=>FD===y&&FT==='cal',y)&&(await pg.innerText('#fdMini')).includes('900')&&await pg.locator('#food .fcd.sel').count()===1,'день в календаре не выбрался на месте');await pg.click('#fdMini button[data-ft=today]');ok(await ev(pg,y=>FD===y&&FT==='today',y),'день не открылся');
 await pg.click('#fdRef');ok(await pg.isVisible('#fref.on')&&await ev(pg,()=>FT==='ref'&&$('food').contains($('fref'))&&!!document.querySelector('#ftTabs #fdRef.on')),'справочник не вкладкой');await pg.click('#ftTabs [data-ft=anal]');ok(await ev(pg,()=>!$('food').contains($('fref'))&&!$('fref').classList.contains('on')),'справочник не убрался');await pg.click('#fdRef');await ev(pg,()=>{closeFull('fref');S.food={};save()})});
await test('Вкладки сверху в «Здоровье» и «Сводке»: блоки по вкладкам, неделя и достижения',async pg=>{
 await ev(pg,()=>{window.PT_ALL=false;HLT='ov';SMT='day';show('hl')});ok(await pg.locator('#hlTabs button').count()===4,'нет вкладок здоровья');ok(await pg.isVisible('#healthBox [data-blk=rings]')&&!(await pg.isVisible('#healthBox .hcd[data-hc=sleep],#healthBox .hcd[data-hn=sleep]')),'обзор: не те блоки');
 await pg.click('#hlTabs [data-hlt=met]');ok(await pg.isVisible('#healthBox .hcd[data-hc=sleep],#healthBox .hcd[data-hn=sleep]')&&!(await pg.isVisible('#healthBox [data-blk=rings]')),'показатели: не те блоки');
 await pg.click('#hlTabs [data-hlt=body]');ok(await pg.isVisible('#hlBodyX')&&await pg.locator('#healthBox .hgrid>.hcd:not(.tabOff)').count()>=1,'тело: пусто');
 await pg.click('#hlTabs [data-hlt=life]');ok(await pg.isVisible('#healthBox [data-hab]'),'привычки: нет карточки');await pg.click('#hlTabs [data-hlt=ov]');
 await ev(pg,()=>show('sum'));ok(await pg.locator('#smTabs button').count()===3&&await pg.isVisible('#sumPage [data-blk=day]'),'нет вкладок сводки');
 await pg.click('#smTabs [data-smt=week]');let t=await pg.innerText('#smExtra');ok(t.includes('Тренировки')&&t.includes('Шаги')&&t.includes('Сон')&&!(await pg.isVisible('#sumPage [data-blk=day]')),'неделя: '+t.slice(0,100));ok(await pg.locator('#smExtra .sws').count()===4,'нет полосок недели');
 await pg.click('#smTabs [data-smt=ach]');ok(await pg.locator('#smExtra [data-fam]').count()>3,'нет достижений');await pg.click('#smExtra [data-fam] >> nth=0');await pg.waitForTimeout(300);ok(await pg.isVisible('#sheet.on'),'достижение не открылось');await ev(pg,()=>closeSheet());
 await pg.click('#smTabs [data-smt=day]');ok(await pg.isVisible('#sumPage [data-blk=day]')&&!(await pg.locator('#smExtra').count()),'день не вернулся')});
await test('Свайпы: листают верхние вкладки, потом нижние, не по кругу, закрывают дополнительное окно',async pg=>{
 const st=()=>ev(pg,()=>view+':'+(view==='sum'?SMT:view==='hl'?HLT:view==='eat'?FT:''));
 await ev(pg,()=>{window.PT_ALL=false;SMT='day';HLT='ov';FT='today';show('sum')});ok(await ev(pg,()=>swipe(-1))===false&&await st()==='sum:day','в начале свайп назад что-то сделал');
 const seq=[];for(let i=0;i<14;i++){await ev(pg,()=>swipe(1));seq.push(await st())}
 ok(seq.join(' ')==='sum:week sum:ach hl:ov hl:met hl:body hl:life home: cx: lib: eat:today eat:cal eat:anal eat:ref me:','порядок: '+seq.join(' '));
 ok(await ev(pg,()=>swipe(1))===false&&await st()==='me:','в конце свайп вперёд зациклился');await ev(pg,()=>swipe(-1));ok(await st()==='eat:ref'&&await pg.isVisible('#fref.on'),'назад с аккаунта не в справочник');
 await ev(pg,()=>{swipe(-1);openFnut('kcal')});ok(await pg.isVisible('#fnut.on'),'окно не открылось');await ev(pg,()=>swipe(1));ok(!(await pg.isVisible('#fnut.on'))&&await st()==='eat:anal','свайп не закрыл окно или перелистнул вкладку');
 await ev(pg,()=>foodGoalsSheet());await pg.waitForTimeout(200);await ev(pg,()=>swipe(-1));ok(!(await pg.isVisible('#sheet.on'))&&await st()==='eat:anal','свайп не закрыл шторку');
 await ev(pg,async()=>{await startItems('Тест',[{ex:'curl',sets:1,reps:10,w:10,rest:60}],null)});await pg.waitForTimeout(300);ok(await ev(pg,()=>swipe(1))===false&&await pg.isVisible('#wo.on'),'свайп закрыл тренировку');
 /* настоящий жест пальцем */
 await ev(pg,()=>{S.active=null;closeFull('wo');SMT='day';show('sum');const fire=(t,x)=>{const o=new Touch({identifier:1,target:document.body,clientX:x,clientY:300});document.body.dispatchEvent(new TouchEvent(t,{touches:t==='touchend'?[]:[o],changedTouches:[o],bubbles:true}))};fire('touchstart',300);fire('touchend',120)});ok(await st()==='sum:week','жест пальцем не сработал')});
await test('Настройки окном и оборудование: один браслет одной карточкой, группы, кнопки',async pg=>{
 await ev(pg,()=>{window.STG_ALL=false;S.settings.hrDevice='AA';S.settings.hrName='Smart Band 10 1212';S.devices=[{id:'a',type:'hr',brand:'',model:'Smart Band 10 1212',bid:'AA'},{id:'b',type:'band',brand:'',model:'Smart Band 10 1212'},{id:'c',type:'scale',brand:'',model:'Smart Band 10 1212'},{id:'d',type:'bike',brand:'',model:'Велик'}];openSettings()});
 ok(await pg.locator('#stg .wrap.one').count()===0,'раздел открыт сразу');await pg.click('#stg details.fold:visible>summary >> nth=0');await pg.waitForTimeout(150);ok(await pg.locator('#stg .wrap.one').count()===1,'раздел настроек не открылся окном');
 await pg.click('#stBack');ok(await pg.isVisible('#stg.on')&&await pg.locator('#stg .wrap.one').count()===0&&await pg.locator('#stg details.fold[open]').count()===0,'назад не вернул к плиткам');
 await pg.click('#stBack');ok(!(await pg.isVisible('#stg.on')),'настройки не закрылись');
 /* 5.80: устройства открываются из «Аккаунта» своим окном */
 await ev(pg,()=>{show('me');document.querySelector('#meTiles [data-meg=dev]').click()});await pg.waitForTimeout(150);
 ok(await pg.locator('#stg .wrap.one').count()===1&&await pg.locator('#stg .wrap>details.fold:visible').count()===1,'раздел не открылся окном');ok((await pg.innerText('#stg .topbar h2'))==='Мои устройства','заголовок окна: '+await pg.innerText('#stg .topbar h2'));
 const dv=await ev(pg,()=>S.devices.map(x=>x.type+':'+x.model).join('|'));ok(dv==='band:Smart Band 10 1212|scale:|bike:Велик','дубли не склеились: '+dv);
 ok(await pg.locator('#devCard .dvc').count()===3&&await pg.locator('#devCard .dvg').count()===3,'нет карточек или групп');
 const c=pg.locator('#devCard .dvc >> nth=0');ok(await c.locator('[data-dvtest]').count()===1&&await c.locator('[data-dev=hrDel]').count()===1&&await c.locator('[data-devdel]').count()===1,'нет кнопок проверить, отключить, удалить');
 ok((await c.innerText()).includes('Синхронизация')&&(await c.innerText()).includes('Состояние'),'нет строк синхронизации и состояния');ok(await ev(pg,()=>{const n=document.querySelector('#devCard .dvn');return n.scrollHeight<30}),'название не в одну строку');
 await c.locator('[data-dev=hrDel]').click();ok(await pg.locator('#stg .wrap.one').count()===1&&await pg.locator('#devCard .dvc >> nth=0').locator('.dvbt.go[data-dvtest]').count()===1,'после отключения окно закрылось или нет кнопки подключить');
 await pg.click('#stBack');ok(!(await pg.isVisible('#stg.on'))&&await pg.isVisible('#meTiles'),'назад из устройств не вернул в «Аккаунт»');
 await ev(pg,()=>{window.PT_ALL=false;show('hl')});ok((await pg.innerText('#hlTabs')).includes('Личное'),'вкладка не переименована');await ev(pg,()=>{window.STG_ALL=true})});
await test('Питание: запись в граммах, порциях, кг; справочник не меняется от количества',async pg=>{
 await ev(pg,()=>{show('eat')});await recAdd(pg,'Гречка тест',120,4,{g:200,keep:1});ok(+(await pg.inputValue('#recA'))===200&&!(await pg.locator('#sheetIn #feK,#sheetIn #feN').count()),'по умолчанию не порция в граммах или есть ручные поля');
 await pg.click('#recU [data-ru=por]');ok(+(await pg.inputValue('#recA'))===1,'в порциях не 1');await pg.click('#recP');ok(+(await pg.inputValue('#recA'))===1.5,'плюс в порциях');
 await pg.click('#recU [data-ru=kg]');ok(+(await pg.inputValue('#recA'))===0.3,'перевод в кг: '+await pg.inputValue('#recA'));ok((await pg.innerText('#recSum')).includes('360'),'калории: '+await pg.innerText('#recSum'));
 await pg.click('#recOpen');await pg.waitForSelector('#rcK');ok((await pg.innerText('#rcAdd')).includes('Назад'),'карточка справочника без возврата');await pg.click('#rcAdd');ok((await pg.inputValue('#recA'))==='0.3'&&await pg.locator('#recU [data-ru=kg].on').count()===1,'после карточки количество сбросилось');
 await pg.click('#feOk');const r=await ev(pg,()=>{const i=foodDay(FD).items.find(q=>q.n==='Гречка тест');return{k:i.kcal,g:i.g,u:i.u,a:i.a,rg:refGet('Гречка тест').g}});ok(r.k===360&&r.g===300&&r.u==='kg'&&r.a===0.3&&r.rg===200,'сохранение: '+JSON.stringify(r));
 await ev(pg,()=>{const k=foodDay(FD).items.findIndex(q=>q.n==='Гречка тест');foodEdit(k)});ok((await pg.inputValue('#recA'))==='0.3'&&await pg.locator('#recU [data-ru=kg].on').count()===1,'при правке не та единица')});
await test('Окно «Что съел»: фото и звёздочка из справочника, мл, привычки в справочнике',async pg=>{
 await ev(pg,()=>{snapTh('rT','data:image/gif;base64,R0lGODlhAQABAAAAACw=');foodState().ref=[{id:'q1',n:'Квас тестовый',k:30,p:0,f:0,c:7,g:400,kind:'n',ph:'rT',ts:1}];show('eat');foodEdit()});
 await pg.fill('#rcpQ','квас тест');ok(await pg.locator('#rcpL [data-rcp] img').count()===1,'в плитке нет фото');await pg.click('#rcpL [data-rcp="Квас тестовый"]');
 ok(await pg.locator('#sheetIn .card img').count()===1&&(await pg.innerText('#sheetIn .card')).includes('Напиток')&&(await pg.innerText('#sheetIn .card')).includes('порция 400'),'нет данных справочника');
 ok(+(await pg.inputValue('#recA'))===400&&(await pg.innerText('#recU')).includes('мл')&&(await pg.innerText('#recSum')).includes('120'),'порция или калории');
 await pg.click('#recStar');ok(await ev(pg,()=>refStarred('Квас тестовый'))&&(await pg.innerText('#recStar'))==='★','звёздочка не отметила сразу');await pg.click('#recStar');ok(await ev(pg,()=>!refStarred('Квас тестовый')),'звёздочка не сняла');await pg.click('#recStar');
 await pg.click('#recLk [data-lk="5"]');await pg.click('#recFl [data-fl="3"]');await pg.fill('#recNote','очень холодный');await pg.click('#feOk');
 ok(await ev(pg,()=>{const i=foodDay(FD).items.find(q=>q.n==='Квас тестовый');return i.like===5&&i.full===3&&i.note==='очень холодный'&&!i.ph}),'оценка, сытость, примечание или чужое фото');
 await ev(pg,()=>refEdit('Квас тестовый'));ok(await pg.locator('#reKind .tl').count()===3&&await pg.locator('#rePc').count()===1,'вид не плитками или нет веса штуки');await pg.click('#reHb [data-fhb=alc]');await pg.click('#reOk');await pg.waitForTimeout(150);
 ok(await ev(pg,()=>habDay(FD).bad.some(b=>b.k==='alc')),'привычка из справочника не сработала');
 await ev(pg,()=>{closeSheet();refEdit('Квас тестовый')});await pg.click('#reHb [data-fhb=alc]');await pg.click('#reOk');await pg.waitForTimeout(150);ok(await ev(pg,()=>!habDay(FD).bad.some(b=>b.k==='alc')),'снятый признак остался')});
await test('«Часто ем» в настройках, оценка тела плитками, кнопки «Тела»',async pg=>{
 await ev(pg,()=>{const f=foodState();f.fav=[];f.star=[];f.ref=[];for(let i=0;i<12;i++)f.fav.push({n:'Еда '+i,kcal:100+i,p:1,f:1,cb:1,c:20-i});window.STG_ALL=true;openSettings()});
 ok(await pg.locator('#foodSetCard [data-favh]').count()===12,'нет списка «Часто ем» в настройках');await pg.click('#foodSetCard [data-favn="5"]');await pg.click('#foodSetCard [data-favh="Еда 0"]');
 await ev(pg,()=>{closeFull('stg');show('eat');foodEdit(-1)});const L=await pg.locator('#rcpL [data-rcp]').evaluateAll(a=>a.map(x=>x.dataset.rcp));ok(L.length===5&&!L.includes('Еда 0')&&L[0]==='Еда 1','лимит или скрытие не сработали: '+L.join('|'));
 await pg.click('#rcpL [data-rcp="Еда 1"]');ok(await pg.isVisible('#recToRef'),'позиция не из справочника не предлагает добавить');await ev(pg,()=>{closeSheet();openSettings()});await pg.click('#foodSetCard [data-favn="99"]');await ev(pg,()=>{closeFull('stg');foodEdit(-1)});ok(await pg.locator('#rcpL [data-rcp]').count()===11,'вариант «Все» не показал все');await ev(pg,()=>closeSheet());
 await ev(pg,()=>openBody('weight'));ok(await pg.locator('#met .bd3 button').count()===3&&await pg.isVisible('#bdAdd'),'нет трёх кнопок');
 await ev(pg,()=>{closeFull('met');show('me')});if(await pg.locator('#compBox .cmpd').count()){ok(await pg.locator('#compBox .cmpg').count()>=1,'оценка тела не плитками');const w=await ev(pg,()=>{const a=document.querySelector('#compBox .cmpd'),g=a.parentElement;return a.offsetWidth<g.offsetWidth*.6});ok(w,'плитка во всю ширину')}});
await test('Окно подхода: − и + меняют повторы ровно на 1, сколько бы окон ни открывали',async pg=>{
 await ev(pg,async()=>{S.settings.camSet=false;/* одно число: «Стороны» выключены (плитки сторон проверяет тест «Стороны 6.08») */S.settings.sides=false;await startItems('Тест',[{ex:'curl',sets:4,reps:10,w:10,rest:60}],null)});await pg.waitForTimeout(300);
 for(let j=0;j<4;j++){await ev(pg,j=>{closeSheet();openSet(0,j,true)},j);const a=+(await pg.innerText('#seReps'));await pg.click('#sheetIn [data-k=reps][data-d="1"]');const b=+(await pg.innerText('#seReps'));await pg.click('#sheetIn [data-k=reps][data-d="-1"]');await pg.click('#sheetIn [data-k=reps][data-d="-1"]');const c=+(await pg.innerText('#seReps'));ok(b===a+1&&c===a-1,'окно '+(j+1)+': шаг не 1 ('+a+' '+b+' '+c+')')}
 ok(await pg.locator('#sheetIn .stw [data-k=w]').count()===4,'у веса не четыре кнопки');const w0=await ev(pg,()=>ed.w);await pg.click('#sheetIn [data-k=w][data-d="0.5"]');await pg.click('#sheetIn [data-k=w][data-d="1"]');ok(await ev(pg,()=>ed.w)===w0+1.5,'шаги +0,5 и +1 не сработали');await pg.click('#sheetIn [data-k=w][data-d="-1"]');await pg.click('#sheetIn [data-k=w][data-d="-0.5"]');ok(await ev(pg,()=>ed.w)===w0,'шаги −1 и −0,5 не сработали');
 await ev(pg,()=>{closeSheet();S.active=null;closeFull('wo')})});
await test('Голос: сторож перезапускает зависшее распознавание; попеременное упражнение подписано',async pg=>{
 await ev(pg,async()=>{window.__st=0;window.__stop=0;window.__lis=true;window.Capacitor={Plugins:{SpeechRecognition:{addListener:async()=>({remove(){}}),start:async()=>{window.__st++},stop:async()=>{window.__stop++},isListening:async()=>({listening:window.__lis})}}};S.settings.vc=true;S.settings.camSet=false;S.settings.sides=false;await startItems('Тест',[{ex:'curl',sets:2,reps:12,w:10,rest:60}],null)});await pg.waitForTimeout(900);
 const s0=await ev(pg,()=>window.__st);ok(s0>=1,'распознавание не запустилось');await ev(pg,()=>{window.__lis=false});await pg.waitForTimeout(3200);ok(await ev(pg,()=>window.__st)>s0,'сторож не перезапустил, когда микрофон перестал слушать');
 const s1=await ev(pg,()=>{window.__lis=true;VC.act=Date.now()-20000;return window.__st});await pg.waitForTimeout(3200);ok(await ev(pg,()=>window.__st>window.__s1||window.__stop>=1)&&await ev(pg,()=>window.__st)>s1,'сторож не перезапустил после долгого молчания');
 await ev(pg,()=>openSet(0,0,true));ok((await pg.innerText('#sheetIn')).includes('Повторы на каждую')&&(await pg.innerText('#seAlt')).includes('12 левой и 12 правой'),'нет подписи для попеременного');ok(await ev(pg,()=>vcNextText().includes('на каждую сторону')),'голос не говорит про каждую сторону');
 await ev(pg,()=>{closeSheet();S.settings.vc=false;S.active=null;closeFull('wo');delete window.Capacitor})});
await test('Старт подхода одним нажатием; во время отдыха нет кнопки «Начать подход»',async pg=>{
 await ev(pg,async()=>{S.settings.camIn=true;S.settings.camSet=false;await startItems('Тест',[{ex:'curl',sets:3,reps:10,w:10,rest:60}],null)});await pg.waitForTimeout(300);ok(await pg.isVisible('#woGo'),'нет кнопки начать подход');
 await pg.click('#woGo');await pg.waitForTimeout(200);ok((await pg.getAttribute('#srFr','src')).includes('auto=1'),'камера не в режиме автостарта');ok(!(await pg.innerText('#srTip')).includes('нажми «Старт»'),'подсказка всё ещё просит нажать «Старт»');
 await ev(pg,()=>{srCancel();startRest(60)});await pg.waitForTimeout(200);ok(await pg.isVisible('#rest.on')&&!(await pg.isVisible('#woGo')),'во время отдыха видна кнопка «Начать подход»');
 await ev(pg,()=>stopRest());await pg.waitForTimeout(200);ok(await pg.isVisible('#woGo'),'после отдыха кнопка не вернулась');await ev(pg,()=>{S.active=null;closeFull('wo')})});
await test('«Назад» во время отдыха не отменяет отдых; камера просит голосом встать в кадр',async pg=>{
 await ev(pg,async()=>{S.settings.camSet=false;await startItems('Тест',[{ex:'curl',sets:3,reps:10,w:10,rest:60}],null)});await pg.waitForTimeout(300);
 await ev(pg,()=>startRest(60));await pg.waitForTimeout(200);ok(await ev(pg,()=>backKey()),'«Назад» не обработан');await pg.waitForTimeout(200);
 ok(!(await pg.isVisible('#wo.on'))&&await ev(pg,()=>!!(S.active&&S.active.rest)),'«Назад» отменил отдых');
 await ev(pg,()=>{rest.end=S.active.rest.end=Date.now()+40000;openWorkout()});await pg.waitForTimeout(300);ok(await pg.isVisible('#rest.on'),'отдых не вернулся при открытии тренировки');
 const left=await ev(pg,()=>Math.round((rest.end-Date.now())/1000));ok(left>35&&left<=40,'отдых вернулся не с тем временем: '+left);
 await ev(pg,()=>{stopRest();S.active=null;closeFull('wo')});
 /* проверка техники во встроенном режиме: тела нет в кадре дольше 4 с, просьба уходит приложению */
 const said=await ev(pg,async()=>{const L=[];const h=e=>{if(e.data&&e.data.say)L.push(e.data.say)};window.addEventListener('message',h);const f=document.createElement('iframe');f.src='../index.html?embed=1&ex=squat';document.body.appendChild(f);
  await new Promise(r=>f.onload=r);const C=f.contentWindow.__chk;C.warn('Человек не найден.');C.warn('Человек не найден.');C.warn('Человек не найден.',5000);C.warn('Человек не найден.');C.warn('Человек не найден.',5000);
  await new Promise(r=>setTimeout(r,300));window.removeEventListener('message',h);f.remove();return L});
 ok(said.length===1&&/Не вижу/.test(said[0]),'камера не попросила встать в кадр: '+JSON.stringify(said))});
await test('Замечания тестировщика: окна поверх, границы чисел, колени, кардио, «Назад»',async pg=>{
 /* окно выбора упражнения открывается поверх тренировки */
 await ev(pg,()=>{startItems('Т',[{ex:'bench',sets:2,reps:12,w:17,rest:60,step:1}],null)});await pg.waitForTimeout(250);await pg.click('#woAdd2');await pg.waitForTimeout(200);
 ok(await ev(pg,()=>{const r=document.getElementById('pick').getBoundingClientRect();const e=document.elementFromPoint(r.left+r.width/2,r.top+200);return !!(e&&e.closest('#pick'))}),'«Добавить упражнение» открылось под тренировкой');
 await pg.click('#pkBack');await ev(pg,()=>{S.active=null;save();closeWorkout()});
 /* профиль: возраст 999 и рост −1 не сохраняются, окно остаётся, у поля подсказка */
 const p0=await ev(pg,()=>({a:S.profile.age,h:S.profile.height}));await ev(pg,()=>editProfile());await pg.fill('#pA','999');await pg.fill('#pH','-1');await pg.click('#sheetIn .btn:not(.sec)');
 const pr=await ev(pg,()=>({a:S.profile.age,h:S.profile.height,open:document.getElementById('sheet').classList.contains('on'),hint:document.querySelectorAll('#sheetIn .nghint').length,v:document.getElementById('pA').value}));
 ok(pr.a===p0.a&&pr.h===p0.h&&pr.open&&pr.hint>=2&&pr.v==='999','профиль принял бессмыслицу или молча подменил: '+JSON.stringify(pr));
 await ev(pg,()=>{closeSheet();addMeas()});const m0=await ev(pg,()=>S.meas.length);await pg.fill('#sheetIn [data-k=fat]','150');await pg.fill('#sheetIn [data-k=weight]','99999');await pg.fill('#sheetIn [data-k=waist]','-10');await pg.click('#sheetIn .btn:not(.sec)');
 ok(await ev(pg,m=>S.meas.length===m&&document.getElementById('sheet').classList.contains('on')&&document.querySelectorAll('#sheetIn .nghint').length===3,m0),'замеры с бессмыслицей сохранились');
 await ev(pg,()=>{closeSheet();foodGoalsSheet()});await pg.fill('#fgP','99999');await pg.click('#sheetIn .btn:not(.sec)');ok(await ev(pg,()=>document.getElementById('sheet').classList.contains('on')&&!(foodState().goals.p>400)),'цель белка без границы');await ev(pg,()=>closeSheet());
 /* колени: «На свежие» не предлагает приседы и выпады; готовая программа предупреждает */
 const kn=await ev(pg,()=>{S.med.limits=['knee'];save();genFresh();const t=document.getElementById('sheetIn').innerText;closeSheet();show('cx');cxTab='tpl';renderCx();return{t,w:document.querySelectorAll('#cxTpl .tplLim').length}});
 ok(!/присед|выпад/i.test(kn.t),'«На свежие» предложила опасное для коленей: '+kn.t.slice(0,200));ok(kn.w>=1,'готовые программы не предупреждают про колени');
 /* кардио без велотренажёра спрашивает; закрытие сразу не оставляет тренировку */
 await ev(pg,()=>{S.profile.equip=S.profile.equip.filter(x=>x!=='bike');save();show('home')});await pg.click('#qsBike');ok(await pg.isVisible('#cdW')&&await ev(pg,()=>!S.active),'кардио без тренажёра не спросило');
 await pg.click('#cdB');await pg.waitForTimeout(300);ok(await pg.isVisible('#bk'),'велотренажёр не открылся');await pg.click('#bkClose');ok(await ev(pg,()=>!S.active),'после закрытия осталась незаконченная тренировка');
 /* «Назад» закрывает окно, а не уводит из приложения */
 await ev(pg,()=>openEx('bench'));await pg.goBack();await pg.waitForTimeout(200);ok(pg.url().includes('/app/')&&!(await pg.isVisible('#exd')),'«Назад» не закрыл окно');
 /* вес из готовой программы собирается из инвентаря */
 ok(await ev(pg,()=>{const E=EX('bench'),o=invOptions(E)||[];return o.length<2||o.includes(invSnap(E,16.3))}),'вес не подогнан под инвентарь')});

await test('Тренировки: сделанная открывает итоги, несделанная открывает план',async pg=>{
 await pg.click('nav [data-v=home]');const c=await ev(pg,()=>{const c=S.cx[0];S.week[dow()]=c.id;S.hist=S.hist.filter(h=>h.date!==today());save();show('home');return c.name});
 ok(!(await pg.isVisible('#nextBox [data-hv]')),'плашка «сделано» без тренировки');await pg.click('#nextBox [data-cv] h2');ok(await pg.isVisible('#cvList')&&(await pg.innerText('#sheetIn')).includes(c)&&await pg.isVisible('#cvGo'),'план несделанной не открылся');await ev(pg,()=>closeSheet());
 await ev(pg,()=>{const c=S.cx[0];S.hist.push({ts:Date.now(),date:today(),title:c.name,cx:c.id,dur:1800,ex:[{id:c.items[0].ex,kind:kindOf(EX(c.items[0].ex)),sets:[{reps:10,w:20,done:true},{reps:8,w:20,done:true}]}]});save();show('home')});
 await pg.click('#nextBox [data-hv]');const t=await pg.innerText('#sheetIn');ok(t.includes('Итоги')&&t.includes('30 мин')&&await pg.isVisible('#hvEx')&&t.includes('10×20'),'итоги сделанной не открылись: '+t.slice(0,200))});
await test('Окно подхода: повторы можно вписать числом; настройки для разработчика в «Дополнительно»',async pg=>{
 await ev(pg,async()=>{S.active=null;await startItems('Т',[{ex:S.cx[0].items[0].ex,sets:2,reps:10,w:10,rest:30}],null)});await pg.waitForTimeout(300);await ev(pg,()=>openSet(0,0));
 await pg.click('#seReps');await pg.fill('#seRepsIn','25');await pg.keyboard.press('Enter');ok(await ev(pg,()=>ed.reps===25&&document.getElementById('seReps').textContent==='25'),'число не вписалось');
 await pg.click('#sheetIn [data-k=reps][data-d="1"]');ok(await ev(pg,()=>ed.reps===26),'кнопка плюс сломалась');await ev(pg,()=>{closeSheet();S.active=null;save();closeFull('wo')});
 await ev(pg,()=>{openFull('stg');renderSet()});const g=await ev(pg,()=>{const L=[...document.querySelectorAll('#stg .wrap>*')];const i=L.findIndex(e=>e.classList.contains('stgh')&&e.textContent==='Дополнительно');return{i,after:L.slice(i+1).map(e=>(e.querySelector('summary b')||{}).textContent).filter(Boolean),hs:L.slice(i+1).some(e=>e.classList.contains('stgh'))}});
 ok(g.i>0&&g.after.includes('Отладка')&&g.after.includes('Сторонние данные')&&!g.hs&&!g.after.includes('Тренировка'),'раздел «Дополнительно»: '+JSON.stringify(g))});
await test('Круг 2: поле поиска не добавляет призрак, поиск упражнений жив, кардио без undefined и переживает перезагрузку',async pg=>{
 await ev(pg,async()=>{S.profile.sex='f';S.active=null;await startItems('Т',[{ex:S.cx[0].items[0].ex,sets:2,reps:10,w:10,rest:30}],null)});await pg.waitForTimeout(300);
 await ev(pg,()=>openPicker(()=>{}));await pg.click('#pick .lq');ok((await pg.innerText('#pkOk')).includes('(0)'),'призрак: '+await pg.innerText('#pkOk'));await ev(pg,()=>{closeFull('pick');S.active=null;save();closeFull('wo');show('lib')});
 await pg.fill('#libBox .lq','жим');await pg.waitForTimeout(150);await pg.click('#libBox [data-ff]');await pg.click('#libBox [data-ff]');await pg.fill('#libBox .lq','мост');await pg.waitForTimeout(150);
 const L=await ev(pg,()=>[...document.querySelectorAll('#libBox .libl [data-ex]')].map(e=>e.textContent));ok(L.length>0&&L.every(x=>/мост/i.test(x)),'поиск не фильтрует: '+L.slice(0,3).join(' | '));
 await ev(pg,async()=>{await startItems('Кардио',[newItem('walk')])});await pg.waitForTimeout(400);ok(!(await pg.innerText('#bk')).includes('undefined'),'undefined в кардио: '+(await pg.innerText('#bkPhase')));
 await pg.click('#bkGo');await pg.fill('#bkKm','1.5');await pg.waitForTimeout(2200);await pg.reload();await pg.waitForTimeout(900);
 const r=await ev(pg,()=>({on:document.getElementById('bk').classList.contains('on'),run:bike.run,km:document.getElementById('bkKm').value,el:(Date.now()-bike.start)/1000}));ok(r.on&&r.run&&r.km==='1.5'&&r.el>=2,'кардио после перезагрузки: '+JSON.stringify(r))});
await test('Питание: у записи без граммов есть количество порций с пересчётом',async pg=>{
 await pg.click('nav [data-v=eat]');await ev(pg,()=>{const x=foodDay(today());x.items.length=0;x.items.push({id:uid(),n:'Лаваш большой',kcal:830,p:40,f:41,c:74,t:'13:00',ml:'l'});save();renderFood();foodEdit(0)});
 ok(+(await pg.inputValue('#recA'))===1&&await pg.locator('#recU [data-ru]').count()===1,'нет количества порций');await pg.click('#recP');ok((await pg.innerText('#recSum')).includes('1245'),'пересчёт: '+await pg.innerText('#recSum'));
 await pg.click('#feOk');const r=await ev(pg,()=>{const i=foodDay(today()).items[0];return{k:i.kcal,q:i.q}});ok(r.k===1245&&r.q===1.5,'не сохранилось: '+JSON.stringify(r));
 await ev(pg,()=>foodEdit(0));ok((await pg.inputValue('#recA'))==='1.5','при правке не 1,5');await pg.click('#recM');ok((await pg.innerText('#recSum')).includes('830'),'обратный пересчёт');
 await pg.click('#recToRef');ok(await ev(pg,()=>{const r=refGet('Лаваш большой');return r&&r.my&&r.auto&&r.k===830})&&await pg.isVisible('#recEditRef'),'не добавилось в справочник')});
await test('Круг 3: цель набора не «достигнута», планка пишет прошедшее время, две гантели в объёме, вес из инвентаря',async pg=>{
 const g=await ev(pg,()=>{S.profile.goal='muscle';S.meas=[{date:dAgo(3),weight:62},{date:today(),weight:62.8}];S.settings.goalWeight=72;save();const a=goalReached(62.8);S.meas.push({date:today(),weight:72.5});const b=goalReached(72.5);S.meas.pop();return{a,b,hit:totals().goalHit}});ok(!g.a&&g.b&&!g.hit,'цель набора: '+JSON.stringify(g));
 const v=await ev(pg,()=>{const db=allEx().find(e=>e.id==='bench'),bw=allEx().find(e=>e.eq.includes('bb')&&kindOf(e)==='reps');return{d:recVol({ex:[{id:db.id,kind:'reps',sets:[{reps:10,w:5,done:true}]}]}).v,b:recVol({ex:[{id:bw.id,kind:'reps',sets:[{reps:10,w:20,done:true}]}]}).v}});ok(v.d===100&&v.b===200,'объём: '+JSON.stringify(v));
 await ev(pg,async()=>{S.active=null;await startItems('Т',[{ex:'plank',sets:1,reps:40,w:0,rest:0}],null)});await pg.waitForTimeout(300);await ev(pg,()=>{openSet(0,0);document.querySelector('#seTimer').click()});await pg.waitForTimeout(1200);
 await ev(pg,()=>{document.getElementById('rMinus').click();document.getElementById('rMinus').click();document.getElementById('rSkip').click()});const r=await ev(pg,()=>S.active.ex[0].sets[0]);ok(r.done&&r.reps>=1&&r.reps<=4,'планка записала: '+JSON.stringify(r));
 const q=await ev(pg,()=>libFilter(allEx(),{q:'жим сидя',fav:false,t:[],eq:[],m:[]}).map(e=>e.n));ok(q.some(n=>/Жим гантелей сидя/i.test(n)),'поиск по словам: '+q.slice(0,3))});
await test('Круг 4: правленый комплекс переживает новый план, простой не идёт в длительность, порции без накопления, цель ниже обмена спрашивает',async pg=>{
 const r=await ev(pg,()=>{const a=planDefaults();a.plan=planBuild(a);planApply(a);const c=S.cx.find(x=>x.gen);editCx(c.id);document.getElementById('cxeName').value='Мой вторник';document.getElementById('cxeBack').click();const id=c.id;const b=planDefaults();b.seed=2;b.plan=planBuild(b);planApply(b);return{kept:S.cx.some(x=>x.id===id&&x.name==='Мой вторник'),gen:S.cx.filter(x=>x.gen).length}});ok(r.kept&&r.gen>0,'правленый комплекс удалён: '+JSON.stringify(r));
 const d=await ev(pg,async()=>{S.active=null;await startItems('Т',[{ex:S.cx[0].items[0].ex,sets:2,reps:10,w:10,rest:0}],null);S.active.start=Date.now()-5*3600000;S.active.last=Date.now()-5*3600000+120000;return Math.round(((Date.now()-S.active.start)-woIdle(S.active))/1000)});ok(d>=100&&d<=140,'простой попал в длительность: '+d);await ev(pg,()=>{S.active=null;save();closeFull('wo')});
 await pg.click('nav [data-v=eat]');await ev(pg,()=>{const x=foodDay(today());x.items.length=0;x.items.push({id:uid(),n:'Хачапури тест',kcal:301,p:13,f:11,c:37,t:'13:00',ml:'l'});save();renderFood();foodEdit(0)});
 for(const s of ['P','P','M','M','M','P'])await pg.click('#rec'+s);let v=await ev(pg,()=>document.getElementById('recA').value+'|'+document.getElementById('recSum').innerText.replace(/\s+/g,' '));ok(/^1\|301 ккал 13 белки 11 жиры 37 углев/.test(v),'накопление округления: '+v);
 await pg.click('#recP');await pg.click('#recP');v=await ev(pg,()=>document.getElementById('recSum').innerText.replace(/\s+/g,' '));ok(/^602 ккал 26 белки 22 жиры 74 углев/.test(v),'две порции: '+v);await ev(pg,()=>closeSheet());
 await ev(pg,()=>foodGoalsSheet());await pg.fill('#fgK','800');await pg.click('#fgOk');ok(await pg.isVisible('#askN')&&(await pg.innerText('#sheetIn')).includes('основного обмена'),'цель 800 без вопроса');await pg.click('#askN');ok(await ev(pg,()=>foodState().goals.kcal!==800),'цель 800 сохранилась после отказа')});
await test('Круг 5: бережный режим для 60+ и давления, ходьба ровным темпом, кардио 20 минут не срезается',async pg=>{
 const r=await ev(pg,async()=>{S.profile.age=67;S.med.limits=['bp'];save();S.active=null;await startItems('Кардио',[newItem('walk')]);const m1=bike.mode;const t=MET_ABOUT.load;const lim=invLimit(allEx().find(e=>/выпрыг/i.test(e.n))||{n:'Присед с выпрыгиванием',m:[],eq:[]});const z=coRange({n:'Быстро 1/3',c:'#ef4444'});return{m1,t:t.includes('согласуй с врачом'),lim:lim.length,z,mx:hrMax()}});
 ok(r.m1==='even'&&r.t&&r.lim>0&&r.z[1]<=Math.round(r.mx*.7),'бережный режим: '+JSON.stringify(r));
 const d=await ev(pg,()=>{const a=S.active;a.start=Date.now()-25*60000;bike.run=true;bike.start=Date.now()-22*60000;bike.t0=bike.start;const run=woIdle(a);finishBike();return{run,idle:woIdle(a),sec:a.ex[0].sec}});ok(d.run===0&&d.idle===0&&d.sec>=1300,'кардио срезано простоем: '+JSON.stringify(d));
 await ev(pg,async()=>{S.profile.age=30;S.med.limits=[];S.active=null;await startItems('Кардио',[newItem('bike')])});ok(await ev(pg,()=>bike.mode==='int'),'велотренажёр молодому не интервалами');await pg.click('#bkModes [data-m=even]');await ev(pg,async()=>{bkClose&&0;S.active=null;document.getElementById('bk').classList.remove('on');await startItems('Кардио',[newItem('bike')])});ok(await ev(pg,()=>bike.mode==='even'),'выбор режима не запомнился')});
await test('Круг 6: архив графиков дозаполняет старые дни, кардио ровно по минутам, калории не плывут', async pg=>{
  const r=await ev(pg,()=>{const old=dAgo(40),old2=dAgo(60);S.meas.push({date:dAgo(70),weight:100});
    S.hist.push({date:old,ts:Date.now()-40*864e5,title:'Кардио',dur:1800,ex:[{id:'bike',kind:'cardio',target:30,sets:[{reps:30}]}]});
    S.hist.push({date:old2,ts:Date.now()-60*864e5,title:'Ходьба',dur:1800,ex:[{id:'walk',kind:'cardio',target:30,sets:[{reps:30}]}]});
    const a=hcArc();const mn=a.mn[old],kc=a.kc[old]>0;const k1=kcalEst(S.hist[S.hist.length-2]),kw=kcalEst(S.hist[S.hist.length-1]);
    S.meas.push({date:today(),weight:90});const k2=kcalEst(S.hist[S.hist.length-2]);
    (window.ARC_X=window.ARC_X||[]).push(old);S.hist.splice(S.hist.length-2,1);const a2=hcArc();
    S.settings.bikeWarm=true;S.settings.bikeWarmMin=5;const sum=(m,n)=>bikePhases(m,n).reduce((q,x)=>q+x.s,0)/60;
    return{mn,kc,k1,k2,kw,gone:a2.mn[old]==null,keep:a2.mn[old2],s:[sum('int',30),sum('even',12),sum('int',12),sum('int',20),sum('even',30)],m:[wMul('row'),wMul('bench'),wMul('goblet')]}});
  ok(r.mn===30&&r.kc,'старый день с тренировкой попадает в архив: '+JSON.stringify(r));
  ok(r.k1===r.k2&&r.k1>0,'калории прошлой тренировки не меняются от нового веса: '+r.k1+' '+r.k2);
  ok(r.kw<r.k1*.8,'ходьба легче велотренажёра: '+r.kw+' '+r.k1);
  ok(r.gone&&r.keep===30,'удалённая тренировка уходит из архива');
  ok(r.s.join()==='30,12,12,20,30','этапы кардио дают ровно заданные минуты: '+r.s);
  ok(r.m.join()==='2,2,1','тяга одной рукой (повторы на каждую руку) ×2, гоблет ×1: '+r.m);
});
await test('Круг 7: удалённое упражнение остаётся с названием в истории, большой шаг веса идёт через повторы, задержка без прогноза', async pg=>{
  const r=await ev(pg,()=>{S.custom.push({id:'uq1',n:'Мост с резинкой',m:['glutes'],m2:[],eq:['none'],lv:1,t:'strength',p:'squat',tips:[],bad:[],k:'time'});
    S.hist.push({date:today(),ts:Date.now(),title:'Т',dur:600,ex:[{id:'uq1',kind:'time',target:30,full:true,sets:[{reps:30}]}]});
    S.gone=S.gone||{};S.gone.uq1=Object.assign({},S.custom.find(x=>x.id==='uq1'),{gone:1});S.custom=S.custom.filter(x=>x.id!=='uq1');
    const nm=EX('uq1').n,kd=kindOf(EX('uq1'));
    S.inv=S.inv||{};const it={ex:'press',sets:3,reps:12,w:3};const E=EX('press');const nx0=invNext(E,3,1);
    S.hist.push({date:today(),ts:Date.now(),title:'Т2',dur:600,ex:[{id:'press',kind:'reps',target:12,full:true,rate:7,sets:[{reps:12,w:3},{reps:12,w:3},{reps:12,w:3}]}]});
    const sg=suggestion(it);S.profile.sex='f';const c=lifeState().cycle;c.periods=[{s:dAgo(45),e:dAgo(41)}];c.manual=true;c.len=28;const I=cyInfo();let pred=0;for(let i=-3;i<40;i++){const m=cyMark(dAgo(-i));if(m&&m.bg&&m.bg!=='#ef5d7a')pred++}
    return{nm,kd,sg,nx:nx0&&nx0.v,late:I.late,pred}});
  ok(r.nm==='Мост с резинкой'&&r.kd==='time','название и вид удалённого упражнения сохранены: '+r.nm);
  ok(!r.sg||!(r.sg.nw>3*1.34)||r.sg.nr===10||r.sg.nw===3,'большой шаг не предлагается сразу: '+JSON.stringify(r.sg)+' '+r.nx);
  ok(r.late>0&&r.pred===0,'при задержке прогноза в календаре нет: '+r.late+' '+r.pred);
});
await test('Круг 8: цель недели не закрывается брошенной тренировкой и прогулкой вне плана; «шоколад» не газировка', async pg=>{
  const r=await ev(pg,()=>{S.hist=[];S.week={0:'cA',1:null,2:null,3:null,4:null,5:null,6:null};const td=today();
    S.hist.push({date:td,ts:Date.now(),title:'A',cx:'cA',dur:1800,ex:[{id:'squat',kind:'reps',target:10,sets:[{reps:10}]}]});const a=streaks().thisWeek;
    S.hist.push({date:td,ts:Date.now(),title:'Ходьба',dur:1800,ex:[{id:'walk',kind:'cardio',target:30,sets:[{reps:30}]}]});
    S.hist.push({date:td,ts:Date.now(),title:'B',cx:'cB',part:1,dur:300,ex:[{id:'squat',kind:'reps',target:10,sets:[{reps:10}]}]});const b=streaks().thisWeek;
    return{a,b,h1:hbAuto('Протеиновый батончик шоколадный'),h2:hbAuto('Кола'),cue:woCues({tips:['Локти под 45°'],bad:['Локти в стороны']})[1][1]}});
  ok(r.a===1&&r.b===1,'в цель недели идёт только полноценная тренировка: '+r.a+' '+r.b);
  ok(!r.h1.includes('soda')&&r.h2.includes('soda'),'метка газировки: '+r.h1+' / '+r.h2);
  ok(r.cue==='Ошибка: локти в стороны','ошибка техники подписана: '+r.cue);
});
await test('До выпуска: редактор комплекса не подменяет пустые поля, итог прошлой недели в советах', async pg=>{
  const r=await ev(pg,async()=>{const it={ex:'squat',sets:3,reps:12,w:0,rest:60};editItem(it,()=>{});const el=document.querySelector('#sheetIn');el.querySelector('#iS').value='';el.querySelector('#iOk').click();const keep=it.sets===3&&!!document.querySelector('#sheetIn #iOk');
    el.querySelector('#iS').value='4';el.querySelector('#iOk').click();closeSheet();
    S.hist=[{date:dAgo(21),ts:1,title:'A',dur:1800,ex:[{id:'squat',kind:'reps',target:10,sets:[{reps:10}]}]}];const mon=dow()<=1;const tips=coachTips().join(' | ');
    return{keep,sets:it.sets,mon,tips}});
  ok(r.keep&&r.sets===4,'пустое поле не сохраняется, верное сохраняется: '+JSON.stringify(r));
  ok(!r.mon||/Прошлая неделя/.test(r.tips),'итог прошлой недели: '+r.tips);
});
await test('Цикл: подсказки по фазе для тренировок, прибавка откладывается, выключатель', async pg=>{
  const r=await ev(pg,()=>{S.profile.sex='f';const m=lifeMods();m.cycle=true;m.partner=false;const c=lifeState().cycle;c.manual=true;c.len=28;c.dur=5;c.periods=[{s:dAgo(1),e:null}];
    const a=cycPhase(),tip=coachTips().some(x=>/^Цикл, день 2/.test(x));
    S.hist.push({date:today(),ts:Date.now(),title:'Т',dur:600,ex:[{id:'bbbench',kind:'reps',target:10,full:true,rate:7,sets:[{reps:10,w:20},{reps:10,w:20}]}]});
    const sg=suggestion({ex:'bbbench',sets:2,reps:10,w:20,step:2.5});
    c.periods=[{s:dAgo(7),e:dAgo(3)}];const b=cycPhase(),sg2=suggestion({ex:'bbbench',sets:2,reps:10,w:20,step:2.5});
    openLife('cycle');const card=!!document.querySelector('#cycCard .tip');document.querySelector('#cycWo').click();const off=!cycSet().wo&&!coachTips().some(x=>/^Цикл/.test(x));
    S.profile.sex='m';const none=cycPhase()===null;return{a:a&&a.k,tip,up:!!(sg&&sg.up),b:b&&b.k,up2:!!(sg2&&sg2.up),card,off,none}});
  ok(r.a==='mens'&&r.tip&&!r.up,'в месячные совет есть, прибавка отложена: '+JSON.stringify(r));
  ok(r.b==='foll'&&r.up2,'в первой половине цикла прибавка предлагается');
  ok(r.card&&r.off&&r.none,'карточка, выключатель, не для мужского профиля');
});
await test('Цикл: еда и вес по фазе, свои выключатели', async pg=>{
  const r=await ev(pg,()=>{S.profile.sex='f';const m=lifeMods();m.cycle=true;m.partner=false;const c=lifeState().cycle;c.manual=true;c.len=28;c.dur=5;foodState().goals.kcal=0;
    c.periods=[{s:dAgo(10),e:dAgo(6)}];const k0=foodGoals().kcal;c.periods=[{s:dAgo(25),e:dAgo(21)}];const g=foodGoals(),ph=cycPhase().k;
    FD=today();FT='today';show('eat');const note=!!document.querySelector('#cycFood');const w1=cycWater(today()),w0=cycWater(dAgo(12));
    cycSet().food=false;const k2=foodGoals().kcal;cycSet().weight=false;openLife('cycle');const chips=document.querySelectorAll('#cycCard [data-cyc]').length;
    c.periods=[{s:dAgo(1),e:null}];cycSet().food=true;const iron=/желез/.test((cycFoodTip()||{}).t||'');return{k0,k1:g.kcal,ph,note,w1,w0,k2,chips,iron}});
  ok(r.ph==='pms'&&r.k1===r.k0+100&&r.note,'перед месячными норма выше на 100 и есть подпись: '+JSON.stringify(r));
  ok(r.k2===r.k0&&r.chips===4,'выключатель еды возвращает норму, выключателей четыре');
  ok(r.w1&&!r.w0&&r.iron,'дни воды определяются, в месячные совет про железо');
});
await test('Цикл: прогноз самочувствия по прошлым циклам и отчёт для врача', async pg=>{
  const r=await ev(pg,()=>{S.profile.sex='f';const m=lifeMods();m.cycle=true;m.partner=false;const c=lifeState().cycle;c.manual=true;c.len=28;c.dur=5;
    c.periods=[{s:dAgo(66),e:dAgo(62)},{s:dAgo(38),e:dAgo(34)},{s:dAgo(10),e:dAgo(6)}];c.days={};
    c.days[dAgo(66-11)]={pain:0,flow:0,sym:['head']};c.days[dAgo(38-11)]={pain:2,flow:0,sym:['head','weak']};
    const f=cycForecast(1),tip=coachTips().some(x=>/завтра день 12/.test(x));const rep=cycReport();openLife('cycle');const btn=!!document.querySelector('#cycRepBtn'),chips=document.querySelectorAll('#cycCard [data-cyc]').length;
    document.querySelector('#cycRepBtn').click();const sh=!!document.querySelector('#sheetIn #cycRep');closeSheet();cycSet().fc=false;const off=cycForecast(1)===null;return{f,tip,rep,btn,chips,sh,off}});
  ok(r.f&&r.f.day===12&&r.f.list.join()==='голова'&&r.tip,'прогноз берёт симптом из двух прошлых циклов: '+JSON.stringify(r.f));
  ok(/Циклов отмечено: 3/.test(r.rep)&&/в среднем 28 дн/.test(r.rep)&&/Голова: 2/.test(r.rep),'отчёт: '+r.rep.slice(0,300));
  ok(r.btn&&r.sh&&r.chips===4&&r.off,'кнопка отчёта, окно, четыре выключателя');
});
await test('Цикл: режимы беременность и после родов', async pg=>{
  const r=await ev(pg,()=>{S.profile.sex='f';S.profile.age=28;S.med=S.med||{};S.med.limits=[];const m=lifeMods();m.cycle=true;m.partner=false;const c=lifeState().cycle;c.manual=true;c.len=28;c.periods=[{s:dAgo(10),e:dAgo(6)}];foodState().goals.kcal=0;
    const gl=S.profile.goal;S.profile.goal='keep';const k0=foodGoals().kcal;S.profile.goal=gl;/* дефицит в этих режимах сам не ставится: отсчёт от обычного расхода */const cr0=careful();const st=cycSet();st.mode='preg';st.due=dAgo(-140);const M=cycMode();
    const lim=n=>invLimit(EX(allEx().find(e=>e.n===n).id)).join();const L={jb:lim('Жим гантелей лёжа'),sq:lim('Гоблет-присед с гантелью')};const k1=foodGoals().kcal,ph=cycPhase(),cr=careful(),tip=coachTips()[0];
    openLife('cycle');const card=document.querySelector('#cymCard h3').textContent;document.querySelector('#cymBtn').click();const sh=!!document.querySelector('#sheetIn #cymDue');closeSheet();
    st.mode='post';st.birth=dAgo(21);st.bf=true;const P=cycMode(),k2=foodGoals().kcal,t2=coachTips()[0];st.mode='';const back=cycMode()===null&&!!cycPhase();
    S.profile.sex='m';st.mode='preg';const male=cycMode()===null;S.profile.sex='f';st.mode='';return{M,L,k0,k1,ph,cr0,cr,tip,card,sh,P,k2,t2,back,male}});
  ok(r.M.k==='preg'&&r.M.w===20&&r.M.tri===2,'неделя и триместр: '+JSON.stringify(r.M));
  ok(/Беременность/.test(r.L.jb)&&!/Беременность/.test(r.L.sq),'лёжа на спине с 16 недели помечено, присед нет: '+JSON.stringify(r.L));
  ok(r.k1===r.k0+340&&r.ph===null&&!r.cr0&&r.cr&&/^Беременность, 20 нед/.test(r.tip),'калории, фаза выключена, бережный режим, совет: '+r.k0+' '+r.k1+' '+r.tip);
  ok(/20 нед/.test(r.card)&&r.sh,'карточка режима и окно');
  ok(r.P.k==='post'&&r.P.w===3&&r.k2===r.k0+400&&/^После родов, 3 нед/.test(r.t2),'после родов: '+JSON.stringify(r.P)+' '+r.k2);
  ok(r.back&&r.male,'обычный режим возвращает цикл, мужской профиль без режима');
});
await test('Круг 5.01: после родов до 6 недель силовые с ⚠ и вопросом, неделя беременности, экран цикла в режиме', async pg=>{
  const r=await ev(pg,async()=>{S.profile.sex='f';S.med=S.med||{};S.med.limits=[];const m=lifeMods();m.cycle=true;m.partner=false;const c=lifeState().cycle;c.manual=true;c.len=28;c.periods=[{s:dAgo(300),e:dAgo(296)}];
    const st=cycSet();st.mode='post';st.birth=dAgo(14);const lim=invLimit(EX('goblet')).join(),walk=invLimit(EX('walk')).join();
    window.T_NOASK=false;startItems('Т',[{ex:'goblet',sets:3,reps:10,w:5,rest:60}]);await new Promise(r=>setTimeout(r,300));const askd=!!document.querySelector('#askN');if(askd)document.querySelector('#askN').click();await new Promise(r=>setTimeout(r,200));window.T_NOASK=true;const act=!!S.active;
    st.mode='preg';st.due=dAgo(-140);const w=cycMode().w;openLife('cycle');const big=$('cyBig').textContent;const bar=!!document.querySelector('#life .cybar');document.querySelector('#cycCard [data-cyc]').click();const back=typeof $('lfBack').onclick==='function';
    st.mode='';closeFull('life');return{lim,walk,askd,act,w,big,bar,back}});
  ok(/После родов/.test(r.lim)&&!r.walk,'до 6 недель силовые помечены, ходьба нет: '+JSON.stringify(r));
  ok(r.askd&&!r.act,'старт тренировки спрашивает, «Не сейчас» не начинает');
  ok(r.w===20&&/20 нед/.test(r.big)&&!r.bar,'неделя беременности и экран цикла в режиме');
  ok(r.back,'стрелка назад работает после выключателя');
});
await test('Питание: правка записи показывает её время и дату, смена даты переносит запись', async pg=>{
  const r=await ev(pg,()=>{const d0=today(),d1=dAgo(1);FD=d0;const x=foodDay(d0);x.items.push({id:'ai'+(new Date(d0+'T08:15').getTime()).toString(36)+'abc',t:'',n:'Овсянка',kcal:300,p:10});x.items.push({n:'Сыр',kcal:100,p:7,t:'07:40'});
    const ia=x.items.findIndex(i=>i.n==='Овсянка'),is=x.items.findIndex(i=>i.n==='Сыр');foodEdit(ia);const ta=$('sheetIn').querySelector('#feT').value,da=$('sheetIn').querySelector('#feD').value;closeSheet();
    foodEdit(is);const ts=$('sheetIn').querySelector('#feT').value;$('sheetIn').querySelector('#feD').value=d1;$('sheetIn').querySelector('#feOk').click();
    const moved=foodDay(d1).items.some(i=>i.n==='Сыр'&&i.t==='07:40'),gone=!foodDay(d0).items.some(i=>i.n==='Сыр');return{ta,da,ts,moved,gone,d0}});
  ok(r.ta==='08:15'&&r.da===r.d0&&r.ts==='07:40','время и дата записи: '+JSON.stringify(r));
  ok(r.moved&&r.gone,'запись перенесена на другой день');
});
await test('Сводка: «Помощь ИИ» уходит в самый конец и при старом порядке блоков',async pg=>{
 await ev(pg,()=>{S.layout={sum:{ord:['attn','day','food','ai','tips'],off:[]}};delete S.settings.layAi6;show('sum');renderSum()});
 const r=await ev(pg,()=>{const L=[...document.querySelectorAll('#sumPage [data-blk]')].map(e=>e.dataset.blk);return L[L.length-1]+'|'+S.layout.sum.ord[S.layout.sum.ord.length-1]});ok(r==='ai|ai','порядок: '+r)});

await test('Доступ ИИ по группам, блоки настроек, история цикла от ИИ не теряется',async pg=>{
 await ev(pg,()=>{S.sync.url='https://x.invalid';S.sync.token='t';S.share={};S.settings.mods=Object.assign({},S.settings.mods,{cycle:true});renderCloud()});await pg.click('nav [data-v=me]');await ev(pg,()=>meOpen('all'));
 const t=await pg.textContent('#cloudBox');ok(['Тренировки','Здоровье и тело','Питание','Личное','Приложение'].every(x=>t.includes(x))&&t.includes('Настройки камеры')&&t.includes('Читать')&&t.includes('Менять'),'нет групп: '+t.slice(0,200));
 ok(await ev(pg,()=>S.share.w_hist===true&&S.share.w_mood===false&&S.share.w_set_cam===false),'запись не взяла старое «менять данные»');
 await ev(pg,()=>{S.share.edit=false});
 await pg.click('#cloudBox [data-sharew=set_cam]');ok(await ev(pg,()=>S.share.w_set_cam===true&&S.share.set_cam===true&&!S.share.w_set_look),'«менять» не включило чтение');
 await pg.click('#cloudBox [data-share=set_cam]');ok(await ev(pg,()=>!S.share.set_cam&&!S.share.w_set_cam),'выключение чтения не сняло запись');
 const gi=await ev(pg,()=>SHARE_G.findIndex(g=>g[0]==='Здоровье и тело'));await pg.click(`#cloudBox [data-shg="${gi}"][data-m=w]`);ok(await ev(pg,()=>S.share.w_meas&&S.share.w_steps&&S.share.w_set_dev&&S.share.meas&&S.share.set_dev&&S.share.w_spo2===undefined),'группа «менять» не включила всё');
 await pg.click(`#cloudBox [data-shg="${gi}"][data-m=r]`);ok(await ev(pg,()=>S.share.photos&&S.share.med),'группа «читать» не включила недостающее');await pg.click(`#cloudBox [data-shg="${gi}"][data-m=r]`);ok(await ev(pg,()=>!S.share.meas&&!S.share.w_meas&&!S.share.photos&&!S.share.set_dev),'группа «читать» не выключила всё');
 const r=await ev(pg,()=>{const loc={life:{cycle:{len:31,periods:[{s:'2026-11-28',e:'2026-12-01'},{s:'2026-10-28',e:null}],gone:['2026-09-27'],days:{}}}},srv={life:{cycle:{periods:[{s:'2026-11-29',e:'2026-12-02'},{s:'2026-01-10',e:'2026-01-14',src:'ai'},{s:'2026-09-27'},{s:'2026-10-28',e:'2026-11-01'}],gone:['2026-10-28']}}};const m=merge(srv,loc).life.cycle;return m.len+'|'+m.periods.map(p=>p.s).join(',')});
 ok(r==='31|2026-01-10,2026-11-28','слияние цикла: '+r)});

await test('Тренировка с браслета: ошибочную можно изменить и удалить, правка переживает новую загрузку',async pg=>{
 await ev(pg,()=>{const h=hcState(),d=today();h.wo=[{t:'running',s:d+'T02:25:00.000Z',min:347,kcal:28,src:'mi'},{t:'walking',s:d+'T10:00:00.000Z',min:30,kcal:120}];delete S.woFix;save();openMet('min','d',d)});
 let t=await pg.innerText('#met');ok(t.includes('похоже на ошибку'),'нет пометки об ошибке: '+t.slice(-300));
 await pg.click('#met [data-bwo$="T02:25:00.000Z"]');ok(await pg.isVisible('#bwOk'),'окно правки не открылось');await pg.click('#bwDel');await pg.click('#askY');
 ok(await ev(pg,()=>hcState().wo.length===1&&S.woFix[today()+'T02:25:00.000Z'].del===1),'не удалилась');
 await pg.click('#met [data-bwo]');await pg.click('#bwT [data-bwt=cycling]');await pg.fill('#bwM','45');await pg.click('#bwOk');
 const r=await ev(pg,()=>{const h=hcState(),d=today();h.wo=[{t:'running',s:d+'T02:25:00.000Z',min:347,kcal:28},{t:'walking',s:d+'T10:00:00.000Z',min:30,kcal:120}];woFixApply(h);return JSON.stringify(h.wo.map(w=>[w.t,w.min,w.kcal]))});
 ok(r==='[["cycling",45,120]]','после новой загрузки: '+r);ok((await pg.innerText('#met')).includes('изменено'),'нет пометки «изменено»');await ev(pg,()=>{closeFull('met');delete S.woFix;hcState().wo=[]})});

await test('Вода: записи за день с временем, правка, удаление, старое количество без времени',async pg=>{
 await ev(pg,()=>{S.food={days:{}};const f=foodState();f.days[today()]={items:[{id:'d1',n:'Кофе с молоком',kcal:30,g:250,t:'09:00'}],water:600};FD=today();save();show('eat');FNK='water';openFnut('water')});
 let t=await pg.innerText('#fnut');ok(t.includes('Записи за день')&&t.includes('без времени')&&t.includes('600 мл')&&t.includes('Кофе с молоком'),'нет списка: '+t.slice(-400));
 await pg.click('#fnut [data-fnw="250"]');await pg.click('#fnut [data-fnw="500"]');ok(await ev(pg,()=>{const x=foodDay(today());return x.wl.length===2&&x.w0===600&&x.water===1350&&foodSum().water===1600}),'кнопки не записали');
 await pg.click('#fnut [data-fnw="-250"]');ok(await ev(pg,()=>{const x=foodDay(today());return x.water===1100&&x.wl.reduce((s,q)=>s+q.ml,0)===500}),'−250 не убрало из последней');
 const id=await ev(pg,()=>foodDay(today()).wl[0].id);await pg.click(`#fnut [data-wle="${id}"]`);await pg.click('#wlQ [data-wlq="330"]');/* 00:01, а не 07:30: ночью вторая запись (текущее время) встала бы позже и порядок проверялся бы неверно */await pg.fill('#wlT','00:01');await pg.click('#wlOk');
 ok(await ev(pg,id=>{const x=foodDay(today()),q=x.wl.find(z=>z.id===id);return q&&q.ml===330&&q.t==='00:01'&&x.water===600+x.wl.reduce((s,z)=>s+z.ml,0)&&x.wl[0]===q},id),'правка не сохранилась: '+await ev(pg,()=>JSON.stringify(foodDay(today()))));
 await pg.click('#fnut [data-wle="w0"]');await pg.click('#wlDel');await pg.click('#askY');ok(await ev(pg,()=>{const x=foodDay(today());return x.w0===0&&x.water===x.wl.reduce((s,z)=>s+z.ml,0)}),'старое не удалилось');
 const m=await ev(pg,id=>{const a={food:{days:{[today()]:{items:[],water:930,w0:600,wl:[{id,t:'07:30',ml:330}]}}}},b={food:{days:{[today()]:{items:[],water:330,w0:0,wl:[{id,t:'07:30',ml:330},{id:'wX',t:'12:00',ml:200}],wlx:['wY']}}}};return merge(a,b).food.days[today()].water},id);ok(m===530,'слияние воды: '+m);
 await pg.click('#fnut [data-wli="0"]');ok(await pg.isVisible('#recA'),'напиток не открылся');await ev(pg,()=>{closeSheet();closeFull('fnut')})});

await test('Питание: поиск по названию, расчёт по граммам, избранные продукты, блюда и приёмы',async pg=>{
 ok((await ev(pg,()=>FOOD_DB.length))>=250,'база продуктов мала');let r=await ev(pg,()=>foodFind('греч вар').map(x=>x.n));ok(r[0]==='Гречка варёная','поиск: '+r);
 for(const q of ['Манты','ПЛОВ','лагман','самса','шурпа','лепешка','норин'])ok((await ev(pg,q=>foodFind(q).length,q))>0,'не нашлось: '+q);
 await ev(pg,()=>{S.food={};FD=today();show('eat')});await pg.click('#fdAdd');await pg.fill('#rcpQ','абракадабра');ok((await pg.innerText('#rcpL')).includes('такого нет')&&await pg.isVisible('#rcpNew'),'нет сообщения «такого нет»');
 await pg.fill('#rcpQ','курица груд');ok(await pg.locator('#rcpL [data-rcp]').count()>=2,'нет подсказок');
 await pg.click('#rcpL [data-rcp="Курица грудка варёная"]');await pg.fill('#recA','200');await pg.dispatchEvent('#recA','input');ok(/274[\s\S]*58/.test(await pg.innerText('#recSum')),'расчёт по граммам: '+await pg.innerText('#recSum'));
 await pg.fill('#recA','100');await pg.dispatchEvent('#recA','input');ok((await pg.innerText("#recSum")).startsWith("137"),'пересчёт и БЖУ: '+await pg.innerText('#recSum'));await pg.click('#recStar');await pg.click('#feOk');
 r=await ev(pg,()=>({s:foodSum(),it:foodDay(today()).items[0],st:refStarred('Курица грудка варёная')}));ok(r.s.kcal===137&&r.it.g===100&&r.it.k100===137&&r.st,'продукт не записался: '+JSON.stringify(r));
 await pg.click('#food [data-fs]');ok(await pg.isVisible('#recA')&&(await pg.innerText('#sheetIn .card')).includes('Курица грудка варёная'),'избранный продукт не открыл запись');await pg.fill('#recA','150');await pg.click('#feOk');ok((await ev(pg,()=>foodSum().kcal))===137+206,'избранный продукт не добавился');
 await pg.click('#fdAdd');await pg.fill('#rcpQ','Мой суп');await pg.click('#rcpNew');await pg.fill('#reK','300');await pg.fill('#reP','20');await pg.fill('#reF','10');await pg.fill('#reC','30');await pg.click('#reKind [data-rk=d]');await pg.click('#reOk');
 await pg.waitForSelector('#recA');ok((await pg.innerText('#sheetIn .card')).includes('Мой суп'),'после справочника не вернулось в запись');await pg.click('#recStar');await pg.click('#feOk');
 await pg.click('#food [data-fst=d]');await pg.click('#food [data-fs]');await pg.click('#feOk');ok((await ev(pg,()=>foodSum().kcal))===137+206+600,'избранное блюдо не добавилось');r=await ev(pg,()=>({s:foodSum(),g:foodGoals()}));ok(r.s.f===2+3+20&&r.s.c===60&&r.g.f>30&&r.g.c>=50,'итоги БЖУ: '+JSON.stringify(r));ok((await pg.innerText('#food [data-blk=goal]')).includes('Жиры')&&(await pg.innerText('#food [data-blk=goal]')).includes('Углеводы'),'нет полос жиров и углеводов');
 ok(await pg.locator('#fmSave').count()===0,'«Сохранить приём» осталось');
 r=await ev(pg,()=>foodState().star.length);await pg.click('#fsEdit');await pg.click('#sheetIn [data-fsd]');await pg.click('#sheetIn [data-close]');ok((await ev(pg,()=>foodState().star.length))===r-1,'избранное не удалилось');
 await pg.click('#food [data-fi="0"]');ok(await pg.isVisible('#recA'),'запись продукта не открылась');await pg.fill('#recA','100');await pg.click('#feOk');ok((await ev(pg,()=>foodDay(today()).items[0].kcal))===137,'правка граммов не пересчитала')});

await test('Еда по фото: без своего ИИ подсказка, с ним фото ждёт расчёта, ответ ИИ попадает в дневник',async pg=>{
 await ev(pg,()=>{S.food={};S.sync={};FD=today();show('eat')});await pg.click('#fdSnap');ok((await pg.innerText('#sheetIn')).includes('Подключить свой ИИ'),'нет подсказки про ИИ');await pg.click('#sheetIn [data-close]');
 await ev(pg,()=>{S.sync={url:'https://x.invalid',token:'t'};FSN.own='main';FSN.on=false;/* встроенный ИИ выключен: прежний путь через своего */window.schedulePush=()=>{};window.__st=500;window.api=async()=>({status:window.__st,body:window.__st===200?{updated:Date.now()}:{message:'сбой'}})});
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFElEQVR4nGP8z8Dwn4GBgYGJAQoAHxcCAk+Uzr4AAAAASUVORK5CYII=','base64');
 await pg.setInputFiles('#fdSnapFile',{name:'eda.png',mimeType:'image/png',buffer:png});await pg.waitForSelector('#fsRe');ok((await pg.innerText('#sheetIn')).includes('не отправилось')&&(await pg.innerText('#sheetIn')).includes('500'),'нет сообщения об ошибке отправки');await pg.click('#sheetIn [data-close]');ok(!(await pg.locator('#food [data-blk=snap]').count()),'карточка фото осталась на странице');await pg.click('#fdSnap');ok(await pg.isVisible('#fsCam')&&await pg.isVisible('#fsGal')&&(await pg.innerText('#fsList')).includes('Не отправлено'),'окно не показало сбой');
 await ev(pg,()=>{window.__st=200});await pg.click('#fsList [data-fsr]');await pg.waitForSelector('#fsCopy');ok((await pg.innerText('#sheetIn')).includes('Посчитай еду по фото'),'нет просьбы для ИИ');await pg.click('#sheetIn [data-close]');
 let r=await ev(pg,()=>foodState().snaps.map(x=>x.st+':'+(x.data||'').slice(0,15)));ok(r.length===1&&r[0]==='wait:data:image/jpeg','фото не сохранилось: '+r);await pg.click('#fdSnap');ok((await pg.innerText('#fsList')).includes('Отправлено, ждёт расчёта'),'нет статуса отправлено');await pg.click('#sheetIn [data-close]');
 ok(!!(await ev(pg,()=>forServer().food.snaps[0].data)),'фото не уходит на сервер');
 r=await ev(pg,()=>{const loc=forServer();const srv=JSON.parse(JSON.stringify(loc));const sn=srv.food.snaps[0];sn.st='done';delete sn.data;sn.kcal=520;sn.n=2;srv.food.days[sn.d]={items:[{id:'ai1',n:'Плов',kcal:400,p:15,ph:sn.id},{id:'ai2',n:'Салат',kcal:120,p:2,ph:sn.id}],water:0};loc.food.star=[{id:'s',t:'d',n:'Суп',kcal:1,p:0}];const m=merge(srv,loc);S.food=m.food;renderFood();return{st:m.food.snaps[0].st,k:foodSum().kcal,star:m.food.star.length}});
 ok(r.st==='done'&&r.k===520&&r.star===1,'ответ ИИ не слился: '+JSON.stringify(r));ok(await pg.locator('#food [data-blk=eaten] img.fiph').count()===2,'картинка не прикрепилась к записям');await pg.click('#fdSnap');ok((await pg.innerText('#fsList')).includes('Распознано: 520 ккал')&&await pg.locator('#fsList img').count()===1,'окно не показало итог с картинкой');
 await pg.click('#fsList [data-fsd]');ok(!(await pg.isVisible('#sheet.on')),'переход к дню не закрыл окно');await pg.click('#fdSnap');await pg.click('#fsList [data-fsx]');ok((await pg.innerText('#fsList')).includes('Снимков пока нет')&&(await ev(pg,()=>foodState().snaps[0].st))==='del','фото не убралось')});

await test('Сводка: важное наверху, блоки страниц можно скрывать и переставлять',async pg=>{
 await pg.click('nav [data-v=sum]');ok((await pg.innerText('#sumPage .attn')).includes('ТРЕБУЕТ ВНИМАНИЯ')||(await pg.innerText('#sumPage .attn')).includes('ВСЁ В ПОРЯДКЕ'),'нет блока внимания');
 let ids=await ev(pg,()=>layBlocks('sum').map(e=>e.dataset.blk).join());ok(ids==='q3,attn,day,tr,nums,mood,habits,food,ana,tips,ai','блоки сводки: '+ids);
 await ev(pg,()=>{S.meas=[];S.week={};render()});const at=await pg.innerText('#sumPage .attn');ok(at.includes('Нет веса')&&at.includes('Нет плана'),'внимание не показало вес и план');
 await pg.click('#sumPage [data-layedit]');await pg.click('#sheetIn [data-lm=tips][data-dir="-1"]');await pg.click('#sheetIn [data-lm=tips][data-dir="-1"]');await pg.click('#sheetIn [data-lm=tips][data-dir="-1"]');await pg.click('#sheetIn [data-lt=ai]');await pg.click('#sheetIn [data-close]');
 ids=await ev(pg,()=>layBlocks('sum').map(e=>e.dataset.blk).join());ok(ids.split(',').indexOf('tips')<ids.split(',').indexOf('habits')&&ids.split(',').length===11,'порядок не поменялся: '+ids);
 ok(!(await pg.isVisible('#sumPage [data-blk=ai]'))&&await pg.isVisible('#sumPage [data-blk=tips]'),'блок не скрылся');
 await pg.click('nav [data-v=hl]');await pg.click('nav [data-v=sum]');ok(!(await pg.isVisible('#sumPage [data-blk=ai]')),'раскладка не сохранилась');
 await pg.click('#sumPage [data-layedit]');await pg.click('#layReset');await pg.click('#sheetIn [data-close]');ok(await pg.isVisible('#sumPage [data-blk=ai]')&&(await ev(pg,()=>layBlocks('sum').map(e=>e.dataset.blk).join()))==='q3,attn,day,tr,nums,mood,habits,food,ana,tips,ai','сброс не вернул');
 await pg.click('nav [data-v=hl]');await pg.click('#v-hl [data-layedit]');const first=await ev(pg,()=>document.querySelector('#healthBox .hgrid .hcd').dataset.blk);await pg.click(`#sheetIn [data-lt=${first}]`);await pg.click('#sheetIn [data-lt=rings]');await pg.click('#sheetIn [data-close]');
 ok(!(await pg.isVisible(`#healthBox [data-blk=${first}]`))&&!(await pg.isVisible('#healthBox .hlr')),'карточка здоровья не скрылась');await ev(pg,()=>renderHealth());ok(!(await pg.isVisible('#healthBox .hlr')),'после перерисовки блок вернулся');
 await pg.click('nav [data-v=home]');await pg.click('#v-home [data-layedit]');await pg.click('#sheetIn [data-lm=quick][data-dir="-1"]');await pg.click('#sheetIn [data-close]');
 ok((await ev(pg,()=>layBlocks('home').map(e=>e.dataset.blk).join())).startsWith('now,days,next,prog,quick'),'блоки тренировок не переставились: '+await ev(pg,()=>layBlocks('home').map(e=>e.dataset.blk).join()));
 await pg.click('nav [data-v=eat]');ok(await pg.isVisible('#v-eat [data-layedit]')&&!(await pg.isVisible('#v-me [data-layedit]')),'кнопка правки не там');
 await ev(pg,()=>{const h=hcState();h.on=true;h.hr=[{d:today(),avg:124,min:110,max:140,n:30,rest:null}];show('sum')});ok((await pg.innerText('#sumPage .snm')).includes('нет данных')&&!(await pg.innerText('#sumPage .snm')).includes('124'),'средний пульс показан как пульс покоя');await pg.waitForTimeout(120);ok(await ev(pg,()=>{const b=document.querySelector('#sumPage .sban');return /img\/bn\/(morning|day|evening|night|workout|rest|goal|attn)\.webp/.test(b.style.backgroundImage)&&document.querySelectorAll('#sumPage .icx img').length>3}),'нет картинки в шапке');
 await ev(pg,()=>{const h=hcState();h.on=true;h.sleep=[{d:today(),min:440,deep:90,light:300,rem:50,awake:5,start:new Date(Date.now()-9*36e5).toISOString(),end:new Date(Date.now()-1.5*36e5).toISOString()}];delete S.layout;show('sum')});
 await pg.click('#sumPage [data-blk=tips] [data-tip="met:sleep"]');ok(await pg.isVisible('#met.on #mtBig'),'подсказка про сон не открыла экран сна');await pg.click('#mtBack');
 await pg.click('#sumPage .sban [data-sm="me:hist"]');ok(await pg.isVisible('#v-me #achBox'),'чип серии не открыл достижения');await pg.click('nav [data-v=sum]');await pg.click('#sumPage .sban [data-sm="go:home"]');ok(await pg.isVisible('#v-home'),'чип недели не открыл тренировки');
 await ev(pg,()=>{S.sync={url:'https://x.invalid',token:'t'};window.schedulePush=()=>{};window.__cp='';navigator.clipboard.writeText=async t=>{window.__cp=t};show('sum')});ok(await pg.locator('#sumPage [data-blk=ai] [data-ain]').count()===4&&await pg.locator('#sumPage [data-blk=ai] [data-aiq]').count()===0,'главный не ИИ NookFit');await pg.click('#sumPage [data-aiby=own]');ok(await pg.locator('#sumPage [data-blk=ai] [data-aiq]').count()===4&&!(await pg.locator('#sumPage [data-blk=ai] [data-sm="go:cloud"]').count()),'в блоке ИИ нет готовых просьб');
 await ev(pg,()=>{window.open=()=>null});await pg.click('#sumPage [data-aiq="0"]');ok(await pg.locator('#sheetIn [data-aik]').count()===4,'нет выбора ИИ');await pg.click('#sheetIn [data-aik=claude]');await pg.waitForTimeout(150);ok((await ev(pg,()=>window.__cp)).includes('за последние 7 дней')&&(await ev(pg,()=>window.__aiUrl)).startsWith('https://claude.ai/new?q=')&&(await ev(pg,()=>S.settings.aiApp))==='claude','просьба не открыла новый чат');
 await ev(pg,()=>{S.settings.aiApp='chatgpt';render()});await pg.click('#sumPage [data-aiq="1"]');await pg.waitForTimeout(100);ok((await ev(pg,()=>window.__aiUrl)).startsWith('https://chatgpt.com/?q='),'ссылка для другого ИИ неверная');
 await pg.click('#sumPage .nowAll');ok(await pg.locator('#sheetIn [data-aiq]').count()===4&&!(await pg.locator('#coGo').count()),'в шторке советов осталась кнопка настроек');await pg.click('#sheetIn [data-tip="met:sleep"]');ok(await pg.isVisible('#met.on'),'совет в шторке не кликается');await pg.click('#mtBack');await ev(pg,()=>{S.sync={}});
 await pg.click('nav [data-v=sum]');await pg.click('#sumHelp');ok((await pg.innerText('#sheetIn')).includes('Как всё устроено'),'нет помощи')});

await test('Мои устройства и долгие достижения: без марок, редкость считается',async pg=>{await mode(pg,'stg');
 await ev(pg,()=>{openSettings()});ok(await pg.isVisible('#devCard'),'нет карточки устройств');ok(await pg.isVisible('#srcCard [data-srcset=hc]'),'нет сторонних данных');
 await pg.click('#devAdd');ok(await pg.isVisible('#dvSt')&&await pg.locator('#sheetIn [data-dak]').count()===6,'нет поиска или типов устройств');await pg.click('#sheetIn [data-dak=scale]');await pg.click('#daOwn');await pg.fill('#daB','Марка');await pg.fill('#daM','Модель 5');await pg.click('#daN');await pg.click('#daAdd');
 await pg.click('#devAdd');await pg.click('#sheetIn [data-dak=hr]');await pg.click('#daOwn');await pg.fill('#daM','Датчик');await pg.click('#daN');await pg.click('#daAdd');
 let dv=await ev(pg,()=>S.devices.map(x=>x.type+':'+x.brand+':'+x.model).join('|'));ok(dv==='scale:Марка:Модель 5|hr::Датчик','устройства не сохранились: '+dv);
 ok((await pg.innerText('#devCard')).includes('Марка Модель 5')&&await pg.isVisible('#devCard [data-dev=scale]')&&await pg.isVisible('#devCard [data-dvlink]'),'у устройств нет действий');
 await pg.click('#devCard [data-devdel]');await pg.click('#askY');ok((await ev(pg,()=>S.devices.length))===1,'устройство не убралось');
 const all=await ev(pg,()=>document.body.innerText+renderSet.toString()+renderHealth.toString()+(typeof hrHelp==='function'?hrHelp.toString():''));
 for(const w of ['Xiaomi','Mi Band','Mi Fitness','Zepp','Claude','Google Fit'])ok(!all.includes(w),'осталось упоминание: '+w);
 const r=await ev(pg,()=>{const d=new Date();S.hist=[];for(let i=0;i<260;i++){const x=new Date(d-i*2*864e5);S.hist.unshift({date:x.toISOString().slice(0,10),name:'т',dur:3600,ex:[]})}
  const x=totals();const got=ACH.filter(a=>a.f(S,Object.assign({bestStreak:30},x))).map(a=>a.id);return{got,hours:x.hours,months:x.months,tenure:x.tenure,n:ACH.length}});
 ok(r.n>=35,'мало достижений: '+r.n);for(const id of ['w250','hours200','months12','tenure365','streak26'])ok(r.got.includes(id),'не выдано '+id+' '+JSON.stringify([r.hours,r.months,r.tenure]));
 ok(!r.got.includes('streak52')&&!r.got.includes('w500'),'выдано лишнее')});

await test('Данные: пульс покоя не берётся из тренировок, калории кардио по минутам и по браслету, старый сон чинится',async pg=>{
 const r=await ev(pg,()=>{const day='2026-12-10';const mk=(h,m,v)=>({startDate:new Date(day+'T'+String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')+':00').toISOString(),value:v});
  const wo=[];for(let m=0;m<50;m++)wo.push(mk(18,m,102+m%40));const a=hcParseHr(wo,[],36,[])[0];
  const full=[];for(let h=7;h<23;h++)for(let m=0;m<60;m+=10)full.push(mk(h,m,h===18?130:62+h%5));const t0=new Date(day+'T18:00:00').getTime();const b=hcParseHr(full,[],36,[[t0,t0+36e5]])[0];
  S.health=S.health||{};S.health.wo=[];S.hist=[{date:day,title:'Вело',dur:600,ex:[{id:'bike',kind:'cardio',sets:[{reps:60,w:0}]}]}];const est=histKcal(S.hist[0]);
  S.health.wo=[{t:'cycling',s:new Date(day+'T18:00:00').toISOString(),min:46,kcal:450}];const band=histKcal(S.hist[0]);kcalFix();const stored=S.hist[0].kcal;
  S.hist[0].kcal=300;S.hist[0].kcalMan=1;const man=histKcal(S.hist[0]);
  S.health.sleep=[{d:day,min:1068,deep:200,light:800,rem:68,awake:20,start:day+'T00:10:00.000Z',end:day+'T09:10:00.000Z',staged:true}];S.health.hr=[{d:day,avg:125,min:101,max:160,rest:102,calc:102}];sleepFix();
  return{a:a.calc,b:b.calc,est,band,stored,man,sl:S.health.sleep[0].min,rest:S.health.hr[0].rest}});
 ok(r.a===null,'пульс покоя взят из тренировки: '+r.a);ok(r.b>=60&&r.b<=70,'пульс покоя за полный день: '+r.b);
 ok(r.est>=400,'кардио час занижен: '+r.est);ok(r.band===450&&r.stored===450,'нет калорий из браслета: '+r.band);ok(r.man===300,'ручные калории затёрты');
 ok(r.sl<=540,'старый сон длиннее окна: '+r.sl);ok(r.rest===null,'старый пульс покоя остался')});

await test('Подробные экраны: день по часам, неделя, месяц, столбики нажимаются',async pg=>{await mode(pg,'tabs');
 await ev(pg,()=>{S.health={on:true,last:Date.now(),hr:[],sleep:[],steps:[...Array(14)].map((_,i)=>({d:dAgo(13-i),v:4000+i*300,km:2})),arc:{st:{},sl:{}}};for(let i=14;i<80;i++){S.health.arc.st[dAgo(i)]=3000;S.health.arc.sl[dAgo(i)]=400}
  const t0=new Date(today()+'T00:00:00').getTime();hcHours([{value:70,startDate:new Date(t0+7*36e5).toISOString()},{value:90,startDate:new Date(t0+7*36e5+6e5).toISOString()}],[{startDate:new Date(t0+7*36e5).toISOString(),value:250},{startDate:new Date(t0+8*36e5).toISOString(),value:60}]);
  hcArc();S.health.steps=S.health.steps.slice(-3);hcArc();save();show('hl')});
 const n=await ev(pg,()=>Object.keys(S.health.arc.st).length);ok(n>=80,'история шагов не копится: '+n);
 await pg.click('#healthBox [data-hc=steps]');ok(await pg.isVisible('#met.on'),'экран шагов не открылся');ok(await pg.locator('#met .mb').count()===24,'нет почасового графика');
 await pg.click('#met .mb[data-mb="7"]');ok((await pg.innerText('#mtSel')).includes('07:00')&&(await pg.innerText('#mtSel')).includes('250'),'час не показан: '+await pg.innerText('#mtSel'));
 await pg.click('#met [data-mm=w]');ok(await pg.locator('#met .mb').count()===7,'нет недели');ok((await pg.innerText('#met')).includes('В среднем за день'),'нет сводки за неделю');
 await pg.click('#met .mb[data-mb="5"]');ok([24,7].includes(await pg.locator('#met .mb').count())&&(await pg.innerText('#mtDate')).includes('Вчера'),'столбик недели не открыл день: '+await pg.innerText('#mtDate'));
 await pg.click('#mtNext');ok((await pg.innerText('#mtDate')).includes('Сегодня'),'стрелка даты не работает');
 await pg.click('#met [data-mm=m]');ok(await pg.locator('#met .mb').count()===30,'нет месяца');ok((await pg.innerText('#met')).includes('предыдущий такой же период'),'нет сравнения с прошлым периодом');
 await pg.click('#mtPrev');ok(await pg.locator('#met .mb').count()===30,'прошлый месяц не открылся');await pg.click('#mtBack');
 await ev(pg,()=>openMet('hr'));ok(await pg.locator('#met .mb i').count()===1,'нет почасового пульса');ok(await pg.locator('#met .hrch .hrlg').count()===1,'нет нового графика пульса');await pg.click('#met .mb[data-mb="7"]');ok(await pg.locator('#met .mb').count()===60&&(await pg.innerText('#mtDate')).includes('07:00–08:00'),'час по нажатию не открылся: '+await pg.innerText('#mtDate'));await pg.click('#mtBack');
 for(const k of ['sleep','kcal','min','load','body']){await pg.evaluate(k=>openMet(k),k);ok(await pg.isVisible(k==='body'?'#bdAdd':'#mtBig'),'не открылся экран '+k);await pg.click('#mtBack')}});

await test('Сводка лентой, шкалы, «О показателе», быстрый старт и история',async pg=>{
 await ev(pg,()=>{S.health={on:true,last:Date.now(),hr:[],sleep:[],steps:[],arc:{st:{},sl:{}}};for(let i=0;i<14;i++){S.health.arc.st[dAgo(i)]=i<7?2400:5200;S.health.arc.sl[dAgo(i)]=i<7?460:400}
  S.hist=[{date:today(),ts:Date.now(),title:'Грудь',dur:1800,ex:[]}];save();show('hl')});
 await pg.click('#hlSum');const tx=await pg.innerText('#met');ok(await pg.locator('#met .trc').count()>=2,'нет ленты изменений: '+await pg.locator('#met .trc').count());ok(tx.includes('Требует внимания')&&tx.includes('Всё хорошо'),'нет статусов');ok(tx.includes('меньше, чем неделей раньше'),'нет текста сравнения');
 await pg.click('#met .trc[data-tr="steps|w"]');ok(await pg.locator('#met .mb').count()===7,'лента не открыла неделю шагов');ok(await pg.locator('#met details.fold').count()===1&&(await pg.textContent('#met')).includes('О показателе'),'нет блока «О показателе»');
 await ev(pg,()=>openMet('load'));ok(await pg.locator('#met .msc').count()===1,'нет шкалы нагрузки');await pg.click('#mtBack');
 await pg.click('nav [data-v=home]');ok(await pg.locator('#quickBox .qs').count()===5,'нет быстрого старта');ok((await pg.innerText('#histBox')).includes('Грудь'),'нет истории на «Тренировках»');
 await pg.click('#homeLoad');ok(await pg.isVisible('#met.on'),'нагрузка не открылась');await pg.click('#mtBack');
 await pg.click('#qsBike');await pg.waitForTimeout(300);ok(await ev(pg,()=>!!S.active&&S.active.title==='Кардио'),'быстрое кардио не началось');
 ok(await ev(pg,()=>THEME_ACC.light==='#4f5fe8'&&!!THEME_ACC.dark),'нет светлой и тёмной темы')});

await test('Сон: график фаз по времени ночи и регулярность',async pg=>{await mode(pg,'tabs');
 await ev(pg,()=>{const mk=(i)=>{const e=new Date(dAgo(i)+'T07:00:00').getTime(),s=e-8*36e5+i*6e5;const st=(a,b,k)=>({startDate:new Date(s+a*6e4).toISOString(),endDate:new Date(s+b*6e4).toISOString(),stage:k,durationMinutes:b-a});
   return{startDate:new Date(s).toISOString(),endDate:new Date(e).toISOString(),value:400,stages:[st(0,60,'light'),st(60,150,'deep'),st(150,170,'awake'),st(170,300,'light'),st(300,380,'rem'),st(380,420,'light')]}};
  S.health={on:true,last:Date.now(),hr:[],steps:[],sleep:hcParseSleep([0,1,2,3,4].map(mk))};save();show('hl')});
 const n=await ev(pg,()=>S.health.sleep[S.health.sleep.length-1]);ok(n.tl&&n.tl.length===6&&n.tl[1][2]==='d'&&n.tl[1][0]===60&&n.tl[1][1]===90,'фазы не сохранены со временем: '+JSON.stringify(n.tl));
 await pg.click('#healthBox [data-hc=sleep]');ok(await pg.locator('#met .hypp i').count()===6,'нет графика фаз');ok((await pg.innerText('#met')).includes('Регулярность сна'),'нет регулярности сна');
 await pg.click('#mtPrev');ok(await pg.locator('#met .hypp i').count()===6,'нет графика фаз за вчера')});

await test('Мастер настройки: можно закрыть без прохождения, данные целы; палец по столбикам',async pg=>{
 await ev(pg,()=>{S.profile.name='Проверка';S.meas=[{date:today(),weight:90}];save();onbStart()});ok(await pg.isVisible('#onb.on #obClose'),'нет кнопки закрытия мастера');await pg.click('#obClose');
 ok(!(await pg.isVisible('#onb.on')),'мастер не закрылся');ok(await ev(pg,()=>S.profile.name==='Проверка'&&S.meas.length===1&&S.onb===true),'данные пострадали');
 await ev(pg,()=>{S.health={on:true,last:Date.now(),hr:[],sleep:[],steps:[],arc:{st:{}}};for(let i=0;i<7;i++)S.health.arc.st[dAgo(i)]=1000*(7-i);openMet('steps','w')});
 const bx=await pg.locator('#met .mbs').boundingBox();await pg.mouse.move(bx.x+10,bx.y+50);await pg.mouse.down();await pg.mouse.move(bx.x+bx.width*.5,bx.y+50,{steps:6});await pg.mouse.move(bx.x+bx.width-6,bx.y+50,{steps:6});
 ok((await pg.innerText('#mtSel')).replace(/\s/g,'').includes('7000'),'палец по столбикам не показывает значение: '+await pg.innerText('#mtSel'));await pg.mouse.up();
 ok(await pg.locator('#met .mb').count()===7,'после ведения пальцем экран не должен переключаться на день')});

/* ===== 5.21: сохранность данных (отчёт по 5.20, пункты 01–06) ===== */
await test('Синхронизация: правка во время отправки не теряется, «Синхронизировано» только после её подтверждения',async pg=>{
 const srv={state:null,updated:0,puts:[],delay:[1500,0,0,0,0,0]};let k=0;
 await pg.route('https://podhod.rufat2005.workers.dev/**',async rt=>{const rq=rt.request(),u=new URL(rq.url()),J=(o,st=200)=>rt.fulfill({status:st,contentType:'application/json',body:JSON.stringify(o)});
  if(u.pathname==='/api/state'&&rq.method()==='PUT'){const b=rq.postDataJSON();const d=srv.delay[k++]||0;if(d)await new Promise(r=>setTimeout(r,d));
   if(!b.force&&(b.base||0)!==srv.updated)return J({error:'conflict',state:srv.state,updated:srv.updated},409);srv.state=b.state;srv.updated++;srv.puts.push(b.state.notes&&b.state.notes.squat);return J({updated:srv.updated})}
  if(u.pathname==='/api/state')return J({state:srv.state,updated:srv.updated});return J({ok:true})});
 await ev(pg,()=>{S.sync={url:SERVER,token:'t'.repeat(20),base:0};S.notes.squat='A';save()});
 const r=await ev(pg,async()=>{const p=push();await new Promise(r=>setTimeout(r,100));S.notes.squat='B';save();push();await p;for(let i=0;i<60&&(syncBusy||S.dirty);i++)await new Promise(r=>setTimeout(r,100));return{dirty:S.dirty,msg:syncMsg}});
 ok(srv.state.notes.squat==='B','на сервер ушла не последняя правка: '+srv.puts.join(','));ok(!r.dirty&&/Синхронизировано/.test(r.msg),'статус до подтверждения B: '+JSON.stringify(r));
 /* сервер получил более свежую версию с другого телефона (новый замер): заметка остаётся B */
 srv.state=JSON.parse(JSON.stringify(srv.state));srv.state.meas=(srv.state.meas||[]).concat({date:'2026-12-19',weight:80,mt:Date.now()});srv.updated+=5;
 await ev(pg,()=>pull());ok(await ev(pg,()=>S.notes.squat)==='B','после загрузки заметка вернулась на A');ok(await ev(pg,()=>S.meas.some(m=>m.date==='2026-12-19')),'замер с другого телефона не пришёл');
 /* очередь переживает перезапуск: несохранённое помечено и после перезагрузки уходит */
 await ev(pg,()=>{S.notes.squat='C';S.rev=(S.rev||0)+1;S.dirty=true;persist()});await pg.reload();await pg.waitForTimeout(400);
 /* при старте приложение само сверяется с облаком и досылает несохранённое */
 await ev(pg,async()=>{for(let i=0;i<40&&(syncBusy||S.dirty);i++)await new Promise(r=>setTimeout(r,100))});ok(await ev(pg,()=>S.notes.squat)==='C','после перезапуска правка пропала');ok(srv.state.notes.squat==='C','после перезапуска правка не ушла: '+srv.state.notes.squat)});

await test('Синхронизация: конфликт версий решается слиянием и повтором, без перезаписи',async pg=>{
 const srv={state:{v:2,hist:[],meas:[],notes:{bench:'облако'},nmt:{bench:Date.now()-5000},cx:[]},updated:7,force:0};
 await pg.route('https://podhod.rufat2005.workers.dev/**',async rt=>{const rq=rt.request(),u=new URL(rq.url()),J=(o,st=200)=>rt.fulfill({status:st,contentType:'application/json',body:JSON.stringify(o)});
  if(u.pathname==='/api/state'&&rq.method()==='PUT'){const b=rq.postDataJSON();if(b.force)srv.force++;if(!b.force&&(b.base||0)!==srv.updated)return J({error:'conflict',state:srv.state,updated:srv.updated},409);srv.state=b.state;srv.updated++;return J({updated:srv.updated})}
  if(u.pathname==='/api/state')return J({state:srv.state,updated:srv.updated});return J({ok:true})});
 await ev(pg,async()=>{S.sync={url:SERVER,token:'t'.repeat(20),base:3};S.notes.squat='моё';save();await push();for(let i=0;i<40&&(syncBusy||S.dirty);i++)await new Promise(r=>setTimeout(r,100))});
 ok(srv.force===0,'после 409 запись ушла с force');ok(srv.state.notes.squat==='моё'&&srv.state.notes.bench==='облако','слияние потеряло правку: '+JSON.stringify(srv.state.notes));
 ok(!('_rv' in srv.state)&&!('rev' in srv.state),'служебные поля ушли на сервер')});

await test('Слияние еды: правка, удаление и перенос записи не возвращают старое и не удваивают',async pg=>{
 const r=await ev(pg,()=>{const d1='2026-12-10',d2='2026-12-11';const srv={food:{days:{[d1]:{items:[{id:'x',n:'Плов',kcal:200,mt:1000}],water:0}}},hist:[],meas:[]};
  const day=(m,d)=>(((m.food.days[d]||{}).items)||[]).map(i=>i.kcal);
  /* правка порции */
  const a=merge(srv,{food:{days:{[d1]:{items:[{id:'x',n:'Плов',kcal:250,mt:2000}],water:0}}},hist:[],meas:[]});
  /* удаление: через настоящее сохранение, чтобы проверить отметку удаления */
  S.food=S.food||{};S.food.days={[d1]:{items:[{id:'x',n:'Плов',kcal:200,mt:1000}],water:0}};rvTrack(S,'base');S.food.days[d1].items=[];save();const tomb=!!S.tomb['f:x'];
  const b=merge(srv,forServer());const b2=merge(b,forServer());
  /* перенос на следующий день */
  const c=merge(srv,{food:{days:{[d1]:{items:[],water:0},[d2]:{items:[{id:'x',n:'Плов',kcal:200,mt:2000}],water:0}}},hist:[],meas:[]});
  const c2=merge(c,{food:{days:{[d1]:{items:[],water:0},[d2]:{items:[{id:'x',n:'Плов',kcal:200,mt:2000}],water:0}}},hist:[],meas:[]});
  /* повторное слияние без изменений ничего не меняет */
  const e=merge(srv,srv);
  return{edit:day(a,d1),tomb,del:day(b,d1).concat(day(b2,d1)),mv:[day(c,d1),day(c,d2),day(c2,d1),day(c2,d2)],same:day(e,d1)}});
 ok(r.edit.join()==='250','правка порции откатилась: '+r.edit);ok(r.tomb,'удаление не запомнилось');ok(r.del.length===0,'удалённое блюдо вернулось: '+r.del);
 ok(JSON.stringify(r.mv)==='[[],[200],[],[200]]','перенос удвоил запись: '+JSON.stringify(r.mv));ok(r.same.join()==='200','слияние без изменений: '+r.same)});

await test('Слияние тренировок: правка длительности, удаление и выбор «Моя» или «Облако»',async pg=>{
 const r=await ev(pg,()=>{const h={id:'h1',ts:1,date:'2026-12-10',title:'Силовая',dur:600,ex:[],mt:1000};const srv={hist:[h],meas:[]};
  const a=merge(srv,{hist:[{...h,dur:900,mt:2000}],meas:[]}).hist.map(x=>x.dur);
  S.hist=[{...h}];rvTrack(S,'base');S.hist=[];save();const b=merge(srv,forServer());const b2=merge(b,forServer());
  const conf=[];const c=merge({hist:[{...h,dur:700,mt:1800}],meas:[]},{hist:[{...h,dur:900,mt:2000}],meas:[]},1500,conf);
  return{a,del:b.hist.length+b2.hist.length,c:c.hist[0].dur,conf:conf.map(x=>[x.t,x.win,x.mine.dur,x.cloud.dur])}});
 ok(r.a.join()==='900','правка длительности откатилась: '+r.a);ok(r.del===0,'удалённая тренировка вернулась');
 ok(r.c===900&&JSON.stringify(r.conf)==='[["h","mine",900,700]]','конфликт не найден: '+JSON.stringify(r));
 /* окно выбора: «Облако» возвращает 700 */
 await ev(pg,()=>{S.hist=[{id:'h1',ts:1,date:'2026-12-10',title:'Силовая',dur:900,ex:[],mt:2000}];syncConf.push({t:'h',k:'h1',mine:S.hist[0],cloud:{...S.hist[0],dur:700,mt:1800},win:'mine'});confSheet()});
 ok((await pg.innerText('#sheet')).includes('на двух телефонах'),'нет окна выбора');await pg.click('#sheet [data-cf=cloud]');ok(await ev(pg,()=>S.hist[0].dur)===700,'выбор «Облако» не применился')});

await test('Хранение: если запись не прошла никуда, видна плашка «Не сохранено», старая копия цела',async pg=>{
 await pg.waitForTimeout(300);
 const r=await ev(pg,async()=>{const before=localStorage.getItem(KEY);const ls=Storage.prototype.setItem,put=DBS.put;Storage.prototype.setItem=function(){throw new Error('QuotaExceeded')};DBS.put=()=>Promise.resolve(false);
  S.notes.squat='C';save();await new Promise(r=>setTimeout(r,300));const vis=!!document.getElementById('saveErr');const kept=localStorage.getItem(KEY)===before;
  Storage.prototype.setItem=ls;DBS.put=put;document.getElementById('seRe').click();await new Promise(r=>setTimeout(r,300));return{vis,kept,gone:!document.getElementById('saveErr'),saved:JSON.parse(localStorage.getItem(KEY)).notes.squat}});
 ok(r.vis,'плашки «Не сохранено» нет');ok(r.kept,'старая быстрая копия удалена до подтверждения');ok(r.gone&&r.saved==='C','«Повторить» не сохранил: '+JSON.stringify(r))});

await test('Авто-копия: делается и при ведении только питания, статус копии виден',async pg=>{await pg.waitForTimeout(300);
 const r=await ev(pg,async()=>{await DBS.wipe();try{localStorage.removeItem('nf-snap-at')}catch(e){}const st={hist:[],meas:[],cx:[],food:{days:{'2026-12-10':{items:[{id:'a',n:'Каша',kcal:300}],water:0}}}};
  await DBS.snap(JSON.stringify(st));const one=(await DBS.snaps()).length;await DBS.snap(JSON.stringify({hist:[],meas:[],cx:[]}));show('me');try{meOpen('all')}catch(e){}bkStatus();return{one,txt:document.getElementById('bkPhone').textContent,cnt:(await DBS.snaps())[0].food}});
 ok(r.one===1,'нет копии при одном питании');ok(/Копия · сегодня \d\d:\d\d/.test(r.txt),'статус копии: '+r.txt);ok(r.cnt===1,'в списке копий нет дней питания')});

await test('Главное: три вопроса первыми на «Сводке»',async pg=>{
 const r=await ev(pg,()=>{window.healthReport=()=>({cards:[],tips:[],ready:{v:82,t:'Готов к полной тренировке'}});S.profile.goal='lose';
  S.meas=[{date:dAgo(25),weight:99},{date:today(),weight:97.5}];S.hist=[{date:dAgo(20),ts:Date.now()-20*864e5,title:'т',dur:1800,ex:[{id:'bench',sets:[{reps:12,w:20}]}]},{date:dAgo(2),ts:Date.now()-2*864e5,title:'т',dur:1800,ex:[{id:'bench',sets:[{reps:12,w:22}]}]}];save();show('sum');renderSum();
  const q=document.getElementById('q3'),f0=document.querySelector('#sumPage [data-blk]');return{first:q===f0,rows:q?q.querySelectorAll('[data-sm]').length:0,txt:q?q.textContent:''}});
 ok(r.first,'карточка не первая');ok(r.rows===3,'строк '+r.rows);ok(/Готовность 82/.test(r.txt),'нет готовности');ok(/становишься лучше/.test(r.txt)&&/вес −1,5 кг/.test(r.txt)&&/рекорды в 1/.test(r.txt),'прогресс: '+r.txt);
 const r2=await ev(pg,()=>{S.layout={sum:{ord:[],off:['q3']}};renderSum();return document.getElementById('q3').classList.contains('blkOff')});ok(r2,'скрытие блока не работает')});

await test('Готовность 6.25: плитка и кнопка на «Сводке» открывают окно с объяснением числа, переход на «Здоровье» ведёт в «Обзор»',async pg=>{
 await ev(pg,()=>{window.PT_ALL=false;const iso=(d,h,m)=>new Date(d+'T'+String(h).padStart(2,'0')+':'+String(m||0).padStart(2,'0')+':00').toISOString();const td=today(),yd=dAgo(1);
  const sl=hcParseSleep([{startDate:iso(yd,23,30),endDate:iso(td,7),value:450,stages:[{stage:'deep',durationMinutes:80},{stage:'light',durationMinutes:250},{stage:'rem',durationMinutes:90},{stage:'awake',durationMinutes:30}]}]);
  S.health={on:true,last:Date.now(),read:Date.now(),hr:[...Array(5)].map((_,i)=>({d:dAgo(4-i),rest:i===4?64:60,min:i===4?64:60,max:120,avg:70})),sleep:sl,steps:[]};save();HLT='life';show('sum');renderSum()});
 const R=await ev(pg,()=>healthReport().ready);ok(R&&R.pen===12&&R.rN===64&&R.sc>0&&R.v===R.sc-12,'состав готовности '+JSON.stringify(R));
 await pg.locator('#sumPage [data-blk=nums] [data-sm="now:ready"]').click();await pg.waitForTimeout(200);
 let r=await ev(pg,()=>({v:view,open:$('sheet').classList.contains('on')||getComputedStyle($('sheet')).display!=='none',txt:$('sheetIn').textContent,parts:document.querySelectorAll('#rsParts [data-rg]').length,on:document.querySelectorAll('#rsScale .rsS.on').length,top:$('rsTop')?$('rsTop').textContent:''}));
 ok(r.v==='sum'&&r.open,'плитка увела со «Сводки»: '+r.v);ok(r.parts===2&&r.on===1,'нет состава или шкалы '+JSON.stringify(r));ok(r.top.includes(String(R.v))&&/Сон за ночь/.test(r.txt)&&/обычно 60/.test(r.txt)&&/−12/.test(r.txt)&&/минус 12 за пульс/.test(r.txt),'нет объяснения: '+r.txt);
 await pg.locator('#rsParts [data-rg="met:sleep"]').click();await pg.waitForTimeout(250);ok(await ev(pg,()=>!!document.querySelector('#met.on,#met:not([hidden])')&&typeof MT!=='undefined'&&MT.k==='sleep'),'плитка сна в окне не открыла сон');
 await ev(pg,()=>{closeFull&&closeFull('met');show('sum');renderSum()});await pg.locator('#sumPage .sbp[data-sm="now:ready"]').click();await pg.waitForTimeout(200);ok(await pg.locator('#rsTop:visible').count()===1,'кнопка в шапке не открыла окно');
 await ev(pg,()=>{closeSheet();document.querySelector('#q3 [data-sm="now:ready"]').click()});await pg.waitForTimeout(200);ok(await pg.locator('#rsTop:visible').count()===1,'строка «Как я себя чувствую?» не открыла окно');
 r=await ev(pg,()=>{closeSheet();HLT='life';show('sum');tipGo('go:hl');return{v:view,t:HLT,on:(document.querySelector('#hlTabs .on')||{}).textContent}});ok(r.v==='hl'&&r.t==='ov'&&r.on==='Обзор','переход на «Здоровье» открыл вкладку '+r.on);
 r=await ev(pg,()=>{S.health={on:false,hr:[],sleep:[],steps:[]};save();show('sum');renderSum();document.querySelector('#sumPage [data-blk=nums] [data-sm="now:ready"]').click();return{v:view,txt:$('sheetIn').textContent}});ok(r.v==='sum'&&/Пока не считается/.test(r.txt),'без данных: '+r.txt)});

await test('Низкая готовность: при старте предлагает облегчить, план не меняется',async pg=>{
 const before=await ev(pg,()=>{window.healthReport=()=>({cards:[],tips:[],ready:{v:35,t:'Сегодня лучше лёгкая нагрузка или отдых'}});S.hist=[];save();return JSON.stringify(S.cx.find(c=>c.id==='c1').items)});
 await ev(pg,()=>{startCx('c1')});await pg.waitForSelector('#lgY');await pg.click('#lgY');await pg.waitForTimeout(200);
 const r=await ev(pg,()=>{const c=S.cx.find(c=>c.id==='c1');const a=S.active;return{light:a&&a.light,plan:JSON.stringify(c.items),diff:a.ex.some((e,k)=>{const i=c.items[k];return e.sets.length<i.sets||(e.sets[0]&&(e.sets[0].w<i.w||e.sets[0].reps<i.reps))}),tg:a.ex.every((e,k)=>e.kind==='cardio'||e.target===c.items[k].reps)}});
 ok(r.light===35,'нет отметки облегчения');ok(r.plan===before,'план комплекса изменился');ok(r.diff,'тренировка не облегчилась');ok(r.tg,'цель упражнения изменилась');
 await ev(pg,()=>{S.active=null;save();window.healthReport=()=>({cards:[],tips:[],ready:{v:80,t:''}});startCx('c1')});await pg.waitForTimeout(200);ok(await pg.locator('#lgY:visible').count()===0,'при хорошей готовности спросил');ok(await ev(pg,()=>!!S.active&&!S.active.light),'тренировка не началась как в плане')});

await test('Восстановление мышц: прогноз в часах',async pg=>{
 const r=await ev(pg,()=>{S.hist=[{date:today(),ts:Date.now()-2*36e5,title:'т',dur:1800,ex:[{id:'squat',sets:[1,2,3,4,5].map(()=>({reps:12,w:40,rpe:9}))}]}];save();show('rec');renderRec();const b=document.querySelector('#recList [data-mu=quads] em');return{t:b&&b.textContent,eta:recEta().quads}});
 ok(r.eta>1&&r.eta<=121,'прогноз '+r.eta);ok(/^свежая (через|сегодня|завтра|послезавтра|в|во|не)/.test(r.t||''),'подпись: '+r.t)});

/* ===== 5.29: разбор кода 5.26 ===== */
const SRVR=async(pg,srv)=>pg.route('https://podhod.rufat2005.workers.dev/**',async rt=>{const rq=rt.request(),u=new URL(rq.url()),J=(o,st=200)=>rt.fulfill({status:st,contentType:'application/json',body:JSON.stringify(o)});
 if(srv.extra){const x=srv.extra(u,rq);if(x)return J(x.o,x.st||200)}
 if(u.pathname==='/api/state'&&rq.method()==='PUT'){const b=rq.postDataJSON();srv.puts.push(b);if(srv.fail){srv.fail--;return J({error:'server'},500)}if(!b.force&&(b.base||0)!==srv.updated)return J({error:'conflict',state:srv.state,updated:srv.updated},409);srv.state=b.state;srv.updated++;return J({updated:srv.updated})}
 if(u.pathname==='/api/state')return J({state:srv.state,updated:srv.updated});if(u.pathname==='/api/thumbs'&&rq.method()==='PUT'){srv.th=(srv.th||0)+1;if(srv.thHold){const h=srv.thHold;srv.thHold=null;await h()}return J({ok:true,keys:Object.keys(rq.postDataJSON().set||{})})}return J({ok:true})});
const idle=pg=>ev(pg,async()=>{for(let i=0;i<300&&syncBusy;i++)await new Promise(r=>setTimeout(r,100))});
await test('Синхронизация 5.29: после слияния и ошибки 500 признак «не отправлено» переживает перезапуск',async pg=>{
 const srv={state:{v:2,hist:[{id:'s1',ts:1,date:'2026-12-01',title:'С сервера',dur:600,ex:[]}],meas:[],cx:[]},updated:9,puts:[],fail:1};await SRVR(pg,srv);
 await ev(pg,()=>{S.sync={url:SERVER,token:'t'.repeat(20),base:3};S.hist.push({id:'l1',ts:2,date:'2026-12-02',title:'Моя',dur:900,ex:[]});save();clearTimeout(pushT)});
 await ev(pg,()=>pull());await idle(pg);
 const st=await ev(pg,()=>{const L=JSON.parse(localStorage.getItem(KEY));return{dirty:L.dirty,has:L.hist.some(h=>h.id==='l1'),srvh:L.hist.some(h=>h.id==='s1')}});
 ok(st.dirty&&st.has&&st.srvh,'на диске после 500: '+JSON.stringify(st));
 await pg.reload();await pg.waitForTimeout(500);await idle(pg);await ev(pg,async()=>{for(let i=0;i<40&&(syncBusy||S.dirty);i++)await new Promise(r=>setTimeout(r,100))});
 ok(srv.state.hist.some(h=>h.id==='l1'),'после перезапуска тренировка не ушла')});

await test('Слияние 5.29: профиль, комплексы и настройки с телефона не теряются, своя правка на двух телефонах даёт выбор',async pg=>{
 const r=await ev(pg,()=>{const srv={profile:{age:30,height:180},settings:{rest:90,hrDevice:'X'},cx:[{id:'k1',name:'А',items:[]}],week:{0:'k1'},hist:[],meas:[]};
  S.profile=Object.assign(S.profile,{age:30,height:180});S.cx=[{id:'k1',name:'А',items:[]}];S.settings.rest=90;rvTrack(S,'base');
  S.profile.age=42;S.cx[0].name='Б';S.settings.rest=60;S.settings.hrDevice='MY';save();
  const m=mergeAll(srv,forServer(),0,[]);
  const conf=[];const L=forServer();const m2=mergeAll({...srv,profile:{age:35,height:180},fmt:{'p:age':S.fmt['p:age']-10}},L,S.fmt['p:age']-1000,conf);
  return{age:m.profile.age,cx:m.cx[0].name,rest:m.settings.rest,dev:m.settings.hrDevice,conf:conf.filter(c=>c.t==='p').map(c=>[c.k,c.mine.v,c.cloud.v])}});
 ok(r.age===42&&r.cx==='Б'&&r.rest===60&&r.dev==='MY','правки телефона потерялись: '+JSON.stringify(r));ok(JSON.stringify(r.conf)==='[["age",42,35]]','нет выбора по возрасту: '+JSON.stringify(r.conf))});

await test('Слияние 5.29: удалённые самочувствие, избранное и продукт справочника не возвращаются, повторное добавление остаётся',async pg=>{
 const r=await ev(pg,()=>{S.life=S.life||{};S.life.mood=[{id:'md1',d:'2026-12-01',t:'10:00',m:4}];S.fav=['squat'];S.food=S.food||{days:{}};S.food.ref=[{id:'r1',n:'Плов',k:200}];rvTrack(S,'base');
  const old=JSON.parse(JSON.stringify(forServer()));old.notes={x:'другая правка'};
  S.life.mood=[];S.fav=[];S.food.ref=[];save();const m=mergeAll(old,forServer(),0,[]);
  S.fav=['squat'];save();const m2=mergeAll(old,forServer(),0,[]);
  return{mood:(m.life.mood||[]).length,fav:m.fav.length,ref:(m.food.ref||[]).length,fav2:m2.fav.join()}});
 ok(r.mood===0&&r.fav===0&&r.ref===0,'удалённое вернулось: '+JSON.stringify(r));ok(r.fav2==='squat','повторно добавленное избранное пропало')});

await test('Синхронизация 5.29: пустой аккаунт — первая запись условная, без force',async pg=>{
 const srv={state:null,updated:0,puts:[]};await SRVR(pg,srv);
 await ev(pg,async()=>{S.sync={url:SERVER,token:'t'.repeat(20),base:5};S.notes.squat='x';save();clearTimeout(pushT);await pull()});await idle(pg);
 ok(srv.puts.length&&srv.puts.every(p=>!p.force&&p.base===0),'первая запись: '+JSON.stringify(srv.puts.map(p=>[p.force,p.base])))});

await test('Пульс в фоне 5.29: если запись не легла на диск, ack не вызывается; два вызова подряд не забирают пакет дважды',async pg=>{
 const r=await ev(pg,async()=>{const now=Math.floor(Date.now()/1000);const st={running:true,connected:true};let file=[[now-600,61],[now-540,62]],acks=0,takes=0;
  window.Capacitor=window.Capacitor||{};Capacitor.Plugins=Capacitor.Plugins||{};
  Capacitor.Plugins.HrBg={start:async()=>{},stop:async()=>{},status:async()=>st,take:async()=>{takes++;await new Promise(r=>setTimeout(r,50));return{samples:file.slice(),upto:file.length,more:false}},ack:async o=>{acks++;file=file.slice(o.upto)}};
  S.settings.hrDevice='AA';S.settings.hrBg=true;hcState().own=[];
  const ls=Storage.prototype.setItem,put=DBS.put;Storage.prototype.setItem=function(){throw new Error('full')};DBS.put=()=>new Promise(r=>setTimeout(()=>r(false),100));
  await hbgSync();const a1=acks;Storage.prototype.setItem=ls;DBS.put=put;
  await Promise.all([hbgSync(),hbgSync()]);return{a1,acks,takes,file:file.length}});
 ok(r.a1===0,'ack до записи: '+JSON.stringify(r));ok(r.acks===1&&r.takes===2&&r.file===0,'параллельные вызовы: '+JSON.stringify(r))});

await test('Миниатюры 5.29: новое фото, добавленное во время отправки, остаётся в очереди',async pg=>{
 let release;const srv={state:null,updated:0,puts:[],thHold:()=>new Promise(r=>release=r)};await SRVR(pg,srv);
 await ev(pg,()=>{S.sync={url:SERVER,token:'t'.repeat(20),base:0};localStorage.setItem('podhod-thmig','1');const M={A:'data:image/jpeg;base64,AA'};localStorage.setItem('podhod-snapth',JSON.stringify(M));thQ(['A']);window._th=thSync()});
 await pg.waitForTimeout(300);await ev(pg,()=>{const M=thAll();M.B='data:image/jpeg;base64,BB';M.A='data:image/jpeg;base64,A2';localStorage.setItem('podhod-snapth',JSON.stringify(M));thQ(thQ().concat(['B','A']))});
 release();await ev(pg,()=>window._th);const q=await ev(pg,()=>thQ());
 ok(srv.th===2,'B не отправлен: запросов '+srv.th);ok(q.join()==='A','новая версия A должна остаться в очереди: '+q)});

await test('Слияние 5.29: перенос одной записи еды на разные дни на двух телефонах — выбор, после выбора одна запись',async pg=>{
 const r=await ev(pg,()=>{const it={id:'f',n:'Каша',kcal:300};const conf=[];
  const m=mergeAll({food:{days:{'2026-10-01':{items:[{...it,mt:2000}],water:0}}},hist:[],meas:[]},{food:{days:{'2026-10-02':{items:[{...it,mt:3000}],water:0}}},hist:[],meas:[]},1000,conf);
  S.food=m.food;const c=conf.find(x=>x.t==='f');if(c)confApply(c,c.cloud);const cnt=Object.entries(S.food.days).map(([d,x])=>[d,(x.items||[]).length]).filter(x=>x[1]);
  return{n:conf.length,d1:c&&c.cloud.d,d2:c&&c.mine.d,cnt}});
 ok(r.n===1&&r.d1==='2026-10-01'&&r.d2==='2026-10-02','конфликт переноса не найден: '+JSON.stringify(r));ok(JSON.stringify(r.cnt)==='[["2026-10-01",1]]','после выбора: '+JSON.stringify(r.cnt))});

await test('Фото прогресса 5.29: подпись говорит, где хранятся фото',async pg=>{
 await ev(pg,()=>{S.share.photos=false;show('me');try{meOpen('all')}catch(e){}if(typeof renderPhotos==='function')renderPhotos()});
 ok((await pg.innerText('#photoBox')).includes('только на телефоне'),'нет подписи «только на телефоне»');
 await ev(pg,()=>{S.share.photos=true;S.sync={url:SERVER,token:'t'.repeat(20),base:0};if(typeof renderPhotos==='function')renderPhotos();else render()});
 ok((await pg.innerText('#photoBox')).includes('в аккаунте'),'при включённой галочке подпись не изменилась')});

await test('Проверка техники 5.29: «Стоп» во время запуска камеры закрывает поток, анализ не стартует',async pg=>{
 await pg.addInitScript(()=>{window.__gum=[];navigator.mediaDevices.getUserMedia=()=>new Promise(r=>{const c=document.createElement('canvas');c.width=64;c.height=48;const s=c.captureStream(5);window.__gum.push({r,s})})});
 await pg.goto(BASE.replace('/app/index.html?demo=1','/index.html'));await pg.waitForTimeout(800);
 await pg.evaluate(()=>document.getElementById('bCam').click());await pg.waitForTimeout(200);await pg.evaluate(()=>document.getElementById('bStop').click());
 await pg.evaluate(()=>{const g=window.__gum[0];g.r(g.s)});await pg.waitForTimeout(500);
 const r=await pg.evaluate(()=>({tracks:window.__gum[0].s.getTracks().map(t=>t.readyState),st:document.getElementById('status').textContent}));
 ok(r.tracks.every(t=>t==='ended'),'поток не закрыт: '+r.tracks);ok(!/Камера работает/.test(r.st),'анализ запустился: '+r.st)});
/* ===== 5.28 ===== */
await test('Мало времени: тренировка сжимается под 20 мин, план не меняется',async pg=>{
 const r=await ev(pg,()=>{const c={id:'tb',name:'Длинная',items:[{ex:'squat',sets:5,reps:10,w:40,rest:120},{ex:'bench',sets:4,reps:10,w:30,rest:90},{ex:'row',sets:4,reps:10,w:20,rest:90},{ex:'curl',sets:3,reps:12,w:10,rest:60}]};S.cx.push(c);const before=JSON.stringify(c.items);
  const from=woxEst(c.items),r20=shortItems(c.items,20),r15=shortItems(c.items,15);return{from,est:r20.est,over:r20.over,first:r20.items[0].ex,n20:r20.items.length,e15:r15.est,o15:r15.over,same:JSON.stringify(c.items)===before,desc:woxDesc(c.items,r20.items)}});
 ok(r.from>30,'исходная оценка '+r.from);ok(r.est<=20&&!r.over,'не уложилось в 20: '+r.est);ok(r.first==='squat','главное упражнение потеряно');ok(r.same,'исходный комплекс изменился');ok(r.desc.length>0,'нет описания изменений');
 ok(r.o15?r.e15>15:r.e15<=15,'15 мин: '+r.e15+' over='+r.o15);
 await ev(pg,()=>{S.week[dow()]='tb';selDay=dow();S.active=null;renderHome()});ok(await pg.isVisible('#v-home [data-short="tb"]'),'нет кнопки «Мало времени?»');
 await pg.click('#v-home [data-short="tb"]');ok(await pg.isVisible('#shGo'),'нет окна выбора времени');await pg.click('#sheetIn [data-shm="20"]');await pg.click('#shGo');await pg.waitForTimeout(300);if(await pg.isVisible('#lgN'))await pg.click('#lgN');
 const a=await ev(pg,()=>({act:!!S.active,short:S.active&&S.active.short,n:S.active&&S.active.ex.length,cx:S.cx.find(x=>x.id==='tb').items.length,tgt:S.active&&S.active.ex[0].target}));
 ok(a.act&&a.short&&a.short.to<=20,'короткая тренировка не началась '+JSON.stringify(a));ok(a.cx===4,'комплекс изменился');ok(a.tgt===10,'цель упражнения изменилась')});

await test('Подсказка на следующий раз: из итогов в следующую тренировку того же упражнения',async pg=>{
 await ev(pg,()=>{S.hist=[{date:dAgo(2),ts:Date.now()-2*864e5,title:'т',dur:1800,ex:[{id:'squat',kind:'reps',sets:[{reps:10,w:40}]},{id:'bench',kind:'reps',sets:[{reps:10,w:30}]}]}];S.notes={squat:'постоянная'};save();histView(0)});
 ok(await pg.isVisible('#nxCard'),'нет блока «На следующий раз»');await pg.click('#nxCard [data-nxed="squat"]');await pg.fill('#nxCard [data-nxr="squat"] input','скамья на делении 3');await pg.click('#nxCard [data-nxok]');
 const st=await ev(pg,()=>({n:S.notes['next:squat'],p:S.notes.squat}));ok(st.n==='скамья на делении 3'&&st.p==='постоянная','сохранено неверно '+JSON.stringify(st));
 await ev(pg,()=>{closeSheet();startItems('т',[{ex:'bench',sets:2,reps:10,w:30,rest:60},{ex:'squat',sets:2,reps:10,w:40,rest:60}],null)});await pg.waitForTimeout(200);if(await pg.isVisible('#lgN'))await pg.click('#lgN');
 ok(!(await pg.isVisible('#woNext')),'подсказка приседа видна в жиме');await ev(pg,()=>{S.active.cur=1;renderWo()});ok((await pg.textContent('#woNext')).includes('скамья на делении 3'),'подсказки нет в приседе');
 await ev(pg,()=>location.reload());await pg.waitForTimeout(600);await ev(pg,()=>{window.T_NOASK=true;S.active&&(S.active.cur=1);typeof renderWo==='function'&&renderWo()});
 ok(await pg.waitForSelector('#woNext',{timeout:8000}).then(()=>true,()=>false),'после перезапуска подсказки нет');await pg.click('#woNext [data-nxdel]');ok(await ev(pg,()=>!('next:squat' in S.notes)&&S.notes.squat==='постоянная'),'подсказка не убралась или задета заметка')});

await test('Неделя в сводке: с понедельника и за 7 дней подписаны отдельно, остаток не меньше нуля',async pg=>{
 const r=await ev(pg,()=>{S.profile.freq=3;const res=[];for(const k of [0,1,2,3,4]){S.hist=[];for(let i=0;i<k;i++)S.hist.push({date:today(),ts:Date.now()-i*1000,title:'т'+i,dur:600,ex:[{id:'squat',kind:'reps',sets:[{reps:10,w:20}]}]});const h=sumWeekHtml();res.push(h)}return res});
 ok(r.every(h=>h.includes('с пн · ')&&h.includes('последние 7 дней')),'нет раздельных подписей');ok(!r.some(h=>/до цели -/.test(h)),'отрицательный остаток')});

await test('Итоги месяца и года: открываются из истории, пустой период и картинка',async pg=>{
 await ev(pg,()=>{const y=today().slice(0,4);S.hist=[{date:y+'-01-10',ts:Date.parse(y+'-01-10T10:00'),title:'а',dur:2400,ex:[{id:'squat',kind:'reps',sets:[{reps:10,w:40},{reps:10,w:40}]}]},{date:today(),ts:Date.now(),title:'б',dur:1800,ex:[{id:'squat',kind:'reps',sets:[{reps:10,w:45}]},{id:'bench',kind:'reps',sets:[{reps:8,w:30}]}]}];save();show('me');meOpen('hist');renderMe()});
 await pg.click('#rtOpen');ok(await pg.isVisible('#rtBody'),'итоги не открылись');const t=await pg.textContent('#rtBody');ok(t.includes('Регулярность')&&t.includes('40 → 45'),'нет регулярности или прогресса: '+t.slice(0,200));
 await pg.click('#sheetIn [data-rtk="py"]');ok((await pg.textContent('#rtBody')).includes('тренировок нет'),'пустой прошлый год');
 await pg.click('#sheetIn [data-rtk="y"]');await pg.click('#rtImg');ok(await ev(pg,()=>{const i=document.getElementById('rtPrev');return!!i&&i.src.startsWith('data:image/png')}),'нет картинки')});
/* ===== 5.27: находки внешних QA-отчётов, в обычном режиме вкладок ===== */
async function tabs(pg){await ev(pg,()=>{window.STG_ALL=false;window.T_NOASK=false;show('home')})}
await test('Сделанный комплекс: главное «Итоги», повтор только с подтверждением, отмена ничего не создаёт',async pg=>{await tabs(pg);
 await ev(pg,()=>{const c=S.cx.find(x=>x.id==='c1');S.week[dow()]='c1';S.active=null;S.hist.push({date:today(),ts:Date.now(),cx:'c1',title:c.name,dur:2700,ex:[]});save();selDay=dow();renderHome()});
 const t=await pg.innerText('#nextBox');ok(/Уже сделано/.test(t)&&/факт 45 мин/.test(t),'нет плана и факта: '+t.slice(0,200));
 ok(await pg.locator('#nextBox [data-hv]').count()===1,'нет кнопки итогов');const b=pg.locator('#nextBox [data-act=start]');ok((await b.innerText()).includes('Повторить')&&(await b.getAttribute('class')).includes('sec'),'повтор выглядит как главный старт');
 const n0=await ev(pg,()=>S.hist.length);await b.click();await pg.waitForSelector('#askN');await pg.click('#askN');await pg.waitForTimeout(150);
 ok(await ev(pg,n=>!S.active&&S.hist.length===n,n0),'отмена создала тренировку или изменила историю');
 await ev(pg,()=>{startCx('c1')});await pg.waitForSelector('#askY');await pg.click('#askY');await pg.waitForTimeout(200);ok(await ev(pg,()=>!!S.active&&S.active.cx==='c1'),'подтверждённый повтор не начался')});

await test('План другого дня: подписан датой, «Выполнить сегодня» пишет сегодняшним числом, план остаётся',async pg=>{await tabs(pg);
 const d=await ev(pg,()=>{const d=(dow()+3)%7;S.week[d]='c1';S.active=null;S.hist=S.hist.filter(h=>h.date!==weekDates()[d]);save();selDay=d;renderHome();return d});
 const t=await pg.innerText('#nextBox');ok(/Выполнить сегодня/.test(t)&&/сегодняшним числом/.test(t),'нет пояснения про дату: '+t.slice(0,300));ok(!/Начать тренировку/.test(t),'остался обычный старт');
 await pg.click('#nextBox [data-act=start]');await pg.waitForTimeout(300);if(await pg.locator('#lgN:visible').count())await pg.click('#lgN');await pg.waitForTimeout(150);
 ok(await ev(pg,d=>S.active&&S.active.date===today()&&S.week[d]==='c1',d),'тренировка не сегодняшним числом или план пропал')});

await test('Подсказки после тренировки: факт и восстановление, без «День начат» и «задаёт тон»',async pg=>{await tabs(pg);
 const r=await ev(pg,()=>{S.active=null;S.hist.push({date:today(),ts:Date.now(),cx:'c1',title:'Т',dur:2700,ex:[{id:'squat',sets:[{reps:12,w:20,done:true}]}]});save();const N=dayNow('hl'),H=dayNow('home');
  return{head:N.head,tip:H.all.find(x=>x.go==='rec'),tone:coachTips().some(t=>/задаёт тон/.test(t))}});
 ok(/Тренировка сделана/.test(r.head),'заголовок: '+r.head);ok(r.tip&&/Тренировка завершена · 45 мин/.test(r.tip.t),'нет факта с переходом к восстановлению');ok(!r.tone,'совет «первая задаёт тон» после тренировки');
 await ev(pg,()=>nowGo('rec'));ok(await pg.isVisible('#v-rec'),'кнопка не открыла восстановление')});

await test('Фильтр упражнений называет выбор: «Грудь ×», крестик снимает только его',async pg=>{await tabs(pg);
 await pg.click('nav [data-v=home]');await pg.click('#v-home .trTabs [data-v=lib]');await pg.click('#libBox [data-flt=eq]');await pg.click('#sheet [data-o=db]');await pg.click('#sheet [data-close]');
 await pg.click('#libBox [data-flt=m]');await pg.click('#sheet [data-o=chest]');await pg.click('#sheet [data-o=lats]');await pg.click('#sheet [data-close]');
 const t=await pg.innerText('#libBox [data-flt=m]');ok(/Грудь \+1/.test(t)&&!/Мышцы/.test(t),'подпись фильтра: '+t);
 await pg.click('#libBox [data-flt=m] [data-fx]');ok((await pg.innerText('#libBox [data-flt=m]')).trim()==='Мышцы','фильтр мышц не снят');ok(/Гантели/.test(await pg.innerText('#libBox [data-flt=eq]')),'снятие мышц сбросило оборудование')});

await test('Вода: 1,25 л везде одинаково, «Мало воды» не повторяется советом',async pg=>{await tabs(pg);
 /* считаем 💧 на готовой странице, в 16:00: «Мало воды» попадает в важное только после 15 часов */{const d=new Date();d.setHours(16,0,0,0);await pg.clock.setFixedTime(d)}
 const r=await ev(pg,()=>{const f=foodState();f.days[today()]={items:[],water:1000};S.settings.tipOff=[];save();SMT='day';ATT_ALL=true;show('sum');renderSum();const at=document.querySelector('#sumPage [data-blk=attn]').textContent,tp=document.querySelector('#sumPage [data-blk=tips]').textContent;
  return{l:litr(1250),l2:litr(1300),src:dayNow('hl').all.filter(x=>x.i==='💧').length,at:at.split('💧').length-1,tp:tp.split('💧').length-1,t:at}});
 ok(r.l==='1,25'&&r.l2==='1,3','литры: '+r.l+' / '+r.l2);ok(r.src===1&&r.at===1&&/Мало воды/.test(r.t),'нет «Мало воды» в важном: '+JSON.stringify(r));ok(r.tp===0,'вода и в важном, и в советах')});

/* мастер первого запуска: чистый профиль без демо */
async function onbClean(pg){await pg.goto(BASE.replace('?demo=1',''));await pg.evaluate(async()=>{localStorage.clear();await DBS.wipe()});await pg.reload();await pg.waitForTimeout(500);await pg.click('#obNext')}
async function onbProf(pg,goal,w){await pg.fill('[data-ob=name]','Тест');await pg.click('#obSex [data-v=m]');await pg.fill('[data-ob=age]','32');await pg.fill('[data-ob=height]','178');await pg.fill('[data-ob=weight]',w);await pg.click(`#obGoal [data-v=${goal}]`);await pg.click('#obNext')}
await test('Анкета: отклонённая цель не сохраняется и не считается достигнутой',async pg=>{await onbClean(pg);await onbProf(pg,'muscle','78');
 await pg.click('#obSkip');await pg.click('#obSkip');await pg.click('#obSkip');await pg.fill('[data-ob=goalW]','65');await pg.click('#obNext');
 ok(await pg.isVisible('[data-er=goalW]'),'нет ошибки у поля цели');ok(await ev(pg,()=>!S.settings.goalWeight),'отклонённая цель сохранилась');
 await pg.reload();await pg.waitForTimeout(500);ok(await ev(pg,()=>!S.settings.goalWeight&&!goalReached(78)),'после перезапуска цель засчитана')});
await test('Анкета: «Пропустить шаг» не сохраняет выбранное на шаге',async pg=>{await onbClean(pg);await onbProf(pg,'lose','90');
 await pg.click('#obEq [data-v=db]');await pg.click('#obSkip');await pg.click('#obMed [data-v=knee]');await pg.click('#obSkip');await pg.click('#obNext');
 await pg.reload();await pg.waitForTimeout(500);const r=await ev(pg,()=>({eq:S.profile.equip,lim:S.med.limits||[]}));ok(!r.eq.includes('db')&&!r.lim.includes('knee'),'пропущенное попало в профиль: '+JSON.stringify(r))});
await test('Анкета: неполный профиль ничего не пишет, все ошибки сразу у полей',async pg=>{await onbClean(pg);
 await pg.fill('[data-ob=age]','32');await pg.fill('[data-ob=height]','178');await pg.fill('[data-ob=weight]','78');await pg.click('#obNext');
 ok(await pg.locator('.oberr').count()===2&&await pg.isVisible('[data-er=sex]')&&await pg.isVisible('[data-er=goal]'),'ошибки не у полей пола и цели');
 ok(await pg.locator('label[for=ob-age]').count()===1,'подпись не связана с полем');await pg.click('#obBack');
 await pg.reload();await pg.waitForTimeout(500);ok(await ev(pg,()=>!S.profile.age&&!S.profile.height&&!S.meas.length),'неполная анкета записала данные')});

await test('Корзина 5.33: удалённая тренировка видна в корзине и возвращается, корзины сливаются',async pg=>{
 await ev(pg,()=>{S.hist=[{id:'k1',ts:Date.now()-864e5,date:dAgo(1),title:'Удалю',dur:1200,ex:[]}];S.trash=[];save();S.hist=[];save()});
 await pg.click('nav [data-v=me]');await ev(pg,()=>meOpen('all'));await pg.click('#trashBtn');ok(await pg.isVisible('#sheetIn [data-trr="h:k1"]'),'тренировки нет в корзине');ok((await pg.textContent('#sheetIn')).includes('Удалю'),'нет описания');
 await pg.click('#sheetIn [data-trr="h:k1"]');const r=await ev(pg,()=>({h:S.hist.map(h=>h.id),tomb:!!(S.tomb||{})['h:k1'],mt:(S.hist[0]||{}).mt,tr:S.trash.length}));
 ok(r.h.join()==='k1'&&!r.tomb&&r.mt>Date.now()-60000&&r.tr===0,'не вернулась '+JSON.stringify(r));
 const m=await ev(pg,()=>{const loc=clone(S);loc.trash=[{id:'h:z',at:Date.now(),v:{id:'z'}}];const srv=clone(S);srv.trash=[{id:'h:y',at:Date.now()-1000,v:{id:'y'}},{id:'h:old',at:Date.now()-40*864e5,v:{}}];return mergeAll(srv,loc,0).trash.map(x=>x.id).join()});
 ok(m==='h:z,h:y','корзина не сливается: '+m)});

await test('Копии в облаке и правки ИИ 5.33: список, возврат копии, отмена правки',async pg=>{
 const old={v:2,hist:[{id:'o1',ts:1,date:'2026-12-01',title:'Старая',dur:600,ex:[]}],meas:[],cx:[]};let undo=0;
 const srv={state:{v:2,hist:[],meas:[],cx:[]},updated:5,puts:[],extra:(u,rq)=>{
  if(u.pathname==='/api/versions')return{o:{versions:[{updated:5,src:'ai:log_workout',info:{hist:0}},{updated:3,src:'app',info:{hist:1,meas:0,food:0}}]}};
  if(u.pathname==='/api/versions/3')return{o:{state:old,updated:3}};
  if(u.pathname==='/api/ai-edits')return{o:{edits:[{id:7,ts:Date.now(),tool:'update_profile',count:1,undone:undo,lines:['профиль: возраст 30 → 41']}]}};
  if(u.pathname==='/api/ai-edits/7/undo'){undo=1;return{o:{ok:true,done:1,skipped:0}}}}};await SRVR(pg,srv);
 await ev(pg,()=>{S.sync={url:SERVER,token:'t'.repeat(20),base:5};S.hist=[{id:'n1',ts:2,date:'2026-12-02',title:'Новая',dur:600,ex:[]}];save();clearTimeout(pushT);renderCloud()});await pg.click('nav [data-v=me]');await ev(pg,()=>meOpen('all'));
 ok(await pg.isVisible('#aiEdBtn'),'нет кнопки «Правки ИИ»');await pg.click('#aiEdBtn');await pg.waitForTimeout(300);
 ok((await pg.textContent('#sheetIn')).includes('возраст 30 → 41'),'нет описания правки');await pg.click('#sheetIn [data-aiu="7"]');await pg.waitForTimeout(500);
 ok(await pg.isVisible('#sheetIn >> text=отменено'),'правка не отмечена отменённой');await ev(pg,()=>closeSheet());await idle(pg);
 await pg.click('#cvBtn');await pg.waitForTimeout(300);const t=await pg.textContent('#sheetIn');ok(t.includes('ИИ: записал тренировку')&&t.includes('Телефон'),'нет списка копий: '+t.slice(0,200));
 await pg.click('#sheetIn [data-cv="3"]');await pg.click('#sheetIn [data-rw=all]');await pg.click('#askY');await pg.waitForTimeout(500);await idle(pg);
 const r=await ev(pg,()=>({h:S.hist.map(h=>h.id).join(),tomb:!!S.tomb['h:n1'],mt:S.hist[0].mt>Date.now()-60000,tok:S.sync.token.length}));
 ok(r.h==='o1'&&r.tomb&&r.mt&&r.tok===20,'копия не вернулась '+JSON.stringify(r));const last=srv.puts[srv.puts.length-1];ok(last&&last.state.hist.length===1&&last.state.hist[0].id==='o1','на сервер не ушло')});

/* ===== 5.34: этап «Питание» ===== */
await test('Питание 5.34: рецепт из продуктов считает КБЖУ на 100 г и порцию',async pg=>{
 await ev(pg,()=>{foodState().ref=[{id:'a1',n:'Рис тест',k:340,p:7,f:1,c:74,g:70,kind:'p',ts:1},{id:'a2',n:'Курица тест',k:110,p:23,f:2,c:0,g:150,kind:'p',ts:1}];save();show('eat');fxRecipe(null)});
 await pg.fill('#rbN','Плов тест');await pg.fill('#rbQ','рис тест');await pg.click('#rbR [data-rba="Рис тест"]');await pg.fill('#rbQ','курица тест');await pg.click('#rbR [data-rba="Курица тест"]');
 await pg.fill('.rbG[data-i="0"]','300');await pg.fill('.rbG[data-i="1"]','500');await pg.fill('#rbOut','1600');await pg.fill('#rbPor','4');
 ok((await pg.innerText('#rbSum')).includes('98'),'ккал на 100 г: '+await pg.innerText('#rbSum'));await pg.click('#rbOk');
 const r=await ev(pg,()=>refGet('Плов тест'));ok(r&&r.k===98.1&&r.g===400&&r.rc.length===2&&r.kind==='d'&&r.out===1600,'позиция: '+JSON.stringify(r));
 ok(await pg.isVisible('#rcRc')&&(await pg.innerText('#rcRc')).includes('Курица тест'),'нет состава в карточке')});
await test('Питание 5.34: норма по динамике веса только предлагается и принимается кнопкой',async pg=>{
 const r=await ev(pg,()=>{S.profile.goal='lose';foodState().goals={};S.meas=S.meas.filter(m=>!m.weight);const f=foodState();for(let i=1;i<=21;i++){const d=fxD(today(),-i);f.days[d]={items:[{id:'x'+i,n:'Еда',kcal:2500,p:150,f:80,c:250}],water:0}}
  for(let i=0;i<4;i++)S.meas.push({date:fxD(today(),-21+i*7),weight:100-i*0.5});S.meas.sort((a,b)=>a.date<b.date?-1:1);save();const b=foodGoals().kcal,A=fadTick(true);return{b,A,after:foodGoals().kcal}});
 ok(r.A.calc.tdee>2950&&r.A.calc.tdee<3150,'расход: '+JSON.stringify(r.A.calc));ok(r.A.sug&&Math.abs(r.A.sug-r.b)<=150&&r.after===r.b,'предложение или норма сменилась сама: '+JSON.stringify(r));
 await ev(pg,()=>{show('eat');renderFood()});ok(await pg.isVisible('#fadTip'),'нет подсказки на «Сегодня»');await pg.click('#fadTip');ok(await pg.isVisible('#fadCard')&&await pg.isVisible('#fadOk'),'в целях нет предложения');
 await pg.click('#fadOk');const k=await ev(pg,()=>foodGoals().kcal);ok(k===r.A.sug,'не принялась: '+k)});
await test('Питание 5.34: «Что съесть» подбирает из справочника и открывает запись с количеством',async pg=>{
 await ev(pg,()=>{/* совет зависит от часа: утренний перекус меньше обеда */window.T_HM='13:00';foodState().ref=[{id:'b1',n:'Творог тест',k:120,p:18,f:5,c:3,g:200,kind:'p',ts:1}];foodState().star=[{id:'s1',t:'p',n:'Творог тест',k:120,p:18,f:5,c:3,g:200}];FD=today();FT='today';save();show('eat');renderFood()});
 ok(await pg.isVisible('#fxPick'),'нет блока');ok((await pg.innerText('#fxPick')).includes('Творог тест'),'избранное не предложено: '+await pg.innerText('#fxPick'));
 await pg.click('#fxPick [data-fxp]:has-text("Творог тест")');ok(+(await pg.inputValue('#recA'))===200&&(await pg.innerText('#sheetIn h2'))==='Записать','запись не открылась с количеством');
 await pg.click('#fxMore').catch(()=>{});});
await test('Питание 5.34: покупки — добавить, отметить, набрать по неделе с раскладкой рецепта',async pg=>{
 await ev(pg,()=>{const f=foodState();f.ref=[{id:'c1',n:'Суп тест',k:50,p:3,f:2,c:5,g:300,kind:'d',rc:[{n:'Картошка тест',g:500,k:80,p:2,f:0,c:17},{n:'Говядина тест',g:300,k:200,p:20,f:12,c:0}],out:1600,por:5,ts:1}];f.days[fxD(today(),-2)]={items:[{id:'i1',n:'Суп тест',kcal:400,g:800},{id:'i2',n:'Хлеб тест',kcal:250,g:100}],water:0};f.shop=[];save();show('eat');renderFood()});
 await pg.click('#fdShop');await pg.fill('#shQ','Молоко');await pg.fill('#shA','2 л');await pg.click('#shAdd');ok((await pg.innerText('#shL')).includes('Молоко'),'не добавилось');
 await pg.click('#shL [data-shd]');ok(await ev(pg,()=>fxShopLive()[0].done===1),'не отметилось');await pg.click('#shWeek');
 const L=await ev(pg,()=>fxShopLive().map(x=>x.n+':'+(x.g||x.q||'')).join('|'));ok(L.includes('Картошка тест:250')&&L.includes('Говядина тест:150')&&L.includes('Хлеб тест:100')&&!L.includes('Суп тест'),'неделя: '+L);
 await pg.click('#shClr');ok(await ev(pg,()=>!fxShopLive().some(x=>x.n==='Молоко')&&fxShopL().some(x=>x.n==='Молоко'&&x.del)),'купленное не убралось');
 const m=await ev(pg,()=>{const a={food:{shop:[{id:'1',n:'A',ts:5,done:1}]}},b={food:{shop:[{id:'1',n:'A',ts:3},{id:'2',n:'B',ts:1}]}};const r=merge(a,b);return r.food.shop.map(x=>x.n+(x.done?'+':'')).sort().join()});ok(m==='A+,B','слияние покупок: '+m)});
await test('Питание 5.34: штрихкод находит продукт в Open Food Facts, второй раз из своего справочника',async pg=>{
 let hits=0;await pg.route('https://world.openfoodfacts.org/**',r=>{hits++;const u=r.request().url();if(u.includes('/4601234567890'))r.fulfill({contentType:'application/json',body:JSON.stringify({status:1,product:{product_name_ru:'Йогурт клубничный',brands:'Тестмолоко',serving_quantity:125,nutriments:{'energy-kcal_100g':85,proteins_100g:3.2,fat_100g:2.5,carbohydrates_100g:12}}})});else r.fulfill({contentType:'application/json',body:JSON.stringify({status:0})})});
 await ev(pg,()=>{show('eat');foodEdit(-1)});await pg.click('#rcpBc');await pg.fill('#bcIn','4601234567890');await pg.click('#bcOk');await pg.waitForSelector('#recA');
 const r=await ev(pg,()=>refState().find(x=>x.bc==='4601234567890'));ok(r&&r.n==='Йогурт клубничный (Тестмолоко)'&&r.k===85&&r.g===125&&r.src==='off','позиция: '+JSON.stringify(r));ok(+(await pg.inputValue('#recA'))===125,'порция не из базы');
 await ev(pg,()=>{closeSheet();fxCode('4601234567890','rec')});await pg.waitForSelector('#recA');ok(hits===1,'второй раз снова в сеть: '+hits);
 await ev(pg,()=>{closeSheet();fxCode('2000000000001','rec')});await pg.waitForSelector('#reBc');await pg.fill('#reN','Батончик тест');await pg.fill('#reK','400');await pg.click('#reOk');await pg.waitForSelector('#recA');
 ok(await ev(pg,()=>(refGet('Батончик тест')||{}).bc==='2000000000001'),'код не сохранился у своей позиции')});

await test('По фото 6.24: плитка в «+» на любой вкладке, без ИИ подсказка, без камеры запрос доступа, фото доходит до дневника',async pg=>{
 await ev(pg,()=>{S.food={};S.sync={};FD=dAgo(3);show('home');qaOpen()});ok(await ev(pg,()=>!!document.querySelector('#sheet [data-qg=eat] [data-qa=snap]')),'нет плитки «По фото» в группе «Питание»');
 await pg.click('#sheet [data-qa=snap]');await pg.waitForSelector('#fsGo');ok((await pg.innerText('#sheetIn')).includes('Подключить свой ИИ'),'без ИИ нет подсказки');await pg.click('#fsGo');ok(await pg.isVisible('#v-me')&&!(await pg.isVisible('#sheet.on')),'«Подключить свой ИИ» не открыл раздел');
 await ev(pg,()=>{S.sync={url:'https://x.invalid',token:'t'};window.schedulePush=()=>{};window.api=async()=>({status:200,body:{updated:Date.now()}});show('sum');
  window.__ask=0;window.PM_FAKE={check:async()=>({cam:'prompt',mic:'granted',ntf:'granted',bt:'granted'}),ask:async()=>{window.__ask++;return{cam:window.__grant?'granted':'prompt',mic:'granted',ntf:'granted',bt:'granted'}}};return pmCheck()});
 await ev(pg,()=>qaAction('snap',true));await pg.waitForSelector('#fsCam');ok(await pg.isVisible('#fsNoCam')&&await pg.locator('#fsCam .pmb').count()===1,'нет пометки, что камера без доступа');
 await ev(pg,()=>{window.__clk=0;foodSnapIn(true).click=()=>{window.__clk++}});
 await pg.click('#fsCam');await pg.waitForTimeout(150);ok(await ev(pg,()=>window.__ask===1&&window.__clk===0),'без доступа камера не спросила разрешение');ok((await pg.innerText('#toast')).includes('Доступ не дан'),'отказ прошёл молча');
 await ev(pg,()=>{window.__grant=1});await pg.click('#fsCam');await pg.waitForTimeout(150);ok(await ev(pg,()=>window.__ask===2&&window.__clk===1),'после разрешения камера не открылась');ok(await pg.locator('#fsNoCam,#fsCam .pmb').count()===0,'пометка осталась после разрешения');
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFElEQVR4nGP8z8Dwn4GBgYGJAQoAHxcCAk+Uzr4AAAAASUVORK5CYII=','base64');
 await ev(pg,()=>{foodSnapIn(false)});await pg.setInputFiles('#fsInGal',{name:'eda.png',mimeType:'image/png',buffer:png});await pg.waitForSelector('#fsCopy');
 const r=await ev(pg,()=>foodState().snaps.map(x=>x.st+':'+x.d+':'+(x.data||'').slice(0,15)));ok(r.length===1&&r[0]==='wait:'+await ev(pg,()=>today())+':data:image/jpeg','фото не легло на сегодня: '+r);
 await ev(pg,()=>{closeSheet();sectSet('eat',false);qaOpen()});ok(!(await pg.isVisible('#sheetIn [data-qa=snap]')),'плитка осталась при выключенном питании')});

await test('Удобство 5.35: кнопка «+», вода одним нажатием, вес и самочувствие в два, недавняя еда',async pg=>{const tap=async q=>{await pg.waitForSelector(q,{timeout:8000}).catch(()=>{throw new Error('нет элемента '+q)});await pg.$eval(q,e=>e.click())};
 await ev(pg,()=>{show('sum');const f=foodState();refState().push({id:'ov1',n:'Овсянка тест',k:120,p:4,g:100});f.days[dAgo(1)]={items:[{id:'a1',t:'08:00',n:'Овсянка тест',kcal:300,p:10,u:'g',a:250,g:250}],water:0};save()});
 ok(await pg.isVisible('#qaFab'),'нет кнопки «+»');{const top=await ev(pg,()=>{const r=$('qaFab').getBoundingClientRect(),e=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return e&&(e.closest('#qaFab')?'':e.outerHTML.slice(0,120))});ok(!top,'кнопку «+» закрывает: '+top)}await tap('#qaFab');ok(await pg.isVisible('#sheet [data-qa=water]'),'окно не открылось');
 ok(await pg.locator('#sheet .qarc,#sheet #qaWl').count()===0,'в окне «+» остались «Недавнее» или полоска воды');
 {const g=await ev(pg,()=>[...document.querySelectorAll('#sheet [data-qg]')].map(x=>x.dataset.qg+':'+[...x.querySelectorAll('[data-qa]')].map(b=>b.dataset.qa).join('.')).join(' '));ok(g.startsWith('tr:wo.cx.log.cardio.act eat:food.water.scan.snap hl:weight.meas.mood.habit'),'плитки не по группам: '+g)}
 await tap('[data-qa=water]');await tap('[data-qa=water]');ok(await ev(pg,()=>qaWaterNow())===500,'вода не 500');ok(await pg.isVisible('#sheet [data-qa=water]'),'окно закрылось после воды');
 await tap('#tsAct');ok(await ev(pg,()=>qaWaterNow())===250,'отмена воды не сработала');
 await tap('[data-qa=mood]');await tap('#sheet [data-mood=happy]');ok(await ev(pg,()=>lifeState().mood.some(x=>x.m==='happy'&&x.d===today())),'самочувствие не записалось');
 await ev(pg,()=>{S.meas=[{date:dAgo(3),weight:90}];save();qaAction('weight')});ok(+(await pg.inputValue('#qwV'))===90,'прошлый вес не подставлен');
 await tap('[data-qw="-0.1"]');await tap('[data-qw="-1"]');await tap('#qwOk');ok(await ev(pg,()=>(S.meas.find(m=>m.date===today())||{}).weight)===88.9,'вес не 88,9');});
await test('Удобство 5.35: сравнение двух периодов',async pg=>{
 const r=await ev(pg,()=>{S.hist=[{date:dAgo(2),title:'A',dur:1800,ex:[]},{date:dAgo(3),title:'B',dur:1200,ex:[]},{date:dAgo(9),title:'C',dur:600,ex:[]}];S.meas=[{date:dAgo(10),weight:82},{date:dAgo(1),weight:81}];
  const f=foodState();f.days[dAgo(1)]={items:[{id:'x',t:'09:00',n:'Еда',kcal:2000,p:120}],water:0};f.days[dAgo(8)]={items:[{id:'y',t:'09:00',n:'Еда',kcal:2400,p:80}],water:0};save();openCmp('w');
  const L=cmpCalc().L;const g=k=>L.find(x=>x.k===k)||{};return{wo:[g('wo').a,g('wo').b],wmin:[g('wmin').a,g('wmin').b],eat:[g('eat').a,g('eat').b],w:[g('weight').a,g('weight').b],p:[g('prot').a,g('prot').b]}});
 ok(r.wo.join()==='2,1'&&r.wmin.join()==='50,10','тренировки: '+JSON.stringify(r));ok(r.eat.join()==='2000,2400'&&r.p.join()==='120,80','еда: '+JSON.stringify(r));ok(r.w.join()==='81,82','вес: '+JSON.stringify(r));
 ok(await pg.isVisible('#cmp .pqg'),'плитки не видны');ok((await pg.innerText('#cmp')).includes('−1 кг'),'разница веса не в кг');
 await pg.click('#cmp [data-cp=c]');await pg.fill('#cmp [data-cr=a0]',await ev(pg,()=>dAgo(5)));ok(await ev(pg,()=>CMP.a[0]===dAgo(5)),'свои даты не применились');
 await pg.click('#cmpBack');await ev(pg,()=>openTrends());ok(await pg.isVisible('#cmpGo'),'нет входа из сводки о здоровье')});
await test('Удобство 5.35: виджет получает цифры дня, вода и действия с виджета доходят до приложения',async pg=>{
 const r=await ev(pg,async()=>{const sent=[];let pend=[{d:dAgo(1),ml:250},{d:today(),ml:500},{d:'bad',ml:99999}];window.nfwPlug=()=>({set:async x=>{sent.push(x)},take:async()=>{const p=pend;pend=[];return{pend:p,action:'weight'}}});
  await new Promise(z=>setTimeout(z,1500));await nfwTake();await new Promise(z=>setTimeout(z,1300));return{today:foodSum(today()).water,y:foodSum(dAgo(1)).water,sent:sent.pop(),sheet:!!document.getElementById('qwV')}});
 ok(r.today===500&&r.y===250,'вода с виджета: '+JSON.stringify(r));ok(r.sheet,'действие «Вес» не открылось');ok(r.sent&&r.sent.date&&r.sent.water===500&&'steps' in r.sent&&r.sent.step===250,'данные виджета: '+JSON.stringify(r.sent))});

/* 5.36 «Аналитика»: 9 недель данных. Жим лёжа стоит 4 недели на одном весе, присед растёт; сон 5,5 ч перед частью тренировок, тогда и сила ниже */
const anSeed=pg=>ev(pg,()=>{S.hist=[];S.meas=[];S.food={days:{},goals:{},fav:[]};const h=hcState();h.sleep=[];h.steps=[];h.arc=null;lifeState().mood=[];S.profile.goal='lose';S.profile.freq=3;
 let k=0;for(let i=63;i>=1;i--){const d=dAgo(i),wd=dow(d),tr=wd===0||wd===2||wd===4;const short=tr&&(k%3===2);
  const pt=[0,2,4].includes(dow(dShift(d,-1)));h.sleep.push({d,min:short?330:pt?470:tr?450:400});h.steps.push({d,v:tr?9000:4000});
  foodDay(d).items.push({id:'f'+i,t:'13:00',n:'Еда',kcal:wd>=5?2900:short?2500:2100,p:tr?150:110,f:60,c:200});
  lifeState().mood.push({id:'m'+i,ts:0,d,t:'20:00',m:tr?'happy':'ok'});
  if(tr){k++;const sq=40+k*1.25*(short?.9:1),bw=k<14?30+k:44;
   S.hist.push({date:d,ts:Date.parse(d+'T18:00'),title:'Сила',dur:2400,ex:[{id:'bbsquat',kind:'reps',target:10,sets:[{w:Math.round(sq*2)/2,reps:10}]},{id:'bbbench',kind:'reps',target:10,sets:[{w:bw*(short&&k<14?.9:1),reps:10},{w:bw*(short&&k<14?.9:1),reps:10}]}]})}
  if(i%7===0)S.meas.push({date:d,weight:95})}
 S.meas.push({date:dAgo(1),weight:94.9});hcArc();save()});
await test('Аналитика 5.36: связи сна, еды и тренировок',async pg=>{await anSeed(pg);
 const r=await ev(pg,()=>{const L=anLinks();const g=k=>L.find(x=>x.k===k)||{};return{slwo:[g('slwo').ok,g('slwo').d],sleat:[g('sleat').ok,g('sleat').d],wosl:[g('wosl').ok,g('wosl').d],womd:[g('womd').ok,g('womd').d],stsl:g('stsl').ok,txt:g('slwo').txt}});
 ok(r.slwo[0]&&r.slwo[1]>=2,'сон → сила: '+JSON.stringify(r));ok(r.sleat[0]&&r.sleat[1]>=100,'сон → еда: '+JSON.stringify(r));ok(r.wosl[0]&&r.wosl[1]>=15,'тренировка → сон: '+JSON.stringify(r));ok(r.womd[0]&&r.womd[1]>0.3,'настроение: '+JSON.stringify(r));
 await ev(pg,()=>openAna('links'));ok((await pg.innerText('#ana')).includes('После сна 7+ ч ты сильнее'),'текст связи не виден')});
await test('Аналитика 5.36: застой в силе и в весе с причинами',async pg=>{await anSeed(pg);
 const r=await ev(pg,()=>{const L=anStalls();const b=L.find(s=>s.id==='bbbench'),q=L.find(s=>s.id==='bbsquat');const W=anWeight();return{b:b&&b.st,bw:b&&b.why.map(w=>w[1]),q:q&&q.st,w:W&&W.st,ww:W&&W.why.map(w=>w[1])}});
 ok(r.b==='stall','жим не в застое: '+JSON.stringify(r));ok(r.bw.includes('Одно и то же'),'нет причины «одно и то же»: '+JSON.stringify(r));ok(r.q!=='stall'&&r.q!=='down','присед в застое: '+JSON.stringify(r));
 ok(r.w==='stall'&&r.ww.includes('Выходные'),'вес: '+JSON.stringify(r));
 await ev(pg,()=>openAna('stall'));const t=await pg.innerText('#ana');ok(t.includes('Возможные причины')&&t.includes('Вес стоит'),'экран застоя: '+t.slice(0,300))});
await test('Аналитика 5.36: недельный отчёт и блок на «Сводке»',async pg=>{await anSeed(pg);
 const r=await ev(pg,()=>{const R=anWeek(dShift(weekStart(today()),-7));return{n:R.A.n,prs:R.prs.length,good:R.good,bad:R.bad,sl:R.sl.n}});
 ok(r.n===3&&r.sl===7,'неделя: '+JSON.stringify(r));ok(r.good.some(x=>x.startsWith('Цель по тренировкам')),'нет «цель выполнена»: '+JSON.stringify(r));
 await pg.click('nav [data-v=sum]');await pg.waitForSelector('#anSum');ok((await pg.locator('#anSum [data-ana]').count())>=3,'нет плиток анализа');
 await pg.click('#anSum [data-ana=stall]');ok(await pg.isVisible('#ana'),'анализ не открылся');await pg.click('#ana [data-ant=week]');await pg.click('#ana [data-anw="-1"]');
 ok((await pg.locator('#ana .pqt').count())>=6,'мало плиток недели');await pg.click('#anBack');ok(!(await pg.isVisible('#ana')),'не закрылся')});

/* 5.37 «Цель»: вес 98 → 96 за 6 недель, цель 85; программа из двух своих комплексов, начата 7 недель назад */
const glSeed=pg=>ev(pg,()=>{S.profile.goal='lose';S.settings.goalWeight=85;delete S.settings.wplan;delete S.settings.rot;S.meas=[];for(let i=42;i>=0;i-=3)S.meas.push({date:dAgo(i),weight:+(98-(42-i)/21).toFixed(1)});
 S.cx=[{id:'cA',name:'День А',items:[{ex:'bbsquat',sets:4,reps:10,w:40,rest:90},{ex:'bbbench',sets:4,reps:10,w:30,rest:90}]},{id:'cB',name:'День Б',items:[{ex:'deadlift',sets:3,reps:10,w:40,rest:90}]}];
 S.week={0:'cA',1:null,2:'cB',3:null,4:'cA',5:null,6:null};S.planFrom=dAgo(49);S.hist=[];save()});
await test('Цель 5.37: прогноз по темпу, план и вехи, калории под темп',async pg=>{await glSeed(pg);
 const r=await ev(pg,()=>{const R=glCalc();return{wk:R.T&&R.T.wk,eta:R.eta,toward:R.toward,td:today()}});ok(r.toward&&r.wk<-.25&&r.wk>-.4&&r.eta>r.td,'прогноз: '+JSON.stringify(r));
 await ev(pg,()=>openGoal());ok((await pg.innerText('#gol')).includes('Прогноз'),'нет плиток');await pg.click('#gol [data-glp=mid]');
 const p=await ev(pg,()=>({P:S.settings.wplan,R:(R=>({weeks:R.weeks,M:R.M.length,end:R.planEnd}))(glCalc())}));ok(p.P&&p.P.pace==='mid'&&Math.abs(p.P.rate-.72)<.03&&p.R.M===p.R.weeks&&p.R.weeks>=15,'план: '+JSON.stringify(p));
 const t=await pg.innerText('#gol');ok(t.includes('Вехи по неделям')&&t.includes('Калории под этот темп'),'нет вех или калорий: '+t.slice(0,400));
 const k=await pg.getAttribute('#gol [data-gl=kcal]','data-k');if(k){await pg.click('#gol [data-gl=kcal]');ok(await ev(pg,k=>foodState().goals.kcal===+k,k),'норма не поставилась')}
 /* через неделю: веха с весом */
 await ev(pg,()=>{S.settings.wplan.from=dAgo(8);S.meas=S.meas.filter(m=>m.date<dAgo(5));S.meas.push({date:dAgo(1),weight:+(S.settings.wplan.w0-.9).toFixed(1)});save();renderGoal()});ok(await ev(pg,()=>glCalc().M[0].ok===true),'первая веха не засчитана');await pg.click('#glBack');
 await pg.click('nav [data-v=sum]');ok(await pg.isVisible('#anSum [data-glgo]'),'нет строки цели на «Сводке»')});
await test('Цель 5.37: смена программы через 6 недель только по кнопке, старое в корзину',async pg=>{await glSeed(pg);
 const st=await ev(pg,()=>rotState());ok(st.due&&st.wk===7,'не предлагает: '+JSON.stringify(st));
 await pg.click('nav [data-v=home]');await pg.click('#v-home .trTabs [data-v=home]').catch(()=>{});ok(await pg.isVisible('#rotCard'),'нет карточки на «Тренировках»');
 ok(await ev(pg,()=>S.week[0]==='cA'),'поменялось без кнопки');
 await pg.click('#rotCard [data-rot=see]');await pg.waitForSelector('#rotOk');const before=await ev(pg,()=>ROT.L[0].rows[0].cur.ex);await pg.click('#sheetIn [data-rsw="0:0"]');const after=await ev(pg,()=>ROT.L[0].rows[0].cur.ex);ok(before!==after,'⇄ не сменил');
 await pg.click('#sheetIn [data-rkp="0:1"]');ok(await ev(pg,()=>ROT.L[0].rows[1].keep),'↺ не оставил');
 await pg.click('#rotOk');await pg.waitForTimeout(300);
 const r=await ev(pg,()=>{const a=S.cx.find(c=>c.id===S.week[0]);const b=S.cx.find(c=>c.id===S.week[2]);return{rB:b&&b.items[0].reps,same:S.week[0]===S.week[4],newA:a&&a.id!=='cA',ex:a&&a.items.map(i=>i.ex),sets:a&&a.items[0].sets,old:S.cx.some(c=>c.id==='cA'),trash:(S.trash||[]).some(q=>q.id==='c:cA'),rot:S.settings.rot,due:rotState().due}});
 ok(r.same&&r.newA&&r.ex[0]!=='bbsquat'&&r.ex[1]==='bbbench'&&r.sets===4&&r.rB===6,'новая программа: '+JSON.stringify(r));ok(!r.old&&r.trash,'старое не в корзине: '+JSON.stringify(r));ok(r.rot.n===1&&!r.due,'счётчик: '+JSON.stringify(r));
 ok(!(await pg.isVisible('#rotCard')),'карточка осталась')});

/* ===== разбор 5.37 (два отчёта о коде) ===== */
await test('Разбор 5.37, NF01: при ошибке облака «потянуть вниз» не пишет «Обновлено: облако»',async pg=>{
 const r=await ev(pg,async()=>{S.sync={...S.sync,url:'https://example.invalid',token:'t'};const f0=window.fetch;window.fetch=async()=>new Response('{"error":"x"}',{status:503,headers:{'Content-Type':'application/json'}});
  await refreshAll();const t=document.getElementById('toast').textContent;window.fetch=f0;return{t,msg:syncMsg}});
 ok(!/Обновлено: облако/.test(r.t)&&/Не обновилось: облако/.test(r.t),'тост: '+JSON.stringify(r))});
await test('Разбор 5.37, NF02: справочник на скрытой вкладке «Питание» не перехватывает «Назад»',async pg=>{
 const r=await ev(pg,()=>{FT='ref';show('eat');renderFood();const emb=document.getElementById('fref').classList.contains('emb');show('me');const b=backKey();return{emb,b,ft:FT,view,blk:!!document.querySelector('.full.on:not(.emb)')}});
 ok(r.emb&&r.b&&r.ft==='ref'&&!r.blk,'возврат: '+JSON.stringify(r))});
await test('Разбор 5.37, NF03: свайп закрывает карточку упражнения над тренировкой, но не саму тренировку',async pg=>{
 await ev(pg,()=>startCx('c1'));const r=await ev(pg,()=>{const id=S.active.ex[0].id;openEx(id);const a=document.getElementById('exd').classList.contains('on');const s1=swipe(-1);const b=document.getElementById('exd').classList.contains('on');const s2=swipe(-1);return{a,s1,b,s2,wo:document.getElementById('wo').classList.contains('on')}});
 ok(r.a&&r.s1&&!r.b&&!r.s2&&r.wo,'свайпы: '+JSON.stringify(r))});
await test('Разбор 5.37, NF04: системная «Назад» из раздела настроек ведёт к списку настроек',async pg=>{
 const r=await ev(pg,async()=>{window.STG_ALL=false;openSettings();const d=[...document.querySelectorAll('#stg .wrap>details.fold')].find(x=>(x.querySelector('summary b')||{}).textContent==='Тренировка');d.open=true;await new Promise(r=>setTimeout(r,80));
  const one=document.querySelector('#stg .wrap').classList.contains('one');backKey();await new Promise(r=>setTimeout(r,50));const still=document.getElementById('stg').classList.contains('on'),one2=document.querySelector('#stg .wrap').classList.contains('one');
  backKey();const closed=!document.getElementById('stg').classList.contains('on');openSettings();await new Promise(r=>setTimeout(r,50));return{one,still,one2,closed,reopen:document.querySelector('#stg .wrap').classList.contains('one')}});
 ok(r.one&&r.still&&!r.one2&&r.closed&&!r.reopen,'настройки: '+JSON.stringify(r))});
await test('Разбор 5.37, NF05: снятая звезда при фильтре «★» сразу убирает упражнение',async pg=>{
 await ev(pg,()=>{S.fav=['squat','bench'];LF.fav=true;LF.q='';show('lib');renderLib()});
 await pg.click('#libBox .libl [data-fav="squat"]');const r=await ev(pg,()=>({fav:S.fav,rows:[...document.querySelectorAll('#libBox .libl .exr')].map(e=>e.dataset.ex)}));
 ok(!r.fav.includes('squat')&&!r.rows.includes('squat')&&r.rows.includes('bench'),'избранное: '+JSON.stringify(r))});
await test('Разбор 5.37, Б2: часы тренировки после перерыва не прыгают при перерисовке',async pg=>{
 const r=await ev(pg,async()=>{await startCx('c1');S.active.start=Date.now()-60*60000;S.active.idle=40*60000;S.active.last=Date.now();renderWo();const a=$('woClock').textContent;await new Promise(r=>setTimeout(r,1150));return{a,b:$('woClock').textContent}});
 ok(r.a.startsWith('20:0')&&r.b.startsWith('20:0'),'часы: '+JSON.stringify(r))});
await test('Разбор 5.37: save() пишет на диск пачкой, а перезагрузка ничего не теряет',async pg=>{
 const r=await ev(pg,()=>{S.profile.name='Пачка';save();const now=JSON.parse(localStorage.getItem('podhod-v2')||'{}');const before=(now.profile||{}).name;saveFlush();const after=(JSON.parse(localStorage.getItem('podhod-v2')||'{}').profile||{}).name;S.profile.name='После';save();return{before,after}});
 ok(r.after==='Пачка','после записи: '+JSON.stringify(r));await pg.reload();await pg.waitForTimeout(400);ok(await ev(pg,()=>S.profile.name)==='После','перезагрузка потеряла правку')});
await test('Разбор 5.37: color-mix заменяется преобладающим цветом в старых WebView',async pg=>{
 /* eval до первого await: после него политика страницы (app/build/csp.mjs) его уже не пускает */const f=await ev(pg,t=>{const CS=CSS.supports;CSS.supports=()=>false;(0,eval)(t);CSS.supports=CS;return[cmixFix('background:color-mix(in srgb,var(--c) 13%,var(--card))'),cmixFix('color-mix(in srgb,var(--c) 75%,var(--tx))')]},fs.readFileSync(path.join(ROOT,'app/cmix.js'),'utf8'));
 ok(f[0]==='background:var(--card)'&&f[1]==='var(--c)','замена: '+JSON.stringify(f))});
await test('Ключ 5.41: фото прогресса возвращаются из облака после переустановки, удалённые не возвращаются',async pg=>{
 const r=await ev(pg,async()=>{const px='data:image/jpeg;base64,/9j/4AAQ';
  const st=Object.assign({},forServer(),{photos:[{id:'pa',date:'2026-12-01',pose:'front',data:px},{id:'pb',date:'2026-12-10',pose:'side',data:px}]});
  adopt(st,Date.now());await new Promise(ok=>setTimeout(ok,400));const n1=PH.list.length;
  await phTx('readwrite',s=>s.delete('pa'));phGone('pa');await phLoad();
  adopt(Object.assign({},st),Date.now()+1);await new Promise(ok=>setTimeout(ok,400));
  return{n1,ids:PH.list.map(p=>p.id),inS:(S.photos||[]).map(p=>p.id)}});
 ok(r.n1===2,'не вернулись из облака: '+JSON.stringify(r));ok(r.ids.join()==='pb','удалённое вернулось: '+JSON.stringify(r))});
await test('5.43: «потянуть вниз» и обратно вверх не оставляет кружок обновления висеть',async pg=>{
 const r=await ev(pg,async()=>{const t=(type,y)=>{const o={identifier:1,target:document.body,clientX:100,clientY:y};const T=new Touch(o);
   document.dispatchEvent(new TouchEvent(type,{touches:type==='touchend'?[]:[T],changedTouches:[T],bubbles:true}))};
  window.scrollTo(0,0);t('touchstart',100);t('touchmove',200);const pulled=$('ptr').style.transform;t('touchmove',60);t('touchend',60);
  return{pulled,after:$('ptr').style.transform}});
 ok(/translateY\(-?\d/.test(r.pulled)&&!r.pulled.includes('-80px'),'не оттянулся: '+JSON.stringify(r));ok(r.after.includes('-80px'),'кружок остался: '+JSON.stringify(r))});
/* отчёт Астры по 5.44: облако обновилось, пока открыта форма. Сервер в памяти, с проверкой base как у настоящего */
const FAKE_SRV=`window.fakeSrv=(edit)=>{save();saveFlush();S.sync={url:'http://x',token:'d',base:1};S.dirty=false;const r=clone(forServer());edit(r);window.SRV={s:r,u:2};
 api=async(u,o)=>{if(o&&o.method==='PUT'){const b=JSON.parse(o.body);if(b.base!==SRV.u)return{status:409,body:{state:clone(SRV.s),updated:SRV.u}};SRV={s:b.state,u:SRV.u+1};return{status:200,body:{updated:SRV.u}}}return{status:200,body:{state:clone(SRV.s),updated:SRV.u}}}}`;
await test('Номер версии один и тот же в «Ещё» и в «О приложении»',async pg=>{
 const r=await ev(pg,()=>{show('me');const a=$('v-me').textContent.match(/NookFit [\d.]+/g)||[];return{v:APP_VER,a}});
 ok(/^\d+\.\d+$/.test(r.v)&&r.a.length&&r.a.every(x=>x==='NookFit '+r.v),JSON.stringify(r));
 ok(!/NookFit \d+\.\d+<\/div>/.test(fs.readFileSync(path.join(ROOT,'app/app.js'),'utf8')),'номер вписан в разметку мимо APP_VER')});
await test('Отчёт 5.44, R1: облако при открытой тренировке не сдвигает правку на соседнюю запись',async pg=>{
 for(const a of ['save','del']){await ev(pg,async([F,a])=>{(0,eval)(F);S.hist=['A','B','C'].map((t,i)=>({id:a+t,title:t,date:dShift(today(),i-3),dur:600,ex:[{id:'curl',target:8,sets:[{w:8,reps:10}]}]}));
   fakeSrv(r=>{r.hist=[{id:a+'0',title:'0',date:dShift(today(),-9),dur:600,ex:[{id:'curl',target:8,sets:[{w:8,reps:10}]}]},...r.hist]});editHist(1);await pull()},[FAKE_SRV,a]);
  if(a==='save'){await pg.fill('#heDur','15');await pg.click('#heOk')}else{await pg.click('#heDel');await pg.click('#askY')}
  await pg.waitForTimeout(1000);const r=await ev(pg,()=>[S.hist,SRV.s.hist].map(L=>L.map(h=>h.title+h.dur).join()));
  const want=a==='save'?'0600,A600,B900,C600':'0600,A600,C600';ok(r[0]===want&&r[1]===want,a+': '+JSON.stringify(r))}});
await test('Отчёт 5.44, R2: еда, вода и комплекс не теряются, если облако пришло при открытой форме',async pg=>{
 for(const a of ['save','del','move','new','water','cx']){await ev(pg,async([F,a])=>{(0,eval)(F);FD=today();foodDay(dShift(FD,-1)).items=[];FT='today';show('eat');const D=foodDay(FD);D.items=[{id:'qa'+a,t:'00:00',/* раньше любой новой записи: с 08:45 тест падал утром, порядок записей по времени */n:'Гречка варёная',kcal:111,p:10,g:100}];D.wl=[{id:'w'+a,t:'10:00',ml:200}];D.w0=0;S.cx=[{id:'c'+a,name:'К1',user:true,items:[newItem('curl')]}];
   fakeSrv(r=>{r.coachNote={ts:1,text:'облако'}});a==='new'?foodEdit(-1,{n:'Гречка варёная'}):a==='water'?wlEdit('w'+a):a==='cx'?editCx('c'+a):foodEdit(0);await pull()},[FAKE_SRV,a]);
  if(a==='del'){await pg.click('#feDel');await pg.click('#askY')}else if(a==='water'){await pg.fill('#wlA','500');await pg.click('#wlOk')}else if(a==='cx'){await pg.fill('#cxeName','К2');await pg.click('#cxeBack')}
  else{if(a==='move')await pg.fill('#feD',await ev(pg,()=>dShift(today(),-1)));await pg.fill('#recA','200');await pg.click('#feOk')}
  await pg.waitForTimeout(1000);const r=await ev(pg,()=>[S,SRV.s].map(q=>{const f=d=>((q.food.days[d]||{}).items||[]).map(x=>x.kcal).join('+');return[f(today()),f(dShift(today(),-1)),q.food.days[today()].wl.map(w=>w.ml).join(),q.cx.map(c=>c.name).join(),q.coachNote&&q.coachNote.text].join('|')}));
  const want=/* 6.27: правка веса считает от значений записи (111 на 100 г), а не от справочника */{save:'222||200|К1|облако',del:'||200|К1|облако',move:'|222|200|К1|облако',new:'111+220||200|К1|облако',water:'111||500|К1|облако',cx:'111||200|К2|облако'}[a];ok(r[0]===want&&r[1]===want,a+': '+JSON.stringify(r))}});
await test('Отчёт 5.44, R3, R4, R6: «Отмена» откатывает подходы, секунды не округляются, отказ от удаления хранит ввод',async pg=>{
 const r=await ev(pg,async()=>{const o={};S.hist=[{date:today(),title:'Q',dur:175,ex:[{id:'curl',target:10,sets:[{w:8,reps:11},{w:8,reps:10}]}]}];
  editHist(0);document.querySelector('[data-hs="0.0.reps"]').value=27;document.querySelector('[data-ha="0"]').click();document.querySelector('#sheetIn [data-close]').click();o.cancel=S.hist[0].ex[0].sets.map(s=>s.reps).join();
  editHist(0);$('heOk').click();o.dur=S.hist[0].dur;o.w=[];
  for(const f of [()=>$('askN').click(),()=>backKey(),()=>swipe(-1)]){editHist(0);$('heDur').value=12;$('heDel').click();f();await new Promise(r=>setTimeout(r,20));o.w.push($('sheet').classList.contains('on')&&$('heDur')&&$('heDur').value)}
  $('heOk').click();o.end=S.hist.length+':'+S.hist[0].dur;return o});
 ok(r.cancel==='11,10','отмена: '+JSON.stringify(r));ok(r.dur===175,'секунды: '+r.dur);ok(r.w.join()==='12,12,12'&&r.end==='1:720','ввод: '+JSON.stringify(r))});
await test('Отчёт 5.44, R5: «Обновлено: облако» не раньше ответа сервера на отправку',async pg=>{
 const r=await ev(pg,async()=>{let rel;S.sync={url:'http://x',token:'d',base:1};S.dirty=true;const st=clone(forServer());api=async(u,o)=>o&&o.method==='PUT'?new Promise(q=>rel=()=>q({status:503,body:{}})):{status:200,body:{state:st,updated:2}};
  const s=push(),f=refreshAll();await new Promise(q=>setTimeout(q,300));const early=$('toast').textContent;rel();await s;const did=await f;return{early,did,t:$('toast').textContent}});
 ok(!/Обновлено: .*облако/.test(r.early)&&!r.did.includes('облако')&&/Не обновилось: .*облако/.test(r.t),JSON.stringify(r))});
await test('Отчёт 5.44, R7, R8: косой свайп только листает, «+» не закрывает звёзды',async pg=>{
 const r=await ev(pg,async()=>{let n=0;const ra=refreshAll;refreshAll=async()=>{n++};const go=(x1,y1)=>{show('home');scrollTo(0,0);n=0;const em=(t,x,y)=>{const T=new Touch({identifier:0,target:document.body,clientX:x,clientY:y});document.body.dispatchEvent(new TouchEvent(t,{touches:t==='touchend'?[]:[T],changedTouches:[T],bubbles:true}))};em('touchstart',295,200);em('touchmove',x1,y1);em('touchend',x1,y1);return n+view};
  const o={side:go(65,320)};await new Promise(q=>setTimeout(q,30));o.down=go(285,340);refreshAll=ra;return o});
 ok(r.side==='0cx'&&r.down==='1home',JSON.stringify(r));
 for(const w of [390,412,480]){await pg.setViewportSize({width:w,height:780});for(const v of ['lib','ref']){await ev(pg,v=>{if(v==='lib')show('lib');else openRef('')},v);await pg.waitForTimeout(400);
  const h=await ev(pg,()=>[...document.querySelectorAll('[data-fav],[data-rfst]')].filter(e=>{const b=e.getBoundingClientRect();/* звезда под строкой меню и так не видна */if(!b.width||b.y+b.height/2>=document.querySelector('nav').getBoundingClientRect().top)return false;const t=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);return t&&t.closest('#qaFab')}).length);ok(h===0,v+' '+w+': закрыто звёзд '+h)}}});
await test('Числа 5.39: вес по медиане, обрывки не считаются, одна шкала нормы',async pg=>{
 const r=await ev(pg,()=>{const d=n=>dShift(today(),-n);S.profile.goal='lose';
  S.meas=[{date:d(19),weight:97.4},{date:d(7),weight:99.3},{date:d(6),weight:100.7},{date:d(5),weight:98.5},{date:d(4),weight:98.7},{date:d(1),weight:98.8},{date:d(0),weight:98.6}];
  S.hist=[{date:d(1),dur:60,title:'обрывок',ex:[]},{date:d(1),dur:3000,title:'Грудь',ex:[]},{date:d(2),dur:3600,title:'Ноги',ex:[]}];save();
  const ch=wChange(7);return{now:wNow(),ch,dir:wDir(ch),frag:woFrag(S.hist[0]),tot:woTotal(),days:woDaysIn(d(6),d(0)),
   ok:normState(2340,2200,{d:d(1)}),over:normState(3571,2200,{d:d(1)}),low:normState(575,2200,{d:d(1)}),
   nd:normDays([{d:d(2),v:2340},{d:d(1),v:1200},{d:d(3),v:3571}],2200).ok,rest:restHr({rest:90,min:83}),rest2:restHr({rest:56,min:50})}});
 ok(r.now===98.7,'вес сейчас '+r.now);ok(r.ch===-0.6&&r.dir===1,'изменение веса по медиане: '+JSON.stringify(r));
 ok(r.frag&&r.tot===2&&r.days===2,'обрывок посчитан: '+JSON.stringify(r));
 ok(r.ok==='ok'&&r.over==='over'&&r.low==='low'&&r.nd===1,'шкала нормы: '+JSON.stringify(r));ok(r.rest===null&&r.rest2===56,'пульс покоя: '+JSON.stringify(r))});

/* 5.44: проход с нуля в отдельном Nox */
await test('Проход 5.44: анкета, частичная тренировка, запись еды',async pg=>{
 await ev(pg,()=>{onbStart();Object.assign(OB.d,{sex:'',age:'',height:'',goal:''});OB.i=1;onbDraw()});await pg.click('#obNext');ok(await pg.locator('.oberr').count()===4,'нет ошибок у полей');
 await pg.fill('#ob-age','30');ok(await pg.locator('[data-er=age]').count()===0,'ошибка возраста не ушла');await pg.click('#obSex [data-v=m]');ok(await pg.locator('[data-er=sex]').count()===0&&await pg.locator('[data-er=height]').count()===1,'ошибка пола не ушла или пропала чужая');
 await ev(pg,()=>{OB.i=ONB_STEPS.indexOf('plan');onbDraw()});await pg.click('#obDays [data-v="1"]');ok((await pg.innerText('#obFr .on'))==='4','число тренировок не пошло за днями');
 await ev(pg,()=>{$('onb').classList.remove('on');$('onb').innerHTML='';startCx('c1')});await mark(pg);await pg.click('#seOk').catch(()=>{});
 await ev(pg,()=>{if($('rest').classList.contains('on'))stopRest();S.active.start-=300000});await pg.click('#woFinish');await pg.waitForSelector('#wfNo');ok((await pg.innerText('#wfNo')).includes('меньше половины'),'нет пояснения про цель недели');
 ok(await ev(pg,()=>woPartDay(today())),'день не частичный');await pg.click('#sheet [data-close]');
 await ev(pg,()=>{foodState().star=[];foodState().fav=[];S.foodRef=[];recPick()});ok(!(await pg.innerText('#rcpL')).includes('такого нет'),'пустой поиск говорит «такого нет»');await pg.fill('#rcpQ','щщщщ');ok((await pg.innerText('#rcpL')).includes('такого нет'),'нет ответа на пустой результат');
 await ev(pg,()=>foodEdit(-1,{n:'Гречка варёная'}));const y=await pg.locator('#recLk>*').evaluateAll(b=>b.map(x=>Math.round(x.getBoundingClientRect().top)));ok(new Set(y).size===1,'оценки вкуса не в одну строку')});

/* ===== 5.55: вход на чистом телефоне возвращает настройки ===== */
const CLOUD551=pg=>ev(pg,()=>{const o=clone(defaults());o.onb=true;o.profile=Object.assign(o.profile,{name:'Т',age:36,height:181,sex:'m'});o.hist=[{id:'h1',ts:1,date:'2026-12-01',title:'A',dur:60,ex:[]}];o.cx=[{id:'c1',name:'A',items:[]}];
 Object.assign(o.settings,{mods:{mood:true,cycle:true,intim:true,partner:true},mode:'dark',hgoals:{steps:9000},cyc:{wo:false,food:true,weight:true},rest:45,goalWeight:80,vibro:false,awake:false,duck:'off',vc:true,font:'Rubik',favN:7,rem:{water:{on:true,every:60,from:'10:00',to:'20:00'}},remind:{on:true,time:'07:00'}});
 o.food={days:{},goals:{kcal:2100},fav:[],star:[{id:'s1',t:'p',n:'Творог',k:120}],meals:[{id:'m1',n:'Мой завтрак',items:[]}]};o.fmt={'s:mods':1000};return o});
const LOGIN551=async(pg,srv)=>{await pg.route('https://podhod.rufat2005.workers.dev/**',async rt=>{const rq=rt.request(),u=new URL(rq.url()),J=(o,s=200)=>rt.fulfill({status:s,contentType:'application/json',body:JSON.stringify(o)});
  if(u.pathname==='/api/auth/google')return J({token:'sess1',mcp:'M'.repeat(40),user:{name:'Т',email:'user@example.com'},hasState:true,updated:srv.updated});
  if(srv.down)return rt.abort();
  if(u.pathname==='/api/state'&&rq.method()==='PUT'){const d=rq.postDataJSON();if(!d.force&&d.base!==srv.updated)return J({state:srv.state,updated:srv.updated},409);srv.state=d.state;srv.updated++;return J({updated:srv.updated})}
  if(u.pathname==='/api/state')return J({state:srv.state,updated:srv.updated});
  if(u.pathname==='/api/versions')return J({versions:[{updated:9,src:'app',info:{}},{updated:3,src:'app',info:{}}]});if(u.pathname==='/api/versions/3')return J({state:srv.old,updated:3});return J({})})};
const CLEAN551=async pg=>{await pg.goto(BASE.replace('?demo=1',''));await pg.evaluate(async()=>{localStorage.clear();await DBS.wipe();S=defaults()});await pg.reload();await pg.waitForTimeout(900);await ev(pg,()=>{window.__gid=async()=>'good'})};
const DIFF551=(pg,c)=>ev(pg,c=>{const o=[];for(const k in c.settings){if(['theme','accent','skin','hcTipD'].includes(k))continue;const a=c.settings[k],b=S.settings[k];const same=a&&typeof a==='object'&&!Array.isArray(a)?Object.keys(a).every(q=>JSON.stringify(a[q])===JSON.stringify((b||{})[q])):JSON.stringify(a)===JSON.stringify(b);if(!same)o.push(k+': '+JSON.stringify(b))}
 const f=foodState();if(!f.star.some(x=>x.n==='Творог'))o.push('избранная еда');if(!f.meals.some(x=>x.id==='m1'))o.push('мои приёмы');if(f.goals.kcal!==2100)o.push('цели еды');if(document.documentElement.dataset.theme!=='dark')o.push('тема не применилась');return o},c);
await test('Вход 5.55: чистый телефон получает все настройки аккаунта, и после перезапуска тоже',async pg=>{
 const c=await CLOUD551(pg),srv={state:c,updated:5};await LOGIN551(pg,srv);await CLEAN551(pg);await pg.click('#obG');await pg.waitForTimeout(3600);
 let d=await DIFF551(pg,c);ok(!d.length,'потеряно: '+d.join('; '));ok(await ev(pg,()=>lifeMods().cycle&&lifeMods().intim&&!S.sync.take),'разделы выключены');
 await pg.reload();await pg.waitForTimeout(3600);d=await DIFF551(pg,c);ok(!d.length,'после перезапуска: '+d.join('; '));ok(srv.state.settings.mods.cycle&&srv.state.settings.mods.intim,'в облаке затёрто')});
await test('Вход 5.55: связь пропала сразу после входа, настройки приходят потом',async pg=>{
 const c=await CLOUD551(pg),srv={state:c,updated:5,down:1};await LOGIN551(pg,srv);await CLEAN551(pg);await pg.click('#obG');await pg.waitForTimeout(600);
 await ev(pg,()=>{lifeMods();save()});await pg.waitForTimeout(500);srv.down=0;await pg.reload();await pg.waitForTimeout(3600);const d=await DIFF551(pg,c);ok(!d.length,'потеряно: '+d.join('; '))});
await test('Вход 5.55: «Объединить» берёт настройки аккаунта, но своё изменённое на телефоне остаётся',async pg=>{
 const c=await CLOUD551(pg),srv={state:c,updated:5};await LOGIN551(pg,srv);await CLEAN551(pg);
 await ev(pg,()=>{S.onb=true;document.getElementById('onb').classList.remove('on');for(const v of ['sum','hl','eat','me','home'])show(v);S.meas=[{date:today(),weight:90}];S.settings.rest=120;save();saveFlush();foodState().star.push({id:'z',t:'p',n:'Рис',k:300});save();saveFlush();googleLogin()});
 await pg.click('#sheetIn [data-h=merge]');await pg.waitForTimeout(3600);const d=await DIFF551(pg,c);ok(d.join()==='rest: 120','не так: '+d.join('; '));
 ok(await ev(pg,()=>S.meas.length===1&&S.hist.length===1&&foodState().star.length===2),'записи не объединились')});
await test('Копии 5.55: «Настройки» возвращает разделы и избранное, записи не трогает',async pg=>{
 const c=await CLOUD551(pg),now=JSON.parse(JSON.stringify(c));now.settings.mods={mood:true};now.settings.mode='auto';now.food.star=[];now.food.meals=[];now.hist.push({id:'h2',ts:2,date:'2026-12-20',title:'Новая',dur:60,ex:[]});const srv={state:now,updated:9,old:c};await LOGIN551(pg,srv);await CLEAN551(pg);await pg.click('#obG');await pg.waitForTimeout(900);
 ok(await ev(pg,()=>!lifeMods().cycle),'исходное состояние не то');await ev(pg,()=>cloudVersions());await pg.click('#sheetIn [data-cv="3"]');await pg.click('#sheetIn [data-rw=set]');await pg.waitForTimeout(900);
 const d=await DIFF551(pg,c);ok(!d.length,'не вернулось: '+d.join('; '));ok(await ev(pg,()=>S.hist.length)===2,'записи изменились');ok(srv.state.settings.mods.cycle&&srv.state.food.meals.length===1,'в облако не ушло')});

await test('5.60: внизу вкладок нет лишней пустоты, и «+» не закрывает последние строки',async pg=>{
 await ev(pg,()=>{window.PT_ALL=false});
 for(const w of [320,384,430]){await pg.setViewportSize({width:w,height:790});
  for(const [v,t] of [['sum','day'],['sum','week'],['sum','ach'],['hl','ov'],['hl','met'],['hl','body'],['hl','life'],['home'],['cx','mine'],['cx','tpl'],['lib'],['rec'],['me'],['eat','today'],['eat','cal'],['eat','anal'],['eat','ref']]){
   await ev(pg,([v,t])=>{if(v==='sum')SMT=t;if(v==='hl')HLT=t;if(v==='eat')FT=t;show(v);if(v==='cx')document.querySelector(`#cxTabs [data-t=${t}]`).click()},[v,t]);await pg.waitForTimeout(150);
   const r=await ev(pg,v=>{scrollTo(0,1e6);const f=$('qaFab'),F={l:f.offsetLeft,t:f.offsetTop,r:f.offsetLeft+f.offsetWidth,b:f.offsetTop+f.offsetHeight},nav=document.querySelector('nav').getBoundingClientRect().top;let bot=0;const hit=[];
    $('v-'+v).querySelectorAll('button,.card,input,select,a,img').forEach(e=>{if(!e.checkVisibility())return;const b=e.getBoundingClientRect();if(!b.width||!b.height)return;bot=Math.max(bot,b.bottom);if(b.right>F.l&&b.left<F.r&&b.bottom>F.t&&b.top<F.b)hit.push(e.outerHTML.slice(0,80))});
    return{long:document.documentElement.scrollHeight>innerHeight+1,gap:nav-bot,hit}},v);
   const m=v+' '+(t||'')+' '+w+': ';ok(!r.long||r.gap>=8&&r.gap<=125,m+'пустота '+Math.round(r.gap));ok(!r.long||!r.hit.length,m+'«+» закрывает '+r.hit[0])}}});

/* ---------- 5.61: умная тренировка ---------- */
const CO561=pg=>ev(pg,()=>{window.T_NOASK=false;S.profile.equip=['none','db','bench','bb'];delete S.profile.lv;S.inv={dbHandle:2,dbCount:2,bbBar:5,plates:[{w:5,n:4},{w:2.5,n:4},{w:1.25,n:4}],dbFixed:[],kb:[],incline:true,note:''};S.med={limits:[],note:''};S.settings.readyLight=false;S.settings.rate=false;S.week={0:null,1:null,2:null,3:null,4:null,5:null,6:null};
 S.cx=[{id:'z1',name:'Проба',items:[{ex:'bench',sets:3,reps:12,w:14.5,rest:60}]}];S.hist=[];S.notes={};S.active=null;
 window.HI=(d,reps,x)=>S.hist.push({id:'h'+d,ts:Date.now()-d*864e5,date:dAgo(d),title:'Т',dur:1800,ex:[Object.assign({id:'bench',kind:'reps',target:12,full:reps.every(r=>r>=12),sets:reps.map(r=>({reps:r,w:14.5}))},x||{})]});save()});
const SET561=(pg,i,j,reps,rpe,w)=>ev(pg,([i,j,reps,rpe,w])=>{openSet(i,j,true);ed.reps=reps;ed.rpe=rpe;if(w)ed.w=w;doneSet()},[i,j,reps,rpe,w]);
await test('5.61: после перерыва вес ниже на один раз, план не меняется, «Как в плане» оставляет вес',async pg=>{await CO561(pg);
 const L=await ev(pg,()=>{const o=[];for(const d of [3,13,14,28]){S.hist=[];HI(d,[12,12,12]);const b=coBack(S.cx[0].items)[0];o.push([d,b.back||0,b.w])}S.hist=[];o.push(['нет',coBack(S.cx[0].items)[0].back||0]);HI(1,[12,12,12],{back:2});o.push(['после',coBack(S.cx[0].items)[0].back]);return o});
 ok(JSON.stringify(L)===JSON.stringify([[3,0,14.5],[13,0,14.5],[14,1,12],[28,2,12],['нет',0],['после',1]]),JSON.stringify(L));
 await ev(pg,()=>{S.hist=[];HI(20,[12,12,12]);startCx('z1')});await pg.waitForSelector('#coY');ok((await pg.textContent('#sheetIn')).includes('Перерыв 20 дней')&&(await pg.textContent('#sheetIn')).includes('14,5 кг → 12 кг'),'текст окна');
 await pg.click('#coY');await pg.waitForSelector('#woGoal');let r=await ev(pg,()=>({w:S.active.ex[0].sets.map(s=>s.w),t:S.active.ex[0].target,p:S.cx[0].items[0].w,sg:suggestion(S.cx[0].items[0])}));ok(r.w.join()==='12,12,12'&&r.t===12&&r.p===14.5&&!r.sg,JSON.stringify(r));
 await ev(pg,()=>{window.T_NOASK=true;S.active.start-=20*6e4;S.active.ex[0].sets.forEach(s=>s.done=true);return finishWorkout()});
 r=await ev(pg,()=>{const e=S.hist[S.hist.length-1].ex[0];return{b:e.back,s:e.soft,p:S.cx[0].items[0].w,again:coBack(S.cx[0].items)[0].back||0,sg:suggestion(S.cx[0].items[0])}});ok(r.b===1&&r.s===1&&r.p===14.5&&!r.again&&!r.sg,'после: '+JSON.stringify(r));
 await ev(pg,()=>{closeSheet();window.T_NOASK=false;S.active=null;S.hist=[];HI(20,[12,12,12]);startCx('z1')});await pg.waitForSelector('#coN');await pg.click('#coN');await pg.waitForTimeout(200);ok(await ev(pg,()=>S.active.ex[0].sets[0].w===14.5&&!S.active.ex[0].back),'«Как в плане» изменил вес')});
await test('5.61: цель на подход: на повтор больше прошлого раза, тяжёлый подход облегчает следующие, «Как было» возвращает',async pg=>{await CO561(pg);
 await ev(pg,()=>{HI(3,[12,10,8]);return startCx('z1')});await pg.waitForSelector('#woGoal');ok(await ev(pg,()=>S.active.ex[0].sets.map(s=>s.reps).join())==='12,11,9','цели '+await ev(pg,()=>S.active.ex[0].sets.map(s=>s.reps).join()));
 await ev(pg,()=>{S.active=null;S.hist=[];HI(3,[12,12,12]);return startCx('z1')});const st=()=>ev(pg,()=>S.active.ex[0].sets.map(s=>s.reps+'x'+s.w).join());
 await SET561(pg,0,0,12,7);ok(await st()==='12x14.5,12x14.5,12x14.5','обычный подход поменял план');
 await SET561(pg,0,1,8,9);ok(await st()==='12x14.5,8x14.5,12x12','тяжёлый: '+await st());ok((await pg.textContent('#woGoal')).includes('12 кг × 12')&&(await pg.textContent('#rNextBox')).includes('12 кг')&&(await pg.textContent('#rNextBox')).includes('тяжёлым'),'нет объяснения');
 await ev(pg,()=>stopRest());await pg.click('[data-coundo]');ok(await st()==='12x14.5,8x14.5,12x14.5'&&await ev(pg,()=>!S.active.ex[0].low),'не вернулось '+await st());
 await ev(pg,()=>{S.active=null;return startCx('z1')});await SET561(pg,0,0,12,3);ok((await st()).startsWith('12x14.5,14x14.5'),'лёгкий: '+await st());await SET561(pg,0,1,14,3);ok((await st()).endsWith('14x14.5'),'прибавил дважды '+await st());
 await ev(pg,()=>{S.active=null;S.settings.coAdj=false;return startCx('z1')});await SET561(pg,0,0,6,10);ok((await st()).endsWith('12x14.5,12x14.5'),'настройка не выключает');
 /* вес, сниженный по ходу, не считается чистым выполнением */
 await ev(pg,()=>{S.active=null;S.settings.coAdj=true;return startCx('z1')});await SET561(pg,0,0,12,10);await SET561(pg,0,1,12,6);await SET561(pg,0,2,12,6);await ev(pg,()=>{window.T_NOASK=true;S.active.start-=20*6e4;return finishWorkout()});ok(await ev(pg,()=>S.hist[S.hist.length-1].ex[0].full===false),'снижение веса засчитано как чистое')});
await test('5.61: разбор комплекса находит проблемы, «Исправить» показывает правки, «Вернуть» отменяет',async pg=>{await CO561(pg);
 await ev(pg,()=>{S.med.limits=['shoulder'];S.cx=[{id:'z1',name:'Проба',items:[{ex:'triceps',sets:3,reps:12,w:9.5,rest:60},{ex:'bench',sets:4,reps:12,w:13,rest:60},{ex:'press',sets:4,reps:12,w:9.5,rest:60},{ex:'goblet',sets:3,reps:12,w:12,rest:60}]}];S.week[dow()]='z1';save();editCx('z1')});
 const K=await ev(pg,()=>coReview(cxEdit).map(f=>f.k.split(':')[0]));for(const k of ['lim','w','ord','row'])ok(K.includes(k),'не найдено '+k+' в '+K);
 const was=await ev(pg,()=>JSON.stringify(cxEdit.items));await pg.click('#coFix');ok(await pg.locator('#coD .row').count()>=3&&await ev(pg,()=>JSON.stringify(cxEdit.items))===was,'правки до подтверждения');
 await pg.click('#coDo');const r=await ev(pg,()=>({n:coReview(cxEdit).map(f=>f.k),ids:cxEdit.items.map(i=>i.ex),lim:cxEdit.items.some(i=>invLimit(EX(i.ex)).length)}));ok(!r.n.length&&!r.lim&&r.ids.indexOf('triceps')>r.ids.indexOf('bench'),JSON.stringify(r));
 await pg.click('#coBackB');ok(await ev(pg,()=>JSON.stringify(cxEdit.items))===was,'не вернулось');const n=K.length;await pg.click('[data-cook="0"]');ok(await ev(pg,()=>coReview(cxEdit).length)===n-1&&await ev(pg,()=>cxEdit.okRv.length)===1,'«Оставить» не запомнилось')});
await test('5.61: мышцы после тренировки совпадают с «Восстановлением», история не меняется',async pg=>{await CO561(pg);
 const r=await ev(pg,()=>{HI(2,[12,12,12]);const h0=JSON.stringify(S.hist),F=coForecast(S.cx[0].items),same=JSON.stringify(S.hist)===h0,c=F.find(x=>x.m==='chest');S.hist.push({ts:Date.now(),date:today(),ex:[{id:'bench',sets:[{reps:12},{reps:12},{reps:12}]}]});return{same,b:c.b,a:c.a,real:recovery().chest,ids:F.map(x=>x.m)}});
 ok(r.same&&r.b===r.real&&r.b<r.a&&r.ids[0]==='chest',JSON.stringify(r));
 await ev(pg,()=>{S.hist.pop();cxView('z1')});ok(await pg.locator('#sheetIn #coFc .wot').count()>=3,'нет плиток в окне плана');await ev(pg,()=>{closeSheet();editCx('z1')});ok(await pg.isVisible('#cxe #coFc'),'нет плиток в комплексе')});

/* ---------- 5.62: мелочи ---------- */
await test('5.62: копия комплекса отдельная, имя не повторяется, расписание не трогает',async pg=>{
 const r=await ev(pg,()=>{const c=S.cx[0];c.gen=true;const wk=JSON.stringify(S.week),n0=S.cx.length;editCx(c.id);document.getElementById('cxeCopy').click();const a=cxEdit;a.items[0].sets=9;const b=cxCopy(c.id);
  return{more:S.cx.length-n0,nm:[a.name,b.name],base:c.name,own:a.user&&!a.gen&&a.id!==c.id,src:c.items[0].sets!==9,wk:JSON.stringify(S.week)===wk,pos:S.cx.indexOf(b)===S.cx.indexOf(c)+1}});
 ok(r.more===2&&r.nm[0]===r.base+' (копия)'&&r.nm[1]===r.base+' (копия 2)'&&r.own&&r.src&&r.wk&&r.pos,JSON.stringify(r))});
await test('5.62: прошлая тренировка: название, дата и заметка меняются, запись остаётся той же',async pg=>{
 const r0=await ev(pg,()=>{S.hist=[{id:'q1',ts:Date.now()-5*864e5,date:dAgo(5),title:'Старая',dur:1800,ex:[{id:'bench',kind:'reps',target:12,full:true,sets:[{reps:12,w:10}]}]},{id:'q2',ts:Date.now()-2*864e5,date:dAgo(2),title:'Новая',dur:1800,ex:[{id:'curl',kind:'reps',target:12,full:true,sets:[{reps:12,w:8}]}]}];save();editHist(1);return dAgo(8)});
 await pg.fill('#heT','Грудь дома');await pg.fill('#heD',r0);await pg.fill('#heN','Скамья на делении 3');await pg.click('#heOk');
 let r=await ev(pg,()=>({n:S.hist.length,first:S.hist[0].id,h:S.hist[0],d8:dAgo(8),tsOk:ds(new Date(S.hist[0].ts))===dAgo(8)}));ok(r.n===2&&r.first==='q2'&&r.h.title==='Грудь дома'&&r.h.date===r.d8&&r.h.note==='Скамья на делении 3'&&r.tsOk,JSON.stringify(r));
 await ev(pg,()=>histView(0));ok((await pg.textContent('#hvNote')).includes('делении 3'),'заметки нет в итогах');
 await ev(pg,()=>{closeSheet();editHist(0)});await pg.fill('#heT','');await pg.fill('#heN','');await pg.click('#heOk');
 r=await ev(pg,()=>S.hist[0]);ok(r.title==='Грудь дома'&&!('note' in r),'пустое название или заметка: '+JSON.stringify(r));
 await ev(pg,()=>{closeSheet();editHist(0);document.getElementById('heD').value=dShift(today(),3);document.getElementById('heOk').click()});ok(await ev(pg,()=>S.hist.every(h=>h.date<=today())),'дата ушла в будущее')});
await test('5.62: пометки «легче / сложнее» в карточке и при замене, график переключается',async pg=>{
 const T=await ev(pg,()=>[exTag(EX('goblet'),EX('squat'))[0],exTag(EX('goblet'),EX('bbsquat'))[0],exTag(EX('bench'),EX('bench'))[0]]);ok(T.join()==='легче,сложнее,похожее',T.join());
 await ev(pg,()=>{S.profile.equip=['none','db','bench','bb'];S.hist=[1,2,3].map(k=>({id:'g'+k,ts:Date.now()-k*864e5*3,date:dAgo(k*3),title:'Т',dur:1800,ex:[{id:'goblet',kind:'reps',target:10,full:true,sets:[{reps:10,w:16-k*2},{reps:8,w:16-k*2}]}]})).reverse();openEx('goblet')});
 ok(await pg.locator('#exAlt .extag').count()>=2,'нет пометок в «Чем заменить»');
 const tabs=await pg.locator('#exProg [data-exch]').allTextContents();ok(tabs.join()==='Вес,Объём,1ПМ,Повторы',tabs.join());ok((await pg.textContent('#exProg')).includes('Рост на 4 кг'),'вес: '+await pg.textContent('#exProg'));
 await pg.click('#exProg [data-exch=rm]');let t=await pg.textContent('#exProg');ok(t.includes('расчётный вес')&&t.includes(': 18,7'),'1ПМ: '+t);
 await pg.click('#exProg [data-exch=vol]');t=await pg.textContent('#exProg');ok(t.includes('поднято')&&t.includes(': 252'),'объём: '+t);
 await ev(pg,()=>{closeFull('exd');S.cx.push({id:'zg',name:'Проба',items:[newItem('goblet')]});editCx('zg');const k=0;document.querySelector(`#cxe [data-sw="${k}"]`).click()});
 ok(await pg.locator('#pick .extag').count()>=2,'нет пометок в окне замены');await ev(pg,()=>{closeFull('pick');document.getElementById('cxeAdd').click()});ok(await pg.locator('#pick .extag').count()===0,'пометки в обычном добавлении')});
await test('5.62: звук сигнала выбирается и меняет тон, секундомер идёт при закрытом окне',async pg=>{await mode(pg,'stg');
 await ev(pg,()=>{window.OSC=[];const C=window.AudioContext||window.webkitAudioContext,f=C.prototype.createOscillator;C.prototype.createOscillator=function(){const o=f.call(this);OSC.push(o);return o};S.settings.sound=true;openSettings()});
 await pg.click('#stSnd');await pg.click('#sheetIn [data-sn=bell]');await pg.click('#sheetIn [data-sv="3"]');
 const r=await ev(pg,()=>{const n0=OSC.length;beep(1,880);return{snd:S.settings.snd,v:S.settings.sndV,osc:OSC.slice(n0).map(o=>o.type+Math.round(o.frequency.value)),row:document.getElementById('stSnd').textContent}});
 ok(r.snd==='bell'&&r.v===3&&r.osc.join()==='sine1320,sine3643,sine7128'&&r.row.includes('Колокольчик'),JSON.stringify(r));
 ok(await ev(pg,()=>{S.settings.snd='';const n0=OSC.length;beep(1,880);return OSC.slice(n0).map(o=>o.type+Math.round(o.frequency.value)).join()})==='sine880','обычный звук изменился');
 await ev(pg,()=>{closeSheet();closeFull('stg');startCx(S.cx.find(c=>c.items.some(i=>kindOf(EX(i.ex))==='reps')).id)});await pg.click('#wo [data-swo]');await pg.click('#swG');await pg.waitForTimeout(1200);await pg.click('#swR');await ev(pg,()=>closeSheet());await pg.waitForTimeout(900);
 const t=await pg.textContent('#wo [data-swo]');ok(/0:0[2-3]/.test(t),'на кнопке '+t);await pg.click('#wo [data-swo]');ok(await pg.locator('#swL .row').count()===1&&/0:0[2-3]/.test(await pg.textContent('#swT')),'круг или время');
 await pg.click('#swG');await pg.click('#swR');ok((await pg.textContent('#swT')).startsWith('0:00')&&await pg.locator('#swL .row').count()===0,'сброс')});
await test('5.62: фото своего упражнения ставится, видно в списке, убирается',async pg=>{
 await ev(pg,()=>{S.custom.push({id:'utest',n:'Моё',t:'strength',eq:['db'],m:['chest'],m2:[],lv:1,p:'bench',custom:true,tips:[],bad:[]});save();openEx('utest')});
 const [fc]=await Promise.all([pg.waitForEvent('filechooser'),pg.click('#exPhB')]);await fc.setFiles(path.join(ROOT,'app/tests/ph0.jpg'));await pg.waitForSelector('#exPhX');
 const r=await ev(pg,()=>{const x=S.custom.find(e=>e.id==='utest');return{ok:!!exPh(x),len:x.ph.length,th:thumb(x).startsWith('<img src="data:image/jpeg'),box:!!document.querySelector('#exAnim img[src^="data:image/jpeg"]'),bad:exPh({custom:true,ph:'data:image/jpeg;base64,AA"><script>'}),lib:exPh({ph:x.ph})}});
 ok(r.ok&&r.len<40000&&r.th&&r.box&&r.bad===''&&r.lib==='',JSON.stringify(r));await pg.click('#exPhX');ok(await ev(pg,()=>!('ph' in S.custom.find(e=>e.id==='utest'))&&!document.getElementById('exPhX')),'фото не убралось')});

await test('5.63: подходы по мышцам считаются за 7 и 30 дней, вспомогательная мышца за половину',async pg=>{
 const r=await ev(pg,()=>{const t=today(),mk=(d,ex)=>({date:d,ts:new Date(d+'T10:00').getTime(),dur:1800,name:'T',ex});const s=(n,o)=>Array.from({length:n},()=>Object.assign({reps:10,w:10},o||{}));
  S.hist=[mk(dShift(t,-20),[{id:'bench',kind:'reps',sets:s(4)}]),mk(dShift(t,-9),[{id:'squat',kind:'reps',sets:s(3)}]),mk(dShift(t,-2),[{id:'squat',kind:'reps',sets:s(5).concat(s(1,{done:false}))},{id:'bike',kind:'cardio',sets:[{reps:20}]}]),mk(t,[{id:'bench',kind:'reps',sets:s(12)}])];save();
  const A=stMus(7),B=stMus(30),g=(R,m)=>R.L.find(x=>x.m===m);
  return{n7:A.n,p7:A.pn,q:g(A,'quads').v,h:g(A,'hams').v,qp:g(A,'quads').p,c:g(A,'chest'),c30:g(B,'chest').v,n30:B.n,bi:g(A,'biceps').st,top:A.L[0].m}});
 ok(r.n7===17&&r.p7===3&&r.q===5&&r.h===2.5&&r.qp===3&&r.c.v===12&&r.c.st==='ok'&&r.c30===16&&r.n30===24&&r.bi==='no'&&r.top==='chest',JSON.stringify(r));
 await ev(pg,()=>openAna('mus'));ok(await pg.locator('#ana #stMus .strow').count()===14,'нет 14 мышц');ok((await pg.textContent('#ana #stMus')).includes('в норме'),'нет отметки нормы');
 await pg.click('#ana [data-stmp="30"]');ok((await pg.textContent('#ana #stMus')).includes('в неделю'),'нет пересчёта на неделю');
 await pg.click('#ana #stMus [data-msh=chest]');ok(await pg.isVisible('#sheetIn'),'мышца не открылась');
 await ev(pg,()=>{closeSheet();S.hist=[];save();renderAna()});ok((await pg.textContent('#ana')).includes('силовых тренировок нет'),'нет пустого вида')});
await test('5.63: топ упражнений по периоду и «Ещё не пробовал» под инвентарь',async pg=>{
 const r=await ev(pg,()=>{const t=today(),mk=(d,ex)=>({date:d,ts:new Date(d+'T10:00').getTime(),dur:1800,name:'T',ex});const s=n=>Array.from({length:n},()=>({reps:10,w:10}));
  S.hist=[mk(dShift(t,-100),[{id:'bench',kind:'reps',sets:s(3)}]),mk(dShift(t,-50),[{id:'bench',kind:'reps',sets:s(3)}]),mk(dShift(t,-40),[{id:'bench',kind:'reps',sets:s(3)}]),mk(dShift(t,-5),[{id:'squat',kind:'reps',sets:s(3)},{id:'bike',kind:'cardio',sets:[{reps:20}]}]),mk(t,[{id:'squat',kind:'reps',sets:s(4)}])];save();
  const a=stTop(30),b=stTop(90),c=stTop(0),N=stNew(),eq=S.profile.equip;
  return{a:a.map(x=>x.id),a0:a[0],b0:b[0].id,bn:b.find(x=>x.id==='bench').n,c0:[c[0].id,c[0].n],bike:a.find(x=>x.id==='bike'),
   nd:N.L.some(e=>e.id==='bench'||e.id==='squat'),eqOk:N.L.every(e=>e.eq.every(q=>eq.includes(q))&&e.t!=='cardio'),len:N.L.length,sh:N.short.length,two:Object.values(N.short.reduce((m,e)=>(m[e.m[0]]=(m[e.m[0]]||0)+1,m),{})).every(v=>v<=2)}});
 ok(r.a[0]==='squat'&&r.a0.n===2&&r.a0.sets===7&&r.a0.ton>0&&!r.a.includes('bench')&&r.b0==='squat'&&r.bn===2&&r.c0[0]==='bench'&&r.c0[1]===3&&r.bike.min===20&&!r.bike.sets,JSON.stringify(r));
 ok(!r.nd&&r.eqOk&&r.len>6&&r.sh===6&&r.two,JSON.stringify(r));
 await ev(pg,()=>openAna('top'));ok(await pg.locator('#ana #stTop .exr').count()===2,'топ не из двух строк');ok(await pg.locator('#ana #stNew .exr').count()===6,'не 6 новых');
 await pg.click('#ana [data-sttp="0"]');ok(await pg.locator('#ana #stTop .exr').count()===3,'за всё время не 3');
 await pg.click('#ana #stAll');ok(await pg.locator('#ana #stNew .exr').count()===r.len,'не все новые');
 await pg.click('#ana #stNew .exr >> nth=0');ok(await pg.isVisible('#exd'),'карточка упражнения не открылась')});

await test('5.64: акцент на свои мышцы ставит их первыми и даёт больше упражнений, выбор по фигуре',async pg=>{
 const r=await ev(pg,()=>{PW=null;const a=planDefaults();a.freq=3;a.dur=60;a.lv=2;const cnt=(P,m)=>P.filter(p=>p.c.name!=='Кардио').reduce((s,p)=>s+p.c.items.filter(i=>EX(i.ex).m[0]===m).length,0);
  const P0=planBuild(Object.assign({},a,{fm:[]})),P1=planBuild(Object.assign({},a,{fm:['calves','biceps']}));const first=P1.filter(p=>p.c.name!=='Кардио').map(p=>EX(p.c.items[0].ex).m[0]);
  const b=Object.assign({},a,{freq:4,days:null,fm:['glutes']}),P2=planBuild(b),low=P2.filter(p=>/Низ/.test(p.c.name)),up=P2.filter(p=>/Верх/.test(p.c.name));
  return{c0:cnt(P0,'calves'),c1:cnt(P1,'calves'),b0:cnt(P0,'biceps'),b1:cnt(P1,'biceps'),first,len:[P0[0].c.items.length,P1[0].c.items.length],lowF:low.map(p=>EX(p.c.items[0].ex).m[0]),upG:up.some(p=>EX(p.c.items[0].ex).m[0]==='glutes'),fit:[pxFits('push','quads'),pxFits('lower','abs'),pxFits('upper','calves')]}});
 ok(r.c1>r.c0&&r.b1>=r.b0&&r.b1>=3&&r.first.every(m=>m==='calves')&&r.len[0]===r.len[1]&&r.lowF.every(m=>m==='glutes')&&!r.upG&&!r.fit[0]&&r.fit[1]&&!r.fit[2],JSON.stringify(r));
 await ev(pg,()=>{PW=null;S.profile.fm=[];planWizard()});await pg.click('#sheetIn #pxPick');ok(await pg.locator('#sheetIn #pxFig ellipse[data-m]').count()>10,'нет фигуры');
 await pg.click('#sheetIn #pxCh [data-m=shoulders]');await ev(pg,()=>document.querySelector('#sheetIn #pxFig ellipse[data-m=glutes]').dispatchEvent(new MouseEvent('click',{bubbles:true})));
 await pg.click('#sheetIn #pxCh [data-m=abs]');await pg.click('#sheetIn #pxCh [data-m=chest]');
 const s=await ev(pg,()=>({fm:PW.fm.slice(),on:document.querySelectorAll('#sheetIn #pxCh .chip.on').length,col:document.querySelector('#sheetIn #pxFig ellipse[data-m=glutes]').getAttribute('fill')}));
 ok(s.fm.join()==='shoulders,glutes,abs'&&s.on===3&&s.col==='#5b6cf0',JSON.stringify(s));
 await pg.click('#sheetIn #pxOk');ok((await pg.textContent('#sheetIn #pxPick')).includes('Плечи, Ягодицы, Пресс'),'акцент не показан в анкете');
 await pg.click('#sheetIn #pwGo');ok((await pg.textContent('#sheetIn #pxLine')).includes('Плечи'),'акцент не показан в плане');
 const k=await ev(pg,()=>{planApply(PW);const fm=S.profile.fm.join();PW=null;return{fm,def:planDefaults().fm.join()}});ok(k.fm==='shoulders,glutes,abs'&&k.def===k.fm,JSON.stringify(k))});
await test('5.64: счётчик упражнений под инвентарь в анкете плана',async pg=>{
 const r=await ev(pg,()=>{const eq=S.profile.equip.slice();const A=pxCount(3);S.profile.equip=['none'];const B=pxCount(1);PW=null;planWizard();const t=document.querySelector('#sheetIn #pwCnt').textContent;S.profile.equip=eq;
  return{a:A,b:B,t,chk:allEx().filter(e=>e.t!=='cardio'&&planOk(e,3)).length}});
 ok(r.a.all===r.b.all&&r.b.n<r.a.n&&r.b.n>0&&r.b.none.length>0&&r.t.includes(r.b.n+' из '+r.b.all)&&r.t.includes('Нет упражнений на'),JSON.stringify(r))});
await test('5.64: несколько планов: сохранить, включить другой, прежний сохраняется сам, удалить',async pg=>{
 const r=await ev(pg,()=>{S.settings.plans=[];const w0=JSON.stringify(S.week),n0=S.cx.length;const p1=plSave('Обычный'),dup=plSave('Ещё раз');
  PW=null;const a=planDefaults();a.freq=2;a.days=null;a.plan=planBuild(a);planApply(a);const L=plList().map(p=>[p.name,!!p.auto]),w1=JSON.stringify(S.week);window.W1=w1;
  const okUse=plUse(p1.id),w2=JSON.stringify(S.week),L2=plList().map(p=>[p.name,!!p.auto]),all=Object.values(S.week).filter(Boolean).every(id=>S.cx.some(c=>c.id===id));
  return{same:dup===p1,nm:p1.name,L,ch:w1!==w0,back:w2===w0,okUse,L2,all,n:[n0,S.cx.length],srv:JSON.stringify(forServer?1:0)}});
 ok(r.same&&r.nm==='Ещё раз'&&r.L.length===1&&r.ch&&r.back&&r.okUse&&r.L2.length===2&&r.L2[1][1]===true&&r.all,JSON.stringify(r));
 await ev(pg,()=>{show('cx')});await pg.click('#cxPlans');ok(await pg.locator('#sheetIn [data-pl]').count()===2,'нет двух планов');ok((await pg.textContent('#sheetIn #plCur')).includes('уже сохранён'),'текущий не узнан');
 ok(await pg.locator('#sheetIn [data-plu]').count()===1,'кнопка «Включить» не одна');await pg.click('#sheetIn [data-plu]');
 const u=await ev(pg,()=>({w:JSON.stringify(S.week)===window.W1,n:plList().length}));ok(u.w&&u.n===2,JSON.stringify(u));
 await ev(pg,()=>plSheet());await pg.click('#sheetIn [data-pl] >> nth=0 >> [data-pld]');await pg.click('#askY');const d=await ev(pg,()=>({n:plList().length,cx:S.cx.length}));ok(d.n===1&&d.cx>=2,JSON.stringify(d));
 const cap=await ev(pg,()=>{S.settings.plans=[];const wc=S.cx.find(c=>c.id===Object.values(S.week).find(Boolean));for(let i=0;i<7;i++){wc.name='К'+i;if(plSave('П'+i)===false)return{i,n:plList().length}}return null});ok(cap&&cap.i===6&&cap.n===6,JSON.stringify(cap))});

await test('5.67: у каждой частой ошибки есть своё «как исправить», оно видно в карточке',async pg=>{
 const r=await ev(pg,()=>{const all=[];allEx().forEach(e=>(e.bad||[]).forEach(b=>all.push(b)));const def=all.filter(b=>hintFix(b)===HINT_DEF);
  return{n:all.length,def,knee:hintFix('Колени заваливаются внутрь'),el:hintFix('Локти строго в стороны под 90°'),el2:hintFix('Локти гуляют'),unk:hintFix('что-то новое')===HINT_DEF}});
 ok(r.n>=50&&!r.def.length&&/носков/.test(r.knee)&&/45°/.test(r.el)&&/предплечье/.test(r.el2)&&r.unk,JSON.stringify(r));
 await ev(pg,()=>openEx('squat'));ok(await pg.locator('#exd .hfix').count()===3,'нет трёх подсказок');ok((await pg.textContent('#exd .hfix >> nth=0')).includes('Как исправить'),'нет текста')});
await test('5.67: «почему такой уровень» объясняет причины и даёт вариант проще',async pg=>{
 const r=await ev(pg,()=>{const a=hintLevel(EX('squat')),b=hintLevel(EX('deadlift')),c=hintLevel(EX('goblet'));const t=L=>L.R.map(x=>x[1]);
  return{a:t(a),ae:a.easy,b:t(b),be:b.easy&&[b.easy.id,b.easy.lv,b.easy.m[0]],blv:EX('deadlift').lv,bm:EX('deadlift').m[0],c:t(c),every:allEx().every(e=>!e.lv||hintLevel(e).R.length>0)}});
 ok(r.a.includes('Без снарядов')&&!r.ae&&r.b.includes('Штанга')&&r.b.includes('Нагрузка на поясницу')&&r.c.length>0&&r.every,JSON.stringify(r));ok(r.blv===1||(r.be&&r.be[1]<r.blv&&r.be[2]===r.bm),JSON.stringify(r));
 await ev(pg,()=>openEx('deadlift'));await pg.click('#exd [data-lvwhy]');ok(await pg.isVisible('#sheetIn #hlWhy'),'окно уровня не открылось');ok((await pg.textContent('#sheetIn #hlWhy')).includes('Штанга'),'нет причины');
 await pg.click('#sheetIn [data-glos]');ok(await pg.locator('#sheetIn .glr').count()>=20,'словарик не открылся')});
await test('5.67: словарик ищет слово, поиск упражнений понимает слова «попа дома», «спина с гантелями»',async pg=>{
 await ev(pg,()=>{show('lib')});await pg.click('#libBox [data-glos]');await pg.fill('#sheetIn #glQ','суперсет');ok(await pg.locator('#sheetIn .glr').count()===1,'суперсет не найден');
 await pg.fill('#sheetIn #glQ','ыыы');ok((await pg.textContent('#sheetIn #glL')).includes('пока нет'),'нет пустого вида');
 const r=await ev(pg,()=>{closeSheet();const f=q=>libFilter(allEx(),Object.assign({},LF,{q,fav:false,mine:false,t:[],eq:[],m:[]}));const A=f('попа дома'),B=f('спина с гантелями'),C=f('упражнения для новичка без инвентаря на пресс'),D=f('жим'),E=f('присед'),Z=f('абракадабра');
  return{a:A.length,aok:A.every(e=>e.m.concat(e.m2||[]).includes('glutes')&&e.eq.includes('none')),b:B.length,bok:B.every(e=>e.eq.includes('db')&&e.m.concat(e.m2||[]).some(m=>['lats','traps','lowback'].includes(m))),
   c:C.length,cok:C.every(e=>e.lv===1&&e.eq.includes('none')&&e.m.concat(e.m2||[]).some(m=>['abs','obliques'].includes(m))),d:D.length,dok:D.every(e=>/жим/i.test(e.n+(e.aka||''))),e:E.some(x=>x.id==='squat'),z:Z.length}});
 ok(r.a>0&&r.aok&&r.b>0&&r.bok&&r.c>0&&r.cok&&r.d>3&&r.dok&&r.e&&r.z===0,JSON.stringify(r));
 await pg.fill('#libBox .lq','попу дома');await pg.waitForTimeout(400);ok((await pg.textContent('#libBox')).includes('Найдено'),'поиск в списке не сработал')});

await test('5.70: суперсет в комплексе: связать, разъединить, не больше трёх, чистится после перестановки',async pg=>{
 const r=await ev(pg,()=>{const it=id=>Object.assign(newItem(id),{sets:3});const c={id:'ss1',name:'СС',user:true,items:[it('bench'),it('row'),it('squat'),it('curl'),it('bike')]};S.cx.push(c);const I=c.items,g=()=>I.map(i=>i.ss||'');
  const a=ssLink(I,0),s1=g(),b=ssLink(I,1),s2=g(),four=ssLink(I,2),card=ssLink(I,3),s3=g();ssLink(I,0);const s4=g();ssLink(I,0);[I[0],I[3]]=[I[3],I[0]];ssNorm(I);const s5=g();
  I.forEach(i=>delete i.ss);save();return{a,s1,b,s2,four,card,s3,s4,s5}});
 ok(r.a&&r.s1[0]&&r.s1[0]===r.s1[1]&&!r.s1[2]&&r.b&&r.s2[2]===r.s2[0]&&!r.four&&!r.card&&!r.s3[3]&&!r.s3[4]&&!r.s4[0]&&r.s4[1]&&r.s4[1]===r.s4[2]&&r.s5[1]&&r.s5[1]===r.s5[2]&&!r.s5[0]&&r.s5[3]===r.s5[1]&&!r.s5[4],JSON.stringify(r));
 await ev(pg,()=>editCx('ss1'));ok(await pg.locator('#cxe [data-sslk]').count()===3,'не три связки (кардио не связывается)');await pg.click('#cxe [data-sslk="0"]');
 ok((await pg.textContent('#cxe [data-sslk="0"]')).includes('Суперсет'),'связка не показана');const k=await ev(pg,()=>{const c=S.cx.find(x=>x.id==='ss1');return c.items[0].ss&&c.items[0].ss===c.items[1].ss&&!c.items[2].ss});ok(k,'ss не записан');
 await pg.click('#cxe [data-dn="1"]');const m=await ev(pg,()=>S.cx.find(x=>x.id==='ss1').items.map(i=>i.ss||''));ok(m.every(x=>!x),'после перестановки связка не снята: '+JSON.stringify(m));
 await pg.click('#cxe [data-sslk="0"]');await ev(pg,()=>{closeFull('cxe');cxView('ss1')});ok(await pg.locator('#sheetIn #cvList .ssp').count()===2,'нет пометок в просмотре')});
await test('5.70: суперсет в тренировке: подходы по кругу, отдых только после круга',async pg=>{
 const r=await ev(pg,async()=>{window.T_NOASK=true;const it=(id,o)=>Object.assign(newItem(id),{sets:2,rest:60},o);const items=[it('bench',{ss:'q1'}),it('row',{ss:'q1'}),it('squat')];await startItems('СС',items,null);const a=S.active,seq=[],rest=[];
  const on=()=>document.getElementById('rest').classList.contains('on');
  for(let n=0;n<6;n++){const nx=nextSet();seq.push(nx.join(''));ed={i:nx[0],j:nx[1],reps:10,w:10};doneSet();rest.push(on());stopRest();document.getElementById('rest').classList.remove('on')}
  return{ss:a.ex.map(e=>e.ss||''),seq,rest,end:nextSet(),r:a.ex.map(e=>e.rest)}});
 ok(r.ss.join()==='q1,q1,'&&r.seq.join()==='00,10,01,11,20,21'&&r.rest.join()==='false,true,false,true,true,false'&&r.end===null&&r.r.join()==='60,60,60',JSON.stringify(r));
 const h=await ev(pg,async()=>{S.active=null;const it=(id,o)=>Object.assign(newItem(id),{sets:2,rest:60},o);await startItems('СС',[it('bench',{ss:'q1'}),it('row',{ss:'q1'}),it('squat',{ss:'zz'})],null);const a=S.active;a.cur=0;const t1=document.getElementById('woSS');
  ed={i:0,j:0,reps:10,w:10};doneSet();const nx=curSet();return{tip:t1&&t1.textContent,lone:a.ex[2].ss||'',cur:a.cur,nx:nx.join(''),tip2:!!document.getElementById('woSS')}});
 ok(h.tip&&h.tip.includes('Суперсет')&&h.lone===''&&h.cur===null&&h.nx==='10'&&h.tip2,JSON.stringify(h))});

await test('5.71: итоги слайдами: листаются, считают поднятое и мышцы, открываются из итогов тренировки',async pg=>{
 const r=await ev(pg,()=>{const t=today(),s=(n,w)=>Array.from({length:n},()=>({reps:10,w}));S.hist=[{date:dShift(t,-3),ts:Date.now()-3*864e5,dur:1800,cx:'c9',title:'Верх',ex:[{id:'bbbench',kind:'reps',sets:s(3,20)}]},
   {date:t,ts:Date.now(),dur:2400,cx:'c9',title:'Верх',note:'секрет',ex:[{id:'bbbench',kind:'reps',sets:s(4,20)},{id:'curl',kind:'reps',sets:s(3,10)},{id:'bike',kind:'cardio',km:5,sets:[{reps:20}]}]}];save();
  const rec=S.hist[1],D=slData(rec,[{n:'Жим штанги лёжа',t:'20 кг'}]),L=slList(D),L0=slList(slData({date:t,ts:Date.now(),dur:600,title:'Вело',ex:[{id:'bike',kind:'cardio',sets:[{reps:10}]}]},[]));
  return{v:D.V.v,vr:recVol(rec).v,best:D.best.n,bt:D.best.t,cmp:D.cmp,wk:D.wk,mus:D.mus[0][0],n:L.length,n0:L0.length,car:D.L[2].t,list:D.L.length}});
 ok(r.v===r.vr&&r.v>0&&r.best==='Жим штанги лёжа'&&r.bt==='10 × 20 кг'&&r.cmp>0&&r.wk===2&&r.mus==='chest'&&r.n===5&&r.n0===2&&r.car.includes('20 мин')&&r.car.includes('5 км')&&r.list===3,JSON.stringify(r));
 await ev(pg,()=>histView(1));await pg.click('#sheetIn #wfSl');await pg.waitForSelector('#sld.on');ok(await pg.locator('#sld .slp i.on').count()===1,'не первый слайд');
 const tap=x=>pg.mouse.click(x,700);await tap(300);await tap(300);ok(await pg.getAttribute('#sld .sls','data-sli')==='2','не листается вперёд');ok((await pg.textContent('#sld')).includes('Жим штанги лёжа'),'нет главного упражнения');
 await tap(90);{const i=await pg.getAttribute('#sld .sls','data-sli');ok(i==='1','не листается назад: слайд '+i+', под пальцем '+await ev(pg,()=>{const e=document.elementFromPoint(90,700);return(e.id||e.className||e.nodeName)+', ширина '+$('sld').clientWidth}))}ok((await pg.textContent('#sld')).includes('Поднято всего'),'нет слайда «поднято»');
 await tap(300);await tap(300);await tap(300);await tap(300);ok(await pg.getAttribute('#sld .sls','data-sli')==='4'&&await pg.isVisible('#sld #slShare'),'нет последнего слайда');
 await pg.click('#sld #slShare');ok(await pg.isVisible('#sheetIn #slPrev'),'нет окна с картинкой');await ev(pg,()=>closeSheet());await pg.click('#sld #slDone');ok(!(await pg.isVisible('#sld')),'слайды не закрылись')});
await test('5.71: «Поделиться» рисует картинку без личного и отдаёт её системному окну или файлом',async pg=>{
 const r=await ev(pg,async()=>{const t=today(),s=(n,w)=>Array.from({length:n},()=>({reps:10,w}));const rec={date:t,ts:Date.now(),dur:2400,title:'Верх тела',note:'секрет',hrAvg:150,ex:[{id:'bbbench',kind:'reps',sets:s(4,20)}]};S.hist=[rec];S.profile.name='Имярек';save();
  const texts=[];const ft=CanvasRenderingContext2D.prototype.fillText;CanvasRenderingContext2D.prototype.fillText=function(x){texts.push(String(x));return ft.apply(this,arguments)};const c=slCanvas(rec,[{n:'Жим',t:'20 кг'}]);CanvasRenderingContext2D.prototype.fillText=ft;
  const url=c.toDataURL('image/png');let shared=null;navigator.canShare=()=>true;navigator.share=async d=>{shared={n:d.files[0].name,ty:d.files[0].type,sz:d.files[0].size}};const how=await shImg(url,'nookfit-x.png','t');
  navigator.canShare=undefined;let dl='';const oc=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){dl=this.download};const how2=await shImg(url,'nookfit-y.png','t');HTMLAnchorElement.prototype.click=oc;
  let nat=null;window.Capacitor={isNativePlatform:()=>true,Plugins:{Filesystem:{writeFile:async o=>{nat={p:o.path,d:o.directory,b:o.data.slice(0,8)};return{uri:'file:///c/'+o.path}}},Share:{share:async o=>{nat.f=o.files}}}};const how3=await shImg(url,'nookfit-z.png','t');delete window.Capacitor;
  const all=texts.join('|');return{w:c.width,h:c.height,png:url.startsWith('data:image/png'),all,how,shared,how2,dl,how3,nat}});
 ok(r.w===1080&&r.h===1350&&r.png&&r.all.includes('Верх тела')&&r.all.includes('Жим штанги лёжа')&&r.all.includes('Рекорды')&&!r.all.includes('секрет')&&!r.all.includes('Имярек')&&!r.all.includes('150'),JSON.stringify(r.all));
 ok(r.how==='web'&&r.shared.n==='nookfit-x.png'&&r.shared.ty==='image/png'&&r.shared.sz>1000&&r.how2==='file'&&r.dl==='nookfit-y.png'&&r.how3==='app'&&r.nat.p==='nookfit-z.png'&&r.nat.d==='CACHE'&&r.nat.b==='iVBORw0K'&&r.nat.f[0]==='file:///c/nookfit-z.png',JSON.stringify([r.how,r.shared,r.how2,r.dl,r.how3,r.nat]));
 await ev(pg,()=>histView(0));await pg.click('#sheetIn #wfShare');ok(await pg.isVisible('#sheetIn #slSend'),'кнопка «Поделиться» в итогах не работает')});

await test('Разминка и заминка: карточка в тренировке, таймер, разминочный подход, кнопка в итогах, выключатели',async pg=>{await mode(pg,'set');
 await ev(pg,()=>{S.settings.rate=false;return startItems('Тест',[{ex:'goblet',sets:2,reps:10,w:20,rest:0},{ex:'bench',sets:1,reps:10,w:16,rest:0}],null)});await pg.waitForTimeout(300);
 ok(await pg.isVisible('#wmCard [data-wm="go"]')&&/Разминка, 3 мин/.test(await pg.innerText('#wmCard')),'нет карточки разминки');
 const P=await ev(pg,()=>({w:wmPlan(S.active.ex),s:wmSet(S.active),c:wmCool(S.active.ex)}));
 ok(P.w.length===6&&P.w.every(x=>x.s===30)&&P.s&&P.s.id==='goblet'&&P.s.w>0&&P.s.w<20&&P.s.r===8&&P.c.length>=3&&P.c.length<=6,'план разминки неверный '+JSON.stringify(P));
 await pg.click('#wmCard [data-wm="go"]');ok(await pg.isVisible('#sheetIn #wmNx')&&(await pg.innerText('#wmK'))==='1 из 6','окно разминки не открылось');
 for(let i=0;i<6;i++)await pg.click('#sheetIn #wmNx');await pg.waitForTimeout(200);
 ok(await ev(pg,()=>S.active.warm===1&&!$('sheet').classList.contains('on')),'разминка не отмечена');
 ok(await pg.locator('#wmCard [data-wm="go"]').count()===0&&/Разминочный подход/.test(await pg.innerText('#wmCard')),'после разминки нет строки про разминочный подход');
 await pg.click('#wo .set[data-i="0"][data-j="0"]');await pg.click('#seOk');await pg.waitForTimeout(300);ok(await pg.locator('#wmCard').count()===0,'карточка осталась после первого подхода');
 await ev(pg,()=>finishWorkout());await pg.waitForTimeout(900);ok(await pg.isVisible('.wfin #wfCool'),'нет кнопки заминки в итогах');
 await pg.click('#wfCool');ok(await pg.isVisible('#sheetIn #wmEnd'),'заминка не открылась');await pg.click('#wmEnd');await pg.waitForTimeout(300);
 ok(await pg.isVisible('.wfin #wfCool'),'после выхода из заминки итоги не вернулись');
 await pg.click('#wfCool');const k=await ev(pg,()=>wmCool(S.hist[S.hist.length-1].ex).length);for(let i=0;i<k;i++)await pg.click('#sheetIn #wmNx');await pg.waitForTimeout(300);
 ok(await pg.isVisible('.wfin')&&await pg.locator('#wfCool').count()===0&&await ev(pg,()=>S.hist[S.hist.length-1].cool===1),'сделанная заминка не отмечена');
 /* выключатели и пропуск */
 await ev(pg,()=>{closeSheet();S.settings.warm=false;S.settings.cool=false;return startItems('Тест2',[{ex:'goblet',sets:1,reps:10,w:20,rest:0}],null)});await pg.waitForTimeout(300);
 ok(await pg.locator('#wmCard').count()===0,'разминка показана при выключенной настройке');
 await pg.click('#wo .set[data-i="0"][data-j="0"]');await pg.click('#seOk');await ev(pg,()=>finishWorkout());await pg.waitForTimeout(900);ok(await pg.isVisible('.wfin')&&await pg.locator('#wfCool').count()===0,'заминка показана при выключенной настройке');
 await ev(pg,()=>{closeSheet();S.settings.warm=true;return startItems('Тест3',[{ex:'goblet',sets:1,reps:10,w:20,rest:0}],null)});await pg.waitForTimeout(300);
 await pg.click('#wmCard [data-wm="x"]');ok(await pg.locator('#wmCard').count()===0&&await ev(pg,()=>S.active.warm===0),'крестик не убирает разминку');
 /* только кардио: разминки нет */
 await ev(pg,()=>{S.active=null;return startItems('К',[{ex:'bike',sets:1,reps:10,w:0,rest:0}],null)});await pg.waitForTimeout(300);ok(await ev(pg,()=>wmCard(S.active)===''),'разминка предложена перед кардио');
 await ev(pg,()=>{closeFull('bk');S.active=null;openStg&&show('me')});
 ok(/tg\('warm'/.test(fs.readFileSync(path.join(ROOT,'app/app.js'),'utf8'))&&/tg\('cool'/.test(fs.readFileSync(path.join(ROOT,'app/app.js'),'utf8')),'нет выключателей в настройках')});
await test('Простой режим 5.73: разделы скрываются и возвращаются, данные целы, у прежних пользователей всё показано',async pg=>{
 const nav=()=>ev(pg,()=>[...document.querySelectorAll('nav button')].filter(x=>getComputedStyle(x).display!=='none').map(x=>x.dataset.v).join());
 ok(await ev(pg,()=>!S.settings.sect)&&(await nav())==='sum,hl,home,eat,me','у прежнего пользователя что-то скрыто');
 const food0=await ev(pg,()=>JSON.stringify(foodState().days).length);
 await pg.click('nav [data-v=eat]');await ev(pg,()=>sectSet('eat',false));await pg.waitForTimeout(100);ok(await pg.isVisible('#v-sum')&&(await nav())==='sum,hl,home,me','выключенное питание осталось на экране');
 ok(await ev(pg,()=>{renderSum();const b=document.querySelector('#sumPage [data-blk=food]');return!b||getComputedStyle(b).display==='none'}),'блок питания остался на «Сводке»');
 await ev(pg,()=>qaOpen());ok(!(await pg.isVisible('#sheetIn [data-qa=food]'))&&await pg.isVisible('#sheetIn [data-qa=wo]'),'в окне «+» осталась еда');await ev(pg,()=>closeSheet());
 await pg.click('nav [data-v=me]');await pg.click('#meSet');ok((await pg.innerText('#stSect')).includes('скрыто: 1 из 5'),'в настройках нет строки разделов');
 await pg.click('#stSect');await pg.click('#sheetIn [data-sct=eat]');await pg.click('#sheetIn [data-sct=ana]');await pg.click('#sheetIn #sctOk');
 ok(await ev(pg,()=>S.settings.sect.eat===true&&S.settings.sect.ana===false)&&(await nav())==='sum,hl,home,eat,me','раздел не вернулся');
 ok(await ev(pg,()=>JSON.stringify(foodState().days).length)===food0,'данные питания изменились');
 await ev(pg,()=>sectSheet());await pg.click('#sheetIn #sctAll');ok(await ev(pg,()=>!S.settings.sect),'«Показать всё» не сбросило выбор')});

await test('Питание 5.84: «Что съесть» без алкоголя и сладкого, под приём по времени, с причиной на плитке; чип и сумма не вылезают',async pg=>{
 await ev(pg,()=>{window.T_HM='19:10';S.profile.goal='lose';const f=foodState();f.goals={kcal:2200,p:150};
  f.ref=[{id:'r1',n:'Пиво тест светлое',k:43,p:.5,f:0,c:3.5,g:430,kind:'n',ts:1},{id:'r2',n:'Шоколад тест молочный',k:540,p:7,f:31,c:56,g:50,kind:'p',ts:1},
   {id:'r3',n:'Птица тест с овощами',k:130,p:16,f:5,c:5,g:350,kind:'d',fb:2,ts:1},{id:'r4',n:'Манты тест',k:225,p:10,f:11,c:22,g:300,kind:'d',ts:1},
   {id:'r5',n:'Гречка тест отварная',k:110,p:4,f:1,c:21,g:200,kind:'p',fb:3.7,ts:1},{id:'r6',n:'Йогурт греческий тест winter edition очень длинное название',k:110,p:10,f:3,c:11,g:130,kind:'p',ts:1}];
  f.star=[{id:'s1',t:'p',n:'Пиво тест светлое',k:43,p:.5,f:0,c:3.5,g:430},{id:'s2',t:'p',n:'Йогурт греческий тест winter edition очень длинное название',k:110,p:10,f:3,c:11,g:130}];
  f.days[today()]={items:[{id:'i1',n:'Плов тест',kcal:1000,p:40,f:45,c:90,g:400,t:'13:00'}],water:0};
  [2,3,4].forEach(n=>{f.days[dAgo(n)]={items:[{id:'h'+n,n:'Гречка тест отварная',kcal:220,p:8,f:2,c:42,g:200,t:'19:00'}],water:0}});
  FD=today();FT='today';save();show('eat');renderFood()});
 const tx=await pg.innerText('#fxPick'),T=await pg.$$eval('#fxPick [data-fxp]',L=>L.map(b=>b.innerText));
 ok(!/Пиво|Шоколад/.test(tx),'алкоголь или сладкое в советах: '+tx);ok(/На ужин: до [\d\s]+ккал/.test(tx)&&/Не хватает белка 110 г/.test(tx),'нет строки про приём и нехватку: '+tx);
 ok(/Птица тест/.test(T[0])&&/Белок \+56 г/.test(T[0]),'первой должна быть птица с причиной про белок: '+T[0]);
 await pg.click('#fxMore');T.push(...await pg.$$eval('#fxPick [data-fxp]',L=>L.map(b=>b.innerText)));await ev(pg,()=>{FX_OFF=0});
 ok(T.some(t=>/Гречка тест/.test(t)&&/Часто на ужин/.test(t)),'нет причины «Часто на ужин»: '+T.join(' | ').replace(/\n/g,' / '));ok(T.every(t=>/\n[^\n]*[а-я]$/i.test(t.trim())),'плитка без причины');
 /* поздно вечером: меньше калорий и своя подпись */
 await ev(pg,()=>{window.T_HM='22:30';renderFood()});const t2=await pg.innerText('#fxPick');ok(/Поздний вечер: до 330 ккал/.test(t2)&&!/Манты/.test(t2),'поздний вечер: '+t2.replace(/\n/g,' / '));
 /* обед уже записан: в 13:30 советуем на полдник */
 await ev(pg,()=>{window.T_HM='13:30';renderFood()});ok(/На полдник/.test(await pg.innerText('#fxWhy')),'после обеда не полдник: '+await pg.innerText('#fxWhy'));
 /* длинный чип избранного не шире карточки, сумма «Съедено» слева, не под кнопкой «+» */
 const G=await ev(pg,()=>{const c=document.querySelector('[data-blk=star]').getBoundingClientRect(),L=[...document.querySelectorAll('[data-blk=star] .chip')].map(b=>b.getBoundingClientRect().right),s=document.querySelector('#fdEatSum').getBoundingClientRect();return{c:c.right,m:Math.max(...L),s:s.left}});
 ok(G.m<=G.c-8,'чип избранного вылез за карточку: '+JSON.stringify(G));ok(G.s<200,'сумма «Съедено» справа, под кнопкой «+»: '+G.s)});
await test('Питание 5.82: клетчатка, сахар и соль выключены по умолчанию, включаются в настройках, считаются из справочника',async pg=>{await mode(pg,'stg');
 await ev(pg,()=>{const f=foodState();f.days[today()]={items:[{id:'a1',n:'Чечевица варёная',g:200,kcal:224,p:16,f:1,c:40,t:'13:00'},{id:'a2',n:'Кола',g:500,kcal:210,p:0,f:0,c:53,t:'13:10'},{id:'a3',n:'Блюдо без данных',g:300,kcal:450,p:20,f:15,c:50,t:'19:00'},{id:'a4',n:'Вода',g:250,kcal:0,p:0,t:'19:05'}],water:0};save();FD=today();FT='today';show('eat');renderFood()});
 ok(await pg.locator('#nutBox').count()===0&&await ev(pg,()=>foodSum(today()).fb===undefined&&!FN.fb),'плитки видны без включения');
 await ev(pg,()=>openSettings());await pg.click('#stg [data-ntg=nut]');ok(await ev(pg,()=>S.settings.nut===true),'настройка не включилась');await ev(pg,()=>{closeFull('stg');show('eat')});
 const s=await ev(pg,()=>foodSum(today()));ok(s.fb===15.8&&s.sg===56.6&&s.sl===1&&s.un===1,'сумма дня: '+JSON.stringify(s));
 ok(await pg.locator('#nutBox [data-fnut]').count()===3&&(await pg.textContent('#nutMiss')).includes('1 записи'),'нет трёх плиток или подсказки про записи без данных');
 ok(await ev(pg,()=>{const x=foodState().days[today()].nx;return x&&x.fb===15.8&&x.un===1}),'итог дня не лёг в день для сервера');
 await pg.click('#nutBox [data-fnut=sg]');ok(await pg.isVisible('#fnut')&&(await pg.textContent('#fnBig')).trim()==='57'&&(await pg.textContent('#fnList')).includes('Кола'),'экран сахара');
 await ev(pg,()=>{FD=fxD(today(),-1);foodState().days[FD]={items:[{id:'b1',n:'Яблоко',g:100,kcal:47,p:0,c:10,t:'10:00'}],water:0};renderFnut()});ok((await pg.textContent('#fnSt')).trim()==='в норме','мало сахара считается недобором: '+await pg.textContent('#fnSt'));
 await ev(pg,()=>{FD=today();closeFull('fnut')});
 /* заполняем позицию без данных: значения живут в справочнике, запись их только показывает */
 await pg.click('#nutMiss');await pg.click('#sheetIn [data-nme]');await pg.waitForSelector('#reNut');await pg.fill('#reFb','2');await pg.fill('#reSg','3');await pg.fill('#reSl','1');await pg.click('#reOk');await pg.waitForTimeout(200);
 const r=await ev(pg,()=>refGet('Блюдо без данных'));ok(r&&r.fb===2&&r.sg===3&&r.sl===1,'справочник: '+JSON.stringify(r));
 const s2=await ev(pg,()=>foodSum(today()));ok(s2.un===0&&s2.fb===21.8&&s2.sl===4,'после заполнения: '+JSON.stringify(s2));ok(await pg.locator('#nutMiss').count()===0,'подсказка осталась');
 await ev(pg,()=>{closeSheet();foodEdit(2)});await pg.waitForSelector('#recNut');ok((await pg.textContent('#recNut')).includes('клетчатка 6 г')&&await pg.locator('#sheetIn #reFb').count()===0,'строка в записи: '+await pg.textContent('#recNut'));
 await ev(pg,()=>{closeSheet();FT='anal';renderFood()});ok(await pg.locator('#nutAnal [data-fnut]').count()===3,'нет карточки в анализе');
 /* рецепт берёт значения из продуктов */
 ok(await ev(pg,()=>{refState().unshift({id:'rc1',n:'Суп тест',k:60,p:4,f:1,c:9,g:300,kind:'d',rc:[{n:'Чечевица варёная',g:500},{n:'Морковь',g:100}],out:1000,por:3});save();const v=nutRef('Суп тест');return v.fb===4.2&&v.sl===0.27}),'рецепт: '+await ev(pg,()=>JSON.stringify(nutRef('Суп тест'))));
 await ev(pg,()=>{S.settings.nut=false;save();FT='today';renderFood()});ok(await pg.locator('#nutBox').count()===0,'после выключения плитки остались')});

await test('Питание 5.82: штрихкод приносит клетчатку, сахар и соль из Open Food Facts',async pg=>{
 await pg.route('https://world.openfoodfacts.org/**',r=>r.fulfill({contentType:'application/json',body:JSON.stringify({status:1,product:{product_name_ru:'Хлопья тест',nutriments:{'energy-kcal_100g':370,proteins_100g:8,fat_100g:2,carbohydrates_100g:78,fiber_100g:6.4,sugars_100g:21,salt_100g:0.85}}})}));
 await ev(pg,()=>{S.settings.nut=true;show('eat');fxCode('4600000000017','ref')});await pg.waitForSelector('#rcNut');
 const r=await ev(pg,()=>refState().find(x=>x.bc==='4600000000017'));ok(r.fb===6.4&&r.sg===21&&r.sl===0.9,'позиция: '+JSON.stringify(r));ok((await pg.textContent('#rcNut')).includes('клетчатка 6,4 г'),'карточка: '+await pg.textContent('#rcNut'))});

await test('Питание 5.82: голодание считается по времени записей, выключено по умолчанию и при беременности',async pg=>{
 await pg.clock.install({time:new Date(2026,11,23,16,40)});await pg.reload();await pg.waitForTimeout(400);
 await ev(pg,()=>{window.T_NOASK=true;window.STG_ALL=true;S.settings.quickSet=false;const f=foodState(),it=(t,k)=>({id:uid(),n:'Еда',g:100,kcal:k,p:5,t});f.days[today()]={items:[it('12:10',400),it('15:40',600),it('16:00',2)],water:0};f.days[fxD(today(),-1)]={items:[it('13:00',500),it('19:40',700)],water:0};save();FD=today();FT='today';show('eat');renderFood()});
 ok(await pg.locator('#fastCard').count()===0,'карточка видна без включения');
 await ev(pg,()=>openSettings());await pg.click('#stg [data-ntg=fast]');ok(await ev(pg,()=>S.settings.fast.on===true&&S.settings.fast.h===16),'настройка не включилась');await ev(pg,()=>{closeFull('stg');show('eat')});
 let t=await pg.textContent('#fastCard');ok(t.includes('Окно еды до 20:00')&&t.includes('осталось 3 ч 20 мин')&&t.includes('без еды 1 ч'),'карточка в окне: '+t);
 ok(await ev(pg,()=>fastDay(today())===990),'часы без еды за ночь: '+await ev(pg,()=>fastDay(today())));
 await pg.click('#fastCard');ok((await pg.textContent('#fsW')).includes('16 ч'),'неделя в окне');await pg.click('#sheetIn [data-fsh="14"]');ok(await ev(pg,()=>S.settings.fast.h===14),'режим не сменился');ok((await pg.textContent('#fsE')).includes('22:00'),'конец окна');
 await ev(pg,()=>{closeSheet();S.settings.fast.h=16;save()});await pg.clock.setFixedTime(new Date(2026,11,23,23,10));await ev(pg,()=>renderFood());
 t=await pg.textContent('#fastCard');ok(t.includes('Голодание')&&t.includes('без еды 7 ч 30 мин из 16 ч')&&t.includes('окно в 12:00'),'карточка ночью: '+t);
 await ev(pg,()=>{foodDay(today()).items.push({id:'z9',n:'Пицца',g:200,kcal:500,p:20,t:'22:30'});save();renderFood()});ok((await pg.textContent('#fastCard')).includes('вне окна: 22:30'),'еда вне окна не отмечена');
 await ev(pg,()=>{S.profile.sex='f';const c=cycSet();c.mode='preg';c.due=fxD(today(),120);save();renderFood()});ok(await pg.locator('#fastCard').count()===0&&await ev(pg,()=>!fastOn()&&!!fastBan()),'при беременности карточка осталась')});

/* ---------- 5.83: бережный режим ---------- */
const careHist=`var cur=weekStart(today()),wk=(n,o)=>{const d=new Date(cur+'T12:00');d.setDate(d.getDate()-7*n+(o||1));return ds(d)},rec=d=>({id:'h'+d,ts:new Date(d+'T12:00').getTime(),date:d,title:'Тест',dur:1800,cx:'c1',ex:[{id:'squat',kind:'reps',target:12,sets:[{reps:12,w:0,done:true}]}]});`;
await test('Бережный режим 5.83: «Без прыжков» помечает упражнения и предлагает замены в комплексах',async pg=>{await mode(pg,'stg');
 let r=await ev(pg,()=>({a:invLimit(EX('pushup')).includes('Без прыжков'),card:!!document.querySelector('#careCard')}));ok(!r.a,'пометка есть без включения');
 r=await ev(pg,()=>{S.settings.noJump=true;S.med.limits=[];const c=S.cx.find(c=>c.id==='c1');c.items=[newItem('pushup'),newItem('jacks'),newItem('squat')];save();
  return{p:invLimit(EX('pushup')),k:invLimit(EX('kneepush')),j:invLimit(EX('jacks')),d:invLimit(EX('dips')),b:invLimit(EX('x_burpees')),ok:planOk(EX('pushup'),3),kok:planOk(EX('kneepush'),3)}});
 ok(r.p.includes('Без прыжков')&&r.j.length&&r.b.length,'отжимания и прыжки не помечены '+JSON.stringify(r));ok(!r.k.length&&!r.d.length,'щадящие варианты помечены');ok(!r.ok&&r.kok,'автоплан берёт отжимания от пола');
 await ev(pg,()=>careNjReview());await pg.waitForSelector('#cnjY');ok((await pg.textContent('#sheetIn')).includes('Отжимания с колен'),'нет замены в окне');await pg.click('#cnjY');
 const it=await ev(pg,()=>S.cx.find(c=>c.id==='c1').items.map(i=>[i.ex,EX(i.ex).t,invLimit(EX(i.ex)).length]));ok(it[0][0]==='kneepush'&&it[1][0]!=='jacks'&&it[1][1]==='cardio'&&!it[1][2]&&it[2][0]==='squat','замены: '+it);
 await ev(pg,()=>{S.settings.noJump=false;save();openSettings()});await pg.click('#stg [data-tg=noJump]');ok(await ev(pg,()=>S.settings.noJump===true),'переключатель в настройках не включил');
 await pg.click('#stg [data-tg=careDl]');ok(await ev(pg,()=>S.settings.careDl===false),'«Лёгкая неделя» не выключилась с первого нажатия')});

await test('Бережный режим 5.83: пауза бережёт серию, глушит напоминания, после болезни старт легче',async pg=>{
 let r=await ev(pg,h=>{eval(h);S.profile.freq=1;S.hist=[rec(wk(4)),rec(wk(3)),rec(today())];save();const a=streaks().cur;S.settings.care={pz:[{f:wk(2),t:wk(1),why:'trip',rem:1}]};save();
  return{a,b:streaks().cur,in:carePz(wk(2,3)),out:carePz(wk(3)),now:!!carePause()}},careHist);
 ok(r.a===1&&r.b===3,'серия с паузой: '+JSON.stringify(r));ok(r.in&&!r.out&&!r.now,'дни паузы определены неверно');
 await ev(pg,()=>{show('home');homeMenu()});await pg.click('#sheetIn [data-hm=pause]');await pg.click('#sheetIn [data-cpw=trip]');await pg.click('#sheetIn [data-cpl="3"]');await pg.click('#cpzGo');
 r=await ev(pg,()=>({p:carePause(),t:dAgo(-2),card:(document.querySelector('#careBox_home')||{}).textContent||''}));ok(r.p&&r.p.t===r.t&&r.p.why==='trip'&&r.p.rem===1,'пауза не записалась '+JSON.stringify(r.p));ok(r.card.includes('Пауза по')&&r.card.includes('сохранена'),'карточка паузы: '+r.card);
 r=await ev(pg,async()=>{const log={c:[],s:[]};window.Capacitor={Plugins:{LocalNotifications:{checkPermissions:async()=>({display:'granted'}),requestPermissions:async()=>({display:'granted'}),getPending:async()=>({notifications:[{id:101},{id:300},{id:900}]}),cancel:async o=>{log.c.push(...o.notifications.map(n=>n.id))},schedule:async o=>{log.s.push(...o.notifications.map(n=>n.id))}}}};
  try{await setupRemind()}finally{delete window.Capacitor}return log});
 ok(r.c.includes(101)&&r.c.includes(300)&&!r.c.includes(900),'напоминания не сняты: '+r.c);ok(r.s.length===1&&r.s[0]===480,'лишние уведомления на паузе: '+r.s);
 await pg.click('#careBox_home [data-care=back]');await pg.click('#cpzEnd');ok(await ev(pg,()=>!carePause()&&carePzList().length===1),'пауза не снялась');
 const before=await ev(pg,()=>{S.hist=[];S.settings.care={pz:[{f:dAgo(5),t:dAgo(1),why:'sick',rem:1,soft:1}]};save();return JSON.stringify(S.cx.find(c=>c.id==='c1').items)});
 await ev(pg,()=>{startCx('c1')});await pg.waitForTimeout(300);
 r=await ev(pg,()=>{const c=S.cx.find(c=>c.id==='c1'),a=S.active;return{care:a&&a.care,light:a&&a.light,plan:JSON.stringify(c.items),diff:a.ex.some((e,k)=>{const i=c.items[k];return e.sets[0]&&(e.sets[0].w<i.w||e.sets[0].reps<i.reps)}),sets:a.ex.every((e,k)=>e.sets.length===c.items[k].sets)}});
 ok(r.care==='sick'&&r.light,'нет отметки «после болезни» '+JSON.stringify(r));ok(r.plan===before,'план изменился');ok(r.diff&&r.sets,'после болезни должно быть на шаг легче без урезания подходов')});

await test('Бережный режим 5.83: лёгкая неделя предлагается после 5 недель подряд и облегчает тренировки',async pg=>{
 let r=await ev(pg,h=>{eval(h);window.healthReport=()=>({cards:[],tips:[],ready:{v:35,t:''}});S.hist=[1,2].map(n=>rec(wk(n)));save();const a=!!careDlOffer();S.hist=[1,2,3,4,5].map(n=>rec(wk(n)));save();show('home');
  return{a,n:careWeeks(),card:(document.querySelector('#careBox_home')||{}).textContent||''}},careHist);
 ok(!r.a,'предложил после двух недель');ok(r.n===5&&r.card.includes('лёгкую неделю'),'нет предложения: '+JSON.stringify(r));
 const before=await ev(pg,()=>JSON.stringify(S.cx.find(c=>c.id==='c1').items));await pg.click('#careBox_home [data-care=dlon]');
 ok(await ev(pg,()=>careLight()&&document.querySelector('#careBox_home').textContent.includes('Лёгкая неделя')),'неделя не включилась');
 await ev(pg,()=>{startCx('c1')});await pg.waitForTimeout(300);ok(await pg.locator('#lgY:visible').count()===0,'спросил про готовность поверх лёгкой недели');
 r=await ev(pg,()=>{const c=S.cx.find(c=>c.id==='c1'),a=S.active;return{care:a&&a.care,plan:JSON.stringify(c.items),less:a.ex.some((e,k)=>e.sets.length<c.items[k].sets),tg:a.ex.every((e,k)=>e.kind==='cardio'||e.target===c.items[k].reps)}});
 ok(r.care==='dl'&&r.less&&r.tg,'тренировка не облегчилась: '+JSON.stringify(r));ok(r.plan===before,'план комплекса изменился');
 r=await ev(pg,()=>{S.active=null;save();show('home');document.querySelector('#careBox_home [data-care=dloff]').click();const off=!careLight()&&!careDlOffer();S.settings.care={};S.settings.careDl=false;save();return{off,sw:!careDlOffer()}});
 ok(r.off,'после отмены снова предлагает на этой же неделе');ok(r.sw,'выключатель в настройках не действует')});

await test('Отдых 5.89: окно и фон светлеют к концу, подпись «Дальше» берёт новый вес, подсказка не под окном, пульс один',async pg=>{
 await ev(pg,()=>{S.settings.rate=false;startItems('Тест',[{ex:'bench',sets:3,reps:12,w:17,rest:90,step:1}],null)});await pg.waitForTimeout(250);await mark(pg);if(await pg.isVisible('#seOk'))await pg.click('#seOk');ok(await pg.isVisible('#rest'),'отдых не пошёл');
 const al=()=>ev(pg,()=>{tickRest();const cs=getComputedStyle(document.getElementById('rest'));return[+cs.getPropertyValue('--rd'),+cs.getPropertyValue('--rb')]});
 const a=await al();await ev(pg,()=>{rest.end=Date.now()+45000});const b=await al();await ev(pg,()=>{rest.end=Date.now()+2000});const c=await al();
 ok(a[0]>=.45&&a[1]>=.88,'в начале отдых не тёмный: '+a);ok(b[0]<a[0]-.15&&b[1]<a[1]-.15,'к середине не посветлело: '+b);ok(c[0]<=.05&&c[1]<=.5,'к концу не посветлело: '+c);
 await ev(pg,()=>{S.active.ex[0].sets.forEach(s=>{if(!s.done)s.w=24});renderWo()});const t=await pg.innerText('#rNextBox');ok(/24 кг/.test(t)&&!/17/.test(t),'подпись «Дальше» со старым весом: '+t);
 const g=await ev(pg,()=>{const q=s=>document.querySelector(s).getBoundingClientRect(),cu=q('#woCue'),bx=q('#rest .rbox');return{gap:bx.top-cu.bottom,hr:getComputedStyle(document.querySelector('#woStage .wohr')).display}});
 ok(g.gap>=0,'подсказка заходит под окно отдыха: '+g.gap);ok(g.hr==='none'&&await pg.isVisible('#rest .hrp'),'пульс показан дважды или не показан');
 await pg.click('#rSkip');ok(await ev(pg,()=>getComputedStyle(document.querySelector('#woStage .wohr')).display!=='none'),'после отдыха пульс не вернулся')});

await test('Отдых 5.89: «+15» и «−15» переносят уведомление о конце отдыха, «Пропустить» и конец тренировки его отменяют',async pg=>{
 await ev(pg,()=>{window.NL=[];window.Capacitor={Plugins:{LocalNotifications:{cancel:()=>{NL.push(['c']);return Promise.resolve()},schedule:o=>{const n=o.notifications[0];NL.push(['s',Math.round((n.schedule.at-Date.now())/1000),n.body]);return Promise.resolve()},createChannel:()=>Promise.resolve(),checkPermissions:()=>Promise.resolve({display:'granted'}),requestPermissions:()=>Promise.resolve({display:'granted'})}}};
  S.settings.sound=true;S.settings.rate=false;startItems('Тест',[{ex:'bench',sets:3,reps:12,w:17,rest:90,step:1}],null)});await pg.waitForTimeout(250);await mark(pg);if(await pg.isVisible('#seOk'))await pg.click('#seOk');
 const last=()=>ev(pg,()=>NL[NL.length-1]),near=(v,x)=>Math.abs(v-x)<=1;let l=await last();ok(l[0]==='s'&&near(l[1],90)&&/Жим/.test(l[2]),'уведомление не поставлено на 90 с: '+l);
 await pg.click('#rPlus');await pg.click('#rPlus');l=await last();ok(l[0]==='s'&&near(l[1],120)&&/Жим/.test(l[2]),'после «+15» дважды уведомление не на 120 с: '+l);
 ok(await ev(pg,()=>{const k=NL.length-1;return NL[k-1][0]==='c'}),'старое уведомление не отменено перед новым');
 await pg.click('#rMinus');l=await last();ok(l[0]==='s'&&near(l[1],105),'после «−15» уведомление не на 105 с: '+l);
 await ev(pg,()=>{rest.end=Date.now()-4000});await pg.waitForTimeout(600);ok((await pg.innerText('#rLeft')).startsWith('+'),'нет счёта сверх плана');
 await pg.click('#rPlus');l=await last();ok(l[0]==='s'&&near(l[1],15)&&/0:1[45]/.test(await pg.innerText('#rLeft'))&&/Пропустить/.test(await pg.innerText('#rSkip')),'«+15» после конца отдыха не дал новые 15 с: '+l);
 await pg.click('#rSkip');l=await last();ok(l[0]==='c','«Пропустить» не отменил уведомление: '+l);
 await mark(pg);if(await pg.isVisible('#seOk'))await pg.click('#seOk');l=await last();ok(l[0]==='s','второй отдых без уведомления');await ev(pg,()=>{S.active=null;save();stopRest();closeWorkout()});l=await last();ok(l[0]==='c','конец тренировки во время отдыха не отменил уведомление: '+l)});

await test('Отдых 5.89: плитка отдыха первой в ленте, окно сворачивается и не блокирует кнопки, по плитке открывается обратно',async pg=>{
 await ev(pg,()=>{S.settings.rate=false;startItems('Тест',[{ex:'bench',sets:3,reps:12,w:17,rest:90,step:1},{ex:'triceps',sets:2,reps:10,w:12,rest:60,step:1}],null)});await pg.waitForTimeout(250);
 ok(!(await pg.isVisible('#woRestT')),'плитка отдыха видна без отдыха');await mark(pg);if(await pg.isVisible('#seOk'))await pg.click('#seOk');await pg.waitForTimeout(300);
 ok(await pg.isVisible('#rest .rbox')&&await pg.isVisible('#woRestT'),'нет окна или плитки отдыха');ok(await ev(pg,()=>document.querySelector('#woStage .worgt').firstElementChild.id==='woRestT'),'плитка отдыха не первая в ленте');ok(/1:[23]\d/.test(await pg.innerText('#woRestT')),'на плитке нет таймера: '+await pg.innerText('#woRestT'));
 /* окно не закрывает кнопки слева и ленту справа, и они нажимаются при открытом окне */
 const g=await ev(pg,()=>{const q=s=>document.querySelector(s).getBoundingClientRect(),b=q('#rest .rbox');return{l:b.left-q('#woStage .wolft').right,r:q('#woStage .worgt').left-b.right}});ok(g.l>=0&&g.r>=0,'окно отдыха закрывает боковые кнопки: '+JSON.stringify(g));
 const c0=await pg.innerText('#woCue');await pg.click('#woTip');ok(await pg.innerText('#woCue')!==c0,'«Совет» не нажимается при открытом отдыхе');
 await pg.click('#rMin');ok(!(await pg.isVisible('#rest .rbox'))&&await pg.isVisible('#woRestT')&&await pg.isVisible('#woGo'),'окно не свернулось в плитку или нет кнопки «Начать подход»');
 await pg.click('#woStage .wth[data-cur="1"]');await pg.waitForTimeout(200);ok(/Трицепс|трицепс|Француз|разгиб/i.test(await pg.innerText('#wo .woinf h2'))&&await pg.isVisible('#woRestT')&&await ev(pg,()=>rest.end>Date.now()&&!!S.active.rest),'переход к другому упражнению сбил отдых');
 await pg.click('#woStage .wth[data-cur="0"]');await pg.waitForTimeout(200);await pg.click('#wo .wor.cur [data-wed]');ok(await pg.isVisible('#sheet'),'при свёрнутом отдыхе не открывается правка подхода');await ev(pg,()=>closeSheet());
 await pg.click('#woRestT');ok(await pg.isVisible('#rest .rbox'),'плитка не открыла окно отдыха');await pg.click('#woRestT');ok(!(await pg.isVisible('#rest .rbox')),'плитка не свернула окно');
 await ev(pg,()=>{rest.end=Date.now()-3000});await pg.waitForTimeout(600);ok(await ev(pg,()=>document.getElementById('woRestT').classList.contains('over'))&&(await pg.innerText('#woRestT')).includes('+'),'плитка не показывает, что отдых вышел');
 await pg.click('#woRestT');await pg.click('#rSkip');ok(!(await pg.isVisible('#woRestT'))&&!(await pg.isVisible('#rest')),'после «Дальше» плитка осталась');
 await mark(pg);if(await pg.isVisible('#seOk'))await pg.click('#seOk');await pg.waitForTimeout(300);ok(await pg.isVisible('#rest .rbox'),'новый отдых не открылся окном')});
await test('Отдых 5.89: ушёл на другую вкладку во время отдыха, уведомление о конце не отменяется, а на экране тренировки отменяется',async pg=>{
 await ev(pg,()=>{window.NL=[];window.Capacitor={Plugins:{LocalNotifications:{cancel:()=>{NL.push('c');return Promise.resolve()},schedule:()=>{NL.push('s');return Promise.resolve()},createChannel:()=>Promise.resolve(),checkPermissions:()=>Promise.resolve({display:'granted'}),requestPermissions:()=>Promise.resolve({display:'granted'})}}};
  S.settings.sound=true;S.settings.rate=false;startItems('Тест',[{ex:'bench',sets:3,reps:12,w:17,rest:90,step:1}],null)});await pg.waitForTimeout(250);await mark(pg);if(await pg.isVisible('#seOk'))await pg.click('#seOk');
 ok(await ev(pg,()=>NL[NL.length-1]==='s'),'уведомление не поставлено');await pg.click('#woClose');await pg.click('nav [data-v=eat]');ok(await pg.isVisible('#v-eat')&&!(await pg.isVisible('#wo')),'не ушли на вкладку питания');
 await ev(pg,()=>{rest.end=Date.now()-500});await pg.waitForTimeout(700);ok(await ev(pg,()=>rest.over&&NL[NL.length-1]==='s'),'на другой вкладке уведомление о конце отдыха отменено');ok(/Отдых закончен/.test(await pg.innerText('.toast')),'на другой вкладке нет подсказки, что отдых закончен');
 await ev(pg,()=>openWorkout());await pg.waitForTimeout(300);ok(await pg.isVisible('#rest .rbox')&&(await pg.innerText('#rLeft')).startsWith('+'),'после возврата нет окна отдыха со счётом сверх плана');await pg.click('#rSkip');
 await mark(pg);if(await pg.isVisible('#seOk'))await pg.click('#seOk');await ev(pg,()=>{rest.end=Date.now()-500});await pg.waitForTimeout(700);ok(await ev(pg,()=>NL[NL.length-1]==='c'),'на экране тренировки лишнее уведомление не отменено');
 await ev(pg,()=>{S.active=null;save();stopRest();closeWorkout()});ok(await ev(pg,()=>NL[NL.length-1]==='c'),'после конца тренировки уведомление осталось')});

/* ---------- 5.87: подробная справка ---------- */
await test('Справка 5.87: разделы нажимаются, внутри описание, шаги и кнопки перехода',async pg=>{
 await ev(pg,()=>sumHelp());ok(await pg.locator('#sheetIn [data-hlp]').count()===9,'разделов справки не 9');
 const bad=await ev(pg,()=>HELP.filter(t=>!t.d||t.h.length<3||!t.a.length||t.a.some(a=>typeof a[1]!=='function')).map(t=>t.k));ok(!bad.length,'неполные разделы: '+bad);
 await pg.click('#sheetIn [data-hlp=eat]');let tx=await pg.innerText('#sheetIn');ok(tx.includes('Как пользоваться')&&tx.includes('Справочник')&&!tx.includes('названия и калорий'),'нет страницы «Питание»');
 await pg.click('#hlpBack');ok((await pg.innerText('#sheetIn')).includes('Как всё устроено'),'назад к разделам не работает');
 for(const[k,v]of[['sum','sum'],['hl','hl'],['home','home'],['eat','eat'],['me','me']]){await ev(pg,k=>{show(k==='sum'?'home':'sum');sumHelp();helpOpen(k)},k);await pg.click('#sheetIn [data-hla="0"]');ok(await pg.isVisible('#v-'+v)&&!(await ev(pg,()=>$('sheet').classList.contains('on'))),'кнопка не открыла раздел '+k)}
 await ev(pg,()=>{sumHelp();helpOpen('home')});await pg.click('#sheetIn [data-hla="1"]');ok((await pg.innerText('#sheetIn')).length>20&&await ev(pg,()=>$('sheet').classList.contains('on')),'мастер плана не открылся');
 await ev(pg,()=>{sumHelp();helpOpen('cam')});await pg.click('#sheetIn [data-hla="0"]');ok((await pg.innerText('#sheetIn')).includes('Что проверяем'),'выбор упражнения для камеры не открылся');
 await ev(pg,()=>{sumHelp();helpOpen('ai')});await pg.click('#sheetIn [data-hla="0"]');ok(await pg.isVisible('#cloudBox'),'«Облако и ИИ» не открылось');
 await ev(pg,()=>{sumHelp();helpOpen('hl')});await pg.click('#sheetIn [data-hla="1"]');ok(await pg.isVisible('#stg')&&/Мои устройства/.test(await pg.innerText('#stg'))&&await pg.isVisible('#stg #devAdd'),'«Устройства» не открылись');await ev(pg,()=>closeFull('stg'));
 await ev(pg,()=>{sumHelp();helpOpen('lay')});await pg.click('#sheetIn [data-hla="0"]');ok((await pg.innerText('#sheetIn')).includes('Страница «Сводка»'),'настройка страницы не открылась');
 await ev(pg,()=>{S.settings.debug=false;helpBug()});await pg.click('#sheetIn [data-hla="0"]');ok(await ev(pg,()=>S.settings.debug===true)&&(await pg.innerText('#sheetIn')).includes('Отправить журнал'),'журнал не включился из инструкции');await ev(pg,()=>{S.settings.debug=false;save();dbgSync()});
 await ev(pg,()=>{closeSheet();meGrp='help';show('me')});await pg.click('#helpBox [data-help=glos]');ok((await pg.innerText('#sheetIn')).includes('Словарик'),'словарик из «Помощи» не открылся');
 ok(await ev(pg,()=>{const d=document.createElement('div');d.innerHTML=aboutHtml(MET_ABOUT.steps);return d.querySelectorAll('.hlpL').length>=2&&Object.keys(MET_ABOUT).every(k=>aboutHtml(MET_ABOUT[k]).length>MET_ABOUT[k].length)}),'«О показателе» не разбито на пункты');
 await ev(pg,()=>hrHelp());ok(await pg.locator('#sheetIn .hlpL').count()===3&&await pg.isVisible('#hrGo'),'шаги подключения пульса не показаны');
 await ev(pg,()=>{closeSheet();sumHelp();helpOpen('me')});await pg.click('#sheetIn [data-hla="1"]');ok(await ev(pg,()=>$('stg').classList.contains('on')),'настройки не открылись')});

await test('Секунды 5.91: «+» и «−» у упражнения на время меняют по 1 секунде, при удержании число бежит само и разгоняется',async pg=>{
 await ev(pg,()=>{S.active={date:today(),start:Date.now(),cx:null,title:'Т',ex:[{id:'plank',kind:'time',target:51,rest:0,sets:[{reps:51,w:0,done:false}]}]};openWorkout();openSet(0,0,true)});
 const v=async()=>+(await pg.innerText('#seReps'));const P='#sheetIn [data-k=reps][data-d="1"]',M='#sheetIn [data-k=reps][data-d="-1"]';
 await pg.click(P);ok(await v()===52,'плюс не на 1: '+await v());await pg.click(M);await pg.click(M);ok(await v()===50,'минус не на 1: '+await v());
 const b=await pg.locator(P).boundingBox();await pg.mouse.move(b.x+b.width/2,b.y+b.height/2);await pg.mouse.down();await pg.waitForTimeout(1000);await pg.mouse.up();const h=await v();
 ok(h>=53&&h<=58,'удержание 1 с должно прибавить несколько секунд по одной: '+h);await pg.waitForTimeout(300);ok(await v()===h,'после отпускания число продолжило расти или нажатие засчиталось дважды');
 await pg.mouse.down();await pg.waitForTimeout(3000);await pg.mouse.up();const g=await v();ok(g>=h+30&&g%5===0,'долгое удержание не разогналось до шага 5: '+h+' → '+g);
 await pg.click(P);ok(await v()===g+1,'после удержания одиночное нажатие не на 1')});
await test('Сводка о здоровье 5.92: «требуют внимания» и «в норме» нажимаются и оставляют в ленте свою группу',async pg=>{
 await ev(pg,()=>{const h=hcState();h.on=true;h.steps=[];h.sleep=[];for(let i=0;i<14;i++){h.steps.push({d:dAgo(i),v:i<7?4000:9000});h.sleep.push({d:dAgo(i),min:i<7?470:400})}openTrends()});
 const all=await pg.locator('#met .trc').count(),bad=await pg.locator('#met .trc[data-trg=bad]').count(),good=all-bad;ok(bad>0&&good>0,'нет обеих групп: '+bad+'/'+good);
 ok((await pg.innerText('#met [data-trf=bad]')).startsWith(bad+' ')&&(await pg.innerText('#met [data-trf=good]')).startsWith(good+' '),'числа на кнопках не совпали с лентой');
 await pg.click('#met [data-trf=bad]');ok(await pg.locator('#met .trc:visible').count()===bad&&await pg.locator('#met .trc[data-trg=good]:visible').count()===0,'группа «требуют внимания» не отобрана');ok(await pg.isVisible('#trfAll'),'нет «Показать все»');
 await pg.click('#met [data-trf=good]');ok(await pg.locator('#met .trc:visible').count()===good&&await pg.locator('#met .trc[data-trg=bad]:visible').count()===0,'группа «в норме» не отобрана');
 await pg.click('#met [data-trf=good]');ok(await pg.locator('#met .trc:visible').count()===all&&!(await pg.isVisible('#trfAll')),'повторное нажатие не вернуло все');
 await pg.click('#met [data-trf=bad]');await pg.click('#trfAll');ok(await pg.locator('#met .trc:visible').count()===all,'«Показать все» не вернуло ленту');
 await pg.click('#met [data-trf=bad]');await pg.click('#met .trc:visible');ok(!(await pg.innerText('#met')).includes('Сводка о здоровье'),'из отобранной строки показатель не открылся')});

await test('гравитрон: вес — помощь, меньше значит тяжелее',async pg=>{await mode(pg,'set');
 const r=await ev(pg,()=>({eq:EQUIP.grav,found:libFilter(allEx(),{q:'гравитрон',fav:false,mine:false,t:[],m:[],eq:[]}).map(e=>e.id),it:newItem('gpull'),line:itemLine({ex:'gpull',sets:3,reps:8,w:-30,rest:90})}));
 ok(r.eq==='Гравитрон','нет гравитрона в оборудовании');ok(['gpull','gchin','gdips'].every(x=>r.found.includes(x)),'поиск «гравитрон» не нашёл упражнения: '+r.found);
 ok(r.it.w<0&&r.it.step===5,'новое упражнение без помощи по умолчанию: '+JSON.stringify(r.it));ok(r.line.includes('помощь 30 кг'),'строка комплекса: '+r.line);
 /* первая тренировка: помощь 30 кг */
 await ev(pg,()=>{S.settings.rate=false;return startItems('Грав',[{ex:'gpull',sets:1,reps:8,w:-30,rest:0,step:5}],null)});await pg.waitForTimeout(200);await pg.click('#wo .set[data-i="0"]');
 ok((await pg.innerText('#sheetIn')).includes('Помощь тренажёра'),'в окне подхода нет подписи «Помощь тренажёра»');ok((await pg.innerText('#seW')).trim()==='30','помощь показана не числом 30: '+await pg.innerText('#seW'));
 await pg.click('#sheetIn [data-k="w"][data-d="1"]');ok(await ev(pg,()=>ed.w)===-31,'«+1» не прибавил помощь');await pg.click('#sheetIn [data-k="w"][data-d="-1"]');
 await pg.click('#seOk');await ev(pg,()=>finishWorkout());await pg.waitForTimeout(900);
 const h=await ev(pg,()=>{const x=S.hist[S.hist.length-1];return{w:x.ex[0].sets[0].w,vol:recVol(x).v,tons:totals().tons,sg:suggestion({ex:'gpull',sets:1,reps:8,w:-30,rest:0,step:5}),last:lastWeight('gpull'),st:exStats('gpull')}});
 ok(h.w===-30,'в истории помощь не с минусом: '+h.w);ok(h.vol===0,'помощь попала в поднятые килограммы: '+h.vol);
 ok(h.sg&&h.sg.up&&h.sg.nw===-25&&/убавить помощь: 30 → 25/.test(h.sg.t),'подсказка не убавляет помощь: '+JSON.stringify(h.sg));ok(h.last===-30,'последний вес потерял помощь: '+h.last);
 ok(h.st.as&&h.st.w===-30&&!h.st.byW,'рекорды карточки: '+JSON.stringify([h.st.w,h.st.byW]));
 /* вторая: помощь больше (легче) рекордом не считается, меньше — считается */
 const c=await ev(pg,async()=>{await startItems('Грав',[{ex:'gpull',sets:2,reps:8,w:-40,rest:0,step:5}],null);const a=S.active.ex[0];a.sets[0].done=true;const easy=cheerFor(0,0)[0];a.sets[1].w=-20;a.sets[1].done=true;const hard=cheerFor(0,1);return{easy,hard}});
 ok(c.easy!=='🏆','больше помощи засчитано рекордом');ok(c.hard[0]==='🏆'&&c.hard[1].includes('20'),'меньше помощи не рекорд: '+c.hard);
 /* правка истории не стирает знак */
 await ev(pg,()=>{S.active=null;save();editHist(S.hist.length-1)});await pg.waitForTimeout(200);ok(await pg.inputValue('#sheetIn [data-hs="0.0.w"]')==='30','в правке истории помощь не числом 30');
 await pg.fill('#sheetIn [data-hs="0.0.w"]','25');await pg.click('#heOk');await pg.waitForTimeout(300);ok(await ev(pg,()=>S.hist[S.hist.length-1].ex[0].sets[0].w)===-25,'правка истории потеряла минус');
 /* быстрая «Запись» тоже пишет помощь с минусом */
 await ev(pg,()=>{qlPick('gpull');qlOpen(true)});await pg.waitForTimeout(200);ok((await pg.innerText('#sheetIn')).includes('помощь, кг')&&await pg.inputValue('#ql_w')==='25','в «Записи» нет поля помощи: '+await pg.inputValue('#ql_w'));
 await pg.fill('#ql_w','20');await pg.click('#qlOk');await pg.waitForTimeout(400);ok(await ev(pg,()=>S.hist[S.hist.length-1].ex[0].sets[0].w)===-20,'«Запись» сохранила помощь без минуса')});
await test('Запись 5.95: плитка в «+» пишет упражнение в историю без тренировки, выключатель прячет плитку',async pg=>{await mode(pg,'stg');
 await ev(pg,()=>qaOpen());ok(await pg.isVisible('#sheet [data-qa=log]'),'нет плитки «Запись»');await pg.click('#sheet [data-qa=log]');await pg.waitForSelector('#qlOk');
 const n0=await ev(pg,()=>S.hist.length);await ev(pg,()=>{qlPick('pushup');qlOpen(true)});
 await pg.fill('#ql_sets','2');await pg.fill('#ql_reps','19');await pg.click('#sheet [data-ql="reps,1"]');ok(await pg.inputValue('#ql_reps')==='20','«+» не прибавил повтор');
 await pg.click('#qlOk');const h=await ev(pg,()=>S.hist[S.hist.length-1]);
 ok(await ev(pg,n=>S.hist.length===n+1,n0)&&h.log===1&&h.ex[0].id==='pushup'&&h.ex[0].sets.length===2&&h.ex[0].sets[0].reps===20&&h.date===await ev(pg,()=>today()),'запись не попала в историю: '+JSON.stringify(h));
 ok(!(await ev(pg,()=>S.active)),'запись запустила тренировку');ok(!(await ev(pg,()=>woCounts(S.hist[S.hist.length-1]))),'запись пошла в цель недели');
 await ev(pg,()=>{show('me');meOpen('hist')});await pg.waitForTimeout(150);ok((await pg.innerText('#doneBox')).includes('запись без тренировки'),'в истории нет пометки «запись»');
 await ev(pg,()=>{qaOpen();qaAction('log',true)});await pg.fill('#ql_reps','0');await pg.click('#qlOk');ok(await ev(pg,n=>S.hist.length===n+1,n0)&&await pg.isVisible('#qlOk'),'ноль повторов записался');
 await ev(pg,()=>{closeSheet();openSettings()});ok(await pg.isVisible('#stQlog'),'нет выключателя «Запись»');await pg.click('#stQlog .tg');ok(await ev(pg,()=>S.settings.qlog===false),'выключатель не выключил');
 await ev(pg,()=>{closeFull('stg');qaOpen()});ok(await pg.locator('#sheet [data-qa=log]').count()===0&&await pg.locator('#sheet [data-qa=wo]').count()===1,'плитка осталась после выключения')});

await test('Запись 6.17: за прошедший день с вкладки «Сегодня», «Записать и ещё» в одну запись, упражнение в правке истории',async pg=>{
 /* прошедший день недели без плана: кнопка открывает «Запись» с этим днём */
 const d=await ev(pg,()=>{const i=dow()>0?dow()-1:null;if(i==null)return null;S.week[i]=null;S.hist=S.hist.filter(h=>h.date!==weekDates()[i]);selDay=i;save();renderHome();return weekDates()[i]});
 const day=d||await ev(pg,()=>dAgo(1));
 if(d){ok(await pg.isVisible('#nextBox [data-qld="'+d+'"]'),'на прошедшем дне без плана нет кнопки записи');await pg.click('#nextBox [data-qld="'+d+'"]')}
 else await ev(pg,x=>qlOpen(false,x),day);/* понедельник: прошедших дней на этой неделе нет, день задаём сами */
 await pg.waitForSelector('#qlOk');ok(await pg.inputValue('#qlD')===day&&(await pg.innerText('#qlDt')).trim()==='вчера','в окне не тот день: '+await pg.inputValue('#qlD'));
 const n0=await ev(pg,()=>S.hist.length),wk=await ev(pg,()=>JSON.stringify(S.week));
 await ev(pg,()=>{qlPick('pushup');qlOpen(true)});ok(await pg.inputValue('#qlD')===day,'день сбросился после выбора упражнения');
 await pg.fill('#ql_sets','2');await pg.fill('#ql_reps','12');await pg.click('#qlMore');ok(await pg.isVisible('#qlMore')&&await pg.isVisible('#qlDone'),'окно закрылось после «Записать и ещё»');
 await ev(pg,()=>{qlPick('squat');qlOpen(true)});await pg.fill('#ql_sets','3');await pg.fill('#ql_reps','15');await pg.click('#qlOk');await pg.waitForTimeout(200);
 const r=await ev(pg,x=>{const L=S.hist.filter(h=>h.date===x);return{n:S.hist.length,l:L.length,ex:L[0]&&L[0].ex.map(e=>e.id+':'+e.sets.length),log:L[0]&&L[0].log,ts:L[0]&&ds(new Date(L[0].ts)),sorted:S.hist.every((h,i)=>!i||(S.hist[i-1].ts||0)<=(h.ts||0)),open:document.getElementById('sheet').classList.contains('on')}},day);
 ok(r.n===n0+1&&r.l===1&&r.log===1&&r.ex.join()==='pushup:2,squat:3','два упражнения не легли в одну запись за прошлый день: '+JSON.stringify(r));ok(r.ts===day&&r.sorted,'время записи не в том дне или история не по порядку: '+JSON.stringify(r));ok(!r.open,'окно не закрылось после «Записать»');
 ok(await ev(pg,w=>JSON.stringify(S.week)===w,wk),'запись за прошлый день поменяла план недели');
 /* день меняется и в самом окне; будущий день не принимается */
 await ev(pg,()=>{selDay=dow();renderHome();qlOpen()});ok(await pg.inputValue('#qlD')===await ev(pg,()=>today()),'обычная «Запись» открылась не на сегодня');
 const d5=await ev(pg,()=>dAgo(5));await pg.fill('#qlD',d5);await pg.waitForTimeout(100);await pg.click('#qlOk');await pg.waitForTimeout(200);ok(await ev(pg,x=>S.hist.filter(h=>h.date===x&&h.log).length===1,d5),'день из поля даты не записался');
 /* время и «Подробнее»: длительность, калории, пульс и заметка ложатся на запись */
 const d3=await ev(pg,()=>dAgo(3));await ev(pg,x=>qlOpen(false,x),d3);ok(await pg.inputValue('#qlT')==='','у прошедшего дня подставлено время');await pg.fill('#qlT','07:30');await pg.click('#qlX summary');
 await pg.fill('#qlXd','42');await pg.fill('#qlXk','310');await pg.fill('#qlXa','121');await pg.fill('#qlXm','155');await pg.fill('#qlXn','дома утром');await pg.click('#qlOk');await pg.waitForTimeout(200);
 const x3=await ev(pg,x=>{const h=S.hist.find(h=>h.date===x&&h.log);return h&&{t:new Date(h.ts).getHours()+':'+new Date(h.ts).getMinutes(),dur:h.dur,kcal:h.kcal,man:h.kcalMan,ha:h.hrAvg,hm:h.hrMax,note:h.note}},d3);
 ok(x3&&x3.t==='7:30'&&x3.dur===2520&&x3.kcal===310&&x3.man===1&&x3.ha===121&&x3.hm===155&&x3.note==='дома утром','данные из «Подробнее» не записались: '+JSON.stringify(x3));
 /* «+» при выбранном прошедшем дне недели открывает «Запись» за этот день */
 if(d){await ev(pg,()=>{closeSheet();show('home');selDay=dow()-1;renderHome();qaAction('log',true)});ok(await pg.inputValue('#qlD')===d,'«+» не подставил выбранный день');await ev(pg,()=>{selDay=dow();renderHome();qaAction('log',true)})}
 else await ev(pg,()=>qlOpen());
 ok(await pg.inputValue('#qlD')===await ev(pg,()=>today())&&/^\d\d:\d\d$/.test(await pg.inputValue('#qlT')),'сегодняшняя «Запись» без дня или времени');await ev(pg,()=>closeSheet());
 /* правка истории: добавить и убрать упражнение */
 await ev(pg,x=>editHist(S.hist.findIndex(h=>h.date===x&&h.log)),day);await pg.waitForSelector('#heAddEx');await pg.click('#heAddEx');await pg.waitForSelector('#pkOk');
 await pg.click('#pick [data-ex="plank"]');await pg.click('#pkOk');await pg.waitForSelector('#heOk');ok(await pg.locator('#sheetIn [data-hxe]').count()===3,'упражнение не добавилось в правку');
 await pg.click('#sheetIn [data-hxe="0"]');await pg.click('#askY');await pg.waitForSelector('#heOk');await pg.click('#heOk');await pg.waitForTimeout(300);
 const e2=await ev(pg,x=>S.hist.find(h=>h.date===x&&h.log).ex.map(e=>e.id).join(),day);ok(e2==='squat,plank','после правки в записи не те упражнения: '+e2)});

await test('Комплекс 6.18: «+» → «Комплекс» → выбор → окно правки с упражнениями комплекса, в историю только после «Сохранить», время правится',async pg=>{
 const d2=await ev(pg,()=>dAgo(2)),n0=await ev(pg,()=>S.hist.length),wk=await ev(pg,()=>JSON.stringify(S.week)),c0=await ev(pg,()=>JSON.stringify(S.cx)),c=await ev(pg,()=>{const c=S.cx.find(x=>x.items.length>1);return{id:c.id,name:c.name,ex:c.items.map(i=>i.ex).join(),sets:c.items[0].sets,reps:c.items[0].reps}});
 await ev(pg,()=>{show('sum');qaOpen()});await pg.click('#sheet [data-qa=cx]');await pg.waitForSelector('#qlCx');await pg.click('#qlCx [data-qlc="'+c.id+'"]');await pg.waitForSelector('#heOk');
 ok(await pg.inputValue('#heT')===c.name&&await pg.inputValue('#heD')===await ev(pg,()=>today()),'окно правки не с комплексом на сегодня: '+await pg.inputValue('#heT'));
 ok(await pg.locator('#sheetIn [data-hxe]').count()===c.ex.split(',').length,'в окне не все упражнения комплекса');ok(await ev(pg,n=>S.hist.length===n,n0),'тренировка попала в историю до сохранения');ok(await pg.locator('#heDel').count()===0,'у несохранённой тренировки есть «Удалить»');
 await pg.fill('#heD',d2);await pg.fill('#heTm','18:20');await pg.fill('#heDur','35');await pg.click('#heOk');await pg.waitForTimeout(300);
 const r=await ev(pg,a=>{const L=S.hist.filter(h=>h.date===a[0]&&h.cx===a[1]),h=L[0];return{n:S.hist.length,l:L.length,ex:h&&h.ex.map(e=>e.id).join(),s:h&&h.ex[0].sets.length,r:h&&h.ex[0].sets[0].reps,dur:h&&h.dur,nw:h&&h._new,t:h&&new Date(h.ts).getHours()+':'+new Date(h.ts).getMinutes(),day:h&&ds(new Date(h.ts)),cnt:h&&woCounts(h),sorted:S.hist.every((h,i)=>!i||(S.hist[i-1].ts||0)<=(h.ts||0))}},[d2,c.id]);
 ok(r.n===n0+1&&r.l===1&&r.ex===c.ex&&r.dur===2100&&!r.nw,'тренировка из комплекса не сохранилась как надо: '+JSON.stringify(r));ok(r.t==='18:20'&&r.day===d2&&r.sorted&&r.cnt,'время, порядок истории или зачёт тренировки: '+JSON.stringify(r));
 ok(await ev(pg,a=>JSON.stringify(S.week)===a[0]&&JSON.stringify(S.cx)===a[1],[wk,c0]),'запись поменяла план или сам комплекс');
 /* «Отмена» ничего не оставляет; пустая тренировка без упражнений не сохраняется; выбранный прошедший день подставляется */
 await ev(pg,()=>qaAction('cx',true));await pg.click('#qlCx [data-qlc=""]');await pg.waitForSelector('#heOk');await pg.click('#heOk');ok(await pg.isVisible('#heOk')&&await ev(pg,n=>S.hist.length===n+1,n0),'тренировка без упражнений сохранилась');
 await pg.click('#heAddEx');await pg.waitForSelector('#pkOk');await pg.click('#pick [data-ex="pushup"]');await pg.click('#pkOk');await pg.waitForSelector('#heOk');await pg.click('#sheetIn [data-close]');ok(await ev(pg,n=>S.hist.length===n+1,n0)&&!(await pg.isVisible('#heOk')),'«Отмена» оставила запись');
 /* длительность можно не вписывать: считается по подходам */
 await ev(pg,()=>qaAction('cx',true));await pg.click('#qlCx [data-qlc=""]');await pg.waitForSelector('#heOk');await pg.click('#heAddEx');await pg.waitForSelector('#pkOk');await pg.click('#pick [data-ex="pushup"]');await pg.click('#pkOk');await pg.waitForSelector('#heOk');await pg.fill('#heT','Без длительности');await pg.click('#heOk');await pg.waitForTimeout(300);
 {const h=await ev(pg,()=>{const h=S.hist.find(x=>x.title==='Без длительности');return h&&{dur:h.dur,n:h.ex.length}});ok(h&&h.dur>0&&h.n===1,'тренировка с пустой длительностью не сохранилась: '+JSON.stringify(h))}
 if(await ev(pg,()=>dow()>0)){await ev(pg,()=>{show('home');selDay=dow()-1;renderHome();qaAction('cx',true)});await pg.click('#qlCx [data-qlc="'+c.id+'"]');await pg.waitForSelector('#heOk');ok(await pg.inputValue('#heD')===await ev(pg,()=>weekDates()[dow()-1]),'выбранный прошедший день не подставился');await ev(pg,()=>closeSheet())}
 await ev(pg,a=>editHist(S.hist.findIndex(h=>h.date===a[0]&&h.cx===a[1])),[d2,c.id]);await pg.fill('#heTm','06:05');await pg.click('#heOk');await pg.waitForTimeout(300);
 const t2=await ev(pg,a=>{const h=S.hist.find(h=>h.date===a[0]&&h.cx===a[1]);return new Date(h.ts).getHours()+':'+new Date(h.ts).getMinutes()+' '+ds(new Date(h.ts))},[d2,c.id]);ok(t2==='6:5 '+d2,'время в правке не поменялось: '+t2)});

await test('План на дату 6.23: будущий день из окна правки ложится в план дня, виден на «Сегодня», правится, начинается и убирается',async pg=>{
 const d3=await ev(pg,()=>dAgo(-3)),n0=await ev(pg,()=>S.hist.length),wk=await ev(pg,()=>JSON.stringify(S.week)),c=await ev(pg,()=>{const c=S.cx.find(x=>x.items.length>1&&x.items.every(i=>kindOf(EX(i.ex))!=='cardio'));return{id:c.id,name:c.name,n:c.items.length}});
 await ev(pg,()=>{show('sum');qaAction('cx',true)});await pg.click('#qlCx [data-qlc="'+c.id+'"]');await pg.waitForSelector('#heOk');await pg.fill('#heD',d3);await pg.click('#heOk');await pg.waitForTimeout(300);
 const p=await ev(pg,()=>S.dated&&S.dated[0]);ok(p&&p.date===d3&&p.title===c.name&&p.ex.length===c.n&&await ev(pg,n=>S.hist.length===n,n0),'будущая тренировка не легла в план дня или попала в историю: '+JSON.stringify(p));
 ok(await ev(pg,w=>JSON.stringify(S.week)===w,wk),'план недели изменился');ok(await ev(pg,()=>rvList(S).some(x=>x[0]==='dp')),'план на дату не попадает в синхронизацию');
 {const m=await ev(pg,x=>{const a={dated:[x],tomb:{}},b={dated:[],tomb:{}};return[merge(a,b,0,[]).dated.length,merge(b,a,0,[]).dated.length]},p);ok(m[0]===1&&m[1]===1,'слияние теряет план на дату: '+m)}
 /* окно «Комплекс» показывает запланированное; правка меняет день на сегодня-план нельзя: сегодня значит история, поэтому переносим на завтра */
 await ev(pg,()=>qaAction('cx',true));ok((await pg.innerText('#qlDp')).includes(c.name),'в окне «Комплекс» нет запланированного');await pg.click('#qlDp [data-dpe]');await pg.waitForSelector('#heOk');
 const d1=await ev(pg,()=>dAgo(-1));await pg.fill('#heD',d1);await pg.fill('#heT','На завтра');await pg.click('#heOk');await pg.waitForTimeout(300);
 ok(await ev(pg,x=>S.dated.length===1&&S.dated[0].date===x&&S.dated[0].title==='На завтра',d1),'правка плана на дату не сохранилась или задвоила');
 /* на «Сегодня»: карточка на своём дне, «Убрать»; сегодняшняя начинается и после завершения уходит из плана в историю */
 await ev(pg,()=>{S.dated[0].date=today();save();show('home');selDay=dow();renderHome()});ok(await pg.isVisible('#nextBox [data-dp]')&&await pg.isVisible('#nextBox [data-dps]'),'на дне нет карточки запланированной тренировки');
 await ev(pg,()=>{S.settings.rate=false});await pg.click('#nextBox [data-dps]');await pg.waitForSelector('#woGo');ok(await ev(pg,()=>S.active&&S.active.title==='На завтра'&&S.active.dp),'запланированная тренировка не началась');
 await ev(pg,()=>{S.active.ex.forEach(e=>e.sets.forEach(s=>s.done=true));finishWorkout()});await pg.waitForTimeout(900);await ev(pg,()=>{closeSheet();try{closeWorkout()}catch(e){}show('home');renderHome()});
 ok(await ev(pg,n=>S.hist.length===n+1&&!S.dated.length,n0),'после выполнения план на дату остался или истории нет');
 await ev(pg,x=>{closeSheet();try{closeWorkout()}catch(e){}S.dated=[{id:'t1',date:today(),title:'Лишняя',ex:[{id:'pushup',kind:'reps',target:10,sets:[{reps:10,w:0}]}],mt:Date.now()}];save();show('home');renderHome()});
 await pg.click('#nextBox [data-dpx]');await pg.click('#askY');ok(await ev(pg,()=>!S.dated.length)&&await pg.locator('#nextBox [data-dp]').count()===0,'«Убрать» не убрало план на дату')});

await test('Правка 6.23: в окне тренировки виден комплекс, он открывается без потери правок, «Обновить из комплекса» спрашивает и возвращает данные',async pg=>{
 const c=await ev(pg,()=>{const c=S.cx.find(x=>x.items.length>1&&x.items.every(i=>kindOf(EX(i.ex))==='reps'));return{id:c.id,name:c.name,ex:c.items.map(i=>i.ex).join(),sets:c.items[0].sets,reps:c.items[0].reps}}),c0=await ev(pg,()=>JSON.stringify(S.cx));
 await ev(pg,id=>qlDraft(S.cx.find(x=>x.id===id),today()),c.id);await pg.waitForSelector('#heOk');ok(await pg.isVisible('#heCx')&&(await pg.innerText('#heCx')).includes(c.name)&&await pg.isVisible('#heCxRe'),'в окне нет строки комплекса или кнопки «Обновить из комплекса»');
 /* правим, смотрим комплекс, возвращаемся: правки на месте */
 await pg.fill('#heT','Моя среда');await pg.fill('#sheetIn [data-hs="0.0.reps"]','99');await pg.click('#sheetIn [data-hxe="1"]');await pg.click('#askY');await pg.waitForSelector('#heOk');
 await pg.click('#heCx');await pg.waitForSelector('#heCxBack');ok(await pg.locator('#heCxL .exr').count()===c.ex.split(',').length,'комплекс открылся не целиком');await pg.click('#heCxBack');await pg.waitForSelector('#heOk');
 ok(await pg.inputValue('#heT')==='Моя среда'&&await pg.inputValue('#sheetIn [data-hs="0.0.reps"]')==='99','после просмотра комплекса правки потерялись');
 /* «Нет» ничего не меняет, «Да» возвращает упражнения и подходы комплекса, название и заметка остаются */
 await pg.fill('#heN','заметка');await pg.click('#heCxRe');await pg.click('#askN');ok(await pg.inputValue('#sheetIn [data-hs="0.0.reps"]')==='99','«Нет» всё равно обновило из комплекса');
 await pg.click('#heCxRe');await pg.click('#askY');await pg.waitForSelector('#heOk');ok(await pg.inputValue('#sheetIn [data-hs="0.0.reps"]')===String(c.reps)&&await pg.locator('#sheetIn [data-hxe]').count()===c.ex.split(',').length,'«Да» не вернуло данные комплекса');
 ok(await pg.inputValue('#heT')==='Моя среда'&&await pg.inputValue('#heN')==='заметка','обновление из комплекса стёрло название или заметку');
 await pg.click('#heOk');await pg.waitForTimeout(300);const h=await ev(pg,()=>{const h=S.hist.find(x=>x.title==='Моя среда');return h&&{ex:h.ex.map(e=>e.id).join(),s:h.ex[0].sets.length,cx:h.cx}});
 ok(h&&h.ex===c.ex&&h.s===c.sets&&h.cx===c.id,'тренировка сохранилась не с данными комплекса: '+JSON.stringify(h));ok(await ev(pg,x=>JSON.stringify(S.cx)===x,c0),'сам комплекс изменился');
 /* у записи без комплекса строки нет */
 await ev(pg,()=>{const i=S.hist.findIndex(x=>x.title==='Моя среда');delete S.hist[i].cx;editHist(i)});await pg.waitForSelector('#heOk');ok(await pg.locator('#heCx,#heCxRe').count()===0,'строка комплекса есть у записи без комплекса')});

await test('Отдых 5.95: фактический отдых пишется в подход, виден в итогах, подсказка меняет отдых в плане, выключатель',async pg=>{await mode(pg,'stg');
 await ev(pg,()=>startCx('c1'));await pg.waitForSelector('#woGo');await mark(pg);await pg.waitForSelector('#seOk,#rest.on');if(await pg.isVisible('#seOk'))await pg.click('#seOk');
 ok(await ev(pg,()=>S.active.rs&&S.active.rs.i===0&&S.active.rs.j===0),'отсчёт отдыха не начался');
 /* 95 секунд отдыха, конец по кнопке окна отдыха */
 await ev(pg,()=>{S.active.rs.t-=95000});await pg.click('#rSkip');ok(await ev(pg,()=>S.active.rs.e>0),'кнопка окна отдыха не отметила конец');
 await mark(pg);if(await pg.isVisible('#seOk'))await pg.click('#seOk');let r=await ev(pg,()=>S.active.ex[0].sets[0].rs);ok(r>=94&&r<=97,'отдых по кнопке окна: '+r);
 /* 60 секунд, конец по «Начать подход» */
 await ev(pg,()=>{S.active.rs.t-=60000;stopRest();const n=nextSet();setRun(n[0],n[1]);srGo()});r=await ev(pg,()=>S.active.ex[0].sets[1].rs);ok(r>=59&&r<=62&&!(await ev(pg,()=>S.active.rs)),'отдых до «Начать подход»: '+r);
 await ev(pg,()=>srFinish(true));
 /* простой дольше 20 минут отдыхом не считается */
 await ev(pg,()=>{S.active.rs.t-=1500000;stopRest()});await mark(pg);if(await pg.isVisible('#seOk'))await pg.click('#seOk');ok(await ev(pg,()=>S.active.ex[0].sets[2].rs===undefined),'простой записан как отдых');
 await ev(pg,()=>{stopRest();return finishWorkout()});await pg.waitForTimeout(1200);
 const e=await ev(pg,()=>S.hist[S.hist.length-1].ex[0]);ok(e.sets[0].rs>=94&&e.sets[1].rs>=59&&e.rp>0,'в истории нет отдыха: '+JSON.stringify(e));
 await ev(pg,()=>{closeSheet();woFinal(S.hist[S.hist.length-1],[],true)});ok(await pg.isVisible('#hvRs')&&/1:3\d/.test(await pg.innerText('#hvRs'))&&(await pg.innerText('#hvRs')).includes('по плану'),'нет блока отдыха в итогах');
 /* три тренировки подряд отдых дольше плана: предложение поправить план */
 const id=e.id;await ev(pg,id=>{const c=S.cx.find(x=>x.id==='c1'),it=c.items.find(i=>i.ex===id);it.rest=90;const h=S.hist[S.hist.length-1];h.ex[0].rp=90;h.ex[0].sets.forEach(s=>s.rs=125);for(let k=0;k<2;k++)S.hist.splice(S.hist.length-1,0,JSON.parse(JSON.stringify(h)));closeSheet();woFinal(S.hist[S.hist.length-1],[],true)},id);
 ok(await pg.isVisible('#rsTip [data-rsset]')&&(await pg.innerText('#rsTip [data-rsset]')).includes('2:00'),'нет предложения поставить 2:00');await pg.click('#rsTip [data-rsset]');
 ok(await ev(pg,id=>S.cx.find(x=>x.id==='c1').items.find(i=>i.ex===id).rest===120,id)&&await pg.locator('#rsTip').count()===0,'отдых в плане не поменялся');
 await ev(pg,()=>{closeSheet();openSettings()});await pg.click('#stRestLog .tg');ok(await ev(pg,()=>S.settings.restLog===false),'выключатель не выключил');
 await ev(pg,()=>{closeFull('stg');woFinal(S.hist[S.hist.length-1],[],true)});ok(await pg.locator('#hvRs').count()===0,'блок отдыха виден при выключенной настройке');
 await ev(pg,()=>{closeSheet();return startCx('c1')});await pg.waitForSelector('#woGo');await mark(pg);if(await pg.isVisible('#seOk'))await pg.click('#seOk');ok(!(await ev(pg,()=>S.active.rs)),'отсчёт идёт при выключенной настройке')});
await test('Стороны 6.08: левая и правая пишутся отдельно, видны в таблице и истории, подсказка про отстающую, выключатель',async pg=>{await mode(pg,'stg','set');
 await ev(pg,()=>openSettings());ok(await pg.isVisible('#stSides'),'нет выключателя «Стороны»');await pg.click('#stSides .tg');ok(await ev(pg,()=>S.settings.sides===false),'выключатель не выключил');
 await pg.click('#stSides .tg');ok(await ev(pg,()=>S.settings.sides===true),'выключатель не включил обратно');await ev(pg,()=>closeFull('stg'));
 await ev(pg,()=>startItems('Тяга',[newItem('row')],null));await pg.waitForSelector('#woGo');await mark(pg);await pg.waitForSelector('#sdBox');
 ok(!(await pg.isVisible('#seReps'))&&!(await pg.innerText('#seAlt')).includes('на одну сторону'),'старое одно число осталось на экране');const r0=await ev(pg,()=>ed.reps);
 await pg.click('#sdBox [data-sd="r,-1"]');await pg.click('#sdBox [data-sd="r,-1"]');ok(await pg.innerText('#sdR')===String(r0-2)&&await pg.innerText('#sdL')===String(r0),'плитки не меняют число');
 await pg.click('#seOk');let s=await ev(pg,()=>S.active.ex[0].sets[0]);ok(s.done&&s.l===r0&&s.r===r0-2&&s.reps===r0-2,'стороны не записались: '+JSON.stringify(s));
 ok((await pg.innerText('#wo .wor.done')).includes(r0+'/'+(r0-2)),'в таблице подходов нет «левая/правая»');
 /* обе стороны по нулю: подход не засчитывается и стороны не пишутся */
 await ev(pg,()=>stopRest());await mark(pg);await pg.waitForSelector('#sdBox');await ev(pg,()=>{ed.l=0;ed.r=0;sdDraw()});await pg.click('#seOk');s=await ev(pg,()=>S.active.ex[0].sets[1]);ok(!s.done&&s.l===undefined,'нулевой подход записался: '+JSON.stringify(s));
 /* одной стороной не делал: число подхода по другой */
 await ev(pg,()=>{ed.l=5;ed.r=0;sdDraw()});await pg.click('#seOk');s=await ev(pg,()=>S.active.ex[0].sets[1]);ok(s.done&&s.reps===5&&s.l===5&&s.r===0,'подход одной стороной: '+JSON.stringify(s));
 /* камера или голос записали подход одним числом: обе стороны равны ему, старые l и r не остаются */
 await ev(pg,()=>{stopRest();const n=nextSet();S.active.ex[0].sets[n[1]].l=1;S.active.ex[0].sets[n[1]].r=9;setRun(n[0],n[1]);srGo();srFinish(true,7)});s=await ev(pg,()=>S.active.ex[0].sets[2]);ok(s.done&&s.reps===7&&s.l===undefined&&s.r===undefined,'подход одним числом: '+JSON.stringify(s));
 await ev(pg,()=>{stopRest();closeSheet();return finishWorkout()});await pg.waitForTimeout(1200);
 const e=await ev(pg,()=>S.hist[S.hist.length-1].ex[0]);ok(e.id==='row'&&e.sets[0].l===r0&&e.sets[0].r===r0-2,'в истории нет сторон: '+JSON.stringify(e));
 await ev(pg,()=>{closeSheet();woFinal(S.hist[S.hist.length-1],[],true)});ok((await pg.innerText('#hvEx')).includes('Л'+r0+' П'+(r0-2)),'в итогах нет «Л… П…»: '+await pg.innerText('#hvEx'));
 const g=await ev(pg,()=>sdGap('row'));ok(g&&g.side==='r'&&g.d===7&&g.n===1,'отстающая сторона: '+JSON.stringify(g));
 /* повторы поправили в истории: старые стороны больше не показываются */
 ok(await ev(pg,()=>{const q=JSON.parse(JSON.stringify(S.hist[S.hist.length-1].ex[0].sets[0]));q.reps+=3;return sdRep(q)===String(q.reps)}),'устаревшие стороны показаны');
 await ev(pg,()=>{closeSheet();return startItems('Тяга',[newItem('row')],null)});await pg.waitForSelector('#woGo');await mark(pg);await pg.waitForSelector('#sdBox');
 ok(await pg.isVisible('#sdTip')&&/Правая отстаёт на 7 повторов/.test(await pg.innerText('#sdTip'))&&(await pg.innerText('#sdTip')).includes('Начни с правой'),'нет подсказки про отстающую сторону');
 /* выключено: одно число, как раньше */
 await ev(pg,()=>{closeSheet();S.settings.sides=false;save()});await mark(pg);await pg.waitForSelector('#seOk');ok(await pg.locator('#sdBox').count()===0&&await pg.isVisible('#seReps')&&(await pg.innerText('#seAlt')).includes('на одну сторону'),'плитки сторон видны при выключенной настройке');
 await pg.click('#seOk');s=await ev(pg,()=>S.active.ex[0].sets[0]);ok(s.done&&s.l===undefined,'стороны записаны при выключенной настройке');
 ok(await ev(pg,()=>sdRep(S.hist[S.hist.length-1].ex[0].sets[0])===String(S.hist[S.hist.length-1].ex[0].sets[0].reps)),'в истории стороны видны при выключенной настройке');
 /* упражнение двумя руками: окно подхода прежнее */
 await ev(pg,()=>{S.settings.sides=true;stopRest();closeSheet();S.active=null;return startItems('Жим',[newItem('bench')],null)});await pg.waitForSelector('#woGo');await mark(pg);await pg.waitForSelector('#seOk');ok(await pg.locator('#sdBox').count()===0&&await pg.isVisible('#seReps'),'плитки сторон у упражнения двумя руками')});

await test('Дыхание 6.08: вдох и выдох под анимацией для каждого упражнения, голос в первом подходе, выключатель',async pg=>{await mode(pg,'stg');
 const B=await ev(pg,()=>allEx().map(e=>[e.id,kindOf(e),brOf(e,kindOf(e))]));
 const bad=B.filter(([id,k,b])=>k==='cardio'?b!==null:typeof b==='string'?b.length<10:!(b&&b.length===2&&b[0]&&b[1]));ok(B.length>=200&&!bad.length,'нет дыхания у: '+JSON.stringify(bad.slice(0,5)));
 const f=id=>B.find(x=>x[0]===id)[2];ok(f('squat')[0]==='Вниз'&&f('squat')[1]==='Вверх'&&f('row')[1]==='Тянешь'&&f('deadlift')[1]==='Вверх'&&typeof f('plank')==='string','движения подобраны неверно: '+JSON.stringify([f('squat'),f('row'),f('deadlift'),f('plank')]));
 ok(B.filter(x=>Array.isArray(x[2])&&x[2][1]==='Усилие').length<B.length*.1,'слишком много упражнений без названного движения');
 await ev(pg,()=>openSettings());ok(await pg.isVisible('#stBreath'),'нет выключателя «Дыхание»');await pg.click('#stBreath .tg');ok(await ev(pg,()=>S.settings.breath===false),'выключатель не выключил');
 await pg.click('#stBreath .tg');ok(await ev(pg,()=>S.settings.breath===true),'выключатель не включил обратно');await ev(pg,()=>closeFull('stg'));
 await ev(pg,()=>startItems('Присед',[newItem('squat'),newItem('plank'),newItem('bike')],null));await pg.waitForSelector('#woGo');
 ok(await pg.isVisible('#woBr')&&(await pg.innerText('#woBr')).includes('Вниз: вдох')&&(await pg.innerText('#woBr')).includes('Вверх: выдох'),'нет строки дыхания');
 const bx=await pg.locator('#woBr').boundingBox(),sx=await pg.locator('#woStage').boundingBox();ok(bx.y>=sx.y+sx.height-1&&bx.height<70,'строка дыхания не под анимацией или слишком высокая: '+JSON.stringify(bx));
 /* голос: один раз, в первом подходе упражнения */
 await ev(pg,()=>{window.__s=[];say=t=>window.__s.push(t);const n=nextSet();setRun(n[0],n[1]);srGo()});await pg.waitForTimeout(700);
 ok((await ev(pg,()=>window.__s)).includes('Вниз вдох, вверх выдох')&&await pg.isVisible('#woBr'),'голос не напомнил про дыхание: '+JSON.stringify(await ev(pg,()=>window.__s)));
 await ev(pg,()=>{srFinish(true);stopRest();window.__s=[];const n=nextSet();setRun(n[0],n[1]);srGo()});await pg.waitForTimeout(700);ok(!(await ev(pg,()=>window.__s)).some(t=>/вдох/.test(t)),'голос повторяет дыхание в каждом подходе');
 await ev(pg,()=>{srCancel();S.active.cur=1;renderWo()});ok((await pg.innerText('#woBr')).includes('Дыши ровно'),'у планки нет строки дыхания');
 await ev(pg,()=>{S.active.cur=2;renderWo()});ok(await pg.locator('#woBr').count()===0,'у кардио есть строка дыхания');
 await ev(pg,()=>{S.active.cur=0;S.settings.breath=false;renderWo()});ok(await pg.locator('#woBr').count()===0,'строка дыхания видна при выключенной настройке');
 await ev(pg,()=>{window.__s=[];S.active.ex[0].sets.forEach(q=>q.done=false);const n=nextSet();setRun(n[0],n[1]);srGo()});await pg.waitForTimeout(700);ok(!(await ev(pg,()=>window.__s)).some(t=>/вдох/.test(t)),'голос говорит про дыхание при выключенной настройке')});
await test('Обновления 5.96: новая версия видна в «Аккаунте» и на «Сводке», файл ставится только после проверки, чужой адрес не принимается',async pg=>{
 const REL={code:9000,ver:'9.99',url:'https://github.com/rufat2024/technique-check/releases/download/podhod-9000/podhod.apk',sha256:'ab'.repeat(32),size:58e6,notes:['NookFit 9.99: Гравитрон в упражнениях']};let rel=REL;
 await pg.route('https://podhod.rufat2005.workers.dev/**',rt=>new URL(rt.request().url()).pathname==='/api/app/latest'?rt.fulfill({contentType:'application/json',body:JSON.stringify({rel})}):rt.fulfill({status:401,contentType:'application/json',body:'{}'}));
 await pg.click('nav [data-v=me]');ok((await pg.innerText('[data-meg=upd]')).includes('свежая'),'плитка «Обновления» не показывает свежую версию');
 await pg.click('[data-meg=upd]');ok(await pg.isVisible('#updChk'),'нет кнопки «Проверить»');
 rel={...REL,url:'https://evil.example/podhod.apk'};await pg.click('#updChk');await pg.waitForTimeout(400);ok(await ev(pg,()=>updClean(updSt().rel).url)==='https://nookfit.app/apk/podhod-9000.apk'&&!(await pg.isVisible('#updGo')),'чужой адрес от сервера взят в работу');
 rel=REL;await pg.click('#updChk');await pg.waitForSelector('#updWhat');ok(!(await pg.isVisible('#updGo')),'«Обновить» видно до описания версии');await pg.click('#updWhat');await pg.waitForSelector('#updGo');const tx=await pg.innerText('#updInfo');ok(tx.includes('NookFit 9.99')&&tx.includes('Гравитрон в упражнениях')&&!tx.includes('NookFit 9.99:')&&tx.includes('55 МБ'),'окно новой версии: '+tx);await pg.click('#updInfo [data-close]');
 ok((await pg.innerText('#updRes')).includes('Вышла NookFit 9.99'),'под кнопкой нет итога проверки');
 await pg.click('nav [data-v=sum]');await pg.waitForSelector('#updCard');ok((await pg.innerText('#updCard')).includes('Вышла NookFit 9.99'),'на «Сводке» нет карточки');
 await pg.click('#updCard [data-upd=skip]');ok(!(await pg.isVisible('#updCard')),'«Позже» не убрало карточку');await ev(pg,()=>renderSum());ok(!(await pg.isVisible('#updCard')),'карточка вернулась после «Позже»');
 /* 6.35: «Позже» прячет на сутки, а не до следующей версии */await ev(pg,()=>{const st=updSt();st.skipAt=Date.now()-25*36e5;updPut(st);renderSum()});ok(await pg.isVisible('#updCard'),'через сутки не напомнила');await ev(pg,()=>{const st=updSt();st.skipAt=Date.now();updPut(st);renderSum()});
 /* при возвращении в приложение проверяем не чаще раза в час, без сети ничего не ломается */ok(JSON.stringify(await ev(pg,async()=>{const f=window.fetch,me=UPD_ME;let n=0;window.fetch=(u,o)=>{if(String(u).includes('/api/app/latest'))n++;return f(u,o)};UPD_ME={...me,native:true};const go=async h=>{const st=updSt();st.at=Date.now()-h*36e5;updPut(st);n=0;document.dispatchEvent(new Event('visibilitychange'));await new Promise(r=>setTimeout(r,250));return n};const r=[await go(.5),await go(2)];window.fetch=f;UPD_ME=me;return r}))==='[0,1]','частота проверки');
 /* сборка вне магазина: скачать, сверить, открыть установку */
 await ev(pg,()=>{window.__u={get:[],inst:0,open:[],fail:''};UPD_ME={code:224,ver:APP_VER,canInstall:true,store:false,native:true};
  window.Capacitor={Plugins:{NfUpdate:{ready:async()=>({ok:false}),addListener:async(n,f)=>{window.__u.prog=f;return{remove(){}}},cancel:async()=>{},clean:async()=>{},
   get:async a=>{window.__u.get.push(a);window.__u.prog({done:29e6,total:58e6});if(window.__u.fail)throw new Error(window.__u.fail);return{size:58e6}},install:async()=>{window.__u.inst++}}}};window.open=u=>{window.__u.open.push(u)}});
 await pg.click('nav [data-v=me]');await pg.click('[data-meg=upd]');ok((await pg.innerText('#meTitle')).includes('Обновления'),'заголовок раздела');
 await ev(pg,()=>{window.__u.fail='hash'});await pg.click('#updWhat');await pg.click('#updGo');await pg.waitForTimeout(300);ok((await pg.innerText('#sheetIn')).includes('не прошёл проверку'),'нет сообщения о плохом файле');ok(await ev(pg,()=>window.__u.inst===0),'установка открылась для файла с чужим отпечатком');await pg.click('#sheetIn [data-close]');
 await ev(pg,()=>{window.__u.fail=''});await pg.click('#updWhat');await pg.click('#updGo');await pg.waitForTimeout(300);const u=await ev(pg,()=>window.__u);ok(u.get.length===2&&u.get[1].url==='https://nookfit.app/apk/podhod-9000.apk'&&u.get[1].sha256===REL.sha256,'в модуль ушли не те адрес и отпечаток');ok(u.inst===1,'установка не открылась');
 ok((await pg.innerText('#sheetIn')).includes('Файл проверен'),'нет подсказки после проверки');await pg.click('#sheetIn [data-close]');
 /* сборка из магазина: сама не качает, открывает страницу магазина */
 await ev(pg,()=>{UPD_ME={code:224,ver:APP_VER,canInstall:false,store:true,native:true}});await pg.click('#updWhat');await pg.click('#updGo');await pg.waitForTimeout(200);const u2=await ev(pg,()=>window.__u);
 ok(u2.get.length===2&&u2.open.length===1&&u2.open[0].includes('play.google.com/store/apps/details?id=com.rufat.podhod'),'сборка из магазина должна открывать магазин');
 /* версия не новее установленной: обновления нет */
 await ev(pg,()=>{closeSheet();UPD_ME={code:9000,ver:APP_VER,canInstall:true,store:false,native:true};updDraw()});ok(await pg.isVisible('#updChk')&&!(await pg.isVisible('#updWhat')),'та же сборка предложена как новая')});
await test('Доступы 5.97: без доступа кнопки «Голос», «Камера» и пульс выключены и помечены замком, нажатие даёт доступ и включает их',async pg=>{await mode(pg,'stg');
 await ev(pg,()=>{window.PM_ST={cam:'prompt',mic:'denied',ntf:'prompt',bt:'prompt'};window.PM_ASKED=[];window.PM_SET=0;
  window.PM_FAKE={check:async()=>({...PM_ST}),ask:async o=>{PM_ASKED.push(o.name);if(o.name!=='mic')PM_ST[o.name]='granted';return{...PM_ST}},settings:async()=>{PM_SET++}};
  window.VC_TEST=true;S.settings.vc=true;S.settings.camIn=true;S.settings.hrDevice='x';window.hrConnect=async()=>{window.HR_TRY=(window.HR_TRY||0)+1}});
 await ev(pg,async()=>{startCx(S.cx[0].id);await pmCheck()});await pg.waitForTimeout(300);
 const q=s=>ev(pg,s=>{const b=document.querySelector(s);return b?{nop:b.classList.contains('nop'),l:b.dataset.l||'',lock:!!b.querySelector('.pmb'),act:b.classList.contains('act'),t:b.textContent}:null},s);
 let m=await q('#wo .wic.vcp'),c=await q('#srCamT'),h=await q('#wo .wohr');
 ok(m.nop&&m.lock&&m.l==='Доступ','микрофон не помечен');ok(c&&c.nop&&c.lock&&!c.act,'камера не помечена');ok(h.nop&&h.lock&&/доступ/.test(h.t),'пульс не помечен');ok(await pg.isVisible('#pmBar'),'нет строки про уведомления');
 ok(await ev(pg,()=>!vcWant()),'микрофон слушает без доступа');
 /* подход без доступа к камере идёт без камеры, а настройка камеры не меняется */
 await pg.click('#woGo');await pg.waitForTimeout(200);ok(await ev(pg,()=>SR&&!SR.cam&&S.settings.camIn===true),'подход открыл камеру без доступа или сбил настройку');await ev(pg,()=>srCancel());
 /* камера: нажатие спрашивает доступ, настройку не выключает, замок пропадает */
 await pg.click('#srCamT');await pg.waitForTimeout(200);c=await q('#srCamT');ok(await ev(pg,()=>PM_ASKED.includes('cam')&&S.settings.camIn===true),'камера не запросила доступ или выключилась');ok(!c.nop&&!c.lock&&c.act&&c.l==='Камера','замок с камеры не снят');
 /* микрофон запрещён окончательно: открывается окно с переходом в настройки, голос в настройках остаётся включён */
 await pg.click('#wo .wic.vcp');await pg.waitForTimeout(200);ok(/Открыть настройки/.test(await pg.innerText('#sheetIn'))&&await ev(pg,()=>S.settings.vc===true),'нет окна про настройки телефона');
 await pg.click('#pmSet');await pg.waitForTimeout(100);ok(await ev(pg,()=>PM_SET===1),'настройки не открылись');
 /* вернулся из настроек с доступом: кнопка оживает сама */
 await ev(pg,async()=>{PM_ST.mic='granted';await pmCheck()});m=await q('#wo .wic.vcp');ok(!m.nop&&!m.lock&&m.l==='Голос','микрофон не ожил после возврата');ok(await ev(pg,()=>vcWant()),'голос не слушает после доступа');
 await pg.click('#wo .wohr');await pg.waitForTimeout(200);h=await q('#wo .wohr');ok(!h.nop&&await ev(pg,()=>window.HR_TRY>0),'пульс не подключается после доступа');
 await pg.click('#pmBar');await pg.waitForTimeout(200);ok(!(await pg.locator('#pmBar').count()),'строка про уведомления осталась');
 /* выключенное самим человеком замком не помечается */
 await ev(pg,async()=>{PM_ST.mic='prompt';S.settings.vc=false;await pmCheck();renderWo()});m=await q('#wo .wic.vcp');ok(!m.nop&&!m.lock,'выключенный голос помечен замком');
 /* карточка в настройках */
 await ev(pg,()=>{finishWorkout&&0;openFull('stg');renderSet()});const tx=await pg.innerText('#pmCard');ok(/Камера/.test(tx)&&/Микрофон/.test(tx)&&/Уведомления/.test(tx),'нет карточки доступов');
 ok(await pg.locator('#pmCard [data-pmr]').count()===1&&await pg.locator('#pmCard .pmok').count()===3,'состояния в карточке неверны');
 /* в браузере без модуля ничего не помечаем */
 await ev(pg,()=>{window.PM_FAKE=null;PM.st={}});ok(await ev(pg,()=>!pmNo('cam')&&pmCard()===''),'без модуля появились пометки')});

await test('зал 5.98: тренажёры в каталоге, кнопка «Хожу в зал», стартовый вес и шаг',async pg=>{
 const r=await ev(pg,()=>({ids:allEx().filter(e=>e.id.startsWith('x_m_')).length,noimg:allEx().filter(e=>e.id.startsWith('x_m_')&&!e.img).map(e=>e.id),found:libFilter(allEx(),{q:'блок',fav:false,mine:false,t:[],m:[],eq:[]}).map(e=>e.id),it:newItem('x_m_legpress'),run:kindOf(EX('x_m_run')),mine:libFilter(allEx(),{q:'',fav:false,mine:true,t:[],m:[],eq:[]}).filter(e=>e.id.startsWith('x_m_')).length}));
 ok(r.ids>=36&&!r.noimg.length,'мало тренажёров или нет фото: '+r.ids+' '+r.noimg);ok(r.found.includes('x_m_latpull')&&r.found.includes('x_m_cablerow'),'поиск «блок»: '+r.found);
 ok(r.it.w===60&&r.it.step===10,'жим ногами: старт и шаг '+JSON.stringify(r.it));ok(r.run==='cardio','бег на дорожке не кардио');ok(r.mine===0,'тренажёры зала видны в «Моём инвентаре» без отметки');
 for(const id of await ev(pg,()=>allEx().filter(e=>e.id.startsWith('x_m_')).map(e=>e.img)))ok(fs.existsSync(path.join(ROOT,'app/img',id,'0.jpg')),'нет файла фото '+id);
 await ev(pg,()=>editInv());await pg.waitForTimeout(200);await pg.click('#sheetIn #ivP [data-v=gym]');ok(await pg.locator('#ivE .eqt.on[data-e=cable]').count()===1&&await pg.locator('#ivE .eqt.on[data-e=grav]').count()===1,'«Хожу в зал» не отметила блоки и гравитрон');
 await pg.click('#ivOk');await pg.waitForTimeout(300);const m=await ev(pg,()=>({eq:S.profile.equip,mine:libFilter(allEx(),{q:'',fav:false,mine:true,t:[],m:[],eq:[]}).filter(e=>e.id.startsWith('x_m_')).length,sg:(S.hist.push({date:today(),ts:Date.now(),title:'т',dur:600,ex:[{id:'x_m_legpress',kind:'reps',target:12,full:true,sets:[{reps:12,w:60}]}]}),suggestion({ex:'x_m_legpress',sets:1,reps:12,w:60,rest:90,step:10}))}));
 ok(m.eq.includes('mach')&&m.eq.includes('rower'),'оборудование зала не сохранилось: '+m.eq);ok(m.mine>=36,'после отметки тренажёры не появились в «Моём инвентаре»: '+m.mine);/* 6.10: шаг 60 → 70 кг больше 15%, поэтому сначала растут повторы, а следующий вес назван в подсказке */ok(m.sg&&m.sg.nw===60&&m.sg.nr===14&&/70 кг/.test(m.sg.t),'подсказка прибавки для тренажёра: '+JSON.stringify(m.sg))});
await test('зал 6.05: место тренировок, тренажёры по отдельности, план под зал, отбор по тренажёру',async pg=>{
 const r=await ev(pg,()=>{S.hist=[];S.profile.equip=['db','bb','bench','none','bike'];delete S.profile.place;S.inv.mach=null;S.inv.sets={};S.inv.bbBar=5;S.inv.plates=[{w:5,n:4}];const H=S.profile.equip.slice();
  const ids=a=>planBuild(a).filter(p=>p.c.name!=='Кардио').flatMap(p=>p.c.items).map(i=>EX(i.ex)),gy=e=>e.eq.some(x=>['mach','cable','smith','grav'].includes(x));
  const a=planDefaults();a.freq=3;const home=ids(a),p0=placeNow(),optH=!!invOptions(EX('bbbench'));
  placeSet('gym');const b=planDefaults();b.freq=3;const gym=ids(b),optG=invOptions(EX('bbbench')),eqG=S.profile.equip.slice();
  const c=Object.assign(planDefaults(),{freq:4,lv:2}),gym2=ids(c);
  S.inv.mach=['legpress'];const one=ids(b).filter(e=>e.mc).map(e=>e.mc),okH=eqOk(EX('x_m_hack')),okL=eqOk(EX('x_m_legpress')),miss=invMissing([{ex:'x_m_hack'}]),sum=invSummary();
  placeSet('home');const back=JSON.stringify(S.profile.equip)===JSON.stringify(H)&&S.inv.mach===null&&placeNow()==='home';placeSet('gym');const again=JSON.stringify(S.inv.mach);placeSet('home');
  return{p0,optH,optG,home:home.filter(gy).length,gymN:gym.length,gymG:gym.filter(gy).length,bw:gym.filter(e=>e.t!=='core'&&e.eq.every(x=>x==='none')).map(e=>e.n),g2:gym2.filter(gy).length/gym2.length,one,okH,okL,miss,sum,back,again,eqG,
   nomc:allEx().filter(e=>e.eq.includes('mach')&&!e.custom&&!MACH[e.mc]).map(e=>e.id),names:eqNames(EX('x_m_legpress')),flt:libFilter(allEx(),{q:'',fav:false,mine:false,t:[],m:[],eq:[],mc:['legcurl']}).map(e=>e.id),q:libFilter(allEx(),{q:'гакк',fav:false,mine:false,t:[],m:[],eq:[]}).map(e=>e.id)}});
 ok(r.p0==='home'&&r.home===0,'дома в плане тренажёры: '+r.home);ok(r.optH&&r.optG===null,'в зале веса ограничены домашними блинами');
 ok(r.gymG/r.gymN>=.7,'в зале мало тренажёров в плане: '+r.gymG+' из '+r.gymN);ok(!r.bw.length,'в зале в плане упражнения со своим весом: '+r.bw);ok(r.g2>=.6,'средний уровень, 4 дня: тренажёров '+r.g2);
 ok(r.eqG.includes('mach')&&r.eqG.includes('cable')&&r.eqG.includes('none'),'набор зала: '+r.eqG);ok(r.one.every(m=>m==='legpress'),'в план попал тренажёр, которого нет: '+r.one);ok(!r.okH&&r.okL,'eqOk не смотрит на тренажёр');
 ok(r.miss.includes('Гакк'),'«Не хватает» не называет тренажёр: '+r.miss);ok(/Зал/.test(r.sum)&&/4 из 28/.test(r.sum),'сводка: '+r.sum);ok(r.back,'домашний набор не вернулся');ok(r.again==='["legpress"]','набор зала не запомнился: '+r.again);
 ok(!r.nomc.length,'упражнения без тренажёра: '+r.nomc);for(const [k,f] of Object.entries(await ev(pg,()=>EQ_PH))){ok(fs.existsSync(path.join(ROOT,'app',f))&&!f.startsWith('img/an/'),'нет фото оборудования '+k+': '+f)}ok((await ev(pg,()=>MACH_REF.concat(EQ_SIMPLE.map(id=>({id})),EQ_CARDIO.map(id=>({id}))).filter(m=>!EQ_PH[m.id]).map(m=>m.id))).length===0,'оборудование без фото');ok(r.names[0]==='Жим ногами','название оборудования: '+r.names);ok(r.flt.length===3&&r.flt.every(i=>/leg_?curl/.test(i)),'отбор по тренажёру: '+r.flt);ok(r.q.includes('x_m_hack'),'поиск «гакк»');
 /* окно инвентаря: переключатель места, снять один тренажёр */
 await ev(pg,()=>{S.inv.sets={};editInv()});await pg.waitForTimeout(200);ok(await pg.isVisible('#sheetIn #ivW')&&!(await pg.isVisible('#sheetIn #ivGymT')),'дома нет блока блинов');
 await pg.click('#sheetIn #ivP [data-v=gym]');ok(!(await pg.isVisible('#sheetIn #ivW'))&&await pg.locator('#ivE .eqt.on[data-m]').count()===25&&await pg.locator('#ivE .eqt.on img').count()===45,'в зале не отмечены все тренажёры');
 await pg.click('#ivMD summary');await pg.click('#ivE [data-m=hack]');await pg.click('#ivE [data-e=smith]');ok((await pg.textContent('#ivMc')).includes('26 из 28'),'счётчик тренажёров: '+await pg.textContent('#ivMc'));await pg.click('#ivOk');await pg.waitForTimeout(300);
 const m=await ev(pg,()=>({pl:S.profile.place,mach:S.inv.mach,eq:S.profile.equip,home:S.inv.sets.home,mine:libFilter(allEx(),{q:'',fav:false,mine:true,t:[],m:[],eq:[]}).map(e=>e.id)}));
 ok(m.pl==='gym'&&m.mach.length===24&&!m.mach.includes('hack')&&!m.eq.includes('smith'),'зал не сохранился: '+JSON.stringify(m));ok(m.home&&m.home.eq.includes('bike')&&!m.home.eq.includes('mach'),'домашний набор не запомнен');
 ok(!m.mine.includes('x_m_hack')&&!m.mine.includes('x_m_smsquat')&&m.mine.includes('x_m_legpress'),'«Мой зал» показывает лишнее');
 /* упражнения: чип «Мой зал», тренажёр в строке и карточке, отбор по тренажёру */
 await pg.click('nav [data-v=home]');await pg.click('#v-home .trTabs [data-v=lib]');ok((await pg.textContent('#libBox [data-mineq]')).includes('Мой зал'),'чип не «Мой зал»');
 await pg.click('#libBox [data-flt=eq]');ok(!(await pg.isVisible('#sheetIn [data-om=legpress]')),'тренажёры в отборе не свёрнуты');await pg.click('#sheetIn #fltM summary');await pg.click('#sheetIn [data-om=legpress]');await pg.click('#sheetIn [data-close]');await pg.waitForTimeout(200);
 ok(await pg.locator('#libBox .libl [data-ex]').count()===6&&(await pg.textContent('#libBox .libl [data-ex=x_m_legpress]')).includes('Жим ногами'),'отбор по тренажёру в списке');ok((await pg.textContent('#libBox [data-flt=eq]')).includes('Жим ногами'),'чип отбора не назвал тренажёр');
 await pg.click('#libBox [data-fx=eq]');await pg.waitForTimeout(150);ok(await pg.locator('#libBox .libl [data-ex]').count()>100,'крестик не снял отбор');
 /* готовые программы: в зале первыми идут программы зала; мастер плана меняет место */
 await pg.click('.trTabs:visible [data-v=cx]');const t=await ev(pg,()=>{cxTab='tpl';renderCx();return[...document.querySelectorAll('#cxTpl h3')].map(x=>x.textContent)});ok(/^Зал/.test(t[0])&&t.filter(x=>/^Зал/.test(x)).length===3,'программы зала не первые: '+t.slice(0,4));
 await ev(pg,()=>{PW=null;planWizard()});await pg.waitForTimeout(200);ok((await pg.getAttribute('#pwP [data-v=gym]','class')).includes('on'),'мастер не показывает зал');
 await pg.click('#pwP [data-v=home]');await pg.waitForTimeout(200);const h=await ev(pg,()=>({pl:placeNow(),eq:S.profile.equip,inv:document.getElementById('pwInv').textContent}));ok(h.pl==='home'&&h.eq.includes('bike')&&!h.eq.includes('mach')&&!/Зал/.test(h.inv),'мастер не вернул дом: '+JSON.stringify(h));
 await pg.click('#pwP [data-v=gym]');await pg.waitForTimeout(200);await pg.click('#sheetIn #pwGo');await pg.waitForTimeout(200);const pv=await pg.textContent('#sheetIn');ok(!/Гакк/.test(pv)&&!/Смит/.test(pv)&&/блок|тренажёр|Жим ногами/i.test(pv),'план в мастере не под зал')});
await test('Обновления: видно, что проверка идёт и чем закончилась; повисший сервер и полная память телефона не мешают',async pg=>{
 const REL={code:9000,ver:'9.99',url:'https://github.com/rufat2024/technique-check/releases/download/podhod-9000/podhod.apk',sha256:'ab'.repeat(32),size:58e6,notes:[]};let mode='hang';
 await pg.route('https://podhod.rufat2005.workers.dev/**',rt=>{const p=new URL(rt.request().url()).pathname;if(p==='/api/app/latest'){if(mode==='hang')return;if(mode==='500')return rt.fulfill({status:500,body:'x'});return rt.fulfill({contentType:'application/json',body:JSON.stringify({rel:mode==='new'?REL:null})})}
  if(p==='/api/cat')return rt.fulfill({contentType:'application/json',body:JSON.stringify({fmt:1,v:{},items:{}})});return rt.fulfill({status:401,body:'{}'})});
 await ev(pg,()=>{window.UPD_TMO=1200});await pg.click('nav [data-v=me]');await pg.click('[data-meg=upd]');
 /* сервер молчит: кнопка показывает ход, потом понятный итог, и её снова можно нажать */
 await pg.click('#updChk');await pg.waitForTimeout(200);ok((await pg.innerText('#updChk')).includes('Проверяю')&&await pg.isDisabled('#updChk'),'не видно, что проверка идёт');
 await pg.waitForSelector('#updRes',{timeout:4000});ok((await pg.innerText('#updRes')).includes('Сервер не ответил')&&(await pg.innerText('#updChk')).trim()==='Проверить'&&!(await pg.isDisabled('#updChk')),'повисший запрос: '+await pg.innerText('#updRes'));
 mode='500';await pg.click('#updChk');await pg.waitForSelector('#updRes');ok((await pg.innerText('#updRes')).includes('ответил ошибкой'),'ошибка сервера: '+await pg.innerText('#updRes'));
 mode='ok';await pg.click('#updChk');await pg.waitForSelector('#updRes');ok((await pg.innerText('#updRes')).includes('Всё свежее'),'свежее: '+await pg.innerText('#updRes'));
 /* телефон не даёт сохранить запись (память заполнена): новая версия всё равно видна */
 await ev(pg,()=>{const s0=Storage.prototype.setItem;Storage.prototype.setItem=function(k){if(k==='nf-upd')throw new DOMException('full','QuotaExceededError');return s0.apply(this,arguments)}});
 mode='new';await pg.click('#updChk');await pg.waitForSelector('#updWhat');ok((await pg.innerText('#updRes')).includes('Вышла NookFit 9.99')&&(await pg.innerText('#updApp')).includes('9.99'),'при полной памяти новая версия не видна')});
await test('Обновления 6.20: карточка версии открывает описание; у свежей «Проверить обновления», у новой описание пропущенных версий и «Обновить»',async pg=>{
 const url=n=>'https://github.com/rufat2024/technique-check/releases/download/podhod-'+n+'/podhod.apk',mk=(code,ver,notes)=>({code,ver,url:url(code),sha256:'ab'.repeat(32),size:58e6,notes});
 let rel=mk(300,'7.00',['NookFit 7.00: описание версии в обновлениях']),hist=[{code:300,ver:'7.00',notes:rel.notes},{code:299,ver:'7.00',notes:['NookFit 7.00: кадры в списке']},{code:298,ver:'6.99',notes:['NookFit 6.99: старое']},{code:'x',ver:'<b>',notes:['плохая запись']}],off=false;
 await pg.route('https://podhod.rufat2005.workers.dev/**',rt=>{const p=new URL(rt.request().url()).pathname;if(off)return rt.abort();if(p==='/api/app/latest')return rt.fulfill({contentType:'application/json',body:JSON.stringify({rel,hist})});
  if(p==='/api/cat')return rt.fulfill({contentType:'application/json',body:JSON.stringify({fmt:1,v:{},items:{}})});return rt.fulfill({status:401,body:'{}'})});
 await ev(pg,()=>{UPD_ME={code:300,ver:'7.00',canInstall:true,store:false,native:true};updDraw()});await pg.click('nav [data-v=me]');await pg.click('[data-meg=upd]');
 /* до первой проверки описания нет, окно честно говорит об этом; кнопка в окне проверяет */
 await pg.click('#updApp');await pg.waitForSelector('#updChk2');ok((await pg.innerText('#updInfo')).includes('пока нет'),'без описания: '+await pg.innerText('#updInfo'));
 await pg.click('#updChk2');await pg.waitForSelector('#updRes2');let tx=await pg.innerText('#updInfo');
 ok(tx.includes('NookFit 7.00')&&tx.includes('Описание версии в обновлениях')&&tx.includes('Кадры в списке')&&!tx.includes('Старое')&&!tx.includes('плохая')&&tx.includes('Всё свежее'),'описание установленной версии: '+tx);
 /* без интернета после перезапуска описание на месте */
 off=true;await pg.reload();await pg.waitForTimeout(700);await ev(pg,()=>{UPD_ME={code:300,ver:'7.00',canInstall:true,store:false,native:true};updDraw()});await pg.click('nav [data-v=me]');await pg.click('[data-meg=upd]');await pg.click('#updApp');
 ok((await pg.innerText('#updInfo')).includes('Кадры в списке'),'без интернета описания нет');await pg.click('#updChk2');await pg.waitForSelector('#updRes2');ok((await pg.innerText('#updRes2')).includes('Нет связи'),'нет итога проверки в окне');
 /* вышли две версии: окно новой показывает обе по порядку и «Обновить» */
 off=false;rel=mk(303,'7.02',['NookFit 7.02: третье']);hist=[{code:303,ver:'7.02',notes:rel.notes},{code:302,ver:'7.01',notes:['NookFit 7.01: второе']}].concat(hist);
 await pg.click('#updChk2');await pg.waitForSelector('#updGo');tx=await pg.innerText('#updInfo');
 ok(tx.includes('NookFit 7.02')&&tx.includes('7.01')&&tx.indexOf('Третье')>0&&tx.indexOf('Третье')<tx.indexOf('Второе')&&!tx.includes('Кадры в списке'),'окно новой версии: '+tx);
 await pg.click('#updInfo [data-close]');ok(await pg.isVisible('#updWhat')&&!(await pg.isVisible('#updGo')),'на карточке нет «Что нового»');await pg.click('#updApp .sp');await pg.waitForSelector('#updGo')});
await test('Справочники 5.99: скачиваются с сервера, работают без интернета, своё не трогают, чужое и незнакомое не принимают',async pg=>{
 const EXN={id:'zz_test',n:'Тестовая тяга',t:'strength',eq:['db'],m:['lats'],m2:['biceps'],lv:2,tips:['Спина ровная'],bad:[],evil:'<script>',img:'Нет_такой_папки'};
 let cat={fmt:1,v:{food:'aaaaaaaaaaa1',ex:'bbbbbbbbbbb1',cx:'ccccccccccc1'},items:{
  food:[{id:'f_grechka_varenaya',n:'Гречка варёная',k:111,p:4,f:1,c:21,g:200},{id:'f_test_eda',n:'Тестовая еда',k:123,p:10,f:5,c:7,g:150,fb:2},{n:'Плохая еда',k:'много',p:1,f:1,c:1}],
  ex:[EXN,{id:'squat',n:'Присед с весом тела',t:'strength',eq:['none'],m:['quads','glutes'],m2:['hams','lowback'],lv:1,p:'squat',tips:['Новая подсказка с сервера'],bad:[]},
   {id:'zz_grav',n:'Незнакомый снаряд',t:'strength',eq:['gravitron9'],m:['lats'],m2:[],lv:1},{id:'uabc123',n:'Чужое на u',t:'strength',eq:['db'],m:['lats'],m2:[],lv:1},{id:'zz_mus',n:'Незнакомая мышца',t:'strength',eq:['db'],m:['хвост'],m2:[],lv:1}],
  cx:[{id:'tpl_test',name:'Тестовый комплекс',emoji:'🧪',lv:1,desc:'с сервера',items:[{ex:'zz_test',sets:3,reps:10,w:10,rest:60}]},{id:'tpl_bad',name:'Плохой комплекс',items:[{ex:'нет_такого',sets:3,reps:10}]}]}};
 let off=false,hits=[];
 await pg.route('https://podhod.rufat2005.workers.dev/**',rt=>{const u=new URL(rt.request().url());if(off)return rt.abort();
  if(u.pathname==='/api/app/latest')return rt.fulfill({contentType:'application/json',body:'{"rel":null}'});
  if(u.pathname==='/api/cat'){hits.push(u.search);const have={};(u.searchParams.get('have')||'').split(',').forEach(x=>{const[k,v]=x.split(':');have[k]=v});const o={fmt:cat.fmt,v:cat.v};
   if(u.searchParams.get('get')==='1'){o.items={};for(const k in cat.v)if(have[k]!==cat.v[k])o.items[k]=cat.items[k]}return rt.fulfill({contentType:'application/json',body:JSON.stringify(o)})}
  return rt.fulfill({status:401,contentType:'application/json',body:'{}'})});
 await ev(pg,()=>{S.custom.push({id:'umy1',custom:true,src:'me',n:'Моё упражнение',t:'strength',eq:['db'],m:['chest'],m2:[],lv:1,tips:[],bad:[]});save()});
 const n0=await ev(pg,()=>({ex:ALLX.length,food:FOOD_DB.length,cx:TEMPLATES.length}));
 await pg.click('nav [data-v=me]');await pg.click('[data-meg=upd]');ok((await pg.innerText('#catBox')).includes('Питание')&&(await pg.innerText('#catBox')).includes('Упражнения')&&(await pg.innerText('#catBox')).includes('Комплексы'),'нет строк справочников');
 await pg.click('#updChk');await pg.waitForTimeout(500);
 const a=await ev(pg,()=>({ex:ALLX.length,food:FOOD_DB.length,cx:TEMPLATES.length,nm:EX('zz_test').n,img:EX('zz_test').img,evil:EX('zz_test').evil,tip:EX('squat').tips[0],chk:EX('squat').chk,gr:FOOD_DB.find(x=>x.n==='Гречка варёная').k,te:FOOD_DB.find(x=>x.n==='Тестовая еда'),tpl:TEMPLATES.find(t=>t.name==='Тестовый комплекс'),
  bad:[EX('zz_grav').n,EX('uabc123').n,EX('zz_mus').n],badF:FOOD_DB.some(x=>x.n==='Плохая еда'),badT:TEMPLATES.some(t=>t.name==='Плохой комплекс'),my:S.custom.map(e=>e.id+e.n).join()}));
 ok(a.ex===n0.ex+1&&a.nm==='Тестовая тяга','новое упражнение не добавилось: '+a.ex+' '+a.nm);ok(a.evil===undefined&&a.img===undefined,'незнакомые поля и чужая картинка прошли в справочник');
 ok(a.tip==='Новая подсказка с сервера'&&a.chk==='squat','зашитое упражнение не обновилось или потеряло проверку техники');
 ok(a.bad[0]==='zz_grav'&&a.bad[1]==='uabc123'&&a.bad[2]==='zz_mus','принята запись с незнакомым снарядом, мышцей или чужим id: '+a.bad);
 ok(a.food===n0.food+1&&a.gr===111&&a.te&&a.te.fb===2&&!a.badF,'питание: '+JSON.stringify([a.food,a.gr,a.te,a.badF]));ok(a.cx===n0.cx+1&&a.tpl&&a.tpl.items[0].ex==='zz_test'&&!a.badT,'комплексы: '+a.cx);
 ok(a.my==='umy1Моё упражнение','своё упражнение изменилось: '+a.my);ok((await pg.innerText('#catBox')).includes('свежие')&&!(await pg.isVisible('#catGet')),'после обновления строки не «свежие»');
 /* в библиотеке и в готовых комплексах новое видно */
 await pg.click('nav [data-v=home]');await ev(pg,()=>show('lib'));ok(await ev(pg,()=>allEx().some(e=>e.id==='zz_test')),'нет в общем списке');
 /* без интернета после перезапуска работает скачанная копия; повторно ничего не качается, если версии те же */
 off=true;await pg.reload();await pg.waitForTimeout(800);
 const b=await ev(pg,()=>({nm:EX('zz_test').n,te:FOOD_DB.some(x=>x.n==='Тестовая еда'),tpl:TEMPLATES.some(t=>t.name==='Тестовый комплекс'),tip:EX('squat').tips[0],ex:ALLX.length}));
 ok(b.nm==='Тестовая тяга'&&b.te&&b.tpl&&b.tip==='Новая подсказка с сервера'&&b.ex===n0.ex+1,'без интернета скачанная копия не применилась: '+JSON.stringify(b));
 off=false;hits=[];await pg.click('nav [data-v=me]');await pg.click('[data-meg=upd]');await pg.click('#updChk');await pg.waitForTimeout(400);ok(hits.length===1&&hits[0].includes('bbbbbbbbbbb1'),'телефон не прислал свои версии: '+hits);ok(await ev(pg,()=>ALLX.length)===n0.ex+1,'справочник применился дважды');
 /* «Автообновление» выключено: о новом говорят строка, кнопка и карточка на «Сводке», само не качается */
 await pg.click('#catAutoTg');ok(await ev(pg,()=>S.settings.catAuto===false),'«Автообновление» не выключилось');
 await ev(pg,()=>{S.cx.push({id:'c_t',name:'Мой',items:[{ex:'zz_test',sets:3,reps:10,w:10,rest:60}]});save()});
 cat={...cat,v:{...cat.v,ex:'bbbbbbbbbbb2'},items:{...cat.items,ex:cat.items.ex.filter(x=>x.id!=='zz_test').concat({id:'zz_two',n:'Второе с сервера',t:'core',eq:['none'],m:['abs'],m2:[],lv:1})}};
 await pg.click('#updChk');await pg.waitForTimeout(400);ok(await pg.isVisible('#catGet')&&(await pg.innerText('[data-cat=ex]')).includes('новое')&&!(await pg.innerText('[data-cat=food]')).includes('новое'),'устаревший справочник не помечен');
 ok(await ev(pg,()=>EX('zz_two').n==='zz_two'),'при выключенном «Автообновление» скачалось само');
 await pg.click('nav [data-v=sum]');await pg.waitForSelector('#catCard');ok((await pg.innerText('#catCard')).includes('упражнения'),'карточка на «Сводке» не называет справочник');
 await pg.click('#catCard [data-upd=catget]');await pg.waitForTimeout(500);ok(await ev(pg,()=>EX('zz_two').n==='Второе с сервера'),'кнопка на «Сводке» не обновила');ok(!(await pg.isVisible('#catCard')),'карточка осталась после обновления');
 /* упражнение убрали из общего справочника, а оно стоит в моём комплексе: название остаётся */
 await pg.reload();await pg.waitForTimeout(800);const g=await ev(pg,()=>({n:EX('zz_test').n,all:allEx().some(e=>e.id==='zz_test'),cx:S.cx.some(c=>c.id==='c_t'),my:S.custom.some(e=>e.id==='umy1')}));
 ok(g.n==='Тестовая тяга'&&!g.all&&g.cx&&g.my,'убранное упражнение потеряло название в моём комплексе: '+JSON.stringify(g))});

await test('Справочники 5.99: справочник, собранный для сервера, совпадает с зашитым (ничего не теряется и не меняется)',async pg=>{
 await import('../../server/gen-data.mjs');const {CAT}=await import('../../server/src/cat.js?'+Date.now());
 const r=await pg.evaluate(C=>{const n={ex:ALLX.filter(e=>!(/^n_/.test(e.id)&&NO_PLAN.has(e.id)))/* 6.33: «только по желанию» телефону не отдаются */.length,food:FOOD_DB.length,cx:TEMPLATES.length,eq:catCount('eq')};const bad={eq:C.items.eq.filter(x=>!catCleanEq(x)).map(x=>x.id),ex:C.items.ex.filter(x=>!catCleanEx(x)).map(x=>x.id),food:C.items.food.filter(x=>!catCleanFood(x)).map(x=>x.n),cx:C.items.cx.filter(x=>!catCleanCx(x,id=>ALLX.some(e=>e.id===id))).map(x=>x.name)};
  const all=()=>JSON.stringify([ALLX,FOOD_DB,TEMPLATES.map(t=>({...t,id:undefined})),EQUIP,MACH_GRP,MACH_REF,MACH,EQ_MACH,EQ_SIMPLE,EQ_CARDIO,EQ_GYM,EQ_PH]);const snap=all();const res={eq:catApply('eq',C.items.eq),ex:catApply('ex',C.items.ex),food:catApply('food',C.items.food),cx:catApply('cx',C.items.cx)};
  return{n,bad,res,same:snap===all(),cn:C.n}},CAT);
 ok(!r.bad.ex.length&&!r.bad.food.length&&!r.bad.cx.length&&!r.bad.eq.length,'приложение отвергает записи своего же справочника: '+JSON.stringify(r.bad));
 ok(r.cn.ex===r.n.ex&&r.cn.food===r.n.food&&r.cn.cx===r.n.cx&&r.cn.eq===r.n.eq,'на сервере другое число записей: '+JSON.stringify([r.cn,r.n]));
 ok(r.res.ex.add===0&&r.res.food.add===0&&r.res.cx.add===0&&r.res.eq.add===0&&r.res.eq.upd===0&&!r.res.eq.skip&&!r.res.ex.skip&&!r.res.cx.skip,'наложение добавило записи: '+JSON.stringify(r.res));ok(r.same,'наложение своего же справочника изменило данные: '+JSON.stringify(r.res))});
await test('Инвентарь 6.15: справочник инвентаря с сервера, упражнения с новым инвентарём, «нужна новая версия»',async pg=>{
 const PH='img/Pushups/0.jpg',exB={id:'zz_bag',n:'Удары по мешку',t:'strength',eq:['zzbag'],m:['shoulders'],m2:[],lv:1},exM={id:'zz_m',n:'Жим в тест-тренажёре',t:'strength',eq:['mach'],mc:'zzmach',m:['chest'],m2:[],lv:1};
 const good=[{id:'zzbag',n:'Мешок',k:'inv',gym:1,ph:PH},{id:'zzmach',n:'Тест-тренажёр',k:'mach',g:'zgrp',ph:PH},{id:'zgrp',n:'Тестовая группа',k:'grp'},{id:'db',n:'Гантели',k:'inv'}];
 const evil=[{id:'db',n:'Взлом',k:'mach',g:'legs'},{id:'zzx',n:'Неизвестный вид',k:'ufo'},{id:'constructor',n:'Ловушка',k:'inv'}];
 let cat={fmt:1,v:{food:'aaaaaaaaaaa1',ex:'bbbbbbbbbbb1',cx:'ccccccccccc1',eq:'ddddddddddd1'},items:{food:[],cx:[],ex:[exB,exM],eq:[]}},off=false;
 await pg.route('https://podhod.rufat2005.workers.dev/**',rt=>{const u=new URL(rt.request().url());if(off)return rt.abort();
  if(u.pathname==='/api/app/latest')return rt.fulfill({contentType:'application/json',body:'{"rel":null}'});
  if(u.pathname==='/api/cat'){const have={};(u.searchParams.get('have')||'').split(',').forEach(x=>{const[k,v]=x.split(':');have[k]=v});const o={fmt:cat.fmt,v:cat.v};
   if(u.searchParams.get('get')==='1'){o.items={};for(const k in cat.v)if(k in have&&have[k]!==cat.v[k])o.items[k]=cat.items[k]}return rt.fulfill({contentType:'application/json',body:JSON.stringify(o)})}
  return rt.fulfill({status:401,contentType:'application/json',body:'{}'})});
 const chk=async()=>{await pg.click('#updChk');await pg.waitForTimeout(500)};
 await pg.click('nav [data-v=me]');await pg.click('[data-meg=upd]');ok((await pg.innerText('[data-cat=eq]')).includes('Инвентарь'),'нет строки «Инвентарь»');
 const n0=await ev(pg,()=>catCount('eq'));ok(n0>30&&(await pg.innerText('[data-cat=eq]')).includes(String(n0)),'в строке не то число: '+n0);
 /* упражнения пришли раньше инвентаря: программа их не понимает, пропускает и говорит об этом */
 await chk();let r=await ev(pg,()=>({a:EX('zz_bag').n,b:EX('zz_m').n,need:(document.getElementById('catNeed')||{}).innerText||'',row:document.querySelector('[data-cat=ex]').innerText}));
 ok(r.a==='zz_bag'&&r.b==='zz_m','упражнение с незнакомым инвентарём или тренажёром принято: '+JSON.stringify(r));ok(/2 записи ждут/.test(r.need)&&r.row.includes('частично'),'не сказано, что записям нужна новая версия: '+JSON.stringify(r));
 /* пришёл инвентарь: те же упражнения (их версия не менялась) теперь понятны; чужое и занятое не принято */
 cat={...cat,v:{...cat.v,eq:'ddddddddddd2'},items:{...cat.items,eq:good.concat(evil)}};await chk();
 r=await ev(pg,()=>({bag:EQUIP.zzbag,simple:EQ_SIMPLE.includes('zzbag'),gym:EQ_GYM.includes('zzbag'),ph:EQ_PH.zzbag,mach:MACH.zzmach,ref:MACH_REF.find(m=>m.id==='zzmach'),grp:MACH_GRP.zgrp,db:EQUIP.db,dbM:MACH.db,dbRef:MACH_REF.some(m=>m.id==='db'),zzx:EQUIP.zzx,con:Object.prototype.hasOwnProperty.call(EQUIP,'constructor'),
  a:EX('zz_bag').n,b:EX('zz_m').mc,names:eqNames(EX('zz_m')).join(),tile:eqTile('zzbag',false,''),n:catCount('eq'),need:(document.getElementById('catNeed')||{}).innerText||'',rowE:document.querySelector('[data-cat=eq]').innerText,rowX:document.querySelector('[data-cat=ex]').innerText}));
 ok(r.bag==='Мешок'&&r.simple&&r.gym&&r.ph&&r.mach==='Тест-тренажёр'&&r.ref&&r.ref.g==='zgrp'&&!r.ref.eq&&r.grp==='Тестовая группа','инвентарь с сервера не применился: '+JSON.stringify(r));
 ok(r.db==='Гантели'&&r.dbM===undefined&&!r.dbRef&&r.zzx===undefined&&!r.con,'принята чужая или вредная запись инвентаря: '+JSON.stringify(r));
 ok(r.a==='Удары по мешку'&&r.b==='zzmach'&&r.names==='Тест-тренажёр'&&r.tile.includes('Мешок'),'упражнения с новым инвентарём не появились: '+JSON.stringify(r));
 ok(r.n===n0+2&&/3 записи ждут/.test(r.need)&&r.rowE.includes('частично')&&r.rowX.includes('свежие'),'счёт и пометки: '+JSON.stringify([r.n,r.need,r.rowE,r.rowX]));
 /* в инвентаре новое можно отметить, отмеченное раньше не тронуто */
 const eq0=await ev(pg,()=>JSON.stringify([S.profile.equip,S.inv&&S.inv.mach]));
 /* всё понятно: предупреждения нет */
 cat={...cat,v:{...cat.v,eq:'ddddddddddd3'},items:{...cat.items,eq:good}};await chk();ok(!(await pg.$('#catNeed'))&&(await pg.innerText('[data-cat=eq]')).includes('свежие'),'предупреждение осталось, хотя всё понятно');
 ok(await ev(pg,()=>JSON.stringify([S.profile.equip,S.inv&&S.inv.mach]))===eq0,'отмеченный инвентарь пользователя изменился');
 /* без интернета после перезапуска работает скачанная копия */
 off=true;await pg.reload();await pg.waitForTimeout(800);r=await ev(pg,()=>({bag:EQUIP.zzbag,mach:MACH.zzmach,a:EX('zz_bag').n,b:EX('zz_m').mc}));ok(r.bag==='Мешок'&&r.mach==='Тест-тренажёр'&&r.a==='Удары по мешку'&&r.b==='zzmach','без интернета инвентарь не применился: '+JSON.stringify(r));
 /* сервер перешёл на новый формат: ничего не ломается, экран просит обновить программу */
 off=false;cat={...cat,fmt:2};await pg.click('nav [data-v=me]');await pg.click('[data-meg=upd]');await chk();r=await ev(pg,()=>({need:(document.getElementById('catNeed')||{}).innerText||'',bag:EQUIP.zzbag}));ok(/новая NookFit/.test(r.need)&&/формат/.test(r.need)&&r.bag==='Мешок','новый формат: '+JSON.stringify(r))});
await test('6.02: своё упражнение: создание, правка, фильтр «Свои», вес по сторонам, доступ ИИ',async pg=>{
 await ev(pg,()=>{S.custom=[];LF.mine=false;show('lib')});ok(!(await pg.$('#libBox [data-own]')),'фильтр «Свои» виден без своих упражнений');
 await pg.click('#libBox [data-newex]');await pg.waitForSelector('#nxOk');await pg.click('#nxOk');ok(await pg.isVisible('#nxOk'),'создалось без названия');
 await pg.fill('#nxN','Тяга блока');await pg.click('#nxOk');ok(await pg.isVisible('#nxOk'),'создалось без мышц');
 await pg.click('[data-g=m] [data-v=lats]');await pg.click('[data-g=m2] [data-v=biceps]');await pg.click('[data-g=m2] [data-v=lats]');
 ok(await ev(pg,()=>!document.querySelector('[data-g=m] [data-v=lats]').classList.contains('on')&&document.querySelector('[data-g=m2] [data-v=lats]').classList.contains('on')),'мышца отмечена и основной, и помогающей');await pg.click('[data-g=m] [data-v=lats]');
 /* гантели выбраны: «В каждой руке» видно; убрал гантели: пропало */
 ok(await pg.isVisible('[data-g=wm] [data-v=two]'),'нет «В каждой руке» при гантелях');await pg.click('[data-g=eq] [data-v=db]');ok(!(await pg.isVisible('[data-g=wm] [data-v=two]'))&&await ev(pg,()=>document.querySelector('[data-g=wm] [data-v=one]').classList.contains('on')),'«В каждой руке» без гантелей');
 await pg.click('[data-g=k] [data-v=time]');ok(!(await pg.isVisible('#nxWB')),'вес показан у упражнения на время');await pg.click('[data-g=k] [data-v=reps]');
 await pg.click('[data-g=eq] [data-v=db]');await pg.click('[data-g=wm] [data-v=alt]');await pg.click('[data-g=lv] [data-v="2"]');await pg.selectOption('#nxP','row');await pg.fill('#nxT','Тяни локтем\n\nСпина прямая');await pg.click('#nxOk');
 await pg.waitForSelector('#exEdit');let r=await ev(pg,()=>{const x=S.custom[0];return{x,mul:wMul(x.id),ps:perSide(x),kind:kindOf(x),src:document.getElementById('exSrc').textContent,tips:document.getElementById('exd').textContent.includes('Спина прямая')}});
 ok(r.x.n==='Тяга блока'&&r.x.custom&&r.x.src==='me'&&/^u/.test(r.x.id)&&r.x.m.join()==='lats'&&r.x.m2.join()==='biceps'&&r.x.eq.join()==='db'&&r.x.lv===2&&r.x.p==='row'&&r.x.alt&&r.x.one&&r.x.tips.length===2&&r.mul===2&&r.ps&&r.kind==='reps'&&/твоё/.test(r.src)&&r.tips,JSON.stringify(r));
 /* правка: то же окно с прежними значениями, id не меняется */
 const id=r.x.id;await pg.click('#exEdit');await pg.waitForSelector('#nxOk');ok(await pg.inputValue('#nxN')==='Тяга блока'&&await pg.inputValue('#nxP')==='row'&&await ev(pg,()=>document.querySelector('[data-g=wm] [data-v=alt]').classList.contains('on')&&document.querySelector('[data-g=m2] [data-v=biceps]').classList.contains('on')),'правка открылась не с прежними значениями');
 await pg.fill('#nxN','Тяга блока к поясу');await pg.click('[data-g=wm] [data-v=two]');await pg.click('[data-g=k] [data-v=reps]');await pg.click('#nxOk');await pg.waitForSelector('#exEdit');
 r=await ev(pg,i=>{const x=S.custom[0];return{n:S.custom.length,id:x.id===i,nm:x.n,one:!!x.one,alt:!!x.alt,mul:wMul(x.id),h:document.querySelector('#exd h2').textContent}},id);ok(r.n===1&&r.id&&r.nm==='Тяга блока к поясу'&&!r.one&&!r.alt&&r.mul===2&&r.h==='Тяга блока к поясу',JSON.stringify(r));
 /* повтор названия не создаётся */
 await ev(pg,()=>{closeFull('exd');newExercise()});await pg.fill('#nxN','тяга блока к поясу');await pg.click('[data-g=m] [data-v=abs]');await pg.click('#nxOk');ok(await pg.isVisible('#nxOk')&&await ev(pg,()=>S.custom.length===1),'создался дубль по названию');await ev(pg,()=>closeSheet());
 /* фильтр «Свои» и пометка в списке */
 await pg.click('#libBox [data-own]');r=await ev(pg,()=>({n:document.querySelectorAll('#libBox .libl .card:last-child .exr').length,tag:!!document.querySelector('#libBox .exr .myxt')}));ok(r.n===1&&r.tag,JSON.stringify(r));await pg.click('#libBox [data-clr]');ok(await ev(pg,()=>!LF.own),'сброс не снял «Свои»');
 /* своё упражнение, добавленное ИИ: подпись и работа в комплексе */
 r=await ev(pg,()=>{S.custom.push({id:'uai1',n:'Гакк-присед',custom:true,src:'ai',t:'strength',k:'reps',eq:['none'],m:['quads'],m2:['glutes'],lv:2,p:'squat',one:true,tips:['Колени по носкам'],bad:['Отрыв пяток'],mt:Date.now()});S.cx.push({id:'cmy',name:'Свои',user:true,items:[newItem('uai1'),newItem(S.custom[0].id)]});save();openEx('uai1');return{src:document.getElementById('exSrc').textContent,line:itemLine(S.cx.find(c=>c.id==='cmy').items[0])}});ok(/ИИ/.test(r.src)&&r.line,JSON.stringify(r));
 /* доступ ИИ: отдельный пункт с «Читать» и «Менять» */
 await ev(pg,()=>{closeFull('exd');S.sync.url='https://x.invalid';S.sync.token='t';renderCloud()});await pg.click('nav [data-v=me]');await ev(pg,()=>meOpen('all'));
 ok(await ev(pg,()=>shR('ex')&&S.share.w_ex===false&&S.share.w_plan===true&&SHARE_G[0][1].includes('ex')),'по умолчанию у своих упражнений должно быть: читать включено, менять выключено');await pg.click('#cloudBox [data-sharew=ex]');ok(await ev(pg,()=>shR('ex')&&S.share.w_ex===true),'«Менять» не включилось');await pg.click('#cloudBox [data-share=ex]');ok(await ev(pg,()=>S.share.ex===false&&S.share.w_ex===false),'выключение чтения не сняло запись');await pg.click('#cloudBox [data-sharew=ex]');ok(await ev(pg,()=>S.share.ex===true&&S.share.w_ex===true),'«Менять» не включило чтение')});

await test('Картинки 6.00: анимация нового упражнения качается по требованию один раз, работает без интернета, «Только Wi-Fi» бережёт мобильный интернет',async pg=>{
 const mk=(id,n)=>({id,n,t:'strength',eq:['db'],m:['lats'],m2:[],lv:1,tips:[],bad:[],an:1});
 const cat={fmt:1,v:{food:'aaaaaaaaaaa1',ex:'bbbbbbbbbbb1',cx:'ccccccccccc1'},items:{food:[],cx:[],ex:[mk('zz_one','Первое новое'),mk('zz_two','Второе новое'),{...mk('zz_evil','Без обещания'),an:0}]}};
 let hits=[],off=false;const webp=fs.readFileSync(path.join(ROOT,'app/img/an/squat.webp'));
 await pg.route('https://podhod.rufat2005.workers.dev/**',rt=>{const u=new URL(rt.request().url());if(u.pathname==='/api/cat')return rt.fulfill({contentType:'application/json',body:JSON.stringify(u.searchParams.get('get')==='1'?cat:{fmt:1,v:cat.v})});return rt.fulfill({contentType:'application/json',body:'{"rel":null}'})});
 await pg.route('https://raw.githubusercontent.com/**',rt=>rt.abort());await pg.route('https://nookfit.app/**',rt=>{const u=rt.request().url();hits.push(u);if(off)return rt.abort();rt.fulfill({contentType:'image/webp',headers:{'Access-Control-Allow-Origin':'*'},body:webp})});
 const shown=async()=>{await pg.waitForTimeout(700);return ev(pg,()=>{const im=document.querySelector('#exAnim img');return im?{src:im.getAttribute('src').slice(0,5),w:im.naturalWidth,vis:im.style.visibility}:null})};
 await ev(pg,()=>catCheck(true));ok(await ev(pg,()=>EX('zz_one').n==='Первое новое'&&EX_ANI.has('zz_one')&&!EX_ANI.has('zz_evil')),'справочник не отметил анимацию нового упражнения');
 await ev(pg,()=>openEx('zz_one'));let a=await shown();ok(a&&a.src==='blob:'&&a.w>0&&a.vis!=='hidden','анимация не подгрузилась: '+JSON.stringify(a));
 ok(hits.length===1&&hits[0]==='https://nookfit.app/app/img/an/zz_one.webp','качалось не то или не оттуда: '+hits);
 await ev(pg,()=>{closeFull('exd');openEx('zz_one')});a=await shown();ok(a.src==='blob:'&&hits.length===1,'повторный показ качает заново');
 /* без интернета после перезапуска: из хранилища телефона */
 off=true;await pg.reload();await pg.waitForTimeout(800);await ev(pg,()=>openEx('zz_one'));a=await shown();ok(a&&a.src==='blob:'&&a.w>0&&hits.length===1,'без интернета скачанная анимация не показалась: '+JSON.stringify(a)+' '+hits.length);
 /* то, чего справочник не обещал, не качается никогда */
 off=false;await ev(pg,()=>{closeFull('exd');const im=new Image();im.id='zzprobe';im.src='img/an/zz_evil.webp';document.body.appendChild(im)});await pg.waitForTimeout(400);ok(hits.length===1,'скачан файл, которого нет в справочнике');
 /* мобильный интернет и «Только Wi-Fi»: не качаем; выключили настройку — качаем */
 await ev(pg,()=>{Object.defineProperty(navigator,'connection',{value:{type:'cellular'},configurable:true});openEx('zz_two')});a=await shown();ok(hits.length===1&&(!a||a.src!=='blob:'),'при «Только Wi-Fi» скачано через мобильный интернет');
 await ev(pg,()=>{closeFull('exd');show('me');meOpen('upd')});await pg.click('#mediaWifiTg');ok(await ev(pg,()=>S.settings.mediaWifi===false),'«Только Wi-Fi» не выключилось');
 await ev(pg,()=>openEx('zz_two'));a=await shown();ok(a&&a.src==='blob:'&&hits.length===2&&hits[1].endsWith('/img/an/zz_two.webp'),'после выключения «Только Wi-Fi» не скачалось: '+JSON.stringify(a))});

await test('Кадры 6.16: в списках у упражнения с анимацией наш неподвижный кадр, он лежит в приложении',async pg=>{
 const r=await ev(pg,()=>({ids:[...EX_ANI],th:thumb(EX('kneepush')),img:EX('kneepush').img||''}));const dir=path.join(ROOT,'app','img');
 const no=r.ids.filter(id=>fs.existsSync(path.join(dir,'an',id+'.webp'))&&!fs.existsSync(path.join(dir,'at',id+'.webp')));ok(!no.length,'нет кадра для списка (запусти python3 app/build/an_thumbs.py): '+no.join());
 /* 6.30: «+» стоит в строке меню и переключатели «Обновлений» не закрывает, поэтому есть на всех экранах */
 await pg.click('nav [data-v=me]');await pg.click('[data-meg=upd]');ok(await pg.isVisible('#qaFab')&&await ev(pg,()=>$('qaFab').getBoundingClientRect().top>=document.querySelector('nav').getBoundingClientRect().top),'в «Обновлениях» «+» нет или он над страницей');
 await ev(pg,()=>meOpen(''));ok(await pg.isVisible('#qaFab'),'«+» пропал вне «Обновлений»');await pg.click('nav [data-v=home]');ok(await pg.isVisible('#qaFab'),'«+» пропал на «Тренировках»');
 ok(r.th.includes('img/at/kneepush.webp')&&!r.th.includes('img/an/'),'список берёт не кадр: '+r.th);ok(r.img!=='Incline_Push-Up','у отжиманий с колен фото другого упражнения');
 await ev(pg,()=>show('lib'));await pg.waitForTimeout(600);
 const l=await ev(pg,()=>{const a=[...document.querySelectorAll('#libBox img.exart')].filter(i=>/img\/at\//.test(i.getAttribute('src')||''));return{n:a.length,ok:a.filter(i=>i.complete&&i.naturalWidth>0).length,big:a.filter(i=>i.naturalWidth>240).length,an:document.querySelectorAll('#libBox img[src*="img/an/"]').length}});
 ok(l.n>5&&l.an===0&&l.big===0,'в списке не кадры: '+JSON.stringify(l));
 /* кадра нет (упражнение новее приложения): показывается рисунок, фото или фигурка, пустого места нет */
 const f=await ev(pg,async()=>{EX_ANI.add('plank_zz');const d=document.createElement('div');d.innerHTML='<img class="exart" src="img/at/squat_zz.webp">';document.body.appendChild(d);EX_ANI.add('squat_zz');await new Promise(r=>setTimeout(r,700));const h=d.innerHTML;d.remove();return h});
 ok(!/img\/at\/squat_zz/.test(f)||/svg/.test(f),'нет запасной картинки: '+f.slice(0,200))});
await test('Анимации 6.04: в приложении их нет — свои качаются заранее, чужие при открытии, в списках неподвижный кадр',async pg=>{
 let hits=[];const webp=fs.readFileSync(path.join(ROOT,'app/img/an/squat.webp'));const idOf=u=>u.split('/img/an/')[1].replace('.webp','');
 await pg.route('**/app/img/an/**',rt=>rt.fulfill({status:404,body:''}));
 await pg.route('https://raw.githubusercontent.com/**',rt=>rt.abort());await pg.route('https://nookfit.app/**',rt=>{hits.push(rt.request().url());rt.fulfill({contentType:'image/webp',headers:{'Access-Control-Allow-Origin':'*'},body:webp})});
 await pg.reload();await pg.waitForTimeout(900);await ev(pg,()=>mediaPrefetch(0));await pg.waitForTimeout(2500);
 const mine=await ev(pg,()=>[...mediaMine()].filter(id=>EX_ANI.has(id)));ok(mine.length>2,'в демо нет своих комплексов с анимациями');
 const got=new Set(hits.map(idOf));ok(mine.every(id=>got.has(id)),'не все анимации своих комплексов скачаны заранее: '+mine.filter(id=>!got.has(id)));ok([...got].every(id=>mine.includes(id)),'заранее скачано лишнее: '+[...got].filter(id=>!mine.includes(id)));
 ok(hits.every(u=>u.startsWith('https://nookfit.app/app/img/an/')),'качалось не с нашего адреса');
 /* список упражнений: анимации не качаются, показан неподвижный кадр из приложения (6.16) */
 const n1=hits.length;await ev(pg,()=>show('lib'));await pg.waitForTimeout(1200);await ev(pg,()=>window.scrollTo(0,1500));await pg.waitForTimeout(1200);ok(hits.length===n1,'список упражнений качает анимации: '+hits.slice(n1).map(idOf));
 const lib=await ev(pg,()=>{const ims=[...document.querySelectorAll('#v-lib img')].filter(i=>/^img\/at\//.test(i.getAttribute('src')||'')&&i.naturalWidth>0);return{n:ims.length,an:ims.filter(i=>(i.getAttribute('src')||'').startsWith('img/an/')).length,blob:ims.filter(i=>i.src.startsWith('blob:')).length,hid:ims.filter(i=>i.style.visibility==='hidden').length}});
 ok(lib.n>0&&lib.an===0&&lib.hid===0,'в списке остались пустые места вместо анимаций: '+JSON.stringify(lib));
 /* открыли чужое упражнение: анимация скачалась и показалась, потом видна и в списке */
 const other=await ev(pg,()=>[...EX_ANI].find(id=>!mediaMine().has(id)&&EX(id).img));await ev(pg,id=>openEx(id),other);await pg.waitForTimeout(900);
 ok(hits.length===n1+1&&idOf(hits[n1])===other,'при открытии упражнения анимация не скачалась: '+other+' '+hits.slice(n1).map(idOf)+' '+await ev(pg,()=>document.querySelector('#exAnim').innerHTML.slice(0,200)));ok(await ev(pg,()=>{const im=document.querySelector('#exAnim img');return!!im&&im.src.startsWith('blob:')&&im.naturalWidth>0}),'анимация в карточке не показалась');
 /* мобильный интернет при «Только Wi-Fi»: не качаем, в карточке неподвижный кадр */
 const other2=await ev(pg,o=>[...EX_ANI].find(id=>id!==o&&!mediaMine().has(id)&&EX(id).img&&!EX_ART.has(id)),other);
 await ev(pg,id=>{closeFull('exd');Object.defineProperty(navigator,'connection',{value:{type:'cellular'},configurable:true});openEx(id)},other2);await pg.waitForTimeout(900);
 ok(hits.length===n1+1,'скачано через мобильный интернет при «Только Wi-Fi»');ok(await ev(pg,()=>{const im=document.querySelector('#exAnim img');return!!im&&/^img\/at\//.test(im.getAttribute('src'))&&im.naturalWidth>0}),'вместо нескачанной анимации нет кадра')});
await test('6.06: вторая партия упражнений: фото, новое оборудование, поиск',async pg=>{
 const r=await ev(pg,()=>({n:allEx().length,noimg:LIB_EXTRA.slice(139).filter(e=>!e.img).map(e=>e.id),badEq:allEx().filter(e=>e.eq.some(x=>!EQUIP[x])).map(e=>e.id),badM:allEx().filter(e=>e.m.concat(e.m2||[]).some(x=>!MUS[x])||!TYPES[e.t]).map(e=>e.id),
  dupN:allEx().map(e=>e.n).filter((x,i,a)=>a.indexOf(x)!==i),eqs:['band','ball','trx','rope','roller','stair'].map(q=>allEx().filter(e=>e.eq.includes(q)).length),gym:EQ_GYM.includes('band')&&EQ_GYM.includes('stair'),
  band:libFilter(allEx(),{q:'резинка',fav:false,mine:false,t:[],m:[],eq:[]}).length,sumo:libFilter(allEx(),{q:'сумо',fav:false,mine:false,t:[],m:[],eq:[]}).map(e=>e.id),imgs:LIB_EXTRA.map(e=>e.img).filter(Boolean)}));
 ok(r.n>=430,'упражнений мало: '+r.n);ok(!r.noimg.length,'без фото: '+r.noimg);ok(!r.badEq.length&&!r.badM.length,'незнакомое оборудование или мышца: '+r.badEq+' '+r.badM);ok(!r.dupN.length,'повтор названий: '+r.dupN);
 ok(r.eqs.every(x=>x>0)&&r.eqs[0]>=20&&r.gym,'новое оборудование без упражнений: '+r.eqs);ok(r.band>=20,'поиск «резинка»: '+r.band);ok(r.sumo.includes('x_sumo_deadlift'),'поиск «сумо»: '+r.sumo);
 for(const id of r.imgs)ok(fs.existsSync(path.join(ROOT,'app/img',id,'0.jpg'))&&fs.existsSync(path.join(ROOT,'app/img',id,'1.jpg')),'нет файла фото '+id);
 /* без резинок упражнения с ними в план не идут, с резинками идут; карточка нового упражнения открывается с фото или анимацией */
 const p=await ev(pg,()=>{const E=EX('x_band_pull_apart');S.profile.equip=['none'];const a=planOk(E,3);S.profile.equip=['none','band'];return{a,b:planOk(E,3),st:invStart(EX('x_sumo_deadlift'),1)>=0}});ok(!p.a&&p.b&&p.st,'подбор по оборудованию: '+JSON.stringify(p));
 await ev(pg,()=>openEx('x_sumo_deadlift'));await pg.waitForTimeout(300);ok((await pg.textContent('#exd')).includes('Становая тяга сумо')&&await pg.locator('#exd img[src*="Sumo_Deadlift"],#exd img[src*="x_sumo_deadlift"]').count()>0,'карточка нового упражнения без фото и анимации')});

await test('Круговая: переключатель в комплексе, отдых после круга, пометка, выключатель в настройках',async pg=>{
 await ev(pg,()=>{const it=id=>Object.assign(newItem(id),{sets:2});S.cx.push({id:'cr1',name:'Круг',user:true,items:[it('bench'),it('row'),it('squat'),it('bike')]});save();editCx('cr1')});
 ok(await pg.isVisible('#cxCirc')&&await pg.locator('#cxCirc .seg').count()===0,'нет переключателя или отдых показан заранее');const sl=await pg.locator('#cxe .sslk').count();ok(sl>0,'нет связок суперсета');
 await pg.click('#cxCirc [data-circ=tg]');ok(await ev(pg,()=>{const c=S.cx.find(x=>x.id==='cr1');return c.circ===1&&c.circR===90})&&await pg.locator('#cxe .sslk').count()===0,'круговая не включилась или связки остались');
 await pg.click('#cxCirc [data-circ="120"]');ok(await ev(pg,()=>S.cx.find(x=>x.id==='cr1').circR)===120&&(await pg.getAttribute('#cxCirc [data-circ="120"]','class')).includes('on'),'отдых после круга не записан');
 await ev(pg,()=>{closeFull('cxe');cxView('cr1')});ok(await pg.isVisible('#cvCirc'),'нет пометки в просмотре');await ev(pg,()=>closeSheet());
 await ev(pg,()=>openSettings());ok(await pg.locator('#stCirc .tg.on').count()===1,'нет строки в настройках');await ev(pg,()=>document.querySelector('#stCirc [data-xtg]').click());
 ok(await ev(pg,()=>S.settings.circ)===false&&await pg.locator('#stCirc .tg.on').count()===0,'выключатель не сработал');
 await ev(pg,()=>{closeFull('stg');editCx('cr1')});ok(await pg.locator('#cxCirc').count()===0&&await pg.locator('#cxe .sslk').count()===sl,'выключенная круговая видна в комплексе');
 const off=await ev(pg,async()=>{closeFull('cxe');await startCx('cr1');const r=!!S.active.circ;S.active=null;S.settings.circ=true;save();return r});ok(off===false,'выключенная круговая запустилась');});
await test('Круговая в тренировке: подходы по кругу, отдых только после круга, кардио в конце',async pg=>{
 const r=await ev(pg,async()=>{window.T_NOASK=true;const it=(id,o)=>Object.assign(newItem(id),{sets:2,rest:60},o);S.cx.push({id:'cr2',name:'Круг',user:true,circ:1,circR:120,items:[it('bench',{ss:'q1'}),it('row',{ss:'q1'}),it('squat',{sets:3}),it('bike')]});
  await startItems('Круг',S.cx.find(x=>x.id==='cr2').items,'cr2');const a=S.active,seq=[],rest=[],tips=[];const on=()=>document.getElementById('rest').classList.contains('on');
  for(let n=0;n<7;n++){const nx=nextSet();seq.push(nx.join(''));const t=document.getElementById('woCirc');tips.push(t?t.textContent.match(/Круг (\d) из (\d)/).slice(1).join('/'):'');ed={i:nx[0],j:nx[1],reps:10,w:10};doneSet();rest.push(on()?rest0():0);stopRest();document.getElementById('rest').classList.remove('on')}
  function rest0(){return S.active.rest?S.active.rest.total:-1}
  return{circ:a.circ,ss:a.ex.map(e=>e.ss||'').join(''),seq,rest,tips,end:nextSet().join(''),r:a.ex.map(e=>e.rest).join()}});
 ok(r.circ&&r.circ.r===120&&r.ss===''&&r.seq.join()==='00,10,20,01,11,21,22'&&r.rest.join()==='0,0,120,0,0,120,120'&&r.end==='30'&&r.r==='60,60,60,60'&&r.tips.join()==='1/3,1/3,1/3,2/3,2/3,2/3,3/3',JSON.stringify(r))});
await test('Навыки: список, путь, «Уже умею», тренировка шага, шаг засчитывается сам, выключатель',async pg=>{
 await ev(pg,()=>{S.hist=S.hist.filter(h=>!(h.ex||[]).some(e=>['kneepush','pushup','plank'].includes(e.id)));delete S.settings.sklSt;save();show('home')});
 ok(await pg.locator('#sklCard').count()===0,'карточка навыков видна без начатых навыков');
 await pg.click('#homeMore');ok(await pg.isVisible('#hmSkl'),'нет строки в меню «Ещё»');await pg.click('#hmSkl');
 ok(await pg.locator('#sklGrid [data-skl]').count()>=4,'мало навыков');await pg.click('#sklGrid [data-skl=push]');
 const p=await ev(pg,()=>{const k=SKL.find(x=>x.id==='push'),L=sklSteps(k);return{n:L.length,rows:document.querySelectorAll('#sklSteps [data-skst]').length,lv:sklLevel(k),kp:L.findIndex(s=>s.ex==='kneepush'),all:L.every(s=>sklHas(s.ex))}});
 ok(p.n>=3&&p.rows===p.n&&p.lv===0&&p.kp>=0&&p.all,JSON.stringify(p));
 /* «Уже умею» до шага с колен */
 for(let i=0;i<p.kp;i++)await pg.click('#sklCan');ok(await ev(pg,()=>sklLevel(SKL[0]))===p.kp,'«Уже умею» не сдвинул шаг');
 ok((await pg.textContent('#sklGo')).includes('шаг '+(p.kp+1)),'кнопка не про текущий шаг');await pg.click('#sklGo');await pg.waitForTimeout(300);
 const a=await ev(pg,()=>S.active&&{t:S.active.title,ex:S.active.ex[0].id,n:S.active.ex[0].sets.length,r:S.active.ex[0].sets[0].reps,on:(S.settings.sklSt.on||[]).join()});
 ok(a&&a.t==='Навык: Отжимания'&&a.ex==='kneepush'&&a.n===3&&a.r===12&&a.on==='push',JSON.stringify(a));
 /* два подхода по норме, третий меньше: шаг не пройден */
 await ev(pg,async()=>{[12,12,9].forEach((r,j)=>{ed={i:0,j,reps:r,w:0};doneSet();stopRest()});await finishWorkout()});await pg.waitForTimeout(700);
 ok(await ev(pg,()=>sklLevel(SKL[0]))===p.kp&&await pg.locator('[data-sklup]').count()===0,'шаг засчитан без нормы');
 const b=await ev(pg,()=>{closeSheet();const k=SKL[0],B=sklBest(sklSteps(k)[sklLevel(k)]);show('home');return{ok:B.ok,top:B.top,p:B.p,card:!!document.querySelector('#sklCard [data-skl=push]'),go:!!document.querySelector('#sklCard [data-sklgo=push]')}});
 ok(b.ok===2&&b.top===12&&b.p>.8&&b.p<1&&b.card&&b.go,JSON.stringify(b));
 /* теперь норма выполнена */
 await pg.click('#sklCard [data-sklgo=push]');await pg.waitForTimeout(300);
 await ev(pg,async()=>{[12,13,12].forEach((r,j)=>{ed={i:0,j,reps:r,w:0};doneSet();stopRest()});await finishWorkout()});await pg.waitForTimeout(700);
 ok(await ev(pg,()=>sklLevel(SKL[0]))===p.kp+1,'шаг не засчитан');ok(await pg.isVisible('[data-sklup=push]')&&(await pg.textContent('[data-sklup=push]')).includes('шаг '+(p.kp+1)+' пройден'),'нет поздравления в итогах');
 await pg.click('[data-sklup=push]');ok(await pg.locator('#sklSteps [data-skst]').count()===p.n&&(await pg.textContent('#sklGo')).includes('шаг '+(p.kp+2)),'путь не открылся на новом шаге');
 /* трудный шаг засчитывает предыдущие; последний шаг завершает навык и убирает его с главной */
 const d=await ev(pg,()=>{const k=SKL.find(x=>x.id==='plank'),L=sklSteps(k);S.hist.push({date:today(),ts:Date.now(),title:'т',dur:600,ex:[{id:'plank',kind:'time',target:60,sets:[{reps:60,w:0},{reps:61,w:0},{reps:60,w:0}]}]});const lv=sklLevel(k);
  S.hist.push({date:today(),ts:Date.now(),title:'т',dur:600,ex:[{id:'plank',kind:'time',target:120,sets:[{reps:125,w:0}]}]});sklPin('plank',true);closeSheet();show('home');return{lv,n:L.length,end:sklLevel(k),card:!!document.querySelector('#sklCard [data-skl=plank]')}});
 ok(d.lv===3&&d.n===4&&d.end===4&&!d.card,JSON.stringify(d));
 await ev(pg,()=>sklPath('plank'));ok(await pg.isVisible('#sklDone')&&await pg.locator('#sklGo').count()===0,'освоенный навык не отмечен');await ev(pg,()=>closeSheet());
 /* выключатель */
 await ev(pg,()=>openSettings());ok(await pg.locator('#stSkl .tg.on').count()===1,'нет строки в настройках');await ev(pg,()=>document.querySelector('#stSkl [data-xtg]').click());
 await ev(pg,()=>{closeFull('stg');show('home')});ok(await pg.locator('#sklCard').count()===0,'карточка осталась после выключения');await pg.click('#homeMore');ok(await pg.locator('#hmSkl').count()===0,'строка меню осталась после выключения');
 ok(await ev(pg,()=>stockSettings().sklSt===undefined&&stockSettings().skl===undefined&&stockSettings().circ===undefined),'умолчания пишутся в настройки')});

await test('6.10: целевой вес ниже здорового не принимается, колени помечают разгибание одной ноги и запрыгивания',async pg=>{
 const d=await ev(pg,()=>{S.profile.height=178;S.med.limits=['knee'];const nm=n=>allEx().find(e=>e.n===n);return{lo:goalWLow(30,178),ok:goalWLow(84,178),a:invLimit(nm('Разгибание одной ноги в тренажёре')).length,b:invLimit(nm('Запрыгивания на скамью')).length,c:invLimit(nm('Жим гантелей лёжа')||EX('bench')).length}});
 ok(d.lo&&d.ok===''&&d.a>0&&d.b>0&&d.c===0,JSON.stringify(d));
 await ev(pg,()=>{S.settings.goalWeight=0;setGoalW(()=>{})});await pg.fill('#gw','30');await pg.click('#gwOk');ok(await ev(pg,()=>!S.settings.goalWeight),'цель 30 кг сохранилась')});

await test('6.10: «приём не записан → Добавить» ставит этот приём и его время',async pg=>{
 {const d=new Date();d.setHours(16,0,0,0);await pg.clock.setFixedTime(d)}
 await ev(pg,()=>{const r=remState();r.food.t=['08:30','13:30','19:30'];r.food.hint=true;foodState().days[today()]={items:[{id:'z',n:'Каша',g:200,kcal:200,t:'08:30'}],water:0};save();FD=today();show('eat');renderFood()});
 ok(/Обед не записан/.test(await pg.innerText('#fdMiss')),'нет карточки про обед');await pg.click('#fdMiss [data-miss=add]');await pg.fill('#rcpQ','рис');await pg.click('#rcpL [data-rcp]');
 const d=await ev(pg,()=>{const el=document.querySelector('#sheetIn'),on=el.querySelector('#feMl .on');return{t:el.querySelector('#feT').value,ml:on&&on.dataset.ml}});ok(d.t==='13:30'&&d.ml==='l',JSON.stringify(d));
 await pg.click('#feOk');ok(await ev(pg,()=>foodDay(today()).items.some(i=>i.t==='13:30'))&&!(await pg.locator('#fdMiss').count()),'карточка осталась после записи')});

await test('6.10: «Главное» и «Анализ» есть на Сводке сразу после запуска',async pg=>{
 await pg.reload();await pg.waitForTimeout(700);const d=await ev(pg,()=>({v:view,q:!!document.querySelector('#sumPage #q3'),a:!!document.querySelector('#sumPage #anSum')}));ok(d.v==='sum'&&d.q&&d.a,JSON.stringify(d))});

await test('6.10: «Стороны» сохраняются в плане ещё не сделанного подхода',async pg=>{
 const id=await ev(pg,()=>allEx().find(e=>perSide(e)&&kindOf(e)==='reps'&&/одной рук/i.test(e.n)).id);
 await ev(pg,async id=>{await startItems('Т',[{ex:id,sets:3,reps:12,w:5,rest:60}])},id);await pg.waitForTimeout(400);
 await ev(pg,()=>{const b=document.createElement('button');b.dataset.wed='0,0';b.style.display='none';document.querySelector('#wo .wrap').appendChild(b);b.click();b.remove()});
 ok(await pg.locator('#sheetIn #sdBox').count()===1,'нет плиток сторон');
 await ev(pg,()=>{for(let i=0;i<3;i++)document.querySelector('#sheetIn [data-sd="r,-1"]').click();document.querySelector('#sheetIn #seOk').click()});
 const d=await ev(pg,()=>{const s=S.active.ex[0].sets[0];return{l:s.l,r:s.r,reps:s.reps,done:!!s.done}});ok(d.l===12&&d.r===9&&d.reps===9&&!d.done,JSON.stringify(d));
 const leg=await ev(pg,()=>{const e=allEx().find(x=>x.n==='Разгибание одной ноги в тренажёре');return{ps:perSide(e),lg:sideLeg(e),ln:itemLine({ex:e.id,sets:3,reps:15,w:10})}});ok(leg.ps&&leg.lg&&leg.ln.includes('на ногу'),JSON.stringify(leg))});

await test('6.10: прибавка веса мягче, быстрый подход не режет план, анализ не ругает за неделю до установки',async pg=>{
 const d=await ev(pg,()=>{const id='x_m_legext';const mk=r=>({date:today(),ts:Date.now(),title:'т',dur:900,ex:[{id,kind:'reps',target:12,full:true,rate:r,sets:[1,2,3].map(()=>({reps:12,w:25,done:true}))}]});
  S.hist=[mk(0)];const a=suggestion({ex:id,sets:3,reps:12,w:25,step:5});S.hist=[mk(8)];const b=suggestion({ex:id,sets:3,reps:12,w:25,step:5});
  const e={id:'plank',kind:'time',sets:[{reps:2,w:0,done:true},{reps:40,w:0},{reps:40,w:0}]};coAdjust(e,0,40,0);
  S.hist=[];S.meas=[{date:today(),weight:90}];S.food.days={};S.planFrom=today();const wd=anWeekDef()===weekStart(today());
  S.hist=[{date:today(),ts:Date.now(),title:'т',dur:60,ex:[]},{date:today(),ts:Date.now(),title:'т',dur:900,ex:[]}];
  return{a,b,adj:e.sets[1].reps,wd,ach:achS().hist.length}});
 ok(d.a&&d.a.up&&d.a.nw===25&&d.a.nr===14,'шаг +20% должен идти повторами: '+JSON.stringify(d.a));ok(d.b&&!d.b.up,'при оценке 8 прибавки быть не должно: '+JSON.stringify(d.b));
 ok(d.adj===40,'подход в 2 секунды срезал план: '+d.adj);ok(d.wd,'анализ открывается на неделе до первых данных');ok(d.ach===1,'обрывок попал в достижения: '+d.ach)});

await test('6.10: «Запись» не предлагает удалённое упражнение, «Сбросить фильтры» очищает поиск',async pg=>{
 const d=await ev(pg,()=>{S.gone=S.gone||{};S.gone.zz_gone={id:'zz_gone',n:'Удалённое',m:['chest'],m2:[],eq:[],lv:1,t:'strength'};S.hist.push({date:today(),ts:Date.now(),title:'з',log:1,dur:0,ex:[{id:'zz_gone',kind:'reps',target:10,sets:[{reps:10,w:0,done:true}]}]});return{r:qlRecent().includes('zz_gone'),l:qlLast()}});
 ok(!d.r&&d.l!=='zz_gone',JSON.stringify(d));
 await ev(pg,()=>show('lib'));await pg.fill('#libBox .lq','йцукенгшщз');await pg.waitForTimeout(200);await pg.click('#libBox [data-clr]');await pg.waitForTimeout(200);
 const q=await ev(pg,()=>({q:LF.q,v:document.querySelector('#libBox .lq').value,n:document.querySelectorAll('#libBox .exr').length}));ok(q.q===''&&q.v===''&&q.n>50,JSON.stringify(q))});

await test('6.11: плечи и давление помечают жимы над головой, скакалку и статику; один вес в инвентаре подгоняет программу',async pg=>{
 const d=await ev(pg,()=>{S.med.limits=['shoulder','bp'];const L=n=>{const e=allEx().find(x=>x.n===n);return e?invLimit(e).join():'нет такого'};
  const r={a:L('Жим гантели одной рукой нейтральным хватом'),b:L('Тяга гантелей к подбородку'),c:L('Подтягивание коленей лёжа'),d:L('Скакалка'),e:L('Сжатие ладоней перед грудью')};
  S.profile.place='home';S.profile.equip=['none','db'];S.inv.plates=[];S.inv.dbHandle=0;S.inv.dbFixed=[3];r.snap=invSnap(EX('goblet'),16);return r});
 ok(/Плечи/.test(d.a)&&/Плечи/.test(d.b)&&!/Плечи/.test(d.c)&&/давление/.test(d.d)&&/давление/.test(d.e),JSON.stringify(d));ok(d.snap===3,'16 кг не подогнались под гантели 3 кг: '+d.snap)});

await test('6.11: вес, вписанный в несделанный подход, не затирается; стороны идут в итоги суммой; пауза не зовёт на тренировку',async pg=>{
 await ev(pg,async()=>{await startItems('Т',[{ex:'goblet',sets:3,reps:10,w:20,rest:0}])});await pg.waitForTimeout(300);
 const wed=(i,j)=>ev(pg,q=>{const b=document.createElement('button');b.dataset.wed=q;b.style.display='none';document.querySelector('#wo .wrap').appendChild(b);b.click();b.remove()},i+','+j);
 await wed(0,2);await ev(pg,()=>{ed.w=16;document.querySelector('#sheetIn #seOk').click()});
 const w=await ev(pg,()=>{[0,1].forEach(j=>{openSet(0,j,true);doneSet()});closeSheet();const r=document.getElementById('rest');if(r)r.classList.remove('on');return S.active.ex[0].sets.map(s=>s.w)});ok(w.join()==='20,20,16','вес третьего подхода: '+w);
 const d=await ev(pg,()=>{const id=allEx().find(e=>perSide(e)&&kindOf(e)==='reps'&&wMul(e.id)===2).id;const h={date:today(),ts:Date.now(),title:'т',dur:600,ex:[{id,kind:'reps',sets:[{reps:9,l:9,r:11,w:3,done:true},{reps:8,l:8,r:12,w:3,done:true},{reps:3,l:3,r:7,w:3,done:true}]}]};const V=recVol(h);
  S.active=null;carePzStart('sick',3,true,true);show('home');const t1=document.getElementById('v-home').innerText;show('sum');const t2=document.getElementById('v-sum').innerText;carePzEnd();
  return{v:V.v,r:V.r,p1:/на паузе/.test(t1),p2:/на паузе/.test(t2),f1:femText('Лейла, твой план готов'),f2:femText('ещё не пробовал')}});
 ok(d.v===150&&d.r===50,'итоги сторон: '+JSON.stringify(d));ok(d.p1&&d.p2,'на паузе приложение зовёт на тренировку: '+JSON.stringify(d));ok(d.f1==='Лейла, твой план готов'&&d.f2==='ещё не пробовала',JSON.stringify(d))});

await test('6.12: план после 50 лет без упражнений уровня 3, одна гиря, поясница, подсказка при вписанном весе, пауза, память мастера',async pg=>{
 const d=await ev(pg,()=>{S.profile.age=52;S.med.limits=['back'];S.profile.place='home';S.profile.equip=['none','kb','bar','band'];S.inv.kb=[16];
  const hard=allEx().filter(e=>e.lv===3&&e.t!=='cardio');const two=allEx().filter(e=>/дв(ух|умя) гир/i.test(e.n));const L=n=>{const e=allEx().find(x=>x.n===n);return e?invLimit(e).join():'нет такого'};
  const r={hard:hard.length,hardOk:hard.filter(e=>planOk(e,3)).length,two:two.length,twoOk:two.filter(eqOk).length,back:L('Тяга штанги обратным хватом')};
  S.profile.age=30;S.med.limits=[];r.young=hard.filter(e=>planOk(e,3)).length;
  const e={id:'squat_bb',kind:'reps',sets:[{reps:6,w:100,rpe:9,done:true},{reps:8,w:115,wm:1},{reps:8,w:115,wm:1}]};coAdjust(e,0,8,100);r.adjW=e.sets[1].w;r.adjT=e.adj?e.adj.t:'';
  carePzStart('sick',3,true,true);r.q3=q3Html();carePzEnd();
  S.profile.lv=3;S.settings.planA={dur:60,lv:3,focus:'all',days:null};const pd=planDefaults();r.pd=pd.dur+'/'+pd.lv;return r});
 ok(d.hard>3&&d.hardOk===0&&d.young>0,'уровень 3 после 50: '+JSON.stringify(d));ok(d.two>0&&d.twoOk===0,'две гири при одной: '+JSON.stringify(d));ok(/Поясница/.test(d.back),'тяга обратным хватом без пометки: '+d.back);
 ok(d.adjW===115&&!/ кг ×/.test(d.adjT)&&/Дальше по/.test(d.adjT),'подсказка расходится со строкой: '+JSON.stringify([d.adjW,d.adjT]));ok(/Пауза: сегодня без тренировки/.test(d.q3),'«Главное» на паузе зовёт тренироваться');ok(d.pd==='60/3','мастер не помнит ответы: '+d.pd)});

await test('Кардио в комплексе: таймер открывается поверх тренировки и запускается, даже если до этого открывали «Справочник» в «Питании»',async pg=>{
 /* встроенный справочник остаётся .full.on.emb на скрытой вкладке: раньше из-за него окно тренировки вставало выше таймера кардио, и «Запустить таймер» будто не нажимался */
 await pg.click('nav [data-v=eat]');await pg.click('#fdRef');await pg.waitForTimeout(200);ok(await ev(pg,()=>$('fref').classList.contains('emb')&&$('fref').classList.contains('on')),'справочник не встроился');
 const top=id=>ev(pg,id=>{const e=document.getElementById(id),r=e.getBoundingClientRect();if(!r.width)return'скрыта';const t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return t===e||e.contains(t)?'':'закрыта: '+((t&&t.closest('.full,.sheet,nav')||{}).id||'?')},id);
 for(const ids of [['x_m_ellip','squat','pushup'],['squat','x_m_ellip','pushup'],['squat','pushup','x_m_run'],['x_m_rower','squat'],['squat','bike'],['squat','x_m_treadwalk']]){
  await ev(pg,async ids=>{S.active=null;bike.run=false;bike.paused=0;clearInterval(bike.t);show('home');await startItems('Зал',ids.map(id=>newItem(id)),null)},ids);await pg.waitForTimeout(250);
  const ci=ids.findIndex(id=>id!=='squat'&&id!=='pushup');
  if(ci>0){ok(!(await ev(pg,()=>$('bk').classList.contains('on'))),'таймер открылся сам: '+ids);const b=pg.locator(`#wo [data-bike="${ci}"]`).first();await b.scrollIntoViewIfNeeded();await b.click();await pg.waitForTimeout(150)}
  ok(await ev(pg,()=>$('bk').classList.contains('on')),'таймер не открылся: '+ids);const c=await top('bkGo');ok(!c,'«Старт» '+c+' ('+ids+')');
  ok(await ev(pg,()=>+$('bk').style.zIndex>(+$('wo').style.zIndex||15)),'таймер не выше тренировки: '+ids);
  await pg.click('#bkGo');await pg.waitForTimeout(450);ok(await ev(pg,()=>bike.run&&$('bkGo').textContent==='Пауза'&&$('bkPhase').textContent!=='Готов?'),'таймер не пошёл: '+ids);
  await pg.click('#bkClose');await pg.waitForTimeout(150);ok(await ev(pg,()=>!$('bk').classList.contains('on')&&!$('bk').style.zIndex),'таймер не свернулся');
  /* свернули: тренировка показывает идущий таймер и открывает его обратно */
  await ev(pg,ci=>{S.active.cur=ci;renderWo()},Math.max(0,ci));const o=pg.locator('#woBkOpen');ok(await o.count()===1,'нет кнопки «открыть таймер»: '+ids);await o.click();await pg.waitForTimeout(150);ok(!(await top('bkGo'))&&await ev(pg,()=>bike.run),'идущий таймер не открылся обратно: '+ids);
  await ev(pg,()=>{clearInterval(bike.t);bike.run=false;bike.paused=0;bkHide();S.active=null;closeFull('wo')})}
 /* маленький экран: кнопка на экране и ничем не закрыта */
 await pg.setViewportSize({width:320,height:480});await ev(pg,async()=>{await startItems('Зал',[newItem('squat'),newItem('x_m_ellip')],null)});await pg.waitForTimeout(250);
 const b=pg.locator('#wo [data-bike="1"]').first();await b.scrollIntoViewIfNeeded();await b.click();await pg.waitForTimeout(150);ok(!(await top('bkGo')),'маленький экран: «Старт» '+await top('bkGo'));
 ok(await ev(pg,()=>{const r=$('bkGo').getBoundingClientRect();return r.bottom<=innerHeight&&r.height>=44}),'маленький экран: «Старт» ушёл за край');await pg.click('#bkGo');await pg.waitForTimeout(350);ok(await ev(pg,()=>bike.run),'маленький экран: таймер не пошёл');
 await ev(pg,()=>{clearInterval(bike.t);bike.run=false;bike.paused=0;bkHide();S.active=null;closeFull('wo')})});

/* ===== 6.26: копии и возврат данных ===== */
await test('6.26: «Сохранить копию» в приложении пишет файл в «Документы», входа в аккаунт в нём нет; без доступа к папке открывается «Поделиться»',async pg=>{
 await ev(pg,()=>{window.W=[];window.SH=[];window.FAIL=false;window.CANCEL=false;window.Capacitor={isNativePlatform:()=>true,Plugins:{
   Filesystem:{writeFile:async o=>{if(FAIL&&o.directory==='DOCUMENTS')throw new Error('no permission');W.push(o);return{uri:'file:///x/'+o.path}},stat:async()=>({size:10})},Share:{share:async o=>{if(CANCEL)throw new Error('Share canceled');SH.push(o);return{}}}}};
  S.sync={url:'https://example.invalid',token:'SECRET-TOKEN',mcp:'SECRET-MCP',base:3};S.hist=[{id:'e1',ts:1,date:'2026-12-01',title:'Моя',dur:600,ex:[]}];saveFlush();syncMsg=''});
 await ev(pg,()=>$('exp').onclick());await pg.waitForSelector('#foSend');
 let r=await ev(pg,()=>({n:W.length,p:W[0].path,dir:W[0].directory,d:W[0].data,t:$('sheetIn').textContent}));
 ok(r.n===1&&r.dir==='DOCUMENTS'&&/^NookFit\/nookfit-\d{4}-\d\d-\d\d-\d{4}\.json$/.test(r.p)&&r.t.includes('Документы'),'файл: '+JSON.stringify([r.p,r.dir,r.t]));
 const d=JSON.parse(r.d);ok(d.hist.length===1&&!/SECRET/.test(r.d)&&!d.sync&&!d._rv,'в копии лишнее или нет данных');
 await pg.click('#foSend');await pg.waitForTimeout(100);ok(await ev(pg,()=>SH.length===1&&W[1].directory==='CACHE'),'«Отправить» не открыло окно');
 await ev(pg,()=>{closeSheet();FAIL=true;W=[];SH=[]});
 await ev(pg,()=>{S.hist[0].ex=[{id:'squat',sets:[{reps:5,w:10}]}]});r=await ev(pg,async()=>{SH=[];const k=await csvSave('hist');return{k,sh:SH.length,on:$('sheet').classList.contains('on')}});ok(r.k==='share'&&r.sh===1&&!r.on,'без папки: '+JSON.stringify(r));
 r=await ev(pg,async()=>{CANCEL=true;const k=await csvSave('hist');return{k,t:$('toast').textContent}});ok(r.k==='fail'&&/не сохранён/.test(r.t),'отмена выдана за успех: '+JSON.stringify(r))});
await test('6.26: возврат из файла с включённым облаком остаётся после синхронизации, вход и чужой токен из файла не берутся',async pg=>{
 const h=(id,d)=>({id,ts:Date.parse(d),date:d,title:id,dur:900,ex:[],mt:1000});
 const srv={state:{v:2,hist:[h('b','2026-12-02'),h('cloud','2026-12-05')],meas:[],cx:[{id:'q',name:'Лишний',items:[],mt:5}],tomb:{'h:a':2000}},updated:9,puts:[]};await SRVR(pg,srv);
 await ev(pg,([b])=>{S.sync={url:SERVER,token:'t'.repeat(20),mcp:'mine',base:3};S.hist=[b];S.cx=[];S.tomb={'h:a':2000};S.settings.hrDevice='MY';save();saveFlush();clearTimeout(pushT)},[h('b','2026-12-02')]);
 const file={v:2,sync:{url:'https://evil.example',token:'EVIL',mcp:'EVIL'},_rv:{'h:zz':1},rev:900,hist:[h('a','2026-12-01'),h('b','2026-12-02'),{bad:1}],meas:[{date:'2026-12-01',weight:80}],cx:[{id:'c9',name:'Из копии',items:[]}],week:{0:'c9'},settings:{hrDevice:'OTHER',rest:75},food:'мусор'};
 await pg.setInputFiles('#impFile',{name:'k.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(file))});await pg.waitForSelector('#askY');ok((await pg.textContent('#sheetIn')).includes('тренировок 2'),'в вопросе нет состава файла');
 await pg.click('#askY');await pg.waitForTimeout(500);await idle(pg);await ev(pg,()=>pull());await idle(pg);
 const r=await ev(pg,()=>({h:S.hist.map(x=>x.id).join(),cx:S.cx.map(c=>c.id).join(),w:S.week[0],tok:S.sync.token[0],mcp:S.sync.mcp,url:S.sync.url===SERVER,hr:S.settings.hrDevice,rest:S.settings.rest,food:typeof S.food,dirty:S.dirty}));
 ok(r.h==='a,b'&&r.cx==='c9'&&r.w==='c9','данные после синхронизации: '+JSON.stringify(r));ok(r.tok==='t'&&r.mcp==='mine'&&r.url,'вход подменился: '+JSON.stringify(r));ok(r.hr==='MY'&&r.rest===75&&!r.dirty,'настройки: '+JSON.stringify(r));
 ok(srv.state.hist.map(x=>x.id).join()==='a,b'&&srv.state.cx.map(c=>c.id).join()==='c9','в облаке: '+srv.state.hist.map(x=>x.id));
 /* второй телефон со старыми данными и своей правкой принимает возврат */
 const m=await ev(pg,([st,b,c])=>{const old={v:2,hist:[b,c],meas:[],cx:[],notes:{squat:'x'},nmt:{squat:Date.now()},tomb:{'h:a':2000}};return mergeAll(st,old,0,[]).hist.map(x=>x.id).join()},[srv.state,h('b','2026-12-02'),h('cloud','2026-12-05')]);ok(m==='a,b','второй телефон отменил возврат: '+m);
 ok(await ev(pg,async()=>(await DBS.snaps()).some(x=>x.at&&x.hist===1)),'прежние данные не сохранились в авто-копиях')});
await test('6.26: не копия и повреждённый файл ничего не меняют',async pg=>{await ev(pg,()=>{window.checkAch=()=>{}});
 await ev(pg,()=>{S.hist=[{id:'e1',ts:1,date:'2026-12-01',title:'Моя',dur:600,ex:[]}];save()});
 for(const t of ['{}','[]','null','не json','{"hist":5}','{"hist":{"length":3}}']){await pg.setInputFiles('#impFile',{name:'k.json',mimeType:'application/json',buffer:Buffer.from(t)});await pg.waitForTimeout(120);
  const r=await ev(pg,()=>({n:S.hist.length,ask:!!document.querySelector('#sheet.on #askY'),t:$('toast').textContent}));ok(r.n===1&&!r.ask&&/не файл копии/.test(r.t),t+': '+JSON.stringify(r))}});
await test('6.26: возврат к прежнему плану не пустеет после правки из облака',async pg=>{
 const srv={state:null,updated:4,puts:[]};await SRVR(pg,srv);
 const r=await ev(pg,async()=>{S.sync={url:SERVER,token:'t'.repeat(20),base:4};S.settings.plans=[];const mk=(f,s)=>{PW=null;const a=planDefaults();a.freq=f;a.days=null;a.seed=s;a.plan=planBuild(a);planApply(a);saveFlush()};const wait=()=>new Promise(q=>setTimeout(q,15));
  mk(3,1);await wait();mk(2,5);await wait();clearTimeout(pushT);const p=plList().find(x=>x.auto&&x.cx.some(c=>S.tomb['c:'+c.id]));if(!p)return{no:1};const old=JSON.parse(JSON.stringify(forServer()));
  plUse(p.id);saveFlush();clearTimeout(pushT);old.notes=Object.assign({},old.notes,{squat:'правка ИИ'});old.nmt=Object.assign({},old.nmt,{squat:Date.now()+5});return{old,days:Object.values(S.week).filter(Boolean).length}});
 ok(!r.no&&r.days>=2,'не собрался сценарий: '+JSON.stringify([r.no,r.days]));srv.state=r.old;srv.updated=8;
 await ev(pg,()=>pull());await idle(pg);
 const q=await ev(pg,()=>({n:Object.values(S.week).filter(id=>id&&S.cx.some(c=>c.id===id)).length,note:S.notes.squat}));ok(q.n===r.days&&q.note==='правка ИИ','дней с комплексом '+q.n+' из '+r.days)});

/* тесты по разделам: app/tests/more/*.mjs, каждый файл отдаёт функцию, которая получает общие помощники */
const HELP={test,ok,ev,mark,mode,fresh,real,ready,part,SRVR,idle,recAdd,browser,BASE,ROOT,fs,path};
for(const f of fs.readdirSync(new URL('./more/',import.meta.url)).filter(x=>x.endsWith('.mjs')).sort())await(await import('./more/'+f)).default(HELP);
/* PROBE=файл: ещё один файл тестов. Так 31-meta.mjs проверяет сам этот запускатель */if(process.env.PROBE)await(await import(pathToFileURL(process.env.PROBE))).default(HELP);
await browser.close();if(camB)await camB.close();srv.close();
if(left)PART.push(`провалов ${fails}, остановлено: не запускались ещё ${left}`);if(PART.length)console.log(`\nПроверено не всё (${PART.length}):\n  `+PART.join('\n  '));console.log(`\n${n-fails} из ${n} тестов прошли`);process.exit(fails?1:0);
