/* The MLA form of a film (27 Dec 2026), the same as reference() in assets/home.js, for pages that do not carry the whole atlas:
     Title. Directed by Name and Name, 2009. YouTube, www.youtube.com/watch?v=…
   credits() works out the words from a film's credits when the data is built (tools/pages/index-data.cjs); list() writes them in the page.
   The words are English whatever the page's language, since MLA style is. */
(root=>{'use strict';
const curly=v=>v.replace(/(^|[\s([“‘–—])"/g,'$1“').replace(/"/g,'”').replace(/(^|[\s([“–—])'(?=\S)/g,'$1‘').replace(/'/g,'’');
const place={'youtube.com':'YouTube','youtu.be':'YouTube','vimeo.com':'Vimeo','nfb.ca':'National Film Board of Canada','onf.ca':'National Film Board of Canada','isuma.tv':'IsumaTV','archive.org':'Internet Archive','netflix.com':'Netflix','primevideo.com':'Prime Video','tubitv.com':'Tubi','cbc.ca':'CBC','pbs.org':'PBS','kanopy.com':'Kanopy',
 'terranostrafilms.com':'Terra Nostra Films','production.nfbonf.ca':'National Film Board of Canada','alexandralazarowich.squarespace.com':'Alexandra Lazarowich','daupara.com':'Daupará','jornal.usp.br':'Jornal da USP','americanindian.si.edu':'Smithsonian NMAI','lanzaverde.cl':'Lanza Verde'};
/* The people of a film: "Directed by X and Y". team: [{name, credit}] */
function credits(team){
 const did=re=>team.filter(m=>re.test(m.credit)),direct=did(/direct|filmmaker/i),group=direct.length?direct:did(/produc/i).length?did(/produc/i):did(/writ/i);
 const names=group.map(m=>m.name),guests=group.map(m=>m.credit.match(/ — with (.+)$/)?.[1]).filter(Boolean).flatMap(v=>v.split(/, | and | & /)).map(v=>v.trim()).filter(Boolean);
 for(const g of guests)if(!names.includes(g))names.push(g);
 // A co-director whose partner is not recorded is not made the film's only director.
 const verb=direct.length?(names.length===1&&/co-direct/i.test(group[0].credit)?'Co-directed by ':'Directed by '):group.length&&/produc/i.test(group[0].credit)?'Produced by ':group.length?'Written by ':'';
 return group.length?verb+(names.length>2?names[0]+' et al.':names.join(' and ')):team.map(m=>m.name).join(' and ');
}
/* One film as [plain text, HTML]. film: {title, year, people, watch} */
function reference({title,year,people,watch}){
 const end=v=>/[.?!]$/.test(v)?v:v+'.',line=[{i:title},/[?!.…]$/.test(title)?' ':'. ',year?people+', '+year+'.':end(people)];
 let at=null;try{at=watch?new URL(watch):null}catch{}
 if(at){const host=at.hostname.replace(/^www\./,'');line.push(' ',{i:place[host]||host},', ',at.href.replace(/^https?:\/\//,'')+'.')}
 const say=p=>curly(p.i||p),html=v=>v.replace(/&/g,'&amp;').replace(/</g,'&lt;');
 return [line.map(say).join(''),line.map(p=>p.i?'<i>'+html(say(p))+'</i>':html(say(p))).join('')];
}
const bare=v=>String(v||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/['’ʻ]/g,'').replace(/^[^\p{L}\p{N}]+/u,'').replace(/^(?:(?:the|a|an|el|la|los|las|un|una|o|os|as|le|les) |l['’])/,'');
/* Films in alphabetical order as {text, html}: double-spaced, with hanging indents. */
function list(films){
 const refs=films.slice().sort((a,b)=>bare(a.title).localeCompare(bare(b.title))).map(reference);
 return {text:refs.map(r=>r[0]).join('\n'),html:refs.map(r=>'<p style="margin:0 0 0 .5in;text-indent:-.5in;line-height:2;font-family:\'Times New Roman\',serif;font-size:12pt">'+r[1]+'</p>').join('')};
}
const api={credits,reference,list};
if(typeof module==='object'&&module.exports)module.exports=api;else root.AtlasMLA=api;
})(typeof window==='object'?window:globalThis);
