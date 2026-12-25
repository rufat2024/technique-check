/* ===== Питание 5.34 (этап «Питание», Rufat 21.12): рецепты из продуктов, норма калорий по динамике веса,
   «Что съесть» под остаток калорий и белка, список покупок, штрихкод (ML Kit на телефоне + Open Food Facts, ODbL).
   Всё лежит в S.food (adapt, shop, ref) и уходит на сервер вместе с данными пользователя. ===== */
const fxD=(d,n)=>ds(new Date(new Date(d+'T12:00').getTime()+n*864e5));
const fxDiff=(a,b)=>Math.round((new Date(b+'T12:00')-new Date(a+'T12:00'))/864e5);
const fxN=v=>Math.round(v).toLocaleString('ru-RU');
const fxW=(g,drink)=>{g=Math.round(g);if(!(g>0))return'';const u=drink?['мл','л']:['г','кг'];return g>=1000?num(Math.round(g/100)/10)+' '+u[1]:g+' '+u[0]};

/* ---------- 1. Норма калорий по динамике веса ---------- */
/* режим: auto = сама раз в неделю, ask = только предлагать, off = только формула */
/* беременность, время после родов и возраст до 18 (fastBan в nutri.js): вес растёт и должен расти, урезать по нему калории нельзя */
const fadMode=()=>fastBan()?'off':S.settings.foodAdapt||'ask';/* Rufat 21.12 выбрал карточкой «Только предлагать» */
/* норма по весу действует 35 дней после последнего удачного расчёта и только для той цели, под которую посчитана */
const fadLive=A=>!!(A&&A.kcal>0&&A.kd&&fxDiff(A.kd,today())<=35&&(!A.goal||A.goal===S.profile.goal));
/* 6.29: full — дневник вёлся почти каждый день (18 из 21): такому верим, как и раньше, расход бывает и чуть выше обмена. Строже судим только тот, где дней не хватает:
   там низкий расход обычно значит, что записано не всё */
/* реальный расход = средние калории за 3 недели − изменение веса × 7700 ккал/кг */
function fadCalc(end){end=end||fxD(today(),-1);const D0=fxD(end,-20);const full=[];for(let i=0;i<21;i++){const d=fxD(D0,i),k=foodSum(d).kcal;if(k>=800)full.push(k)}
 const W=(S.meas||[]).filter(m=>m&&m.weight>0&&m.date>=fxD(D0,-3)&&m.date<=fxD(end,1)).map(m=>({x:fxDiff(D0,m.date),y:+m.weight})).sort((a,b)=>a.x-b.x);
 const r={n:full.length,w:W.length,end,full:full.length>=18};if(full.length<10){r.why='food';return r}/* вес за день гуляет на полкило: по трём точкам за 10 дней расход ошибался на 400 ккал и больше */if(W.length<4||W[W.length-1].x-W[0].x<14){r.why='weight';return r}
 const n=W.length,mx=W.reduce((a,q)=>a+q.x,0)/n,my=W.reduce((a,q)=>a+q.y,0)/n;let sxy=0,sxx=0;W.forEach(q=>{sxy+=(q.x-mx)*(q.y-my);sxx+=(q.x-mx)*(q.x-mx)});const sl=sxx?sxy/sxx:0;
 const avg=full.reduce((a,q)=>a+q,0)/full.length,tdee=Math.round(avg-sl*7700),bmr=Math.round(foodBmr());Object.assign(r,{avg:Math.round(avg),wk:Math.round(sl*7*100)/100,tdee,bmr});
 if(!(tdee>bmr*(r.full?1.05:1.2)&&tdee<bmr*(r.full?2.6:2.2))){r.why='odd';return r}
 const g=S.profile.goal;let K=g==='lose'?Math.max(bmr,tdee-500):g==='muscle'?tdee+250:tdee;r.raw=Math.round(K/50)*50;return r}
/* раз в неделю: новая норма, шаг не больше 150 ккал от прежней */
function fadTick(force){const m=fadMode();if(m==='off')return null;const f=foodState(),G=S.profile.goal;let A=f.adapt||null;if(A&&!A.goal)A.goal=G;/* сменили цель: прежняя норма ни при чём */if(A&&A.goal!==G)A=null;
 const live=fadLive(A),gone=A&&A.kcal>0&&!live?A.kcal:0;if(!force&&!gone&&A&&A.d&&fxDiff(A.d,today())<7)return A;
 /* 6.29: срок вышел, но записи есть: шагаем от принятой нормы, а не прыгаем к формуле. Расчёт при этом странный (back) — идём к формуле тем же шагом до 150 ккал */
 const r=fadCalc(),back=!!gone&&r.why==='odd',to=r.raw||(back?fadBase():0),prev=live||gone&&to?A.kcal:null,base=prev||fadBase();
 const N=Object.assign({},A||{},{d:today(),ts:Date.now(),calc:r,goal:G});/* срок вышел, свежего расчёта нет: норма снова по формуле, и об этом говорим (off) */if(gone&&!to){delete N.kcal;delete N.kd;N.off=gone;N.seen=0}if(to){delete N.off;if(back)N.back=1;else delete N.back}
 if(to){const K=Math.round(Math.min(base+150,Math.max(base-150,to))/50)*50;if(m==='auto'){if(K!==prev){N.from=prev||base;N.seen=0}N.kcal=K;N.kd=today();delete N.sug}else{if(K!==(prev||base)){if(N.sug!==K)N.seen=0;N.sug=K}else delete N.sug;/* расчёт удался: принятая норма действует дальше */if(prev){N.kcal=prev;N.kd=today()}}}
 f.adapt=N;save();return N}
