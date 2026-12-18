/* The opening screen (4 Dec 2026). On a first visit, stills from the atlas drift and change around the title
   until the reader presses Enter; each still names its film and opens it on the globe.
   The films come from the globe's own published index, so a still never points at a film that is not on the atlas.
   ?opening=1 shows it on any visit. A link that already names a film, land or view never shows it.
   On Enter (5 Dec 2026) the stills travel to their own lands on the globe and become its stills at rest, where the globe is ready and has room for them;
   the rest fade where they are. With reduced motion, or before the globe is ready, the screen fades as it did. ?motion=1 asks for the full motion on one visit. */
(()=>{'use strict';
const root=document.documentElement,box=document.getElementById('atlas-opening');
if(!box||root.dataset.opening!=='on')return;
const field=box.querySelector('.ao-field'),enter=box.querySelector('.ao-enter');
const SEEN='atlas-opening-seen';
const seen=()=>{try{localStorage.setItem(SEEN,'1')}catch(e){}};
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches&&new URLSearchParams(location.search).get('motion')!=='1';
/* The globe's own stills wait unseen while this screen is up. */
root.classList.add('ao-hold-stills');
/* Places around the title, by screen width. Each is [left, top, width, shape]: left and top in % of the screen
   (negative counts from the right or bottom edge), width in vw, shape as width / height.
   Tall places take posters and wide places take stills, so no image is cropped against its grain;
   every place stays clear of the title and of the other places. */
const P=.7,S=1,L=1.5;
const WIDE=[[2,6,13,L],[17,3,7.5,P],[33,4,9,L],[3,37,8.5,P],[2,-5,12,L],[17,-14,7.5,S],[-2,4,8.5,P],[-13,7,10,L],[-3,38,12.5,L],[-5,-4,8,P],[-21,-6,9,L],[37,-4,7,S]];
const MEDIUM=[[3,4,16,L],[23,3,10,P],[-3,3,11,P],[-19,6,15,L],[3,-4,16,L],[23,-3,10,P],[-3,-5,16,L],[-23,-3,11,S]];
const NARROW=[[3,2.5,30,L],[37,2,22,P],[-3,3,30,L],[3,-3,30,L],[37,-2,22,P],[-3,-4,30,L]];
const layout=()=>innerWidth<=760?NARROW:innerWidth<1200?MEDIUM:WIDE;
const BAD_HOST=/(^|\.)(ytimg\.com|youtube\.com)$/;
let pool=[],ready=[],loading=0,shown=new Set(),slots=[],timer=0,closed=false;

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
  byFilm.set(f.film,{id:f.id,film:f.film,land:ref.id,title:f.title||'',maker:f.maker||'',year:f.year||'',src,href:linkFor(f,ref.id)});
 }
 pool=[...byFilm.values()];
 for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
 return pool.length>0;
}
/* Keep a few images loaded ahead, each checked to load at a usable size. */
function feed(){
 while(!closed&&loading<4&&ready.length<14&&pool.length){
  const f=pool.shift();loading++;
  const img=new Image();img.referrerPolicy='no-referrer';img.decoding='async';
  let done=false;const end=ok=>{if(done)return;done=true;loading--;clearTimeout(t);if(ok&&img.naturalWidth>=220&&img.naturalHeight>=140){f.w=img.naturalWidth;f.h=img.naturalHeight;ready.push(f);}feed();};
  const t=setTimeout(()=>end(false),6000);
  img.onload=()=>end(true);img.onerror=()=>end(false);img.src=f.src;
 }
}
/* The next loaded film for a place of this shape, by a filmmaker not already on screen. */
function next(shape){
 const makers=new Set(slots.map(s=>s.film&&s.film.maker).filter(Boolean));
 const fits=f=>{const r=f.w/f.h;return shape<1?r<.95:shape>1.2?r>1.2:r>.8&&r<1.35;};
 let i=ready.findIndex(f=>!shown.has(f.film)&&!makers.has(f.maker)&&fits(f));
 if(i<0)i=ready.findIndex(f=>!shown.has(f.film)&&!makers.has(f.maker));
 if(i<0)return null;
 const f=ready.splice(i,1)[0];shown.add(f.film);feed();return f;
}
function card(slot,f){
 const a=slot.a,img=a.querySelector('img');
 a.href=f.href;a.setAttribute('aria-label',[f.title,f.maker].filter(Boolean).join(', '));
 img.referrerPolicy='no-referrer';img.src=f.src;img.alt='';
 a.querySelector('.ao-veil b').textContent=f.title;
 a.querySelector('.ao-veil small').textContent=[f.maker,f.year].filter(Boolean).join(' · ');
 slot.film=f;
}
function makeSlot([x,y,w,shape],k){
 const wrap=document.createElement('div');wrap.className='ao-slot';
 if(x<0)wrap.style.right=(-x)+'%';else wrap.style.left=x+'%';
 if(y<0)wrap.style.bottom=(-y)+'%';else wrap.style.top=y+'%';
 const px=Math.round(Math.max(innerWidth<=760?96:120,Math.min(innerWidth<=760?150:300,innerWidth*w/100)));
 wrap.style.width=px+'px';wrap.style.animationDelay=(-1.3*k)+'s';
 const a=document.createElement('a');a.className='ao-card';a.style.height=Math.round(px/shape)+'px';
 a.innerHTML='<img alt=""><span class="ao-veil"><b></b><small></small></span>';
 a.addEventListener('click',()=>{seen();});
 wrap.append(a);field.append(wrap);
 const slot={wrap,a,shape,film:null,busy:false};
 a.addEventListener('pointerenter',()=>slot.hold=true);a.addEventListener('pointerleave',()=>slot.hold=false);
 a.addEventListener('focus',()=>slot.hold=true);a.addEventListener('blur',()=>slot.hold=false);
 return slot;
}
/* Fill the empty places as images arrive, then change one place every few seconds. */
function fillEmpty(){
 for(const slot of slots){if(slot.film||slot.busy)continue;const f=next(slot.shape);if(!f)return;slot.busy=true;card(slot,f);
  setTimeout(()=>{slot.a.classList.add('show');slot.busy=false;},60+120*slots.indexOf(slot));}
}
function swap(){
 if(slots.some(s=>!s.film)){fillEmpty();return;}
 const can=slots.filter(s=>!s.busy&&!s.hold);if(!can.length)return;
 const slot=can[Math.floor(Math.random()*can.length)],f=next(slot.shape);if(!f)return;
 slot.busy=true;slot.a.classList.remove('show');
 setTimeout(()=>{if(closed)return;card(slot,f);requestAnimationFrame(()=>requestAnimationFrame(()=>{slot.a.classList.add('show');slot.busy=false;}));},700);
}
function start(){
 if(closed)return;
 slots=layout().map(makeSlot);feed();
 const first=setInterval(()=>{if(closed||slots.every(s=>s.film)){clearInterval(first);return;}fillEmpty();},250);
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
/* While the screen is up, the page behind it cannot take focus or clicks. */
const benched=[];
for(const el of document.body.children){if(el!==box&&!el.inert&&el.tagName!=='SCRIPT'){el.inert=true;benched.push(el);}}
/* A new size gets a new arrangement; the films on screen go back to the front of the line. */
let rz=0;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{if(closed||!slots.length)return;
 for(const s of slots){if(s.film){shown.delete(s.film.film);ready.unshift(s.film);}s.wrap.remove();}
 slots=layout().map(makeSlot);fillEmpty();},300);});
