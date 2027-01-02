/* Watch (22 Nov 2026). One player at the top, with the films nearest to the one playing beside it on wide screens
   (Related films); below it the films by filmmakers on the atlas, in two views:
   Browse: shelves you scroll sideways (newest, short and feature films, music videos, the five theme families), then countries by name;
   A–Z: every film in one index under letters (by title or filmmaker) or decades (newest first), with a strip to jump.
   Data: beta/watch-data.js, written by tools/atlas/build.py. A card plays its film in the player; a film whose host does
   not allow playing here shows the ways to watch it in the player's place. Addresses: watch.html?theme=Kinship · ?genre=Animation · ?c=CAN · ?view=az · ?q=luna&here=1 · #<film id>
   · ?list=FILM-1,FILM-2&title=… (films back to back) Ways to watch are worded and ordered by assets/watching.js. */
(()=>{'use strict';
const W=window.ATLAS_WATCH||{},data=W.films||[],COUNTRY=W.countries||{};
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s??'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
const host=u=>{try{return new URL(u).hostname.replace(/^www\./,'');}catch(e){return '';}};
// Each film's links stand in the order a reader should meet them; the first that plays here is the one played (27 Dec 2026).
const A=window.AtlasWatching;for(const f of data)f.links=A.order(f.links);
// A film under ten minutes with no form recorded is a short film: the one shelf of short films holds it (1 Jan 2027).
for(const f of data)if(f.brief&&!f.len)f.len='S';
const byFid=new Map(data.map(f=>[f.fid,f]));
// A page that rents, sells or asks for a sign-in does not show the whole film in a frame, so it is offered as a link.
const SHUT=new Set(['rent','subscription','library','signin','paid']),open=l=>!!l.embed&&!SHUT.has(A.kind(l)),plays=new Map();
const playable=f=>{if(!plays.has(f))plays.set(f,f.links.find(open));return plays.get(f);};
// Every service that has the film, once each (24 Dec 2026): the one used here first, then the others.
const services=(f,first)=>[first,...f.links].filter((l,i,a)=>l&&/^https:/.test(l.url)&&a.findIndex(m=>m&&A.site(m)===A.site(l))===i);
const wayHTML=(l,attr='')=>{const w=A.words(l);return `<a${attr} href="${esc(l.url)}" target="_blank" rel="noopener">${w?`<span>${esc(w)}</span> · `:''}<span>${esc(A.site(l))}</span> ↗\uFE0E</a>`;};
const makerText=f=>f.makers.map(m=>m.name).join(', ');
// A maker carries an affiliation (people) or, for a collaborator, a role. The two are never read as one another.
const peopleText=f=>[...new Set(f.makers.map(m=>m.people||m.role).filter(Boolean))].join(', ');
const mapHref=f=>`./?film=${encodeURIComponent(f.fid)}`;
const filmHref=f=>`film/${encodeURIComponent(f.fid)}.html`,slug=t=>norm(t).replace(/[^a-z0-9]+/g,' ').trim().replace(/ /g,'-');
const namesHTML=f=>f.makers.map(m=>`<a href="maker/${encodeURIComponent(m.id)}.html">${esc(m.name)}</a>`).join(', ');
// The record's line of facts: form and length, then the languages, which open their entries on Languages.
const FORMS=new Set(data.flatMap(f=>(f.fx||'').split(' · ').slice(0,-1)).concat('Short','Feature','Documentary','Fiction','Animation','Experimental','Hybrid','Music Video','Action/Adventure','Biography','Comedy','Coming-of-Age','Crime','Drama','Educational','Essay Film','Fantasy','Film Noir','Historical','Horror','Music','Musical','Mystery','Performance','Romance','Science Fiction','Series','Silent','Thriller','Video Art','War','Western'));
const facts=f=>{const p=(f.fx||'').split(' · ').filter(Boolean),last=p[p.length-1];return last&&!FORMS.has(last)?{form:p.slice(0,-1),langs:last.split(', ')}:{form:p,langs:[]};};
// A film's genres: its forms, without its length.
for(const f of data)f.gen=facts(f).form.filter(v=>v!=='Short'&&v!=='Feature');
const clock=s=>{s=Math.floor(s);const h=Math.floor(s/3600),m=Math.floor(s/60)%60,x=String(s%60).padStart(2,'0');return h?`${h}:${String(m).padStart(2,'0')}:${x}`:`${m}:${x}`;};
const makersHTML=f=>f.makers.map(m=>`<a href="maker/${encodeURIComponent(m.id)}.html" translate="no">${esc(m.name)}</a>${m.people?` (${esc(m.people)})`:''}${m.role?` · <span class="credit-role">${esc(m.role)}</span>`:''}`).join(', ');
const THEME_VOCAB=W.families||{"Land and Environment":["Land Defense","Water","Extractivism","Environmental Change","More-than-Human Relations","Food Sovereignty"],"Sovereignty and Politics":["Sovereignty and Self-Determination","Resistance Movements","Borders","Displacement and Migration","State Violence and Genocide","Justice, Truth and Reconciliation","MMIWG2S"],"Knowledge and Continuity":["Linguistic Preservation","Memory and Oral History","Elders and Knowledge","Cosmology and Origin Stories","Residential and Boarding Schools","Archives, Museums and Repatriation"],"Lives and Relations":["Kinship","Youth","Women and Gender","LGBTQIA2S","Health and Healing","Urban Indigeneity"],"Expression and Representation":["Music and Performance","Art, Craft and Making","Non-Conformity / Punk Film","Self-Representation and Countering Stereotypes","Collective and Community Media"]},FAMILIES=Object.keys(THEME_VOCAB);
const params=new URLSearchParams(location.search);
// The presence of fromGlobe is the navigation intent, even when a camera
// was not yet available. Restore only allowlisted atlas state, never a URL.
function syncGlobeReturn(){
 const back=window.AtlasRouteTools.watchReturn(location.href),link=$('#watch-return-globe');
 if(back&&link){link.href=back;document.documentElement.dataset.watchOrigin='globe';}
 else{delete document.documentElement.dataset.watchOrigin;if(link)link.href='./';}
}
syncGlobeReturn();addEventListener('pageshow',syncGlobeReturn);addEventListener('popstate',syncGlobeReturn);addEventListener('hashchange',syncGlobeReturn);
const state={view:'browse',q:'',theme:params.get('theme')||'',genre:'',pick:null,sort:'title',here:false,now:null};
try{const s=JSON.parse(localStorage.getItem('atlas-watch-view')||'{}');if(['maker','new','title'].includes(s.sort))state.sort=s.sort;}catch(e){}
const remember=()=>{try{localStorage.setItem('atlas-watch-view',JSON.stringify({sort:state.sort}));}catch(e){}};
const countryName=c=>COUNTRY[c]||c;
const listNames=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a[a.length-1];

/* ---------- the player ---------- */
const next=$('#next'),full=$('#now-full');
let frame=$('#now-frame');frame.referrerPolicy='strict-origin-when-cross-origin';
const onYouTube=u=>/youtube/.test(u||''),onVimeo=u=>/vimeo/.test(u||'');
// The player's address: the film from a given second, playing only when the reader's own press asked for it.
function playerURL(u,{auto,from}){let p;try{p=new URL(u);}catch(e){return u;}
 if(onYouTube(u)){p.searchParams.set('enablejsapi','1');if(/^http/.test(location.origin))p.searchParams.set('origin',location.origin);if(from>0)p.searchParams.set('start',String(from));}
 if(auto)p.searchParams.set('autoplay','1');if(onVimeo(u)&&from>0)p.hash='t='+from+'s';return p.href;}
function play(f,{scroll=false,quiet=false,auto=false,walk=false,link:chosen=null,shut=false}={}){
 syncGlobeReturn();
 const kept=!chosen&&!shut?place(f):null;
 const embed=shut?null:chosen||kept?.link||playable(f),l=embed||f.links.find(v=>{try{return new URL(v.url).protocol==='https:';}catch{return false;}});if(!l)return;
 // A new film is said once: by its title where the keyboard goes there, and otherwise as it changes.
 // A film the reader starts is a step of the tab's history (1 Jan 2027): Back returns to the film before it, Forward goes on again. The first film,
 // the same film again and a film the address already names (quiet) add none.
 const step=!quiet&&!!state.now&&state.now!==f.fid;
 $('#now-title').ariaLive=scroll||quiet||!state.now?'off':'polite';state.now=f.fid;if(!walk)trailAdd(f.fid,quiet?history.state?.at:-1);
 const from=kept?kept.at:0;listen(f,embed);
 const box=frame.parentElement,outside=$('#now-external'),link=$('#now-external-link');
 // Keep a single permanent provider link and switch its visibility only after its target is set.
 // Each film plays in a frame of its own, put in place of the last (1 Jan 2027). A frame made here is no part of the tab's history: it adds no step,
 // and Back or Forward cannot put an earlier film into it under the words of another.
 {const old=frame;frame=old.cloneNode(false);frame.removeAttribute('src');frame.addEventListener('load',loaded);
  if(embed){frame.src=playerURL(embed.embed,{auto,from});frame.title='Player: '+f.t;}old.replaceWith(frame);}
 if(!embed){$('#now-external-title').textContent=f.t;
  let row=link.parentElement;if(!row.classList.contains('now-services')){row=document.createElement('div');row.className='now-services';link.before(row);row.append(link);}
  while(link.nextSibling)link.nextSibling.remove();
  const ways=services(f,l);link.href=l.url;link.innerHTML=wayInside(l);
  for(const s of ways.slice(1)){const a=document.createElement('a');a.className='btn';a.href=s.url;a.target='_blank';a.rel='noopener';a.innerHTML=wayInside(s);row.append(a);}}
 outside.hidden=!!embed;frame.hidden=!embed;box.classList.toggle('external-only',!embed);
 const x=facts(f);
 $('#now-title').innerHTML=`<a href="${esc(filmHref(f))}" translate="no">${esc(f.t)}</a>${f.y?` <a class="yr" href="timeline/${Math.floor(f.y/10)*10}s.html#y${f.y}">${f.y}</a>`:''}`;
 $('#now-by').innerHTML=`<span class="who">${makersHTML(f)}</span>`+[f.min&&`${f.min} min`,...x.form].filter(Boolean).map(v=>`<span class="fact"> · <span>${esc(v)}</span></span>`).join('');
 const list_=(label,items)=>items.length?`<span class="set"><b>${label}</b> ${items.join(', ')}</span>`:'';
 $('#now-in').innerHTML=list_('Topics',(f.th||[]).map(t=>`<a href="themes/${esc(slug(t))}.html">${esc(t)}</a>`))+list_('Languages',x.langs.map(v=>`<a href="languages.html#${esc(slug(v))}">${esc(v)}</a>`));
 // the ways to watch: the player says nothing of the first when it plays here, so all of them stand in this line
 // Play another stands at the right end of the topics' line, or of the credit's where the film has neither topics nor languages
 {const more=$('#now-in').parentElement;more.hidden=!$('#now-in').firstChild;const line=more.hidden?$('#now-by').closest('.now-line'):more;
  if(next.parentElement!==line){const held=document.activeElement===next;line.append(next);if(held)next.focus({preventScroll:true});}}   // the keyboard stays on the word when it changes line
 full.hidden=!document.fullscreenEnabled||!embed;
 $('#now-ways').innerHTML='<b>Watch</b> '+services(f,l).map((s,i)=>wayHTML(s,i?'':' id="now-out"')).join('<i>, </i>');
 $('#now-from').hidden=!(kept&&embed);if(kept)$('#now-at').textContent=clock(kept.at);
 const map=$('#now-map');map.href=mapHref(f);
 const scr=$('#now-scr');Object.assign(scr.dataset,{fid:f.fid,also:ALSO[f.fid]||'',rid:f.makers[0].id,title:f.t,year:f.y||'',maker:makerText(f),
  page:`maker/${encodeURIComponent(f.makers[0].id)}.html#${encodeURIComponent(f.fid)}`,watch:l.url});
 window.dispatchEvent(new Event('screening-change'));
 for(const c of document.querySelectorAll('.card'))paintCard(c);
 renderQueue(f);stepsPaint();
 if(scroll){const b=box.getBoundingClientRect();if(b.top<60||b.bottom>innerHeight)$('#now').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'start'});}
 try{history[step?'pushState':'replaceState']({...history.state,at:trail.at},'',quiet?location.href:location.pathname+location.search+'#'+encodeURIComponent(f.fid));}catch(e){}}
