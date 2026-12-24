/* ===== «Добавить устройство» (5.53): поиск рядом → или тип → марка → модель → какие данные придут → подключение =====
   Каталог: марки по алфавиту, ни одна не выделена (решение Rufat 22.12). Своё название можно вписать на любом шаге.
   Признак модели: y — передаёт пульс или вес по открытому Bluetooth, m — зависит от модели и прошивки (проверяем подключением), n — напрямую не отдаёт */
const DA_T={band:{n:'Браслет',ic:'<img src="img/ic/strap.svg" alt="">',c:'#3a9be8',t:'band'},watch:{n:'Часы',ic:'⌚',c:'#9d7bff',t:'band'},hr:{n:'Датчик пульса',ic:'❤',c:'#ef5d7a',t:'hr'},scale:{n:'Весы',ic:'⚖',c:'#35c26b',t:'scale'},bike:{n:'Тренажёр',ic:'🚴',c:'#f5a623',t:'bike'},other:{n:'Другое',ic:'🔧',c:'#8b93a1',t:'other'}};
const DA_CAT={
 band:{Amazfit:{y:['Helio Strap'],m:['Band 7']},Fitbit:{y:['Charge 6'],n:['Charge 5','Inspire 3','Luxe']},Garmin:{m:['vivosmart 5'],n:['vivosmart 4']},Honor:{m:['Band 7','Band 9','Band 10']},Huawei:{m:['Band 7','Band 8','Band 9','Band 10']},Redmi:{m:['Smart Band 2','Smart Band 3','Smart Band Pro']},Samsung:{m:['Galaxy Fit3']},Whoop:{m:['4.0','5.0']},Xiaomi:{y:['Smart Band 10'],m:['Smart Band 7','Smart Band 7 Pro','Smart Band 8','Smart Band 8 Pro','Smart Band 9','Smart Band 9 Pro','Smart Band 10 Pro']}},
 watch:{Amazfit:{y:['Active','Active 2','Balance','Balance 2','Bip 6','GTR 4','GTS 4','T-Rex 3','T-Rex Ultra'],m:['Bip 5']},Apple:{x:['Watch']},Coros:{y:['Apex 2','Pace 3','Vertix 2']},Garmin:{y:['Enduro','Fenix 6','Fenix 7','Forerunner 245','Forerunner 945','Instinct 2','Venu 2','Venu 3','vivoactive 5'],m:['Fenix 8','Forerunner 255','Forerunner 265','Forerunner 955','Forerunner 965'],n:['Fenix 5','Forerunner 645','vivoactive 3']},Google:{y:['Pixel Watch 2','Pixel Watch 3','Pixel Watch 4'],n:['Pixel Watch']},Honor:{m:['Watch 4','Watch 5','Watch GS 3']},Huawei:{m:['Watch 5','Watch Fit 3','Watch Fit 4','Watch GT 4','Watch GT 5','Watch GT 6']},OnePlus:{m:['Watch 2','Watch 3']},Polar:{y:['Ignite 3','Pacer'],m:['Grit X','Vantage']},Redmi:{m:['Watch 4','Watch 5','Watch 6']},Samsung:{n:['Galaxy Watch 4','Galaxy Watch 5','Galaxy Watch 6','Galaxy Watch 7','Galaxy Watch 8','Galaxy Watch Ultra']},Suunto:{y:['Race','Race 2','Race S','Vertical 2'],n:['9 Peak Pro','Vertical']},Xiaomi:{m:['Watch 2','Watch S1','Watch S3','Watch S4']}},
 hr:{Coospo:{y:['H6','H9Z','H808S','HW9']},Coros:{y:['Heart Rate Monitor']},Garmin:{y:['HRM-Dual','HRM-Pro','HRM-Pro Plus']},Magene:{y:['H64','H603']},Polar:{y:['H9','H10','OH1','Verity Sense']},Suunto:{y:['Smart Sensor']},Wahoo:{y:['Tickr','Tickr Fit','Tickr X']}},
 scale:{Beurer:{n:['BF 600','BF 720','BF 915','BF 950']},Eufy:{n:['Smart Scale C1','Smart Scale P2','Smart Scale P3']},Garmin:{n:['Index S2']},Huawei:{n:['Scale 3','Scale 3 Pro']},Picooc:{n:['Mini','Mini Pro']},Redmond:{n:['SkyBalance']},Renpho:{n:['ES-CS20M','Elis 1','Elis Solar']},Withings:{n:['Body','Body+','Body Smart','Body Scan']},Xiaomi:{y:['Mi Smart Scale 2','Mi Body Composition Scale','Mi Body Composition Scale 2'],n:['Scale S200','Body Composition Scale S400','Body Composition Scale S800']},Yunmai:{n:['Mini','SE','X']}},
 bike:{'':{n:['Велотренажёр','Беговая дорожка','Эллипс','Гребной тренажёр','Степпер']}},
 other:{'':{n:['Тонометр','Умное кольцо','Глюкометр','Пульсоксиметр','Термометр']}}};
