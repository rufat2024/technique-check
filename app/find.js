/* ===== 6.32: поиск по справочнику еды и упражнениям. Чистые функции, без S и экрана. =====
   Как сравниваем слова: точная форма, та же основа («огурцы» = «огурец»), слово-замена («картошка» = «картофель»), начало слова
   («гре» = «гречка»); опечатки пробуем, только когда без них пусто. Порядок слов не важен, середина слова не считается.
   Кроме названия позиции смотрим её другие названия (al): фразы через «;», каждая сравнивается целиком.
   Точного нет, а главное слово знакомо: ответ помечен soft, и экран пишет «Точного нет, похожее». */
const FF_LAT=[['sh','ш'],['ch','ч'],['ya','я'],['yu','ю'],['zh','ж'],['kh','х'],["o'",'у']],FF_L1={a:'а',b:'б',v:'в',g:'г',d:'д',e:'е',z:'з',i:'и',j:'ж',k:'к',q:'к',l:'л',m:'м',n:'н',o:'о',p:'п',r:'р',s:'с',t:'т',u:'у',f:'ф',x:'х',h:'х',c:'к',y:'й',w:'в'},
 FF_KZ={қ:'к',ғ:'г',ҳ:'х',ў:'у',ә:'а',ө:'о',ұ:'у',ү:'у',і:'и',ң:'н',һ:'х',ё:'е',ъ:'ь'};