const wayInside=l=>{const w=A.words(l);return (w?`<span>${esc(w)}</span> · `:'<span>Watch at</span> ')+`<span>${esc(A.site(l))}</span> ↗\uFE0E`;};

/* What the player says (27 Dec 2026). YouTube and Vimeo tell the page that holds them how far a film has run and when it ends.
   With that a list goes on to its next film, a film in two parts goes on to its second, and a film left half way
   returns to the same minute. Other players say nothing: after them the reader presses the next film. */
const ear={n:0,fid:'',link:null,loaded:false,heard:false,ended:false,d:0,saved:0,timer:0};
function listen(f,l){clearInterval(ear.timer);ear.n++;Object.assign(ear,{fid:f.fid,link:l,loaded:false,heard:false,ended:false,d:0,saved:0});}
const tell=(to,m)=>{try{frame.contentWindow.postMessage(JSON.stringify(m),to);}catch(e){}};
function ask(){const u=ear.link?.embed,id='watch'+ear.n;
 if(onYouTube(u)){const to=new URL(u).origin;tell(to,{event:'listening',id,channel:'widget'});for(const v of ['onStateChange','onError'])tell(to,{event:'command',func:'addEventListener',args:[v],id,channel:'widget'});}
 else if(onVimeo(u))for(const v of ['ended','finish','timeupdate','playProgress'])tell(new URL(u).origin,{method:'addEventListener',value:v});}
