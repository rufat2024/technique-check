/* 6.28: внешний вид и удобство: таймер кардио без анимаций в приложении, сообщения, контраст, зоны нажатия, узкие экраны, старый движок, запуск */
export default async({test,ok,ev,mode,BASE})=>{
 const J=JSON.stringify,size=(pg,w,h)=>pg.setViewportSize({width:w,height:h});
 /* как в APK: папки img/an нет, а сеть недоступна */
 const noAnim=async pg=>{await pg.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname!=='localhost'?r.abort():/\/img\/an\//.test(u.pathname)?r.fulfill({status:404,body:''}):r.continue()})};
 const oldEngine=pg=>pg.addInitScript(()=>{const s=CSS.supports.bind(CSS);CSS.supports=(a,b)=>/color-mix/.test(a+' '+b)?false:b===undefined?s(a):s(a,b)});
 const theme=(pg,m)=>ev(pg,m=>{S.settings.mode=m;save();applyTheme();render()},m);
 /* контраст двух цветов; полупрозрачный фон ложится на карточку */
 const RATIO=`(()=>{const c=document.createElement('canvas').getContext('2d',{willReadFrequently:true});const P=v=>{c.clearRect(0,0,1,1);c.fillStyle=v;c.fillRect(0,0,1,1);const d=c.getImageData(0,0,1,1).data;return[d[0],d[1],d[2],d[3]/255]};const L=q=>{const f=q.slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*f[0]+.7152*f[1]+.0722*f[2]};
  const over=(a,b)=>[0,1,2].map(i=>a[i]*a[3]+b[i]*(1-a[3])).concat(1);window.RGB=P;window.RT=(fg,bg)=>{const b=over(P(bg),P(getComputedStyle(document.documentElement).getPropertyValue('--card').trim())),x=L(over(P(fg),b)),y=L(b);return+((Math.max(x,y)+.05)/(Math.min(x,y)+.05)).toFixed(2)}})()`;
 const kardio=async(pg,id)=>{await ev(pg,id=>{startItems('Кардио',[{ex:id,sets:1,reps:30,target:30,rest:0}],null)},id);await pg.waitForTimeout(150);await ev(pg,()=>openBike(0));await pg.waitForTimeout(400)};

 await test('6.28: таймер кардио виден, когда анимации нет в приложении, и показывает своё упражнение',async pg=>{
  await noAnim(pg);await pg.reload();await pg.waitForTimeout(400);await ev(pg,()=>{window.T_NOASK=true});await theme(pg,'dark');await kardio(pg,'walk');
  const r=await ev(pg,()=>{const s=document.querySelector('.bkst').getBoundingClientRect(),b=document.querySelector('.bkbox').getBoundingClientRect(),i=document.querySelector('.bkst img');return{h:s.height,in:b.top>=s.top&&b.bottom<=s.bottom,src:i.getAttribute('src'),bg:getComputedStyle(document.querySelector('.bkst')).backgroundColor}});
  ok(r.h>=250&&r.in,'круг времени обрезан: '+J(r));ok(await pg.isVisible('#bkLeft'),'времени не видно');ok(/img\/at\/walk\.webp/.test(r.src),'показано не своё упражнение: '+r.src);ok(r.bg!=='rgb(255, 255, 255)','в тёмной теме белый прямоугольник')});

 await test('6.28: длинное сообщение занимает ширину экрана, висит дольше и закрывается нажатием, короткое не мешает нажатиям',async pg=>{
  await size(pg,360,740);const t='Под такой инвентарь упражнений не нашлось, план соберёшь позже, когда добавишь хотя бы один снаряд';
  await ev(pg,t=>toast(t),t);const w=await ev(pg,()=>$('toast').getBoundingClientRect());ok(w.width>300&&w.left>=0&&w.right<=360,'ширина '+w.width);
  await pg.waitForTimeout(3300);ok(await ev(pg,()=>$('toast').classList.contains('on')),'исчезло через 2,6 с');await pg.click('#toast');ok(!(await ev(pg,()=>$('toast').classList.contains('on'))),'нажатие не закрыло');
  await ev(pg,()=>toast('Сохранено'));const s=await ev(pg,()=>[getComputedStyle($('toast')).pointerEvents,$('toast').getBoundingClientRect().width]);ok(s[0]==='none'&&s[1]<200,'короткое: '+J(s));await pg.waitForTimeout(2800);ok(!(await ev(pg,()=>$('toast').classList.contains('on'))),'короткое висит дольше 2,6 с')});

 await test('6.28: текст читается в обеих темах: кнопки, предупреждения, цветные надписи, уровень сложности',async pg=>{
  await ev(pg,RATIO);for(const m of ['light','dark']){await theme(pg,m);await ev(pg,()=>show('sum'));
   const r=await ev(pg,()=>{const g=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim(),card=g('--card'),o={btn:RT(g('--onacc'),g('--acc')),ok:RT(g('--ok'),card),warn:RT(g('--warn'),card),bad:RT(g('--bad'),card),mut:RT(g('--mut'),g('--card2'))};
    const d=document.createElement('div');document.body.appendChild(d);for(const c of ['#f2a33c','#35c26b','#3a9be8','#7ed957','#8b7cf6']){d.innerHTML=`<button class="tpb" style="--c:${c}">Т</button><div class="smc" style="--c:${c}"><b>1</b></div>${exTagHtml({lv:2,eq:[]},{lv:1,eq:[]})}`;for(const q of ['.tpb','.extag']){const s=getComputedStyle(d.querySelector(q));o[q+c]=RT(s.color,s.backgroundColor)}o['.smc'+c]=RT(getComputedStyle(d.querySelector('b')).color,mixA(c,20))}
    d.innerHTML=lvl(2);const L=[...d.querySelectorAll('i')].map(i=>getComputedStyle(i).backgroundColor);o.lvl=L[0]!==L[2]?9:0;d.remove();return o});
   const bad=Object.keys(r).filter(k=>r[k]<4.5);ok(!bad.length,m+': '+J(bad.map(k=>[k,r[k]])))}});

 await test('6.28: свайп между вкладками сдвигает страницу в свою сторону и не меняет её поля',async pg=>{
  const st=()=>ev(pg,()=>{const s=document.querySelector('section.wrap:not(.hidden)'),c=getComputedStyle(s);return[s.id,c.animationName,c.paddingLeft,c.paddingTop,c.display]});
  await ev(pg,()=>{window.PT_ALL=false;show('home');swipe(-1)});let r=await st();ok(r[1]==='swr'&&r[2]==='16px'&&r[3]==='12px','назад: '+J(r));
  await ev(pg,()=>swipe(1));r=await st();ok(r[0]==='v-home'&&r[1]==='swl'&&r[2]==='16px','вперёд: '+J(r));
  await ev(pg,()=>{show('me');show('home')});r=await st();ok(r[1]==='vwIn','после обычного перехода осталась анимация свайпа: '+J(r));
  await ev(pg,()=>{SMT='week';show('sum')});ok(await ev(pg,()=>document.querySelectorAll('#sumWeek .swk .sws').length)===4,'полоски «Недели» без своих стилей')});

 await test('6.28: экранный диктор: сообщение, окно и переключатели с именем и состоянием, строка настройки нажимается целиком',async pg=>{await mode(pg,'stg');
  ok(await pg.getAttribute('#toast','role')==='status'&&await pg.getAttribute('#sheet','role')==='dialog','нет ролей');
  await ev(pg,()=>{closeSheet();openSettings()});await pg.waitForTimeout(100);const T='#stg [data-tg=vibro]',get=()=>ev(pg,q=>{const b=document.querySelector(q);return[b.getAttribute('role'),b.getAttribute('aria-label'),b.getAttribute('aria-checked'),S.settings.vibro]},T);
  let r=await get();ok(r[0]==='switch'&&r[1]==='Вибрация'&&r[2]===String(r[3]),'переключатель: '+J(r));const was=r[3];
  await pg.locator('#stg .srow',{has:pg.locator('[data-tg=vibro]')}).locator('.sp').click();await pg.waitForTimeout(150);r=await get();ok(r[3]===!was&&r[2]===String(!was),'нажатие на строку: '+J(r));
  await pg.click(T);await pg.waitForTimeout(100);r=await get();ok(r[3]===was,'сам бегунок сработал дважды: '+J(r));
  ok(await ev(pg,()=>[...document.querySelectorAll('#stg .tg')].every(b=>b.getAttribute('aria-label')&&b.getAttribute('aria-label')!=='переключить')),'есть переключатели без имени');
  await ev(pg,()=>{closeFull('stg');show('home')});await pg.click('.qafab');r=await ev(pg,()=>[$('sheetIn').contains(document.activeElement),$('sheet').getAttribute('aria-label')]);ok(r[0]&&r[1]==='Добавить','фокус не в окне: '+J(r));
  await ev(pg,()=>closeSheet());ok(await ev(pg,()=>document.activeElement.classList.contains('qafab')),'фокус не вернулся на кнопку')});

 await test('6.28: мелкие кнопки нажимаются и рядом с надписью: «⋯», стрелки порядка, шаг числа',async pg=>{
  await size(pg,360,740);const at=(q,dx,dy)=>ev(pg,([q,dx,dy])=>{const e=document.querySelector(q),r=e.getBoundingClientRect(),t=document.elementFromPoint(r.left+r.width/2+dx*(r.width/2),dy<0?r.top+dy:r.bottom+dy);return t===e||'попали в '+(t&&(t.id||t.className||t.tagName))},[q,dx,dy]);
  await ev(pg,()=>show('home'));for(const d of [-7,7]){const x=await at('#homeMore',0,d);ok(x===true,'«⋯» '+d+': '+x)}
  await ev(pg,()=>{show('cx');editCx(S.cx.find(c=>c.items.length>1).id)});await pg.waitForTimeout(300);const b=await pg.locator('#cxe .ord button').first().boundingBox();ok(b.width>=44&&b.height>=40,'стрелка '+b.width+'×'+b.height);
  ok(await ev(pg,()=>$('cxe').scrollWidth<=$('cxe').clientWidth&&document.querySelector('#cxe .exr h3').offsetWidth>150),'название упражнения сжато или строка вылезла вбок')});

 await test('6.28: «Запись» и «+» помещаются на экранах 320 и 360',async pg=>{
  for(const w of [320,360]){await size(pg,w,640);await ev(pg,()=>{qaOpen()});let r=await ev(pg,()=>[$('sheetIn').scrollWidth,$('sheetIn').clientWidth]);ok(r[0]<=r[1],w+', «+»: '+r);
   await ev(pg,()=>qlOpen(false));r=await ev(pg,()=>{const q=document.querySelector('.qlg').getBoundingClientRect(),i=$('sheetIn');return{sw:i.scrollWidth,cw:i.clientWidth,out:[...document.querySelectorAll('.qlg button,.qlt')].filter(b=>{const r=b.getBoundingClientRect();return r.right>q.right+1||r.width<30}).length,n:document.querySelectorAll('.qlt').length}});
   ok(r.n===3&&r.sw<=r.cw&&!r.out,w+': '+J(r));const v=await pg.inputValue('#ql_w');await pg.click('[data-ql="w,1"]',{timeout:3000});ok(+(await pg.inputValue('#ql_w'))===+v+1,w+': «+» у веса не нажимается')}});

 await test('6.28: шрифт телефона вдвое крупнее: нижнее меню и плитки не выезжают за край',async pg=>{
  await size(pg,320,640);await ev(pg,()=>{show('home')});const r=await ev(pg,()=>{const q='nav button,.sum button *,.sum button';const L=[...document.querySelectorAll(q)].map(e=>[e,parseFloat(getComputedStyle(e).fontSize)]);L.forEach(([e,f])=>e.style.fontSize=f*2+'px');return{page:document.documentElement.scrollWidth,nav:Math.max(...[...document.querySelectorAll('nav button')].map(b=>b.getBoundingClientRect().right))}});
  ok(r.page<=320&&r.nav<=320.5,J(r))});

 await test('6.28: тема ставится до загрузки приложения, а сбой запуска виден: текст ошибки, перезапуск и копия без входа',async pg=>{
  await theme(pg,'light');await ev(pg,()=>{S.sync={url:'https://x.invalid',token:'СЕКРЕТ',mcp:'a'};S.profile.name='Копия';persist()});await pg.emulateMedia({colorScheme:'dark'});
  await pg.route('**/app/app.js',r=>r.abort());await pg.goto(BASE.replace('?demo=1',''));await pg.waitForTimeout(400);
  const t=await ev(pg,()=>[document.documentElement.dataset.theme,getComputedStyle(document.body).backgroundColor,getComputedStyle(document.documentElement).getPropertyValue('--acc').trim()]);ok(t[0]==='light'&&t[1]==='rgb(250, 251, 252)'&&t[2]==='#4f5fe8','первый кадр: '+t);
  ok(await pg.isVisible('#nfFail')&&/не определ|not defined|initialization/.test(await pg.innerText('#nfTxt')),'сбой не показан');
  const [d]=await Promise.all([pg.waitForEvent('download'),pg.click('#nfCopy')]);const s=(await import('fs')).readFileSync(await d.path(),'utf8');ok(s.includes('Копия')&&!s.includes('СЕКРЕТ'),'копия: '+s.slice(0,80));
  await pg.unroute('**/app/app.js');await Promise.all([pg.waitForNavigation(),pg.click('#nfRe')]);await pg.waitForTimeout(400);ok(await pg.locator('#nfFail').count()===0&&await ev(pg,()=>nfUp===true),'обычный запуск принят за сбой');pg.errs.length=0});

 await test('6.28: комплексы показывают сами упражнения, а не обрезанные фото',async pg=>{
  const q=[];pg.on('request',r=>{if(/img\/cover\//.test(r.url()))q.push(r.url())});await size(pg,360,740);await ev(pg,()=>show('cx'));await pg.waitForTimeout(300);
  const r=await ev(pg,()=>[document.querySelectorAll('#cxList .himg').length,document.querySelectorAll('#cxList .card').length,document.querySelectorAll('#cxList .thumbs').length,document.querySelector('#cxList .th').offsetWidth]);ok(!q.length&&!r[0]&&r[1]===r[2]&&r[3]>=70,J(r)+' запросов '+q.length)});

 await test('6.28: страница прокручена до конца: кнопка «+» ничего не закрывает',async pg=>{
  await size(pg,360,640);await ev(pg,()=>{window.PT_ALL=false});const bad=[];
  for(const [v,t] of [['sum'],['hl','ov'],['hl','body'],['home'],['cx'],['lib'],['eat','today'],['eat','cal'],['me']]){await ev(pg,([v,t])=>{if(v==='hl')HLT=t;if(v==='eat')FT=t;show(v)},[v,t]);await pg.waitForTimeout(120);await ev(pg,()=>scrollTo(0,1e6));await pg.waitForTimeout(80);
   const x=await ev(pg,()=>{const f=Math.min(document.querySelector('nav').getBoundingClientRect().top,$('qaFab').getBoundingClientRect().top)-6;return[...document.querySelectorAll('section.wrap:not(.hidden) .card,section.wrap:not(.hidden) .btn,section.wrap:not(.hidden) .metile')].filter(e=>e.offsetParent&&!e.closest('.tabOff')&&e.getBoundingClientRect().bottom>f).length});if(x)bad.push(v+(t||''))}
  ok(!bad.length,'под «+»: '+bad);const l=await ev(pg,()=>{FT='today';show('eat');scrollTo(0,1e6);const b=document.querySelector('#v-eat .layBtn').getBoundingClientRect(),f=document.querySelector('.qafab').getBoundingClientRect(),n=document.querySelector('nav').getBoundingClientRect();return[b.right<=f.left,b.bottom<=n.top]});ok(l[0]&&l[1],'«Настроить страницу»: '+l)});

 await test('6.28: старый движок: плитки питания и дни календаря с оттенком, и при смене темы тоже',async pg=>{
  await oldEngine(pg);await pg.reload();await pg.waitForTimeout(400);await ev(pg,()=>{window.PT_ALL=true});await ev(pg,RATIO);
  await ev(pg,()=>{const f=foodState();for(let i=1;i<4;i++)f.days[dAgo(i)]={items:[{id:'z'+i,t:'12:00',n:'Обед',kcal:2100,p:90,f:60,c:200}],water:0};save();FC=today().slice(0,7);FD=today()});
  for(const m of ['light','dark']){await theme(pg,m);await ev(pg,()=>{FT='today';show('eat')});await pg.waitForTimeout(150);
   const r=await ev(pg,()=>{const card=RGB(getComputedStyle(document.documentElement).getPropertyValue('--card').trim());return[...document.querySelectorAll('#v-eat .ftl[style*="--c:"]')].map(e=>{const c=RGB(e.style.getPropertyValue('--c').trim()),b=RGB(getComputedStyle(e).backgroundColor);return Math.max(...[0,1,2].map(i=>Math.abs(b[i]-(c[i]*.12+card[i]*.88))))})});
   ok(r.length>=4&&r.every(x=>x<3),m+', плитки не того цвета: '+J(r));
   await ev(pg,()=>{FT='cal';show('eat')});await pg.waitForTimeout(150);const k=await ev(pg,()=>{const p=RGB(getComputedStyle(document.documentElement).getPropertyValue('--card').trim()).join();const L=[...document.querySelectorAll('.fcd[style*="--c"]')];return[L.length,L.filter(e=>RGB(getComputedStyle(e).backgroundColor).join()===p).length]});ok(k[0]>=1&&!k[1],m+', календарь: '+k)}});

 await test('6.28: один минус и один вид чисел: −0,7 кг, 711 из 2 200',async pg=>{
  await ev(pg,()=>{S.meas=[{date:dAgo(3),weight:97.4},{date:today(),weight:96.7}];const f=foodState();f.goals=Object.assign(f.goals||{},{});f.days[today()]={items:[{id:'q1',t:'09:00',n:'Завтрак',kcal:1711,p:20,f:10,c:80}],water:0};save();window.PT_ALL=false;HLT='body';show('hl')});
  ok((await pg.innerText('#hlBodyX')).includes('−0,7 кг'),'вес: '+(await pg.innerText('#hlBodyX')).slice(0,80));await ev(pg,()=>{HLT='met';show('hl')});const t=await pg.textContent('#homeFood');ok(/1\s711 из \d\s\d{3}/.test(t),'питание: '+t);
  ok(await ev(pg,()=>sgnN(-5)==='−5'&&sgnN(5)==='+5'&&sgnN(0)==='0'),'знак')});

 await test('6.28: карточка упражнения не прыгает, пока едет анимация, и без сети показывает неподвижный кадр',async pg=>{
  let go;const wait=new Promise(r=>go=r);await pg.route('**/img/an/bench.webp',async r=>{await wait;r.continue()});await ev(pg,()=>openEx('bench'));await pg.waitForTimeout(250);
  const a=await ev(pg,()=>[$('exAnim').offsetHeight,getComputedStyle(document.querySelector('#exAnim img')).backgroundImage]);go();await pg.waitForTimeout(500);const b=await ev(pg,()=>[$('exAnim').offsetHeight,document.querySelector('#exAnim img').naturalWidth]);
  ok(a[0]>150&&Math.abs(a[0]-b[0])<=1&&b[1]>0,'высота '+a[0]+' → '+b[0]);ok(/img\/at\/bench/.test(a[1]),'нет неподвижного кадра');
  await ev(pg,()=>closeFull('exd'));await pg.unroute('**/img/an/bench.webp');await noAnim(pg);await ev(pg,()=>openEx('squat'));await pg.waitForTimeout(500);const c=await ev(pg,()=>{const i=document.querySelector('#exAnim img');return[i.getAttribute('src'),i.naturalWidth,getComputedStyle(i).visibility]});ok(c[0]==='img/at/squat.webp'&&c[1]>0&&c[2]==='visible','без сети: '+J(c))});

 await test('6.28: запасные отступы только под панелями телефона, боковой вырез учитывается',async pg=>{
  await size(pg,390,844);const r=await ev(pg,()=>{window.Capacitor={getPlatform:()=>'android',Plugins:{}};const g=()=>[getComputedStyle(document.body).paddingTop,parseFloat(getComputedStyle(document.body).paddingBottom)-74],scr=(w,h)=>{Object.defineProperty(window,'screen',{value:{width:w,height:h},configurable:true})},o={};
   scr(390,844);satFix();o.full=g();scr(390,1700);satFix();o.split=g();scr(900,844);document.documentElement.style.setProperty('--safe-area-inset-right','48px');satFix();o.side=g();o.pr=[getComputedStyle(document.body).paddingRight,getComputedStyle(document.querySelector('nav')).paddingRight,getComputedStyle($('wo')).paddingRight];
   scr(390,844);document.documentElement.style.removeProperty('--safe-area-inset-right');satFix();const i=document.createElement('input');document.body.appendChild(i);i.focus();scr(390,1200);satFix();o.kb=g();i.remove();return o});
  ok(J(r.full)==='["38px",46]','под панелями: '+J(r.full));ok(J(r.split)==='["0px",0]','разделённый экран: '+J(r.split));ok(r.side[1]===0&&r.pr.every(x=>x==='48px'),'альбомная: '+J([r.side,r.pr]));ok(J(r.kb)===J(r.full),'клавиатура сдвинула страницу: '+J(r.kb))});

 await test('6.28: перед первым запросом камеры один раз объясняем, зачем она',async pg=>{
  await ev(pg,()=>{window.T_NOASK=false;window.__ask=0;const st=()=>({cam:window.__grant?'granted':'prompt',mic:'granted',ntf:'granted',bt:'granted'});window.PM_FAKE={check:async()=>st(),ask:async()=>{window.__ask++;window.__grant=1;return st()},settings:async()=>{}};S.sync={url:'https://x.invalid',token:'t'};window.schedulePush=()=>{};return pmCheck()});
  await ev(pg,()=>{window.__clk=0;foodSnapIn(true).click=()=>{window.__clk++};foodSnapSheet()});await pg.click('#fsCam');await pg.waitForSelector('#cwY');ok(await ev(pg,()=>__ask)===0,'запрос раньше объяснения');ok(/разрешение/.test(await pg.innerText('#sheetIn'))&&/не отправляется/.test(await pg.innerText('#sheetIn')),'текст');
  await pg.click('#sheetIn [data-close]');ok(await ev(pg,()=>__ask===0&&!!$('fsCam')),'«Не сейчас» всё равно спросило или закрыло окно фото');
  await pg.click('#fsCam');await pg.waitForTimeout(150);ok(await ev(pg,()=>__ask===1&&__clk===1)&&await pg.locator('#cwY').count()===0,'второй раз снова объясняет');
  /* проверка техники: то же окно, а с данным доступом сразу камера */await ev(pg,()=>{closeSheet();localStorage.removeItem('podhod-camwhy');window.__grant=0;return pmCheck()});await ev(pg,()=>openEx('squat'));await pg.click('#exd [data-act=check]');await pg.waitForSelector('#cwY');ok(pg.url().includes('/app/'),'ушли на камеру без объяснения');
  await pg.click('#cwY');await pg.waitForURL(/\/index\.html$/);ok(!pg.url().includes('/app/'),'после «Понятно» камера не открылась')});
};
