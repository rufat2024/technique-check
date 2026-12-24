/* Разбор 5.37: color-mix() понимают WebView с версии 111. В старых (Nox, давно не обновлённые телефоны) такие фоны
   становятся прозрачными. 6.28: там считаем настоящую смесь (раньше брался преобладающий цвет, и плитки питания и дни календаря
   становились белыми). В стилях каждая смесь заменяется переменной --mxN, запасным остаётся преобладающий цвет. Смеси общих цветов
   лежат на :root и пересчитываются при смене темы; смеси с --c кладутся на сам элемент, где задан --c.
   В новых WebView файл ничего не делает. */
(function(){try{if(!window.CSS||!CSS.supports||CSS.supports('color','color-mix(in srgb, red 50%, blue)'))return}catch(e){return}
 const split=t=>{const o=[];let d=0,c='';for(const ch of t){if(ch==='(')d++;else if(ch===')')d--;if(ch===','&&!d){o.push(c.trim());c=''}else c+=ch}o.push(c.trim());return o};
 const pct=p=>{const m=/\s(\d+(?:\.\d+)?)%\s*$/.exec(' '+p);return m?{c:p.slice(0,p.length-m[0].length+1).trim(),p:+m[1]}:{c:p,p:null}};
 /* f(первый цвет, его доля, второй цвет) отдаёт замену */
 function each(s,f){let i;while((i=s.indexOf('color-mix('))>=0){let d=0,j=i+9;for(;j<s.length;j++){if(s[j]==='(')d++;else if(s[j]===')'){d--;if(!d)break}}
   const P=split(s.slice(i+10,j));let out='transparent';if(P.length>=3){const a=pct(P[1]),b=pct(P[2]);out=f(a.c,a.p!=null?a.p:b.p!=null?100-b.p:50,b.c)}
   s=s.slice(0,i)+out+s.slice(j+1)}return s}
 const big=(a,p,b)=>p>=50?a:b,fix=s=>each(s,big);
 window.cmixFix=fix;
 const cv=document.createElement('canvas').getContext('2d');
 const rgb=c=>{if(!c)return null;if(c==='transparent')return[0,0,0,0];cv.fillStyle='#010203';cv.fillStyle=c;const v=cv.fillStyle;if(v==='#010203')return null;if(v[0]==='#'){const n=parseInt(v.slice(1),16);return[n>>16,n>>8&255,n&255,1]}return v.match(/[\d.]+/g).map(Number)};
 /* get(имя) отдаёт значение переменной */
 const look=(t,get,k)=>{const m=/^var\((--[\w-]+)\s*(?:,(.*))?\)$/.exec(t);if(!m||k>5)return t;const v=String(get(m[1])||'').trim();return look(v||(m[2]||'').trim(),get,(k||0)+1)};
 const mix=(a,p,b,get)=>{const x=rgb(look(a,get)),y=rgb(look(b,get));if(!x||!y)return'';p/=100;const al=x[3]*p+y[3]*(1-p);return al?'rgba('+[0,1,2].map(i=>Math.round((x[i]*x[3]*p+y[i]*y[3]*(1-p))/al)).join(',')+','+ +al.toFixed(3)+')':'transparent'};
 const L=[],N={},RULE=[];
 const name=(a,p,b)=>{const k=a+'|'+p+'|'+b;if(!(k in N)){N[k]=L.length;L.push([a,p,b])}return'var(--mx'+N[k]+','+big(a,p,b)+')'};
 document.querySelectorAll('style').forEach(st=>{let t=st.textContent;if(!t.includes('color-mix('))return;for(const m of t.matchAll(/([^{}]+)\{[^{}]*?--c:([^;!}]+)/g))RULE.push([m[1].trim(),m[2].trim()]);st.textContent=each(t,name)});
 const H=document.documentElement,rs=document.head.appendChild(document.createElement('style'));let key='',V={};
 const root=n=>getComputedStyle(H).getPropertyValue(n);
 const list=(get,f)=>L.map((m,i)=>{if(!f(m))return'';const v=mix(m[0],m[1],m[2],get);return v&&'--mx'+i+':'+v+';'}).join('');
 const vars=c=>V[c]||(V[c]=list(n=>n==='--c'?c:root(n),m=>/^var\(--c\s*[,)]/.test(m[0])));
 function tint(el){const s=el.getAttribute('style')||'',m=/(?:^|;)\s*--c:\s*([^;!]+)/.exec(s);if(!m)return;const v=vars(m[1].trim());if(!v||el._mx===v&&/--mx\d/.test(s))return;el._mx=v;el.setAttribute('style',s.replace(/;?\s*--mx\d+:[^;]*/g,'')+';'+v)}
 function theme(){const k=['--card','--card2','--bg','--tx','--acc','--ok','--bad'].map(root).join();if(k===key)return;key=k;V={};rs.textContent=':root{'+list(root,()=>true)+'}'+RULE.map(r=>r[0]+'{'+vars(r[1]).replace(/;/g,'!important;')+'}').join('');document.querySelectorAll('[style*="--c:"]').forEach(tint)}
 const A=['style','fill','stroke'];
 const one=el=>{if(!el.getAttribute)return;for(const a of A){const v=el.getAttribute(a);if(v&&v.includes('color-mix(')){const g=getComputedStyle(el);el.setAttribute(a,each(v,(x,p,y)=>mix(x,p,y,n=>g.getPropertyValue(n))||big(x,p,y)))}}tint(el)};
 const all=e=>{one(e);if(e.querySelectorAll)e.querySelectorAll('[style*="color-mix"],[fill*="color-mix"],[stroke*="color-mix"],[style*="--c:"]').forEach(one)};
 theme();all(H);
 new MutationObserver(q=>{for(const m of q){if(m.target===H&&m.type==='attributes')theme();else if(m.type==='attributes')one(m.target);else m.addedNodes.forEach(n=>{if(n.nodeType===1)all(n)})}})
  .observe(H,{subtree:true,childList:true,attributes:true,attributeFilter:A.concat('data-theme','data-skin')});
})();