let FAD_RAW=false;/* расчёт по формуле без поправки по весу */
function fadBase(){FAD_RAW=true;try{return foodAuto().kcal}finally{FAD_RAW=false}}
{const fa0=foodAuto;foodAuto=function(){const a=fa0.apply(this,arguments);if(FAD_RAW)return a;try{const A=(S.food||{}).adapt,m=fadMode();if(m!=='off'&&fadLive(A)&&A.kcal!==a.kcal){const K=A.kcal,F=Math.round(K*.3/9/5)*5;a.kf=a.kcal;a.kcal=K;a.f=F;a.c=Math.max(50,Math.round((K-a.p*4-F*9)/4/5)*5);a.ad=A}}catch(e){}return a}}
function fadText(){const f=foodState(),A=f.adapt,m=fadMode(),r=(A&&A.calc)||fadCalc();
 {const b=fastBan();if(b)return'Норма по весу '+b.replace('недоступно','недоступна')+': калории считаются по формуле.'}if(m==='off')return'Выключено: норма считается только по формуле.';const off=A&&A.off?`Норма ${fxN(A.off)} ккал больше не действует: больше месяца не хватало записей еды и взвешиваний. Сейчас норма по формуле. `:'';
 if(!r.avg){return off+`Пока мало данных. Нужны 10 дней с полными записями еды за 3 недели (сейчас ${r.n}) и 4 взвешивания с разницей от 14 дней (сейчас ${r.w}). До этого норма по формуле.`}
 if(r.why==='odd')return off+`Расчёт вышел странным (${fxN(r.tdee)} ккал расхода): ${r.tdee<r.bmr*1.5?'похоже, записаны не все приёмы':'проверь записи еды и взвешивания'}. `+(!fadLive(A)?'Пока оставляю норму по формуле.':`Пока действует норма <b>${fxN(A.kcal)} ккал</b>`+(!A.back?'.':m==='auto'?(A.from&&A.from!==A.kcal?` (было ${fxN(A.from)})`:'')+': без точных записей она понемногу идёт к расчёту по профилю.':A.sug?`. Предлагаю <b>${fxN(A.sug)} ккал</b>, это ближе к расчёту по профилю.`:'.'));
 const wk=r.wk,nx=A&&A.d?dshort(fxD(A.d,7)):'';
 return`За 3 недели ты съедал в среднем ${fxN(r.avg)} ккал, вес ${wk<0?'снижался':wk>0?'рос':'стоял'}${wk?' на '+num(Math.abs(wk))+' кг в неделю':''}. Значит, твой расход около <b>${fxN(r.tdee)} ккал</b>.`+(A&&A.kcal&&m==='auto'?` Норма: <b>${fxN(A.kcal)} ккал</b>${A.from&&A.from!==A.kcal?` (было ${fxN(A.from)})`:''}.`:'')+(m==='ask'&&A&&A.sug?` Предлагаю норму <b>${fxN(A.sug)} ккал</b>.`:'')+(nx?` Следующий пересчёт ${nx}.`:'')}
{const gs0=foodGoalsSheet;foodGoalsSheet=function(){try{fadTick()}catch(e){}gs0.apply(this,arguments);try{const el=$('sheetIn'),m=fadMode(),A=foodState().adapt;const at=el.querySelector('.mut.sm');if(!at)return;
 at.insertAdjacentHTML('afterend',`<div class="card" id="fadCard" style="margin-top:10px;--c:#35c26b;background:${mixA('#35c26b',8)}"><div class="row"><span class="tpi" style="background:#35c26b;width:34px;height:34px;border-radius:17px">⚖️</span><b class="sp" style="margin-left:8px">Норма по весу</b></div>
  <div class="sm" style="margin-top:8px" id="fadTx">${fadText()}</div>${m==='ask'&&A&&A.sug?`<button class="btn s" id="fadOk" style="margin-top:10px;width:100%">Принять ${fxN(A.sug)} ккал</button>`:''}
  ${fastBan()?'':`<div class="seg" id="fadMode" style="margin-top:10px">${[['auto','Сама'],['ask','Предлагать'],['off','Выкл']].map(q=>`<button data-fam="${q[0]}" class="${m===q[0]?'on':''}">${q[1]}</button>`).join('')}</div>
  <div class="mut xs" style="margin-top:6px">Работает, когда калории не вписаны вручную. Шаг не больше 150 ккал в неделю.</div>`}</div>`);
 if(el.querySelector('#fadMode'))el.querySelector('#fadMode').onclick=e=>{const b=e.target.closest('[data-fam]');if(!b)return;S.settings.foodAdapt=b.dataset.fam;const f=foodState();if(f.adapt)delete f.adapt.d;save();try{fadTick(true)}catch(z){}closeSheet();renderFood();foodGoalsSheet()};
 const ok=el.querySelector('#fadOk');if(ok)ok.onclick=()=>{const f=foodState(),A=f.adapt;A.from=A.kcal||fadBase();A.kcal=A.sug;A.kd=today();A.seen=1;delete A.sug;save();closeSheet();renderFood();toast('Норма: '+fxN(A.kcal)+' ккал')}}catch(e){}}}

/* ---------- 2. «Что съесть»: умный подбор (5.84, Rufat 23.12: «думал, должны быть умные рекомендации») ----------
   Раньше: всё, что влезает в остаток калорий, выше то, где больше белка. Своё пиво влезало и попадало в советы.
   Теперь подбор идёт под ближайший приём (по времени и по тому, что уже съедено): своя доля остатка калорий,
   чего не хватает за день (белок, клетчатка), что уже выбрано (жиры, углеводы, сахар, соль), цель «похудеть»
   (сытное с малой калорийностью выше), что обычно ешь в этот приём и что уже ел сегодня и вчера.
   Алкоголь, сладкое, газировка и энергетики не советуются никогда, фастфуд не советуется при похудении.
   На плитке одна короткая причина. Клетчатка, сахар и соль: пустое значение = неизвестно, а не ноль. */
/* только целые слова: «фасоль», «виноград», «с маслом» и «в соусе» это еда, а не приправа */
const FX_SKIP=/(?<![а-яё])(сух(ой|ая|ое|ие)|сыр(ой|ая|ое|ые)|мука|сахар|соль|масло|уксус|соус|майонез|кетчуп|специи|дрожжи|крахмал|желатин|м[её]д|варенье|вода|водка|пиво|вино|коньяк)(?![а-яё])/i;
const FX_BAD=['alc','energy','soda','sweet'],FX_ORD=['b','s','l','af','d'],FX_SH={b:.25,s:.06,l:.33,af:.1,d:.26};
const FX_SN={b:'На завтрак',s:'На перекус',l:'На обед',af:'На полдник',d:'На ужин'},FX_SL={b:'на завтрак',s:'на перекус',l:'на обед',af:'на полдник',d:'на ужин'};
const FX_MORN=/каш|овсян|мюсли|гранол|яйц|яичниц|омлет|творог|сырник|йогурт|запеканк|блин|бутерброд|тост/i;
let FX_OFF=0;
const fxHM=()=>window.T_HM||hhmm(new Date());
/* что известно о дне: остатки, ближайший приём и его доля калорий, нехватка и перебор, история за 30 дней */
function fxCtx(){const g=foodGoals(),s=foodSum(FD),K=g.kcal-s.kcal,f=foodState(),its=((f.days[FD]||{}).items)||[];
 const P=Math.max(0,g.p-s.p),Fl=Math.max(0,g.f-s.f),Cl=Math.max(0,g.c-s.c),hm=fxHM(),late=remMin(hm)>=1260;let sl=foodMlAuto(hm);
 /* этот приём уже записан: советуем на следующий */
 const got=m=>its.reduce((a,i)=>a+(foodMl(i)===m?(+i.kcal||0):0),0);while(sl!=='d'&&got(sl)>=FX_SH[sl]*g.kcal*.6)sl=FX_ORD[FX_ORD.indexOf(sl)+1];
 const rest=FX_ORD.slice(FX_ORD.indexOf(sl)).reduce((a,m)=>a+FX_SH[m],0);let T=Math.min(K,g.kcal*.45,Math.max(150,K*FX_SH[sl]/rest));if(late)T=Math.min(T,Math.max(150,g.kcal*.15));/* в заголовке это «до N ккал»: круглое число и есть предел для блюд */T=Math.round(T/10)*10;
 let fbNeed=0,sgOver=false,slOver=false;try{const ng=nutGoals(g.kcal);let fb=0,sg=0,sa=0,un=0;its.forEach(i=>{const v=nutOf(i);if(v.un)un++;fb+=v.fb||0;sg+=v.sg||0;sa+=v.sl||0});
  if(un<=its.length/2)fbNeed=Math.max(0,ng.fb-fb);sgOver=sg>ng.sg;slOver=sa>ng.sl}catch(e){}
 const hist=new Map(),d0=dAgo(30),yd=dAgo(1);foodDayKeys().forEach(d=>{if(d<d0||d>=FD)return;(f.days[d].items||[]).forEach(i=>{const k=fnorm(i.n),h=hist.get(k)||{n:0,sl:0,y:0};h.n++;if(foodMl(i)===sl)h.sl++;if(d===yd)h.y=1;hist.set(k,h)})});
 return{g,K,P,Fl,Cl,T,sl,late,fbNeed,sgOver,slOver,hist,eaten:new Set(its.map(i=>fnorm(i.n))),lose:S.profile.goal==='lose',lag:P>10&&P/g.p>K/g.kcal+.1}}
