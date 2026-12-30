/* Beta interface pass, 2026-11-07.
   Territories: stronger washes with Off / Soft / Strong + strength, and an outline for the territory under the pointer or the land selected.
   Menus: one map toolbar, drawers docked under it, one close rule (Esc, click outside or ×), Countries find/sort/regions,
   a visual map key, visible filter chips, a collapsible featured card and single-key shortcuts.
   Builds on the existing controls (same ids and handlers); no engine code is replaced. */
(()=>{'use strict';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],root=document.documentElement;
root.dataset.ui='1107';
const store={get(k,d){try{const v=localStorage.getItem('atlas-ui-'+k);return v===null?d:JSON.parse(v);}catch(e){return d;}},set(k,v){try{localStorage.setItem('atlas-ui-'+k,JSON.stringify(v));}catch(e){}}};
const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim();
const fire=(el,type)=>el&&el.dispatchEvent(new Event(type,{bubbles:true}));
const el=(tag,attrs={},html='')=>{const e=document.createElement(tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(html)e.innerHTML=html;return e;};
const atlas=()=>window.Atlas&&typeof window.Atlas.allRecords==='function'?window.Atlas:null;
function whenReady(fn,tries=0){if(atlas()&&$('#country-rail')&&$('#layers')&&$('#atlas .land-shading'))return fn();if(tries<120)setTimeout(()=>whenReady(fn,tries+1),250);}

/* 1. One map toolbar: the zoom group joins the top bar on wide screens. */
function toolbar(){
 const bar=$('.map-toolbar'),zoom=$('.map-panel .zoom'),actions=bar&&bar.querySelector('.map-actions');if(!bar||!zoom||!actions)return;
 const home={parent:zoom.parentElement,next:zoom.nextSibling};
 const place=()=>{const wide=innerWidth>760;root.dataset.uiBar=wide?'one':'split';
  if(wide&&zoom.parentElement!==bar)bar.insertBefore(zoom,actions);
  else if(!wide&&zoom.parentElement===bar)home.parent.insertBefore(zoom,home.next&&home.next.parentElement===home.parent?home.next:null);};
 place();addEventListener('resize',place);
}

/* 1b. 2026-11-08 · fewer controls, each where it belongs.
   Map toolbar keeps moving the map (zoom, fit, overview) and the three map panels (Countries, Layers, Map key).
   What the map shows moves into Layers: Americas / whole world, and Disappear map.
   Surprise me joins the index tools beside Filters, Recent and Saved, because it opens an entry there. */
function streamline(){
 const layersBox=$('#layers > div')||$('#layers > :not(summary)');const world=$('#world'),unmap=$('#atlas-unmap');
 if(layersBox&&(world||unmap)){
  // Render World in Layers from the HTML itself: there is no fourth menu item
  // to flash on first paint. Move optional late-created controls idempotently.
  let fs=$('#view-control');
  if(!fs){fs=el('fieldset',{id:'view-control'},'<legend>View</legend><div class="view-toggles"></div>');layersBox.prepend(fs);}
  const row=fs.querySelector('.view-toggles');if(row){if(world&&world.parentElement!==row)row.append(world);if(unmap&&unmap.parentElement!==row)row.append(unmap);}
 }
 const random=$('#random-entry'),saved=$('#toggle-saved');
 if(random&&saved&&!random.closest('.ui-index-more')&&random.parentElement!==saved.parentElement)saved.after(random);
 const reset=$('#zoom-reset');if(reset&&/Map overview/.test(reset.textContent))reset.textContent='Overview';
}

/* 2. One close rule: every drawer gets a × in its corner; the separate header button goes. */
function closeRule(){
 for(const b of $$('.map-panel-close,#close-filters')){if(b.dataset.uiX)continue;b.dataset.uiX='1';b.setAttribute('aria-label','Close');b.title='Close (Esc)';if(b.id!=='close-filters')b.textContent='×';}
}

/* 3. Countries: find, order, regions, hide the not-yet-indexed. */
function countries(){
 const rail=$('#country-rail');if(!rail||$('#country-tools'))return;
 const box=el('div',{id:'country-tools'},`<input type="search" id="country-filter" placeholder="Find a country" aria-label="Find a country" autocomplete="off">
  <div class="country-tools-row"><label>Order <select id="country-sort"><option value="films">Most films</option><option value="filmmakers">Most filmmakers</option><option value="name">A–Z</option><option value="region">By region</option></select></label>
  <label class="country-empty"><input type="checkbox" id="country-show-empty"> Include not yet indexed</label></div><p id="country-none" hidden>No country matches.</p>`);
 rail.parentElement.insertBefore(box,rail);
 const sort=$('#country-sort'),filter=$('#country-filter'),empty=$('#country-show-empty');
 sort.value=store.get('country-sort','films');empty.checked=store.get('country-empty',false);
 const name=b=>b.querySelector('span')?.textContent||'',region=b=>atlas()?.countryByCode?.(b.dataset.relayCountry)?.region||'Other';
 const order={name:(a,b)=>name(a).localeCompare(name(b)),films:(a,b)=>(+b.dataset.films- +a.dataset.films)||name(a).localeCompare(name(b)),
  filmmakers:(a,b)=>(+b.dataset.filmmakers- +a.dataset.filmmakers)||name(a).localeCompare(name(b)),region:(a,b)=>region(a).localeCompare(region(b))||(+b.dataset.films- +a.dataset.films)||name(a).localeCompare(name(b))};
 const apply=()=>{
  rail.querySelectorAll('.country-group').forEach(h=>h.remove());
  const q=norm(filter.value),items=[...rail.querySelectorAll('button[data-relay-country]')].sort(order[sort.value]||order.films);
  let last=null,shown=0;
  for(const b of items){b.dataset.uiSorted='1';
   const hide=(q&&!norm(name(b)).includes(q))||(!q&&!empty.checked&&+b.dataset.filmmakers===0&&b.getAttribute('aria-pressed')!=='true');
   b.hidden=hide;
   if(sort.value==='region'&&!hide&&region(b)!==last){last=region(b);rail.appendChild(el('p',{class:'country-group'},last));}
   rail.appendChild(b);if(!hide)shown++;}
  $('#country-none').hidden=shown>0;
 };
 new MutationObserver(()=>{if([...rail.querySelectorAll('button[data-relay-country]')].some(b=>!b.dataset.uiSorted))apply();}).observe(rail,{childList:true});
 filter.addEventListener('input',apply);
 filter.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();rail.querySelector('button[data-relay-country]:not([hidden])')?.click();}});
 sort.addEventListener('change',()=>{store.set('country-sort',sort.value);apply();});
 empty.addEventListener('change',()=>{store.set('country-empty',empty.checked);apply();});
 $('#country-drawer')?.addEventListener('toggle',e=>{if(e.target.open&&innerWidth>760)setTimeout(()=>filter.focus({preventScroll:true}),30);});
 apply();
}

