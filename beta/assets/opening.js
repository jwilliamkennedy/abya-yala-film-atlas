/* The opening screen (4 Dec 2026). On a first visit, stills from the atlas drift and change around the title
   until the reader presses Enter; each still names its film and opens it on the globe.
   The films come from the globe's own published index, so a still never points at a film that is not on the atlas.
   ?opening=1 shows it on any visit. A link that already names a film, land or view never shows it. */
(()=>{'use strict';
const root=document.documentElement,box=document.getElementById('atlas-opening');
if(!box||root.dataset.opening!=='on')return;
const field=box.querySelector('.ao-field'),enter=box.querySelector('.ao-enter');
const SEEN='atlas-opening-seen';
const seen=()=>{try{localStorage.setItem(SEEN,'1')}catch(e){}};
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone=()=>matchMedia('(max-width:760px)').matches;
/* Places around the title, as [left %, top %, width px]; a negative left counts from the right edge. */
const WIDE=[[1.5,7,168],[14,2.5,124],[3.5,39,196],[2,71,150],[16,79,128],[38,3,112],[-1.5,9,168],[-4,42,192],[-2,73,152],[-16,80,128],[57,81,118]];
const NARROW=[[3,3.5,108],[37,2,96],[-3,4.5,108],[4,78,108],[37,82,96],[-3,77,108]];
const BAD_HOST=/(^|\.)(ytimg\.com|youtube\.com)$/;
let pool=[],shown=new Set(),slots=[],timer=0,closed=false;

function esc(s){return String(s==null?'':s)}
function linkFor(f,land){const u=new URL('./',document.baseURI);if(land)u.searchParams.set('land',land);u.searchParams.set('film',f.id);u.searchParams.set('open','film');return u.pathname+u.search;}
function buildPool(){
 const E=window.AtlasCollectionEditor;let idx;try{idx=E&&E.globeCreditIndex&&E.globeCreditIndex()}catch(e){idx=null}
 if(!idx||!idx.films||!idx.films.length)return false;
 const byFilm=new Map();
 for(const f of idx.films){
  if(byFilm.has(f.film))continue;
  let src='';try{src=String(E.sourceImage(f)||'')}catch(e){}
  if(!src)continue;
  try{const h=new URL(src,document.baseURI);if(BAD_HOST.test(h.hostname))continue;src=h.href}catch(e){continue}
  const ref=(idx.refs.get(f.id)||[]).find(r=>r&&r.mapped!==false&&r.id);
  if(!ref)continue;
  byFilm.set(f.film,{id:f.id,film:f.film,title:f.title||'',maker:f.maker||'',year:f.year||'',src,href:linkFor(f,ref.id)});
 }
 pool=[...byFilm.values()];
 for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
 return pool.length>0;
}
/* Take the next film whose maker is not already on screen and whose image loads at a usable size. */
function next(){
 return new Promise(resolve=>{
  const makers=new Set(slots.map(s=>s.film&&s.film.maker).filter(Boolean));
  const tryOne=()=>{
   if(closed)return resolve(null);
   const i=pool.findIndex(f=>!shown.has(f.film)&&!makers.has(f.maker));
   if(i<0)return resolve(null);
   const f=pool.splice(i,1)[0];shown.add(f.film);
   const img=new Image();img.referrerPolicy='no-referrer';img.decoding='async';
   const t=setTimeout(()=>{img.onload=img.onerror=null;tryOne();},6000);
   img.onload=()=>{clearTimeout(t);if(img.naturalWidth>=220&&img.naturalHeight>=140){f.w=img.naturalWidth;f.h=img.naturalHeight;resolve(f);}else tryOne();};
   img.onerror=()=>{clearTimeout(t);tryOne();};
   img.src=f.src;
  };
  tryOne();
 });
}
function card(slot,f){
 const a=slot.a,img=a.querySelector('img'),ratio=Math.max(.68,Math.min(1.6,f.w/f.h));
 a.href=f.href;a.setAttribute('aria-label',[f.title,f.maker].filter(Boolean).join(', '));
 a.style.height=Math.round(slot.w/ratio)+'px';
 img.referrerPolicy='no-referrer';img.src=f.src;img.alt='';
 a.querySelector('.ao-veil b').textContent=f.title;
 a.querySelector('.ao-veil small').textContent=[f.maker,f.year].filter(Boolean).join(' · ');
 slot.film=f;
}
function makeSlot([x,y,w],k){
 const wrap=document.createElement('div');wrap.className='ao-slot';
 wrap.style.top=y+'%';if(x<0)wrap.style.right=(-x)+'%';else wrap.style.left=x+'%';
 wrap.style.width=w+'px';wrap.style.animationDelay=(-1.3*k)+'s';
 const a=document.createElement('a');a.className='ao-card';
 a.innerHTML='<img alt=""><span class="ao-veil"><b></b><small></small></span>';
 a.addEventListener('click',()=>{seen();});
 wrap.append(a);field.append(wrap);
 const slot={wrap,a,w,film:null,busy:false};
 a.addEventListener('pointerenter',()=>slot.hold=true);a.addEventListener('pointerleave',()=>slot.hold=false);
 a.addEventListener('focus',()=>slot.hold=true);a.addEventListener('blur',()=>slot.hold=false);
 return slot;
}
async function fill(slot,delay){
 const f=await next();if(!f||closed)return;
 await new Promise(r=>setTimeout(r,delay||0));
 card(slot,f);requestAnimationFrame(()=>slot.a.classList.add('show'));
}
async function swap(){
 const ready=slots.filter(s=>s.film&&!s.busy&&!s.hold);
 if(!ready.length)return;
 const slot=ready[Math.floor(Math.random()*ready.length)];slot.busy=true;
 const f=await next();
 if(!f||closed){slot.busy=false;return;}
 slot.a.classList.remove('show');
 setTimeout(()=>{if(closed)return;card(slot,f);requestAnimationFrame(()=>requestAnimationFrame(()=>{slot.a.classList.add('show');slot.busy=false;}));},700);
}
function start(){
 if(closed)return;
 slots=(phone()?NARROW:WIDE).map(makeSlot);
 slots.forEach((s,k)=>fill(s,180*k));
 if(!reduce)timer=setInterval(swap,2600);
}
function counts(){
 const put=(k,v)=>{const b=box.querySelector('[data-ao-n="'+k+'"]');if(b&&v)b.textContent=v;};
 let f=document.querySelector('[data-rail-n="films"]')?.textContent.trim(),m=document.querySelector('[data-rail-n="makers"]')?.textContent.trim();
 /* The rail is not drawn on a phone; the atlas's own ledger carries the same two numbers. */
 if(!(f&&m)){const n=[...document.querySelectorAll('.atlas-ledger b')].map(b=>b.textContent.trim()).filter(Boolean);if(n.length>=2){f=n[0];m=n[1];}}
 if(!(f&&m)){try{const c=JSON.parse(localStorage.getItem('atlas-counts')||'null');if(c&&c.length>=2){f=c[0];m=c[1];}}catch(e){}}
 if(f&&m){put('films',f);put('makers',m);box.querySelector('.ao-counts').hidden=false;return true;}
 return false;
}
function close(){
 if(closed)return;closed=true;clearInterval(timer);seen();
 box.classList.add('ao-closing');
 setTimeout(()=>{delete root.dataset.opening;box.remove();},reduce?0:700);
}
enter.addEventListener('click',close);
window.addEventListener('keydown',e=>{if(!closed&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close();}},true);
try{enter.focus({preventScroll:true})}catch(e){}
/* Wait for the atlas's data; the title and Enter are usable from the first moment. */
let tries=0;(function wait(){if(closed)return;if(buildPool())return start();if(++tries<240)setTimeout(wait,250);})();
/* Where neither is on the page (a phone), count as the atlas's ledger does: co-directed works once, labelled collaborators not counted. */
async function ledger(){
 const A=window.AtlasCatalogue||window.Atlas;if(!A||!A.allRecords)return false;if(A.ready)await A.ready;
 const R=A.allRecords().filter(r=>!/^collaborator/i.test(r.entity||''));if(!R.length)return false;
 const norm=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 let films=0;try{const W=window.AtlasArtwork;if(W&&W.groupCredits)films=W.groupCredits(R.flatMap(r=>(r.films||[]).map(f=>({r,f}))),null,null).length;}catch(e){}
 if(!films){const w=new Set();for(const r of R)for(const f of r.films||[]){const t=norm(f.title).split(' = ')[0];if(t)w.add(t+'|'+(f.year||''));}films=w.size;}
 const fmt=n=>n.toLocaleString('en-US');
 const put=(k,v)=>{const b=box.querySelector('[data-ao-n="'+k+'"]');if(b)b.textContent=v;};
 put('films',fmt(films));put('makers',fmt(R.length));box.querySelector('.ao-counts').hidden=false;return true;
}
let ctries=0;(function waitCounts(){if(closed)return;if(counts())return;if(++ctries===12){ledger().then(ok=>{if(!ok&&!closed)setTimeout(waitCounts,250);}).catch(()=>setTimeout(waitCounts,250));return;}if(ctries<240)setTimeout(waitCounts,250);})();
window.AtlasOpening={close};
})();
