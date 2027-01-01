/* The MLA form of a film (27 Dec 2026), the same as reference() in assets/home.js, for pages that do not carry the whole atlas:
     Title. Directed by Name and Name, 2009. YouTube, www.youtube.com/watch?v=…
   credits() works out the words from a film's credits when the data is built (tools/pages/index-data.cjs); list() writes them in the page.
   The words are English whatever the page's language, since MLA style is. */
(root=>{'use strict';
const curly=v=>v.replace(/(^|[\s([“‘–—])"/g,'$1“').replace(/"/g,'”').replace(/(^|[\s([“–—])'(?=\S)/g,'$1‘').replace(/'/g,'’');
const place={'youtube.com':'YouTube','youtu.be':'YouTube','vimeo.com':'Vimeo','nfb.ca':'National Film Board of Canada','onf.ca':'National Film Board of Canada','isuma.tv':'IsumaTV','archive.org':'Internet Archive','netflix.com':'Netflix','primevideo.com':'Prime Video','tubitv.com':'Tubi','cbc.ca':'CBC','pbs.org':'PBS','kanopy.com':'Kanopy',
 'terranostrafilms.com':'Terra Nostra Films','production.nfbonf.ca':'National Film Board of Canada','alexandralazarowich.squarespace.com':'Alexandra Lazarowich','daupara.com':'Daupará','jornal.usp.br':'Jornal da USP','americanindian.si.edu':'Smithsonian NMAI','lanzaverde.cl':'Lanza Verde'};
/* What a credit says its person did. The role itself decides: "Producer — … direction: Colectivo TAWNA" is a producer. Only where
   the role is "Other role" or "Crew" do the first words after it, and a festival's or a funder's remark is not a role. */
function role(credit){
 const [base,...more]=String(credit||'').split(' — '),said=/^(other role|crew)$/i.test(base)?more.join(' ').split(/[;(]/)[0]:base;
 return /assistant director/i.test(said)?'':/direct|filmmaker/i.test(said)?'Directed by ':/produc/i.test(said)?'Produced by ':/writ/i.test(said)?'Written by ':'';
}
/* The people of a film: "Directed by X and Y". team: [{name, credit}]. With every: everyone on record, each by their own role
   ("Directed by X, Y and Z; produced by W"), for the Saved page. A name with no role on record stands alone. */
const parts=v=>v.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().match(/[\p{L}\p{N}]+/gu)||[];
// "Lenny Chachai" is Lenny Francis Chachai: one of the two names holds every word of the other.
const same=(a,b)=>{const x=parts(a),y=parts(b);return x.every(w=>y.includes(w))||y.every(w=>x.includes(w))};
function credits(team,every){
 const named=[];
 const say=verb=>{
  const group=team.filter(m=>role(m.credit)===verb),names=group.map(m=>m.name).filter(n=>verb||!named.includes(n));
  const guests=verb?group.map(m=>m.credit.match(/ — with (.+?)(?:;.*| \((?:programme|program) .*)?$/)?.[1]).filter(Boolean).flatMap(v=>v.split(/, and |, | and | & /)).map(v=>v.trim()).filter(v=>v&&!/spelling\)$/.test(v)):[];
  for(const g of guests)if(!names.some(n=>same(n,g)))names.push(team.find(m=>same(m.name,g))?.name||g);
  named.push(...names);if(!names.length)return '';
  // A co-director whose partner is not recorded is not made the film's only director.
  const lead=names.length===1&&verb==='Directed by '&&/co-direct/i.test(group[0].credit)?'Co-directed by ':verb;
  return lead+(names.length<3?names.join(' and '):every?names.slice(0,-1).join(', ')+' and '+names.at(-1):names[0]+' et al.');
 };
 const lines=['Directed by ','Produced by ','Written by ',''].map(say).filter(Boolean);
 return every?lines.map((v,i)=>i?v.replace(/^(Produced|Written) by /,c=>c.toLowerCase()):v).join('; '):lines[0]||'';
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
