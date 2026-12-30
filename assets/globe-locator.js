/* Where you are (7 Dec 2026). Once the globe is zoomed in far enough that the whole Earth is out of view, a small
   globe at the upper right shows the part of the Earth on screen as a gold frame, turned to the same place.
   With a theme on, the lands whose films carry it are small lights on it, so the theme's reach stays in view while
   reading one land. The chosen land is a gold point. Pressing it shows the whole Earth again.
   Reads only window.AtlasGlobe (camera, cinema markers, focus) and assets/world-50m.json, which the globe has already
   loaded. Hidden while a menu, a film or Connect is open, and on narrow screens. */
(()=>{'use strict';
if(!window.AtlasRoute?.globe||document.documentElement.dataset.atlasHome)return;   // the home has no inset, and needs no outline
const SIZE=112,R=SIZE/2-3;
const h=(tag,cls)=>{const e=document.createElement(tag);if(cls)e.className=cls;return e;};
let land=null,box=null,cv=null,ctx=null,proj=null,path=null,lastKey='',markKey='',lights=[],shown=false,host=null;

Promise.all([
 fetch(new URL('assets/world-50m.json',document.baseURI)).then(r=>r.ok?r.json():null),
 new Promise(res=>{const t=setInterval(()=>{if(window.d3&&window.topojson&&window.AtlasGlobe?.active&&window.AtlasGlobe.revealed){clearInterval(t);res();}},400);})
]).then(([world])=>{
 if(!world)return;land=topojson.feature(world,world.objects.land);
 host=document.getElementById('atlas-rotational-globe');if(!host)return;
 box=h('button','globe-locator');box.type='button';box.hidden=true;
 const label='Where you are on the Earth. Press to see the whole Earth.';box.setAttribute('aria-label',label);box.title=label;
 cv=h('canvas');cv.setAttribute('aria-hidden','true');box.append(cv);host.append(box);
 const dpr=Math.min(2,window.devicePixelRatio||1);cv.width=cv.height=SIZE*dpr;cv.style.width=cv.style.height=SIZE+'px';ctx=cv.getContext('2d');ctx.scale(dpr,dpr);
 proj=d3.geoOrthographic().scale(R).translate([SIZE/2,SIZE/2]).clipAngle(90);path=d3.geoPath(proj,ctx);
 box.addEventListener('click',wholeEarth);
 loop();
}).catch(()=>{});

// The theme's lands and the chosen land, read again only when the filters change.
function filterKey(){const v=id=>document.getElementById(id)?.value||'';return [v('weave-map-theme'),v('weave-map-theme-second'),v('globe-period'),v('globe-filter-language'),v('globe-filter-form'),v('globe-filter-length')].join('|');}
function readLights(){const k=filterKey();if(k===markKey)return;markKey=k;const themed=!!(k.split('|')[0]||k.split('|')[1]);lights=themed?window.AtlasGlobe.cinemaMarkers.filter(m=>m.credits>0).map(m=>m.coordinate):[];}

function view(){
 const g=window.AtlasGlobe,c=g.camera,s=g.screenGlobe;if(!c||!s||!s.radius||!s.width)return null;
 // The map's own measure of the Earth's radius on screen; the screen at the inset's scale is the frame.
 const k=R/s.radius;
 return {center:c.center,zoom:c.zoom,w:s.width*k,h:s.height*k};
}
function busy(){
 if(!host||!box)return true;
 const d=host.dataset;return !!d.menu||d.layout==='compact'||host.classList.contains('has-stage')||host.classList.contains('globe-night')||window.innerWidth<761;
}
function loop(){
 if(document.hidden){setTimeout(loop,800);return;}
 const v=view(),want=!!v&&!busy()&&(shown?v.w<R*1.5:v.w<R*1.2);
 if(want!==shown){shown=want;box.hidden=!want;if(want)lastKey='';}
 if(shown)place();
 if(shown){
  readLights();
  const focus=window.AtlasGlobe.focus,chosen=focus?.settled&&focus.target?.coordinate;
  const key=[v.center[0].toFixed(2),v.center[1].toFixed(2),v.w.toFixed(1),markKey,lights.length,chosen?chosen.join(','):''].join(';');
  if(key!==lastKey){lastKey=key;draw(v,chosen);}
 }
 setTimeout(loop,shown?120:400);
}
// Below the bar, and below the chosen theme's key when one is shown there.
function place(){
 const hr=host.getBoundingClientRect();let top=68;
 for(const e of [host.querySelector('.globe-guide .globe-primary'),document.getElementById('globe-theme-key')]){if(!e||!e.getClientRects().length)continue;const r=e.getBoundingClientRect();if(r.height&&r.right>hr.right-140)top=Math.max(top,r.bottom-hr.top+10);}
 const px=Math.round(top)+'px';if(box.style.top!==px)box.style.top=px;
}
function draw(v,chosen){
 const css=getComputedStyle(box),ink=n=>css.getPropertyValue(n).trim();
 ctx.clearRect(0,0,SIZE,SIZE);proj.rotate([-v.center[0],-v.center[1]]);
 ctx.beginPath();path({type:'Sphere'});ctx.fillStyle=ink('--loc-sea')||'#2c3f59';ctx.fill();
 ctx.beginPath();path(land);ctx.fillStyle=ink('--loc-land')||'#56603f';ctx.fill();
 if(lights.length){ctx.fillStyle=ink('--loc-light')||'#f2e8cf';for(const c of lights){const p=proj(c);if(!p||d3.geoDistance(c,v.center)>Math.PI/2)continue;ctx.beginPath();ctx.arc(p[0],p[1],1.5,0,Math.PI*2);ctx.fill();}}
 // The part of the Earth on screen: a frame centred on the globe, the screen's shape at the inset's scale.
 const w=Math.max(4,Math.min(SIZE,v.w)),hh=Math.max(4,Math.min(SIZE,v.h)),x=SIZE/2-w/2,y=SIZE/2-hh/2;
 ctx.save();ctx.beginPath();path({type:'Sphere'});ctx.clip();
 ctx.fillStyle=ink('--loc-frame-fill')||'rgba(224,197,138,.14)';ctx.fillRect(x,y,w,hh);
 ctx.strokeStyle=ink('--loc-frame')||'#e0c58a';ctx.lineWidth=1.25;ctx.strokeRect(x+.5,y+.5,w-1,hh-1);ctx.restore();
 if(chosen&&d3.geoDistance(chosen,v.center)<Math.PI/2){const p=proj(chosen);if(p){ctx.beginPath();ctx.arc(p[0],p[1],2.6,0,Math.PI*2);ctx.fillStyle=ink('--loc-frame')||'#e0c58a';ctx.fill();}}
 ctx.beginPath();path({type:'Sphere'});ctx.strokeStyle=ink('--loc-rim')||'rgba(20,24,28,.18)';ctx.lineWidth=1;ctx.stroke();
}
// Back to the whole Earth over the same place (zoom 1 on the globe's own scale, assets/globe.js).
function wholeEarth(){window.AtlasGlobe.showEarth(700);}
})();