function fxPick(){const X=fxCtx(),{g,K,P,Fl,Cl,T,sl}=X;if(K<150)return{K,L:[],X};
 const f=foodState(),pref=new Map();refState().forEach(x=>pref.set(fnorm(x.n),1));f.fav.forEach(x=>pref.set(fnorm(x.n),2));f.star.forEach(x=>pref.set(fnorm(x.n),3));
 const Pcap=Math.min(50,Math.max(20,P*T/K)),out=[];
 refAll().forEach(R=>{const key=fnorm(R.n),pr=pref.get(key)||0;if(pr<3&&FX_SKIP.test(R.n.replace(/без сахара/i,'')))return;
  let hb=[];try{hb=hbOf(R)}catch(e){}if(hb.some(q=>FX_BAD.includes(q))||(X.lose&&hb.includes('fast')))return;
  /* напитки только белковые (кефир, коктейль): остальное не еда */
  if(R.kind==='n'&&!(R.k>0&&(R.p||0)*4/R.k>=.24))return;
  let u,a,m,V;if(R.auto){if(!(R.k>=60&&Math.round(R.k)<=T))return;u='por';a=1;m=1;V={kcal:R.k,p:R.p||0,f:R.f||0,c:R.c||0,g:0}}
  else{const g0=R.g||100,k0=R.k*g0/100;if(!(k0>=40))return;let gg=g0;if(Math.round(k0)>T){gg=Math.max(10,Math.floor(g0*T/k0/10)*10);if(gg<g0*.5)return}u=R.kind==='n'?'ml':'g';a=gg;m=gg/100;V={kcal:R.k*m,p:(R.p||0)*m,f:(R.f||0)*m,c:(R.c||0)*m,g:gg}}
  let nv=null;try{nv=nutRef(R.n)}catch(e){}['fb','sg','sl'].forEach(q=>V[q]=nv&&nv[q]!=null?nv[q]*m:null);
  const why=[];let sc=V.kcal<=T?.4+.6*V.kcal/T:Math.max(0,1-(V.kcal-T)/T*2);
  if(P>10){const q=Math.min(V.p,Pcap)/Pcap;sc+=q*2;if(V.p>=12)why.push([q*2+(X.lag?.5:0),'Белок +'+Math.round(V.p)+' г'])}
  if(X.lose||X.lag)sc+=(V.kcal?V.p*4/V.kcal:0)*1.5;
  if(X.fbNeed>3&&V.fb!=null){const q=Math.min(V.fb,8)/8;sc+=q*.9;if(V.fb>=3)why.push([q*1.6,'Клетчатка +'+num(V.fb<10?Math.round(V.fb*10)/10:Math.round(V.fb))+' г'])}
  if(V.f>Fl+3)sc-=Math.min(1.5,(V.f-Fl)/Math.max(Fl,15));if(V.c>Cl+8)sc-=Math.min(1,(V.c-Cl)/Math.max(Cl,30))*.7;
  if(X.sgOver&&V.sg>5)sc-=.5;if(X.slOver&&V.sl>1)sc-=.4;
  if(X.lose&&!R.auto){if(R.k>300)sc-=.5;else if(R.k<=130&&R.kind!=='n'){sc+=.3;why.push([.7,'Сытно, мало калорий'])}}
  const h=X.hist.get(key);if(h){const q=Math.min(h.sl,4)/4;sc+=q*.7+Math.min(h.n,6)/6*.3;if(h.sl>=2)why.push([.6+q*.5,'Часто '+FX_SL[sl]]);if(h.y)sc-=.3}
  if(sl==='b'&&FX_MORN.test(R.n))sc+=.4;sc+=pr*.3;if(pr===3)why.push([.5,'Из избранного']);
  if(X.late&&V.kcal<=250)why.push([.9,'Лёгкое на вечер']);if(X.eaten.has(key))sc-=1.2;
  /* общая база без истории: запасной вариант, своё и привычное выше */
  const base=!pr&&!h;if(base)sc-=.5;
  why.sort((x,y)=>y[0]-x[0]);out.push({R,u,a,V,sc,base,why:why.length?why[0][1]:'Влезает в остаток'})});
 out.sort((a,b)=>b.sc-a.sc);
 /* страница из 4: не две позиции с одним первым словом (три йогурта подряд) и не больше одной из общей базы, пока есть свои */
 const pool=out.slice(),top=[];while(pool.length&&top.length<24){const pg=[],ws=new Set();let nb=0;const own=pool.some(q=>!q.base);
  for(let i=0;i<pool.length&&pg.length<4;){const q=pool[i],w=fnorm(q.R.n).split(' ')[0];if(ws.has(w)||(q.base&&own&&nb>=1&&pool.slice(i).some(z=>!z.base))){i++;continue}ws.add(w);if(q.base)nb++;pg.push(pool.splice(i,1)[0])}
  if(!pg.length)pg.push(pool.shift());top.push(...pg)}
 const L=[];for(let i=0;i<top.length&&L.length<4;i++){const q=top[(i+FX_OFF*4)%top.length];if(!L.includes(q))L.push(q)}return{K,P,L,X}}
