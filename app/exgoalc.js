/* ===== Цель по упражнению: расчёт. Только чистые функции, без S, экрана и часов: тот же файл собирается в сервер (server/gen-data.mjs →
   server/src/exgoalc.js), поэтому приложение и ИИ называют один и тот же прогноз. Даты считают pgDay, pgDiff и pgMon из progc.js.
   Цель: S.exg = [{id, ex упражнение, k вид, w вес, r повторы или секунды, at с какого дня, by срок или '', ts, mt}].
   Виды: w вес × повторы, r повторы своим весом, t секунды, a помощь тренажёра (w = −помощь) × повторы. Вес, как и в подходах, за одну гантель, повторы на одну сторону.
   o у вида w: какую долю своего веса человек поднимает вместе с отягощением (подтягивания, брусья 1, отжимания 0.65). Без неё «+5 → +10 кг» выглядит как рост вдвое.
   Достигнута ли цель, не хранится: каждый раз ищем в истории первый подход, который её закрывает (egHit). Поправили или удалили запись — ответ другой,
   и второй раз поздравить не за что.

   Прогноз. Берём 12 недель, без облегчённых тренировок и явных опечаток, после последнего долгого перерыва и после скачка веса (сменился снаряд).
   Лучший подход каждой недели даёт точку, по точкам наклон, которому не мешают выбросы, и его разброс. Темп не выше разумного для уровня и со временем затухает:
   прирост за t недель = темп · EG_TAU · ln(1 + t / EG_TAU). Быстрый и медленный край разброса дают «от и до». ===== */
const EG_DAYS=84,EG_MIN=4,EG_GAP=28,EG_TAU=24,EG_FAR=52,EG_KEEP=200;/* EG_MIN: в скольких разных неделях нужны тренировки */
/* потолок темпа, доля результата в неделю, по уровню 1–3. soft (50+, ограничения, до 18 лет): ещё меньше */
const EG_CAP={w:[0,.02,.0125,.007],r:[0,.05,.03,.02],t:[0,.07,.045,.03]},EG_SOFT=.6;
const egMed=a=>{const s=a.slice().sort((x,y)=>x-y),m=s.length>>1;return s.length?s.length%2?s[m]:(s[m-1]+s[m])/2:0};
/* среднее без пятой части с каждого края: вес растёт ступенями, и у половины пар недель наклон ровно ноль, медиана рост не видит */
const egIqm=a=>{const s=a.slice().sort((x,y)=>x-y),n=Math.floor(s.length*.2),c=s.slice(n,s.length-n);return c.reduce((q,v)=>q+v,0)/c.length};
/* чистка: чужая, старая или испорченная запись. Незнакомые поля верной записи остаются */
function egFix(L){const O=x=>!!x&&typeof x==='object'&&!Array.isArray(x),id=x=>typeof x==='string'||typeof x==='number'?String(x).replace(/[^\w-]/g,'').slice(0,60):'',seen=new Set(),n=v=>typeof v==='string'?Number(v.replace(',','.')):typeof v==='number'?v:NaN;
 return(Array.isArray(L)?L:[]).filter(O).map(g=>{const o=Object.assign({},g,{id:id(g.id),ex:id(g.ex)}),w=n(g.w||0),r=Math.round(n(g.r));if(!o.id||!o.ex||seen.has(o.id)||!['w','r','t','a'].includes(g.k)||!pgOkD(g.at)||!(r>=1&&r<=3600)||g.k!=='t'&&r>200||!Number.isFinite(w))return null;
  if(g.k==='w'?!(w>0&&w<=500):g.k==='a'&&!(w<=0&&w>=-300))return null;seen.add(o.id);o.r=r;o.w=g.k==='w'||g.k==='a'?Math.round(w*100)/100||0:0;o.by=pgOkD(g.by)?g.by:'';if(g.k==='w'&&typeof g.o==='number'&&g.o>0&&g.o<=1)o.o=g.o;else delete o.o;for(const k of ['ts','mt'])if(o[k]!=null&&!Number.isFinite(o[k]))delete o[k];return o}).filter(Boolean).slice(-EG_KEEP)}
