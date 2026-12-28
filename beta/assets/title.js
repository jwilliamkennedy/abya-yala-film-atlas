/* A title in two languages (27 Dec 2026): "Original / Translation" and "Original (Translation)" are shown as two lines, the first
   at full size and the second smaller beneath it. One rule for every page:
     AtlasTitle.split(title) -> null, or {first, open, second, close} where first + open + second + close is the title, letter for letter.
   In a page: <script src="assets/title.js">, then window.AtlasTitle. In Node: require('./beta/assets/title.js').
   It answers only where the title itself settles the matter, and otherwise null, so the title is shown whole, as recorded:
     - the two parts are in different scripts, or
     - the words of one part are plainly English, Spanish, Portuguese or French and the other part has no word of that language.
   A bracket must read as one of those languages to count, since it can also hold a name, a season, a version or a maker's note.
   Lists of words are short on purpose. A pair they do not recognise is left as one line; nothing is ever altered or left out. */
(root=>{'use strict';
const W={
 en:`the of and in on with an my our your his her their its we us i i'm is are be was who what when where why how not no yes never too much
  this that these those from to for by at into through after before between under over again more up down out off about
  me you he she they them it one two three little big old new white black red great last first all some
  don't don’t let's it's you'll they've can't won't half
  water river lake sea ocean ice island islands coast mountain mountains hill cave rock rocks stone stones land lands earth world sky moon sun star stars
  starry wind rain snow thunder fire forest wood woods jungle field garden village town city road trail way path home house place
  mother father daughter son brother brothers sister sisters grandmother grandfather grandson woman women man men girl girls boy boys child children
  kid kids people family wife husband ancestor ancestors warrior warriors healer descendants makers society spirit spirits soul ghost monster shaman's
  bear wolf fox otter bison deer dog bird birds redbird raven snake serpent whale fish horse bee parrot snail chicken lamprey caribou polar
  corn maize maple tree trees flower flowers seed root roots hair knife canoe boat bicycle taxi car letter story stories tale tales song songs dance dancing dream dreams voice voices
  language memory shape image name names day night nights morning dawn light shadows season dry spring summer winter fall years ago year time times
  good goodnight sad bad happiness happy song life live living love death dead birth war peace truth justice treaty
  return returns coming going looking walks walking running talking reading speak speaks say listen see scream shout joy rebel faith
  something nothing alike different together alone lost away wrong same strong powerful natural mortgaged haunted cut cutting loosen paddle rumble
  sweetgrass tail feet hand hands heart face eyes body mind head skin bones mittens dreaming
  traditional indigenous rural native ancient dadaist radio intelligent artificial intelligence century guard freeze runners prey
  approaching bleed entwined eternity echo echoes remedy trade question guilt premonition motherland cinema hunting frozen unicycle dark native lands
  goodbye comrades premonition whispers gift searchers profile carousel friendship future savage throat singing influence inuk urban ticket timber counting coup curse cursed warmth shades`,
 es:`el la los las del al un una unos unas y en con por para sin sobre entre desde hasta que de se su sus mi mis tu tus nos nuestro nuestra nuestros nuestras
  lo no es son soy somos está están fue fueron ser aquí allá así donde cuando como más muy también primer
  agua río ríos mar tierra tierras selva bosque monte cerro montaña maíz viento cielo sol luna lluvia fuego piedra piedras rayo laguna lago
  mujer mujeres hombre hombres niño niña niños niñas madre madres padre abuelo abuela abuelas abuelos hijo hija hijos hermano hermana gente pueblo pueblos comunidad
  casa camino caminos cuento cuentos historia historias memoria memorias sueño sueños voz voces lengua palabra palabras canto cantos danza baile fiesta
  vida muerte espíritu espiritu espíritus alma corazón cuerpo ojo ojos manos mano sangre raíz raíces ombligo hueso huesos
  hablar volver sanar morí soñemos caminó vamos ver mirar tejiendo miren defendamos valoremos regreso retorno curación consulta promesa
  autoridad autonomía cosmovisión educación escuela maestro maestra guardia culpa espacio diálogo pequeño grande blanca blanco negra negro antigua antiguo antiguas profunda mirada
  mariposa flor jaguar caracol costumbres petición lazos enseñanzas cuidado premonición última último danza florida herborista recolector medicina nacer
  luchamos lucha resistencia territorio bilingüe pariente chimán tequio ahuehuete energía basura fuerte machucado sonido otra otro piel huérfanos aniversario mensajero dioses
  ancestrales ritual pescadores cumbres guiadora mirada invisible muerto cicatrices luchan virus`,
 pt:`o os do da dos das um uma uns umas ao aos à às em no na nos nas com por para sem que de e é são foi meu minha meus minhas seu sua seus suas nosso nossa nossos nossas
  não mais entre sobre terra terras povo povos água rio floresta mulher mulheres homem homens criança crianças mãe pai avó avô filho filha
  sonho poder árvore história histórias memória espíritos espírito alma batismo aldeia mudança guerra civilizados festa jibóia encantada primeiro contato
  remédios benzimentos trabalho branco seguem chegando fértil massacrou olhares falas orgulho nós eles curador aprendiz desterro ser imperfeita gente luta tem`,
 fr:`le la les l' d' du des un une et en dans sur sous avec pour sans que qui de au aux ne pas je tu il elle nous vous ils elles c'est
  mon ma mes ton ta tes son sa ses notre nos leur votre était étions étais suis sommes sont où quand vers contre entre par
  eau rivière mer terre terres forêt lune soleil vent neige feu chemin maison coeur cœur esprit fils fille filles enfant enfants homme femme mère père grand-mère petit-fils
  langue voyage rêve route portages canot lièvre louve petite petit pomme histoire histoires choix perles arrivée amour impossible lumière guérison rite offrande oubliée
  mains sales débutants confiance vent double trésor glace libération peinture été rouge jeune fleur authentique éthéré allumer réveillez-vous allez-vous-en entendre coureurs nuit jamais revenues`
};
const SETS=Object.fromEntries(Object.entries(W).map(([k,v])=>[k,new Set(v.split(/\s+/).filter(Boolean))]));
/* What a bracket says about the film and not its name in another language. */
const NOTE=/\b(?:season|seasons|episode|episodes|temporada|part|parts?|segment|series|serie|short|shorts|film|cortometraje|pilot|television|tv|video|animation|project|proyecto|working title|in progress|silent|version|remix|untitled|unlabeled|inspired by|edition|cut|dot)\b(?=[\s\d–;:“"(]|$)/i;
/* All capitals that spell the first letters of the words in the bracket: a name and its initials. */
const isInitials=(a,b)=>/^\p{Lu}{3,8}$/u.test(a)&&a[0]===[...b][0]&&b.split(/\s+/).filter(w=>/^\p{Lu}/u.test(w)).length>=2;
/* Read by hand: a name with a subtitle, not one title in two languages. */
const WHOLE=new Set(['Robert de Jesús Guachetá / The Work Goes On','IXIM (el amor no tiene género)']);
const words=s=>s.toLowerCase().replace(/[’ʼ]/g,"'").match(/[\p{L}\p{M}'-]+/gu)||[];
function tongues(s){
 const hits={en:0,es:0,pt:0,fr:0};
 for(const w of words(s)){
  const parts=[w.replace(/^'+|'+$/g,'')],cut=w.match(/^([ldcjnsmt]|qu)'(.+)$/);if(cut)parts.push(cut[2]);
  if(cut&&cut[1]!=='t')hits.fr+=.5;
  for(const k in SETS)if(parts.some(p=>SETS[k].has(p)||(k==='en'&&(/n't$/.test(p)||SETS.en.has(p.replace(/'s$/,''))&&/'s$/.test(p)))))hits[k]++;
 }
 return hits;
}
const SCRIPT=/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Cyrillic}\p{Script=Cherokee}\p{Script=Canadian_Aboriginal}\p{Script=Hangul}\p{Script=Devanagari}\p{Script=Thai}]/gu;
const share=s=>{const n=(s.match(/\p{L}/gu)||[]).length;return n?(s.match(SCRIPT)||[]).length/n:0};
/* The language a part is plainly in: the one most of its known words belong to. */
const best=h=>{const top=Math.max(...Object.values(h));return top>0?Object.keys(h).filter(k=>h[k]===top):[]};
function apart(a,b,bracket){
 const sa=share(a),sb=share(bracket?b:b.replace(/\([^()]*\)$/,''));
 if(sa>.3!==sb>.3)return true;                         // 藍色翅膀 (Lan Se Chi Bang)
 if(sa>.3)return false;
 const ha=tongues(a),hb=tongues(b),clear=(own,other)=>best(own).some(k=>!other[k]);
 return bracket?clear(hb,ha):clear(ha,hb)||clear(hb,ha);
}
function split(title){
 const t=String(title==null?'':title);let depth=0,at=-1;if(WHOLE.has(t))return null;
 for(let i=0;i<t.length&&at<0;i++){if('([{'.includes(t[i]))depth++;else if(')]}'.includes(t[i]))depth--;else if(!depth&&t.startsWith(' / ',i))at=i;}
 if(at>0){
  const first=t.slice(0,at),second=t.slice(at+3);
  if(/\p{L}{2}/u.test(first)&&/\p{L}{2}/u.test(second)&&apart(first,second,false))return {first,open:' / ',second,close:''};
 }
 if(t.endsWith(')')){
  let d=0,i=t.length-1;for(;i>=0;i--){if(t[i]===')')d++;else if(t[i]==='('&&!--d)break;}
  if(i>1&&t[i-1]===' '){
   const first=t.slice(0,i-1),second=t.slice(i+1,-1);
   if(/\p{L}/u.test(first)&&/\p{L}/u.test(second)&&!NOTE.test(second)&&!isInitials(first,second)&&apart(first,second,true))return {first,open:' (',second,close:')'};
  }
 }
 return null;
}
const api={split};
if(typeof module==='object'&&module.exports)module.exports=api;else root.AtlasTitle=api;
})(typeof window==='object'?window:globalThis);