function fxPickHtml(){if(FD!==today())return'';const r=fxPick();if(!r.L.length)return'';const X=r.X,need=[],over=[];
 if(X.P>10)need.push('белка '+fxN(X.P)+' г');if(X.fbNeed>3&&typeof nutOn==='function'&&nutOn())need.push('клетчатки '+fxN(X.fbNeed)+' г');
 if(X.Fl<=0)over.push('жиры');if(X.Cl<=0)over.push('углеводы');if(X.sgOver&&typeof nutOn==='function'&&nutOn())over.push('сахар');
 return`<div class="card" data-blk="pick" data-bn="Что съесть" id="fxPick" style="--c:#35c26b"><div class="row"><h3 class="sp" style="margin:0">Что съесть</h3><button class="ib" id="fxMore" aria-label="Другие" style="font-size:18px">↻</button></div><div class="mut xs" id="fxWhy" style="margin:2px 0 8px">${X.late?'Поздний вечер':FX_SN[X.sl]}: до ${fxN(X.T)} ккал.${need.length?' Не хватает '+need.join(' и ')+'.':''}${over.length?' Уже выбраны: '+over.join(', ')+'.':''}</div>
 <div class="tlg">${r.L.map((q,i)=>`<button class="tl" data-fxp="${i}" style="--c:${(FR_KIND[q.R.kind]||FR_KIND.d)[2]};text-align:left">${recPic(q.R,36)}<b style="display:block;font-size:14px;margin-top:6px;line-height:1.2">${esc(q.R.n)}</b><span class="mut xs">${q.u==='por'?'1 порция':fxW(q.a,q.u==='ml')} · ${fxN(q.V.kcal)} ккал</span><span class="mut xs" style="display:block">Б ${Math.round(q.V.p)} · Ж ${Math.round(q.V.f)} · У ${Math.round(q.V.c)}</span><span class="fxw">${q.why}</span></button>`).join('')}</div></div>`}

/* ---------- 3. Рецепты: блюдо из продуктов справочника ---------- */
/* r.rc=[{n,g,k,p,f,c}] (снимок значений на 100 г), r.out вес готового, r.por порций; КБЖУ блюда считается на 100 г готового */
/* dr: черновик {n,L,out,por}. С ним рецепт открывается заново, когда из него ушли создать недостающий продукт */
const RB_LV='Выйти без сохранения? Состав рецепта пропадёт.';
function fxRecipe(name0,next,dr){const ex=name0?refGet(name0):null;let L=dr?dr.L:ex&&ex.rc?ex.rc.map(q=>Object.assign({},q)):[];let out=dr?dr.out:ex&&ex.out||'',por=dr?dr.por:ex&&ex.por||1,q0='';
 const val=q=>{const r=refGet(q.n);return r&&!r.auto?{k:r.k,p:r.p,f:r.f||0,c:r.c||0}:q};
 const tot=()=>L.reduce((a,q)=>{const v=val(q),m=(+q.g||0)/100;return{g:a.g+(+q.g||0),k:a.k+v.k*m,p:a.p+v.p*m,f:a.f+(v.f||0)*m,c:a.c+(v.c||0)*m}},{g:0,k:0,p:0,f:0,c:0});
 sheet(`<h2>🧩 Рецепт</h2><label class="f">Название блюда</label><input id="rbN" value="${esc(dr?dr.n:name0||FR.q||'')}" placeholder="Например: плов домашний" ${ex&&ex.my&&ex.edited||ex&&!ex.my?'readonly':''}>
 <label class="f">Продукты</label><div id="rbL"></div><input id="rbQ" placeholder="＋ Добавить продукт: поиск по справочнику" autocomplete="off" style="margin-top:8px"><div id="rbR" class="row wrapf" style="gap:6px;margin-top:6px"></div>
 <div class="grid2"><div><label class="f">Вес готового, г</label><input id="rbOut" data-ngr="0,30000" type="number" inputmode="decimal" value="${out}" placeholder="сумма продуктов"></div><div><label class="f">Порций</label><input id="rbPor" data-ngr="1,100" type="number" inputmode="decimal" value="${por}"></div></div>
 <div class="mut xs" style="margin-top:6px">Взвесь кастрюлю с готовым блюдом и без него: так калории на 100 г будут точными (вода выкипает, крупа набухает).</div>
 <div class="tlg" id="rbSum" style="grid-template-columns:repeat(4,1fr);margin-top:10px"></div><div class="mut xs" id="rbPer" style="text-align:center;margin-top:6px"></div>
 <button class="btn" id="rbOk" style="margin-top:14px">Сохранить в справочник</button><button class="btn sec" id="rbNo" style="margin-top:10px">Отмена</button>`,el=>{
  /* состав набирают по продукту, терять его от случайного касания фона нельзя: после первой правки окно спрашивает */
  const touch=()=>{el.leave=L.length||ex?RB_LV:''};if(dr)touch();
  const put=r=>{L.push({n:r.n,g:r.kind==='n'?200:(r.g||100),k:r.k,p:r.p,f:r.f||0,c:r.c||0})};
  /* продукта нет в справочнике (или у него нет веса порции): завести его и вернуться в этот же рецепт */
  const mk=(q,has)=>{const d={n:el.querySelector('#rbN').value,L,out:el.querySelector('#rbOut').value,por:el.querySelector('#rbPor').value||1},nx=n=>{const r=refGet(n);if(r&&!r.auto)put(r);else toast('Без веса порции в рецепт не добавить');fxRecipe(name0,next,d)},was=FR.q;nx.back=()=>fxRecipe(name0,next,d);
   FR.q=q;refEdit(has?q:null,nx);FR.q=was;if(L.length)$('sheetIn').leave=RB_LV};
  const drawL=()=>{el.querySelector('#rbL').innerHTML=L.length?L.map((q,i)=>`<div class="row" style="gap:8px;margin:6px 0"><span class="sp"><b>${esc(q.n)}</b><span class="mut xs" style="display:block">${num(val(q).k)} ккал на 100 г</span></span><input class="rbG" data-ngr="0,20000" data-i="${i}" type="number" inputmode="decimal" value="${q.g}" style="width:80px;margin:0;text-align:center"><span class="mut sm">г</span><button class="ib" data-rbx="${i}" aria-label="Убрать">✕</button></div>`).join(''):'<div class="mut sm">Пока пусто. Найди продукт ниже.</div>';drawS()};
  const drawS=()=>{const T=tot(),O=parseFloat(el.querySelector('#rbOut').value)||T.g,N=Math.max(1,parseFloat(el.querySelector('#rbPor').value)||1),m=O>0?100/O:0;
   el.querySelector('#rbSum').innerHTML=[['#f5683c',Math.round(T.k*m),'ккал'],['#ec6ead',recR1(T.p*m),'белки'],['#f5a623',recR1(T.f*m),'жиры'],['#58b947',recR1(T.c*m),'углев.']].map(q=>`<div class="tl" style="--c:${q[0]};padding:8px;text-align:center"><b style="font-size:17px">${num(q[1])}</b><span class="mut xs" style="display:block">${q[2]}</span></div>`).join('');
   el.querySelector('#rbPer').textContent=T.g?`на 100 г готового · всего ${fxN(T.k)} ккал, ${fxW(O)} · порция ${fxW(O/N)} = ${fxN(T.k/N)} ккал`:''};
  const drawR=()=>{const tk=fnorm(q0).split(/\s+/).filter(Boolean),self=fnorm(el.querySelector('#rbN').value),own=tk.length?refGet(q0.trim()):null;const R=tk.length?refAll().filter(x=>!x.auto&&fnorm(x.n)!==self&&tk.every(t=>(fnorm(x.n)+' '+fnorm(x.al||'')).includes(t))).sort((a,b)=>(b.my?1:0)-(a.my?1:0)||a.n.length-b.n.length).slice(0,8):[];
   el.querySelector('#rbR').innerHTML=R.map(x=>`<button class="chip" data-rba="${esc(x.n)}">${esc(x.n)}</button>`).join('')+(own&&own.auto?`<button class="chip" data-rbw="${esc(own.n)}">✎ ${esc(own.n)}: вписать вес порции</button>`:fnorm(q0).length>1&&!own?`<button class="chip" id="rbNew">＋ Создать «${esc(q0.trim())}»</button>`:'')};
  drawL();el.querySelector('#rbQ').oninput=e=>{q0=e.target.value;drawR()};el.querySelector('#rbOut').oninput=el.querySelector('#rbPor').oninput=()=>{touch();drawS()};
  el.querySelector('#rbR').onclick=e=>{const w=e.target.closest('[data-rbw]');if(w){mk(w.dataset.rbw,true);return}if(e.target.closest('#rbNew')){mk(q0.trim().slice(0,60));return}const b=e.target.closest('[data-rba]');if(!b)return;const r=refGet(b.dataset.rba);if(!r)return;put(r);touch();q0='';el.querySelector('#rbQ').value='';drawR();drawL()};
  el.querySelector('#rbL').oninput=e=>{const i=e.target.dataset.i;if(i!=null){L[+i].g=parseFloat(String(e.target.value).replace(',','.'))||0;touch();drawS()}};
  el.querySelector('#rbL').onclick=e=>{const b=e.target.closest('[data-rbx]');if(b){L.splice(+b.dataset.rbx,1);touch();drawL()}};
  {const no=el.querySelector('#rbNo');if(next&&next.back)no.dataset.sback='';const go=()=>{if(next&&next.back){next.back();return}closeSheet();if(ex)refCard(ex.n)};no.onclick=()=>{if(el.leave)ask(el.leave,'Выйти','Продолжить',true).then(y=>{if(y)go()});else go()}}
  el.querySelector('#rbOk').onclick=()=>{const n=el.querySelector('#rbN').value.trim().slice(0,60);if(n.length<2){toast('Впиши название блюда');return}const LL=L.filter(q=>q.g>0);if(!LL.length){toast('Добавь хотя бы один продукт');return}
   const T=tot(),O=Math.round(parseFloat(el.querySelector('#rbOut').value)||T.g),N=Math.max(1,Math.round(parseFloat(el.querySelector('#rbPor').value)||1)),m=100/O;
   const S0=refState();if(!ex&&S0.some(q=>fnorm(q.n)===fnorm(n))&&!refGet(n).rc){toast('Такая позиция уже есть в справочнике');return}
   let r=S0.find(q=>fnorm(q.n)===fnorm(ex?ex.n:n));if(!r){r={id:uid(),n:ex?ex.n:n};if(ex&&ex.al)r.al=ex.al;S0.unshift(r)}if(ex&&ex.my&&!ex.edited)r.n=n;
   Object.assign(r,{k:recR1(T.k*m),p:recR1(T.p*m),f:recR1(T.f*m),c:recR1(T.c*m),g:Math.round(O/N),kind:'d',rc:LL.map(q=>{const v=val(q);return{n:q.n,g:Math.round(q.g),k:v.k,p:v.p,f:v.f||0,c:v.c||0}}),out:O,por:N,ts:Date.now()});delete r.auto;
   save();closeSheet();if($('fref').classList.contains('on'))renderRef();toast('Рецепт сохранён: '+r.n);if(next)next(r.n);else refCard(r.n)}})}
