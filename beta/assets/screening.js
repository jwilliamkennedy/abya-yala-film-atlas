/* Screening list: films a teacher or viewer gathers across the atlas, kept in this browser. */
(()=>{'use strict';const KEY='atlas-screening-v1';
const load=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'[]');}catch(e){return [];}};
const save=l=>{try{localStorage.setItem(KEY,JSON.stringify(l));}catch(e){}window.dispatchEvent(new Event('screening-change'));};
// A film can have two ids: its page names the other (data-also).
const ids=b=>[b.dataset.fid,...(b.dataset.also||'').split(' ')],has=b=>load().some(x=>ids(b).includes(x.fid));
const toggle=(b,item)=>{const l=load(),rest=l.filter(x=>!ids(b).includes(x.fid));save(rest.length<l.length?rest:[...l,{...item,added:Date.now(),note:''}]);};
const paint=()=>{const n=load().length;for(const b of document.querySelectorAll('[data-screen]')){const on=has(b);b.setAttribute('aria-pressed',String(on));b.textContent=on?'✓ Saved':'Save';b.setAttribute('aria-description',b.dataset.title);}
 for(const c of document.querySelectorAll('[data-screen-count]'))c.textContent=n?`Saved (${n})`:'Saved';};
document.addEventListener('click',e=>{const b=e.target.closest('[data-screen]');if(!b)return;e.preventDefault();
 toggle(b,{fid:b.dataset.fid,rid:b.dataset.rid,title:b.dataset.title,year:b.dataset.year||'',maker:b.dataset.maker,page:new URL(b.dataset.page,location.href).href,watch:b.dataset.watch||''});paint();});
window.addEventListener('screening-change',paint);window.addEventListener('storage',e=>{if(e.key===KEY)paint();});
// A page brought back whole by Back or Forward: what was saved since is shown.
window.addEventListener('pageshow',e=>{if(e.persisted)window.dispatchEvent(new Event('screening-change'));});
window.AtlasScreening={load,save};if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',paint);else paint();})();