const ffNorm=t=>String(t==null?'':t).toLowerCase().replace(/[қғҳўәөұүіңһёъ]/g,c=>FF_KZ[c]).replace(/(\d)\.(\d)/g,'$1,$2').replace(/%/g,'');
const ffLat=t=>{FF_LAT.forEach(p=>{t=t.split(p[0]).join(p[1])});return t.replace(/[a-z]/g,c=>FF_L1[c]||c)};
const FF_ADJ=/(ый|ий|ой|ая|яя|ое|ее|ые|ие)$/,FF_STOP=new Set(['с','со','из','в','на','по','и','под','для']);
const ffWords=t=>ffNorm(t).split(/[^a-zа-я0-9,&']+/).map(w=>w.replace(/^,+|,+$/g,'')).filter(w=>w&&!FF_STOP.has(w));
/* основа слова: окончание и беглая гласная прочь (огурец и огурцы, пирожок и пирожки) */
function ffStem(w){if(w.length<4||/\d/.test(w))return w;let s=w.replace(/(ыми|ими|ого|его|ому|ему|ами|ями|ая|яя|ое|ее|ые|ие|ый|ий|ой|ей|ую|юю|ом|ем|ам|ям|ах|ях|ов|ев|ы|и|а|я|о|е|у|ю|ь|й)$/,'');if(s.length<3)s=w.slice(0,3);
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
FF_SAME.split('\n').forEach(l=>{const p=l.split('=');p[0].split(' ').concat(p[1]).forEach(w=>{w=ffNorm(w);FF_SY.set(w,'#'+p[1]);const s=ffStem(w);if(s.length>=4&&!/^печен/.test(s))FF_ST.set(s,'#'+p[1])})});
const ffCanon=w=>{if(FF_SY.has(w))return FF_SY.get(w);const s=ffStem(w);return FF_ST.get(s)||s};
/* разобранные строки помним: одни и те же названия сравниваются на каждой букве запроса. Зависит только от текста, не устаревает */
const FF_M=new Map();
function ffTok(t,ex){const k=(ex?'1':'0')+t;let v=FF_M.get(k);if(!v){v=ffWords(t).map(w=>({w,s:ex?ffStem(w):ffCanon(w)}));if(FF_M.size>9000)FF_M.clear();FF_M.set(k,v)}return v}
/* расстояние между словами с перестановкой соседних букв, больше m не считаем */
function ffLev(a,b,m){if(Math.abs(a.length-b.length)>m)return 9;let q=null,p=[];for(let j=0;j<=b.length;j++)p.push(j);
 for(let i=1;i<=a.length;i++){const c=[i];for(let j=1;j<=b.length;j++){let v=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])v=Math.min(v,q[j-2]+1);c.push(v)}q=p;p=c}return p[b.length]}
/* насколько слово запроса q похоже на слово названия t: от 0 до 1 */
function ffMatch(q,t,typo){if(q.w===t.w)return 1;if(q.s===t.s&&(q.s.length>3||q.s[0]==='#'||Math.abs(q.w.length-t.w.length)<2))return .95;
 if(q.w.length>=2&&t.w.startsWith(q.w))return .7;if(q.s[0]!=='#'&&q.s.length>=4&&t.s.startsWith(q.s)&&t.s.length-q.s.length<=2)return .65;
 if(q.pre&&q.pre.has(t.s))return .6;
 if(typo&&!/\d/.test(q.w)&&q.w.length>=5&&q.w[0]===t.w[0]){const m=q.w.length>=10?2:1;if(ffLev(q.w,t.w,m)<=m)return .5}return 0}
/* одна строка (название или другое имя) против запроса: 0, если хоть одно слово не нашлось. Главное слово названия и точная длина ценнее */
function ffLine(Q,T,typo,al){let sum=0,head=0;for(const q of Q){let b=0,bi=0;for(let i=0;i<T.length;i++){const v=ffMatch(q,T[i],typo);if(v>b){b=v;bi=i}}if(!b)return 0;sum+=b;if(!bi)head=1}
 const ex=Math.max(0,T.length-Q.length);if(al&&!head&&ex)return 0;/* лишнее прилагательное («варёный») уводит меньше, чем лишний продукт («с овощами») */let far=0;if(ex)T.forEach(t=>{if(!Q.some(q=>ffMatch(q,t,typo)))far+=FF_ADJ.test(t.w)?.3:1});
 return sum/Q.length*4+(head?.6:0)+(!ex&&sum>=Q.length*.9?.5:0)-Math.min(far,5)*.03-(al?.3:0)}
/* часть слов из названия, часть из другого имени: «сыр российский», «докторская колбаса» */
function ffBoth(Q,N,A){let n=0,a=0;if(!N[0]||!Q.some(q=>ffMatch(q,N[0])>=.65))return 0;for(const q of Q){const x=N.some(t=>ffMatch(q,t)>=.65),y=A.some(t=>ffMatch(q,t)>=.65);if(!x&&!y)return 0;if(x)n=1;if(y&&!x)a=1}return n&&a?3.4:0}
const ffAls=x=>x&&x.al?String(x.al).split(';').filter(a=>a.trim()):[];
/* готовое выше сухого и сырого, если про сырое не спросили: «гречка» это 110 ккал, а не 330 */
const FF_RAW=/(^|[^а-я])(сух|сыро[йе]|сыра[яй])/;
const ffRaw=x=>(FF_RAW.test(ffNorm(x.n))&&!/^вино/i.test(x.n))||(typeof FOOD_RAW!=='undefined'&&FOOD_RAW.has(x.n));
function ffFull(Q,L,typo,ex){const ask=ex||Q.some(q=>/^(сух|сыр(ой|ая|ое|ые|ую|ого)$)/.test(q.w)),out=[];
 L.forEach((x,i)=>{let r=ffLine(Q,ffTok(x.n,ex),typo);ffAls(x).forEach(a=>{const T=ffTok(a,ex),v=ffLine(Q,T,typo,1)||(Q.length>1&&!typo?ffBoth(Q,ffTok(x.n,ex),T):0);if(v>r)r=v});if(r>0){if(!ask&&ffRaw(x))r-=.4;out.push({x,i,r})}});return out}
/* точного нет: то же главное слово с другими подробностями («омлет с сыром» покажет омлеты) */
function ffNear(q,Q,L){const after=new Set(),raw=ffNorm(q).split(/[^a-zа-я0-9]+/);raw.forEach((w,i)=>{if(/^(с|со|из|в|на|под|по|без|для)$/.test(w))after.add(raw[i+1])});
 for(const h of Q){if(after.has(h.w)||FF_ADJ.test(h.w)||/\d/.test(h.w)||h.w.length<3)continue;const out=[];
  L.forEach((x,i)=>{const T=ffTok(x.n),v=T[0]?ffMatch(h,T[0]):0;if(v<.9)return;out.push({x,i,r:v+Q.filter(z=>T.some(t=>ffMatch(z,t)>=.65)).length-(ffRaw(x)?.2:0)})});if(out.length)return out}return[]}
/* поиск: L — позиции {n, al}, o.add(x) — прибавка своим и избранным, o.ex — упражнения (без слов-замен еды), o.soft:false — без «похожего».
   Ответ — массив позиций по убыванию точности; у него soft: 0 точный, 1 только похожее, 2 нашлось с поправкой на опечатку */
function ffFind(q,L,o){o=o||{};const n=ffNorm(q).trim(),done=(R,soft)=>{if(o.add)R.forEach(e=>{e.r+=o.add(e.x)||0});const a=R.sort((a,b)=>b.r-a.r||a.i-b.i).map(e=>e.x);a.soft=soft||0;return a};
 if(!n)return done([]);if(n.length===1)return done(L.map((x,i)=>({x,i,r:ffNorm(x.n).startsWith(n)?1:0})).filter(e=>e.r));
 const mk=t=>ffTok(t,o.ex).map(z=>{const c={w:z.w,s:z.s};if(!o.ex&&z.w.length>=4&&z.s[0]!=='#'){const pre=new Set();FF_SY.forEach((v,k)=>{if(k.startsWith(z.w))pre.add(v)});if(pre.size)c.pre=pre}return c});/* слово не дописали: «картош» */
 const Q=mk(q);if(!Q.length)return done([]);const V=[Q];if(/[a-z]/.test(n))V.push(mk(ffLat(n)));const one=Q.map(z=>z.w).join('');if(Q.length>1)V.push(mk(one));
 for(const typo of o.typo===false?[0]:[0,1]){for(const v of V){const R=ffFull(v,L,typo,o.ex);if(R.length)return done(R,typo?2:0)}
  /* слитно вместо раздельно: «хотдог», «чокопай» */
  if(!typo&&one.length>=5){const R=[];L.forEach((x,i)=>{if([x.n].concat(ffAls(x)).some(t=>ffTok(t,o.ex).map(z=>z.w).join('')===one))R.push({x,i,r:1})});if(R.length)return done(R)}}
 return Q.length>1&&o.soft!==false?done(ffNear(q,Q,L),1):done([])}