/* кнопка в окне позиции справочника и в шапке справочника; состав в карточке */
{const re1=refEdit;refEdit=function(name,next){re1.apply(this,arguments);try{const el=$('sheetIn'),K=el.querySelector('#reKind');if(!K||el.querySelector('#reRc'))return;const x=name?refGet(name):null;
 K.insertAdjacentHTML('afterend',`<button class="btn sec s" id="reRc" style="margin-top:10px;width:100%">🧩 ${x&&x.rc?'Изменить рецепт':'Собрать из продуктов (рецепт)'}</button>`);
 el.querySelector('#reRc').onclick=()=>{const nm=el.querySelector('#reN').value.trim();if(!x)FR.q=nm;fxRecipe(x?x.n:null,next)}}catch(e){}}}
{const rc1=refCard;refCard=function(name){rc1.apply(this,arguments);try{const el=$('sheetIn'),x=refGet(name);if(!x||!el.querySelector('#rcAdd'))return;const at=el.querySelector('#rcAdd');
 if(x.rc&&x.rc.length)at.insertAdjacentHTML('beforebegin',`<div class="card" id="rcRc" style="margin-top:10px"><div class="row"><h3 class="sp" style="margin:0">🧩 Состав</h3><button class="lnk" id="rcRcE">Изменить</button></div>${x.rc.map(q=>`<div class="row" style="margin:6px 0"><span class="sp">${esc(q.n)}</span><b>${q.g} ${foodUnit(q.n)}</b></div>`).join('')}<div class="mut xs">Готовое ${x.out||'?'} г · ${x.por||1} ${plur(x.por||1,'порция','порции','порций')}</div></div>`);
 if(x.bc)at.insertAdjacentHTML('beforebegin',`<div class="mut xs" style="margin-top:8px;text-align:center">${BC_I} ${esc(x.bc)}${x.src==='off'?' · данные: Open Food Facts (ODbL)':''}</div>`);
 at.insertAdjacentHTML('afterend',`<button class="btn sec" id="rcShop" style="margin-top:10px">🛒 В покупки</button>`);
 el.querySelector('#rcShop').onclick=()=>{fxShopAdd(x.n,x.rc?'':'',0,x.kind==='n');toast('В покупках: '+x.n)};
 const e2=el.querySelector('#rcRcE');if(e2)e2.onclick=()=>fxRecipe(x.n,el._bk)}catch(e){}}}