function loaded(){const u=ear.link?.embed;if(!onYouTube(u)&&!onVimeo(u))return;ear.loaded=true;clearInterval(ear.timer);let tries=0;
 ask();ear.timer=setInterval(()=>{if(ear.heard||++tries>24)clearInterval(ear.timer);else ask();},500);}
addEventListener('message',e=>{if(!ear.loaded||!ear.link||e.source!==frame.contentWindow||e.origin!==new URL(ear.link.embed).origin)return;
 let d=e.data;if(typeof d==='string'){try{d=JSON.parse(d);}catch(x){return;}}if(!d||typeof d!=='object')return;
 if(onYouTube(ear.link.embed)){if(d.id!==undefined&&d.id!=='watch'+ear.n)return;ear.heard=true;const i=d.info;
  // 100, 101 and 150: the video is gone, or its owner does not allow it on other pages
  if(d.event==='onError'&&[100,101,150].includes(Number(i))){const f=byFid.get(ear.fid);if(f)play(f,{shut:true,quiet:true,walk:true});return;}
  if(i&&typeof i==='object'){if(i.duration>0)ear.d=i.duration;if(typeof i.currentTime==='number')reached(i.currentTime);if(i.playerState===0)finished();}
  if(d.event==='onStateChange'&&i===0)finished();}
 else{if(d.event==='ready'){ask();return;}ear.heard=true;const v=d.data||{};if(v.duration>0)ear.d=Number(v.duration);
  if(d.event==='ended'||d.event==='finish')finished();else if(v.seconds!==undefined)reached(Number(v.seconds));}});
function reached(t){if(ear.ended||Math.abs(t-ear.saved)<5)return;ear.saved=t;keepPlace(ear.fid,ear.link.embed,t,ear.d);}
function finished(){if(ear.ended)return;ear.ended=true;keepPlace(ear.fid,'',0,0);
 const f=byFid.get(ear.fid),parts=f?f.links.filter(l=>open(l)&&A.part(l)):[],p=parts[parts.indexOf(ear.link)+1];
 if(p&&A.part(ear.link)){play(f,{auto:true,link:p,walk:true});return;}
 const next=inList(ear.fid)?listStep(1):null;if(next)play(next,{auto:true});}
/* The minute the reader left, in this browser only. The first half minute and the last moments are not a place to return to. */
const PLACES='atlas-watch-places',places_=()=>{try{const p=JSON.parse(localStorage.getItem(PLACES)||'{}');return p&&typeof p==='object'&&!Array.isArray(p)?p:{};}catch(e){return {};}};
function keepPlace(fid,embed,t,d){const p=places_();if(t<30||(d&&t>d-Math.max(15,d*.03))){if(!p[fid])return;delete p[fid];}else p[fid]=[embed,Math.floor(t),Date.now()];
 const ids=Object.keys(p);if(ids.length>300)for(const id of ids.sort((a,b)=>p[a][2]-p[b][2]).slice(0,ids.length-300))delete p[id];
 try{localStorage.setItem(PLACES,JSON.stringify(p));}catch(e){}}
function place(f){const p=places_()[f.fid];if(!Array.isArray(p)||!(p[1]>=30))return null;const link=f.links.find(l=>open(l)&&l.embed===p[0]);return link?{link,at:Math.floor(p[1])}:null;}
$('#now-again').onclick=()=>{const f=byFid.get(state.now),l=ear.link;if(!f)return;keepPlace(f.fid,'',0,0);play(f,{auto:true,walk:true,link:A.part(l||{})?null:l});toTitle();};

/* Films back to back (27 Dec 2026): watch.html?list=FILM-1,FILM-2,… plays those films in that order; ?title= names the list.
   The list stands where Related films stands. A film that cannot play here shows its ways to watch and waits for the reader. */
const list={ids:[],title:'',said:''};
{const raw=params.get('list');if(raw){const wanted=[...new Set(raw.split(',').map(v=>(v.match(/FILM-\d+/i)||[v.trim()])[0].toUpperCase()).filter(Boolean))];
  list.ids=wanted.filter(id=>byFid.has(id));list.title=(params.get('title')||'').trim().slice(0,160);const gone=wanted.length-list.ids.length;
  if(gone)list.said=!list.ids.length?'None of the films in this list is on Watch.':gone===1?'One film in this list is not on Watch and was left out.':`${gone} films in this list are not on Watch and were left out.`;}}
const inList=fid=>list.ids.includes(fid),listStep=d=>byFid.get(list.ids[list.ids.indexOf(state.now)+d])||null;
$('#list-note').textContent=list.said;$('#list-note').hidden=!list.said;
$('#list-leave').onclick=()=>{list.ids=[];list.title='';$('#list-note').hidden=true;const u=new URL(location.href);u.searchParams.delete('list');u.searchParams.delete('title');
 try{history.replaceState(history.state,'',u.href);}catch(e){}const f=byFid.get(state.now);if(f)renderQueue(f);stepsPaint();$('#queue-h').focus();};