/* 4. Layers: one Territories control; clearer names.
   22 Nov 2026: territories are always shown, Soft or Strong (no Off, no strength slider). The Basemap switch is gone:
   Disappear map is the one control that hides the map. Map key opens from here instead of from the top bar. */
const PRESET={soft:28,strong:41};
function setStrength(v){root.style.setProperty('--territory-wash',String(v/100));}
function layers(){
 const shading=$('#layer-shading'),bounds=$('#layer-boundaries'),geo=$('#layer-geography');if(!shading||$('#territory-control'))return;
 const relabel=(input,text)=>{const l=input?.closest('label');if(!l)return;for(const n of [...l.childNodes])if(n.nodeType===3)n.remove();l.append(' '+text);};
 relabel(bounds,'Outline every territory');relabel($('#layer-cinema'),'Country markers');
 if(geo){const l=geo.closest('label');if(l)l.hidden=true;if(!geo.checked){geo.checked=true;fire(geo,'change');}}
 const shadingLabel=shading.closest('label');shadingLabel.hidden=true;
 const box=el('fieldset',{id:'territory-control'},`<legend>Territories</legend>
  <div class="territory-modes" role="radiogroup" aria-label="Territory colour">
   <button type="button" role="radio" data-mode="soft">Soft</button><button type="button" role="radio" data-mode="strong">Strong</button></div>
  <p class="territory-note">Native Land Digital / MapMaker references, not definitive boundaries.</p>`);
 shadingLabel.before(box);
 const show=mode=>{for(const b of box.querySelectorAll('[data-mode]')){const on=b.dataset.mode===mode;b.setAttribute('aria-checked',String(on));b.classList.toggle('is-on',on);}};
 const setMode=(mode,save=true)=>{if(!(mode in PRESET))mode='soft';
  if(!shading.checked){shading.checked=true;fire(shading,'change');}
  setStrength(PRESET[mode]);show(mode);if(save){store.set('territories',mode);store.set('territory-strength',PRESET[mode]);}
 };
 box.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>setMode(b.dataset.mode)));
 // whatever else unticks the hidden box (an old shared link, a restored view), the territories come back
 shading.addEventListener('change',()=>{if(!shading.checked){shading.checked=true;fire(shading,'change');}});
 const savedMode=store.get('territories','soft'),saved=store.get('territory-strength',null);
 setMode(savedMode==='strong'||(savedMode==='custom'&&Number.isFinite(saved)&&saved>=35)?'strong':'soft',false);
 const info=$('#map-info'),panel=$('#layers > div');
 if(info&&panel&&!$('#layers-key')){
  info.querySelector('summary')?.style.setProperty('display','none','important');
  const b=el('button',{type:'button',id:'layers-key',class:'layers-key'},'Map key');
  (panel.querySelector('.layers-credit')||panel.lastElementChild).before(b);
  b.addEventListener('click',()=>{$('#layers').open=false;info.open=true;});
 }
}

