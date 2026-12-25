/* ===== 6.31: «Программа» на 8, 10 или 12 недель: расчёт. Только чистые функции, без S, экрана и часов: тот же файл собирается в сервер
   (server/gen-data.mjs → server/src/progc.js), поэтому приложение и ИИ называют одну и ту же неделю.
   Хранится одним объектом S.settings.prog = {cur:{id, s понедельник первой недели, n сколько недель, rp:[понедельники недель, которые повторить]},
   old:[{id,s,e,n,w,d,l}] пройденные (последние пять), x:[id закрытых без следа: отменённые до начала и выпавшие из old]}. Счётчика недель нет: неделя
   каждый раз считается из истории. Скрытая карточка-предложение — своя настройка S.settings.progNo: от неё программа не зависит.

   Какая сейчас неделя. Идём по календарным неделям (с понедельника) от s до текущей, не включая её. Прошедшая неделя сдвигает программу на одну вперёд,
   если в ней есть хотя бы одна засчитанная тренировка (woCounts: та же, что в серии и «N из M») в день без паузы и неделю не просили повторить.
   Иначе (не тренировался, вся неделя на паузе, «повторить») программа стоит на месте. Текущая неделя программы = сдвиги + 1; сдвигов n — программа пройдена.
   Даты — строки ГГГГ-ММ-ДД, счёт дней в UTC: часовой пояс и перевод часов на него не влияют. ===== */
const PG_N=[8,10,12],PG_OLD=5,PG_GAP=28;/* дней без тренировок: после такого перерыва первая неделя «Закрепляем» */
/* недели программы по буквам: i втягиваемся, b закрепляем, v объём, r больше повторов, t темп, s сила, L лёгкая. Лёгкие: 4 и 8; 4, 7 и 10; 4, 8 и 12
   (десять недель поделены на блоки 3, 2 и 2: пять недель подряд без передышки не бывает). soft: новичок, 50+, ограничения по здоровью — без «Силы» */
const PG_SCH={muscle:{8:'ivvLvssL',10:'ivvLvsLvsL',12:'ivvLvvsLvssL'},strength:{8:'ivsLvssL',10:'ivsLvsLssL',12:'ivsLvssLvssL'},lose:{8:'itvLtvsL',10:'itvLtvLvsL',12:'itvLtvsLtvsL'},keep:{8:'ibvLbvsL',10:'ibvLbvLbsL',12:'ibvLbvsLbvsL'},
 soft:{8:'ibrLbrvL',10:'ibrLbvLrvL',12:'ibrLbrvLbrvL'},/* новичок с целью «сила»: одна-две недели «Силы» ближе к концу */new1:{8:'ibrLbvsL',10:'ibrLbvLvsL',12:'ibrLbrvLbvsL'}};
const PG_ST={i:['Втягиваемся','вес на шаг легче, повторов чуть больше'],b:['Закрепляем','всё как в комплексе'],v:['Набираем объём','подход сверху в главных упражнениях'],r:['Больше повторов','вес тот же, повторов чуть больше'],
 t:['Держим темп','вес тот же, отдых короче'],s:['Сила','вес на шаг больше, повторов меньше'],L:['Лёгкая неделя','вес на шаг легче, на подход меньше']};
const pgOkD=d=>typeof d==='string'&&/^20\d\d-\d\d-\d\d$/.test(d)&&!isNaN(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const pgDay=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
const pgDiff=(a,b)=>Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/864e5);
const pgMon=d=>pgDay(d,-((new Date(d+'T00:00:00Z').getUTCDay()+6)%7));
/* чистка: чужая или старая запись. Верное не меняется, незнакомые поля остаются; не объект или пусто — undefined */
function pgFix(p){const O=x=>!!x&&typeof x==='object'&&!Array.isArray(x),id=x=>String(typeof x==='object'||x==null?'':x).replace(/[^\w-]/g,'').slice(0,24);if(!O(p))return undefined;const o=Object.assign({},p),c=p.cur;
 if(O(c)&&pgOkD(c.s)&&PG_N.includes(+c.n)){o.cur=Object.assign({},c,{id:id(c.id)||'p'+c.s,s:pgMon(c.s),n:+c.n});if(c.rp!=null){o.cur.rp=[...new Set((Array.isArray(c.rp)?c.rp:[]).filter(pgOkD).map(pgMon))].sort().slice(-30)}}else delete o.cur;
 if(p.old!=null){const k=v=>Math.max(0,Math.min(999,Math.round(+v)||0));o.old=(Array.isArray(p.old)?p.old:[]).filter(x=>O(x)&&pgOkD(x.s)&&pgOkD(x.e)&&x.e>=x.s&&PG_N.includes(+x.n)).map(x=>{const y=Object.assign({},x,{id:id(x.id)||'p'+x.s,n:+x.n,w:Math.min(+x.n,k(x.w)),d:k(x.d)});if(y.l!=null&&!pgOkD(y.l))delete y.l;return y}).slice(-PG_OLD)}
 if(p.x!=null){o.x=(Array.isArray(p.x)?p.x:[]).map(id).filter(Boolean);if(!o.x.length)delete o.x}return o}