/* Full screen (1 Jan 2027): the frame the page holds the player in fills the screen, so it is the same for every service and the film plays on.
   Escape or a second press comes back, with the keyboard on the word. Where a browser cannot do it (a phone) the word is not there. */
{const box=frame.parentElement;let was=false;
 full.onclick=()=>{if(document.fullscreenElement)document.exitFullscreen();else box.requestFullscreen().catch(()=>{});};
 document.addEventListener('fullscreenchange',()=>{const on=document.fullscreenElement===box;if(was&&!on)full.focus({preventScroll:true});was=on;});}

/* Share (23 Nov 2026): a link that opens this film on Watch, without the current filters. Phones get the system share sheet;
   elsewhere the link is copied and a note under the button says so for a moment, so the buttons never move. */
function shareFilm(){const f=data.find(g=>g.fid===state.now);if(!f)return;const b=$('#now-share');
 const url=location.origin+location.pathname+'#'+encodeURIComponent(f.fid),title=f.t+(f.y?` (${f.y})`:'')+' · Indigenous Cinema Atlas';
 const said=t=>{let n=$('#share-note');if(!n){n=document.createElement('span');n.id='share-note';n.setAttribute('role','status');b.after(n);}
  n.textContent=t;n.classList.add('on');clearTimeout(n._t);n._t=setTimeout(()=>n.classList.remove('on'),2200);};
 if(navigator.share&&matchMedia('(pointer:coarse)').matches){navigator.share({title,url}).catch(()=>{});return;}
 const fallback=()=>{const a=document.createElement('textarea');a.value=url;a.setAttribute('readonly','');a.style.cssText='position:fixed;opacity:0;top:0;left:0';
  document.body.appendChild(a);a.select();let ok=false;try{ok=document.execCommand('copy');}catch(e){}a.remove();said(ok?'Link copied':'Copy failed');};
 if(navigator.clipboard?.writeText)navigator.clipboard.writeText(url).then(()=>said('Link copied'),fallback);else fallback();}
$('#now-share')?.addEventListener('click',shareFilm);
/* Related films: films that play here, nearest to the one playing first. Nearest means the same filmmaker, then the same
   affiliation as the record words it, then the most shared themes; among equals, a shared country, then films with a picture, then a fixed mix.
   A value that names no people of its own ("Multiple Indigenous peoples") is not an affiliation two films can share. */
const affiliations=f=>f.makers.map(m=>m.people).filter(p=>p&&!/\bindigenous\b|pueblos ind[ií]genas/i.test(p)).map(slug);
function related(f){const mk=new Set(f.makers.map(m=>m.id)),pp=new Set(affiliations(f)),cc=new Set(f.c||[]),th=new Set(f.th||[]),fm=new Set(f.fam||[]);
 const near=g=>(g.makers.some(m=>mk.has(m.id))?4000:0)+(affiliations(g).some(p=>pp.has(p))?2000:0)+((g.c||[]).some(c=>cc.has(c))?1:0)
  +(g.th||[]).filter(x=>th.has(x)).length*6+(g.fam||[]).filter(x=>fm.has(x)).length*2;
 return data.filter(g=>g.fid!==f.fid&&playable(g)).map(g=>[near(g),(g.img||ytId(playable(g).embed))?1:0,hash(f.fid+g.fid),g])
  .sort((a,b)=>b[0]-a[0]||b[1]-a[1]||a[2]-b[2]).slice(0,12).map(x=>x[3]);}
// whole rows only, each as tall as its still or its credit needs (18px apart); one that does not fit is passed over, and the rows shown share the height
function fitQueue(){const ol=$('#queue-list'),rows=[...ol.children];let room=ol.clientHeight+18;if(room<13||$('#queue').dataset.list)return;
 ol.style.alignContent='start';for(const li of rows)li.hidden=false;const tall=rows.map(li=>li.offsetHeight+18);ol.style.alignContent='';
 rows.forEach((li,i)=>{li.hidden=i>0&&tall[i]>room;if(!li.hidden)room-=tall[i];});}
function renderQueue(f){const q=$('#queue'),back=inList(f.fid)||list.ids.length>0,items=back?list.ids.map(id=>byFid.get(id)):related(f),ol=$('#queue-list');q.hidden=!items.length;
 if(back)q.dataset.list='1';else delete q.dataset.list;
 $('#queue-h').textContent=back?list.title||'Films in this list':'Related films';$('#list-leave').hidden=!back;
 const whole=items.reduce((n,g)=>n+(g.min||NaN),0);$('#list-n').hidden=!back;$('#list-n').innerHTML=back?`<span>${items.length} film${items.length===1?'':'s'}</span>${whole?` · <span>${whole} min</span>`:''}`:'';
 ol.innerHTML=items.map(g=>{const on=g.fid===f.fid,w=playable(g)?'':sayHTML(g.links[0]);return `<li class="q-item${on?' now':''}">`
  +`<button type="button" class="q-pic" data-play="${esc(g.fid)}" tabindex="-1" aria-hidden="true">${picture(g,false)}</button><div class="q-text"><p class="t"><a href="#${esc(g.fid)}" data-play="${esc(g.fid)}" translate="no"${on?' aria-current="true"':''}>${esc(g.t)}</a>${g.y?`<small>${g.y}</small>`:''}</p>`
  +`<p class="by">${makersHTML(g)}${back&&w?` · ${w}`:''}</p></div></li>`;}).join('');
 watchImages(ol);if(back){const now=ol.querySelector('.now');if(now&&ol.scrollHeight>ol.clientHeight)ol.scrollTop=now.offsetTop-ol.offsetTop-76;}else requestAnimationFrame(fitQueue);}
/* Back and Forward (19 Dec 2026): the films played in this tab, in order, so a viewer can return to one and come forward again.
   Kept for the tab only (sessionStorage); playing a new film from the middle drops the films that were ahead, as a browser does. */
const trail={list:[],at:-1};
try{const t=JSON.parse(sessionStorage.getItem('atlas-watch-trail')||'null');
 if(t&&Array.isArray(t.list)){trail.list=t.list.filter(id=>data.some(f=>f.fid===id)).slice(-200);trail.at=Math.max(-1,Math.min(trail.list.length-1,Number(t.at)||0));}}catch(e){}
function trailAdd(fid,at){if(trail.list[at]===fid)trail.at=at;   // a step of the browser's history returns to its own place among them
 else{if(trail.list[trail.at]===fid)return;trail.list=trail.list.slice(0,trail.at+1);trail.list.push(fid);
 if(trail.list.length>200)trail.list=trail.list.slice(-200);trail.at=trail.list.length-1;}try{sessionStorage.setItem('atlas-watch-trail',JSON.stringify(trail));}catch(e){}}