/* сила подхода одним числом. Выше 15 повторов формула врёт: считаем прибавку вчетверо слабее (как anTop) */
const egF=r=>1+Math.min(r,15)/30+Math.max(0,Math.min(r,50)-15)/120;
const egOwnW=(g,bw)=>g.k==='w'&&g.o>0?g.o*bw:0;
function egScore(g,r,w,bw){const k=g.k,o=egOwnW(g,bw);w=+w||0;if(!(r>0))return 0;return k==='w'?w>0||o&&!w?(o+w)*egF(r):0:k==='a'?Math.max(1,bw+w)*egF(r):k==='r'?w===0?r:0:r}
/* обратно: в числах цели. w — вес на столько повторов, как в цели; a — тоже вес (минус это помощь); r и t — как есть */
const egUnit=(g,v,bw)=>g.k==='w'?v/egF(g.r)-egOwnW(g,bw):g.k==='a'?v/egF(g.r)-bw:v;
/* с отягощением: уровень ниже «без веса на столько повторов, как в цели» — сколько повторов без веса он значит, иначе 0 */
function egLow(g,v,bw){const o=egOwnW(g,bw),q=o?v/o-1:0;return o&&egUnit(g,v,bw)<-.25?Math.max(1,Math.round(q<=.5?q*30:15+(q-.5)*120)):0}
/* повторы подхода: стороны записаны отдельно — меньшая, даже если одной не делал вовсе */
const egReps=s=>{const l=s.l,r=s.r,n=+s.reps||0;return l>=0&&r>=0&&(l>0&&r>0?Math.min(l,r):Math.max(l,r))===n?Math.min(l,r):n};
const egArr=x=>Array.isArray(x)?x:[];
const egSets=e=>egArr(e.sets).filter(s=>s&&s.done!==false);
/* закрывает ли подход цель: настоящие вес и повторы, а не расчёт */
function egOk(g,s){const r=egReps(s),w=+s.w||0;return r>=g.r&&(g.k==='w'?w>=g.w-.01:g.k==='a'?w>=g.w-.01:g.k==='r'?w>=0:true)}
/* по дню одна точка, лучшая: {d,v,r,w}. Облегчённые не берём. В неделю программы числа другие, поэтому сила считается по комплексу (как pgVal) */
function egPts(hist,g,bw,from,to){const by={};egArr(hist).forEach(h=>{if(!h||h.part||!(h.date>=from&&h.date<=to))return;egArr(h.ex).forEach(e=>{if(!e||e.id!==g.ex||e.soft||e.low||e.back)return;let b=null;
  egSets(e).forEach(s=>{const r=egReps(s),v=egScore(g,r,s.w,bw);if(v>0&&(!b||v>b.v))b={d:h.date,v,r,w:+s.w||0}});if(!b)return;
  const p=e.pg;if(p&&p.s>0){const c=egScore(g,p.r,p.w,bw),n=p.n,q=n?egScore(g,n[1],n[2],bw):0,dn=n&&!e.cut&&egSets(e).filter(s=>egReps(s)>=n[1]&&(+s.w||0)>=n[2]-.01).length>=n[0];if(c>0)b.v=e.full||dn?c:Math.min(c,q>0?c*b.v/q:b.v)}
  if(!by[h.date]||b.v>by[h.date].v)by[h.date]=b})});return Object.keys(by).sort().map(d=>by[d])}
/* явная опечатка: в разы больше или меньше соседних тренировок (до трёх с каждой стороны), и рядом такого больше нет */
function egClean(P,k){const up=k==='w'||k==='a'?1.35:1.9,near=k==='w'||k==='a'?1.15:1.35;return P.filter((p,i)=>{const N=P.slice(Math.max(0,i-3),i).concat(P.slice(i+1,i+4)).map(x=>x.v);if(N.length<3)return true;const m=egMed(N);
 return!(p.v>m*up||p.v<m/up)||N.filter(v=>v<p.v*near&&v>p.v/near).length>1})}
/* после чего считать: последний перерыв от четырёх недель и последний скачок, когда всё после заметно выше или ниже всего до (другой снаряд, другая запись веса) */
function egCut(P,k){let i0=0,why='';for(let i=1;i<P.length;i++){if(pgDiff(P[i-1].d,P[i].d)>=EG_GAP){i0=i;why='gap';continue}
  const a=P.slice(Math.max(i0,i-3),i).map(p=>p.v),b=P.slice(i,i+3).map(p=>p.v),q=k==='w'||k==='a'?1.25:1.7;if(a.length>1&&b.length>1&&(Math.min(...b)>Math.max(...a)*q||Math.max(...b)*q<Math.min(...a))){i0=i;why='jump'}}
 return{P:P.slice(i0),why,from:why?P[i0].d:''}}
