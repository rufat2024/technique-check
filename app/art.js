/* ===== Картинки: значки, шапка Сводки по состоянию, пустые экраны ===== */
const ART_IC={'⌚':'band','☁':'cloud','⚖':'scale','⚙':'gear','⚡':'bolt','❤':'heart','🫀':'heart','🌙':'moon','🍞':'bread','🎯':'target','🏆':'trophy','🏋':'dumbbell','👟':'shoe','💡':'bulb','💧':'drop','💪':'biceps','📋':'clipboard','📍':'pin','📷':'camera','📸':'photo','🔥':'flame','🚴':'bike','🛌':'bed','🛏':'bed','🥑':'avocado','🥗':'salad','🥩':'steak','🪄':'wand','🍽':'plate','📅':'calendar','🗓':'calendar','⭐':'star','🏁':'flag','🧍':'body','✨':'ai','📊':'chart','🔧':'wrench','⏱':'stopwatch','🌿':'leaf','🍃':'leaf'};
const ART_SP={'🍽':'plate','🏁':'workout','🌙':'sleep','⚖':'scale','📸':'photo','⌚':'devices','📋':'planner','✨':'robot'};
const ART_SEL='.cmpi,.sgi,.tpi,.hci,.ai,.msr>i,.snm i,.qs>span';
function artPass(){document.querySelectorAll(ART_SEL).forEach(e=>{if(e.firstElementChild)return;const n=ART_IC[e.textContent.trim().replace(/️/g,'')];if(!n)return;e.classList.add('icx');e.innerHTML=`<img src="img/ic/${n}.webp" alt="" draggable="false">`});
 document.querySelectorAll('.emp>span').forEach(e=>{if(e.firstElementChild)return;const n=ART_SP[e.textContent.trim().replace(/️/g,'')];if(!n)return;e.innerHTML=`<img src="img/sp/${n}.webp" alt="" draggable="false" style="width:112px;height:112px;display:block;margin:0 auto">`});
 const sb=document.querySelector('#sumPage .sban');if(sb&&!sb.dataset.bn){const k=artBanner();sb.dataset.bn=k;sb.classList.add('sbx');sb.style.backgroundImage=`linear-gradient(90deg,rgba(84,78,210,.94) 0%,rgba(108,92,226,.8) 42%,rgba(132,104,236,.25) 72%,rgba(140,110,240,0) 100%),url(img/bn/${k}.webp)`}}
function artBanner(){const hr=new Date().getHours();let done=false,plan=false,any=false,at=0;try{done=woOn(today()).length>0;plan=!!S.week[dow()]||dpOn(today()).length>0;any=plan||Object.values(S.week||{}).some(Boolean);at=sumAttn().length}catch(e){}
 if(done)return'goal';if(hr<5||hr>=22)return'night';if(at>=3)return'attn';if(hr<10)return'morning';if(hr>=18)return'evening';return plan?'workout':any?'rest':'day'}
{let q=0;const run=()=>{q=0;try{artPass()}catch(e){}};new MutationObserver(()=>{if(!q)q=requestAnimationFrame(run)}).observe(document.body,{childList:true,subtree:true});run()}

/* ===== Жест «потянуть вниз»: обновить данные устройств, сторонние данные и облако ===== */
async function refreshAll(){const p=$('ptr');p.classList.add('spin');p.style.transition='transform .2s';p.style.transform='translateY(8px)';let did=[];const lim=(pr,ms)=>Promise.race([pr,new Promise(r=>setTimeout(()=>r('timeout'),ms))]);const hide=()=>{p.classList.remove('spin');p.style.transition='transform .2s';p.style.transform='translateY(calc(-80px - var(--sat)))'};const guard=setTimeout(hide,20000);
 /* разбор 5.37, NF01: «Обновлено» только для того, что правда обновилось; ошибки называются отдельно */
 const bad=[];
 try{if(typeof hcSync==='function'&&hcState().on){const t0=hcState().last||0;const r=await lim(hcSync(false,true),12000);if(r==='timeout')bad.push('данные здоровья (долго нет ответа)');else if(hcState().noAcc)bad.push('данные здоровья (нет доступа к Health Connect)');else if((hcState().last||0)>t0)did.push('данные здоровья');else bad.push('данные здоровья'+(hcMsg&&hcMsg!=='Обновляю…'?' ('+hcMsg.replace(/^Не получилось прочитать данные: /,'')+')':''))}}catch(e){bad.push('данные здоровья')}
 try{if(typeof pull==='function'&&syncOn()){const r=await lim(pull(),8000);if(r==='timeout')bad.push('облако (долго нет ответа)');else if(r===true&&!syncBad())did.push('облако');else bad.push('облако'+(syncMsg?' ('+syncMsg+')':''))}}catch(e){bad.push('облако')}
 clearTimeout(guard);hide();try{render()}catch(e){if(typeof dbgErr==='function')dbgErr('refresh render: '+(e&&e.message||e))}hide();
 toast((did.length?'Обновлено: '+did.join(', '):bad.length?'':'Обновлено')+(did.length&&bad.length?'. ':'')+(bad.length?'Не обновилось: '+bad.join(', '):''));return did}
{let y0=null,x0=0,dy=0,dx=0,busy=false;const free=()=>!busy&&(document.scrollingElement||document.documentElement).scrollTop<=0&&!WIN.top();const p=$('ptr');
 const back=()=>{if(!busy){p.style.transition='transform .2s';p.style.transform='translateY(calc(-80px - var(--sat)))'}};
 document.addEventListener('touchstart',e=>{y0=free()&&e.touches.length===1?e.touches[0].clientY:null;x0=y0==null?0:e.touches[0].clientX;dy=dx=0},{passive:true});
 /* жест вверх после оттягивания или второй палец: индикатор убирается сразу, иначе он оставался висеть (touchend уже ничего не делал) */
 document.addEventListener('touchmove',e=>{if(y0==null)return;dy=e.touches[0].clientY-y0;dx=Math.abs(e.touches[0].clientX-x0);/* палец ушёл больше вбок, чем вниз: это листание вкладок, а не обновление (отчёт 5.44, R7) */if(dx>12&&dx>dy){y0=null;back();return}if(e.touches.length===1&&dy>8&&free()){p.style.transition='none';p.style.transform=`translateY(${Math.min(70,dy*.5)-60}px) rotate(${dy*2}deg)`}else if(dy<0||e.touches.length>1){y0=null;back()}},{passive:true});
 document.addEventListener('touchcancel',()=>{y0=null;back()},{passive:true});
 document.addEventListener('touchend',async()=>{if(y0==null){back();return}const go=dy>110;y0=null;if(!go){back();return}busy=true;try{await refreshAll()}finally{busy=false}},{passive:true})}
