/* The array (John, 9 Dec 2026): the atlas's films arranged by theme, in words and stills only. No icons, dots or lines.
   Rows are themes: the name at the left, the films that carry it running to the right. It opens on the five families;
   a family opens into its themes. A film with three themes sits in three rows: resting on it keeps its rows lit.
   Two chosen films leave only the rows they share, and those theme names become the reason when they are connected.
   The globe stays behind it and turns to the resting film's land. Opened from Connect. */
(()=>{'use strict';
const $=(s,r=document)=>r.querySelector(s);
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
const WORD={'Land and Environment':'Land','Sovereignty and Politics':'Sovereignty','Knowledge and Continuity':'Knowledge','Lives and Relations':'Relationality','Expression and Representation':'Expressiveness'};
const BATCH=40;
let root=null,body=null,caption=null,pairBar=null,data=null,order='year',openFamily='',chosen=[],rest=null,restTimer=0,leaveTimer=0,notice='';
const C=()=>window.AtlasCollectionEditor,G=()=>window.AtlasGlobe,host=()=>$('#atlas-rotational-globe');

function build(){
 const idx=C().globeCreditIndex(),fam=window.ATLAS_FACETS?.families||window.ATLAS_THEMES_1103?.families||{},films=new Map();
 for(const x of idx.films){
  const key=x.film||x.id;let f=films.get(key);
  if(f){if(x.maker&&!f.makers.includes(x.maker))f.makers.push(x.maker);continue;}
  const themes=C().terms(x);if(!themes.length)continue;
  const y=parseInt(x.year,10);
  films.set(key,{key,x,id:x.id,title:x.title||'',makers:x.maker?[x.maker]:[],year:y>1800&&y<2100?y:null,themes,land:(idx.refs.get(x.id)||[])[0]||null,image:C().sourceImage(x)||''});
 }
 const byTheme=new Map();
 for(const f of films.values())for(const t of f.themes){if(!byTheme.has(t))byTheme.set(t,[]);byTheme.get(t).push(f);}
 const familyOf=new Map(),families=[];
 for(const [name,themes] of Object.entries(fam)){
  const live=themes.filter(t=>byTheme.has(t)),seen=new Set(),all=[];
  for(const t of live){familyOf.set(t,name);for(const f of byTheme.get(t))if(!seen.has(f.key)){seen.add(f.key);all.push(f);}}
  if(live.length)families.push({key:name,word:WORD[name]||name,themes:live,films:all});
 }
 return {films,byTheme,familyOf,families};
}
const sorted=list=>{
 const t=f=>f.title.toLocaleLowerCase(),y=f=>f.year??9999,l=f=>f.land?.name?.toLocaleLowerCase()||'￿';
 return list.slice().sort(order==='land'?(a,b)=>l(a).localeCompare(l(b))||y(a)-y(b)||t(a).localeCompare(t(b)):(a,b)=>y(a)-y(b)||t(a).localeCompare(t(b)));
};
const line=f=>[f.title,f.makers.join(', '),f.year].filter(Boolean).join(' · ');
const litKeys=f=>{const s=new Set(f.themes);for(const t of f.themes){const k=data.familyOf.get(t);if(k)s.add(k);}return s;};
const shared=()=>chosen.length===2?chosen[0].themes.filter(t=>chosen[1].themes.includes(t)):[];

function still(f){
 const b=el('button','aa-still');b.type='button';b.dataset.film=f.key;b.setAttribute('aria-label',line(f));b.setAttribute('aria-pressed',String(chosen.includes(f)));
 const card=()=>{const c=el('span','aa-card');c.append(el('span','aa-card-title',f.title));if(f.year)c.append(el('small',null,String(f.year)));b.replaceChildren(c);b.classList.add('is-card');};
 let url='';try{const u=new URL(f.image,location.href);if(['http:','https:'].includes(u.protocol))url=u.href;}catch{}
 if(!url)card();else{const img=el('img');img.alt='';img.loading='lazy';img.decoding='async';img.draggable=false;img.referrerPolicy='no-referrer';img.addEventListener('error',card,{once:true});img.src=url;b.append(img);}
 if(chosen.includes(f))b.classList.add('is-chosen');
 return b;
}
function strip(list){
 const s=el('div','aa-strip'),films=sorted(list);let n=0,io=null;
 const more=()=>{const end=Math.min(films.length,n+BATCH),frag=document.createDocumentFragment();for(;n<end;n++)frag.append(still(films[n]));s.insertBefore(frag,tail);if(n>=films.length){io?.disconnect();tail.remove();}paint();};
 const tail=el('span','aa-tail');s.append(tail);
 if(typeof IntersectionObserver==='function'){io=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting))more();},{root:s,rootMargin:'0px 600px 0px 0px'});io.observe(tail);}
 more();
 // a film asked for by key is drawn, if it is not yet, and brought into view
 s.reveal=key=>{const i=films.findIndex(f=>f.key===key);if(i<0)return;while(n<=i)more();const t=s.querySelector('[data-film="'+CSS.escape(key)+'"]');if(t)s.scrollTo({left:Math.max(0,t.offsetLeft-s.clientWidth/2+t.offsetWidth/2),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});};
 return s;
}
function row(key,name,list,kind){
 const r=el('div','aa-row aa-'+kind);r.dataset.key=key;
 const head=el('div','aa-head');
 if(kind==='family'){const b=el('button','aa-name',name);b.type='button';b.setAttribute('aria-expanded','false');b.title='Open '+name+' into its themes';b.onclick=()=>{openFamily=key;draw();const g=$('.aa-group',body);if(g){body.scrollTop=Math.max(0,g.offsetTop-body.offsetTop);$('.aa-family-open',g)?.focus({preventScroll:true});}};head.append(b);}
 else head.append(el('strong','aa-name',name));
 head.append(el('small','aa-count',list.length+(list.length===1?' film':' films')));
 r.append(head,strip(list));return r;
}
function draw(){
 if(!body)return;const top=body.scrollTop;body.replaceChildren();
 for(const fam of data.families){
  if(fam.key!==openFamily){body.append(row(fam.key,fam.word,fam.films,'family'));continue;}
  const group=el('div','aa-group');group.dataset.key=fam.key;
  const back=el('button','aa-name aa-family-open',fam.word);back.type='button';back.setAttribute('aria-expanded','true');back.title='Close '+fam.word;back.onclick=()=>{openFamily='';draw();$('.aa-row[data-key="'+CSS.escape(fam.key)+'"] .aa-name',body)?.focus({preventScroll:true});};
  group.append(back);for(const t of fam.themes)group.append(row(t,t,data.byTheme.get(t),'theme'));body.append(group);
 }
 body.scrollTop=top;paint();
}
// Which rows and stills are lit. Two chosen films outrank the resting one.
function paint(){
 if(!root)return;const pair=chosen.length===2,keep=pair?new Set(shared()):rest?litKeys(rest):chosen.length===1?litKeys(chosen[0]):null;
 if(pair)for(const t of [...keep]){const k=data.familyOf.get(t);if(k)keep.add(k);}
 root.classList.toggle('has-pair',pair);root.classList.toggle('has-rest',!pair&&!!keep);
 for(const r of root.querySelectorAll('.aa-row,.aa-group'))r.classList.toggle('is-lit',!!keep&&keep.has(r.dataset.key));
 const same=rest?.key,picked=new Set(chosen.map(f=>f.key));
 for(const b of root.querySelectorAll('.aa-still')){const k=b.dataset.film,on=picked.has(k);b.classList.toggle('is-same',k===same);b.classList.toggle('is-chosen',on);b.setAttribute('aria-pressed',String(on));}
 say();
}
function say(){
 if(!caption)return;const f=rest||chosen[chosen.length-1];
 caption.replaceChildren();
 if(f){caption.append(el('strong',null,f.title),el('span',null,[f.makers.join(', '),f.year].filter(Boolean).join(' · ')));if(f.land?.name)caption.append(el('em',null,f.land.name));}
 else caption.append(el('span',null,data.films.size.toLocaleString()+' films carry a theme. Rest on one to see where else it sits; press two to see what they share.'));
 pairBar.replaceChildren();pairBar.hidden=!chosen.length;
 if(chosen.length===1){const f=chosen[0],cited=isCited(f);pairBar.append(el('span',null,f.title));const cite=act(cited?'Cited':'＋ Cite',()=>{citeFilm(f);paint();});cite.disabled=cited;pairBar.append(cite,act('Open',()=>{api.close();G()?.openFilm(f.id);}),act('Clear',clear));}
 if(chosen.length===2){const s=shared(),[a,b]=chosen;pairBar.append(el('span',null,a.title+' and '+b.title+(s.length?' share '+s.join(' · '):' share no theme the atlas has recorded')));
  const linked=isLinked(a,b);const go=act(linked?'Connected':'Connect these two',()=>{connect(a,b,s);paint();},'aa-go');go.disabled=linked;pairBar.append(go,act('Clear',clear));}
 if(notice){pairBar.hidden=false;pairBar.append(el('small',null,notice));}
}
const act=(text,fn,cls)=>{const b=el('button',cls||'',text);b.type='button';b.onclick=fn;return b;};
const items=()=>window.AtlasCollections?.current()?.items||[];
const isCited=f=>items().some(x=>x.id===f.id);
const isLinked=(a,b)=>(window.AtlasCollections?.current()?.links||[]).some(l=>(l.source===a.id&&l.target===b.id)||(l.source===b.id&&l.target===a.id));
function citeFilm(f){
 notice='';if(isCited(f))return true;
 const ok=f.land?C().globeCollect(f.x,f.land.id):false;
 if(!ok)notice='“'+f.title+'” has no land on the atlas yet, so it cannot be cited here.';
 G()?.sync?.();return ok;
}
function connect(a,b,s){
 if(!citeFilm(a)||!citeFilm(b))return;
 const ok=C().globeConnect(a.id,b.id,s.length?'shares '+s.join(' · '):'connects with','','interpretation');
 notice=ok?'':'Could not connect these two.';G()?.sync?.();G()?.openMenu?.('collection');
}
function clear(){chosen=[];notice='';paint();}
function choose(f){
 notice='';const i=chosen.indexOf(f);
 if(i>=0)chosen.splice(i,1);else{chosen.push(f);if(chosen.length>2)chosen.shift();}
 paint();
 if(chosen.length===2){const keep=new Set(shared());for(const r of root.querySelectorAll('.aa-row'))if(keep.has(r.dataset.key))for(const c of chosen)r.querySelector('.aa-strip')?.reveal(c.key);}
}
// The globe turns to the resting film's land. The land sits above the array, so the camera aims a little south of it.
function turn(f){
 const g=G(),land=f?.land&&window.AtlasCatalogue?.landById?.(f.land.id),b=land?.groups?.[0]?.features?.[0]?.bounds;
 if(!g?.goTo||!b)return;const lng=(b[0][0]+b[1][0])/2,lat=(b[0][1]+b[1][1])/2,wide=host()?.dataset.layout!=='compact';
 g.goTo([lng,Math.max(-70,lat-(wide?24:30))],1.55,matchMedia('(prefers-reduced-motion: reduce)').matches?0:900);
}
function setRest(f){
 clearTimeout(leaveTimer);if(rest===f)return;rest=f;paint();
 clearTimeout(restTimer);if(f)restTimer=setTimeout(()=>turn(f),380);
}
const filmOf=t=>{const b=t?.closest?.('.aa-still');return b?data.films.get(b.dataset.film):null;};