/* 5. Map key: a visual key first, the full notes folded below. */
function mapKey(){
 const panel=$('#map-info > div');if(!panel||$('#visual-key'))return;
 const notes=el('details',{class:'key-notes'},'<summary>Full notes</summary>');
 /* The source maps are actionable references, not explanatory notes.
    Keep their links outside the collapsed Full notes disclosure. */
 const sources=panel.querySelector('.map-external-links');
 for(const n of [...panel.childNodes]){
  if(n.nodeType===1&&(n.classList.contains('map-panel-close')||n===sources))continue;
  notes.appendChild(n);
 }
 const sw=(svg)=>`<svg viewBox="0 0 40 22" width="40" height="22" aria-hidden="true">${svg}</svg>`;
 const rows=[
  [sw('<text x="1" y="17" font-family="Georgia, serif" font-size="17" fill="#1c2730">A</text><text x="17" y="17" font-family="Georgia, serif" font-size="10" fill="#1c2730">a</text><circle cx="33" cy="12" r="3.5" fill="#d59fa6" stroke="#edeff1" stroke-width="1.2"/>'),'<b>Land names.</b> Larger names have more linked filmmakers. Indigenous scripts are kept. Point to preview; select to open.'],
  [sw('<circle cx="12" cy="11" r="4" fill="#d59fa6" stroke="#edeff1" stroke-width="1.2"/><rect x="22" y="4" width="15" height="14" rx="2" fill="#d59fa6" fill-opacity=".5"/>'),'<b>Dot beside a name.</b> The colour of that land’s territory on the map.'],
  [sw('<rect x="3" y="3" width="34" height="16" rx="2" fill="#94cbb0" fill-opacity=".36" stroke="#5b8a74" stroke-opacity=".75"/>'),'<b>Territory.</b> Native Land Digital / MapMaker reference (2023), not a definitive boundary. Soft or Strong is in Layers.'],
  [sw('<rect x="3" y="3" width="34" height="16" rx="2" fill="#94cbb0" fill-opacity=".36" stroke="#2f5547" stroke-width="2"/>'),'<b>Outlined territory.</b> The one under your pointer, or the land you selected.'],
  [sw('<circle cx="20" cy="11" r="9" fill="#4c5157"/><circle cx="20" cy="11" r="9" fill="none" stroke="#e9d9ad" stroke-opacity=".8"/>'),'<b>Picture at a land.</b> A still or portrait for a linked filmmaker.'],
  [sw('<path d="M8 17 L28 6" stroke="#c44934" stroke-opacity=".6"/><circle cx="8" cy="17" r="4.5" fill="#e4c16d" stroke="#fff7de" stroke-width="1.5"/>'),'<b>Country marker.</b> Opens that country’s filmmakers and films. Counts don’t establish identity, citizenship or residence.'],
  [sw('<path d="M3 11 H37" stroke="#3f5466" stroke-width="1.6"/>'),'<b>Solid line.</b> Affiliation with a source.'],
  [sw('<path d="M3 11 H37" stroke="#3f5466" stroke-width="1.4" stroke-dasharray="4 5"/>'),'<b>Dashed line.</b> Catalog match awaiting review.']];
 const key=el('div',{id:'visual-key'},`<strong class="key-title">Map key</strong><ul>${rows.map(([s,t])=>`<li>${s}<span>${t}</span></li>`).join('')}</ul>
  <p class="key-shortcuts"><kbd>/</kbd> search · <kbd>C</kbd> countries · <kbd>L</kbd> layers · <kbd>K</kbd> key · <kbd>W</kbd> whole world · <kbd>S</kbd> surprise · <kbd>Esc</kbd> close</p>`);
 if(sources){panel.prepend(sources);sources.after(key,notes);}else{panel.prepend(key);key.after(notes);}
}

