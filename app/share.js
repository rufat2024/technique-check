/* NookFit 5.71: итоги тренировки слайдами и «Поделиться» картинкой. На картинке нет имени, веса тела, пульса, фото и заметок. */
let SLD=null;
/* отдать картинку: в приложении через окно «Поделиться» Android, в браузере через системное окно или файлом */
async function shImg(url,name,title){const P=window.Capacitor&&Capacitor.Plugins;
 try{if(P&&P.Filesystem&&P.Share&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform()){const r=await P.Filesystem.writeFile({path:name,data:url.split(',')[1],directory:'CACHE'});await P.Share.share({title,files:[r.uri],dialogTitle:'Поделиться'});return'app'}}
 catch(e){if(/cancel/i.test(String(e&&e.message)))return'cancel';if(typeof dbgLog==='function')try{dbgLog('err','Поделиться: '+(e&&e.message))}catch(x){}}
 try{const blob=await(await fetch(url)).blob(),file=new File([blob],name,{type:'image/png'});if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],title});return'web'}}
 catch(e){if(e&&e.name==='AbortError')return'cancel'}
 const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();toast('Картинка сохранена в «Загрузки»');return'file'}
/* отдать файл (копия, таблица, журнал). WebView сам файлы не скачивает: в приложении пишем в «Документы» → NookFit и показываем, где он лежит.
   На Android 8–10 туда без разрешения не записать, тогда сразу окно «Поделиться». Об успехе говорим только по факту записи */
async function fileOut(name,text,mime,what){const P=window.Capacitor&&Capacitor.Plugins,nat=!!(P&&P.Filesystem&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform());
 if(!nat){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:mime}));a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),6e4);toast('Файл в «Загрузках»: '+name);return'file'}
 const log=(t,e)=>{if(typeof dbgLog==='function')try{dbgLog('err',t+': '+(e&&e.message||e))}catch(x){}};
 const send=async()=>{try{const r=await P.Filesystem.writeFile({path:name,data:text,directory:'CACHE',encoding:'utf8'});await P.Share.share({title:name,files:[r.uri],dialogTitle:'Отправить файл'});return true}catch(e){if(!/cancel/i.test(String(e&&e.message))){log('Отправить файл',e);toast('Не получилось отправить файл')}return false}};
 let ok=false;try{await P.Filesystem.writeFile({path:'NookFit/'+name,data:text,directory:'DOCUMENTS',encoding:'utf8',recursive:true});const s=await P.Filesystem.stat({path:'NookFit/'+name,directory:'DOCUMENTS'});ok=s&&s.size>0}catch(e){log('Файл в «Документы»',e)}
 if(!ok){const r=await send();if(!r)toast(what+': файл не сохранён');return r?'share':'fail'}
 sheet(`<h2>${esc(what)}: файл сохранён</h2><div class="mut sm" style="margin-top:6px">Папка «Документы» → NookFit</div><div class="sm" style="margin-top:6px;word-break:break-all"><b>${esc(name)}</b></div><button class="btn" id="foSend" style="margin-top:14px">Отправить</button><button class="btn sec" data-close style="margin-top:10px">Готово</button>`,el=>{el.querySelector('#foSend').onclick=()=>send()});return'saved'}
/* из чего собраны и слайды, и картинка */
function slData(rec,prs){const V=recVol(rec),min=Math.max(1,Math.round((rec.dur||0)/60)),kcal=histKcal(rec)||0;const mus={};let best=null;
 const L=(rec.ex||[]).map(e=>{const E=EX(e.id),dn=(e.sets||[]).filter(s=>s.done!==false),car=e.kind==='cardio';if(!car&&E&&E.m){E.m.forEach(m=>{if(MUS[m])mus[m]=(mus[m]||0)+dn.length});(E.m2||[]).forEach(m=>{if(MUS[m])mus[m]=(mus[m]||0)+dn.length*.5})}
  const ton=car?0:dn.reduce((a,s)=>a+(s.w||0)*repsMul(s,e.id),0),top=dn.slice().sort((a,b)=>(b.w||0)-(a.w||0)||(b.reps||0)-(a.reps||0))[0];
  const t=car?(dn[0]?dn[0].reps+' мин':'')+(e.km?' · '+num(e.km)+' км':''):top?(top.w?top.reps+wx(top.w):top.reps+(e.kind==='time'?' с':' повт.')):'';
  const x={n:E?E.n:e.id,sets:dn.length,ton,t,car};if(!car&&(!best||ton>best.ton||(!ton&&!best.ton&&dn.length>best.sets)))best=x;return x}).filter(x=>x.sets);
 const prev=S.hist.filter(h=>h!==rec&&h.cx&&h.cx===rec.cx&&(h.ts||0)<(rec.ts||Infinity)).slice(-1)[0],/* разные недели программы не сравниваем, как и в итогах (woFinal) */pk=h=>h.pg&&h.pg.k!=='b'?h.pg.k:'',pv=prev&&pk(prev)===pk(rec)?recVol(prev).v:0,ts=rec.ts||new Date(rec.date+'T19:00').getTime();
 return{title:rec.title||'Тренировка',date:rec.date,min,kcal,V,L,best,prs:prs||[],cmp:pv&&V.v?Math.round((V.v/pv-1)*100):null,
  mus:Object.entries(mus).sort((a,b)=>b[1]-a[1]).slice(0,4),wk:S.hist.filter(h=>{const t=h.ts||new Date(h.date+'T19:00').getTime();return t<=ts&&ts-t<7*864e5&&(h===rec||!woFrag(h)&&!h.log)}).length}}
