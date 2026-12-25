/* ===== 6.32: поиск по справочнику еды и упражнениям. Чистые функции, без S и экрана; этот же файл собирается в сервер (gen-data.mjs) =====
   Как сравниваем слова, от сильного к слабому: точная форма, та же основа («огурцы» = «огурец»), слово-замена («картошка» = «картофель»),
   начало слова («гре» = «гречка»). Опечатки, а потом запись на слух пробуем, только когда без них пусто. Порядок слов не важен, середина слова не считается.
   Последнее слово человек ещё набирает: для него начало названия важнее, чем похожая основа, и хватает одной буквы.
   Кроме названия смотрим другие названия позиции (al): фразы через «;», каждая сравнивается целиком.
   Точного нет, а главное слово знакомо: ответ помечен soft, и экран пишет «Точного нет, похожее». */
const FF_LAT=[['shch','щ'],['sch','щ'],['sh','ш'],['ch','ч'],['ts','ц'],['ya','я'],['yu','ю'],['yo','е'],['zh','ж'],['kh','х'],["o'",'у'],["g'",'г']],FF_L1={a:'а',b:'б',v:'в',g:'г',d:'д',e:'е',z:'з',i:'и',j:'ж',k:'к',q:'к',l:'л',m:'м',n:'н',o:'о',p:'п',r:'р',s:'с',t:'т',u:'у',f:'ф',x:'х',h:'х',c:'к',y:'й',w:'в'},
 FF_KZ={қ:'к',ғ:'г',ҳ:'х',ў:'у',ә:'а',ө:'о',ұ:'у',ү:'у',і:'и',ң:'н',һ:'х',ё:'е',ъ:'ь'};