/* 6. Index panel: say what search covers; show active filters as chips. */
function indexPanel(){
 const search=$('#search');if(search){search.placeholder='Search filmmakers, films, lands…';search.setAttribute('aria-label','Search filmmakers, films and lands');}
 const row=$('#toggle-filters')?.parentElement;if(!row||$('#filter-chips'))return;
 const chips=el('div',{id:'filter-chips','aria-live':'polite'});row.after(chips);
 const val=id=>$('#'+id);
 const label=sel=>sel.options[sel.selectedIndex]?.text||sel.value;
 const render=()=>{const list=[];
  const f=val('year-from'),t=val('year-to'),u=val('include-undated'),lang=val('filter-language'),form=val('filter-form'),res=val('research');
  if(f?.value)list.push(['From '+f.value,()=>{f.value='';fire(f,'input');}]);
  if(t?.value)list.push(['To '+t.value,()=>{t.value='';fire(t,'input');}]);
  if(lang?.value)list.push([label(lang),()=>{lang.value='';fire(lang,'change');}]);
  if(form?.value)list.push([label(form),()=>{form.value='';fire(form,'change');}]);
  const th=val('filter-theme');if(th?.value)list.push([label(th),()=>{th.value='';fire(th,'change');}]);
  if(u&&!u.checked)list.push(['Dated works only',()=>{u.checked=true;fire(u,'change');}]);
  if(res&&!res.checked)list.push(['Research candidates hidden',()=>{res.checked=true;fire(res,'change');}]);
  chips.replaceChildren(...list.map(([text,clear])=>{const b=el('button',{type:'button',class:'filter-chip','aria-label':'Remove filter: '+text},`${text}<span aria-hidden="true">×</span>`);b.onclick=()=>{clear();setTimeout(render,0);};return b;}));
  chips.hidden=!list.length;};
 document.addEventListener('input',e=>{if(e.target.closest?.('#index-tools'))render();});
 document.addEventListener('change',e=>{if(e.target.closest?.('#index-tools'))render();});
 $('#reset-filters')?.addEventListener('click',()=>setTimeout(render,0));
 render();
}

/* 7. Featured theme-weaving card starts as a small pill. */
function featured(){
 const card=$('#featured-weave');if(!card){setTimeout(featured,800);return;}
 const setup=()=>{
  let pill=card.querySelector('.fw-pill'),min=card.querySelector('.fw-min');
  if(!pill){pill=el('button',{type:'button',class:'fw-pill'},'<span aria-hidden="true">✦</span> Connect');card.prepend(pill);}
  if(!min){min=el('button',{type:'button',class:'fw-min','aria-label':'Minimize','title':'Minimize'},'–');card.append(min);}
  if(card.dataset.featuredBound)return;
  card.dataset.featuredBound='1';
  /* 24 Nov 2026: the pill opens Connect; the featured card no longer opens */
  pill.onclick=()=>{document.querySelector('.constellate-link')?.click();};min.onclick=()=>mini(!card.classList.contains('is-min'));card.__fwSet=set;
  set(true,false);
 };
 /* 2026-11-15: – shrinks the card to one line (+ restores it); × and the toolbar button close it. */
 const mini=on=>{card.classList.toggle('is-min',on);const m=card.querySelector('.fw-min');if(m){m.textContent=on?'+':'–';m.setAttribute('aria-label',on?'Expand':'Minimize');m.title=on?'Expand':'Minimize';m.setAttribute('aria-expanded',String(!on));}};
 const set=(collapsed,save=true)=>{if(!collapsed)mini(false);if(save){card.__userOpen=!collapsed;}card.classList.toggle('is-collapsed',collapsed);card.dispatchEvent(new Event('fw-change'));card.querySelector('.fw-pill')?.setAttribute('aria-expanded',String(!collapsed));if(save)store.set('featured-collapsed',collapsed);};
 setup();new MutationObserver(setup).observe(card,{childList:true});
}

