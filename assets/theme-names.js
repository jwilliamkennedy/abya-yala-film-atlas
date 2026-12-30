/* Themes that have been renamed (27 Dec 2026): earlier name, in small letters, and the name the theme has now. One table for the
   Atlas, Watch, the Index and the theme pages (tools/facets/build.py writes themes/<earlier name>.html from it).
   To rename a theme, change it in the atlas and add its old name here. The first rows are the Atlas's first vocabulary. */
(function(){'use strict';
window.ATLAS_THEME_NAMES={"land defense":"Land Defense","sovereignty":"Sovereignty and Self-Determination","language return":"Linguistic Preservation","memory":"Memory and Oral History","kinship":"Kinship","gender":"Women and Gender","youth":"Youth","water":"Water","environmental change":"Environmental Change","migration":"Displacement and Migration","healing":"Health and Healing","archives":"Archives, Museums and Repatriation","urban life":"Urban Indigeneity"};
var now=function(t){var k=String(t||'').trim().toLowerCase();return Object.prototype.hasOwnProperty.call(ATLAS_THEME_NAMES,k)?ATLAS_THEME_NAMES[k]:t};
window.atlasThemeNow=now;
/* An address with an earlier name (?theme=, or the Atlas's ?themes=["…"]) is put right before the page reads it. */
var fix=function(search){var p=new URLSearchParams(search),was=p.toString();
 if(p.get('theme'))p.set('theme',now(p.get('theme')));
 if(p.get('themes')){var list;try{list=JSON.parse(p.get('themes'))}catch(e){list=[p.get('themes')]}
  if(Array.isArray(list)&&list.some(function(t){return now(t)!==t}))p.set('themes',JSON.stringify(list.map(now)));}
 return p.toString()===was?null:'?'+p};
var put=function(){var s=fix(location.search);if(s!==null)try{history.replaceState(history.state,'',location.pathname+s+location.hash)}catch(e){}};
put();addEventListener('popstate',put,true);
})();