const slTon=v=>v>=1000?num((v/1000).toFixed(1))+' т':Math.round(v)+' кг';
function slList(D){const big=(v,l)=>`<div class="slq"><b>${v}</b><span>${l}</span></div>`,S1=[];
 S1.push({c:['#1f2340','#3b2f6b'],h:`<div class="sle">🏅</div><h1>${esc(D.title)}</h1><div class="slm">${dshort(D.date)}</div><div class="slg">${big(D.min+' мин','время')}${D.kcal?big(D.kcal,'ккал'):''}${D.V.n?big(D.V.n,plur(D.V.n,'подход','подхода','подходов')):''}</div>`});
 if(D.V.v)S1.push({c:['#1b2b4a','#234e7a'],h:`<div class="slm">Поднято всего</div><div class="slx">${slTon(D.V.v)}</div><div class="slg">${big(D.V.r,plur(D.V.r,'повтор','повтора','повторов'))}${(n=>big(n,plur(n,'упражнение','упражнения','упражнений')))(D.L.filter(x=>!x.car).length)}</div>${D.cmp!=null?`<div class="slt">${D.cmp>0?'📈 На '+D.cmp+'% больше, чем в прошлый раз':D.cmp<0?'На '+(-D.cmp)+'% меньше, чем в прошлый раз. Бывает, это тоже работа.':'Тот же объём, что в прошлый раз'}</div>`:''}`});
 if(D.best)S1.push({c:['#3a2a12','#7a4d16'],h:`<div class="slm">${D.prs.length?'Рекорды':'Главное упражнение'}</div>${D.prs.length?D.prs.slice(0,4).map(p=>`<div class="slr"><span>🏆 ${esc(p.n)}</span><b>${esc(p.t)}</b></div>`).join(''):`<h1>${esc(D.best.n)}</h1><div class="slx" style="font-size:44px">${esc(D.best.t)}</div>${D.best.ton?`<div class="slt">${D.best.sets} ${plur(D.best.sets,'подход','подхода','подходов')} · ${slTon(D.best.ton)}</div>`:''}`}`});
 if(D.mus.length){const mx=D.mus[0][1];S1.push({c:['#12312a','#1d6a55'],h:`<div class="slm">Работали мышцы</div>${D.mus.map(([m,v])=>`<div class="slbar"><span>${MUS[m].n}</span><div><i style="width:${Math.max(8,v/mx*100).toFixed(0)}%"></i></div><b>${num(v)}</b></div>`).join('')}<div class="slt">подходов на мышцу, вспомогательная считается за половину</div>`})}
 S1.push({c:['#2a1740','#6a2d7a'],h:`<div class="sle">🔥</div><div class="slx">${D.wk}</div><div class="slm">${plur(D.wk,'тренировка','тренировки','тренировок')} за 7 дней</div><button class="btn" id="slShare" style="margin-top:28px">📤 Поделиться</button><button class="btn sec" id="slDone" style="margin-top:10px">Готово</button>`});return S1}
function slOpen(rec,prs){if(!$('sld')){const d=document.createElement('div');d.className='full';d.id='sld';document.body.appendChild(d);d.addEventListener('click',slClick)}SLD={rec,prs:prs||[],i:0,D:slData(rec,prs)};SLD.L=slList(SLD.D);openFull('sld');slDraw()}
function slDraw(){const s=SLD,x=s.L[s.i];$('sld').style.background=`linear-gradient(160deg,${x.c[0]},${x.c[1]})`;
 $('sld').innerHTML=`<div class="slp">${s.L.map((_,k)=>`<i class="${k<=s.i?'on':''}"></i>`).join('')}</div><button class="ib" id="slX" aria-label="закрыть">✕</button><div class="sls" data-sli="${s.i}">${x.h}</div><div class="slh">${s.i<s.L.length-1?'Нажми, чтобы листать':''}</div>`}
function slClick(e){const s=SLD;if(!s)return;if(e.target.closest('#slX')||e.target.closest('#slDone')){closeFull('sld');SLD=null;return}
 if(e.target.closest('#slShare')){slShare(s.rec,s.prs);return}slGo(e.clientX<$('sld').clientWidth*.3?-1:1)}
