// Автотесты Подхода. Запуск: node app/tests/e2e.mjs  (из корня репозитория, нужен playwright)
import {createRequire} from 'module';import http from 'http';import fs from 'fs';import path from 'path';
const require=createRequire(import.meta.url);
let pw;try{pw=require('playwright')}catch(e){pw=require(process.env.PW_PATH||'/opt/node-tools/node_modules/playwright')}
const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'../..');
const MIME={'.html':'text/html','.js':'text/javascript','.json':'application/json','.jpg':'image/jpeg','.png':'image/png','.wasm':'application/wasm','.css':'text/css'};
const srv=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);r.end();return}
 r.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)});
await new Promise(r=>srv.listen(0,r));const BASE=`http://localhost:${srv.address().port}/app/index.html`;
const browser=await pw.chromium.launch();
let fails=0,n=0;
function ok(c,m){if(!c)throw new Error(m)}
async function fresh(){const ctx=await browser.newContext({viewport:{width:390,height:844}});const pg=await ctx.newPage();pg.errs=[];
 pg.on('pageerror',e=>pg.errs.push(e.message));await pg.goto(BASE);await pg.waitForTimeout(400);return pg}
async function test(name,fn){n++;const pg=await fresh();try{await fn(pg);ok(!pg.errs.length,'ошибки JS: '+pg.errs.join(' | '));console.log('✓',name)}
 catch(e){fails++;console.log('✗',name,'\n   ',e.message.split('\n')[0]);try{fs.mkdirSync('test-shots',{recursive:true});await pg.screenshot({path:`test-shots/${n}.png`})}catch(x){}}
 await pg.context().close()}
const ev=(pg,f,a)=>pg.evaluate(f,a);

await test('Приложение открывается, все 5 вкладок рисуются',async pg=>{
 for(const v of ['cx','lib','home','rec','me']){await pg.click(`nav [data-v=${v}]`);ok(await pg.isVisible('#v-'+v),'не видна вкладка '+v)}});

await test('Библиотека: 175+ упражнений, поиск работает',async pg=>{
 await pg.click('nav [data-v=lib]');const c=await pg.locator('#libBox .libl [data-ex]').count();ok(c>=175,'упражнений '+c);
 await pg.fill('#libBox .lq','становая');await pg.waitForTimeout(200);ok(await pg.locator('#libBox .libl [data-ex="deadlift"]').count()===1,'поиск не нашёл становую')});

await test('Все картинки упражнений на месте',async pg=>{const L=await ev(pg,()=>allEx().filter(e=>e.img).map(e=>e.img));ok(L.length>=170,'мало фото');
 for(const i of new Set(L))for(const k of [0,1])ok(fs.existsSync(path.join(ROOT,'app/img',i,k+'.jpg')),`нет фото ${i}/${k}`)});

await test('Проверка техники: блок в «Упражнениях» с 7 упражнениями',async pg=>{
 await pg.click('nav [data-v=lib]');const ids=await pg.locator('#libBox [data-act=check]').evaluateAll(b=>b.map(x=>x.dataset.id));
 for(const id of ['squat','press','row','incline','triceps','deadlift','curl','bike','lunge','pushup','bridge'])ok(ids.includes(id),'нет кнопки '+id)});

await test('Проверка техники: кнопка есть в карточке каждого упражнения с камерой',async pg=>{
 const ids=await ev(pg,()=>LIB.filter(e=>e.chk).map(e=>e.id));ok(ids.length>=22,'упражнений с камерой '+ids.length);
 for(const id of ids){await ev(pg,i=>openEx(i),id);ok(await pg.isVisible('#exd [data-act=check]'),'нет кнопки камеры у '+id);await pg.click('#exBack')}});

await test('Проверка техники: кнопка открывает камеру с нужным упражнением',async pg=>{
 await ev(pg,()=>openEx('row'));await pg.click('#exd [data-act=check]');await pg.waitForURL(/\/index\.html$/);await pg.waitForTimeout(500);
 ok(!pg.url().includes('/app/'),'не перешли на страницу проверки');ok(await ev(pg,()=>localStorage.getItem('fitai-ex'))==='row','не выбрано упражнение row')});

await test('Проверка техники: на главной и во время тренировки',async pg=>{
 await ev(pg,()=>{selDay=0;renderHome()});ok(await pg.isVisible('[data-chkcx]'),'нет кнопки на главной');
 await pg.click('[data-chkcx]');ok(await pg.locator('#sheet [data-act=check]').count()>=2,'нет списка в шторке');await pg.click('#sheet [data-close]');
 await ev(pg,()=>startCx('c1'));ok(await pg.locator('#wo [data-act=check]').count()>=2,'нет кнопок «Техника» в тренировке')});