/* ---------- 4. Покупки ---------- */
/* S.food.shop=[{id,n,g,q,dr,done,ts,del}] — удалённые помечаются del и чистятся через 30 дней (нужно для слияния между телефонами) */
function fxShopL(){const f=foodState();if(!Array.isArray(f.shop))f.shop=[];const lim=Date.now()-30*864e5;if(f.shop.some(x=>x.del&&x.del<lim))f.shop=f.shop.filter(x=>!(x.del&&x.del<lim));return f.shop}
const fxShopLive=()=>fxShopL().filter(x=>!x.del);
function fxShopAdd(n,q,g,dr,auto){n=String(n||'').trim().slice(0,60);if(n.length<2)return null;const L=fxShopL();let x=L.find(z=>!z.del&&!z.done&&fnorm(z.n)===fnorm(n));
 if(!x){x={id:uid(),n};L.unshift(x)}if(q)x.q=String(q).slice(0,20);if(g>0)x.g=Math.round(g);if(dr)x.dr=1;if(auto)x.auto=1;x.ts=Date.now();save();return x}
/* набрать по прошлой неделе: что ел 7 дней, блюда-рецепты раскладываются на продукты */
function fxShopWeek(){const f=foodState(),M=new Map();const add=(n,g,dr,por)=>{const k=fnorm(n);if(!k||/^вода\b/.test(k))return;const o=M.get(k)||{n,g:0,por:0,dr};o.g+=g||0;o.por+=por||0;M.set(k,o)};
 for(let i=1;i<=7;i++){const x=f.days[fxD(today(),-i)];((x&&x.items)||[]).forEach(it=>{const R=refGet(it.n);if(R&&R.rc&&R.rc.length&&it.g>0){const O=R.out||R.rc.reduce((a,q)=>a+q.g,0),m=it.g/O;R.rc.forEach(q=>add(q.n,q.g*m,false))}else if(it.g>0)add(it.n,it.g,R?R.kind==='n':foodIsDrink(it.n));else add(it.n,0,false,it.q||1)})}
 let n=0;[...M.values()].sort((a,b)=>b.g-a.g).forEach(o=>{const g=o.g>=1000?Math.round(o.g/100)*100:Math.round(o.g/50)*50||(o.g>0?50:0);if(fxShopAdd(o.n,o.por&&!g?Math.round(o.por)+' порц.':'',g,o.dr,1))n++});return n}
function fxShopTxt(){return'Покупки:\n'+fxShopLive().filter(x=>!x.done).map(x=>'— '+x.n+(x.g?' '+fxW(x.g,x.dr):x.q?' '+x.q:'')).join('\n')}
function fxShop(){sheet(`<h2>🛒 Покупки</h2><div class="row" style="gap:8px"><input id="shQ" placeholder="Что купить" autocomplete="off" style="flex:1;margin:0"><input id="shA" placeholder="Кол-во" style="width:96px;margin:0"><button class="btn s" id="shAdd" style="width:52px">＋</button></div><div id="shSug" class="row wrapf" style="gap:6px;margin-top:6px"></div>
 <div id="shL" style="margin-top:8px"></div><div class="grid2" style="margin-top:12px"><button class="btn sec s" id="shWeek">↻ По прошлой неделе</button><button class="btn sec s" id="shShare">📤 Поделиться</button></div><button class="lnk" id="shClr" style="display:block;margin:12px auto 0"></button><button class="btn sec" data-close style="margin-top:12px">Закрыть</button>`,el=>{
  const draw=()=>{const L=fxShopLive().sort((a,b)=>(a.done?1:0)-(b.done?1:0)||(b.ts||0)-(a.ts||0));const dn=L.filter(x=>x.done).length;
   el.querySelector('#shL').innerHTML=L.length?`<div class="card" style="padding:6px 12px">${L.map(x=>`<div class="row" style="gap:10px;padding:8px 0;border-bottom:1px solid var(--line,rgba(128,128,128,.15))"><button class="row sp" data-shd="${x.id}" style="gap:10px;background:none;border:0;color:inherit;font:inherit;text-align:left;padding:0;cursor:pointer"><span style="font-size:20px;color:${x.done?'#35c26b':'var(--mut)'}">${x.done?'✓':'○'}</span><span class="sp" style="${x.done?'text-decoration:line-through;opacity:.55':''}"><b>${esc(x.n)}</b>${x.g||x.q?`<span class="mut sm"> · ${x.g?fxW(x.g,x.dr):esc(x.q)}</span>`:''}</span></button><button class="ib" data-shx="${x.id}" aria-label="Убрать">✕</button></div>`).join('')}</div>`:'<div class="emp"><span>🛒</span><b>Список пуст</b><div class="mut sm">Впиши продукт или набери по тому, что ел на прошлой неделе.</div></div>';
   const c=el.querySelector('#shClr');c.textContent=dn?'Убрать купленное ('+dn+')':'';c.style.display=dn?'block':'none'};draw();
  const Q=el.querySelector('#shQ'),A=el.querySelector('#shA');const add=n=>{const t=String(A.value||'').trim(),g=/^\d+([.,]\d+)?\s*(г|гр)?$/i.test(t)?parseFloat(t.replace(',','.')):/^\d+([.,]\d+)?\s*кг$/i.test(t)?parseFloat(t.replace(',','.'))*1000:0;if(!fxShopAdd(n||Q.value,g?'':t,g,foodIsDrink(n||Q.value))){toast('Впиши, что купить');return}Q.value='';A.value='';el.querySelector('#shSug').innerHTML='';draw()};
  el.querySelector('#shAdd').onclick=()=>add();Q.onkeydown=e=>{if(e.key==='Enter')add()};
  Q.oninput=()=>{const tk=fnorm(Q.value).split(/\s+/).filter(Boolean);el.querySelector('#shSug').innerHTML=tk.length?refAll().filter(x=>tk.every(t=>fnorm(x.n).includes(t))).sort((a,b)=>(b.my?1:0)-(a.my?1:0)||a.n.length-b.n.length).slice(0,6).map(x=>`<button class="chip" data-shs="${esc(x.n)}">${esc(x.n)}</button>`).join(''):''};
  el.querySelector('#shSug').onclick=e=>{const b=e.target.closest('[data-shs]');if(b)add(b.dataset.shs)};
  /* покупка удаляется отметкой del, поэтому «Вернуть» снимает её, а не достаёт запись из корзины */
  const back=(t,ids)=>toastAct(t,'Вернуть',()=>{const n=Date.now();fxShopL().forEach(x=>{if(ids.includes(x.id)&&x.del){delete x.del;x.ts=n}});save();draw();if(view==='eat')renderFood();toast('Возвращено')});
  el.querySelector('#shL').onclick=e=>{let b;const L=fxShopL();if((b=e.target.closest('[data-shd]'))){const x=L.find(q=>q.id===b.dataset.shd);if(x){x.done=x.done?0:1;x.ts=Date.now();save();draw()}}else if((b=e.target.closest('[data-shx]'))){const x=L.find(q=>q.id===b.dataset.shx);if(x){x.del=Date.now();x.ts=x.del;save();draw();back('Убрано: '+x.n,[x.id])}}};
  el.querySelector('#shWeek').onclick=()=>{const n=fxShopWeek();draw();toast(n?'Добавлено по прошлой неделе: '+n:'За прошлую неделю записей нет')};
  el.querySelector('#shClr').onclick=()=>{const t=Date.now();const D=fxShopL().filter(x=>x.done&&!x.del);if(!D.length)return;D.forEach(x=>{x.del=t;x.ts=t});save();draw();back('Убрано купленное: '+D.length,D.map(x=>x.id))};
  el.querySelector('#shShare').onclick=async()=>{const t=fxShopTxt();try{if(navigator.share){await navigator.share({text:t});return}}catch(e){if(e&&e.name==='AbortError')return}try{await navigator.clipboard.writeText(t);toast('Список скопирован')}catch(e){toast('Не получилось скопировать')}}})}

