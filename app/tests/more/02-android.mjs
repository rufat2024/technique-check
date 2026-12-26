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

 /* собранный пакет: то же, что попадает в APK (prepare.py), а не папка исходников. Собирается один раз на все проверки, наружу из него ничего не уходит.
    miss — чего приложение попросило, а в пакете этого нет */
 let BN=null;const bundle=async()=>{if(BN)return BN;
  /* в Windows первым в PATH часто стоит заглушка магазина, поэтому перебираем все найденные */
  const py=[process.env.PYTHON,'python3','python',...(process.platform==='win32'?String(spawnSync('where',['python'],{encoding:'utf8'}).stdout||'').split(/\r?\n/):[])].filter(Boolean).find(p=>{try{return spawnSync(p,['-c','print(7)'],{encoding:'utf8'}).stdout.trim()==='7'}catch(e){return false}});ok(py,'нет Python: пакет не собрать');
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'nf-www-')),W=path.join(tmp,'www'),miss=[];process.on('exit',()=>fs.rmSync(tmp,{recursive:true,force:true}));
  const r=spawnSync(py,[path.join(ROOT,'app/build/prepare.py'),ROOT,W],{encoding:'utf8',env:{...process.env,PYTHONIOENCODING:'utf-8'}});ok(r.status===0,'prepare.py: '+(r.stderr||r.error));
  const MT={'.html':'text/html','.js':'text/javascript','.css':'text/css','.wasm':'application/wasm','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml'};
  const srv=http.createServer((q,s)=>{const u=decodeURIComponent(q.url.split('?')[0]),f=path.join(W,u);if(!f.startsWith(W)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){miss.push(u);s.writeHead(404);s.end();return}s.writeHead(200,{'Content-Type':MT[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(s)});await new Promise(r=>srv.listen(0,r));srv.unref();
  return BN={W,miss,B:'http://localhost:'+srv.address().port}};
 const bundlePage=async()=>{const b=await bundle(),ctx=await browser.newContext({viewport:{width:390,height:844}});await ctx.route(u=>u.hostname!=='localhost',rt=>rt.abort());const pg=await ctx.newPage(),errs=[];pg.on('pageerror',e=>errs.push(e.message));
  b.miss.length=0;await pg.goto(b.B+'/index.html?demo=1');await pg.waitForTimeout(500);await ev(pg,()=>{window.T_NOASK=true});return{...b,ctx,pg,errs}};

 await test('6.27: собранный пакет запускается, камера открывается и показывает скачанную анимацию, назад возвращает в приложение',async()=>{
  const{W,ctx,pg,errs}=await bundlePage();
  try{ok(!fs.existsSync(path.join(W,'img/an')),'анимации попали в пакет');
   await pg.click('nav [data-v=home]');ok(await pg.isVisible('#v-home'),'приложение из пакета не открылось');
   await ev(pg,async b64=>{const b=Uint8Array.from(atob(b64),c=>c.charCodeAt(0)),c=await caches.open('nf-media');await c.put(MEDIA_BASE+'img/an/squat.webp',new Response(new Blob([b],{type:'image/webp'}),{headers:{'Content-Type':'image/webp'}}));window.T_NOASK=true},fs.readFileSync(path.join(ROOT,'app/img/an/squat.webp')).toString('base64'));
   await ev(pg,()=>openCheck('squat',''));await pg.waitForURL(/\/check\/index\.html/);if(!(await pg.isVisible('#demo')))await pg.$eval('#bHow',b=>b.click());
   await pg.waitForFunction(()=>{const m=document.getElementById('dimg');return m.src.startsWith('blob:')&&m.naturalWidth>0&&m.offsetHeight>0},null,{timeout:5000}).catch(()=>{throw new Error('на странице камеры нет скачанной анимации')});ok(!(await pg.isVisible('#dcv')),'вместе с анимацией видна схема');
   /* анимация не скачана: прежняя схема, а не пустое место */
   await pg.click('#dClose');await ev(pg,()=>localStorage.setItem('podhod-chk-ani','bench'));await pg.$eval('#bHow',b=>b.click());await pg.waitForFunction(()=>document.getElementById('dcv').offsetHeight>0,null,{timeout:5000}).catch(()=>{throw new Error('без анимации нет и схемы')});
   await pg.click('#dClose');await pg.click('header a[href="../index.html"]');await pg.waitForURL(u=>!u.pathname.includes('/check/'));await pg.waitForTimeout(500);ok(await pg.isVisible('nav [data-v=home]'),'назад не вернуло в приложение');ok(!errs.length,'ошибки JS: '+errs.join(' | '))}
  finally{await ctx.close()}});

 /* 6.30: в APK только те фото упражнений, которые видны, и нет 3D. Все картинки в найденных блоках загрузились (в том числе те, что ниже экрана), иначе — список битых */
 const broken=(pg,sel)=>ev(pg,async sel=>{const L=()=>[...document.querySelectorAll(sel)].flatMap(x=>x.tagName==='IMG'?[x]:[...x.querySelectorAll('img')]),bad=()=>L().filter(i=>{i.loading='eager';return!(i.complete&&i.naturalWidth>0)||i.style.visibility==='hidden'});
  for(let k=0;k<250&&bad().length;k++)await new Promise(r=>setTimeout(r,20));return{n:L().length,bad:bad().map(i=>i.getAttribute('src'))}},sel);
 await test('6.30: пакет без лишних фото и 3D: списки, все карточки, тренировка, комплексы, инвентарь и выбор упражнений без битых картинок и без интернета',async()=>{
  const{W,miss,ctx,pg,errs}=await bundlePage();
  try{const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(x=>x.isDirectory()?walk(path.join(d,x.name)):[path.join(d,x.name)]),sum=L=>L.reduce((n,f)=>n+fs.statSync(f).size,0)/1048576,all=walk(W),ph=all.filter(f=>/[\\/][01]\.jpg$/.test(f));
   ok(sum(all)<40&&sum(walk(path.join(W,'img')))<6,'пакет велик: '+sum(all).toFixed(1)+' МБ, картинки '+sum(walk(path.join(W,'img'))).toFixed(1));ok(ph.length>30&&ph.length<80,'фото упражнений в пакете: '+ph.length);
   ok(!fs.existsSync(path.join(W,'img/3d'))&&!all.some(f=>/three/.test(path.basename(f))),'3D попало в пакет');const lic=fs.readFileSync(path.join(W,'LICENSES.txt'),'utf8');ok(!/three\.js|MakeHuman/.test(lic)&&/MediaPipe/.test(lic)&&/react-body-highlighter/.test(lic)&&/free-exercise-db/.test(lic),'лицензии не совпадают с составом пакета');
   const see=async(sel,min,what)=>{const r=await broken(pg,sel);ok(!r.bad.length&&r.n>=min,what+': картинок '+r.n+', битые: '+r.bad.slice(0,5));return r.n};
   const N=await ev(pg,()=>{window.EX_ALL=false;window.M3D_SHOW=true;return allEx().filter(e=>e.t!=='act').length});
   await ev(pg,()=>show('lib'));await see('#libBox .libl',N,'список упражнений');await pg.click('#libBox .libl [data-ex=x_muscle_up] img');ok(await pg.isVisible('#exd.on')&&(await ev(pg,()=>$('exAnim').querySelectorAll('img').length))===2,'карточка по нажатию на фото не открылась');
   /* каждая карточка; кнопка 3D не появляется даже с проверочным флагом */
   const c=await ev(pg,async()=>{const bad=[],box=$('exAnim')&&1;let d3=0;for(const E of allEx()){openEx(E.id);if(document.querySelector('#exMode [data-md="3"]'))d3++;const good=()=>{const b=$('exAnim'),L=[...b.querySelectorAll('img')];return L.length?L.every(i=>i.complete&&i.naturalWidth>0&&i.style.visibility!=='hidden'):!!b.querySelector(E.t==='act'?'.acbig .acic':'svg')};
     for(let k=0;k<400&&!good();k++)await new Promise(r=>setTimeout(r,5));if(!good())bad.push(E.id)}return{bad,d3}});ok(!c.bad.length,'карточки без картинки: '+c.bad.length+' '+c.bad.slice(0,5));ok(!c.d3,'предложено 3D');
   await see('#exAlt',1,'«Чем заменить»');await ev(pg,()=>closeFull('exd'));
   await ev(pg,()=>{S.cx.push({id:'zph',name:'Проверка',items:['x_muscle_up','bench','bike','hammer','x_sumo_deadlift'].map(newItem)});save();show('cx')});await see('#v-cx',5,'комплексы');
   await ev(pg,()=>editCx('zph'));await see('#cxe',5,'правка комплекса');await ev(pg,()=>closeFull('cxe'));
   await ev(pg,()=>openPicker(()=>{}));await ev(pg,()=>{PF.mine=false;renderPick()});await see('#pick .libl',N,'выбор упражнений');await ev(pg,()=>closeFull('pick'));
   await ev(pg,()=>{S.inv.place='gym';editInv()});for(const id of ['#ivMT','#ivCT'])if(!(await ev(pg,q=>document.querySelector(q).classList.contains('on'),id)))await pg.click(id);await see('#sheet',30,'инвентарь');
   const eq=await ev(pg,()=>{closeSheet();const d=document.createElement('div');d.id='zeq';d.innerHTML=Object.keys(EQ_PH).map(k=>eqTile(k,false,'')).join('');document.body.appendChild(d);return Object.keys(EQ_PH).length});await see('#zeq',eq,'фото инвентаря');await ev(pg,()=>$('zeq').remove());
   await ev(pg,()=>startCx('zph'));await pg.waitForSelector('#wo.on');for(let i=0;i<5;i++){await ev(pg,i=>{S.active.cur=i;renderWo()},i);await see('#wo',6,'тренировка, упражнение '+(i+1))}
   ok(await ev(pg,()=>!/three\.js|MakeHuman/.test((renderHelp(),$('helpBox').textContent))&&/MediaPipe/.test($('helpBox').textContent)),'«О приложении» называет то, чего в пакете нет');
   /* ничего, кроме анимаций, приложение вне пакета не искало */
   const out=[...new Set(miss)].filter(u=>!/^\/img\/an\//.test(u));ok(!out.length,'нет в пакете: '+out.slice(0,8));ok(!errs.length,'ошибки JS: '+errs.join(' | '))}
  finally{await ctx.close()}});

 await test('6.30: фото, которого нет в приложении, скачивается по требованию, а без сети стоит кадр или фигурка',async()=>{
  const{W,ctx,pg,errs}=await bundlePage();
  try{const jpg=fs.readFileSync(path.join(ROOT,'app/img/Barbell_Squat/0.jpg')),hits=[];ok(!fs.existsSync(path.join(W,'img/Barbell_Squat')),'фото для проверки лежит в пакете');
   /* новые упражнения и инвентарь пришли справочником с сервера и ссылаются на фото, которое раньше лежало в приложении */
   const put=()=>ev(pg,()=>{const e=(id,n,o)=>({id,n,t:'strength',eq:['bb'],m:['quads'],m2:[],lv:1,p:'squat',tips:[],bad:[],...o});catApply('ex',[e('x_zz_a','Проверка А',{img:'Barbell_Squat'}),e('x_zz_b','Проверка Б',{img:'Barbell_Squat',ph:1}),e('x_zz_c','Проверка В',{img:'Barbell_Squat',an:1,at:1,ph:1})]);catApply('eq',[{id:'zzbag',n:'Мешок',k:'inv',ph:'img/Barbell_Squat/0.jpg'}]);
     document.querySelectorAll('#zz').forEach(x=>x.remove());const d=document.createElement('div');d.id='zz';d.innerHTML=['a','b','c'].map(k=>'<div class="th">'+thumb(EX('x_zz_'+k))+'</div>').join('')+eqTile('zzbag',true,'');document.body.appendChild(d)});
   const card=async id=>{await ev(pg,id=>openEx(id),id);await pg.waitForTimeout(250);const r=await broken(pg,'#exAnim');return{...r,svg:await ev(pg,()=>$('exAnim').querySelectorAll('svg').length),h:await ev(pg,()=>$('exAnim').offsetHeight)}};
   await put();await pg.waitForTimeout(400);let r=await broken(pg,'#zz');const f=await ev(pg,()=>({svg:document.querySelectorAll('#zz .th svg').length,eq:document.querySelector('#zz .eqt').innerText}));
   ok(!r.bad.length&&r.n===0&&f.svg===3&&f.eq==='Мешок','без сети: битые '+r.bad+' '+JSON.stringify(f));
   for(const id of ['x_zz_a','x_zz_b','x_zz_c']){const c=await card(id);ok(!c.bad.length&&c.svg===1&&c.h>100,'карточка без сети '+id+': '+JSON.stringify(c))}
   /* у встроенного упражнения вместо нескачанного фото стоит его кадр */
   await ev(pg,()=>{window.EX_ALL=true;openEx('bbsquat')});await pg.click('#exMode [data-md=p]');await pg.waitForTimeout(250);r=await broken(pg,'#exAnim');ok(!r.bad.length&&(await ev(pg,()=>[...$('exAnim').querySelectorAll('img')].map(i=>i.getAttribute('src')).join()))==='img/at/bbsquat.webp','вместо фото нет кадра: '+JSON.stringify(r));
   /* сеть появилась: качается с нашего адреса и остаётся в телефоне */
   await ctx.route('https://raw.githubusercontent.com/**',rt=>rt.abort());await ctx.route('https://nookfit.app/**',rt=>{const u=rt.request().url();hits.push(u);/Barbell_Squat/.test(u)?rt.fulfill({contentType:'image/jpeg',headers:{'Access-Control-Allow-Origin':'*'},body:jpg}):rt.abort()});
   await put();await pg.waitForTimeout(400);r=await broken(pg,'#zz');ok(!r.bad.length&&r.n===4&&await ev(pg,()=>[...document.querySelectorAll('#zz img')].every(i=>i.src.startsWith('blob:'))),'с сетью фото не показалось: '+JSON.stringify(r));
   ok(hits.filter(u=>/Barbell_Squat/.test(u)).join()==='https://nookfit.app/app/img/Barbell_Squat/0.jpg','скачано не один раз или не оттуда: '+hits);
   const c=await card('x_zz_a');ok(!c.bad.length&&c.n===2&&!c.svg,'карточка с сетью: '+JSON.stringify(c));ok(!errs.length,'ошибки JS: '+errs.join(' | '))}
  finally{await ctx.close()}});

 await test('6.27: настройки сборки: выпускной APK без отладки, одинаковый для develop и main, сервер ждёт тестов',async()=>{
  const y=src('.github/workflows/apk-podhod.yml'),d=src('.github/workflows/deploy-server.yml'),t=src('.github/workflows/apk.yml');
  ok(y.includes('assembleRelease')&&!y.includes('assembleDebug')&&!y.includes('app-debug.apk')&&y.includes('outputs/apk/release/app-release.apk'),'собирается не выпускной APK');
  ok(/"webContentsDebuggingEnabled":false/.test(y)&&/"loggingBehavior":"none"/.test(y)&&/minifyEnabled = false/.test(y)&&y.includes('testDebugUnitTest'),'отладка, журнал, сжатие или тесты Android настроены не так');
  ok(y.includes('android:allowBackup="false"')&&fs.existsSync(path.join(ROOT,'app/build/native/res/xml/nf_backup.xml')),'данные попадают в резервную копию Android');
  /* шаги до выпуска общие, поэтому проверяется то же, что получают люди */
  const steps=y.split(/\n      - /),by=n=>steps.find(s=>s.includes('name: '+n))||'';ok(!/if:/.test(by('Build APK').split('\n        run:')[0]),'сборка APK зависит от ветки');
  for(const n of ['Сообщить серверу о свежей версии'])ok(by(n).includes("if: github.ref == 'refs/heads/main'"),'«'+n+'» не только на main');
  {const v=by('Выложить APK'),dv=v.indexOf('"$GITHUB_REF" = refs/heads/develop'),mn=v.indexOf('elif [ "$GITHUB_REF" = refs/heads/main ]');ok(dv>0&&mn>dv&&!/podhod-\$N/.test(v.slice(dv,mn))&&!/podhod-develop/.test(v.slice(mn))&&/--latest=false/.test(v.slice(dv,mn)),'выпуск для проверки и выпуск для всех перепутаны')}
  ok(/uses: \.\/\.github\/workflows\/tests\.yml/.test(d)&&/needs: tests/.test(d),'сервер выкладывается без тестов');
  ok(!/\n  push:/.test(t)&&/make_latest: false/.test(t),'«Техника» собирается сама или помечена последним выпуском')});

 await test('Сайт nookfit.app: телефон узнаёт о версии после выкладки файла, тесты без метки не пропускаются, сборки на сайте не теряются',async()=>{
  const y=src('.github/workflows/apk-podhod.yml'),d=src('.github/workflows/deploy-server.yml'),t=src('.github/workflows/tests.yml'),w=src('.github/workflows/site.yml');
  /* провал тестов держит и сборку, и сервер */
  for(const[n,x]of[['apk',y],['сервер',d]])ok(/if: \$\{\{ !cancelled\(\) && needs\.tests\.result == 'success'/.test(x),n+': идёт без зелёных тестов');
  ok((t.match(/if: needs\.gate\.outputs\.done != '1'/g)||[]).length===2&&/refs\/tests\/\$T/.test(t)&&/needs: \[server, app\]/.test(t),'метка «проверено» ставится или читается не так');
  ok(y.indexOf('name: Выложить на сайт')>0&&y.indexOf('name: Выложить на сайт')<y.indexOf('name: Сообщить серверу о свежей версии')&&/--check/.test(y),'о версии сообщаем раньше, чем файл лежит на сайте');
  for(const x of[y,w])ok(/group: site\n\s+cancel-in-progress: false\n\s+queue: max/.test(x),'выкладки сайта не в одной очереди');
  const B=await import('file:///'+path.join(ROOT,'site/build.mjs').replace(/\\/g,'/')),J=JSON.stringify,ids=L=>J(L.map(x=>x.id)),o=id=>({id});
  /* последняя, одна перед ней и сборка для проверки */
  ok(ids(B.keep([],o(300)))==='[300]'&&ids(B.keep([o(300),o('develop')],o(301)))==='[301,300,"develop"]'&&ids(B.keep([o(301),o(300)],o(302)))==='[302,301]'&&ids(B.keep([o(301),o('develop')],o('develop')))==='[301,"develop"]'&&ids(B.keep([o(301),o(300)]))==='[301,300]'&&ids(B.keep([o(301)],o(301)))==='[301]'&&ids(B.keep([o(302),o(301),o(300)],o(303),300))==='[303,302,300]','какие сборки остаются');
  /* сайт не ответил — не «пусто», а ошибка */
  const ans=(...q)=>async u=>{const x=q[B.SITES.findIndex(s=>u.startsWith(s))];if(x===0)throw new Error('net');return{status:x.s||200,ok:!x.s,json:async()=>x}};
  ok(await B.live(ans({s:404},{s:404}))===null&&await B.live(ans(0,{s:404}))===null&&(await B.live(ans(0,[o(1)]))).site===B.SITES[1]&&(await B.live(ans([o(1)],0))).list.length===1,'что лежит на сайте');
  for(const q of[[0,0],[{s:404},0],[{s:500},{s:500}],[{s:503},0]]){let e='';try{await B.live(ans(...q))}catch(x){e=x.message}ok(/не ответил/.test(e),'молчащий сайт принят за пустой: '+J(q))}
  /* всё, что приложение может попросить у сайта, на сайт попадает */
  const D=new Set(B.imgDirs()),need=[...src('app/data.js').matchAll(/img\/([A-Za-z0-9_.\-]+)\/[A-Za-z0-9_.\-]+\.(?:jpg|webp)/g)].map(m=>m[1]).filter(d=>fs.existsSync(path.join(ROOT,'app/img',d)));ok(need.length>5&&need.includes('eq')&&need.every(d=>D.has(d))&&['an','at','ex'].every(d=>D.has(d))&&!D.has('3d'),'картинок нет на сайте: '+need.filter(d=>!D.has(d)));
  const big=Buffer.alloc(45*1048576,7),P=B.parts(big);ok(P.length===3&&P.every(p=>p.data.length<=25*1048576)&&Buffer.concat(P.map(p=>p.data)).equals(big)&&new Set(P.map(p=>p.name)).size===3,'части APK')});

 await test('Сайт nookfit.app: APK отдаётся целым, чужое не отдаётся, без части телефон видит обрыв',async()=>{
  const W=(await import('file:///'+path.join(ROOT,'site/worker.js').replace(/\\/g,'/'))).default,had=globalThis.FixedLengthStream;
  /* в Cloudflare этот поток следит за длиной; здесь то же самое своими руками */
  globalThis.FixedLengthStream=class{constructor(n){let k=0;const t=new TransformStream({transform(c,q){k+=c.length;q.enqueue(c)},flush(q){if(k!==n)q.error(new Error('length'))}});this.readable=t.readable;this.writable=t.writable}};
  try{const L=[{id:301,ver:'6.36',size:6,sha256:'b',parts:['b0','b1']},{id:300,ver:'6.35',size:3,sha256:'a',parts:['a0']},{id:'develop',ver:'6.37',size:3,sha256:'c',parts:['нет']}],F={'/apk/versions.json':JSON.stringify(L),'/apk/parts/b0':'abc','/apk/parts/b1':'def','/apk/parts/a0':'old'};
   const env={ASSETS:{fetch:async r=>{const b=F[new URL(r.url).pathname];return b==null?new Response('',{status:404}):new Response(b)}}},go=(p,m)=>W.fetch(new Request('https://nookfit.app'+p,{method:m||'GET'}),env);
   let r=await go('/apk/podhod-301.apk');ok(r.status===200&&r.headers.get('content-length')==='6'&&/android\.package/.test(r.headers.get('content-type'))&&await r.text()==='abcdef','склейка');
   ok(await(await go('/apk/nookfit.apk')).text()==='abcdef','последняя для всех не должна быть сборкой для проверки');ok(await(await go('/apk/podhod-300.apk')).text()==='old','прошлая сборка');
   r=await go('/apk/podhod-301.apk','HEAD');ok(r.status===200&&r.headers.get('content-length')==='6'&&!await r.text(),'HEAD');ok((await(await go('/apk/versions.json')).json()).length===3,'список');
   for(const p of['/apk/podhod-299.apk','/apk/parts/b0','/apk/','/apk/podhod-301.apk/x','/apk/podhod-1e3.apk'])ok((await go(p)).status===404,p);ok((await go('/apk/podhod-301.apk','POST')).status===405,'POST');
   let e='';try{await(await go('/apk/podhod-develop.apk')).text()}catch(x){e='обрыв'}ok(e,'нет части, а файл отдан как целый')}
  finally{globalThis.FixedLengthStream=had}});

 await test('6.36: домен не отвечает: файл берётся с запасного адреса сайта; не сошёлся отпечаток — второй раз не качаем',async pg=>{
  await upd(pg);await ev(pg,()=>{const P=Capacitor.Plugins.NfUpdate,g=P.get;window.__a=[];P.get=o=>{window.__a.push(o.url+' '+o.sha256.length);return g(o)};window.__u.bad('net')});
  await pg.waitForFunction(()=>window.__a.length===1);ok(await ev(pg,()=>window.__a[0])==='https://nookfit-site.rufat2005.workers.dev/apk/podhod-9000.apk 64','запасной адрес: '+await ev(pg,()=>window.__a[0]));
  await ev(pg,()=>window.__u.bad('net'));await pg.waitForFunction(()=>window.__a.length===2);ok(await ev(pg,()=>window.__a[1])==='https://github.com/rufat2024/technique-check/releases/download/podhod-9000/podhod.apk 64','третий адрес');await ev(pg,()=>window.__u.ok());await pg.waitForFunction(()=>window.__u.inst===1);
  await pg.click('#updAgain');await ev(pg,()=>{window.__a=[];updGo()});await pg.waitForFunction(()=>window.__a.length===1);await ev(pg,()=>window.__u.bad('hash'));await pg.waitForSelector('#updRetry');ok(await ev(pg,()=>window.__a.length)===1,'после чужого файла качаем ещё раз сами');
  /* отмена, пока адрес молчит: следующий не пробуем и ничего не показываем */await ev(pg,()=>{window.__a=[];window.__i=window.__u.inst});await pg.click('#updRetry');await pg.waitForFunction(()=>window.__a.length===1);await pg.click('#updStop');await ev(pg,()=>window.__u.bad('net'));await pg.waitForTimeout(300);const z=await ev(pg,()=>({n:window.__a.length,busy:UPD_BUSY,inst:window.__u.inst-window.__i}));ok(z.n===1&&!z.busy&&z.inst===0,'после отмены файл качается с запасного адреса: '+JSON.stringify(z))});

 await test('6.36: сайт не отдал картинку или завис: она берётся с запасного адреса',async pg=>{
  const hits=[],w=fs.readFileSync(path.join(ROOT,'app/img/an/squat.webp'));await pg.route('https://nookfit.app/**',rt=>{hits.push(1);if(/bbsquat/.test(rt.request().url()))rt.abort()/* второй запрос висит */});await pg.route('https://raw.githubusercontent.com/**',rt=>{hits.push(2);rt.fulfill({contentType:'image/webp',headers:{'Access-Control-Allow-Origin':'*'},body:w})});
  ok(await ev(pg,async()=>{window.MEDIA_TMO=400;const a=await mediaGet('img/an/bbsquat.webp'),b=await mediaGet('img/an/bench.webp');return a.startsWith('blob:')&&b.startsWith('blob:')})&&hits.join()==='1,2,1,2','запасной адрес: '+hits)});

 await test('6.36: анимация, скачанная до переезда с GitHub, показывается без новой загрузки',async pg=>{
  const hits=[];await pg.route('https://nookfit.app/**',rt=>{hits.push(rt.request().url());rt.abort()});const b=fs.readFileSync(path.join(ROOT,'app/img/an/squat.webp')).toString('base64');
  ok(await ev(pg,async b=>{const u=Uint8Array.from(atob(b),c=>c.charCodeAt(0)),c=await caches.open('nf-media');await c.put(MEDIA_WAS+'img/an/bbsquat.webp',new Response(new Blob([u],{type:'image/webp'})));return(await mediaGet('img/an/bbsquat.webp')).startsWith('blob:')},b)&&!hits.length,'качается заново: '+hits)});

 await test('6.27: модули телефона читают числа из приложения одинаково для малых, больших и дробных',async()=>{
  const D=path.join(ROOT,'app/build/native');for(const f of fs.readdirSync(D).filter(x=>x.endsWith('.java')))ok(!/call\.get(Long|Int)\(/.test(fs.readFileSync(path.join(D,f),'utf8')),f+': число читается мимо NfLogic.num');
  ok(/NfLogic\.num\(call\.getData\(\)\.opt\("ts"\)/.test(src('app/build/native/FloatPlugin.java')),'время плавающего окна читается не через NfLogic.num')});

 /* 6.30: файл выбирают в системном окне документов (модуль NfFile), а не через <input>, который в Android предлагает ещё и камеру.
    __p.calls: что попросили у модуля, __p.inp: сколько раз открыли прежний <input>; ответ даёт сам тест */
 const picker=pg=>ev(pg,()=>{window.checkAch=()=>{};window.__p={calls:[],inp:[]};const c=HTMLInputElement.prototype.click;HTMLInputElement.prototype.click=function(){if(this.type==='file'){window.__p.inp.push(this.id);return}return c.call(this)};
  window.Capacitor={Plugins:{NfFile:{read:async o=>{window.__p.read=(window.__p.read||[]).concat(o.uri);const r=window.__p.later[o.uri];if(!r)throw new Error('нет доступа');return r},pick:o=>new Promise((res,rej)=>{window.__p.calls.push(o);window.__p.ok=res;window.__p.bad=m=>rej({message:m})})}}};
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

 await test('6.30: архив пульса больше одного сообщения: остальные таблицы читаются по очереди, а каждая непрочитанная названа',async pg=>{
  await picker(pg);await ev(pg,l=>{window.__p.later=l;hrdSheet()},{'u:2':{name:'2.csv',text:CSVP(9)},'u:3':{name:'3.csv',err:'big'},'u:4':{name:'4.csv',err:'read'}});await pg.click('#hrdPick');
  await give(pg,{kind:'csv',cancelled:false,files:[{name:'1.csv',text:CSVP(5)},{name:'2.csv',uri:'u:2'},{name:'3.csv',uri:'u:3'},{name:'4.csv',uri:'u:4'},{name:'5.csv',uri:'u:5'},{name:'6.csv',err:'big'}]});const t=await pg.innerText('#hrdRes');
  ok(J(await ev(pg,()=>window.__p.read))==='["u:2","u:3","u:4","u:5"]','прочитаны не те: '+J(await ev(pg,()=>window.__p.read)));ok(/Загружено замеров: 9\./.test(t),'второй файл не загружен: '+t);
  ok(t.includes('Файлы «3.csv», «6.csv» слишком большие')&&t.includes('выбери их')&&t.includes('открыть файлы «4.csv», «5.csv»'),'названы не все: '+t);await pg.click('#hrdPick');ok(J((await pst(pg)).inp)==='["hrdFile"]','большие таблицы негде выбрать')});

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
