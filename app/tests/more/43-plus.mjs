/* 6.30: кнопка «+» стоит в строке нижнего меню и не закрывает страницу: ни сразу после открытия, ни посреди прокрутки */
export default async({test,ok,ev})=>{
 const J=JSON.stringify,size=(pg,w,h)=>pg.setViewportSize({width:w,height:h});
 const PAGES=[['sum','day'],['sum','week'],['sum','ach'],['hl','ov'],['hl','met'],['hl','body'],['hl','life'],['home'],['cx'],['lib'],['rec'],['eat','today'],['eat','cal'],['eat','anal'],['eat','ref'],['me',''],['me','body'],['me','hist'],['me','upd']];
 const go=(pg,p)=>ev(pg,([v,t])=>{if(v==='sum')SMT=t;if(v==='hl')HLT=t;if(v==='eat')FT=t;show(v);if(v==='me')meOpen(t);scrollTo(0,0)},p);
 /* два месяца тренировок, еды, веса и шагов: на пустых страницах закрывать нечего */
 const seed=pg=>ev(pg,()=>{window.PT_ALL=false;window.checkAch=()=>{};S.hist=[];for(let d=59;d>0;d-=2){const c=S.cx[(d>>1)%3];S.hist.push({id:'h'+d,ts:Date.now()-d*864e5,date:dAgo(d),title:c.name,dur:2700,ex:c.items.map(i=>({id:i.ex,kind:'reps',target:i.reps,full:true,sets:Array(i.sets).fill(0).map(()=>({reps:i.reps,w:i.w}))}))})}
  S.meas=[];for(let d=56;d>=0;d-=4)S.meas.push({date:dAgo(d),weight:92+d/10,fat:24,waist:94,chest:104});
  const f=foodState();for(let i=0;i<20;i++)f.days[dAgo(i)]={items:[{id:'a'+i,t:'08:10',n:'Овсяная каша',kcal:420,p:14,f:11,c:66},{id:'b'+i,t:'13:20',n:'Курица с рисом',kcal:640,p:48,f:14,c:78}],water:1500};
  S.health={on:true,last:Date.now(),steps:[],hr:[],sleep:[]};for(let i=29;i>=0;i--){S.health.steps.push({d:dAgo(i),v:8000+i*70,km:6});S.health.hr.push({d:dAgo(i),avg:75,min:50,max:130,rest:58,cover:12})}S.settings.mods=Object.assign({},S.settings.mods,{mood:true});FD=today();save()});
 /* что под кругом «+»: кнопки и текст страницы, вкладки меню, и лежит ли он целиком в строке меню */
 const under=pg=>ev(pg,()=>{const f=$('qaFab'),r=f.getBoundingClientRect(),n=document.querySelector('nav').getBoundingClientRect(),x=(r.left+r.right)/2,y=(r.top+r.bottom)/2,out=[];
  const on=(b,bot)=>{bot=Math.min(b.bottom,bot);if(b.width<2||bot-b.top<2)return false;return Math.hypot(Math.max(b.left,Math.min(x,b.right))-x,Math.max(b.top,Math.min(y,bot))-y)<r.width/2-1};
  const s=document.querySelector('section.wrap:not(.hidden)');for(const e of s.querySelectorAll('button,a,input,select,[data-ex]'))if(e.checkVisibility()&&on(e.getBoundingClientRect(),n.top))out.push('кнопка '+(e.innerText||e.id||e.className).replace(/\s+/g,' ').slice(0,30));
  const w=document.createTreeWalker(s,4),g=document.createRange();let t;while(t=w.nextNode())if(t.data.trim()&&t.parentElement.checkVisibility()){g.selectNodeContents(t);if([...g.getClientRects()].some(b=>on(b,n.top)))out.push('текст '+t.data.trim().slice(0,30))}
  for(const b of document.querySelectorAll('nav button')){const q=b.getBoundingClientRect();if(!q.width)continue;if(q.right>r.left+.5&&q.bottom>r.top&&q.top<r.bottom)out.push('вкладка '+b.innerText);const c=document.elementFromPoint((q.left+q.right)/2,(q.top+q.bottom)/2);if(!c||c.closest('nav button')!==b)out.push('не нажать '+b.innerText)}
  if(r.top<n.top||r.bottom>n.bottom)out.push('не в строке меню');if(r.width<48||r.height<48)out.push('мелкая: '+r.width);const c=document.elementFromPoint(x,y);if(!c||!c.closest('#qaFab'))out.push('не нажать «+»');return out});
 /* подписи меню целиком: у вкладки overflow:hidden, лишнее обрезается */
 const cut=pg=>ev(pg,()=>[...document.querySelectorAll('nav button')].filter(b=>b.offsetWidth&&b.scrollWidth>b.clientWidth).map(b=>b.innerText));

 for(const [w,h] of [[320,640],[360,640],[393,851],[412,915],[480,853]])await test(`6.30: «+» не закрывает кнопки и числа до прокрутки и посреди страницы, ${w}×${h}`,async pg=>{
  await size(pg,w,h);await seed(pg);const bad=[];
  for(const p of PAGES){await go(pg,p);await pg.waitForTimeout(100);let x=await under(pg);if(x.length)bad.push(p.join(' ')+', сразу: '+x.slice(0,2));
   const H=await ev(pg,()=>document.documentElement.scrollHeight-innerHeight);if(H<150)continue;await ev(pg,H=>scrollTo(0,H/2+60),H);await pg.waitForTimeout(40);await ev(pg,H=>scrollTo(0,H/2),H);await pg.waitForTimeout(60);x=await under(pg);if(x.length)bad.push(p.join(' ')+', середина: '+x.slice(0,2))}
  ok(!bad.length,bad.length+' мест: '+bad.slice(0,6).join('; '));const c=await cut(pg);ok(!c.length,'обрезаны подписи меню: '+c)});

 await test('6.30: «+» на всех вкладках на одном месте, при прокрутке не прячется и нажимается',async pg=>{
  await size(pg,360,640);await seed(pg);const at=()=>ev(pg,()=>{const b=$('qaFab'),r=b.getBoundingClientRect(),c=getComputedStyle(b);return[r.left,r.top,r.width,c.opacity,c.pointerEvents,c.display].join()});const p0=await at();
  for(const p of PAGES){await go(pg,p);const a=await at();ok(a===p0,p.join(' ')+': '+a+' вместо '+p0)}
  await ev(pg,()=>show('lib'));for(const y of [300,900,500]){await ev(pg,y=>scrollTo(0,y),y);await pg.waitForTimeout(250);const a=await at();ok(a===p0,'прокрутка '+y+': '+a)}
  await pg.click('#qaFab');ok(await pg.isVisible('#sheet [data-qa=water]'),'окно «Добавить» не открылось')});

 await test('6.30: «+» и меню: вырезы экрана, крупный шрифт, тёмная тема, выключенные разделы',async pg=>{
  await seed(pg);const L=[[360,640],[412,915],[844,390]];
  for(const [w,h] of L){await size(pg,w,h);await ev(pg,()=>{const s=document.documentElement.style;s.setProperty('--safe-area-inset-right','30px');s.setProperty('--safe-area-inset-bottom','24px');show('sum')});const x=await under(pg),r=await ev(pg,()=>{const b=$('qaFab').getBoundingClientRect();return[innerWidth-b.right,innerHeight-b.bottom]});ok(!x.length&&r[0]>=30&&r[1]>=24,w+', вырезы: '+J([x,r]))}
  await ev(pg,()=>{const s=document.documentElement.style;s.removeProperty('--safe-area-inset-right');s.removeProperty('--safe-area-inset-bottom')});
  /* крупный шрифт телефона умножает любой размер, поэтому множитель стоит снаружи. Подписи ужимаются, пока влезают (navFit), мельче 10 точек не бывают */
  const nc=()=>ev(pg,()=>{const L=[...document.querySelectorAll('nav button')].filter(b=>b.offsetWidth);return{n:L.filter(b=>{const s=b.querySelector('span');return s.scrollWidth>s.clientWidth}).length,f:parseFloat(getComputedStyle(L[0]).fontSize)}});
  await ev(pg,()=>{const s=document.createElement('style');s.id='zoomT';document.head.appendChild(s)});
  for(const [w,k,font] of [[360,1.3,''],[360,1.5,''],[360,2,''],[320,1.3,''],[360,1.3,'Montserrat'],[412,2,'Montserrat'],[360,1,'']]){await size(pg,w,640);await ev(pg,([k,f])=>{S.settings.font=f;applyTheme();document.getElementById('zoomT').textContent=`nav button{font-size:calc(var(--navf,10.5px)*${k})!important}`},[k,font]);await pg.waitForTimeout(350);const x=await under(pg),c=await nc();ok(!x.length&&(!c.n||c.f<=10.1)&&c.f>=9.9&&(k>1||c.f===10.5),w+' шрифт ×'+k+' '+font+': '+J([x,c]))}
  await ev(pg,()=>{document.querySelectorAll('nav button').forEach(b=>b.style.fontSize='');S.settings.mode='dark';applyTheme();document.body.classList.add('no-eat','no-hl');show('home')});const x=await under(pg);ok(!x.length,'без двух разделов: '+x);
  ok(await ev(pg,()=>{const b=getComputedStyle($('qaFab'));return b.color!==b.backgroundColor&&b.backgroundColor!==getComputedStyle(document.querySelector('nav')).backgroundColor}),'«+» сливается с меню')});
};