/* ---------- 5. Штрихкод: ML Kit (бесплатно, на телефоне) + Open Food Facts ---------- */
/* at — приём, время и черновик записи, из которой открыли сканер: доходят до записи параметром */
async function fxScan(mode,at){const BS=window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.BarcodeScanner;
 if(BS&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform()){try{const av=await BS.isGoogleBarcodeScannerModuleAvailable();if(!av.available){BS.installGoogleBarcodeScannerModule().catch(()=>{});toast('Сканер Google скачивается, попробуй через минуту. Пока можно ввести цифры');fxCodeSheet(mode,at);return}
  const r=await BS.scan({formats:['EAN_13','EAN_8','UPC_A','UPC_E','CODE_128']});const b=r&&r.barcodes&&r.barcodes[0];const c=b&&(b.rawValue||b.displayValue);if(c)return fxCode(c,mode,at);return}
  catch(e){if(/cancel/i.test(String(e&&e.message||e)))return;if(typeof dbg==='function')try{dbg('scan',String(e&&e.message||e))}catch(z){}toast('Сканер не запустился: введи цифры с упаковки')}}
 fxCodeSheet(mode,at)}
function fxCodeSheet(mode,at){sheet(`<h2>${BC_I} Штрихкод</h2><label class="f">Цифры под штрихкодом</label><input id="bcIn" data-ng-off="1" inputmode="numeric" placeholder="например 4600000000000" autocomplete="off"><button class="btn" id="bcOk" style="margin-top:12px">Найти</button><button class="btn sec" data-close style="margin-top:10px">Отмена</button><div class="mut xs" style="margin-top:10px">Продукты ищутся в открытой базе Open Food Facts. Найденное сохраняется в твой справочник.</div>`,el=>{const I=el.querySelector('#bcIn');setTimeout(()=>I.focus(),50);const go=()=>{const c=I.value.replace(/\D/g,'');if(c.length<6){toast('Впиши цифры кода');return}fxCode(c,mode,at)};el.querySelector('#bcOk').onclick=go;I.onkeydown=e=>{if(e.key==='Enter')go()}})}
/* перевод ответа Open Food Facts в позицию справочника */
function fxOff(p,code){if(!p)return null;const N=p.nutriments||{};let k=N['energy-kcal_100g'];if(k==null&&N.energy_100g!=null)k=N.energy_100g/4.184;
 const nm=String(p.product_name_ru||p.product_name||p.generic_name_ru||p.generic_name||'').trim(),br=String(p.brands||'').split(',')[0].trim();
 const n=(nm?(br&&!fnorm(nm).includes(fnorm(br))?nm+' ('+br+')':nm):br?br+' '+code:'Продукт '+code).slice(0,60);
 const dr=(p.categories_tags||[]).some(t=>/beverages|drinks|waters/.test(t))&&!(p.categories_tags||[]).some(t=>/dairies|yogurts/.test(t));
 const r1=v=>v==null||v===''?null:Math.round(+v*10)/10;const o={n,k:r1(k),p:r1(N.proteins_100g)||0,f:r1(N.fat_100g)||0,c:r1(N.carbohydrates_100g)||0,g:Math.round(+p.serving_quantity)||(dr?250:100),kind:dr?'n':'p',bc:code,src:'off'};/* клетчатка, сахар и соль, если есть в базе */[['fb','fiber_100g'],['sg','sugars_100g'],['sl','salt_100g']].forEach(q=>{const v=r1(N[q[1]]);if(v!=null&&v>=0&&v<=100)o[q[0]]=v});return o}