await test('Анимация: у базовых упражнений главная и двигается, фото переключается',async pg=>{
 const ids=await ev(pg,()=>LIB.map(e=>e.id));
 for(const id of ids){await ev(pg,i=>openEx(i),id);await pg.waitForFunction(()=>{const s=document.querySelector('#exAnim svg');return s&&s.innerHTML.includes('<line')},null,{timeout:3000}).catch(()=>{});const a=await pg.locator('#exAnim svg').innerHTML().catch(()=>'');ok(a.includes('<line'),'нет анимации у '+id);
  if(id==='squat'){await pg.waitForTimeout(600);ok(a!==await pg.locator('#exAnim svg').innerHTML(),'анимация не двигается')}
  await pg.click('#exBack')}
 await ev(pg,()=>openEx('bench'));await pg.click('#exMode [data-md=p]');ok(await pg.locator('#exAnim img').count()===2,'нет двух кадров фото');
 await pg.click('#exMode [data-md=a]');ok(await pg.locator('#exAnim svg').count()===1,'анимация не вернулась')});

await test('Тренировка: подход, отдых, завершение и история',async pg=>{
 await ev(pg,()=>startCx('c2'));await pg.click('#wo .set[data-i="0"][data-j="0"]');await pg.click('#seOk');
 ok(await pg.isVisible('#rest'),'не открылся таймер отдыха');await pg.click('#rSkip');
 await pg.click('#woFinish');await pg.waitForTimeout(300);if(await pg.isVisible('#askN'))await pg.click('#askN');
 const h=await ev(pg,()=>({n:S.hist.length,active:S.active,sets:S.hist[0]&&S.hist[0].ex[0].sets.length}));ok(h.n===1&&!h.active&&h.sets===1,'история не сохранилась '+JSON.stringify(h))});

await test('Восстановление: карта мышц спереди и сзади',async pg=>{
 await pg.click('nav [data-v=rec]');const ms=await pg.locator('#bodyMap polygon[data-m]').evaluateAll(p=>[...new Set(p.map(x=>x.dataset.m))]);ok(ms.length===14,'мышц на карте '+ms.length);
 await pg.locator('#bodyMap polygon[data-m=chest]').first().click();ok(await pg.isVisible('#msFresh'),'не открылась мышца')});

await test('Замеры: запись, цель, правка, удаление, ИМТ',async pg=>{
 await pg.click('nav [data-v=me]');await pg.click('#measAdd');await pg.fill('#sheetIn [data-k=weight]','99');await pg.fill('#sheetIn [data-k=waist]','108');await pg.fill('#sheetIn [data-k=neck]','42');await pg.click('#mOk');
 ok(await ev(pg,()=>S.meas.length===1&&S.meas[0].weight===99),'замер не записан');ok((await pg.textContent('#measBox')).includes('ИМТ'),'нет ИМТ');
 await pg.click('#measBox [data-goalw]');await pg.fill('#gw','88');await pg.click('#gwOk');ok(await ev(pg,()=>S.settings.goalWeight===88),'цель не сохранилась');
 await pg.click(`#measBox [data-medit]`);await pg.fill('#sheetIn [data-k=weight]','98.5');await pg.click('#mOk');ok(await ev(pg,()=>S.meas[0].weight===98.5),'правка не сохранилась');
 await pg.click(`#measBox [data-medit]`);await pg.click('#mDel');ok(await ev(pg,()=>S.meas.length===0),'запись не удалилась')});

await test('Настройки: переключатели и тема сохраняются после перезапуска',async pg=>{
 await pg.click('nav [data-v=me]');await pg.click('#meSet');await pg.click('#stg [data-tg=voice]');await pg.click('#stg [data-th=light]');await pg.click('#stg [data-rest="120"]');
 await pg.reload();await pg.waitForTimeout(400);const s=await ev(pg,()=>({v:S.settings.voice,t:document.documentElement.dataset.theme,r:S.settings.rest}));
 ok(s.v===true&&s.t==='light'&&s.r===120,'настройки не сохранились '+JSON.stringify(s))});

await test('Комплексы: готовая программа сохраняется, редактор открывается',async pg=>{
 await pg.click('nav [data-v=cx]');await pg.click('#cxTabs [data-t=tpl]');const n0=await ev(pg,()=>S.cx.length);await pg.click('#cxTpl [data-tpl="0"]');
 ok(await ev(pg,()=>S.cx.length)===n0+1,'программа не сохранилась');await pg.locator('#cxList [data-edit]').first().click();ok(await pg.isVisible('#cxeAdd'),'редактор не открылся')});