/* 8. Single-key shortcuts (not while typing). "/" search, Esc and S already exist. */
function shortcuts(){
 const open=id=>{const d=$('#'+id),s=d?.querySelector('summary');if(!s)return;s.click();if(d.open)setTimeout(()=>(d.querySelector('input,select,button:not(.map-panel-close)')||s).focus({preventScroll:true}),40);};
 document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||e.defaultPrevented)return;
  if(e.target.closest?.('input,textarea,select,[contenteditable="true"],dialog'))return;
  if(document.body.classList.contains('constellate-open')||$('#constellate-popup:not([hidden])'))return;
  const k=e.key.toLowerCase();
  if(k==='c'){e.preventDefault();open('country-drawer');}
  else if(k==='l'){e.preventDefault();open('layers');}
  else if(k==='k'){e.preventDefault();open('map-info');}
  else if(k==='w'){e.preventDefault();$('#world')?.click();}
 });
 for(const [sel,key] of [['#country-drawer>summary','C'],['#layers>summary','L'],['#map-info>summary','K'],['#world','W']]){const n=$(sel);if(n){n.setAttribute('aria-keyshortcuts',key);n.title=(n.title?n.title+' ':'')+'('+key+')';}}
}

/* 9. Territory outline: under the pointer, and for the selected land. */
function territoryFocus(){
 const svg=$('#atlas');if(!svg)return;
 const NS='http://www.w3.org/2000/svg';let layer=null,cache=null,raf=0,hoverLand=null,lastEvent=null;
 const tint=()=>svg.querySelector('.land-shading');
 const ensure=()=>{const t=tint();if(!t)return null;if(!layer||!layer.isConnected){layer=document.createElementNS(NS,'g');layer.setAttribute('class','territory-focus');layer.setAttribute('pointer-events','none');t.after(layer);}return t;};
 const items=()=>{const t=ensure();if(!t||getComputedStyle(t).display==='none')return [];const ps=t.querySelectorAll('path.nation-wash');
  const sig=ps.length+'|'+(ps[0]?.getAttribute('d')||'').slice(0,48);
  if(!cache||cache.sig!==sig){cache={sig,list:[...ps].map(p=>{let b;try{b=p.getBBox();}catch(e){b={x:0,y:0,width:0,height:0};}return {p,b,a:b.width*b.height};})};}
  return cache.list;};
 const selected=()=>{const s=atlas()?.state;const st=typeof s==='function'?s():s;return st?(st.crossLand||st.land||null):null;};
 const draw=()=>{const t=ensure();if(!t)return;const want=new Map();
  const sel=selected();
  for(const {p} of items()){const id=p.getAttribute('data-land');if(id&&(id===hoverLand||id===sel))want.set(p,id===sel?'is-selected':'is-hover');}
  layer.replaceChildren(...[...want].map(([p,cls])=>{const c=document.createElementNS(NS,'path');c.setAttribute('d',p.getAttribute('d'));c.setAttribute('class','territory-focus-shape '+cls);c.setAttribute('stroke',p.getAttribute('stroke')||'#2f5547');c.setAttribute('fill',p.getAttribute('fill')||'none');return c;}));};
 const hit=e=>{const t=ensure();if(!t)return null;const m=t.getScreenCTM();if(!m)return null;const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());
  let best=null;for(const it of items()){const b=it.b;if(pt.x<b.x||pt.x>b.x+b.width||pt.y<b.y||pt.y>b.y+b.height)continue;if(best&&it.a>=best.a)continue;
   try{if(it.p.isPointInFill(pt))best=it;}catch(err){}}
  return best?best.p.getAttribute('data-land'):null;};
 svg.addEventListener('pointermove',e=>{if(e.buttons||e.pointerType==='touch')return;lastEvent=e;if(raf)return;raf=requestAnimationFrame(()=>{raf=0;const id=hit(lastEvent);if(id!==hoverLand){hoverLand=id;draw();}});},{capture:true});
 (svg.closest('.map-panel')||svg).addEventListener('pointerleave',()=>{if(hoverLand){hoverLand=null;draw();}});
 let focusTimer=0;const later=()=>{clearTimeout(focusTimer);focusTimer=setTimeout(draw,85);};
 addEventListener('atlas-camera-change',later);document.addEventListener('click',later);document.addEventListener('keyup',e=>{if(e.key==='Enter'||e.key==='Escape')later();});
 const t=tint();if(t)new MutationObserver(()=>{cache=null;later();}).observe(t,{childList:true,attributes:true,attributeFilter:['d','style']});
 draw();
}