/* модели марки: [название, признак] по порядку имён */
function daModels(k,br){const o=(DA_CAT[k]||{})[br]||{};const L=[];for(const f in o)o[f].forEach(m=>L.push([m,f]));return br?L.sort((a,b)=>a[0].localeCompare(b[0],'ru',{numeric:true})):L}
/* где включить передачу пульса: только там, где путь известен из справки производителя */
const DA_HOW={Amazfit:'На устройстве открой «Передача пульса» и включи передачу по Bluetooth. Некоторым моделям ещё нужно запустить тренировку.',Coros:'Отключи часы от телефона, удерживай кнопку «Назад» и выбери «Трансляция пульса».',Fitbit:'Смахни вниз от циферблата и нажми «Трансляция пульса».',Garmin:'В настройках датчика пульса включи трансляцию. На моделях постарше запусти «Виртуальную пробежку».',Google:'Смахни вниз от циферблата, нажми «Фитнес-устройства», затем «Подключить».',Huawei:'Настройки → «Трансляция данных ЧСС», затем запусти любую тренировку. Если такого пункта нет, модель этого не умеет.',Xiaomi:'На устройстве: Настройки → «Трансляция пульса» → включить.',Redmi:'На устройстве: Настройки → «Трансляция пульса» → включить. Если такого пункта нет, модель этого не умеет.'};
const daHow=x=>x.k==='hr'?'Надень датчик: большинство включается само, когда касается кожи.':DA_HOW[x.brand]||'Найди в настройках устройства пункт «Трансляция пульса» и включи его.';
const DA={k:'',br:'',q:''};
const daIc=k=>`<span class="sgi">${DA_T[k].ic}</span>`;
/* шапка шага: «Назад» ведёт на шаг раньше (и кнопка телефона тоже, см. backKey) */
const daHead=(t,back)=>`<div class="dah">${back?'<button class="ib" data-sback aria-label="Назад">←</button>':''}<h2>${t}</h2></div>`;
const daBack=(el,f)=>{el.querySelector('[data-sback]').onclick=f};
const daOther=()=>'<button class="btn sec" id="daOwn" style="margin-top:12px">Моей модели нет</button>';
/* шаг 1: рядом + тип */
function daStart(){const nat=!!BLE();
 sheet(`${daHead('Добавить устройство')}<div class="dvs"><i class="dvsp" id="dvSpin"></i><span class="sp" id="dvSt">${nat?'Ищу рядом…':'Поиск рядом работает на телефоне'}</span>${nat?'<button class="lnk" id="dvScan">Искать</button>':''}</div><div class="list" id="dvList"></div>
 <h3 class="dat">Или выбери тип</h3><div class="dag">${Object.keys(DA_T).map(k=>`<button class="dab" data-dak="${k}" style="--c:${DA_T[k].c}">${daIc(k)}<b>${DA_T[k].n}</b></button>`).join('')}</div>
 <button class="btn sec" data-close style="margin-top:12px">Закрыть</button>`,el=>{
  el.onclick=e=>{const f=e.target.closest('[data-dvid]');if(f)return dvPick(DV.found[f.dataset.dvid]);const b=e.target.closest('[data-dak]');if(b){dvScanStop();DA.k=b.dataset.dak;DA.br='';DA.q='';DA_CAT[DA.k]['']?daModel(''):daBrand()}};
  if(nat){el.querySelector('#dvScan').onclick=dvScan;dvScan()}})}