/* лучший подход каждой недели с понедельника: тяжёлый и лёгкий день одной недели не спорят */
function egWeeks(P){const by={};P.forEach(p=>{const m=pgMon(p.d);if(!by[m]||p.v>by[m].v)by[m]=p});return Object.keys(by).sort().map(m=>by[m])}
/* первая тренировка с дня цели, где она взята: {d, s подход, h, odd на опечатку похоже}. odd: сильно выше обычного за 12 недель до неё */
function egHit(hist,g,bw){const V=s=>g.k==='r'?egReps(s):egScore(g,egReps(s),s.w,bw);let b=null;egArr(hist).forEach(h=>{if(!h||!(h.date>=g.at))return;if(b&&(h.date>b.d||h.date===b.d&&(h.ts||0)>=(b.h.ts||0)))return;let s=null;egArr(h.ex).forEach(e=>{if(e&&e.id===g.ex)egSets(e).forEach(x=>{if(egOk(g,x)&&(!s||V(x)>V(s)))s=x})});if(s)b={d:h.date,s,h}});
 if(!b)return null;const P=egPts(hist,g,bw,pgDay(b.d,-EG_DAYS),pgDay(b.d,-1)),m=egMed(P.slice(-6).map(p=>p.v)),v=egScore(g,egReps(b.s),b.s.w,bw);if(P.length>2&&v>m*(g.k==='w'||g.k==='a'?1.35:1.9))b.odd=1;return b}
/* у упражнения одна живая цель, последняя поставленная. cur — она, done — взята, rep — новую поставили раньше, чем взяли эту (или две с разных телефонов) */
function egSplit(L,hist,bw){const by={};(L||[]).forEach(g=>(by[g.ex]=by[g.ex]||[]).push(g));const out=[];for(const ex in by)by[ex].sort((a,b)=>(a.ts||0)-(b.ts||0)||(a.id<b.id?-1:1)).forEach((g,i,A)=>{const n=A[i+1],h=egHit(hist,g,bw);out.push({g,hit:h,st:h&&(!n||h.d<=n.at)?'done':n?'rep':'cur'})});return out}
/* сколько недель до прибавки G при темпе b, и сколько прибавится за t недель */
const egWk=(G,b)=>EG_TAU*(Math.exp(Math.min(9,G/(b*EG_TAU)))-1),egGain=(b,t)=>b*EG_TAU*Math.log(1+t/EG_TAU);
/* всё про цель. x: {hist, td сегодня, bw вес тела, lv уровень 1–3, soft, off нагрузку сейчас не поднимаем}. st:
   done взята; off без прогноза; none ни одной тренировки; old давно не было; few мало данных; flat стоит (dn: снижается); near по расчёту уже рядом;
   far дольше года; go прогноз lo…hi недель (hi нет: «не раньше чем через lo»). dl — про срок: past, ok, tight, late */