/* 11. A small play mark beside land names whose filmmakers have a film you can watch. */
function watchMarks(){
 const svg=$('#atlas'),A=atlas();if(!svg||!A||typeof A.landLinks!=='function')return;
 const NS='http://www.w3.org/2000/svg',cache=new Map(),NOT=l=>/trailer|teaser|preview/i.test(l.title||'')||/excerpt|\bclip\b|documentation|making.of|interactive vr|spira screener/i.test(l.title||'')||/^\W*trailer\b|trailer only|only (a|the) trailer|not (the |a )?full[- ](film|short)|private screener/i.test(l.context||'');
 const watchable=id=>{if(cache.has(id))return cache.get(id);let n=0;try{const seen=new Set();for(const e of A.landLinks(id)||[]){if(seen.has(e.record))continue;seen.add(e.record);const r=A.recordById(e.record);
   if(r&&(r.films||[]).some(f=>(A.viewingRoutes(f)||[]).some(l=>!NOT(l))))n++;}}catch(err){}cache.set(id,n);return n;};
 const mark=()=>{for(const g of svg.querySelectorAll('g.land-word')){const id=g.getAttribute('data-connection');const n=id?watchable(id):0;let m=g.querySelector('.land-watch');
   if(!n){m?.remove();continue;}
   const label=g.querySelector('text.land-word-label,text');if(!label)continue;let b;try{b=label.getBBox();}catch(err){continue;}
   if(!m){m=document.createElementNS(NS,'g');m.setAttribute('class','land-watch');const c=document.createElementNS(NS,'circle'),p=document.createElementNS(NS,'path');c.setAttribute('r','7');p.setAttribute('d','M-2.2,-3.6 L3.8,0 L-2.2,3.6 Z');m.append(c,p);
    const t=document.createElementNS(NS,'title');m.append(t);g.append(m);}
   const title=n===1?'1 filmmaker here has a film you can watch':n+' filmmakers here have films you can watch';
   const caption=m.querySelector('title');if(caption.textContent!==title)caption.textContent=title;
   const pos=`translate(${b.x+b.width+11},${b.y+b.height/2})`;
   if(m.getAttribute('transform')!==pos)m.setAttribute('transform',pos);}};
 let t=0;const later=()=>{clearTimeout(t);t=setTimeout(mark,120);};
 new MutationObserver(records=>{
  if(records.some(rec=>{
   const e=rec.target.nodeType===1?rec.target:rec.target.parentElement;
   if(e?.closest?.('.land-watch,.territory-focus'))return false;
   if(e?.matches?.('g.land-word,.land-word-label'))return true;
   return [...rec.addedNodes,...rec.removedNodes].some(n=>n.nodeType===1&&(n.matches?.('g.land-word')||n.querySelector?.('g.land-word')));
  }))later();
 }).observe(svg,{childList:true,subtree:true});addEventListener('atlas-camera-change',later);mark();
}

/* 12. Selection bar: the filmmaker's permanent page, Cite and Correct. */
function selectionLinks(){
 const bar=$('#selection-summary'),A=atlas();if(!bar||!A||typeof A.captureState!=='function')return;
 const pub=window.ATLAS_ON_MAP;
 const box=el('span',{class:'sel-links'});bar.querySelector('#selection-locate')?.before(box);
 const draw=()=>{let st;try{st=A.captureState();}catch(e){return;}const r=st&&st.record&&A.recordById(st.record);
  if(!r||(pub&&!pub.has(r.status))){if(box.firstChild)box.replaceChildren();return;}
  const page='maker/'+encodeURIComponent(r.id)+'.html',film=st.film?'#'+encodeURIComponent(st.film):'';
  const ft=st.film&&(r.films||[]).find(f=>f.id===st.film);const fix='corrections.html?about='+encodeURIComponent(ft?ft.title+' — '+r.name:r.name)+'&record='+encodeURIComponent(r.id)+'&page='+encodeURIComponent(new URL(page,location.href).href);
  const html=`<a href="${page}${film}" title="This filmmaker's permanent page on the atlas">Filmmaker page</a><a href="${page}#cite" title="How to cite this record">Cite</a><a href="${fix}" title="Tell us what is wrong or missing">Suggest a correction</a>`;if(box.innerHTML!==html)box.innerHTML=html;};
 let t=0;const later=()=>{clearTimeout(t);t=setTimeout(draw,60);};
 const name=bar.querySelector('#selection-name');if(name)new MutationObserver(later).observe(name,{childList:true,characterData:true,subtree:true});
 new MutationObserver(later).observe(bar,{attributes:true,attributeFilter:['hidden']});addEventListener('hashchange',later);document.addEventListener('click',later);draw();
}

