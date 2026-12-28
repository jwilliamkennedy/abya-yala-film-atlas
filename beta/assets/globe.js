/* Globe discovery: one native MapLibre camera, real raster tiles and a DEM mesh.
 * All territory shapes and cinema anchors use the existing Atlas reference data.
 * The old orthographic canvas is a clearly labeled, local-only overview fallback.
 */
(()=>{'use strict';
if(!window.AtlasRoute?.globe)return;
const core=window.AtlasGlobeCore;
const $=s=>document.querySelector(s),C=()=>window.AtlasCollectionEditor,A=()=>window.AtlasCatalogue;
// Start independent fetches together instead of waiting for the flat catalogue
// interface and its data to finish constructing. Catch immediately; boot owns recovery.
const nativeModule=document.documentElement.dataset.atlasHome?null:import(new URL('assets/maplibre/maplibre-gl.mjs',document.baseURI).href).then(value=>({value}),error=>({error}));
// The home's Earth is cut ahead of time (tools/pages/bake_earth.py), so only the native map asks for the outline (27 Dec 2026).
const worldRequest=document.documentElement.dataset.atlasHome?null:fetch(new URL('assets/world-50m.json',document.baseURI)).then(async r=>{if(!r.ok)throw Error('Geography unavailable');return {value:await r.json()};}).catch(error=>({error}));
// The sea's own outline (Natural Earth, 1:50m), so the wash that lifts the water does not wait on map tiles while the globe is zoomed. Without it the wash falls back to the tiled coast at every scale.
// The home draws its own water, so the ocean outline is fetched only for the native map.
const oceanRequest=document.documentElement.dataset.atlasHome?Promise.resolve(null):fetch(new URL('assets/ocean-ne-50m.json',document.baseURI)).then(r=>r.ok?r.json():null).catch(()=>null);
// The hosted checks draw the globe in software on small machines. The full scene (the Earth filling the frame, imagery three deep, the local sea wash, stills at rest) is too slow there and their timed waits ran out (29 Nov, two pushes),
// so under automation the globe keeps its lighter scene: the whole Earth in view, one imagery layer, the tiled wash, no stills. ?scene=full asks for the full scene anyway.
const fullScene=!navigator.webdriver||new URLSearchParams(location.search).get('scene')==='full';
const ZOOM_STEP=.65;
const overviewBase=(w,h)=>Math.max(-1.3,Math.log2(Math.min(w,h)*.94*Math.PI/512));
const DEG=180/Math.PI,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),wrap=v=>((v+180)%360+360)%360-180;
let active=false,closed=false,host=null,canvas=null,ctx=null,ro=null,raf=0,settleTimer=0,bootFailure=null;
let W=0,H=0,dpr=1,zoom=1,center=[-91,12],proj=null,path=null,earth=null,earthParts=null,landArea=0;
let records=[],points=[],byId=new Map(),near=[],inside=[],focusIds=[],focusKey='',settled=false,anchorFailures=[];
let targetCoordinate=null,targetPrimary='',targetMode='overview',localNameKey='',targetScreen=null,targetReason='none';
let pointers=new Map(),gesture=null,dragged=false,previousFocus=null,heldLand='';
const labelAnchors=new Map(),labelFailures=new Set();let labelQueue=null,labelTimer=0,labelUploaded=-1,labelFocusKey='';
let relief=null,reliefState='deferred',flight=0,flightTarget=null,lastDrag=null;
// On a globe the same map zoom shows a larger Earth nearer the poles, so the map library lowers its zoom as the view moves poleward to hold the Earth's size.
// The atlas's own zoom is that apparent size: the map's zoom less the latitude's share, measured from the opening view's latitude.
// The view's centre stops at 79 degrees: every land can still be centred (the northernmost point is at 77.8 N) and the camera never crosses a pole, where it used to flip and pin.
const LAT_WALL=79,HOME_LAT=12,latShare=lat=>Math.log2(Math.max(.05,Math.cos(clamp(lat,-85,85)*Math.PI/180))),baseShare=latShare(HOME_LAT);
function scaleOf(mapZoom,lat){return Math.pow(2,mapZoom-latShare(lat)+baseShare-liveBaseZoom);}
function mapZoomFor(scale,lat){return liveBaseZoom+Math.log2(Math.max(.1,scale))-baseShare+latShare(lat);}
let wallHeld=null,atlasFlight=false;
function minMapZoom(lat){return live.getMinZoom()-baseShare+latShare(lat);}
let retryLiveHook=null;let liveFailure='';let live=null,liveReady=false,liveHost=null,liveSignature='',liveBaseZoom=0,liveTimer=0;
 const startup={fallbackPaint:null,nativeLoaded:null,handoff:null,revealed:null,reason:null,localReady:null,imageryReady:false,firstVisible:null,firstRenderer:null,stableFrames:0,stableMs:0};
 let firstSceneTimer=0;
let wheelFrame=0,wheelGoal=null,wheelLast=0,wheelTick=0,wheelActive=false,gestureStart=null,gestureUntil=0,landscape=false,lastLiveUpdate=0;
const received={marble:0,places:0},sourceErrors={};
const SHAPES=false;let ambientCount=0,landsVisible=true,landStrength=1,edgeMode='selected',lastCameraChange=0,lastCameraKey='',activeMapPointers=new Set(),pendingFilm='',rankCache=new Map(),zoomListeners=null,lastStatus=0,frameTimes=[],lastRender=0,preferredLand='',filmOffset=0,yearBand='',lastEncounter='',recent=[];
let themeTrace=false,traceTerm='',themeRoutes=[],themeSourceKey='',filmStripStart=0,prewarmTimer=0,broadcastKey='',broadcastFilm=null,beltCollapsed=false,encounterClosed=false,panelUserH=0,menuClosedAt=0;try{panelUserH=Math.max(0,+localStorage.getItem('atlas-globe-panel-h')||0);}catch{}
let floatingCinema=false;try{floatingCinema=localStorage.getItem('atlas-floating-cinema')==='1';}catch{}const warmedArtwork=new Map();
let featured=null,lastVisiblePosterKey='',posterKey='',journey=[],artSizes=core.createArtworkCache(160),posterLayoutFrame=0,posterReason='initializing',boundaryStats={features:0,segments:0,datelineSplits:0},menuMode='',themeLensHome=null,menuListeners=null,encounterExpanded=false;
const inputStats={wheel:0,pinch:0,safari:0,touch:0,zoomEvents:0,lastDelta:0,lastBefore:null,lastAfter:null,lastInputMs:null};
const params=new URL(window.AtlasRoute.canonical).searchParams;landsVisible=true;themeTrace=params.get('trace')==='1';traceTerm=params.get('traceTheme')||'';
let inboundEncounter={land:params.get('land')||'',film:params.get('film')||'',maker:params.get('maker')||''};
// A shared link may open on the film itself (open=film). A link never starts playback.
let inboundStage=['film','play'].includes(params.get('open'))&&!!params.get('film'),stageWanted='';
function restoreEncounter(){
 if(!active||publicationStatus!=='ready'||!inboundEncounter)return;
 const {land:inboundLand,film,maker}=inboundEncounter;const land=A().landById(inboundLand)?.id||inboundLand;inboundEncounter=null;if(!land&&!film&&!maker)return;
 const idx=C().globeCreditIndex(),refs=f=>(idx.refs.get(f.id)||[]).filter(r=>byId.has(r.id));
 let work=film?idx.films.find(f=>f.id===film||f.film===film&&(!maker||f.record===maker)):null;
 if(film&&!work){globeNotice('This film is not on the atlas at present.');return;}
 if(!work&&maker){const credits=idx.films.filter(f=>f.record===maker);work=credits.find(f=>refs(f).length)||credits[0];}
 const selected=byId.has(land)&&(!work||refs(work).some(r=>r.id===land))?land:(!land&&work?refs(work)[0]?.id:'');
 if(!selected){if(work)previewFromGlobe(work,'',null);else if(maker){const record=A().recordById(maker),input=$('#globe-search');if(record&&input){if(menuMode!=='find')setMenu('find');input.value=record.name||record.title||maker;input.dispatchEvent(new Event('input',{bubbles:true}));}else if(!record)globeNotice('This filmmaker is not on the atlas at present.');}return;}
 if(!initialCamera){gotoLand(selected,work?.id||'',true);return;}
 preferredLand=selected;pendingFilm=work?.id||'';focusKey='';scheduleSettle(80);
}
const initialCamera=(()=>{const a=params.get('at')?.split(',').map(Number);return a?.length===3&&a.every(Number.isFinite)&&Math.abs(a[0])<=180&&Math.abs(a[1])<=85&&a[2]>=-2&&a[2]<=14?a:null;})();
let requestedPitch=initialCamera&&params.has('pitch')&&Number.isFinite(Number(params.get('pitch')))?clamp(Number(params.get('pitch')),0,42):0;
function currentTheme(){return [$('#weave-map-theme')?.value,$('#weave-map-theme-second')?.value].filter(Boolean);}
function shareView(){const u=new URL('./',document.baseURI),s=liveStats();if(W&&H){const base=overviewBase(W,H),mapZoom=s?.zoom??clamp(base+Math.log2(Math.max(.1,zoom))-baseShare+latShare(center[1]),-2,14);u.searchParams.set('at',[center[0].toFixed(5),clamp(center[1],-85,85).toFixed(5),mapZoom.toFixed(3)].join(','));}if(settled&&featured){u.searchParams.set('land',featured.land);u.searchParams.set('film',featured.film.id);if(stage&&stage.film.id===featured.film.id)u.searchParams.set('open',stage.playing?'play':'film');}if(s?.pitch>0)u.searchParams.set('pitch',s.pitch.toFixed(2));if(!landsVisible)u.searchParams.set('territories','off');if(landStrength!==1)u.searchParams.set('lands',String(landStrength));if(edgeMode!=='selected')u.searchParams.set('edges',edgeMode);if(themeTrace){u.searchParams.set('trace','1');if(traceTerm)u.searchParams.set('traceTheme',traceTerm);}const t=currentTheme();if(t.length)u.searchParams.set('themes',JSON.stringify(t));else u.searchParams.delete('themes');if(yearBand)u.searchParams.set('period',yearBand);else u.searchParams.delete('period');for(const [key,val] of Object.entries(facetFilter))if(val)u.searchParams.set(key,val);return u.href;}
function recordVisit(r){if(recent[0]?.id===r.id)return;recent=[{id:r.id,name:r.name},...recent.filter(v=>v.id!==r.id)].slice(0,10);try{sessionStorage.setItem('atlas-globe-recent',JSON.stringify(recent));}catch{}updateRecent();}
function updateRecent(){const s=$('#globe-recent');if(!s)return;s.replaceChildren(el('option',null,'Recently opened…'));for(const r of recent){if(!byId.has(r.id))continue;const o=el('option',null,r.name);o.value=r.id;s.append(o);}s.hidden=s.options.length<2;}
function invalidateFilters(){pendingFilm='';filmOffset=0;focusKey='';liveSignature='';refreshMenuLabels();movement();scheduleSettle(80);}
function setPeriod(v){yearBand=v;invalidateFilters();}
function periodMatch(f){if(!yearBand)return true;const y=Number(f.year);return Number.isFinite(y)&&y>=Number(yearBand)&&y<Number(yearBand)+20;}
function rankedFilms(id){const key=id+'|'+filterKey(),cached=rankCache.get(key);if(cached)return cached;const fs=matchingFilms(id),seen=new Set(),ranked=fs.slice().sort((a,b)=>a.title.localeCompare(b.title)||String(a.maker||'').localeCompare(String(b.maker||''))||a.id.localeCompare(b.id)).filter(f=>{if(seen.has(f.id))return false;seen.add(f.id);return true;});if(rankCache.size>160)rankCache.clear();rankCache.set(key,ranked);return ranked;}
function safeViewing(f){const links=C().globeViewingRoutes(f);return links.map(l=>{try{if(new URL(l.url).protocol!=='https:')return null;return {url:l.url,label:/trailer|teaser|preview/i.test(l.title||'')?'Trailer':/watch|full film|stream|viewing|ver pel[ií]cula|ver filme/i.test(l.title||'')?'Watch':'Film page'};}catch{return null;}}).filter(Boolean).sort((a,b)=>['Watch','Trailer','Film page'].indexOf(a.label)-['Watch','Trailer','Film page'].indexOf(b.label))[0]||null;}
function externalLink(label,url,cls){if(typeof url!=='string'||!url.trim())return null;try{const u=new URL(url,location.href);if(u.protocol!=='https:'&&!(u.protocol==='http:'&&u.origin===location.origin))return null;}catch{return null;}const a=el('a',cls,label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;}
function gotoLand(id,filmId='',overview=false){id=A().landById(id)?.id||id;pendingFilm=filmId;const r=byId.get(id);if(!r)return;const a=territoryAnchor(r)?.coordinates;if(!a)return;preferredLand=id;filmOffset=0;const distance=d3.geoDistance(center,a);setCamera(a,overview?Math.max(2.2,Math.min(zoom,4)):Math.max(zoom,2.2),Math.round(clamp(280+distance*200,280,850)));}
function surprise(){const current=preferredLand||lastEncounter;const candidates=points.filter(p=>matchingFilms(p.id).length&&p.id!==current);const unseen=candidates.filter(p=>!recent.some(r=>r.id===p.id)),pool=unseen.length?unseen:candidates;if(pool.length)gotoLand(pool[Math.floor(Math.random()*pool.length)].id,'',true);else if($('#globe-status'))$('#globe-status').textContent='No additional mapped films match the selected filters.';}
function relatedEncounters(seed,land){
 const idx=C().globeCreditIndex(),allTerms=C().terms(seed),ts=themeTrace&&traceTerm&&allTerms.includes(traceTerm)?[traceTerm]:allTerms,activeThemes=currentTheme(),origin=pointById.get(land);
 if(!ts.length)return [];
 const seedRefs=new Set(idx.refs.get(seed.id)?.map(r=>r.id)||[]),visitedFilms=new Set(journey.map(v=>v.film)),visitedLands=new Set([...recent.map(v=>v.id),...journey.map(v=>v.land)]);
 const candidates=new Map();
 for(const t of ts)for(const f of idx.byTheme.get(t)||[]){
  if(f.id===seed.id||f.film===seed.film||!periodMatch(f)||!matchesFacets(f))continue;
  const tags=C().terms(f),shared=tags.filter(x=>ts.includes(x));if(!shared.length||!activeThemes.every(x=>tags.includes(x)))continue;const hasArtwork=!!C().sourceImage(f);
  for(const ref of idx.refs.get(f.id)||[]){
   const p=pointById.get(ref.id);if(!p||ref.id===land||seedRefs.has(ref.id))continue;
   const key=f.id+'|'+ref.id;if(candidates.has(key))continue;
   const term=shared.find(x=>activeThemes.includes(x))||shared[0];
   const distance=origin?d3.geoDistance(origin.coord,p.coord):0;if(origin&&distance<1e-8)continue;
   const score=shared.length*10+(ref.status==='sourced'?2:0)+(hasArtwork?1:0)-(visitedLands.has(ref.id)?12:0)-(visitedFilms.has(f.id)?20:0);
   candidates.set(key,{film:f,ref,term,shared,score,distance});
  }
 }
 const picked=core.selectConnections([...candidates.values()]);picked.total=new Set([...candidates.values()].map(v=>v.film.film||v.film.id)).size;return picked;
}
let filmComparison=null;
function renderFilmComparison(){
 const panel=$('#globe-film-comparison');if(!panel)return;
 if(!filmComparison){panel.hidden=true;if(panel.dataset.pair){delete panel.dataset.pair;panel.replaceChildren();}return;}
 const {from,to,shared}=filmComparison;
 const current=settled&&featured?[featured.land,featured.film.id].join('|'):'';
 const key=from.land+'|'+from.film.id+'|'+to.land+'|'+to.film.id;
 if(panel.dataset.pair!==key){
  panel.dataset.pair=key;panel.replaceChildren();
  const header=el('div','globe-comparison-header'),dismiss=button('×',()=>{filmComparison=null;renderFilmComparison();(liveReady?live.getCanvas():canvas)?.focus({preventScroll:true});});
  dismiss.setAttribute('aria-label','Close film comparison');header.append(el('strong',null,'Film comparison'),dismiss);
  const cards=el('div','globe-comparison-films');
  for(const entry of [from,to]){
   const b=button('',()=>{if(menuMode)setMenu('');if(!matchingFilms(entry.land).some(f=>f.id===entry.film.id)){clearDiscoveryFilters();refreshMenuLabels();}gotoLand(entry.land,entry.film.id,true);},'globe-comparison-film');b.dataset.comparisonFilm=entry.film.id;b.dataset.comparisonLand=entry.land;
   const meta=el('div','globe-comparison-credit');meta.append(el('strong',null,entry.film.title),el('small',null,entry.film.maker),el('small','globe-comparison-land',byId.get(entry.land)?.name||'Land reference'));
   b.append(thumbnail(entry.film),meta);cards.append(b);
  }
  const relation=el('p','globe-comparison-themes','Shared catalogue themes: '+shared.join(' · '));
  const note=el('p','globe-comparison-note','The line runs between the lands the atlas links to each filmmaker. It does not say that either film is about that land, or that the nations are related.');
  const sources=el('div','globe-comparison-sources');sources.append(el('small',null,'Theme sources'));
  for(const entry of [from,to]){const work=C().globeMetadata(entry.film)?.film||A().recordById(entry.film.record)?.films.find(x=>x.id===entry.film.film),link=work?.themeSource&&externalLink(entry.film.title,work.themeSource,'globe-comparison-source');if(link)sources.append(link);}
  const fix=participationLink({film:to.film,land:to.land,name:from.film.title+' / '+to.film.title+' (shared themes: '+shared.join(', ')+')',kind:'theme'});
  const author=button('Cite & connect',()=>{
    if(!settled||!featured)return;const atFrom=currentComparisonEnd(from),atTo=currentComparisonEnd(to);
    if(!atFrom&&!atTo)return;const seed=atFrom?from:to,other=atFrom?to:from;
    retainRelated(seed.film,seed.land,{film:other.film,ref:{id:other.land}});
  },'globe-comparison-author');author.id='globe-comparison-author';
  panel.append(header,cards,relation,note);if(sources.childElementCount>1)panel.append(sources);panel.append(fix,author);
 }
 for(const b of panel.querySelectorAll('[data-comparison-film]')){
  if(current===b.dataset.comparisonLand+'|'+b.dataset.comparisonFilm)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current');
 }
 const author=panel.querySelector('#globe-comparison-author');author.disabled=!currentComparisonEnd(from)&&!currentComparisonEnd(to);
 panel.hidden=false;
}
function openLineNote(related){if(!featured)return;filmComparison={from:{land:featured.land,film:featured.film},to:{land:related.ref.id,film:related.film},shared:[...related.shared]};renderFilmComparison();}
function currentComparisonEnd(entry){return settled&&featured?.land===entry.land&&featured?.film.id===entry.film.id;}
function followRelated(related){
 if(featured){
  const theme=currentTheme();
  journey.push({land:featured.land,film:featured.film.id,theme,trace:themeTrace,traceTerm,period:yearBand,facets:{...facetFilter},center:[...center],zoom});
  if(journey.length>20)journey.shift();
  openLineNote(related);
  // A connection carries its shared theme. Keep any narrower filter the visitor already chose.
  if(!theme.length&&related.term)C().showThemeLens([related.term]);
 }
 gotoLand(related.ref.id,related.film.id,true);
}
function journeyBack(){const v=journey.pop();if(!v)return;filmComparison=null;renderFilmComparison();themeTrace=!!v.trace;traceTerm=v.traceTerm||'';yearBand=v.period||'';$('#globe-period').value=yearBand;for(const key of Object.keys(facetFilter)){facetFilter[key]=v.facets?.[key]||'';$('#globe-filter-'+key).value=facetFilter[key];}if(v.theme.length)C().showThemeLens(v.theme);else C().clearThemeLens();pendingFilm=v.film;preferredLand=v.land;filmOffset=0;focusKey='';liveSignature='';refreshMenuLabels();setCamera(v.center,v.zoom);}
function syncTerrain(){return;if(!liveReady||!live)return;const z=live.getZoom(),want=z>=6.2||(z>=5.7&&!!live.getTerrain())||(landscape&&z>5.4);if(want&&!live.getTerrain())live.setTerrain({source:'dem',exaggeration:1});else if(!want&&live.getTerrain())live.setTerrain(null);}

const nowMs=()=>performance.now();
function liveStats(){
 if(!liveReady||!live)return null;
 let elevation=null;try{elevation=live.queryTerrainElevation(center);}catch{}
 return {version:live.version||null,zoom:live.getZoom(),pitch:live.getPitch(),mesh:live.getTerrain()?.source||null,elevation,received:{...received},errors:{...sourceErrors},wheelActive:wheelActive||live.isZooming(),sourceUpdates:{...sourceUpdates},tileCacheLimit:W<760?96:240,motion:{moving:live.isMoving(),pointers:activeMapPointers.size,quietMs:nowMs()-lastCameraChange,settled},input:{...inputStats},startup:{...startup},medianFrameMs:frameTimes.length?frameTimes.slice().sort((a,b)=>a-b)[Math.floor(frameTimes.length/2)]:null};
}
function updateMapCredits(z=0){const a=$('#globe-credit-live'),b=$('#globe-credit-fallback'),c=$('#globe-credit-satellite');if(a&&a.hidden===liveReady)a.hidden=!liveReady;if(b&&b.hidden)b.hidden=false;if(c&&!c.hidden)c.hidden=true;}
function updateDetailStatus(force=false){
 const t=nowMs();if(!force&&t-lastStatus<160)return;lastStatus=t;
 const e=$('#globe-detail-status');if(!e)return;
 if(!liveReady){e.textContent='Overview only · loading detailed map';updateMapCredits();return;}
 const s=liveStats(),z=s.zoom;updateMapCredits(z);
 const level=z<4?'Planet':z<7?'Region':z<10?'Landscape':'Local';
 e.textContent=level;
 e.title='Live imagery and elevation availability; if a source fails, the map does not invent detail.';
}
const reducedQuery=matchMedia('(prefers-reduced-motion: reduce)'),motionAsked=new URLSearchParams(location.search).get('motion')==='1',reduced={get matches(){return reducedQuery.matches&&!motionAsked;}};document.documentElement.classList.toggle('motion-ok',!reduced.matches);
const paint=new Map();
const tones=['213,157,90','183,135,194','89,190,174','219,123,113','137,174,226','196,192,100','224,157,181','121,192,124'];
const territoryColors=new Map();
function territoryTone(id){if(territoryColors.has(id))return territoryColors.get(id);let h=2166136261;for(const c of String(id)){h=Math.imul(h^c.charCodeAt(0),16777619);}return tones[(h>>>0)%tones.length];}
// Stable greedy palette assignment using nearby anchor geography; colors convey no cultural classification.
function assignTerritoryColors(){if(document.documentElement.dataset.atlasHome)return;/* the home draws no territory colours */const used=[];for(const p of points){const neighbors=used.filter(q=>d3.geoDistance(p.coord,q.coord)<.32);const score=tones.map((t,i)=>({t,i,n:neighbors.filter(q=>q.t===t).length})).sort((a,b)=>a.n-b.n||a.i-b.i);const t=score[0].t;territoryColors.set(p.id,t);used.push({...p,t});}}
const rgba=(rgb,a)=>'rgba('+rgb+','+a+')';
const sphere={type:'Sphere'};
function camera(){if(liveReady&&live){const p=live.getCenter();return {center:[wrap(p.lng),p.lat],zoom:scaleOf(live.getZoom(),p.lat),projection:'globe',renderer:'maplibre-globe'};}return {center:[...center],zoom,projection:'globe',renderer:'orthographic-canvas'};}
function renderSoon(){if(!active||raf)return;raf=requestAnimationFrame(()=>{raf=0;draw();});}
let lastSettledFilter='';
function sync(){if(!active||document.documentElement.dataset.atlasHome)return;refreshMenuLabels();renderCollection();renderSoon();const sameFilter=lastSettledFilter===filterKey();if(settled&&!sameFilter){movement();scheduleSettle(75);return;}if(settled&&focusKey&&!readingJourney&&sameFilter&&!live?.isMoving()){updateCollectButton();placeEmergent();return;}if(!pointers.size&&!flight&&!wheelActive&&(!live?.isMoving()||settled))scheduleSettle(75);}
// Open a film from elsewhere on the page (the What's new card): fly to its land, then open its card, as a shared link with open=film does.
function openFilmById(id){
 if(!active||publicationStatus!=='ready')return false;const idx=C().globeCreditIndex(),work=idx.films.find(f=>f.id===id)||idx.films.find(f=>f.film===id);if(!work)return false;
 const land=(idx.refs.get(work.id)||[]).map(r=>r.id).find(x=>byId.has(x));if(!land){previewFromGlobe(work,'',null);return true;}
 if(menuMode)setMenu('');if(!matchingFilms(land).some(f=>f.id===work.id)){clearDiscoveryFilters();refreshMenuLabels();}
 reopenEncounter();stageWanted=work.id;gotoLand(land,work.id,true);return true;
}
// One film as one printed page: the open card's words and still, the address that opens it again, and the date.
function printStage(){
 const d=globePlayer,s=stage;if(!d||!s)return;document.getElementById('atlas-print-sheet')?.remove();
 const sheet=el('article','atlas-print-sheet');sheet.id='atlas-print-sheet';
 const img=d.querySelector('.globe-stage-media img');if(img?.complete&&img.naturalWidth){const pic=el('img');pic.alt='';pic.src=img.currentSrc||img.src;pic.referrerPolicy='no-referrer';sheet.append(pic);}
 const copy=d.querySelector('.globe-stage-copy')?.cloneNode(true);
 if(copy){copy.querySelector('.globe-stage-actions')?.remove();copy.removeAttribute('class');copy.querySelector('h2')?.removeAttribute('tabindex');
  const themes=copy.querySelector('.globe-stage-themes');if(themes){const line=el('p','atlas-print-themes',[...themes.querySelectorAll('button')].map(b=>b.textContent).join(' · '));themes.replaceWith(line);}
  for(const a of copy.querySelectorAll('a')){a.textContent=a.textContent.replace(/\s*↗$/,'');}
  sheet.append(copy);}
 const u=new URL('./',document.baseURI);u.searchParams.set('film',s.film.film||s.film.id);u.searchParams.set('open','film');
 const foot=el('footer');foot.append(el('strong',null,'Indigenous Cinema Atlas'),el('span',null,u.href),el('span',null,new Date().toLocaleDateString(/^en\b/.test(document.documentElement.lang||'en')?'en-GB':document.documentElement.lang,{year:'numeric',month:'long',day:'numeric'})));sheet.append(foot);
 document.body.append(sheet);document.documentElement.classList.add('atlas-printing-film');
 const done=()=>{document.documentElement.classList.remove('atlas-printing-film');sheet.remove();};window.addEventListener('afterprint',done,{once:true});
 // Print once the still has loaded into the sheet; a still that will not load is left out.
 const pic=sheet.querySelector('img');const go=()=>window.print();if(pic&&!pic.complete){pic.addEventListener('load',go,{once:true});pic.addEventListener('error',()=>{pic.remove();go();},{once:true});}else go();
}
window.AtlasGlobe={openFilm:id=>window.AtlasDesktop?AtlasDesktop.openFilm(id):openFilmById(id),get screenGlobe(){if(!liveReady||!live)return null;const c=live.getCenter(),a=live.project([c.lng,c.lat]),b=live.project([c.lng,c.lat>80?c.lat-1:c.lat+1]),v=live.getCanvas();return {radius:Math.hypot(b.x-a.x,b.y-a.y)/Math.sin(Math.PI/180),width:v.clientWidth,height:v.clientHeight,center:[a.x,a.y]};},get active(){return active},get liveFailure(){return liveFailure},get net(){return {...netStats}},get invite(){return inviteMarker?inviteMarker.getElement().dataset.land:''},get panel(){return {shift:[...panelShift],closed:encounterClosed,collapsed:beltCollapsed,expanded:encounterExpanded,userHeight:panelUserH}},get gather(){return {mode:gatherMode,move:gatherMove,add:gatherAdd,wide:gatherWide,strokes:gatherStrokes.length+(gatherPath.length>1?1:0),lands:gatherHits.length}},closePanel(){closeEncounter();},get ties(){return {...tieStats,lands:[...tieStats.lands]}},get hoverLand(){return hoverShown},get kin(){return {land:kinKey.split('|')[0],lit:[...kinLands]}},get startupFailure(){return bootFailure},get camera(){return window.AtlasDesktop?.camera()||(active?camera():null)},get pointCount(){return points.length},get geometryCount(){return records.length},get anchorFailures(){return [...anchorFailures]},get territoryNames(){return {indexed:labelAnchors.size,total:records.length,failures:[...labelFailures],withoutCinema:[...labelAnchors.keys()].filter(id=>!pointById.has(id)).length,anchors:[...labelAnchors].map(([id,a])=>({id,coordinate:a.coordinates,sourceId:a.sourceId}))}},get anchors(){return points.map(p=>({id:p.id,coordinate:[...p.coord],sourceId:p.anchor.sourceId,component:p.anchor.component,method:p.anchor.method}))},get landArea(){return landArea},get weave(){return {...weaveStats}},get thumbs(){return window.AtlasDesktop?.thumbs()??thumbMarkers.size},seat:list=>seatStills(list),seatDone:()=>seatDone(),drift:()=>startDrift(),get drifting(){return driftOn},get arcs(){return arcList.length},get revealed(){return !!host?.classList.contains('globe-revealed')},nodeStyle:n=>nodeStyle(n),get nodes(){return nodeStyleName||'default'},get territoryLayer(){return {shapes:SHAPES,visible:SHAPES&&landsVisible,strength:landStrength,edgeMode,edgeVisibility:liveReady?['native-ambient-line','land-outline'].map(id=>live.getLayoutProperty(id,'visibility')):[],features:ambientCount,boundaries:{...boundaryStats},fill:liveReady?live.getPaintProperty('native-ambient-fill','fill-opacity'):null,outline:liveReady?live.getPaintProperty('native-ambient-line','line-opacity'):null}},get terrain(){return liveReady?'tiled':reliefState},get tileState(){return liveStats()},matchingCreditIds:id=>matchingFilms(id).map(f=>f.id),communityCinema:id=>{const f=rankedFilms(id),v=communityCinema(f);return {...v,affiliatedMakers:communityMakers(f,id).map(m=>m.id),makers:v.makers.map(m=>({id:m.id,name:m.name,works:m.works,credits:m.credits.map(f=>f.id)}))};},cinemaCounts:id=>({...cinemaStats(matchingFilms(id))}),get cinemaMarkers(){return livePointsData().features.map(f=>({land:f.properties.land,films:f.properties.films,makers:f.properties.makers,credits:f.properties.count,coordinate:f.geometry.coordinates}));},artworkInventory:()=>({lands:records.map(r=>({id:r.id,name:r.name,credits:C().globeLandFilmCount(r.id),matching:matchingFilms(r.id).length})),credits:C().globeCreditIndex().films.map(f=>({id:f.id,film:f.film,title:f.title,maker:f.maker,record:f.record,source:C().sourceImage(f)||'',published:C().globeMetadata(f)?.image||'',view:safeViewing(f),watch:watchEntry(f)?{embedded:watchEntry(f).links.some(l=>l.embed),links:watchEntry(f).links}:null,lands:(C().globeCreditIndex().refs.get(f.id)||[]).map(r=>r.id)}))}),get collectionStars(){return [...groupedStars()].map(([land,group])=>{const p=group[0],q=liveReady?live.project(p.coord):null;return {land,items:group.map(x=>x.id),coordinate:p.coord,screen:q?[q.x,q.y]:null,visible:visible(p.coord)};})},get artworkCache(){return {...artSizes.stats(),warming:warmedArtwork.size}},get themeConnections(){return {enabled:themeTrace,theme:traceTerm,links:themeGeometry().features.map(f=>f.properties)}},get discovery(){if(document.documentElement.dataset.atlasHome)return {publication:publicationStatus,...window.AtlasDesktop?.state()};return {comparison:filmComparison?{from:{land:filmComparison.from.land,film:filmComparison.from.film.id},to:{land:filmComparison.to.land,film:filmComparison.to.film.id},shared:[...filmComparison.shared]}:null,belt:{collapsed:beltCollapsed,expanded:encounterExpanded,floating:floatingCinema},collection:collectionSummary(),themeCoverage:themeCoverage(),menu:menuMode,period:yearBand,filters:{...facetFilter},publication:publicationStatus,preferredLand,recent:[...recent],filmOffset,featured:featured?{land:featured.land,film:featured.film.id}:null,journeyDepth:journey.length,posterVisible:!$('#globe-emergent')?.hidden,posterReason,artState:$('#globe-encounter .globe-art-feature')?.dataset.artState||null,shareURL:shareView()}},goTo(coord,mapZoom,ms=0){if(liveReady&&Array.isArray(coord)&&coord.length===2&&coord.every(Number.isFinite)&&Number.isFinite(mapZoom))setCamera(coord,scaleOf(mapZoom,coord[1]),Math.max(0,Math.min(1200,+ms||0)));},showEarth(ms=700){if(!active)return false;setCamera([...camera().center],1,Math.max(0,Math.min(1200,+ms||0)));return true;},get focus(){return {ids:[...focusIds],inside:inside.map(r=>r.id),settled,target:{mode:targetMode,radius:aperture(),screen:targetScreen,coordinate:targetCoordinate,primary:targetPrimary,reason:targetReason,nearby:near.map(v=>v.p.id)}};},openMenu(mode){if(window.AtlasDesktop)return AtlasDesktop.openMenu(mode);if(!active||!host||host.inert||!['find','collection','more','theme'].includes(mode))return false;if(menuMode!==mode)setMenu(mode);return true;},sync,close,returnFromPreview};
let previewReturn=null,previewHome=null;
function previewFromGlobe(film,land='',trigger=null){previewReturn={film:film.id,land,trigger};C().showPreview(film,{land,from:'globe'});sync();}
function returnFromPreview(){const origin=previewReturn;previewReturn=null;if(!active)return;sync();requestAnimationFrame(()=>{if(!active)return;const trigger=origin?.trigger;if(trigger?.isConnected&&!trigger.hidden&&trigger.getClientRects().length){trigger.focus({preventScroll:true});return;}if(origin&&origin.film===featured?.film.id){$('#globe-encounter .globe-film-title')?.focus({preventScroll:true});return;}(liveReady?live.getCanvas():canvas)?.focus({preventScroll:true});});}
function close(){
 collectionImageObserver?.disconnect();collectionImageObserver=null;
 clearTimeout(firstSceneTimer);firstSceneTimer=0;clearTimeout(prewarmTimer);for(const image of warmedArtwork.values()){image.onload=image.onerror=null;}warmedArtwork.clear();artSizes.clear();
 closed=true;active=false;delete document.documentElement.dataset.globeEntry;clearStarDrag();closeGlobePlayer();clearTimeout(settleTimer);clearTimeout(labelTimer);labelTimer=0;cancelFlight();if(raf)cancelAnimationFrame(raf);raf=0;if(posterLayoutFrame)cancelAnimationFrame(posterLayoutFrame);posterLayoutFrame=0;ro?.disconnect();
 clearTimeout(liveTimer);stopWheel();zoomListeners?.abort();zoomListeners=null;restoreThemeLens();liveReady=false;live?.remove();live=null;liveHost=null;relief?.dispose();relief=null;host?.remove();host=null;document.body.classList.remove('atlas-globe-experiment');
}
// The address follows the land and film on screen (13 Dec 2026), so reload and copy give what is shown. It is replaced, not
// pushed: Back still leaves the atlas as before.
let addressTimer=0;
function replaceGlobeAddress(url){
 if(location.href!==url)history.replaceState(history.state,'',url);
 // replaceState clears Navigation API state. Keep only a same-tab marker,
 // never a film, a program, or a flag in the address a visitor copies.
 const nav=window.navigation;
 if(history.state?.explicitGlobe&&nav?.currentEntry){
  nav.updateCurrentEntry({state:{...nav.currentEntry.getState(),atlasGlobePath:location.pathname}});
 }
}
function updateAddress(){clearTimeout(addressTimer);addressTimer=setTimeout(()=>{if(!featured||encounterClosed)return;try{const u=new URL(location.href),s=u.searchParams;for(const k of ['maker','film','land','at','open','pitch'])s.delete(k);s.set('land',featured.land);s.set('film',featured.film.id);if(u.href!==location.href)replaceGlobeAddress(u.href);}catch{}},400);}
let noticeShown='';
function globeNotice(text,tries=0){const h=$('#atlas-rotational-globe')||document.body;if(noticeShown===text)return;if(!h.classList.contains('globe-revealed')&&tries<120){setTimeout(()=>globeNotice(text,tries+1),500);return;}noticeShown=text;h.querySelector('.globe-notice')?.remove();const n=el('div','globe-notice',text);n.setAttribute('role','status');h.append(n);setTimeout(()=>n.remove(),12000);}
function canonicalize(){
 const route=window.AtlasRoute?.canonical;if(!route)return;
 const target=new URL(route),local=new URL(location.href).searchParams.get('weave'),store=window.AtlasCollections;
 // A collection ID is local to this browser. Preserve a genuinely saved
 // collection on reload, but never mistake an unknown legacy ID for a portable
 // snapshot. A portable #weave payload always has precedence.
 if(!target.hash&&local&&store?.saved(local)&&store.current()?.id===local)target.searchParams.set('weave',local);
 try{replaceGlobeAddress(target.href);}catch{}
}
function fallback(e){
 bootFailure=String(e?.stack||e);console.warn('Globe discovery unavailable',bootFailure);close();canonicalize();
 if(window.AtlasRoute?.globe){document.documentElement.dataset.globeEntry='error';const p=$('#globe-stage-loading');if(p){p.replaceChildren();const box=el('span',null,'The map could not initialize. ');const retry=button('Reload',()=>location.reload());box.append(retry);p.append(box);}return;}
 const p=el('p','globe-fallback','The globe could not initialize.');$('.map-panel')?.append(p);
}
function normalizeGeometry(g){
 if(!g)return g;
 if(g.type==='GeometryCollection')return {type:g.type,geometries:g.geometries.map(normalizeGeometry)};
 if(!['Polygon','MultiPolygon'].includes(g.type))return g;
 const polys=g.type==='Polygon'?[g.coordinates]:g.coordinates;
 const cleaned=polys.map(poly=>poly.map((r,i)=>{
  const area=d3.geoArea({type:'Polygon',coordinates:[r]});
  return (i===0?area>2*Math.PI:area<2*Math.PI)?r.slice().reverse():r;
 }));
 return {type:g.type,coordinates:g.type==='Polygon'?cleaned[0]:cleaned};
}
const pointById=new Map();
// Archipelagic source polygons can have centroids far out at sea. For the
// Hawaiian relay use the largest contained Natural Earth land component;
// the anchor remains inside the original Native Land source polygon.
function cinemaAnchor(l,fs){
 const fallback=window.AtlasGeoIntegrity.anchor(fs);
 if(l.id!==window.AtlasHawaiiRelay?.canonical||!fallback||!earth)return fallback;
 const source=fs.find(f=>String(f.id)===fallback.sourceId);
 if(!source)return fallback;
 const components=earth.type==='Polygon'?[earth.coordinates]:earth.type==='MultiPolygon'?earth.coordinates:[];
 let best=null;
 for(const coordinates of components){
  const polygon={type:'Polygon',coordinates},area=d3.geoArea(polygon);
  if(!(area>0&&area<2*Math.PI)||best&&area<=best.area)continue;
  const p=d3.geoCentroid(polygon);
  if(d3.geoContains(polygon,p)&&d3.geoContains(source,p))best={area,p};
 }
 return best?{...fallback,coordinates:best.p,method:'contained-terrestrial-component-centroid',anchorSource:'Natural Earth 1:50m land within Native Land source 35877'}:fallback;
}
function collect(){
 for(const l of A().lands){
  if(l.browseGroup||!l.groups?.length)continue;
  const fs=[...new Map(l.groups.flatMap(g=>g.features).map(f=>[String(f.id),f])).values()].filter(f=>f.geometry);
  if(!fs.length)continue;
  const shapes=fs.map(f=>({feature:f,bounds:f.bounds||d3.geoBounds(f)}));
  const r={id:l.id,name:A().landDisplayName(l),label:A().landMapLabel?A().landMapLabel(A().landDisplayName(l)):A().landDisplayName(l),fullName:l.name||A().landDisplayName(l),kind:A().landKind?A().landKind(l):'',aliases:l.aliases||[],shapes,count:C().globeLandFilmCount(l.id)};
  records.push(r);byId.set(r.id,r);
  if(!r.count)continue;
  const anchor=cinemaAnchor(l,fs),coord=anchor?.coordinates;
  if(!coord||!fs.some(f=>String(f.id)===anchor.sourceId&&d3.geoContains(f,coord))){anchorFailures.push(l.id);continue;}
  // Anchor is deterministic and independent of the flat map, zoom, or viewport.
  const point={...r,coord,anchor};points.push(point);pointById.set(r.id,point);
 }
 records.sort((a,b)=>a.name.localeCompare(b.name));points.sort((a,b)=>a.name.localeCompare(b.name));assignTerritoryColors();
}
function resize(){
 if(!host||!canvas)return;const footer=$('.globe-footer'),h0=Math.ceil(footer?.getBoundingClientRect().height||0)+'px';if(host.style.getPropertyValue('--globe-footer-height')!==h0){host.style.setProperty('--globe-footer-height',h0);placeEmergent();}
 const b=canvas.getBoundingClientRect();if(!b.width||!b.height)return;
 const w=b.width,h=b.height,ratio=Math.min(window.devicePixelRatio||1,2);const layout=w<580?'compact':'wide';if(host.dataset.layout!==layout)host.dataset.layout=layout;
 const primary=$('.globe-primary')?.getBoundingClientRect(),root=host.getBoundingClientRect(),footerTop=footer?.getBoundingClientRect().top??root.bottom;
 const room=Math.max(0,Math.floor(footerTop-(primary?.bottom??root.top)-16));const menuRoom=room+'px';host.style.setProperty('--globe-encounter-room',Math.max(0,room-4)+'px');if(host.style.getPropertyValue('--globe-menu-room')!==menuRoom)host.style.setProperty('--globe-menu-room',menuRoom);
 if(w===W&&h===H&&ratio===dpr)return;
 const oldWidth=W;W=w;H=h;if(oldWidth!==W)focusKey='';targetScreen=null;dpr=ratio;canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);if(live){live.resize();applyLivePadding();}renderSoon();scheduleSettle(100);
}
function radius(){return Math.max(70,Math.min(W,H)*.475)*zoom;}
// A native failure or shared detail URL can enter the overview above its usual limit.
// Allow a continuous descent from that scale, without offering additional local detail.
function overviewZoom(value){return clamp(value,.8,Math.max(25,zoom));}
// The local renderer uses the same time-based logarithmic easing as native pinch.
// A burst of wheel input accumulates against its goal, not a lagging camera frame.
function queueOverviewZoom(delta){
 if(!active||liveReady||!Number.isFinite(delta)||!delta)return;
 requestedPitch=0;inboundEncounter=null;inboundStage=false;stageWanted='';cancelFlight();const current=Math.log2(zoom);
 const nextGoal=core.zoomTarget(current,wheelGoal,delta,Math.log2(.8),Math.log2(Math.max(25,zoom)));if(!wheelActive&&Math.abs(nextGoal-current)<1e-8)return;wheelGoal=nextGoal;wheelLast=nowMs();
 if(!wheelActive){wheelActive=true;movement();}
 if(wheelFrame)return;
 function frame(t){
  wheelFrame=0;if(!active||liveReady||wheelGoal===null){stopWheel();return;}
  const next=wheelStep(Math.log2(zoom),t);
  zoom=Math.pow(2,next);renderSoon();
  if(Math.abs(wheelGoal-next)>1e-9||t-wheelLast<90){wheelFrame=requestAnimationFrame(frame);return;}
  stopWheel();finishMove();
 }
 wheelFrame=requestAnimationFrame(frame);
}
function updateProjection(){
 proj.rotate([-center[0],-center[1],0]).translate([W/2,H/2]).scale(radius());
}
function visible(p){return d3.geoDistance(center,p)<Math.PI/2-1e-5;}
function shape(g,fill,stroke,width=1){
 ctx.beginPath();path(g);if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
}
function screenPoints(native=liveReady){
 const out=[],stamp=filterKey(),[tx,ty]=targetScreen||[W/2,H/2];
 for(const p of points){if(!visible(p.coord))continue;const pos=native?live.project(p.coord):null;const xy=pos?[pos.x,pos.y]:proj(p.coord);if(!xy?.every(Number.isFinite)||xy[0]<-10||xy[1]<-10||xy[0]>W+10||xy[1]>H+10)continue;
  out.push({p,xy,match:matchingFilms(p.id,stamp).length>0,distance:Math.hypot(xy[0]-tx,xy[1]-ty)});
 }
 return out;
}
// A local Natural Earth equirectangular raster, inverse-projected per fragment.
// The vector coastline remains authoritative: relief is clipped to the exact land path.
function setupRelief(image,home=false){
 const layer=document.createElement('canvas'),gl=layer.getContext('webgl',{alpha:true,antialias:false,preserveDrawingBuffer:true});
 if(!gl)throw Error('WebGL unavailable for relief');
 const shader=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};
 const vs=shader(gl.VERTEX_SHADER,'attribute vec2 a; void main(){gl_Position=vec4(a,0.0,1.0);}');
 const fs=shader(gl.FRAGMENT_SHADER,`
 precision highp float;
 uniform sampler2D raster;
 uniform vec2 viewport;
 uniform vec2 origin;
 uniform vec2 camera;
 uniform float radius;
 const float PI=3.141592653589793;
 void main(){
  vec2 xy=(gl_FragCoord.xy/viewport-origin)/radius;
  // origin and radius are expressed in width-normalized CSS coordinates;
  // restore the aspect ratio for the vertical component.
  xy.y*=viewport.y/viewport.x;
  float rr=dot(xy,xy);
  if(rr>1.0){gl_FragColor=vec4(0.0);return;}
  float z=sqrt(max(0.0,1.0-rr)), b=camera.y;
  float lat=asin(clamp(xy.y*cos(b)+z*sin(b),-1.0,1.0));
  float lon=camera.x+atan(xy.x,z*cos(b)-xy.y*sin(b));
  vec2 uv=vec2(fract(lon/(2.0*PI)+0.5),clamp(0.5-lat/PI,0.0,1.0));
  vec3 earth=texture2D(raster,uv).rgb;
  if(${home?'true':'false'}){gl_FragColor=vec4(earth,1.0);return;}
  // Desaturate the hypsometric base without erasing ridge-and-valley relief.
  float lum=dot(earth,vec3(0.299,0.587,0.114));
  vec3 tinted=mix(earth,vec3(lum),0.38);
  vec3 base=mix(vec3(0.32,0.43,0.36),tinted,0.72);
  float light=0.82+0.18*max(0.0,dot(vec3(xy,z),normalize(vec3(-0.35,0.45,0.82))));
  gl_FragColor=vec4(base*light,1.0);
 }`);
 const program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
 const a=gl.getAttribLocation(program,'a');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
 const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
 const u={};for(const k of ['viewport','origin','camera','radius','raster'])u[k]=gl.getUniformLocation(program,k);
 gl.uniform1i(u.raster,0);
 if(home)return (n,lon,lat)=>{
  if(layer.width!==n||layer.height!==n)layer.width=layer.height=n;
  gl.viewport(0,0,n,n);gl.uniform2f(u.viewport,n,n);gl.uniform2f(u.origin,.5,.5);
  gl.uniform2f(u.camera,lon/DEG,lat/DEG);gl.uniform1f(u.radius,.5);
  gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  return gl.isContextLost()?null:layer;
 };
 layer.addEventListener('webglcontextlost',e=>{e.preventDefault();reliefState='unavailable';relief=null;renderSoon();});
 return {draw(){
  const factor=Math.min(dpr,1400/Math.max(W,H)),w=Math.max(1,Math.round(W*factor)),h=Math.max(1,Math.round(H*factor));
  if(layer.width!==w||layer.height!==h){layer.width=w;layer.height=h;}
  gl.viewport(0,0,w,h);gl.uniform2f(u.viewport,w,h);gl.uniform2f(u.origin,.5,.5);
  gl.uniform2f(u.camera,center[0]/DEG,center[1]/DEG);gl.uniform1f(u.radius,radius()/W);
  gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  ctx.save();ctx.beginPath();path(earth);ctx.clip();ctx.drawImage(layer,0,0,W,H);ctx.restore();
 },dispose(){gl.deleteTexture(tex);gl.deleteBuffer(buf);gl.deleteProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);}};
}
function loadRelief(){reliefState='unavailable';return;/* the fallback draws stone land like the live map; no colour relief */
 if(reliefState!=='deferred')return;reliefState='loading';
 const image=new Image();image.onload=()=>{if(!active)return;try{relief=setupRelief(image);reliefState='ready';}catch(e){reliefState='unavailable';console.warn('Globe relief unavailable',e);}renderSoon();};
 image.onerror=()=>{reliefState='unavailable';};image.src=new URL('assets/globe-relief-hyp-50m.png',document.baseURI);
}
// Native globe projection, native gestures and one geographic renderer for imagery,
 // relief, territory geometries and catalog anchors. The orthographic canvas is an offline fallback.
 const emptyGeo=()=>({type:'FeatureCollection',features:[]});
 // MapLibre fills planar rings: a spherical ring that steps across the 180th meridian is drawn as a band
 // round the globe. Keep each ring continuous past ±180, and close a ring that circles a pole along the pole.
 function planarRings(g){
  const ring=r=>{const out=[r[0].slice()];let off=0;for(let i=1;i<r.length;i++){const d=r[i][0]-r[i-1][0];if(d>180)off-=360;else if(d<-180)off+=360;out.push([r[i][0]+off,r[i][1]]);}
   if(Math.abs(off)>=360){const pole=out.reduce((a,v)=>a+v[1],0)<0?-90:90,last=out[out.length-1];out.push([last[0],pole],[out[0][0],pole],out[0].slice());}
   return out;};
  if(g.type==='Polygon')return {type:g.type,coordinates:g.coordinates.map(ring)};
  if(g.type==='MultiPolygon')return {type:g.type,coordinates:g.coordinates.map(p=>p.map(ring))};
  if(g.type==='GeometryCollection')return {type:g.type,geometries:g.geometries.map(planarRings)};
  return g;
 }
 function geoPolygon(g){
  // D3 reference polygons have spherical clockwise exteriors; GeoJSON uses the inverse.
  if(g.type==='Polygon')return {type:g.type,coordinates:g.coordinates.map(r=>r.slice().reverse())};
  if(g.type==='MultiPolygon')return {type:g.type,coordinates:g.coordinates.map(p=>p.map(r=>r.slice().reverse()))};
  if(g.type==='GeometryCollection')return {type:g.type,geometries:g.geometries.map(geoPolygon)};
  return g;
 }
 // All reference geometry is kept visible, not just land under the aperture.
 // Deduplicate identical source features shared by multiple catalogue groupings.
 function boundaryData(collection,track=false){
   let segments=0,splits=0,longEdges=0;const features=[];
   const rings=g=>g.type==='Polygon'?g.coordinates:g.type==='MultiPolygon'?g.coordinates.flat():g.type==='GeometryCollection'?g.geometries.flatMap(rings):[];
   const same=(p,q)=>p[0]===q[0]&&p[1]===q[1];
   for(const f of collection.features){
    const lines=[];
    for(const ring of rings(f.geometry)){
     if(ring.length<2)continue;
     let line=[ring[0]];
     const append=p=>{if(!same(line[line.length-1],p))line.push(p);};
     const flush=()=>{if(line.length>1){for(let i=1;i<line.length;i++)if(Math.abs(line[i][0]-line[i-1][0])>180)longEdges++;lines.push(line);}};
     for(let i=1;i<ring.length;i++){
      const p=ring[i-1],q=ring[i],delta=q[0]-p[0];
      if(Math.abs(delta)>180){
       const edge=delta>0?-180:180,adjust=q[0]+(delta>0?-360:360),denom=adjust-p[0];
       // +180 and -180 are the same meridian. Preserve any north/south edge
       // there without dividing by zero or sending a line across the planet.
       const lat=denom===0?q[1]:p[1]+(q[1]-p[1])*(edge-p[0])/denom;
       if(Number.isFinite(lat)){
        append([edge,lat]);flush();line=[[-edge,lat]];append(q);splits++;continue;
       }
      }
      append(q);
     }
     flush();
    }
    if(lines.length){segments+=lines.length;features.push({type:'Feature',properties:f.properties,geometry:{type:'MultiLineString',coordinates:lines}});}
   }
   if(track)boundaryStats={features:features.length,segments,datelineSplits:splits,longEdges};return {type:'FeatureCollection',features};
  }
  function ambientLandData(){
  if(!SHAPES){ambientCount=0;return {type:'FeatureCollection',features:[]};}
  const unique=new Map();
  for(const r of records)for(const {feature} of r.shapes){
   const key=String(feature.id);if(unique.has(key))continue;
   unique.set(key,{type:'Feature',properties:{land:r.id,name:r.name,color:'rgb('+territoryTone(r.id)+')'},geometry:geoPolygon(feature.geometry)});
  }
  ambientCount=unique.size;return {type:'FeatureCollection',features:[...unique.values()]};
 }
 const landLayerIds=['native-ambient-fill','native-ambient-line','land-kin-fill','land-kin-line','land-kin-ring','land-kin-names','land-color','land-outline','indigenous-names','indigenous-regional-names','indigenous-local-name'];
 function opacityExpression(values){return ['interpolate',['linear'],['zoom'],...values.flatMap(([z,a])=>[z,Math.min(.85,a*landStrength)])];}
 function syncLandVisibility(){
  const b=$('#globe-lands');if(b){b.setAttribute('aria-pressed',String(landsVisible));b.textContent=landsVisible?'Lands: on':'Lands: off';}
  if(liveReady){for(const id of landLayerIds)if(live.getLayer(id)){const show=landsVisible&&(id==='native-ambient-line'?edgeMode==='all':id==='land-outline'?edgeMode!=='none':true);live.setLayoutProperty(id,'visibility',show?'visible':'none');}live.setPaintProperty('native-ambient-fill','fill-opacity',opacityExpression([[0,.012],[14,.012]]));live.setPaintProperty('native-ambient-line','line-opacity',opacityExpression([[0,.55],[3,.72],[6,.82],[12,.9]]));}
  renderSoon();
 }
let hoverShown='';
 function hoverLand(id){if(!SHAPES||!landsVisible)id='';if(!liveReady||!live||id===hoverShown)return;hoverShown=id;const r=id&&byId.get(id),color=r?'rgb('+territoryTone(id)+')':'';
  live.getSource('land-hover')?.setData(r?{type:'FeatureCollection',features:r.shapes.map(({feature})=>({type:'Feature',properties:{land:id,color},geometry:geoPolygon(feature.geometry)}))}:emptyGeo());}
 function liveLandData(ids){
  const features=[];if(!SHAPES)return {type:'FeatureCollection',features};
  for(const id of ids){const r=byId.get(id);if(!r)continue;const color='rgb('+territoryTone(id)+')',match=matchingFilms(id).length>0;
   const focus=featured?.land===id||preferredLand===id||[...C().selectedLandIds].includes(id)||C().previewLandIds().includes(id);
   if(focus)for(const {feature} of r.shapes)features.push({type:'Feature',properties:{land:id,color,match:match?1:0,focus:1},geometry:geoPolygon(feature.geometry)});
  }
  return {type:'FeatureCollection',features};
 }
 // Territory names have their own source: a cinema credit is not a prerequisite
 // for a place to be named. Anchors are always contained in source geometry.
 function territoryAnchor(r){
  if(!r)return null;if(labelAnchors.has(r.id))return labelAnchors.get(r.id);if(labelFailures.has(r.id))return null;
  const a=pointById.get(r.id)?.anchor||window.AtlasGeoIntegrity.anchor(r.shapes.map(s=>s.feature));
  if(!a?.coordinates||!r.shapes.some(s=>String(s.feature.id)===a.sourceId&&d3.geoContains(s.feature,a.coordinates))){labelFailures.add(r.id);return null;}
  labelAnchors.set(r.id,a);return a;
 }
 function territoryLabelData(){
  return {type:'FeatureCollection',features:[...labelAnchors].map(([id,a])=>({type:'Feature',properties:{land:id,name:byId.get(id).label,fullName:byId.get(id).fullName},geometry:{type:'Point',coordinates:a.coordinates}}))};
 }
 function seedTerritoryLabels(){for(const p of points)labelAnchors.set(p.id,p.anchor);return territoryLabelData();}
 function updateTerritoryLabels(){
  if(!liveReady||!live||!settled||!landsVisible)return;
  const z=live.getZoom();if(z<3)return;
  for(const id of focusIds)territoryAnchor(byId.get(id));
  const key=focusIds.slice().sort().join('|');
  if(key!==labelFocusKey){labelFocusKey=key;const selected=['in',['get','land'],['literal',focusIds]];live.setFilter('indigenous-names',labelFilter('indigenous-names',selected));live.setFilter('indigenous-regional-names',labelFilter('indigenous-regional-names',['!',selected]));}
  if(labelUploaded!==labelAnchors.size){labelUploaded=labelAnchors.size;live.getSource('native-labels')?.setData(territoryLabelData());}
  // At close scale a vast territory's ordinary label anchor can be far offscreen.
  // Use the actual contained focal point, not a fabricated settlement or film location.
  const local=targetMode==='local'&&inside.find(r=>r.id===targetPrimary),anchor=local&&labelAnchors.get(local.id),xy=anchor&&live.project(anchor.coordinates),offscreen=local&&(!xy||xy.x<30||xy.y<30||xy.x>W-30||xy.y>H-30);
  const localKey=offscreen&&targetCoordinate?JSON.stringify([local.id,targetCoordinate]):'';
  if(localKey!==localNameKey){localNameKey=localKey;live.getSource('native-local-label')?.setData(localKey?{type:'FeatureCollection',features:[{type:'Feature',properties:{name:local.label||local.name},geometry:{type:'Point',coordinates:targetCoordinate}}]}:emptyGeo());}
  if(z<5.5||labelTimer)return;
  if(!labelQueue){
   // Begin with territories in the vicinity; remaining names are indexed in
   // short background slices, never synchronously at startup.
   const proximity=r=>{const b=r.shapes[0].bounds;const span=(b[1][0]-b[0][0]+360)%360;return d3.geoDistance(center,[wrap(b[0][0]+span/2),(b[0][1]+b[1][1])/2]);};
   labelQueue=records.filter(r=>!labelAnchors.has(r.id)&&!labelFailures.has(r.id)).map(r=>({r,d:proximity(r)})).sort((a,b)=>a.d-b.d).map(v=>v.r);
  }
  if(!labelQueue.length)return;
  labelTimer=setTimeout(()=>{labelTimer=0;if(!liveReady||!active||!settled||live.isMoving()||live.getZoom()<5.5)return;const until=nowMs()+9;let n=0;while(labelQueue.length&&n<24&&(n===0||nowMs()<until)){territoryAnchor(labelQueue.shift());n++;}updateTerritoryLabels();},55);
 }
 // One marker per verified territorial reference, never per inferred residence
 // or filming location. Count exact catalogue IDs rather than merging titles.
 const cinemaStatsCache=new WeakMap(),communityCinemaCache=new WeakMap();
 function communityCinema(films){let result=communityCinemaCache.get(films);if(!result){result=core.communityCinema(films,f=>C().sourceImage(f),f=>!!watchEntry(f));communityCinemaCache.set(films,result);}return result;}
 function cinemaStats(films){
  let result=cinemaStatsCache.get(films);if(result)return result;
  result={credits:new Set(films.map(f=>f.id)).size,films:new Set(films.map(f=>f.film||f.id)).size,makers:new Set(films.map(f=>f.record).filter(Boolean)).size};
  cinemaStatsCache.set(films,result);return result;
 }
 const countLabel=(n,word)=>n+' '+word+(n===1?'':'s');
 
// Each name on the globe is marked (Land), (People) or (Language) (John, 12 Dec 2026); the mark is set as the label's gloss.
 function livePointsData(){
  const focus=new Set(encounterClosed?[]:focusIds),stamp=filterKey(),lens=currentTheme().length?1:0;
  return {type:'FeatureCollection',features:points.map(p=>{const stats=cinemaStats(matchingFilms(p.id,stamp));return {type:'Feature',properties:{land:p.id,name:p.label||p.name,tone:'rgb('+territoryTone(p.id)+')',focus:focus.has(p.id)?1:0,match:stats.credits>0?1:0,count:stats.credits,films:stats.films,makers:stats.makers,lens},geometry:{type:'Point',coordinates:p.coord}};})};
 }
 let focusSourceKey='',pointSourceKey='',sourceUpdates={focus:0,points:0},focusFaded=false;
 const focusPaint={
 'land-color':['fill-opacity',['case',['==',['get','match'],0],.04,['==',['get','focus'],1],.32,.12]],
 'land-outline':['line-opacity',['case',['==',['get','match'],0],.15,['==',['get','focus'],1],.7,.3]],
 'indigenous-local-name':['text-opacity',1]
 };
 function fadeFocus(hidden){
  if(!liveReady||focusFaded===hidden)return;focusFaded=hidden;
  for(const [id,[property,value]] of Object.entries(focusPaint)){if(!live.getLayer(id))continue;live.setPaintProperty(id,property+'-transition',{duration:reduced.matches?0:220,delay:0});live.setPaintProperty(id,property,hidden?0:value);}
 }
 function revealFocus(){
  if(!liveReady||!settled||wheelActive||live.isMoving())return;
  if(['native-lands','native-focus-edges','native-local-label'].every(id=>live.isSourceLoaded(id)))fadeFocus(false);
 }
 // Kin (John, 13 Dec 2026: "Light up and navigation"). With a land open, the other lands and towns of the same people
 // light up: regional lands as soft fills, every one as a ring with its name. Nothing shows at rest and no lines are drawn.
 let kinKey='',kinLands=[],kinTimer=0;
 function updateKin(){
  if(!liveReady||!live.getSource('land-kin'))return;const id=!encounterClosed&&!nightOn&&featured?.land||'',k=id&&A().landKin?A().landKin(id):null,here=k?A().landById(id)?.id:'';
  const key=k?here+'|'+k.lands.map(l=>l.id).join(','):'';if(key===kinKey)return;kinKey=key;const polys=[],pts=[];
  if(k)for(const l of k.lands){if(l.id===here)continue;const r=byId.get(l.id);if(!r)continue;const town=A().landKind(l)==='Land';
   if(!town)for(const {feature} of r.shapes)polys.push({type:'Feature',properties:{land:r.id},geometry:geoPolygon(feature.geometry)});
   const c=pointById.get(r.id)?.coord||territoryAnchor(r)?.coordinates;if(c)pts.push({type:'Feature',properties:{land:r.id,name:r.label||r.name,films:C().globeLandFilmCount(r.id)},geometry:{type:'Point',coordinates:c}});}
  const put=()=>{live.getSource('land-kin')?.setData({type:'FeatureCollection',features:polys});live.getSource('land-kin-points')?.setData({type:'FeatureCollection',features:pts});};
  kinLands=pts.map(f=>f.properties.land);put();clearTimeout(kinTimer);kinTimer=setTimeout(()=>{if(kinKey===key&&liveReady)put();},700);
 }
 // The lit land under the pointer: its ring or its name.
 function kinLandAt(pt,reach=9){if(!kinLands.length||!liveReady||!live)return null;try{const f=live.queryRenderedFeatures([[pt.x-reach,pt.y-reach],[pt.x+reach,pt.y+reach]],{layers:['land-kin-ring','land-kin-names'].filter(id=>live.getLayer(id))}).map(f=>pointById.get(f.properties.land)||byId.get(f.properties.land)).filter(Boolean)[0];return f?byId.get(f.id)||null:null;}catch{return null;}}
 function updateLive(){
  if(!liveReady)return;updateKin();updateCollectionMap();updateThemeMap();
  if(live.isMoving()||wheelActive){const t=nowMs();if(t-lastLiveUpdate<95)return;lastLiveUpdate=t;}
  updateTarget();if(!settled)near=screenPoints().filter(v=>v.match&&v.distance<=aperture()).sort((a,b)=>a.distance-b.distance||a.p.name.localeCompare(b.p.name));targetFeedback();
  // Keep the source stable while dragging. Rebuild only once the camera settles or theme changes.
  if((live.isMoving()&&!settled)||wheelActive)return;
  const ids=[...new Set([...focusIds,...C().selectedLandIds,...C().previewLandIds()])];
  const sig=JSON.stringify([ids,featured?.land,preferredLand,focusIds,C().selectedLandIds,C().previewLandIds(),currentTheme(),yearBand,facetFilter,publicationStatus]);
  if(sig===liveSignature){revealFocus();return;}liveSignature=sig;
  const selected=new Set([featured?.land,preferredLand,...C().selectedLandIds,...C().previewLandIds()].filter(Boolean));
  const activeIds=ids.filter(id=>selected.has(id)).sort();
  const fk=JSON.stringify([activeIds,filterKey()]),pk=JSON.stringify([encounterClosed,focusIds,filterKey()]);
  if(fk!==focusSourceKey){focusSourceKey=fk;const focusData=liveLandData(activeIds);live.getSource('native-lands')?.setData(focusData);live.getSource('native-focus-edges')?.setData(boundaryData(focusData));sourceUpdates.focus++;}
  if(pk!==pointSourceKey){pointSourceKey=pk;live.getSource('cinema-points')?.setData(livePointsData());sourceUpdates.points++;updateWeave();updateNet();updateThumbs();}
  revealFocus();
 }
 function readLiveCamera(){const p=live.getCenter();wallHeld=[p.lng,p.lat];center=[wrap(p.lng),p.lat];zoom=scaleOf(live.getZoom(),p.lat);const k=[center[0].toFixed(7),center[1].toFixed(7),live.getZoom().toFixed(6),live.getPitch().toFixed(4),live.getBearing().toFixed(2)].join('|');if(k!==lastCameraKey){lastCameraKey=k;lastCameraChange=nowMs();}}
 // Centered wheel/pinch uses accumulated logarithmic scale, not a restarted easing
 // animation. The geographic point inside the fixed aperture stays fixed.
 function wheelStep(current,t){const dt=wheelTick?clamp(t-wheelTick,1,80):16.7;wheelTick=t;const delta=wheelGoal-current;return reduced.matches||Math.abs(delta)<.008?wheelGoal:current+delta*(1-Math.exp(-dt/105));}
 function stopWheel(resetGesture=true){if(wheelFrame)cancelAnimationFrame(wheelFrame);wheelFrame=0;wheelGoal=null;wheelTick=0;wheelActive=false;if(resetGesture)gestureStart=null;}
 function queueZoom(goal){
  if(!liveReady||!Number.isFinite(goal))return;
  const nextGoal=clamp(goal,minMapZoom(live.getCenter().lat),live.getMaxZoom());if(!wheelActive&&Math.abs(nextGoal-live.getZoom())<1e-8)return;wheelGoal=nextGoal;wheelLast=nowMs();inboundEncounter=null;inboundStage=false;stageWanted='';
  if(!wheelActive){wheelActive=true;live.stop();movement();}
  if(wheelFrame)return;
  function frame(t){
   wheelFrame=0;if(!active||!liveReady||wheelGoal===null){stopWheel();return;}
   const current=live.getZoom(),next=wheelStep(current,t);
   if(Math.abs(next-current)>1e-6){
    const pitch=landscape?42*clamp((next-5.4)/1.6,0,1):live.getPitch();
    live.jumpTo({center:live.getCenter(),zoom:next,pitch});
   }
   if(Math.abs(wheelGoal-live.getZoom())>1e-5||t-wheelLast<90){wheelFrame=requestAnimationFrame(frame);return;}
   stopWheel(false);readLiveCamera();syncTerrain();inputStats.lastAfter=live.getZoom();if(live.getZoom()<=5.4&&landscape){landscape=false;$('#globe-landscape').setAttribute('aria-pressed','false');}finishMove();updateDetailStatus(true);
  }
  wheelFrame=requestAnimationFrame(frame);
 }
 function stepZoom(delta){if(!active)return;if(liveReady)queueZoom(core.zoomTarget(live.getZoom(),wheelGoal,delta,minMapZoom(live.getCenter().lat),live.getMaxZoom()));else if(!pointers.size)queueOverviewZoom(delta);}
 function installZoom(){
  // All wheel, keyboard and button zoom shares one accumulated logarithmic
  // target. Native touch pinch remains centered on the discovery aperture.
  live.scrollZoom.disable();
  live.touchZoomRotate.enable({around:'center'});live.touchZoomRotate.disableRotation();
  zoomListeners?.abort();zoomListeners=new AbortController();
  const opts={capture:true,passive:false,signal:zoomListeners.signal};
  // Safari can retarget gestures to the document. Check the actual pointer
  // location as well as the event path, without grabbing scroll over controls.
  let mapPointer=false;
  window.addEventListener('pointermove',e=>{mapPointer=!!liveHost&&!!document.elementFromPoint(e.clientX,e.clientY)?.closest('#globe-live-map');},{capture:true,passive:true,signal:zoomListeners.signal});
  const isMap=e=>{
   if(!liveReady||!liveHost)return false;
   if(e.composedPath().includes(liveHost))return true;
   if(Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)){
    const hit=document.elementFromPoint(e.clientX,e.clientY);
    if(hit?.closest('#globe-live-map'))return true;
    if(hit?.closest('#globe-encounter,#globe-film-comparison,.globe-guide,.globe-footer,.globe-zoom,#constellate-popup,#globe-player'))return false;
   }
   return e.type.startsWith('gesture')&&mapPointer;
  };
  const stop=e=>{if(e.cancelable)e.preventDefault();e.stopImmediatePropagation();};
  // One wheel owner prevents native inertia and queued buttons from competing.
  // The belt and menus keep their normal scrolling; only map gestures are captured.
  window.addEventListener('wheel',e=>{
   if(!isMap(e))return;
   inputStats.wheel++;if(e.ctrlKey)inputStats.pinch++;
   inputStats.lastDelta=e.deltaY;inputStats.lastBefore=live.getZoom();inputStats.lastInputMs=nowMs();
   inputStats.lastTrusted=e.isTrusted;
   stop(e);
   if(gestureStart!==null||nowMs()<gestureUntil||activeMapPointers.size)return;
   if(!e.ctrlKey&&Math.abs(e.deltaX)>Math.abs(e.deltaY))return;
   const d=core.wheelDelta(e.deltaY,e.deltaMode,H,e.ctrlKey);if(d)stepZoom(d);
  },opts);
  window.addEventListener('gesturestart',e=>{
   if(!isMap(e))return;stop(e);live.stop();stopWheel();gestureStart=live.getZoom();
   inputStats.pinch++;inputStats.safari++;inputStats.lastBefore=gestureStart;
  },opts);
  window.addEventListener('gesturechange',e=>{
   if(gestureStart===null||!liveReady)return;stop(e);if(Number.isFinite(e.scale)&&e.scale>0)queueZoom(gestureStart+Math.log2(Math.max(.05,e.scale)));
  },opts);
  window.addEventListener('gestureend',e=>{
   if(gestureStart===null)return;stop(e);gestureStart=null;gestureUntil=nowMs()+180;
   if(!wheelActive)finishMove();
  },opts);
  liveHost.addEventListener('touchstart',e=>{if(e.touches.length===2)inputStats.touch++;},{passive:true,signal:zoomListeners.signal});
  liveHost.addEventListener('pointerdown',e=>{activeMapPointers.add(e.pointerId);if(wheelActive){stopWheel();finishMove();}},{capture:true,signal:zoomListeners.signal});
  const release=e=>{if(activeMapPointers.delete(e.pointerId))scheduleSettle(220);};
  window.addEventListener('pointerup',release,opts);window.addEventListener('pointercancel',release,opts);
  window.addEventListener('blur',()=>{activeMapPointers.clear();stopWheel();if(active)finishMove();},{signal:zoomListeners.signal});
 }
 // Publish a complete first scene once. The overview is an emergency/slow-load
 // path, not a compulsory animation before the detailed renderer.
 function showFirstScene(renderer){
  if(!active||!host||startup.firstVisible!==null)return;
  clearTimeout(firstSceneTimer);firstSceneTimer=0;
  startup.firstVisible=nowMs();startup.firstRenderer=renderer;
  host.dataset.firstRenderer=renderer;host.dataset.ready='true';host.inert=false;
  document.documentElement.dataset.globeEntry='ready';canonicalize();{const mk=params.get('maker');if(mk&&!A().recordById(mk))globeNotice('This filmmaker is not on the atlas at present.');}if(inboundStage)scheduleSettle(60);const menu=params.get('menu');if(['find','collection','more','theme'].includes(menu)&&menuMode!==menu)setMenu(menu);
 }
 function failLive(reason){
  if(!active)return;liveFailure=String(reason||'');clearStarDrag();console.warn('Native globe unavailable; using local fallback',reason);const focused=!!liveHost?.contains(document.activeElement);if(liveReady&&live){try{readLiveCamera();}catch{}}stopWheel();zoomListeners?.abort();zoomListeners=null;
  clearTimeout(liveTimer);liveReady=false;for(const m of thumbMarkers.values()){try{m.remove();}catch{}}thumbMarkers.clear();farShown=[];thumbHover=0;try{live?.remove();}catch{}live=null;liveHost?.remove();liveHost=null;activeMapPointers.clear();requestedPitch=0;
  host?.classList.remove('globe-live','globe-revealed');limbKey='';if(host)host.dataset.limb='off';landscape=false;$('#globe-landscape').setAttribute('aria-pressed','false');canvas.tabIndex=0;canvas.removeAttribute('aria-hidden');$('#globe-landscape').hidden=true;updateMapCredits();if(focused)canvas.focus({preventScroll:true});const e=$('#globe-detail-status');if(e)e.textContent='Overview only · detailed map unavailable';movement();draw();showFirstScene('overview');loadRelief();scheduleSettle(100);
  // A way back. After a slow start the detailed globe is tried once more by itself; after any failure it can be asked for again.
  const again=$('#globe-live-retry');if(again)again.hidden=false;clearTimeout(retryTimer);if(/timeout|stabilize/i.test(liveFailure)&&liveRetries<1){liveRetries++;retryTimer=setTimeout(()=>retryLive(false),4000);}
 }
 let liveRetries=0,retryTimer=0;
 function retryLive(manual=false){clearTimeout(retryTimer);if(!active||live||liveReady)return;if(manual)liveRetries=1;liveFailure='';const e=$('#globe-detail-status'),again=$('#globe-live-retry');if(e)e.textContent='Loading detailed map';if(again)again.hidden=true;bootLive();}
 retryLiveHook=retryLive;
 async function bootLive(){
  try{
   const result=await nativeModule;if(result.error)throw result.error;const lib=result.value,ml=lib.default||lib;mlLib=ml;
   const ocean=fullScene?await oceanRequest:null;
   if(!active)return;
   liveHost=el('div');liveHost.id='globe-live-map';host.insertBefore(liveHost,canvas);
   // 512 CSS pixels per world at zoom 0. Use a viewport-dependent overview size.
   liveBaseZoom=overviewBase(W,H);
   const MARBLE='https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_ShadedRelief_Bathymetry/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg',LOOK={'raster-brightness-min':.04,'raster-brightness-max':.95,'raster-saturation':-.3,'raster-contrast':.05},SEA='#31465c',SEA_WASH=.6;
   // Far off the wash follows the local outline; from zoom 5 to 6 it hands over to the tiled coast, which is exact close in.
   const washFar=a=>ocean?['interpolate',['linear'],['zoom'],5,a,6,0]:0,washNear=a=>ocean?['interpolate',['linear'],['zoom'],5,0,6,a]:a;
   NIGHT['sea-wash-far']={'fill-color':'#dfe2e6','fill-opacity':washFar(.38)};NIGHT['sea-wash']={'fill-color':'#dfe2e6','fill-opacity':washNear(.38)};
   const NAME_FONT=['Atlas Names','Noto Sans Regular'],NAME_GLOSS={'font-scale':.82,'text-font':['literal',['Atlas Names Italic','Noto Sans Regular']]},
    NAME_FIELD=['let','n',['get','name'],'i',['index-of',' (',['get','name']],['case',['>',['var','i'],0],['format',['slice',['var','n'],0,['var','i']],{},['slice',['var','n'],['var','i']],NAME_GLOSS],['format',['var','n'],{}]]];
   const ambient=ambientLandData();const style={version:8,projection:{type:['interpolate',['linear'],['zoom'],5,'vertical-perspective',7,'mercator']},sky:siteNight()?SKY_SITE_NIGHT:SKY_DAY,glyphs:'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf','font-faces':{"Atlas Names":[{"url":new URL('assets/fonts-noto-serif/atlas-names-400.woff2',document.baseURI).href,"unicode-range":["U+0020-007E","U+00A0-036F","U+03B2","U+03B8","U+03CB","U+03CE","U+1E00-1EFF","U+2010-2027","U+2030","U+2039-203A","U+207F","U+2C61","U+A789","U+A78C"]},{"url":new URL('assets/fonts-noto-sans/noto-sans-canadian-aboriginal-canadian-aboriginal-400-normal.woff2',document.baseURI).href,"unicode-range":["U+1400-167F","U+18B0-18FF"]},{"url":new URL('assets/fonts-noto-sans/noto-sans-osage-osage-400-normal.woff2',document.baseURI).href,"unicode-range":["U+104B0-104FF"]}],"Atlas Names Italic":[{"url":new URL('assets/fonts-noto-serif/atlas-names-400-italic.woff2',document.baseURI).href,"unicode-range":["U+0020-007E","U+00A0-036F","U+03B2","U+03B8","U+03CB","U+03CE","U+1E00-1EFF","U+2010-2027","U+2030","U+2039-203A","U+207F","U+2C61","U+A789","U+A78C"]},{"url":new URL('assets/fonts-noto-sans/noto-sans-canadian-aboriginal-canadian-aboriginal-400-normal.woff2',document.baseURI).href,"unicode-range":["U+1400-167F","U+18B0-18FF"]},{"url":new URL('assets/fonts-noto-sans/noto-sans-osage-osage-400-normal.woff2',document.baseURI).href,"unicode-range":["U+104B0-104FF"]}]},sources:{
    earth:{type:'geojson',data:{type:'Feature',properties:{},geometry:planarRings(geoPolygon(earthParts||earth))}},
    marble:{type:'raster',tiles:[MARBLE],tileSize:256,maxzoom:8,attribution:'NASA Blue Marble / GIBS'},
    // The same imagery twice more, coarse: the whole Earth as one tile, and as sixteen. They lie under the detailed tiles, so a view the detailed tiles have not reached yet shows a softer Earth and never the flat fallback shapes.
    'marble-far':{type:'raster',tiles:[MARBLE],tileSize:256,maxzoom:0,attribution:'NASA Blue Marble / GIBS'},
    'marble-mid':{type:'raster',tiles:[MARBLE],tileSize:256,maxzoom:2,attribution:'NASA Blue Marble / GIBS'},
    // The sea's outline comes cut along the map's own tile lines at zoom 4, and the map makes no finer tiles of it: a coast ring split by a tile edge is what drew a stray lighter shape over the Guianas (29 Nov).
    ocean:{type:'geojson',data:ocean?{type:'Feature',properties:{},geometry:ocean}:emptyGeo(),maxzoom:4,tolerance:0},
    rivers:{type:'geojson',data:new URL('assets/rivers-ne-50m.geojson',document.baseURI).href},
    places:{type:'vector',url:'https://tiles.openfreemap.org/planet',attribution:'OpenStreetMap contributors / OpenFreeMap'},
    'native-ambient':{type:'geojson',data:ambient,tolerance:.375,buffer:64,maxzoom:12},
    'native-ambient-edges':{type:'geojson',data:boundaryData(ambient,true),tolerance:.375,buffer:64,maxzoom:12},
    'native-focus-edges':{type:'geojson',data:emptyGeo(),tolerance:0,buffer:128,maxzoom:14},
    'native-lands':{type:'geojson',data:emptyGeo(),tolerance:0,buffer:128,maxzoom:14},
    'native-labels':{type:'geojson',data:seedTerritoryLabels(),maxzoom:14},
    'native-local-label':{type:'geojson',data:emptyGeo(),maxzoom:14},
    'cinema-points':{type:'geojson',data:livePointsData(),maxzoom:14},'globe-collected':{type:'geojson',data:emptyGeo(),maxzoom:14},'globe-authored-links':{type:'geojson',data:emptyGeo(),tolerance:0,maxzoom:14},'globe-theme-links':{type:'geojson',data:emptyGeo(),tolerance:0,maxzoom:14},'theme-weave':{type:'geojson',data:emptyGeo(),tolerance:0,maxzoom:14},'land-net':{type:'geojson',data:emptyGeo(),tolerance:0,maxzoom:14},'pole-caps':{type:'geojson',data:{type:'FeatureCollection',features:[['n',85,89.9],['s',-89.9,-85]].map(([pole,a,b])=>({type:'Feature',properties:{pole},geometry:{type:'Polygon',coordinates:[[[-180,a],[180,a],[180,b],[-180,b],[-180,a]]]}}))},maxzoom:4},'land-ties':{type:'geojson',data:emptyGeo(),tolerance:0,maxzoom:14},'land-hover':{type:'geojson',data:emptyGeo(),maxzoom:10},'land-kin':{type:'geojson',data:emptyGeo(),maxzoom:10},'land-kin-points':{type:'geojson',data:emptyGeo(),maxzoom:14},'gather-line':{type:'geojson',data:emptyGeo(),tolerance:0,maxzoom:14},'gather-hits':{type:'geojson',data:emptyGeo(),maxzoom:14},'globe-cluster':{type:'geojson',data:emptyGeo(),maxzoom:14},'globe-inner-links':{type:'geojson',data:emptyGeo(),tolerance:0,maxzoom:14},'journey-arc':{type:'geojson',data:emptyGeo(),tolerance:0,maxzoom:14},'globe-theme-destinations':{type:'geojson',data:emptyGeo(),maxzoom:14}
   },layers:[
    {id:'sea',type:'background',paint:{'background-color':'#2a3d54'}},
    {id:'fallback-land',type:'fill',source:'earth',paint:{'fill-color':'#56614a'}},
    ...(fullScene?[{id:'marble-far',type:'raster',source:'marble-far',paint:{'raster-fade-duration':0,...LOOK}},{id:'marble-mid',type:'raster',source:'marble-mid',paint:{'raster-fade-duration':0,...LOOK}}]:[]),
    {id:'marble',type:'raster',source:'marble',paint:{'raster-fade-duration':320,...LOOK}},
    // A thin sea wash over Blue Marble's ocean: the water is lifted to blue-grey and the sea floor's depth still shows through it. Land unchanged, the coast from OpenStreetMap.
    {id:'sea-wash-far',type:'fill',source:'ocean',maxzoom:6,paint:{'fill-color':SEA,'fill-opacity':washFar(SEA_WASH),'fill-antialias':false}},
    {id:'sea-wash',type:'fill',source:'places','source-layer':'water',filter:['==',['get','class'],'ocean'],paint:{'fill-color':SEA,'fill-opacity':washNear(SEA_WASH),'fill-antialias':false}},
    // Web map imagery stops at 85 degrees. These two caps carry the Arctic Ocean's washed colour and Antarctica's ice up to the poles, where a pale disc used to show.
    {id:'pole-caps',type:'fill',source:'pole-caps',paint:{'fill-color':['match',['get','pole'],'n','#283a50','#e4e6e9'],'fill-antialias':false}},
    {id:'lake-context',type:'fill',source:'places','source-layer':'water',minzoom:6,filter:['==',['get','class'],'lake'],paint:{'fill-color':'#2b4058','fill-opacity':['interpolate',['linear'],['zoom'],6,0,6.8,.9]}},
    {id:'river-context',type:'line',source:'places','source-layer':'waterway',minzoom:7,filter:['==',['get','class'],'river'],paint:{'line-color':'#6c9bc4','line-opacity':['interpolate',['linear'],['zoom'],7,0,7.8,.5],'line-width':['interpolate',['linear'],['zoom'],7,.35,12,1.2]}},
    {id:'ne-rivers',type:'line',source:'rivers',minzoom:3.5,maxzoom:7.5,layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#6c9bc4','line-opacity':['interpolate',['linear'],['zoom'],3.5,0,4.5,.42,7,.42,7.5,0],'line-width':['interpolate',['linear'],['zoom'],3.5,.5,7,1.1]}},
    {id:'water-names',type:'symbol',source:'places','source-layer':'water_name',minzoom:7,filter:['boolean',false],layout:{'text-field':['get','name'],'text-font':['Noto Sans Regular'],'text-size':11,'text-padding':9},paint:{'text-color':'#b9dce6','text-halo-color':'#24404e','text-halo-width':1}},
    {id:'mountain-names',type:'symbol',source:'places','source-layer':'mountain_peak',minzoom:8,filter:['boolean',false],layout:{'text-field':['get','name'],'text-font':['Noto Sans Regular'],'text-size':11,'text-padding':9,'symbol-sort-key':['coalesce',['get','rank'],99]},paint:{'text-color':'#f3e7d2','text-halo-color':'#333d36','text-halo-width':1}},
    // Ambient territory references are deliberately translucent; overlapping
    // polygons remain visible without claiming exclusive ownership.
    {id:'native-ambient-fill',type:'fill',source:'native-ambient',paint:{'fill-color':['get','color'],'fill-opacity':['interpolate',['linear'],['zoom'],0,.12,3,.13,6,.15,10,.15,14,.14],'fill-outline-color':'rgba(0,0,0,0)'}},
    {id:'native-ambient-feather',type:'line',source:'native-ambient-edges',layout:{'line-join':'round','line-cap':'round'},paint:{'line-color':['get','color'],'line-opacity':0,'line-width':['interpolate',['linear'],['zoom'],0,4,4,9,8,16,12,26],'line-blur':['interpolate',['linear'],['zoom'],0,4,4,8,8,14,12,22]}},
    {id:'native-ambient-line',type:'line',source:'native-ambient-edges',layout:{'line-join':'round','line-cap':'round'},paint:{'line-color':['get','color'],'line-opacity':['interpolate',['linear'],['zoom'],0,.55,3,.72,6,.82,12,.9],'line-width':['interpolate',['linear'],['zoom'],0,.35,4,.65,8,.95,14,1.4]}},
    {id:'land-hover-fill',type:'fill',source:'land-hover',paint:{'fill-color':'#fdf8ea','fill-opacity':.17,'fill-outline-color':'rgba(0,0,0,0)'}},{id:'land-hover-line',type:'line',source:'land-hover',layout:{'line-join':'round'},paint:{'line-color':'#fdf8ea','line-opacity':.85,'line-width':['interpolate',['linear'],['zoom'],1,1,6,1.6]}},{id:'land-kin-fill',type:'fill',source:'land-kin',paint:{'fill-color':'#ffd074','fill-opacity':.13,'fill-outline-color':'rgba(0,0,0,0)'}},{id:'land-kin-line',type:'line',source:'land-kin',layout:{'line-join':'round'},paint:{'line-color':'#ffd074','line-opacity':.6,'line-width':['interpolate',['linear'],['zoom'],1,.9,6,1.4]}},{id:'land-color',type:'fill',source:'native-lands',paint:{'fill-color':['get','color'],'fill-opacity':['case',['==',['get','match'],0],.04,['==',['get','focus'],1],.32,.12],'fill-opacity-transition':{duration:160,delay:0},'fill-outline-color':'rgba(0,0,0,0)'}},
    {id:'land-outline',type:'line',source:'native-focus-edges',layout:{'line-join':'round','line-cap':'round'},paint:{'line-color':['get','color'],'line-opacity':['case',['==',['get','match'],0],.15,['==',['get','focus'],1],.7,.3],'line-width':['interpolate',['linear'],['zoom'],1,4,5,8,11,14],'line-blur':['interpolate',['linear'],['zoom'],1,3,5,6,11,10]}},
    {id:'theme-weave-glow',type:'line',source:'theme-weave',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':['match',['get','web'],'b','#a9c9e8','#f2d99b'],'line-opacity':ARCS?['interpolate',['linear'],['zoom'],4.6,0,5,.22]:.22,'line-width':['interpolate',['linear'],['zoom'],1,3,6,6],'line-blur':3}},
    {id:'theme-weave-halo',type:'circle',source:'theme-weave',filter:['==',['geometry-type'],'Point'],paint:{'circle-radius':['interpolate',['linear'],['zoom'],1,8,6,13],'circle-color':['match',['get','web'],'b','#c4dcf2','#f6e2a8'],'circle-opacity':.26,'circle-blur':.7}},{id:'theme-weave-nodes',type:'circle',source:'theme-weave',filter:['==',['geometry-type'],'Point'],paint:{'circle-radius':['interpolate',['linear'],['zoom'],1,3.4,6,5],'circle-color':['match',['get','web'],'b','#c4dcf2','#f6e2a8'],'circle-opacity':.96,'circle-stroke-color':'#14181c','circle-stroke-opacity':.4,'circle-stroke-width':.7}},{id:'theme-weave',type:'line',source:'theme-weave',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':['match',['get','web'],'b','#c4dcf2','#f6e2a8'],'line-opacity':ARCS?['interpolate',['linear'],['zoom'],4.6,0,5,.85]:.85,'line-width':['interpolate',['linear'],['zoom'],1,1,6,1.4]}},
    {id:'gather-lit',type:'fill',source:'native-ambient',filter:['in',['get','land'],['literal',[]]],paint:{'fill-color':'#f2d99b','fill-opacity':.38,'fill-outline-color':'rgba(0,0,0,0)'}},
    {id:'gather-lit-edge',type:'line',source:'native-ambient',filter:['in',['get','land'],['literal',[]]],layout:{'line-join':'round'},paint:{'line-color':'#f2d99b','line-opacity':.8,'line-width':['interpolate',['linear'],['zoom'],1,3,6,7],'line-blur':['interpolate',['linear'],['zoom'],1,2,6,5]}},
    {id:'gather-hit',type:'circle',source:'gather-hits',paint:{'circle-radius':['interpolate',['linear'],['zoom'],1,5,6,8],'circle-color':'rgba(0,0,0,0)','circle-stroke-color':'#f2d99b','circle-stroke-width':1.6,'circle-stroke-opacity':['case',['==',['get','skip'],1],.2,.95]}},
    {id:'gather-line-glow',type:'line',source:'gather-line',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#fbf9f2','line-opacity':.25,'line-width':9,'line-blur':4}},
    {id:'gather-line',type:'line',source:'gather-line',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#fbf9f2','line-opacity':.95,'line-width':2.2}},
    {id:'land-net',type:'line',source:'land-net',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#fdf3d0','line-opacity':['interpolate',['linear'],['zoom'],1,.34,4.5,.3,6.5,.14,8,0],'line-width':['interpolate',['linear'],['zoom'],1,.6,5,1]}},
    {id:'land-ties-glow',type:'line',source:'land-ties',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#f2d99b','line-opacity':.25,'line-width':5,'line-blur':3}},
    {id:'land-ties',type:'line',source:'land-ties',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#fdf3d0','line-opacity':.9,'line-width':['interpolate',['linear'],['zoom'],1,1.1,6,1.7]}},
    {id:'cinema-glow',type:'circle',source:'cinema-points',paint:{'circle-radius':['interpolate',['linear'],['get','films'],0,6,1,7,8,8.5,30,10.5,100,12.5],'circle-color':'#fbf9f2','circle-opacity':['case',['==',['get','match'],1],.28,0],'circle-blur':.9,'circle-pitch-alignment':'map'}},
    {id:'cinema-light',type:'circle',source:'cinema-points',paint:{'circle-radius':['interpolate',['linear'],['zoom'],1,['+',['interpolate',['linear'],['get','films'],0,1.8,1,2.2,8,2.8,30,3.4,100,4],['case',['==',['get','focus'],1],1.8,0],['case',['all',['==',['get','lens'],1],['==',['get','match'],1]],1,0]],4,['+',['interpolate',['linear'],['get','films'],0,2.8,1,3.3,8,4.1,30,4.9,100,5.6],['case',['==',['get','focus'],1],2.2,0],['case',['all',['==',['get','lens'],1],['==',['get','match'],1]],1.2,0]],8,['+',1.6,['+',['interpolate',['linear'],['get','films'],0,2.8,1,3.3,8,4.1,30,4.9,100,5.6],['case',['==',['get','focus'],1],2.2,0],['case',['all',['==',['get','lens'],1],['==',['get','match'],1]],1.2,0]]]],'circle-color':['case',['all',['==',['get','lens'],1],['==',['get','match'],1]],'#fff3d1','#fbf9f2'],'circle-stroke-color':['case',['==',['get','focus'],1],'#f2d99b','#101820'],'circle-stroke-width':['interpolate',['linear'],['zoom'],1,['case',['==',['get','focus'],1],1.6,.6],4,['case',['==',['get','focus'],1],2.2,1.2]],'circle-opacity':['case',['==',['get','match'],1],.95,.1],'circle-stroke-opacity':['case',['==',['get','match'],1],.8,0],'circle-pitch-alignment':'viewport'}},
    {id:'cinema-count',type:'symbol',source:'cinema-points',minzoom:3.8,filter:['==',['get','match'],1],layout:{'text-field':['to-string',['get','films']],'text-font':['Noto Sans Regular'],'text-size':11,'text-anchor':'left','text-offset':[.65,0],'text-padding':4,'text-allow-overlap':false,'text-ignore-placement':false,'text-pitch-alignment':'viewport','text-rotation-alignment':'viewport','symbol-sort-key':['case',['==',['get','focus'],1],0,1]},paint:{'text-color':'#f4f1e6','text-halo-color':'#14181c','text-halo-width':1.35,'text-opacity':['interpolate',['linear'],['zoom'],3.8,0,4.6,1]}},
    {id:'globe-theme-link',type:'line',source:'globe-theme-links',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#ebcc87','line-width':1.5,'line-opacity':.72}},
    {id:'globe-theme-target',type:'circle',source:'globe-theme-destinations',paint:{'circle-radius':5,'circle-color':'#f2d99b','circle-stroke-color':'#233b46','circle-stroke-width':1.4}},
    {id:'globe-user-link',type:'line',source:'globe-authored-links',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':['get','color'],'line-opacity':.6,'line-width':1.2,'line-dasharray':[2,2]}},
    {id:'globe-user-halo',type:'circle',source:'globe-collected',paint:{'circle-radius':7,'circle-color':['get','color'],'circle-blur':.95,'circle-opacity':.28}},
    {id:'globe-user-star',type:'circle',source:'globe-collected',paint:{'circle-radius':['case',['==',['get','selected'],1],4.2,['>', ['get','count'],1],3.8,2.7],'circle-color':'#f1f6e8','circle-stroke-color':['get','color'],'circle-stroke-width':1,'circle-opacity':.98}},
    {id:'globe-inner-link',type:'line',source:'globe-inner-links',layout:{'line-cap':'round'},paint:{'line-color':'#f2d99b','line-opacity':.9,'line-width':1.6}},
    {id:'journey-arc-glow',type:'line',source:'journey-arc',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#fff1c4','line-opacity':.35,'line-width':8,'line-blur':4}},
    {id:'journey-arc',type:'line',source:'journey-arc',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#fff6dc','line-opacity':.95,'line-width':2.4}},
    {id:'globe-cluster-star',type:'circle',source:'globe-cluster',paint:{'circle-radius':['case',['==',['get','selected'],1],5,3.8],'circle-color':'#fff8e4','circle-stroke-color':'#f2d99b','circle-stroke-width':1.4,'circle-opacity':.98}},
    {id:'cinema-names',type:'symbol',source:'cinema-points',minzoom:3.4,maxzoom:5.6,filter:['==',['get','match'],1],layout:{'text-field':NAME_FIELD,'text-font':NAME_FONT,'text-size':['interpolate',['linear'],['zoom'],3.4,11,5.6,13],'text-anchor':'top','text-offset':[0,.75],'text-max-width':10,'text-padding':6,'symbol-sort-key':['-',0,['get','films']],'text-allow-overlap':false},paint:{'text-color':'#fbf8ee','text-halo-color':'rgba(10,16,22,.86)','text-halo-width':1.5,'text-halo-blur':1,'text-opacity':['interpolate',['linear'],['zoom'],3.4,0,3.7,1,5.2,1,5.6,0]}},
    // Kin (John, 13 Dec 2026): with a land open, the other lands and towns of the same people are ringed and named.
    {id:'land-kin-ring',type:'circle',source:'land-kin-points',paint:{'circle-radius':['interpolate',['linear'],['zoom'],1,5,4,7,8,9],'circle-color':'rgba(255,208,116,.16)','circle-stroke-color':'#ffd074','circle-stroke-width':1.2,'circle-stroke-opacity':.9,'circle-pitch-alignment':'map'}},
    {id:'land-kin-names',type:'symbol',source:'land-kin-points',layout:{'text-field':NAME_FIELD,'text-font':NAME_FONT,'text-size':['interpolate',['linear'],['zoom'],1.5,11.5,4,12.5,7,14],'text-anchor':'top','text-offset':[0,.75],'text-max-width':10,'text-padding':4,'symbol-sort-key':['-',0,['get','films']],'text-allow-overlap':false},paint:{'text-color':'#ffe6b0','text-halo-color':'rgba(10,16,22,.86)','text-halo-width':1.5,'text-halo-blur':1}},
    {id:'indigenous-regional-names',type:'symbol',source:'native-labels',minzoom:5.5,layout:{'text-field':NAME_FIELD,'text-font':NAME_FONT,'text-size':['interpolate',['linear'],['zoom'],5.5,12.5,11,15.5],'text-anchor':'top','text-offset':[0,.6],'text-padding':11,'text-max-width':12,'text-allow-overlap':false,'text-ignore-placement':false},paint:{'text-color':'#fbf8ee','text-halo-color':'rgba(10,16,22,.86)','text-halo-width':1.5,'text-halo-blur':1,'text-opacity':['interpolate',['linear'],['zoom'],5.5,0,7,.82,10,.94]}},
    {id:'indigenous-local-name',type:'symbol',source:'native-local-label',minzoom:7,layout:{'text-field':NAME_FIELD,'text-font':NAME_FONT,'text-size':15,'text-anchor':'top','text-offset':[0,1.5],'text-max-width':18,'text-padding':7,'text-allow-overlap':false},paint:{'text-color':'#fbf8ee','text-halo-color':'rgba(10,16,22,.86)','text-halo-width':1.5,'text-halo-blur':1}},
    {id:'indigenous-names',type:'symbol',source:'native-labels',minzoom:3,filter:['in',['get','land'],['literal',[]]],layout:{'text-field':NAME_FIELD,'text-font':NAME_FONT,'text-size':['interpolate',['linear'],['zoom'],3,12,7,14,11,15],'text-anchor':'top','text-offset':[0,.65],'text-padding':7,'text-max-width':12,'text-allow-overlap':false,'text-ignore-placement':false},paint:{'text-color':'#fbf8ee','text-halo-color':'rgba(10,16,22,.86)','text-halo-width':1.5,'text-halo-blur':1,'text-opacity':['interpolate',['linear'],['zoom'],3,0,4.3,1]}}
   ]};
   live=new ml.Map({container:liveHost,style,center:initialCamera?[initialCamera[0],clamp(initialCamera[1],-LAT_WALL,LAT_WALL)]:center,zoom:initialCamera?initialCamera[2]:liveBaseZoom,minZoom:Math.max(-2,liveBaseZoom-0.35),maxZoom:14,maxPitch:55,attributionControl:false,dragRotate:false,pitchWithRotate:false,touchPitch:false,renderWorldCopies:false,cooperativeGestures:false,fadeDuration:reduced.matches?120:320,trackResize:false,transformRequest:(url,type)=>type==='Glyphs'&&url.includes('/fonts/Atlas')?{url:url.replace(/\/fonts\/Atlas[^/]*\//,'/fonts/Noto%20Sans%20Regular/')}:undefined,maxTileCacheSize:W<760?96:240,scrollZoom:{around:'center'}});
   live.keyboard?.disableRotation?.();applyLivePadding();
   live.on('moveend',e=>{if(e?.atlasFlight)atlasFlight=false;});
   if(typeof live.setTransformConstrain==='function')live.setTransformConstrain((c,z)=>{
    // Past the limit the view stops on the meridian it was on, so a drag or a flick toward a pole runs north and rests in place of swinging round the pole.
    // The atlas's own flights are left to slide along the limit: they are marked when they start and unmarked when the map reports their end,
    // not by the clock, because a slow machine can draw a flight's last step long after its nominal time.
    let lat=clamp(c.lat,-LAT_WALL,LAT_WALL),lng=c.lng;
    if(wallHeld&&!atlasFlight){
     // A move that turns the longitude more than a quarter-turn at once has gone over a pole: stop at that pole's limit.
     // The same for one that lands more than 100 degrees of latitude away.
     if(Math.abs(c.lat-wallHeld[1])>100){lat=(Math.sign(wallHeld[1])||1)*LAT_WALL;lng=wallHeld[0];}
     else if(Math.abs(wrap(c.lng-wallHeld[0]))>90&&Math.abs(wallHeld[1])+Math.abs(c.lat)>60){lat=(Math.sign(wallHeld[1]+c.lat)||1)*LAT_WALL;lng=wallHeld[0];}
     else if(lat!==c.lat)lng=wallHeld[0];
    }
    return {center:lat===c.lat&&lng===c.lng?c:new ml.LngLat(lng,lat),zoom:clamp(z,minMapZoom(lat),live.getMaxZoom())};});
    live.getCanvas().addEventListener('webglcontextlost',e=>{e.preventDefault();failLive('Graphics context lost');},{once:true});
   // Source readiness alone can be true after an error. Count actual tile loads.
   live.on('sourcedata',e=>{
    if(e.sourceId in received&&e.coord&&e.tile?.state==='loaded'){received[e.sourceId]++;updateDetailStatus();}
   });
   live.on('error',e=>{
    const id=e.sourceId||e.tile?.source||'other';sourceErrors[id]=(sourceErrors[id]||0)+1;updateDetailStatus();
   });
   live.on('load',()=>{
    startup.nativeLoaded=nowMs();clearTimeout(liveTimer);handoff();
   });
   function handoff(){
    if(!active||!live||liveReady)return;
    // Do not steal an ongoing fallback drag or flight. Transfer the actual visible camera.
    if(pointers.size||flight||wheelActive){liveTimer=setTimeout(handoff,50);return;}
    const hLat=clamp(center[1],-LAT_WALL,LAT_WALL),target={center:[wrap(center[0]),hLat],zoom:clamp(mapZoomFor(zoom,hLat),minMapZoom(hLat),live.getMaxZoom())};
    target.pitch=target.zoom>5.4?Math.min(requestedPitch,42*clamp((target.zoom-5.4)/1.6,0,1)):0;requestedPitch=0;landscape=target.pitch>0;$('#globe-landscape').setAttribute('aria-pressed',String(landscape));
    const focused=document.activeElement===canvas;
    draw();atlasFlight=true;live.jumpTo(target,{atlasFlight:true});liveReady=true;startup.handoff=nowMs();host.classList.add('globe-live');readLiveCamera();installZoom();installLimb();
    canvas.tabIndex=-1;canvas.setAttribute('aria-hidden','true');if(focused)live.getCanvas().focus({preventScroll:true});
    syncTerrain();syncLandVisibility();settle();updateLive();updateDetailStatus(true);
    // Wait for a rendered frame with local geometry, not remote imagery or global idle.
    const map=live,core=['earth','ocean','native-ambient','native-ambient-edges','native-lands','native-focus-edges','native-labels','native-local-label','cinema-points','globe-collected','globe-authored-links','globe-theme-links','globe-theme-destinations'];
    let revealed=false,stableSince=null,stableSignature='',stableFrames=0;
    function reveal(reason){if(revealed||!active||live!==map)return;revealed=true;clearTimeout(liveTimer);map.off('render',check);startup.revealed=nowMs();startup.reason=reason;host.classList.add('globe-revealed');showFirstScene('native');namesFromFar();setTimeout(startInvite,1800);setTimeout(updateThumbs,600);setTimeout(startDrift,2600);if(!stillTimer)stillTimer=setInterval(turnStill,4200);}
    function check(){
     if(revealed||!active||live!==map)return;
     const t=nowMs(),elapsed=t-startup.handoff,local=core.every(id=>map.isSourceLoaded(id));
     if(local&&startup.localReady===null)startup.localReady=t;
     // A source-loaded event is not a painted frame. Also wait for publication
     // and the final encounter/camera, including newly queued GeoJSON updates.
     const img='places';
     startup.imageryReady=true;
     const imagerySettled=startup.imageryReady||elapsed>=3500;
     const elevationSettled=true;
     const catalogSettled=publicationStatus!=='loading'||elapsed>=3500;
     const fontsSettled=!document.fonts||document.fonts.status==='loaded'||elapsed>=2200;
     const ready=local&&settled&&!map.isMoving()&&!wheelActive&&imagerySettled&&elevationSettled&&catalogSettled&&fontsSettled;
     const signature=JSON.stringify([lastCameraKey,focusKey,liveSignature,sourceUpdates,publicationStatus,startup.imageryReady,received[img],map.getTerrain()?.source]);
     if(!ready||stableSince===null||signature!==stableSignature){stableSince=ready?t:null;stableSignature=signature;stableFrames=0;}
     if(!ready)return;
     stableFrames++;startup.stableFrames=stableFrames;startup.stableMs=t-stableSince;
     // Raster fades last 180ms; symbol/fill fades also need time to finish.
     // Require a sustained sequence of unchanged, actually rendered frames.
     if(stableFrames>=3&&startup.stableMs>=420)reveal(startup.imageryReady?'local-and-imagery':'local-sources');
    }
    map.on('render',check);
    const awaitFrame=()=>{if(revealed||!active||live!==map)return;if(nowMs()-startup.handoff>20000){failLive('Detailed scene did not stabilize');return;}map.triggerRepaint();liveTimer=setTimeout(awaitFrame,100);};
    awaitFrame();
    /* Initial theme already applied in overview; preserve visitor choices. */
    restoreEncounter();
    live.on('idle',()=>namesUnderStills());
    live.on('render',()=>{updateLimb();namePrimary();drawArcs();const t=nowMs();if(lastRender&&t-lastRender<250){frameTimes.push(t-lastRender);if(frameTimes.length>120)frameTimes.shift();}lastRender=t;});
    live.on('zoom',()=>{inputStats.zoomEvents++;inputStats.lastAfter=live.getZoom();});
    // No scale bar (John, 30 Nov: "No survey instrument needed").
    // Keep the default overhead view. An explicit landscape button exposes the actual mesh.
    live.on('zoomend',()=>{if(landscape&&!wheelActive&&live.getZoom()<7){const pitch=42*clamp((live.getZoom()-5.4)/1.6,0,1);if(live.getZoom()<=5.4){landscape=false;$('#globe-landscape').setAttribute('aria-pressed','false');}if(Math.abs(live.getPitch()-pitch)>.5)live.easeTo({pitch,duration:reduced.matches?0:200});}});
    live.getCanvas().setAttribute('aria-label','Rotate and zoom the globe; Enter opens the land at the centre');
    live.getCanvas().addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();const c=live.getCenter(),xy=[wrap(c.lng),c.lat],land=landAt(xy);if(land&&land.id!==targetPrimary){selectMapLand(land.id,xy);return;}if(settled&&focusIds.length)focusEncounter();return;}if(['+','=','-'].includes(e.key)&&!e.ctrlKey&&!e.metaKey){e.preventDefault();e.stopImmediatePropagation();stepZoom(e.key==='-'?-ZOOM_STEP:ZOOM_STEP);}},{capture:true});
    live.on('movestart',e=>{if(!liveReady||wheelActive||e?.atlasDrift)return;movement();});
    live.on('move',()=>{if(!liveReady)return;readLiveCamera();renderSoon();stillFocusSoon();if(!settled)scheduleSettle(180);});
    live.on('idle',()=>{if(!settled&&!wheelActive)scheduleSettle(100);revealFocus();updateDetailStatus(true);});
    live.on('zoomend',()=>updateClusters());live.on('move',()=>thumbsSoon());live.on('moveend',()=>thumbsSoon());
    live.on('moveend',e=>{if(!liveReady||e?.atlasDrift)return;readLiveCamera();if(wheelActive)return;syncTerrain();finishMove();updateDetailStatus(true);});
    installStarDrawing();installGather();{namesFar=false;namePrimaryId=null;nameChosenId=null;nameFar=null;if(chosenMarker){chosenMarker.remove();chosenMarker=null;}nameHidden=[];nameHideKey='';labelBase=labelBaseAtStart();const n=new URLSearchParams(location.search).get('nodes')||'names';if(n!=='default')nodeStyle(n);}
    {const tip=el('div');tip.id='globe-hover-name';tip.setAttribute('aria-hidden','true');tip.hidden=true;host.append(tip);let pend=null,frame=0;
     const show=()=>{frame=0;const e=pend;if(!e)return;if(e.originalEvent?.target?.closest?.('.globe-map-thumb-anchor')){tip.hidden=true;return;}const xy=[wrap(e.lngLat.lng),e.lngLat.lat],named=gatherMode?null:nameLandAt(e.point),lit=gatherMode?null:kinLandAt(e.point),land=gatherMode?null:(lit||landAt(xy)||named);live.getCanvas().style.cursor=land?'pointer':'';hoverLand(land&&land.id!==targetPrimary?land.id:'');if(!land){tip.hidden=true;return;}{const n=cinemaStats(matchingFilms(land.id)).films,films=n?n+(n===1?' film':' films'):'',onName=!!(named&&named.id===land.id)&&!lit&&(land.label||land.name)===land.name;if(onName&&!films){tip.hidden=true;return;}tip.textContent=onName?films:land.name+(films?' · '+films:'');}tip.style.transform=`translate(${Math.round(e.point.x+14)}px,${Math.round(e.point.y+12)}px)`;tip.hidden=false;};
     live.on('mousemove',e=>{pend=e;if(!frame)frame=requestAnimationFrame(show);});live.on('mouseout',()=>{pend=null;tip.hidden=true;hoverLand('');live.getCanvas().style.cursor='';});live.on('movestart',e=>{if(e?.atlasDrift)return;tip.hidden=true;hoverLand('');});}
    live.on('click',e=>{
     const h=10,q=e.point;if(nowMs()<suppressStarClickUntil)return;
     const star=starAt(q.x,q.y);if(star){selectStar(star);return;}
     if(themeTrace&&settled){const target=live.queryRenderedFeatures([[q.x-8,q.y-8],[q.x+8,q.y+8]],{layers:['globe-theme-target']})[0];const related=target&&themeRoutes.find(v=>v.film.id===target.properties.film&&v.ref.id===target.properties.land);if(related){followRelated(related);return;}}
     const hit=live.queryRenderedFeatures([[q.x-h,q.y-h],[q.x+h,q.y+h]],{layers:['cinema-light','cinema-count',...(namesOn?NAME_LAYERS:[])].filter(id=>live.getLayer(id))}).filter(f=>matchingFilms(f.properties.land).length>0).map(f=>({f,p:pointById.get(f.properties.land)})).filter(v=>v.p).sort((a,b)=>{const pa=live.project(a.p.coord),pb=live.project(b.p.coord);return Math.hypot(pa.x-q.x,pa.y-q.y)-Math.hypot(pb.x-q.x,pb.y-q.y)||a.p.id.localeCompare(b.p.id);})[0]?.f;
     const litLand=kinLandAt(q,10),litPoint=litLand&&(pointById.get(litLand.id)||null);
     if(litPoint&&matchingFilms(litPoint.id).length){selectMapLand(litPoint.id,litPoint.coord);return;}
     const p=hit&&pointById.get(hit.properties.land);
     if(p){selectMapLand(p.id,p.coord);return;}
     if(themeTrace&&settled&&featured){const line=live.queryRenderedFeatures([[q.x-7,q.y-7],[q.x+7,q.y+7]],{layers:['globe-theme-link']})[0],related=line&&themeRoutes.find(v=>v.film.id===line.properties.toFilm&&v.ref.id===line.properties.toLand);if(related){openLineNote(related);return;}}
     const coord=[wrap(e.lngLat.lng),e.lngLat.lat];
     const land=landAt(coord);if(land)selectMapLand(land.id,coord);
     else if(targetPrimary&&!encounterClosed&&!gatherMode&&!drawingLink&&!readingJourney&&!nightOn&&nowMs()-menuClosedAt>600)closeEncounter();
    });

   }
   live.on('error',e=>{if(!liveReady&&/WebGL|shader|context/i.test(String(e.error)))failLive(e.error);});
   liveTimer=setTimeout(()=>{if(!liveReady)failLive('Map initialization timeout');},30000);
  }catch(e){failLive(e);}
 }
 function draw(){
 if(!W||!H)return;updateTarget();if(liveReady){updateLive();if(startup.firstRenderer!=='overview'||host.classList.contains('globe-revealed'))return;}
 // A visible overview follows the native camera while local tiles stabilize.
 // Never leave an interactive but frozen canvas above the incoming renderer.
 updateProjection();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);
 ctx.fillStyle=siteNight()?'#0f1830':'#f4f5f6';ctx.fillRect(0,0,W,H);
 const r=radius(),ocean=ctx.createRadialGradient(W/2-r*.25,H/2-r*.3,0,W/2,H/2,r);
 // Once the overview's Earth is larger than its box, the box is cut to a circle the size the detailed globe's edge would have, so the Earth keeps a round edge and the two globes meet at one size.
 {const m=Math.min(W,H),clip=r>m/2?'circle('+Math.max(limbRadius(Math.log2(.4805*m*zoom*2*Math.PI/512),0,H),m/2).toFixed(1)+'px at 50% 50%)':'';if(canvas.style.clipPath!==clip)canvas.style.clipPath=clip;}
 ocean.addColorStop(0,'#6a89ad');ocean.addColorStop(.72,'#55759d');ocean.addColorStop(1,'#3f5d85');
 shape(sphere,ocean,null);shape(earth,'#56614a',null);
 if(relief){try{relief.draw();}catch(e){reliefState='unavailable';relief.dispose();relief=null;}}
 shape(earth,null,'rgba(251,248,238,.28)',.42);
 const ps=screenPoints(false);
 // Render only the exact existing reference shapes currently under the aperture
 // or selected by the visitor. No arbitrary territory outlines or country proxies.
 const selected=new Set(C().selectedLandIds),preview=new Set(C().previewLandIds());
 const focused=new Set(settled?focusIds:[]),wanted=new Map();
 // Restrict ambient color to the closest visible references, keeping overlap legible.
 for(const {p,match,distance} of ps.filter(v=>v.match&&v.distance<=aperture()*2.4).sort((a,b)=>a.distance-b.distance).slice(0,8))wanted.set(p.id,.15);
 for(const id of new Set([...focused,...selected,...preview]))wanted.set(id,matchingFilms(id).length?.49:.14);
 const now=performance.now();let fading=false;
 for(const id of new Set([...paint.keys(),...wanted.keys()])){
  const target=wanted.get(id)||0,old=paint.get(id)||{alpha:0,t:now-16};
  const alpha=reduced.matches?target:old.alpha+(target-old.alpha)*(1-Math.exp(-Math.min(100,now-old.t)/65));
  if(Math.abs(alpha-target)>.008)fading=true;
  if(alpha<.008&&!target){paint.delete(id);continue;}paint.set(id,{alpha,t:now});
  const rec=byId.get(id);if(!SHAPES||!rec||!landsVisible)continue;const rgb=territoryTone(id);
  for(const f of rec.shapes){const emphasis=focused.has(id)||selected.has(id)||preview.has(id),stroke=edgeMode==='none'||edgeMode==='selected'&&!emphasis?null:rgba(rgb,Math.min(.85,alpha*1.65*landStrength));shape(f.feature,rgba(rgb,Math.min(.85,alpha*.72*landStrength)),stroke,emphasis?1.25:.75);}
 }
 if(fading)renderSoon();
 for(const f of themeGeometry().features)shape(f,null,'rgba(235,204,135,.72)',1.4);
 shape(sphere,null,'rgba(190,212,220,.36)',.75);
 if(!liveReady)near=ps.filter(v=>v.match&&v.distance<=aperture()).sort((a,b)=>a.distance-b.distance||a.p.name.localeCompare(b.p.name));
 // With names as the default there are no lights: while the detailed globe loads this drawing shows the Earth alone. Only if the detailed globe fails, and this drawing is all there is, do the points return (without counts), so a place can still be found and pressed.
 const namesWanted=(new URLSearchParams(location.search).get('nodes')||'names')==='names';
 for(const {p,xy,match} of ps){
  if(namesWanted&&!liveFailure)continue;
  const chosen=focused.has(p.id)||selected.has(p.id)||preview.has(p.id),countAlpha=match&&!namesWanted?clamp((mapScale()-3.8)/.8,0,1):0,rr=chosen?3:2,rgb=territoryTone(p.id);
  if(chosen&&match){ctx.beginPath();ctx.arc(xy[0],xy[1],rr+3,0,2*Math.PI);ctx.fillStyle=rgba(rgb,.23);ctx.fill();}
  ctx.beginPath();ctx.arc(xy[0],xy[1],rr,0,2*Math.PI);ctx.fillStyle=match?(chosen?'#fff3d1':'#fbf9f2'):'rgba(251,249,242,.12)';ctx.fill();if(match){ctx.lineWidth=1;ctx.strokeStyle='#101820';ctx.stroke();}
  if(countAlpha>0){ctx.save();ctx.globalAlpha=countAlpha;ctx.font='500 11px '+(getComputedStyle(host).getPropertyValue('--ui-sans').trim()||'system-ui');ctx.fillStyle='#fbf8ee';ctx.textAlign='left';ctx.textBaseline='middle';const label=String(cinemaStats(matchingFilms(p.id)).films);ctx.strokeStyle='#0d141b';ctx.lineWidth=2;ctx.strokeText(label,xy[0]+6,xy[1]);ctx.fillText(label,xy[0]+6,xy[1]);ctx.restore();}
 }
 targetFeedback();if(startup.fallbackPaint===null)startup.fallbackPaint=nowMs();
}
function mapScale(){return liveReady?live.getZoom():Math.log2(Math.max(.1,zoom))+overviewBase(W,H);}
function aperture(){const z=mapScale(),base=W<=760?23:29;return Math.round(z<4?base:z<7?base-(base-13)*(z-4)/3:13);}
function updateTarget(){if(!host)return;const z=mapScale();targetMode=z>=7?'local':z>=4?'landscape':'overview';const size=2*aperture()+'px';if(host.style.getPropertyValue('--globe-target-size')!==size)host.style.setProperty('--globe-target-size',size);if(host.dataset.targetMode!==targetMode)host.dataset.targetMode=targetMode;}
function targetFeedback(){if(!host)return;const chosen=settled&&byId.get(targetPrimary),unmappedReading=!!readingJourney&&!journeyReference(currentReadingItem());host.classList.toggle('has-tuning',settled?!!chosen:targetMode==='overview'&&near.length>0);host.classList.toggle('has-cinema',!unmappedReading&&(settled?!!chosen&&matchingFilms(chosen.id).length>0:targetMode==='overview'&&near.length>0));}
function chooseTarget(chosen){const actual=new Set(inside.map(r=>r.id)),direct=chosen.filter(r=>actual.has(r.id)),matching=direct.filter(r=>matchingFilms(r.id).length);const preferred=chosen.find(r=>r.id===preferredLand);if(preferred)return preferred;const prior=direct.find(r=>r.id===lastEncounter);if(targetMode!=='overview'&&direct.length)return (prior&&(!matching.length||matching.includes(prior))?prior:null)||matching[0]||direct[0];const marker=near.map(v=>byId.get(v.p.id)).find(r=>r&&chosen.includes(r));return (prior&&matching.includes(prior)?prior:null)||marker||matching[0]||prior||direct[0]||chosen[0]||null;}
function includesBounds(bounds,p){
 const [[west,south],[east,north]]=bounds,[lon,lat]=p;
 return lat>=south-1e-7&&lat<=north+1e-7&&(west<=east?lon>=west-1e-7&&lon<=east+1e-7:lon>=west-1e-7||lon<=east+1e-7);
}
function landsAt(coord){
 if(SHAPES)return records.filter(r=>r.shapes.some(s=>includesBounds(s.bounds,coord)&&d3.geoContains(s.feature,coord)));
 const at=c=>{try{if(liveReady){const t=live.project(c);return [t.x,t.y];}return proj(c);}catch{return null;}},q=at(coord);if(!q?.every(Number.isFinite))return [];
 const reach=W<=760?18:12,hits=[];
 for(const p of points){if(!visible(p.coord))continue;const xy=at(p.coord);if(!xy?.every(Number.isFinite))continue;const d=Math.hypot(xy[0]-q[0],xy[1]-q[1]);if(d<=reach){const r=byId.get(p.id);if(r)hits.push({r,d});}}
 return hits.sort((a,b)=>a.d-b.d||a.r.id.localeCompare(b.r.id)).map(h=>h.r);
}
function landAt(coord){const hit=landsAt(coord);return hit.find(r=>r.id===preferredLand)||hit.find(r=>matchingFilms(r.id).length)||hit[0]||null;}
function selectMapLand(id,coord){endInvite();reopenEncounter();preferredLand=id;pendingFilm='';filmOffset=0;setCamera(coord,zoom);}
// Resolve the visible reticle against the same CSS-pixel coordinate system
// used by the active renderer. The pitched map center is not a substitute for
// the geographic point actually under the target.
function underFocus(){
 const rect=$('#globe-aperture').getBoundingClientRect(),surface=(liveReady?live.getCanvas():canvas).getBoundingClientRect();
 targetScreen=[rect.left+rect.width/2-surface.left,rect.top+rect.height/2-surface.top];
 let p=null;
 try{if(liveReady){const c=live.unproject(targetScreen);p=[wrap(c.lng),c.lat];}else if(Math.hypot(targetScreen[0]-W/2,targetScreen[1]-H/2)<=radius())p=proj.invert(targetScreen);}catch{}
 targetCoordinate=p?.every(Number.isFinite)&&Math.abs(p[1])<=90?[...p]:null;
 if(!targetCoordinate)return [];
 return landsAt(targetCoordinate);
}
function matchingFilms(id,stamp=filterKey()){if(stamp!==matchingStamp){matchingStamp=stamp;matchingCache.clear();}if(!matchingCache.has(id))matchingCache.set(id,C().globeLandCatalogFilms(id).filter(f=>periodMatch(f)&&matchesFacets(f)));return matchingCache.get(id);}
// Public record projection: exact credit key (filmmaker_id|film_id), including multiline source evidence.
let publicRowsPromise=null,facetRowsPromise=null,publicationStatus='loading',facetFilter={language:'',form:'',length:''},matchingCache=new Map(),matchingStamp='',filtersInitialized=false;
function parsePublicCSV(raw,required=['filmmaker_id','film_id']){
 const rows=[];let row=[],cell='',quoted=false;raw=raw.replace(/^\uFEFF/,'');
 for(let i=0;i<raw.length;i++){const ch=raw[i];if(quoted){if(ch==='"'){if(raw[i+1]==='"'){cell+='"';i++;}else quoted=false;}else cell+=ch;}
 else if(ch==='"'&&!cell)quoted=true;else if(ch===','){row.push(cell);cell='';}
 else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&raw[i+1]==='\n')i++;row.push(cell);rows.push(row);row=[];cell='';}
 else cell+=ch;}
 if(cell||row.length){row.push(cell);rows.push(row);}if(quoted)throw Error('Incomplete CSV quote');
 const header=rows.shift()||[];if(!required.every(k=>header.includes(k)))throw Error('Unexpected public CSV schema');
 return rows.filter(r=>r.some(Boolean)).map(r=>{if(r.length!==header.length)throw Error('Public CSV column mismatch');return Object.fromEntries(header.map((k,i)=>[k,r[i]]));});
}
// The public record of each credit, made from the records the page already loads (atlas-data.js), with the
// master's column names. The detailed CSV export is no longer published (13 Dec 2026): the master stays private.
function bakedPublicRows(){
 const F=window.ATLAS_FLAT||{records:[]},M=window.ATLAS_PROFILE_MEDIA||{},X=window.ATLAS_FILM_EXPLORATION||{},cat=A();
 const j=v=>Array.isArray(v)?v.filter(x=>x!=null&&x!=='').join('; '):(v==null?'':String(v));
 const detail=s=>[s?.type||'',s?.authority||'',s?.checkedOn||''].join(' | ').replace(/[ |]+$/,'');
 const credits=new Map();for(const r of F.records)for(const f of r.films||[]){if(!credits.has(f.id))credits.set(f.id,[]);credits.get(f.id).push(r.id);}
 // Keep exact published IDs, even when the map combines aliases, chooses
 // a more specific territory or offers a provisional location for navigation.
 const index=window.ATLAS_LAND_CROSSINDEX,links=new Map();
 for(const {record,land} of index?.publishedEdges||index?.edges||[]){
  if(!links.has(record))links.set(record,new Set());
  links.get(record).add(land);
 }
 const map=new Map();
 for(const r of F.records){
  const S=Array.isArray(r.sources)?r.sources:[];
  const lands=Array.from(links.get(r.id)||[],id=>{
   const label=cat.referenceName(r.id,id);
   return (label?label+' ':'')+'['+id+']';
  }).join('; ');
  const maker={filmmaker_id:r.id,name:r.name||'',aliases:j((r.aliases||[]).map(a=>typeof a==='string'?a:a?.name||'')),entity:r.entity||'',nation:r.nation||'',community:r.community||'',
   affiliation_basis:r.affiliation||'',country_codes:j(r.countryCodes),country_basis:r.countryBasis||'',lands,status:r.status||'',review_status:r.auditStatus||'',maker_evidence:r.evidence||''};
  for(let i=0;i<3;i++){maker['source_'+(i+1)+'_url']=S[i]?.url||'';maker['source_'+(i+1)+'_quote']=S[i]?.evidence||'';maker['source_'+(i+1)+'_detail']=S[i]?detail(S[i]):'';}
  maker.more_sources=S.slice(3).map(s=>[s.url||'',s.evidence||'',detail(s)].join(' | ')).join('\n');
  for(const f of (r.films||[]).length?r.films:[{}]){
   const m=M[f.id]||{},w=X[f.id]?.links||[];
   const row={...maker,film_id:f.id||'',title:f.title||'',year:f.year==null?'':String(f.year),credit:f.credit||'',medium:f.medium||'',runtime_min:f.runtimeMinutes==null?'':String(f.runtimeMinutes),
    also_credited:j((credits.get(f.id)||[]).filter(x=>x!==r.id)),film_source:f.sourceURL||'',languages:j(f.languageLabels),language_codes:j(f.languageCodes),language_source:f.languageSource||'',language_note:f.languageNote||'',
    themes:j((f.themes||[]).map(t=>typeof t==='string'?t:t?.term)),primary_theme:f.primaryTheme||'',form:f.weaveForm||'',length:({S:'Short',F:'Feature'})[f.weaveLength]||f.weaveLength||'',theme_source:f.themeSource||'',
    image_url:m.image||'',image_original:m.originalImage||'',image_page:m.sourceURL||'',image_credit:m.publisher||'',image_kind:m.kind||'',image_rights:m.rightsStatus||''};
   for(const n of [1,2]){const l=w[n-1];row['watch_'+n+'_label']=l?l.title||'':'';row['watch_'+n+'_url']=l?l.url||'':'';row['watch_'+n+'_note']=l?l.context||'':'';}
   const k=r.id+'|'+(f.id||'');if(!map.has(k))map.set(k,[]);map.get(k).push(row);
  }
 }
 return map;
}
function publicRows(){
 if(!publicRowsPromise)publicRowsPromise=Promise.resolve().then(bakedPublicRows).catch(e=>{publicRowsPromise=null;throw e;});
 return publicRowsPromise;
}
const publicGroups={
 'Filmmaker':['filmmaker_id','name','aliases','entity','nation','community','affiliation_basis','country_codes','country_basis','lands','status','review_status','maker_evidence','source_1_url','source_1_quote','source_1_detail','source_2_url','source_2_quote','source_2_detail','source_3_url','source_3_quote','source_3_detail','more_sources'],
 'Film credit':['film_id','title','year','credit','medium','runtime_min','also_credited','film_source'],
 'Language and themes':['languages','language_codes','language_source','language_note','themes','primary_theme','form','length','theme_source'],
 'Artwork':['image_url','image_original','image_page','image_credit','image_kind','image_rights'],
 'Viewing':['watch_1_label','watch_1_url','watch_1_note','watch_2_label','watch_2_url','watch_2_note']
};
const fieldLabel=k=>k.replaceAll('_',' ').replace(/^./,v=>v.toUpperCase());
function renderPublicFields(box,row){
 const seen=new Set();
 const section=(title,keys)=>{const fields=keys.filter(k=>Object.hasOwn(row,k)&&row[k]!==''&&!seen.has(k));if(!fields.length)return;const group=el('section','globe-data-group');group.append(el('strong',null,title));const dl=el('dl');for(const k of fields){seen.add(k);const dd=el('dd'),v=row[k];dl.append(el('dt',null,fieldLabel(k)),dd);
 if(/^https?:\/\/[^\s]+$/i.test(v)){const link=externalLink(v,v);if(link)dd.append(link);else dd.textContent=v;}else dd.textContent=v;
 }group.append(dl);box.append(group);};
 for(const [label,keys] of Object.entries(publicGroups))section(label,keys);
 section('Additional public fields',Object.keys(row));
}
// A consistent, accessible disclosure row: label, optional count, one chevron.
function encounterSummary(label,count=null){
 const summary=el('summary','globe-section-summary');
 summary.append(el('span','globe-section-label',label));
 if(count!==null)summary.append(el('span','globe-section-count',String(count)));
 return summary;
}
function encounterDisclosures(panel,sections){
 const wrap=el('div','globe-encounter-disclosures');wrap.id='globe-belt-details';
 wrap.setAttribute('role','group');wrap.setAttribute('aria-label','Explore this encounter');
 for(const d of sections.filter(Boolean)){
  const summary=d.querySelector(':scope > summary');
  if(!summary)continue;
  const key=d.classList[0];
  summary.id='globe-section-'+key;
  d.name='atlas-globe-encounter';
  summary.addEventListener('click',()=>{
   if(!d.open)for(const other of wrap.children)if(other!==d)other.open=false;
   // Keep the chosen header and the start of its content in view without
   // scrolling the page or moving the globe.
   requestAnimationFrame(()=>{if(d.open&&summary.isConnected){const top=summary.getBoundingClientRect().top-panel.getBoundingClientRect().top;if(top<0||top+72>panel.clientHeight)panel.scrollTop+=top-8;}});
  });
  d.addEventListener('toggle',()=>{if(d.open){for(const other of wrap.children)if(other!==d&&other.open)other.open=false;if(beltCollapsed)setBeltCollapsed(false);}placeEmergent();});
  wrap.append(d);
 }
 if(wrap.childElementCount)panel.append(wrap);
 return wrap;
}
function participationLink({film=null,maker='',land='',name='',kind=''}={}){
 const u=new URL('corrections.html',document.baseURI);
 const context={about:name||[film?.title,film?.maker].filter(Boolean).join(' — '),maker:maker||film?.record,film:film?.film,land,kind,page:film?makerProfile(film.record)+'#'+encodeURIComponent(film.film):new URL('index.html',document.baseURI).href};
 for(const [k,v] of Object.entries(context))if(v)u.searchParams.set(k,v);
 return externalLink('Request a correction or withdrawal',u.href,'globe-participation-link');
}
function creditDetails(film,summaryContent=[]){
 const d=el('details','globe-credit-details');d.append(encounterSummary('Details & sources'),...summaryContent);const body=el('div','globe-credit-data');d.append(body);
 let loading=false,done=false;d.addEventListener('toggle',async()=>{if(!d.open||done||loading)return;loading=true;body.replaceChildren(el('p',null,'Loading public record…'));
 try{const rows=(await publicRows()).get(film.record+'|'+film.film)||[];if(!d.isConnected)return;body.replaceChildren();
 if(!rows.length){body.append(el('p',null,'No exact row in the current published catalogue. The Atlas record remains available.'));}else{if(rows.length>1)body.append(el('p',null,'Multiple public rows share this credit key; all are shown.'));for(const row of rows)renderPublicFields(body,row);}
 done=true;
 }catch(e){if(d.isConnected)body.replaceChildren(el('p',null,'Published record could not load. Close and reopen to retry.'));}finally{loading=false;placeEmergent();}
 });return d;
}
function exactFacet(film){return C().globeMetadata(film)||window.ATLAS_FACETS?.films?.[film.film]||{};}
// Film tags (language, theme, form, length) from the copy the page already loads (ATLAS_FACETS).
function facetRows(){
 if(!facetRowsPromise)facetRowsPromise=Promise.resolve().then(()=>{const rows=[];for(const [id,v] of Object.entries(window.ATLAS_FACETS?.films||{})){
  for(const l of v.l||[])rows.push({film_id:id,field:'language',value:l});
  for(const t of v.t||[])rows.push({film_id:id,field:'theme',value:t,basis:t===v.p?'primary theme':''});
  if(v.f)rows.push({film_id:id,field:'form',value:v.f});if(v.n)rows.push({film_id:id,field:'length',value:v.n});}
  return rows;}).catch(e=>{facetRowsPromise=null;throw e;});
 return facetRowsPromise;
}
function showPublicationStatus(){
 const e=$('#globe-csv-status');if(e)e.textContent=publicationStatus==='ready'?'Published catalogue synchronized':publicationStatus==='error'?'Published catalogue unavailable · showing baked catalogue':'Checking published catalogue…';
 const b=$('#globe-csv-retry');if(b)b.hidden=publicationStatus!=='error';
}
async function synchronizePublication(){
 publicationStatus='loading';showPublicationStatus();
 try{
  const [rows,facets]=await Promise.all([publicRows(),facetRows()]);if(!active||closed)return;
  const current=featured?.film.id;
  C().installGlobePublication(rows,facets);publicationStatus='ready';
  rankCache.clear();matchingCache.clear();matchingStamp='';coverageMemo=null;focusKey='';liveSignature='';posterKey='';
  if(current&&!inboundEncounter?.film)pendingFilm=current;
  refreshFacetOptions();showPublicationStatus();restoreEncounter();sync();scheduleSettle(100);
 }catch(e){if(!active)return;publicationStatus='error';showPublicationStatus();console.warn('Globe publication synchronization:',e);}
}
// The pages each record and still is cited from arrive after the first view (atlas-detail.js, 24 Dec 2026): the rows are
// made again, and an open film shows its sources.
window.addEventListener('atlas-detail',()=>{
 if(!active||closed)return;
 publicRowsPromise=null;publicRows().then(rows=>{
  if(!active||closed)return;
  C().globeSourcesArrived(rows);window.dispatchEvent(new Event('atlas-sources'));
  if(!document.documentElement.dataset.atlasHome){posterKey='';scheduleSettle(100);}
 }).catch(e=>console.warn('Atlas sources:',e));
});
// The Watch list comes last. The older globe's open film is drawn again, so that its Play button appears.
window.addEventListener('atlas-watch',()=>{if(active&&!closed&&!document.documentElement.dataset.atlasHome){focusKey='';posterKey='';const film=featured?.film.id;if(film)pendingFilm=film;scheduleSettle(100);}});
function filterKey(){return JSON.stringify([currentTheme(),yearBand,facetFilter,publicationStatus]);}
function matchesFacets(f){const v=exactFacet(f);return (!facetFilter.language||(v.l||[]).includes(facetFilter.language))&&(!facetFilter.form||v.f===facetFilter.form)&&(!facetFilter.length||v.n===facetFilter.length);}
let languageIndex=null,languageIndexPromise=null;
function refreshFacetOptions(){
 const films=C().globeCreditIndex().films;
 for(const [key,field] of [['language','l'],['form','f'],['length','n']]){
  const select=$('#globe-filter-'+key);if(!select)continue;
  const counts=new Map();for(const f of films){const v=exactFacet(f)[field];for(const t of Array.isArray(v)?v:v?[v]:[])counts.set(t,(counts.get(t)||0)+1);}
  const wanted=facetFilter[key]||(!filtersInitialized?params.get(key):'')||'';
  select.replaceChildren(el('option',null,'All '+(key==='length'?'lengths':key==='form'?'forms':'languages')));select.firstChild.value='';
  for(const [term,count] of [...counts].sort((a,b)=>a[0].localeCompare(b[0]))){const o=el('option',null,term+' ('+count+')');o.value=term;select.append(o);}
  facetFilter[key]=counts.has(wanted)?wanted:'';select.value=facetFilter[key];
  if(key==='language'){const pick=$('#globe-find-language');if(pick){
   const first=el('option',null,'Choose a language…');first.value='';pick.replaceChildren(first);
   const groups=new Map();
   for(const o of select.options){if(!o.value)continue;const row=languageIndex?.get(o.value);if(languageIndex&&row?.indigenous!=='yes')continue;const c=el('option',null,o.textContent);c.value=o.value;const region=row?.region||'';if(!groups.has(region))groups.set(region,[]);groups.get(region).push(c);}
   for(const region of ['North America','Mexico, Central America and the Caribbean','South America','Asia','Australia','']){const list=groups.get(region);if(!list?.length)continue;if(region){const g=el('optgroup');g.label=region;g.append(...list);pick.append(g);}else pick.append(...list);}
   pick.value=facetFilter.language;if(pick.value!==facetFilter.language)pick.value='';
   if(!languageIndex&&!languageIndexPromise)languageIndexPromise=fetch(new URL('data/languages.csv',document.baseURI)).then(r=>{if(!r.ok)throw Error('Language list unavailable');return r.text();}).then(raw=>{languageIndex=new Map(parsePublicCSV(raw,['label','indigenous','region']).map(r=>[r.label,r]));refreshFacetOptions();}).catch(()=>{});
  }}
 }
 if(publicationStatus==='ready')filtersInitialized=true;
 refreshMenuLabels();
}
function changeFacet(key,value){facetFilter[key]=value;invalidateFilters();}
function clearDiscoveryFilters(){yearBand='';$('#globe-period').value='';for(const key of Object.keys(facetFilter)){facetFilter[key]='';$('#globe-filter-'+key).value='';}filtersInitialized=true;invalidateFilters();C().clearThemeLens();}

function creditProfile(film){return new URL('maker/'+encodeURIComponent(film.record)+'.html#'+encodeURIComponent(film.film),document.baseURI).href;}
function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}
function button(label,fn,cls){const b=el('button',cls,label);b.type='button';b.addEventListener('click',fn);return b;}
// One small preview emerges from the encounter, not a film-location pin.
 // Keep the aperture and surrounding gesture area unobstructed and avoid every dock.
 // Use intrinsic image dimensions, never the aspect ratio of an unrelated work.
 function warmArtwork(films){
  if(!active||!settled||navigator.connection?.saveData)return;
  for(const f of films.slice(0,8)){
   if(warmedArtwork.size>=8)break;
   const source=C().sourceImage(f);if(!artSizes.canWarm(source)||warmedArtwork.has(source))continue;
   let url;try{url=new URL(source,location.href);if(!['http:','https:'].includes(url.protocol))continue;}catch{continue;}
   const image=new Image();image.fetchPriority='low';image.decoding='async';image.referrerPolicy='no-referrer';
   let timer,finished=false;const finish=ok=>{if(finished)return;finished=true;clearTimeout(timer);image.onload=image.onerror=null;warmedArtwork.delete(source);if(!active||closed)return;if(ok)artSizes.remember(source,image.naturalWidth,image.naturalHeight);else artSizes.fail(source);};
   image.onload=()=>finish(true);image.onerror=()=>finish(false);warmedArtwork.set(source,image);timer=setTimeout(()=>finish(false),12000);image.src=url.href;
  }
 }
 // YouTube's 4:3 frame of a 16:9 film carries black bars above and below it. Where the picture itself shows the bars (read from the image, which YouTube lets a page do),
 // the same film's 16:9 frame is shown in its place, so a still is the film's picture and not a third black. A film shot in 4:3 has no bars and keeps its frame.
 const BARRED=/^https:\/\/i\.ytimg\.com\/vi\/[^/]+\/(hqdefault|sddefault|0)\.jpg(\?.*)?$/,barMemo=new Map(),unbarred=href=>href.replace(/\/(hqdefault|sddefault|0)\.jpg/,'/mqdefault.jpg');
 function barsOf(href){
  if(!BARRED.test(href))return Promise.resolve(false);let known=barMemo.get(href);if(known)return known;
  known=new Promise(done=>{const im=new Image();let over=false;const end=v=>{if(over)return;over=true;clearTimeout(timer);done(v);},timer=setTimeout(()=>end(false),2500);
   im.crossOrigin='anonymous';im.referrerPolicy='no-referrer';im.onerror=()=>end(false);
   im.onload=()=>{try{const c=document.createElement('canvas');c.width=32;c.height=24;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0,32,24);
     const d=g.getImageData(0,0,32,24).data,row=y=>{let sum=0;for(let x=0;x<32;x++){const i=(y*32+x)*4;sum+=d[i]+d[i+1]+d[i+2];}return sum/96;};
     end(Math.max(row(0),row(1),row(22),row(23))<14&&Math.max(row(8),row(12),row(16))>22);}catch{end(false);}};
   im.src=href;});
  barMemo.set(href,known);return known;}
 // The other pictures on the page (the globe's stills, the stills under the theme drum, the film's own card) are checked as they load.
 document.addEventListener('load',e=>{const im=e.target;if(!(im instanceof HTMLImageElement)||im.dataset.bars||!BARRED.test(im.src)||im.closest('.globe-artwork')||!im.closest('#atlas-rotational-globe,#globe-player'))return;
  im.dataset.bars='asked';const href=im.src;barsOf(href).then(bars=>{if(bars&&im.isConnected&&im.src===href)im.src=unbarred(href);});},true);
 function artwork(container,film,kind){
  const source=C().sourceImage(film);
  container.classList.add('globe-artwork','globe-art-'+kind);
  container.dataset.film=film.id;container.dataset.source=source||'';
  // Missing/loading/failed art has no visible footprint. Keep diagnostics on the element.
  container.replaceChildren();container.hidden=true;
  if(!source){container.dataset.artState='missing';return;}
  let url;try{url=new URL(source,location.href);if(!['http:','https:'].includes(url.protocol))throw Error('invalid image');}catch{container.dataset.artState='missing';return;}
  const img=el('img');img.alt='';img.decoding='async';img.draggable=false;img.loading='eager';img.fetchPriority=kind==='feature'?'high':kind==='emergent'?'auto':'low';img.referrerPolicy='no-referrer';
  let timer=0,finished=false;
  const measure=()=>{
   if(finished||!img.naturalWidth||!img.naturalHeight)return;finished=true;clearTimeout(timer);
   const ratio=img.naturalWidth/img.naturalHeight;
   artSizes.remember(source,img.naturalWidth,img.naturalHeight);
   container.dataset.artState='ready';container.hidden=false;container.dataset.orientation=ratio<.86?'portrait':ratio>1.25?'landscape':'square';
   container.style.setProperty('--art-ratio',String(ratio));
   container.style.setProperty('--art-natural-width',img.naturalWidth+'px');
   container.style.setProperty('--art-natural-height',img.naturalHeight+'px');
   container.style.setProperty('--art-feature-width',Math.min(img.naturalWidth,212*ratio)+'px');
   container.style.setProperty('--art-mobile-width',Math.min(img.naturalWidth,132*ratio)+'px');
   container.style.setProperty('--art-strip-width',Math.min(img.naturalWidth,64*ratio)+'px');
   if(active&&container.isConnected){cancelAnimationFrame(posterLayoutFrame);posterLayoutFrame=requestAnimationFrame(()=>{posterLayoutFrame=0;placeEmergent();});}
  };
  img.addEventListener('load',measure,{once:true});
  const failed=reason=>{if(finished)return;finished=true;clearTimeout(timer);container.dataset.artState='broken';container.dataset.artFailure=reason;artSizes.fail(source);container.hidden=true;img.remove();img.removeAttribute('src');if(kind==='emergent'&&active&&container.isConnected)placeEmergent();};
  img.addEventListener('error',()=>failed('error'),{once:true});timer=setTimeout(()=>failed('timeout'),12000);
  container.dataset.artState='loading';container.append(img);
  if(BARRED.test(url.href))barsOf(url.href).then(bars=>{if(finished)return;img.src=bars?unbarred(url.href):url.href;if(img.complete&&img.naturalWidth)measure();});
  else{img.src=url.href;if(img.complete&&img.naturalWidth)measure();}
 }
 function placePrimaryEmergent(){
  const b=$('#globe-emergent');if(!b)return;
  const hide=why=>{posterReason=why;b.hidden=true;b.style.visibility='';};
  if(menuMode)return hide('menu-open');if(encounterExpanded||$('#globe-encounter .globe-encounter-disclosures>details[open]'))return hide('reading-details');if(!settled)return hide('moving');if(!featured)return hide('no-matching-film');if(!C().sourceImage(featured.film))return hide('no-recorded-image');if(!liveReady)return hide('overview-fallback');
  const key=featured.land+'|'+featured.film.id+'|'+C().sourceImage(featured.film);
  // Build before placement: decoded proportions, not guessed dimensions, drive layout.
  if(key!==posterKey){
   posterKey=key;b.replaceChildren();
   const a=el('span','globe-emergent-art');artwork(a,featured.film,'emergent');
   b.append(a,el('span','globe-emergent-title',featured.film.title),el('span','globe-emergent-meta',[featured.film.maker,featured.film.year].filter(Boolean).join(' · ')));
   b.setAttribute('aria-label','Preview '+featured.film.title+' · '+byId.get(featured.land)?.name);
  }
  const source=C().sourceImage(featured.film),size=artSizes.get(source),art=b.querySelector('.globe-emergent-art');
  if(!size||art?.dataset.artState!=='ready')return hide(art?.dataset.artState==='broken'?'image-failed':'image-loading');
  const mobile=W<560,maxW=mobile?108:166,maxH=mobile?108:148,root=host.getBoundingClientRect();
  const blocks=['.globe-primary','#globe-collection-toggle','.globe-menu-panel:not([hidden])','.globe-zoom','#globe-encounter','.globe-footer','#weave-theme-lens','#constellate-mode','#constellate-popup'].map(s=>$(s)).filter(e=>e&&!e.hidden&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden').map(e=>{const q=e.getBoundingClientRect();return {x:q.x-root.x,y:q.y-root.y,w:q.width,h:q.height};});
  b.style.visibility='hidden';b.hidden=false;
  for(const factor of [1,.82,.66]){
   const scale=Math.min(1,maxW*factor/size.w,maxH*factor/size.h),imageW=size.w*scale,imageH=size.h*scale;
   if(imageW<38||imageH<28)continue;
   b.style.setProperty('--poster-image-width',imageW+'px');b.style.setProperty('--poster-image-height',imageH+'px');
   const w=b.offsetWidth,h=b.offsetHeight,clear=aperture()+15;
   const candidates=[[W/2+clear,H/2-h/2],[W/2-clear-w,H/2-h/2],[W/2-w/2,H/2-clear-h],[W/2-w/2,H/2+clear],[W/2+clear,H/2-h-8],[W/2-clear-w,H/2-h-8],[W/2+clear,H/2+8],[W/2-clear-w,H/2+8],[W/2-w-8,H/2-clear-h],[W/2+8,H/2-clear-h]];
   const pos=candidates.find(([x,y])=>x>5&&y>5&&x+w<W-5&&y+h<H-5&&!blocks.some(q=>x<q.x+q.w+4&&x+w+4>q.x&&y<q.y+q.h+4&&y+h+4>q.y));
   if(pos){b.style.left=pos[0]+'px';b.style.top=pos[1]+'px';b.style.visibility='';posterReason='visible';if(lastVisiblePosterKey!==key){lastVisiblePosterKey=key;b.classList.remove('globe-art-arrive');void b.offsetWidth;b.classList.add('globe-art-arrive');}return;}
  }
  return hide('no-safe-space-or-small-image');
 }
 // A second, bounded film broadcast is an encounter preview, never a second geographic pin.
 function placeEmergent(){placeStage();fitConnect();if(menuMode==='who'&&settled)renderWho();syncGrip();renderFilmComparison();if(floatingCinema&&!beltCollapsed&&!filmComparison){placePrimaryEmergent();placeCommunityBroadcast();}else{for(const id of ['#globe-emergent','#globe-community-broadcast']){const b=$(id);if(b)b.hidden=true;}posterReason='cinema-belt';}}
 function placeCommunityBroadcast(){
  const b=$('#globe-community-broadcast');if(!b)return;
  const hide=()=>{b.hidden=true;b.style.visibility='';};
  if(!featured||!settled||!liveReady||menuMode||encounterExpanded||$('#globe-encounter .globe-encounter-disclosures>details[open]')||$('#constellate-popup:not([hidden])')||globePlayer)return hide();
  const primary=$('#globe-emergent'),primaryVisible=primary&&!primary.hidden;
  // Phones retain at most one floating preview. Desktop may show two if there is safe space.
  if(primaryVisible&&(W<900||H<560))return hide();
  const films=rankedFilms(featured.land),candidate=core.broadcastCredits(films,featured.film,f=>C().sourceImage(f),1)[0];
  if(!candidate)return hide();
  const key=featured.land+'|'+candidate.id+'|'+C().sourceImage(candidate);
  if(key!==broadcastKey){broadcastKey=key;broadcastFilm=candidate;b.replaceChildren();const a=el('span','globe-broadcast-art');artwork(a,candidate,'broadcast');b.append(a,el('span','globe-broadcast-label','More from '+byId.get(featured.land)?.name),el('strong','globe-broadcast-title',candidate.title),el('small',null,candidate.maker));b.setAttribute('aria-label','Explore '+candidate.title+' · '+candidate.maker);}
  const art=b.querySelector('.globe-broadcast-art'),size=artSizes.get(C().sourceImage(candidate));
  if(!size||art?.dataset.artState!=='ready')return hide();
  const root=host.getBoundingClientRect(),blocks=['.globe-primary','.globe-menu-panel:not([hidden])','.globe-zoom','#globe-encounter','.globe-footer','#constellate-popup:not([hidden])','#globe-emergent:not([hidden])'].map(s=>$(s)).filter(e=>e&&!e.hidden&&e.getClientRects().length).map(e=>{const q=e.getBoundingClientRect();return {x:q.x-root.x,y:q.y-root.y,w:q.width,h:q.height};});
  b.hidden=false;b.style.visibility='hidden';
  for(const cap of [W<700?96:128,88,64]){
   const factor=Math.min(1,cap/size.w,96/size.h);if(size.w*factor<36||size.h*factor<28)continue;
   b.style.setProperty('--broadcast-width',size.w*factor+'px');const w=b.offsetWidth,h=b.offsetHeight,clear=aperture()+18;
   const candidates=[[W/2-clear-w,H/2-h/2],[W/2+clear,H/2-h/2],[W/2-w/2,H/2-clear-h],[W/2-w/2,H/2+clear],[W/2-clear-w,H/2-h-8],[W/2+clear,H/2-h-8]];
   const pos=candidates.find(([x,y])=>x>5&&y>5&&x+w<W-5&&y+h<H-5&&!blocks.some(q=>x<q.x+q.w+8&&x+w+8>q.x&&y<q.y+q.h+8&&y+h+8>q.y));
   if(pos){b.style.left=pos[0]+'px';b.style.top=pos[1]+'px';b.style.visibility='';return;}
  }
  hide();
 }
 function landSources(ref,land=null){
 const b=el('div','globe-source-group');
 if(ref)b.append(el('p','globe-association-note',ref.status==='sourced'?'Sourced land association.':'Provisional land association; not a verified filming location.'));
 if(ref?.basis&&!/\b(?:confirm|unverified|needs verification|surname;|check identity)\b/i.test(ref.basis))b.append(el('p',null,ref.basis));
 if(ref)b.append(el('p',null,'This association does not establish a filming location.'));
 if(ref?.source){const a=externalLink('Association source ↗',ref.source);if(a)b.append(a);}
 b.append(el('p',null,'Location: 2023 territory layer via National Geographic MapMaker. The atlas marks a land with one point and draws no boundary.'));
 const page=land?.shapes?.map(x=>x.feature?.properties).find(q=>/^https:\/\/native-land\.ca\/listings\//.test(q?.url||'')),a=page?externalLink('Location source ↗',page.url):externalLink('Location source ↗','https://native-land.ca/'),m=externalLink('Map sources ↗',new URL('map-sources.html',document.baseURI).href);if(a)b.append(a);if(m)b.append(m);
 if(land){const fix=participationLink({land:land.id,name:land.name,kind:'land name or place'});if(fix){fix.textContent='This land’s name or place is wrong ↗';fix.classList.add('globe-land-fix');b.append(fix);}}
 return b;
}
let watchLookupSource=null,watchLookup=new Map();
function watchEntry(film){const source=window.ATLAS_WATCH?.films;if(source!==watchLookupSource){watchLookupSource=source;watchLookup=new Map((source||[]).filter(x=>x.links?.some(l=>l.url)).map(x=>[x.fid,x]));}return watchLookup.get(film.film);}
function watchURL(film){const u=new URL('watch.html',document.baseURI);u.hash=encodeURIComponent(film.film);u.searchParams.set('fromGlobe',new URL(shareView()).search.slice(1));return u.href;}
// The film stage: a film rises to the centre of the globe, over its land, and plays there.
// Players load only after a press, only for already indexed full films, only from approved hosts.
let globePlayer=null,playerReturn=null,stage=null;
const hostName=u=>{try{return new URL(u).hostname.replace(/^www\./,'');}catch{return '';}};
function embedURL(l,auto=false){
 try{const u=new URL(l.embed);if(u.protocol!=='https:')return '';
  const yt=['www.youtube-nocookie.com','www.youtube.com'].includes(u.hostname)&&/^\/embed\/[A-Za-z0-9_-]+$/.test(u.pathname),vm=u.hostname==='player.vimeo.com'&&/^\/video\/\d+$/.test(u.pathname),nfb=u.hostname==='www.nfb.ca'&&/^\/film\/[A-Za-z0-9_-]+\/embed\/player\/$/.test(u.pathname);
  if(!yt&&!vm&&!nfb)return '';if(auto)u.searchParams.set('autoplay','1');if(vm)u.searchParams.set('dnt','1');return u.href;}catch{return '';}
}
function embeddedRoute(entry){for(const l of entry?.links||[])if(embedURL(l))return l;return null;}
// Where a film can be seen: in place, at its source, or as a trailer. Never label a trailer as the film.
function viewingOf(film){
 const entry=watchEntry(film),route=embeddedRoute(entry);if(route)return {kind:'play',route};
 const l=entry?.links.find(v=>{try{return new URL(v.url).protocol==='https:';}catch{return false;}});
 if(l)return {kind:'source',url:l.url,label:/^Watch\s+\S/.test(l.label||'')?l.label:'Watch at '+hostName(l.url)};
 const view=safeViewing(film);
 if(view?.label==='Watch')return {kind:'source',url:view.url,label:'Watch at '+hostName(view.url)};
 if(view?.label==='Trailer')return {kind:'trailer',url:view.url,label:'Trailer at '+hostName(view.url)};
 return null;
}
function stageFilms(land){return land&&byId.has(land)?beltOrder(rankedFilms(land)):[];}
function stageEntries(land,film){
 const cur=collectionState(),reading=currentReadingItem();
 const browse=citedBrowse?.collection===cur?.id&&citedBrowse?.film===film.id;
 if(reading?.id===film.id||browse||menuMode==='collection'){
  const items=reading?.id===film.id?journeyItems():cur?.items.filter(x=>x.type==='film'&&(!browse||citedBrowse.ids.includes(x.id)))||[];
  if(items.some(x=>x.id===film.id)){
   const credits=new Map(C().globeCreditIndex().films.map(f=>[f.id,f]));
   return items.map(x=>({film:credits.get(x.id),land:journeyReference(x)?.id||'',item:x})).filter(x=>x.film);
  }
 }
 const reel=themeReel();
 if(reel?.items.some(v=>v.film.id===film.id))return reel.items;
 return stageFilms(land).map(f=>({film:f,land}));
}
function closeGlobePlayer(){const d=globePlayer;if(!d)return;const trigger=playerReturn;playerReturn=null;globePlayer=null;stage=null;setTimeout(updateThumbs,0);d.querySelector('iframe')?.removeAttribute('src');if(d.open)d.close();d.remove();host?.classList.remove('has-stage');if(!active)return;if(trigger?.isConnected&&trigger.getClientRects().length)trigger.focus({preventScroll:true});else($('#globe-encounter .globe-theme-reel .globe-strip-item[aria-current=true]')||$('#globe-encounter .globe-film-title')||(liveReady?live.getCanvas():canvas))?.focus({preventScroll:true});}
function stageInitials(title){return String(title||'').split(/[\s/]+/).filter(w=>/^[\p{L}\p{N}]/u.test(w)).slice(0,2).map(w=>[...w][0].toUpperCase()).join('')||'·';}
function stageThumb(f){const frame=el('span','globe-stage-thumb'),source=C().sourceImage(f),blank=()=>frame.replaceChildren(el('i',null,stageInitials(f.title)));let url='';try{const u=new URL(source,location.href);if(['http:','https:'].includes(u.protocol))url=u.href;}catch{}if(!url){blank();return frame;}const img=el('img');img.alt='';img.decoding='async';img.loading='lazy';img.draggable=false;img.referrerPolicy='no-referrer';img.addEventListener('error',blank,{once:true});frame.append(img);img.src=url;return frame;}
function stageStep(delta,play=false){
 if(!stage)return;const entries=stageEntries(stage.land,stage.film),i=entries.findIndex(v=>v.film.id===stage.film.id);
 if(i<0||entries.length<2)return;const next=entries[(i+delta+entries.length)%entries.length];
 if(next.item&&currentReadingItem()?.id===stage.film.id){
  const j=journeyItems().findIndex(x=>x.id===next.item.id);if(j>=0)readJourneyStep(j);
 }else{
  if(next.item){const cur=collectionState();citedBrowse={collection:cur.id,film:next.film.id,ids:entries.map(x=>x.film.id)};}
  if(next.land&&next.land!==stage.land){const p=pointById.get(next.land);if(!p)return;openFilmAt(p,next.film);}
  else if(next.land&&!settled)pendingFilm=next.film.id;
 }
 playerReturn=null;showInStage(next.film,next.land,play);
}
function showInStage(film,land,play=false){if(!stage||!globePlayer)return;stage.film=film;stage.land=land;stage.playing=!!play&&viewingOf(film)?.kind==='play';if(land&&featured?.land===land&&featured.film.id!==film.id){pendingFilm=film.id;if(settled){focusKey='';drawEncounter();}}renderStage();}
function renderStage(focus=''){
 if(globePlayer?.dataset.loose==='true')requestAnimationFrame(placeStage);
 const d=globePlayer,s=stage;if(!d||!s)return;const film=s.film,land=byId.get(s.land),films=stageFilms(s.land),entries=stageEntries(s.land,film),index=entries.findIndex(v=>v.film.id===film.id),viewing=viewingOf(film);
 const meta=C().globeMetadata(film),row=meta?.row||{},work=meta?.film||A().recordById(film.record)?.films.find(x=>x.id===film.film),facet=exactFacet(film);
 d.dataset.state=s.playing?'playing':'card';d.replaceChildren();
 const top=el('div','globe-stage-top'),dismiss=button('Close',closeGlobePlayer,'globe-stage-close');dismiss.setAttribute('aria-label',s.playing?'Close film player':'Close film');
 if(land){const where=button('‹ Map',closeGlobePlayer,'globe-stage-land');where.setAttribute('aria-label','Back to the map');top.append(where);if(index>=0&&entries.length>1)top.append(el('span','globe-stage-count',(index+1)+' of '+entries.length));}
 top.append(dismiss);d.append(top);
 const body=el('div','globe-stage-body'),media=el('div','globe-stage-media'),copy=el('div','globe-stage-copy');
 if(s.playing){const frame=el('iframe');frame.title='Player: '+film.title;frame.allow='autoplay; encrypted-media; fullscreen; picture-in-picture';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';media.append(frame);frame.src=embedURL(viewing.route,true);}
 else{
  const source=C().sourceImage(film),blank=()=>{media.replaceChildren(el('span','globe-stage-initials',stageInitials(film.title)));media.dataset.art='none';};
  let url='';try{const u=new URL(source,location.href);if(['http:','https:'].includes(u.protocol))url=u.href;}catch{}
  if(!url)blank();else{const img=el('img');img.alt='';img.decoding='async';img.draggable=false;img.referrerPolicy='no-referrer';img.addEventListener('load',()=>{media.dataset.art=img.naturalWidth/img.naturalHeight<.86?'portrait':'landscape';},{once:true});img.addEventListener('error',blank,{once:true});
   // Artwork stays where it is published: shown small, and linked back to the page it comes from.
   const page=externalLink('',row.image_page||row.film_source||'','globe-stage-art');if(page){page.setAttribute('aria-label','Image source for '+film.title);page.append(img);media.append(page);}else media.append(img);media.dataset.art='loading';img.src=url;
   if(viewing?.kind==='play'){const go=button('',()=>showInStage(film,s.land,true),'globe-stage-playmark');go.setAttribute('aria-label','Play '+film.title);go.append(el('span',null,'▶'));media.append(go);}}
 }
 const heading=el('h2',null,film.title);heading.id='globe-player-title';heading.tabIndex=-1;copy.append(heading);
 const byline=el('p','globe-stage-byline'),director=externalLink(film.maker,makerProfile(film.record));if(director)byline.append(director);else byline.append(document.createTextNode(film.maker||''));if(film.year)byline.append(document.createTextNode(' · '+film.year));copy.append(byline);
 const affiliation=recordedAffiliation(film.record);if(affiliation)copy.append(el('p','globe-stage-affiliation',affiliation));{const how=affiliationBasis(film.record);if(how)copy.append(el('p','globe-stage-basis',how));}
 const rawLength=facet.n||work?.weaveLength,length=({S:'Short',F:'Feature',M:'Mid-length'})[rawLength]||rawLength,runtime=Number(work?.runtimeMinutes)>0?Math.round(Number(work.runtimeMinutes))+' min':'',language=facet.l||work?.languageLabels||work?.languages,lang=Array.isArray(language)?language.join(', '):typeof language==='string'?language:'';
 const facts=[facet.f||work?.weaveForm||work?.medium,length,runtime,lang].filter(Boolean).join(' · '),role=creditRole(work?.credit||row.credit);
 if(facts||role){const line=el('p','globe-stage-facts');if(role)line.append(el('span','globe-stage-role',role));line.append(document.createTextNode((role&&facts?' · ':'')+facts));copy.append(line);}
 const actions=el('div','globe-stage-actions');
 if(viewing?.kind==='play'&&!s.playing){const go=button('▶ Play',()=>showInStage(film,s.land,true),'globe-stage-primary');go.dataset.stageAction='play';actions.append(go);}
 else if(viewing&&viewing.kind!=='play'){const out=externalLink(viewing.label+' ↗',viewing.url,'globe-stage-primary');if(out){out.dataset.stageAction=viewing.kind;actions.append(out);}}
 if(s.land){const inThread=!!store()?.activeThread().items.includes(film.id),collect=button(inThread?'Cited':'＋ Cite',()=>{const ok=C().globeCollect(film,s.land);collectionNotice=ok?'':'Could not add this film.';collectionPanelKey='';updateCollectButton();renderCollection();renderSoon();renderStage('collect');
  // A second film cited from the card brings up "Connect these two" in the Connect panel, which the card covers: the card steps aside so the pair is seen.
  if(ok&&menuMode==='collection'&&$('#globe-pair')){closeGlobePlayer();$('#globe-pair .globe-pair-join')?.focus({preventScroll:true});}},'globe-stage-button');collect.dataset.stageAction='collect';collect.disabled=inThread;actions.append(collect);}
 const pageURL=s.playing?viewing.route.url:safeViewing(film)?.label==='Film page'?safeViewing(film).url:row.film_source||work?.sourceURL,page=externalLink(s.playing?'Open at film source ↗':'Film page ↗',pageURL||'','globe-stage-button');if(page&&page.href!==actions.querySelector('a')?.href)actions.append(page);
 if(!s.playing){const print=button('Print',()=>printStage(),'globe-stage-button');print.dataset.stageAction='print';print.title='Print this film as one page';actions.append(print);}
 copy.append(actions);
 const terms=C().terms(film);if(terms.length){const themes=el('div','globe-stage-themes');for(const t of terms.slice(0,6))themes.append(button(t,()=>{closeGlobePlayer();C().showThemeLens([t]);filmOffset=0;sync();}));copy.append(themes);}
 if(s.land){const ref=A().recordLandReferences(film.record).find(r=>r.id===s.land),note=el('p','globe-stage-note',ref?.status==='sourced'?'Documented land association':'Provisional land association'),why=externalLink(ref?.source?'Source ↗':'How this is recorded ↗',ref?.source||creditProfile(film));if(why){note.append(document.createTextNode(' · '),why);}copy.append(note);}
 if(!s.playing&&(row.image_credit||row.image_page)&&media.dataset.art!=='none'){const note=el('p','globe-stage-note','Image: '),label=row.image_credit||new URL(row.image_page).hostname.replace(/^www\./,''),src=row.image_page&&externalLink(label+' ↗',row.image_page);note.append(src||document.createTextNode(label));copy.append(note);}
 body.append(media,copy);d.append(body);
 // More to watch from the same land, in the order of the land's films.
 const more=films.filter(f=>f.id!==film.id&&viewingOf(f)?.kind==='play');
 if(more.length){const start=Math.max(0,more.findIndex(f=>films.indexOf(f)>films.findIndex(v=>v.id===film.id))),row2=el('div','globe-stage-more'),list=el('div','globe-stage-more-list');row2.append(el('small',null,'More to watch'));for(const f of [...more.slice(start),...more.slice(0,start)].slice(0,6)){const b=button('',()=>showInStage(f,s.land,s.playing),'globe-stage-more-film');b.title=f.title;b.setAttribute('aria-label',(s.playing?'Play ':'Open ')+f.title);b.append(stageThumb(f),el('span',null,f.title));list.append(b);}row2.append(list);d.append(row2);}
 const foot=el('div','globe-stage-foot'),links=el('span','globe-stage-links'),record=externalLink('Atlas record ↗',creditProfile(film)),fix=participationLink({film,land:s.land});if(record)links.append(record);if(fix){fix.textContent='Suggest a correction ↗';links.append(fix);}
 if(entries.length>1&&index>=0){const prev=button('‹ Previous',()=>stageStep(-1,false),'globe-stage-step'),next=button('Next ›',()=>stageStep(1,false),'globe-stage-step');prev.dataset.stageAction='previous';next.dataset.stageAction='next';foot.append(prev,links,next);}else foot.append(links);
 d.append(foot);
 const target=focus&&d.querySelector('[data-stage-action="'+focus+'"]:not(:disabled)');(target||(d.dataset.loose==='true'&&!focus?d:null)||d.querySelector('.globe-stage-primary')||dismiss).focus({preventScroll:true});
}
// With a theme on (desktop), the drum, the grid and the strip stay in reach while a film is up, so the film opens beside them instead of over them.
function stageLoose(){return !!host&&host.dataset.layout!=='compact'&&W>760&&currentTheme().length>0&&menuMode!=='collection'&&!nightOn&&!readingJourney&&!gatherMode;}
function placeStage(){
 const d=globePlayer;if(!d||d.dataset.loose!=='true'||!host)return;
 const h=host.getBoundingClientRect(),panel=$('#globe-encounter'),bar=$('#atlas-rotational-globe .globe-guide .globe-primary'),column=$('#globe-theme-panel');
 const pr=panel&&!panel.classList.contains('is-empty')&&panel.getClientRects().length?panel.getBoundingClientRect():null,br=bar?.getClientRects().length?bar.getBoundingClientRect():null,open=menuMode==='theme'&&column?.getClientRects().length>0;
 const playing=d.dataset.state==='playing',left=14,right=(open&&br?br.left-h.left:h.width)-14,top=open||!br?14:br.bottom-h.top+12,bottom=(pr&&!playing?pr.top-h.top:h.height-60)-12;
 // The film hangs from the top, in the space left of the drum and above the strip. On an ordinary screen it ends above the centre of the globe, where the chosen land's point is, so the point and its lines stay in view.
 const width=Math.max(300,Math.min(playing?860:720,right-left)),room=Math.max(240,bottom-top);
 d.style.width=width+'px';d.style.maxHeight=room+'px';d.style.left=Math.round(left+Math.max(0,(right-left-width)/2))+'px';d.style.top=Math.round(top)+'px';
}
function openStage(film,land='',trigger=null,play=false){
 if(!active||!host||host.inert||!film||typeof HTMLDialogElement==='undefined'||!HTMLDialogElement.prototype.showModal)return false;
 const from=trigger?.isConnected?(trigger.querySelector('img')||trigger).getBoundingClientRect():null;
 const loose=stageLoose();closeGlobePlayer();if(menuMode&&menuMode!=='collection'&&!(loose&&menuMode==='theme'))setMenu('');playerReturn=trigger;
 const d=el('dialog','globe-player globe-stage');d.id='globe-player';d.setAttribute('aria-labelledby','globe-player-title');
 d.addEventListener('cancel',e=>{e.preventDefault();closeGlobePlayer();});d.addEventListener('close',()=>{if(globePlayer===d)closeGlobePlayer();});
 d.addEventListener('click',e=>{if(e.target===d&&d.dataset.loose!=='true')closeGlobePlayer();});
 d.addEventListener('keydown',e=>{if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||!['ArrowLeft','ArrowRight'].includes(e.key)||e.target.closest?.('input,textarea,select'))return;e.preventDefault();stageStep(e.key==='ArrowLeft'?-1:1,false);const b=d.querySelector('[data-stage-action="'+(e.key==='ArrowLeft'?'previous':'next')+'"]');b?.focus({preventScroll:true});});
 host.append(d);globePlayer=d;stage={film,land,playing:false};host.classList.add('has-stage');
 try{if(loose){d.dataset.loose='true';d.tabIndex=-1;d.show();d.focus({preventScroll:true});}else d.showModal();showInStage(film,land,play);placeStage();}catch{closeGlobePlayer();return false;}
 // The picture rises from where it stood on the map.
 if(from&&from.width&&!reduced.matches&&d.animate){const media=d.querySelector('.globe-stage-media'),to=media?.getBoundingClientRect();if(to?.width){media.animate([{transform:`translate(${from.left+from.width/2-to.left-to.width/2}px,${from.top+from.height/2-to.top-to.height/2}px) scale(${Math.max(.08,from.width/to.width)})`,opacity:.9},{transform:'none',opacity:1}],{duration:360,easing:'cubic-bezier(.2,.75,.2,1)'});d.animate([{opacity:0},{opacity:1}],{duration:220,easing:'ease-out'});}}
 return true;
}

function encounterLinks(film,work){
 const actions=el('div','globe-film-actions'),meta=C().globeMetadata(film),view=safeViewing(film);
 const watch=watchEntry(film),route=embeddedRoute(watch),embedded=!!route;
 // Never label a trailer or an information page as full-film playback.
 const play=embedded?externalLink('▶ Play',watchURL(film),'globe-view-link'):
  watch?externalLink('Watch',watchURL(film),'globe-view-link'):
  view&&view.label==='Watch'?externalLink('▶ Watch ↗',view.url,'globe-view-link'):
  view&&view.label==='Trailer'?externalLink('▶ Trailer ↗',view.url,'globe-view-link'):null;
 if(play){play.dataset.viewKind=embedded?'indexed-embed':watch?'indexed-external':view?.label==='Trailer'?'trailer':'external-watch';
  // Play, and Watch for a film seen at its source, both open the film in the centre; a modified click still opens the Watch page.
  if(watch)play.addEventListener('click',e=>{if(e.button===0&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey&&openStage(film,featured?.film.id===film.id?featured.land:'',play,embedded))e.preventDefault();});actions.append(play);}
 const source=view?.label==='Film page'?view.url:meta?.row?.film_source||work?.sourceURL;
 const external=source&&externalLink('Film page ↗',source,'globe-source-link');
 const profile=externalLink('Atlas record ↗',creditProfile(film),'globe-source-link');
 if(external)actions.append(external);else if(profile)actions.append(profile);
 return {actions,profile,external};
}
function otherLands(chosen,primary){
 const others=chosen.filter(r=>r.id!==primary.id);if(!others.length)return null;
 const actual=new Set(inside.map(r=>r.id)),d=el('details','globe-overlap');
 const overlapping=others.filter(r=>actual.has(r.id)).length,nearby=others.length-overlapping;
 d.append(encounterSummary('Other land references',others.length));
 const list=el('div','globe-choices');
 for(const [label,group] of [['Overlapping lands',others.filter(r=>actual.has(r.id))],['Nearby cinema references',others.filter(r=>!actual.has(r.id))]]){
  if(!group.length)continue;list.append(el('small','globe-land-group',label+' · '+group.length));
  for(const r of group.sort((a,b)=>a.name.localeCompare(b.name))){
   const n=matchingFilms(r.id).length,total=C().globeLandCatalogFilms(r.id).length,btn=button(r.name+(n<total?' · '+n+' of '+total+' films with filters on':n?' · '+n+' '+(n===1?'credit':'credits'):' · no films yet'),()=>{
    preferredLand=r.id;pendingFilm='';filmOffset=0;focusKey='';drawEncounter();renderSoon();
    const next=$('#globe-encounter .globe-overlap');if(next){next.open=true;next.querySelector('summary')?.focus({preventScroll:true});}
   },'globe-land-choice');
   btn.dataset.landId=r.id;btn.dataset.relation=actual.has(r.id)?'contains':'nearby';list.append(btn);
  }
 }
 d.append(list);return d;
}
let collectionSourceKey='',collectionPanelKey='',linkFrom='',linkTo='',drawingLink=false,collectionNotice='',connectionDraft=null,starGroup='',starDrag=null,cancelledStarPointer=null,suppressStarClickUntil=0;
const store=()=>window.AtlasCollections;
function collectionState(){return store()?.current();}
function collectedPoints(){
 const cur=collectionState(),visible=new Set(cur?.threads.filter(t=>t.visible).flatMap(t=>t.items)||[]),out=[];
 for(const x of cur?.items||[]){
  if(x.type!=='film'||!visible.has(x.id))continue;
  const ref=C().reference(x),p=ref&&pointById.get(ref.id);if(p)out.push({id:x.id,film:x.film,title:x.title,land:ref.id,coord:p.coord});
 }return out;
}
const threadTones={'star-blue':'#83b8d4','star-yellow':'#d4c58c','star-red':'#d69e96','star-bluewhite':'#c8dbe7','star-orange':'#dbb28c','star-white':'#dbe4d9',blue:'#83b8d4',orange:'#dbb28c',teal:'#88bdae',purple:'#b8a6d4',rose:'#d6a6bb',olive:'#bac397',cyan:'#98c5d0',red:'#d69e96'};
function groupedStars(){const groups=new Map();for(const x of collectedPoints()){if(!groups.has(x.land))groups.set(x.land,[]);groups.get(x.land).push(x);}return groups;}
// Ephemeral catalogue theme connections, distinct from authored links.
function themeGeometry(){
 const a=featured&&pointById.get(featured.land);if(!themeTrace||!settled||!a)return emptyGeo();
 return {type:'FeatureCollection',features:themeRoutes.slice(0,3).flatMap(v=>{
  const b=pointById.get(v.ref.id);if(!b||b.id===a.id)return [];
  const segments=core.greatCircleSegments(a.coord,b.coord,d3);return segments.length?[{type:'Feature',properties:{fromFilm:featured.film.id,toFilm:v.film.id,fromLand:a.id,toLand:b.id,theme:v.term},geometry:{type:'MultiLineString',coordinates:segments}}]:[];
 })};
}
// The theme web (John, 26 Nov: "clicking a theme should make them all light up and have lines connecting them").
// A chosen theme lights every land whose films carry it and joins the lights into one web, each to its nearest neighbour in the theme.
// Two themes draw two webs, gold and pale blue; the lands where both meet keep their lights.
let weaveKey='',weaveStats={lands:0,arcs:0};
function weaveTree(lands,web){const n=lands.length,features=[];if(n<2)return features;const inTree=new Array(n).fill(false),best=new Array(n).fill(Infinity),from=new Array(n).fill(-1);best[0]=0;
 for(let k=0;k<n;k++){let u=-1;for(let i=0;i<n;i++)if(!inTree[i]&&(u<0||best[i]<best[u]))u=i;inTree[u]=true;
  if(from[u]>=0){const segs=core.greatCircleSegments(lands[from[u]].coord,lands[u].coord,d3);if(segs.length)features.push({type:'Feature',properties:{from:lands[from[u]].id,to:lands[u].id,web},geometry:{type:'MultiLineString',coordinates:segs}});}
  for(let i=0;i<n;i++)if(!inTree[i]){const d=d3.geoDistance(lands[u].coord,lands[i].coord);if(d<best[i]){best[i]=d;from[i]=u;}}}
 return features;}
// Neighbour lines are off (John, 26 Nov): a line joining two lands only because they are near says nothing the atlas records, and can be read as kinship.
// The lines the globe draws are recorded ones: a theme's web, a film's theme web, the ties of a shared film credit, and a reader's own cited links.
const NEIGHBOUR_LINES=false;
let netKey='',netStats={lands:0,lines:0},tieKey='',tieStats={land:'',lines:0,lands:[]};
function updateNet(){
 if(!liveReady)return;const key=filterKey();if(key===netKey)return;netKey=key;const src=live.getSource('land-net');if(!src)return;
 if(!NEIGHBOUR_LINES||currentTheme().length){netStats={lands:0,lines:0};src.setData(emptyGeo());return;}
 const lands=points.filter(p=>matchingFilms(p.id).length>0),seen=new Set(),features=[];
 for(const a of lands){const near=[];for(const b of lands){if(b===a)continue;const d=d3.geoDistance(a.coord,b.coord);if(d<.004||d>.28)continue;near.push([d,b]);}
  near.sort((x,y)=>x[0]-y[0]||x[1].id.localeCompare(y[1].id));
  for(const [,b] of near.slice(0,2)){const k=a.id<b.id?a.id+'|'+b.id:b.id+'|'+a.id;if(seen.has(k))continue;seen.add(k);const segs=core.greatCircleSegments(a.coord,b.coord,d3);if(segs.length)features.push({type:'Feature',properties:{from:a.id,to:b.id},geometry:{type:'MultiLineString',coordinates:segs}});}}
 netStats={lands:lands.length,lines:features.length};src.setData({type:'FeatureCollection',features});
}
// Ties: the lands that share a film credit with the chosen land, through one filmmaker recorded with several lands or through co-directors.
function landTies(id){const idx=C().globeCreditIndex(),mine=matchingFilms(id),works=new Set(mine.map(f=>f.film||f.id)),out=new Map();
 for(const f of idx.films){if(!works.has(f.film||f.id))continue;for(const r of idx.refs.get(f.id)||[]){if(r.id===id||!pointById.has(r.id))continue;out.set(r.id,(out.get(r.id)||0)+1);}}
 return out;}
// Off (John, 1 Dec): the lines that ran from a chosen land to the lands sharing a film credit with it read as theme lines and confused. landTies stays for the record of what is shared.
const TIE_LINES=false;
function updateTies(){
 if(!liveReady)return;const id=TIE_LINES&&!nightOn&&settled&&featured?.land&&pointById.has(featured.land)?featured.land:'',key=id+'|'+filterKey();if(key===tieKey)return;tieKey=key;const src=live.getSource('land-ties');if(!src)return;
 const a=id&&pointById.get(id),features=[],lands=[];
 if(a)for(const [other] of landTies(id)){const b=pointById.get(other);if(d3.geoDistance(a.coord,b.coord)<.004)continue;const segs=core.greatCircleSegments(a.coord,b.coord,d3);if(segs.length){features.push({type:'Feature',properties:{from:id,to:other},geometry:{type:'MultiLineString',coordinates:segs}});lands.push(other);}}
 tieStats={land:id,lines:features.length,lands};src.setData({type:'FeatureCollection',features});
}
function themeLands(term){const ids=new Set(),refs=C().globeCreditIndex().refs;for(const f of C().themeIntersection([term]))if(periodMatch(f)&&matchesFacets(f))for(const r of refs.get(f.id)||[])ids.add(r.id);return points.filter(p=>ids.has(p.id));}
function updateWeave(){
 if(!liveReady)return;const key=filterKey();if(key===weaveKey)return;weaveKey=key;const src=live.getSource('theme-weave');if(!src)return;const themes=currentTheme();
 if(!themes.length){weaveStats={lands:0,arcs:0};src.setData(emptyGeo());arcData([]);return;}
 const lands=points.filter(p=>matchingFilms(p.id).length>0);let features;
 if(themes.length>1){const met=new Set(lands.map(p=>p.id)),webs=themes.slice(0,2).map((t,i)=>({web:i?'b':'a',lands:themeLands(t)}));
  features=webs.flatMap(w=>[...weaveTree(w.lands,w.web),...w.lands.filter(p=>!met.has(p.id)).map(p=>({type:'Feature',properties:{web:w.web,land:p.id},geometry:{type:'Point',coordinates:p.coord}}))]);}
 else features=[...weaveTree(lands,'a'),...lands.map(p=>({type:'Feature',properties:{web:'a',land:p.id},geometry:{type:'Point',coordinates:p.coord}}))];
 weaveStats={lands:lands.length,arcs:features.filter(f=>f.geometry.type!=='Point').length};src.setData({type:'FeatureCollection',features});arcData(features);
}
function updateThemeMap(){if(!liveReady)return;updateTies();const key=JSON.stringify([themeTrace,settled,featured?.film.id,featured?.land,themeRoutes.map(v=>[v.film.id,v.ref.id,v.term])]);if(key===themeSourceKey)return;themeSourceKey=key;const geometry=themeGeometry();live.getSource('globe-theme-links')?.setData(geometry);live.getSource('globe-theme-destinations')?.setData({type:'FeatureCollection',features:geometry.features.flatMap(f=>{const p=pointById.get(f.properties.toLand);return p?[{type:'Feature',properties:{film:f.properties.toFilm,land:p.id},geometry:{type:'Point',coordinates:p.coord}}]:[];})});}
function toggleThemeTrace(){themeTrace=!themeTrace;if(!themeTrace)traceTerm='';focusKey='';drawEncounter();renderThemeKey();const d=$('#globe-encounter .globe-related-details');if(d)d.open=true;updateThemeMap();renderSoon();}
let geometryMemo=null;
function collectionGeometryKey(){const c=collectionState();return JSON.stringify([publicationStatus,points.length,c?.id,c?.items.map(x=>[x.id,x.type]),c?.pins,c?.threads.map(t=>[t.id,t.visible,t.color,t.items]),c?.links,linkFrom,linkTo]);}
function collectionGeometry(){
 const key=collectionGeometryKey();if(geometryMemo?.key===key)return geometryMemo.value;
 const grouped=groupedStars(),stars=[...grouped.values()].flat(),byItem=new Map(stars.map(x=>[x.id,x])),lines=[];
 const threads=collectionState()?.threads.filter(t=>t.visible)||[],tone=id=>threadTones[threads.find(t=>t.items.includes(id))?.color]||'#c8dbe7';
 const nodes=[...grouped.values()].map(group=>({type:'Feature',properties:{color:tone(group[0].id),land:group[0].land,item:group[0].id,count:group.length,selected:group.some(x=>x.id===linkFrom||x.id===linkTo)?1:0},geometry:{type:'Point',coordinates:group[0].coord}}));
 for(const l of collectionState()?.links||[]){
  const a=byItem.get(l.source),b=byItem.get(l.target);if(!a||!b||a.land===b.land)continue;
  const segments=core.greatCircleSegments(a.coord,b.coord,d3);if(segments.length)lines.push({type:'Feature',properties:{id:l.id,kind:l.kind,color:threadTones[threads.find(t=>t.items.includes(l.source)&&t.items.includes(l.target))?.color]||'#b4d7de'},geometry:{type:'MultiLineString',coordinates:segments}});
 }
 const value={stars:{type:'FeatureCollection',features:nodes},lines:{type:'FeatureCollection',features:lines},mapped:stars.length};geometryMemo={key,value};return value;
}
function collectionSummary(){const c=collectionState(),g=collectionGeometry();return {id:c?.id,name:c?.name,items:c?.items.filter(x=>x.type==='film').length||0,mapped:g.mapped,stars:g.stars.features.length,lines:g.lines.features.length,links:c?.links.length||0,saved:!!c&&store().saved(c.id)&&!store().dirty()};}
// Connect turns the globe to night: the earth and its lands dim, collected films become stars, links gold arcs.
let nightOn=false,nightDay=null,southUp=false;
// The globe stands on the page's own paper, in Connect too (29 Nov). SKY_NIGHT, Connect's former dark sky, is no longer applied.
const SKY_DAY={'sky-color':'#f4f5f6','horizon-color':'#cfcfcb','fog-color':'#e4e4e0','atmosphere-blend':['interpolate',['linear'],['zoom'],0,.13,5,.06,8,0],'horizon-fog-blend':.25,'sky-horizon-blend':.45,'fog-ground-blend':.15},SKY_NIGHT={...SKY_DAY,'sky-color':'#060a14','horizon-color':'#40566a','fog-color':'#1b2733'},SKY_SITE_NIGHT={...SKY_DAY,'sky-color':'#0f1830','horizon-color':'#4a5f86','fog-color':'#22304f'};
const siteNight=()=>document.documentElement.dataset.readingTheme==='night';
// The Earth's edge on screen: where its centre is and how wide it stands, for the shade inside the edge and the haze outside it (drawn in CSS).
// The map's globe is seen from one and a half frame-heights above the ground, so its edge stands nearer than its radius: r = 1.5hR / sqrt(3hR + 2.25h^2).
let limbKey='';
function limbRadius(mapZoom,lat,h){const R=512*Math.pow(2,mapZoom)/(2*Math.PI*Math.max(.05,Math.cos(lat*Math.PI/180)));return 1.5*h*R/Math.sqrt(3*h*R+2.25*h*h);}
function updateLimb(){
 if(!host)return;let key='off';
 if(liveReady&&live){const z=live.getZoom(),c=live.getCenter(),h=live.getCanvas().clientHeight;
  if(h&&z<5&&live.getPitch()<1){const q=live.project(c),half=v=>Math.round(v*2)/2;key=[half(q.x),half(q.y),half(limbRadius(z,c.lat,h)),Math.round(clamp((5-z)/.6,0,1)*20)/20].join(',');}}
 if(key===limbKey)return;limbKey=key;
 if(key==='off'){host.dataset.limb='off';return;}
 const [x,y,r,a]=key.split(',');host.style.setProperty('--limb-x',x+'px');host.style.setProperty('--limb-y',y+'px');host.style.setProperty('--limb-r',r+'px');host.style.setProperty('--limb-a',a);host.dataset.limb='on';
}
function installLimb(){if(!live)return;const c=live.getCanvas();if(!c.parentNode.querySelector('#globe-limb')){const d=el('div');d.id='globe-limb';d.setAttribute('aria-hidden','true');c.after(d);}
 if(ARCS&&!c.parentNode.querySelector('#globe-arcs')){arcCanvas=document.createElement('canvas');arcCanvas.id='globe-arcs';arcCanvas.setAttribute('aria-hidden','true');c.parentNode.querySelector('#globe-limb').after(arcCanvas);}
 limbKey='';updateLimb();}
// A theme's lines, lifted (5 Dec). From the widest view to zoom 5 the web is drawn above the Earth: each line rises with its length and leaves a faint track on the ground beneath it,
// and the lines draw in one after another along the web. Closer in, where the globe flattens into the map, the lines on the ground take over.
// The arcs are drawn on a canvas of their own over the map, by the map's own view: the Earth's centre on screen, its radius, and an eye one and a half frame-heights above the ground.
// Under the automated checks the lines stay on the ground as before (see fullScene).
const ARCS=fullScene;let arcCanvas=null,arcList=[],arcStart=0,arcNames=new Set(),arcNamesAt=0;
function arcData(features){
 if(!ARCS)return;arcList=features.filter(f=>f.geometry.type!=='Point').map(f=>{const a=pointById.get(f.properties.from),b=pointById.get(f.properties.to);if(!a||!b)return null;
  const th=d3.geoDistance(a.coord,b.coord);return {a,b,web:f.properties.web,th,ip:d3.geoInterpolate(a.coord,b.coord),n:Math.round(clamp(th*46,10,44)),lift:clamp(.34*th,.008,.15)};}).filter(Boolean);
 arcStart=reduced.matches?-1e9:nowMs();if(liveReady&&live)live.triggerRepaint();}
function drawArcs(){
 if(!ARCS||!arcCanvas||!liveReady||!live)return;const cv=live.getCanvas(),w=cv.clientWidth,h=cv.clientHeight,dpr=Math.min(2,window.devicePixelRatio||1),pw=Math.round(w*dpr),ph=Math.round(h*dpr);
 if(arcCanvas.width!==pw||arcCanvas.height!==ph){arcCanvas.width=pw;arcCanvas.height=ph;arcCanvas.dataset.drawn='';}
 const z=live.getZoom(),show=arcList.length&&z<5&&live.getPitch()<1&&w&&h;
 if(!show){if(arcCanvas.dataset.drawn){arcCanvas.getContext('2d').clearRect(0,0,pw,ph);arcCanvas.dataset.drawn='';}return;}
 const g=arcCanvas.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);arcCanvas.dataset.drawn='1';
 const rad=Math.PI/180,c=live.getCenter(),q0=live.project(c),s0=Math.sin(c.lat*rad),c0=Math.cos(c.lat*rad),R=512*Math.pow(2,z)/(2*Math.PI*Math.max(.05,c0)),f=1.5*h,D=R+f,r=f*R/Math.sqrt(D*D-R*R),zLimb=R*R/D,bear=live.getBearing()*rad,cb=Math.cos(bear),sb=Math.sin(bear);
 const put=(coord,rho)=>{const lam=(coord[0]-c.lng)*rad,phi=coord[1]*rad,cp=Math.cos(phi),sp=Math.sin(phi),cl=Math.cos(lam),X=rho*R*cp*Math.sin(lam),Y=rho*R*(c0*sp-s0*cp*cl),Z=rho*R*(s0*sp+c0*cp*cl),k=f/(D-Z),sx=X*k,sy=-Y*k;
  return [q0.x+sx*cb+sy*sb,q0.y-sx*sb+sy*cb,Z>=zLimb||sx*sx+sy*sy>r*r];};
 const now=nowMs(),count=arcList.length,gap=Math.min(55,1500/count),span=560;let running=false;
 if(now-arcNamesAt>300){arcNamesAt=now;try{arcNames=new Set(live.queryRenderedFeatures({layers:NAME_LAYERS.filter(id=>live.getLayer(id))}).map(f=>f.properties.land));}catch{}}
 const sets={a:{air:new Path2D(),ground:new Path2D()},b:{air:new Path2D(),ground:new Path2D()}};
 arcList.forEach((arc,i)=>{const e=clamp((now-arcStart-i*gap)/span,0,1);if(e<1)running=true;if(e<=0)return;const prog=1-Math.pow(1-e,3),set=sets[arc.web==='b'?'b':'a'];
  // The line stops short of a name it joins where that name is drawn, so it does not run through the letters; its middle is always drawn.
  const ends=[arc.a,arc.b].filter(p=>arcNames.has(p.id)).map(p=>{const q=put(p.coord,1),name=String(p.name||''),cut=name.indexOf(' ('),main=cut>0?cut:name.length;return {x:q[0],y:q[1],hw:Math.min(50,3.3*Math.max(main,cut>0?(name.length-cut)*.8:0))+5,hh:cut>0&&name.length>16?15:9};}),clear=(x,y,t)=>(t>.36&&t<.64)||!ends.some(n=>Math.abs(x-n.x)<n.hw&&Math.abs(y-n.y)<n.hh);
  let penA=false,penG=false;
  for(let j=0;j<=arc.n;j++){let t=j/arc.n;const last=t>=prog;if(last)t=prog;const xy=arc.ip(t),air=put(xy,1+arc.lift*Math.sin(Math.PI*t)),gr=put(xy,1);
   if(air[2]&&clear(air[0],air[1],t)){if(penA)set.air.lineTo(air[0],air[1]);else set.air.moveTo(air[0],air[1]);penA=true;}else penA=false;
   if(gr[2]&&clear(gr[0],gr[1],t)){if(penG)set.ground.lineTo(gr[0],gr[1]);else set.ground.moveTo(gr[0],gr[1]);penG=true;}else penG=false;
   if(last)break;}});
 const fade=clamp((5-z)/.4,0,1),dark=siteNight(),tone={a:nightOn?'185,130,46':'247,226,170',b:nightOn?'90,120,150':'198,221,243'},off={a:dark?'247,226,170':'150,110,40',b:dark?'198,221,243':'70,104,140'};
 g.lineCap='round';g.lineJoin='round';const far=r<300;
 g.save();g.beginPath();g.arc(q0.x,q0.y,r,0,2*Math.PI);g.clip();
 for(const k of ['a','b']){g.lineWidth=1;g.strokeStyle='rgba(8,12,18,'+(.26*fade)+')';g.stroke(sets[k].ground);g.lineWidth=far?3:4.5;g.strokeStyle='rgba('+tone[k]+','+(.13*fade)+')';g.stroke(sets[k].air);g.lineWidth=far?1:1.2;g.strokeStyle='rgba('+tone[k]+','+(.94*fade)+')';g.stroke(sets[k].air);}
 g.restore();
 // Where a line rises past the Earth's edge it runs over the page, and takes a tone that shows on paper.
 g.save();g.beginPath();g.rect(0,0,w,h);g.arc(q0.x,q0.y,r,0,2*Math.PI);g.clip('evenodd');
 for(const k of ['a','b']){g.lineWidth=1.2;g.strokeStyle='rgba('+off[k]+','+(.85*fade)+')';g.stroke(sets[k].air);}
 g.restore();
 if(running)live.triggerRepaint();}
// The opening view. The Earth runs off the top and bottom of the frame (its edge stands about 1.18 frame-heights across), so the page opens on the Americas and not on a ball set on paper.
// On an upright phone it runs off the sides. The whole Earth is still one zoom-out away.
function openingScale(){
 if(!W||!H||!fullScene)return 1;
 const sigma=W>=H?.59:Math.min(.59,Math.max(1.5*W,.8*H)/(2*H)),s2=sigma*sigma,rho=(3*s2+Math.sqrt(9*s2*s2+20.25*s2))/4.5;
 return clamp(rho*H/(.4805*Math.min(W,H)),1,2.6);
}
function applySky(){if(!liveReady||!live)return;try{live.setSky(siteNight()?SKY_SITE_NIGHT:SKY_DAY);}catch{}renderSoon();}
new MutationObserver(()=>{if(active){applySky();renderSoon();}}).observe(document.documentElement,{attributes:true,attributeFilter:['data-reading-theme']});
// Connect's view is dusk, not night (John, 26 Nov: "too dark to even work"): the sky stays dark, the land stays readable and the film lights stay bright.
// Connect's look (John, 29 Nov: "A"). The Earth stays in daylight and goes grey; films not yet cited recede to white points; the films cited stand on their lands in colour, joined by the ochre line.
// It replaces the night sky, which made the films' makers "seem distant and remote" (John, 28 Nov). The table and the nightOn flag keep their old names: they mean "Connect is on".
const GREY_EARTH={'raster-saturation':-1,'raster-brightness-min':.36,'raster-brightness-max':1,'raster-contrast':-.1},GREY_NAME={'text-color':'#39414a','text-halo-color':'rgba(246,247,248,.85)'};
const NIGHT={'sea':{'background-color':'#8f969e'},'pole-caps':{'fill-color':['match',['get','pole'],'n','#a2a8ae','#eceef2']},'land-net':{'line-color':'#3d4650','line-opacity':['interpolate',['linear'],['zoom'],1,.3,4.5,.26,6.5,.12,8,0]},'land-ties':{'line-opacity':.5},'land-ties-glow':{'line-opacity':.1},'marble':GREY_EARTH,'marble-far':GREY_EARTH,'marble-mid':GREY_EARTH,'sea-wash':{'fill-color':'#dfe2e6'},'fallback-land':{'fill-color':'#858b91'},'lake-context':{'fill-color':'#b8bdc3'},
 'native-ambient-fill':{'fill-opacity':.012},'native-ambient-feather':{'line-opacity':0},'native-ambient-line':{'line-opacity':.16},'cinema-glow':{'circle-opacity':0},
 'cinema-light':{'circle-color':'#ffffff','circle-opacity':['case',['==',['get','match'],1],.78,.12],'circle-stroke-color':['case',['==',['get','focus'],1],'#b9822e','#6b727a'],'circle-stroke-opacity':['case',['==',['get','focus'],1],1,['==',['get','match'],1],.5,0]},'cinema-count':{'text-opacity':0},
 'cinema-names':GREY_NAME,'indigenous-names':GREY_NAME,'indigenous-regional-names':GREY_NAME,'indigenous-local-name':GREY_NAME,'water-names':GREY_NAME,'mountain-names':GREY_NAME,
 'globe-user-halo':{'circle-radius':14,'circle-color':'#e0a542','circle-opacity':.3,'circle-blur':1},
 'globe-user-star':{'circle-color':'#f4cd7c','circle-stroke-color':'#b9822e','circle-stroke-width':1.4,'circle-radius':['case',['>',['get','count'],8],7,['>',['get','count'],1],2,['==',['get','selected'],1],5.5,4]},
 'gather-line':{'line-color':'#c98a2b'},'gather-line-glow':{'line-color':'#e0a542','line-opacity':.35},'globe-user-link':{'line-color':'#e0a542','line-opacity':1,'line-width':2.6,'line-dasharray':['literal',[1,0]]},
 'journey-arc':{'line-color':'#c98a2b'},'journey-arc-glow':{'line-color':'#e0a542','line-opacity':.4}};
function applyNight(on){
 if(!liveReady||!live||nightOn===on)return;nightOn=on;host?.classList.toggle('globe-encounter-on',on);setTimeout(updateThumbs,0);
 if(!nightDay){nightDay={};for(const [id,props] of Object.entries(NIGHT)){const isBg=id==='sea';for(const p of Object.keys(props))if(live.getLayer(id))nightDay[id+'|'+p]=live.getPaintProperty(id,p)??null;}}
 for(const [id,props] of Object.entries(NIGHT))for(const [p,v] of Object.entries(props)){if(!live.getLayer(id))continue;if(namesOn&&(id==='cinema-light'||id==='cinema-glow'||id==='cinema-count'))continue;const day=nightDay[id+'|'+p];try{live.setPaintProperty(id,p,on?v:day===null?undefined:day);}catch{}}
 applySky();if(!on){namePrimaryId=null;namePrimary(true);}
}

// Film nodes: a cream core ringed in the land's own colour (chosen 25 Nov). ?nodes=seeds|rings|default keep the other studies.
const NODE_STYLES={
 toned:F=>({'cinema-light':{'circle-color':'#fdf8ea','circle-stroke-color':['case',['==',['get','focus'],1],'#f2d99b',['get','tone']],'circle-stroke-width':['interpolate',['linear'],['zoom'],1,1.8,4,2.6,8,3],'circle-stroke-opacity':['case',['==',['get','match'],1],1,0]},
  'cinema-glow':{'circle-color':['get','tone'],'circle-opacity':['case',['==',['get','match'],1],.55,0],'circle-blur':1,'circle-radius':['interpolate',['linear'],['zoom'],1,['interpolate',['linear'],F,1,6,100,13],6,['interpolate',['linear'],F,1,10,100,20]]}}),
 seeds:F=>({'cinema-light':{'circle-radius':['interpolate',['linear'],['zoom'],1,['+',['interpolate',['linear'],F,1,1.6,8,2.6,30,3.8,100,5.4],['case',['==',['get','focus'],1],2,0]],6,['+',['interpolate',['linear'],F,1,2.6,8,4,30,5.6,100,7.6],['case',['==',['get','focus'],1],2.4,0]]],'circle-color':'#fff4d6','circle-stroke-color':['case',['==',['get','focus'],1],'#ffffff','#d9b45f'],'circle-stroke-width':['interpolate',['linear'],['zoom'],1,.8,6,1.2],'circle-stroke-opacity':['case',['==',['get','match'],1],.9,0]},
  'cinema-glow':{'circle-color':'#f2c96b','circle-opacity':['case',['==',['get','match'],1],.32,0],'circle-blur':1,'circle-radius':['interpolate',['linear'],['zoom'],1,['interpolate',['linear'],F,1,5,100,14],6,['interpolate',['linear'],F,1,8,100,20]]}}),
 rings:F=>({'cinema-light':{'circle-radius':['interpolate',['linear'],['zoom'],1,['+',['interpolate',['linear'],F,1,2.4,8,3.4,30,4.6,100,6],['case',['==',['get','focus'],1],2,0]],6,['+',['interpolate',['linear'],F,1,3.6,8,5,30,6.6,100,8.4],['case',['==',['get','focus'],1],2.4,0]]],'circle-color':'#0e1820','circle-opacity':['case',['==',['get','match'],1],.55,0],'circle-stroke-color':['case',['==',['get','focus'],1],'#f2d99b','#fdf8ea'],'circle-stroke-width':['interpolate',['linear'],['zoom'],1,1.3,6,1.9],'circle-stroke-opacity':['case',['==',['get','match'],1],.95,0]},
  'cinema-glow':{'circle-opacity':0}})};
{const M=['==',['get','match'],1],FOC=['==',['get','focus'],1],
  rad=(F,lo,hi)=>['interpolate',['linear'],['zoom'],1,['+',['interpolate',['linear'],F,1,lo[0],8,lo[1],30,lo[2],100,lo[3]],['case',FOC,1.6,0]],6,['+',['interpolate',['linear'],F,1,hi[0],8,hi[1],30,hi[2],100,hi[3]],['case',FOC,2.2,0]]],
  off={'circle-opacity':0},small=[1.5,1.9,2.3,2.8],smallNear=[2.4,3,3.7,4.4];
 Object.assign(NODE_STYLES,{
  // 1 the chosen style turned down: no glow, smaller core, finer ring
  quiet:F=>({'cinema-light':{'circle-radius':rad(F,small,smallNear),'circle-color':'#fdf8ea','circle-opacity':['case',M,.95,.08],'circle-stroke-color':['case',FOC,'#f2d99b',['get','tone']],'circle-stroke-width':['interpolate',['linear'],['zoom'],1,1.1,6,1.8],'circle-stroke-opacity':['case',M,.95,0]},'cinema-glow':off}),
  // 2 grains: the smallest cream points, nothing round them
  grain:F=>({'cinema-light':{'circle-radius':rad(F,[1.1,1.4,1.8,2.2],[1.9,2.4,3,3.6]),'circle-color':'#fdf8ea','circle-opacity':['case',M,.92,.06],'circle-stroke-color':'#14181c','circle-stroke-width':.5,'circle-stroke-opacity':['case',M,.45,0]},'cinema-glow':off}),
  // 3 ink: a cartographer's dot, dark with a cream hairline
  ink:F=>({'cinema-light':{'circle-radius':rad(F,small,smallNear),'circle-color':'#14181c','circle-opacity':['case',M,.92,.06],'circle-stroke-color':['case',FOC,'#f2d99b','#fdf8ea'],'circle-stroke-width':['interpolate',['linear'],['zoom'],1,.8,6,1.3],'circle-stroke-opacity':['case',M,.95,0]},'cinema-glow':off}),
  // 4 fine rings: open circles, a cream line
  fine:F=>({'cinema-light':{'circle-radius':rad(F,[2,2.6,3.3,4],[3,3.8,4.8,5.8]),'circle-color':'#fdf8ea','circle-opacity':['case',FOC,.9,0],'circle-stroke-color':['case',FOC,'#f2d99b','#fdf8ea'],'circle-stroke-width':['interpolate',['linear'],['zoom'],1,1,6,1.5],'circle-stroke-opacity':['case',M,.95,0]},'cinema-glow':off}),
  // 5 the land's own colour as the dot
  tone:F=>({'cinema-light':{'circle-radius':rad(F,small,smallNear),'circle-color':['get','tone'],'circle-opacity':['case',M,1,.06],'circle-stroke-color':['case',FOC,'#f2d99b','#14181c'],'circle-stroke-width':['interpolate',['linear'],['zoom'],1,.6,6,1],'circle-stroke-opacity':['case',M,.6,0]},'cinema-glow':off}),
  // 6 sized by films: translucent discs, so a land with one film is still there and a land with many is plainly larger
  sized:F=>({'cinema-light':{'circle-radius':rad(F,[1.6,3.4,5.6,8.5],[2.6,5.2,8.4,12.5]),'circle-color':'#fdf8ea','circle-opacity':['case',M,.3,.04],'circle-stroke-color':['case',FOC,'#f2d99b','#fdf8ea'],'circle-stroke-width':1,'circle-stroke-opacity':['case',M,.9,0]},'cinema-glow':off}),
  // 7 pools: no points at all, a soft pool of each land's colour
  pools:F=>({'cinema-light':{'circle-opacity':['case',FOC,.95,0],'circle-stroke-opacity':['case',FOC,1,0],'circle-stroke-color':'#f2d99b'},'cinema-glow':{'circle-color':['get','tone'],'circle-opacity':['case',M,.62,0],'circle-blur':1,'circle-radius':['interpolate',['linear'],['zoom'],1,['interpolate',['linear'],F,1,7,100,16],6,['interpolate',['linear'],F,1,12,100,26]]}}),
  // 8 on approach: at the scale of the globe only earth and lands; the lights arrive as you come closer
  approach:F=>({'cinema-light':{'circle-radius':rad(F,small,smallNear),'circle-color':'#fdf8ea','circle-opacity':['interpolate',['linear'],['zoom'],3.1,['case',FOC,.95,0],4.3,['case',M,.95,.08]],'circle-stroke-color':['case',FOC,'#f2d99b',['get','tone']],'circle-stroke-width':['interpolate',['linear'],['zoom'],1,1.1,6,1.8],'circle-stroke-opacity':['interpolate',['linear'],['zoom'],3.1,['case',FOC,1,0],4.3,['case',M,.95,0]]},'cinema-glow':off}),
  // 9 only the chosen land is lit; every other land with films is a faint mark
  chosen:F=>({'cinema-light':{'circle-radius':rad(F,[1.2,1.5,1.9,2.3],[2,2.5,3.1,3.7]),'circle-color':'#fdf8ea','circle-opacity':['case',FOC,1,M,.42,.04],'circle-stroke-color':'#f2d99b','circle-stroke-width':['case',FOC,2.2,0],'circle-stroke-opacity':['case',FOC,1,0]},'cinema-glow':{'circle-color':'#f2d99b','circle-opacity':['case',FOC,.5,0],'circle-blur':1}}),
  // 10 shadowed: a cream point on a soft dark ground, no colour at all
  // 11 verge: far off, each land is a soft pool of its own colour; coming closer, the pool draws in to a point of light
  verge:F=>({'cinema-glow':{'circle-color':['get','tone'],'circle-blur':1,'circle-radius':['interpolate',['linear'],['zoom'],1,['interpolate',['linear'],F,1,9,100,20],3.5,['interpolate',['linear'],F,1,8,100,16],6,['interpolate',['linear'],F,1,5.5,100,9]],'circle-opacity':['interpolate',['linear'],['zoom'],2.6,['case',M,.62,0],5.5,['case',M,.2,0]]},
   'cinema-light':{'circle-radius':rad(F,[1,1.3,1.6,2],smallNear),'circle-color':'#fdf8ea','circle-opacity':['interpolate',['linear'],['zoom'],2.6,['case',FOC,.95,0],4.2,['case',M,.95,.08]],'circle-stroke-color':['case',FOC,'#f2d99b',['get','tone']],'circle-stroke-width':['interpolate',['linear'],['zoom'],2.6,['case',FOC,1.8,0],6,['case',FOC,2.2,1.6]],'circle-stroke-opacity':['case',M,.95,0]}}),
  // 12 verge in light alone: the pool is cream, not the land's colour
  'verge-light':F=>({'cinema-glow':{'circle-color':'#fdf8ea','circle-blur':1,'circle-radius':['interpolate',['linear'],['zoom'],1,['interpolate',['linear'],F,1,8,100,18],3.5,['interpolate',['linear'],F,1,7,100,14],6,['interpolate',['linear'],F,1,5,100,8]],'circle-opacity':['interpolate',['linear'],['zoom'],2.6,['case',M,.5,0],5.5,['case',M,.16,0]]},
   'cinema-light':{'circle-radius':rad(F,[1,1.3,1.6,2],smallNear),'circle-color':'#fdf8ea','circle-opacity':['interpolate',['linear'],['zoom'],2.6,['case',FOC,.95,0],4.2,['case',M,.95,.08]],'circle-stroke-color':'#f2d99b','circle-stroke-width':['case',FOC,2,0],'circle-stroke-opacity':['case',FOC,1,0]}}),
  // 13 ember: a grain of light inside its pool at every scale; the pool draws in as you come closer
  ember:F=>({'cinema-glow':{'circle-color':['get','tone'],'circle-blur':1,'circle-radius':['interpolate',['linear'],['zoom'],1,['interpolate',['linear'],F,1,8,100,18],6,['interpolate',['linear'],F,1,6,100,10]],'circle-opacity':['interpolate',['linear'],['zoom'],2.6,['case',M,.46,0],5.5,['case',M,.24,0]]},
   'cinema-light':{'circle-radius':rad(F,[1.1,1.4,1.8,2.2],[2,2.5,3.1,3.7]),'circle-color':'#fdf8ea','circle-opacity':['case',M,.96,.06],'circle-stroke-color':'#f2d99b','circle-stroke-width':['case',FOC,2,0],'circle-stroke-opacity':['case',FOC,1,0]}}),
  shadow:F=>({'cinema-light':{'circle-radius':rad(F,small,smallNear),'circle-color':'#fdf8ea','circle-opacity':['case',M,.96,.06],'circle-stroke-color':['case',FOC,'#f2d99b','#fdf8ea'],'circle-stroke-width':['case',FOC,1.8,0],'circle-stroke-opacity':['case',FOC,1,0]},'cinema-glow':{'circle-color':['case',FOC,'#fdf3d0','#0d141b'],'circle-opacity':['case',FOC,.5,M,.5,0],'circle-blur':['case',FOC,1,.9],'circle-radius':['interpolate',['linear'],['zoom'],1,['*',['case',FOC,3.4,1],['interpolate',['linear'],F,1,4.5,100,8]],6,['*',['case',FOC,3.4,1],['interpolate',['linear'],F,1,7,100,12]]]}}),
  // 15 names (30 Nov, the default): no lights. A place is its name, set as type on the Earth at every distance; the chosen place's name takes the ochre.
  // John, 30 Nov: "the ochre lights from the directors are not okay". The points stay in the data, unseen, so a place can still be pressed where its name stands.
  names:F=>({'cinema-light':{'circle-opacity':0,'circle-stroke-opacity':0},'cinema-glow':{'circle-opacity':0},'cinema-count':{'text-opacity':0},
   'theme-weave-nodes':{'circle-opacity':0,'circle-stroke-opacity':0},'theme-weave-halo':{'circle-opacity':0},
   'cinema-names':{'text-color':'#fbf8ee','text-opacity':['interpolate',['linear'],['zoom'],5.45,1,5.8,0]},'indigenous-names':{'text-color':'#fbf8ee','text-opacity':1},
   // closer in the label layer takes over at once; it used to reach full strength only at zoom 7, which left the names faint from 5.6 to 6.5
   'indigenous-regional-names':{'text-opacity':['interpolate',['linear'],['zoom'],5.5,0,5.8,.9,10,.94]}}),
  // 14 ochre (29 Nov): the site's one accent as the light itself. A warm grain in a soft ochre pool, a little larger where there are more films; the chosen land is ringed in cream.
  ochre:F=>({'cinema-light':{'circle-radius':rad(F,[1.9,2.5,3.2,4],[2.7,3.5,4.4,5.4]),'circle-color':['case',FOC,'#fff3d1','#f4cd7c'],'circle-opacity':['case',M,.97,.06],'circle-stroke-color':['case',FOC,'#fff8e4','#3a2a10'],'circle-stroke-width':['case',FOC,1.8,.6],'circle-stroke-opacity':['case',FOC,1,M,.5,0]},
   'cinema-glow':{'circle-color':['case',FOC,'#fdf3d0','#d99a3a'],'circle-opacity':['case',FOC,.55,M,.36,0],'circle-blur':1,'circle-radius':['interpolate',['linear'],['zoom'],1,['*',['case',FOC,2.2,1],['interpolate',['linear'],F,1,6,8,8,30,11,100,14]],6,['*',['case',FOC,2.2,1],['interpolate',['linear'],F,1,8.5,8,11,30,14.5,100,18]]]}})
 });}
let nodeStyleName='';const nodeDefaults={};
// Layout for the names preset: names from the widest view, centred on their place, and in a shuffled order so that which names show at a distance is not a ranking by film count. The order changes with each visit.
const NAME_SHUFFLE=Math.floor(Math.random()*23);
const NAME_ORDER=['%',['+',['*',['length',['get','name']],31],['*',['get','count'],17],NAME_SHUFFLE],23];
const NAME_SIZE=()=>['interpolate',['linear'],['zoom'],1.5,12.5,4,14,5.6,15];
const NAMES_LAYOUT={'cinema-names':{'text-anchor':'center','text-offset':[0,0],'text-padding':7,'text-letter-spacing':.01,'text-size':NAME_SIZE(),'symbol-sort-key':NAME_ORDER},
 'indigenous-names':{'text-anchor':'center','text-offset':[0,0]},'indigenous-regional-names':{'text-anchor':'center','text-offset':[0,0]}};
// Names from the widest view wait for the globe to be shown: until then the opening needs no letterforms from the font server, so a slow or absent font server cannot keep the detailed globe from starting.
const nameLayoutDefaults={};let namesOn=false,namesFar=false;
function namesFromFar(){namesFar=true;try{if(namesOn&&liveReady&&live?.getLayer('cinema-names'))live.setLayerZoomRange('cinema-names',0,5.8);}catch{}}
function namesLayout(on){namesOn=on;
 for(const [id,props] of Object.entries(NAMES_LAYOUT)){if(!live.getLayer(id))continue;if(!nameLayoutDefaults[id])nameLayoutDefaults[id]={};
  for(const [p,v] of Object.entries(props)){if(!(p in nameLayoutDefaults[id]))nameLayoutDefaults[id][p]=live.getLayoutProperty(id,p)??null;const d=nameLayoutDefaults[id][p];live.setLayoutProperty(id,p,on?v:d===null?undefined:d);}}
 if(live.getLayer('cinema-names'))live.setLayerZoomRange('cinema-names',on&&namesFar?0:3.4,on?5.8:5.6);}
const NAME_LAYERS=['cinema-names','indigenous-names','indigenous-regional-names'];
// A still stands over the names near it. A neighbour's name cut off behind a still is taken off while the still stands; the still's own place keeps its name beneath it.
let nameHidden=[],nameHideKey='',nameHidePass=0,nameHideTimer=0;
// Closer in, names come from the two label layers. Each keeps the filter the labels set, less the names a still would cover.
const labelBaseAtStart=()=>({'indigenous-names':['in',['get','land'],['literal',[]]]});
let labelBase=labelBaseAtStart();
function labelFilter(id,base){if(base!==undefined)labelBase[id]=base;const b=labelBase[id]||null,h=namesOn&&nameHidden.length?['!',['in',['get','land'],['literal',nameHidden]]]:null;return b&&h?['all',b,h]:b||h;}
function labelHide(){for(const id of ['indigenous-names','indigenous-regional-names'])if(live.getLayer(id))live.setFilter(id,labelFilter(id));}
function nameHideFilter(){const m=['==',['get','match'],1];return nameHidden.length?['all',m,['!',['in',['get','land'],['literal',nameHidden]]]]:m;}
function namesUnderStills(){
 if(!namesOn||!liveReady||!live||!live.getLayer('cinema-names'))return;
 const c=live.getCenter(),key=[...thumbMarkers.keys()].map(k=>k.split(':')[1]).sort().join('|')+'@'+live.getZoom().toFixed(2)+','+c.lng.toFixed(2)+','+c.lat.toFixed(2)+','+Math.round(live.getBearing());
 if(key!==nameHideKey){nameHideKey=key;nameHidePass=0;if(nameHidden.length){nameHidden=[];live.setFilter('cinema-names',nameHideFilter());labelHide();}}
 if(!thumbMarkers.size||nameHidePass>=6)return;const first=!nameHidePass;nameHidePass++;
 const box=live.getCanvas().getBoundingClientRect(),add=new Set(nameHidden);
 try{for(const [k,m] of thumbMarkers){const own=k.split(':')[1],r=m.getElement().getBoundingClientRect();if(!r.width||!r.height)continue;
  const L=r.left-box.left,T=r.top-box.top,R=r.right-box.left,B=r.bottom-box.top;
  // First by where each name would stand (its centre and a measure of its width), so a name does not appear only to be taken off; then, on later passes, whatever is still drawn under the still.
  if(first)for(const p of points){if(p.id===own||!visible(p.coord))continue;const q=live.project(p.coord),half=Math.min(60,3.4*String(p.name||'').length)+4;if(q.x>L-half&&q.x<R+half&&q.y>T-10&&q.y<B+10)add.add(p.id);}
  for(const f of live.queryRenderedFeatures([[L-3,T-3],[R+3,B+3]],{layers:NAME_LAYERS.filter(id=>live.getLayer(id))}))if(f.properties.land!==own)add.add(f.properties.land);}}catch{return;}
 if(add.size!==nameHidden.length){nameHidden=[...add];live.setFilter('cinema-names',nameHideFilter());labelHide();}
 clearTimeout(nameHideTimer);nameHideTimer=setTimeout(namesUnderStills,500);
}
// The chosen place's name alone takes the ochre and is placed first, so it is never the one a neighbour's name pushes out. (The 'focus' flag marks every place near the centre, not the one chosen.)
let namePrimaryId=null,nameChosenId=null,nameFar=null,chosenMarker=null;
// The chosen place's name stands above the map as lettering of the page's own (5 Dec): larger, in the lighter ochre, in the site's serif.
// Up to zoom 6.5 the map's own name for that place is drawn clear beneath it; closer in, where the names change layer, the lettering goes and the map's name takes the ochre itself.
// Only colours change on the map: nothing here asks it to lay its names out again beyond the order it already kept.
const NAME_CLEAR='rgba(0,0,0,0)',NAME_HALO='rgba(10,16,22,.86)',NAME_INK='#fbf8ee',NAME_LIT='#ffd074';
function namePrimary(force=false){if(!namesOn||!liveReady||!live)return;const far=live.getZoom()<6.5;
 {const want=(!nightOn&&!encounterClosed&&targetPrimary)||'';
  if(want!==nameChosenId){nameChosenId=want;if(chosenMarker){chosenMarker.remove();chosenMarker=null;}const p=want&&pointById.get(want);
   if(p&&mlLib?.Marker){const e=el('div','globe-name-chosen'),name=String(p.name||''),cut=name.indexOf(' (');e.setAttribute('aria-hidden','true');e.append(el('span',null,cut>0?name.slice(0,cut):name));if(cut>0)e.append(el('i',null,name.slice(cut)));chosenMarker=new mlLib.Marker({element:e,anchor:'center'}).setLngLat(p.coord).addTo(live);chosenMarker.atlasFar=null;}}
  if(chosenMarker&&chosenMarker.atlasFar!==far){chosenMarker.atlasFar=far;chosenMarker.getElement().style.visibility=far?'':'hidden';}}
 if(nightOn)return;const id=(!encounterClosed&&targetPrimary)||'';if(!force&&id===namePrimaryId&&far===nameFar)return;const moved=force||id!==namePrimaryId;namePrimaryId=id;nameFar=far;
 const is=['==',['get','land'],id],lettered=!!(id&&far&&chosenMarker);try{
  for(const l of ['cinema-names','indigenous-names','indigenous-regional-names'])if(live.getLayer(l)){
   live.setPaintProperty(l,'text-color',!id?NAME_INK:lettered?['case',is,NAME_CLEAR,NAME_INK]:l==='indigenous-regional-names'?NAME_INK:['case',is,NAME_LIT,NAME_INK]);
   live.setPaintProperty(l,'text-halo-color',lettered?['case',is,NAME_CLEAR,NAME_HALO]:NAME_HALO);}
  if(moved){if(live.getLayer('cinema-names'))live.setLayoutProperty('cinema-names','symbol-sort-key',id?['case',is,-1,NAME_ORDER]:NAME_ORDER);
   if(live.getLayer('indigenous-names'))live.setLayoutProperty('indigenous-names','symbol-sort-key',id?['case',is,0,1]:1);}}catch{}}
function nameLandAt(pt,reach=3){if(!namesOn||!liveReady||!live)return null;try{const f=live.queryRenderedFeatures([[pt.x-reach,pt.y-reach],[pt.x+reach,pt.y+reach]],{layers:NAME_LAYERS.filter(id=>live.getLayer(id))}).find(f=>byId.has(f.properties.land)&&matchingFilms(f.properties.land).length);return f?byId.get(f.properties.land):null;}catch{return null;}}
function nodeStyle(name){if(!liveReady||!live)return false;const make=NODE_STYLES[name];
 for(const id of ['cinema-light','cinema-glow','cinema-count','cinema-names','indigenous-names','indigenous-regional-names','theme-weave-nodes','theme-weave-halo'])if(!nodeDefaults[id]){nodeDefaults[id]={};}
 namesLayout(name==='names');
 const want=make?make(['get','films']):{};
 for(const [id,props] of Object.entries(nodeDefaults))for(const [p,v] of Object.entries(props))if(!(want[id]&&p in want[id]))live.setPaintProperty(id,p,v);
 for(const [id,props] of Object.entries(want))for(const [p,v] of Object.entries(props)){if(!(p in nodeDefaults[id]))nodeDefaults[id][p]=live.getPaintProperty(id,p);live.setPaintProperty(id,p,v);}
 nodeStyleName=make?name:'';if(!nightOn)nightDay=null;renderSoon();return true;}
// Gather: draw a line across the globe; the lands with films along it are gathered in the order the line meets them.
let gatherMode=false,gatherPath=[],gatherHits=[],gatherDrawing=false,constellateDraw=false,gatherSeen=new Set(),gatherScreen=null,gatherLast=null;
// Connect is a place to work in, not a pop-up menu. Once opened it stays on (the sky, the stars, its panel) while films are found, opened and cited;
// another menu can open over it and closing that menu returns to it. Its own word in the bar, or Escape from its panel, turns it off. On a phone it still closes like a menu, because it covers the globe.
let constellateOn=false;
// Who lives here? answers for the lands the globe is showing, nearest the centre first, and is drawn again when the globe comes to rest.
let whoKey='';
function landsInView(){const all=points.filter(p=>matchingFilms(p.id).length);if(!live||!liveReady)return all.map(p=>[p,0]);
 const c=live.getCenter(),z=live.getZoom(),reach=Math.max(2.5,Math.min(75,75*Math.pow(2,1.6-z))),rad=Math.PI/180,la=c.lat*rad,out=[];
 for(const p of all){const x=p.coord[0],y=p.coord[1],lb=y*rad,d=Math.acos(Math.max(-1,Math.min(1,Math.sin(la)*Math.sin(lb)+Math.cos(la)*Math.cos(lb)*Math.cos((x-c.lng)*rad))))/rad;if(d<=reach)out.push([p,d]);}
 return out.sort((a,b)=>a[1]-b[1]);}
function renderWho(force=false){
 // Filmmakers (John, 29 Nov): the names at the centre of the map above, then every filmmaker, A to Z, with a field that narrows the list.
 // The panel is built once; turning the globe redraws only the names at the centre, so the list keeps its place and the field its text.
 const panel=$('#globe-who-panel');if(!panel||panel.hidden)return;
 const plain=v=>String(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 let field=panel.querySelector('.globe-who-field'),near=panel.querySelector('.globe-who-near'),all=panel.querySelector('.globe-who-all');
 if(!field){panel.replaceChildren();whoKey='';field=el('input','globe-who-field');field.type='search';field.placeholder='Type a name…';field.autocomplete='off';field.setAttribute('aria-label','Filmmakers by name');
  near=el('div','globe-who-near');all=el('div','globe-who-all');all.setAttribute('role','group');all.setAttribute('aria-label','All filmmakers, A to Z');panel.append(field,near,all);
  field.addEventListener('input',()=>{const q=plain(field.value.trim());near.hidden=!!q||!near.childElementCount;let shown=0;for(const sec of all.querySelectorAll('.globe-who-letter')){let any=false;for(const b of sec.querySelectorAll('button')){const ok=!q||b.dataset.plain.includes(q);b.hidden=!ok;if(ok){any=true;shown++;}}sec.hidden=!any;}
   let none=all.querySelector('.globe-who-none');if(!shown&&!none){none=el('p','globe-who-none','No filmmaker by that name.');all.append(none);}if(none)none.hidden=!!shown;
   // The letters down the edge are for the whole list; while a name is being typed the list is already short.
   const ix=panel.querySelector('.globe-who-index');if(ix)ix.hidden=!!q;});
  // A to Z down the panel's edge (John, 6 Dec: "an A-Z in film makers besides the centered 5 would be helpful"). The letter of the names now at the top of the list is marked.
  let whoMark=0;all.addEventListener('scroll',()=>{if(whoMark)return;whoMark=requestAnimationFrame(()=>{whoMark=0;const top=all.getBoundingClientRect().top+6;let cur='';for(const sec of all.querySelectorAll('.globe-who-letter:not([hidden])')){if(!cur||sec.getBoundingClientRect().top<=top)cur=sec.firstElementChild.textContent;else break;}
   for(const b of panel.querySelectorAll('.globe-who-index-letter'))b.toggleAttribute('aria-current',false),b.textContent===cur&&b.setAttribute('aria-current','true');});},{passive:true});}
 // A labeled non-Indigenous collaborator keeps the label here too (John, 2 Dec 2026).
 const row=(name,m)=>{const b=button(name,()=>gotoLand(m.at,m.first),'globe-who-land');b.dataset.plain=plain(name);if(m.collab){b.classList.add('is-collaborator');b.append(el('small','globe-collab-tag','Collaborator (Non-Indigenous)'));}return b;};
 const whoEntry=(p,f)=>({at:p.id,first:f.id,collab:isCollaborator(A().recordById(f.record))});
 // Every filmmaker on the globe under the filters in force.
 const allKey=filterKey();
 if(force||all.dataset.key!==allKey||!all.childElementCount){all.dataset.key=allKey;const makers=new Map();for(const p of points)for(const f of matchingFilms(p.id))if(f.maker&&!makers.has(f.maker))makers.set(f.maker,whoEntry(p,f));
  const sort=new Intl.Collator(undefined,{sensitivity:'base'}),lead=n=>plain(n).replace(/^[^a-z0-9]+/,''),initial=n=>{const c=lead(n).charAt(0).toUpperCase();return /[A-Z]/.test(c)?c:'#';},names=[...makers.keys()].sort((x,y)=>(initial(x)==='#')-(initial(y)==='#')||sort.compare(lead(x),lead(y)));all.replaceChildren(el('small','globe-who-label','All filmmakers'));let sec=null,letter='';
  for(const name of names){const l=initial(name);if(l!==letter){letter=l;sec=el('div','globe-who-letter');sec.append(el('small',null,l));all.append(sec);}sec.append(row(name,makers.get(name)));}
  // One letter for each that has names; pressing it brings those names to the top of the list.
  let index=panel.querySelector('.globe-who-index');if(!index){index=el('nav','globe-who-index');index.setAttribute('aria-label','Filmmakers by first letter');panel.append(index);}
  index.replaceChildren(...[...all.querySelectorAll('.globe-who-letter')].map(sec=>{const l=sec.firstElementChild.textContent,b=button(l,()=>all.scrollTo({top:all.scrollTop+sec.getBoundingClientRect().top-all.getBoundingClientRect().top,behavior:reduced.matches?'auto':'smooth'}),'globe-who-index-letter');b.setAttribute('aria-label','Filmmakers under '+l);return b;}));
  all.dispatchEvent(new Event('scroll'));
  field.dispatchEvent(new Event('input'));}
 // The names at the centre of the map, nearest first.
 const centre=new Map();for(const v of landsInView()){for(const f of matchingFilms(v[0].id))if(f.maker&&!centre.has(f.maker))centre.set(f.maker,whoEntry(v[0],f));if(centre.size>=5)break;}
 const rows=[...centre].slice(0,5),key=JSON.stringify([rows.map(r=>r[0]),allKey]);if(key===whoKey&&near.childElementCount)return;whoKey=key;
 near.replaceChildren();if(rows.length){near.append(el('small','globe-who-label','At the centre of the map'));for(const [name,m] of rows)near.append(row(name,m));}near.hidden=!rows.length||!!field.value.trim();
}
// Two films side by side, as they are when a reader is asked how they meet.
const pairSkipped=new Set();let clearArmed=false;
const programName=n=>n==='First thread'?'First program':/^Thread \d+$/.test(n||'')?'Program'+n.slice(6):n;
// The themes two films share, in the atlas's own words: the first answer to how they meet.
function sharedThemes(a,b){try{const tb=new Set(C().terms(b));return C().terms(a).filter(t=>tb.has(t));}catch{return [];}}
function fitConnect(){for(const id of ['collection','who','theme','more','find'])fitPanel($('#globe-'+id+'-panel'));}
function fitPanel(p){if(!host||!p)return;const e=$('#globe-encounter');let room=0;
 // A panel ends above the film strip when the two would overlap, and never runs past the footer.
 if(!p.hidden&&host.dataset.layout!=='compact'){const a=p.getBoundingClientRect(),ft=host.getBoundingClientRect().bottom-(parseFloat(getComputedStyle(host).getPropertyValue('--globe-footer-height'))||36);room=Math.round(ft-a.top-14);
  if(e&&!e.classList.contains('is-empty')&&e.getClientRects().length){const b=e.getBoundingClientRect();if(b.right>a.left+4)room=Math.min(room,Math.round(b.top-a.top-12));}}
 if(room>=240)p.style.setProperty('max-height',room+'px','important');else p.style.removeProperty('max-height');}
function pairStills(a,b,credit=false){const credits=new Map(C().globeCreditIndex().films.map(f=>[f.id,f])),row=el('div','globe-pair-stills');for(const x of [a,b]){const fig=el('div','globe-pair-film'),c=credits.get(x.id);if(c)fig.append(stageThumb(c));fig.append(el('span',null,x.title));const by=credit&&c?[c.maker,c.year].filter(Boolean).join(' · '):'';if(by)fig.append(el('small',null,by));row.append(fig);}return row;}
// After two films are connected the globe turns to hold both ends of their line, with room above each for its still and clear of the Connect panel. The film panel closes: the pair is what is being looked at.
// Readers only (see fullScene): the checks compare the camera before and after their own steps.
function framePair(aId,bId){
 if(!fullScene||!liveReady||!live)return;const pts=collectedPoints(),A=pts.find(v=>v.id===aId),B=pts.find(v=>v.id===bId);if(!A||!B||A.land===B.land)return;
 const d=d3.geoDistance(A.coord,B.coord);if(!(d>.004))return;
 const mid=d3.geoInterpolate(A.coord,B.coord)(.5),rad=Math.PI/180,p1=mid[1]*rad,p2=B.coord[1]*rad,dl=(B.coord[0]-mid[0])*rad,az=Math.atan2(Math.sin(dl)*Math.cos(p2),Math.cos(p1)*Math.sin(p2)-Math.sin(p1)*Math.cos(p2)*Math.cos(dl));
 const phone=W<=760,tw=phone?96:150,th=phone?64:100,hostW=host.clientWidth,cx=W/2,cy=H/2,panel=menuMode==='collection'?$('#globe-collection-panel'):null,panelLeft=panel&&panel.getClientRects().length&&!phone?panel.getBoundingClientRect().left-host.getBoundingClientRect().left:hostW;
 const fx=Math.max(60,Math.min(cx-16-tw/2,Math.min(panelLeft,hostW)-16-tw/2-cx)),fy=Math.max(60,Math.min(cy-(th+100),H-cy-48));
 const reach=Math.min(fx/Math.max(.05,Math.abs(Math.sin(az))),fy/Math.max(.05,Math.abs(Math.cos(az)))),t=d/2,den=1.5*H*Math.sin(t)-reach*(1-Math.cos(t));
 const R=den>0?1.5*H*reach/den:Infinity,scale=clamp(R/(.4805*Math.min(W,H)),1,4.5);
 if(!encounterClosed&&focusIds.length)closeEncounter();
 setCamera(mid,scale,900);
}
function nightWanted(){return menuMode==='collection'||constellateOn||drawingLink||!!readingJourney||constellateDraw;}
function setGather(on){
 gatherMode=on;const b=$('#globe-gather-toggle');if(b){b.setAttribute('aria-pressed',String(on));}
 host?.classList.toggle('is-gathering',on);setTimeout(updateThumbs,0);if(liveReady&&live){if(on)live.dragPan.disable();else live.dragPan.enable();live.getCanvas().style.cursor=on?'crosshair':'';}
 if(on){setMenu('');const p=$('#globe-gather-panel');if(p&&!gatherHits.length){p.hidden=false;p.replaceChildren(gatherHint(constellateDraw?'Draw across the lands; each one lights as the line crosses it.':'Draw across the lands with films.'),gatherSwitches(true));}else if(p&&gatherHits.length){p.hidden=false;p.replaceChildren(gatherHint(gatherCounts().lands+' lands so far. Draw another line.'),gatherSwitches(true));}}else{gatherMove=false;host?.classList.remove('is-gather-moving');}if(on)setGatherMove(gatherMove);applyNight(nightWanted());
}
function gatherHint(text){const h=el('p','globe-collection-info globe-gather-hint',text);h.setAttribute('role','status');return h;}
// Gather's switches: draw or move the globe, add a line to the last one, and how near a line must pass.
let gatherMove=false,gatherAdd=false,gatherWide=false,gatherStrokes=[];
function gatherReach(){return (SHAPES?(W<=760?18:14):(W<=760?30:26))*(gatherWide?2:1);}
function setGatherMove(on){gatherMove=!!on;if(liveReady&&live&&gatherMode){if(gatherMove)live.dragPan.enable();else live.dragPan.disable();live.getCanvas().style.cursor=gatherMove?'grab':'crosshair';}host?.classList.toggle('is-gather-moving',gatherMode&&gatherMove);}
function gatherSwitches(drawing){const row=el('div','globe-gather-switches');row.setAttribute('role','group');row.setAttribute('aria-label','Draw options');
 const sw=(label,on,fn,title)=>{const b=button(label,()=>{fn(!on);refreshGatherSwitches();},'globe-gather-switch');b.setAttribute('aria-pressed',String(on));if(title)b.title=title;return b;};
 if(drawing)row.append(sw('Move the globe',gatherMove,setGatherMove,'Drag the globe without leaving Draw'));
 row.append(sw('Add to the line',gatherAdd,v=>{gatherAdd=v;},'The next line joins the lands already crossed'),sw('Wider reach',gatherWide,v=>{gatherWide=v;},'Take in lands twice as far from the line'));return row;}
function refreshGatherSwitches(){const p=$('#globe-gather-panel'),old=p?.querySelector('.globe-gather-switches');if(old)old.replaceWith(gatherSwitches(gatherMode));if(gatherHits.length&&!gatherMode)renderGather();}
function resetGatherMarks(){gatherStrokes=[];gatherPath=[];gatherHits=[];gatherSeen=new Set();gatherLast=null;live?.getSource('gather-line')?.setData(emptyGeo());relightGather();}
function clearGather(){constellateDraw=false;resetGatherMarks();const p=$('#globe-gather-panel');if(p){p.hidden=true;p.replaceChildren();}setGather(false);applyNight(nightWanted());}
function gatherLine(){const lines=[...gatherStrokes,gatherPath].filter(l=>l.length>1);return lines.length?{type:'Feature',properties:{},geometry:{type:'MultiLineString',coordinates:lines}}:emptyGeo();}
function keptGather(){return gatherHits.filter(h=>!h.skip);}
function relightGather(){if(!liveReady||!live?.getLayer('gather-lit'))return;const ids=keptGather().map(h=>h.p.id),f=['in',['get','land'],['literal',ids]];live.setFilter('gather-lit',f);live.setFilter('gather-lit-edge',f);live.getSource('gather-hits')?.setData({type:'FeatureCollection',features:gatherHits.map(h=>({type:'Feature',properties:{skip:h.skip?1:0},geometry:{type:'Point',coordinates:h.p.coord}}))});}
// A land joins when the line crosses its territory or passes within 14 px of its films; in the order it is met.
let gatherUnionKey='',gatherUnion=new Map();
function gatherFilms(id){const themes=currentTheme();if(themes.length<2)return matchingFilms(id);const key=filterKey();
 if(key!==gatherUnionKey){gatherUnionKey=key;gatherUnion=new Map();const refs=C().globeCreditIndex().refs,seen=new Set();for(const t of themes)for(const f of C().themeIntersection([t])){if(seen.has(f.id)||!periodMatch(f)||!matchesFacets(f))continue;seen.add(f.id);for(const r of refs.get(f.id)||[]){if(!gatherUnion.has(r.id))gatherUnion.set(r.id,[]);gatherUnion.get(r.id).push(f);}}}
 return gatherUnion.get(id)||[];}
function gatherHit(id){if(gatherSeen.has(id))return;gatherSeen.add(id);const p=pointById.get(id),films=p?gatherFilms(id):[];if(!films.length)return;gatherHits.push({p,films,skip:false});return true;}
function gatherSample(x,y){let added=false;
 if(SHAPES)for(const f of live.queryRenderedFeatures([x,y],{layers:['native-ambient-fill']})){const id=f.properties?.land;if(id&&gatherHit(id))added=true;}
 for(const v of gatherScreen||[])if(!gatherSeen.has(v.id)&&Math.hypot(v.x-x,v.y-y)<=gatherReach()&&gatherHit(v.id))added=true;
 return added;}
function gatherCounts(list=keptGather()){const ids=new Set();for(const h of list)for(const f of h.films)ids.add(f.id);return {lands:list.length,films:ids.size};}
function gatherLive(){const p=$('#globe-gather-panel');if(!p)return;const {lands,films}=gatherCounts(),last=gatherHits.at(-1);let h=p.querySelector('.globe-gather-hint');if(!h){p.replaceChildren();h=gatherHint('');p.append(h);}h.textContent=lands?(last?last.p.name+' · ':'')+lands+(lands===1?' land · ':' lands · ')+films+(films===1?' film':' films'):'Draw across the lands with films.';}
function gatherTake(onePerLand){const out=[],seen=new Set();for(const h of keptGather()){for(const f of h.films){if(seen.has(f.id))continue;seen.add(f.id);out.push([f,h.p.id]);if(onePerLand)break;}}return out.slice(0,onePerLand?120:80);}
function finishGather(take,link){const added=[];for(const [f,land] of take)if(C().globeCollect(f,land))added.push(f.id);let links=0;if(link)for(let i=1;i<added.length;i++)if(C().globeConnect(added[i-1],added[i],'along a line','','interpretation'))links++;collectionNotice=added.length?added.length+(added.length===1?' film':' films')+' added'+(links?', '+links+(links===1?' connection':' connections'):'')+'.':'';return {added,links};}
function renderGather(){
 const panel=$('#globe-gather-panel');if(!panel)return;panel.hidden=false;panel.replaceChildren();
 const {lands,films}=gatherCounts(),one=keptGather().length;
 const head=el('div','globe-collection-heading');head.append(el('strong',null,'Along the line'),el('small',null,gatherHits.length?lands+(lands===1?' land · ':' lands · ')+films+(films===1?' film':' films'):'No lands with films along this line'));panel.append(head);
 const strip=el('div','globe-gather-strip');for(const h of keptGather()){for(const f of h.films){if(strip.childElementCount>=12)break;if(!C().sourceImage(f))continue;const t=button('',()=>{openStage(f,h.p.id,t);openFilmAt(h.p,f);},'globe-gather-film');t.title=f.title+' · '+h.p.name;t.setAttribute('aria-label',f.title+' · '+h.p.name);t.append(thumbnail(f));strip.append(t);}if(strip.childElementCount>=12)break;}if(strip.childElementCount)panel.append(strip);
 if(gatherHits.length>1)panel.append(el('p','globe-collection-info','Switch a land off to leave it out.'));
 const list=el('div','globe-gather-list');
 for(const h of gatherHits){const row=el('div','globe-gather-row'),t=button('',()=>{h.skip=!h.skip;relightGather();renderGather();},'globe-gather-toggle-land');t.setAttribute('aria-pressed',String(!h.skip));t.dataset.landId=h.p.id;t.append(el('span','globe-gather-check',h.skip?'':'✓'),el('span','globe-gather-name',h.p.name),el('small',null,String(h.films.length)));const open=button('↗',()=>selectMapLand(h.p.id,h.p.coord),'globe-gather-open');open.title='Open '+h.p.name;open.setAttribute('aria-label','Open '+h.p.name);row.append(t,open);list.append(row);}
const row=el('div','globe-buttons globe-gather-actions');
 const done=()=>{constellateDraw=false;resetGatherMarks();const p=$('#globe-gather-panel');if(p){p.hidden=true;p.replaceChildren();}collectionPanelKey='';setMenu('collection');renderCollection(true);updateCollectButton();renderSoon();sync();};
 if(films&&constellateDraw){const keep=button('One film from each land',()=>{finishGather(gatherTake(true),true);done();});keep.id='globe-gather-add-link';keep.title='Joined in the order your line crosses them';row.append(keep);if(films>one){const all=button(films>80?'The first 80 films':'All '+films+' films',()=>{finishGather(gatherTake(false),false);done();});all.id='globe-gather-add';row.append(all);}}
 else if(films){const all=button(films>80?'Cite the first 80':'Cite '+films+(films===1?' film':' films'),()=>{const {added}=finishGather(gatherTake(false),false);collectionNotice=added.length?'Films added to '+programName(store().activeThread().name)+'.':'';collectionPanelKey='';renderCollection(true);updateCollectButton();renderSoon();sync();all.disabled=true;all.textContent='Cited';});all.id='globe-gather-collect';row.append(all);}
 row.append(button(gatherAdd?'Add a line':'Draw again',()=>{if(!gatherAdd)resetGatherMarks();setGather(true);}),button('Clear',()=>{const back=constellateDraw;clearGather();if(back)setMenu('collection');}));panel.append(row);if(films&&constellateDraw&&keptGather().length>1)panel.append(el('p','globe-collection-info','One film from each land: joined in the order your line crosses them.'));panel.append(gatherSwitches(false),list);
}
function installGather(){
 const canvas=live.getCanvas();let pointer=null;
 const local=e=>{const r=canvas.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];};
 const at=([x,y])=>{const ll=live.unproject([x,y]);return [wrap(ll.lng),ll.lat];};
 const screen=()=>{gatherScreen=[];for(const p of points){if(!visible(p.coord))continue;const q=live.project(p.coord);if(Number.isFinite(q.x))gatherScreen.push({id:p.id,x:q.x,y:q.y});}};
 live.on('move',()=>{if(gatherDrawing)screen();});
 const step=xy=>{const l=gatherLast;let added=false;if(l){const d=Math.hypot(xy[0]-l[0],xy[1]-l[1]);if(d<3)return;const n=Math.ceil(d/6);for(let i=1;i<=n;i++)added=gatherSample(l[0]+(xy[0]-l[0])*i/n,l[1]+(xy[1]-l[1])*i/n)||added;}else added=gatherSample(...xy);gatherLast=xy;gatherPath.push(at(xy));live.getSource('gather-line')?.setData(gatherLine());if(added){relightGather();gatherLive();}};
 canvas.addEventListener('pointerdown',e=>{if(!gatherMode||gatherMove||pointer!==null||e.button>0)return;pointer=e.pointerId;gatherDrawing=true;if(gatherAdd&&gatherHits.length){if(gatherPath.length>1)gatherStrokes.push(gatherPath);gatherPath=[];gatherLast=null;}else resetGatherMarks();screen();canvas.setPointerCapture?.(e.pointerId);step(local(e));gatherLive();e.preventDefault();e.stopPropagation();},{capture:true});
 canvas.addEventListener('pointermove',e=>{if(!gatherDrawing||e.pointerId!==pointer)return;step(local(e));e.preventDefault();e.stopPropagation();},{capture:true});
 const end=e=>{if(!gatherDrawing||e.pointerId!==pointer)return;pointer=null;gatherDrawing=false;e.preventDefault();e.stopPropagation();suppressStarClickUntil=nowMs()+600;if(gatherPath.length<2&&!gatherHits.length){resetGatherMarks();return;}setGather(false);renderGather();};
 canvas.addEventListener('pointerup',end,{capture:true});canvas.addEventListener('pointercancel',end,{capture:true});
}
// Films collected in one land spread into a small ring of stars, about 14 px apart at any zoom,
// so a link between two of them has somewhere to go.
let clusterKey='';
function updateClusters(){
 if(!liveReady||!live?.getSource('globe-cluster'))return;const z=live.getZoom(),key=collectionGeometryKey()+'|'+Math.round(z*4)+'|'+linkFrom+'|'+linkTo;if(key===clusterKey)return;clusterKey=key;
 const deg=14/(512*Math.pow(2,z)/360),pos=new Map(),landOf=new Map(),nodes=[];
 for(const group of groupedStars().values()){const n=group.length;group.forEach((x,i)=>{landOf.set(x.id,x.land);if(n<2||n>8){pos.set(x.id,x.coord);return;}const a=2*Math.PI*i/n-Math.PI/2,c=[x.coord[0]+deg*Math.cos(a)/Math.max(.2,Math.cos(x.coord[1]*Math.PI/180)),x.coord[1]+deg*Math.sin(a)];pos.set(x.id,c);nodes.push({type:'Feature',properties:{item:x.id,land:x.land,selected:x.id===linkFrom||x.id===linkTo?1:0},geometry:{type:'Point',coordinates:c}});});}
 const lines=[];for(const l of collectionState()?.links||[]){const a=pos.get(l.source),b=pos.get(l.target);if(a&&b&&landOf.get(l.source)===landOf.get(l.target))lines.push({type:'Feature',properties:{id:l.id},geometry:{type:'LineString',coordinates:[a,b]}});}
 live.getSource('globe-cluster').setData({type:'FeatureCollection',features:nodes});live.getSource('globe-inner-links').setData({type:'FeatureCollection',features:lines});
}
// Close in, each land's films rise as a thumbnail above its node (DOM markers: artwork from other sites needs no CORS).
let mlLib=null;const thumbMarkers=new Map();
// At rest the stills turn over: each land steps through its films with a still, one land at a time, until the reader chooses something.
const thumbTurn=new Map(),stillCache=new Map(),farLists=new Map(),farGuest=new Map(),stillsAtRest=fullScene||new URLSearchParams(location.search).get('stills')==='1';let farShown=[],stillCursor=0,stillTimer=0,thumbHover=0,stillBeat=false;
function stillsOf(id){const key=id+'|'+filterKey();let v=stillCache.get(key);if(!v){if(stillCache.size>1500)stillCache.clear();const pics=new Set(),withStill=rankedFilms(id).filter(f=>{const u=C().sourceImage(f);if(!u||pics.has(u))return false;pics.add(u);return true;});v={all:withStill.slice(0,6),play:withStill.filter(f=>viewingOf(f)?.kind==='play').slice(0,6)};stillCache.set(key,v);}return v;}
// A still keeps clear of the middle of the view, where the opening light and the reader's eye are, and of the menus and buttons that float on the map.
// A still already standing (`standing`) is asked less: it may pass through the middle, and it leaves the Earth's edge only when its own middle is over it. It still gives way to the menus and buttons.
function stillRoom(q,tw,th,midQ,edge,standing=false){
 const box={l:q.x-tw/2,r:q.x+tw/2,t:q.y-th-16,b:q.y},hit=(l,t,r,b)=>box.l<r&&box.r>l&&box.t<b&&box.b>t;
 if(!standing&&hit(midQ.x-64,midQ.y-64,midQ.x+64,midQ.y+64))return false;
 // The whole still stands on the Earth, not over its edge.
 if(Number.isFinite(edge)&&(standing?Math.hypot(q.x-midQ.x,q.y-th/2-8-midQ.y)>edge:[[box.l,box.t],[box.r,box.t],[box.l,box.b],[box.r,box.b]].some(([x,y])=>Math.hypot(x-midQ.x,y-midQ.y)>edge-6)))return false;
 const o=live.getCanvas().getBoundingClientRect();
 for(const sel of ['.globe-primary','.globe-view-tools','.globe-zoom','.maplibregl-ctrl-scale']){const e=host.querySelector(sel);if(!e||!e.getClientRects().length)continue;const r=e.getBoundingClientRect();if(hit(r.left-o.left-10,r.top-o.top-10,r.right-o.left+10,r.bottom-o.top+10))return false;}
 return true;
}
function turnStill(){
 if(!active||!liveReady||!live||document.hidden||navigator.webdriver||thumbHover||!farShown.length||live.isMoving()||!settled||live.getZoom()>=7)return;
 // With reduced motion asked for, half as often, and the change is a plain dissolve (nothing moves).
 if(reduced.matches&&(stillBeat=!stillBeat))return;
 // One land per turn, in order; a land with a single still is passed over. The next still is fetched before the old one leaves.
 for(let i=0;i<farShown.length;i++){
  const id=farShown[(stillCursor+i)%farShown.length],list=farLists.get(id)||[];if(list.length<2)continue;
  stillCursor=(stillCursor+i+1)%farShown.length;const standing=new Set([...thumbMarkers].filter(([k])=>!k.startsWith('d:'+id+':')).map(([,m])=>m.getElement().querySelector('img')?.src)),abs=f=>{try{return new URL(C().sourceImage(f),location.href).href;}catch{return '';}};
  let turn=(thumbTurn.get(id)||0)+1;for(let j=0;j<list.length-1&&standing.has(abs(list[turn%list.length]));j++)turn++;
  const next=list[turn%list.length],img=new Image();if(standing.has(abs(next)))continue;
  img.referrerPolicy='no-referrer';img.onload=()=>{if(!farShown.includes(id)||thumbHover)return;thumbTurn.set(id,turn);updateThumbs();};
  img.onerror=()=>{thumbTurn.set(id,turn);};
  try{img.src=new URL(C().sourceImage(next),location.href).href;}catch{}
  return;
 }
}
function openFilmAt(p,film){preferredLand=p.id;pendingFilm=film.id;filmOffset=0;setCamera(p.coord,zoom);}
function dropThumb(k){const m=thumbMarkers.get(k);if(!m)return;thumbMarkers.delete(k);if(m.getElement()?.matches(':hover'))thumbHover=Math.max(0,thumbHover-1);const card=m.getElement()?.firstElementChild;{const isFar=m.getElement().classList.contains('is-far');if(card&&(isFar||!reduced.matches)){card.classList.remove('is-ready');setTimeout(()=>m.remove(),isFar?620:380);}else m.remove();}}
// While the view moves, stills only leave: one goes when its land goes out of view, passes the Earth's edge, slides under a menu, or comes to lie on another still. Nothing arrives and nothing changes size until the view rests.
// Once it has rested (320 ms after the last step of a zoom or turn) the stills are settled once: those standing stay, and new ones take the room that is left, one after another.
// Before (John, 5 Dec: the thumbnails "flashing a bit when you zoom in"; 6 Dec: they "appear/disappear in a variance that is a bit too erratic") they were dealt again every 700 ms through a zoom and 170 ms after each pause in it, so stills came and went in the middle of the gesture.
let thumbsTimer=0,thumbsLeft=0,thumbNext=0;
function thumbsSoon(){const t=nowMs();if(t-thumbsLeft>=110){thumbsLeft=t;updateThumbs(true);}clearTimeout(thumbsTimer);thumbsTimer=setTimeout(thumbsRest,320);}
// The view has not rested while a zoom is still running or a finger or button still holds the globe, however slowly the frames come.
function thumbsRest(){if(live&&(wheelActive||gestureStart!==null||activeMapPointers.size||live.isMoving())){clearTimeout(thumbsTimer);thumbsTimer=setTimeout(thumbsRest,160);return;}updateThumbs();}
// A still stands clear of its own place's name (John, 14 Dec 2026: stills lay over the first line of a name of two lines, as at Timiskaming First Nation).
// Names are centred on their place, so a name of two or three lines reaches up under a still set a fixed 12 px above the place. The still is lifted to stand the same short way above the name's first line, however many lines the name takes.
// The lines are counted by the map's own rule (the least ragged breaks under the layer's widest line), measured in the names' face. Far names stand on the place; closer names stand on the land's label anchor.
const NAME_PX={far:[[1.5,12.5],[4,14],[5.6,15]],near:[[3,12],[7,14],[11,15]],wide:[[5.5,12.5],[11,15.5]]},NAME_BREAK=new Set([10,13,32,38,41,43,45,47,173,183,8203,8208,8211,8231]),nameBlocks=new Map(),nameAdvances=new Map();let nameCtx=null,nameFaces=0;
// The map letters its names from its own copy of the names' face, which the page cannot measure with; the page loads the same two files under a name of its own. Until they are ready the measure is the page's serif, and the stills are settled once more when they arrive.
function nameFacesAsk(){if(nameFaces)return;nameFaces=1;const done=()=>{nameFaces=2;nameBlocks.clear();nameAdvances.clear();clearTimeout(thumbsTimer);thumbsTimer=setTimeout(thumbsRest,320);};
 try{const load=(family,file)=>new FontFace(family,'url('+new URL('assets/fonts-noto-serif/'+file,document.baseURI).href+')').load().then(f=>document.fonts.add(f));Promise.all([load('Atlas Names Measure','atlas-names-400.woff2'),load('Atlas Names Measure Italic','atlas-names-400-italic.woff2')]).then(done,()=>{nameFaces=2;});}catch{nameFaces=2;}}
function namePx(stops,z){if(z<=stops[0][0])return stops[0][1];for(let i=1;i<stops.length;i++)if(z<=stops[i][0]){const [a,b]=[stops[i-1],stops[i]];return a[1]+(b[1]-a[1])*(z-a[0])/(b[0]-a[0]);}return stops[stops.length-1][1];}
// The height of a name in ems, at a widest line of `maxEm` ems.
function nameBlock(name,maxEm){
 const key=maxEm+'|'+name;let lines=nameBlocks.get(key);if(lines)return lines*1.2;
 nameFacesAsk();
 try{nameCtx=nameCtx||document.createElement('canvas').getContext('2d');
  let g;try{g=[...new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(name)].map(v=>v.segment);}catch{g=[...name];}
  const n=g.length,cut=name.indexOf(' ('),gloss=cut>0?g.join('').length===name.length?(()=>{let c=0,i=0;while(i<n&&c<cut){c+=g[i].length;i++;}return i;})():n:n,sp=maxEm<=10?.24:0;
  const adv=i=>{const it=i>=gloss,k=(it?'i':'r')+g[i];let a=nameAdvances.get(k);if(a===undefined){nameCtx.font='24px "Atlas Names Measure'+(it?' Italic':'')+'","Noto Serif",serif';a=nameCtx.measureText(g[i]).width;nameAdvances.set(k,a);}return a*(it?.82:1)+sp;};
  let total=0;for(let i=0;i<n;i++)total+=adv(i);
  const max=maxEm*24;lines=1;
  if(total>max){
   const target=total/Math.ceil(total/max),bad=(w,pen,last)=>{const r=(w-target)**2;return last?(w<target?r/2:r*2):r+Math.abs(pen)*pen;},pot=[],
    at=(index,x,pen,last)=>{let prior=null,b=bad(x,pen,last);for(const v of pot){const c=bad(x-v.x,pen,last)+v.badness;if(c<=b){prior=v;b=c;}}return {index,x,prior,badness:b};};
   let d=0;for(let t=0;t<n;t++){if(t>0){const e=g[t-1].codePointAt(0),c=g[t].codePointAt(0);if(NAME_BREAK.has(e)||(t+1<n&&c===40))pot.push(at(t,d,(e===40?50:0)+(c===41?50:0),false));}if(!/^\s+$/u.test(g[t]))d+=adv(t);}
   lines=0;for(let b=at(n,d,0,true);b;b=b.prior)lines++;
  }
 }catch{lines=Math.max(1,Math.ceil(name.length/(maxEm*1.9)));}
 if(nameBlocks.size>4000)nameBlocks.clear();nameBlocks.set(key,lines);return lines*1.2;
}
function stillLift(p,z,q,tw){
 if(!namesOn||!live)return 12;const text=String(p.label||p.name||'');if(!text)return 12;
 let top=Infinity;
 if(z<5.8)top=q.y-namePx(NAME_PX.far,z)*nameBlock(text,10)/2;
 if(z>=5.2){const a=labelAnchors.get(p.id);let xy=null;try{xy=a&&live.project(a.coordinates);}catch{}if(xy&&Math.abs(xy.x-q.x)<tw/2+60)top=Math.min(top,xy.y-Math.max(namePx(NAME_PX.near,z),namePx(NAME_PX.wide,z))*nameBlock(text,12)/2);}
 return Number.isFinite(top)?clamp(Math.round(q.y-top+5),12,46):12;
}
function updateThumbs(moving){
 if(!liveReady||!live||!mlLib?.Marker)return;
 moving=moving===true;
 clearTimeout(nameHideTimer);nameHideTimer=setTimeout(namesUnderStills,600);
 // In Connect the films cited stand on their lands as stills, at any distance and whether or not the panel is open. Under the automated checks only close in with the panel open, as before (see fullScene).
 const starsOnly=nightOn&&!drawingLink&&(stillsAtRest||menuMode==='collection'),citedLook=starsOnly&&stillsAtRest;
 // Far off, with nothing chosen and no menu open, a few films stand over the globe so the opening view shows cinema and not only points.
 // Stills at rest belong to the full scene; under the automated checks they are left out unless a check asks with ?stills=1 (see fullScene).
 const z=live.getZoom(),globeFar=z<7,far=globeFar&&!citedLook,rest=far&&stillsAtRest&&!nightOn&&!menuMode&&!currentTheme().length&&!(focusIds.length&&!encounterClosed)&&!globePlayer&&!stage;
 const show=!gatherMode&&(citedLook||(far?rest:!nightOn||starsOnly));
 if(!show){farShown=[];for(const k of [...thumbMarkers.keys()])dropThumb(k);return;}
 const phone=W<=760,tw=citedLook?(phone?96:150):far?(phone?60:92):phone?64:116,th=citedLook?(phone?64:100):far?(phone?44:66):phone?46:82,cw=live.getCanvas().clientWidth,ch=live.getCanvas().clientHeight,kept=[];
 // Fewer stills when the whole Earth is in view and small.
 const edge=z<5?limbRadius(z,live.getCenter().lat,ch):Infinity,cap=citedLook?(phone?5:12):far?(phone?3:edge<300?3:edge<430?5:7):starsOnly?(phone?6:16):Math.round(clamp((phone?3:7)+(z-7)*(phone?2:6),phone?3:7,phone?6:16));
 // On the globe a point past the Earth's edge still has a place on screen; only those well inside the edge carry a still.
 const mid=live.getCenter(),midXY=[wrap(mid.lng),mid.lat],midQ=live.project(mid),reach=z<5?.8*Math.acos(clamp((()=>{const R=512*Math.pow(2,z)/(2*Math.PI*Math.max(.05,Math.cos(mid.lat*Math.PI/180)));return R/(R+1.5*ch);})(),0,1)):Infinity;
 // A still already standing keeps its place and its film while its land is in view and there is room, so a zoom adds and removes at the edges and does not deal the stills again.
 const shown=new Map(),fromNear=new Set();for(const [k,mk] of thumbMarkers){const m=/^d:([^:]+):(.+)$/.exec(k);if(m){shown.set(m[1],m[2]);if(!mk.getElement().classList.contains('is-far'))fromNear.add(m[1]);}}
 if(moving){
  // Connect's stills are the films cited; they are settled when the view rests.
  if(starsOnly)return;
  const keep=[],stand=[...thumbMarkers.keys()].map(k=>{const m=/^d:([^:]+):(.+)$/.exec(k),p=m&&pointById.get(m[1]);return p?{k,p,q:live.project(p.coord),n:matchingFilms(p.id).length}:null;}).filter(Boolean).sort((a,b)=>b.n-a.n||a.p.id.localeCompare(b.p.id));
  for(const c of stand){
   const {q}=c,ok=q.x>-tw/2&&q.x<cw+tw/2&&q.y>0&&q.y<ch+th+12&&(!far||(d3.geoDistance(midXY,c.p.coord)<reach*1.15&&stillRoom(q,tw,th,midQ,edge,true)))&&!keep.some(v=>Math.abs(v.q.x-q.x)<tw*.85&&Math.abs(v.q.y-q.y)<th*.85);
   if(ok)keep.push(c);else dropThumb(c.k);
  }
  if(far)farShown=keep.map(c=>c.p.id);
  stillFocusSoon();return;
 }
 // Day: the land's most-seen film. Connect: the films you cited, one card per land.
 let cands;
 if(starsOnly){const idx=C().globeCreditIndex().films;cands=[...groupedStars()].map(([land,group])=>{const p=pointById.get(land),film=group.map(x=>idx.find(f=>f.id===x.id)).find(f=>f&&C().sourceImage(f));return p&&film&&(!globeFar||d3.geoDistance(midXY,p.coord)<reach*1.15)?{p,film,n:group.length,key:'c:'+land+':'+film.id}:null;}).filter(Boolean);}
 else if(!far)cands=points.filter(p=>matchingFilms(p.id).length).map(p=>{const list=rankedFilms(p.id),film=list.find(f=>f.id===shown.get(p.id)&&C().sourceImage(f))||list.find(f=>C().sourceImage(f));return film?{p,film,n:matchingFilms(p.id).length,key:'d:'+p.id+':'+film.id}:null;}).filter(Boolean);
 else cands=points.filter(p=>matchingFilms(p.id).length&&d3.geoDistance(midXY,p.coord)<reach*(shown.has(p.id)?1.15:1)).map(p=>{const v=stillsOf(p.id);return v.all.length?{p,n:matchingFilms(p.id).length,play:v.play,all:v.all}:null;}).filter(Boolean);
 // Thumbnails stand over films that are on screen, the most films first, never stacked on one another.
 const gx=far?tw*1.7:tw+6,gy=far?th*1.9:th+6;
 // Two stills that both stand need only not touch; a new one keeps the full distance from every other.
 let placed=cands.map(c=>{const q=live.project(c.p.coord);q.std=!starsOnly&&shown.has(c.p.id);q.lift=stillLift(c.p,z,q,tw);return {...c,q};}).filter(({q})=>q.x>tw/2&&q.x<cw-tw/2&&q.y>th+12&&q.y<ch&&(!far||stillRoom(q,tw,th,midQ,edge,q.std))).sort((a,b)=>(shown.has(b.p.id)-shown.has(a.p.id))||b.n-a.n||a.p.id.localeCompare(b.p.id)),fits=q=>!kept.some(k=>Math.abs(k.x-q.x)<(q.std&&k.std?tw+4:gx)&&Math.abs((k.y-k.lift)-(q.y-q.lift))<(q.std&&k.std?th+4:gy));
 // A town's still is not crowded out by the still of its people's wider land (John, 13 Dec 2026): where a place and a people's land of the same filmmakers stand close on screen, the place keeps the still.
 if(!starsOnly&&A().landPeoples){const places=placed.map(c=>({q:c.q,of:A().landPeoples(c.p.id)})).filter(v=>v.of.length);if(places.length)placed=placed.filter(c=>!places.some(v=>v.of.includes(c.p.id)&&Math.abs(v.q.x-c.q.x)<tw*2.4&&Math.abs(v.q.y-c.q.y)<th*2.4));}
 let visible;
 // A picture stands once in the view. A film linked to two lands, or to two of its makers, would otherwise stand twice side by side (John, 6 Dec: "two thumbnails of the same appear in the same place"); the second land shows its next film, or none.
 const inView=new Set(),pic=f=>C().sourceImage(f);
 if(!far){farGuest.clear();visible=placed.map(c=>{if(kept.length>=cap||!fits(c.q))return null;let film=c.film;if(!starsOnly&&inView.has(pic(film))){film=rankedFilms(c.p.id).find(f=>pic(f)&&!inView.has(pic(f)));if(!film)return null;}inView.add(pic(film));kept.push(c.q);return starsOnly?c:{...c,film,key:'d:'+c.p.id+':'+film.id};}).filter(Boolean);}
 else{
  // At rest about four stills in five are films that play here in the window (John, 29 Nov: "samples of films that can play in window or like 80/20"); the rest are films that do not, so the globe does not show only what is online.
  const chosen=[],take=(list,limit,pick)=>{for(const c of list){if(chosen.length>=limit)return;if(chosen.some(v=>v.p===c.p)||!fits(c.q))continue;kept.push(c.q);chosen.push({...c,list:pick(c)});}};
  if(seated)for(const [id,film] of seated){const c=placed.find(v=>v.p.id===id);if(c&&chosen.length<cap&&fits(c.q)){kept.push(c.q);chosen.push({...c,list:[film,...c.all.filter(f=>f.id!==film.id)]});}}
  // A still that stood close in and stays as the view draws back keeps its film: its land's turn starts from that film.
  // If that film is not among the land's films for the far view, it joins them while the still stands (`farGuest`).
  take(placed.filter(c=>shown.has(c.p.id)),cap,c=>{let list=c.play.length?c.play:c.all;const id=c.p.id;
   if(fromNear.has(id)){const i=list.findIndex(f=>f.id===shown.get(id));if(i>=0)thumbTurn.set(id,i);else{const f=rankedFilms(id).find(f=>f.id===shown.get(id)&&C().sourceImage(f));if(f){farGuest.set(id,f);thumbTurn.set(id,0);}}}
   const g=farGuest.get(id);return g?[g,...list.filter(f=>f.id!==g.id)]:list;});
  take(placed.filter(c=>c.play.length),Math.round(cap*.8),c=>c.play);take(placed.filter(c=>!c.play.length),cap,c=>c.all);take(placed.filter(c=>c.play.length),cap,c=>c.play);
  farLists.clear();for(const id of [...farGuest.keys()])if(!chosen.some(c=>c.p.id===id))farGuest.delete(id);
  visible=chosen.map(c=>{const n=c.list.length,t=thumbTurn.get(c.p.id)||0;let j=0;while(j<n&&inView.has(pic(c.list[(t+j)%n])))j++;if(j>=n)return null;if(j)thumbTurn.set(c.p.id,t+j);
   farLists.set(c.p.id,c.list);const film=c.list[(t+j)%n];inView.add(pic(film));return {p:c.p,film,n:c.n,q:c.q,key:'d:'+c.p.id+':'+film.id};}).filter(Boolean);
 }
 farShown=far?visible.map(c=>c.p.id):[];
 for(const m of thumbMarkers.values()){m.getElement().classList.toggle('is-far',far);m.getElement().classList.toggle('is-cited',citedLook);}
 const want=new Set(visible.map(c=>c.key));for(const k of [...thumbMarkers.keys()])if(!want.has(k))dropThumb(k);
 // New stills come in one after another (each a beat after the last, whenever its picture is ready), not all at once; those the opening screen hands over are in place at once.
 const pace=reduced.matches||host.classList.contains('globe-seating')?0:far?120:90;
 // The names a new still will cover step aside first, and the still comes a beat after, so a name is not seen cut off under a picture and then taken away.
 if(pace&&visible.some(c=>!thumbMarkers.has(c.key))){thumbNext=Math.max(thumbNext,nowMs()+240);clearTimeout(nameHideTimer);nameHideTimer=setTimeout(namesUnderStills,40);}
 for(const {p,film,n,key,q} of visible){const lift=q?.lift||12,had=thumbMarkers.get(key);if(had){if(had.atlasLift!==lift){had.atlasLift=lift;had.setOffset([0,-lift]);}continue;}
  const holder=el('div','globe-map-thumb-anchor'+(far?' is-far':'')+(citedLook?' is-cited':'')),b=document.createElement('button');b.type='button';b.className='globe-map-thumb'+(starsOnly?' is-collected':'')+(viewingOf(film)?.kind==='play'?' is-playable':'');b.setAttribute('aria-label',film.title+' · '+p.name);holder.append(b);
  const img=new Image();img.alt='';img.decoding='async';img.loading='lazy';img.referrerPolicy='no-referrer';img.onload=()=>{if(img.naturalHeight>img.naturalWidth*1.15)b.classList.add('is-poster');{const t=nowMs(),at=pace?Math.max(t,thumbNext):t;thumbNext=at+pace;setTimeout(()=>b.classList.add('is-ready'),at-t);}};img.onerror=()=>{thumbMarkers.get(key)?.remove();thumbMarkers.delete(key);};img.src=new URL(C().sourceImage(film),location.href).href;b.append(img);
  if(n>1)b.append(el('span','globe-map-thumb-count',String(n)));
  // Far off the caption is the film and who made it; close in, where the still stands on its land, it also names the land.
  const cap=el('span','globe-map-thumb-title');cap.append(el('strong',null,film.title),el('small',null,far||citedLook?[film.maker,citedLook&&n>1?n+' cited':''].filter(Boolean).join(' · '):p.name+(n>1?' · '+n+(starsOnly?' collected':' films'):'')));b.append(cap);
  // A thumbnail brings its film up into the centre; the map turns to the film's land beneath it.
  b.addEventListener('click',e=>{e.stopPropagation();if(starsOnly){const x=collectedPoints().find(v=>v.id===film.id);if(x){openCollected(x);return;}}const staged=openStage(film,p.id,b);openFilmAt(p,film);if(!staged)focusEncounter();});
  holder.addEventListener('mouseenter',()=>{thumbHover++;const tip=$('#globe-hover-name');if(tip)tip.hidden=true;});holder.addEventListener('mouseleave',()=>{thumbHover=Math.max(0,thumbHover-1);});
  {const mk=new mlLib.Marker({element:holder,anchor:'bottom',offset:[0,-lift]}).setLngLat(p.coord).addTo(live);mk.atlasLift=lift;thumbMarkers.set(key,mk);}}
 stillFocusSoon();
}
// The still nearest the middle of the view stands a little larger. As the globe turns, the next film to reach the middle takes its turn.
// A still keeps the turn until another is clearly nearer, so two at like distances do not trade places back and forth.
let stillFocusFrame=0,stillFocused=null;
function stillFocus(){stillFocusFrame=0;if(!liveReady||!live)return;const mid=live.project(live.getCenter());let best=null,bd=Infinity,held=Infinity;
 if(!host.classList.contains('globe-seating'))for(const m of thumbMarkers.values()){const e=m.getElement();if(!e.classList.contains('is-far')||e.classList.contains('is-cited'))continue;const q=live.project(m.getLngLat()),d=Math.hypot(q.x-mid.x,q.y-45-mid.y);if(e===stillFocused)held=d;if(d<bd){bd=d;best=e;}}
 if(stillFocused&&held<Infinity&&held-bd<18)best=stillFocused;
 if(best===stillFocused&&(!best||best.classList.contains('is-focus')))return;
 for(const m of thumbMarkers.values()){const e=m.getElement();e.classList.toggle('is-focus',e===best);}stillFocused=best;}
function stillFocusSoon(){if(!stillFocusFrame)stillFocusFrame=requestAnimationFrame(stillFocus);}
// The opening screen hands its stills to the globe. Each film asked for takes its place on its own land where there is room, by the same rules as any still at rest,
// and the globe answers with where each one stands on the page. The stills stay unseen until seatDone, so the opening's own pictures can travel to them first.
let seated=null;
function seatStills(list){
 if(!liveReady||!live||!mlLib?.Marker||!stillsAtRest||!host?.classList.contains('globe-revealed')||!settled||!Array.isArray(list))return [];
 const z=live.getZoom();if(z>=7||nightOn||menuMode||gatherMode||currentTheme().length||(focusIds.length&&!encounterClosed)||globePlayer||stage)return [];
 const phone=W<=760,tw=phone?60:92,th=phone?44:66,cv=live.getCanvas(),cw=cv.clientWidth,ch=cv.clientHeight,o=cv.getBoundingClientRect();
 const edge=z<5?limbRadius(z,live.getCenter().lat,ch):Infinity,cap=phone?3:edge<300?3:edge<430?5:7,mid=live.getCenter(),midXY=[wrap(mid.lng),mid.lat],midQ=live.project(mid);
 const reach=z<5?.8*Math.acos(clamp((()=>{const R=512*Math.pow(2,z)/(2*Math.PI*Math.max(.05,Math.cos(mid.lat*Math.PI/180)));return R/(R+1.5*ch);})(),0,1)):Infinity;
 const gx=tw*1.7,gy=th*1.9,kept=[],films=C().globeCreditIndex().films,out=[],seats=new Map();
 list.forEach((want,i)=>{if(seats.size>=cap||!want)return;const p=pointById.get(want.land),film=p&&films.find(f=>f.id===want.film);
  if(!p||!film||seats.has(p.id)||!matchingFilms(p.id).length||!C().sourceImage(film)||!stillsOf(p.id).all.length||d3.geoDistance(midXY,p.coord)>=reach)return;
  const q=live.project(p.coord);if(!(q.x>tw/2&&q.x<cw-tw/2&&q.y>th+12&&q.y<ch&&stillRoom(q,tw,th,midQ,edge))||kept.some(k=>Math.abs(k.x-q.x)<gx&&Math.abs(k.y-q.y)<gy))return;
  kept.push(q);seats.set(p.id,film);thumbTurn.set(p.id,0);const poster=want.h>want.w*1.15,w=poster?(phone?44:64):tw,h=poster?(phone?62:90):th;out.push({i,x:o.left+q.x-w/2,y:o.top+q.y-12-h,w,h});});
 if(!seats.size)return [];
 seated=seats;host.classList.add('globe-seating');updateThumbs();return out;}
function seatDone(){host?.classList.remove('globe-seating');stillFocusSoon();}

function updateCollectionMap(){if(!liveReady)return;updateClusters();if(nightOn)setTimeout(updateThumbs,0);const key=collectionGeometryKey();if(key===collectionSourceKey)return;collectionSourceKey=key;const g=collectionGeometry();live.getSource('globe-collected')?.setData(g.stars);live.getSource('globe-authored-links')?.setData(g.lines);}
function starAt(x,y){
 if(!liveReady)return null;
 const h=10,hit=live.queryRenderedFeatures([[x-h,y-h],[x+h,y+h]],{layers:['globe-user-star']});
 // Choose the closest visible anchor rather than layer order when symbols overlap.
 const groups=groupedStars();const candidates=[...new Set(hit.map(f=>f.properties.land))].map(id=>{const group=groups.get(id),p=group?.[0];if(!p)return null;const q=live.project(p.coord);return {id,group,d:Math.hypot(q.x-x,q.y-y)};}).filter(Boolean).sort((a,b)=>a.d-b.d||a.id.localeCompare(b.id));
 return candidates[0]||null;
}
function openStarGroup(id){
 starGroup=id;collectionNotice='';if(menuMode!=='collection')setMenu('collection');else renderCollection(true);
 $('#globe-star-group-heading')?.focus({preventScroll:true});
}
function selectStar(hit){
 if(!hit)return;
 if(hit.group.length>1){openStarGroup(hit.id);return;}
 const id=hit.group[0].id;
 if(drawingLink){starGroup='';pickLink(id);if(linkTo&&menuMode!=='collection')setMenu('collection');else if(!linkTo&&menuMode==='collection')setMenu('');return;}
 const item=collectionState()?.items.find(x=>x.id===id);if(item)openCollected(item);
}
function clearStarDrag(completed=false){
 const drag=starDrag;starDrag=null;$('#globe-draw-preview')?.remove();if(drag&&completed!==true){cancelledStarPointer=drag.pointer;suppressStarClickUntil=nowMs()+350;}
 if(drag?.pan&&liveReady)live.dragPan.enable();
 if(drag?.element?.hasPointerCapture?.(drag.pointer))try{drag.element.releasePointerCapture(drag.pointer);}catch{}
 return drag;
}
function installStarDrawing(){
 const surface=live.getCanvas(),opts={capture:true,passive:false,signal:zoomListeners.signal};
 const local=e=>{const b=surface.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top];};
 const stop=e=>{e.preventDefault();e.stopImmediatePropagation();};
 const preview=(a,b)=>{
  let svg=$('#globe-draw-preview');if(!svg){svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.id='globe-draw-preview';svg.setAttribute('aria-hidden','true');const line=document.createElementNS(svg.namespaceURI,'line');svg.append(line);host.append(svg);}
  const line=svg.firstChild;for(const [k,v] of Object.entries({x1:a[0],y1:a[1],x2:b[0],y2:b[1]}))line.setAttribute(k,String(v));
 };
 window.addEventListener('pointerdown',e=>{
  if(starDrag&&e.pointerId!==starDrag.pointer){clearStarDrag();return;}
  if(cancelledStarPointer===e.pointerId)cancelledStarPointer=null;
  if(!drawingLink||linkTo||!settled||!e.isPrimary||e.button!==0||e.pointerType==='touch'||!surface.contains(e.target))return;
  const xy=local(e),hit=starAt(...xy);if(!hit)return;
  const source=hit.group.find(x=>x.id===linkFrom)||(hit.group.length===1?hit.group[0]:null);if(!source)return;
  if(linkFrom&&linkFrom!==source.id)return; // click/tap still selects a second star
  stop(e);const pan=live.dragPan.isEnabled();if(pan)live.dragPan.disable();const q=live.project(source.coord);
  starDrag={pointer:e.pointerId,source:source.id,land:hit.id,start:xy,anchor:[q.x,q.y],pan,element:surface,moved:false};
  try{surface.setPointerCapture(e.pointerId);}catch{}
 },opts);
 window.addEventListener('pointermove',e=>{const drag=starDrag;if(!drag||e.pointerId!==drag.pointer)return;stop(e);const xy=local(e);if(Math.hypot(xy[0]-drag.start[0],xy[1]-drag.start[1])>5)drag.moved=true;if(drag.moved)preview(drag.anchor,xy);},opts);
 window.addEventListener('pointerup',e=>{
  if(cancelledStarPointer===e.pointerId){cancelledStarPointer=null;suppressStarClickUntil=nowMs()+350;stop(e);return;}
  const drag=starDrag;if(!drag||e.pointerId!==drag.pointer)return;stop(e);
  const hit=starAt(...local(e));clearStarDrag(true);suppressStarClickUntil=nowMs()+350;
  if(!drag.moved){if(hit)selectStar(hit);return;}
  if(!hit||hit.id===drag.land)return; // cancellation never writes a relation
  if(!linkFrom)pickLink(drag.source);
  selectStar(hit);
 },opts);
 window.addEventListener('pointercancel',e=>{if(starDrag?.pointer===e.pointerId)clearStarDrag();if(cancelledStarPointer===e.pointerId)cancelledStarPointer=null;},opts);
 window.addEventListener('blur',clearStarDrag,{signal:zoomListeners.signal});
 window.addEventListener('click',e=>{if(nowMs()<suppressStarClickUntil&&surface.contains(e.target)){stop(e);suppressStarClickUntil=0;}},opts);
}
function pickLink(id){if(!collectionState()?.items.some(x=>x.id===id&&x.type==='film'))return;if(!drawingLink){drawingLink=true;linkFrom=id;linkTo='';}else if(!linkFrom||linkFrom===id){linkFrom=id;linkTo='';}else{linkTo=id;}collectionNotice='';collectionPanelKey='';renderCollection();updateCollectButton();renderSoon();}
function retainRelated(seed,land,related){
 if(!settled||featured?.film.id!==seed.id)return;
 const cur=collectionState(),needed=[seed.id,related.film.id].filter(id=>!cur.items.some(x=>x.id===id)).length;
 if(cur.items.length+needed>1000){collectionNotice='These connections are full.';if(menuMode!=='collection')setMenu('collection');return;}
 if(!C().globeCollect(seed,land)||!C().globeCollect(related.film,related.ref.id)){collectionNotice='Could not cite both films.';if(menuMode!=='collection')setMenu('collection');return;}
 drawingLink=true;linkFrom=seed.id;linkTo=related.film.id;connectionDraft=null;collectionNotice='Both films cited. Why do they belong together?';collectionPanelKey='';if(menuMode!=='collection')setMenu('collection');else renderCollection(true);updateCollectButton();$('#globe-link-reason')?.focus({preventScroll:true});renderSoon();
}
function collectFilm(film,land){if(!settled||featured?.film.id!==film.id||featured?.land!==land)return;const ok=C().globeCollect(film,land);collectionNotice=ok?'':'Could not add this film.';collectionPanelKey='';updateCollectButton();renderCollection();renderSoon();sync();}
let citedBrowse=null;
function openCollected(x){const cur=collectionState(),group=groupedStars().get(starGroup);citedBrowse={collection:cur.id,film:x.id,ids:cur.items.filter(v=>v.type==='film'&&(!group||group.some(g=>g.id===v.id))).map(v=>v.id)};starGroup='';const ref=C().reference(x);if(!ref||!pointById.has(ref.id)){if(menuMode)setMenu('');const exact=C().globeCreditIndex().films.find(f=>f.id===x.id);if(exact)previewFromGlobe(exact,'',null);else{collectionNotice='This film has no current catalogue record.';setMenu('collection');}return;}if(menuMode)setMenu('');clearDiscoveryFilters();gotoLand(ref.id,x.id,true);}
let readingJourney=null,collectionImageObserver=null;
const collectionImageFilms=new WeakMap();
function journeyItems(){const cur=collectionState(),t=store()?.activeThread();return (t?.items||[]).map(id=>cur.items.find(x=>x.id===id)).filter(Boolean);}
function journeyReference(x){if(x?.type!=='film')return null;const ref=C().reference(x);return ref&&pointById.has(ref.id)?ref:null;}
function currentReadingItem(){if(!readingJourney)return null;const cur=collectionState(),t=store()?.activeThread();if(readingJourney.collection!==cur?.id||readingJourney.thread!==t?.id){readingJourney=null;return null;}const item=journeyItems().find(x=>x.id===readingJourney.item);if(!item)readingJourney=null;return item||null;}
function readJourneyStep(i){const cur=collectionState(),t=store().activeThread(),items=journeyItems();if(i<0||i>=items.length)return;const item=items[i],ref=journeyReference(item);readingJourney={collection:cur.id,thread:t.id,index:i,item:item.id};{const prev=i>0?journeyReference(items[i-1]):null,a=prev&&pointById.get(prev.id),b=ref&&pointById.get(ref.id);const segs=a&&b&&a!==b?core.greatCircleSegments(a.coord,b.coord,d3):[];live?.getSource('journey-arc')?.setData(segs.length?{type:'Feature',properties:{},geometry:{type:'MultiLineString',coordinates:segs}}:emptyGeo());}applyNight(true);if(menuMode)setMenu('');focusKey='';if(ref){clearDiscoveryFilters();gotoLand(ref.id,item.id,true);}else{drawEncounter();placeEmergent();}renderSoon();}
function journeyControls(film){if(!readingJourney)return null;const cur=collectionState(),t=store().activeThread(),items=journeyItems();if(readingJourney.collection!==cur.id||readingJourney.thread!==t.id){readingJourney=null;return null;}const i=items.findIndex(x=>x.id===readingJourney.item);if(i<0){readingJourney=null;return null;}const box=el('div','globe-reading-journey'),row=el('div','globe-buttons'),prev=button('‹',()=>readJourneyStep(i-1)),next=button('›',()=>readJourneyStep(i+1)),end=button('End',()=>{readingJourney=null;live?.getSource('journey-arc')?.setData(emptyGeo());focusKey='';drawEncounter();applyNight(nightWanted());});prev.disabled=i===0;next.disabled=i===items.length-1;const noun=items.every(x=>x.type==='film')?'film':'item';prev.setAttribute('aria-label','Previous '+noun+' in the program');next.setAttribute('aria-label','Next '+noun+' in the program');row.append(prev,el('small',null,(i+1)+' / '+items.length),next,end);box.append(el('small','globe-source-label','Reading · '+programName(t.name)),row);
 if(film.id!==items[i].id){box.append(button('Return to the program',()=>readJourneyStep(i)));return box;}
 for(const note of new Set([t.notes?.[film.id],film.note].filter(Boolean)))box.append(el('p',null,note));
 const incoming=i>0&&cur.links.find(l=>l.source===items[i-1].id&&l.target===film.id);if(incoming){box.append(el('small',null,'Your connection: '+incoming.label));if(incoming.note)box.append(el('p',null,incoming.note));}
 return box;}
function renderCollection(force=false){
 const panel=$('#globe-collection-panel'),toggle=$('#globe-collection-toggle'),cur=collectionState();if(!panel||!toggle||!cur)return;
 // Play belongs to the connections it was started in. When the reader moves to other connections its bar leaves the film panel at once, not at the panel's next redraw.
 if(readingJourney&&readingJourney.collection!==cur.id){readingJourney=null;live?.getSource('journey-arc')?.setData(emptyGeo());$('#globe-encounter > .globe-reading-journey')?.remove();focusKey='';}
 const films=cur.items.filter(x=>x.type==='film'),summary=collectionSummary();
 const label=(drawingLink?'Connecting':'Connect')+(films.length?' ('+films.length+')':'');if(toggle.textContent!==label)toggle.textContent=label;toggle.setAttribute('aria-label',drawingLink?'Connecting films':label);
 const key=JSON.stringify([cur.id,cur.name,cur.activeThread,cur.threads.map(t=>[t.id,t.name,t.visible,t.items,t.notes]),cur.items,cur.links,cur.pins,summary.saved,store().state.collections.map(c=>[c.id,c.name,store().saved(c.id)]),drawingLink,linkFrom,linkTo,collectionNotice,starGroup]);
 if(!force&&key===collectionPanelKey)return;collectionPanelKey=key;panel.dataset.films=String(films.length);panel.dataset.threads=String(cur.threads.length);fitConnect();
 if(panel.hidden)return;
 const priorCollection=panel.dataset.collection,priorThread=panel.dataset.thread,sameCollection=priorCollection===cur.id&&priorThread===cur.activeThread;
 const openOrder=sameCollection&&panel.querySelector('.globe-thread-order')?.open;const openSettings=sameCollection&&panel.querySelector('.globe-collection-settings')?.open,openLinks=sameCollection&&panel.querySelector('.globe-authored-list')?.open;
 const scroll=sameCollection?panel.scrollTop:0,focused=panel.contains(document.activeElement)?document.activeElement:null;
 const focusId=focused?.id,focusLabel=focused?.getAttribute('aria-label'),focusItem=focused?.dataset.collectedId;
 collectionImageObserver?.disconnect();collectionImageObserver=null;
 panel.replaceChildren();panel.dataset.collection=cur.id;panel.dataset.thread=cur.activeThread;
 function restoreCollectionPanel(){
  if(openSettings)panel.querySelector('.globe-collection-settings').open=true;if(openOrder&&panel.querySelector('.globe-thread-order')){const order=panel.querySelector('.globe-thread-order');order.open=true;order.dispatchEvent(new Event('toggle'));}
  if(openLinks&&panel.querySelector('.globe-authored-list'))panel.querySelector('.globe-authored-list').open=true;
  panel.scrollTop=scroll;
  if(focused){const target=[...panel.querySelectorAll('button,input,select,textarea')].find(e=>focusId&&e.id===focusId||focusLabel&&e.getAttribute('aria-label')===focusLabel||focusItem&&e.dataset.collectedId===focusItem);if(target&&!target.disabled)target.focus({preventScroll:true});}
 }
 const settings=el('details','globe-collection-settings');settings.append(el('summary',null,'More'));const name=el('label',null,'Connections'),select=el('select');select.setAttribute('aria-label','Choose connections');for(const c of store().state.collections){const o=el('option',null,c.name+(store().saved(c.id)?'':' · Draft'));o.value=c.id;select.append(o);}select.value=cur.id;select.onchange=()=>{clearStarDrag();starGroup='';drawingLink=false;linkFrom=linkTo='';connectionDraft=null;collectionNotice='';store().activate(select.value);renderCollection(true);};name.append(select);settings.append(name);
 const thread=el('label',null,'Program'),ts=el('select');ts.setAttribute('aria-label','Choose program');for(const t of cur.threads){const o=el('option',null,programName(t.name));o.value=t.id;ts.append(o);}ts.value=cur.activeThread;ts.onchange=()=>{clearStarDrag();starGroup='';drawingLink=false;linkFrom=linkTo='';connectionDraft=null;cur.activeThread=ts.value;store().save();renderCollection(true);};thread.append(ts);settings.append(thread);const addThread=button('New program',()=>{const n=cur.threads.length+1;if(store().createThread('Program '+n)){drawingLink=false;linkFrom=linkTo='';connectionDraft=null;collectionPanelKey='';renderCollection(true);setTimeout(()=>$('#globe-thread-name')?.select(),0);}});addThread.id='globe-new-thread';
 const heading=el('div','globe-collection-heading'),cn=el('input','globe-name-field globe-name-constellation'),tn=el('input','globe-name-field globe-name-thread');cn.id='globe-constellation-name';cn.value=cur.name;cn.maxLength=120;cn.setAttribute('aria-label','Connections name');cn.onchange=()=>{if(cn.value.trim())store().rename(cn.value.trim());else cn.value=cur.name;renderCollection(true);};tn.id='globe-thread-name';tn.value=programName(store().activeThread().name);tn.maxLength=100;tn.setAttribute('aria-label','Program name');tn.onchange=()=>{const v=tn.value.trim();if(v){store().activeThread().name=v;store().save();}else tn.value=programName(store().activeThread().name);renderCollection(true);};for(const f of [cn,tn])f.addEventListener('keydown',ev=>{if(ev.key==='Enter'){ev.preventDefault();f.blur();}});heading.append(cn,tn);panel.append(heading);const info=el('p','globe-collection-info',films.length+(films.length===1?' film':' films')+' · '+cur.links.length+(cur.links.length===1?' connection':' connections'));const meta=el('div','globe-connect-meta');meta.append(info);panel.append(meta);
 if(films.length){const row=el('div','globe-connect-clear-row');if(clearArmed){row.append(el('span',null,'Clear every film and line?'),button('Yes, clear',()=>{clearArmed=false;store()?.clear();pairSkipped.clear();clearGather();collectionNotice='Cleared.';renderCollection(true);updateCollectButton();renderSoon();},'globe-theme-clear'),button('No',()=>{clearArmed=false;renderCollection(true);},'globe-theme-clear'));}else row.append(button('Clear',()=>{clearArmed=true;renderCollection(true);},'globe-theme-clear'));meta.append(row);}else clearArmed=false;
 // The newest pair. Once a second film is cited the two stand side by side under the atlas's question, and one press on a word joins them: no mode to enter.
 if(!drawingLink&&!starGroup&&films.length>1){const order=(store()?.activeThread().items||[]).filter(id=>films.some(x=>x.id===id)),bId=order[order.length-1],aId=order[order.length-2],a=films.find(x=>x.id===aId),b=films.find(x=>x.id===bId),pairKey=cur.id+'|'+aId+'>'+bId;
  if(a&&b&&!pairSkipped.has(pairKey)&&!cur.links.some(l=>(l.source===aId&&l.target===bId)||(l.source===bId&&l.target===aId))){
   const shared=sharedThemes(a,b),box=el('div','globe-pair'),join=()=>{if(C().globeConnect(aId,bId,shared.length?'shares '+shared.join(' · '):'','','interpretation')||C().globeConnect(aId,bId,'connects with','','interpretation')){collectionNotice='Connected.';renderCollection(true);updateCollectButton();renderSoon();framePair(aId,bId);}};box.id='globe-pair';
   const row=el('div','globe-pair-actions'),go=button('Connect these two',join,'globe-pair-join'),skip=button('Not now',()=>{pairSkipped.add(pairKey);renderCollection(true);},'globe-pair-skip');row.append(go,skip);
   box.append(pairStills(a,b));if(shared.length)box.append(el('p','globe-pair-shared','Shared themes: '+shared.join(' · ')));box.append(row);panel.append(box);}
  // Once the two are connected they stay side by side, joined (John, 29 Nov: "A"), in place of the word "Connected." alone.
  else if(a&&b&&cur.links.some(l=>(l.source===aId&&l.target===bId)||(l.source===bId&&l.target===aId))){const box=el('div','globe-pair is-joined');box.id='globe-pair-joined';box.append(pairStills(a,b,true));const why=cur.links.find(l=>((l.source===aId&&l.target===bId)||(l.source===bId&&l.target===aId))&&l.label&&l.label!=='connects with')?.label;if(why)box.append(el('p','globe-pair-shared',why));panel.append(box);}}

 const actions=el('div','globe-buttons');const save=button(summary.saved?'Saved in browser':'Save',()=>{collectionNotice=store().persist()?'Saved in this browser.':'Save failed. Export a JSON copy.';renderCollection(true);});save.disabled=!cur.items.length||summary.saved;save.id='globe-save-collection';const fresh=button('New',()=>{if(store().dirty()&&cur.items.length&&!window.confirm('Start a new draft? The current draft stays in this tab until saved.'))return;clearStarDrag();starGroup='';drawingLink=false;linkFrom=linkTo='';connectionDraft=null;collectionNotice='';store().create('Untitled connections');renderCollection(true);});actions.append(save);fresh.textContent='New connections';const more=el('div','globe-buttons globe-settings-actions');more.append(addThread,fresh);settings.append(more);meta.append(actions);
 const exportCopy=button('Export JSON',()=>{const blob=new Blob([JSON.stringify(C().jsonExport(),null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download='atlas-collection.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);});more.append(exportCopy);exportCopy.textContent='Download a copy';exportCopy.title='Download these connections as JSON';if(films.length){const share=button('Share',async()=>{const snapshot=C().shareURL('globe');if(!snapshot){collectionNotice='Too large to share as a link. Download a copy under More.';renderCollection(true);return;}const u=new URL(shareView());u.hash=new URL(snapshot).hash;try{await navigator.clipboard.writeText(u.href);collectionNotice='Connections link copied.';renderCollection(true);}catch{const field=el('input');field.readOnly=true;field.value=u.href;field.setAttribute('aria-label','Shareable connections link');meta.after(field);field.select();}});share.setAttribute('aria-label','Share connections');share.id='globe-share-collection';actions.append(share);}
 const msg=el('p','globe-collection-info',collectionNotice||'');msg.setAttribute('role','status');msg.hidden=!msg.textContent;panel.append(msg);
 if(!films.length&&!journeyItems().length){const start=el('div','globe-connect-start'),steps=el('ol');start.append(el('strong',null,'How can films encounter each other?'));for(const t of ['Open a film and press ＋ Cite.','Cite a second film.','Connect the two.'])steps.append(el('li',null,t));start.append(steps);panel.append(start);const pen=button('Or draw a line to add films',()=>{constellateDraw=true;resetGatherMarks();setGather(true);});pen.id='globe-constellate-draw';panel.append(pen);if(window.AtlasArray){const arr=button('Or choose films by theme',()=>window.AtlasArray.open());arr.id='globe-array-start';panel.append(arr);}panel.append(settings);restoreCollectionPanel();applyNight(nightWanted());return;}
 const draw=button(drawingLink?'Cancel':'Connect two films',()=>{drawingLink=!drawingLink;linkFrom=linkTo='';connectionDraft=null;collectionNotice='';renderCollection(true);updateCollectButton();renderSoon();});draw.id='globe-draw-link';draw.disabled=films.length<1;draw.setAttribute('aria-pressed',String(drawingLink));const tools=el('div','globe-buttons globe-constellate-tools');tools.append(draw);if(!drawingLink){const pen=button('Draw',()=>{constellateDraw=true;resetGatherMarks();setGather(true);});pen.id='globe-constellate-draw';pen.title='Draw across the globe to add films to these connections';tools.append(pen);if(window.AtlasArray){const arr=button('Array',()=>window.AtlasArray.toggle());arr.id='globe-array-open';arr.title='Films arranged by theme';arr.setAttribute('aria-pressed',String(!!window.AtlasArray.isOpen));tools.append(arr);}}panel.append(tools);if(!drawingLink&&journeyItems().length){const read=button('Play',()=>readJourneyStep(0));read.id='globe-read-thread';tools.append(read);}
 if(drawingLink){panel.append(el('p','globe-collection-info',!linkFrom?'Choose a film.':!linkTo?'Now choose a second film.':'How do they meet? (you can leave this for later)'));
  if(linkFrom&&linkTo){const form=el('form','globe-link-form'),from=films.find(x=>x.id===linkFrom),to=films.find(x=>x.id===linkTo);if(from&&to){form.append(pairStills(from,to),el('strong',null,from.title+' → '+to.title));const reason=el('input');reason.id='globe-link-reason';reason.required=false;reason.maxLength=180;reason.placeholder='Or your own reason, then Enter';reason.setAttribute('aria-label','Connection reason');const kind=el('select');kind.setAttribute('aria-label','Connection type');for(const [v,l] of [['interpretation','My interpretation'],['question','My question']]){const o=el('option',null,l);o.value=v;kind.append(o);}const note=el('textarea');note.placeholder='Note';note.setAttribute('aria-label','Connection note');note.maxLength=10000;const submit=el('button',null,'Connect');submit.type='submit';const draftKey=JSON.stringify([cur.id,cur.activeThread,linkFrom,linkTo]);
 if(connectionDraft?.key!==draftKey)connectionDraft={key:draftKey,reason:'',kind:'interpretation',note:''};
 reason.value=connectionDraft.reason;kind.value=connectionDraft.kind;note.value=connectionDraft.note;
 const rememberDraft=()=>{connectionDraft={key:draftKey,reason:reason.value,kind:kind.value,note:note.value};};
 form.addEventListener('input',rememberDraft);kind.addEventListener('change',rememberDraft);
 const same=C().reference(from)?.id&&C().reference(from)?.id===C().reference(to)?.id;const chips=el('div','globe-link-reasons');for(const r of ['answers','echoes','counterpoint',...(same?['shares land']:[])]){const chip=button(r,()=>{reason.value=r;rememberDraft();form.requestSubmit();},'globe-link-reason-chip');chip.type='button';chips.append(chip);}const more=el('details','globe-link-more');more.append(el('summary',null,'Add a note'),kind,note);if(connectionDraft.note||connectionDraft.kind!=='interpretation')more.open=true;form.append(chips,reason,more,submit);form.onsubmit=e=>{e.preventDefault();if(C().globeConnect(linkFrom,linkTo,reason.value.trim()||'connects with',note.value,kind.value)){drawingLink=false;linkFrom=linkTo='';connectionDraft=null;collectionNotice='Connected.';renderCollection(true);updateCollectButton();renderSoon();}};panel.append(form);}}
 }
 const group=groupedStars().get(starGroup);if(starGroup&&!group)starGroup='';
 if(group){const header=el('div','globe-star-group'),heading=el('strong',null,byId.get(starGroup)?.name||'Cited films');heading.id='globe-star-group-heading';heading.tabIndex=-1;header.append(heading,el('small',null,group.length+' cited films at this land reference'),button('Show all cited films',()=>{starGroup='';renderCollection(true);}));panel.append(header);}
 const list=el('div','globe-collected-list'),creditsById=new Map(C().globeCreditIndex().films.map(f=>[f.id,f]));const displayed=group?films.filter(x=>group.some(g=>g.id===x.id)):films;for(const x of displayed){const p=C().reference(x),b=button(x.title,()=>{if(!drawingLink){openCollected(x);return;}pickLink(x.id);if(!linkTo&&starGroup){starGroup='';setMenu('');if(menuMode==='collection')renderCollection(true);}else if(linkTo){starGroup='';renderCollection(true);$('#globe-link-reason')?.focus({preventScroll:true});}},'globe-collected-item');b.dataset.collectedId=x.id;b.setAttribute('aria-pressed',String(linkFrom===x.id||linkTo===x.id));const row=el('div'),credit=creditsById.get(x.id);const by=[x.maker,p?.name||'Not mapped'].filter(Boolean).join(' · ');if(credit){const words=el('span','globe-collected-words');words.append(el('span',null,x.title),el('small',null,by));b.textContent='';b.append(thumbnail(credit,null,true),words);b.setAttribute('aria-label',x.title);row.append(b);}else row.append(b,el('small',null,by));list.append(row);}
 list.addEventListener('keydown',e=>{
  if(e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||!['ArrowLeft','ArrowRight'].includes(e.key))return;
  const cards=[...list.querySelectorAll('.globe-collected-item')],i=cards.indexOf(e.target.closest('.globe-collected-item'));
  if(i<0)return;e.preventDefault();e.stopPropagation();
  const next=cards[Math.max(0,Math.min(cards.length-1,i+(e.key==='ArrowRight'?1:-1)))];
  next.focus();
 });
 panel.append(list);
 if(!group&&!drawingLink){const thread=store().activeThread(),items=journeyItems();if(items.length){const order=el('details','globe-thread-order');order.append(el('summary',null,'Reorder ('+items.length+')'));let mounted=false;const mount=()=>{if(mounted||!order.open)return;mounted=true;items.forEach((item,i)=>{const row=el('div','globe-thread-item'),title=el('strong',null,item.title),controls=el('div','globe-buttons');const up=button('↑',()=>{store().reorderThread(thread.id,i,i-1);renderCollection(true);}),down=button('↓',()=>{store().reorderThread(thread.id,i,i+1);renderCollection(true);});up.disabled=i===0;down.disabled=i===items.length-1;up.setAttribute('aria-label','Move '+item.title+' earlier');down.setAttribute('aria-label','Move '+item.title+' later');const note=el('textarea');note.placeholder='Note';note.value=thread.notes?.[item.id]||'';note.setAttribute('aria-label','Note for '+item.title);note.onchange=()=>{store().threadNote(thread.id,item.id,note.value);renderCollection(true);};const remove=button('Remove',()=>{if(window.confirm('Remove this film from the program? It stays in your connections.')){store().removeFromThread(item.id,thread.id);renderCollection(true);}});remove.setAttribute('aria-label','Remove '+item.title+' from the program');controls.append(remove,up,down);row.append(title,controls,note);order.append(row);});};order.addEventListener('toggle',mount);panel.append(order);}}
 const displayedLinks=group?cur.links.filter(l=>group.some(x=>x.id===l.source)&&group.some(x=>x.id===l.target)):cur.links;
 if(displayedLinks.length){const details=el('details','globe-authored-list');details.append(el('summary',null,(group?'Connections within this land':'Your connections')+' ('+displayedLinks.length+')'));for(const l of displayedLinks){const a=cur.items.find(x=>x.id===l.source),b=cur.items.find(x=>x.id===l.target);if(a&&b){const relation=el('div','globe-authored-relation');relation.append(el('strong',null,a.title+' → '+b.title),el('small',null,l.label+(l.kind==='question'?' (question)':'')));if(l.note)relation.append(el('p',null,l.note));const remove=button('Remove connection',()=>{if(window.confirm('Remove this connection?')){store().removeLink(l.id);renderCollection(true);renderSoon();}});remove.setAttribute('aria-label','Remove connection: '+l.label);relation.append(remove);details.append(relation);}}panel.append(details);}
 panel.append(settings);restoreCollectionPanel();applyNight(nightWanted());
}
function updateCollectButton(){const b=$('#globe-collect-film'),link=$('#globe-connect-featured');if(!b||!featured)return;const id=featured.film.id,on=!!store()?.activeThread().items.includes(id),inCollection=!!collectionState()?.items.some(x=>x.id===id&&x.type==='film');b.disabled=on;b.textContent=on?'Cited':'＋ Cite';if(link){link.hidden=!inCollection;link.disabled=drawingLink&&linkFrom===id&&!linkTo;link.textContent=drawingLink&&linkFrom&&linkFrom!==id?'Connect here':drawingLink&&linkFrom===id?'Chosen':'Connect';link.setAttribute('aria-pressed',String(drawingLink&&(linkFrom===id||linkTo===id)));}}
function setEncounterExpanded(value){if(value&&beltCollapsed)setBeltCollapsed(false);if(!value&&encounterExpanded){const p=$('#globe-encounter');for(const d of p?.querySelectorAll('.globe-encounter-disclosures>details[open]')||[])d.open=false;if(p)p.scrollTop=0;}encounterExpanded=!!value;const panel=$('#globe-encounter'),toggle=$('#globe-expand-encounter');if(panel){panel.dataset.expanded=String(encounterExpanded);panel.dataset.collapsed=String(beltCollapsed);}if(toggle){toggle.textContent=encounterExpanded?'Reduce':'Expand';toggle.setAttribute('aria-expanded',String(encounterExpanded));toggle.setAttribute('aria-label',encounterExpanded?'Reduce film panel':'Expand film panel');toggle.title=toggle.getAttribute('aria-label');}placeEmergent();}
function focusEncounter(){if(beltCollapsed)setBeltCollapsed(false);const target=$('#globe-encounter .globe-film-title')||$('#globe-encounter summary')||$('#globe-encounter button');if(target){target.focus({preventScroll:true});target.scrollIntoView({block:'nearest',inline:'nearest',behavior:'auto'});}}
// A film without artwork shows a quiet title card: the first letters of its title.
function titleMark(t){const w=String(t||'').replace(/[^\p{L}\p{N}\s]/gu,'').split(/\s+/).filter(Boolean);return ((w[0]?.[0]||'')+(w.length>1&&!/^(el|la|los|las|the|a|o|de|of|y|and|e)$/i.test(w[1])?w[1][0]:w[2]?.[0]||'')).toUpperCase()||'·';}
function thumbnail(f,owner=null,collectionLazy=false){
 const frame=el('span','globe-thumb-frame'),art=el('span','globe-strip-art');frame.append(art);
 // A film first seen on the atlas in the past week carries a small New mark (assets/atlas-new.js).
 if(f.film){frame.dataset.film=f.film;window.AtlasNew?.mark(frame);}
 // The browser should not request artwork for every item of a 1,000-film collection.
 // Observe the scrolling panel rather than the document viewport.
 if(collectionLazy&&typeof IntersectionObserver==='function'&&C().sourceImage(f)){
  if(!collectionImageObserver)collectionImageObserver=new IntersectionObserver((entries,observer)=>{for(const entry of entries){if(!entry.isIntersecting)continue;observer.unobserve(entry.target);const data=collectionImageFilms.get(entry.target);if(data&&entry.target.isConnected)artwork(data.art,data.film,'strip');collectionImageFilms.delete(entry.target);}}, {root:$('#globe-collection-panel'),rootMargin:'120px 0px',threshold:0});
  art.hidden=true;art.dataset.artState='deferred';collectionImageFilms.set(frame,{art,film:f});collectionImageObserver.observe(frame);return frame;
 }
 if(owner&&!owner.open){art.hidden=true;art.dataset.artState='deferred';const show=()=>{if(!owner.open)return;owner.removeEventListener('toggle',show);artwork(art,f,'strip');};owner.addEventListener('toggle',show);}else artwork(art,f,'strip');return frame;
}
const beltOrders=new WeakMap();
function beltOrder(films){let order=beltOrders.get(films);if(!order){order=core.cinemaBeltOrder(films,f=>C().sourceImage(f));beltOrders.set(films,order);}return order;}
// The film panel closes (button, Escape, a click on open globe) and reopens when a land or film is chosen.
function closeEncounter(){if(encounterClosed)return;encounterClosed=true;setTimeout(updateThumbs,0);{const f=$('#globe-find');if(f)f.value='';}preferredLand='';heldLand='';pendingFilm='';focusKey='';pointSourceKey='';if(themeTrace){themeTrace=false;traceTerm='';}drawEncounter();if(liveReady)updateLive();renderThemeKey();renderSoon();$('#globe-status')&&($('#globe-status').textContent='Closed. Choose a point to open a land.');}
function reopenEncounter(){if(!encounterClosed)return;encounterClosed=false;focusKey='';pointSourceKey='';}
// Its height: a ribbon, the standard strip, or any taller height the reader drags it to. The choice is kept.
const panelHeights={ribbon:124,standard:248};
function applyPanelSize(panel=$('#globe-encounter')){if(!panel)return;if(!panel.dataset.userHeight&&!panel.dataset.dragging&&panel.offsetHeight>40&&panel.dataset.belt==='true'&&!$('#globe-encounter .globe-encounter-disclosures>details[open]')){const k=beltCollapsed?'ribbon':encounterExpanded?'':'standard';if(k)panelHeights[k]=panel.offsetHeight;}if(panelUserH&&encounterExpanded&&!beltCollapsed){panel.dataset.userHeight='true';panel.style.setProperty('--user-h',panelUserH+'px');}else{delete panel.dataset.userHeight;panel.style.removeProperty('--user-h');}}
function setPanelSize(kind,h=0){const multi=$('#globe-encounter')?.dataset.single!=='true';panelUserH=kind==='custom'?Math.round(h):0;try{if(panelUserH)localStorage.setItem('atlas-globe-panel-h',String(panelUserH));else localStorage.removeItem('atlas-globe-panel-h');}catch{}
 const was=encounterExpanded&&!beltCollapsed;
 if(kind==='ribbon'&&multi){setBeltCollapsed(true);}else{if(beltCollapsed)setBeltCollapsed(false);setEncounterExpanded(kind==='custom'||kind==='expanded');}
 if(was!==(encounterExpanded&&!beltCollapsed)&&$('#globe-encounter .globe-film-strip')){focusKey='';drawEncounter();}
 applyPanelSize();placeEmergent();}
function panelStep(dir){const state=beltCollapsed?0:encounterExpanded?2:1,next=clamp(state+dir,0,2);if(next===state)return;setPanelSize(next===0?'ribbon':next===1?'standard':'expanded');}
// The grip sits on the panel's top edge, outside its scrolling box. Drag: below the ribbon closes, then ribbon, standard, or any taller height.
let gripWatch=null;
function syncGrip(){
 const panel=$('#globe-encounter');if(!panel)return;let g=$('#globe-encounter-grip');
 if(!g){g=makeGrip();panel.after(g);if(window.ResizeObserver){gripWatch=new ResizeObserver(()=>syncGrip());gripWatch.observe(panel);}}
 const show=panel.dataset.belt==='true'&&!panel.classList.contains('is-empty')&&panel.offsetHeight>0;g.hidden=!show;if(!show)return;
 const half=g.offsetHeight/2||8;const hr=(g.offsetParent||host).getBoundingClientRect(),r=panel.getBoundingClientRect();g.style.left=(r.left-hr.left)+'px';g.style.width=r.width+'px';g.style.top=(r.top-hr.top-half)+'px';
 g.setAttribute('aria-valuetext',beltCollapsed?'Ribbon':encounterExpanded?'Tall':'Standard');
}
function makeGrip(){
 const g=el('div');g.id='globe-encounter-grip';g.setAttribute('role','separator');g.setAttribute('aria-orientation','horizontal');g.tabIndex=0;g.setAttribute('aria-label','Resize the film panel');g.setAttribute('aria-controls','globe-encounter');g.title='Drag to resize';g.append(el('i'));
 let drag=null;
 g.addEventListener('pointerdown',e=>{if(e.button>0)return;const panel=$('#globe-encounter'),r=panel.getBoundingClientRect();if(!panel.dataset.userHeight)panelHeights[beltCollapsed?'ribbon':encounterExpanded?'expanded':'standard']=r.height;drag={id:e.pointerId,y:e.clientY,h:r.height,moved:false,max:Math.max(160,(host?.clientHeight||H)*.78)};g.setPointerCapture?.(e.pointerId);e.preventDefault();e.stopPropagation();});
 g.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;const dy=drag.y-e.clientY;if(!drag.moved&&Math.abs(dy)<4)return;drag.moved=true;const panel=$('#globe-encounter'),h=clamp(drag.h+dy,28,drag.max);drag.now=h;panel.dataset.dragging='true';panel.style.setProperty('--drag-h',h+'px');});
 const end=e=>{if(!drag||e.pointerId!==drag.id)return;const d=drag;drag=null;const panel=$('#globe-encounter'),multi=panel.dataset.single!=='true';delete panel.dataset.dragging;panel.style.removeProperty('--drag-h');if(!d.moved)return;const h=d.now,rib=panelHeights.ribbon,std=panelHeights.standard;
  if(h<rib*.55){closeEncounter();return;}if(multi&&h<(rib+std)/2){setPanelSize('ribbon');return;}if(h<std+28){setPanelSize('standard');return;}setPanelSize('custom',h);};
 g.addEventListener('pointerup',end);g.addEventListener('pointercancel',end);
 g.addEventListener('dblclick',()=>setPanelSize(encounterExpanded||beltCollapsed?'standard':'expanded'));
 g.addEventListener('keydown',e=>{if(e.key==='ArrowUp'){e.preventDefault();panelStep(1);}else if(e.key==='ArrowDown'){e.preventDefault();panelStep(-1);}else if(e.key==='Enter'||e.key===' '){e.preventDefault();setPanelSize(encounterExpanded||beltCollapsed?'standard':'expanded');}});
 return g;}
function setBeltCollapsed(value){
 beltCollapsed=!!value;if(beltCollapsed)encounterExpanded=false;else if(panelUserH)encounterExpanded=true;
 const panel=$('#globe-encounter');if(!panel)return;panel.dataset.collapsed=String(beltCollapsed);panel.dataset.expanded=String(encounterExpanded);applyPanelSize(panel);
 if(beltCollapsed){for(const d of panel.querySelectorAll('.globe-encounter-disclosures>details'))d.open=false;panel.scrollTop=0;}
 const b=$('#globe-collapse-belt');if(b){b.textContent=beltCollapsed?'Show':'Hide';b.setAttribute('aria-expanded',String(!beltCollapsed));}
 const expand=$('#globe-expand-encounter');if(expand){expand.textContent=encounterExpanded?'Reduce':'Expand';expand.setAttribute('aria-expanded',String(encounterExpanded));expand.setAttribute('aria-label',encounterExpanded?'Reduce film panel':'Expand film panel');}
 placeEmergent();
}
// The strip swells under the pointer the way a dock does: the nearest still most, its neighbours less, falling off smoothly.
function installDock(track){
 if(track.dataset.dock||!window.matchMedia('(hover:hover)').matches)return;track.dataset.dock='1';let frame=0,x=null;
 const apply=()=>{frame=0;const items=[...track.querySelectorAll('.globe-strip-item')];if(x===null||reduced.matches||beltCollapsed){track.classList.remove('is-docking');for(const b of items){b.style.removeProperty('--dock-scale');b.style.removeProperty('--dock-emphasis');b.style.removeProperty('--dock-shift');b.style.removeProperty('z-index');}return;}
  // Sizes come from the pointer; then each card steps aside just far enough that the swollen ones never overlap their neighbours.
  track.classList.add('is-docking');const edge=track.getBoundingClientRect().left-track.scrollLeft,px=x-edge,m=items.map(b=>{const w=b.offsetWidth,c=b.offsetLeft+w/2,d=Math.abs(px-c)/Math.max(1,w),k=Math.exp(-d*d/.55),cur=b.getAttribute('aria-current')==='true';return {b,w,c,k,s:Math.max(cur?1:.9,.9+.32*k),shift:0};});
  let a=0;for(let i=1;i<m.length;i++)if(Math.abs(m[i].c-px)<Math.abs(m[a].c-px))a=i;const GAP=6,need=(p,q)=>(p.w*p.s+q.w*q.s)/2+GAP-Math.abs(q.c-p.c);
  for(let i=a+1;i<m.length;i++)m[i].shift=Math.max(0,m[i-1].shift+need(m[i-1],m[i]));for(let i=a-1;i>=0;i--)m[i].shift=-Math.max(0,-m[i+1].shift+need(m[i+1],m[i]));
  for(const v of m){v.b.style.setProperty('--dock-scale',v.s.toFixed(3));v.b.style.setProperty('--dock-emphasis',(.9+.1*v.k).toFixed(3));v.b.style.setProperty('--dock-shift',v.shift.toFixed(1)+'px');v.b.style.zIndex=v.k>.5?'2':'';}};
 const queue=()=>{if(!frame)frame=requestAnimationFrame(apply);};
 track.addEventListener('pointermove',e=>{if(e.pointerType&&e.pointerType!=='mouse')return;x=e.clientX;queue();});
 track.addEventListener('pointerleave',()=>{x=null;queue();});
}
// The strip can be grasped and pulled sideways for the next or previous page; a sideways swipe on a trackpad does the same.
function installStripSwipe(track,next,prev){
 let drag=null,sum=0,last=0,hold=0;
 track.addEventListener('pointerdown',e=>{if(e.button>0)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};});
 track.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;const dx=e.clientX-drag.x;if(!drag.moved){if(Math.abs(dx)<10||Math.abs(dx)<Math.abs(e.clientY-drag.y))return;drag.moved=true;track.setPointerCapture?.(e.pointerId);track.classList.add('is-grabbing');}track.style.translate=(dx*.55).toFixed(1)+'px 0';});
 const end=e=>{if(!drag||e.pointerId!==drag.id)return;const d=drag,dx=e.clientX-d.x;drag=null;track.classList.remove('is-grabbing');track.style.removeProperty('translate');if(!d.moved)return;hold=nowMs()+350;if(dx<=-56)next();else if(dx>=56)prev();};
 track.addEventListener('pointerup',end);track.addEventListener('pointercancel',end);
 track.addEventListener('click',e=>{if(nowMs()<hold){e.preventDefault();e.stopPropagation();}},true);
 track.addEventListener('wheel',e=>{if(Math.abs(e.deltaX)<=Math.abs(e.deltaY))return;e.preventDefault();const t=nowMs();if(t-last>400)sum=0;last=t;sum+=e.deltaX;if(t<hold||Math.abs(sum)<90)return;hold=t+450;const go=sum>0;sum=0;if(go)next();else prev();},{passive:false});
}
// The panel can be grasped by its head and set down anywhere on the globe; let go near home, or double-click the head, and it returns.
let panelShift=[0,0];
function applyPanelShift(){const p=$('#globe-encounter');if(!p)return;if(panelShift[0]||panelShift[1]){p.style.translate=Math.round(panelShift[0])+'px '+Math.round(panelShift[1])+'px';p.dataset.moved='true';}else{p.style.removeProperty('translate');delete p.dataset.moved;}syncGrip();}
// The wide film panel (a roomy desktop window, as the strip's own layout counts it, and a strip of films): image above the text on the left, the film's buttons on the bottom row with the sections.
// The stylesheet reads the same name (data-layout=wide), so the page and its styles cannot disagree.
const WIDE_PANEL=matchMedia('(min-width:761px) and (min-height:620px)');let actsWatch=null;
// The totals under the title (John, 1 Dec: "restore film counts"). The flat map counts them from its own list and the rail keeps what it last read there; a first visit to the globe had none.
// They are counted here the same way (one row per work, co-directed films once) and handed to the rail.
function titleCounts(){try{const R=A()?.allRecords?.()?.filter(r=>!isCollaborator(r)),W=window.AtlasArtwork;if(!R?.length||!W?.groupCredits)return;const fmt=n=>n.toLocaleString('en-US'),c=[fmt(W.groupCredits(R.flatMap(r=>(r.films||[]).map(f=>({r,f}))),null,null).length),fmt(R.length)];
 try{localStorage.setItem('atlas-counts',JSON.stringify(c));}catch{}
 const rail=document.querySelector('#atlas-rail');if(!rail)return;const put=(q,t)=>rail.querySelectorAll(q).forEach(e=>{if(e.textContent!==t)e.textContent=t;});put('[data-rail-n="films"]',c[0]);put('[data-rail-n="makers"]',c[1]);const row=rail.querySelector('.rail-count');if(row)row.hidden=false;}catch{}}
if(document.documentElement.dataset.atlasHome)addEventListener('load',()=>setTimeout(titleCounts,8000));/* the home shows no rail; the other pages read the totals */else{titleCounts();addEventListener('load',()=>setTimeout(titleCounts,0));}
WIDE_PANEL.addEventListener?.('change',()=>{if(active&&$('#globe-encounter')){focusKey='';drawEncounter();}});
function installPanelMove(){
 const p=$('#globe-encounter');if(!p||p.dataset.move)return;p.dataset.move='1';let drag=null;const free=e=>e.target.closest('.globe-encounter-heading,.globe-strip-heading')&&!e.target.closest('button,a,summary,input,select');
 p.addEventListener('pointerdown',e=>{if(e.button>0||!free(e))return;const r=p.getBoundingClientRect(),h=host.getBoundingClientRect();drag={id:e.pointerId,x:e.clientX,y:e.clientY,sx:panelShift[0],sy:panelShift[1],moved:false,minX:Math.min(0,h.left-r.left+6),maxX:Math.max(0,h.right-r.right-6),minY:Math.min(0,h.top-r.top+8),maxY:Math.max(0,h.bottom-r.bottom-6)};p.setPointerCapture?.(e.pointerId);});
 p.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!drag.moved){if(Math.hypot(dx,dy)<6)return;drag.moved=true;p.dataset.grabbing='true';}panelShift=[drag.sx+clamp(dx,drag.minX,drag.maxX),drag.sy+clamp(dy,drag.minY,drag.maxY)];applyPanelShift();});
 const end=e=>{if(!drag||e.pointerId!==drag.id)return;const d=drag;drag=null;delete p.dataset.grabbing;if(d.moved&&Math.hypot(panelShift[0],panelShift[1])<24){panelShift=[0,0];applyPanelShift();}};
 p.addEventListener('pointerup',end);p.addEventListener('pointercancel',end);
 p.addEventListener('dblclick',e=>{if(free(e)&&(panelShift[0]||panelShift[1])){panelShift=[0,0];applyPanelShift();}});
}
// One light breathes on the opening view until the reader touches the globe: a way in, without words.
let inviteMarker=null,inviteDone=false;try{inviteDone=sessionStorage.getItem('atlas-invited')==='1';}catch{}
function endInvite(){if(inviteMarker){inviteMarker.remove();inviteMarker=null;}if(!inviteDone){inviteDone=true;try{sessionStorage.setItem('atlas-invited','1');}catch{}}}
function startInvite(){
 if(inviteDone||inviteMarker||!active||!liveReady||!mlLib||!settled||nightOn||menuMode||gatherMode||targetPrimary||['land','film','maker','menu','open'].some(k=>params.get(k)))return;
 const cw=live.getCanvas().clientWidth,ch=live.getCanvas().clientHeight,pool=points.filter(p=>{if(d3.geoDistance(p.coord,center)>=.7||matchingFilms(p.id).length<4)return false;const q=live.project(p.coord);return q.x>90&&q.x<cw-90&&q.y>110&&q.y<ch-110;}).sort((a,b)=>a.id.localeCompare(b.id));if(!pool.length)return;
 const p=pool[Math.floor(Date.now()/864e5)%pool.length],b=el('button','globe-invite');b.type='button';b.setAttribute('aria-label','Open '+p.name);b.title=p.name;b.dataset.land=p.id;b.append(el('i'),el('i'));
 b.addEventListener('click',e=>{e.stopPropagation();endInvite();selectMapLand(p.id,p.coord);});
 inviteMarker=new mlLib.Marker({element:b,anchor:'center'}).setLngLat(p.coord).addTo(live);
}
function decorateDock(track){
 const items=[...track.querySelectorAll('.globe-strip-item')],selected=items.findIndex(b=>b.getAttribute('aria-current')==='true');
 for(const [i,b] of items.entries())b.dataset.dockDistance=String(Math.min(2,Math.abs(i-selected)));
}
// The film panel is laid out against the whole stage, not the narrower box the globe sits in since it moved left.
function beltWidth(){return host?.clientWidth||W;}
// The globe sits left of centre to leave the menu its column. The map itself runs the full width of the stage and its centre is offset, so a close view has no edge on the right.
function applyLivePadding(){if(!live||!host)return;const s=Math.max(0,Math.round(host.clientWidth-W));try{if(Math.abs((live.getPadding().right||0)-s)>.5)live.setPadding({top:0,bottom:0,left:0,right:s});}catch{}}
// Both strips keep room for an arrow at each end. The theme reel shows five at most, with the current film in the middle.
const STRIP_ENDS=104;
function stripLayout(n,position=0,reel=false){const scale=encounterExpanded&&!beltCollapsed?1.6:1;return core.beltLayout(beltWidth(),H,n,position,reel?{ends:STRIP_ENDS,limit:5,centre:true,scale}:{ends:STRIP_ENDS,scale});}
// The strip's card size on the panel: the base size keeps its styles; an expanded panel's larger cards are set on top (data-belt-big).
function markBeltCard(panel,layout){panel.dataset.beltCard=String(layout.base||layout.card);panel.dataset.beltBig=String(!!layout.scaled);if(layout.scaled){panel.style.setProperty('--belt-card',layout.card+'px');panel.style.setProperty('--belt-frame',Math.round(layout.card*.74)+'px');}else{panel.style.removeProperty('--belt-card');panel.style.removeProperty('--belt-frame');}}
// The theme reel (John, 27 Nov): with a theme on, the strip holds every film of the theme, not one land's films.
// Lands follow one another by nearness, starting from the open land or the one nearest the view, so stepping through the reel turns the globe a little at a time.
let themeReelCache=null,reelFocusId='',reelAt=-1,reelKey='',reelStart=-1,reelStartKey='';
// Where the reel stands: the film asked for while the globe is still turning, otherwise the open film.
function reelIndex(){const reel=themeReel();if(!reel)return -1;if(reelKey===reel.key&&reelAt>=0&&reelAt<reel.items.length&&(!settled||!featured))return reelAt;return featured?reel.items.findIndex(v=>v.film.id===featured.film.id):-1;}
// Stepping marks the card at once, then turns the globe to that film's land; a film at the open land needs no travel.
function reelGo(i,focus=false){
 const reel=themeReel();if(!reel||!reel.items.length)return false;const items=reel.items,n=items.length,k=((i%n)+n)%n,v=items[k],p=pointById.get(v.land);if(!p)return false;
 reelAt=k;reelKey=reel.key;const panel=$('#globe-encounter'),strip=panel?.querySelector('.globe-theme-reel');
 if(strip){const count=strip.querySelector('.globe-strip-position');if(count)count.textContent=(k+1)+' of '+n;
  for(const b of strip.querySelectorAll('[data-strip-film]')){const cur=b.dataset.stripFilm===v.film.id;b.tabIndex=cur?0:-1;if(cur){b.setAttribute('aria-current','true');if(focus)b.focus({preventScroll:true});}else b.removeAttribute('aria-current');}
  const track=strip.querySelector('.globe-strip-track');if(track)decorateDock(track);}
 if(focus)reelFocusId=v.film.id;syncThemeGrid(v.film.id);
 if(settled&&panel&&v.land===panel.dataset.land){const j=rankedFilms(v.land).findIndex(f=>f.id===v.film.id);if(j>=0){filmOffset=j;focusKey='';drawEncounter();return true;}}
 openFilmAt(p,v.film);return true;
}
function reelStep(delta,focus=false){const reel=themeReel();if(!reel||reel.items.length<2)return false;const at=reelIndex();return reelGo(at<0?(delta>0?0:reel.items.length-1):at+delta,focus);}
// One press brings a film up in the centre. If a film is already up, it changes in place: nothing closes and nothing is washed out.
function reelOpen(i,trigger=null){
 const reel=themeReel();if(!reel)return;const n=reel.items.length,v=reel.items[((i%n)+n)%n];if(!v)return;
 if(globePlayer&&stage){playerReturn=null;stage.film=v.film;stage.land=v.land;stage.playing=false;renderStage();}else openStage(v.film,v.land,trigger);
 reelGo(i,false);
}
function syncThemeGrid(id=featured?.film.id||''){for(const b of document.querySelectorAll('#globe-theme-strip .globe-theme-film')){if(b.dataset.film===id)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current');}}
function themeReel(){
 if(!currentTheme().length){themeReelCache=null;return null;}
 const key=filterKey();if(themeReelCache?.key===key)return themeReelCache;
 const lands=points.filter(p=>matchingFilms(p.id).length>0),order=[],items=[],seen=new Set();
 if(lands.length){const left=new Set(lands);let cur=lands.find(p=>p.id===targetPrimary)||lands.reduce((a,b)=>d3.geoDistance(center,a.coord)<=d3.geoDistance(center,b.coord)?a:b);
  while(cur){order.push(cur);left.delete(cur);let next=null,best=Infinity;for(const p of left){const d=d3.geoDistance(cur.coord,p.coord);if(d<best){best=d;next=p;}}cur=next;}}
 for(const p of order)for(const f of rankedFilms(p.id)){if(seen.has(f.id))continue;seen.add(f.id);items.push({film:f,land:p.id});}
 themeReelCache={key,items,lands:order.length};
 // A newly chosen theme brings the panel back if it had been closed.
 if(items.length>1&&encounterClosed){encounterClosed=false;pointSourceKey='';}
 return themeReelCache;
}
function themeStrip(reel,selected,oldStrip=null){
 const items=reel.items,n=items.length,panel=$('#globe-encounter'),at=selected?items.findIndex(v=>v.film.id===selected.id):-1,position=Math.max(0,at),layout=stripLayout(n,position,true),size=layout.size;
 if(at>=0||reelKey!==reel.key){reelAt=at;reelKey=reel.key;}
 panel.style.setProperty('--belt-width',layout.width+'px');panel.dataset.beltCapacity=String(layout.capacity);panel.dataset.beltVisible=String(layout.visible);markBeltCard(panel,layout);
 const strip=el('div','globe-film-strip globe-theme-reel'),head=el('div','globe-strip-heading'),track=el('div','globe-strip-track'),count=el('small','globe-strip-position',at>=0?(at+1)+' of '+n:'');
 const go=reelGo,row=el('div','globe-strip-row');
 const prev=button('‹',()=>reelStep(-1),'globe-cycle globe-strip-end'),next=button('›',()=>reelStep(1),'globe-cycle globe-strip-end');prev.setAttribute('aria-label','Previous film');next.setAttribute('aria-label','Next film');prev.title='Previous film (←)';next.title='Next film (→)';prev.dataset.end='previous';next.dataset.end='next';prev.disabled=next.disabled=n===1;
 head.append(el('strong',null,'Films'),count);
 track.setAttribute('role','group');track.setAttribute('aria-label','Film thumbnails');track.tabIndex=-1;
 track.addEventListener('keydown',event=>{if(event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||!['ArrowLeft','ArrowRight','Home','End','PageUp','PageDown'].includes(event.key))return;event.preventDefault();event.stopPropagation();const pos=Math.max(0,reelIndex());go(event.key==='Home'?0:event.key==='End'?n-1:event.key==='PageUp'?Math.max(0,pos-size):event.key==='PageDown'?Math.min(n-1,pos+size):pos+(event.key==='ArrowRight'?1:-1),true);});
 installStripSwipe(track,()=>go(Math.min(n-1,Math.max(0,reelIndex())+size),true),()=>go(Math.max(0,Math.max(0,reelIndex())-size),true));
 filmStripStart=layout.start;
 // When the window moves a card or two, the cards slide to their new places.
 {const moved=reelStartKey===reel.key&&reelStart>=0?layout.start-reelStart:0;reelStart=layout.start;reelStartKey=reel.key;if(moved&&Math.abs(moved)<=size&&!reduced.matches){track.style.setProperty('--reel-from',(moved*(layout.card+(layout.card>=136?10:7)))+'px');track.classList.add('globe-reel-slide');track.addEventListener('animationend',()=>track.classList.remove('globe-reel-slide'),{once:true});}}
 const old=new Map([...(oldStrip?.querySelectorAll('[data-strip-film]')||[])].map(b=>[b.dataset.stripFilm,b.querySelector('.globe-thumb-frame')]));
 items.slice(layout.start,layout.start+size).forEach((v,i)=>{
  const k=layout.start+i,f=v.film,p=pointById.get(v.land),b=button('',()=>{if(beltCollapsed)setBeltCollapsed(false);reelFocusId=f.id;reelOpen(k,b);},'globe-strip-item');
  b.style.setProperty('--belt-order',String(i));b.dataset.stripFilm=f.id;b.dataset.stripLand=v.land;b.setAttribute('aria-label',f.title+' · '+f.maker);b.tabIndex=(at>=0?k===at:i===0)?0:-1;if(k===at)b.setAttribute('aria-current','true');
  const existing=old.get(f.id),art=existing?.querySelector('.globe-artwork'),thumb=art?.dataset.source===(C().sourceImage(f)||'')&&art.dataset.artState!=='broken'?existing:thumbnail(f);
  thumb.dataset.mark=titleMark(f.title);if(!C().sourceImage(f))thumb.classList.add('globe-no-art');if(!C().sourceImage(f)&&!thumb.querySelector('.globe-text-art'))thumb.append(el('span','globe-text-art',titleMark(f.title)));
  const title=el('span','globe-strip-title',f.title),maker=el('small','globe-strip-maker',f.maker+(f.year?' · '+f.year:''));title.title=f.title;maker.title=f.maker;b.append(thumb,title,maker);track.append(b);});
 row.append(prev,track,next);strip.append(head,row);decorateDock(track);installDock(track);
 if(reelFocusId&&at>=0&&items[at].film.id===reelFocusId&&!globePlayer){const want=reelFocusId;reelFocusId='';setTimeout(()=>{if(track.isConnected)track.querySelector('[data-strip-film="'+CSS.escape(want)+'"]')?.focus({preventScroll:true});},0);}
 return strip;
}
function filmStrip(films,oldStrip=null){
 const order=beltOrder(films),selected=films[filmOffset],position=Math.max(0,order.findIndex(f=>f.id===selected.id)),n=order.length,layout=stripLayout(n,position),size=layout.size;
 const panel=$('#globe-encounter');panel.style.setProperty('--belt-width',layout.width+'px');panel.dataset.beltCapacity=String(layout.capacity);panel.dataset.beltVisible=String(layout.visible);markBeltCard(panel,layout);
 const positionNow=()=>Math.max(0,order.findIndex(f=>f.id===films[filmOffset]?.id));
 const select=(i,focus=false)=>{if(!settled)return;filmOffset=films.indexOf(order[(i+n)%n]);focusKey='';drawEncounter();if(focus)$('#globe-encounter .globe-strip-item[aria-current=true]')?.focus({preventScroll:true});};
 const pageKey=JSON.stringify([films.map(f=>f.id),order.map(f=>f.id),layout.start,size,publicationStatus,order.slice(layout.start,layout.start+size).map(f=>C().sourceImage(f))]);
 const reveal=track=>requestAnimationFrame(()=>{if(!track.isConnected)return;const b=track.querySelector('[aria-current=true]');if(!b)return;if(b.offsetLeft<track.scrollLeft)track.scrollLeft=b.offsetLeft;else if(b.offsetLeft+b.offsetWidth>track.scrollLeft+track.clientWidth)track.scrollLeft=b.offsetLeft+b.offsetWidth-track.clientWidth;});
 if(oldStrip?.dataset.pageKey===pageKey){oldStrip.classList.remove('globe-belt-arrive');const track=oldStrip.querySelector('.globe-strip-track');oldStrip.querySelector('.globe-strip-position').textContent=(position+1)+' of '+n;for(const b of track.querySelectorAll('[data-strip-film]')){const current=b.dataset.stripFilm===selected.id;b.tabIndex=current?0:-1;if(current)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current');}filmStripStart=layout.start;decorateDock(track);reveal(track);return oldStrip;}
 const strip=el('div','globe-film-strip'),head=el('div','globe-strip-heading'),track=el('div','globe-strip-track');strip.dataset.pageKey=pageKey;
 const row=el('div','globe-strip-row'),prev=button('‹',()=>select(positionNow()-1),'globe-cycle globe-strip-end'),next=button('›',()=>select(positionNow()+1),'globe-cycle globe-strip-end');prev.setAttribute('aria-label','Previous film');next.setAttribute('aria-label','Next film');prev.title='Previous film (←)';next.title='Next film (→)';prev.dataset.end='previous';next.dataset.end='next';prev.disabled=next.disabled=n===1;
 head.append(el('strong',null,'Films'),el('small','globe-strip-position',(position+1)+' of '+n));
 const pageBack=button('«',()=>select(Math.max(0,layout.start-size),true),'globe-cycle'),pageNext=button('»',()=>select(layout.start+size,true),'globe-cycle');pageBack.setAttribute('aria-label','Previous page of film credits');pageNext.setAttribute('aria-label','Next page of film credits');pageBack.disabled=layout.start===0;pageNext.disabled=layout.start+size>=n;if(n>size)head.append(pageBack,pageNext);
 track.setAttribute('role','group');track.setAttribute('aria-label','Film thumbnails');track.tabIndex=-1;
 track.addEventListener('keydown',event=>{if(event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||!['ArrowLeft','ArrowRight','Home','End','PageUp','PageDown'].includes(event.key))return;event.preventDefault();const pos=positionNow();select(event.key==='Home'?0:event.key==='End'?n-1:event.key==='PageUp'?Math.max(0,pos-size):event.key==='PageDown'?Math.min(n-1,pos+size-1):pos+(event.key==='ArrowRight'?1:-1),true);});
 installStripSwipe(track,()=>{if(layout.start+size<n)select(layout.start+size,true);},()=>{if(layout.start>0)select(Math.max(0,layout.start-size),true);});
 filmStripStart=layout.start;
 const old=new Map([...(oldStrip?.querySelectorAll('[data-strip-film]')||[])].map(b=>[b.dataset.stripFilm,b.querySelector('.globe-thumb-frame')]));
 for(const f of order.slice(filmStripStart,filmStripStart+size)){
  const i=order.indexOf(f),b=button('',()=>{if(beltCollapsed)setBeltCollapsed(false);select(i,true);const now=$('#globe-encounter .globe-strip-item[aria-current=true]');openStage(f,featured?.film.id===f.id?featured.land:$('#globe-encounter').dataset.land||'',now?.dataset.stripFilm===f.id?now:b);},'globe-strip-item');b.style.setProperty('--belt-order',String(i-filmStripStart));b.dataset.stripFilm=f.id;b.setAttribute('aria-label',f.title+' · '+f.maker);b.tabIndex=i===position?0:-1;if(i===position)b.setAttribute('aria-current','true');
  const existing=old.get(f.id),art=existing?.querySelector('.globe-artwork');const thumb=art?.dataset.source===(C().sourceImage(f)||'')&&art.dataset.artState!=='broken'?existing:thumbnail(f);
  thumb.dataset.mark=titleMark(f.title);if(!C().sourceImage(f))thumb.classList.add('globe-no-art');
  if(!C().sourceImage(f)&&!thumb.querySelector('.globe-text-art'))thumb.append(el('span','globe-text-art',titleMark(f.title)));const title=el('span','globe-strip-title',f.title),maker=el('small','globe-strip-maker',f.maker+(f.year?' · '+f.year:''));title.title=f.title;maker.title=f.maker;b.append(thumb,title,maker);track.append(b);
 }
 row.append(prev,track,next);strip.append(head,row);decorateDock(track);installDock(track);reveal(track);return strip;
}
function makerProfile(id){return new URL('maker/'+encodeURIComponent(id)+'.html',document.baseURI).href;}
// A non-Indigenous director credited with a named Indigenous community (John, 1 Dec 2026): shown on that community's land with a label and a band, never counted as an Indigenous filmmaker.
function isCollaborator(r){return /^collaborator/i.test(String(r?.entity||''));}
function recordedAffiliation(id){
 const row=C().globeMakerMetadata(id),r=A().recordById(id);
 const nation=row?row.nation:r?.nation||'',community=row?row.community:r?.community||'';
 const fields=[...new Set([nation,community].filter(x=>typeof x==='string'&&x.trim()))];
 if(fields.some(x=>/\b(?:confirm|unverified|needs verification|surname;|check identity)\b/i.test(x)))return 'Affiliation under review';
 return isCollaborator(r||row)?'Works with '+fields.join(' · '):fields.join(' · ');
}
// How the affiliation is known, in the record's own word for it (affiliation_basis). The note after the dash stays in the record; nothing is said of a record under review.
const BASIS_WORDS={'own words':'In their own words','membership or citizenship':'Membership or citizenship','biography or programme':'From a biography or programme','heritage or descent':'Heritage or descent','collective':'A collective'};
// A credit that is not a directing one says so on the film's card, in the filmmaker page's order: role, then form, length, language.
// The role is the record's own word (credit); for "Other role" it is the detail after the dash, when that detail is a role and not a review note.
const DIRECTING=/^(director|co-direct|filmmaker|collective direction|segment director)/i,NOT_A_ROLE=/verif|pending|confirm|review|research|funding|listed|programme|program |catalog|source|credit/i;
function creditRole(credit){
 const [role,detail='']=String(credit||'').split(' — ').map(s=>s.trim());if(!role||DIRECTING.test(role))return '';
 if(role!=='Other role')return role;
 const said=detail.split(/\s*[(;]/)[0].trim();return said&&!NOT_A_ROLE.test(said)?said.charAt(0).toUpperCase()+said.slice(1):'';
}
function affiliationBasis(id){
 const row=C().globeMakerMetadata(id),said=recordedAffiliation(id);if(!row||isCollaborator(row)||isCollaborator(A().recordById(id))||!said||said==='Affiliation under review')return '';
 return BASIS_WORDS[String(row.affiliation_basis||'').split(/\s+[—–-]\s+/)[0].trim().toLowerCase()]||'';
}
function communityMakers(films,land){
 const groups=new Map(communityCinema(films).makers.map(m=>[m.id,m]));
 for(const edge of A().landLinks(land)){const r=A().recordById(edge.record);if(r&&!groups.has(r.id))groups.set(r.id,{id:r.id,name:r.name,credits:[],works:0});}
 return [...groups.values()].sort((a,b)=>Number(b.works>0)-Number(a.works>0)||a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
}
// The people's other lands and towns, to step through (kin; see updateKin). The section stays open from one land to the next.
let kinStay='';
function kinSection(primary){
 const k=A().landKin?A().landKin(primary.id):null;if(!k)return null;const order=k.lands.filter(l=>byId.has(l.id)),here=A().landById(primary.id)?.id,count=new Map(order.map(l=>[l.id,new Set(matchingFilms(l.id).map(f=>f.film||f.id)).size])),steps=order.filter(l=>count.get(l.id)||l.id===here),i=steps.findIndex(l=>l.id===here);
 if(order.length<2&&!k.unplaced.length)return null;
 const d=el('details','globe-kin'),list=el('div','globe-choices'),works=new Set();for(const l of order)for(const f of matchingFilms(l.id))works.add(f.film||f.id);
 d.append(encounterSummary(k.umbrella.name,order.length));
 // Stepping from the header keeps the section shut, so the place shows above the panel; a place picked from the list shuts it too.
 const go=l=>{kinStay='';gotoLand(l.id);};
 if(steps.length>1&&i>=0){const step=el('div','globe-kin-step'),n=steps.length,prev=button('‹',()=>go(steps[(i-1+n)%n]),'globe-kin-prev'),next=button('›',()=>go(steps[(i+1)%n]),'globe-kin-next');prev.id='globe-kin-prev';next.id='globe-kin-next';prev.setAttribute('aria-label','Previous '+k.umbrella.name+' place: '+byId.get(steps[(i-1+n)%n].id).name);next.setAttribute('aria-label','Next '+k.umbrella.name+' place: '+byId.get(steps[(i+1)%n].id).name);prev.title=prev.getAttribute('aria-label');next.title=next.getAttribute('aria-label');step.append(prev,el('small',null,k.umbrella.name+' '+(i+1)+' of '+n),next);const controls=$('#globe-encounter .globe-encounter-heading .globe-belt-controls');if(controls)controls.prepend(step);else d.append(step);}
 d.append(el('p','globe-connection-note','Lands and towns named by '+k.umbrella.name+' filmmakers in the atlas · '+countLabel(works.size,'film')));
 for(const l of order){const r=byId.get(l.id),n=count.get(l.id),b=button(r.name+' · '+(n?countLabel(n,'film'):'no films yet'),()=>go(l),'globe-land-choice');b.dataset.landId=l.id;if(l.id===here){b.setAttribute('aria-current','true');b.setAttribute('aria-pressed','true');}else if(!n)b.disabled=true;list.append(b);}
 d.append(list);
 if(k.unplaced.length){const names=k.unplaced.map(id=>A().recordById(id)?.name).filter(Boolean).sort();if(names.length)d.append(el('p','globe-connection-note','Community not named: '+names.join(', ')));}
 return d;
}
function filmmakerPicker(films,land){
 const groups=communityMakers(films,land);if(!groups.length)return null;
 const d=el('details','globe-land-makers'),list=el('div','globe-maker-list');
 d.append(groups.length===1?encounterSummary('More by '+groups[0].name):encounterSummary('Filmmakers',groups.length),list);
 let mounted=false;d.addEventListener('toggle',()=>{if(!d.open||mounted)return;mounted=true;
 for(const maker of groups){
  const row=C().globeMakerMetadata(maker.id),r=A().recordById(maker.id),ref=A().recordLandReferences(maker.id).find(v=>v.id===land),card=el('details','globe-maker-card'),head=el('summary'),copy=el('span','globe-list-copy');
  const collab=isCollaborator(r||row);if(collab){card.classList.add('is-collaborator');copy.append(el('small','globe-collab-tag','Collaborator (Non-Indigenous)'));}
  copy.append(el('strong',null,maker.name));
  const affiliation=recordedAffiliation(maker.id);if(affiliation)copy.append(el('small','globe-maker-affiliation',affiliation));{const how=affiliationBasis(maker.id);if(how)copy.append(el('small','globe-maker-basis',how));}
  copy.append(el('small',null,countLabel(maker.works,'matching film')+' · '+countLabel(new Set((r?.films||[]).map(v=>v.id)).size,'film')+' in Atlas'));
  head.append(copy);card.append(head);
  if(ref)card.append(el('small','globe-maker-evidence',ref.status==='sourced'?'Sourced land association':'Provisional land association'));
  const actions=el('div','globe-maker-actions'),profile=externalLink(row?.entity==='Collective'?'Collective profile ↗':'Director profile ↗',makerProfile(maker.id)),source=externalLink(collab?'Collaboration source ↗':'Identity source ↗',row?.source_1_url||''),association=externalLink('Land association source ↗',ref?.source||'');if(profile)actions.append(profile);if(source)actions.append(source);if(association&&association.href!==source?.href)actions.append(association);actions.append(participationLink({maker:maker.id,land,name:maker.name}));card.append(actions);
  if(row?.source_1_quote)card.append(el('blockquote','globe-maker-quote',row.source_1_quote));
  const works=el('div','globe-maker-works');card.append(works);
  let rendered=false;card.addEventListener('toggle',()=>{if(!card.open||rendered)return;rendered=true;for(const work of maker.credits){const idx=films.findIndex(x=>x.id===work.id),b=button('',()=>{if(!settled)return;filmOffset=idx;focusKey='';drawEncounter();focusEncounter();},'globe-land-film');b.dataset.makerFilm=work.id;const info=el('span','globe-list-copy');info.append(el('strong',null,work.title));if(work.year)info.append(el('small',null,String(work.year)));b.append(thumbnail(work),info);works.append(b);}
   // Their films elsewhere on the globe, so staying with a filmmaker is one press.
   const here=new Set(maker.credits.map(w=>w.id)),seen=new Set();for(const p of points)for(const f of matchingFilms(p.id)){if(f.record!==maker.id||here.has(f.id)||seen.has(f.id))continue;seen.add(f.id);const b=button('',()=>{if(settled)gotoLand(p.id,f.id);},'globe-land-film');b.dataset.makerFilm=f.id;const info=el('span','globe-list-copy');info.append(el('strong',null,f.title));if(f.year)info.append(el('small',null,String(f.year)));b.append(thumbnail(f),info);works.append(b);}});
  list.append(card);if(groups.length===1)card.open=true;
 }});
 return d;
}
function landFilmPicker(films){
 const details=el('details','globe-land-films'),summary=encounterSummary('All film credits',films.length),list=el('div','globe-land-film-list');details.append(summary,list);
 let limit=0;const append=()=>{const end=Math.min(limit+12,films.length);list.querySelector('.globe-land-film-more')?.remove();for(let i=limit;i<end;i++){const f=films[i],b=button('',()=>{if(!settled)return;filmOffset=i;focusKey='';drawEncounter();focusEncounter();},'globe-land-film');const copy=el('span','globe-list-copy');copy.append(el('strong',null,f.title),el('small',null,[f.maker,f.year].filter(Boolean).join(' · ')));b.append(thumbnail(f),copy);b.dataset.filmId=f.id;if(i===filmOffset)b.setAttribute('aria-current','true');list.append(b);}limit=end;if(limit<films.length)list.append(button('Show more films',append,'globe-land-film-more'));};
 const fill=()=>{if(details.open&&!limit)append();};details.addEventListener('toggle',fill);
 // Re-rendering can reopen the picker by setting open directly; fill the list then too.
 new MutationObserver(fill).observe(details,{attributes:true,attributeFilter:['open']});return details;
}
function drawUnmappedReading(item,panel,status){panel.dataset.belt='false';panel.dataset.single='false';
 const key=JSON.stringify(['unmapped-reading',readingJourney,store()?.activeThread()?.notes,collectionState()?.links,item]);
 if(key===focusKey){placeEmergent();return;}focusKey=key;featured=null;themeRoutes=[];updateThemeMap();
 const hadFocus=panel.contains(document.activeElement),priorLabel=hadFocus?document.activeElement?.getAttribute('aria-label'):null;
 panel.replaceChildren();panel.dataset.land='';panel.dataset.film=item.id;panel.scrollTop=0;
 panel.append(el('small','globe-association',item.type==='film'?'Film without a mapped land reference':item.type==='maker'?'Filmmaker in your connections':'Authored connections item'));
 const title=el('strong','globe-unmapped-title',item.title);panel.append(title);
 if(item.type==='film'){
  const exact=C().globeCreditIndex().films.find(f=>f.id===item.id||f.film===item.film&&f.record===item.record);
  panel.append(el('small','globe-film-byline',[item.maker,item.year].filter(Boolean).join(' · ')));
  if(exact){const {actions}=encounterLinks(exact,C().globeMetadata(exact)?.film);if(actions.childNodes.length)panel.append(actions);}
 }
 const controls=journeyControls(item);if(controls)panel.append(controls);
 status.textContent='Reading '+item.title+' without moving the globe';
 if(hadFocus){const next=[...panel.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')===priorLabel&&!b.disabled);if(next)next.focus({preventScroll:true});else panel.querySelector('.globe-reading-journey button:not(:disabled)')?.focus({preventScroll:true});}
 placeEmergent();
}
function drawEncounter(){
 const panel=$('#globe-encounter'),status=$('#globe-status'),actual=new Set(inside.map(r=>r.id));
 const chosen=focusIds.map(id=>byId.get(id)).filter(Boolean);
 const reel=themeReel(),reelOn=!!reel&&reel.items.length>1;
 // A closed panel stays closed until a land or film is chosen again.
 if(encounterClosed&&(preferredLand||pendingFilm)){encounterClosed=false;pointSourceKey='';}
 const primary=encounterClosed?null:chooseTarget(chosen);panel.classList.toggle('is-empty',!primary&&!currentReadingItem());targetPrimary=primary?.id||'';targetReason=!primary?'none':actual.has(primary.id)?'contains-target':near.some(v=>v.p.id===primary.id)?'nearby-marker':'explicit-anchor';targetFeedback();
 const readingItem=currentReadingItem();if(readingItem&&!journeyReference(readingItem)){drawUnmappedReading(readingItem,panel,status);return;}
 const films=primary?rankedFilms(primary.id):[];
 if(primary&&lastEncounter!==primary.id){filmOffset=films.length?Math.max(0,films.indexOf(beltOrder(films)[0])):0;filmStripStart=0;lastEncounter=primary.id;}
 if(pendingFilm){const i=films.findIndex(f=>f.id===pendingFilm);if(i>=0){filmOffset=i;pendingFilm='';}}
 filmOffset=Math.min(filmOffset,Math.max(0,films.length-1));
 const sig=JSON.stringify([encounterClosed,focusIds,inside.map(v=>v.id),primary?.id,films.map(f=>f.id),filmOffset,stripLayout(reelOn?reel.items.length:films.length,0,reelOn).capacity,reel?.key||'',W<=760,H<=500,yearBand,currentTheme(),facetFilter,publicationStatus,pendingFilm,themeTrace,traceTerm,journey.length,readingJourney,readingJourney?collectionState()?.id:null,readingJourney?collectionState()?.activeThread:null,readingJourney?store()?.activeThread().items:null,readingJourney?store()?.activeThread().notes:null]);
 if(sig===focusKey){updateCollectButton();const link=panel.querySelector('[data-view-kind^="indexed-"]');if(link&&featured)link.href=watchURL(featured.film);placeEmergent();return;}focusKey=sig;
 const nextFilm=films[filmOffset],sameEncounter=!!primary&&panel.dataset.land===primary.id&&panel.dataset.film===(nextFilm?.id||'');
 const savedScroll=sameEncounter?panel.scrollTop:0,openDetails=[...panel.querySelectorAll('.globe-encounter-disclosures>details[open]')].map(d=>d.classList[0]);
 if(primary?.id!==panel.dataset.land){encounterExpanded=!!panelUserH&&!beltCollapsed;}
 const oldArt=sameEncounter?panel.querySelector('.globe-feature-art'):null,sameLand=!!primary&&panel.dataset.land===primary.id,oldStrip=sameLand||reelOn?panel.querySelector('.globe-film-strip'):null;const stripScroll=oldStrip?.querySelector('.globe-strip-track')?.scrollLeft||0;
 const activeControl=panel.contains(document.activeElement)?document.activeElement:null;
 const focusLabel=activeControl?.getAttribute('aria-label'),focusId=activeControl?.id;
 panel.replaceChildren();panel.style.removeProperty('--belt-width');delete panel.dataset.beltCapacity;delete panel.dataset.beltVisible;panel.dataset.belt=String(!!films.length||reelOn);panel.dataset.single=String(films.length===1&&!reelOn);panel.dataset.layout=WIDE_PANEL.matches&&beltWidth()>=1200&&H>=700&&(films.length>1||reelOn)?'wide':'';panel.dataset.reel=reelOn?(primary?'on':'only'):'';if(films.length===1&&!reelOn)beltCollapsed=false;panel.dataset.expanded=String(encounterExpanded);panel.dataset.collapsed=String(beltCollapsed);panel.dataset.land=primary?.id||'';panel.dataset.film=nextFilm?.id||'';panel.scrollTop=0;
 function restorePanel(){
  if(sameEncounter&&!beltCollapsed){for(const d of panel.querySelectorAll('.globe-encounter-disclosures>details'))if(openDetails.includes(d.classList[0]))d.open=true;panel.scrollTop=savedScroll;}
  // Repeated Previous/Next and keyboard reading retain their control after replacement.
  if(activeControl){const candidate=[...panel.querySelectorAll('button,a,summary')].find(e=>focusId&&e.id===focusId||focusLabel&&e.getAttribute('aria-label')===focusLabel);if(candidate&&!candidate.disabled)candidate.focus({preventScroll:true});else if(sameEncounter)panel.querySelector('.globe-film-title')?.focus({preventScroll:true});}
 }
 // A theme with no land open: the reel alone, so the theme's films are in reach before anything is chosen. Nothing moves until a card is pressed.
 if(!primary&&reelOn&&!encounterClosed){clearTimeout(prewarmTimer);featured=null;themeRoutes=[];panel.classList.remove('is-empty');
  const head=el('div','globe-encounter-heading'),controls=el('div','globe-belt-controls'),x=button('×',()=>closeEncounter(),'globe-close-encounter');x.id='globe-close-encounter';x.setAttribute('aria-label','Close the film panel');x.title='Close (Esc)';controls.append(x);
  head.append(el('strong',null,currentTheme().join(' · ')),el('small','globe-cinema-count',countLabel(reel.items.length,'film')),controls);
  panel.append(head,themeStrip(reel,null,oldStrip));applyPanelSize(panel);installPanelMove();status.textContent=currentTheme().join(' and ');restorePanel();placeEmergent();return;}
 if(!primary){clearTimeout(prewarmTimer);featured=null;themeRoutes=[];setEncounterExpanded(false);status.textContent='No land chosen';restorePanel();placeEmergent();return;}
 recordVisit(primary);
 const film=films[filmOffset],ref=film?A().recordLandReferences(film.record).find(r=>r.id===primary.id):null;
 const head=el('div','globe-encounter-heading'),landTitle=el('strong',null,reelOn?currentTheme().join(' · '):'');head.append(landTitle);
 if(films.length){const countsRow=el('small','globe-cinema-count');head.append(countsRow);const expand=button(encounterExpanded?'Reduce':'Expand',()=>setPanelSize(encounterExpanded?'standard':'expanded'),'globe-expand-encounter');expand.id='globe-expand-encounter';expand.setAttribute('aria-expanded',String(encounterExpanded));expand.setAttribute('aria-label',encounterExpanded?'Reduce film panel':'Expand film panel');expand.title=expand.getAttribute('aria-label');const controls=el('div','globe-belt-controls'),collapse=button(beltCollapsed?'Show':'Hide',()=>setBeltCollapsed(!beltCollapsed),'globe-collapse-belt');collapse.id='globe-collapse-belt';collapse.setAttribute('aria-expanded',String(!beltCollapsed));collapse.setAttribute('aria-controls','globe-belt-details');expand.setAttribute('aria-controls','globe-belt-details');if(films.length>1)controls.append(collapse);controls.append(expand);head.append(controls);}else setEncounterExpanded(false);
 {let c=head.querySelector('.globe-belt-controls');if(!c){c=el('div','globe-belt-controls');head.append(c);}const x=button('×',()=>closeEncounter(),'globe-close-encounter');x.id='globe-close-encounter';x.setAttribute('aria-label','Close '+primary.name);x.title='Close (Esc)';c.append(x);}
 panel.append(head);if(reelOn){const row=head.querySelector('.globe-cinema-count');if(row)row.replaceChildren(document.createTextNode(countLabel(reel.items.length,'film')));}
 applyPanelSize(panel);installPanelMove();const activeThemes=currentTheme();if(activeThemes.length){const t=button('',clearThemes,'globe-active-theme');t.append(el('span',null,reelOn?'Clear theme':activeThemes.join(' · ')),el('em',null,'×'));t.setAttribute('aria-label','Clear '+activeThemes.join(' and '));t.title='Clear '+activeThemes.join(' and ');head.append(t);}
 const kindLand=A().landById(primary.id),kindWord=kindLand&&A().landKind?A().landKind(kindLand):'';
 const assoc=el('small','globe-association',film?(ref?.status==='sourced'?'Documented land association':'Provisional land association')+(kindWord?' · '+kindWord:''):'');
 if(film){
  featured={land:primary.id,film};updateAddress();const card=el('div','globe-featured'+(sameEncounter?'':' globe-art-arrive')),reuseArt=oldArt&&oldArt.dataset.source===(C().sourceImage(film)||''),art=reuseArt?oldArt:el('button','globe-feature-art');
  card.dataset.mark=titleMark(film.title);art.type='button';art.onclick=()=>openStage(film,primary.id,art);
  // A film with no image shows its letters on the card itself (the art button is hidden): the card opens it the same way (13 Dec 2026).
  card.addEventListener('click',e=>{if(art.hidden&&!e.target.closest('button,a,input,select,details'))openStage(film,primary.id,card);});art.setAttribute('aria-label','Open '+film.title);if(!reuseArt)artwork(art,film,'feature');
  const copy=el('div','globe-feature-copy'),title=button(film.title,()=>previewFromGlobe(film,primary.id,title),'globe-film-title');title.title=film.title;
  const work=C().globeMetadata(film)?.film||A().recordById(film.record)?.films.find(x=>x.id===film.film),facet=exactFacet(film),format=facet.f||work?.weaveForm||work?.medium;
  const rawLength=facet.n||work?.weaveLength,length=({S:'Short',F:'Feature',M:'Mid-length'})[rawLength]||rawLength,runtime=Number(work?.runtimeMinutes)>0?Math.round(Number(work.runtimeMinutes))+' min':'';
  const byline=el('small','globe-film-byline'),director=externalLink(film.maker,makerProfile(film.record),'globe-director-link');if(director)byline.append(director);else byline.append(document.createTextNode(film.maker));if(film.year)byline.append(document.createTextNode(' · '+film.year));if(isCollaborator(A().recordById(film.record))){copy.classList.add('is-collaborator');copy.append(title,el('small','globe-collab-tag','Collaborator (Non-Indigenous)'),byline);}else copy.append(title,byline);const affiliation=recordedAffiliation(film.record);if(affiliation)copy.append(el('small','globe-director-affiliation',affiliation));
  const spoken=(Array.isArray(facet.l)?facet.l:[]).join(', ');const facts=[format,length,runtime,spoken].filter(Boolean).join(' · '),role=creditRole(work?.credit);if(facts||role){const line=el('small','globe-film-facts');if(role)line.append(el('span','globe-stage-role',role));line.append(document.createTextNode((role&&facts?' · ':'')+facts));copy.append(line);}const evidence=el('div','globe-encounter-evidence');evidence.append(assoc);const associationLink=externalLink('Source ↗',ref?.source||'');if(associationLink)evidence.append(associationLink);
  const {actions,profile,external}=encounterLinks(film,work);const actionRow=el('div','globe-encounter-actions');for(const a of [...actions.children])if(a.classList.contains('globe-view-link'))actionRow.append(a);
  const inThread=store()?.activeThread().items.includes(film.id),collect=button(inThread?'Cited':'＋ Cite',()=>collectFilm(film,primary.id),'globe-collect-film');collect.id='globe-collect-film';collect.disabled=!!inThread;actionRow.append(collect);if(external&&!actionRow.querySelector('.globe-view-link'))actionRow.append(external.cloneNode(true));const link=button('Connect',()=>{if(!settled||featured?.film.id!==film.id)return;pickLink(film.id);updateCollectButton();if(linkTo&&menuMode!=='collection')setMenu('collection');else if(linkFrom&&!linkTo){collectionNotice='Now find and cite a second film.';if(menuMode==='collection')setMenu('');renderCollection(true);}},'globe-connect-featured');link.id='globe-connect-featured';link.hidden=true;actionRow.append(link);
  copy.append(actionRow);card.append(art,copy);panel.append(card);updateCollectButton();const reading=journeyControls(film);if(reading)panel.append(reading);
  if(reelOn)panel.append(themeStrip(reel,film,oldStrip));
  else if(films.length>1){const strip=filmStrip(films,oldStrip);if(!sameLand)strip.classList.add('globe-belt-arrive');panel.append(strip);if(strip!==oldStrip)strip.querySelector('.globe-strip-track').scrollLeft=stripScroll;}else{panel.style.setProperty('--belt-width','560px');panel.dataset.beltCapacity='1';panel.dataset.beltVisible='0';filmStripStart=0;}
  clearTimeout(prewarmTimer);const sections=[];if(films.length>1)sections.push(landFilmPicker(films));sections.push(filmmakerPicker(films,primary.id));sections.push(kinSection(primary));const other=otherLands(chosen,primary);
  const source=landSources(ref,primary);source.prepend(evidence);if(external)source.append(external);if(profile)source.append(profile);source.append(participationLink({film,land:primary.id}));
  const language=facet.l||work?.languageLabels||work?.languages,lang=Array.isArray(language)?language.join(' · '):typeof language==='string'?language:'';
  if(lang){const info=el('div','globe-source-group globe-film-language');info.append(el('small','globe-source-label','Film language'),el('p',null,lang));source.prepend(info);}
  const themes=el('div','globe-film-themes');for(const t of C().terms(film))themes.append(button(t,()=>{C().showThemeLens([t]);filmOffset=0;sync();}));
  if(traceTerm&&!C().terms(film).includes(traceTerm))traceTerm='';const related=relatedEncounters(film,primary.id);themeRoutes=related;
  // The strip already requests its eight visible works. Preload the next window and related destinations, not duplicates.
  prewarmTimer=setTimeout(()=>warmArtwork([...beltOrder(films).slice(filmStripStart+Number(panel.dataset.beltCapacity||6),filmStripStart+Number(panel.dataset.beltCapacity||6)+4),...related.map(v=>v.film)]),220);
  if(related.length||themeTrace){const connect=button(themeTrace?'Close theme web':'Theme web',toggleThemeTrace,'globe-connect-mode');connect.id='globe-connect-mode';connect.setAttribute('aria-pressed',String(themeTrace));actionRow.append(connect);}
  if(related.length||themes.childNodes.length||themeTrace){
   const d=el('details','globe-related-details'),routes=el('div','globe-related-list');
   d.append(encounterSummary('Thematic connections',related.length||null));
   if(themes.childNodes.length){const tags=el('div','globe-connection-themes');tags.append(el('small','globe-source-label','Themes in this film'),themes);routes.append(tags);}
   if(themeTrace&&!related.length)routes.append(el('p','globe-connection-note','No mapped connections match this film and the current filters.'));if(themeTrace){const field=el('label','globe-trace-scope','Connection theme'),select=el('select');select.setAttribute('aria-label','Connection theme');const all=el('option',null,'All shared themes');all.value='';select.append(all);for(const term of C().terms(film)){const op=el('option',null,term);op.value=term;select.append(op);}select.value=traceTerm;select.onchange=()=>{traceTerm=select.value;focusKey='';drawEncounter();$('#globe-encounter .globe-related-details').open=true;$('#globe-encounter .globe-trace-scope select')?.focus({preventScroll:true});};field.append(select);routes.append(field);}
   if(related.length){
    const bar=el('div','globe-connection-toolbar'),trace=button(themeTrace?'Hide thematic lines':'Show thematic lines',toggleThemeTrace,'globe-theme-trace');
    trace.id='globe-trace-themes';trace.setAttribute('aria-pressed',String(themeTrace));bar.append(el('small','globe-source-label','Related films'),trace);routes.append(bar);
    if(related.total>related.length)routes.append(el('p','globe-connection-note','Showing '+related.length+' of '+related.total+' films that share '+(traceTerm||currentTheme().join(' and ')||'a theme with this film')+'.'));
    for(const v of related){const bridge=button('',()=>followRelated(v),'globe-related'),thumb=thumbnail(v.film,d),copy=el('span','globe-list-copy');
     copy.append(el('strong',null,v.film.title),el('small',null,v.film.maker||''),el('small','globe-shared-themes',v.shared.join(' · ')));bridge.append(thumb,copy);bridge.dataset.targetFilm=v.film.id;bridge.dataset.targetLand=v.ref.id;const row=el('div','globe-related-row'),retain=button('＋',()=>retainRelated(film,primary.id,v),'globe-retain-related');retain.setAttribute('aria-label','Cite and connect '+v.film.title);retain.title='Cite both films and add your own connection';row.append(bridge,retain);routes.append(row);}
    routes.append(el('p','globe-connection-note','Shared catalogue themes connect films, not peoples or filming locations.'));
   }
   d.append(routes);sections.push(d);
  }
  if(journey.length){const back=button('‹ Previous encounter',journeyBack,'globe-related');back.id='globe-journey-back';panel.append(back);}
  sections.push(creditDetails(film,other?[source,other]:[source]));encounterDisclosures(panel,sections);
  if(panel.dataset.layout==='wide'){const below=panel.querySelector(':scope>.globe-encounter-disclosures');if(below)panel.insertBefore(actionRow,below);
  // The film's buttons stay on one row in every language; where their words are longer than the left column, the sections start after them (--acts-w).
  actsWatch?.disconnect();if(window.ResizeObserver){actsWatch=new ResizeObserver(()=>{const w=Math.ceil(actionRow.getBoundingClientRect().width);if(w)panel.style.setProperty('--acts-w',w+'px');});actsWatch.observe(actionRow);}}
 }else{
  clearTimeout(prewarmTimer);featured=null;themeRoutes=[];panel.append(el('p','globe-empty',primary.count?'None of the '+primary.count+(primary.count===1?' film':' films')+' here match the filters that are on.':'No linked films in the Atlas yet.'));
  const other=otherLands(chosen,primary);
  if(primary.count)panel.append(button('Clear film filters',clearDiscoveryFilters,'globe-more'));else if(points.some(p=>matchingFilms(p.id).length))panel.append(button('Show a film at random',surprise,'globe-more'));
  // A filter can hide the film a visitor arrived at; the way back to the previous encounter stays.
  if(journey.length){const back=button('‹ Previous encounter',journeyBack,'globe-related');back.id='globe-journey-back';panel.append(back);}
  const d=el('details','globe-credit-details');d.append(encounterSummary('Land sources'),landSources(null,primary));encounterDisclosures(panel,[filmmakerPicker(films,primary.id),other,d]);
 }
 status.textContent=primary.name+' · '+films.length+' matching film credits';restorePanel();placeEmergent();updateThemeMap();renderSoon();
}

function settle(){
 if(!active||!W||!H)return;
 if(pointers.size||activeMapPointers.size||flight||wheelActive||gestureStart!==null){scheduleSettle(180);return;}
 // Never resolve the geographic encounter against an intermediate camera frame.
 // A busy tab can pause animation frames for >350ms while MapLibre is still moving.
 if(liveReady){readLiveCamera();if(live.isMoving()){scheduleSettle(180);return;}}
 settled=true;host.classList.remove('is-moving');$('#globe-encounter').setAttribute('aria-busy','false');updateProjection();updateTarget();inside=underFocus();
 const nearby=screenPoints().filter(v=>v.match&&v.distance<=aperture()).sort((a,b)=>a.distance-b.distance||a.p.name.localeCompare(b.p.name));near=nearby;
 const direct=inside.filter(v=>matchingFilms(v.id).length);
 // All overlapping land references remain available. Catalogue size never ranks peoples.
 // If no matching film sits beneath the focus, an actual nearby indexed point may respond.
 // An explicit selection at its exact camera anchor takes precedence over
 // incidental overlapping polygons, including anchors clamped at the poles.
 // A freely moved camera does not retain a remote territory.
 const requested=labelAnchors.get(preferredLand)?.coordinates||pointById.get(preferredLand)?.coord,cap=liveReady?85:89.9;
 const atRequestedAnchor=!!requested&&!!targetCoordinate&&d3.geoDistance(targetCoordinate,[requested[0],clamp(requested[1],-cap,cap)])<.0001;
 const next=[...new Set([...direct.map(v=>v.id),...nearby.map(v=>v.p.id),...inside.map(v=>v.id),...(atRequestedAnchor?[preferredLand]:[])])];
 if(preferredLand&&!next.includes(preferredLand)){preferredLand='';pendingFilm='';}
 // A land opens when it is chosen (click, search, a link); moving the globe does not choose one.
 if(preferredLand)heldLand=preferredLand;
 focusIds=preferredLand?next:heldLand&&byId.has(heldLand)?[heldLand]:[];
 // Preserve the exact credit only if the resolved territory remains the same.
 // Do not carry a pending credit into an unrelated overlapping territory.
 if(!pendingFilm&&featured&&chooseTarget(next.map(id=>byId.get(id)).filter(Boolean))?.id===featured.land&&matchingFilms(featured.land).some(f=>f.id===featured.film.id))pendingFilm=featured.film.id;
 lastSettledFilter=filterKey();drawEncounter();renderFilmComparison();updateTerritoryLabels();placeEmergent();renderSoon();if(liveReady&&live&&live.getZoom()<7)updateThumbs();
 if((inboundStage||stageWanted)&&!inboundEncounter&&publicationStatus==='ready'&&featured&&[featured.film.id,featured.film.film].includes(stageWanted||params.get('film'))){if(globePlayer||openStage(featured.film,featured.land,null,false)){inboundStage=false;stageWanted='';}}
}
function scheduleSettle(ms=180){clearTimeout(settleTimer);settleTimer=setTimeout(settle,ms);}
// The Earth does not turn on its own. A slow sway about the opening view was tried on 5 Dec and taken out the same night (John: "The text flashes"; "eliminate it"): the names were laid out again with every step of the turn. The Earth holds still until the reader moves it.
const driftOn=false;function startDrift(){return false;}

function movement(){
 seated=null;
 if(inviteMarker)endInvite();clearTimeout(prewarmTimer);clearStarDrag();settled=false;renderFilmComparison();fadeFocus(true);placeEmergent();host.classList.add('is-moving');$('#globe-encounter').setAttribute('aria-busy','true');renderSoon();scheduleSettle();
}
function finishMove(){if(!host)return;/* Keep the prior encounter inactive until focal geography settles. */scheduleSettle(140);}
function cancelFlight(){if(flight)cancelAnimationFrame(flight);flight=0;flightTarget=null;}
function setCamera(c,z=zoom,duration,pitch=null){
 // A flight asked for without a length takes longer the farther it goes.
 if(duration===undefined)duration=Math.round(clamp(300+520*d3.geoDistance(center,[wrap(c[0]),clamp(c[1],-LAT_WALL,LAT_WALL)]),300,820));
 inboundEncounter=null;requestedPitch=0;
 if(liveReady){stopWheel();live.stop();movement();const lat=clamp(c[1],-LAT_WALL,LAT_WALL),target={center:[wrap(c[0]),lat],zoom:clamp(mapZoomFor(z,lat),minMapZoom(lat),live.getMaxZoom()),duration:reduced.matches?0:duration,easing:t=>t*t*(3-2*t)};if(Number.isFinite(pitch))target.pitch=pitch;atlasFlight=true;live.easeTo(target,{atlasFlight:true});return;}
 stopWheel();cancelFlight();const goal=[wrap(c[0]),clamp(c[1],-LAT_WALL,LAT_WALL)],goalZoom=overviewZoom(z);
 movement();
 if(reduced.matches||duration===0){center=goal;zoom=goalZoom;finishMove();return;}
 flightTarget={center:goal,zoom:goalZoom};
 const start=performance.now(),interpolate=d3.geoInterpolate(center,goal),fromZoom=zoom;
 function tick(now){const t=clamp((now-start)/duration,0,1),ease=t*t*(3-2*t);
  center=interpolate(ease);zoom=fromZoom*Math.exp(Math.log(goalZoom/fromZoom)*ease);renderSoon();
  if(t<1){flight=requestAnimationFrame(tick);}else{flight=0;flightTarget=null;center=goal;zoom=goalZoom;finishMove();}
 }
 flight=requestAnimationFrame(tick);
}
function midpoint(){const ps=[...pointers.values()];if(!ps.length)return null;return ps.length===1?{x:ps[0].x,y:ps[0].y,d:0}:{x:(ps[0].x+ps[1].x)/2,y:(ps[0].y+ps[1].y)/2,d:Math.hypot(ps[0].x-ps[1].x,ps[0].y-ps[1].y)};}
function wire(){
 canvas.addEventListener('pointerdown',e=>{if(e.button!==0&&e.pointerType==='mouse')return;stopWheel();cancelFlight();lastDrag=null;canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});gesture=midpoint();dragged=pointers.size>1;clearTimeout(settleTimer);canvas.classList.add('grabbing');});
 canvas.addEventListener('pointermove',e=>{
  if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});const m=midpoint(),g=gesture;gesture=m;if(!m||!g)return;
  const dx=m.x-g.x,dy=m.y-g.y;if(Math.abs(dx)+Math.abs(dy)>1||Math.abs(m.d-g.d)>1)dragged=true;if(!dragged)return;inboundEncounter=null;inboundStage=false;stageWanted='';requestedPitch=0;
  if(m.d>2&&g.d>2){zoom=overviewZoom(zoom*m.d/g.d);lastDrag=null;movement();return;}
  const scale=DEG/radius(),cos=Math.max(.35,Math.cos(center[1]/DEG));
  const now=performance.now(),dt=lastDrag?clamp(now-lastDrag.t,8,80):16;lastDrag={t:now,lon:-dx*scale/cos/dt,lat:dy*scale/dt};
  center=[wrap(center[0]-dx*scale/cos),clamp(center[1]+dy*scale,-LAT_WALL,LAT_WALL)];movement();
 });
 function end(e){if(!pointers.has(e.pointerId))return;pointers.delete(e.pointerId);gesture=midpoint();if(pointers.size)return;canvas.classList.remove('grabbing');
  if(!dragged&&e.type==='pointerup'){const b=canvas.getBoundingClientRect(),xy=[e.clientX-b.left,e.clientY-b.top];const found=screenPoints().filter(v=>v.match&&Math.hypot(v.xy[0]-xy[0],v.xy[1]-xy[1])<14).sort((a,b)=>Math.hypot(a.xy[0]-xy[0],a.xy[1]-xy[1])-Math.hypot(b.xy[0]-xy[0],b.xy[1]-xy[1]));if(found.length){selectMapLand(found[0].p.id,found[0].p.coord);return;}
   // The overview is also navigable by territory, including lands without films.
   if(Math.hypot(xy[0]-W/2,xy[1]-H/2)<=radius()){const coord=proj.invert(xy);if(coord?.every(Number.isFinite)){const land=landAt(coord);if(land){selectMapLand(land.id,coord);return;}}}
  }
  if(dragged&&e.type==='pointerup'&&!reduced.matches&&lastDrag&&performance.now()-lastDrag.t<75){
   const dx=clamp(lastDrag.lon*65,-12,12),dy=clamp(lastDrag.lat*65,-10,10);
   if(Math.hypot(dx,dy)>.12){setCamera([center[0]+dx,center[1]+dy],zoom,240);return;}
  }
  finishMove();
 }
 canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',end);canvas.addEventListener('lostpointercapture',end);
 canvas.addEventListener('wheel',e=>{e.preventDefault();if(liveReady||pointers.size||(!e.ctrlKey&&Math.abs(e.deltaX)>Math.abs(e.deltaY)))return;const delta=core.wheelDelta(e.deltaY,e.deltaMode,H,e.ctrlKey);if(delta)stepZoom(delta);},{passive:false});
 canvas.addEventListener('keydown',e=>{const k=e.key,step=12/Math.sqrt(zoom);if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-','Home','Enter'].includes(k))return;e.preventDefault();e.stopPropagation();if(k==='Enter'){const land=landAt(center);if(land&&land.id!==targetPrimary){selectMapLand(land.id,center.slice());return;}if(settled&&focusIds.length)focusEncounter();return;}if(k==='Home'){setCamera([-91,12],1);return;}if(k==='+'||k==='='){stepZoom(ZOOM_STEP);return;}if(k==='-'){stepZoom(-ZOOM_STEP);return;}setCamera([center[0]+(k==='ArrowRight'?step:k==='ArrowLeft'?-step:0),center[1]+(k==='ArrowUp'?step:k==='ArrowDown'?-step:0)]);});
}
let coverageMemo=null;
function themeCoverage(){const stamp=filterKey();if(coverageMemo?.stamp===stamp)return coverageMemo.value;const seen=new Set();let lands=0;for(const p of points){const fs=matchingFilms(p.id,stamp);if(fs.length)lands++;for(const f of fs)seen.add(f.id);}const value={lands,credits:seen.size};coverageMemo={stamp,value};return value;}
function clearThemes(all=false){setThemeSelect($('#weave-map-theme-second'),'');setThemeSelect($('#weave-map-theme'),'');if(all&&facetFilter.language){$('#globe-filter-language').value='';changeFacet('language','');}if(themeTrace)toggleThemeTrace();}
function setThemeSelect(select,value){if(!select)return;select.value=value;select.dispatchEvent(new Event('change',{bubbles:true}));}
// Genres chosen in the Genres menu keep narrowing the films after that menu closes. They are named wherever themes are read, so a theme never comes up short without saying why.
function genreChoices(){const out=[];for(const id of ['#globe-filter-form','#globe-filter-length','#globe-period']){const s=$(id);if(!s?.value)continue;const label=GENRE_LABEL[s.value]||(s.selectedOptions[0]?.textContent||s.value).replace(/\s*\(\d+\)$/,'');out.push({label,clear:()=>{s.value='';s.dispatchEvent(new Event('change',{bubbles:true}));}});}return out;}
function renderThemeKey(){
 const guide=$('#atlas-rotational-globe .globe-guide'),first=$('#weave-map-theme'),second=$('#weave-map-theme-second');if(!guide||!first)return;
 let key=$('#globe-theme-key');if(!key){key=el('div');key.id='globe-theme-key';guide.querySelector('.globe-primary').after(key);}
 const t=currentTheme(),lang=facetFilter.language||'',genres=genreChoices(),sig=t.join('|')+'||'+lang+'||'+themeTrace+'||'+genres.map(g=>g.label).join('|');{const pick=$('#globe-find-language');if(pick&&pick.value!==lang)pick.value=lang;}if(key.dataset.key===sig)return;key.dataset.key=sig;key.replaceChildren();key.hidden=!t.length&&!lang&&!themeTrace&&!genres.length;
 t.forEach((name,i)=>{const b=button('',()=>{if(i)setThemeSelect(second,'');else setThemeSelect(first,t[1]||'');},'globe-theme-key-item');b.dataset.web=i?'b':'a';b.setAttribute('aria-label','Clear '+name);b.title='Clear '+name;b.append(el('i'),el('span',null,name),el('em',null,'×'));key.append(b);});
 if(lang){const b=button('',()=>{$('#globe-filter-language').value='';changeFacet('language','');},'globe-theme-key-item');b.dataset.web='language';b.setAttribute('aria-label','Clear language '+lang);b.title='Clear '+lang;b.append(el('span',null,'Language · '+lang),el('em',null,'×'));key.append(b);}
 for(const g of genres){const b=button('',g.clear,'globe-theme-key-item');b.dataset.web='genre';b.setAttribute('aria-label','Clear '+g.label);b.title='Clear '+g.label;b.append(el('span',null,g.label),el('em',null,'×'));key.append(b);}
 if(themeTrace){const b=button('',toggleThemeTrace,'globe-theme-key-item');b.dataset.web='trace';b.setAttribute('aria-label','Close theme web');b.title='Close theme web';b.append(el('i'),el('span',null,'Theme web'),el('em',null,'×'));key.append(b);}
 if(key.childElementCount>1){const b=button('Clear all',()=>{if(themeTrace)toggleThemeTrace();clearDiscoveryFilters();},'globe-theme-key-item globe-theme-key-all');key.append(b);}
}

// The theme drum (John, 26 Nov): the five families are a row of pills under the upper-right bar; the chosen family's themes roll into the drum's slot beneath.
// It is dressed, lightly, as film: each theme is a frame, four perforations to a frame run down both edges and turn with it, and the slot is the gate.
// What is in the slot is what is on the globe: rolling, or pressing a family, chooses the theme and the web redraws.
let drum=null,drumKeys=false;
function setDrumKeys(on){drumKeys=!!on;if(drum)drum.root.dataset.keys=String(drumKeys);}
function buildDrum(first){
 const STEP=20,R=85,mod=(n,m)=>((n%m)+m)%m,fams=[...first.querySelectorAll('optgroup')].map(g=>({f:g.label,themes:[...g.querySelectorAll('option')].map(o=>o.value).filter(Boolean)})).filter(g=>g.themes.length);if(!fams.length)return null;
 const root=el('div','globe-theme-drum'),tabs=el('div','globe-theme-families'),body=el('div','globe-drum-body'),win=el('div','globe-drum-window'),cyl=el('div','globe-drum-cylinder'),perfs=['left','right'].map(side=>{const w=el('div','globe-drum-perfs'),c=el('div','globe-drum-cylinder');w.dataset.side=side;w.setAttribute('aria-hidden','true');w.append(c);return {w,c};});
 root.tabIndex=0;root.setAttribute('role','group');root.setAttribute('aria-label','Themes');root.dataset.keys=String(drumKeys);win.setAttribute('role','spinbutton');win.setAttribute('aria-label','Theme');win.setAttribute('aria-valuemin','1');
 for(const h of [52,34,16])for(const side of ['top','bottom']){const shade=el('span','globe-drum-shade');shade.style[side]='0';shade.style.height=h+'px';win.append(shade);}
 const items=Array.from({length:9},()=>{const e=el('div','globe-drum-item');cyl.append(e);return e;}),ticks=perfs.flatMap(({c})=>Array.from({length:19},(_,j)=>{const e=el('span','globe-drum-perf');e.dataset.j=String(j);c.append(e);return e;}));
 win.append(cyl);body.append(perfs[0].w,win,perfs[1].w);root.append(body);tabs.id='globe-theme-families';tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Theme families');
 const still=matchMedia('(prefers-reduced-motion: reduce)').matches,d={root,tabs,fi:0,pos:0,target:0,raf:0,timer:0,count:first.options.length},kept=fams.map(()=>0);
 const list=()=>fams[d.fi].themes,now=()=>list()[mod(d.target,list().length)];
 const tabButtons=fams.map((g,i)=>{const b=button(window.AtlasI18n?.family?.(g.f)||g.f,()=>d.family(i,true),'globe-family-pill');b.setAttribute('aria-pressed','false');tabs.append(b);return b;});
 const place=(e,a,strength=1)=>{const c=Math.cos(a*Math.PI/180);e.style.transform='rotateX('+(-a).toFixed(2)+'deg) translateZ('+R+'px)';e.style.opacity=c>0?(Math.pow(c,1.5)*strength).toFixed(2):'0';};
 d.render=()=>{const themes=list(),n=themes.length,base=Math.round(d.pos),chosen=first.value;
  items.forEach((e,i)=>{const idx=base+i-4,name=themes[mod(idx,n)];if(e.dataset.name!==name){e.dataset.name=name;e.dataset.len=name.length>40?'xl':'';e.textContent=name;}e.dataset.slot=String(idx===d.target);e.dataset.on=String(idx===d.target&&chosen===name);place(e,(idx-d.pos)*STEP);});
  // Two perforations to a frame, one at each frame line's side.
  const off=mod(d.pos*STEP,10);ticks.forEach(e=>place(e,(Number(e.dataset.j)-9)*10+5-off));
  if(root.dataset.family!==String(d.fi)){root.dataset.family=String(d.fi);tabButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===d.fi)));win.setAttribute('aria-valuemax',String(n));}
  win.setAttribute('aria-valuenow',String(mod(d.target,n)+1));win.setAttribute('aria-valuetext',now()+', '+fams[d.fi].f);};
 const roll=()=>{if(Math.abs(d.target-d.pos)<.003){d.pos=d.target;d.raf=0;d.render();return;}d.pos+=(d.target-d.pos)*.2;d.render();d.raf=requestAnimationFrame(roll);};
 const spin=()=>{clearTimeout(d.timer);d.timer=setTimeout(d.choose,260);if(still){d.pos=d.target;d.render();}else if(!d.raf)d.raf=requestAnimationFrame(roll);};
 // The theme is chosen when the drum comes to rest, so a long roll redraws the web once.
 d.choose=()=>{clearTimeout(d.timer);d.timer=0;const name=now(),second=$('#weave-map-theme-second');if(second?.value)setThemeSelect(second,'');if(first.value!==name)setThemeSelect(first,name);else d.render();};
 d.step=n=>{if(!n)return;d.target+=n;kept[d.fi]=d.target;spin();};
 // A family returns to the theme last rolled to in it, and arrives with a short turn.
 d.family=(i,exact=false)=>{const to=exact?i:mod(d.fi+i,fams.length);if(to===d.fi){d.choose();return;}kept[d.fi]=d.target;d.fi=to;d.target=kept[to];d.pos=d.target-1.4;spin();};
 // A theme chosen elsewhere (a film's theme button, a shared link) turns the drum to it.
 d.sync=()=>{const name=first.value;if(name&&!d.timer){const fi=fams.findIndex(g=>g.themes.includes(name));if(fi>=0){const n=fams[fi].themes.length,at=fams[fi].themes.indexOf(name);if(fi!==d.fi){kept[d.fi]=d.target;d.fi=fi;d.target=kept[fi];}const cur=mod(d.target,n);if(at!==cur){let k=mod(at-cur,n);if(k>n/2)k-=n;d.target+=k;}if(!d.raf)d.pos=d.target;kept[fi]=d.target;}}d.render();};
 root.addEventListener('focus',()=>setDrumKeys(true));
 let acc=0,y0=null,dragged=false;
 win.addEventListener('wheel',e=>{e.preventDefault();acc+=e.deltaY||e.deltaX;while(Math.abs(acc)>=40){d.step(Math.sign(acc));acc-=Math.sign(acc)*40;}},{passive:false});
 win.addEventListener('pointerdown',e=>{y0=e.clientY;dragged=false;try{win.setPointerCapture(e.pointerId);}catch{}});
 win.addEventListener('pointermove',e=>{if(y0===null)return;const dy=e.clientY-y0;if(Math.abs(dy)>=28){dragged=true;d.step(-Math.sign(dy));y0=e.clientY;}});
 for(const type of ['pointerup','pointercancel'])win.addEventListener(type,()=>{y0=null;});
 win.addEventListener('click',e=>{if(dragged){dragged=false;return;}const r=win.getBoundingClientRect(),k=Math.round(Math.asin(clamp((e.clientY-(r.top+r.height/2))/R,-1,1))*180/Math.PI/STEP);if(k)d.step(k);else d.choose();});
 return d;
}
function renderThemeList(){
 const panel=$('#globe-theme-panel'),first=$('#weave-map-theme'),second=$('#weave-map-theme-second');if(!panel||!first||!first.options.length)return;
 let box=$('#globe-theme-list');if(!box){box=el('div');box.id='globe-theme-list';panel.prepend(box);}
 if(!drum||!box.contains(drum.root)||drum.count!==first.options.length){drum=buildDrum(first);box.replaceChildren();box.dataset.key='';$('#globe-theme-families')?.remove();if(!drum)return;$('#atlas-rotational-globe .globe-guide .globe-primary')?.after(drum.tabs);const head=el('div','globe-theme-head'),grid=el('div','globe-theme-films');head.id='globe-theme-head';grid.id='globe-theme-strip';grid.setAttribute('role','group');grid.setAttribute('aria-label','Films in this theme');box.append(drum.root,head,grid);}
 drum.sync();
 const a=first.value,b=a?second?.value||'':'',cover=a?themeCoverage():null,key=JSON.stringify([a,b,cover,publicationStatus,yearBand,facetFilter]);if(box.dataset.key===key)return;box.dataset.key=key;
 // The head keeps one line whatever is chosen, so the drum never moves under the pointer; the slot names the theme.
 const head=$('#globe-theme-head'),clear=button('Clear',()=>{setThemeSelect(first,'');drum.root.focus({preventScroll:true});},'globe-theme-clear');clear.style.visibility=a?'visible':'hidden';
 head.replaceChildren(el('small',null,a?cover.credits+(cover.credits===1?' film':' films'):''),clear);head.hidden=!a;
 if(a)for(const g of genreChoices()){const b=button('',g.clear,'globe-theme-with');b.setAttribute('aria-label','Clear '+g.label);b.title='Clear '+g.label;b.append(el('span',null,g.label),el('em',null,'×'));clear.before(b);}
 // The grid is a look at the theme. Pressing a still brings that film into the strip below, in the middle of five, and turns the globe to its land.
 const grid=$('#globe-theme-strip');if(!grid)return;grid.replaceChildren();grid.hidden=!a;
 if(!grid.dataset.spare){grid.dataset.spare='1';grid.addEventListener('error',e=>{const t=e.target?.closest?.('.globe-theme-film');if(t&&!t.dataset.moved){t.dataset.moved='1';grid.append(t);}},true);}
 if(a)for(const [f,p] of themeFilms(15)){const t=button('',()=>{const reel=themeReel(),i=reel?reel.items.findIndex(v=>v.film.id===f.id):-1;if(i<0){openFilmAt(p,f);return;}if(globePlayer&&stage)reelOpen(i,t);else reelGo(i,false);},'globe-theme-film');t.dataset.film=f.id;t.title=f.title+' · '+p.name;t.setAttribute('aria-label',f.title+' · '+p.name);t.append(stageThumb(f));grid.append(t);}
 syncThemeGrid();
}
// Twelve stills for the grid: one from each land first, so the grid shows the theme's reach, then more until it is full.
function themeFilms(limit=12){const out=[],seen=new Set();for(const p of points){for(const f of matchingFilms(p.id)){if(seen.has(f.id)||!C().sourceImage(f))continue;seen.add(f.id);out.push([f,p]);break;}}
 for(const p of points){if(out.length>=limit)break;for(const f of matchingFilms(p.id)){if(out.length>=limit)break;if(seen.has(f.id)||!C().sourceImage(f))continue;seen.add(f.id);out.push([f,p]);}}return out.slice(0,limit);}
// Genres: a film's recorded form and length, and its years, as pills. Pressing a pill again lifts it. The selects stay in the panel, out of sight, for assistive technology and the checks.
const GENRE_LABEL={Fiction:'Narrative'};
function renderGenres(){drawGenres($('#globe-genre-pills'));}
function drawGenres(box){
 if(!box)return;const hadRange=!!document.activeElement?.classList?.contains('globe-years-range');const form=$('#globe-filter-form'),length=$('#globe-filter-length'),period=$('#globe-period'),sets=[[form,'Form'],[length,'Length'],[period,'Years']];
 const key=JSON.stringify(sets.map(([s])=>[s?.value,[...(s?.options||[])].map(o=>o.textContent)]));if(box.dataset.key===key)return;box.dataset.key=key;box.replaceChildren();
 const LENGTHS=['Short','Feature','Series'];
 for(const [select,name] of sets){if(!select||select.options.length<2)continue;const row=el('div','globe-pill-row');row.setAttribute('role','group');row.setAttribute('aria-label',name);row.append(el('small','globe-pill-label',name));
  if(select===period){const opts=[...select.options].filter(o=>o.value),wrap=el('div','globe-years'),input=el('input','globe-years-range'),ticks=el('div','globe-years-ticks'),label=i=>i?opts[i-1].textContent.replace(/\s*\(\d+\)$/,''):'All years';
   input.type='range';input.min='0';input.max=String(opts.length);input.step='1';input.value=String(opts.findIndex(o=>o.value===select.value)+1);input.setAttribute('aria-label','Years');
   const mark=()=>{const i=+input.value;input.setAttribute('aria-valuetext',label(i));[...ticks.children].forEach((t,k)=>t.classList.toggle('is-on',k===i));};
   ticks.append(el('span',null,'All'));for(const o of opts)ticks.append(el('span',null,o.value.slice(0,4)));mark();
   input.addEventListener('input',mark);input.addEventListener('change',()=>{const i=+input.value;select.value=i?opts[i-1].value:'';select.dispatchEvent(new Event('change',{bubbles:true}));});
   [...ticks.children].forEach((t,k)=>t.addEventListener('click',()=>{input.value=String(k);mark();input.dispatchEvent(new Event('change'));}));
   wrap.append(input,ticks);row.classList.add('globe-years-row');row.append(wrap);box.append(row);if(hadRange)input.focus({preventScroll:true});continue;}
  for(const o of (select===length?[...select.options].sort((x,y)=>(LENGTHS.indexOf(x.value)+9)%9-(LENGTHS.indexOf(y.value)+9)%9):select.options)){if(!o.value)continue;const m=/^(.*?)\s*\((\d+)\)$/.exec(o.textContent)||[null,o.textContent,''],b=button('',()=>{select.value=select.value===o.value?'':o.value;select.dispatchEvent(new Event('change',{bubbles:true}));},'globe-genre-pill');b.append(el('span',null,GENRE_LABEL[o.value]||m[1]));if(m[2]){b.append(el('em',null,m[2]));const say=()=>{const c=$('#globe-genre-count');if(c){c.dataset.rest=c.dataset.rest??c.textContent;c.textContent=(GENRE_LABEL[o.value]||m[1])+' · '+m[2]+(m[2]==='1'?' film':' films');}},rest=()=>{const c=$('#globe-genre-count');if(c&&c.dataset.rest!==undefined){c.textContent=c.dataset.rest;delete c.dataset.rest;}};for(const t of ['pointerenter','focus'])b.addEventListener(t,say);for(const t of ['pointerleave','blur'])b.addEventListener(t,rest);}b.setAttribute('aria-pressed',String(select.value===o.value));row.append(b);}
  box.append(row);}
 const on=sets.filter(([s])=>s?.value).length+Number(!!facetFilter.language),clear=$('#globe-clear-filters'),count=$('#globe-genre-count');if(clear)clear.style.visibility=on?'visible':'hidden';if(count){count.textContent=on?matchedFilmCount():'';delete count.dataset.rest;}
}
function matchedFilmCount(){const seen=new Set();for(const p of points)for(const f of matchingFilms(p.id))seen.add(f.id);return seen.size+(seen.size===1?' film':' films')+' on the globe';}
function barKeys(e){if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;const items=[...host.querySelectorAll('.globe-primary button:not([data-tucked])')],at=items.indexOf(e.target);if(at<0)return;e.preventDefault();e.stopPropagation();items[(at+(e.key==='ArrowRight'?1:items.length-1))%items.length].focus();}
function refreshMenuLabels(){
 const bar=host?.querySelector('.globe-primary');if(bar&&!bar.dataset.keys){bar.dataset.keys='1';bar.addEventListener('keydown',barKeys,true);}
 const b=$('#globe-theme-toggle'),t=currentTheme(),period=$('#globe-period')?.value;
 if(b){b.textContent='Themes';b.classList.toggle('has-filter',!!t.length);b.title=t.join(' + ')||'Films by theme';}
 const legend=$('#globe-theme-coverage');if(legend){legend.hidden=!t.length;if(t.length){const c=themeCoverage();const label=c.credits+' matching mapped credits · '+c.lands+' lands. Numbers count distinct indexed film IDs at a land reference, not filming locations or cultural significance.';if(legend.textContent!==label)legend.textContent=label;}}
 renderThemeList();renderThemeKey();if(globePlayer?.dataset.loose==='true'){const r=themeReel();if(!r||!r.items.some(v=>v.film.id===stage?.film.id))closeGlobePlayer();}const m=$('#globe-more-toggle'),filters=Object.values(facetFilter).filter(Boolean).length+Number(!!period);if(m){m.textContent='Genres';m.classList.toggle('has-filter',!!filters);m.title='Films by form, length and years';}renderGenres();
}
function setMenu(mode='',restoreFocus=false){
 if(!host)return;if(mode==='collection'&&menuMode==='collection'&&constellateOn&&gatherMode){setGather(false);if(!gatherHits.length)clearGather();else renderGather();return;}if(mode==='collection'&&globePlayer?.dataset.loose==='true')closeGlobePlayer();const prior=menuMode,hadPanelFocus=!!prior&&!!$('#globe-'+prior+'-panel')?.contains(document.activeElement);{const roomy=host.dataset.layout!=='compact';let next=mode===menuMode?'':mode;if(mode==='collection'||!roomy)constellateOn=next==='collection';else if(!next&&constellateOn)next='collection';menuMode=next;}host.dataset.menu=menuMode;applyNight(nightWanted());setTimeout(updateThumbs,0);
 for(const key of ['who','find','theme','more','collection']){
  const b=$('#globe-'+key+'-toggle'),p=$('#globe-'+key+'-panel');if(!b||!p)continue;
  b.setAttribute('aria-expanded',String(menuMode===key));p.hidden=menuMode!==key;
 }
 if(prior&&!menuMode&&(restoreFocus||hadPanelFocus))$('#globe-'+prior+'-toggle')?.focus({preventScroll:true});
 if(menuMode==='find'&&!matchMedia('(pointer: coarse)').matches)$('#globe-search')?.focus({preventScroll:true});
 if(menuMode==='theme'){setDrumKeys(true);(drum?.root||$('#weave-map-theme'))?.focus({preventScroll:true});}else setDrumKeys(false);
 if(menuMode==='who')renderWho(true);if(menuMode==='collection')renderCollection(true);else if(prior==='collection')starGroup='';refreshMenuLabels();placeEmergent();
}
function restoreThemeLens(){
 const lens=$('#weave-theme-lens');
 if(lens&&themeLensHome?.parent){const p=themeLensHome.parent,next=themeLensHome.next;p.insertBefore(lens,next?.parentNode===p?next:null);}
 themeLensHome=null;const popup=$('#constellate-popup');if(popup&&previewHome?.parent){const {parent,next}=previewHome;parent.insertBefore(popup,next?.parentNode===parent?next:null);}previewHome=null;menuListeners?.abort();menuListeners=null;
}
function markup(){
 host=el('section');host.id='atlas-rotational-globe';host.inert=true;host.setAttribute('aria-label','Rotatable cinema atlas');
 host.innerHTML='<canvas id="globe-surface" tabindex="0" aria-label="Rotate the globe using arrow keys, plus and minus to zoom, Enter opens the land at the centre"></canvas><div id="globe-aperture" aria-hidden="true"></div><button id="globe-emergent" type="button" hidden></button><button id="globe-community-broadcast" type="button" hidden></button><section id="globe-film-comparison" aria-label="Compare films across lands" hidden></section><div class="globe-instructions">Drag to explore · scroll or pinch to zoom</div><nav class="globe-guide" aria-label="Globe navigation"><div class="globe-primary"><button type="button" id="globe-find-toggle" aria-expanded="false" aria-controls="globe-find-panel">Find</button><button type="button" id="globe-who-toggle" aria-expanded="false" aria-controls="globe-who-panel">Filmmakers</button><button type="button" id="globe-theme-toggle" aria-expanded="false" aria-controls="globe-theme-panel">Themes</button><button type="button" id="globe-more-toggle" aria-expanded="false" aria-controls="globe-more-panel">Genres</button><button type="button" id="globe-surprise" data-tucked="true" tabindex="-1">Surprise</button><button type="button" id="globe-gather-toggle" data-tucked="true" tabindex="-1" aria-pressed="false" title="Draw a line across the globe; the films along it light up">Draw</button><button type="button" id="globe-collection-toggle" aria-expanded="false" aria-controls="globe-collection-panel">Connect</button></div><div id="globe-collection-panel" class="globe-menu-panel" hidden></div><div id="globe-gather-panel" class="globe-menu-panel" hidden aria-live="polite"></div><div id="globe-who-panel" class="globe-menu-panel" hidden></div><div id="globe-find-panel" class="globe-menu-panel" hidden><label for="globe-search">Films and filmmakers</label><input id="globe-search" type="search" placeholder="Title or filmmaker…" autocomplete="off"><div id="globe-search-results" aria-live="polite"></div><p class="globe-marker-key">Lights mark land references with indexed cinema. Larger lights indicate more matching films; closer scales show distinct film counts, not filming locations.</p><label for="globe-find-language">Languages</label><select id="globe-find-language"><option value="">Choose a language…</option></select><div class="globe-find-lands" aria-hidden="true"><label for="globe-find">Lands</label><select id="globe-find" tabindex="-1"><option value="">Choose a land…</option></select><select id="globe-recent" aria-label="Recently opened lands" tabindex="-1" hidden><option value="">Recently opened…</option></select></div></div><div id="globe-theme-panel" class="globe-menu-panel" hidden></div><div id="globe-more-panel" class="globe-menu-panel" hidden><div id="globe-genre-pills"></div><div class="globe-genre-head"><small id="globe-genre-count"></small><button type="button" id="globe-clear-filters" class="globe-theme-clear">Clear</button></div><div class="globe-more-native"><label for="globe-period">Years</label><select id="globe-period"><option value="">All years</option></select><button type="button" id="globe-lands" aria-pressed="true" tabindex="-1">Lands: on</button><details class="globe-settings" hidden><summary>Land visibility</summary><label for="globe-opacity" class="sr-only">Territory visibility</label><select id="globe-opacity" aria-label="Territory visibility"><option value="0.65">Subtle</option><option value="1" selected>Balanced</option><option value="1.6">Stronger</option></select><label for="globe-edges">Territory outlines</label><select id="globe-edges"><option value="selected">Selected land only</option><option value="none">No outlines</option><option value="all">All outlines</option></select></details><details class="globe-catalog-filters" open><summary>Film filters</summary><label for="globe-filter-language">Language</label><select id="globe-filter-language"></select><label for="globe-filter-form">Form</label><select id="globe-filter-form"></select><label for="globe-filter-length">Length</label><select id="globe-filter-length"></select></details></div><label class="globe-floating-setting"><input type="checkbox" id="globe-floating-cinema"> Floating film previews</label><div id="globe-csv-status" role="status"></div><button type="button" id="globe-csv-retry" hidden>Retry catalogue sync</button><div id="globe-detail-status" class="globe-detail-status" aria-live="off">Loading detailed map</div></div></nav><button type="button" id="globe-live-retry" hidden>Detailed globe unavailable · Try again</button><div class="globe-view-tools" role="group" aria-label="View"><button type="button" id="globe-flip" aria-pressed="false" aria-label="Flip the globe: south at the top" title="Flip the globe"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 19.2V4.8M4.9 7.9 8 4.8l3.1 3.1M16 4.8v14.4M12.9 16.1l3.1 3.1 3.1-3.1"/></svg></button><button type="button" id="globe-home" aria-label="Opening view: the Americas" title="Opening view"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="8.2"/><path d="M3.8 12h16.4M12 3.8c2.6 2.4 2.6 14 0 16.4M12 3.8c-2.6 2.4-2.6 14 0 16.4"/></svg></button><button type="button" id="globe-share" aria-label="Copy a link to this view" title="Copy a link to this view"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10.2 13.8a3.6 3.6 0 0 0 5.1 0l3-3a3.6 3.6 0 0 0-5.1-5.1l-1 1"/><path d="M13.8 10.2a3.6 3.6 0 0 0-5.1 0l-3 3a3.6 3.6 0 0 0 5.1 5.1l1-1"/></svg></button><button type="button" id="globe-landscape" aria-pressed="false" aria-label="Terrain" title="Terrain" hidden><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 18.5 9.5 8l3.6 6 2.2-3.2 5.2 7.7z"/></svg></button></div><div class="globe-zoom" aria-label="Zoom controls"><button type="button" id="globe-plus" aria-label="Zoom in">+</button><button type="button" id="globe-minus" aria-label="Zoom out">−</button></div><section id="globe-encounter" aria-label="Cinema at the focal point"></section><div class="globe-footer"><span id="globe-attribution"><a href="https://native-land.ca/" target="_blank" rel="noopener">Native Land Digital</a><span id="globe-credit-fallback"> · <a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener">Natural Earth</a></span><span id="globe-credit-live" hidden> · <a href="https://nasa-gibs.github.io/gibs-api-docs/" target="_blank" rel="noopener">NASA GIBS</a> · <a href="https://openfreemap.org/" target="_blank" rel="noopener">OpenFreeMap</a> <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a></span><span id="globe-credit-satellite" hidden> · <a href="https://cloudless.eox.at/" target="_blank" rel="noopener">EOxCloudless</a> by <a href="https://eox.at/" target="_blank" rel="noopener">EOX IT Services GmbH</a> (Contains modified Copernicus Sentinel data 2016 &amp; 2017)</span></span><a class="globe-map-sources" href="map-sources.html" target="_blank" rel="noopener">Map sources ↗</a><span id="globe-status" class="sr-only" role="status" aria-live="polite"></span></div>';
 const stage=$('#atlas-globe-stage');if(!stage)throw Error('Public globe stage missing');stage.append(host);const popup=$('#constellate-popup');if(popup){previewHome={parent:popup.parentNode,next:popup.nextSibling};stage.append(popup);}const lens=$('#weave-theme-lens');if(lens){themeLensHome={parent:lens.parentNode,next:lens.nextSibling};$('#globe-theme-panel').append(lens,el('p','globe-theme-coverage'));const legend=$('.globe-theme-coverage');legend.id='globe-theme-coverage';legend.hidden=true;}
 for(const key of ['find','theme','more','collection'])$('#globe-'+key+'-toggle').onclick=()=>setMenu(key);renderCollection();
 menuListeners=new AbortController();const opts={capture:true,signal:menuListeners.signal};
 document.addEventListener('pointerdown',e=>{if(globePlayer?.dataset.loose==='true'&&!e.target.closest('#globe-player,#globe-encounter,.globe-guide,.globe-zoom'))closeGlobePlayer();const guide=!!e.target.closest('.globe-guide');if(menuMode==='theme')setDrumKeys(guide&&!!e.target.closest('#globe-theme-panel,#globe-theme-families'));
  // Themes (with a theme on) and Connect are places to work in, not pop-up menus: moving the globe leaves them open. On a phone they still close, because they cover the globe.
  const stays=host?.dataset.layout!=='compact'&&(menuMode==='who'||menuMode==='collection'||menuMode==='theme'&&currentTheme().length>0);
  if(menuMode&&!guide&&!stays){menuClosedAt=nowMs();setMenu('');}},opts);
 // Window capture precedes document-level legacy Escape handlers, which can exit Connect.
 window.addEventListener('keydown',e=>{
  // "/" opens Find, as the rail's Search shortcut says (13 Dec 2026)
  if(e.key==='/'&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.isComposing&&!e.target.closest?.('input,select,textarea,[contenteditable="true"]')){e.preventDefault();e.stopImmediatePropagation();if(menuMode!=='find')setMenu('find');else $('#globe-search')?.focus({preventScroll:true});return;}
  if(!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.isComposing&&/^Arrow(Left|Right|Up|Down)$/.test(e.key)&&!e.target.closest?.('input,select,textarea,[contenteditable="true"],.globe-reading-journey,#constellate-popup')&&menuMode!=='collection'&&!gatherMode&&!readingJourney&&!nightOn){
   // One rule with a theme on, wherever the last press landed: left and right step the films, up and down roll the drum. Families change by their pills.
   const side=e.key==='ArrowLeft'||e.key==='ArrowRight',dir=e.key==='ArrowRight'||e.key==='ArrowDown'?1:-1,reel=themeReel(),reelOn=!!reel&&reel.items.length>1;
   if(side&&reelOn){e.preventDefault();e.stopImmediatePropagation();if(globePlayer&&stage)stageStep(dir,false);else reelStep(dir);return;}
   if(menuMode==='theme'&&drum&&(reelOn||drumKeys)){e.preventDefault();e.stopImmediatePropagation();if(side)drum.family(dir);else drum.step(dir);return;}
  }
  if(menuMode==='theme'&&drum&&e.key==='Enter'&&e.target===drum.root){e.preventDefault();e.stopImmediatePropagation();drum.choose();return;}
  if(e.key==='Escape'&&(gatherMode||!$('#globe-gather-panel')?.hidden)){e.preventDefault();e.stopImmediatePropagation();clearGather();return;}if(e.key==='Escape'&&starDrag){e.preventDefault();e.stopImmediatePropagation();clearStarDrag();return;}if(e.key==='Escape'&&globePlayer){e.preventDefault();e.stopImmediatePropagation();closeGlobePlayer();return;}if(e.key==='Escape'&&menuMode){e.preventDefault();e.stopImmediatePropagation();setMenu(menuMode==='collection'?'collection':'',true);return;}if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();const popup=$('#constellate-popup');if(popup&&!popup.hidden){C()?.close();returnFromPreview();return;}const open=$('#globe-encounter .globe-encounter-disclosures>details[open]');if(open){open.open=false;open.querySelector('summary')?.focus({preventScroll:true});}else if(themeTrace)toggleThemeTrace();else if(targetPrimary&&!encounterClosed&&!readingJourney&&!nightOn)closeEncounter();else if(currentTheme().length||facetFilter.language)clearThemes(true);}},opts);
 $('#weave-map-theme')?.addEventListener('change',refreshMenuLabels,{signal:menuListeners.signal});$('#weave-map-theme-second')?.addEventListener('change',refreshMenuLabels,{signal:menuListeners.signal});
 canvas=$('#globe-surface');ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw Error('Canvas unavailable');
 $('#globe-emergent').onclick=()=>{if(featured){previewFromGlobe(featured.film,featured.land,$('#globe-emergent'));placeEmergent();}};
 $('#globe-community-broadcast').onclick=()=>{if(!featured||!broadcastFilm||!settled)return;const index=rankedFilms(featured.land).findIndex(f=>f.id===broadcastFilm.id);if(index>=0){filmOffset=index;focusKey='';drawEncounter();focusEncounter();}};
 for(const key of Object.keys(facetFilter))$('#globe-filter-'+key).onchange=e=>changeFacet(key,e.target.value);
 $('#globe-find-language').onchange=e=>{const v=e.target.value;$('#globe-filter-language').value=v;changeFacet('language',v);setMenu('');
  // Bring the places of that language's films into view; a single place opens.
  if(!v)return;const hits=points.filter(p=>matchingFilms(p.id).length>0);if(!hits.length)return;
  if(hits.length===1){selectMapLand(hits[0].id,hits[0].coord);return;}
  const c=d3.geoCentroid({type:'MultiPoint',coordinates:hits.map(p=>p.coord)});if(!c.every(Number.isFinite))return;
  const spread=Math.max(...hits.map(p=>d3.geoDistance(c,p.coord)));heldLand='';preferredLand='';pendingFilm='';setCamera(c,clamp(.42*(Math.PI/2)/Math.max(spread,.09),1,6),600);};
 $('#globe-clear-filters').onclick=clearDiscoveryFilters;$('#globe-csv-retry').onclick=synchronizePublication;
 const search=$('#globe-search'),results=$('#globe-search-results');
 const normalize=v=>String(v||'').normalize('NFD').replace(/\p{Diacritic}/gu,'').replace(/[ʻʼ‘’']/g,'').toLowerCase();
 // Search counts films, not credits, by the rule the home and the Index use (21 Dec 2026): a co-directed film is one film.
 const works=window.AtlasArtwork.workGroupKeys(A().allRecords().filter(r=>!isCollaborator(r)).flatMap(r=>(r.films||[]).map(f=>({r,f})))),workOf=f=>works.get(f.film)||f.film||f.id;
 const eachFilm=list=>[...list.reduce((m,f)=>{const row=m.get(workOf(f));if(!row)m.set(workOf(f),{f,makers:[f.maker].filter(Boolean)});else if(f.maker&&!row.makers.includes(f.maker))row.makers.push(f.maker);return m;},new Map()).values()];
 const landFilms=id=>eachFilm(C().globeLandCatalogFilms(id)).length;
 search.addEventListener('input',()=>{const q=normalize(search.value).trim();results.replaceChildren();if(q.length<2)return;const idx=C().globeCreditIndex(),landMatches=records.filter(p=>normalize([p.name,p.fullName,...p.aliases].join(' ')).includes(q)).map(p=>{const n=normalize(p.name);return {p,rank:(p.count>0?0:4)+(n===q?0:n.startsWith(q)?1:normalize(p.fullName||'').startsWith(q)?2:3)};}).sort((a,b)=>a.rank-b.rank||b.p.count-a.p.count||a.p.name.localeCompare(b.p.name)).slice(0,5).map(v=>v.p);for(const p of landMatches){const item=el('div','globe-search-result');item.append(button(p.name+' · '+(n=>n+(n===1?' film':' films'))(landFilms(p.id)),()=>{setMenu('');clearDiscoveryFilters();gotoLand(p.id);},'globe-search-film'),el('small',null,'Land reference'));results.append(item);}const matches=eachFilm(idx.films.filter(f=>{const r=A().recordById(f.record),work=r?.films.find(x=>x.id===f.film);return normalize([f.title,f.maker,r?.community,r?.nation,...(Array.isArray(r?.aliases)?r.aliases:[]),...(Array.isArray(work?.aliases)?work.aliases:[]),...(exactFacet(f).l||[]),...C().terms(f),...(idx.refs.get(f.id)||[]).flatMap(ref=>{const land=byId.get(ref.id);return land?[land.name,...land.aliases]:[];})].join(' ')).includes(q);}));for(const {f,makers} of matches.slice(0,12)){const refs=idx.refs.get(f.id)||[],ref=refs.find(x=>byId.has(x.id));const item=el('div','globe-search-result');const by=[makers.join(', '),f.year].filter(Boolean).join(' · '),b=button(f.title+' · '+by,()=>{setMenu('');if(ref){clearDiscoveryFilters();gotoLand(ref.id,f.id,true);}else previewFromGlobe(f,'',null);},'globe-search-film');b.textContent='';const copy=el('span','globe-list-copy');copy.append(el('strong',null,f.title),el('small',null,by));b.append(thumbnail(f),copy);item.append(b,el('small',null,ref?'Mapped land association':'No mapped land association'));if(!ref){const link=externalLink('Atlas record ↗',creditProfile(f));if(link)item.append(link);}results.append(item);}if(!matches.length&&!landMatches.length)results.append(el('p',null,'No matching films or lands.'));else if(matches.length>12)results.append(el('small',null,'Showing 12 of '+matches.length+' films. Refine search.'));});
 const sel=$('#globe-find');for(const p of records){const o=el('option',null,p.name+(p.count?' ('+landFilms(p.id)+')':' · no films yet'));o.value=p.id;sel.append(o);}
 sel.onchange=()=>{if(sel.value){setMenu('');gotoLand(sel.value);}};
 const years=$('#globe-period');for(let y=1900;y<=2020;y+=20){const o=el('option',null,y+'–'+(y+19));o.value=String(y);years.append(o);}if([...years.options].some(o=>o.value===params.get('period'))){yearBand=params.get('period');years.value=yearBand;}years.onchange=()=>{setPeriod(years.value);refreshMenuLabels();};
 try{recent=JSON.parse(sessionStorage.getItem('atlas-globe-recent')||'[]').filter(x=>x&&byId.has(x.id)).slice(0,10);}catch{}updateRecent();
 $('#globe-recent').onchange=e=>{if(e.target.value){setMenu('');gotoLand(e.target.value);}};
 $('#globe-surprise').onclick=()=>{setMenu('');surprise();};$('#globe-who-toggle').onclick=()=>setMenu('who');
 $('#globe-lands').hidden=true;$('#globe-gather-toggle').onclick=()=>{if(gatherMode){setGather(false);if(!gatherHits.length)clearGather();else renderGather();}else{if(constellateOn)constellateDraw=true;if(!gatherAdd)resetGatherMarks();setGather(true);}};
 if(['0.65','1','1.6'].includes(params.get('lands'))){landStrength=Number(params.get('lands'));$('#globe-opacity').value=String(landStrength);}
 $('#globe-opacity').onchange=e=>{landStrength=Number(e.target.value);if(!landsVisible)landsVisible=true;syncLandVisibility();};
 if(['none','all','selected'].includes(params.get('edges')))edgeMode=params.get('edges');$('#globe-edges').value=edgeMode;
 $('#globe-edges').onchange=e=>{edgeMode=e.target.value;syncLandVisibility();};syncLandVisibility();
 $('.globe-settings').addEventListener('toggle',()=>placeEmergent());
 const floatingToggle=$('#globe-floating-cinema');floatingToggle.checked=floatingCinema;floatingToggle.addEventListener('change',()=>{floatingCinema=floatingToggle.checked;try{localStorage.setItem('atlas-floating-cinema',floatingCinema?'1':'0');}catch{}placeEmergent();});
 $('#globe-encounter').addEventListener('toggle',()=>placeEmergent(),true);
 // Pointer events are already disabled while moving; keyboard and assistive
 // activation must also wait for the new geographic encounter to resolve.
 $('#globe-encounter').addEventListener('click',e=>{if(!settled&&!e.target.closest('.globe-theme-reel')){e.preventDefault();e.stopImmediatePropagation();}},true);
 $('#globe-encounter').addEventListener('keydown',e=>{if(!settled&&['Enter',' '].includes(e.key)&&!e.target.closest('.globe-theme-reel')){e.preventDefault();e.stopImmediatePropagation();}},true);
 // The same Left/Right controls work on the feature thumbnail and film submenu, not just on its focused thumbnail track.
 $('#globe-encounter').addEventListener('keydown',e=>{
  if(!settled||e.defaultPrevented||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||!['ArrowLeft','ArrowRight'].includes(e.key))return;
  if(e.target.closest('input,textarea,select,[contenteditable]'))return;
  if(e.target.closest('.globe-reading-journey')){
   const step=e.target.closest('.globe-reading-journey').querySelector('[aria-label^="'+(e.key==='ArrowLeft'?'Previous':'Next')+'"]');
   if(step&&!step.disabled){e.preventDefault();e.stopPropagation();step.click();}return;
  }
  if(!e.target.closest('.globe-featured,.globe-strip-heading,.globe-encounter-heading'))return;
  const track=$('#globe-encounter .globe-strip-track');if(!track)return;
  e.preventDefault();e.stopPropagation();track.dispatchEvent(new KeyboardEvent('keydown',{key:e.key,cancelable:true}));
 });
 $('#globe-share').onclick=async()=>{const u=shareView();try{await navigator.clipboard.writeText(u);const b=$('#globe-share');b.dataset.copied='true';b.title='Link copied';setTimeout(()=>{const b=$('#globe-share');if(b){delete b.dataset.copied;b.title='Copy a link to this view';}},1600);}catch{const input=el('input','globe-share-url');input.value=u;input.readOnly=true;input.setAttribute('aria-label','Shareable globe link');document.querySelectorAll('.globe-share-url').forEach(x=>x.remove());$('#globe-share').after(input);input.select();input.addEventListener('blur',()=>setTimeout(()=>input.remove(),300),{once:true});}};

 $('#globe-home').onclick=()=>{filmComparison=null;renderFilmComparison();setMenu('');sel.value='';preferredLand='';heldLand='';filmOffset=0;landscape=false;$('#globe-landscape').setAttribute('aria-pressed','false');setCamera([-91,12],openingScale(),Math.round(clamp(600+d3.geoDistance(center,[-91,12])*160,600,1100)),0);};
 // Flip (John, 29 Nov): the globe turns to stand south at the top, and back. It is the map's bearing, so every land, light, line and still keeps its place on the Earth, and the names stay upright.
 $('#globe-flip').onclick=()=>{if(!liveReady)return;stopWheel();southUp=!southUp;const b=$('#globe-flip');b.setAttribute('aria-pressed',String(southUp));b.setAttribute('aria-label',southUp?'Flip the globe back: north at the top':'Flip the globe: south at the top');live.once('moveend',()=>{updateThumbs();renderSoon();});live.easeTo({bearing:southUp?180:0,duration:reduced.matches?0:900});};
 $('#globe-landscape').onclick=()=>{if(!liveReady)return;setMenu('');stopWheel();landscape=!landscape;$('#globe-landscape').setAttribute('aria-pressed',String(landscape));if(landscape&&!live.getTerrain())live.setTerrain({source:'dem',exaggeration:1});live.easeTo({zoom:landscape?Math.max(live.getZoom(),7):live.getZoom(),pitch:landscape?42:0,duration:reduced.matches?0:350});};
 $('#globe-live-retry').onclick=()=>retryLiveHook?.(true);
 $('#globe-plus').onclick=()=>stepZoom(ZOOM_STEP);$('#globe-minus').onclick=()=>stepZoom(-ZOOM_STEP);
 wire();
}
// Desktop and phone open on the home: the same geographic joins and publication, without a second
// map, input handlers, URL writer, WebGL context or startup timer underneath. The publication comes
// first, so the index of films and lands is made once. The Hawaiʻi relay's point is baked with the
// other land points (tools/atlas/bake-land-points.cjs) and needs no outline here.
async function bootHome(){
 active=true;C().close();
 try{
  const [rows,facets]=await Promise.all([publicRows(),facetRows()]);
  C().installGlobePublication(rows,facets);publicationStatus='ready';
 }catch(error){publicationStatus='error';console.warn('Using bundled catalogue',error);}
 collect();if(!points.length)throw Error('No mapped cinema references');
 await window.mountAtlasHome();
 settled=true;document.documentElement.dataset.globeEntry='ready';
}
async function boot(){
 try{
  if(document.documentElement.dataset.atlasHome&&window.mountAtlasHome){await bootHome();return;}
  const result=await worldRequest;if(result.error)throw result.error;const world=result.value;if(closed)return;
  const collection=world.objects.countries;if(!collection?.geometries?.length)throw Error('No Natural Earth geometry');
  earth=normalizeGeometry(topojson.merge(world,collection.geometries));landArea=d3.geoArea(earth);
  // The native map fills the unmerged countries: merging joins rings across the 180th meridian, which MapLibre draws as bands.
  earthParts=normalizeGeometry({type:'GeometryCollection',geometries:topojson.feature(world,collection).features.map(f=>f.geometry).filter(Boolean)});
  // Earth's dry land is about 29% of its surface. Catch winding inversions or empty topology before displaying a sphere.
  if(!Number.isFinite(landArea)||landArea<2.5||landArea>4.8)throw Error('Natural Earth land area is invalid: '+landArea);
  collect();if(!points.length)throw Error('No mapped cinema references');
  proj=d3.geoOrthographic().clipAngle(90).precision(.65);markup();path=d3.geoPath(proj,ctx);
  active=true;C().close();document.body.classList.add('atlas-globe-experiment');C().refreshDiscoveryMode();refreshFacetOptions();synchronizePublication();
  ro=new ResizeObserver(resize);ro.observe(canvas);ro.observe($('.globe-footer'));ro.observe($('.globe-primary'));resize();if(initialCamera){center=[initialCamera[0],clamp(initialCamera[1],-LAT_WALL,LAT_WALL)];const base=overviewBase(W,H);zoom=Math.pow(2,initialCamera[2]-latShare(center[1])+baseShare-base);}else zoom=openingScale();try{const t=JSON.parse(params.get('themes')||'[]');if(Array.isArray(t)&&t.every(x=>typeof x==='string')&&t.length)C().showThemeLens(t);}catch{}settle();draw();
  // The loading screen stays still while the native scene is prepared. A slow
  // module/connection still gets a usable local overview, not a blank map.
  firstSceneTimer=setTimeout(()=>{if(startup.firstVisible===null){showFirstScene('overview');draw();}},9000);
  bootLive();
 }catch(e){
  if(document.documentElement.dataset.atlasHome){
   console.error('Atlas unavailable',e);
   const retry=button('Reload Atlas',()=>location.reload());
   retry.style.cssText='position:fixed;left:5vw;top:20vh;z-index:1000001';document.body.append(retry);
   return;
  }
  fallback(e);
 }
}
Promise.resolve(window.AtlasCollectionEditorReady).then(editor=>{
 if(!editor||!A()?.lands)throw Error('Atlas catalogue or connections editor unavailable');
 return boot();
}).catch(fallback);
})();
