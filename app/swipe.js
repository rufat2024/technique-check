/* Свайпы влево и вправо: дополнительное окно закрывается, а на страницах листаются вкладки.
   Порядок: сначала верхние вкладки страницы, потом следующая нижняя. Не по кругу. */
const SW_SEQ=[['sum','day'],['sum','week'],['sum','ach'],['hl','ov'],['hl','met'],['hl','body'],['hl','life'],['home'],['cx'],['lib'],['eat','today'],['eat','cal'],['eat','anal'],['eat','ref'],['me']];
function swIdx(){const v=view==='rec'?'lib':view;const sub=v==='sum'?SMT:v==='hl'?HLT:v==='eat'?FT:undefined;return SW_SEQ.findIndex(q=>q[0]===v&&(q[1]===undefined||q[1]===sub))}
function swGo(i,dir){const q=SW_SEQ[i];if(!q)return false;if(q[0]==='sum')SMT=q[1];else if(q[0]==='hl')HLT=q[1];else if(q[0]==='eat'){FT=q[1];if(!FD)FD=today();if(FT==='cal')FC=FD.slice(0,7)}
 show(q[0]);const sec=$('v-'+(q[0]==='eat'?'eat':q[0]));if(sec){sec.classList.remove('swl','swr');void sec.offsetWidth;sec.classList.add(dir>0?'swl':'swr')}return true}
/* верхнее дополнительное окно: шторка или полноэкранное (кроме тренировки, таймера и мастера) */
function swTop(){if($('rest').classList.contains('on')&&!$('rest').classList.contains('min'))return{lock:1};if($('sheet').classList.contains('on'))return{sheet:1};const L=[...document.querySelectorAll('.full.on')].filter(e=>!e.classList.contains('emb'));if(!L.length)return null;/* верхнее окно — по z-index, при равном — последнее в разметке (разбор 5.37, NF03: карточка над тренировкой) */const zi=e=>+(e.style.zIndex||getComputedStyle(e).zIndex)||0;const e=L.reduce((t,x)=>zi(x)>=zi(t)?x:t,L[0]);if(['wo','bk','onb'].includes(e.id))return{lock:1};return{full:e}}
function swClose(t){if(t.sheet){closeSheet();return true}if(t.full){const b=t.full.querySelector('.topbar .ib');if(b)b.click();else closeFull(t.full.id);return true}return false}
function swipe(dir){if(S.settings.swipe===false)return false;const t=swTop();if(t)return t.lock?false:swClose(t);const i=swIdx();if(i<0)return false;const n=i+dir;if(n<0||n>=SW_SEQ.length)return false;return swGo(n,dir)}
/* жест не должен мешать прокрутке вбок, графикам, ползункам и вводу */
function swBlocked(el){for(let e=el;e&&e!==document.body;e=e.parentElement){if(e.matches&&e.matches('input,textarea,select,canvas,video,#bdSc,.bsc,.hrch,.mbs,.stp,.fabar,[data-noswipe],.rngw'))return true;if(e.scrollWidth>e.clientWidth+6){const o=getComputedStyle(e).overflowX;if(o==='auto'||o==='scroll')return true}}return false}
{let s=null;document.addEventListener('touchstart',e=>{s=null;if(e.touches.length!==1)return;const t=e.touches[0];if(t.clientX<22||t.clientX>innerWidth-22)return;if(swBlocked(e.target))return;s={x:t.clientX,y:t.clientY,t:Date.now()}},{passive:true});
 document.addEventListener('touchend',e=>{if(!s)return;const t=e.changedTouches[0],dx=t.clientX-s.x,dy=t.clientY-s.y,dt=Date.now()-s.t;s=null;if(dt>700||Math.abs(dx)<70||Math.abs(dy)>Math.abs(dx)*.55)return;swipe(dx<0?1:-1)},{passive:true});
 document.addEventListener('touchcancel',()=>{s=null},{passive:true})}