// The arrows say which film they lead to: in a list the films before and after, elsewhere the films played in this tab. With nowhere to go they are not there.
const stepTo=d=>inList(state.now)?listStep(d):byFid.get(trail.list[trail.at+d])||null;
function stepsPaint(){for(const [id,d,word] of [['#trail-back',-1,'Back to '],['#trail-fwd',1,'On to ']]){const b=$(id),f=stepTo(d);b.hidden=!f;if(!f)continue;
  b.querySelector('.to').textContent=f.t;b.setAttribute('aria-label',word+f.t);b.title=word+f.t;}
 $('#steps').hidden=!stepTo(-1)&&!stepTo(1);next.hidden=inList(state.now);}
function trailStep(d){const f=stepTo(d);if(!f)return;if(!inList(state.now)){trail.at+=d;try{sessionStorage.setItem('atlas-watch-trail',JSON.stringify(trail));}catch(e){}play(f,{auto:true,walk:true});}else play(f,{auto:true});
 if($(d<0?'#trail-back':'#trail-fwd').hidden)toTitle();}
$('#trail-back').onclick=()=>trailStep(-1);$('#trail-fwd').onclick=()=>trailStep(1);
// Where the pressed control is gone, or the player is elsewhere on the page, the keyboard goes on from the film's title.
const toTitle=()=>$('#now-title a')?.focus({preventScroll:true});
// the ribbon on the player and the word Save under it are one control
$('#now-ribbon').onclick=()=>$('#now-scr').click();
next.onclick=()=>{const p=visible().filter(f=>playable(f)&&f.fid!==state.now);const all=p.length?p:data.filter(f=>playable(f)&&f.fid!==state.now);
 if(all.length)play(all[Math.floor(Math.random()*all.length)],{auto:true});};

/* ---------- filters ---------- */
const themeCount=new Map(),famCount=new Map(),genCount=new Map();
for(const f of data){for(const t of new Set(f.th||[]))themeCount.set(t,(themeCount.get(t)||0)+1);for(const x of new Set(f.fam||[]))famCount.set(x,(famCount.get(x)||0)+1);for(const x of f.gen)genCount.set(x,(genCount.get(x)||0)+1);}
const sel=$('#theme'),knownThemes=new Set(Object.values(THEME_VOCAB).flat());
{let h='';for(const [fam,ts] of Object.entries(THEME_VOCAB)){
  h+=`<optgroup label="${esc(fam)}"><option value="fam:${esc(fam)}">All in ${esc(fam)} (${famCount.get(fam)||0})</option>`
   +ts.filter(t=>themeCount.get(t)).map(t=>`<option value="${esc(t)}">${esc(t)} (${themeCount.get(t)||0})</option>`).join('')+'</optgroup>';}
 sel.insertAdjacentHTML('beforeend',h);}
// the genres Watch holds, in a menu of their own beside the topics
const gsel=$('#genre');
{const gs=[...genCount.keys()].filter(g=>genCount.get(g)>=5||g===params.get('genre')).sort();
 gsel.insertAdjacentHTML('beforeend',gs.map(g=>`<option value="${esc(g)}">${esc(g)} (${genCount.get(g).toLocaleString('en-US')})</option>`).join(''));}
// The view an address asks for: read on arrival, and again when the browser's Back returns to one.
function readView(){const params=new URLSearchParams(location.search);state.q=$('#q').value=params.get('q')||'';state.here=params.get('here')==='1';state.theme=params.get('theme')||'';state.pick=null;state.view='browse';
if(state.theme&&!knownThemes.has(state.theme)&&!(state.theme.startsWith('fam:')&&FAMILIES.includes(state.theme.slice(4))))state.theme='';
state.genre=genCount.has(params.get('genre'))?params.get('genre'):'';
if(params.get('c')){const cs=params.get('c').split(',').filter(c=>COUNTRY[c]);if(cs.length)state.pick={kind:'c',keys:cs,label:listNames(cs.map(countryName))};}
if(params.get('brief'))state.pick={kind:'brief',keys:['10'],label:'Under ten minutes'};
if(params.get('len')==='S'||params.get('len')==='F')state.pick={kind:'len',keys:[params.get('len')],label:params.get('len')==='S'?'Short films':'Feature films'};
if(state.q||state.here||state.theme||state.genre||state.pick||params.get('view')==='az')state.view='az';}
readView();

// What a film is found by, in the one search key of the home, the Index and Watch (assets/search-key.js).
const LANDS=window.ATLAS_WATCH_LANDS||{};
const hay=new Map(data.map(f=>[f.fid,AtlasSearch.key([f.t,f.y,makerText(f),peopleText(f),...f.makers.map(m=>LANDS[m.id]),...(f.th||[]),...(f.c||[]).map(countryName),f.fx].join(' '))]));
function visible(){const q=AtlasSearch.words(state.q),th=state.theme,p=state.pick;
 return data.filter(f=>(!state.here||playable(f))&&(!state.genre||f.gen.includes(state.genre))
  &&(!th||(th.startsWith('fam:')?(f.fam||[]).includes(th.slice(4)):(f.th||[]).includes(th)))
  &&(!p||(p.kind==='c'?(f.c||[]).some(c=>p.keys.includes(c)):p.kind==='brief'?!!f.brief:p.keys.includes(f.len)))
  &&q.every(w=>hay.get(f.fid).includes(w)));}

/* ---------- cards ---------- */
const THREAD='<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="50" fill="none" stroke="currentColor" stroke-width="3"/><path d="M44 16 C66 30 50 46 62 60 C74 74 56 88 66 104" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>';
const ytId=e=>(e.match(/youtube(?:-nocookie)?\.com\/embed\/([\w-]{11})/)||[])[1];
const vimeoId=e=>(e.match(/player\.vimeo\.com\/video\/(\d+)/)||[])[1];
const ALSO=window.ATLAS_WATCH_ALSO||{};   // a film's other id, when it has one
const isSaved=fid=>{try{return (window.AtlasScreening?.load()||JSON.parse(localStorage.getItem('atlas-screening-v1')||'[]')).some(x=>x.fid===fid||x.fid===ALSO[fid]);}catch(e){return false;}};
// a film's picture: a typographic tile (with the affiliation on cards) under the image, which fades in when it loads
function picture(f,named=true){const l=playable(f),people=named?[...new Set(f.makers.map(m=>m.people).filter(Boolean))].join(', '):'';
 const imgs=[f.img,l&&ytId(l.embed)&&`https://i.ytimg.com/vi/${ytId(l.embed)}/mqdefault.jpg`].filter(Boolean);
 const vim=!imgs.length&&l&&vimeoId(l.embed);
 return `<span class="tile" aria-hidden="true">${THREAD}${people?`<i translate="no">${esc(people)}</i>`:''}</span>`
  +`<img alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer"${imgs.length?` src="${esc(imgs[0])}" data-next="${esc(imgs.slice(1).join(' '))}"`:''}${vim?` data-vimeo="${vim}"`:''}>`;}
