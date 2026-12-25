/* The Index page (17 Dec 2026). Data: data/index-data.js (tools/pages/index-data.cjs), the Atlas's own films, filmmakers and land links.
   Address: #films, #filmmakers or #languages; ?land= (an affiliation, as the Atlas's "View index" sends it), ?year= (a decade),
   ?language=, ?form=, ?theme=, ?view=images. */
(()=>{'use strict';
const I=window.ATLAS_INDEX,app=document.getElementById('ix-app');if(!I||!app)return;
const T=k=>{try{return window.AtlasI18n&&AtlasI18n.t?AtlasI18n.t(k):k}catch(e){return k}};
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const fold=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const sortKey=s=>fold(s).replace(/^[^0-9a-z\u0080-\uffff]+/,'');
const fmt=n=>n.toLocaleString('en-US');
const landName=Object.fromEntries(I.lands.map(([id,n])=>[id,n]));
const landAt=new Map(I.lands.map(([id],i)=>[id,i]));
const films=I.films.map(([title,makers,year,min,form,langs,themes,img,id,rec,watch])=>({title,makers,year,min,form,langs,themes,img,id,rec,watch,key:sortKey(title)}))
 .sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:0);
const makers=I.makers.map(([id,name,nation,lands,n],i)=>({i,id,name,nation,lands,n,key:sortKey(name)}));
const params=new URLSearchParams(location.search);
const state={tab:'films',view:params.get('view')==='images'?'images':'list',land:params.get('land')||'',year:params.get('year')||'',
 language:params.get('language')||'',form:params.get('form')||'',theme:params.get('theme')||'',watch:['yes','no'].includes(params.get('watch'))?params.get('watch'):''};
const decades=[...new Set(films.filter(f=>f.year).map(f=>Math.floor(f.year/10)*10))].sort();
const familyOf={};for(const [fam,ts] of Object.entries(I.families||{}))for(const t of ts)familyOf[t]=fam;

app.innerHTML=`
<div class="ix-top"><h1>${esc(T('Index'))}</h1>
 <button class="ix-filtertoggle" type="button" aria-expanded="false">${esc(T('Filters'))} <span aria-hidden="true">+</span></button>
 <nav class="ix-tabs" aria-label="${esc(T('Index'))}"><a href="#films">${esc(T('Films'))}</a><a href="#filmmakers">${esc(T('Filmmakers'))}</a><a href="#languages">${esc(T('Languages'))}</a><a class="ix-out" href="themes.html">${esc(T('Themes'))}</a><a class="ix-out" href="timeline.html">${esc(T('Timeline'))}</a></nav>
 <div class="ix-views"><button type="button" data-view="list">${esc(T('List'))}</button><span>/</span><button type="button" data-view="images">${esc(T('Images'))}</button></div></div>
<div class="ix-trail"></div>
<div class="ix-filters"></div>
<p class="ix-count" aria-live="polite"></p>
<div class="ix-body"></div>`;
const $=s=>app.querySelector(s);
app.classList.add('ix');

function select(key,label,options,groups){
 const opts=groups?Object.entries(groups).map(([g,list])=>`<optgroup label="${esc(g)}">${list.map(o=>`<option value="${esc(o[0])}"${state[key]===String(o[0])?' selected':''}>${esc(o[1])}</option>`).join('')}</optgroup>`).join('')
  :options.map(o=>`<option value="${esc(o[0])}"${state[key]===String(o[0])?' selected':''}>${esc(o[1])}</option>`).join('');
 return `<label class="ix-select${state[key]?' on':''}"><select data-key="${key}" aria-label="${esc(label)}"><option value="">${esc(label)}</option>${opts}</select></label>`;
}
function filtersHTML(){
 const langs=I.langs.map(([n,ind])=>[n,n,ind]).sort((a,b)=>sortKey(a[1])<sortKey(b[1])?-1:1);
 const themeGroups={};for(const t of I.themes){const g=familyOf[t]||T('Other');(themeGroups[g]=themeGroups[g]||[]).push([t,t]);}
 return (state.land?`<span class="ix-label">${esc(T('Affiliation'))}</span><button class="ix-chip" type="button" data-clear="land" aria-label="${esc(T('Remove'))}: ${esc(landName[state.land]||state.land)}">${esc(landName[state.land]||state.land)} <b aria-hidden="true">×</b></button>`:'')
  +select('year',T('Year'),decades.map(d=>[d,d+'s']))
  +select('language',T('Language'),null,{[T('Indigenous languages')]:langs.filter(l=>l[2]).map(l=>[l[0],l[1]]),[T('Other languages')]:langs.filter(l=>!l[2]).map(l=>[l[0],l[1]])})
  +select('form',T('Form'),I.forms.map(f=>[f,T(f)]))
  +select('theme',T('Theme'),null,themeGroups)
  +select('watch',T('Watch'),[['yes',T('Can be watched online')],['no',T('No link to watch')]])
  +`<button class="ix-clear" type="button"${active()?'':' hidden'}>${esc(T('Clear filters'))}</button>`;
}
const active=()=>!!(state.land||state.year||state.language||state.form||state.theme||state.watch);
function filmMatches(f){
 if(state.land){const li=landAt.get(state.land);if(li===undefined||!f.makers.some(m=>makers[m].lands.includes(li)))return false;}
 if(state.year&&Math.floor(f.year/10)*10!==+state.year)return false;
 if(state.language&&!f.langs.some(l=>I.langs[l][0]===state.language))return false;
 if(state.form&&I.forms[f.form]!==state.form)return false;
 if(state.watch&&(state.watch==='yes')!==!!f.watch)return false;
 if(state.theme&&!f.themes.some(t=>I.themes[t]===state.theme))return false;
 return true;
}
const filmURL=f=>'./?'+new URLSearchParams(Object.assign({film:f.id},state.land?{land:state.land}:{}));
const initial=f=>[...f.title.replace(/^[^\p{L}\p{N}]+/u,'')][0]||'·';
function thumb(f){return f.img?`<img class="ix-thumb" src="${esc(f.img)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-i="${esc(initial(f))}">`:`<span class="ix-thumb none" aria-hidden="true">${esc(initial(f))}</span>`}
/* A still that will not load gives way to the title's first letter. */
app.addEventListener('error',e=>{const img=e.target;if(img.tagName!=='IMG'||!img.classList.contains('ix-thumb'))return;const s=document.createElement('span');s.className='ix-thumb none';s.setAttribute('aria-hidden','true');s.textContent=img.dataset.i||'·';img.replaceWith(s);},true);
const byline=f=>f.makers.map(m=>makers[m].name).join(', ');
/* Running times in whole minutes, as on every film card. */
const mins=f=>f.min?Math.max(1,Math.round(+f.min)):0;
const len=f=>mins(f)?mins(f)+' min':'—';
function filmRow(f){return `<a class="ix-row" href="${esc(filmURL(f))}">${thumb(f)}<span class="ix-t">${esc(f.title)}</span><span class="ix-m">${esc(byline(f))}</span><span class="ix-n yr" data-len="${mins(f)?'  /  '+mins(f)+' min':''}">${f.year||'—'}</span><span class="ix-n len">${len(f)}</span><span class="ix-go" aria-hidden="true">→</span></a>`}
function filmCard(f){return `<a class="ix-card" href="${esc(filmURL(f))}">${thumb(f)}<span class="ix-t">${esc(f.title)}</span><small>${esc([byline(f),f.year].filter(Boolean).join(' · '))}</small></a>`}

let pending=[],paint=null,io=null;
function chunked(items,render,host){
 pending=items.slice();host.innerHTML='';
 const more=document.createElement('div');more.className='ix-more';
 paint=()=>{host.insertAdjacentHTML('beforeend',pending.splice(0,160).map(render).join(''));if(pending.length)host.after(more);else more.remove();};
 paint();
 io?.disconnect();io=new IntersectionObserver(e=>{if(e.some(x=>x.isIntersecting)&&pending.length)paint();},{rootMargin:'1200px'});io.observe(more);
}
function draw(){
 $('.ix-filters').innerHTML=filtersHTML();
 for(const a of app.querySelectorAll('.ix-tabs a'))a.toggleAttribute('aria-current',a.getAttribute('href')==='#'+state.tab);
 for(const b of app.querySelectorAll('.ix-views button'))b.setAttribute('aria-pressed',b.dataset.view===state.view);
 $('.ix-views').hidden=state.tab!=='films';
 const trail=[T(state.tab==='films'?'Films':state.tab==='filmmakers'?'Filmmakers':'Languages')];
 if(state.land)trail.push(landName[state.land]||state.land);
 $('.ix-trail').innerHTML=trail.map(esc).join(' <span aria-hidden="true">/</span> ')+(state.land?` <button type="button" data-clear="land" aria-label="${esc(T('Remove'))}">×</button>`:'');
 const body=$('.ix-body'),pool=films.filter(filmMatches);
 if(state.tab==='films'){
  $('.ix-count').textContent=fmt(pool.length)+' '+(pool.length===1?T('film'):T('films'))+(state.watch==='no'?' · '+T('The atlas has no link to watch these. Some may be shown by a festival, a library or their makers.'):'');
  if(!pool.length){body.innerHTML=`<p class="ix-empty">${esc(T('No films match these filters.'))}</p>`;return;}
  if(state.view==='images'){body.innerHTML='<div class="ix-grid"></div>';chunked(pool,filmCard,body.firstChild);}
  else{body.innerHTML=`<div class="ix-head"><span>${esc(T('Film'))}</span><span>${esc(T('Filmmaker'))}</span><span>${esc(T('Year'))}</span><span>${esc(T('Length'))}</span><span></span></div><div class="ix-list"></div>`;chunked(pool,filmRow,body.lastChild);}
 }else if(state.tab==='filmmakers'){
  const counts=new Map();for(const f of pool)for(const m of f.makers)counts.set(m,(counts.get(m)||0)+1);
  const list=makers.filter(m=>counts.has(m.i)).sort((a,b)=>a.key<b.key?-1:1);
  $('.ix-count').textContent=fmt(list.length)+' '+(list.length===1?T('filmmaker'):T('filmmakers'));
  body.innerHTML=`<div class="ix-head maker"><span>${esc(T('Filmmaker'))}</span><span>${esc(T('Affiliation'))}</span><span>${esc(T('Films'))}</span><span></span></div><div class="ix-list"></div>`;
  chunked(list,m=>`<a class="ix-row maker" href="maker/${esc(m.id)}.html"><span class="ix-t">${esc(m.name)}</span><span class="ix-m">${esc(m.nation)}</span><span class="ix-n">${counts.get(m.i)}</span><span class="ix-go" aria-hidden="true">→</span></a>`,body.lastChild);
 }else{
  const counts=new Map();for(const f of pool)for(const l of f.langs)counts.set(l,(counts.get(l)||0)+1);
  const rows=[...counts].map(([l,n])=>({name:I.langs[l][0],ind:I.langs[l][1],n})).sort((a,b)=>sortKey(a.name)<sortKey(b.name)?-1:1);
  $('.ix-count').textContent=fmt(rows.length)+' '+T('languages');
  const row=r=>`<a class="ix-row lang" href="?${esc(new URLSearchParams(Object.assign({},state.land?{land:state.land}:{},{language:r.name})))}#films"><span class="ix-t">${esc(r.name)}</span><span class="ix-n">${r.n}</span><span class="ix-go" aria-hidden="true">→</span></a>`;
  const head=`<div class="ix-head lang"><span>${esc(T('Language'))}</span><span>${esc(T('Films'))}</span><span></span></div>`;
  const ind=rows.filter(r=>r.ind),other=rows.filter(r=>!r.ind);
  body.innerHTML=head+ind.map(row).join('')+(other.length?`<p class="ix-sub">${esc(T('Other languages'))}</p>`+other.map(row).join(''):'')
   +`<p class="ix-count">${esc(T('Languages are recorded only as a film’s credits or synopsis state them.'))} <a href="languages.html">${esc(T('Languages'))} →</a></p>`;
 }
}
function write(){
 const q=new URLSearchParams();for(const k of ['land','year','language','form','theme','watch'])if(state[k])q.set(k,state[k]);if(state.view==='images')q.set('view','images');
 history.replaceState(history.state,'',(q.size?'?'+q:location.pathname.split('/').pop())+'#'+state.tab);
 document.title=[T('Index'),state.land&&landName[state.land]].filter(Boolean).join(' · ')+' · Indigenous Cinema Atlas';
}
function fromHash(){const h=location.hash.slice(1);state.tab=['films','filmmakers','languages'].includes(h)?h:'films';}
app.addEventListener('change',e=>{const k=e.target.dataset.key;if(!k)return;state[k]=e.target.value;write();draw();});
app.addEventListener('click',e=>{
 const c=e.target.closest('[data-clear]');if(c){state[c.dataset.clear]='';write();draw();return;}
 if(e.target.closest('.ix-clear')){for(const k of ['land','year','language','form','theme','watch'])state[k]='';write();draw();return;}
 const v=e.target.closest('[data-view]');if(v){state.view=v.dataset.view;write();draw();return;}
 const tb=e.target.closest('.ix-filtertoggle');if(tb){const open=app.classList.toggle('filters-open');tb.setAttribute('aria-expanded',open);tb.lastElementChild.textContent=open?'−':'+';return;}
 const tab=e.target.closest('.ix-tabs a[href^="#"]');if(tab){e.preventDefault();state.tab=tab.getAttribute('href').slice(1);write();draw();scrollTo(0,0);}
});
addEventListener('hashchange',()=>{fromHash();draw();});
fromHash();write();draw();
})();