/* шаг 2: марка; поиск сразу по маркам и моделям */
function daBrand(){const k=DA.k,row=(m,s,a)=>`<button class="dar" ${a}><span class="sp"><b>${esc(m)}</b>${s?`<span class="mut xs">${esc(s)}</span>`:''}</span><span class="mut">›</span></button>`;
 const list=()=>{const q=DA.q.trim().toLowerCase(),B=Object.keys(DA_CAT[k]).sort((a,b)=>a.localeCompare(b));
  if(!q)return B.map(b=>row(b,daModels(k,b).slice(0,3).map(x=>x[0]).join(', '),`data-dabr="${esc(b)}"`)).join('');
  const R=[];B.forEach(b=>daModels(k,b).forEach(m=>{const t=(b+' '+m[0]).toLowerCase();if(q.split(/\s+/).every(w=>t.includes(w)))R.push([b,m[0]])}));
  return R.slice(0,30).map(r=>row(r[0]+' '+r[1],'',`data-dabr="${esc(r[0])}" data-dam="${esc(r[1])}"`)).join('')+row('Добавить «'+DA.q.trim()+'»','если в списке нет твоей модели','data-daown')};
 sheet(`${daHead(DA_T[k].n+': марка',1)}<input id="daQ" type="search" autocomplete="off" placeholder="Марка или модель" value="${esc(DA.q)}"><div id="daL">${list()}</div>${daOther()}`,el=>{daBack(el,daStart);
  el.querySelector('#daQ').oninput=e=>{DA.q=e.target.value.slice(0,60);el.querySelector('#daL').innerHTML=list()};
  el.onclick=e=>{const b=e.target.closest('[data-dabr]');if(b){DA.br=b.dataset.dabr;return b.dataset.dam?daInfo(DA.br,b.dataset.dam):daModel(DA.br)}
   if(e.target.closest('[data-daown]'))return daOwn('',DA.q.trim());if(e.target.closest('#daOwn'))daOwn('','')}})}
/* шаг 3: модель (для тренажёров и прочего — вид) */
function daModel(br){DA.br=br;const k=DA.k;
 sheet(`${daHead(br?esc(br):DA_T[k].n+': вид',1)}<div>${daModels(k,br).map(m=>`<button class="dar" data-dam="${esc(m[0])}"><span class="sp"><b>${esc(m[0])}</b></span><span class="mut">›</span></button>`).join('')}</div>${daOther()}`,el=>{daBack(el,br?daBrand:daStart);
  el.onclick=e=>{const b=e.target.closest('[data-dam]');if(b)return daInfo(br,b.dataset.dam);if(e.target.closest('#daOwn'))daOwn(br,'')}})}
/* своя модель */
function daOwn(br,m){const back=()=>br||DA_CAT[DA.k]['']?daModel(br):daBrand();
 sheet(`${daHead('Своя модель',1)}<label class="f" for="daB">Марка</label><input id="daB" maxlength="40" placeholder="можно не указывать" value="${esc(br)}"><label class="f" for="daM">Название</label><input id="daM" maxlength="60" placeholder="как написано на коробке" value="${esc(m)}"><div class="oberr" id="daE" role="alert"></div><button class="btn" id="daN" style="margin-top:14px">Дальше</button>`,el=>{daBack(el,back);
  el.querySelector('#daN').onclick=()=>{const b=el.querySelector('#daB').value.trim(),n=el.querySelector('#daM').value.trim();if(!b&&!n){el.querySelector('#daE').textContent='Впиши название или марку';return}daInfo(b,n,1)}})}
