/* The Index page (17 Dec 2026). Data: data/index-data.js (tools/pages/index-data.cjs), the Atlas's own films, filmmakers and land links.
   Address: #films, #filmmakers or #languages; ?land= (an affiliation, as the Atlas's "View index" sends it), ?year= (a decade),
   ?language=, ?form=, ?theme=, ?length= (Short or Feature, as the Atlas sends it), ?maker= (films credited to them), ?view=images.
   27 Dec 2026: each part of a row goes where it says (title and still: the film; each filmmaker: their page; year: that decade;
   affiliation: that land); a count beside every filter choice; what is filtered in one line; films can be chosen, copied as an MLA
   list and sent to Connect. Titles in two languages: assets/title.js. The MLA form: assets/mla.js and data/index-mla.json. */
(()=>{'use strict';
const I=window.ATLAS_INDEX,app=document.getElementById('ix-app');if(!I||!app)return;
const T=k=>{try{return window.AtlasI18n&&AtlasI18n.t?AtlasI18n.t(k):k}catch(e){return k}};
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const fold=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
/* Opening signs and marks (¡ ¿ “ ʻ) do not count; a letter of any script does. */
const sortKey=s=>fold(s).replace(/^(?:[^\p{L}\p{N}]|\p{Lm})+/u,'');
/* Letters first, then titles that open with a number, then those written in signs alone (27 Dec 2026: the Index opened on "(((((/*\\)))))"). */
const rank=k=>!k?2:/^[0-9]/.test(k)?1:0;
const byKey=(a,b)=>rank(a.key)-rank(b.key)||(a.key<b.key?-1:a.key>b.key?1:0);
const letterOf=k=>rank(k)?'#':/^[a-z]/.test(k)?k[0].toUpperCase():'#';
const fmt=n=>n.toLocaleString('en-US');
const landName=Object.fromEntries(I.lands.map(([id,n])=>[id,n]));
const landAt=new Map(I.lands.map(([id],i)=>[id,i]));
const films=I.films.map(([title,makers,year,min,form,langs,themes,img,id,rec,watch,size,also])=>({title,makers,year,min,form,langs,themes,img,id,rec,watch,size,also,key:sortKey(title)}))
 .sort(byKey);
const makers=I.makers.map(([id,name,nation,lands,n,community=''],i)=>({i,id,name,nation,lands,n,key:sortKey(name),whole:AtlasSearch.key(name),find:AtlasSearch.key([name,nation,community,...lands.map(l=>I.lands[l][1])].join(' '))}));
const filmByID=new Map(films.map(f=>[f.id,f])),unpaged=new Set(I.noPage||[]);
// What a film is found by, as on the globe and Watch (assets/search-key.js): its title and year, everyone credited with their
// affiliation and lands, its themes, its languages, its form and its length.
for(const f of films)f.find=[AtlasSearch.key([f.title,f.also,f.year,...f.themes.map(t=>I.themes[t]),...f.langs.map(l=>I.langs[l][0]),I.forms[f.form],f.size].join(' ')),...f.makers.map(m=>makers[m].find)].join(' ');
const state={tab:'films'};
/* The page as its address says it: at the start, and after Back or Forward. */
function readAddress(){
 const params=new URLSearchParams(location.search),h=location.hash.slice(1);
 Object.assign(state,{tab:['films','filmmakers','languages'].includes(h)?h:'films',view:params.get('view')==='images'?'images':'list',land:params.get('land')||'',maker:params.get('maker')||'',year:params.get('year')||'',
 language:params.get('language')||'',form:params.get('form')||'',theme:params.get('theme')||'',length:['Short','Feature'].includes(params.get('length'))?params.get('length'):'',watch:['yes','no'].includes(params.get('watch'))?params.get('watch'):'',
 q:params.get('q')||'',letter:/^[A-Z#]$/.test(params.get('letter')||'')?params.get('letter'):'',sort:/^-?(title|maker|nation|year|length|films)$/.test(params.get('sort')||'')?params.get('sort'):'title'});
}
readAddress();
const LANG=new URLSearchParams(location.search).get('lang')||'';   // read by the interface languages, which start after this page
const decades=[...new Set(films.filter(f=>f.year).map(f=>Math.floor(f.year/10)*10))].sort();
const familyOf={};for(const [fam,ts] of Object.entries(I.families||{}))for(const t of ts)familyOf[t]=fam;

app.innerHTML=`
<div class="ix-top"><h1>${esc(T('Index'))}</h1>
 <button class="ix-filtertoggle" type="button" aria-expanded="false">${esc(T('Filters'))} <span aria-hidden="true">+</span></button>
 <nav class="ix-tabs" aria-label="${esc(T('Index'))}"><a href="#films">${esc(T('Films'))}</a><a href="#filmmakers">${esc(T('Filmmakers'))}</a><a href="#languages">${esc(T('Languages'))}</a><a href="themes.html">${esc(T('Themes'))}</a><a href="timeline.html">${esc(T('Timeline'))}</a></nav>
 <div class="ix-views"><button type="button" data-view="list">${esc(T('List'))}</button><span aria-hidden="true">/</span><button type="button" data-view="images">${esc(T('Images'))}</button><button type="button" class="ix-choose" aria-pressed="false">${esc(T('Choose films'))}</button></div></div>
<div class="ix-tools"><label class="ix-q"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="10" cy="10" r="6.8"/><path d="m15 15 6 6"/></svg><input type="search" autocomplete="off" spellcheck="false" placeholder="${esc(T('Type a title or a filmmaker'))}" aria-label="${esc(T('Type a title or a filmmaker'))}" value="${esc(state.q)}"></label><div class="ix-filters"></div></div>
<div class="ix-line"><div class="ix-said"><span class="ix-chosen"></span><p class="ix-count" aria-live="polite" tabindex="-1"></p></div><p class="ix-aside"></p><nav class="ix-az" aria-label="A–Z"></nav></div>
<div class="ix-pick-bar" role="region" aria-label="${esc(T('Films chosen'))}" hidden><p aria-live="polite"></p><button type="button" data-pick="mla">${esc(T('Copy as an MLA list'))}</button><button type="button" data-pick="connect">${esc(T('Send to Connect'))}</button><button type="button" data-pick="clear">${esc(T('Clear'))}</button><button type="button" data-pick="close" class="x" aria-label="${esc(T('Close'))}">×</button></div>
<div class="ix-body"></div>`;
const $=s=>app.querySelector(s);
app.classList.add('ix');

/* The menus are made once and kept, so the one in hand is never taken away; each draw changes only the counts. */
const menus={};
function select(key,label,options,groups){
 const wrap=document.createElement('label'),el=document.createElement('select');wrap.className='ix-select';el.dataset.key=key;el.setAttribute('aria-label',T(label));
 el.add(new Option(T(label),''));
 const put=(host,[value,name])=>{const o=new Option(name,value);o.dataset.name=name;host.append(o)};
 for(const o of options||[])put(el,o);
 for(const [g,list] of Object.entries(groups||{})){const box=document.createElement('optgroup');box.label=g;for(const o of list)put(box,o);el.append(box);}
 wrap.append(el);menus[key]=el;$('.ix-filters').append(wrap);
}
function makeFilters(){
 const langs=I.langs.map(([n,ind])=>[n,n,ind]).sort((a,b)=>sortKey(a[1])<sortKey(b[1])?-1:1);
 const themeGroups={};for(const t of I.themes){const g=familyOf[t]||T('Other');(themeGroups[g]=themeGroups[g]||[]).push([t,t]);}
 select('year','Year',decades.map(d=>[String(d),d+'s']));
 select('language','Language',null,{[T('Indigenous languages')]:langs.filter(l=>l[2]),[T('Other languages')]:langs.filter(l=>!l[2])});
 select('form','Form',I.forms.map(f=>[f,T(f)]));
 select('theme','Theme',null,themeGroups);
 select('watch','Watch',[['yes',T('Can be watched online')],['no',T('No link to watch')]]);
 $('.ix-filters').insertAdjacentHTML('beforeend',`<button class="ix-clear" type="button">${esc(T('Clear filters'))}</button>`);
}
/* The number beside a choice: how many the list would hold with that choice and the other filters as they are. */
function counts(){
 const q=words(),byMaker=state.tab==='filmmakers',plain=state.tab==='languages',tests=Object.entries(TESTS).filter(([k])=>state[k]);
 const makerIn=byMaker&&makers.map(m=>ofLand(m)&&q.every(w=>m.find.includes(w))&&(!state.letter||letterOf(m.key)===state.letter));
 const tally={};for(const k in menus)tally[k]=new Map();
 const add=(map,v,f)=>{if(!byMaker){map.set(v,(map.get(v)||0)+1);return}let set=map.get(v);if(!set)map.set(v,set=new Set());for(const m of f.makers)if(makerIn[m])set.add(m);};
 for(const f of films){
  if(!byMaker&&!plain&&!(q.every(w=>f.find.includes(w))&&(!state.letter||letterOf(f.key)===state.letter)))continue;
  let failed='',n=0;for(const [k,test] of tests)if(!test(f)){failed=k;if(++n>1)break;}
  if(n>1)continue;
  const free=k=>!n||failed===k;
  if(free('year')&&f.year)add(tally.year,String(Math.floor(f.year/10)*10),f);
  if(free('language'))for(const l of f.langs)add(tally.language,I.langs[l][0],f);
  if(free('form')&&f.form>=0)add(tally.form,I.forms[f.form],f);
  if(free('theme'))for(const t of f.themes)add(tally.theme,I.themes[t],f);
  if(free('watch'))add(tally.watch,f.watch?'yes':'no',f);
 }
 for(const k in menus){
  for(const o of menus[k].options){if(!o.value)continue;const v=tally[k].get(o.value),n=v?(byMaker?v.size:v):0;
   if(o._n!==n){o._n=n;o.textContent=o.dataset.name+' ('+fmt(n)+')';}
   o.disabled=!n&&state[k]!==o.value;}
  menus[k].value=state[k];menus[k].parentNode.classList.toggle('on',!!state[k]);
 }
}
const active=()=>!!(state.land||state.year||state.language||state.form||state.theme||state.length||state.watch||state.maker||state.q||state.letter);
const KEYS=['land','year','language','form','theme','length','watch','q','maker','letter'];
const words=()=>AtlasSearch.words(state.q);
const TESTS={
 land:f=>{const li=landAt.get(state.land);return li!==undefined&&f.makers.some(m=>makers[m].lands.includes(li))},
 year:f=>Math.floor(f.year/10)*10===+state.year,
 language:f=>f.langs.some(l=>I.langs[l][0]===state.language),
 form:f=>I.forms[f.form]===state.form,
 theme:f=>f.themes.some(t=>I.themes[t]===state.theme),
 length:f=>f.size===state.length,
 maker:f=>f.makers.some(m=>makers[m].id===state.maker),
 watch:f=>(state.watch==='yes')===!!f.watch
};
/* A film can have filmmakers of several lands; the list of filmmakers names only those of the land chosen, or the one chosen. */
const ofLand=m=>(!state.land||m.lands.includes(landAt.get(state.land)))&&(!state.maker||m.id===state.maker);
const filmMatches=f=>{for(const k in TESTS)if(state[k]&&!TESTS[k](f))return false;return true};
/* What is filtered, each with its own ×: "Water × · 1990s × · 14 films". */
function chosen(){
 const said={q:v=>'“'+v+'”',maker:v=>'Credited to '+(makers.find(m=>m.id===v)?.name||v),land:v=>landName[v]||v,theme:v=>v,language:v=>v,form:v=>v,length:v=>v,year:v=>v+'s',watch:v=>v==='yes'?'Can be watched online':'No link to watch',letter:v=>v};
 const own=k=>k==='land'?' class="ix-asis"':'';
 $('.ix-chosen').innerHTML=Object.keys(said).filter(k=>state[k]&&!(state.tab==='languages'&&(k==='q'||k==='letter')))
  .map(k=>`<button type="button" data-clear="${k}"><span class="ix-vh">${esc(T('Remove'))}</span> <span${own(k)}>${esc(said[k](state[k]))}</span><b aria-hidden="true">×</b></button>`).join('');
}
/* Beside the count: when a filmmaker's whole name is typed, their own films among those found; and for a filter that not every film has a
   record for, how many have one (of two such filters, the one recorded for fewest). */
const RECORDED={language:['Language',f=>f.langs.length],form:['Form',f=>f.form>=0],theme:['Theme',f=>f.themes.length],year:['Year',f=>f.year]};
function aside(pool){
 const name=AtlasSearch.key(state.q),m=name&&!state.maker&&makers.find(m=>m.whole===name),n=m?pool.filter(f=>f.makers.includes(m.i)).length:0;
 const [least]=Object.keys(RECORDED).filter(k=>state[k]).map(k=>[films.filter(RECORDED[k][1]).length,RECORDED[k][0]]).sort((a,b)=>a[0]-b[0]);
 $('.ix-aside').innerHTML=[n&&n<pool.length?narrow('maker',m.id,fmt(n)+' credited to '+m.name):'',least?`<small>${least[1]} is recorded for ${fmt(least[0])} of ${fmt(films.length)} films.</small>`:''].join(' ');
}
/* The film's own page where it has one, and otherwise the film on the Atlas. */
const filmURL=f=>I.filmPages&&!unpaged.has(f.id)?'film/'+encodeURIComponent(f.id)+'.html':'./?'+new URLSearchParams(Object.assign({film:f.id},state.land?{land:state.land}:{}));
/* The Index again with one more filter: a real address, so it opens in a new tab as well. */
const here=(set,tab=state.tab)=>{const q=new URLSearchParams();for(const k of KEYS)if(state[k]&&k!=='letter')q.set(k,state[k]);for(const k in set)q.set(k,set[k]);return '?'+q+'#'+tab};
const narrow=(key,value,label,title,cls='')=>`<a${cls?` class="${cls}"`:''} href="${esc(here({[key]:value}))}" data-narrow="${key}" data-value="${esc(value)}"${title?` title="${esc(title)}"`:''}>${esc(label)}</a>`;
/* A blank in the record. The atlas does not hold the reason, so none is given. */
const blank=()=>`<span class="ix-blank">${esc(T('Not recorded'))}</span>`;
/* A film with no still: its words take the whole row in the list; among the pictures it has the title card of the home page. */
const titleCard=title=>`<span class="ix-thumb ix-titlecard" aria-hidden="true" translate="no" data-size="${title.length>70?'s':title.length>31?'m':'l'}"><span>${esc(title)}</span></span>`;
const thumb=f=>f.img?`<img class="ix-thumb" src="${esc(f.img)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`:state.view==='images'?titleCard(f.title):'';
/* So has a film whose still will not load; in the list its place stays empty, so that no row moves. */
app.addEventListener('error',e=>{const img=e.target;if(img.tagName!=='IMG'||!img.classList.contains('ix-thumb'))return;const f=shown[img.closest('.ix-card')?.dataset.i];if(f)img.outerHTML=titleCard(f.title);else img.style.visibility='hidden';},true);
/* Running times in whole minutes, as on every film card. */
const mins=f=>f.min?Math.max(1,Math.round(+f.min)):0;
/* The title is the one link that fills the row (index-page.css, .ix-t::after); the other links stand above it. */
function titleLink(f){
 const two=window.AtlasTitle&&AtlasTitle.split(f.title),v=s=>`<span class="ix-vh">${esc(s)}</span>`;
 return `<a class="ix-t ix-asis" href="${esc(filmURL(f))}">${two?`${esc(two.first)}${v(two.open)}<small>${esc(two.second)}</small>${two.close?v(two.close):''}`:esc(f.title)}</a>`;
}
const people=f=>f.makers.map(m=>`<a class="ix-asis" href="maker/${esc(makers[m].id)}.html">${esc(makers[m].name)}</a>`).join(', ');
const yearOf=f=>{if(!f.year)return '';const d=String(Math.floor(f.year/10)*10);return state.year===d?String(f.year):narrow('year',d,String(f.year),d+'s')};
const tick=f=>choosing?`<label class="ix-tick"><input type="checkbox" data-tick="${esc(f.id)}"${picked.has(f.id)?' checked':''} aria-label="${esc(f.title)}" translate="no"></label>`:'';
function filmRow(f,i){return `<div class="ix-row${picked.has(f.id)&&choosing?' picked':''}" role="row" aria-rowindex="${i+2}" data-i="${i}">${choosing?`<span class="ix-c" role="cell">${tick(f)}</span>`:''}<span class="ix-film" role="cell">${thumb(f)}${titleLink(f)}</span><span class="ix-m" role="cell">${people(f)||blank()}</span><span class="ix-n yr" role="cell">${yearOf(f)||blank()}</span><span class="ix-n len" role="cell">${mins(f)?mins(f)+' min':blank()}</span><span class="ix-go" aria-hidden="true">→</span></div>`}
function filmCard(f,i){return `<div class="ix-card${picked.has(f.id)&&choosing?' picked':''}" role="listitem" data-i="${i}">${tick(f)}${thumb(f)}${titleLink(f)}<small class="ix-by">${[people(f),yearOf(f)].filter(Boolean).join(' · ')}</small></div>`}
/* The affiliation as recorded filters by its land. Where the atlas links several lands, each one named in the affiliation is pressed
   there, and those it knows by another name are given under it. */
function nationCell(m){
 const lands=m.lands.map(i=>I.lands[i]),plain=v=>`<span class="ix-asis">${esc(v)}</span>`,press=(id,label,title)=>id===state.land?plain(label):narrow('land',id,label,title,'ix-asis');
 if(!lands.length)return m.nation?plain(m.nation):blank();
 if(lands.length===1&&m.nation)return press(lands[0][0],m.nation,lands[0][1]);
 let found=[],rest=[];
 for(const [id,n] of lands){
  const at=m.nation.indexOf(n),end=at+n.length;
  if(at<0||/[\p{L}\p{N}]/u.test(m.nation[at-1]||' ')||/[\p{L}\p{N}]/u.test(m.nation[end]||' ')||found.some(x=>at<x.end&&x.at<end))rest.push([id,n]);else found.push({at,end,id,n});
 }
 let out='',i=0;for(const x of found.sort((a,b)=>a.at-b.at)){out+=x.at>i?plain(m.nation.slice(i,x.at)):'';out+=press(x.id,x.n);i=x.end;}
 if(i<m.nation.length)out+=plain(m.nation.slice(i));
 return (out||blank())+(rest.length?`<small>${rest.map(([id,n])=>press(id,n)).join(' ')}</small>`:'');
}

const picked=new Set((()=>{try{return JSON.parse(sessionStorage.getItem('ix-picked'))||[]}catch{return []}})().filter(id=>filmByID.has(id)));
let choosing=(()=>{try{return sessionStorage.getItem('ix-choosing')==='true'}catch{return false}})();
let pending=[],painted=0,paint=null,io=null;
const more=document.createElement('div');more.className='ix-more';
function chunked(items,render,host){
 pending=items;painted=0;host.innerHTML='';
 paint=upTo=>{const to=Math.min(pending.length,Math.max(upTo||0,painted+(painted?160:60)));let out='';for(;painted<to;painted++)out+=render(pending[painted],painted);host.insertAdjacentHTML('beforeend',out);if(painted<pending.length)host.after(more);else more.remove();};
 paint();
 io?.disconnect();io=new IntersectionObserver(e=>{if(e.some(x=>x.isIntersecting)&&painted<pending.length){paint();if(painted<pending.length){io.unobserve(more);io.observe(more);}}},{rootMargin:'1400px'});io.observe(more);
}
/* The column headings put the list in order; a second press turns it round. Films with nothing in that column stay last either way. */
const ORDERS={title:x=>x.key,maker:x=>x.makers.length?makers[x.makers[0]].key:'',nation:x=>sortKey(x.nation),year:x=>x.year||null,length:x=>mins(x)||null,films:x=>x.shown};
function ordered(list){
 const way=state.sort[0]==='-'?-1:1,k=state.sort.replace('-','');
 if(k==='title')return way>0?list:list.slice().reverse();
 const get=ORDERS[k],none=v=>v===null||v===''||v===undefined;
 return list.slice().sort((a,b)=>{const x=get(a),y=get(b);if(none(x)||none(y))return none(x)-none(y)||byKey(a,b);return (x<y?-1:x>y?1:0)*way||byKey(a,b)});
}
function heading(key,label){const k=state.sort.replace('-',''),on=k===key,down=on&&state.sort[0]==='-';
 return `<span role="columnheader" aria-sort="${on?(down?'descending':'ascending'):'none'}"${on?` class="on"`:''}><button type="button" data-sort="${key}" title="${esc(T(on&&!down?'Reverse the order':'Order by this column'))}">${esc(T(label))}<i aria-hidden="true">${on?(down?'↓':'↑'):''}</i></button></span>`}
function letters(pool){
 const nav=$('.ix-az'),show=!state.q&&state.tab!=='languages'&&state.sort.replace('-','')===(state.tab==='films'?'title':'title');nav.hidden=!show;if(!show)return;
 const have=new Set(pool.map(x=>letterOf(x.key)));
 nav.innerHTML=[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ#'].map(l=>`<button type="button" data-letter="${l}" aria-pressed="${state.letter===l}"${have.has(l)?'':' disabled'}${l==='#'?` aria-label="${esc(T('Numbers and other scripts'))}"`:''}>${l}</button>`).join('');
}
function draw(){
 counts();chosen();$('.ix-clear').hidden=!active();
 for(const a of app.querySelectorAll('.ix-tabs a'))a.toggleAttribute('aria-current',a.getAttribute('href')==='#'+state.tab);
 for(const b of app.querySelectorAll('.ix-views [data-view]'))b.setAttribute('aria-pressed',b.dataset.view===state.view);
 $('.ix-views').hidden=state.tab!=='films';$('.ix-aside').textContent='';pickBar();
 const body=$('.ix-body'),q=words(),inLetter=x=>!state.letter||letterOf(x.key)===state.letter;
 $('.ix-q').hidden=state.tab==='languages';
 let pool=films.filter(filmMatches);
 if(state.tab==='films'){pool=pool.filter(f=>q.every(w=>f.find.includes(w)));letters(pool);pool=ordered(pool.filter(inLetter));}
 if(state.tab==='films'){
  $('.ix-count').textContent=fmt(pool.length)+' '+(pool.length===1?T('film'):T('films'));shown=pool;aside(pool);
  $('.ix-count').append(state.watch==='no'?Object.assign(document.createElement('small'),{textContent:T('The atlas has no link to watch these. Some may be shown by a festival, a library or their makers.')}):'');
  if(!pool.length){body.innerHTML=`<p class="ix-empty">${esc(T('No films match these filters.'))}</p>`;return;}
  if(state.view==='images'){body.innerHTML='<div class="ix-grid" role="list"></div>';chunked(pool,filmCard,body.firstChild);}
  else{body.innerHTML=`<div class="ix-table" role="table" aria-label="${esc(T('Films'))}" aria-rowcount="${pool.length+1}"><div class="ix-head" role="row" aria-rowindex="1">${choosing?`<span class="ix-c" role="columnheader"><label class="ix-tick"><input type="checkbox" data-tick-all aria-label="${esc(T('All of these films'))}"></label></span>`:''}${heading('title','Film')}${heading('maker','Filmmaker')}${heading('year','Year')}${heading('length','Length')}</div><div class="ix-list" role="rowgroup"></div></div>`;chunked(pool,filmRow,body.querySelector('.ix-list'));}
  markAll();
 }else if(state.tab==='filmmakers'){
  const counts=new Map();for(const f of pool)for(const m of f.makers)counts.set(m,(counts.get(m)||0)+1);
  let list=makers.filter(m=>counts.has(m.i)&&ofLand(m)&&q.every(w=>m.find.includes(w))).sort(byKey);for(const m of list)m.shown=counts.get(m.i);
  letters(list);list=ordered(list.filter(inLetter));
  $('.ix-count').textContent=fmt(list.length)+' '+(list.length===1?T('filmmaker'):T('filmmakers'));
  if(!list.length){body.innerHTML=`<p class="ix-empty">${esc(T('No matches'))}</p>`;return;}
  body.innerHTML=`<div class="ix-table" role="table" aria-label="${esc(T('Filmmakers'))}" aria-rowcount="${list.length+1}"><div class="ix-head maker" role="row" aria-rowindex="1">${heading('title','Filmmaker')}${heading('nation','Affiliation')}${heading('films','Films')}</div><div class="ix-list" role="rowgroup"></div></div>`;
  chunked(list,(m,i)=>`<div class="ix-row maker" role="row" aria-rowindex="${i+2}" data-i="${i}"><span role="cell"><a class="ix-t ix-asis" href="maker/${esc(m.id)}.html">${esc(m.name)}</a></span><span class="ix-m" role="cell">${nationCell(m)}</span><span class="ix-n" role="cell">${counts.get(m.i)}</span><span class="ix-go" aria-hidden="true">→</span></div>`,body.querySelector('.ix-list'));
 }else{
  $('.ix-az').hidden=true;
  const counts=new Map();for(const f of pool)for(const l of f.langs)counts.set(l,(counts.get(l)||0)+1);
  const rows=[...counts].map(([l,n])=>({name:I.langs[l][0],ind:I.langs[l][1],n})).sort((a,b)=>sortKey(a.name)<sortKey(b.name)?-1:1);
  $('.ix-count').textContent=fmt(rows.length)+' '+(rows.length===1?T('language'):T('languages'));
  const row=r=>`<div class="ix-row lang" role="row"><span role="cell"><a class="ix-t" href="${esc(here({language:r.name},'films'))}" data-narrow="language" data-value="${esc(r.name)}" data-tab="films">${esc(r.name)}</a></span><span class="ix-n" role="cell">${r.n}</span><span class="ix-go" aria-hidden="true">→</span></div>`;
  const table=(name,list,head)=>list.length?`<div class="ix-table" role="table" aria-label="${esc(T(name))}">${head}${list.map(row).join('')}</div>`:'';
  const head=`<div class="ix-head lang" role="row"><span role="columnheader">${esc(T('Language'))}</span><span role="columnheader">${esc(T('Films'))}</span></div>`;
  const ind=rows.filter(r=>r.ind),other=rows.filter(r=>!r.ind);
  body.innerHTML=(rows.length?table('Indigenous languages',ind,head)+(other.length?`<p class="ix-sub">${esc(T('Other languages'))}</p>`+table('Other languages',other,''):''):`<p class="ix-empty">${esc(T('No matches'))}</p>`)
   +`<p class="ix-note">${esc(T('Languages are recorded only as a film’s credits or synopsis state them.'))} <a href="languages.html">${esc(T('Languages'))} →</a></p>`;
 }
}
/* The address follows what is shown. Pressing a year, a land, a language or a tab is a step that Back undoes; a menu, a letter or the
   order changes the step one is on. Each step keeps the place one had reached in it (sessionStorage), and gets it back. */
let step=history.state?.ix||'';
function write(push){
 const q=new URLSearchParams();for(const k of KEYS)if(state[k])q.set(k,state[k]);if(state.sort!=='title')q.set('sort',state.sort);if(state.view==='images')q.set('view','images');if(LANG)q.set('lang',LANG);
 const to=(q.size?'?'+q:location.pathname.split('/').pop())+'#'+state.tab;
 if(push)keepPlace();
 if(push||!step)step=Date.now().toString(36)+Math.random().toString(36).slice(2,6);
 history[push?'pushState':'replaceState']({...(push?{}:history.state),ix:step},'',to);
 document.title=[T('Index'),state.land&&landName[state.land]].filter(Boolean).join(' · ')+' · Indigenous Cinema Atlas';
}
const memory={get:k=>{try{return JSON.parse(sessionStorage.getItem(k))}catch{return null}},set:(k,v)=>{try{sessionStorage.setItem(k,JSON.stringify(v))}catch{}}};
const under=()=>parseFloat(getComputedStyle(document.documentElement).getPropertyValue('scroll-padding-top'))||0;
function keepPlace(){
 const y=Math.round(scrollY);let row=null;
 if(y>200)for(const el of app.querySelectorAll('.ix-list>[data-i],.ix-grid>[data-i]')){const box=el.getBoundingClientRect();if(box.bottom>under()+60){row={i:+el.dataset.i,at:Math.round(box.top)};break;}}
 memory.set('ix-place-'+step,{y,row});
}
/* Rows are painted as far as the place, and the same row is put back at the same height, whatever the type or window has done since. */
function findPlace(){
 const place=memory.get('ix-place-'+step);if(!place){scrollTo(0,0);return}
 if(!place.row){scrollTo(0,place.y);return}
 if(paint&&place.row.i+30>painted&&painted<pending.length)paint(place.row.i+60);
 const el=app.querySelector(`[data-i="${place.row.i}"]`);if(el)scrollBy(0,el.getBoundingClientRect().top-place.row.at);else scrollTo(0,place.y);
}
history.scrollRestoration='manual';
let resting=0;addEventListener('scroll',()=>{clearTimeout(resting);resting=setTimeout(keepPlace,160)},{passive:true});
addEventListener('pagehide',keepPlace);
/* After a press inside the list, the list is shown from its first row, with what is filtered in view above it. */
function toTop(){const line=$('.ix-said').getBoundingClientRect().top-under()-12;if(line<0)scrollBy(0,line);}

/* Choosing films. A square at the head of each row; Shift for a range; the choice stays while the filters change and while the tab is open. */
let shown=[],lastTick='',shiftDown=false,note='',noteTimer=0;
function pickBar(){
 const bar=$('.ix-pick-bar'),n=picked.size,open=choosing&&state.tab==='films';bar.hidden=!open;app.classList.toggle('choosing',open);
 $('.ix-choose').setAttribute('aria-pressed',choosing);
 const said=note||(n?fmt(n)+' '+T(n===1?'film chosen':'films chosen'):T('No films chosen')),p=bar.querySelector('p');if(p.textContent!==said)p.textContent=said;
 for(const b of bar.querySelectorAll('[data-pick]:not(.x)'))b.disabled=!n;
}
function markAll(){const all=app.querySelector('[data-tick-all]');if(!all)return;const n=picked.size?shown.reduce((k,f)=>k+picked.has(f.id),0):0;all.checked=!!n&&n===shown.length;all.indeterminate=!!n&&n<shown.length;}
function setPicked(list,on){
 for(const f of list)picked[on?'add':'delete'](f.id);
 for(const box of app.querySelectorAll('[data-tick]')){const is=picked.has(box.dataset.tick);if(box.checked!==is)box.checked=is;box.closest('.ix-row,.ix-card').classList.toggle('picked',is);}
 note='';app.querySelector('.ix-pick-bar textarea')?.remove();memory.set('ix-picked',[...picked]);markAll();pickBar();
}
function say(text){note=text;pickBar();clearTimeout(noteTimer);noteTimer=setTimeout(()=>{note='';pickBar()},4000);}
let mla=null;const askMLA=()=>mla||(mla=fetch('data/index-mla.json?v='+I.built).then(r=>{if(!r.ok)throw r.status;return r.json()}).catch(()=>(mla=null)));
async function copyMLA(){
 const known=await askMLA();if(!known||!window.AtlasMLA){say(T('The list could not be made. Try again.'));return}
 const {text,html}=AtlasMLA.list([...picked].map(id=>filmByID.get(id)).map(f=>({title:f.title,year:f.year,people:known[f.id]?.[0]||f.makers.map(m=>makers[m].name).join(' and '),watch:known[f.id]?.[1]})));
 try{await navigator.clipboard.write([new ClipboardItem({'text/plain':new Blob([text],{type:'text/plain'}),'text/html':new Blob([html],{type:'text/html'})})]);}
 catch{try{await navigator.clipboard.writeText(text)}catch{
  // Where the browser refuses the clipboard, the list is shown, selected and ready to copy by hand.
  const bar=$('.ix-pick-bar'),box=bar.querySelector('textarea')||document.createElement('textarea');box.readOnly=true;box.rows=5;box.value=text;box.setAttribute('aria-label',T('Copy as an MLA list'));bar.append(box);box.select();return;}}
 say('✓ '+T('Copied'));
}
const MANY=200;
function sendToConnect(){
 if(picked.size>MANY){say(T('Connect takes up to 200 films at a time.'));return}
 location.href='./?menu=collection&add='+[...picked].map(encodeURIComponent).join(',');
}
for(const kind of ['pointerdown','keydown'])app.addEventListener(kind,e=>{shiftDown=e.shiftKey},true);
/* A press with Shift on the row would select its words and leave the box alone, so the box is pressed for it. */
app.addEventListener('mousedown',e=>{if(e.shiftKey&&e.target.closest('.ix-tick'))e.preventDefault()});
app.addEventListener('click',e=>{const label=e.shiftKey&&e.target.closest('.ix-tick');if(!label||e.target.tagName==='INPUT')return;e.preventDefault();label.querySelector('input').click();getSelection()?.removeAllRanges();});
app.addEventListener('change',e=>{
 if(e.target.matches('[data-tick-all]')){setPicked(shown,e.target.checked);return}
 const id=e.target.dataset.tick;if(!id)return;
 const at=shown.findIndex(f=>f.id===id),from=shiftDown?shown.findIndex(f=>f.id===lastTick):-1;shiftDown=false;lastTick=id;
 setPicked(from<0?[shown[at]]:shown.slice(Math.min(at,from),Math.max(at,from)+1),e.target.checked);
});

app.addEventListener('change',e=>{const k=e.target.dataset.key;if(!k)return;state[k]=e.target.value;write();draw();});
app.addEventListener('click',e=>{
 const c=e.target.closest('[data-clear]');if(c){const all=[...app.querySelectorAll('[data-clear]')],at=all.indexOf(c);state[c.dataset.clear]='';if(c.dataset.clear==='q')$('.ix-q input').value='';write();draw();const left=app.querySelectorAll('[data-clear]');(left[Math.min(at,left.length-1)]||$('.ix-tabs [aria-current]')).focus();return;}
 if(e.target.closest('.ix-clear')){for(const k of KEYS)state[k]='';$('.ix-q input').value='';write();draw();$('.ix-tabs [aria-current]').focus();return;}   // the count says itself
 const go=e.target.closest('[data-narrow]');if(go){if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();write();state[go.dataset.narrow]=go.dataset.value;state.letter='';if(go.dataset.tab){state.tab=go.dataset.tab;state.sort='title'}write(true);draw();$(`[data-clear="${go.dataset.narrow}"]`)?.focus({preventScroll:true});toTop();return;}
 const so=e.target.closest('[data-sort]');if(so){const k=so.dataset.sort,now=state.sort;/* years, lengths and counts open on the newest, longest and most */state.sort=now===k?'-'+k:now==='-'+k?k:['year','length','films'].includes(k)?'-'+k:k;if(k!=='title')state.letter='';write();draw();toTop();$(`[data-sort="${k}"]`)?.focus({preventScroll:true});return;}
 const le=e.target.closest('[data-letter]');if(le){state.letter=state.letter===le.dataset.letter?'':le.dataset.letter;write();draw();$(`[data-letter="${le.dataset.letter}"]`)?.focus();return;}
 const v=e.target.closest('[data-view]');if(v){state.view=v.dataset.view;write();draw();toTop();return;}
 if(e.target.closest('.ix-choose')||e.target.closest('[data-pick=close]')){const place=shown.length&&scrollY>200;if(place)keepPlace();choosing=!choosing;memory.set('ix-choosing',choosing);if(choosing)askMLA();draw();if(place)findPlace();if(e.target.closest('[data-pick=close]'))$('.ix-choose').focus({preventScroll:true});return;}
 const p=e.target.closest('[data-pick]');if(p){if(p.dataset.pick==='mla')copyMLA();else if(p.dataset.pick==='connect')sendToConnect();else{setPicked([...picked].map(id=>filmByID.get(id)),false);lastTick='';$('.ix-pick-bar .x').focus()}return;}
 const tb=e.target.closest('.ix-filtertoggle');if(tb){const open=app.classList.toggle('filters-open');tb.setAttribute('aria-expanded',open);tb.lastElementChild.textContent=open?'−':'+';return;}
 const tab=e.target.closest('.ix-tabs a[href^="#"]');if(tab){if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();const to=tab.getAttribute('href').slice(1);if(to===state.tab){scrollTo(0,0);return}write();state.tab=to;state.letter='';state.sort='title';write(true);draw();scrollTo(0,0);}
});
let typing=0;$('.ix-q input').addEventListener('input',e=>{state.q=e.target.value.trim();state.letter=state.maker='';clearTimeout(typing);typing=setTimeout(()=>{write();draw()},120)});
/* "/" goes to the Index's own search here */
document.addEventListener('keydown',e=>{if(e.key!=='/'||e.metaKey||e.ctrlKey||e.altKey||/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)&&e.target.type!=='checkbox'||state.tab==='languages')return;e.preventDefault();e.stopImmediatePropagation();$('.ix-q input').focus()},true);
/* Back and Forward, and an address changed by hand. */
function arrive(){clearTimeout(typing);clearTimeout(resting);step=history.state?.ix||'';readAddress();$('.ix-q input').value=state.q;if(!step)write();draw();findPlace();}
addEventListener('popstate',arrive);
makeFilters();write();draw();
if(memory.get('ix-place-'+step)){findPlace();const y=scrollY;document.fonts?.ready.then(()=>{if(Math.abs(scrollY-y)<2)findPlace()});}
})();
