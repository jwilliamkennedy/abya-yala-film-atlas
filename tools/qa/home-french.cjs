// The Atlas page in French (1 Jan 2027): every word the home asks for has a row, French rows keep French punctuation,
// the fixed vocabulary stands, and figures, links' labels and recorded forms are said in French. Plain node: node tools/qa/home-french.cjs
'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert');
const beta=path.join(__dirname,'..','..','beta'),read=f=>fs.readFileSync(path.join(beta,f),'utf8');
const home=read('assets/home.js'),page=read('index.html');
const cut=(from,to)=>{const a=home.indexOf(from),b=home.indexOf(to,a);assert(a>=0&&b>a,'not found: '+from);return home.slice(a,b)};
// The word lists and the small functions, run with a language that the test sets.
let lang='fr';
const AtlasI18n={get:()=>lang,family:k=>({'Land and Environment':'Land'}[k]||k)},window={};
new Function('window','location','history','addEventListener',read('assets/theme-names.js'))(window,{search:'',pathname:'/',hash:''},{replaceState(){}},()=>{});
const top=cut('const ui={','const make=')+cut('const familyWord=','const themeLink='),more=cut(' Object.assign(ui,{','\n });')+'\n });',labels=cut(' const LABELS=[',' const watchLabel=');
const {ui,lines,t,num,colon,plural,say,inWords,familyWord,inFacts,savedMark}=new Function('AtlasI18n','window',
 top+'\n'+more+'\n'+labels+'\nreturn {ui,lines,t,num,colon,plural,say,inWords,familyWord,inFacts,savedMark}')(AtlasI18n,window);