/* засчитанная тренировка: то же правило, что woCounts в приложении (серверу своё не писать) */
function pgCounts(h,week,kind){if(!h||h.log||h.part||(+h.dur>0&&+h.dur<180))return false;const ex=h.ex||[],pl=Object.values(week||{}).filter(Boolean);return!(ex.length&&ex.every(e=>e.kind==='cardio'||kind(e.id)==='cardio'))||(h.wc!=null?!!h.wc:!pl.length||pl.includes(h.cx))}
/* где мы: k wait (ещё не началась), run, fin; w неделя программы 1…n; done [{k понедельник, w}] пройденные; miss сколько недель прямо перед этой не засчитано;
   skip всего таких; d дней с тренировкой на этой неделе; ok эта неделя уже засчитана; rep эту неделю повторим. days: даты засчитанных тренировок, pz: паузы, td: сегодня */
function pgWalk(c,days,pz,td){const by={},all={},rp=c.rp||[],off=d=>(pz||[]).some(p=>p&&d>=p.f&&(!p.t||d<=p.t)),cw=pgMon(td);
 new Set(days).forEach(d=>{if(!pgOkD(d)||d<c.s)return;const k=pgMon(d);all[k]=(all[k]||0)+1;if(!off(d))by[k]=1});
 const R={k:'wait',w:1,n:c.n,s:c.s,cw,done:[],miss:0,skip:0,d:all[cw]||0,ok:!!by[cw]&&!rp.includes(cw),rep:rp.includes(cw)};if(cw<c.s){R.d=0;return R}
 for(let k=c.s;k<cw&&R.done.length<c.n;k=pgDay(k,7))if(by[k]&&!rp.includes(k)){R.done.push({k,w:R.done.length+1});R.miss=0}else{R.miss++;R.skip++}
 if(R.done.length>=c.n){R.k='fin';R.w=c.n;R.end=pgDay(R.done[c.n-1].k,6);R.miss=0;R.rep=false}else{R.k='run';R.w=R.done.length+1}
 return R}
/* для кого программа: goal, lv (не указан — как новичок), soft (50+, ограничения), off (беременность и 12 недель после родов: без прибавок) */
function pgWhoOf(s,td){const p=s.profile||{},c=(s.settings||{}).cyc||{},g=['lose','muscle','strength','keep'].includes(p.goal)?p.goal:'keep',pd=pgOkD(c.birth)?pgDiff(c.birth,td):-1;
 const off=p.sex==='f'&&(c.mode==='preg'||c.mode==='post'&&pd<84)/* дату не указали — считаем, что период ещё идёт */;return{goal:g,lv:+p.lv||1,soft:(+p.age||0)>=50||((s.med||{}).limits||[]).length>0||off,off}}
function pgSch(n,who){const T=who.soft?PG_SCH.soft:who.lv<2?who.goal==='strength'?PG_SCH.new1:PG_SCH.soft:PG_SCH[who.goal]||PG_SCH.keep,s=T[n]||T[8];return who.off?s.replace(/[^L]/g,'b'):s}
/* первая неделя после перерыва от 28 дней. days: все засчитанные тренировки, не только из программы. Вернулся с пятницы по воскресенье — такой
   огрызок за неделю не считаем, и следующая тоже. Считается из истории, поэтому на двух телефонах ответ один. Раньше чем за 90 дней до недели не смотрим, кроме последней тренировки до них */
function pgBackWk(days,cw,td){let p='';const lo=pgDay(cw,-90);let far='';const N=new Set();days.forEach(d=>{if(!pgOkD(d)||d>td)return;if(d<lo){if(d>far)far=d}else N.add(d)});if(far)N.add(far);for(const d of [...N].sort()){if(p&&pgDiff(p,d)>=PG_GAP){const m=pgMon(d);if(cw===m||pgDiff(m,d)>3&&cw===pgDay(m,7))return true}p=d}return!!p&&pgDiff(p,td)>=PG_GAP}
/* схема, какой она была и стала: в первую неделю после долгого перерыва объём, «Сила» и прочая нагрузка уступают место «Закрепляем». Пройденные недели
   считаем так же: иначе «Закрепляем» запомнилась бы как «Сила», и следующая «Сила» считалась бы второй подряд */
