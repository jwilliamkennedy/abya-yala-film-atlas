/* ==== collections-store.js ==== */
try{(function(){
'use strict';
window.AtlasCollections=(()=>{
 const key='atlas-collections-v1',listeners=new Set();let failed=false;
 const text=(v,n=300)=>String(v??'').slice(0,n),uid=()=>crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2),url=v=>{try{const u=new URL(v);return u.protocol==='https:'?u.href:'';}catch{return '';}};
 function item(x){if(!x||!x.title)return null;if(x.type==='concept')return {id:typeof x.id==='string'&&x.id.startsWith('concept:')?text(x.id,180):'concept:'+uid(),type:'concept',title:text(x.title),note:text(x.note,10000),sourceURL:url(x.sourceURL),image:'',href:null};if(!['film','maker'].includes(x.type)||!x.record)return null;const r=text(x.record,120),f=x.type==='film'?text(x.film,160):null;if(x.type==='film'&&!f)return null;return {id:x.type+':'+r+(f?':'+f:''),type:x.type,record:r,film:f,title:text(x.title),maker:text(x.maker),year:text(x.year,12),image:typeof x.image==='string'&&/^assets\/film-images\/[a-zA-Z0-9._-]+$/.test(x.image)?x.image:'',href:'./#view='+(f?'films':'filmmakers')+'&maker='+encodeURIComponent(r)+(f?'&film='+encodeURIComponent(f):'')};}
 const palette=['star-blue','star-yellow','star-red','star-bluewhite','star-orange','star-white','indigo','achiote','jade','cochineal','maize','cotton','blue','orange','teal','purple','rose','olive','cyan','red'];
 function thread(raw={},ids=new Set(),i=0){const notes={};for(const[id,note]of Object.entries(raw.notes||{}))if(ids.has(id))notes[id]=text(note,10000);return {id:text(raw.id,100)||uid(),name:text(raw.name,100).trim()||'Untitled thread',description:text(raw.description,1200),color:palette.includes(raw.color)?raw.color:palette[i%5],visible:raw.visible!==false,items:[...new Set((raw.items||[]).filter(id=>ids.has(id)))],notes};}
 // A saved connection names its themes after a dot (“Shared themes · Water”): an earlier name reads as the present one (theme-names.js).
 const themed=l=>l.includes(' · ')&&window.atlasThemeNow?l.split(' · ').map((x,i)=>i?window.atlasThemeNow(x):x).join(' · ').slice(0,180):l;
 const clamp=n=>Math.max(.04,Math.min(.96,Number(n)));
 function collection(raw={}){const items=[...new Map((Array.isArray(raw.items)?raw.items:[]).slice(0,1000).map(item).filter(Boolean).map(x=>[x.id,x])).values()],ids=new Set(items.map(x=>x.id)),positions={},links=[];for(const[id,p]of Object.entries(raw.positions||{}))if(ids.has(id)&&Number.isFinite(p?.x)&&Number.isFinite(p?.y))positions[id]={x:clamp(p.x),y:clamp(p.y)};for(const l of(Array.isArray(raw.links)?raw.links:[]).slice(0,2000))if(ids.has(l.source)&&ids.has(l.target)&&l.source!==l.target&&l.label)links.push({id:text(l.id,100)||uid(),source:l.source,target:l.target,label:themed(text(l.label,180)),note:text(l.note,10000),kind:l.kind==='sourced-note'&&!url(l.sourceURL)?'interpretation':['interpretation','question','sourced-note'].includes(l.kind)?l.kind:'interpretation',sourceURL:url(l.sourceURL),authorship:'User annotation'});const threads=Array.isArray(raw.threads)&&raw.threads.length?raw.threads.slice(0,40).map((t,i)=>thread(t,ids,i)):[thread({id:'thread-first',name:'First thread',items:items.map(x=>x.id)},ids)],offsets={},pins={};for(const[id,p]of Object.entries(raw.offsets||{}))if(ids.has(id)&&Number.isFinite(p?.dx)&&Number.isFinite(p?.dy))offsets[id]={dx:Math.max(-600,Math.min(600,p.dx)),dy:Math.max(-600,Math.min(600,p.dy))};for(const[id,land]of Object.entries(raw.pins||{}))if(ids.has(id)&&typeof land==='string')pins[id]=text(land,120);const date=new Date().toISOString();return {id:text(raw.id,100)||uid(),name:text(raw.name,120)||'Untitled connections',note:text(raw.note,10000),question:text(raw.question,300),author:text(raw.author,180),createdAt:text(raw.createdAt,40)||date,updatedAt:text(raw.updatedAt,40)||date,items,positions,offsets,pins,threads,activeThread:threads.some(t=>t.id===raw.activeThread)?raw.activeThread:threads[0].id,links,selectedItem:ids.has(raw.selectedItem)?raw.selectedItem:null,shareFingerprint:text(raw.shareFingerprint,100)};}
 const freshDraft=()=>collection({name:'Untitled connections'});const initial=()=>{const draft=freshDraft();return {active:draft.id,collections:[draft]};};let state=initial();let savedSnapshots=new Map();
 // The active workspace is in memory. Only Save or explicit Delete writes the library.
 // On the Atlas's home the films in Connect are also kept as a draft of their own (see keepDraft), never in the library.
 const clone=v=>JSON.parse(JSON.stringify(v));
 function stored(raw){return new Map((Array.isArray(raw?.collections)?raw.collections:[]).filter(c=>c&&typeof c.id==='string').map(c=>[c.id,clone(c)]));}
 function readLibrary(){try{const v=localStorage.getItem(key);return v===null?new Map():stored(JSON.parse(v));}catch{return null;}}
 function revive(raw){const c=collection(raw);if(raw.editedAt)c.editedAt=raw.editedAt;const links=new Map((raw.links||[]).map(l=>[l.id,l.kind]));for(const l of c.links)if(links.get(l.id)==='atlas-record')l.kind='atlas-record';return c;}
 // A saved programme that cannot be read is passed over; it never stops the page.
 const revived=raw=>{try{return revive(raw)}catch{return null}};
 function loadLibrary(){const saved=readLibrary();if(!saved)return; savedSnapshots=saved;for(const raw of saved.values()){const c=revived(raw);if(c)state.collections.push(c)}}
 loadLibrary();
 const current=()=>state.collections.find(c=>c.id===state.active)||state.collections[0];
 const notify=()=>listeners.forEach(f=>f());
 // 21 Dec 2026: the films in Connect stay there across page loads, in this browser, until the visitor clears them. The draft
 // has its own key and keeps each collection's id, so Save still writes one entry in the library, not a second. An opened
 // share joins the draft only once the visitor changes it, and never displaces the visitor's own films. Where the browser
 // refuses storage, Connect works in memory as before.
 const draftKey='atlas-connect-draft-v1',drafting=document.documentElement.dataset.atlasEntry==='globe',content=v=>JSON.stringify([v.name,v.author,v.note,v.items,v.positions,v.offsets,v.pins,v.threads,v.links,v.question||'']);
 let drafts=new Set(),refused=false;const untouched=new Map(),mark=c=>content(c).replace(/"kind":"[^"]*"/g,'');
 function readDraft(){try{const v=JSON.parse(localStorage.getItem(draftKey));return v&&Array.isArray(v.collections)?v:null;}catch{return null;}}
 function keepDraft(){
  if(!drafting)return;const now=current(),shared=untouched.has(now.id)&&untouched.get(now.id)===mark(now);
  if(!shared)untouched.delete(now.id);
  const before=readDraft(),known=new Set(state.collections.map(c=>c.id)),mine=state.collections.filter(c=>c.items.length&&(drafts.has(c.id)||c===now&&!shared));
  // A draft another tab started and this one has not read yet is carried over.
  const list=[...(before?.collections||[]).filter(c=>c&&!known.has(c.id)&&!drafts.has(c.id)),...mine].slice(-60);
  if(!before&&!list.length)return;
  const active=list.some(c=>c.id===now.id)?now.id:shared?before?.active||'':now.items.length?'':'none';   // none: Connect was cleared, and stays clear on the next visit
  try{localStorage.setItem(draftKey,JSON.stringify({version:1,active,collections:list}));drafts=new Set(mine.map(c=>c.id));refused=false;}catch{refused=true;}
 }
 // Reads the draft back: on arrival, when a kept page is shown again, and when another tab changes it.
 // Another tab's change is read without leaving the programme this tab is on (27 Dec 2026: several drafts can stand at once).
 function syncDraft(stay=false){
  const draft=drafting&&!refused&&readDraft();if(!draft)return false;
  const own=current(),follow=!own.items.length||drafts.has(own.id),list=draft.collections.filter(c=>c&&typeof c.id==='string').map(revived).filter(c=>c?.items.length),ids=new Set(list.map(c=>c.id));
  for(const [i,c] of state.collections.entries())if(drafts.has(c.id)&&!ids.has(c.id))state.collections[i]=collection({id:c.id,name:c.name});
  for(const c of list){const i=state.collections.findIndex(x=>x.id===c.id);if(i<0)state.collections.push(c);else state.collections[i]=c;}
  drafts=ids;
  const next=list.find(c=>c.id===draft.active)||list[list.length-1];
  if(stay&&own.items.length)return true;
  if(draft.active==='none'&&!own.items.length)return true;
  if(follow&&next){state.active=next.id;state.collections=state.collections.filter(c=>c.id!==own.id||c.id===next.id||c.items.length||savedSnapshots.has(c.id));}
  return true;
 }
 const draftFound=syncDraft();
 function save(){current().updatedAt=new Date().toISOString();keepDraft();notify();return true;}
 function persist(){const c=current(),latest=readLibrary();if(!latest){failed=true;return false;}if(!latest.has(c.id)&&latest.size>=50){failed=true;return false;}const snapshot=clone(c);latest.set(c.id,snapshot);try{localStorage.setItem(key,JSON.stringify({version:2,active:c.id,collections:[...latest.values()]}));savedSnapshots=latest;failed=false;}catch{failed=true;return false;}notify();return true;}
 function saved(id){return savedSnapshots.has(id);}
 function dirty(){const c=current(),old=savedSnapshots.get(c.id);if(!old)return true;return content(c)!==content(old);}
 function removePersisted(id){const latest=readLibrary();if(!latest){failed=true;return false;}if(!latest.has(id))return true;latest.delete(id);try{localStorage.setItem(key,JSON.stringify({version:2,active:[...latest.keys()][0]||'',collections:[...latest.values()]}));savedSnapshots=latest;failed=false;return true;}catch{failed=true;return false;}}
 function add(raw,options={}){const x=item(raw);if(!x)return false;const c=current();if(!c.items.some(i=>i.id===x.id)&&c.items.length<1000)c.items.push(x);c.selectedItem=x.id;const target=c.threads.find(t=>t.id===(options.threadId||c.activeThread))||c.threads[0];if(!target.items.includes(x.id))target.items.push(x.id);return save();}
 function remove(id){const c=current();c.items=c.items.filter(x=>x.id!==id);c.links=c.links.filter(x=>x.source!==id&&x.target!==id);delete c.positions[id];delete c.offsets[id];delete c.pins[id];for(const t of c.threads){t.items=t.items.filter(x=>x!==id);delete t.notes[id];}if(c.selectedItem===id)c.selectedItem=null;return save();}
 function create(name){if(state.collections.length>=100)return false;const c=collection({name:text(name,120).trim()||'Untitled connections'});state.collections.push(c);state.active=c.id;return save();}
 function move(id,delta){const a=current().items,i=a.findIndex(x=>x.id===id),j=i+delta;if(i<0||j<0||j>=a.length)return;[a[i],a[j]]=[a[j],a[i]];return save();}
 function importFile(raw){const list=raw?.collections;if(!Array.isArray(list)||!list.length||list.length>50||list.some(c=>!c||typeof c!=='object'))throw Error('Choose an exported connections file.');if(state.collections.length+list.length>100)throw Error('This browser already has too many connections.');const added=list.map(c=>({...collection(c),id:uid()}));state.collections.push(...added);state.active=added[Math.max(0,list.findIndex(c=>c.id===raw.active))].id;return save();}
 function position(id,p){const c=current();if(!c.items.some(x=>x.id===id)||!Number.isFinite(p.x)||!Number.isFinite(p.y))return false;c.positions[id]={x:clamp(p.x),y:clamp(p.y)};return save();}
 function link(raw){const c=current();if(raw.source===raw.target||!raw.label?.trim()||![raw.source,raw.target].every(id=>c.items.some(x=>x.id===id)))return false;const sourceURL=url(raw.sourceURL);if(raw.kind==='sourced-note'&&!sourceURL)return false;const l={id:raw.id&&c.links.some(l=>l.id===raw.id)?raw.id:uid(),source:raw.source,target:raw.target,label:text(raw.label.trim(),180),note:text(raw.note,10000),kind:['interpretation','question','sourced-note'].includes(raw.kind)?raw.kind:'interpretation',sourceURL,authorship:'User annotation'};const at=c.links.findIndex(x=>x.id===l.id);if(at<0)c.links.push(l);else c.links[at]=l;return save();}
 function activeThread(){return current().threads.find(t=>t.id===current().activeThread)||current().threads[0];}
 function createThread(name,description='',color){const c=current();if(c.threads.length>=40)return null;const used=new Set(c.threads.map(t=>t.color));const chosen=palette.includes(color)?color:palette.slice(0,6).find(k=>!used.has(k));const t=thread({name,description,color:chosen},new Set(c.items.map(x=>x.id)),c.threads.length);c.threads.push(t);c.activeThread=t.id;save();return t.id;}
 function addToThread(id,threadId){const c=current(),t=c.threads.find(t=>t.id===threadId);if(!t||!c.items.some(x=>x.id===id))return false;if(!t.items.includes(id))t.items.push(id);return save();}
 function removeFromThread(id,threadId){const t=current().threads.find(t=>t.id===threadId);if(!t)return false;t.items=t.items.filter(x=>x!==id);delete t.notes[id];return save();}
 function reorderThread(threadId,from,to){const t=current().threads.find(t=>t.id===threadId);if(!t||!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<0||from>=t.items.length||to>=t.items.length)return false;const[id]=t.items.splice(from,1);t.items.splice(to,0,id);return save();}
 function threadNote(threadId,id,note){const t=current().threads.find(t=>t.id===threadId);if(!t?.items.includes(id))return false;t.notes[id]=text(note,10000);return save();}
 function offset(id,p){if(!current().items.some(x=>x.id===id)||!Number.isFinite(p.dx)||!Number.isFinite(p.dy))return false;current().offsets[id]={dx:Math.max(-600,Math.min(600,p.dx)),dy:Math.max(-600,Math.min(600,p.dy))};return save();}
 function importWeave(raw,fingerprint=''){if(!raw||!Array.isArray(raw.items)||raw.items.length>1000)throw Error('Invalid connections.');const existing=state.collections.find(c=>fingerprint&&c.shareFingerprint===fingerprint&&!saved(c.id));if(existing){state.active=existing.id;save();return existing.id;}if(state.collections.length>=100)throw Error('Close and reopen this tab or remove a draft before importing another.');const c=collection(raw),same=state.collections.find(x=>x.id===c.id);if(same){const content=v=>{const x=JSON.parse(JSON.stringify(v));delete x.updatedAt;delete x.shareFingerprint;return JSON.stringify(x);};if(!saved(same.id)&&content(same)===content(c)){same.shareFingerprint=text(fingerprint,100);state.active=same.id;save();return same.id;}const unused=!saved(same.id)&&same.id==='first'&&(same.name==='My first weave'||same.name==='My first encounters')&&!same.items.length&&!same.note&&!same.author&&same.threads.length===1&&same.threads[0].name==='First thread';if(unused)state.collections=state.collections.filter(x=>x.id!==same.id);else{c.id=uid();c.name+=' (shared snapshot)';}}c.shareFingerprint=text(fingerprint,100);state.collections.push(c);state.active=c.id;untouched.set(c.id,mark(c));save();return c.id;}
 window.addEventListener('storage',e=>{if(e.key===draftKey){if(syncDraft(true))notify();return;}if(e.key!==key)return;const latest=readLibrary();if(!latest)return;savedSnapshots=latest;for(const raw of latest.values())if(!state.collections.some(c=>c.id===raw.id)){const c=revived(raw);if(c)state.collections.push(c)}notify();});
 // Beta 86: clear the current weave (undoable from Connect) or discard it.
 function clear(){const c=current(),fresh=collection({id:c.id,question:c.question,shareFingerprint:c.shareFingerprint,author:c.author,createdAt:c.createdAt});const i=state.collections.findIndex(x=>x.id===c.id);state.collections[i]=fresh;return save();}
 // 29 Dec 2026: empties Connect. A programme that was saved goes back among the saved ones, as it was saved.
 function close(){const c=current(),kept=savedSnapshots.get(c.id);if(!kept)return clear();state.collections[state.collections.findIndex(x=>x.id===c.id)]=revive(kept);drafts.delete(c.id);return fresh();}
 function discard(){const c=current();if(saved(c.id)&&!removePersisted(c.id))return false;state.collections=state.collections.filter(x=>x.id!==c.id);if(!state.collections.length)state.collections.push(freshDraft());state.active=state.collections[state.collections.length-1].id;return save();}
 // 27 Dec 2026: programmes given to someone else. A shared one is read beside the store and joins it only when the reader
 // takes it (adopt); an assignment joins at once. Neither replaces a programme already here. The same link finds the same copy.
 const unnamed=/^(untitled (connections|programme)|my first (weave|encounters))$/i;
 const title=c=>{const v=String(c?.name||'').replace(/( \(shared snapshot\))+$/,'').trim();return unnamed.test(v)?'':v;};
 function adopt(raw,fingerprint,emptied=false){
  const held=state.collections.find(c=>c.shareFingerprint===fingerprint&&(emptied||c.items.length));
  if(held){state.active=held.id;save();return {id:held.id,made:false};}
  if(state.collections.length>=100)return null;
  const c=collection({...raw,id:uid(),name:title(raw),createdAt:'',updatedAt:'',shareFingerprint:fingerprint});
  state.collections.push(c);state.active=c.id;save();return {id:c.id,made:true};
 }
 // Takes an opened share back out, untouched, and returns to the visitor's own programme.
 function release(id){
  const c=state.collections.find(x=>x.id===id);if(!c||!untouched.has(id)||untouched.get(id)!==mark(c))return;
  untouched.delete(id);state.collections=state.collections.filter(x=>x!==c);
  const last=readDraft()?.active,mine=state.collections.filter(x=>drafts.has(x.id)&&x.items.length);
  const next=mine.find(x=>x.id===last)||mine[mine.length-1]||state.collections.find(x=>!x.items.length&&!saved(x.id))||freshDraft();
  if(!state.collections.includes(next))state.collections.push(next);
  state.active=next.id;notify();
 }
 function fresh(){const c=state.collections.find(x=>!x.items.length&&!x.question&&!saved(x.id));if(c){state.active=c.id;return save();}return create('');}
 function drop(id){if(id===state.active)return discard();if(saved(id)&&!removePersisted(id))return false;state.collections=state.collections.filter(x=>x.id!==id);return save();}
 const programmes=()=>state.collections.filter(c=>c.items.some(x=>x.type==='film')&&!c.shareFingerprint.startsWith('pub:'));
 return {title,adopt,release,fresh,drop,programmes,draftKey,draftFound,syncDraft,inDraft:id=>drafts.has(id),get state(){return state},get failed(){return failed},current,clear,close,discard,persist,saved,dirty,add,remove,create,move,importFile,importWeave,item,save,position,link,activeThread,createThread,addToThread,removeFromThread,reorderThread,threadNote,offset,updateConcept:(id,values)=>{const c=current(),i=c.items.findIndex(x=>x.id===id&&x.type==='concept');if(i<0)return false;c.items[i]=item({...c.items[i],...values,id,type:'concept'});return save();},removeLink:id=>{current().links=current().links.filter(l=>l.id!==id);return save();},addConcept:(title,note='',sourceURL='')=>add({type:'concept',title,note,sourceURL}),subscribe:f=>listeners.add(f),activate:id=>{if(state.collections.some(c=>c.id===id)){state.active=id;save();}},rename:name=>{current().name=text(name,120).trim()||'Untitled connections';return save();},note:value=>{current().note=text(value,10000);return save();}};
})();

}).call(window);}catch(e){setTimeout(function(){throw e;});}