const sayHTML=l=>[A.words(l),A.site(l)].filter(Boolean).map(v=>`<span>${esc(v)}</span>`).join(' · ');   // the words and the site apart, so that each is put into the reader's language
const badgeHTML=(f,on)=>on?'In the player':playable(f)?'Play':sayHTML(f.links[0]);
function card(f){const on=isSaved(f.fid),now=f.fid===state.now;
 return `<li class="card${now?' now':''}" data-fid="${esc(f.fid)}"><button type="button" class="pic" data-play="${esc(f.fid)}">${picture(f)}<span class="badge${playable(f)?' plays':''}">${badgeHTML(f,now)}</span> <span class="visually-hidden" translate="no">${esc(f.t)}</span></button>`
  +`<button type="button" class="save" data-card-save aria-pressed="${on}" title="${on?'Saved':'Save'}"><span aria-hidden="true">${on?'✓':'＋'}</span><span class="visually-hidden">Save</span> <span class="visually-hidden" translate="no">${esc(f.t)}</span></button>`
  +`<div class="meta"><p class="t"><a href="#${esc(f.fid)}" data-play="${esc(f.fid)}" translate="no"${now?' aria-current="true"':''}>${esc(f.t)}</a>${f.y||f.min?`<small>${[f.y,f.min&&f.min+' min'].filter(Boolean).join(' · ')}</small>`:''}</p><p class="by">${makersHTML(f)}</p></div></li>`;}
// the film in the player is marked wherever it stands on the shelves
function paintCard(c){const now=c.dataset.fid===state.now;if(now===c.classList.contains('now'))return;c.classList.toggle('now',now);const f=byFid.get(c.dataset.fid),a=c.querySelector('.t a');
 c.querySelector('.badge').innerHTML=badgeHTML(f,now);if(now)a.setAttribute('aria-current','true');else a.removeAttribute('aria-current');}
// images: the atlas's own image of the film, else the video's own thumbnail; a typographic tile shows until one loads
document.addEventListener('load',e=>{if(e.target.matches?.('.card img,.q-pic img'))e.target.classList.add('on');},true);
document.addEventListener('error',e=>{const i=e.target;if(!i.matches?.('.card img,.q-pic img'))return;const n=(i.dataset.next||'').split(' ').filter(Boolean);
 i.classList.remove('on');if(n.length){i.dataset.next=n.slice(1).join(' ');i.src=n[0];}else i.removeAttribute('src');},true);
const vimeoThumb=new Map();
const vimeoIO='IntersectionObserver' in window?new IntersectionObserver(es=>{for(const e of es){if(!e.isIntersecting)continue;vimeoIO.unobserve(e.target);const img=e.target,id=img.dataset.vimeo;
 let key='vthumb:'+id,cached=null;try{cached=sessionStorage.getItem(key);}catch(x){}
 if(cached){if(cached!=='-')img.src=cached;continue;}
 if(!vimeoThumb.has(id))vimeoThumb.set(id,fetch(`https://vimeo.com/api/oembed.json?url=${encodeURIComponent('https://vimeo.com/'+id)}&width=640`).then(r=>r.ok?r.json():null).then(j=>j?.thumbnail_url||'').catch(()=>''));
 vimeoThumb.get(id).then(u=>{try{sessionStorage.setItem(key,u||'-');}catch(x){}if(u)img.src=u;});}},{rootMargin:'200px 400px'}):null;
const watchImages=root=>{if(vimeoIO)for(const i of root.querySelectorAll('img[data-vimeo]:not([src])'))vimeoIO.observe(i);};