function pgSchNow(n,who,W,days,td){const s=[...pgSch(n,who)],b=(k,w,to)=>{if(s[w-1]&&!'iL'.includes(s[w-1])&&pgBackWk(days,k,to))s[w-1]='b'};(W.done||[]).forEach(x=>b(x.k,x.w,pgDay(x.k,6)));if(W.k==='run')b(W.cw,W.w,td);return s.join('')}
/* короткий итог программы c для old. L: недели, где тренировался */
function pgRec(c,e,L,days,who){const sch=pgSch(c.n,who),l=L.filter(x=>sch[x.w-1]==='L').pop(),r={id:c.id,s:c.s,e,n:c.n,w:L.length,d:new Set(days.filter(d=>d>=c.s&&d<=e)).size};if(l)r.l=l.k;return r}
/* id, которых больше нет: по ним слияние не вернёт отменённую программу с телефона, который об отмене не знал. old длиннее пяти укорачивается сюда же */
function pgGone(o,ids){const a=(o.old||[]).slice().sort((p,q)=>p.e<q.e?-1:p.e>q.e?1:p.s<q.s?-1:p.s>q.s?1:p.id<q.id?-1:1),x=[...new Set((o.x||[]).concat(ids,a.slice(0,-PG_OLD).map(q=>q.id)))].sort().slice(-60);
 if(a.length)o.old=a.slice(-PG_OLD);if(x.length)o.x=x;return o}
/* закрыть текущую: в old уходит короткий итог (w недель, d дней с тренировкой, l понедельник последней лёгкой). Не начавшаяся остаётся только в x */
function pgClose(p,days,pz,td,who){const o=Object.assign({},p),c=p.cur;delete o.cur;if(!c)return o;const W=pgWalk(c,days,pz,td);if(W.k==='wait'||!W.done.length&&!W.d)return pgGone(o,[c.id]);
 o.old=(p.old||[]).filter(x=>x.id!==c.id).concat(pgRec(c,W.k==='fin'?W.end:td,W.done.concat(W.k==='run'&&W.d?[{k:W.cw,w:W.w}]:[]),days,who));return pgGone(o,[])}
/* итог программы c, которой при слиянии уступить место другой, w. Дни берём до начала w, если она началась позже; не тренировался ни разу: null */
function pgBrief(c,w,days,pz,who){const D=days.filter(d=>pgOkD(d)&&d>=c.s&&(w.s<=c.s||d<w.s)).sort();if(!D.length)return null;const e=D[D.length-1],W=pgWalk(c,D,pz,pgDay(e,7));return pgRec(c,W.k==='fin'?W.end:e,W.done,D,who)}
/* слияние двух телефонов. По каждому id: закрытая без следа сильнее пройденной, пройденная сильнее идущей, идущая сильнее неизвестности. Поэтому
   порядок сторон не важен, а то, чего другая сторона не знает, не теряется. Из двух идущих остаётся та, что тронута позже (ta, tb), другая уходит
   в пройденные (brief) */
function pgMerge(a,b,ta,tb,brief){const J=JSON.stringify;if(J(a)===J(b))return a;const nb=tb>ta||tb===ta&&J(b)>J(a),O=nb?a:b,N=nb?b:a,o=Object.assign({},O,N),x=new Set((a.x||[]).concat(b.x||[])),M=new Map(),rk=r=>[1e3+r.w,1e4+r.d,J(r)].join();
 (a.old||[]).concat(b.old||[]).forEach(r=>{const q=M.get(r.id);if(!x.has(r.id)&&(!q||rk(r)>rk(q)))M.set(r.id,r)});delete o.cur;delete o.old;delete o.x;
 const C=[N.cur,O.cur].filter((c,i,L)=>c&&!x.has(c.id)&&!M.has(c.id)&&L.findIndex(q=>q&&q.id===c.id)===i);if(C[0])o.cur=C[0];if(C[1]){const r=brief(C[1],C[0]);if(r)M.set(r.id,r);else x.add(C[1].id)}
 o.old=[...M.values()];if(!o.old.length)delete o.old;return pgGone(o,[...x])}
/* вернуть прежнее значение was (копия целиком, отмена правки ИИ) поверх нынешнего now. Чего в was не было, считается закрытым, а программа, которую с тех
   пор закончили, продолжается под новым id: иначе слияние со вторым телефоном отменило бы возврат. С записями о пройденных то же самое */
function pgBack(was,now,id){if(!now)return was;const o=Object.assign({},was||{}),gx=new Set(now.x||[]);if(o.old)o.old=o.old.map(r=>{let q=r.id;while(gx.has(q))q+='r';return q===r.id?r:Object.assign({},r,{id:q})});const n=(now.old||[]).map(x=>x.id).concat(now.x||[]),have=(o.old||[]).map(x=>x.id).concat(o.x||[],o.cur?o.cur.id:[]),x=n.concat(now.cur?now.cur.id:[]).filter(i=>!have.includes(i));
 if(o.cur&&n.includes(o.cur.id)){x.push(o.cur.id);o.cur=Object.assign({},o.cur,{id})}return pgGone(o,x)}
