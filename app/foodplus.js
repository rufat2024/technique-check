/* Окно «Что съел» и справочник: фото и избранное в карточке позиции, крестик и стрелки у чисел,
   признаки привычек (алкоголь, энергетик, газировка, сладкое, фастфуд) у позиций */
const HB_TAG=['alc','energy','soda','sweet','fast'];
const HB_SWEET=/(?<!печ[её]ночный )торт(?!ил|ел)|(?<![а-яё])ирис(?![а-яё])|леденц|бисквит|эклер|тирамису|хворост|чурчхел|кюнефе|кнафе|(?<![а-яё])гата(?![а-яё])|кулич|желе фрукт|кукурузные палочки|гематоген|подушечки с|фруктовый л[её]д|конфет|шоколад|печенье|печенья|(?<![а-яё])морожен|(?<![а-яё])сахар(а|у|ом)?(?![а-яё])|сахарн[а-яё]+ (вата|пудра)|пирожн|вафл|зефир|халва|варень|сгущ|пончик|мармелад|пахлав|чизкейк|маффин|брауни|чоко-?пай|козинак|эскимо|булочка с корицей|пряник|чак-чак|лукум|парварда|нишалд|нават|сумаляк|шарлотк|пирожок сладк|батончик мюсли|творожная масса сладк|сырок глаз|творожок фрукт/i;
/* «Чай без сахара», «Кола зеро»: слово «сахар» есть, а сахара нет */
function hbAuto(n){n=String(n||'');const o=[],no=/без (добавления |добавленного )?сахара|несладк|zero|зеро|протеинов/i.test(n);for(const k of['alc','energy','soda','fast'])if(HB_BAD[k][2].test(n)&&!(k==='soda'&&(no||/лайт/i.test(n))))o.push(k);if(!no&&HB_SWEET.test(n))o.push('sweet');return o}
/* признаки записи дневника: свои у записи, иначе из справочника, иначе по названию */
function hbOf(i){if(Array.isArray(i.hb))return i.hb;const r=refState().find(x=>fnorm(x.n)===fnorm(i.n));if(r&&Array.isArray(r.hb))return r.hb;return hbAuto(i.n)}
const hbSame=(a,b)=>a.length===b.length&&a.every(k=>b.includes(k));
function hbChips(id,sel){return`<div class="row wrapf" id="${id}" style="gap:6px">${HB_TAG.map(k=>`<button class="chip ${sel.includes(k)?'on bad':''}" data-fhb="${k}">${HB_BAD[k][0]} ${k==='sweet'?'Сладкое':k==='soda'?'Газировка':HB_BAD[k][1]}</button>`).join('')}</div>`}
const hbSel=box=>[...box.querySelectorAll('[data-fhb].on')].map(b=>b.dataset.fhb);
function hbSetRef(name,sel){let r=refState().find(x=>fnorm(x.n)===fnorm(name));if(!r){const b=refGet(name);if(!b||hbSame(sel,hbAuto(name)))return;r={id:uid(),n:b.n,k:b.k,p:b.p,f:b.f||0,c:b.c||0,g:b.g||100,kind:b.kind};refState().unshift(r)}
 if(Array.isArray(r.hb)?hbSame(r.hb,sel):hbSame(sel,hbAuto(name)))return;r.hb=sel;r.ts=Date.now();save()}