async function fxOffGet(code){const ac=new AbortController(),t=setTimeout(()=>ac.abort(),9000);try{const r=await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_ru,generic_name,generic_name_ru,brands,nutriments,serving_quantity,categories_tags`,{signal:ac.signal});if(r.status===404)return{none:1};if(!r.ok)throw new Error('http '+r.status);const j=await r.json();return j&&j.status===1&&j.product?{p:j.product}:{none:1}}finally{clearTimeout(t)}}
/* похожи ли числа из открытой базы на правду: её заполняют люди, бывают килоджоули вместо ккал и сдвинутая запятая. Запас большой: спирт, клетчатка и подсластители не сходятся с БЖУ */
function fxOdd(o){const E=o.p*4+o.f*9+o.c*4;return o.k>900||[o.p,o.f,o.c].some(v=>v<0||v>100)||o.p+o.f+o.c>105||(E>0&&(o.k>E*1.6+100||o.k<E*.5-40))}
async function fxCode(code,mode,at){code=String(code).replace(/\D/g,'');if(!code)return;closeSheet();
 const go=n=>{if(mode==='ref'){if($('fref').classList.contains('on'))renderRef();refCard(n)}else foodEdit(-1,{n},at)};
 const mine=refState().find(x=>x.bc===code);if(mine){go(mine.n);return}
 /* поиск идёт до 9 секунд: окно ожидания с отменой. Закрыли его или открыли другое, ответ уже не нужен */
 let gone=false,res=null,off=false;sheet(`<div class="emp" id="bcWait"><span>⏳</span><b>Ищу продукт…</b><div class="mut sm" style="margin-top:6px">Штрихкод ${code}, база Open Food Facts</div></div><button class="btn sec" id="bcNo" data-sback style="margin-top:8px">Отмена</button>`,el=>{el.querySelector('#bcNo').onclick=()=>{if(mode==='ref')closeSheet();else recPick(at)}});sheetOff(()=>{gone=true});
 try{res=await fxOffGet(code)}catch(e){off=true}if(gone)return;closeSheet();if(off)toast('Нет связи с базой продуктов: добавь позицию вручную');
 const o=res&&res.p?fxOff(res.p,code):null;
 const odd=!!o&&o.k!=null&&fxOdd(o);if(o&&o.k!=null&&o.k>=0&&!odd){const L=refState();let n=o.n;if(L.some(x=>fnorm(x.n)===fnorm(n)&&x.bc!==code))n=(n.slice(0,50)+' '+code.slice(-4)).slice(0,60);L.unshift(Object.assign({id:uid(),ts:Date.now()},o,{n}));save();toast('Найдено и добавлено в справочник');go(n);return}
 /* не нашли или нет калорий: своя позиция с этим кодом, значения с упаковки */
 if(res&&res.none)toast('В базе такого продукта нет: впиши значения с упаковки');else if(odd)toast('Числа в базе похожи на ошибку: сверь с упаковкой');else if(o)toast('В базе нет калорий: впиши значения с упаковки');
 FR.q=o?o.n:'';const nx=n=>{const r=refState().find(x=>fnorm(x.n)===fnorm(n));if(r){r.bc=code;save()}FR.q='';go(n)};if(mode!=='ref')nx.back=()=>{FR.q='';recPick(at)};refEdit(null,nx);
 if(odd){/* позицию не заводим молча: числа в форме, человек сверяет их с упаковкой */const el=$('sheetIn');[['#reK',o.k],['#reP',o.p],['#reF',o.f],['#reC',o.c],['#reG',o.g],['#reFb',o.fb],['#reSg',o.sg],['#reSl',o.sl]].forEach(q=>{const i=el.querySelector(q[0]);if(i&&q[1]!=null)i.value=q[1]});const k=el.querySelector('[data-rk="'+o.kind+'"]');if(k)k.click();
  el.querySelector('h2').insertAdjacentHTML('afterend','<div class="tip" id="reOdd" style="margin-top:8px">Калории и БЖУ в открытой базе не сходятся между собой. Сверь их с упаковкой и поправь.</div>')}
 setTimeout(()=>{try{const el=$('sheetIn'),h=el.querySelector('h2');if(h&&!el.querySelector('#reBc'))h.insertAdjacentHTML('afterend',`<div class="mut xs" id="reBc">${BC_I} Штрихкод ${code}: при следующем скане позиция найдётся сразу.</div>`)}catch(e){}},0)}

/* ---------- встраивание в экраны ---------- */
{const rp0=recPick;recPick=function(at){rp0.apply(this,arguments);try{const el=$('sheetIn'),q=el.querySelector('#rcpQ');if(!q||el.querySelector('#rcpBc'))return;const w=document.createElement('div');w.className='row';w.style.gap='8px';q.replaceWith(w);q.style.flex='1';q.style.margin='0';w.appendChild(q);
 w.insertAdjacentHTML('beforeend',`<button class="btn sec" id="rcpBc" style="width:auto;padding:0 16px;white-space:nowrap;align-self:stretch;margin:0">${BC_I} Код</button>`);el.querySelector('#rcpBc').onclick=()=>fxScan('rec',at)}catch(e){}}}
{const rr0=renderRef;renderRef=function(){rr0.apply(this,arguments);try{const a=$('frAdd');if(a&&!$('frRc')){a.insertAdjacentHTML('afterend',`<div class="grid2" style="margin-top:10px"><button class="btn sec s" id="frRc">🧩 Рецепт</button><button class="btn sec s" id="frBc">${BC_I} Штрихкод</button></div>`);$('frRc').onclick=()=>{FR.q='';fxRecipe(null)};$('frBc').onclick=()=>fxScan('ref')}}catch(e){}}}
{const tb0=foodTabsBar;foodTabsBar=function(){const h=tb0.apply(this,arguments);const n=typeof fxShopLive==='function'?fxShopLive().filter(x=>!x.done).length:0;return h.replace('<button class="pill acc" id="fdGoals">',`<button class="pill" id="fdShop" style="margin-right:6px">🛒${n?' '+n:''}</button><button class="pill acc" id="fdGoals">`)}}
{const rf2=renderFood;renderFood=function(){try{fadTick()}catch(e){}rf2.apply(this,arguments);try{const E=$('food');if(FT!=='today')return;
 const A=foodState().adapt,hero=E.querySelector('[data-blk=goal]');
 {const m=fadMode(),own=foodState().goals.kcal,tx=!A||A.seen||own||m==='off'||E.querySelector('#fadTip')?'':A.off&&!A.sug?`Норма ${fxN(A.off)} ккал по весу больше не действует, сейчас ${fxN(foodGoals().kcal)}. Почему ›`:m==='auto'&&A.kcal&&A.from&&A.from!==A.kcal?`${A.back?'Норма калорий сдвинута ближе к расчёту по профилю':'Норма калорий обновлена по динамике веса'}: ${fxN(A.kcal)} ккал (было ${fxN(A.from)}). Почему ›`:m==='ask'&&A.sug?`${A.back?'Для точной нормы не хватает записей:':'По динамике веса'} предлагаю норму ${fxN(A.sug)} ккал вместо ${fxN(foodGoals().kcal)}. Посмотреть ›`:'';if(hero&&tx)hero.insertAdjacentHTML('beforebegin',`<button class="tip up" id="fadTip" style="margin-bottom:10px;width:100%;text-align:left;cursor:pointer">⚖️ ${tx}</button>`)}
 const add=E.querySelector('[data-blk=add]');if(add&&!E.querySelector('#fxPick')){const h=fxPickHtml();if(h)add.insertAdjacentHTML('afterend',h)}
 if(typeof layApply==='function')layApply('eat')}catch(e){}}}
$('food').addEventListener('click',e=>{let b;if(e.target.closest('#fdShop'))fxShop();
 else if(e.target.closest('#fadTip')){const A=foodState().adapt;if(A){A.seen=1;save();renderFood()}foodGoalsSheet()}
 else if(e.target.closest('#fxMore')){FX_OFF++;const o=$('fxPick');if(o){const h=fxPickHtml();if(h)o.outerHTML=h}}
 else if((b=e.target.closest('[data-fxp]'))){const r=fxPick(),q=r.L[+b.dataset.fxp];if(!q)return;foodEdit(-1,{n:q.R.n},{keep:{n:q.R.n,u:q.u,a:q.a}})}});
/* слияние между телефонами: покупки по id (новее побеждает), норма по дате расчёта */
{const mg=merge;merge=function(server,local){const m=mg.apply(this,arguments);try{const sf=server.food||{},lf=local.food||{};
 if(sf.shop||lf.shop){const M=new Map();(sf.shop||[]).concat(lf.shop||[]).forEach(x=>{if(!x||!x.id)return;const o=M.get(x.id);if(!o||(x.ts||0)>=(o.ts||0))M.set(x.id,x)});m.food=m.food||{};m.food.shop=[...M.values()]}
 const a=sf.adapt,b=lf.adapt;if(a||b){m.food=m.food||{};m.food.adapt=!a?b:!b?a:((b.ts||0)>=(a.ts||0)?b:a)}}catch(e){}return m}}