function finish(){root.classList.remove('ao-hold-stills');delete root.dataset.opening;box.remove();const home=document.getElementById('atlas-home');if(home)home.inert=false;try{window.AtlasDesktop&&window.AtlasDesktop.seatDone&&window.AtlasDesktop.seatDone()}catch(e){}try{window.AtlasGlobe&&window.AtlasGlobe.drift&&window.AtlasGlobe.drift()}catch(e){}}
/* The stills travel to the globe. Each one the globe has seated moves to its place and takes its shape; the globe's own still then shows beneath it and the travelling one fades. */
/* The new home (17 Dec 2026), once it stands on the page, takes the stills in place of the old globe. */
function home(){return root.dataset.atlasHome==='ready'&&window.AtlasDesktop&&window.AtlasDesktop.seat?window.AtlasDesktop:null}
function fly(up,seats){
 const G=home()||window.AtlasGlobe,to=new Map(seats.map(r=>[r.i,r])),T=1000,EASE='cubic-bezier(.55,0,.15,1)';let order=0,last=0;
 root.dataset.entryFlight='1';
 const moves=up.map((slot,i)=>{const a=slot.a,r=a.getBoundingClientRect();return {slot,a,r,seat:to.get(i)};});
 for(const s of slots)if(!up.includes(s))s.wrap.remove();
 for(const m of moves){const a=m.a,r=m.r;
  a.style.cssText='position:fixed;margin:0;left:'+r.left+'px;top:'+r.top+'px;width:'+r.width+'px;height:'+r.height+'px;transform:none;transition:none;opacity:1';
  box.append(a);m.slot.wrap.remove();}
 box.classList.add('ao-flying');
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  for(const m of moves){const a=m.a,seat=m.seat;
   if(!seat){a.style.transition='opacity .5s ease,transform .5s ease';a.style.opacity='0';a.style.transform='scale(.95)';continue;}
   const d=45*order++;last=d;
   a.style.transition=['left','top','width','height','border-radius','box-shadow'].map(k=>k+' '+T+'ms '+EASE+' '+d+'ms').join(',');
   a.style.left=seat.x+'px';a.style.top=seat.y+'px';a.style.width=seat.w+'px';a.style.height=seat.h+'px';a.style.borderRadius='9px';a.style.boxShadow='0 10px 26px rgba(6,10,16,.36),0 1px 3px rgba(6,10,16,.3)';}
  setTimeout(()=>{try{G.seatDone()}catch(e){}root.classList.remove('ao-hold-stills');box.classList.add('ao-landed');setTimeout(finish,620);},T+last+80);
 }));
}
function close(){
 if(closed)return;closed=true;clearInterval(timer);seen();
 for(const el of benched)el.inert=false;
 const H=home(),G=H||window.AtlasGlobe,up=slots.filter(s=>s.film&&!s.busy&&s.a.classList.contains('show'));let seats=[];
 const home_=document.getElementById('atlas-home');if(home_&&H)home_.inert=false;
 if(!reduce&&up.length&&G&&G.seat&&(H||root.dataset.globeEntry==='ready')){try{seats=G.seat(up.map(s=>({land:s.film.land,film:s.film.id,w:s.film.w,h:s.film.h})))||[]}catch(e){seats=[]}}
 if(seats.length){fly(up,seats);return;}
 box.classList.add('ao-closing');
 setTimeout(finish,reduce?0:700);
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