/* 13. Accessibility: a page heading for screen readers; the featured card as a labelled region. */
function a11y(){
 if(!document.querySelector('h1')){const h=el('h1',{class:'sr-only'},'Indigenous Cinema Atlas: films of Abya Yala and Turtle Island');($('main')||document.body).prepend(h);}
 const fix=()=>{const f=$('#featured-weave');if(f&&f.tagName==='ASIDE'&&!f.getAttribute('role'))f.setAttribute('role','region');};fix();setTimeout(fix,1500);
}

/* 14. Phones: the reading panel becomes a bottom sheet over a full-height map (peek / half / full). */
function sheet(){
 const idx=$('#index'),panel=$('.map-panel');if(!idx||!panel)return;
 const mq=matchMedia('(max-width:760px)');let handle=null;
 const STATES=['peek','half','full'];
 const set=st=>{root.dataset.sheet=st;if(handle){handle.setAttribute('aria-expanded',String(st!=='peek'));handle.querySelector('.lbl').textContent=st==='full'?'Show the map':'Filmmakers, films and land';}
  try{store.set('sheet',st);}catch(e){}};
 const enable=()=>{if(!mq.matches){delete root.dataset.sheet;handle?.remove();handle=null;return;}
  if(!handle){handle=$('#sheet-handle')||el('button',{type:'button',id:'sheet-handle','aria-controls':'index'},'<span class="grip" aria-hidden="true"></span><span class="lbl"></span>');if(!handle.isConnected)idx.prepend(handle);
   let y0=null,h0=0,moved=false,dragRaf=0,dragHeight=0;
   const flushDrag=()=>{if(dragRaf){cancelAnimationFrame(dragRaf);dragRaf=0;}if(moved)idx.style.height=dragHeight+'px';};
   handle.addEventListener('pointerdown',e=>{y0=e.clientY;h0=idx.getBoundingClientRect().height;dragHeight=h0;moved=false;handle.setPointerCapture(e.pointerId);});
   handle.addEventListener('pointermove',e=>{
    if(y0===null)return;
    const dy=e.clientY-y0;if(Math.abs(dy)>6)moved=true;
    if(!moved)return;
    dragHeight=Math.max(90,Math.min(innerHeight*.92,h0-dy));
    idx.style.transition='none';
    if(!dragRaf)dragRaf=requestAnimationFrame(()=>{dragRaf=0;idx.style.height=dragHeight+'px';});
   });
   handle.addEventListener('pointerup',e=>{
    if(y0===null)return;const was=moved;flushDrag();y0=null;idx.style.transition='';
    if(was){const frac=dragHeight/innerHeight;idx.style.height='';set(frac<.33?'peek':frac<.72?'half':'full');}
    else{const i=STATES.indexOf(root.dataset.sheet);set(STATES[(i+1)%3]);}
   });
   handle.addEventListener('pointercancel',()=>{if(dragRaf)cancelAnimationFrame(dragRaf);dragRaf=0;y0=null;moved=false;idx.style.height='';idx.style.transition='';});}
  const hh=$('header')?.getBoundingClientRect().height||140;root.style.setProperty('--header-h',Math.round(hh)+'px');set(root.dataset.sheet||'peek');};
 mq.addEventListener('change',enable);enable();
 document.addEventListener('click',e=>{if(!mq.matches)return;if(e.target.closest('#jump-index'))setTimeout(()=>set('half'),0);if(e.target.closest('#jump-map'))setTimeout(()=>set('peek'),0);},true);
 const sum=$('#selection-summary');if(sum)new MutationObserver(()=>{if(mq.matches&&!sum.hidden&&root.dataset.sheet==='peek')set('half');}).observe(sum,{attributes:true,attributeFilter:['hidden']});
 const search=$('#search');search?.addEventListener('focus',()=>{if(mq.matches&&root.dataset.sheet!=='full')set('full');});
}

