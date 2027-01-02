/* Themes that have been renamed (27 Dec 2026): earlier name, in small letters, and the name the theme has now. One table for the
   Atlas, Watch, the Index and the theme pages (tools/facets/build.py writes themes/<earlier name>.html from it).
   To rename a theme, change it in the atlas and add its old name here. The first rows are the Atlas's first vocabulary. */
(function(){'use strict';
window.ATLAS_THEME_NAMES={"land defense":"Land Defense","sovereignty":"Sovereignty and Self-Determination","language return":"Linguistic Preservation","memory":"Memory and Oral History","kinship":"Kinship","gender":"Women and Gender","youth":"Youth","water":"Water","environmental change":"Environmental Change","migration":"Displacement and Migration","healing":"Health and Healing","archives":"Archives, Museums and Repatriation","urban life":"Urban Indigeneity"};
var now=function(t){var k=String(t||'').trim().toLowerCase();return Object.prototype.hasOwnProperty.call(ATLAS_THEME_NAMES,k)?ATLAS_THEME_NAMES[k]:t};
window.atlasThemeNow=now;
/* The themes and the genres in Spanish, Portuguese and French. Addresses and data keep the English name. A name not here stays as it is. */
var WORDS={
'Land Defense':['Defensa de la tierra','Defesa da terra','Défense du territoire'],
'Water':['Agua','Água','Eau'],
'Extractivism':['Extractivismo','Extrativismo','Extractivisme'],
'Environmental Change':['Cambio ambiental','Mudança ambiental','Changements environnementaux'],
'More-than-Human Relations':['Relaciones más que humanas','Relações mais que humanas','Relations plus qu’humaines'],
'Food Sovereignty':['Soberanía alimentaria','Soberania alimentar','Souveraineté alimentaire'],
'Sovereignty and Self-Determination':['Soberanía y autodeterminación','Soberania e autodeterminação','Souveraineté et autodétermination'],
'Resistance Movements':['Movimientos de resistencia','Movimentos de resistência','Mouvements de résistance'],
'Borders':['Fronteras','Fronteiras','Frontières'],
'Displacement and Migration':['Desplazamiento y migración','Deslocamento e migração','Déplacements et migrations'],
'Transborder Indigeneity':['Indigeneidad transfronteriza','Indigeneidade transfronteiriça','Autochtonie transfrontalière'],
'State Violence and Genocide':['Violencia de Estado y genocidio','Violência de Estado e genocídio','Violence d’État et génocide'],
'Justice, Truth and Reconciliation':['Justicia, verdad y reconciliación','Justiça, verdade e reconciliação','Justice, vérité et réconciliation'],
'MMIWG2S':['MMIWG2S','MMIWG2S','FFADA2E+'],
'Linguistic Preservation':['Preservación lingüística','Preservação linguística','Préservation des langues'],
'Memory and Oral History':['Memoria e historia oral','Memória e história oral','Mémoire et histoire orale'],
'Elders and Knowledge':['Mayores y conocimiento','Anciãos e conhecimento','Aînés et savoirs'],
'Cosmology and Origin Stories':['Cosmología y relatos de origen','Cosmologia e narrativas de origem','Cosmologie et récits des origines'],
'Residential and Boarding Schools':['Escuelas residenciales e internados','Escolas residenciais e internatos','Pensionnats autochtones'],
'Archives, Museums and Repatriation':['Archivos, museos y repatriación','Arquivos, museus e repatriação','Archives, musées et rapatriement'],
'Kinship':['Parentesco','Parentesco','Parenté'],
'Youth':['Juventud','Juventude','Jeunesse'],
'Women and Gender':['Mujeres y género','Mulheres e gênero','Femmes et genre'],
'LGBTQIA2S':['LGBTQIA2S','LGBTQIA2S','2ELGBTQIA+'],
'Health and Healing':['Salud y sanación','Saúde e cura','Santé et guérison'],
'Urban Indigeneity':['Indigeneidad urbana','Indigeneidade urbana','Autochtonie urbaine'],
'Music and Performance':['Música y artes escénicas','Música e artes cênicas','Musique et performance'],
'Art, Craft and Making':['Arte, artesanía y creación','Arte, artesanato e criação','Art, artisanat et création'],
'Non-Conformity / Punk Film':['Inconformismo / Cine punk','Inconformismo / Cinema punk','Non-conformisme / cinéma punk'],
'Self-Representation and Countering Stereotypes':['Autorrepresentación y lucha contra los estereotipos','Autorrepresentação e combate aos estereótipos','Autoreprésentation et lutte contre les stéréotypes'],
'Collective and Community Media':['Medios colectivos y comunitarios','Mídias coletivas e comunitárias','Médias collectifs et communautaires'],
'Documentary':['Documental','Documentário','Documentaire'],'Fiction':['Ficción','Ficção','Fiction'],'Animation':['Animación','Animação','Animation'],
'Experimental':['Experimental','Experimental','Expérimental'],'Hybrid':['Híbrido','Híbrido','Hybride'],'Music Video':['Video musical','Videoclipe','Vidéoclip'],
/* genres added on 2 Jan 2027, in the Criterion Channel's words where it has one */
'Action/Adventure':['Acción/Aventura','Ação/Aventura','Action/Aventure'],'Biography':['Biografía','Biografia','Biographie'],'Comedy':['Comedia','Comédia','Comédie'],'Coming-of-Age':['Paso a la adultez','Amadurecimento','Passage à l’âge adulte'],
'Crime':['Crimen','Crime','Policier'],'Drama':['Drama','Drama','Drame'],'Educational':['Educativo','Educativo','Éducatif'],'Essay Film':['Cine ensayo','Filme-ensaio','Film-essai'],'Fantasy':['Fantasía','Fantasia','Fantastique'],
'Film Noir':['Cine negro','Filme noir','Film noir'],'Historical':['Histórico','Histórico','Historique'],'Horror':['Terror','Terror','Horreur'],'Music':['Música','Música','Musique'],'Musical':['Musical','Musical','Comédie musicale'],
'Mystery':['Misterio','Mistério','Mystère'],'Performance':['Performance','Performance','Performance'],'Romance':['Romance','Romance','Romance'],'Science Fiction':['Ciencia ficción','Ficção científica','Science-fiction'],
'Series':['Serie','Série','Série'],'Silent':['Cine mudo','Cinema mudo','Cinéma muet'],'Thriller':['Suspenso','Suspense','Thriller'],'Video Art':['Videoarte','Videoarte','Art vidéo'],'War':['Guerra','Guerra','Guerre'],'Western':['Wéstern','Faroeste','Western'],
'Short':['Cortometraje','Curta-metragem','Court métrage'],'Feature':['Largometraje','Longa-metragem','Long métrage']
};
/* What a record calls its own form, where it says more than the genre (1 Jan 2027): the commonest of these, in small letters.
   The rest are written in the record's own words and stay so. */
var FORMS={
'documentary short':['Cortometraje documental','Curta documental','Court métrage documentaire'],'short documentary':['Cortometraje documental','Curta documental','Court métrage documentaire'],
'documentary feature':['Largometraje documental','Longa documental','Long métrage documentaire'],'feature documentary':['Largometraje documental','Longa documental','Long métrage documentaire'],
'documentary film':['Película documental','Filme documental','Film documentaire'],'documentary (in progress)':['Documental (en curso)','Documentário (em andamento)','Documentaire (en cours)'],
'documentary series':['Serie documental','Série documental','Série documentaire'],'documentary series episode':['Episodio de serie documental','Episódio de série documental','Épisode de série documentaire'],
'short film':['Cortometraje','Curta-metragem','Court métrage'],'feature film':['Largometraje','Longa-metragem','Long métrage'],'film (in progress)':['Película (en curso)','Filme (em andamento)','Film (en cours)'],
'fiction short':['Cortometraje de ficción','Curta de ficção','Court métrage de fiction'],'narrative short':['Cortometraje de ficción','Curta de ficção','Court métrage de fiction'],'short fiction film':['Cortometraje de ficción','Curta de ficção','Court métrage de fiction'],
'fiction feature':['Largometraje de ficción','Longa de ficção','Long métrage de fiction'],'narrative feature':['Largometraje de ficción','Longa de ficção','Long métrage de fiction'],
'fiction (in progress)':['Ficción (en curso)','Ficção (em andamento)','Fiction (en cours)'],'dramatic short':['Cortometraje dramático','Curta dramático','Court métrage dramatique'],
'experimental short':['Cortometraje experimental','Curta experimental','Court métrage expérimental'],'experimental film':['Película experimental','Filme experimental','Film expérimental'],
'animated short':['Cortometraje de animación','Curta de animação','Court métrage d’animation'],'wapikoni short film':['Cortometraje de Wapikoni','Curta do Wapikoni','Court métrage du Wapikoni'],
'television series':['Serie de televisión','Série de televisão','Série télévisée'],'television episode':['Episodio de televisión','Episódio de televisão','Épisode télévisé'],
'television documentary series':['Serie documental de televisión','Série documental de televisão','Série documentaire télévisée'],'documentary television series':['Serie documental de televisión','Série documental de televisão','Série documentaire télévisée'],
'television documentary episode':['Episodio de documental de televisión','Episódio de documentário de televisão','Épisode de documentaire télévisé'],
'video':['Video','Vídeo','Vidéo'],'video art':['Videoarte','Videoarte','Art vidéo'],'video performance':['Videoperformance','Videoperformance','Performance vidéo'],'video installation':['Videoinstalación','Videoinstalação','Installation vidéo'],
'video / short film':['Video / cortometraje','Vídeo / curta-metragem','Vidéo / court métrage'],'video / documentary':['Video / documental','Vídeo / documentário','Vidéo / documentaire'],
'educational filmstrip':['Filmina educativa','Diafilme educativo','Film fixe éducatif']
};
for(var k in WORDS)if(!FORMS[k.toLowerCase()])FORMS[k.toLowerCase()]=WORDS[k];   // "Music video" as "Music Video"
window.atlasThemeWord=function(t,lang){var has=Object.prototype.hasOwnProperty,row=has.call(WORDS,t)?WORDS[t]:has.call(FORMS,String(t).toLowerCase())&&FORMS[String(t).toLowerCase()];return row&&row[['es','pt','fr'].indexOf(lang)]||t};
/* An address with an earlier name (?theme=, or the Atlas's ?themes=["…"]) is put right before the page reads it. */
var fix=function(search){var p=new URLSearchParams(search),was=p.toString();
 if(p.get('theme'))p.set('theme',now(p.get('theme')));
 if(p.get('themes')){var list;try{list=JSON.parse(p.get('themes'))}catch(e){list=[p.get('themes')]}
  if(Array.isArray(list)&&list.some(function(t){return now(t)!==t}))p.set('themes',JSON.stringify(list.map(now)));}
 return p.toString()===was?null:'?'+p};
var put=function(){var s=fix(location.search);if(s!==null)try{history.replaceState(history.state,'',location.pathname+s+location.hash)}catch(e){}};
put();addEventListener('popstate',put,true);
})();