/* ---------- Browse: shelves ---------- */
// order on a shelf: films that play here, with a picture, first; then a fixed mix that differs from shelf to shelf,
// so the same few films do not open every row
const hash=s=>{let h=2166136261;for(const c of s){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;};
let SEED='';
const rank=f=>[playable(f)?0:1,(f.img||ytId(playable(f)?.embed||''))?0:1,hash(SEED+f.fid)];
const byRank=(a,b)=>{const x=rank(a),y=rank(b);for(let i=0;i<x.length;i++)if(x[i]!==y[i])return x[i]<y[i]?-1:1;return 0;};
const ranked=(seed,a)=>{SEED=seed;return a.sort(byRank);};
function shelves(){const pool=data,out=[];
 const add=(group,id,title,items,all)=>{if(items.length>=3)out.push({group,id,title,items,all});};
 add('','newest','Newest',pool.filter(f=>f.y).sort((a,b)=>(b.y-a.y)||norm(a.t).localeCompare(norm(b.t))),{sort:'new'});
 add('','shorts','Short films',ranked('S',pool.filter(f=>f.len==='S')),{pick:{kind:'len',keys:['S'],label:'Short films'}});
 add('','features','Feature films',ranked('F',pool.filter(f=>f.len==='F')),{pick:{kind:'len',keys:['F'],label:'Feature films'}});
 add('','music-videos','Music videos',ranked('MV',pool.filter(f=>f.gen.includes('Music Video'))),{genre:'Music Video'});
 for(const fam of FAMILIES)add('','fam-'+fam.replace(/\W+/g,'-').toLowerCase(),fam,ranked(fam,pool.filter(f=>(f.fam||[]).includes(fam))),{theme:'fam:'+fam});
 return out;}
const places=()=>{const cc=new Map();for(const f of data)for(const c of f.c||[])cc.set(c,(cc.get(c)||0)+1);
 return [...cc].sort((a,b)=>b[1]-a[1]||countryName(a[0]).localeCompare(countryName(b[0])));};
const MAX=24;let SHELVES=[];
function renderBrowse(){SHELVES=shelves();let h='',g=null;
 for(const [i,s] of SHELVES.entries()){if(s.group!==g){g=s.group;if(g)h+=`<p class="group-label">${esc(g)}</p>`;}
  h+=`<section class="shelf" id="${s.id}" aria-labelledby="${s.id}-h"><div class="shelf-head"><h2 id="${s.id}-h">${esc(s.title)}</h2><span class="n">${s.items.length.toLocaleString('en-US')}</span>`
   +`<button type="button" class="all" data-all="${i}">See all</button></div>`
   +`<div class="track-wrap"><button type="button" class="nudge l" aria-label="Scroll ${esc(s.title)} back" hidden>‹</button>`
   +`<ul class="track">${s.items.slice(0,MAX).map(card).join('')}${s.items.length>MAX?`<li><button type="button" class="more-tile" data-all="${i}">All ${s.items.length} →</button></li>`:''}</ul>`
   +`<button type="button" class="nudge r" aria-label="Scroll ${esc(s.title)} on">›</button></div></section>`;}
 const pl=places();if(h&&pl.length)h+=`<section class="places" aria-labelledby="places-h"><h2 id="places-h">By country</h2><ul>${pl.map(([c,n])=>`<li><button type="button" data-country="${esc(c)}">${esc(countryName(c))} <small>${n}</small></button></li>`).join('')}</ul></section>`;
 $('#browse').innerHTML=h||'<p class="empty">No film to show.</p>';
 for(const t of document.querySelectorAll('#browse .track')){const w=t.parentElement,l=w.querySelector('.nudge.l'),r=w.querySelector('.nudge.r');
  const upd=()=>{l.hidden=t.scrollLeft<8;r.hidden=t.scrollLeft+t.clientWidth>=t.scrollWidth-8;};
  t.addEventListener('scroll',upd,{passive:true});upd();
  l.onclick=()=>t.scrollBy({left:-t.clientWidth*.85,behavior:'smooth'});r.onclick=()=>t.scrollBy({left:t.clientWidth*.85,behavior:'smooth'});}
 $('#jump').className='jump';$('#jump').innerHTML='';watchImages($('#browse'));}

/* ---------- A–Z: one index ---------- */
const lead=s=>{const c=norm(s).replace(/^[^a-z0-9]+/,'').charAt(0).toUpperCase();return /[A-Z]/.test(c)?c:'#';};
const keyOf={title:f=>lead(f.t),maker:f=>lead(f.makers[0].name),new:f=>f.y?Math.floor(f.y/10)*10+'s':'Undated'};
const order={title:(a,b)=>norm(a.t).replace(/^[^a-z0-9]+/,'').localeCompare(norm(b.t).replace(/^[^a-z0-9]+/,''))||(a.y||0)-(b.y||0),
 maker:(a,b)=>norm(makerText(a)).localeCompare(norm(makerText(b)))||norm(a.t).localeCompare(norm(b.t)),
 new:(a,b)=>(b.y||0)-(a.y||0)||norm(a.t).localeCompare(norm(b.t))};
let azIO=null;
function renderAZ(){const items=visible().sort(order[state.sort]),groups=new Map();
 for(const f of items){const k=keyOf[state.sort](f);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(f);}
 $('#az').innerHTML=items.length?[...groups].map(([k,fs])=>`<section class="az-sec" id="az-${esc(k)}"><h2>${esc(k)}<small>${fs.length}</small></h2><ul class="grid">${fs.map(card).join('')}</ul></section>`).join('')
  :'<p class="empty">No film matches. <button type="button" class="again" data-clear>Show all films</button></p>';
 const keys=state.sort==='new'?[...groups.keys()]:[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ',...(groups.has('#')?['#']:[])];
 $('#jump').className='jump az';
 $('#jump').innerHTML=keys.map(k=>`<button type="button" data-letter="${esc(k)}"${groups.has(k)?'':' disabled'} aria-label="${groups.has(k)?'Jump to '+esc(k):esc(k)+': no films'}">${esc(k)}</button>`).join('');
 azIO?.disconnect();
 if('IntersectionObserver' in window){azIO=new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting){const k=e.target.id.slice(3);
  for(const b of document.querySelectorAll('#jump [data-letter]'))b.setAttribute('aria-current',String(b.dataset.letter===k));}},{rootMargin:'-140px 0px -70% 0px'});
  for(const s of document.querySelectorAll('.az-sec'))azIO.observe(s);}
 watchImages($('#az'));}

/* ---------- the page ---------- */
function render(){const az=state.view==='az';$('#tools').dataset.view=state.view;
 $('#v-browse').setAttribute('aria-pressed',String(!az));$('#v-az').setAttribute('aria-pressed',String(az));
 $('#browse').hidden=az;$('#az').hidden=!az;
 sel.value=state.theme;gsel.value=state.genre;$('#sort').value=state.sort;$('#here').checked=state.here;
 $('#pick').innerHTML=state.pick?`<button type="button" class="chip" id="pick-x" aria-label="Remove filter: ${esc(state.pick.label)}">${esc(state.pick.label)} <span aria-hidden="true">×</span></button>`:'';
 if(az)renderAZ();else renderBrowse();
 const n=az?visible().length:null;$('#count').textContent=az?`${n.toLocaleString('en-US')} film${n===1?'':'s'}`:'';if(typeof stick==='function')requestAnimationFrame(stick);
 // the address says which list this is: a reload, Back or a copied address brings it again; each letter typed replaces the last
 const u=new URL(location.href);for(const k of ['q','here','theme','genre','c','len','brief','view','row'])u.searchParams.delete(k);
 if(az&&state.q.trim())u.searchParams.set('q',state.q.trim());if(az&&state.here)u.searchParams.set('here','1');
 if(state.theme)u.searchParams.set('theme',state.theme);if(state.genre)u.searchParams.set('genre',state.genre);
 if(state.pick)u.searchParams.set(state.pick.kind,state.pick.keys.join(','));
 if(az&&!state.q.trim()&&!state.here&&!state.theme&&!state.genre&&!state.pick)u.searchParams.set('view','az');
 try{history.replaceState(history.state,'',u.href);}catch(e){}
 window.dispatchEvent(new Event('screening-change'));}
