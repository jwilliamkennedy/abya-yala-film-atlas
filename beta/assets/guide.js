/* The atlas guide (3 Dec 2026). A card on a first visit, a "?" button that brings it back,
   and a one-time note on the lines the first time a theme is chosen. The two paragraphs are John's.
   ?guide=1 opens the card on every visit (for classes on shared computers). */
(()=>{'use strict';
const SEEN='atlas-guide-seen',LINES='atlas-guide-lines-seen';
const get=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
const set=k=>{try{localStorage.setItem(k,'1')}catch(e){}};
const forced=/[?&]guide=1\b/.test(location.search);
const h=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
const ROWS=[['Find','Films, filmmakers, languages'],['Filmmakers','A to Z, or those at the centre'],['Topics','Light every land whose films carry a topic'],['Genres','Form, length, years'],['Playlist','Set two films side by side and cite why']];
let card=null,opener=null;

function build(){
 const c=h('section','atlas-guide');c.id='atlas-guide';c.setAttribute('role','dialog');c.setAttribute('aria-modal','false');c.setAttribute('aria-labelledby','atlas-guide-title');c.hidden=true;
 const head=h('div','atlas-guide-head'),title=h('h2',null,'Using the Atlas');title.id='atlas-guide-title';
 const x=h('button','atlas-guide-x','×');x.type='button';x.setAttribute('aria-label','Close');x.title='Close';x.addEventListener('click',()=>close());
 head.append(title,x);
 /* The card moves by its heading and resizes from its lower-right corner (desktop); where it was left is remembered. */
 head.addEventListener('pointerdown',e=>{
  if(e.button!==0||e.target.closest('button')||matchMedia('(max-width:760px)').matches)return;
  const host=c.offsetParent||c.parentElement,hb=host.getBoundingClientRect(),cb=c.getBoundingClientRect(),dx=e.clientX-cb.left,dy=e.clientY-cb.top;
  head.setPointerCapture(e.pointerId);c.classList.add('is-moving');e.preventDefault();
  const move=ev=>{const l=Math.max(0,Math.min(hb.width-cb.width,ev.clientX-hb.left-dx)),t=Math.max(0,Math.min(hb.height-48,ev.clientY-hb.top-dy));c.style.left=l+'px';c.style.top=t+'px';};
  const up=()=>{head.removeEventListener('pointermove',move);c.classList.remove('is-moving');keep(c);};
  head.addEventListener('pointermove',move);head.addEventListener('pointerup',up,{once:true});head.addEventListener('pointercancel',up,{once:true});
 });
 if(window.ResizeObserver){let t=0;new ResizeObserver(()=>{clearTimeout(t);t=setTimeout(()=>{if(!c.hidden&&c.style.width)keep(c);},300);}).observe(c);}
 c.addEventListener('pointerup',()=>{const r=c.getBoundingClientRect();if(!c.hidden&&!matchMedia('(max-width:760px)').matches&&(Math.abs(r.width-c.__w)>2||Math.abs(r.height-c.__h)>2)){c.style.width=r.width+'px';c.style.height=r.height+'px';keep(c);}});
 const p1=h('p','atlas-guide-lead','The names on the Atlas correspond to land, language, or kin named by directors and collectives as their own. Press a name to open its films.');
 const dl=h('dl','atlas-guide-rows');for(const [k,v] of ROWS){dl.append(h('dt',null,k),h('dd',null,v));}
 const p2=h('p','atlas-guide-lines','Lines connect films that share a theme, illustrating comparative relationships in subject matter, production, and style.');
 const foot=h('div','atlas-guide-foot'),keys=h('small',null,'Drag to turn · scroll to zoom · arrow keys'),go=h('button','atlas-guide-go','Begin');go.type='button';go.addEventListener('click',()=>close());
 foot.append(keys,go);c.append(head,p1,dl,p2,foot);
 return c;
}
const BOX='atlas-guide-box';
function keep(c){const r=c.getBoundingClientRect();c.__w=r.width;c.__h=r.height;try{localStorage.setItem(BOX,JSON.stringify({l:c.style.left,t:c.style.top,w:c.style.width,h:c.style.height}))}catch(e){}}
function restore(c){if(matchMedia('(max-width:760px)').matches)return;let b=null;try{b=JSON.parse(localStorage.getItem(BOX)||'null')}catch(e){}if(!b)return;
 const host=c.parentElement.getBoundingClientRect();if(b.l&&parseFloat(b.l)<host.width-80)c.style.left=b.l;if(b.t&&parseFloat(b.t)<host.height-80)c.style.top=b.t;if(b.w)c.style.width=b.w;if(b.h)c.style.height=b.h;}
function open(focus){
 const host=document.getElementById('atlas-rotational-globe');if(!host)return;
 if(!card||!host.contains(card)){card=build();host.append(card);}
 card.hidden=false;restore(card);{const r=card.getBoundingClientRect();card.__w=r.width;card.__h=r.height;}document.documentElement.dataset.guide='open';opener?.setAttribute('aria-expanded','true');
 if(focus)card.querySelector('.atlas-guide-go')?.focus({preventScroll:true});
}
function close(){
 if(!card||card.hidden)return;card.hidden=true;delete document.documentElement.dataset.guide;set(SEEN);
 if(opener){opener.setAttribute('aria-expanded','false');if(card.contains(document.activeElement))opener.focus({preventScroll:true});}
}
function addOpener(){
 const tools=document.querySelector('#atlas-rotational-globe .globe-view-tools');if(!tools||tools.querySelector('#globe-guide-open'))return !!tools;
 opener=h('button','globe-guide-open','?');opener.id='globe-guide-open';opener.type='button';opener.setAttribute('aria-label','Using the Atlas');opener.title='Using the Atlas';opener.setAttribute('aria-controls','atlas-guide');opener.setAttribute('aria-expanded','false');
 opener.addEventListener('click',()=>{if(card&&!card.hidden)close();else open(true);});
 tools.prepend(opener);return true;
}
/* The first time a theme is chosen, one line on what the lines are, under the theme panel. */
function linesNote(){
 if(get(LINES))return;const panel=document.getElementById('globe-theme-panel');if(!panel||document.getElementById('atlas-guide-note'))return;
 const n=h('div','atlas-guide-note');n.id='atlas-guide-note';n.setAttribute('role','note');
 const ok=h('button',null,'Got it');ok.type='button';ok.addEventListener('click',()=>{set(LINES);n.remove();});
 n.append(h('span',null,'Lines connect films that share a topic.'),ok);panel.after(n);
}
document.addEventListener('change',e=>{if(e.target?.id!=='weave-map-theme')return;if(e.target.value)linesNote();else document.getElementById('atlas-guide-note')?.remove();},true);

/* The globe handles Escape on the document; the card takes it first while it is open. */
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&card&&!card.hidden){e.preventDefault();e.stopImmediatePropagation();close();}},true);
let first=true;
function tick(){
 if(!addOpener())return;
 if(first&&!document.documentElement.dataset.atlasHome&&document.documentElement.dataset.globeEntry==='ready'&&!document.documentElement.dataset.opening){first=false;/* automated browsers (the site's checks) start without the card */if(forced||(!get(SEEN)&&!navigator.webdriver))open(false);}
}
const mo=new MutationObserver(tick);
function start(){tick();mo.observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['data-globe-entry','data-opening']});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
window.AtlasGuide={open:()=>open(true),close};
})();
