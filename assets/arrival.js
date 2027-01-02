/* When the data does not arrive (1 Jan 2027). If a file of this site fails and the page cannot be drawn without it, the file is asked
   for once more; if it comes, the page loads again at the same address. If not, or if nothing more has come for fifteen seconds and
   nothing is drawn, the page says so, in words kept here because the file of translations may be the one that is missing. A slow line
   goes on bringing files, so it is left alone. What is saved is never written.
   On the script's tag: data-has, the data the page needs; data-drawn, what stands once it is drawn; data-under, where the words go. */
(()=>{'use strict';
const {has,drawn:mark,under}=document.currentScript.dataset,KEY='atlas-asked-again',missed=new Set();
const WORDS={
 en:['The atlas’s data has not arrived.','Try again','Films','Watch'],
 es:['Los datos del atlas no han llegado.','Intentar de nuevo','Películas','Ver'],
 pt:['Os dados do atlas não chegaram.','Tentar de novo','Filmes','Assistir'],
 fr:['Les données de l’atlas n’ont pas pu être chargées.','Réessayer','Films','Regarder']};
const drawn=()=>!!window[has]&&!!document.querySelector(mark);
const tongue=()=>{let l=window.AtlasI18n?.get?.()||new URLSearchParams(location.search).get('lang');try{l=l||localStorage.getItem('atlas-ui-lang')}catch{}return WORDS[l]?l:'en'};
let note=null,said='';
function words(){
 const [line,again,...names]=WORDS[said=tongue()];note.lang=said;
 note.querySelector('p').textContent=line;note.querySelector('button').textContent=again;
 note.querySelectorAll('a').forEach((a,i)=>{a.textContent=names[i];a.hidden=a.pathname===location.pathname});
}
function show(){
 if(note||drawn())return;
 note=document.createElement('div');note.id='atlas-missed';note.setAttribute('role','alert');
 note.innerHTML=`<style>#atlas-missed{pointer-events:auto;cursor:auto;font:400 17px/1.5 "Atlas Sans",'Atlas Sans Marks',sans-serif}
#atlas-missed p{margin:0 0 12px;font:400 27px/1.3 "Atlas Serif",'Atlas Serif Marks',Georgia,serif;text-wrap:balance}
#atlas-missed :is(a,button){margin:0 22px 0 0;padding:8px 0;border:0;background:none;color:inherit;font:inherit;cursor:pointer;text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:4px}
#atlas-missed button:disabled{opacity:.5;cursor:progress}#atlas-missed [hidden],main>*>#atlas-missed~*,main>#atlas-missed~*{display:none!important}
main #atlas-missed{padding:40px var(--pad,0px) 80px}
body>#atlas-missed{position:fixed;z-index:30;left:max(18px,4.4444vw);right:18px;top:calc(var(--mast-size,72px) + 64px);color:#1c2940}
html:not([data-atlas-home]) body>#atlas-missed{margin-left:var(--globe-shell-left,0px)}
html[data-reading-theme=night] body>#atlas-missed{color:#f2e8cf}</style><p></p><button type="button"></button><a href="indexes.html"></a><a href="watch.html"></a>`;
 words();
 const b=note.querySelector('button');
 b.onclick=()=>{b.disabled=true;setTimeout(()=>fresh().then(()=>location.reload(),()=>{b.disabled=false}),600)};
 document.documentElement.dataset.missed='';
 if(under)document.querySelector(under).after(note);else if(window.AtlasEarly?.say)AtlasEarly.say(note);else document.body.append(note);
}
// The browser's own copy is replaced, so that the page that loads next has the file, or, if none is known to be missing, the page itself.
const fresh=async()=>Promise.any((missed.size?[...missed]:[location.href]).map(async u=>{const r=await fetch(u,{cache:'reload',signal:AbortSignal.timeout?.(3e4)});if(!r.ok)throw Error(r.status);await r.blob()}));
let failed=false;
function fail(){
 if(failed||drawn())return;failed=true;
 try{if(!missed.size||sessionStorage.getItem(KEY))throw 0}catch{show();return}
 setTimeout(()=>fresh().then(()=>{sessionStorage.setItem(KEY,'1');location.reload()}).catch(show),1500);
}
window.atlasMissed=fail;   // the globe calls it when it cannot start
document.addEventListener('error',e=>{
 const s=e.target;if(s.tagName!=='SCRIPT'||!s.src.startsWith(location.origin+'/'))return;
 if(!drawn()){missed.add(s.src);return}
 // A file asked for after the page is drawn: once more, and the page goes on without it.
 if(!s.dataset.again){const c=document.createElement('script');c.src=s.src;c.onload=s.onload;c.dataset.again='';setTimeout(()=>document.head.append(c),5000)}
},true);
document.addEventListener('DOMContentLoaded',()=>{if(missed.size&&!window.AtlasGlobe)fail()});
const watch=setInterval(()=>{
 if(drawn()){clearInterval(watch);note?.remove();delete document.documentElement.dataset.missed;try{sessionStorage.removeItem(KEY)}catch{}}
 else if(note){if(said!==tongue())words()}
 else if(document.body&&performance.now()-Math.max(0,...performance.getEntriesByType('resource').map(r=>r.responseEnd))>15000)show();
},500);
})();
