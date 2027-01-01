/* What's new (7 Dec 2026). Reads data/first-seen.json, the date each film first appeared on the atlas
   (kept by tools/atlas/first_seen.py at every rebuild), and
   1. marks with "New" every film thumbnail on the globe whose film first appeared in the past seven days;
   2. shows a small dated card at the lower left while no land is open: how many films and filmmakers came onto
      the atlas this week, with four of their stills that open the film. Closing it hides it until newer films arrive. */
(()=>{'use strict';
if(!window.AtlasRoute?.globe||document.documentElement.dataset.atlasHome)return;   // the home marks nothing New
const DAYS=7,SEEN='atlas-new-seen';
const h=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const cutoff=(()=>{const d=new Date();d.setDate(d.getDate()-(DAYS-1));return iso(d);})();
let first=null,latest='';
const fresh=id=>!!first&&(first.get(id)||'')>=cutoff;

function mark(frame){
 if(!first||!frame?.dataset?.film||frame.querySelector(':scope>.atlas-new-mark'))return;
 if(fresh(frame.dataset.film)){const m=h('span','atlas-new-mark','New');m.title='First on the Atlas this week';frame.append(m);}
}
window.AtlasNew={mark,is:fresh,get latest(){return latest},get cutoff(){return cutoff}};

fetch(new URL('data/first-seen.json',document.baseURI)).then(r=>r.ok?r.json():null).then(j=>{
 if(!j?.dates)return;first=new Map();
 for(const [day,ids] of Object.entries(j.dates))for(const id of ids)first.set(id,day);
 latest=Object.keys(j.dates).sort().pop()||'';
 document.querySelectorAll('.globe-thumb-frame[data-film]').forEach(mark);
 waitForGlobe();
}).catch(()=>{});

/* ---------- the card ---------- */
let card=null,films=[];
function waitForGlobe(){
 let tries=0;const t=setInterval(()=>{
  tries++;const g=window.AtlasGlobe,C=window.AtlasCollectionEditor;
  if(g?.active&&g.revealed&&C?.globeCreditIndex&&g.discovery?.publication==='ready'&&(window.ATLAS_WATCH||tries>40)){clearInterval(t);build(C);}
  else if(tries>120)clearInterval(t);
 },500);
}
function seen(){try{return localStorage.getItem(SEEN)||''}catch(e){return ''}}
function dismiss(){try{localStorage.setItem(SEEN,latest)}catch(e){}card?.remove();card=null;}
function range(days){
 const ui=document.documentElement.lang||'en',lang=/^en\b/.test(ui)?'en-GB':ui,a=new Date(days[0]+'T12:00'),b=new Date(days[days.length-1]+'T12:00');
 const dm={day:'numeric',month:'long'};
 if(days[0]===days[days.length-1])return a.toLocaleDateString(lang,{...dm,year:'numeric'});
 if(a.getMonth()===b.getMonth())return a.getDate()+'–'+b.toLocaleDateString(lang,{...dm,year:'numeric'});
 return a.toLocaleDateString(lang,dm)+' – '+b.toLocaleDateString(lang,{...dm,year:'numeric'});
}
function build(C){
 if(seen()>=latest)return;
 const idx=C.globeCreditIndex(),credits=idx.films.filter(f=>fresh(f.film));if(!credits.length)return;
 const filmIds=new Set(credits.map(f=>f.film)),makers=new Set(credits.map(f=>f.record)),days=[...new Set(credits.map(f=>first.get(f.film)))].sort();
 // Four stills from the newest days, each from a different filmmaker and placed on the globe; films that play on the
 // atlas first, then an order that changes each day rather than the alphabet.
 const mapped=f=>(idx.refs.get(f.id)||[]).length>0,picked=[],used=new Set(),today=new Date().toDateString();
 const playable=new Set((window.ATLAS_WATCH?.films||[]).filter(w=>(w.links||[]).some(l=>l.embed)).map(w=>w.fid)),plays=f=>playable.has(f.film)?0:1;
 const mix=s=>{let x=2166136261;for(const ch of s+today)x=Math.imul(x^ch.charCodeAt(0),16777619);return x>>>0;};
 for(const f of credits.slice().sort((a,b)=>(first.get(b.film)||'').localeCompare(first.get(a.film)||'')||plays(a)-plays(b)||mix(a.id)-mix(b.id))){
  if(picked.length>=4)break;if(used.has(f.record)||!C.sourceImage(f)||!mapped(f))continue;used.add(f.record);picked.push(f);
 }
 films=picked;
 const host=document.getElementById('atlas-rotational-globe');if(!host)return;
 card=h('section','atlas-new-card');card.id='atlas-new-card';card.setAttribute('aria-labelledby','atlas-new-title');
 const head=h('div','atlas-new-head'),title=h('h2',null,'What’s new');title.id='atlas-new-title';
 const x=h('button','atlas-new-x','×');x.type='button';x.setAttribute('aria-label','Close');x.title='Close';x.addEventListener('click',dismiss);
 head.append(title,x);
 const when=h('p','atlas-new-when',range(days));
 const count=h('p','atlas-new-count');count.append(h('b',null,filmIds.size.toLocaleString()),h('span',null,filmIds.size===1?'film':'films'),document.createTextNode(' · '),h('b',null,makers.size.toLocaleString()),h('span',null,makers.size===1?'filmmaker':'filmmakers'));
 card.append(head,when,count);
 if(films.length){
  const row=h('div','atlas-new-stills');
  for(const f of films){
   const b=h('button','atlas-new-film');b.type='button';b.title=f.title+(f.maker?' — '+f.maker:'');b.setAttribute('aria-label',f.title+(f.maker?', '+f.maker:''));
   const pic=h('span','atlas-new-pic'),img=h('img');img.alt='';img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';img.addEventListener('error',()=>b.remove(),{once:true});img.src=C.sourceImage(f);pic.append(img);
   b.append(pic,h('span','atlas-new-film-title',f.title));
   b.addEventListener('click',()=>{if(window.AtlasGlobe?.openFilm(f.id))card.hidden=true;});
   row.append(b);
  }
  card.append(row);
 }
 host.append(card);watch();
}
/* The card shows only at rest: not over an open land's films, the guide, the opening, a menu or Connect. */
function watch(){
 const host=document.getElementById('atlas-rotational-globe');
 const tick=()=>{
  if(!card)return;
  // Away whenever the film panel (a land's films, or a theme's) takes the foot of the globe where the card sits.
  const panel=document.getElementById('globe-encounter'),pr=panel?.getClientRects().length?panel.getBoundingClientRect():null,open=!!pr&&pr.height>40&&getComputedStyle(panel).visibility!=='hidden'&&pr.left<card.offsetLeft+card.offsetWidth+(host?.getBoundingClientRect().left||0);
  const guide=document.getElementById('atlas-guide'),opening=document.getElementById('atlas-opening');
  const busy=open||(guide&&!guide.hidden)||(opening&&opening.getClientRects().length>0&&getComputedStyle(opening).visibility!=='hidden')||!!host?.dataset.menu||host?.classList.contains('globe-night')||host?.classList.contains('has-stage')||host?.dataset.layout==='compact';
  if(busy)card.dataset.away='true';else{delete card.dataset.away;card.hidden=false;}
  setTimeout(tick,600);
 };
 tick();
}
})();
