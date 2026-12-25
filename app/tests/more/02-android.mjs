/* 6.27: приложение на телефоне: обновление, журнал файлом, доступы, собранный пакет и настройки сборки */
import http from 'http';import os from 'os';import {spawnSync} from 'child_process';
export default async({test,ok,ev,mode,browser,BASE,ROOT,fs,path})=>{
 const src=f=>fs.readFileSync(path.join(ROOT,f),'utf8').replace(/\r\n/g,'\n');
 const REL={code:9000,ver:'9.99',url:'https://github.com/rufat2024/technique-check/releases/download/podhod-9000/podhod.apk',sha256:'ab'.repeat(32),size:58*1048576,notes:['NookFit 9.99: Проверка']};
 /* телефон с нашим модулем обновления: загрузка идёт, пока тест сам её не закончит */
 const upd=async pg=>{await pg.route('https://podhod.rufat2005.workers.dev/**',rt=>new URL(rt.request().url()).pathname==='/api/app/latest'?rt.fulfill({contentType:'application/json',body:JSON.stringify({rel:REL})}):rt.fulfill({status:401,contentType:'application/json',body:'{}'}));
  await ev(pg,()=>{window.__u={get:0,inst:0};UPD_ME={code:224,ver:APP_VER,canInstall:true,store:false,native:true};
   window.Capacitor={Plugins:{NfUpdate:{ready:async()=>({ok:false}),addListener:async(n,f)=>{window.__u.prog=f;return{remove(){}}},cancel:async()=>{},clean:async()=>{},install:async()=>{window.__u.inst++},
    get:()=>new Promise((res,rej)=>{window.__u.get++;window.__u.ok=()=>res({size:1});window.__u.bad=m=>rej(new Error(m))})}}}});
  await pg.click('nav [data-v=me]');await pg.click('[data-meg=upd]');await pg.click('#updChk');await pg.click('#updWhat');await pg.click('#updGo');await pg.waitForSelector('#updStop')};

 await test('6.27: загрузка обновления: закрыл окно, «Обновить» снова показывает ход, установка поверх другого окна сама не открывается',async pg=>{
  await upd(pg);await ev(pg,()=>window.__u.prog({done:29*1048576,total:58*1048576}));ok((await pg.innerText('#updTxt')).includes('29 МБ из 58 МБ'),'нет хода загрузки');
  await pg.mouse.click(195,20);ok(!(await pg.isVisible('#sheet.on')),'окно не закрылось нажатием мимо');
  await pg.click('#updWhat');await pg.click('#updGo');await pg.waitForTimeout(150);
  ok(await pg.isVisible('#updStop')&&(await pg.innerText('#updTxt')).includes('29 МБ из 58 МБ'),'повторное нажатие не показало, сколько уже скачано');
  ok(await ev(pg,()=>window.__u.get===1),'началась вторая загрузка');
  await ev(pg,()=>window.__u.prog({done:44*1048576,total:58*1048576}));ok((await pg.innerText('#updTxt')).includes('44 МБ'),'ход в открытом заново окне стоит');
  /* человек закрыл окно и открыл другое: загрузка закончилась, его окно остаётся на месте */
  await pg.mouse.click(195,20);await ev(pg,()=>{show('sum');qaWeight()});await ev(pg,()=>window.__u.ok());await pg.waitForTimeout(150);
  ok(await pg.isVisible('#qwV')&&await ev(pg,()=>window.__u.inst===0),'окно установки открылось поверх другого окна');ok((await pg.innerText('#toast')).includes('Обновление скачано'),'о конце загрузки не сказано');
  /* окно открыто: установка идёт сразу, как раньше */
  await ev(pg,()=>closeSheet());await pg.click('nav [data-v=me]');await pg.click('[data-meg=upd]');await pg.click('#updWhat');await pg.click('#updGo');await pg.waitForSelector('#updStop');await ev(pg,()=>window.__u.ok());await pg.waitForTimeout(150);
  ok(await ev(pg,()=>window.__u.inst===1)&&(await pg.innerText('#sheetIn')).includes('Файл проверен'),'установка не открылась')});

 await test('6.27: обновление: нехватка места названа своими словами, «Повторить» качает снова',async pg=>{
  await upd(pg);await ev(pg,()=>window.__u.bad('space'));await pg.waitForTimeout(150);const t=await pg.innerText('#sheetIn');ok(/не хватает места/.test(t)&&!/Нет связи/.test(t),'сообщение о месте: '+t);
  await pg.click('#updRetry');await pg.waitForSelector('#updStop');ok(await ev(pg,()=>window.__u.get===2),'повтор не начал загрузку');
  await ev(pg,()=>window.__u.bad('sign'));await pg.waitForTimeout(150);ok((await pg.innerText('#sheetIn')).includes('подписан не нами')&&await pg.locator('#updRetry').count()===0,'чужой файл предлагают качать снова')});

 await test('6.27: журнал отладки на телефоне сохраняется файлом и отправляется через «Поделиться»',async pg=>{await mode(pg,'stg');
  await ev(pg,()=>{window.__f=[];window.__sh=[];window.Capacitor={isNativePlatform:()=>true,Plugins:{Filesystem:{writeFile:async o=>{window.__f.push(o);return{uri:'file:///'+o.path}},stat:async()=>({size:10})},Share:{share:async o=>{window.__sh.push(o)}}}};S.settings.debug=true;dbgLog('проверка','запись в журнале');openFull('stg');renderSet()});
  await pg.click('#dbgCard [data-dbg=share]');await pg.waitForSelector('#foSend');const f=await ev(pg,()=>window.__f[0]);
  ok(f&&f.directory==='DOCUMENTS'&&/^NookFit\/nookfit-log-[\d-]+\.json$/.test(f.path)&&JSON.parse(f.data).ev.some(x=>x[2]==='запись в журнале'),'журнал не записан файлом: '+JSON.stringify(f&&f.path));
  await pg.click('#foSend');await pg.waitForTimeout(100);const s=await ev(pg,()=>window.__sh);ok(s.length===1&&/nookfit-log-/.test(s[0].files[0]),'файл не отдан в «Поделиться»: '+JSON.stringify(s))});

 await test('6.27: доступ «Устройства рядом»: подсказка называет тот пункт настроек, которого не хватает',async pg=>{await mode(pg,'stg');
  await ev(pg,()=>{window.M='loc';const st=()=>({cam:'granted',mic:'granted',ntf:'granted',bt:'denied',btMiss:window.M});window.PM_FAKE={check:async()=>st(),ask:async()=>st(),settings:async()=>{}};openFull('stg');renderSet();return pmCheck()});
  const tip=async m=>{await ev(pg,async m=>{closeSheet();window.M=m;await pmCheck();renderSet()},m);const row=await pg.innerText('#pmCard .pmrow:last-child');await pg.click('#pmCard [data-pmr=bt]');await pg.waitForSelector('#pmSet');return{row,t:await pg.innerText('#sheetIn')}};
  let r=await tip('loc');ok(/«Местоположение»/.test(r.t)&&!/Устройства поблизости/.test(r.t)&&/местоположение/.test(r.row),'не хватает местоположения: '+r.t);
  r=await tip('near');ok(/пункт «Устройства поблизости»/.test(r.t)&&!/Местоположение/.test(r.t),'не хватает устройств поблизости: '+r.t);
  r=await tip('near,loc');ok(/пункты «Устройства поблизости» и «Местоположение»/.test(r.t),'не хватает обоих: '+r.t)});

 /* собранный пакет: то же, что попадает в APK (prepare.py), а не папка исходников */
 await test('6.27: собранный пакет запускается, камера открывается и показывает скачанную анимацию, назад возвращает в приложение',async()=>{
  /* в Windows первым в PATH часто стоит заглушка магазина, поэтому перебираем все найденные */
  const py=[process.env.PYTHON,'python3','python',...(process.platform==='win32'?String(spawnSync('where',['python'],{encoding:'utf8'}).stdout||'').split(/\r?\n/):[])].filter(Boolean).find(p=>{try{return spawnSync(p,['-c','print(7)'],{encoding:'utf8'}).stdout.trim()==='7'}catch(e){return false}});ok(py,'нет Python: пакет не собрать');
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'nf-www-')),W=path.join(tmp,'www');let srv,ctx;
  try{const r=spawnSync(py,[path.join(ROOT,'app/build/prepare.py'),ROOT,W],{encoding:'utf8',env:{...process.env,PYTHONIOENCODING:'utf-8'}});ok(r.status===0,'prepare.py: '+(r.stderr||r.error));ok(!fs.existsSync(path.join(W,'img/an')),'анимации попали в пакет');
   const MT={'.html':'text/html','.js':'text/javascript','.css':'text/css','.wasm':'application/wasm','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png'};
   srv=http.createServer((q,s)=>{const f=path.join(W,decodeURIComponent(q.url.split('?')[0]));if(!f.startsWith(W)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){s.writeHead(404);s.end();return}s.writeHead(200,{'Content-Type':MT[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(s)});await new Promise(r=>srv.listen(0,r));
   const B='http://localhost:'+srv.address().port;ctx=await browser.newContext({viewport:{width:390,height:844}});await ctx.route(u=>u.hostname!=='localhost',rt=>rt.abort());const pg=await ctx.newPage(),errs=[];pg.on('pageerror',e=>errs.push(e.message));
   await pg.goto(B+'/index.html?demo=1');await pg.waitForTimeout(500);await pg.click('nav [data-v=home]');ok(await pg.isVisible('#v-home'),'приложение из пакета не открылось');
   await ev(pg,async b64=>{const b=Uint8Array.from(atob(b64),c=>c.charCodeAt(0)),c=await caches.open('nf-media');await c.put(MEDIA_BASE+'img/an/squat.webp',new Response(new Blob([b],{type:'image/webp'}),{headers:{'Content-Type':'image/webp'}}));window.T_NOASK=true},fs.readFileSync(path.join(ROOT,'app/img/an/squat.webp')).toString('base64'));
   await ev(pg,()=>openCheck('squat',''));await pg.waitForURL(/\/check\/index\.html/);if(!(await pg.isVisible('#demo')))await pg.$eval('#bHow',b=>b.click());
   await pg.waitForFunction(()=>{const m=document.getElementById('dimg');return m.src.startsWith('blob:')&&m.naturalWidth>0&&m.offsetHeight>0},null,{timeout:5000}).catch(()=>{throw new Error('на странице камеры нет скачанной анимации')});ok(!(await pg.isVisible('#dcv')),'вместе с анимацией видна схема');
   /* анимация не скачана: прежняя схема, а не пустое место */
   await pg.click('#dClose');await ev(pg,()=>localStorage.setItem('podhod-chk-ani','bench'));await pg.$eval('#bHow',b=>b.click());await pg.waitForFunction(()=>document.getElementById('dcv').offsetHeight>0,null,{timeout:5000}).catch(()=>{throw new Error('без анимации нет и схемы')});
   await pg.click('#dClose');await pg.click('header a[href="../index.html"]');await pg.waitForURL(u=>!u.pathname.includes('/check/'));await pg.waitForTimeout(500);ok(await pg.isVisible('nav [data-v=home]'),'назад не вернуло в приложение');ok(!errs.length,'ошибки JS: '+errs.join(' | '))}
  finally{if(ctx)await ctx.close();if(srv)srv.close();fs.rmSync(tmp,{recursive:true,force:true})}});

 await test('6.27: настройки сборки: выпускной APK без отладки, одинаковый для develop и main, сервер ждёт тестов',async()=>{
  const y=src('.github/workflows/apk-podhod.yml'),d=src('.github/workflows/deploy-server.yml'),t=src('.github/workflows/apk.yml');
  ok(y.includes('assembleRelease')&&!y.includes('assembleDebug')&&!y.includes('app-debug.apk')&&y.includes('outputs/apk/release/app-release.apk'),'собирается не выпускной APK');
  ok(/"webContentsDebuggingEnabled":false/.test(y)&&/"loggingBehavior":"none"/.test(y)&&/minifyEnabled = false/.test(y)&&y.includes('testDebugUnitTest'),'отладка, журнал, сжатие или тесты Android настроены не так');
  ok(y.includes('android:allowBackup="false"')&&fs.existsSync(path.join(ROOT,'app/build/native/res/xml/nf_backup.xml')),'данные попадают в резервную копию Android');
  /* шаги до выпуска общие, поэтому проверяется то же, что получают люди */
  const steps=y.split(/\n      - /),by=n=>steps.find(s=>s.includes('name: '+n))||'';ok(!/if:/.test(by('Build APK').split('\n        run:')[0]),'сборка APK зависит от ветки');
  for(const n of ['Publish release','Сообщить серверу о свежей версии'])ok(by(n).includes("if: github.ref == 'refs/heads/main'"),'«'+n+'» не только на main');ok(by('Выпуск для проверки (develop)').includes("if: github.ref == 'refs/heads/develop'"),'выпуск для проверки не только на develop');
  ok(/uses: \.\/\.github\/workflows\/tests\.yml/.test(d)&&/needs: tests/.test(d),'сервер выкладывается без тестов');
  ok(!/\n  push:/.test(t)&&/make_latest: false/.test(t),'«Техника» собирается сама или помечена последним выпуском')});

 await test('6.27: модули телефона читают числа из приложения одинаково для малых, больших и дробных',async()=>{
  const D=path.join(ROOT,'app/build/native');for(const f of fs.readdirSync(D).filter(x=>x.endsWith('.java')))ok(!/call\.get(Long|Int)\(/.test(fs.readFileSync(path.join(D,f),'utf8')),f+': число читается мимо NfLogic.num');
  ok(/NfLogic\.num\(call\.getData\(\)\.opt\("ts"\)/.test(src('app/build/native/FloatPlugin.java')),'время плавающего окна читается не через NfLogic.num')});

 /* 6.30: файл выбирают в системном окне документов (модуль NfFile), а не через <input>, который в Android предлагает ещё и камеру.
    __p.calls: что попросили у модуля, __p.inp: сколько раз открыли прежний <input>; ответ даёт сам тест */
 const picker=pg=>ev(pg,()=>{window.checkAch=()=>{};window.__p={calls:[],inp:[]};const c=HTMLInputElement.prototype.click;HTMLInputElement.prototype.click=function(){if(this.type==='file'){window.__p.inp.push(this.id);return}return c.call(this)};
  window.Capacitor={Plugins:{NfFile:{pick:o=>new Promise((res,rej)=>{window.__p.calls.push(o);window.__p.ok=res;window.__p.bad=m=>rej({message:m})})}}};
  S.hist=[{id:'e1',ts:1,date:'2026-12-01',title:'Моя',dur:600,ex:[]}];save()});
 const COPY=JSON.stringify({v:2,hist:[{id:'a',ts:1,date:'2026-12-01',title:'А',dur:900,ex:[]},{id:'b',ts:2,date:'2026-12-02',title:'Б',dur:900,ex:[]}],meas:[],cx:[]});
 const give=(pg,r)=>ev(pg,async r=>{window.__p.ok(r);await new Promise(q=>setTimeout(q,150))},r),pst=pg=>ev(pg,()=>({calls:window.__p.calls,inp:window.__p.inp,n:S.hist.length,ask:!!document.querySelector('#sheet.on #askY'),t:$('toast').classList.contains('on')?$('toast').textContent:''}));
 const J=JSON.stringify,CSVP=n=>'Time,Heart rate\n'+Array.from({length:n},(_,i)=>new Date(Date.now()-(i+1)*3600e3).toISOString()+','+(60+i)).join('\n')+'\n';

 await test('6.30: «Загрузить копию» в приложении открывает окно файлов без камеры, копия загружается, отмена ничего не показывает',async pg=>{
  await picker(pg);/* два быстрых нажатия: окно одно */await ev(pg,()=>{$('imp').click();$('imp').click()});let r=await pst(pg);
  ok(J(r.calls)===J([{kind:'json',multiple:false}])&&!r.inp.length,'открыто не окно документов: '+J(r));
  await give(pg,{kind:'json',cancelled:true,files:[]});r=await pst(pg);ok(!r.ask&&!r.t&&r.n===1,'отмена не тихая: '+J(r));
  await ev(pg,()=>$('imp').click());await give(pg,{kind:'json',cancelled:false,files:[{name:'k.json',text:COPY}]}).catch(()=>{});
  r=await pst(pg);ok(r.calls.length===2,'после отмены выбор не открывается');ok(r.ask&&(await pg.innerText('#sheetIn')).includes('тренировок 2'),'нет вопроса о замене: '+J(r));
  await pg.click('#askY');await pg.waitForTimeout(400);ok(await ev(pg,()=>S.hist.map(x=>x.id).join())==='a,b','копия не загружена');
  /* не копия: те же слова, что и раньше */await ev(pg,()=>$('imp').click());await give(pg,{kind:'json',cancelled:false,files:[{name:'x.txt',text:'не json'}]});r=await pst(pg);ok(/не файл копии/.test(r.t)&&r.n===2,'чужой файл: '+J(r))});

 await test('6.30: «Загрузить копию» из первой настройки открывает то же окно файлов',async pg=>{
  await picker(pg);await ev(pg,()=>{S.onb=false;onbStart()});await pg.waitForSelector('#obImp');await pg.click('#obImp');let r=await pst(pg);ok(r.calls.length===1&&r.calls[0].kind==='json'&&!r.inp.length,'мастер открыл прежний выбор: '+J(r));
  await give(pg,{kind:'json',cancelled:false,files:[{name:'k.json',text:COPY}]});await pg.click('#askY');await pg.waitForTimeout(400);
  ok(await ev(pg,()=>S.hist.length===2&&!$('onb').classList.contains('on')),'копия из мастера не загружена')});

 await test('6.30: файл копии не открылся или слишком большой: сказано своими словами, большой можно выбрать прежним окном',async pg=>{
  await picker(pg);await ev(pg,()=>$('imp').click());await give(pg,{kind:'json',cancelled:false,files:[{name:'копия.json',err:'read'}]});let r=await pst(pg);
  ok(/Не получилось открыть файл «копия\.json»/.test(r.t)&&r.n===1&&!r.ask,'недоступный файл: '+J(r));
  await ev(pg,()=>$('imp').click());await give(pg,{kind:'json',cancelled:false,files:[{name:'k.json',err:'big'}]});r=await pst(pg);ok(/слишком большой/.test(r.t)&&r.calls.length===2&&!r.inp.length,'большой файл: '+J(r));
  await ev(pg,()=>$('imp').click());r=await pst(pg);ok(J(r.inp)==='["impFile"]'&&r.calls.length===2,'большой файл негде выбрать: '+J(r));
  await ev(pg,()=>$('imp').click());r=await pst(pg);ok(r.calls.length===3,'прежнее окно осталось навсегда')});

 await test('6.30: в телефоне нет окна документов или модуля: открывается прежний выбор файла',async pg=>{
  await picker(pg);await ev(pg,async()=>{$('imp').click();window.__p.bad('no picker');await new Promise(q=>setTimeout(q,50))});let r=await pst(pg);ok(J(r.inp)==='["impFile"]'&&!r.t,'окно не открылось, запасного нет: '+J(r));
  /* модуль ответил «окно уже открыто»: второго не нужно */await ev(pg,async()=>{$('imp').click();window.__p.bad('busy');await new Promise(q=>setTimeout(q,50))});r=await pst(pg);ok(r.inp.length===1&&!r.t,'лишнее окно: '+J(r));
  /* прежняя сборка: модуля нет */await ev(pg,()=>{delete Capacitor.Plugins.NfFile;$('imp').click();hrdSheet();$('hrdPick').click()});r=await pst(pg);ok(J(r.inp)==='["impFile","impFile","hrdFile"]','без модуля: '+J(r))});

 await test('6.30: архив пульса: несколько таблиц сразу через окно файлов, непрочитанная названа и не мешает остальным',async pg=>{
  await picker(pg);await ev(pg,()=>{window.__own=hrOwn().length;hrdSheet()});await pg.click('#hrdPick');let r=await pst(pg);ok(J(r.calls)===J([{kind:'csv',multiple:true}])&&!r.inp.length,'открыто не то окно: '+J(r));
  await give(pg,{kind:'csv',cancelled:true,files:[]});ok(await pg.innerText('#hrdRes')==='','отмена что-то написала');
  await pg.click('#hrdPick');await give(pg,{kind:'csv',cancelled:false,files:[{name:'пульс.csv',text:CSVP(5)},{name:'сон.csv',text:'a,b\n1,2\n'},{name:'<b>облако</b>.csv',err:'read'}]});
  const t=await pg.innerText('#hrdRes');ok(/Загружено замеров: 5\./.test(t)&&t.includes('открыть файл «<b>облако</b>.csv»'),'итог: '+t);ok(await ev(pg,()=>hrOwn().length>window.__own),'замеры не записаны');
  await pg.click('#hrdPick');await give(pg,{kind:'csv',cancelled:false,files:[{name:'большая.csv',err:'big'}]});ok(/слишком большой/.test(await pg.innerText('#hrdRes')),'большая таблица: '+await pg.innerText('#hrdRes'));
  await pg.click('#hrdPick');ok(J((await pst(pg)).inp)==='["hrdFile"]','большую таблицу негде выбрать');
  /* прежний <input> ведёт туда же */await pg.setInputFiles('#hrdFile',[{name:'1.csv',mimeType:'text/csv',buffer:Buffer.from(CSVP(3))},{name:'2.csv',mimeType:'text/csv',buffer:Buffer.from('a,b\n1,2\n')}]);await pg.waitForTimeout(150);ok(/Загружено замеров: 3\./.test(await pg.innerText('#hrdRes')),'обычный выбор: '+await pg.innerText('#hrdRes'))});

 await test('6.30: Android выгрузил приложение, пока был открыт выбор файла: выбранная копия и таблица пульса не теряются',async()=>{
  /* модуль App хранит ответ до первого слушателя, поэтому он приходит сразу при запуске */
  const run=async(d,sel)=>{const ctx=await browser.newContext({viewport:{width:390,height:844}}),pg=await ctx.newPage(),errs=[];pg.on('pageerror',e=>errs.push(e.message));try{await pg.addInitScript(d=>{window.Capacitor={Plugins:{App:{addListener:(n,f)=>{if(n==='appRestoredResult')setTimeout(()=>{f({pluginId:'Camera',success:true,data:{}});f(d)});return Promise.resolve({remove(){}})}}}}},d);
    await pg.goto(BASE);await pg.waitForSelector(sel,{timeout:6000}).catch(()=>{});await pg.waitForTimeout(300);const t=await pg.innerText('#sheetIn').catch(()=>''),on=await pg.isVisible('#sheet.on');ok(!errs.length,'ошибки JS: '+errs.join(' | '));return{t,on}}finally{await ctx.close()}};
  const D=(kind,files,cancelled=false)=>({pluginId:'NfFile',methodName:'pick',success:true,data:{kind,cancelled,files}});
  let r=await run(D('json',[{name:'k.json',text:COPY}]),'#askY');ok(r.on&&r.t.includes('тренировок 2'),'копия потерялась: '+J(r));
  r=await run(D('csv',[{name:'p.csv',text:CSVP(4)}]),'#hrdRes .tip');ok(r.on&&/Загружено замеров: 4\./.test(r.t),'таблица потерялась: '+J(r))});

 await test('6.30: модуль выбора файла подключён в сборке: зарегистрирован, без новых разрешений, его правила проверяются',async()=>{
  const D='app/build/native/',y=src('.github/workflows/apk-podhod.yml'),p=src(D+'NfFilePlugin.java');ok(src(D+'MainActivity.java').includes('registerPlugin(NfFilePlugin.class)'),'модуль не зарегистрирован');
  ok(y.includes('cp ../app/build/native/*.java')&&y.includes('cp ../app/build/native/test/*.java')&&fs.existsSync(path.join(ROOT,D+'test/NfDocTest.java')),'модуль или его тест не попадают в сборку');
  ok(p.includes('ACTION_OPEN_DOCUMENT')&&!p.includes('ACTION_GET_CONTENT')&&!/READ_EXTERNAL|READ_MEDIA|MANAGE_EXTERNAL/.test(p+y),'окно файлов настроено не так')});
};