/* признак по каталогу; своей модели верим только после проверки подключением */
function daDir(k,br,m){const o=(DA_CAT[k]||{})[br];if(o)for(const f in o)if(o[f].includes(m))return f;return k==='bike'||k==='other'?'n':'m'}
/* шаг 4: какие данные придут и как. Честно говорим, чего приложение не умеет */
function daInfo(br,m,own){const k=DA.k,T=DA_T[k],d=daDir(k,br,m),x={k,brand:br,model:m,dir:d},r=(ok,t,s)=>`<div class="dai ${ok}"><i>${ok==='y'?'✓':ok==='m'?'?':'–'}</i><span class="sp"><b>${t}</b><span class="mut xs">${s}</span></span></div>`;let h='',go='';
 if(k==='band'||k==='watch'){
  h=d==='x'?r('n','Не работает с Android','Эти часы передают данные только на телефон той же марки'):
   r(d,'Пульс вживую',d==='y'?'напрямую по Bluetooth':d==='m'?'если модель умеет передавать пульс, проверим при подключении':'эта модель не передаёт его другим приложениям')+r('s','Сон, шаги, калории','через «Сторонние данные», напрямую браслеты и часы их не отдают');if(d==='y'||d==='m')go='Подключить'}
 else if(k==='hr'){h=r(d,'Пульс вживую',d==='y'?'напрямую по Bluetooth':'если датчик работает по Bluetooth, проверим при подключении');go='Подключить'}
 else if(k==='scale'){h=d==='y'?r('y',m==='Mi Smart Scale 2'?'Вес':'Вес и состав тела',m==='Mi Smart Scale 2'?'напрямую по Bluetooth. Процент жира эта модель не измеряет':'напрямую по Bluetooth'):d==='m'?r('m','Вес','если весы передают его открыто, проверим взвешиванием'):r('n','Напрямую не подключаются','NookFit пока не умеет читать эти весы');if(d!=='y')h+=r('s','Вес другим путём','через «Сторонние данные» или записать вручную');if(d!=='n')go='Взвеситься'}
 else if(k==='bike')h=r('n','Напрямую не подключается','данные с тренажёров NookFit пока не читает')+r('s','Время и нагрузка','таймер кардио в тренировке'+(m==='Велотренажёр'?', велотренажёр добавится в инвентарь':''));
 else h=r('n','Напрямую не подключается','устройство будет в списке, данные с него NookFit пока не читает')+r('s','Показатели','если их пишет приложение устройства, часть придёт через «Сторонние данные»');
 sheet(`${daHead(esc([br,m].filter(Boolean).join(' ')),1)}<div class="dap" style="--c:${T.c}">${daIc(k)}<span class="mut sm">${T.n}</span></div>${h}
 ${go?`<button class="btn" id="daGo" style="margin-top:14px">${go}</button><button class="btn sec" id="daAdd" style="margin-top:10px">Только добавить</button>`:'<button class="btn" id="daAdd" style="margin-top:14px">Добавить</button>'}`,el=>{daBack(el,()=>own?daOwn(br,m):DA.q&&!DA_CAT[k]['']?daBrand():daModel(br));
  el.querySelector('#daAdd').onclick=()=>{daSave(x);closeSheet();dvAfter();toast('Устройство добавлено')};
  const g=el.querySelector('#daGo');if(g)g.onclick=()=>{const y=daSave(x);dvAfter();if(k==='scale'){closeSheet();scaleStart()}else daLink(y)}})}
/* запись в «Мои устройства». Повторное «Подключить» той же модели без адреса не плодит дубль */
function daSave(x){const type=DA_T[x.k].t,L=devList();let d=L.find(q=>q.type===type&&!q.bid&&(q.brand||'')===x.brand&&(q.model||'')===x.model);
 if(!d){d={id:uid(),type,brand:x.brand,model:x.model};L.push(d)}d.k=x.k;d.dir=x.dir;
 if(x.k==='bike'&&x.model==='Велотренажёр'){const E=S.profile.equip=S.profile.equip||[];if(!E.includes('bike'))E.push('bike')}
 dvLog('добавлено: '+x.k+' '+[x.brand,x.model].filter(Boolean).join(' ')+' '+x.dir);save();return d}
/* шаг 5: найти именно это устройство рядом и проверить пульс */
function daLink(d){const nat=!!BLE();
 sheet(`<h2>${esc(devName(d))}</h2><div class="tip" style="margin-top:8px">${daHow({k:d.k||d.type,brand:d.brand})}</div><div class="dvs"><i class="dvsp" id="dvSpin"></i><span class="sp" id="dvSt">${nat?'Ищу рядом…':'Подключение работает в приложении на телефоне'}</span>${nat?'<button class="lnk" id="dvScan">Искать</button>':''}</div><div class="list" id="dvList"></div><button class="btn sec" id="daLt" style="margin-top:12px">Позже</button>`,el=>{
  el.querySelector('#daLt').onclick=()=>{dvScanStop();closeSheet();dvAfter()};
  el.onclick=e=>{const f=e.target.closest('[data-dvid]');if(!f)return;const x=DV.found[f.dataset.dvid];if(x)dvScanStop().then(()=>dvHr(Object.assign({},x,{kind:'hr',dev:d.id})))};
  if(nat){el.querySelector('#dvScan').onclick=dvScan;dvScan()}})}
/* источник сторонних данных выбирается на соседнем экране */
function daSrc(){const on=typeof srcOn==='function'?srcOn():hcState().on;if(on&&!hcNoAcc()){if($('onb').classList.contains('on')||typeof openSrc!=='function')toast('Уже подключено');else openSrc();return}
 if(typeof srcPick==='function')return srcPick(dvAfter);if(typeof HC==='function'&&HC())hcConnect().then(dvAfter);else toast('Работает в приложении на телефоне')}
document.addEventListener('click',e=>{const b=e.target.closest('[data-dvlink],[data-dvsrc],[data-dvw]');if(!b)return;e.stopPropagation();if(b.dataset.dvlink){const d=devList().find(q=>q.id===b.dataset.dvlink);if(d)daLink(d)}else if(b.dataset.dvw!=null){closeFull('stg');nowGo('meas')}else daSrc()},true);