/* крестик очистки и стрелки ±1 у числовых полей */
function nbWrap(root){root.querySelectorAll('input[type=number]').forEach(i=>{if(i.parentElement.classList.contains('nbx'))return;const g=i.closest('.grid3');if(g)g.className='grid2';const w=document.createElement('div');w.className='nbx';i.parentNode.insertBefore(w,i);w.appendChild(i);
 w.insertAdjacentHTML('beforeend','<button type="button" class="nbc" data-nb="x" aria-label="Очистить">✕</button><span class="nbs"><button type="button" data-nb="1" aria-label="Больше">▲</button><button type="button" data-nb="-1" aria-label="Меньше">▼</button></span>')})}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-nb]');if(!b)return;e.preventDefault();const i=b.closest('.nbx').querySelector('input');if(b.dataset.nb==='x'){i.value='';i.focus()}else{const v=parseFloat(String(i.value).replace(',','.'))||0;i.value=Math.max(0,Math.round(v)+(+b.dataset.nb))}
 i.dispatchEvent(new Event('input',{bubbles:true}))});
{const fe0=foodEdit;foodEdit=function(k,pre){const x=foodDay(FD);const it0=k>=0?x.items[k]:null;fe0(k,pre);const el=$('sheetIn'),ok=el.querySelector('#feOk');if(!ok)return;
  /* калории рядом с белками: четыре поля в две колонки, у каждого крестик и стрелки */
  const K=el.querySelector('#feK'),g3=el.querySelector('#feP').closest('.grid3');if(K&&g3){const d=document.createElement('div');const lb=K.previousElementSibling;g3.insertBefore(d,g3.firstChild);if(lb&&lb.tagName==='LABEL')d.appendChild(lb);d.appendChild(K)}
  nbWrap(el);
  let touched=!!(it0&&Array.isArray(it0.hb));ok.insertAdjacentHTML('beforebegin',`<label class="f">Считать в привычках как</label>${hbChips('feHb',it0?hbOf(it0):[])}<div class="mut xs" style="margin-top:6px">Отмеченное попадёт в «Привычки» за этот день. Запомнится для этой позиции.</div>`);
  const HB=el.querySelector('#feHb');HB.addEventListener('click',e=>{const b=e.target.closest('[data-fhb]');if(!b)return;e.stopPropagation();touched=true;b.classList.toggle('on');b.classList.toggle('bad')});
  const hbAutoSet=()=>{if(touched)return;const s=hbOf({n:el.querySelector('#feN').value});HB.querySelectorAll('[data-fhb]').forEach(b=>{const on=s.includes(b.dataset.fhb);b.classList.toggle('on',on);b.classList.toggle('bad',on)})};
  el.querySelector('#feN').addEventListener('input',hbAutoSet);
  /* карточка выбранной позиции: фото из справочника, вид, звёздочка избранного */
  const PB=el.querySelector('#fePor'),SL=el.querySelector('#feStar').closest('label');
  const card=()=>{const c=PB.querySelector('.card');SL.classList.toggle('hidden',!!c);if(!c){return}nbWrap(c);if(c.dataset.fp)return;c.dataset.fp=1;const n=c.querySelector('b').textContent,r=refGet(n),ph=refPh(n),kd=FR_KIND[refKindOf(n)]||FR_KIND.p,ic=c.querySelector('.sgi');
   if(ic){if(ph)ic.outerHTML=`<img class="fpph" src="${ph}" alt="">`;else{ic.textContent=kd[0];ic.removeAttribute('data-art')}}
   const row=c.querySelector('.row');row.insertAdjacentHTML('beforeend',`<button type="button" class="fpst" data-fpst aria-label="Избранное"></button>`);const st=row.querySelector('[data-fpst]');const CB=el.querySelector('#feStar');const drawSt=()=>{const on=refStarred(n)||CB.checked;st.textContent=on?'★':'☆';st.classList.toggle('on',on)};drawSt();
   st.onclick=e=>{e.stopPropagation();if(refStarred(n)){refStarTg(n);CB.checked=false;toast('Убрано из избранного')}else{CB.checked=!CB.checked;if(CB.checked)toast('Попадёт в избранное при сохранении')}drawSt()};
   row.insertAdjacentHTML('afterend',`<div class="fpbd"><span>${kd[0]} ${kd[1]}</span>${r&&r.my?`<span>${r.edited?'изменено тобой':'моя позиция'}</span>`:''}${r&&r.g?`<span>порция ${r.g} ${refKindOf(n)==='n'?'мл':'г'}</span>`:''}</div>`);hbAutoSet()};
  new MutationObserver(card).observe(PB,{childList:true});card();
  /* список найденного: миниатюра и звёздочка избранного */
  const R=el.querySelector('#feRes');const rows=()=>{R.querySelectorAll('[data-fr]:not([data-fp])').forEach(b=>{b.dataset.fp=1;const t=b.querySelector('b');const n=t.textContent.replace(/^★ /,'');const ph=refPh(n),kd=FR_KIND[refKindOf(n)]||FR_KIND.p;t.textContent=n+(refStarred(n)?' ★':'');b.insertAdjacentHTML('afterbegin',ph?`<img class="fpmi" src="${ph}" alt="">`:`<span class="fpmi">${kd[0]}</span>`)})};new MutationObserver(rows).observe(R,{childList:true,subtree:true});rows();
  const save0=ok.onclick;ok.onclick=function(){const sel=hbSel(HB),ids=new Set(x.items.map(i=>i.id));save0.apply(this,arguments);if($('sheet').classList.contains('on'))return;const z=it0||x.items.find(i=>!ids.has(i.id));if(!z)return;
   hbSetRef(z.n,sel);if(hbSame(sel,hbOf({n:z.n})))delete z.hb;else z.hb=sel;save();renderFood()}}}
{const re0=refEdit;refEdit=function(name){re0(name);const el=$('sheetIn'),ok=el.querySelector('#reOk');if(!ok)return;nbWrap(el);const n0=el.querySelector('#reN').value;
  ok.insertAdjacentHTML('beforebegin',`<label class="f">Считать в привычках как</label>${hbChips('reHb',n0?hbOf({n:n0}):[])}`);const HB=el.querySelector('#reHb');let touched=!!n0;
  HB.onclick=e=>{const b=e.target.closest('[data-fhb]');if(!b)return;touched=true;b.classList.toggle('on');b.classList.toggle('bad')};
  el.querySelector('#reN').addEventListener('input',()=>{if(touched)return;const s=hbAuto(el.querySelector('#reN').value);HB.querySelectorAll('[data-fhb]').forEach(b=>{const on=s.includes(b.dataset.fhb);b.classList.toggle('on',on);b.classList.toggle('bad',on)})});
  const s0=ok.onclick;ok.onclick=function(){const sel=hbSel(HB),r=s0.apply(this,arguments);if(r)hbSetRef(r.n,sel);return r}}}
{const rc0=refCard;refCard=function(name){rc0(name);const k=$('sheetIn').querySelector('#rcKind');if(!k)return;const s=hbOf({n:name});if(s.length)k.insertAdjacentHTML('afterend',`<div class="fpbd" id="rcHb" style="justify-content:center;margin-top:8px">${s.map(q=>`<span style="color:var(--bad)">${HB_BAD[q][0]} ${q==='sweet'?'Сладкое':q==='soda'?'Газировка':HB_BAD[q][1]}</span>`).join('')}</div>`)}}

