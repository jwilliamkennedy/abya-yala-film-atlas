/* Themes that have been renamed (27 Dec 2026): earlier name, in small letters, and the name the theme has now. One table for the
   Atlas, Watch, the Index and the theme pages (tools/facets/build.py writes themes/<earlier name>.html from it).
   To rename a theme, change it in the atlas and add its old name here. The first rows are the Atlas's first vocabulary. */
(function(){'use strict';
window.ATLAS_THEME_NAMES={"land defense":"Land Defense","sovereignty":"Sovereignty and Self-Determination","language return":"Linguistic Preservation","memory":"Memory and Oral History","kinship":"Kinship","gender":"Women and Gender","youth":"Youth","water":"Water","environmental change":"Environmental Change","migration":"Displacement and Migration","healing":"Health and Healing","archives":"Archives, Museums and Repatriation","urban life":"Urban Indigeneity"};
var now=function(t){var k=String(t||'').trim().toLowerCase();return Object.prototype.hasOwnProperty.call(ATLAS_THEME_NAMES,k)?ATLAS_THEME_NAMES[k]:t};
window.atlasThemeNow=now;
/* The themes and the genres in Spanish, Portuguese and French. Addresses and data keep the English name. A name not here stays as it is. */
var WORDS={
'Land Defense':['Defensa de la tierra','Defesa da terra','Défense de la terre'],
'Water':['Agua','Água','Eau'],
'Extractivism':['Extractivismo','Extrativismo','Extractivisme'],
'Environmental Change':['Cambio ambiental','Mudança ambiental','Changement environnemental'],
'More-than-Human Relations':['Relaciones más que humanas','Relações mais que humanas','Relations plus qu’humaines'],
'Food Sovereignty':['Soberanía alimentaria','Soberania alimentar','Souveraineté alimentaire'],
'Sovereignty and Self-Determination':['Soberanía y autodeterminación','Soberania e autodeterminação','Souveraineté et autodétermination'],
'Resistance Movements':['Movimientos de resistencia','Movimentos de resistência','Mouvements de résistance'],
'Borders':['Fronteras','Fronteiras','Frontières'],
'Displacement and Migration':['Desplazamiento y migración','Deslocamento e migração','Déplacement et migration'],
'Transborder Indigeneity':['Indigeneidad transfronteriza','Indigeneidade transfronteiriça','Autochtonie transfrontalière'],
'State Violence and Genocide':['Violencia de Estado y genocidio','Violência de Estado e genocídio','Violence d’État et génocide'],
'Justice, Truth and Reconciliation':['Justicia, verdad y reconciliación','Justiça, verdade e reconciliação','Justice, vérité et réconciliation'],
'Linguistic Preservation':['Preservación lingüística','Preservação linguística','Préservation linguistique'],
'Memory and Oral History':['Memoria e historia oral','Memória e história oral','Mémoire et histoire orale'],
'Elders and Knowledge':['Mayores y conocimiento','Anciãos e conhecimento','Aînés et savoirs'],
'Cosmology and Origin Stories':['Cosmología y relatos de origen','Cosmologia e narrativas de origem','Cosmologie et récits des origines'],
'Residential and Boarding Schools':['Escuelas residenciales e internados','Escolas residenciais e internatos','Pensionnats autochtones'],
'Archives, Museums and Repatriation':['Archivos, museos y repatriación','Arquivos, museus e repatriação','Archives, musées et rapatriement'],
'Kinship':['Parentesco','Parentesco','Parenté'],
'Youth':['Juventud','Juventude','Jeunesse'],
'Women and Gender':['Mujeres y género','Mulheres e gênero','Femmes et genre'],
'Health and Healing':['Salud y sanación','Saúde e cura','Santé et guérison'],
'Urban Indigeneity':['Indigeneidad urbana','Indigeneidade urbana','Autochtonie urbaine'],
'Music and Performance':['Música y artes escénicas','Música e artes cênicas','Musique et arts de la scène'],
'Art, Craft and Making':['Arte, artesanía y creación','Arte, artesanato e criação','Art, artisanat et création'],
'Non-Conformity / Punk Film':['Inconformismo / Cine punk','Inconformismo / Cinema punk','Non-conformisme / Cinéma punk'],
'Self-Representation and Countering Stereotypes':['Autorrepresentación y lucha contra los estereotipos','Autorrepresentação e combate aos estereótipos','Autoreprésentation et lutte contre les stéréotypes'],
'Collective and Community Media':['Medios colectivos y comunitarios','Mídias coletivas e comunitárias','Médias collectifs et communautaires'],
'Documentary':['Documental','Documentário','Documentaire'],'Fiction':['Ficción','Ficção','Fiction'],'Animation':['Animación','Animação','Animation'],
'Experimental':['Experimental','Experimental','Expérimental'],'Hybrid':['Híbrido','Híbrido','Hybride'],'Music Video':['Video musical','Videoclipe','Clip musical'],
'Short':['Cortometraje','Curta-metragem','Court métrage'],'Feature':['Largometraje','Longa-metragem','Long métrage']
};
window.atlasThemeWord=function(t,lang){var row=Object.prototype.hasOwnProperty.call(WORDS,t)&&WORDS[t];return row&&row[['es','pt','fr'].indexOf(lang)]||t};
/* An address with an earlier name (?theme=, or the Atlas's ?themes=["…"]) is put right before the page reads it. */
var fix=function(search){var p=new URLSearchParams(search),was=p.toString();
 if(p.get('theme'))p.set('theme',now(p.get('theme')));
 if(p.get('themes')){var list;try{list=JSON.parse(p.get('themes'))}catch(e){list=[p.get('themes')]}
  if(Array.isArray(list)&&list.some(function(t){return now(t)!==t}))p.set('themes',JSON.stringify(list.map(now)));}
 return p.toString()===was?null:'?'+p};
var put=function(){var s=fix(location.search);if(s!==null)try{history.replaceState(history.state,'',location.pathname+s+location.hash)}catch(e){}};
put();addEventListener('popstate',put,true);
})();
