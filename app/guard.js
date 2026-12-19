/* Разумные границы для чисел: поле не принимает бессмыслицу (возраст 999, жир 150 %, −10 см).
   Правило берётся из подписи поля (единицы), чтобы работало во всех окнах сразу. */
const NG_W=w=>new RegExp('(?<![а-яёa-z])(?:'+w+')(?![а-яёa-z])','i');
const NG_RULES=[[/возраст/i,10,100],[NG_W('лет'),10,100],[/рост/i,100,250],[/пульс/i,30,230],[NG_W('уд'),30,230],[/шаг/i,0,100000],[/ккал|калори/i,0,10000],[NG_W('мл'),0,5000],[/вода/i,0,5000],[/%|процент/i,0,75],
 [/повт/i,0,600],[/подход/i,1,30],[NG_W('км'),0,300],[/дистанц/i,0,300],[NG_W('мин'),0,1440],[/минут|длительн/i,0,1440],[NG_W('сек|с'),0,3600],[/отдых/i,0,3600],[NG_W('кг'),0,500],[/вес|блин|гриф|гантел/i,0,500],[NG_W('см'),0,300],[/талия|обхват|грудь|бёдра|бедро|шея|бицепс/i,0,300],
 [/белок|белки|жир|углевод|порци|грамм/i,0,5000],[NG_W('г'),0,5000]];
const NG_ID={pA:[10,100],pH:[100,250],gw:[30,300],iR:[0,300],iW:[0,500],iS:[1,30],iRe:[0,3600],coLo:[40,220],coHi:[40,220],bkKm:[0,300],hgS:[0,100000],fgK:[800,10000],fgW:[0,10000]};
function ngLabels(el){const a=[];if(el.getAttribute('aria-label'))a.push(el.getAttribute('aria-label'));const add=x=>{if(x&&x.textContent&&x.textContent.trim()&&x.textContent.length<70)a.push(x.textContent)};let p=el.previousElementSibling;if(p&&/LABEL|SPAN|DIV|B/.test(p.tagName))add(p);add(el.closest('label'));
 const par=el.parentElement;if(par){const ps=par.previousElementSibling;if(ps&&ps.matches&&ps.matches('label,.f'))add(ps);const q=par.querySelectorAll('label,.f');if(q.length===1)add(q[0])}
 if(el.placeholder&&/[а-яё]/i.test(el.placeholder))a.push(el.placeholder);return a}
function ngLabel(el){return ngLabels(el).join(' ')}
function ngRange(el){if(el.dataset.ngr){const q=el.dataset.ngr.split(',');return[+q[0],+q[1]]}if(el.id&&NG_ID[el.id])return NG_ID[el.id];const dk=el.dataset.k||el.dataset.ob||'';if(dk==='weight')return[20,400];if(dk==='fat')return[2,70];if(dk==='age')return[10,100];if(dk==='height')return[100,250];if(dk==='goalW'||dk==='goalWeight')return[30,300];for(const t of ngLabels(el))for(const r of NG_RULES)if(r[0].test(t))return[r[1],r[2]];return[0,100000]}
function ngIsNum(el){return el&&el.tagName==='INPUT'&&(el.type==='number'||/numeric|decimal/.test(el.getAttribute('inputmode')||''))&&el.type!=='tel'&&!el.dataset.ngOff}
function ngFix(el,full){if(!ngIsNum(el))return;const raw=String(el.value).replace(',','.');if(raw===''||raw==='-')return;const v=parseFloat(raw);if(isNaN(v))return;const[lo,hi]=ngRange(el);
 let n=v;if(n>hi)n=hi;if(full&&n<lo)n=lo;if(n<0)n=Math.max(0,lo);if(n!==v){el.value=String(n);if(typeof toast==='function')toast('Допустимо от '+lo+' до '+hi.toLocaleString('ru-RU'))}}
document.addEventListener('input',e=>ngFix(e.target,false),true);
document.addEventListener('change',e=>{ngFix(e.target,true);const el=e.target;if(el&&el.type==='date'&&el.max&&el.value>el.max){el.value=el.max;if(typeof toast==='function')toast('Дата не может быть в будущем')}},true);
/* перед нажатием кнопок «Сохранить» поправляем все числа в открытом окне: поле могло не потерять фокус */
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('button');if(!b)return;const box=b.closest('#sheetIn,.full,.card')||document;box.querySelectorAll('input').forEach(i=>ngFix(i,true))},true);