const ffNorm=t=>String(t==null?'':t).toLowerCase().replace(/[қғҳўәөұүіңһёъ]/g,c=>FF_KZ[c]).replace(/[’‘`ʻ]/g,"'").replace(/(\d)\.(\d)/g,'$1,$2').replace(/%/g,'');
/* латиница: y рядом с гласной «й» (yaytso), между согласными «ы» (syr) */
const ffLat=t=>{FF_LAT.forEach(p=>{t=t.split(p[0]).join(p[1])});return t.replace(/y(?![aeiouаеиоуюя])/g,(c,i)=>i&&!/[aeiouаеиоуюя]/.test(t[i-1])?'ы':'й').replace(/[a-z]/g,c=>FF_L1[c]||c)};
const FF_ADJ=/(ый|ий|ой|ая|яя|ое|ее|ые|ие)$/,FF_STOP=new Set(['с','со','из','в','на','по','и','под','для','к','от','за','до']);
const ffSplit=t=>ffNorm(t).replace(/,(?!\d)|(^|\D),/g,'$1 ').split(/[^a-zа-я0-9,&']+/).reduce((a,w)=>a.concat(/&/.test(w)&&!/^[a-zа-я]&[a-zа-я]/.test(w)?w.split('&'):w),[]).filter(Boolean);
/* служебные слова не ищем, кроме случая, когда больше ничего не написано («со» — начало «сосисок») */
const ffWords=t=>{const L=ffSplit(t),R=L.filter(w=>!FF_STOP.has(w));return R.length?R:L};
/* основа слова: окончание и беглая гласная прочь (огурец и огурцы, пирожок и пирожки) */
function ffStem(w){if(w.length<4||/\d/.test(w))return w;let s=w.replace(/(иями|иях|иям|ией|ия|ию|ыми|ими|ого|его|ому|ему|ами|ями|ая|яя|ое|ее|ые|ие|ый|ий|ой|ей|ую|юю|ом|ем|ам|ям|ах|ях|ов|ев|ы|и|а|я|о|е|у|ю|ь|й)$/,'');if(s.length<3)s=w.slice(0,3);
 return s.replace(/([бвгджзклмнпрстфхцчшщ])[ео]([кц])$/,'$1$2').replace(/нн$/,'н').replace(/ь$/,'')}
/* слова-замены: всё слева значит то же, что слово справа. Действуют и в запросе, и в названии */
const FF_SAME=`картошка картошечка картоха картофан бульба картофельный картофельное картофельные картофельная=картофель
куриный куриная куриное куриные курочка кура курятина=курица
греча гречневая гречневый гречневые=гречка
овсяная овсяный овсяные=овсянка
рисовая рисовый рисовые риса рисом=рис
пшенная пшенный=пшенка
перловая перловый=перловка
манная=манка
макарошки макаронина рожки вермишель=макароны
индюшка индюшатина=индейка
орешки орешек=орехи
оливьешка=оливье
морковка морковный моркошка=морковь
помидорка помидорчик томат томаты=помидор
огурчик=огурец
селедка селедочка=сельдь
печени печенью печенка печенки печенку печеночка=печень
яйца яйцом яичко яички яиц=яйцо
свиной свиная свиные=свинина
говяжий говяжья говяжье говяжьи=говядина
бараний баранья бараньи баранье=баранина
рыбный рыбная рыбные=рыба
сырный сырная сыра сыром сыру=сыр
сырая сырое сырые сырую=сырой
творожок творожный творожная=творог
отварной отварная отварное отварные вареная вареное вареные варенный варенные=вареный
печеный печеная печеное запеченная запеченное запеченные запеченое=запеченный
черная черное=черный
колбаска=колбаса
сосиска=сосиски
котлетка=котлета
пюрешка=пюре
шоколадка=шоколад
печенька печеньки печенюшка печенюшки=печенье
конфетка конфета=конфеты
хлебушек=хлеб
молочко=молоко
кофеек=кофе
чаек=чай
супчик=суп
салатик=салат
блинчик блин=блины
оладушки оладушек=оладьи
капучинка=капучино
шаверма=шаурма
сомса самбуса=самса
мороженка мороженки=мороженое
зефирка зефирки=зефир`;
/* FF_ST: та же замена для других форм слова, по основе от 4 букв. У печени и печенья основа одна, их не путаем */
const FF_SY=new Map(),FF_ST=new Map();
FF_SAME.split('\n').forEach(l=>{const p=l.split('=');p[0].split(' ').concat(p[1]).forEach(w=>{w=ffNorm(w);FF_SY.set(w,'#'+p[1]);const s=ffStem(w);if(s.length>=4&&!/^печен/.test(s)){const o=FF_ST.get(s);if(!o||w===p[1])FF_ST.set(s,'#'+p[1])}})});
/* как слышится: «малако», «борш», «плоф», «снеккерс». Сравниваем так последними, когда иначе пусто */
const ffEar=w=>w.replace(/[ьъ]/g,'').replace(/[оа]/g,'а').replace(/[еиыэй]/g,'и').replace(/щ/g,'ш').replace(/(.)\1+/g,'$1').replace(/б$/,'п').replace(/в$/,'ф').replace(/г$/,'к').replace(/д$/,'т').replace(/з$/,'с');
/* слово: w форма, s основа или замена, g замена угадана по производному слову («сырни» — может, и не сыр), e и z на слух. Одинаковые слова — один объект, строки помним разобранными:
   одни и те же названия сравниваются на каждой букве запроса. Зависит только от текста, не устаревает */
const FF_M=new Map(),FF_W=new Map();
function ffWord(w,ex){const k=(ex?'1':'0')+w;let t=FF_W.get(k);if(t)return t;const st=ffStem(w);let s=st,g=0;if(!ex){if(FF_SY.has(w))s=FF_SY.get(w);else if(/^(чуду|коже|пити)$/.test(w))s='='+w;/* блюда: не «чудо», «кожа» и «пита» */else if(/^варень/.test(w))s='варень';/* не «варёный» */else if(FF_ST.has(st)){s=FF_ST.get(st);g=ffStem(s.slice(1))===st?0:1}}
 t={w,s,g,st,e:ffEar(w),z:ffEar(st)};if(FF_W.size>9000)FF_W.clear();FF_W.set(k,t);return t}
function ffTok(t,ex){const k=(ex?'1':'0')+t;let v=FF_M.get(k);if(!v){v=ffWords(t).map(w=>ffWord(w,ex));if(FF_M.size>9000)FF_M.clear();FF_M.set(k,v)}return v}
/* расстояние между словами с перестановкой соседних букв, больше m не считаем */
function ffLev(a,b,m){if(Math.abs(a.length-b.length)>m)return 9;let q=null,p=[];for(let j=0;j<=b.length;j++)p.push(j);
 for(let i=1;i<=a.length;i++){const c=[i];for(let j=1;j<=b.length;j++){let v=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])v=Math.min(v,q[j-2]+1);c.push(v)}q=p;p=c}return p[b.length]}
/* насколько слово запроса q похоже на слово названия t: от 0 до 1. q.last — слово ещё набирают */
function ffSim(q,t,typo){const w=q.w,n=w.length;if(w===t.w)return 1;const pre=t.w.startsWith(w),same=q.s===t.s&&(q.s.length>3||q.s[0]==='#'||Math.abs(n-t.w.length)<2);
 if(same&&!(q.last&&q.g&&pre))return q.last&&q.g?.85:.95;if(pre&&(n>=2||q.last))return n>=2&&q.last?.9:n>=2?.7:.6;if(same)return .85;
 if(q.s[0]!=='#'&&q.s.length>=4&&t.s.startsWith(q.s)&&t.s.length-q.s.length<=2)return .65;if(q.pre&&q.pre.has(t.s))return q.last?.88:.6;
 if(typo===2)return n>=4&&!/\d/.test(w)&&(q.e===t.e||(q.z.length>3&&q.z===t.z))?.5:0;
 if(typo&&n>=5&&w[0]===t.w[0]&&!/\d/.test(w)){const m=n>=10?2:1;if(ffLev(w,t.w,m)<=m)return .5}return 0}
/* слов в базе в несколько раз меньше, чем мест, где они стоят: сравнение каждого помним на время запроса */
function ffMatch(q,t,typo){const m=q.m[typo||0];let v=m.get(t);if(v===undefined){v=ffSim(q,t,typo);m.set(t,v)}return v}
/* одна строка (название или другое имя) против запроса: 0, если хоть одно слово не нашлось. Главное слово названия и точная длина ценнее */
function ffLine(Q,T,typo,al,ex){let sum=0,head=0,hit=0;for(const q of Q){let b=0,bi=0;for(let i=0;i<T.length;i++){const v=ffMatch(q,T[i],typo);if(v>b){b=v;bi=i}}if(!b)return 0;sum+=b;if(!bi)head=1}
 const more=T.length>Q.length;if(al&&!head&&more)return 0;/* в еде лишнее прилагательное («варёный») уводит меньше, чем лишний продукт («с овощами») */
 if(more)for(const t of T)if(!Q.some(q=>ffMatch(q,t,typo)))hit+=!ex&&(FF_ADJ.test(t.w)||/(яжь|ажь|ячь)я$/.test(t.w))?.3:1;
 return sum/Q.length*4+(head?.6:0)+(!more&&sum>=Q.length*.93?.5:0)-Math.min(hit,5)*.03-(al?.3:0)}
/* часть слов из названия, часть из другого имени: «сыр российский», «докторская колбаса» */
function ffBoth(Q,N,A){let n=0,a=0;if(!N[0]||!Q.some(q=>ffMatch(q,N[0])>=.65))return 0;for(const q of Q){const x=N.some(t=>ffMatch(q,t)>=.65),y=A.some(t=>ffMatch(q,t)>=.65);if(!x&&!y)return 0;if(x)n=1;if(y&&!x)a=1}return n&&a?3.4:0}
const ffAls=al=>typeof al==='string'?al.split(al.includes(';')?';':',').filter(a=>a.trim()):[];
/* позиция, разобранная раз и навсегда: N — слова названия, A — слова других названий, J — всё слитно, raw — сухое или сырое */
const FF_X=new Map();
function ffItem(x,o){const al=o.al?o.al(x):x.al,k=(o.ex?'1':'0')+x.n+'|'+(al||'');let e=FF_X.get(k);if(!e){e={N:ffTok(x.n,o.ex),A:ffAls(al).map(a=>ffTok(a,o.ex)),raw:ffRaw(x)};e.J=[e.N].concat(e.A).map(T=>T.map(t=>t.w).join(''));if(FF_X.size>5000)FF_X.clear();FF_X.set(k,e)}return e}
const FF_RAW=/(^|[^а-я])(сух|сыро[йе]|сыра[яй])/;
const ffRaw=x=>(FF_RAW.test(ffNorm(x.n))&&!/^вино/i.test(x.n))||(typeof FOOD_RAW!=='undefined'&&(FOOD_RAW.has(x.n)||FOOD_DRY.has(x.n)));
function ffFull(Q,L,typo,o){const ex=o.ex,ask=ex||Q.some(q=>/^(сух|сыр(ой|ая|ое|ые|ую|ого)$)/.test(q.w)),out=[],ready=new Set();
 L.forEach((x,i)=>{const I=ffItem(x,o),N=I.N;let r=ffLine(Q,N,typo,0,ex);for(const T of I.A){const v=ffLine(Q,T,typo,1,ex)||(Q.length>1&&!typo?ffBoth(Q,N,T):0);if(v>r)r=v}if(r>0){const e={x,i,r,h:N[0]&&N[0].s};if(!ask){e.raw=I.raw;if(!e.raw)ready.add(e.h)}out.push(e)}});
 /* готовое выше сухого и сырого, если про сырое не спросили: «гречка» это 110 ккал, а не 330. Готового нет (треска) — уступать некому */
 out.forEach(e=>{if(e.raw&&ready.has(e.h))e.r-=.3});return out}
/* точного нет: то же главное слово с другими подробностями («омлет с сыром» покажет омлеты) */
function ffNear(q,Q,L){const after=new Set(),raw=ffSplit(q);raw.forEach((w,i)=>{if(FF_STOP.has(w)||w==='без')after.add(raw[i+1])});
 for(const h of Q){if(after.has(h.w)||FF_ADJ.test(h.w)||/\d/.test(h.w)||h.w.length<3)continue;const out=[];
  L.forEach((x,i)=>{const T=ffTok(x.n),v=T[0]?ffMatch(h,T[0]):0;if(v<.9)return;out.push({x,i,r:v+Q.filter(z=>T.some(t=>ffMatch(z,t)>=.65)).length-(ffRaw(x)?.2:0)})});if(out.length)return out}return[]}
/* «гречка 200 г», «2 яйца», «доширак 1 пачка», «жим лёжа 3х10»: сколько — не название. Без цифр меры не трогаем, «%» и «3 в 1» пробуем раньше, как написано */
const FF_QTY=/^(г|гр|грамм[а-я]*|кг|мг|мл|л|литр[а-я]*|шт|штук[а-я]*|порци[а-я]*|пач[а-я]*|стакан[а-я]*|ложк[а-я]*|ложек|кус[а-я]*|тарел[а-я]*|горст[а-я]*|ломтик[а-я]*|скуп[а-я]*|банк[а-я]*|бутыл[а-я]*|чашк[а-я]*|миск[а-я]*|мин|минут[а-я]*|сек|секунд[а-я]*|раз|раза|подход[а-я]*|повтор[а-я]*)$/;
function ffNoQty(q){const L=ffNorm(q).split(/[\s.]+/).filter(Boolean),R=L.filter(w=>!/^\d+([.,]\d+)?([а-яx*]{1,6}\d*)?$/.test(w)&&!FF_QTY.test(w));return R.length&&R.length<L.length?R.join(' '):''}
/* поиск: L — позиции {n, al}, o.add(x) — прибавка своим и избранным, o.al(x) — откуда брать другие названия, o.ex — упражнения (без слов-замен еды),
   o.typo:false и o.soft:false — без опечаток и без «похожего». Ответ — массив позиций по убыванию точности; у него soft: 0 точный, 1 только похожее,
   2 нашлось с поправкой на опечатку */
function ffFind(q,L,o){o=o||{};q=String(q==null?'':q).slice(0,80);const n=ffNorm(q).trim(),tl=(/\S\s+([а-яa-z])$/.exec(n)||[])[1],done=(R,soft)=>{/* начали второе слово, «печень к»: сначала то, где есть слово на эту букву */if(tl)R.forEach(e=>{if(ffNorm(e.x.n).split(/[^а-яa-z0-9]+/).slice(1).some(w=>w.length>1&&w[0]===tl))e.r+=.35});if(o.add)R.forEach(e=>{e.r+=o.add(e.x)||0});const a=R.sort((a,b)=>b.r-a.r||a.i-b.i).map(e=>e.x);a.soft=soft||0;return a};
 if(!n)return done([]);if(q.trim().length===1)return done(L.map((x,i)=>({x,i,r:ffNorm(x.n).startsWith(n)?1:0})).filter(e=>e.r));
 const open=!/\s$/.test(q);/* после пробела слово закончено */
 const mk=t=>{const W=ffWords(t).slice(0,8);return W.map((w,i)=>{const z=ffWord(w,o.ex),c={w,s:z.s,g:z.g,e:z.e,z:z.z,m:[new Map(),new Map(),new Map()],last:open&&i===W.length-1};if(!o.ex&&w.length>=4&&(z.s[0]!=='#'||z.g)){const pre=new Set();FF_SY.forEach((v,k)=>{if(k.startsWith(w))pre.add(v)});if(pre.size)c.pre=pre}return c})};/* слово не дописали: «картош» */
 const Q=mk(q);if(!Q.length)return done([]);const V=[Q];if(/[a-z]/.test(n))V.push(mk(ffLat(n)));const one=Q.map(z=>z.w).join('');if(Q.length>1&&Q.every(z=>z.w.length>1))V.push(mk(one));
 const NQ=ffNoQty(q),tail=Q[Q.length-1];
 for(const typo of o.typo===false?[0]:[0,1,2]){
  if(typo===1){/* без количества, потом без одинокой буквы в конце: «куриное бедро б» */if(NQ){const r=ffFind(NQ,L,o);if(r.length&&!r.soft)return r}if(Q.length>1&&tail.w.length===1){const R=ffFull(Q.slice(0,-1),L,0,o);if(R.length)return done(R)}}
  for(const v of V){const R=ffFull(v,L,typo,o);if(R.length)return done(R,typo?2:0)}
  /* слитно вместо раздельно: «хотдог», «чокопай» */
  if(!typo&&one.length>=5){const R=[];L.forEach((x,i)=>{if(ffItem(x,o).J.includes(one))R.push({x,i,r:1})});if(R.length)return done(R)}}
 if(o.typo!==false&&NQ)return ffFind(NQ,L,o);return Q.length>1&&o.soft!==false?done(ffNear(q,Q,L),1):done([])}
