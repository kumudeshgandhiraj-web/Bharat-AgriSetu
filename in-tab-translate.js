/* Same-tab machine translation. Uses MyMemory's public endpoint; availability and language coverage vary. */
(()=> {
 const button=document.getElementById('onlineTranslate');
 const selector=document.getElementById('language');
 if(!button||!selector)return;
 const supported=new Set(['en','hi','ta','te','kn','ml','mr','bn','gu','pa','or','as','ur','ne','kok','sa','sd','mai','doi','ks','mni','brx','sat','trp','kha','lus','grt','tcy','kfa','bfd','saz','lbj']);
 const originals=new WeakMap(), attrOriginals=new WeakMap();
 let active=false, generation=0, pending=Promise.resolve();
 const skipTags=new Set(['SCRIPT','STYLE','NOSCRIPT','TEXTAREA','INPUT','SELECT','OPTION','CODE','PRE','SVG']);
 const textNodes=root=>{
   const out=[],w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:n=>{
     if(!n.nodeValue.trim())return NodeFilter.FILTER_REJECT;
     let p=n.parentElement; while(p){if(skipTags.has(p.tagName)||p.isContentEditable)return NodeFilter.FILTER_REJECT;p=p.parentElement}
     return NodeFilter.FILTER_ACCEPT;
   }});
   while(w.nextNode())out.push(w.currentNode); return out;
 };
 const attrs=['placeholder','title','aria-label','alt'];
 function restore(){
   generation++;
   document.querySelectorAll('body *').forEach(el=>{
     const a=attrOriginals.get(el); if(a)for(const [k,v] of Object.entries(a))el.setAttribute(k,v);
   });
   textNodes(document.body).forEach(n=>{if(originals.has(n))n.nodeValue=originals.get(n)});
   active=false; button.textContent='Translate page';
 }
 async function translate(text,target,gen){
   if(target==='en')return text;
   const url='https://api.mymemory.translated.net/get?q='+encodeURIComponent(text.slice(0,480))+'&langpair=en|'+encodeURIComponent(target);
   const r=await fetch(url); if(!r.ok)throw new Error('Translation service unavailable');
   const data=await r.json();
   if(gen!==generation) return text;
   const result=data?.responseData?.translatedText;
   if(!result||data.responseStatus!==200)throw new Error('No translation returned');
   return result;
 }
 async function run(){
   const target=selector.value;
   if(!target||target==='en'){restore();button.textContent='English selected';return}
   if(!supported.has(target)){button.textContent='Language unavailable';alert('This language may not be supported by the online translation service. English text is unchanged.');return}
   generation++; const gen=generation; active=true; button.disabled=true;button.textContent='Translating…';
   const nodes=textNodes(document.body);
   try{
     for(const n of nodes){
       if(gen!==generation)return;
       if(!originals.has(n))originals.set(n,n.nodeValue);
       const source=originals.get(n).trim();
       if(!source||source.length>480)continue;
       try{const result=await translate(source,target,gen);if(gen===generation)n.nodeValue= n.nodeValue.replace(source,result)}
       catch(e){/* preserve English text if this segment fails */}
       await new Promise(resolve=>setTimeout(resolve,120));
     }
     for(const el of document.querySelectorAll('body *')){
       if(el===button||el===selector)continue;
       let saved=attrOriginals.get(el); if(!saved){saved={};attrOriginals.set(el,saved)}
       for(const a of attrs){const v=el.getAttribute(a);if(!v||v.length>480)continue;if(!(a in saved))saved[a]=v;
         try{const t=await translate(saved[a],target,gen);if(gen===generation)el.setAttribute(a,t)}catch(e){}
       }
     }
     if(gen===generation)button.textContent='Translated · click to restore';
   }finally{if(gen===generation)button.disabled=false}
 }
 button.addEventListener('click',()=>{if(active)restore();else run()});
 selector.addEventListener('change',()=>{if(active)restore()});
 const observer=new MutationObserver(records=>{
   if(!active)return;
   const gen=generation,target=selector.value;
   for(const rec of records)for(const node of rec.addedNodes)if(node.nodeType===1){
     for(const n of textNodes(node)){
       if(!originals.has(n))originals.set(n,n.nodeValue);
       const source=originals.get(n).trim(); if(!source||source.length>480)continue;
       pending=pending.then(async()=>{try{const t=await translate(source,target,gen);if(active&&gen===generation)n.nodeValue=n.nodeValue.replace(source,t)}catch(e){}});
     }
   }
 });
 observer.observe(document.body,{childList:true,subtree:true});
})();