await test('Фото прогресса: добавить два, сравнить, удалить',async pg=>{
 await ev(pg,()=>{S.meas=[{date:'2026-11-01',weight:99},{date:today(),weight:97}];save()});await pg.click('nav [data-v=me]');
 for(const [i,d] of [[0,'2026-11-01'],[1,null]]){await pg.click('#phAdd');if(d)await pg.fill('#phD',d);
  const [fc]=await Promise.all([pg.waitForEvent('filechooser'),pg.click('#phPick')]);await fc.setFiles(path.join(ROOT,`app/tests/ph${i}.jpg`));await pg.waitForTimeout(700)}
 ok(await pg.locator('#photoBox [data-ph]').count()===2,'фото не сохранились');
 await pg.click('#phCmp');ok(await pg.locator('#sheetIn .cmp img').count()===2,'нет сравнения');ok((await pg.textContent('#sheetIn')).includes('−2')||(await pg.textContent('#sheetIn')).includes('-2'),'нет разницы веса');await pg.click('#sheetIn [data-close]');
 await pg.reload();await pg.waitForTimeout(600);await pg.click('nav [data-v=me]');await pg.waitForTimeout(300);ok(await pg.locator('#photoBox [data-ph]').count()===2,'фото пропали после перезапуска');
 await pg.locator('#photoBox [data-ph]').first().click();await pg.click('#phDel');await pg.waitForTimeout(300);ok(await pg.locator('#photoBox [data-ph]').count()===1,'фото не удалилось')});

await test('Весы и браслет: карточка есть, без телефона не ломается',async pg=>{
 await pg.click('nav [data-v=me]');ok(await pg.isVisible('#healthBox #hcOn'),'нет кнопки Health Connect');await pg.click('#hcOn');
 await ev(pg,()=>{S.health={on:true,last:Date.now(),today:{date:today(),steps:0,km:3.2,rhr:62,sleep:415,spo2:97},steps7:[]};renderHealth()});
 const tx=await pg.textContent('#healthBox');ok(tx.includes('3,2 км')&&tx.includes('62')&&tx.includes('6 ч 55'),'данные не показаны: '+tx)});

await test('Проверка техники: у велотренажёра есть, где нет — понятная подпись',async pg=>{
 await ev(pg,()=>openEx('bike'));ok(await pg.isVisible('#exd [data-act=check][data-id=bike]'),'нет камеры у велотренажёра');await pg.click('#exBack');
 await ev(pg,()=>openEx('plank'));ok(await pg.isVisible('#noChk'),'нет подписи у планки');
 const n=await ev(pg,()=>allEx().filter(e=>e.chk).length);ok(n>=60,'мало упражнений с камерой: '+n)});

await test('Страница проверки техники: все упражнения на месте и открываются',async pg=>{
 const ids=await ev(pg,()=>Object.keys(CHK_NAMES));
 for(const id of ids){await pg.goto(BASE);await ev(pg,i=>localStorage.setItem('fitai-ex',i),id);await pg.goto(BASE.replace('/app/index.html','/index.html'));await pg.waitForTimeout(300);
  const on=await pg.evaluate(()=>{const b=document.querySelector('#chips button[aria-pressed=true]');return b?b.dataset.id:null});ok(on===id,`на странице проверки не выбралось ${id} (выбрано ${on})`)}});

await test('Проверка техники: движение из демо считается повтором и без красных ошибок',async pg=>{
 const s=fs.readFileSync(path.join(ROOT,'index.html'),'utf8');const a=s.indexOf('const C={g:'),b=s.indexOf('let demoOn=');
 const code=s.slice(a,b).replace(/const \$=.*\n/,'').replace(/\/\* landmarks \*\/[\s\S]*?(?=\/\* demo)/,'');const {EX,DEMO}=new Function(code+';return{EX,DEMO}')();
 ok(EX.length>=11,'упражнений в проверке '+EX.length);
 for(const ex of EX){const d=DEMO[ex.id];ok(d,'нет демо '+ex.id);const acc={},st={};
  for(let i=0;i<=20;i++){const k=i/20,[A,B]=d.poses,P={};for(const j in A){const q=B[j]||A[j];P[j]={x:A[j][0]+(q[0]-A[j][0])*k,y:A[j][1]+(q[1]-A[j][1])*k}}P.nose=P.head;
   const m=ex.metrics(P,st);for(const q in m){const x=acc[q]||(acc[q]={min:1e9,max:-1e9});x.min=Math.min(x.min,m[q]);x.max=Math.max(x.max,m[q])}}
  const r=acc[ex.rep.m];ok(r.max>ex.rep.hi&&r.min<ex.rep.lo,'не считается повтор: '+ex.id);
  const red=ex.judge(acc).filter(x=>x[0]==='r');ok(!red.length,ex.id+': '+red.map(x=>x[1]).join('; '))}});

await browser.close();srv.close();
console.log(`\n${n-fails} из ${n} тестов прошли`);process.exit(fails?1:0);