// 1. Every word asked for has a row with three languages.
const asked=new Set([...home.matchAll(/\bt\('((?:[^'\\]|\\.)*)'\)/g),...page.matchAll(/data-text="([^"]*)"/g)].map(m=>m[1]));
for(const k of asked)assert(ui[k]&&ui[k].length===3&&ui[k].every(Boolean),'no row for "'+k+'"');

// 2. French forms: the apostrophe, and a space that does not break before ? ! ; :
const french=[...Object.values(ui).map(r=>r[2]),...Object.keys(lines).flatMap(k=>{try{return [String(lines[k][3](2,3,4))]}catch{return []}})];
for(const s of french){
 assert(!/'/.test(s),'straight apostrophe: '+s);
 assert(!/[^\u202f\u00a0][?!;]/.test(s.replace(/^[?!;]/,'')),'no narrow space before ? ! ; in: '+s);
 assert(!/[“”"]/.test(s),'English quotation marks: '+s);
}

// 3. The fixed vocabulary.
const fixed={Watch:'Regarder',Films:'Films',Genre:'Genre',Playlist:'Liste de lecture',Topics:'Thèmes','Add to Playlist':'Ajouter à la liste de lecture','In Playlist':'Dans la liste de lecture','Topics and Genres':'Thèmes et genres',About:'À propos',Save:'Enregistrer',Saved:'Enregistrés',Share:'Partager',Clear:'Effacer',Remove:'Retirer',Close:'Fermer',Search:'Rechercher',
 Filters:'Filtres','Clear filters':'Effacer les filtres','No matches':'Aucun résultat',Reset:'Réinitialiser','Suggest a correction':'Suggérer une correction','Map sources':'Sources de la carte','Data Ethics':'Éthique des données',
 Playing:'Lecture',Paused:'En pause',of:'sur',Play:'Lire',Lands:'Terres',Filmmakers:'Cinéastes','Filmmaker affiliation':'Affiliation du ou de la cinéaste','Collaborator (Non-Indigenous)':'Collaboration (non autochtone)',
 'works with':'avec','Also credited':'Également au générique',Programme:'Programme',Notes:'Notes','More filters':'Plus de filtres',Sovereignty:'Souveraineté',Knowledge:'Savoirs',Relationality:'Relationnalité',Expressiveness:'Expressivité'};
for(const [k,v] of Object.entries(fixed))assert.strictEqual(t(k),v,k);
assert.strictEqual(familyWord('Land and Environment'),'Territoire');assert.strictEqual(t('Land'),'Terre');assert.strictEqual(savedMark(),'✓ Enregistré');
const themes={'Land Defense':'Défense du territoire','Environmental Change':'Changements environnementaux','Displacement and Migration':'Déplacements et migrations','MMIWG2S':'FFADA2E+','Linguistic Preservation':'Préservation des langues',
 'Residential and Boarding Schools':'Pensionnats autochtones','LGBTQIA2S':'2ELGBTQIA+','Music and Performance':'Musique et performance','Non-Conformity / Punk Film':'Non-conformisme / cinéma punk','Music Video':'Vidéoclip',
 'Short':'Court métrage','Feature':'Long métrage','Documentary':'Documentaire','Documentary short':'Court métrage documentaire'};
for(const [k,v] of Object.entries(themes))assert.strictEqual(window.atlasThemeWord(k,'fr'),v,k);
const families=JSON.parse(read('atlas-data.js').match(/ATLAS_THEMES_1103=\{"families":(\{.*?\]\})/)[1]);
for(const name of Object.values(families).flat())assert(window.atlasThemeWord(name,'fr')!==name||name==='Genre','a theme with no French: '+name);

// 4. Figures, the colon, a film's line, a link's label.
assert.strictEqual(num(5065),'5\u202f065');assert.strictEqual(plural(1204,'film'),'1\u202f204 films');assert.strictEqual(colon(),'\u00a0: ');
assert.strictEqual(inFacts('2021 · 34.18 min · Documentary short'),'2021 · 34,18 min · Court métrage documentaire');
assert.strictEqual(say('alsoBy','Alanis Obomsawin'),'Autres films d’');assert.strictEqual(say('alsoBy','Mariano Estrada'),'Autres films de ');
for(const [en,fr] of [['Watch on YouTube','Voir sur YouTube'],['Watch at the NFB','Voir à l’ONF'],['Watch on Mirada Nativa (sign-in required)','Voir sur Mirada Nativa (connexion requise)'],['Watch · Tubi','Voir · Tubi'],
 ['Rent or buy on Vimeo','Louer ou acheter sur Vimeo'],['Watch on the Criterion Channel','Voir sur Criterion Channel'],['Watch part 2 on YouTube','Voir la partie 2 sur YouTube'],['Watch (Wapikoni Mobile)','Voir (Wapikoni Mobile)']])
 assert.strictEqual(inWords(en),fr);

// 5. English is as it was, and Spanish and Portuguese keep their forms.
lang='en';
assert.strictEqual(num(5065),'5,065');assert.strictEqual(plural(1204,'film'),'1204 films');assert.strictEqual(colon(),': ');assert.strictEqual(t('Watch'),'Watch');assert.strictEqual(savedMark(),'✓ Saved');
assert.strictEqual(inWords('Watch at the NFB'),'Watch at the NFB');assert.strictEqual(familyWord('Land and Environment'),'Land');assert.strictEqual(say('alsoBy','x'),'Also by ');assert.strictEqual(inFacts('2021 · 34.18 min · Documentary short'),'2021 · 34.18 min · Documentary short');
lang='es';assert.strictEqual(num(5065),'5,065');assert.strictEqual(inWords('Watch on YouTube'),'Ver en YouTube');assert.strictEqual(familyWord('Land and Environment'),'Tierra');assert.strictEqual(savedMark(),'✓ Guardados');
lang='pt';assert.strictEqual(inWords('Watch on YouTube'),'Ver no YouTube');assert.strictEqual(inWords('Watch at Vimeo'),'Ver em Vimeo');assert.strictEqual(t('Watch'),'Assistir');
console.log('Home in French: '+asked.size+' words asked for, '+french.length+' French rows, vocabulary, figures and labels passed');
