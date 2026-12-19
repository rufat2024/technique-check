/* Маленькое окно тренировки поверх других приложений: пульс, таймер, что сейчас.
   Включается в настройках; окно появляется, когда во время тренировки уходишь в другое приложение. */
const PIP={on:false,sent:null,sup:null,t:null};
const pipPlug=()=>window.Capacitor&&Capacitor.Plugins&&Capacitor.Plugins.Pip||null;
function pipWant(){return!!(S.settings.pip&&S.active)}
async function pipSync(){const P=pipPlug();if(!P)return;const w=pipWant();if(w===PIP.sent)return;PIP.sent=w;try{const r=await P.set({on:w});PIP.sup=!!r.supported}catch(e){}}
/* что показывать: идёт велотренажёр, отдых, подход или пауза между ними */
function pipInfo(){const a=S.active;if(!a)return{t:'Тренировка закончена',big:'',sub:'нажми, чтобы открыть'};const tx=id=>{const o=$(id);return o?o.textContent.trim():''};
 if($('bk').classList.contains('on')&&(bike.run||bike.paused))return{ex:EX(a.ex[bike.item]?a.ex[bike.item].id:'bike').n,t:tx('bkPhase'),big:tx('bkLeft'),sub:tx('bkTotal'),c:$('bkPhase').style.color||'#c8f04a'};
 if($('rest').classList.contains('on')&&rest.end>Date.now()){const nx=curSet();return{ex:nx?EX(a.ex[nx[0]].id).n:'',t:'Отдых',big:fmt(Math.ceil((rest.end-Date.now())/1000)),sub:nx?'дальше: '+EX(a.ex[nx[0]].id).n:'',c:'#7cc4ff'}}
 if(typeof SR!=='undefined'&&SR&&a.ex[SR.i]){const e=a.ex[SR.i];return{ex:EX(e.id).n,t:'Подход',big:tx('srT')||'идёт',sub:'подход '+(SR.j+1)+' из '+e.sets.length,c:'#c8f04a'}}
 const nx=curSet();return{ex:nx?EX(a.ex[nx[0]].id).n:'',t:nx?'Дальше':'Все подходы сделаны',big:fmt((Date.now()-a.start)/1000),sub:'время тренировки',c:'#fff'}}
function pipDraw(){let o=$('pipv');if(!o){o=document.createElement('div');o.id='pipv';document.body.appendChild(o)}const i=pipInfo(),hr=typeof HR!=='undefined'&&HR.bpm&&Date.now()-HR.at<20000?HR.bpm:0;
 o.innerHTML=`${i.ex?`<div class="pve">${esc(i.ex)}</div>`:''}<div class="pvt"><i style="background:${i.c&&i.c!=='#fff'?i.c:'var(--acc)'}"></i>${esc(i.t||'')}</div><div class="pvr"><b class="pvb">${esc(i.big||'')}</b>${hr?`<span class="pvh">❤ ${hr}</span>`:''}</div><div class="pvs">${esc(i.sub||'')}</div>`}
function pipMode(on){PIP.on=on;clearInterval(PIP.t);let o=$('pipv');if(on){pipDraw();$('pipv').classList.add('on');PIP.t=setInterval(pipDraw,400)}else if(o)o.classList.remove('on');try{if(typeof dbgLog==='function')dbgLog('экран',on?'мини-окно открыто':'мини-окно закрыто')}catch(e){}}
window.addEventListener('pipmode',e=>pipMode(!!(e.detail&&e.detail.on)));
setInterval(pipSync,2000);
/* строка в настройках тренировки */
{const rs=renderSet;renderSet=function(){rs();try{const c=$('coRow');if(!c||$('pipRow'))return;const d=document.createElement('button');d.className='srow';d.id='pipRow';d.style.cssText='width:100%;text-align:left';
  d.innerHTML=`<div class="sp">Мини-окно поверх других приложений<div class="mut xs">${pipPlug()?'во время тренировки открыл видео или другое приложение, а таймер и пульс остаются в маленьком окне; нажатие на окно возвращает сюда':'работает в приложении на телефоне'}</div></div><span class="tg ${S.settings.pip?'on':''}" id="pipTg"></span>`;
  d.onclick=()=>{S.settings.pip=!S.settings.pip;save();$('pipTg').classList.toggle('on',!!S.settings.pip);PIP.sent=null;pipSync();toast(S.settings.pip?'Мини-окно включено: появится, когда уйдёшь из приложения во время тренировки':'Мини-окно выключено')};c.after(d)}catch(e){}}}