// A change of view is a step the browser's Back undoes: the address before it is kept, and render() writes the new one.
const keepStep=()=>{try{history.pushState(history.state,'',location.href);}catch(e){}};
const listKey=()=>JSON.stringify([state.view,state.q.trim(),state.here,state.theme,state.genre,state.pick]);
// Back and Forward (1 Jan 2027): the address of the step says which list and which film; the list, the player and every word about the film are set from it.
addEventListener('popstate',()=>{const was=listKey();readView();if(listKey()!==was)render();follow();});
const toTop=()=>{const t=$('#tools');if(t.getBoundingClientRect().top<0)t.scrollIntoView({block:'start'});};
// The button pressed goes with the list it stood in: the keyboard goes on from Browse | A–Z, and the count is read once.
const toView=()=>$(state.view==='az'?'#v-az':'#v-browse').focus({preventScroll:true});
const setView=v=>{if(v===state.view)return;keepStep();if(v==='browse'){state.q='';$('#q').value='';state.theme='';state.genre='';state.pick=null;}state.view=v;render();toTop();};
$('#v-browse').onclick=()=>setView('browse');$('#v-az').onclick=()=>setView('az');
$('#q').addEventListener('input',e=>{state.q=e.target.value;if(state.q.trim())state.view='az';render();});
sel.onchange=()=>{keepStep();state.theme=sel.value;if(state.theme)state.view='az';render();toTop();};
gsel.onchange=()=>{keepStep();state.genre=gsel.value;if(state.genre)state.view='az';render();toTop();};
$('#sort').onchange=e=>{state.sort=e.target.value;state.view='az';remember();render();toTop();};
$('#here').onchange=e=>{keepStep();state.here=e.target.checked;render();};
document.addEventListener('click',e=>{
 const x=e.target.closest('#pick-x');if(x){keepStep();state.pick=null;render();toView();return;}
 const all=e.target.closest('[data-all]');if(all){const s=SHELVES[+all.dataset.all];if(!s)return;keepStep();
  state.theme=s.all.theme||'';state.genre=s.all.genre||'';state.pick=s.all.pick||null;if(s.all.sort){state.sort=s.all.sort;remember();}state.view='az';render();toTop();toView();return;}
 const pc=e.target.closest('[data-country]');if(pc){const c=pc.dataset.country;keepStep();state.theme='';state.genre='';state.pick={kind:'c',keys:[c],label:countryName(c)};state.view='az';render();toTop();toView();return;}
 const jl=e.target.closest('[data-letter]');if(jl){const s=document.getElementById('az-'+jl.dataset.letter),h=s.querySelector('h2');s.scrollIntoView({block:'start'});h.tabIndex=-1;h.focus({preventScroll:true});return;}
 const sv=e.target.closest('[data-card-save]');if(sv){const f=data.find(x=>x.fid===sv.closest('.card').dataset.fid),S=window.AtlasScreening;if(!f||!S)return;
  const l=S.load(),i=l.findIndex(x=>x.fid===f.fid||x.fid===ALSO[f.fid]);
  if(i>=0)l.splice(i,1);else l.push({fid:f.fid,rid:f.makers[0].id,title:f.t,year:f.y||'',maker:makerText(f),
   page:new URL(`maker/${encodeURIComponent(f.makers[0].id)}.html#${encodeURIComponent(f.fid)}`,location.href).href,watch:f.links[0].url,added:Date.now(),note:''});
  S.save(l);return;}
 if(e.target.closest('[data-clear]')){keepStep();state.q='';$('#q').value='';state.theme='';state.genre='';state.pick=null;state.here=false;render();toView();return;}
 // a still or a title puts its film in the player; opened in a new tab, a title is the film's address on Watch
 const go=e.target.closest('[data-play]');if(go&&!(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)){e.preventDefault();const f=byFid.get(go.dataset.play);if(f&&f.fid!==state.now)play(f,{scroll:true,auto:true});else if(f)play(f,{scroll:true,auto:true,walk:true});toTitle();}});
window.addEventListener('screening-change',()=>{for(const b of document.querySelectorAll('[data-card-save]')){const on=isSaved(b.closest('.card').dataset.fid);
 b.setAttribute('aria-pressed',String(on));b.firstChild.textContent=on?'✓':'＋';b.title=on?'Saved':'Save';}
 const r=$('#now-ribbon'),on=!!state.now&&isSaved(state.now);if(r){r.setAttribute('aria-pressed',String(on));r.title=on?'Saved':'Save';r.setAttribute('aria-label',r.title);}});

/* on phones only the jump strip stays in view; the controls above it scroll away */
const stick=()=>{const row=$('.tools-row'),small=matchMedia('(max-width:760px)').matches,d=document.documentElement.style;
 d.setProperty('--tools-top',small?-row.offsetHeight+'px':'0px');d.setProperty('--stick',($('#tools').offsetHeight-(small?row.offsetHeight:0))+'px');};
addEventListener('resize',stick);
// the list refits whenever the player or its caption changes height (a resize, the rail opening, a longer title)
if('ResizeObserver' in window)new ResizeObserver(fitQueue).observe($('#queue'));else addEventListener('resize',fitQueue);
document.fonts?.ready.then(fitQueue);
render();stick();
/* first film: the one named in the address (#film id), else one at random that plays here */
function requestedFilm(){let id='';try{id=decodeURIComponent(location.hash.slice(1));}catch{}return data.find(f=>f.fid===id);}
const asked=requestedFilm();
// A list starts with its first film, or with the one named after the #. It plays at once only when the reader pressed for it on another page
// of the atlas (&play=1, taken out of the address so that a shared link always waits).
let pressed=false;if(params.has('play')){try{pressed=params.get('play')==='1'&&new URL(document.referrer).origin===location.origin;}catch(e){}
 const u=new URL(location.href);u.searchParams.delete('play');try{history.replaceState(history.state,'',u.href);}catch(e){}}
if(list.ids.length)play(asked&&inList(asked.fid)?asked:byFid.get(list.ids[0]),{auto:pressed});
else if(asked)play(asked,{quiet:true,auto:pressed});
else{const p=(visible().filter(playable).length?visible():data).filter(playable);if(p.length)play(p[Math.floor(Math.random()*p.length)]); /* its address is kept, so Back returns to the same film */else $('#now').hidden=true;}
// The film the address names is the film in the player, under its own words: after Back and Forward, a film's link, and a page brought back whole.
function follow(){const f=requestedFilm();if(f&&f.fid!==state.now){$('#now').hidden=false;play(f,{quiet:true});}}
addEventListener('hashchange',follow);addEventListener('pageshow',e=>{if(e.persisted)follow();});
})();