function slGo(k){const s=SLD;if(!s)return;s.i=Math.max(0,Math.min(s.L.length-1,s.i+k));slDraw()}
/* картинка 1080×1350 */
function slCanvas(rec,prs){const D=slData(rec,prs),c=document.createElement('canvas');c.width=1080;c.height=1350;const g=c.getContext('2d');
 const gr=g.createLinearGradient(0,0,1080,1350);gr.addColorStop(0,'#1f2340');gr.addColorStop(1,'#3b2f6b');g.fillStyle=gr;g.fillRect(0,0,1080,1350);
 const T=(t,x,y,sz,col,w,al)=>{g.font=`${w||600} ${sz}px system-ui,-apple-system,Roboto,sans-serif`;g.fillStyle=col||'#fff';g.textAlign=al||'left';g.fillText(t,x,y)};
 const fit=(t,max,sz,w)=>{g.font=`${w||600} ${sz}px system-ui,-apple-system,Roboto,sans-serif`;if(g.measureText(t).width<=max)return t;while(t.length>3&&g.measureText(t+'…').width>max)t=t.slice(0,-1);return t+'…'};
 T('NookFit',80,120,40,'#c8f04a',800);T(fit(D.title,920,64,800),80,205,64,'#fff',800);T(dshort(D.date)+' · '+D.wk+' '+plur(D.wk,'тренировка','тренировки','тренировок')+' за 7 дней',80,262,32,'rgba(255,255,255,.7)',500);
 const big=[[D.min+' мин','время','#7cc4ff'],D.V.v?[slTon(D.V.v),'поднято','#c9a7ff']:null,D.V.n?[String(D.V.n),plur(D.V.n,'подход','подхода','подходов'),'#8fa2ff']:null,D.kcal?[String(D.kcal),'ккал','#ffb27c']:null].filter(Boolean);
 big.forEach((b,i)=>{const x=80+(i%2)*470,y=400+Math.floor(i/2)*190;T(b[0],x,y,92,b[2],800);T(b[1],x,y+48,34,'rgba(255,255,255,.75)',500)});
 let y=400+Math.ceil(big.length/2)*190+30;
 if(D.prs.length){T('🏆 Рекорды',80,y,40,'#ffd27c',700);y+=56;D.prs.slice(0,2).forEach(p=>{T(fit(p.n,640,34,500),80,y,34,'rgba(255,255,255,.9)',500);T(p.t,1000,y,34,'#ffd27c',700,'right');y+=50});y+=24}
 T('Упражнения',80,y,40,'#fff',700);y+=58;const room=Math.max(1,Math.floor((1290-y)/52));D.L.slice(0,room).forEach(x=>{T(fit(x.n,620,34,500),80,y,34,'rgba(255,255,255,.88)',500);T(x.t,1000,y,34,'#c8f04a',600,'right');y+=52});
 if(D.L.length>room)T('и ещё '+(D.L.length-room),80,y,28,'rgba(255,255,255,.6)',500);return c}
function slShare(rec,prs){let url='';try{url=slCanvas(rec,prs).toDataURL('image/png')}catch(e){toast('Не получилось нарисовать картинку');return}const name='nookfit-'+rec.date+'.png';
 sheet(`<h2>Поделиться</h2><div class="mut sm">На картинке нет имени, веса тела, пульса и заметок.</div><img id="slPrev" src="${url}" alt="итоги тренировки" style="width:100%;border-radius:16px;margin-top:10px"><button class="btn" id="slSend" style="margin-top:12px">📤 Поделиться</button><button class="btn sec" data-close style="margin-top:10px">Закрыть</button>`,el=>{
  el.querySelector('#slSend').onclick=()=>shImg(url,name,'Моя тренировка в NookFit')})}
/* вход: две кнопки в итогах тренировки (и сразу после неё, и из истории) */
{const f=window.woFinal;if(typeof f==='function')window.woFinal=function(rec,prs,view){const r=f.apply(this,arguments);try{const el=$('sheetIn'),g=el&&el.querySelector('#wfEdit');if(g&&!el.querySelector('#wfSl')){g.closest('.grid2').insertAdjacentHTML('beforebegin',`<div class="grid2" style="margin-top:14px"><button class="btn sec" id="wfSl">▶ Слайды</button><button class="btn sec" id="wfShare">📤 Поделиться</button></div>`);
   el.querySelector('#wfSl').onclick=()=>{closeSheet();setTimeout(()=>slOpen(rec,prs||[]),150)};el.querySelector('#wfShare').onclick=()=>slShare(rec,prs||[])}}catch(e){}return r}}
/* итоги месяца и года: рядом с «Сохранить» появляется «Поделиться» */
document.addEventListener('click',e=>{if(!e.target.closest('#rtImg'))return;setTimeout(()=>{const el=$('sheetIn'),sv=el&&el.querySelector('#rtSave'),im=el&&el.querySelector('#rtPrev');if(sv&&im&&!el.querySelector('#rtShare')){sv.insertAdjacentHTML('beforebegin','<button class="btn" id="rtShare" style="margin-top:12px">📤 Поделиться</button>');sv.classList.add('sec');sv.style.marginTop='10px';el.querySelector('#rtShare').onclick=()=>shImg(im.src,'nookfit-itogi.png','Мои итоги в NookFit')}},0)});
