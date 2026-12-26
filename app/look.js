/* ===== 6.28: удобство для всех окон сразу =====
   Экранный диктор: переключатели с именем и состоянием, выбранные вкладки, фокус в открытой шторке.
   Строка с одним переключателем нажимается целиком. Перед первым запросом камеры один раз объясняем, зачем она. */

/* ---------- переключатели и вкладки ---------- */
{const put=(e,k,v)=>{if(e.getAttribute(k)!==v)e.setAttribute(k,v)};
 const pass=()=>{document.querySelectorAll('.tg').forEach(b=>{const r=b.closest('.srow'),sp=r&&r.querySelector('.sp');put(b,'role','switch');put(b,'aria-checked',b.classList.contains('part')?'mixed':String(b.classList.contains('on')));
   if(!b.getAttribute('aria-label')||b.getAttribute('aria-label')==='переключить'){const n=sp&&[...sp.childNodes].map(x=>x.textContent.trim()).find(x=>/[а-яёa-z]/i.test(x));if(n)put(b,'aria-label',n)}
   if(r&&r.tagName!=='BUTTON'&&!r.dataset.go)r.classList.toggle('tap',r.querySelectorAll('.tg').length===1&&b.parentNode===r)});
  document.querySelectorAll('nav button').forEach(b=>{if(b.classList.contains('on'))put(b,'aria-current','page');else b.removeAttribute('aria-current')});
  document.querySelectorAll('.seg button,.tabs button').forEach(b=>put(b,'aria-pressed',String(b.classList.contains('on'))))};
 let q=0;const run=()=>{if(!q)q=requestAnimationFrame(()=>{q=0;try{pass()}catch(e){}})};new MutationObserver(run).observe(document.body,{childList:true,subtree:true});run();
 document.addEventListener('click',e=>{setTimeout(run,60);const r=e.target.closest&&e.target.closest('.srow.tap');if(!r||e.target.closest('button,a,input,select,textarea,label,summary,.tg'))return;/* .tg: сам тумблер уже нажат, второе нажатие вернуло бы его обратно */const b=r.querySelector('.tg');if(b&&!b.disabled)b.click()})}

/* ---------- фокус в шторке ---------- */
/* открылась: фокус на заголовок, диктор читает окно, а не страницу под ним; закрылась: обратно на кнопку, с которой открыли */
{let back=null;const sh=sheet,cl=closeSheet;
 sheet=function(){const was=$('sheet').classList.contains('on'),a=document.activeElement;if(!was)back=a&&a.tagName==='BUTTON'?a:null;const r=sh.apply(this,arguments),el=$('sheetIn'),h=el.querySelector('h1,h2,h3,b');
  if(h)$('sheet').setAttribute('aria-label',h.textContent.trim().slice(0,80));else $('sheet').removeAttribute('aria-label');
  if(!el.contains(document.activeElement)){const f=h||el;f.tabIndex=-1;f.style.outline='none';f.focus({preventScroll:true})}return r};
 closeSheet=function(){const r=cl.apply(this,arguments);if(!$('sheet').classList.contains('on')){const b=back;back=null;if(b&&b.isConnected&&b.getClientRects().length)b.focus({preventScroll:true})}return r}}

/* ---------- зачем камера ---------- */
/* один раз на телефоне и только там, где запрос правда появится: доступ ещё не дан. Окно, из которого спросили, остаётся на месте */
function camWhy(){let seen=!pmPlug()||PM.st.cam==='granted'||!!window.T_NOASK;try{seen=seen||localStorage.getItem('podhod-camwhy')==='1'}catch(e){}if(seen)return Promise.resolve(true);
 return new Promise(res=>{const form=$('sheet').classList.contains('on')?$('sheetIn'):null,top=form?form.scrollTop:0;let yes=false;
  sheet(`<h2>📷 Зачем нужна камера</h2><div>Она считает повторы и подсказывает ошибки в технике. Ещё ей можно снять еду, чтобы посчитать калории.</div><div class="mut sm" style="margin-top:10px">Видео тренировки разбирается прямо в телефоне: никуда не отправляется и не сохраняется. Фото еды уходит в твоё облако, только если ты сам его снял.</div><div class="mut sm" style="margin-top:10px">Дальше телефон спросит разрешение. Без камеры всё остальное тоже работает.</div><button class="btn" id="cwY" style="margin-top:16px">Понятно, дальше</button><button class="btn sec" data-close style="margin-top:10px">Не сейчас</button>`,el=>{el.querySelector('#cwY').onclick=()=>{yes=true;closeSheet()}});
  try{localStorage.setItem('podhod-camwhy','1')}catch(e){}
  sheetOff(()=>{if(form){$('sheetIn').replaceWith(form);$('sheet').classList.add('on');form.scrollTop=top}res(yes)})})}
{const ask0=pmAsk;pmAsk=async function(k){if(k==='cam'&&!(await camWhy()))return false;return ask0.apply(this,arguments)};
 const oc=openCheck;openCheck=function(){const a=arguments;camWhy().then(y=>{if(y)oc.apply(this,a)})}}