function mount(){
 const h=host();if(!h)return false;if(root&&root.isConnected)return true;
 root=el('section','atlas-array');root.id='atlas-array';root.setAttribute('aria-label','Films arranged by theme');root.tabIndex=-1;root.hidden=true;
 const bar=el('div','aa-bar');caption=el('p','aa-caption');caption.setAttribute('role','status');
 const sort=el('div','aa-order');sort.setAttribute('role','group');sort.setAttribute('aria-label','Order of each row');
 for(const [k,t] of [['year','By year'],['land','By land']]){const b=act(t,()=>{order=k;for(const o of sort.children)o.setAttribute('aria-pressed',String(o.dataset.order===order));draw();});b.dataset.order=k;b.setAttribute('aria-pressed',String(k===order));sort.append(b);}
 const close=act('×',()=>api.close(),'aa-close');close.setAttribute('aria-label','Close the array');
 bar.append(caption,sort,close);
 pairBar=el('div','aa-pair');pairBar.hidden=true;
 body=el('div','aa-body');
 root.append(bar,pairBar,body);h.append(root);
 body.addEventListener('pointerover',e=>{if(e.pointerType==='touch')return;const f=filmOf(e.target);if(f)setRest(f);});
 body.addEventListener('pointerleave',()=>{leaveTimer=setTimeout(()=>setRest(null),160);});
 body.addEventListener('focusin',e=>{const f=filmOf(e.target);if(f)setRest(f);});
 body.addEventListener('click',e=>{const f=filmOf(e.target);if(!f)return;choose(f);if(e.pointerType==='touch'||!rest)turn(f);});
 root.addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.stopPropagation();if(chosen.length)clear();else api.close();return;}
  if(!['ArrowLeft','ArrowRight'].includes(e.key)||e.altKey||e.ctrlKey||e.metaKey)return;
  const b=e.target.closest?.('.aa-still');if(!b)return;const n=e.key==='ArrowRight'?b.nextElementSibling:b.previousElementSibling;
  if(n?.classList.contains('aa-still')){e.preventDefault();n.focus();}
 });
 return true;
}
const api={
 get isOpen(){return !!root&&!root.hidden;},
 async open(){
  await window.AtlasCollectionEditorReady;if(!C()||!mount())return false;
  if(!data){data=build();draw();}
  root.hidden=false;host().classList.add('has-array');paint();mark();root.focus({preventScroll:true});return true;
 },
 close(){if(!root||root.hidden)return;root.hidden=true;host()?.classList.remove('has-array');clearTimeout(restTimer);rest=null;mark();$('#globe-array-open')?.focus({preventScroll:true});},
 toggle(){return api.isOpen?(api.close(),false):api.open();}
};
function mark(){for(const id of ['globe-array-open','globe-array-start'])$('#'+id)?.setAttribute('aria-pressed',String(api.isOpen));}
window.AtlasArray=api;
})();
