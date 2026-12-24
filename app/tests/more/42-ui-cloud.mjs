/* 6.29: цвета графиков в светлой теме, «Добавить устройство» на узком экране, отмена кардио от ИИ, надпись о подключении ИИ */
import {stampChanges,undoChanges} from '../../../server/src/hist.js';
export default async({test,ok,ev,mode,SRVR})=>{
const J=JSON.stringify,theme=(pg,m)=>ev(pg,m=>{S.settings.mode=m;save();applyTheme();render()},m);
const OR='rgb(245, 158, 11)',bg=(pg,q)=>ev(pg,q=>[...document.querySelectorAll(q)].map(e=>getComputedStyle(e).backgroundColor),q);

await test('6.29: светлая тема: перебор калорий оранжевый на всех графиках, как в подписи и на точке легенды',async pg=>{
 await ev(pg,()=>{S.profile.goal='keep';foodState().goals.kcal=2000;for(let i=1;i<=3;i++)S.food.days[dAgo(i)]={items:[{id:'z'+i,n:'Плов',kcal:3036,p:100,f:90,c:300,g:500}],water:0};save()});
 for(const m of ['light','dark']){await theme(pg,m);await ev(pg,()=>{FD=dAgo(1);show('eat');FT='anal';renderFood()});ok((await pg.innerText('#food')).includes('оранжевые: перебор'),'нет подписи: '+(await pg.innerText('#food')).slice(0,300));
  const d=await ev(pg,()=>dAgo(1));let c=await bg(pg,`.fabar [data-fday="${d}"] i`);ok(c.length===1&&c[0]===OR,m+', Анализ: '+J(c));
  await ev(pg,()=>{FT='cal';FC=FD.slice(0,7);renderFood()});c=await ev(pg,()=>[getComputedStyle([...document.querySelectorAll('.fcdot')].find(e=>/перебор/.test(e.parentElement.innerText))).backgroundColor,document.querySelector(`.fcd[data-fday="${FD}"]`).style.getPropertyValue('--c')]);ok(c[0]===OR,m+', легенда: '+J(c));
  /* клетка календаря и точка легенды одного цвета */ok(await ev(pg,v=>{const e=document.createElement('i');e.style.background=v;document.body.appendChild(e);const c=getComputedStyle(e).backgroundColor;e.remove();return c},c[1])===OR,m+', клетка: '+c[1]);
  /* число на карточке дня остаётся читаемым: не самим оранжевым, а приглушённым */const t=await ev(pg,()=>{const b=document.querySelector('#fdMini .row>b'),x=document.createElement('canvas').getContext('2d',{willReadFrequently:true}),L=c=>{x.fillStyle=c;x.fillRect(0,0,1,1);const f=[...x.getImageData(0,0,1,1).data].slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*f[0]+.7152*f[1]+.0722*f[2]};const q=[L(getComputedStyle(b).color),L(getComputedStyle(document.documentElement).getPropertyValue('--card').trim())].sort((a,b)=>b-a);return(q[0]+.05)/(q[1]+.05)});ok(t>=4.5,m+', число на карточке дня: контраст '+t.toFixed(2));
  await ev(pg,()=>openFnut('kcal'));c=await bg(pg,`#fnut [data-fnd="${d}"] i`);ok(c[0]===OR,m+', экран калорий: '+J(c));await ev(pg,()=>closeFull('fnut'))}});

await test('6.29: светлая тема: точки легенды «Восстановления» того же цвета, что мышцы на фигуре; отметка дня читается',async pg=>{
 for(const m of ['light','dark']){await theme(pg,m);await ev(pg,()=>show('rec'));const r=await ev(pg,()=>{const e=document.createElement('i');document.body.appendChild(e);const W=[20,70,95].map(p=>{e.style.background=recColor(p);return getComputedStyle(e).backgroundColor});e.remove();return[[...document.querySelectorAll('#v-rec .legend i')].map(i=>getComputedStyle(i).backgroundColor),W]});ok(r[0].length===3&&J(r[0])===J(r[1]),m+': легенда и фигура '+J(r));
  /* галочка дня с тренировкой: тёмная на зелёном, фон не должен темнеть вместе с текстом */
  const g=await ev(pg,()=>{const d=document.createElement('div');d.className='wk';d.innerHTML='<i class="s">✓</i>';document.body.appendChild(d);const s=getComputedStyle(d.firstChild).backgroundColor;d.remove();return s});ok(g==='rgb(34, 197, 94)',m+': день недели '+g)}});

await test('6.29: «Добавить устройство» на экранах 320 и 360 целиком на экране, названия не обрезаны',async pg=>{
 for(const w of [320,360]){await pg.setViewportSize({width:w,height:700});await ev(pg,()=>daStart());await pg.waitForTimeout(100);
  const r=await ev(pg,()=>{const g=document.querySelector('.dag').getBoundingClientRect();return{n:document.querySelectorAll('.dab').length,sw:$('sheetIn').scrollWidth,cw:$('sheetIn').clientWidth,
   out:[...document.querySelectorAll('.dab')].filter(b=>{const q=b.getBoundingClientRect(),t=b.querySelector('b');return q.right>g.right+1||q.right>innerWidth-8||t.getBoundingClientRect().right>q.right-4||/* слово не разорвано посередине */t.offsetHeight>24*t.textContent.split(' ').length||t.scrollWidth>t.clientWidth}).map(b=>b.innerText+' '+Math.round(b.getBoundingClientRect().right))}});
  ok(r.n===6&&r.sw<=r.cw&&!r.out.length,w+': '+J(r));await ev(pg,()=>closeSheet())}});

await test('6.29: кардио, записанное ИИ, отменяется и после того, как телефон дописал в него свою отметку',async pg=>{
 const r=await ev(pg,()=>{const o=JSON.parse(JSON.stringify(forServer()));o.hist=[];return o}),was=JSON.parse(J(r)),ts=Date.now()-36e5;
 r.hist.push({date:new Date(ts).toISOString().slice(0,10),ts,title:'Велотренажёр',dur:1800,ex:[{id:'bike',sets:[{w:0,reps:30}]}]});const ch=stampChanges(r,was,Date.now());ok(ch.length===1,J(ch));
 /* телефон принял запись и сохранил: отметку wc ставит normMark */
 const after=await ev(pg,h=>{S.hist=h;normMark();return JSON.parse(JSON.stringify(S.hist))},r.hist);ok('wc' in after[0],'телефон не поставил отметку: '+J(after));
 const own=JSON.parse(J(r));own.hist=JSON.parse(J(after));own.hist[0].note='моё';ok(undoChanges(own,ch,Date.now()).done===0,'стёрта запись, которую поправил человек');
 r.hist=after;const u=undoChanges(r,ch,Date.now());ok(u.done===1&&!u.skipped&&!r.hist.length,J(u))});

await test('6.29: «Где выполнен вход»: без данных о подключении ИИ не пишем, что он не подключался',async pg=>{
 const srv={state:null,updated:4,puts:[]};await SRVR(pg,srv);let seen=null;srv.extra=u=>u.pathname==='/api/sessions'?{o:{sessions:[{id:'a'.repeat(16),cur:true,seen:Date.now(),first:null,dev:'SM-S918B'}],mcpSeen:seen}}:null;
 await ev(pg,()=>{S.sync={url:SERVER,token:'t'.repeat(20),base:4,at:Date.now(),google:true,mcp:'M'.repeat(40),user:{name:'Аня',email:'a@example.com'}};S.dirty=false;persist();return sessSheet()});
 let t=await pg.innerText('#seL');ok(/ИИ по адресу MCP\s+данных о подключении нет/.test(t)&&!/не подключался/.test(t),t);
 seen=Date.now();await ev(pg,()=>sessSheet());t=await pg.innerText('#seL');ok(/ИИ по адресу MCP\s+последний раз: сегодня/.test(t),t)});
};