/* настройки питания: сколько позиций показывать в «Часто ем» и какие именно */
function foodSetCard(){const f=foodState(),n=S.settings.favN||10,hide=f.favHide||[];return`<div class="card" id="foodSetCard"><h3>Питание</h3><div class="mut sm" style="margin-top:8px">Сколько показывать в «Часто ем»</div><div class="seg" style="margin-top:6px">${[5,10,15,20,99].map(v=>`<button data-favn="${v}" class="${v===n?'on':''}">${v===99?'Все':v}</button>`).join('')}</div>
 <div class="mut sm" style="margin-top:12px">Что показывать: нажми, чтобы скрыть или вернуть</div><div class="row wrapf" style="gap:6px;margin-top:6px">${f.fav.length?f.fav.filter((q,i)=>i<30||hide.includes(q.n)).map(q=>`<button class="chip ${hide.includes(q.n)?'':'on'}" data-favh="${esc(q.n)}">${esc(q.n)}</button>`).join(''):'<span class="mut sm">Список появится, когда запишешь еду.</span>'}</div></div>`}
document.addEventListener('click',e=>{let b=e.target.closest&&e.target.closest('[data-favn]');if(b){S.settings.favN=+b.dataset.favn;save();renderSet();return}b=e.target.closest&&e.target.closest('[data-favh]');if(b){const f=foodState();f.favHide=f.favHide||[];const n=b.dataset.favh,i=f.favHide.indexOf(n);if(i>=0)f.favHide.splice(i,1);else f.favHide.push(n);save();renderSet()}});
