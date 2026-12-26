/* NookFit 6.33: кто отвечает. Главный везде ИИ NookFit (aichat.js), свой ИИ по MCP — второй вариант рядом.
   S.settings.aiBy: 'own' — человек переключил просьбы на своего ИИ, иначе наш. S.settings.aiTask[k]===false — в настройках MCP снята галочка,
   и это дело своему ИИ не предлагается. Что свой ИИ видит и меняет, как и раньше решают галочки «Доступ ИИ». */
/* ключ, название, номер просьбы в AI_ASK, вопрос нашему ИИ */
const AIW=[['week','Разбирать неделю',0,'Разбери мою неделю: что хорошо, что плохо и что сделать дальше?'],
 ['plan','Изучать и править план',1,'Посмотри мой план тренировок: что в нём поправить под мою цель, инвентарь и восстановление?'],
 ['photo','Помогать с едой по фото и словами',2,''],['eat','Подсказывать, что съесть',3,'Что мне съесть на ужин с учётом сегодняшнего дневника и моей нормы?']];
const aiwOk=k=>(S.settings.aiTask||{})[k]!==false,aiwAny=()=>AIW.some(t=>aiwOk(t[0]));
/* встроенный ИИ выключен на сервере: остаётся свой */
const aiwBy=()=>typeof CH==='object'&&CH.on===false?'own':S.settings.aiBy==='own'&&aiwAny()?'own':'nf';
const aiwName=()=>S.settings.aiApp&&S.settings.aiApp!=='other'&&AI_APP[S.settings.aiApp]?AI_APP[S.settings.aiApp][0]:'Мой ИИ';
function aiwSeg(){if(!aiwAny()||CH.on===false)return'';const b=aiwBy();return`<div class="seg aiws" role="group" aria-label="Кто отвечает">${[['nf','✦ ИИ NookFit'],['own',esc(aiwName())]].map(([k,n])=>`<button data-aiby="${k}" class="${b===k?'on':''}" aria-pressed="${b===k}">${n}</button>`).join('')}</div>`}
/* просьбы своему ИИ: только отмеченные */
const aiwOwn=()=>{const L=AIW.filter(t=>aiwOk(t[0])),k=S.settings.aiApp;return`<div class="row wrapf" style="gap:8px;margin-top:10px">${L.map(t=>`<button class="chip aiq" data-aiq="${t[2]}">${AI_ASK[t[2]][0]} ${AI_ASK[t[2]][1]}</button>`).join('')}</div><div class="mut xs" style="margin-top:8px">${L.length?k&&AI_APP[k]?`Откроется новый чат (${AI_APP[k][0]}) с готовым текстом.`:'Откроется чат твоего ИИ с готовым текстом.':'Все дела со своего ИИ сняты в «Облако и ИИ».'} <button class="lnk" data-aipick="1" style="font-size:12px">${k?'Сменить ИИ':'Выбрать ИИ'}</button> · <button class="lnk" data-aiwset style="font-size:12px">Настроить</button></div>`};
const aiwNf=()=>`<button class="btn" data-openchat style="margin-top:10px">✦ Спросить ИИ</button><div class="row wrapf" style="gap:8px;margin-top:10px">${AIW.map(t=>`<button class="chip aiq" data-ain="${t[0]}">${AI_ASK[t[2]][0]} ${AI_ASK[t[2]][1]}</button>`).join('')}</div>`;
aiAsks=function(){return`<div class="aiw">${aiwSeg()}${aiwBy()==='own'?aiwOwn():aiwNf()}</div>`};
/* окно «Свой ИИ» из чата показывает те же отмеченные дела */
chOther=function(){sheet(`<h2>Свой ИИ</h2><div class="mut sm">Просьба откроется в твоём приложении. Чтобы оно видело записи, подключи его в «Облако и ИИ».</div>${aiwOwn()}<button class="btn sec" data-close style="margin-top:14px">Закрыть</button>`)};
/* готовый вопрос нашему ИИ. Согласия или входа ещё нет: вопрос ждёт в поле ввода */
function aiwAsk(k){const t=AIW.find(x=>x[0]===k);if(!t)return;closeSheet();if(k==='photo'){FD=today();return foodSnapStart()}openChat();if(syncOn()&&CH.ok&&CH.on!==false&&!CH.run)chSend(t[3]);else{CH.draft=t[3];chDraw()}}
document.addEventListener('click',e=>{const c=e.target.closest?s=>e.target.closest(s):()=>null;let b;
 if((b=c('[data-aiby]'))){S.settings.aiBy=b.dataset.aiby;save();const w=b.closest('.aiw');if(w)w.outerHTML=aiAsks();const n=document.querySelector('.aiw [data-aiby="'+S.settings.aiBy+'"]');if(n)n.focus({preventScroll:true})}
 else if((b=c('[data-ain]')))aiwAsk(b.dataset.ain);
 else if((b=c('[data-aiwt]'))){const k=b.dataset.aiwt,on=!aiwOk(k);S.settings.aiTask=Object.assign({},S.settings.aiTask,{[k]:on});save();b.classList.toggle('on',on);b.setAttribute('aria-checked',on)}
 else if(c('[data-aiwset]'))chShare()});
/* «Облако и ИИ»: чем помогает свой ИИ, рядом с адресом MCP и доступами */
{const f=renderCloud;renderCloud=function(){const r=f.apply(this,arguments);if(syncOn()&&!$('aiwBox')){const h=[...document.querySelectorAll('#cloudBox h3')].find(x=>x.textContent==='Доступ ИИ');if(h)h.insertAdjacentHTML('beforebegin',`<div id="aiwBox"><h3 style="margin-top:16px">Чем помогает мой ИИ</h3><div class="mut xs">Главный в приложении ИИ NookFit. Отмеченное можно поручить и своему ИИ по MCP: рядом с просьбой появится выбор, кого спросить.</div>${AIW.map(t=>`<div class="srow"><div class="sp">${t[1]}</div><button class="tg ${aiwOk(t[0])?'on':''}" data-aiwt="${t[0]}" role="switch" aria-checked="${aiwOk(t[0])}" aria-label="${t[1]}"></button></div>`).join('')}</div>`)}return r}}
