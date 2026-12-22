/* Разбор 5.37: color-mix() понимают WebView с версии 111. В старых (Nox, давно не обновлённые телефоны) такие фоны
   становятся прозрачными. Там подменяем каждый color-mix на преобладающий цвет смеси: плитки не теряют фон и рамку.
   В новых WebView файл ничего не делает. */
(function(){try{if(!window.CSS||!CSS.supports||CSS.supports('color','color-mix(in srgb, red 50%, blue)'))return}catch(e){return}
 const split=t=>{const o=[];let d=0,c='';for(const ch of t){if(ch==='(')d++;else if(ch===')')d--;if(ch===','&&!d){o.push(c.trim());c=''}else c+=ch}o.push(c.trim());return o};
 const pct=p=>{const m=/\s(\d+(?:\.\d+)?)%\s*$/.exec(' '+p);return m?{c:p.slice(0,p.length-m[0].length+1).trim(),p:+m[1]}:{c:p,p:null}};
 function fix(s){let i;while((i=s.indexOf('color-mix('))>=0){let d=0,j=i+9;for(;j<s.length;j++){if(s[j]==='(')d++;else if(s[j]===')'){d--;if(!d)break}}
   const P=split(s.slice(i+10,j));let out='transparent';if(P.length>=3){const a=pct(P[1]),b=pct(P[2]);const pa=a.p!=null?a.p:b.p!=null?100-b.p:50;out=pa>=50?a.c:b.c}
   s=s.slice(0,i)+out+s.slice(j+1)}return s}
 window.cmixFix=fix;
 document.querySelectorAll('style').forEach(st=>{if(st.textContent.includes('color-mix('))st.textContent=fix(st.textContent)});
 const A=['style','fill','stroke'];
 const one=el=>{if(!el.getAttribute)return;for(const a of A){const v=el.getAttribute(a);if(v&&v.includes('color-mix('))el.setAttribute(a,fix(v))}};
 const all=root=>{one(root);if(root.querySelectorAll)root.querySelectorAll('[style*="color-mix"],[fill*="color-mix"],[stroke*="color-mix"]').forEach(one)};
 all(document.documentElement);
 new MutationObserver(L=>{for(const m of L){if(m.type==='attributes')one(m.target);else m.addedNodes.forEach(n=>{if(n.nodeType===1)all(n)})}})
  .observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:A});
})();