function egCalc(g,x){const bw=x.bw>0?x.bw:75,T=egScore(g,g.r,g.w,bw),hit=egHit(x.hist,g,bw),R={T,bw,st:'',P:[],W:[]},cap0=EG_CAP[g.k==='a'?'w':g.k][Math.min(3,Math.max(1,Math.round(x.lv)||2))]*(x.soft?EG_SOFT:1);
 const end=hit?hit.d:x.td,all=egClean(egPts(x.hist,g,bw,pgDay(end,-EG_DAYS),end),g.k);R.all=all;if(hit){R.st='done';R.hit=hit}
 /* старт: сила в день, когда поставили цель. Тогда упражнения ещё не было в истории — первая тренировка после */
 {const B=egClean(egPts(x.hist,g,bw,pgDay(g.at,-EG_DAYS),g.at),g.k).slice(-3),A=B.length?B:all.filter(p=>p.d>=g.at).slice(0,1);if(A.length)R.v0=egMed(A.map(p=>p.v))}
 const C=egCut(all,g.k),P=R.P=C.P,W=R.W=egWeeks(P),l=P[P.length-1];R.cut=C.why;R.from=C.from;if(l){R.last=l.d;R.best=P.reduce((a,p)=>p.v>a.v?p:a);R.cur=egMed(W.slice(-2).concat(W.slice(-1)).map(p=>p.v))}
 const cap=cap0*(R.cur||T);R.cap=cap;R.wk=g.by?pgDiff(x.td,g.by)/7:null;
 if(!hit)if(x.off)R.st='off';else if(!l)R.st='none';else if(pgDiff(l.d,x.td)>=EG_GAP)R.st='old';else if(W.length<EG_MIN)R.st=R.cur>=T?'near':'few';
 if(l&&W.length>=EG_MIN&&R.st!=='old'){const X=W.map(p=>pgDiff(W[0].d,p.d)/7),Y=W.map(p=>p.v),S=[];for(let i=0;i<W.length;i++)for(let j=i+1;j<W.length;j++)if(X[j]-X[i]>.7)S.push((Y[j]-Y[i])/(X[j]-X[i]));
  const b=egIqm(S),c=egMed(Y.map((y,i)=>y-b*X[i])),E=Y.map((y,i)=>Math.abs(y-c-b*X[i])),mx=X.reduce((a,v)=>a+v,0)/X.length,sg=Math.max(1.4826*egMed(E),R.cur*.01),se=sg/Math.sqrt(X.reduce((a,v)=>a+(v-mx)*(v-mx),0));
  /* сейчас: последние точки, приведённые к последней тренировке; один удачный или плохой день её не сдвигает */const n=X.length-1;R.cur=egMed(Y.slice(-4).map((y,i,a)=>y+b*(X[n]-X[n-a.length+1+i])));R.b=b;R.se=se;
  if(!R.st){/* край «от и до» не уже −20% и +10% темпа: будущие недели не повторяют прошлые. top: за последние пять недель не стало лучше, чем было */const thr=R.cur*(g.k==='w'||g.k==='a'?.0015:.003),z=1.3*se,/* наклон это темп середины отрезка, к сегодняшнему дню он уже немного затух */q=EG_TAU/(EG_TAU+X[n]-mx),mb=Math.min(cap,b*q),hb=Math.min(cap,Math.max(b+z,b*1.1)),lb=Math.min(b-z,mb*.8),G=T-R.cur,top=W.length>7&&Math.max(...Y.slice(-5))<=Math.max(...Y.slice(0,-5))*1.002;R.fast=b>cap*1.15?1:0;
   if(G<=0)R.st='near';else if(b<=thr||b<=se*.6||top){R.st='flat';if(b+z<0)R.dn=1}
   else{R.hb=hb;R.lb=lb;R.mb=mb;R.lo=Math.max(1,Math.ceil(egWk(G,hb)));const hi=lb>thr?Math.ceil(egWk(G,lb)):0;/* с какой недели срок точно не тесный, даже если край «до» дальше года или не виден */R.sure=Math.min(hi||1e9,Math.max(EG_FAR*2,R.lo*3));if(R.lo>EG_FAR)R.st='far';else{R.st='go';if(hi&&hi<=EG_FAR){R.hi=Math.max(hi,R.lo+1);/* «29–41 неделю» не звучит, а неделя для ориентира не важна */if(R.hi%10===1&&R.hi!==11)R.hi++}}}}}
 if(R.v0!=null&&R.cur!=null)R.pr=hit?1:T>R.v0?Math.max(0,Math.min(1,(R.cur-R.v0)/(T-R.v0))):R.cur>=T?1:0;
 if(g.by&&!hit&&R.st!=='off')if(R.wk<0)R.dl='past';else if(R.st==='near')R.dl='ok';else if(R.st==='go'||R.st==='far')R.dl=R.wk<R.lo-1?'late':R.wk>=(R.hi||R.sure)?'ok':'tight';else if(R.cur!=null&&R.st!=='old'&&T-R.cur>egGain(cap,R.wk))R.dl='late';
 return R}
/* промежуточная цель к сроку (недель t): что выйдет при нынешнем темпе, а пока он не виден — при спокойном. rnd округляет вес вниз до того, что можно собрать.
   null: разумной ступеньки между «сейчас» и целью нет */
function egMid(g,R,t,rnd){if(R.cur==null||!(t>0))return null;const b=R.mb||R.cap*.4,v=Math.min(R.T,R.cur+egGain(b,t)),now=egUnit(g,R.cur,R.bw);let u=egUnit(g,v,R.bw);
 u=g.k==='w'?rnd(u):g.k==='a'?Math.min(0,Math.floor(u/2.5+.001)*2.5):Math.floor(u);const top=g.k==='w'||g.k==='a'?g.w:g.r;if(!(u<top)||u<=now+(g.k==='w'||g.k==='a'?.01:.4)||g.k==='w'&&!(u>0))return null;return g.k==='w'||g.k==='a'?{w:u,r:g.r}:{w:0,r:u}}