/* 10. Header: About first, Watch last. */
function headerNav(tries=0){
 const nav=$('header nav.primary');if(!nav)return;
 const about=nav.querySelector('.about-link');
 if(!about&&tries<40)return setTimeout(()=>headerNav(tries+1),250);
 if(about&&nav.firstElementChild!==about)nav.prepend(about);
 if(!nav.querySelector('.watch-link')){const w=el('a',{href:'watch.html',class:'watch-link'},'Watch');nav.append(w);}
 /* Index (17 Dec 2026): after Atlas, before Watch, as on every page. */
 if(!nav.querySelector('.index-link')){const ix=el('a',{href:'indexes.html',class:'index-link'},'Index');nav.insertBefore(ix,nav.querySelector('.watch-link'));}
 const hh=()=>root.style.setProperty('--header-h',Math.round($('header')?.getBoundingClientRect().height||140)+'px');hh();addEventListener('resize',hh);if(window.ResizeObserver)new ResizeObserver(hh).observe($('header'));
 {const m=nav.querySelector('.more-menu');if(m&&!m.dataset.wired){m.dataset.wired='1';}}
 if(!nav.querySelector('.more-menu')){const m=el('details',{class:'more-menu'},'<summary>More</summary><div><a href="languages.html">Languages</a><a href="themes.html">Themes</a><a href="timeline.html">Timeline</a><span class="more-sep"></span><a href="screening.html" data-screen-count>Screening list</a><span class="more-sep"></span><a href="data.html">Data, Reuse, and CARE</a><a href="resources.html">Resources</a><a href="corrections.html">Suggest a correction</a></div>');nav.append(m);
  document.addEventListener('pointerdown',e=>{if(m.open&&!m.contains(e.target))m.open=false;});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&m.open){m.open=false;m.querySelector('summary').focus();}});
  const sc=document.createElement('script');sc.src='assets/screening.js';document.head.append(sc);}
}

whenReady(()=>{
 for(const step of [a11y,headerNav,sheet,watchMarks,selectionLinks,toolbar,closeRule,countries,layers,mapKey,indexPanel,featured,shortcuts,territoryFocus,streamline]){try{step();}catch(err){console.warn('UI pass step failed:',step.name,err);}}
 setTimeout(closeRule,1500);
 // The legacy toolbar must have finished its relocation before first paint.
 if($('#view-control')&&$('#visual-key')&&root.dataset.uiBar)root.dataset.atlasUi='ready';
 else console.warn('Atlas toolbar still initializing');
});
})();

/* 2026-11-08: one clear film / filmmaker panel.
   While a film or filmmaker is open, its own heading names it, so the path line above is hidden (no second link to
   the same filmmaker), and the map's "More films" drawer stays closed because the panel already lists the filmography.
   A newly opened film or filmmaker starts at its top, below the sticky toolbar, so nothing is cut off. */
(()=>{const index=document.getElementById('index');if(!index)return;let last='';
 const sync=()=>{const d=index.querySelector('.profile-dossier');document.body.classList.toggle('atlas-dossier',!!d);
  const ref=document.getElementById('reference-disclosure');if(ref){const n=(ref.querySelector('summary')?.textContent.match(/\d+/)||['1'])[0];ref.hidden=n==='0';document.body.classList.toggle('no-refs',n==='0');}
  const bar=document.querySelector('.index-command-bar');if(bar)index.style.setProperty('--cmdbar-h',bar.offsetHeight+'px');
  const key=d?(d.querySelector('h2')?.textContent||'')+'|'+d.className:'';
  if(d&&key!==last&&matchMedia('(max-width:760px)').matches&&document.documentElement.dataset.sheet==='peek')document.documentElement.dataset.sheet='half';
  if(d&&key!==last){const top=d.closest('article')||d;const h=bar?bar.offsetHeight:0;
   requestAnimationFrame(()=>{const y=top.getBoundingClientRect().top-index.getBoundingClientRect().top+index.scrollTop-h-8;if(Math.abs(index.scrollTop-y)>4)index.scrollTop=Math.max(0,y);});}
  last=key;};
 let syncRaf=0;new MutationObserver(()=>{if(syncRaf)return;syncRaf=requestAnimationFrame(()=>{syncRaf=0;sync();});}).observe(index,{childList:true,subtree:true});sync();
 // a film or filmmaker opened from a link: on phones, show its panel rather than leaving it folded under the map
 setTimeout(()=>{if(index.querySelector('.profile-dossier')&&matchMedia('(max-width:760px)').matches&&document.documentElement.dataset.sheet==='peek'){const h=document.querySelector('.sheet-handle, #sheet-handle, [data-sheet-handle]');document.documentElement.dataset.sheet='half';}},1500);
 // the filmmaker named under a film title opens them here in the atlas: say so
 const label=()=>{for(const b of index.querySelectorAll('.film-maker-route:not([data-labelled])')){b.dataset.labelled='1';b.title='Open this filmmaker in the atlas';}};
 new MutationObserver(label).observe(index,{childList:true,subtree:true});label();
})();
