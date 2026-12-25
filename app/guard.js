/* Разумные границы для чисел. Поле ничего не подменяет молча: неверное число подсвечивается,
   под полем пишется допустимый диапазон, а кнопка сохранения не срабатывает, пока не исправишь.
   Правило берётся из подписи поля (единицы), чтобы работало во всех окнах сразу. */
const NG_W=w=>new RegExp('(?<![а-яёa-z])(?:'+w+')(?![а-яёa-z])','i');
const NG_RULES=[[/шаг веса|прибавк/i,0.25,20],[/возраст/i,10,100],[NG_W('лет'),10,100],[/рост/i,100,250],[/пульс/i,30,230],[NG_W('уд'),30,230],[/ккал|калори/i,0,5000],[/шаг/i,1000,50000],[/вода/i,500,6000],[NG_W('мл'),0,3000],[/%|процент/i,3,60],
 [/отдых/i,0,900],[/секунд/i,1,3600],[/повт/i,1,200],[/подход/i,1,20],[NG_W('км'),0,200],[/дистанц/i,0,200],[NG_W('мин'),0,600],[/минут|длительн/i,0,600],[/отдых/i,0,900],[NG_W('сек|с'),0,3600],[/целев/i,20,300],[NG_W('кг'),0,300],[/вес|блин|гриф|гантел/i,0,300],
 [/талия|обхват|грудь|бёдра|бедро|шея|бицепс|плечи|предплечье|голень/i,15,250],[NG_W('см'),15,250],
 [/белок|белки/i,0,400],[/жир/i,0,300],[/углевод/i,0,1000],[/порци|грамм/i,0,5000],[NG_W('г'),0,5000]];
const NG_ID={pA:[10,100],pH:[100,250],gw:[20,300],qwV:[20,300],iSt:[0.25,20],iW:[0,500],iS:[1,20],iRe:[0,900],heDur:[1,600],coLo:[40,220],coHi:[40,220],bkKm:[0,200],hgS:[1000,50000],fgK:[800,6000],fgW:[500,6000],fgP:[20,400],fgF:[10,300],fgC:[0,1000],
 feK:[0,5000],feP:[0,500],feF:[0,500],feC:[0,1000],reK:[0,5000],reP:[0,500],reF:[0,500],reC:[0,1000],heKc:[0,5000]};
const NG_REQ=['pA','pH','heDur'];
function ngLabels(el){const a=[];if(el.getAttribute('aria-label'))a.push(el.getAttribute('aria-label'));const add=x=>{if(x&&x.textContent&&x.textContent.trim()&&x.textContent.length<70)a.push(x.textContent)};let p=el.previousElementSibling;if(p&&/LABEL|SPAN|DIV|B/.test(p.tagName))add(p);add(el.closest('label'));
 const par=el.parentElement;if(par){const ps=par.previousElementSibling;if(ps&&ps.matches&&ps.matches('label,.f'))add(ps);const q=par.querySelectorAll('label,.f');if(q.length===1)add(q[0])}
 if(el.placeholder&&/[а-яё]/i.test(el.placeholder))a.push(el.placeholder);return a}
function ngLabel(el){return ngLabels(el).join(' ')}
function ngRange(el){if(el.dataset.ngr){const q=el.dataset.ngr.split(',');return[+q[0],+q[1]]}if(el.id&&NG_ID[el.id])return NG_ID[el.id];const dk=el.dataset.k||el.dataset.ob||'';if(dk==='weight')return[20,300];if(dk==='fat')return[3,60];if(dk==='age')return[10,100];if(dk==='height')return[100,250];if(dk==='goalW'||dk==='goalWeight')return[20,300];
 for(const t of ngLabels(el))for(const r of NG_RULES)if(r[0].test(t))return[r[1],r[2]];return[0,100000]}
function ngIsNum(el){return el&&el.tagName==='INPUT'&&(el.type==='number'||/numeric|decimal/.test(el.getAttribute('inputmode')||''))&&el.type!=='tel'&&!("ngOff" in el.dataset)}
function ngName(el){const t=(ngLabels(el)[0]||'Число').replace(/\(.*$/,'').replace(/[,:].*$/,'').trim();return t.length>1?t[0].toUpperCase()+t.slice(1):'Число'}
/* проверка одного поля; пустое поле допустимо (обязательность проверяет сама форма) */
function ngBad(el){if(!ngIsNum(el)||el.disabled)return'';if(el.validity&&el.validity.badInput)return ngName(el)+': нужно число';const raw=String(el.value).trim().replace(',','.');if(raw==='')return(NG_REQ.includes(el.id)&&el.dataset.opt==null)||el.dataset.req!=null?ngName(el)+': заполни поле':'';const v=parseFloat(raw);const[lo,hi]=ngRange(el);
 if(isNaN(v))return ngName(el)+': нужно число';if(v<lo||v>hi)return ngName(el)+': от '+lo.toLocaleString('ru-RU')+' до '+hi.toLocaleString('ru-RU');return''}
function ngMark(el){if(!ngIsNum(el))return'';const m=ngBad(el);el.classList.toggle('ngbad',!!m);let h=el._ngh;if(m){if(!h||!h.isConnected){h=document.createElement('div');h.className='nghint';el._ngh=h;(el.closest('.nbx')||el).insertAdjacentElement('afterend',h)}h.textContent=m}else if(h){h.remove();el._ngh=null}return m}
document.addEventListener('input',e=>ngMark(e.target),true);
document.addEventListener('change',e=>{ngMark(e.target);const el=e.target;if(el&&el.type==='date'&&el.max&&el.value>el.max){el.classList.add('ngbad');if(typeof toast==='function')toast('Дата не может быть в будущем')}else if(el&&el.type==='date')el.classList.remove('ngbad')},true);
/* главная кнопка окна («Сохранить», «Дальше», «Готово») не срабатывает, пока в окне есть неверные числа */
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('button');if(!b||!b.classList.contains('btn')||b.classList.contains('sec')||b.classList.contains('out')||b.dataset.close!=null||b.dataset.d!=null||b.dataset.ngSkip!=null)return;
 const box=b.closest('#sheetIn,.full');if(!box)return;const bad=[];box.querySelectorAll('input').forEach(i=>{if(!i.offsetParent)return;const m=ngMark(i);if(m)bad.push(m);if(i.type==='date'&&i.max&&i.value>i.max){i.classList.add('ngbad');bad.push('Дата не может быть в будущем')}});
 if(bad.length){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();if(typeof toast==='function')toast('Проверь: '+bad[0]);const f=box.querySelector('.ngbad');if(f&&f.scrollIntoView)f.scrollIntoView({block:'center'})}},true);
