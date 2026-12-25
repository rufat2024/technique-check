/* ===== 6.31: «Программа» на 8, 10 или 12 недель: расчёт. Только чистые функции, без S, экрана и часов: тот же файл собирается в сервер
   (server/gen-data.mjs → server/src/progc.js), поэтому приложение и ИИ называют одну и ту же неделю.
   Хранится одним объектом S.settings.prog = {cur:{id, s понедельник первой недели, n сколько недель, rp:[понедельники недель, которые повторить]},
   old:[{id,s,e,n,w,d,l}] пройденные (последние пять), no:1 карточку-предложение скрыли}. Счётчика недель нет: неделя каждый раз считается из истории.

   Какая сейчас неделя. Идём по календарным неделям (с понедельника) от s до текущей, не включая её. Прошедшая неделя сдвигает программу на одну вперёд,
   если в ней есть хотя бы одна засчитанная тренировка (woCounts: та же, что в серии и «N из M») в день без паузы и неделю не просили повторить.
   Иначе (не тренировался, вся неделя на паузе, «повторить») программа стоит на месте. Текущая неделя программы = сдвиги + 1; сдвигов n — программа пройдена.
   Даты — строки ГГГГ-ММ-ДД, счёт дней в UTC: часовой пояс и перевод часов на него не влияют. ===== */
const PG_N=[8,10,12],PG_OLD=5;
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
 if(p.no!=null)if(p.no)o.no=1;else delete o.no;return o}
/* засчитанная тренировка: то же правило, что woCounts в приложении (серверу своё не писать) */
function pgCounts(h,week,kind){if(!h||h.log||h.part||(+h.dur>0&&+h.dur<180))return false;const ex=h.ex||[],pl=Object.values(week||{}).filter(Boolean);return!(ex.length&&ex.every(e=>e.kind==='cardio'||kind(e.id)==='cardio'))||(h.wc!=null?!!h.wc:!pl.length||pl.includes(h.cx))}
/* где мы: k wait (ещё не началась), run, fin; w неделя программы 1…n; done [{k понедельник, w}] пройденные; miss сколько недель прямо перед этой не засчитано;
   skip всего таких; d дней с тренировкой на этой неделе; rep эту неделю повторим. days: даты засчитанных тренировок, pz: паузы, td: сегодня */
function pgWalk(c,days,pz,td){const by={},all={},rp=c.rp||[],off=d=>(pz||[]).some(p=>p&&d>=p.f&&(!p.t||d<=p.t)),cw=pgMon(td);
 new Set(days).forEach(d=>{if(!pgOkD(d)||d<c.s)return;const k=pgMon(d);all[k]=(all[k]||0)+1;if(!off(d))by[k]=1});
 const R={k:'wait',w:1,n:c.n,s:c.s,cw,done:[],miss:0,skip:0,d:all[cw]||0,rep:rp.includes(cw)};if(cw<c.s){R.d=0;return R}
 for(let k=c.s;k<cw&&R.done.length<c.n;k=pgDay(k,7))if(by[k]&&!rp.includes(k)){R.done.push({k,w:R.done.length+1});R.miss=0}else{R.miss++;R.skip++}
 if(R.done.length>=c.n){R.k='fin';R.w=c.n;R.end=pgDay(R.done[c.n-1].k,6);R.miss=0;R.rep=false}else{R.k='run';R.w=R.done.length+1}
 return R}
/* для кого программа: goal, lv (не указан — как новичок), soft (50+, ограничения), off (беременность и 12 недель после родов: без прибавок) */
function pgWhoOf(s,td){const p=s.profile||{},c=(s.settings||{}).cyc||{},g=['lose','muscle','strength','keep'].includes(p.goal)?p.goal:'keep',pd=pgOkD(c.birth)?pgDiff(c.birth,td):-1;
 const off=p.sex==='f'&&(c.mode==='preg'&&!!c.due||c.mode==='post'&&pd>=0&&pd<84);return{goal:g,lv:+p.lv||1,soft:(+p.age||0)>=50||((s.med||{}).limits||[]).length>0||off,off}}
function pgSch(n,who){const T=who.soft?PG_SCH.soft:who.lv<2?who.goal==='strength'?PG_SCH.new1:PG_SCH.soft:PG_SCH[who.goal]||PG_SCH.keep,s=T[n]||T[8];return who.off?s.replace(/[^L]/g,'b'):s}
/* закрыть текущую: в old уходит короткий итог (w недель, d дней с тренировкой, l понедельник последней лёгкой). Не начавшаяся не запоминается */
function pgClose(p,days,pz,td,who){const o=Object.assign({},p),c=p.cur;delete o.cur;if(!c)return o;const W=pgWalk(c,days,pz,td);if(W.k==='wait'||!W.done.length&&!W.d)return o;
 const e=W.k==='fin'?W.end:td,L=W.done.concat(W.k==='run'&&W.d?[{k:W.cw,w:W.w}]:[]),sch=pgSch(c.n,who),l=L.filter(x=>sch[x.w-1]==='L').pop(),r={id:c.id,s:c.s,e,n:c.n,w:L.length,d:new Set(days.filter(d=>d>=c.s&&d<=e)).size};if(l)r.l=l.k;
 o.old=(p.old||[]).filter(x=>x.id!==c.id).concat(r).slice(-PG_OLD);return o}
