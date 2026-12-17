/* Desktop home. The catalogue supplies every name, association, still and link.
   Detail routes continue through the normal AtlasRoute / MapLibre entry. */
(() => {
'use strict';
const doc=document.documentElement;
if(!doc.dataset.atlasHome)return;
const wide=matchMedia('(min-width:901px)'),motion=matchMedia('(prefers-reduced-motion:reduce)');
const featureIDs=[
 ['0247','4413','LAND-36628'],['0059','0062','LAND-35947'],['0061','3605','LAND-35833'],
 ['0487','0323','LAND-33681'],['0056','0060','NAME-142'],['0493','0349','LAND-35950'],
 ['0168','0098','NAME-124']
];
// Preferred anchors at the initial scale. Never override a recorded position.
const preferred=`33853 33905 36680 NAME-038 36078 35891 36054 NAME-031 35872 NAME-054 33867
35812 36306 35860 35928 36573 NAME-102 ICA-QUESERIA 36557 NAME-085 NAME-123 NAME-157
33707 32635 33437 ICA-BOIM 33409 32880 34127 33242 SAB2-COMMUNITY-ed25a75de7 33391
33381 33461 NAME-153 33385 33575`.split(/\s+/).map(id=>/^(NAME|SAB)/.test(id)?id:'LAND-'+id);
const lookup={
 'terranostrafilms.com':'Terra Nostra Films','production.nfbonf.ca':'National Film Board of Canada',
 'alexandralazarowich.squarespace.com':'Alexandra Lazarowich','daupara.com':'Daupará',
 'jornal.usp.br':'Jornal da USP','americanindian.si.edu':'Smithsonian NMAI','lanzaverde.cl':'Lanza Verde'
};
const ui={
 'Full map':['Mapa completo','Mapa completo','Carte complète'],
 Watch:['Ver','Assistir','Voir'],Connect:['Conectar','Conectar','Relier'],About:['Acerca de','Sobre','À propos'],
 Search:['Buscar','Buscar','Rechercher'],Languages:['Lenguas','Línguas','Langues'],Themes:['Temas','Temas','Thèmes'],
 Timeline:['Cronología','Cronologia','Chronologie'],Saved:['Guardados','Salvos','Enregistrés'],
 'Suggest a correction':['Sugerir una corrección','Sugerir correção','Proposer une correction'],
 'Map sources':['Fuentes del mapa','Fontes do mapa','Sources de la carte'],Reset:['Restablecer','Redefinir','Réinitialiser'],
 'All themes':['Todos los temas','Todos os temas','Tous les thèmes'],Source:['Fuente','Fonte','Source'],
 'Filmmaker affiliation':['Afiliación del cineasta','Afiliação do cineasta','Affiliation du cinéaste'],
 Cite:['Citar','Citar','Citer'],Cited:['Citada','Citado','Cité'],Playing:['En curso','Em exibição','En cours'],
 Paused:['En pausa','Em pausa','En pause'],of:['de','de','sur'],Land:['Tierra','Terra','Terre'],
 Sovereignty:['Soberanía','Soberania','Souveraineté'],Knowledge:['Conocimiento','Conhecimento','Savoirs'],
 Relationality:['Relacionalidad','Relacionalidade','Relationnalité'],Expressiveness:['Expresividad','Expressividade','Expression']
};
const t=s=>ui[s]?.[['es','pt','fr'].indexOf(AtlasI18n.get())]||s;
const make=(tag,text)=>{const node=document.createElement(tag);if(text)node.textContent=text;return node};
const url=(key,id)=>'?'+new URLSearchParams({[key]:id});
const themeLink=term=>{const a=make('a',term);a.href=url('themes',JSON.stringify([term]));return a};
const safe=s=>{try{const u=new URL(s);return /^https?:$/.test(u.protocol)?u:null}catch{return null}};
function name(node,text){
 const i=text.indexOf(' (');
 node.replaceChildren(i<0?text:text.slice(0,i));
 if(i>=0)node.append(' ',make('em',text.slice(i+1)));
}
function filmList(){
 const editor=AtlasCollectionEditor,index=editor.globeCreditIndex();
 return featureIDs.flatMap(([maker,id,land])=>{
  const f=index.films.find(x=>x.film==='FILM-'+id&&x.record==='DIR-'+maker);
  if(!f||!index.refs.get(f.id)?.some(l=>l.id===land))return [];
  const meta=editor.globeMetadata(f),row=meta?.row,source=safe(row?.source_1_url);
  if(!source)return [];
  const watch=meta.routes.find(l=>/^Watch\b/i.test(l.title)&&safe(l.url));
  const media=editor.sourceImage(f);
  return [{f,land,source,watch,media,meta,description:[f.year,row.runtime_min&&row.runtime_min+' min',
    row.medium&&row.medium!=='Film'?row.medium:meta.f].filter(Boolean).join(' · ')}];
 });
}
// Software sampler for devices without WebGL. Use the same inverse orthographic
// projection and clip to exactly the same Natural Earth coastline as the shader.
function software(image){
 const src=make('canvas'),out=make('canvas'),ctx=out.getContext('2d');
 const w=src.width=image.naturalWidth,h=src.height=image.naturalHeight;
 const sc=src.getContext('2d');sc.drawImage(image,0,0);
 const pixels=new Uint32Array(sc.getImageData(0,0,w,h).data.buffer);
 return (n,lon,lat)=>{
  n=Math.min(n,1200);out.width=out.height=n;
  const data=ctx.createImageData(n,n),dest=new Uint32Array(data.data.buffer);
  const a=lat*Math.PI/180,s=Math.sin(a),c=Math.cos(a);
  for(let j=0;j<n;j++){
   const y=1-(2*j+1)/n,r=1-y*y;
   for(let i=0;i<n;i++){
    const x=(2*i+1)/n-1;if(x*x>r)continue;
    const z=Math.sqrt(r-x*x);
    const u=(2.5+(lon%360)/360+Math.atan2(x,z*c-y*s)/(2*Math.PI))%1;
    const v=.5-Math.asin(y*c+z*s)/Math.PI;
    dest[j*n+i]=pixels[Math.min(h-1,Math.floor(v*h))*w+Math.floor(u*w)];
   }
  }
  ctx.putImageData(data,0,0);return out;
 };
}
window.mountAtlasHome=async function(earth,shader){
 const host=make('div'),root=host.attachShadow({mode:'open'});
 host.id='atlas-home';host.setAttribute('role','main');host.style.visibility='hidden';
 root.append(document.querySelector('#atlas-home-template').content.cloneNode(true));
 const $=s=>root.querySelector(s),all=s=>[...root.querySelectorAll(s)];
 const styles=new Promise((ok,fail)=>{$('link').onload=ok;$('link').onerror=fail});
 document.body.append(host);
 const texture=new Image();texture.src='assets/home-earth.webp';
 await Promise.all([styles,texture.decode(),document.fonts.load('600 13px "Atlas Serif"'),document.fonts.load('400 72px HomeTitle')]);
 while(AtlasGlobe.discovery.publication==='loading'&&doc.dataset.atlasHome)
  await new Promise(resolve=>setTimeout(resolve,75));
 const films=filmList();
 if(!doc.dataset.atlasHome||!wide.matches||!films.length){host.remove();delete doc.dataset.atlasHome;return}
 let drawTexture;
 try{drawTexture=shader(texture)}catch{drawTexture=software(texture)}
 const ctx=$('canvas').getContext('2d'),proj=d3.geoOrthographic().clipAngle(90).precision(.4);
 const map=$('.map'),frame=$('.frame'),sphere=$('.sphere'),labels=$('.labels');
 const points=new Map(AtlasGlobe.anchors.map(a=>[a.id,a.coordinate]));
 const ids=[...new Set([...films.map(f=>f.land),...preferred,...points.keys()])];
 const places=ids.flatMap(id=>{
  const coord=points.get(id),title=AtlasCatalogue.landById(id)?.name;
  if(!coord||!title)return [];
  const index=films.findIndex(f=>f.land===id);
  const node=make(index<0?'a':'button');name(node,title);
  if(index<0)node.href=url('land',id);
  else {node.setAttribute('aria-label',title+' · '+films[index].f.title);node.onclick=()=>show(index,true)}
  return [{node,coord,index,id}];
 });
 let lon=-92,lat=13,r=510,scale=1,drag,raf,timer,playing=!motion.matches,selected=0,serial=0;
 const still=make('img');still.alt='';still.draggable=false;
 const pointerCenter=[400,416];
 function labelLayout(){
  const used=[],center=[lon,lat],limit=Math.min(115,Math.round(44*Math.max(1,r/510)));
  const ordered=places.filter(p=>d3.geoDistance(center,p.coord)<Math.PI/2);
  const staged=ordered.filter(p=>{const [x,y]=proj(p.coord);return x>3&&x<915&&y>47&&y<810});
  const shown=staged.slice(0,Math.max(95,limit*2));
  for(const p of shown){
   if(!p.node.isConnected)labels.append(p.node);
   if(p.index>=0)p.node.setAttribute('aria-pressed',p.index===selected);
  }
  const visible=new Set();
  // Keep dots at the exact catalogue coordinates. Offset only the picture
  // when another featured dot or its full label would sit underneath it.
  const focus=shown.find(p=>p.index===selected);
  if(focus&&still.isConnected){
   const [x,y]=proj(focus.coord),low=y>765,top=y-(low?135:92);
   const near=shown.filter(q=>q!==focus&&q.index>=0).map(q=>{
    const [u,v]=proj(q.coord);
    return [u-q.node.offsetWidth/2,v-7,u+q.node.offsetWidth/2,v+q.node.offsetHeight];
   });
   const offset=[0,36,-36,64,-64,100,-100,125,-125].find(d=>!near.some(q=>q[2]+3>x+d-70&&q[0]-3<x+d+70&&q[3]+3>top&&q[1]-3<top+79))||0;
   still.style.marginLeft=offset+'px';
   used.push([x+offset-70,top,x+offset+70,top+79]);
  }
  for(const p of shown){
   if(visible.size>=limit)break;
   const el=p.node,feature=p.index>=0,active=p.index===selected;
   const [x,y]=proj(p.coord),w=el.offsetWidth,h=el.offsetHeight;
   const lift=feature?10:0;
   const candidates=feature?[[0,0]]:[[0,0],[0,-17],[0,17],[-30,0],[30,0],[-44,-14],[44,14],[-54,20],[54,-15],[-53,33],[49,34],[0,-32],[0,32]];
   for(const [ox,oy] of candidates){
    const cx=x+ox,cy=y+oy,hw=w/2;
    const low=feature&&cy+h>800;
    const l=cx-hw,b=low?cy:cy+(feature?h:h/2),a=cy-(low?h:feature?lift:h/2),right=cx+hw;
    if(!feature&&(l<6||right>910||a<54||b>790||(l<235&&a<75)||(l<345&&b>740)||
     Math.hypot(cx-400,cy-416)>r-18||used.some(q=>q[2]+5>l&&q[0]-5<right&&q[3]+4>a&&q[1]-4<b)))continue;
    used.push([l,a,right,b]);visible.add(el);
    el.style.left=cx+'px';el.style.top=cy+'px';
    el.classList.toggle('low',low);
    el.classList.toggle('high',feature&&cy<94);
    break;
   }
  }
  for(const el of [...labels.children])if(!visible.has(el))el.remove();
 }
 function draw(moving=false){
  const side=2*r,n=moving?580:Math.min(2048,Math.round(side*Math.max(devicePixelRatio,1.65)));
  sphere.style.cssText='width:'+side+'px;height:'+side+'px;left:'+(400-r)+'px;top:'+(416-r)+'px';
  frame.classList.toggle('small',r<505);
  proj.rotate([-lon,-lat]).translate(pointerCenter).scale(r);
  const canvas=ctx.canvas;canvas.width=canvas.height=n;
  const local=d3.geoOrthographic().rotate(proj.rotate()).translate([n/2,n/2]).scale(n/2).precision(.45);
  let surface=drawTexture(n,lon,lat);
  if(!surface){drawTexture=software(texture);surface=drawTexture(n,lon,lat)}
  ctx.save();ctx.beginPath();d3.geoPath(local,ctx)(earth);ctx.clip();ctx.drawImage(surface,0,0,n,n);ctx.restore();
  labelLayout();
 }
 function resize(){
  scale=Math.min(host.clientWidth/1440,Math.max(.76,host.clientHeight/900));
  frame.style.zoom=scale;
  frame.style.height=Math.max(900,host.clientHeight/scale)+'px';
  const extra=Math.max(0,host.clientHeight/scale-900)/2;
  frame.style.setProperty('--extra',extra+'px');
  frame.style.setProperty('--map-extra',Math.min(120,extra)+'px');
  frame.classList.toggle('tall',extra>18);
 }
 function reset(){lon=-92;lat=13;r=510;draw()}
 function zoom(factor){r=Math.min(1330,Math.max(320,r*factor));draw()}
 $('.plus').onclick=()=>zoom(1.2);$('.minus').onclick=()=>zoom(1/1.2);$('.reset').onclick=reset;
 map.onpointerdown=e=>{
  if(e.target.closest('a,button')||e.button!==0)return;
  map.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,lon,lat};clearTimeout(timer);
 };
 map.onpointermove=e=>{
  if(!drag)return;
  lon=drag.lon-(e.clientX-drag.x)*65/(r*scale);lat=Math.max(-85,Math.min(85,drag.lat+(e.clientY-drag.y)*65/(r*scale)));
  if(!raf)raf=requestAnimationFrame(()=>{raf=0;draw(true)});
 };
 map.onlostpointercapture=()=>{
  if(!drag)return;
  drag=null;cancelAnimationFrame(raf);raf=0;draw();schedule();
 };
 function schedule(){
  clearTimeout(timer);
  if(playing&&!document.hidden&&!drag&&!$('.popup:not([hidden])')&&doc.dataset.atlasHome)
   timer=setTimeout(()=>show(selected+1),5600);
 }
 function status(){
  const b=$('.play');
  b.textContent=t(playing?'Playing':'Paused')+' · '+(selected+1)+' '+t('of')+' '+films.length;
  b.title=playing?'Pause':'Play';b.setAttribute('aria-pressed',playing);
 }
 function citation(){
  const item=films[selected].f,store=AtlasCollections;
  const cited=store.activeThread().items.includes(item.id);
  $('.cite').textContent=(cited?'✓ ':'＋ ')+t(cited?'Cited':'Cite');
 }
 function render(){
  const {f,land,source,watch,meta,description}=films[selected];
  const target=url('film',f.id);
  $('.picture').href=target;$('.picture').setAttribute('aria-label',f.title);
  $('h1 a').textContent=f.title;$('h1 a').href=target;
  $('h1').style.fontSize=(f.title.length<12?72:f.title.length<20?60:f.title.length<34?46:38)+'px';
  $('.maker').href=url('maker',f.record);$('.maker').textContent=f.maker;$('.meta').textContent=description;
  all('.themes a').forEach(a=>a.remove());$('.themes').append(...meta.t.map(themeLink));
  name($('.land'),AtlasCatalogue.landById(land).name);$('.land').href=url('land',land);
  const a=$('.source a'),domain=source.hostname.replace(/^www\./,'');
  a.href=source.href;a.textContent=lookup[domain]||domain;
  $('.watch').hidden=!watch;
  if(watch){$('.watch').href=watch.url;$('.watch').textContent=watch.title.replace(/^Watch/,t('Watch'))}
  else $('.watch').removeAttribute('href');
  all('.ticks button').forEach((b,i)=>b.setAttribute('aria-pressed',i===selected));
  citation();status();
 }
 const previews=films.map(({f,media},i)=>{
  const b=make('button');b.setAttribute('aria-label',f.title);b.onclick=()=>show(i,true);$('.ticks').append(b);
  const img=new Image();img.alt='';if(media)img.src=media;
  return img;
 });
 async function show(next,manual=false){
  const key=++serial;clearTimeout(timer);
  const i=(next+films.length)%films.length,img=previews[i];
  let ready=false;
  if(img.src)try{await img.decode();ready=true}catch{}
  if(key!==serial)return;
  selected=i;
  const p=places.find(x=>x.index===i);
  const large=$('.picture img');large.hidden=!ready;still.remove();
  if(ready){large.src=still.src=img.src;p?.node.append(still)}
  const water=$('.water');
  for(const old of water.children){old.classList.remove('on');setTimeout(()=>old.remove(),1500)}
  if(ready){
   const wash=img.cloneNode();water.append(wash);
   requestAnimationFrame(()=>{if(key===serial)wash.classList.add('on')});
  }
  if(manual&&p&&(!p.node.isConnected||proj(p.coord)[1]<115||proj(p.coord)[1]>805))reset();
  render();labelLayout();schedule();
 }
 $('.prev').onclick=()=>show(selected-1,true);$('.next').onclick=()=>show(selected+1,true);
 $('.play').onclick=()=>{playing=!playing;status();schedule()};
 $('.cite').onclick=()=>{
  const {f,land}=films[selected];
  if(AtlasCollections.activeThread().items.includes(f.id)){location.assign('?menu=collection');return}
  if(AtlasCollectionEditor.globeCollect(f,land))citation();else $('.cite').textContent='Could not cite';
 };
 function localize(){
  all('[data-text]').forEach(el=>el.textContent=t(el.dataset.text));
  $('select').value=AtlasI18n.get();$('.lang span').textContent=AtlasI18n.get().toUpperCase();
  const families=$('#families');families.replaceChildren();
  for(const [group,themes] of Object.entries(ATLAS_THEMES_1103.families)){
   const d=make('details');d.name='family';d.append(make('summary',t(AtlasI18n.family(group))),...themes.map(themeLink));families.append(d);
  }
 }
 $('select').onchange=e=>{AtlasI18n.set(e.target.value);localize();render()};
 function popup(b){
  for(const toggle of all('[aria-controls]')){
   const box=root.getElementById(toggle.getAttribute('aria-controls'));
   box.hidden=toggle!==b||!box.hidden;toggle.setAttribute('aria-expanded',!box.hidden);
  }
  schedule();
 }
 root.addEventListener('click',e=>{
  if(e.target.closest('.popup'))return;
  const toggle=e.target.closest('[aria-controls]');
  if(toggle||$('.popup:not([hidden])'))popup(toggle);
 });
 function keys(e){
  if(!doc.dataset.atlasHome||e.ctrlKey||e.altKey||e.metaKey)return;
  if(e.key==='Escape'){e.stopImmediatePropagation();const b=$('[aria-expanded=true]');popup();b?.focus();return}
  if(root.activeElement?.tagName==='SELECT')return;
  if(e.key==='/'){e.preventDefault();e.stopImmediatePropagation();location.assign('?menu=find')}
  if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();e.stopImmediatePropagation();show(selected+(e.key==='ArrowLeft'?-1:1),true)}
 }
 window.addEventListener('keydown',keys,true);
 motion.addEventListener('change',()=>{if(motion.matches){playing=false;status();schedule()}});
 document.addEventListener('visibilitychange',schedule);
 window.addEventListener('pageshow',event=>{if(event.persisted){citation();schedule()}});
 window.addEventListener('resize',resize);
 wide.addEventListener('change',()=>{
  if(!wide.matches){clearTimeout(timer);host.hidden=true;delete doc.dataset.atlasHome}
  else{host.hidden=false;doc.dataset.atlasHome='ready';resize();schedule()}
 });
 localize();resize();draw();await show(0);
 doc.dataset.atlasHome='ready';host.style.visibility='visible';
 document.fonts.ready.then(labelLayout);
};
})();
