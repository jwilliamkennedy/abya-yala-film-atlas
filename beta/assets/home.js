/* Desktop Atlas. One projection, catalogue index and history for browsing and selection. */
(() => {
'use strict';
const doc=document.documentElement;
if(!doc.dataset.atlasHome)return;
const motion=matchMedia('(prefers-reduced-motion:reduce)');
const featureIDs=[
 ['0247','4413','LAND-36628'],['0059','0062','LAND-35947'],['0061','3605','LAND-35833'],
 ['0487','0323','LAND-33681'],['0056','0060','NAME-142'],['0493','0349','LAND-35950'],
 ['0168','0098','NAME-124']
];
// Preferred anchors at the initial scale. Never override a recorded position.
const preferred=`33853 33905 36680 NAME-038 36078 35891 36054 NAME-031 35872 NAME-054 33867
35812 36306 35860 35928 36573 NAME-102 ICA-QUESERIA 36557 NAME-085 NAME-123 NAME-157
33707 32635 33437 ICA-BOIM 33409 32880 34127 33242 SAB2-COMMUNITY-ed25a75de7 33391
33381 33461 NAME-153 33385 33575`.split(/\s+/).map(id=>/^(NAME|SAB)/.test(id)?id:'LAND-'+id);
const lookup={
 'terranostrafilms.com':'Terra Nostra Films','production.nfbonf.ca':'National Film Board of Canada',
 'alexandralazarowich.squarespace.com':'Alexandra Lazarowich','daupara.com':'Daupará',
 'jornal.usp.br':'Jornal da USP','americanindian.si.edu':'Smithsonian NMAI','lanzaverde.cl':'Lanza Verde'
};
const ui={
 Undo:['Deshacer','Desfazer','Annuler'],Removed:['Se quitó','Removido','Retiré'],Restored:['Se restauró','Restaurado','Rétabli'],
 'Swipe to browse. Hold and drag to reorder.':['Desliza para explorar. Mantén pulsado y arrastra para reordenar.','Deslize para explorar. Pressione e arraste para reordenar.','Balayez pour parcourir. Maintenez et faites glisser pour réorganiser.'],
 'Drag to reorder':['Arrastra para reordenar','Arraste para reordenar','Faire glisser pour réorganiser'],
 Program:['Programa','Programa','Programme'],Globe:['Globo','Globo','Globe'],
 'Choose a name on the globe to add films.':['Elige un nombre en el globo para añadir películas.','Escolha um nome no globo para adicionar filmes.','Choisissez un nom sur le globe pour ajouter des films.'],
 'Could not create link':['No se pudo crear el enlace','Não foi possível criar o link','Impossible de créer le lien'],
 Genre:['Género','Gênero','Genre'],'All genres':['Todos los géneros','Todos os gêneros','Tous les genres'],
 Asia:['Asia','Ásia','Asie'],Africa:['África','África','Afrique'],Australia:['Australia','Austrália','Australie'],Europe:['Europa','Europa','Europe'],
 'Under construction':['En construcción','Em construção','En construction'],
 Filters:['Filtros','Filtros','Filtres'],Form:['Forma','Forma','Forme'],Length:['Duración','Duração','Durée'],
 Films:['Películas','Filmes','Films'],Filmmakers:['Cineastas','Cineastas','Cinéastes'],Lands:['Tierras','Terras','Terres'],
 Close:['Cerrar','Fechar','Fermer'],Back:['Volver','Voltar','Retour'],More:['Más','Mais','Plus'],Save:['Guardar','Salvar','Enregistrer'],
 'No matches':['Sin resultados','Sem resultados','Aucun résultat'],'Film details':['Detalles','Detalhes','Détails'],
 Resources:['Recursos','Recursos','Ressources'],'Data and CARE':['Datos y CARE','Dados e CARE','Données et CARE'],
 'Cited films':['Películas citadas','Filmes citados','Films cités'],'Connection':['Conexión','Conexão','Lien'],
 'No still available':['Sin imagen','Sem imagem','Image indisponible'],
 'No mapped affiliation':['Sin afiliación cartografiada','Sem afiliação mapeada','Aucune affiliation cartographiée'],
 Programme:['Programa','Programa','Programme'],'South at the top':['El sur arriba','O sul em cima','Le sud en haut'],'North at the top':['El norte arriba','O norte em cima','Le nord en haut'],
 'How the map works':['Cómo funciona el mapa','Como funciona o mapa','Comment fonctionne la carte'],'Enlarge the film':['Ampliar la película','Ampliar o filme','Agrandir le film'],
 'Drag to turn the globe. Scroll or pinch to zoom.':['Arrastra para girar el globo. Desplaza o pellizca para acercar.','Arraste para girar o globo. Role ou pince para aproximar.','Faites glisser pour tourner le globe. Faites défiler ou pincez pour zoomer.'],
 'Press a name for that land’s films. Press a still to play its film.':['Pulsa un nombre para ver las películas de esa tierra. Pulsa una imagen para ver su película.','Toque num nome para ver os filmes dessa terra. Toque numa imagem para ver o filme.','Appuyez sur un nom pour voir les films de cette terre. Appuyez sur une image pour voir son film.'],
 'The arrows turn the globe south-up. The corners open the full map.':['Las flechas ponen el sur arriba. Las esquinas abren el mapa completo.','As setas põem o sul em cima. Os cantos abrem o mapa completo.','Les flèches placent le sud en haut. Les coins ouvrent la carte entière.'],
 'Switch to the night theme':['Cambiar al tema nocturno','Mudar para o tema noturno','Passer au thème nuit'],'Switch to the day theme':['Cambiar al tema diurno','Mudar para o tema diurno','Passer au thème jour'],
 'More filters':['Más filtros','Mais filtros','Plus de filtres'],
 'Full map':['Mapa completo','Mapa completo','Carte complète'],
 Watch:['Ver','Assistir','Voir'],Connect:['Conectar','Conectar','Connecter'],About:['Acerca de','Sobre','À propos'],
 Search:['Buscar','Buscar','Rechercher'],Languages:['Lenguas','Línguas','Langues'],Themes:['Temas','Temas','Thèmes'],
 Timeline:['Cronología','Cronologia','Chronologie'],Saved:['Guardados','Salvos','Enregistrés'],
 'Suggest a correction':['Sugerir una corrección','Sugerir correção','Proposer une correction'],
 'View index':['Ver índice','Ver índice','Voir l’index'],
 'Map sources':['Fuentes del mapa','Fontes do mapa','Sources de la carte'],Reset:['Restablecer','Redefinir','Réinitialiser'],
 'All themes':['Todos los temas','Todos os temas','Tous les thèmes'],Source:['Fuente','Fonte','Source'],
 'Mapped place':['Lugar en el mapa','Local no mapa','Lieu sur la carte'],
 'Filmmaker affiliation':['Afiliación del cineasta','Afiliação do cineasta','Affiliation du cinéaste'],
 Cite:['Citar','Citar','Citer'],Cited:['Citada','Citado','Cité'],Playing:['En curso','Em exibição','En cours'],
 Paused:['En pausa','Em pausa','En pause'],of:['de','de','sur'],Land:['Tierra','Terra','Terre'],
 Sovereignty:['Soberanía','Soberania','Souveraineté'],Knowledge:['Conocimiento','Conhecimento','Savoirs'],
 Relationality:['Relacionalidad','Relacionalidade','Relationnalité'],Expressiveness:['Expresividad','Expressividade','Expression'],
 'How can films encounter each other?':['¿Cómo pueden encontrarse las películas?','Como os filmes podem se encontrar?','Comment les films peuvent-ils se rencontrer ?'],
 'Add a film':['Añadir una película','Adicionar um filme','Ajouter un film'],
 'Add a second film.':['Añade una segunda película.','Adicione um segundo filme.','Ajoutez un second film.'],
 'Choose by theme':['Elegir por tema','Escolher por tema','Choisir par thème'],Draw:['Trazar','Traçar','Tracer'],
 Play:['Reproducir','Reproduzir','Lecture'],Clear:['Borrar','Limpar','Effacer'],Done:['Listo','Pronto','Terminé'],
 Cancel:['Cancelar','Cancelar','Annuler'],End:['Terminar','Encerrar','Terminer'],No:['No','Não','Non'],
 'Yes, clear':['Sí, borrar','Sim, limpar','Oui, effacer'],
 'Clear every film and connection?':['¿Borrar todas las películas y conexiones?','Limpar todos os filmes e conexões?','Effacer tous les films et tous les liens ?'],
 'Press a film to choose it.':['Pulsa una película para elegirla.','Toque em um filme para escolhê-lo.','Appuyez sur un film pour le choisir.'],
 'Draw across the globe.':['Traza una línea sobre el globo.','Trace uma linha sobre o globo.','Tracez une ligne sur le globe.'],
 'Move the globe':['Mover el globo','Mover o globo','Déplacer le globe'],
 'Draw again':['Trazar de nuevo','Traçar de novo','Tracer à nouveau'],
 'Your line crossed no films.':['Tu línea no cruzó ninguna película.','Sua linha não cruzou nenhum filme.','Votre ligne n’a croisé aucun film.'],
 'Shared themes':['Temas en común','Temas em comum','Thèmes communs'],
 'Your connection':['Tu conexión','Sua conexão','Votre lien'],
 'No shared themes listed.':['No hay temas en común registrados.','Não há temas em comum registrados.','Aucun thème commun répertorié.'],
 'Choose a theme or describe the connection.':['Elige un tema o describe la conexión.','Escolha um tema ou descreva a conexão.','Choisissez un thème ou décrivez le lien.'],
 'Shorten the connection to 180 characters.':['Reduce la conexión a 180 caracteres.','Reduza a conexão a 180 caracteres.','Limitez le lien à 180 caractères.'],
 'Could not add connection.':['No se pudo añadir la conexión.','Não foi possível adicionar a conexão.','Impossible d’ajouter le lien.'],
 'Say how they meet':['Di cómo se encuentran','Diga como se encontram','Dites comment ils se rencontrent'],
 'Cite and connect in this order':['Citar y conectar en este orden','Citar e conectar nesta ordem','Citer et connecter dans cet ordre'],
 'Choose two different films.':['Elige dos películas distintas.','Escolha dois filmes diferentes.','Choisissez deux films différents.'],
 'Say how they meet.':['Di cómo se encuentran.','Diga como se encontram.','Dites comment ils se rencontrent.'],
 Remove:['Quitar','Remover','Retirer'],'Move up':['Subir','Subir','Monter'],Share:['Compartir','Compartilhar','Partager'],'Link copied':['Enlace copiado','Link copiado','Lien copié'],Pause:['Pausar','Pausar','Pause'],'Could not cite':['No se pudo citar','Não foi possível citar','Impossible de citer'],'Could not save':['No se pudo guardar','Não foi possível salvar','Impossible d’enregistrer'],Credit:['Crédito','Crédito','Crédit'],Image:['Imagen','Imagem','Image'],'Previous film':['Película anterior','Filme anterior','Film précédent'],'Next film':['Película siguiente','Próximo filme','Film suivant'],
 'Play this theme':['Reproducir este tema','Reproduzir este tema','Lire ce thème'],
 'One still from each land, in silence.':['Una imagen de cada tierra, en silencio.','Uma imagem de cada terra, em silêncio.','Une image de chaque terre, en silence.'],
 'A third film can join them.':['Una tercera película puede unirlas.','Um terceiro filme pode uni-los.','Un troisième film peut les relier.'],
 'Type a title or a filmmaker':['Escribe un título o un cineasta','Digite um título ou um cineasta','Tapez un titre ou un cinéaste'],
 'Show in a room':['Mostrar en una sala','Mostrar em uma sala','Montrer dans une salle'],
 'Full screen and silent. One theme follows another until you end it.':['Pantalla completa y sin sonido. Un tema sigue a otro hasta que lo termines.','Tela cheia e sem som. Um tema segue o outro até você encerrar.','Plein écran et sans son. Un thème suit l’autre jusqu’à ce que vous arrêtiez.'],
 'How they meet':['Cómo se encuentran','Como se encontram','Comment ils se rencontrent'],
 'Press what joins them.':['Pulsa lo que las une.','Toque no que os une.','Appuyez sur ce qui les relie.'],
 'Compare the two':['Comparar las dos','Comparar os dois','Comparer les deux'],
 'Find a film between them':['Buscar una película entre las dos','Encontrar um filme entre os dois','Trouver un film entre les deux'],
 'They share no theme, language, year or affiliation.':['No comparten tema, lengua, año ni afiliación.','Não compartilham tema, língua, ano nem afiliação.','Ils ne partagent ni thème, ni langue, ni année, ni affiliation.'],
 'Shared theme':['Tema en común','Tema em comum','Thème commun'],
 'Same affiliation':['La misma afiliación','A mesma afiliação','La même affiliation'],
 'Same filmmaker':['La misma dirección','A mesma direção','Le même cinéaste'],
 Connected:['Conectadas','Conectados','Reliés'],
 'Saved in this browser':['Guardado en este navegador','Salvo neste navegador','Enregistré dans ce navigateur'],
 'Print the program':['Imprimir el programa','Imprimir o programa','Imprimer le programme'],
 'Print':['Imprimir','Imprimir','Imprimer'],
 'Make a class':['Armar una clase','Montar uma aula','Composer un cours'],
 'No film that fits was found.':['No se encontró ninguna película que quepa.','Nenhum filme que caiba foi encontrado.','Aucun film de cette durée n’a été trouvé.'],
 'Films it could meet':['Películas que podría encontrar','Filmes que poderia encontrar','Films qu’il pourrait rencontrer'],
 'Same year':['El mismo año','O mesmo ano','La même année'],Language:['Lengua','Língua','Langue'],
 'Copy as an MLA filmography':['Copiar como filmografía MLA','Copiar como filmografia MLA','Copier en filmographie MLA'],
 'Filmography copied':['Filmografía copiada','Filmografia copiada','Filmographie copiée'],
 'Each of these shares a theme with both.':['Cada una comparte un tema con las dos.','Cada um compartilha um tema com os dois.','Chacun partage un thème avec les deux.'],
 'Add between them':['Añadir entre las dos','Adicionar entre os dois','Ajouter entre les deux'],
 Affiliation:['Afiliación','Afiliação','Affiliation'],
 'No themes recorded.':['Sin temas registrados.','Sem temas registrados.','Aucun thème répertorié.'],
 'Request a correction or withdrawal':['Solicitar una corrección o el retiro','Solicitar correção ou retirada','Demander une correction ou un retrait'],
 'The line runs between the lands the atlas links to each filmmaker. It does not say that either film is about that land, or that the nations are related.':['La línea va entre las tierras que el atlas vincula a cada cineasta. No dice que las películas traten de esas tierras ni que las naciones estén relacionadas.','A linha liga as terras que o atlas associa a cada cineasta. Não diz que os filmes tratem dessas terras nem que as nações sejam relacionadas.','La ligne relie les terres que l’atlas associe à chaque cinéaste. Elle ne dit pas que les films parlent de ces terres, ni que les nations sont apparentées.']
};
const t=s=>ui[s]?.[['es','pt','fr'].indexOf(AtlasI18n.get())]||s;
const tongue=()=>['es','pt','fr'].indexOf(AtlasI18n.get())+1;
const nouns={filmmaker:['filmmaker|filmmakers','cineasta|cineastas','cineasta|cineastas','cinéaste|cinéastes'],film:['film|films','película|películas','filme|filmes','film|films'],land:['land|lands','tierra|tierras','terra|terras','terre|terres'],
 connection:['connection|connections','conexión|conexiones','conexão|conexões','lien|liens']};
const plural=(n,word)=>n+' '+nouns[word][tongue()].split('|')[n===1?0:1];
const lines={
 crossed:[(l,f)=>`Your line crossed at least ${l} and ${f}.`,(l,f)=>`Tu línea cruzó al menos ${l} y ${f}.`,(l,f)=>`Sua linha cruzou pelo menos ${l} e ${f}.`,(l,f)=>`Votre ligne a croisé au moins ${l} et ${f}.`],
 addLine:[n=>n===1?'Add this film':`Add these ${n} films, connected in the order of your line`,n=>n===1?'Añadir esta película':`Añadir estas ${n} películas, conectadas en el orden de tu línea`,n=>n===1?'Adicionar este filme':`Adicionar estes ${n} filmes, conectados na ordem da sua linha`,n=>n===1?'Ajouter ce film':`Ajouter ces ${n} films, connectés dans l’ordre de votre ligne`],
 addAll:[n=>`Add all ${n} films, not connected`,n=>`Añadir las ${n} películas, sin conectar`,n=>`Adicionar todos os ${n} filmes, sem conectar`,n=>`Ajouter les ${n} films, sans les connecter`],
 cite:[n=>n===1?'Cite this film':`Cite ${n} films`,n=>n===1?'Citar esta película':`Citar ${n} películas`,n=>n===1?'Citar este filme':`Citar ${n} filmes`,n=>n===1?'Citer ce film':`Citer ${n} films`],
 added:[(f,n)=>`${f} added`,(f,n)=>`${f} añadida${n===1?'':'s'}`,(f,n)=>`${f} adicionado${n===1?'':'s'}`,(f,n)=>`${f} ajouté${n===1?'':'s'}`],
 cited:[(f,n)=>`${f} cited`,(f,n)=>`${f} citada${n===1?'':'s'}`,(f,n)=>`${f} citado${n===1?'':'s'}`,(f,n)=>`${f} cité${n===1?'':'s'}`],
 apart:[n=>n===1?'One pair shares no theme and was left unconnected.':`${n} pairs share no theme and were left unconnected.`,n=>n===1?'Un par no comparte tema y quedó sin conectar.':`${n} pares no comparten tema y quedaron sin conectar.`,n=>n===1?'Um par não compartilha tema e ficou sem conexão.':`${n} pares não compartilham tema e ficaram sem conexão.`,n=>n===1?'Une paire ne partage aucun thème et n’a pas été connectée.':`${n} paires ne partagent aucun thème et n’ont pas été connectées.`],
 share:[(n,x)=>(n===2?'Both share ':`All ${['','','','three','four','five','six','seven','eight','nine','ten','eleven','twelve'][n]||n} share `)+x+'.',(n,x)=>`Las ${n===2?'dos':n} comparten ${x}.`,(n,x)=>`Os ${n===2?'dois':n} compartilham ${x}.`,(n,x)=>`Les ${n===2?'deux':n} partagent ${x}.`],
 joins:[(f,a,b)=>`${f} joins ${a} and ${b}`,(f,a,b)=>`${f} une ${a} y ${b}`,(f,a,b)=>`${f} une ${a} e ${b}`,(f,a,b)=>`${f} relie ${a} et ${b}`],
 length:[(time,n)=>n?`At least ${time}. No running time is recorded for ${n===1?'one film':n+' films'}.`:time,(time,n)=>n?`Al menos ${time}. No consta la duración de ${n===1?'una película':n+' películas'}.`:time,(time,n)=>n?`Pelo menos ${time}. Não consta a duração de ${n===1?'um filme':n+' filmes'}.`:time,(time,n)=>n?`Au moins ${time}. La durée ${n===1?'d’un film':'de '+n+' films'} n’est pas indiquée.`:time],
 watchable:[(n,of)=>n===of?(of===1?'It can be watched online.':of===2?'Both can be watched online.':`All ${of} can be watched online.`):n?`${n} of ${of} can be watched online.`:'No link to watch is recorded.',(n,of)=>n===of?(of===1?'Se puede ver en línea.':of===2?'Las dos se pueden ver en línea.':`Las ${of} se pueden ver en línea.`):n?`${n} de ${of} se pueden ver en línea.`:'No consta ningún enlace para verlas.',(n,of)=>n===of?(of===1?'Pode ser visto on-line.':of===2?'Os dois podem ser vistos on-line.':`Os ${of} podem ser vistos on-line.`):n?`${n} de ${of} podem ser vistos on-line.`:'Não consta nenhum link para assistir.',(n,of)=>n===of?(of===1?'Visible en ligne.':of===2?'Les deux sont visibles en ligne.':`Les ${of} sont visibles en ligne.`):n?`${n} sur ${of} sont visibles en ligne.`:'Aucun lien de visionnage n’est indiqué.'],
 pair:[(a,b,yes)=>yes?`Films ${a} and ${b} share`:`Films ${a} and ${b} share no theme`,(a,b,yes)=>yes?`Las películas ${a} y ${b} comparten`:`Las películas ${a} y ${b} no comparten tema`,(a,b,yes)=>yes?`Os filmes ${a} e ${b} compartilham`:`Os filmes ${a} e ${b} não compartilham tema`,(a,b,yes)=>yes?`Les films ${a} et ${b} partagent`:`Les films ${a} et ${b} ne partagent aucun thème`],
 fits:[(n,left)=>`Fits a ${n}-minute class${left?`, with ${left} min left`:''}.`,(n,left)=>`Cabe en una clase de ${n} minutos${left?` y sobran ${left} min`:''}.`,(n,left)=>`Cabe em uma aula de ${n} minutos${left?` e sobram ${left} min`:''}.`,(n,left)=>`Tient dans un cours de ${n} minutes${left?`, avec ${left} min de reste`:''}.`],
 noShare:[n=>`These ${['','','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'][n]||n} share no one theme.`,n=>`Estas ${n} no comparten ningún tema.`,n=>`Estes ${n} não compartilham nenhum tema.`,n=>`Ces ${n} ne partagent aucun thème.`]
};
const say=(key,...a)=>lines[key][tongue()](...a);
const make=(tag,text)=>{const node=document.createElement(tag);if(text)node.textContent=text;return node};
const url=(key,id)=>'?'+new URLSearchParams({[key]:id});
const themeLink=term=>{const a=make('a',term);a.href=url('themes',JSON.stringify([term]));return a};
const safe=s=>{try{const u=new URL(s);return /^https?:$/.test(u.protocol)?u:null}catch{return null}};
function name(node,text){
 const i=text.indexOf(' (');
 node.replaceChildren(i<0?text:text.slice(0,i));
 if(i>=0)node.append(' ',make('em',text.slice(i+1)));
}
// The software renderer uses the same viewport, tile selection and colour
// grade as WebGL. Never stretch a whole-globe bitmap to the zoom radius.
function softwareLand(canvas,source){
 const ctx=canvas.getContext('2d'),w=source.width,h=source.height;
 const base=source.getContext('2d').getImageData(0,0,w,h).data;
 let frame;
 const rgba=new Float64Array(4);
 function sample(pixels,stride,x,y){
  const i=x|0,j=y|0,u=x-i,v=y-j,a=(i+j*stride)*4,b=a+stride*4;
  for(let c=0;c<4;c++){
   const top=pixels[a+c]*(1-u)+pixels[a+c+4]*u;
   rgba[c]=top+(pixels[b+c]*(1-u)+pixels[b+c+4]*u-top)*v;
  }
 }
 return (cx,cy,r,lo,la,order,blend,look)=>{
  const W=canvas.width,H=canvas.height;
  if(!frame||frame.width!==W||frame.height!==H)frame=ctx.createImageData(W,H);
  const out=frame.data;out.fill(0);
  // Index the best available tile for each level-eight cell just once per view.
  const grid=order.length?new Array(65536):null;
  for(const tile of order){
   const span=256>>tile.z,x=tile.tx*span,y=tile.ty*span;
   for(let j=y;j<y+span;j++)grid.fill(tile,j*256+x,j*256+x+span);
  }
  const s=Math.sin(la*Math.PI/180),c=Math.cos(la*Math.PI/180),offset=2.5+lo%360/360;
  const {grade,lift,shade}=look;
  for(let j=0;j<H;j++){
   const y=(cy-j-.5)/r,yy=y*y;if(yy>=1)continue;
   for(let i=0;i<W;i++){
    const x=(i+.5-cx)/r,rr=x*x+yy;if(rr>=1)continue;
    const z=Math.sqrt(1-rr),u=(offset+Math.atan2(x,z*c-y*s)/(2*Math.PI))%1;
    const sinLat=Math.max(-1,Math.min(1,y*c+z*s));
    const v=.5-Math.asin(sinLat)/Math.PI;
    sample(base,w,Math.max(0,Math.min(w-1.001,u*w-.5)),Math.max(0,Math.min(h-1.001,v*h-.5)));
    const alpha=rgba[3];if(alpha<1)continue;
    let red=rgba[0],green=rgba[1],blue=rgba[2];
    if(grid&&Math.abs(sinLat)<.9962){
     const my=.5-Math.atanh(sinLat)/(2*Math.PI);
     const tile=grid[(my*256|0)*256+(u*256|0)];
     if(tile){
      const n=1<<tile.z;
      sample(tile.e.pixels,256,Math.max(0,Math.min(254.999,(u*n-tile.tx)*256-.5)),Math.max(0,Math.min(254.999,(my*n-tile.ty)*256-.5)));
      const grey=(rgba[0]*.299+rgba[1]*.587+rgba[2]*.114)*(1-grade[3]);
      red+=blend*((grey+rgba[0]*grade[3])*grade[0]+lift*255-red);
      green+=blend*((grey+rgba[1]*grade[3])*grade[1]+lift*255-green);
      blue+=blend*((grey+rgba[2]*grade[3])*grade[2]+lift*255-blue);
     }
    }
    const dim=Math.max(0,(Math.sqrt(rr)-.5882)/.4118)*shade,d=(j*W+i)*4;
    out[d]=red+(5-red)*dim;out[d+1]=green+(10-green)*dim;out[d+2]=blue+(22-blue)*dim;out[d+3]=alpha;
   }
  }
  ctx.putImageData(frame,0,0);
 };
}
window.mountAtlasHome=async function(earth){
 const host=make('div'),root=host.attachShadow({mode:'open'});
 host.id='atlas-home';host.setAttribute('role','main');host.style.visibility='hidden';
 root.append(document.querySelector('#atlas-home-template').content.cloneNode(true));
 const $=s=>root.querySelector(s),all=s=>[...root.querySelectorAll(s)];
 const styles=new Promise((ok,fail)=>{$('link').onload=ok;$('link').onerror=fail});
 // While the opening screen is up, the home beneath it takes no focus or keys.
 if(doc.dataset.opening==='on')host.inert=true;
 document.body.append(host);
 const texture=new Image();texture.src='assets/home-earth.webp';
 await Promise.all([styles,texture.decode(),document.fonts.load('600 13px "Atlas Serif"'),document.fonts.load('400 72px HomeTitle'),
  document.fonts.load('500 29px "Atlas Serif"'),document.fonts.load('italic 500 29px "Atlas Serif"'),document.fonts.load('400 17px "Atlas Sans"')]);
 const proj=d3.geoOrthographic().clipAngle(90).precision(.4);
 const map=$('.map'),frame=$('.frame'),sphere=$('.sphere'),labels=$('.labels');
 // Both renderers paint the visible map alone, on every frame.
 // Moving and resting use the same picture, and its size does not grow with the zoom.
 function landPainter(canvas,cpu=false){
  // WebKit can clear the phone's land layer between a draw and compositing the map.
  const gl=!cpu&&canvas.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:true,
   preserveDrawingBuffer:matchMedia('(max-width:900px)').matches});
  if(!gl&&!cpu)return null;
  // The coastline travels in the picture's alpha, so no frame clips a polygon.
  const w=4096,h=2048,src=make('canvas');src.width=w;src.height=h;const sc=src.getContext('2d');
  const flat=d3.geoEquirectangular().scale(w/(2*Math.PI)).translate([w/2,h/2]);
  sc.beginPath();d3.geoPath(flat,sc)(earth);sc.clip();sc.drawImage(texture,0,0,w,h);
  const TILES='https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_ShadedRelief_Bathymetry/default/GoogleMapsCompatible_Level8/';
  const soft=cpu?softwareLand(canvas,src):null;
  let prog,tprog;
  const u={},tu={};
  if(gl){
   const sh=(type,src)=>{const o=gl.createShader(type);gl.shaderSource(o,src);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o));return o};
  prog=gl.createProgram();
  gl.attachShader(prog,sh(gl.VERTEX_SHADER,'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));
  gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,`precision highp float;
uniform sampler2D raster;uniform sampler2D sea;uniform float seaOn;uniform vec2 centre;uniform vec2 camera;uniform float radius;uniform float shade;
const float PI=3.141592653589793;
void main(){
 vec2 xy=(gl_FragCoord.xy-centre)/radius;float rr=dot(xy,xy);
 if(rr>1.0){gl_FragColor=vec4(0.0);return;}
 float z=sqrt(1.0-rr),b=camera.y;
 float lat=asin(clamp(xy.y*cos(b)+z*sin(b),-1.0,1.0));
 float lon=camera.x+atan(xy.x,z*cos(b)-xy.y*sin(b));
 vec4 t=texture2D(raster,vec2(fract(lon/(2.0*PI)+0.5),clamp(0.5-lat/PI,0.0,1.0)));
 float a=smoothstep(0.3,0.7,t.a);
 vec3 c=t.a>0.0?t.rgb/t.a:vec3(0.0);
 float limb=clamp((sqrt(rr)-0.5882)/0.4118,0.0,1.0)*shade;
 c=mix(c,vec3(0.02,0.04,0.086),limb);
 // The sea in the picture's own colours, a little bluer: deep water stays near the Atlas's navy, shelves and reefs read lighter (19 Dec 2026).
 vec3 s=clamp(texture2D(sea,vec2(fract(lon/(2.0*PI)+0.5),clamp(0.5-lat/PI,0.0,1.0))).rgb*vec3(0.85,0.98,1.25)+vec3(0.0,0.0,0.02),0.0,1.0);
 s=mix(s,vec3(0.02,0.04,0.086),limb);
 gl_FragColor=vec4(c*a+s*(1.0-a)*seaOn,a+(1.0-a)*seaOn);
}`));
  gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  const at=gl.getAttribLocation(prog,'a');gl.enableVertexAttribArray(at);gl.vertexAttribPointer(at,2,gl.FLOAT,false,0,0);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  for(const [k,v] of [[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,k,v);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);
  for(const k of ['centre','camera','radius','shade','sea','seaOn'])u[k]=gl.getUniformLocation(prog,k);
  // The sea's picture at half size (water is smooth), on its own texture unit.
  const seaPic=make('canvas');seaPic.width=2048;seaPic.height=1024;seaPic.getContext('2d').drawImage(texture,0,0,2048,1024);
  gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  for(const [k,v] of [[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,k,v);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,seaPic);seaPic.width=0;gl.activeTexture(gl.TEXTURE0);gl.uniform1i(u.sea,2);
  // Closer in, NASA's Blue Marble tiles (the imagery the Atlas already credits on Map sources)
  // are laid over the picture, so the land stays sharp as far as the zoom goes.
  tprog=gl.createProgram();
  gl.attachShader(tprog,sh(gl.VERTEX_SHADER,'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));
  gl.attachShader(tprog,sh(gl.FRAGMENT_SHADER,`precision highp float;
uniform sampler2D raster;uniform sampler2D tile;uniform sampler2D sea;uniform float seaOn;uniform vec2 centre;uniform vec2 camera;uniform float radius;
uniform vec3 box;uniform vec4 grade;uniform float lift;uniform float shade;
const float PI=3.141592653589793;
void main(){
 vec2 xy=(gl_FragCoord.xy-centre)/radius;float rr=dot(xy,xy);
 if(rr>1.0)discard;
 float z=sqrt(1.0-rr),b=camera.y;
 float lat=asin(clamp(xy.y*cos(b)+z*sin(b),-1.0,1.0));
 float lon=camera.x+atan(xy.x,z*cos(b)-xy.y*sin(b));
 float mx=fract(lon/(2.0*PI)+0.5);
 float my=0.5-log(tan(PI/4.0+clamp(lat,-1.4835,1.4835)/2.0))/(2.0*PI);
 vec2 uv=(vec2(mx,my)-box.xy)/box.z;
 if(uv.x<0.0||uv.x>1.0||uv.y<0.0||uv.y>1.0)discard;
 vec2 q=vec2(mx,clamp(0.5-lat/PI,0.0,1.0)),d=vec2(1.6/4096.0,1.6/2048.0);
 float a0=texture2D(raster,q).a,a1=texture2D(raster,q+d).a,a2=texture2D(raster,q-d).a,a3=texture2D(raster,q+vec2(d.x,-d.y)).a,a4=texture2D(raster,q+vec2(-d.x,d.y)).a;
 float inland=smoothstep(0.55,0.95,min(a0,min(min(a1,a2),min(a3,a4))));
 float near=smoothstep(0.02,0.3,max(a0,max(max(a1,a2),max(a3,a4))));
 vec3 c=texture2D(tile,uv).rgb;
 // Near the shore the tile's own water draws the coastline, finer than the picture's edge.
 float a=mix(near*(1.0-smoothstep(0.03,0.1,c.b-c.r)),1.0,inland);
 c=mix(vec3(dot(c,vec3(0.299,0.587,0.114))),c,grade.w)*grade.rgb+lift;
 float limb=clamp((sqrt(rr)-0.5882)/0.4118,0.0,1.0)*shade;
 c=mix(clamp(c,0.0,1.0),vec3(0.02,0.04,0.086),limb);
 vec3 s=clamp(texture2D(sea,q).rgb*vec3(0.85,0.98,1.25)+vec3(0.0,0.0,0.02),0.0,1.0);
 s=mix(s,vec3(0.02,0.04,0.086),limb);
 gl_FragColor=vec4(c*a+s*(1.0-a)*seaOn,a+(1.0-a)*seaOn);
}`));
  gl.bindAttribLocation(tprog,at,'a');gl.linkProgram(tprog);if(!gl.getProgramParameter(tprog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(tprog));
  for(const k of ['centre','camera','radius','box','grade','lift','shade','raster','tile','sea','seaOn'])tu[k]=gl.getUniformLocation(tprog,k);
  gl.useProgram(tprog);gl.uniform1i(tu.raster,0);gl.uniform1i(tu.tile,1);gl.uniform1i(tu.sea,2);gl.useProgram(prog);
  }
  src.width=0;canvas.dataset.renderer=cpu?'software':'webgl';
  const tiles=new Map(),look={grade:[.9,.88,.84,.92],lift:.2,shade:.55,sea:1};
  let lost=false,notify=null;canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;notify?.()});
  function request(key){
   const img=new Image(),entry={state:'loading',tex:null};tiles.set(key,entry);
   img.crossOrigin='anonymous';
   img.onload=()=>{
    if(lost)return;
    if(soft){
     const temp=make('canvas');temp.width=temp.height=256;
     const c=temp.getContext('2d');c.drawImage(img,0,0,256,256);
     entry.pixels=c.getImageData(0,0,256,256).data;temp.width=0;
     entry.state='ready';notify?.();return;
    }
    const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,tex);
    for(const [k,v] of [[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,k,v);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,img);gl.activeTexture(gl.TEXTURE0);
    entry.tex=tex;entry.state='ready';notify?.();
   };
   img.onerror=()=>{entry.state='failed';entry.retry=Date.now()+30000};
   img.src=TILES+key+'.jpeg';
  }
  // The tiles of one level that cover the visible map, found by sampling the view.
  function cover(W,H,x,y,rr,lo,la,k){
   const z=Math.max(0,Math.min(8,Math.round(Math.log2(2*Math.PI*rr*k/256)))),n=2**z,keys=new Map();
   const p=d3.geoOrthographic().rotate([-lo,-la]).translate([x,y]).scale(rr);
   for(let py=0;py<H+48;py+=48)for(let px=0;px<W+48;px+=48){
    const sx=Math.min(px,W),sy=Math.min(py,H);if(Math.hypot(sx-x,sy-y)>=rr)continue;
    const q=p.invert([sx,sy]);if(!q||!Number.isFinite(q[0])||!Number.isFinite(q[1])||Math.abs(q[1])>85)continue;
    const mx=(((q[0]+180)/360)%1+1)%1,my=.5-Math.log(Math.tan(Math.PI/4+q[1]*Math.PI/360))/(2*Math.PI);
    const tx=Math.min(n-1,Math.floor(mx*n)),ty=Math.min(n-1,Math.max(0,Math.floor(my*n)));
    const key=z+'/'+ty+'/'+tx,bb=keys.get(key);
    if(bb){bb[0]=Math.min(bb[0],sx);bb[1]=Math.min(bb[1],sy);bb[2]=Math.max(bb[2],sx);bb[3]=Math.max(bb[3],sy)}
    else keys.set(key,[sx,sy,sx,sy,z,tx,ty]);
   }
   return keys;
  }
  const paint=(W,H,x,y,rr,lo,la,k,fetch)=>{
   if(lost||(gl&&gl.isContextLost()))return false;
   const pw=Math.round(W*k),ph=Math.round(H*k);
   if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph}
   if(gl){
   gl.viewport(0,0,pw,ph);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.BLEND);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
   gl.useProgram(prog);
   gl.uniform2f(u.centre,x*k,(H-y)*k);gl.uniform1f(u.shade,look.shade);gl.uniform1f(u.seaOn,look.sea);gl.uniform1f(u.radius,rr*k);gl.uniform2f(u.camera,lo*Math.PI/180,la*Math.PI/180);
   gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
   }
   const t=Math.max(0,Math.min(1,(rr/rest()-1.06)/.42)),blend=t*t*(3-2*t);
   const keys=blend?cover(W,H,x,y,rr,lo,la,k):new Map(),order=new Map();
   // Coarser tiles already in hand go down first, so a view is never left waiting on the finest.
   for(const [key,bb] of keys){
    const [,,,,z,tx,ty]=bb;
    for(let up=Math.min(3,z);up>=0;up--){
     const kk=(z-up)+'/'+(ty>>up)+'/'+(tx>>up),e=tiles.get(kk);
     if(e?.state!=='ready')continue;
     const o=order.get(kk);
     if(o){o.bb[0]=Math.min(o.bb[0],bb[0]);o.bb[1]=Math.min(o.bb[1],bb[1]);o.bb[2]=Math.max(o.bb[2],bb[2]);o.bb[3]=Math.max(o.bb[3],bb[3])}
     else order.set(kk,{e,z:z-up,tx:tx>>up,ty:ty>>up,bb:bb.slice(0,4)});
     tiles.delete(kk);tiles.set(kk,e);
    }
    // When zooming out, retain the finer children until their parent arrives.
    const parent=tiles.get(key);
    if(z<8&&parent?.state!=='ready'){
     for(let j=ty*2;j<=ty*2+1;j++)for(let i=tx*2;i<=tx*2+1;i++){
      const child=(z+1)+'/'+j+'/'+i,e=tiles.get(child);
      if(e?.state==='ready')order.set(child,{e,z:z+1,tx:i,ty:j,bb:bb.slice(0,4)});
     }
    }
    if(fetch&&(!parent||parent.retry<Date.now()))request(key);
   }
   const layers=[...order.values()].sort((p,q)=>p.z-q.z);
   if(soft)soft(x*k,y*k,rr*k,lo,la,layers,blend,look);
   else if(order.size){
    gl.useProgram(tprog);gl.enable(gl.BLEND);gl.blendColor(0,0,0,blend);gl.blendFunc(gl.CONSTANT_ALPHA,gl.ONE_MINUS_CONSTANT_ALPHA);gl.enable(gl.SCISSOR_TEST);
    gl.uniform2f(tu.centre,x*k,(H-y)*k);gl.uniform1f(tu.radius,rr*k);gl.uniform2f(tu.camera,lo*Math.PI/180,la*Math.PI/180);
    gl.uniform1f(tu.shade,look.shade);gl.uniform1f(tu.seaOn,look.sea);gl.uniform4fv(tu.grade,look.grade);gl.uniform1f(tu.lift,look.lift);
    gl.activeTexture(gl.TEXTURE1);
    for(const o of layers){
     const n=2**o.z,pad=52,x0=Math.max(0,o.bb[0]-pad),y0=Math.max(0,o.bb[1]-pad),x1=Math.min(W,o.bb[2]+pad),y1=Math.min(H,o.bb[3]+pad);
     gl.scissor(Math.floor(x0*k),Math.floor((H-y1)*k),Math.ceil((x1-x0)*k),Math.ceil((y1-y0)*k));
     gl.uniform3f(tu.box,o.tx/n,o.ty/n,1/n);gl.bindTexture(gl.TEXTURE_2D,o.e.tex);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    }
    gl.activeTexture(gl.TEXTURE0);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.BLEND);
   }
   // Keep the store of tiles bounded: the oldest unused go first.
   if(tiles.size>260)for(const [kk,e] of tiles){if(tiles.size<=200)break;if(e.state==='loading')continue;if(e.tex)gl.deleteTexture(e.tex);tiles.delete(kk)}
   return true;
  };
  paint.onTile=fn=>{notify=fn};paint.look=look;
  return paint;
 }
 let landCanvas=make('canvas');landCanvas.className='terra';landCanvas.setAttribute('aria-hidden','true');sphere.after(landCanvas);
 const lens=make('div');lens.className='lens';landCanvas.after(lens);
 let paintLand=null,mapW=920,mapH=804;
 try{paintLand=landPainter(landCanvas)}catch(error){console.warn('Atlas land painter unavailable',error)}
 let tileFrame=0;
 function tileReady(){
  if(tileFrame||tween||drag)return;
  tileFrame=requestAnimationFrame(()=>{tileFrame=0;if(!tween&&!drag)land()});
 }
 function useSoftware(){
  const next=landCanvas.cloneNode(false);landCanvas.replaceWith(next);landCanvas=next;
  paintLand=landPainter(next,true);paintLand.onTile(tileReady);
 }
 if(!paintLand)useSoftware();else paintLand.onTile(tileReady);
 const points=new Map(AtlasGlobe.anchors.map(a=>[a.id,a.coordinate]));
 const editor=AtlasCollectionEditor,store=AtlasCollections,index=editor.globeCreditIndex();
 // Counts are of films, not credits, by the Atlas's one rule (patches-catalog.js; the Index and the pages use it too):
 // a co-directed film is one film, and Search leaves out labelled collaborators and films credited only to them.
 const outside=new Set(AtlasCatalogue.allRecords().filter(r=>/^collaborator/i.test(r.entity||'')).map(r=>r.id));
 const filmKeys=AtlasArtwork.workGroupKeys(AtlasCatalogue.allRecords().filter(r=>!outside.has(r.id)).flatMap(r=>(r.films||[]).map(f=>({r,f}))));
 const workOf=f=>filmKeys.get(f.film)||f.film||f.id,nWorks=list=>new Set(list.map(i=>workOf(i.f||i))).size;
 // One row for each film, with every filmmaker credited.
 const oneEach=list=>[...list.reduce((m,f)=>{const w=workOf(f),r=m.get(w);if(r){if(f.maker&&!r.makers.includes(f.maker))r.makers.push(f.maker)}else m.set(w,{f,makers:f.maker?[f.maker]:[]});return m},new Map()).values()];
 // The films in Connect come back with the draft the store keeps in this browser, until the visitor clears them
 // (21 Dec 2026). A deliberate Save also sets this history entry's program, unless it has been cleared since.
 // Incoming shares take precedence.
 const savedProgram=history.state?.savedProgram;
 if(savedProgram&&store.saved(savedProgram)&&(!store.draftFound||store.inDraft(savedProgram))&&!location.hash.startsWith('#weave='))store.activate(savedProgram);
 const byID=new Map(index.films.map(f=>[f.id,f]));
 const catalogue=new Map(),failed=new Set(),photos=new Map();
 const landName=id=>AtlasCatalogue.landById(id)?.name||'';
 const refs=f=>(index.refs.get(f.id)||[]).filter(a=>points.has(a.id));
 const fold=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/['’ʻ]/g,'');
 // The link under the film (21 Dec 2026): any recorded route to the whole film, whatever its label. Trailers, teasers and
 // excerpts never stand here, a single episode only when nothing fuller is recorded, and a free route goes before a paid one.
 const words=l=>l.title+' '+(l.context||''),site=l=>new URL(l.url).hostname;
 const notFilm=l=>/trailer|teaser|tr[aá]iler|preview|excerpt|\bclip\b|documentation|making.of|interactive vr|spira screener/i.test(l.title)||/^\W*trailer\b|trailer only|only (a|the) trailer|not (the |a )?full[- ](film|short)|private screener/i.test(l.context||'');
 const inPart=l=>/\b(episode|part) (\d|[ivx]+\b)|\bE\d|series YouTube channel/i.test(l.title)||/not (the )?(entire|complete|whole) series/i.test(l.context||'');
 const isFree=l=>/\bfree\b|gratis/i.test(words(l).replace(/(not( \w+)?|trailer) free|free trial/gi,''));
 const isPaid=l=>!isFree(l)&&(/\b(rent|rental|buy|purchase|paid|tvod|subscription|licen[cs]ed?|institutional|library|registration|membership|access code|account (required|restrictions|may))\b/i.test(words(l))
  ||/(primevideo|amazon|netflix|disneyplus|hulu|hbomax|peacocktv|paramountplus|amcplus|kanopy|hoopladigital|docuseek2?|vucavu|sundancenow|criterionchannel|mubi|tenk|on-tenk|crave|vhx|movingimages|mcintyre|dafilms)\.|\/\/tv\.apple\./i.test(l.url));
 function viewing(routes){
  const full=routes.filter(l=>!notFilm(l)),whole=full.filter(l=>!inPart(l)),first=whole[0]||full[0];
  return first&&isPaid(first)&&(whole.find(isFree)||whole.find(l=>!isPaid(l)&&site(l)!==site(first)))||first;
 }
 // A label that names only the place ("Tubi") is given the verb: "Watch · Tubi".
 const watchLabel=l=>/^Watch/.test(l.title)?l.title.replace(/^Watch/,t('Watch')):/watch|^(Stream|View|Ver|Voir|Rent|Buy|Borrow|License)\b/i.test(l.title)?l.title:t('Watch')+' · '+l.title;
 // Where the themes were read, when that is not the page the affiliation cites.
 function themeSource(f,meta,source){
  const from=meta.t.length&&(safe(window.ATLAS_THEMES_1103?.films?.[f.film]?.[4])||safe(meta.themeSource));
  return from&&from.href!==source?.href?from:null;
 }
 const handPicked=featureIDs.flatMap(([m,id,land])=>{
  const f=byID.get('film:DIR-'+m+':FILM-'+id);
  return f&&refs(f).some(a=>a.id===land)?[{f,land}]:[];
 });
 // The Programme changes each Monday at 00:00 UTC (19 Dec 2026, John: "You can just write an algo to change the seven programme films").
 // It draws only on films whose still the Atlas keeps itself, with a source and a land that shows on the resting globe,
 // so the opening never waits on another site's picture. Seven films by seven filmmakers on seven lands: three from
 // south of 24° N, two from 50° N and above, two from between. Each band is dealt from a shuffled deck, and the deck is
 // reshuffled only when it runs out, so a film does not return until its band has been through. The weeks are counted
 // from Monday 14 Dec 2026; ?programme=N shows week N. If the catalogue cannot fill a week, the hand-picked seven stand.
 const programmeWeek=(()=>{
  const pin=new URLSearchParams(location.search).get('programme');
  const n=pin!==null&&/^\d{1,4}$/.test(pin)?+pin:Math.floor((Date.now()-Date.UTC(2026,11,14))/6048e5);
  return Math.max(0,Math.min(9999,n));
 })();
 function programme(week){
  const arc=(a,b)=>{const k=Math.PI/180,s=Math.sin(a[1]*k)*Math.sin(b[1]*k)+Math.cos(a[1]*k)*Math.cos(b[1]*k)*Math.cos((a[0]-b[0])*k);return Math.acos(Math.max(-1,Math.min(1,s)))/k};
  const seen=new Set(),bands=[[],[],[]],need=[3,2,2];
  for(const f of index.films){
   const src=imageFor(f),work=workOf(f);
   if(!src||/^(https?:)?\/\//i.test(src)||seen.has(work)||!f.title||!f.maker)continue;
   const land=refs(f)[0]?.id,at=land&&points.get(land);
   if(!at||!landName(land)||arc(at,[-92,13])>68||(window.ATLAS_UNCITED?!data(f).meta.row.filmmaker_id||window.ATLAS_UNCITED.includes(f.record):!data(f).source))continue;
   seen.add(work);bands[at[1]<24?0:at[1]>=50?1:2].push({f,land,at});
  }
  if(bands.some((b,i)=>new Set(b.map(c=>c.f.record)).size<need[i]+2))return null;
  // A small seeded generator (mulberry32) and a Fisher–Yates shuffle: the same week gives every visitor the same seven.
  const dealt=(list,seed)=>{
   let a=seed>>>0;const rnd=()=>{a=a+0x6D2B79F5|0;let v=Math.imul(a^a>>>15,1|a);v=v+Math.imul(v^v>>>7,61|v)^v;return((v^v>>>14)>>>0)/4294967296};
   const out=list.slice().sort((x,y)=>x.f.id<y.f.id?-1:1);
   for(let i=out.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[out[i],out[j]]=[out[j],out[i]]}
   return out;
  };
  const decks=[[],[],[]],turns=[0,0,0],late=[[],[],[]];let picks=[];
  for(let w=0;w<=week;w++){
   if(w)picks.forEach((p,b)=>{late[b]=late[b].concat(p).slice(-2*need[b])});
   picks=[[],[],[]];
   const taken=()=>picks.flat(),free=c=>taken().every(p=>p.f.record!==c.f.record&&p.land!==c.land&&arc(p.at,c.at)>=4);
   for(const b of [0,1,2]){
    for(let tries=0;picks[b].length<need[b]&&tries<4;tries++){
     for(let i=0;i<decks[b].length&&picks[b].length<need[b];)if(free(decks[b][i]))picks[b].push(decks[b].splice(i,1)[0]);else i++;
     if(picks[b].length<need[b]){
      // A new deck: the films of the last two weeks go to its foot, so none comes straight back.
      const deck=dealt(bands[b].filter(c=>!decks[b].includes(c)&&!picks[b].includes(c)),(b+1)*7919+turns[b]++);
      decks[b]=decks[b].concat(deck.filter(c=>!late[b].includes(c)),deck.filter(c=>late[b].includes(c)));
     }
    }
    if(picks[b].length<need[b])return null;
   }
  }
  // The seven take turns by band, so the programme travels; the band that opens turns with the week.
  const out=[];
  for(let i=0;out.length<7&&i<12;i++){const c=picks[(week+i)%3].shift();if(c)out.push({f:c.f,land:c.land})}
  return out.length===7?out:null;
 }
 let featured=null;
 try{featured=programme(programmeWeek)}catch(error){console.warn('Atlas programme unavailable',error)}
 featured||=handPicked;
 // ---- The reader ----
 // One still from each land that has a film under the theme, stored stills first. The order travels: it starts at the
 // northernmost land, goes to the nearest one not yet seen, and is then straightened (2-opt), so the globe turns gently.
 function readerReel(list,asked){
  const lands=new Map(),used=new Set();
  for(const {f} of list)if(imageFor(f))for(const a of refs(f).slice(0,1)){if(!lands.has(a.id))lands.set(a.id,[]);lands.get(a.id).push(f)}
  const stops=[...lands].map(([land,fs])=>{
   const free=fs.filter(f=>!used.has(imageFor(f))),f=fs.includes(asked)?asked:best(free.length?free:fs);
   used.add(imageFor(f));return {f,land,at:points.get(land)};
  });
  if(stops.length<2)return stops;
  const way=(a,b)=>d3.geoDistance(a.at,b.at),out=[stops.reduce((a,b)=>b.at[1]>a.at[1]?b:a)],left=new Set(stops);left.delete(out[0]);
  while(left.size){let near=null,d=Infinity;for(const s of left){const v=way(out.at(-1),s);if(v<d){d=v;near=s}}out.push(near);left.delete(near)}
  for(let pass=0,better=true;better&&pass<12;pass++){
   better=false;
   for(let i=1;i<out.length-1;i++)for(let j=i+1;j<out.length;j++){
    const a=out[i-1],b=out[i],c=out[j],d=out[j+1];
    if(way(a,c)+(d?way(b,d):0)<way(a,b)+(d?way(c,d):0)-1e-9){out.splice(i,j-i+1,...out.slice(i,j+1).reverse());better=true}
   }
  }
  return out.map(({f,land})=>({f,land}));
 }
 let readerWay=1;
 // The room version (25 Dec 2026), for a gallery, a library or a classroom: the reader alone, full screen and silent, with
 // one button. At the end of a theme the next begins, in the atlas's own order, so it can be left running. ?open=room
 const roomThemes=()=>Object.values(ATLAS_THEMES_1103.families).flat().filter(v=>(index.byTheme.get(v)||[]).length>11);
 let room=false,wake=null;
 const roomOpen=v=>{const q=new URLSearchParams();q.set('themes',JSON.stringify([v]));q.set('open','room');return q};
 const roomPlay=button('',()=>{document.documentElement.requestFullscreen?.().catch(()=>{});navigate(roomOpen(filter[0]||roomThemes()[0]))},'room-play');
 async function stayAwake(on){
  if(!on){wake?.release().catch(()=>{});wake=null;return}
  if(!wake)try{wake=await navigator.wakeLock?.request('screen');wake?.addEventListener('release',()=>{wake=null})}catch{}
 }
 function roomNext(){const all=roomThemes(),q=roomOpen(all[(all.indexOf(filter[0])+1)%all.length]);history.replaceState({...history.state,camera:null,credit:null},'','?'+q);route()}
 document.addEventListener('visibilitychange',()=>{if(room&&!document.hidden)stayAwake(true)});
 document.addEventListener('fullscreenchange',()=>{if(room&&!document.fullscreenElement&&reading)leaveReader()});
 const readerPlay=button('',()=>{const q=new URLSearchParams();q.set('themes',JSON.stringify(filter));for(const k of ['language','form','period','length'])if(params.has(k))q.set(k,params.get(k));q.set('open','reader');navigate(q)},'reader-play');
 const readerBar=make('div'),readerEnd=button('',()=>leaveReader(),'reader-end');
 readerBar.className='reader-bar';readerPlay.hidden=roomPlay.hidden=readerBar.hidden=readerEnd.hidden=true;
 $('.filter').after(readerPlay);$('.pstrip').after(readerBar);$('.player').append(roomPlay,readerEnd);
 function leaveReader(){
  if(room&&document.fullscreenElement){room=false;document.exitFullscreen().catch(()=>{})}
  room=false;stayAwake(false);host.removeAttribute('room');
  const q=new URLSearchParams(params),i=current();q.delete('open');if(i)q.set('film',i.f.id);
  // The theme's own view, at the film just read. Back then leads where it led before the reader.
  history.replaceState({...history.state,camera:null,credit:null},'','?'+q);route();$('.play').focus({preventScroll:true});
 }
 function readerStrip(){
  readerBar.replaceChildren(...films.map((i,n)=>{
   const b=button('',()=>{readerWay=films.indexOf(i)<selected?-1:1;select(films.indexOf(i),!room);readerWay=1});
   b.title=i.f.title+' · '+landName(i.land);b.setAttribute('aria-label',b.title);
   thumbnail(b,i.f);return b;
  }));
  readerBar.setAttribute('role','group');readerBar.setAttribute('aria-label',term);
 }
 function markFrame(){
  const at=readerBar.children[selected];if(!at)return;
  for(const b of readerBar.children)b.setAttribute('aria-pressed',b===at);
  readerBar.scrollTo({left:at.offsetLeft-(readerBar.clientWidth-at.offsetWidth)/2,behavior:motion.matches?'auto':'smooth'});
 }
 // A still that does not load leaves the reel, so the reader never stops on an empty frame.
 function dropFrame(i){
  const n=films.indexOf(i);if(n<0||films.length<3){layout();return}
  films.splice(n,1);trip.splice(n,1);readerBar.children[n]?.remove();
  select(n%films.length);
 }
 const LINE='http://www.w3.org/2000/svg';
 function paintTrip(part){
  const path=routePath,ahead=trip.slice(Math.max(0,selected-1)),done=trip.slice(0,Math.max(1,selected));
  const add=(cls,coordinates)=>{if(coordinates.length<2)return;const d=path({type:'LineString',coordinates});if(!d)return;const p=document.createElementNS(LINE,'path');p.setAttribute('class',cls);p.setAttribute('d',d);ties.append(p)};
  ties.replaceChildren();add('trip-ahead',ahead);add('trip',done);
  if(selected){const a=trip[selected-1],b=trip[selected];add('trip',[a,d3.geoInterpolate(a,b)(part/2),part<1?d3.geoInterpolate(a,b)(part):b])}
 }
 function stopGlide(){if(glide){cancelAnimationFrame(glide);glide=null;frame.classList.remove('gliding')}}
 function glideTo(from,to){
  stopGlide();
  const a=[lon,lat],b=points.get(to);if(!b)return;
  if(motion.matches||document.hidden||d3.geoDistance(a,b)<.004){[lon,lat]=b;draw();return}
  const at=d3.geoInterpolate(a,b),span=Math.min(2400,1100+d3.geoDistance(a,b)*1500),t0=performance.now();
  frame.classList.add('gliding');
  const step=now=>{
   const u=Math.min(1,(now-t0)/span),e=u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2;
   [lon,lat]=at(e);
   if(u>=1){glide=null;frame.classList.remove('gliding');[lon,lat]=b;draw();remember();return}
   aim().translate([cx,cy]).scale(r);land(false);paintTrip(e);
   glide=requestAnimationFrame(step);
  };
  glide=requestAnimationFrame(step);
 }
 function data(f){
  if(catalogue.has(f.id))return catalogue.get(f.id);
  const meta=editor.globeMetadata(f)||{row:{},t:editor.terms(f),l:[],routes:[]},row=meta.row;
  // The page the affiliation is cited to: the first that is not Wikipedia, which never stands alone (25 Dec 2026).
  const cited=[1,2,3].map(n=>safe(row['source_'+n+'_url'])).filter(Boolean);
  const source=cited.find(u=>!/(^|\.)(wikipedia|wikidata|wikiwand)\./.test(u.hostname))||cited[0];
  const routes=editor.globeViewingRoutes(f).filter(r=>safe(r.url));
  const watch=viewing(routes);
  const description=[f.year,row.runtime_min&&row.runtime_min+' min',row.medium&&row.medium!=='Film'?row.medium:meta.f].filter(Boolean).join(' · ');
  const item={meta,source,routes,watch,description,themesFrom:themeSource(f,meta,source)};catalogue.set(f.id,item);return item;
 }
 function imageFor(f){
  if(!photos.has(f.id))photos.set(f.id,editor.sourceImage(f)||'');
  const src=photos.get(f.id);return failed.has(src)?'':src;
 }
 function best(list){
  let remote=null;
  for(const f of list){const src=imageFor(f);if(!src)continue;if(!/^https?:/i.test(src))return f;remote??=f}
  return remote||list[0];
 }
 function button(label,fn,cls=''){
  const b=make('button',label);b.type='button';b.className=cls;b.onclick=fn;if(label==='×')b.setAttribute('aria-label',t('Close'));return b;
 }
 const link=(label,href)=>{const a=make('a',label);a.href=href;return a};
 const external=(label,href)=>{const a=link(label,href);a.target='_blank';a.rel='noopener';return a};
 const groupByLand=list=>{
  const groups=new Map();
  for(const f of list)for(const a of refs(f)){
   if(!groups.has(a.id))groups.set(a.id,[]);
   groups.get(a.id).push(f);
  }
  return groups;
 };
 const allGroups=groupByLand(index.films);
 // Parts of the world the Atlas has not reached yet, each named once at its middle.
 // The note goes by itself once five lands there have films (25 Dec 2026): boxes are west, south, east, north.
 const reached=([w,s,e,n])=>[...allGroups.keys()].filter(id=>{const p=points.get(id);return p&&p[0]>=w&&p[0]<=e&&p[1]>=s&&p[1]<=n}).length>=5;
 const soon=[['Asia',[92,40],[60,-11,180,78]],['Africa',[20,5],[-18,-35,52,37]],['Australia',[134,-25],[112,-45,155,-9]],['Europe',[16,50],[-25,37,45,72]]].filter(([,,box])=>!reached(box)).map(([name,coord])=>{
  const el=make('p');el.className='soon';el.append(make('b',name),make('em','Under construction'));return {name,coord,el};
 });
 const places=[...new Set([...featured.map(i=>i.land),...preferred,...points.keys()])].filter(id=>points.has(id)&&landName(id)).map(id=>{
  const title=landName(id),el=make('a');el.href=url('land',id);el.dataset.land=id;
  const caption=make('span');name(caption,title);el.append(caption);
  return {id,coord:points.get(id),title,el,caption,feature:featured.find(v=>v.land===id)?.f};
 });
 const drawer=$('.drawer'),article=$('article'),base=new URL('./',location.href);
 let params,films=featured,groups=allGroups,selected=0,serial=0,playing=false,initial=false,full=false,mode='',scope='',primary='',filter=[],term='',searchText='',detail=false,credits=[],detailsURL='';
 let narrow=false,lon=-92,lat=13,rad=1,scale=1,cx=460,cy=402,r=458,raf,timer,drag,pinch,moveTimer,photoTimer;
 let tween=null,citedGroups=new Map();
 // Connect's tasks: each is a state of the one panel, and Escape steps back to its menu.
 // The reader (23 Dec 2026): a theme plays as silent stills, one from each land, in an order that travels.
 let reading=false,glide=null,trip=[];
 let seek='',task='',picked=[],batchTheme='',trail=null,crossed=[],roam=false,inking=null,playAt=0,playFilm=null,note='';
 const pointers=new Map();
 const still=make('img');still.alt='';still.draggable=false;
 const current=()=>films[selected];
 // Keep the program drawer mounted while browsing. No URL or camera change.
 const gallery=make('section');
 gallery.className='drawer land-gallery';
 let galleryLand='';
 const galleryKey=f=>workOf(f);
 function markGallery(){
  for(const el of labels.children)el.classList.toggle('browsing',el.dataset.land===galleryLand);
 }
 function programItems(c,thread){
  const ids=new Set(c.items.map(x=>x.id));
  return [...new Set([...(thread?.items||[]),...ids])].filter(id=>ids.has(id)).map(id=>byID.get(id)).filter(Boolean);
 }
 // The filmstrip and comparison stay available in every Connect view.
 const dock=make('section'),strip=make('div'),summary=make('button'),composer=make('section'),feedback=make('div');
 const programButton=button('',returnToProgram,'program-link');
 const clearButton=button('',askClear,'clear-program'),confirmClear=make('dialog');
 const question=make('p'),cancelClear=button('',()=>confirmClear.close()),yesClear=button('',clearProgram,'filled');
 const choices=make('div');
 question.id='clear-question';choices.className='ways';cancelClear.autofocus=true;
 confirmClear.className='clear-dialog';confirmClear.setAttribute('aria-labelledby',question.id);
 choices.append(cancelClear,yesClear);confirmClear.append(question,choices);root.append(confirmClear);
 function askClear(){
  question.textContent=t('Clear every film and connection?');
  cancelClear.textContent=t('Cancel');yesClear.textContent=t('Yes, clear');
  confirmClear.showModal();
 }
 function clearProgram(){
  confirmClear.close();
  const draft=editing,batch=picked,hadProgram=store.current().items.length>0;
  if(hadProgram)store.clear();
  removal={draft,batch,hadProgram};
  task='';playFilm=null;primary='';picked=[];trail=null;crossed=[];roam=false;
  seek='';editing=null;note='';clearTimeout(debounce);
  refresh();undoButton.focus({preventScroll:true});
 }
 const undoButton=button('',undoRemoval,'undo-film');
 const hint=make('small'),programInfo=make('div'),panelBar=make('div'),panelName=make('h1');
 let removal=null,editing=null,markCards=null,orderDrag=null;
 dock.className='program-dock';strip.className='program-strip';programInfo.className='program-info';
 summary.className='pair-summary';summary.type='button';summary.setAttribute('aria-expanded','false');
 composer.className='drawer pair-editor';panelBar.className='pair-head';feedback.className='program-feedback';
 feedback.setAttribute('role','status');
 dock.hidden=composer.hidden=true;
 const pageBack=button('',exitEditor,'pair-back'),pageBody=make('div');
 pageBody.className='pair-body';panelName.id='pair-title';panelName.tabIndex=-1;
 composer.setAttribute('aria-labelledby',panelName.id);
 panelBar.append(ribbon(),panelName);pageBody.append(pageBack,panelBar);composer.append(pageBody);
 const actions=make('div');actions.className='program-actions';actions.append(clearButton,undoButton);
 programInfo.append(programButton,hint,actions);
 dock.append(programInfo,strip,summary);root.append(dock,feedback);
 function announce(text,quiet=false){
  feedback.classList.toggle('quiet',quiet);feedback.textContent=text;
  clearTimeout(announce.timer);announce.timer=setTimeout(()=>feedback.textContent='',2400);
 }
 // The ribbon opens a page in the current document. Leave the map and
 // gallery mounted so browser Back returns to the exact place in the program.
 function ribbon(){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  const path=document.createElementNS(svg.namespaceURI,'path');
  svg.setAttribute('viewBox','0 0 24 28');svg.setAttribute('aria-hidden','true');
  svg.setAttribute('class','bookmark-ribbon');
  path.setAttribute('d','M4 3.5A1.5 1.5 0 0 1 5.5 2h13A1.5 1.5 0 0 1 20 3.5V25l-8-5.5L4 25Z');
  svg.append(path);return svg;
 }
 let originPage='';
 function hideEditor(){
  if(composer.hidden)return;
  composer.hidden=true;composer.remove();frame.inert=false;
  host.removeAttribute('connecting');summary.setAttribute('aria-expanded','false');
  titleNow();
 }
 function exitEditor(){
  if(composer.hidden)return;
  hideEditor();
  if(history.state?.connectionPage)history.back();
  else{
   const url=new URL(location.href);url.searchParams.delete('open');
   history.replaceState(history.state,'',url);params.delete('open');
  }
  if(!summary.disabled)summary.focus({preventScroll:true});
 }
 function openEditor(push=false){
  if(summary.disabled||!composer.hidden)return;
  popup();preview(null);
  if(push){
   remember();originPage=location.href;
   const url=new URL(location.href);url.searchParams.set('open','connection');
   history.pushState({...history.state,connectionPage:true},'',url);
  }
  frame.inert=true;host.setAttribute('connecting','');
  root.append(composer);composer.hidden=false;
  summary.setAttribute('aria-expanded','true');
  document.title=t('Say how they meet')+' · Indigenous Cinema Atlas';
  composer.scrollTop=0;panelName.focus({preventScroll:true});
 }
 summary.onclick=()=>composer.hidden?openEditor(true):exitEditor();
 // The first tap after a touch reorder can end without a browser-generated click.
 // Activate once on a stationary tap. Leave panning, zooming and keyboard clicks alone.
 let ribbonTouch=null;
 summary.ontouchstart=e=>{ribbonTouch=e.touches.length===1?e.touches[0]:null};
 summary.ontouchcancel=()=>{ribbonTouch=null};
 summary.addEventListener('touchend',e=>{
  const start=ribbonTouch,end=e.changedTouches[0];ribbonTouch=null;
  if(!start||!end||start.identifier!==end.identifier||e.touches.length||!e.cancelable||summary.disabled)return;
  if(Math.hypot(end.clientX-start.clientX,end.clientY-start.clientY)>8)return;
  e.preventDefault();summary.click();
 },{passive:false});
 function followHistory(){
  if(originPage&&mode==='collection'){
   if(location.href===originPage){
    hideEditor();
    if(!summary.disabled)summary.focus({preventScroll:true});
    return;
   }
   const url=new URL(originPage);url.searchParams.set('open','connection');
   if(history.state?.connectionPage&&location.href===url.href&&!summary.disabled){
    openEditor();return;
   }
  }
  route();
 }
 function returnToProgram(){
  exitEditor();
  if(full){cancelZoom();full=false;resize();draw()}
  if(task)leave();
  closeGallery();drawer.scrollTop=0;
 }
 function closeGallery(){
  galleryLand='';markCards=null;gallery.remove();gallery.replaceChildren();drawer.hidden=false;
  markGallery();
  const heading=drawer.querySelector('h2')||drawer;
  heading.tabIndex=-1;heading.focus({preventScroll:true});
  if(narrow)frame.scrollTop=Math.max(0,mapH-40);
 }
 // Only the immediately preceding removal can be undone. The editor records
 // the whole transaction, including notes, thread order, pins and links.
 store.subscribe(()=>{removal=null;undoButton.hidden=true});
 function removeFilm(f){
  const draft=editing;
  store.remove(f.id);removal={f,draft};note='';refresh();
  announce(t('Removed')+' · '+f.title);
 }
 function undoRemoval(){
  if(!removal)return;
  const {f,draft,batch,hadProgram}=removal;
  if(f||hadProgram)editor.undo();
  if(batch?.length){picked=batch;task='theme'}
  removal=null;editing=draft;refresh();
  announce(t('Restored')+' · '+(f?f.title:t('Program')));
 }
 function moveFilm(id,target){
  const thread=store.activeThread(),from=thread.items.indexOf(id),to=thread.items.indexOf(target);
  if(from<0||to<0||from===to||!store.reorderThread(thread.id,from,to))return;
  refresh();
  const tile=[...strip.children].find(el=>el.dataset.id===id);
  tile?.querySelector('.reorder')?.focus({preventScroll:true});
  tile?.scrollIntoView({block:'nearest',inline:'nearest'});
  announce(byID.get(id).title+' · '+(to+1));
 }
 function reorderControls(tile,grip,id){
  grip.onkeydown=e=>{
   if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
   e.preventDefault();e.stopPropagation();
   moveFilm(id,(e.key==='ArrowLeft'?tile.previousElementSibling:tile.nextElementSibling)?.dataset.id);
  };
  grip.onpointerdown=e=>{
   if(e.button!==0||orderDrag)return;
   e.preventDefault();grip.setPointerCapture(e.pointerId);
   // A swipe through a long program must never change its viewing order.
   const swipe=e.pointerType==='touch';
   const d=orderDrag={pointer:e.pointerId,start:e.clientX,offset:strip.scrollLeft,tile,swipe};
   if(swipe)d.hold=setTimeout(()=>{
    if(orderDrag!==d||d.browsing)return;
    d.swipe=false;tile.classList.add('held');
   },320);
  };
  grip.onpointermove=e=>{
   const d=orderDrag;
   if(!d||d.pointer!==e.pointerId||d.tile!==tile)return;
   if(!d.active&&!d.browsing&&Math.abs(e.clientX-d.start)<5)return;
   if(d.swipe){
    clearTimeout(d.hold);d.browsing=true;
    strip.scrollLeft=d.offset+d.start-e.clientX;return;
   }
   d.active=true;tile.classList.add('moving');
   const rect=strip.getBoundingClientRect();
   if(e.clientX<rect.left+22)strip.scrollLeft-=14;
   if(e.clientX>rect.right-22)strip.scrollLeft+=14;
   tile.style.transform='translateX('+(e.clientX-d.start+strip.scrollLeft-d.offset)+'px)';
   let distance=Infinity,target=null;
   for(const el of strip.children){
    const dx=Math.abs(rect.left+el.offsetLeft-strip.scrollLeft+el.offsetWidth/2-e.clientX);
    if(dx<distance){target=el;distance=dx}
   }
   d.target?.classList.remove('drop');d.target=target;
   if(target!==tile)target?.classList.add('drop');
  };
  grip.onpointerup=grip.onpointercancel=grip.onlostpointercapture=e=>{
   const d=orderDrag;
   if(!d||d.pointer!==e.pointerId||d.tile!==tile)return;
   clearTimeout(d.hold);orderDrag=null;tile.style.transform='';tile.classList.remove('moving','held');d.target?.classList.remove('drop');
   if(e.type==='pointerup'&&d.active)moveFilm(id,d.target?.dataset.id);
  };
 }
 function renderStrip(items,thread){
  const changed=dock.hidden;
  dock.hidden=false;host.setAttribute('program',items.length===0?'empty':items.length===1?'single':'multiple');
  clearButton.textContent=t('Clear');clearButton.disabled=!store.current().items.length&&!picked.length;
  dock.setAttribute('aria-label',t('Program'));
  programButton.textContent=t('Program')+' ('+items.length+')';
  hint.textContent=t('Drag to reorder');hint.hidden=items.length<2||!!removal;
  undoButton.hidden=!removal;undoButton.textContent='↶ '+t('Undo');
  if(removal)undoButton.title=t('Undo')+' · '+(removal.f?.title||t('Program'));
  panelName.textContent=t('Say how they meet');pageBack.textContent='← '+t('Back');
  summary.disabled=items.length<2;
  if(summary.disabled){
   summary.classList.remove('linked');summary.replaceChildren(ribbon());
   summary.title=t(items.length?'Add a second film.':'Add a film');
   summary.setAttribute('aria-label',t('Say how they meet')+' · '+summary.title);
  }
  const previous=strip.scrollLeft,grew=items.length>strip.childElementCount;
  const members=new Set(thread?.items);
  orderDrag=null;strip.replaceChildren();
  for(const [i,f] of items.entries()){
   const tile=make('div'),grip=make('button'),art=make('span'),name=make('span',f.title);
   tile.className='program-tile';tile.dataset.id=f.id;
   art.className='tile-art';name.className='tile-title';grip.className='reorder';grip.type='button';
   thumbnail(art,f);art.append(make('small',String(i+1)));
   grip.title=f.title+' · '+t(narrow?'Swipe to browse. Hold and drag to reorder.':'Drag to reorder');
   grip.setAttribute('aria-label',grip.title);grip.setAttribute('aria-keyshortcuts','ArrowLeft ArrowRight');
   grip.append(art);
   if(items.length>1&&members.has(f.id))reorderControls(tile,grip,f.id);
   else grip.disabled=true;
   const remove=button('×',()=>removeFilm(f),'tile-remove');
   remove.title=t('Remove')+' · '+f.title;remove.setAttribute('aria-label',remove.title);
   tile.append(grip,name,remove);strip.append(tile);
  }
  if(!items.length)strip.append(make('span',t('Choose a name on the globe to add films.')));
  strip.scrollLeft=grew?strip.scrollWidth:previous;
  if(changed){resize();draw()}
 }
 function pairLinks(a,b){
  return store.current().links.filter(edge=>
   (edge.source===a&&edge.target===b)||(edge.source===b&&edge.target===a));
 }
 // The strip says in words what the two chosen films share, and names its button (25 Dec 2026).
 function displayPair(items,a,b){
  const p=byID.get(a.value),q=byID.get(b.value),same=p===q,found=same?[]:reasons(p,q),joined=!same&&pairLinks(a.value,b.value).length>0;
  const caption=make('span',same?t('Say how they meet'):say('pair',a.selectedIndex+1,b.selectedIndex+1,found.length>0));
  const names=make('strong',same?t('Choose two different films.'):found.map(r=>r.name).join(' · ')||t(bridges(p,q,1).length?'A third film can join them.':'Say how they meet.'));
  const action=make('span');action.className='ribbon-action';action.append(ribbon(),make('span',t(joined?'Connected':'Connect')));
  summary.classList.toggle('linked',joined);
  summary.replaceChildren(caption,names,action);
  summary.title=t('Say how they meet')+' · '+items[a.selectedIndex].title+' + '+items[b.selectedIndex].title;
  summary.setAttribute('aria-label',summary.title+' · '+names.textContent);
 }
 const rank=f=>{const src=imageFor(f);return !src?0:/^https?:/i.test(src)?1:2};
 function themeMenu(value,change){
  const select=make('select');select.className='theme-select';
  select.setAttribute('aria-label',t('Choose by theme'));
  if(!value)select.add(new Option(t('Choose by theme'),''));
  for(const [group,themes] of Object.entries(ATLAS_THEMES_1103.families)){
   const opt=make('optgroup');opt.label=t(AtlasI18n.family(group));
   for(const theme of themes)if(index.byTheme.get(theme)?.some(f=>refs(f).length))opt.append(new Option(theme,theme));
   if(opt.children.length)select.append(opt);
  }
  if(value)select.value=value;
  select.onchange=()=>{if(select.value)change(select.value)};
  return select;
 }
 function openGallery(id,theme=''){
  const films=theme?(index.byTheme.get(theme)||[]).map(f=>byID.get(f.id)).filter(f=>f&&refs(f).length)
   :groups.get(id)||citedGroups.get(id);
  if(!films?.length)return;
  if(task==='play')leave();
  exitEditor();preview(null);popup();
  if(full){cancelZoom();full=false;resize();draw()}
  galleryLand=id;markGallery();
  const works=new Map();
  for(const f of films){
   const key=galleryKey(f);
   if(!works.has(key))works.set(key,{f,makers:new Set()});
   const work=works.get(key);
   if(f.maker)work.makers.add(f.maker);
   if(rank(f)>rank(work.f))work.f=f;
  }
  const list=[...works.values()].sort((a,b)=>rank(b.f)-rank(a.f));
  drawer.hidden=true;drawer.after(gallery);gallery.replaceChildren();gallery.scrollTop=0;
  const header=make('div'),title=theme?themeMenu(theme,next=>openGallery('',next)):make('h2');
  header.className='gallery-head';
  header.append(button('↑ '+t('Globe'),()=>{frame.scrollTop=0},'gallery-globe'),button('← '+t('Program'),returnToProgram,'gallery-program'));
  if(!theme){title.tabIndex=-1;name(title,landName(id))}
  gallery.setAttribute('aria-label',theme||landName(id));
  const grid=make('div'),count=make('p');
  grid.className='land-grid';count.className='note';
  gallery.append(header,title,count);
  const selected=new Map(),cards=new Map();
  markCards=()=>{
   selected.clear();
   for(const f of programItems(store.current(),store.activeThread()))selected.set(galleryKey(f),f);
   for(const mark of cards.values())mark();
  };
  markCards();
  const search=make('input');search.type='search';search.placeholder=t('Films')+', '+t('Filmmakers').toLowerCase();
  search.setAttribute('aria-label',search.placeholder);
  if(list.length>12)gallery.append(search);
  const more=button(t('More')+' ↓',appendBatch,'more');
  gallery.append(grid,more);
  let matches=[],n=0;
  function appendBatch(){
   const start=n;
   for(const {f,makers} of matches.slice(start,start+(theme?6:24))){
    const card=button('',add,'land-film'),art=make('span'),badge=make('span');
    art.className='land-art';badge.className='land-badge';badge.setAttribute('aria-hidden','true');
    thumbnail(art,f);art.append(badge);
    const credit=[...makers,f.year].filter(Boolean).join(' · ');
    card.append(art,make('strong',f.title),make('small',credit));
    function mark(){
     const added=selected.has(galleryKey(f));
     badge.textContent=added?'✓':'+';
     card.setAttribute('aria-pressed',String(added));card.title=t(added?'Remove':'Add a film');
     card.setAttribute('aria-label',card.title+' · '+f.title+' · '+credit);
    }
    function add(){
     const existing=selected.get(galleryKey(f));
     if(existing){removeFilm(existing);return}
     if(!editor.globeCollect(f,id||refs(f)[0]?.id)){announce(t('Could not cite'));return}
     seek='';note='';clearTimeout(debounce);refresh();
     announce(t('Cited')+' · '+f.title,true);
    }
    cards.set(card,mark);mark();grid.append(card);n++;
   }
   more.hidden=n>=matches.length;
   if(start)grid.children[start]?.focus({preventScroll:true});
  }
  function filterList(){
   const q=fold(search.value.trim());
   matches=q?list.filter(({f,makers})=>fold([f.title,...makers,f.year].join(' ')).includes(q)):list;
   count.textContent=matches.length?plural(matches.length,'film'):t('No matches');
   n=0;cards.clear();grid.replaceChildren();appendBatch();
  }
  search.oninput=filterList;filterList();title.focus({preventScroll:true});
  if(narrow)frame.scrollTop=Math.max(0,mapH-Math.min(160,frame.clientHeight*.19));
 }
 function marker(p,f,large){
  const el=p.el;
  if(!el.classList.contains('pin')){
   const pin=make('button');pin.className='pin';pin.dataset.land=p.id;
   pin.append(p.caption);el.replaceWith(pin);p.el=pin;
  }
  const b=p.el,active=large||p.id===primary;
  b.setAttribute('aria-pressed',active);b.setAttribute('aria-label',p.title+' · '+f.title);
  if(mode==='collection')b.setAttribute('aria-label',p.title+' · '+t('Films'));
  b.onclick=()=>mode==='collection'?openGallery(p.id):choose(p.id,f);
  b.classList.toggle('current',!!large);
  if(large&&still.getAttribute('src')){b.querySelector('.preview')?.remove();if(!b.contains(still))b.append(still)}
  else if(b.contains(still))still.remove();
 }
 function plain(p){
  const browse=mode==='collection';
  if(browse?p.el.classList.contains('land-button'):p.el.tagName==='A')return;
  const a=browse?button('',()=>openGallery(p.id),'land-button'):link('',url('land',p.id));a.dataset.land=p.id;a.append(p.caption);p.el.replaceWith(a);p.el=a;
 }
 function addPhoto(p,f){
  const media=imageFor(f),src=smallCopy(media||'');if(!src)return;
  let img=p.el.querySelector('img.preview');
  if(img&&img.getAttribute('src')===src)return;
  img?.remove();img=make('img');img.className='preview';img.alt='';img.draggable=false;
  img.onerror=()=>{failed.add(media);img.remove();clearTimeout(photoTimer);photoTimer=setTimeout(layout,65)};
  img.onload=()=>img.classList.add('ready');img.src=src;p.el.append(img);
 }
 const hover=make('div');hover.className='hover';hover.hidden=true;map.append(hover);
 function preview(el){
  hover.hidden=true;
  hover.replaceChildren();if(!el||el.querySelector('img')||drag||tween)return;
  const group=groups.get(el.dataset.land);if(!group?.length)return;
  const item=(initial&&featured.find(i=>i.land===el.dataset.land)?.f)||best(group);
  const src=imageFor(item);if(!src)return;
  const img=make('img');img.alt='';img.src=src;
  img.onload=()=>{if(hover.contains(img))hover.hidden=false};
  img.onerror=()=>{failed.add(src);if(hover.contains(img))hover.hidden=true};
  const x=el.offsetLeft,y=el.offsetTop;
  hover.style.left=Math.max(4,Math.min(cx*2-156,x-76))+'px';
  hover.style.top=(y>185?y-138:y+44)+'px';
  hover.replaceChildren(img,make('span',item.title));
 }
 labels.addEventListener('pointerover',e=>{
  const el=e.target.closest('[data-land]');if(el&&!el.contains(e.relatedTarget))preview(el);
 });
 labels.addEventListener('pointerout',e=>{if(!e.target.closest('[data-land]')?.contains(e.relatedTarget))preview(null)});
 labels.addEventListener('focusin',e=>preview(e.target.closest('[data-land]')));
 labels.addEventListener('focusout',()=>{hover.hidden=true});
 // A program follows film IDs, even when several credits share a land.
 // Build this once per edit, independently of the visible captions and filters.
 let programRoutes=[];
 const routePath=d3.geoPath(proj);
 function collectRoutes(c,locations){
  const linked=new Set(),routes=new Map();
  const pair=(a,b)=>JSON.stringify(a<b?[a,b]:[b,a]);
  function include(from,to,explicit){
   const a=locations.get(from),b=locations.get(to);
   if(!a||!b||from===to)return;
   if(explicit)linked.add(pair(from,to));
   else if(linked.has(pair(from,to)))return;
   const key=pair(a,b);
   if(!routes.has(key))routes.set(key,{coordinates:[points.get(a),points.get(b)],type:'LineString'});
   routes.get(key)[explicit?'solid':'dashed']=true;
  }
  for(const edge of c.links)include(edge.source,edge.target,true);
  const items=programItems(c,store.activeThread());
  for(let i=1;i<items.length;i++)include(items[i-1].id,items[i].id,false);
  programRoutes=[...routes.values()];
 }
 function paintRoutes(){
  const paths=document.createDocumentFragment(),center=[lon,lat];
  const append=(cls,d)=>{
   if(!d)return;
   const line=document.createElementNS('http://www.w3.org/2000/svg','path');
   line.setAttribute('class',cls);line.setAttribute('d',d);paths.append(line);
  };
  for(const route of programRoutes){
   const [a,b]=route.coordinates;
   const front=d3.geoDistance(center,a)<Math.PI/2&&d3.geoDistance(center,b)<Math.PI/2;
   // The geographic projection clips the arc at the horizon. The map clips
   // the viewport, so losing an offscreen label never erases the visible leg.
   const arc=routePath(route);
   if(!front&&!arc)continue;
   const [x,y]=proj(a),[u,v]=proj(b),dx=u-x,dy=v-y,len=Math.hypot(dx,dy);
   function path(second){
    if(!front)return arc;
    // A short loop is legible at one pin without inventing a second location.
    if(len<2){
     const w=(x<cx?1:-1)*(second?-1:1)*(narrow?32:43);
     return 'M'+x+','+y+'c'+w+',-20 '+w+',20 0,0';
    }
    // Bow short legs out from under pins. Separate an explicit link from
    // another film pair following the same route.
    const bend=Math.max(0,1-len/100)*(narrow?40:58);
    if(!second&&!bend)return arc;
    const offset=second?-bend-20:bend;
    return 'M'+x+','+y+'Q'+((x+u)/2-dy*offset/len)+','+((y+v)/2+dx*offset/len)+' '+u+','+v;
   }
   if(route.solid)append('connection-line',path(false));
   if(route.dashed)append('sequence-line',path(route.solid));
  }
  ties.replaceChildren(paths);
  paintTrail();
 }
 function layout(){
  if(tween)return;
  hover.replaceChildren();hover.hidden=true;
  const bounds=[],kept=new Set(),pictured=new Set(),zoomed=rad>1.10,connected=mode==='collection';
  // Keep film stills off the routes. Sample actual projected curves only
  // on the label layout pass, never on each animation frame of a zoom.
  const avoid=[];
  if(connected){
   paintRoutes();
   for(const path of ties.children){
    const length=path.getTotalLength();
    if(avoid.length>=2000)break;
    for(let d=0;d<length;d+=Math.max(10,length/96)){
     const {x,y}=path.getPointAtLength(d);
     if(x>=0&&x<=mapW&&y>=0&&y<=mapH)avoid.push([x,y]);
    }
   }
  }
  const list=[];
  for(const p of places){
   const fs=groups.get(p.id)||citedGroups.get(p.id);
   if(!fs?.length||d3.geoDistance([lon,lat],p.coord)>=Math.PI/2)continue;
   const [x,y]=proj(p.coord);
   if(x<7||x>2*cx-7||y<(narrow?7:47)||y>2*cy-7)continue;
   if(r>rest()*1.02&&Math.hypot(x-cx,y-cy)>rest()-12)continue;
   const active=p.id===primary,mine=connected?citedGroups.get(p.id):null;
   const f=active?(task==='play'&&playFilm?playFilm:current()?.f):mine?best(mine):(initial&&!connected&&p.feature)||best(fs);
   if(!f)continue;
   const media=connected&&!mine?'':imageFor(f);
   const priority=active||mine?0:initial&&!connected&&p.feature?1:media&&!media.startsWith('http')?2:media?3:4;
   list.push({p,x,y,active,f,media,priority,mine:!!mine});
  }
  const crowd=connected&&citedGroups.size>12;
  const maxPhotos=narrow?(connected?6:Math.min(4,Math.floor(2*Math.min(rad,2.3)))):connected?(crowd?8:28):Math.min(full?14:8,Math.floor((full?8:4)*Math.min(rad,2.3)));
  let count=0;
  const collides=([l,t,h,b])=>bounds.some(q=>q[2]+4>l&&q[0]-4<h&&q[3]+4>t&&q[1]-4<b);
  const side=3,rim=rest()-7,round=r>rest()*1.02;
  const within=([l,t,h,b])=>!round||Math.max(Math.hypot(l-cx,t-cy),Math.hypot(h-cx,t-cy),Math.hypot(l-cx,b-cy),Math.hypot(h-cx,b-cy))<rim;
  const fits=([l,t,h,b])=>within([l,t,h,b])&&l>side&&h<cx*2-side&&t>(narrow||cinema?4:44)&&b<cy*2-5&&(cinema||!(narrow?l<178&&t<58:l<253&&t<76)&&!(narrow?l<292&&b>cy*2-60:l<413&&b>cy*2-72));
  if(zoomed||connected||!initial)list.sort((a,b)=>a.priority-b.priority);
  else list.sort((a,b)=>Number(b.active)-Number(a.active)||Number(!!b.p.feature)-Number(!!a.p.feature));
  const photoMode=zoomed||connected||!!term||full||!!searchText;
  for(const point of list){
   const {p,x,y,active,mine}=point,feat=initial&&!connected&&!!p.feature;
   let {f,media}=point;
   if(!active&&!mine&&photoMode&&media&&pictured.has(media)){
    const alternatives=groups.get(p.id).filter(other=>!pictured.has(imageFor(other)));
    f=best(alternatives)||f;media=imageFor(f);
    if(pictured.has(media))media='';
   }
   if(kept.size>=(full?78:cinema?10:narrow?18:44)*Math.min(rad,2.3))break;
   const large=active&&!!still.getAttribute('src');
   const pin=active||mine||feat||photoMode&&!!media&&count<maxPhotos;
   if(pin)marker(p,f,large);else plain(p);
   const el=p.el;if(!el.isConnected)labels.append(el);
   const w=p.caption.offsetWidth,h=p.caption.offsetHeight;
   // At rest the seven films of the opening programme stand on their lands as small stills (19 Dec 2026).
   const resting=feat&&!photoMode&&!active&&!cinema;
   let photo=!!(pin&&media&&!large&&(photoMode?count<maxPhotos:resting&&count<(narrow?3:6)));
   const low=y+h+13>cy*2-4;
   const wide=large?(narrow?52:70):resting?(narrow?32:42):(narrow?40:56),ph=large?(narrow?58:79):resting?(narrow?36:47):(narrow?45:63);
   const above=y-ph-13>(narrow?6:46);
   let top=above?y-ph-13-(low?h+10:0):y+h+15;
   const px=Math.min(cx*2-wide-side-2,Math.max(wide+side+2,x));
   const box=[px-wide,top,px+wide,top+ph];
   if(photo&&mine&&avoid.length){
    // Try the other side of the pin before falling back to hover preview.
    const choices=[top,above?y+h+15:y-ph-13-h-10];
    const bestTop=choices.find(t=>{
     const rect=[px-wide,t,px+wide,t+ph];
     return fits(rect)&&!collides(rect)&&!avoid.some(([x,y])=>x>rect[0]-2&&x<rect[2]+2&&y>t-2&&y<t+ph+2);
    });
    if(bestTop==null)photo=false;
    else{top=bestTop;box[1]=top;box[3]=top+ph}
   }else if(photo&&(!fits(box)||collides(box)))photo=false;
   const important=active||mine&&!crowd||(feat&&!photoMode);
   if(!important&&!photo&&pin)plain(p);
   const node=p.el;
   if(!node.isConnected)labels.append(node);
   // A cited or chosen land's name looks for clear ground first, and takes its own place if there is none.
   const options=important?[[0,0],[0,22],[0,-22],[0,46],[0,-46],[0,68],[0,-68],[84,12],[-84,12],[0,0]]:photo?[[0,0]]:[[0,0],[0,-18],[0,18],[-28,0],[28,0],[-35,-16],[35,16],[0,35]];
   let placed=false;
   for(const [turn,[dx,dy]] of options.entries()){
    const left=Math.min(cx*2-w-side-2,Math.max(side+2,x+dx-w/2));
    const ty=y+dy+(important||photo?(low?-h-10:6):-h/2);
    const rect=[left,ty,left+w,ty+h+2];
    const blocked=!fits(rect)||collides(rect)||(!photo&&Math.hypot(left+w/2-cx,ty-cy)>r-13);
    if(blocked&&!(important&&turn===options.length-1))continue;
    if(large||photo){bounds.push(box);pictured.add(media)}
    if(photo){addPhoto(p,f);count++;node.querySelector('.preview')?.classList.toggle('rest',resting)}else node.querySelector('.preview')?.remove();
    bounds.push(rect);kept.add(node);placed=true;
    node.classList.toggle('browsing',galleryLand===p.id);node.classList.toggle('in-program',mine);
    node.style.left=x+'px';node.style.top=y+'px';
    p.caption.style.left=left-x+'px';p.caption.style.top=ty-y+'px';
    const image=node.querySelector('img');
    if(image){image.style.top=top-y+'px';image.style.left=px-x-wide+'px'}
    node.title=photo?f.title+' · '+f.maker:p.title;
    break;
   }
   if(!placed)node.remove();
  }
  // Asia, Africa, Australia and Europe are under construction (John, 19 Dec 2026): a quiet note on each, seen only when the
  // globe is turned to it and kept clear of the rim. Not a control, and no film or land hangs from it.
  for(const n of soon){
   if(d3.geoDistance([lon,lat],n.coord)>=1.2)continue;
   const [x,y]=proj(n.coord);
   if(x<70||x>2*cx-70||y<(narrow?40:80)||y>2*cy-40)continue;
   if(!n.el.isConnected)labels.append(n.el);
   n.el.style.left=x+'px';n.el.style.top=y+'px';kept.add(n.el);
  }
  for(const node of [...labels.children])if(!kept.has(node))node.remove();
  if(connected)return;
  ties.replaceChildren();
  if(reading)paintTrip(1);
  else if(term){
   const d=d3.geoPath(proj)({type:'MultiLineString',coordinates:themeWeb()});
   if(d){const web=document.createElementNS('http://www.w3.org/2000/svg','path');web.setAttribute('class','web');web.setAttribute('d',d);ties.append(web)}
  }
 }
 // The Earth's outline at rest. Closer in, the land grows inside this same circle.
 let south=false,turnTimer=0,cinema=false;
 const aim=()=>proj.rotate(south?[-lon,-lat,180]:[-lon,-lat]);
 const rest=()=>narrow?Math.min(cx,cy)-6:cinema?Math.min(cx,cy)-4:full?Math.min(614,cy-12):Math.min(458,cy-22);
 const radius=()=>rest()*rad;
 // Past this radius the whole map lies well inside the disc, and the sphere's
 // element (water, wash) is held to the map's box so that it stops growing.
 const deepAt=()=>Math.hypot(cx,cy)/.58;
 function placeSphere(){
  const deep=r>deepAt();sphere.classList.toggle('deep',deep);
  sphere.style.cssText=deep?'width:'+mapW+'px;height:'+mapH+'px;left:0;top:0':'width:'+2*r+'px;height:'+2*r+'px;left:'+(cx-r)+'px;top:'+(cy-r)+'px';
 }
 function land(fetch=false){
  map.style.setProperty('--lens',Math.max(0,Math.min(1,(r/rest()-1)/.3)).toFixed(3));
  const k=Math.max(1,Math.min(2,devicePixelRatio*scale));
  if(!paintLand(mapW,mapH,cx,cy,r,lon,lat,k,fetch)){
   useSoftware();paintLand(mapW,mapH,cx,cy,r,lon,lat,k,true);
  }
 }
 function draw(moving=false){
  r=radius();placeSphere();
  frame.classList.toggle('small',r<Math.hypot(cx-64,cy-37)||full);
  aim().translate([cx,cy]).scale(r);
  land(!moving);layout();
 }
 function resize(){
  narrow=host.clientWidth<=900;frame.classList.toggle('narrow',narrow);
  if(narrow){
   full=false;cinema=false;frame.classList.remove('film');scale=1;frame.style.zoom='';frame.style.marginTop='';frame.style.height='';frame.style.removeProperty('--extra');frame.classList.remove('full');
   mapW=map.clientWidth;mapH=map.clientHeight;cx=mapW/2;cy=mapH/2;
   frame.style.setProperty('--mh',mapH+'px');
   map.style.setProperty('--gx',cx+'px');map.style.setProperty('--gy',cy+'px');map.style.setProperty('--gr',rest()+'px');
   return;
  }
  const top=$('.bar').getBoundingClientRect().height;
  scale=Math.min(host.clientWidth/1440,Math.max(.78,(host.clientHeight-top)/804));
  frame.style.zoom=scale;
  frame.style.marginTop=(top/scale-96)+'px';
  const height=Math.max(900,(host.clientHeight-top)/scale+96);
  frame.style.height=height+'px';frame.style.setProperty('--extra',Math.max(0,(height-900)/2)+'px');
  frame.classList.toggle('full',full);frame.classList.toggle('film',cinema);cx=full?720:460;cy=(height-96)/2;
  $('.expand').setAttribute('aria-label',full?t('Close'):t('Full map'));
  $('.expand').title=full?t('Close'):t('Full map');
  $('.expand').setAttribute('aria-pressed',full);
  mapW=map.clientWidth;mapH=map.clientHeight;
  if(cinema){cx=mapW/2;cy=mapH/2}
  map.style.setProperty('--gx',cx+'px');map.style.setProperty('--gy',cy+'px');map.style.setProperty('--gr',rest()+'px');
 }
 const camera=()=>({center:[lon,lat],zoom:rad,projection:'globe',renderer:'atlas'});
 const remember=()=>history.replaceState({...history.state,camera:camera(),credit:current()?.f.id,search:searchText,tab:searchTab},'',location.href);
 function stop(){playing=false;clearTimeout(timer);status()}
 function move(end=false){
  cancelAnimationFrame(raf);clearTimeout(moveTimer);
  raf=requestAnimationFrame(()=>draw(!end));
  if(end)remember();else moveTimer=setTimeout(()=>move(true),135);
 }
 // Group a stream of wheel/pinch events into one animation. Keep the
 // existing label placements until the final collision and thumbnail pass.
 const ties=$('.ties');
 function cancelZoom(){
  if(!tween)return;
  cancelAnimationFrame(tween.frame);tween=null;
  ties.style.transform='';ties.style.visibility='';
 }
 function zoomFrame(time){
  const z=tween,dt=Math.min(55,Math.max(1,time-z.time));
  z.time=time;
  const remaining=Math.log(z.goal/rad);
  const done=motion.matches||Math.abs(remaining)<.003;
  rad=done?z.goal:rad*Math.exp(Math.max(-.085,Math.min(.085,remaining*(1-Math.exp(-dt/65)))));
  r=radius();
  if(z.anchor){
   // Solve the orthographic projection at the new radius, keeping the
   // geographic point under the cursor fixed, including during reversals.
   const {point,x,y}=z.anchor,k=Math.PI/180,phi=point[1]*k;
   const u=x/r/Math.cos(phi);
   if(Math.abs(u)<1&&Math.hypot(x,y)<r){
    const delta=Math.asin(u),a=Math.sin(phi),b=Math.cos(phi)*Math.cos(delta);
    const nextLat=(Math.atan2(a,b)-Math.asin(-y/r/Math.hypot(a,b)))/k;
    lon+=((point[0]-delta/k-lon)%360+540)%360-180;
    lat=Math.max(-85,Math.min(85,nextLat));
   }
  }
  if(done){cancelZoom();draw();remember();return}
  if(z.anchor)aim();
  proj.scale(r);
  if(mode==='collection')paintRoutes();
  else if(z.anchor)ties.style.visibility='hidden';
  else ties.style.transform='scale('+r/z.start+')';
  const deep=r>deepAt();
  if(deep!==sphere.classList.contains('deep')){placeSphere();z.base=r}
  if(!deep)sphere.style.transform='scale('+r/z.base+')';
  // Start fetching as the target level comes into view, before the gesture ends.
  const level=Math.round(Math.log2(2*Math.PI*r*Math.max(1,Math.min(2,devicePixelRatio*scale))/256));
  const fetch=rad>1.06&&level!==z.requested;
  if(fetch)z.requested=level;
  land(fetch);
  for(const p of z.visible){
   const [x,y]=proj(p.coord);
   p.el.style.left=x+'px';p.el.style.top=y+'px';
  }
  z.frame=requestAnimationFrame(zoomFrame);
 }
 function zoom(factor,x=cx,y=cy){
  if(!Number.isFinite(factor)||factor<=0||factor===1)return;
  if(!tween){
   stop();cancelAnimationFrame(raf);clearTimeout(moveTimer);preview(null);
   tween={goal:rad,start:r,base:parseFloat(sphere.style.width)/2,time:performance.now()-12,
    visible:[...places,...soon].filter(p=>p.el.isConnected),frame:requestAnimationFrame(zoomFrame)};
  }
  tween.goal=Math.max(.65,Math.min(24,tween.goal*factor));
  const d=Math.hypot(x-cx,y-cy),point=proj.invert([x,y]);
  // Near a pole the far meridian can project onto the near one.
  tween.anchor=d>1&&d<r*.98&&point&&Math.cos((point[0]-lon)*Math.PI/180)>0?
   {point,x:(south?cx-x:x-cx),y:(south?cy-y:y-cy)}:null;
 }
 function xy(e){const box=map.getBoundingClientRect();return [(e.clientX-box.left)/scale,(e.clientY-box.top)/scale]}
 $('.plus').onclick=()=>zoom(1.22);$('.minus').onclick=()=>zoom(1/1.22);
 // The inversion (John, 29 Nov and 19 Dec 2026): the globe stands south at the top, and back. The painted Earth is turned
 // about the centre of the view, and every name, still and line follows through the projection's roll, so the names stay upright.
 $('.south').onclick=()=>{
  cancelZoom();south=!south;southLabel();
  if(motion.matches){frame.classList.toggle('south-up',south);draw();return}
  frame.classList.add('turning');frame.classList.toggle('south-up',south);
  clearTimeout(turnTimer);turnTimer=setTimeout(()=>{frame.classList.remove('turning');draw()},760);
 };
 function southLabel(){const b=$('.south');b.setAttribute('aria-pressed',south);b.title=t(south?'North at the top':'South at the top');b.setAttribute('aria-label',b.title)}
 $('.reset').onclick=()=>{if(!mode){navigate('');return}cancelZoom();lon=-92;lat=13;rad=1;draw();remember()};
 $('.expand').onclick=()=>{
  if(mode==='collection'){cancelZoom();full=!full;resize();draw();return}
  const q=new URLSearchParams(params);if(full)q.delete('map');else q.set('map','full');navigate(q,true)};
 map.addEventListener('wheel',e=>{
  e.preventDefault();
  const pixels=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?map.clientHeight:1);
  zoom(Math.exp(-Math.max(-.16,Math.min(.16,pixels*(e.ctrlKey ? .006 : .0016)))),...xy(e));
 },{passive:false});
 map.ondblclick=e=>{if(!e.target.closest('a,button'))zoom(1.38,...xy(e))};
 const gap=()=>{const [a,b]=pointers.values();return Math.hypot(a[0]-b[0],a[1]-b[1])};
 // A drag may start on a land's name or picture: it turns the globe, and only a press without moving opens the land.
 let held=null,dragged=false;
 const release=()=>{held=null;if(dragged)setTimeout(()=>{dragged=false},0)};
 map.addEventListener('dragstart',e=>e.preventDefault());
 map.addEventListener('pointerup',release);map.addEventListener('pointercancel',release);
 map.addEventListener('click',e=>{if(!dragged)return;dragged=false;e.preventDefault();e.stopPropagation()},true);
 map.onpointerdown=e=>{
  if(e.button!==0)return;
  dragged=false;
  const on=e.target.closest('a,button');
  if(on){
   if(labels.contains(on)&&!reading&&!cinema&&!pointers.size&&!(mode==='collection'&&task==='draw'&&!roam))held={id:e.pointerId,start:xy(e),lon,lat};
   return;
  }
  if(reading){leaveReader();return}
  if(cinema){setCinema(false);return}
  if(mode==='collection'&&task==='draw'&&!roam){
   const q=proj.invert(xy(e));if(!q||!Number.isFinite(q[0]))return;
   if(tween){cancelZoom();draw()}
   map.setPointerCapture(e.pointerId);inking=e.pointerId;trail=[q];paintTrail();return;
  }
  if(tween){cancelZoom();draw();remember()}
  clearTimeout(timer);pointers.set(e.pointerId,xy(e));map.setPointerCapture(e.pointerId);
  if(pointers.size===2){pinch=gap();drag=null}else drag={start:xy(e),lon,lat};
 };
 map.onpointermove=e=>{
  if(inking===e.pointerId){
   const at=xy(e),q=Math.hypot(at[0]-cx,at[1]-cy)<Math.min(r,rest())-2?proj.invert(at):null;
   if(q&&Number.isFinite(q[0])){trail.push(q);paintTrail()}
   return;
  }
  if(held?.id===e.pointerId){
   const at=xy(e);if(Math.hypot(at[0]-held.start[0],at[1]-held.start[1])<7)return;
   if(tween){cancelZoom();draw()}
   clearTimeout(timer);pointers.set(e.pointerId,at);drag={start:held.start,lon,lat};held=null;dragged=true;map.setPointerCapture(e.pointerId);
  }
  if(!pointers.has(e.pointerId))return;
  const [x,y]=xy(e);pointers.set(e.pointerId,[x,y]);
  if(pointers.size===2){const next=gap();zoom(next/(pinch||next));pinch=next;return}
  if(!drag)return;
  const way=south?-1:1;
  stop();lon=drag.lon-way*(x-drag.start[0])*65/r;lat=Math.max(-85,Math.min(85,drag.lat+way*(y-drag.start[1])*65/r));move();
 };
 map.onlostpointercapture=e=>{
  if(e.target!==map)return;
  if(inking===e.pointerId){inking=null;finishLine();return}
  if(!pointers.delete(e.pointerId))return;
  drag=null;pinch=0;if(!tween)move(true);schedule();
 };
 function schedule(){
  clearTimeout(timer);
  // The seven wait while the opening screen is up, so the first is still showing when Enter is pressed.
  if(playing&&films.length>1&&!mode&&!document.hidden&&!drag&&!$('.popup:not([hidden])')&&doc.dataset.opening!=='on')
   timer=setTimeout(()=>room&&selected===films.length-1?roomNext():select(selected+1),reading?6800:5600);
 }
 function status(){
  const b=$('.play');b.textContent=t(playing?'Playing':'Paused')+' · '+(films.length?selected+1:0)+' '+t('of')+' '+films.length;
  b.title=t(playing?'Pause':'Play');b.setAttribute('aria-pressed',playing);
  $('.player').hidden=films.length<2;
 }
 function tally(){
  const n=store.current().items.filter(x=>byID.has(x.id)).length;
  const a=$('.bar nav a[href="?menu=collection"]');a.textContent=t('Connect');
  a.toggleAttribute('data-count',!!n);if(n){const s=make('small',' '+n);a.append(s);a.setAttribute('aria-label',t('Connect')+' ('+n+')')}else a.removeAttribute('aria-label');
  const phoneLink=$('#pages a.phone[href="?menu=collection"]');if(phoneLink)phoneLink.textContent=t('Connect')+(n?' ('+n+')':'');
 }
 function citation(){
  tally();
  const i=current();if(!i)return;
  const cited=store.activeThread()?.items.includes(i.f.id);
  $('.cite').textContent=(cited?'✓ ':'＋ ')+t(cited?'Cited':'Cite');$('.cite').title=cited?t('Connect'):'';
  const ribbon=$('.ribbon');ribbon.setAttribute('aria-pressed',!!cited);ribbon.title=cited?t('Cited')+' · '+t('Connect'):t('Cite');ribbon.setAttribute('aria-label',ribbon.title+': '+i.f.title);
 }
 function filmURL(f,land){
  const q=new URLSearchParams();q.set('film',f.id);if(land)q.set('land',land);
  if(term)q.set('themes',JSON.stringify(filter));
  for(const k of ['language','form','period','length'])if(params.has(k))q.set(k,params.get(k));
  return '?'+q;
 }
 function choose(id,f){
  if(initial&&!mode&&!full&&rad<=1.1&&featured.some(a=>a.land===id)){
   select(featured.findIndex(a=>a.land===id),true);return;
  }
  navigate(filmURL(f,id),true);
 }
 function fit(id,force=false){
  const point=points.get(id);if(!point)return;
  const [x,y]=proj(point);
  if(force||d3.geoDistance([lon,lat],point)>1.52||x<(narrow?56:95)||x>cx*2-(narrow?56:95)||y<(narrow?86:140)||y>cy*2-(narrow?52:66)){
   [lon,lat]=point;
   if(force)rad=Math.max(1.42,rad);
   draw();
  }
 }
 function paintStill(i){
  const key=++serial,source=imageFor(i.f);
  const large=$('.picture img'),water=$('.water');
  all('.picture .leaving').forEach(old=>old.remove());
  let leaving=null;
  if(reading&&!motion.matches&&large.getAttribute('src')){leaving=large.cloneNode();leaving.className='leaving';leaving.hidden=false;$('.picture').append(leaving)}
  large.hidden=true;large.removeAttribute('src');still.remove();still.removeAttribute('src');
  $('.picture').classList.add('empty');
  for(const old of water.children){old.classList.remove('on');setTimeout(()=>old.remove(),1500)}
  const noStill=()=>$('.picture').append(Object.assign(titleCard(i.f),{className:'initial large'}));
  $('.picture > .initial')?.remove();$('.picture').classList.toggle('waiting',!!source);
  if(!source){noStill();layout();return}
  const img=new Image();img.alt='';img.src=source;
  const done=()=>{
   if(key!==serial)return;
   large.src=still.src=source;large.hidden=false;$('.picture').classList.remove('empty');
   $('.picture').classList.toggle('whole',reading&&(img.naturalWidth/img.naturalHeight<1.15||img.naturalWidth/img.naturalHeight>2.7));
   if(leaving){
    const way=readerWay,run={duration:820,easing:'cubic-bezier(.45,.05,.2,1)'};
    leaving.animate([{transform:'none'},{transform:'translateX('+-100*way+'%)'}],{...run,fill:'forwards'}).onfinish=()=>leaving.remove();
    large.animate([{transform:'translateX('+100*way+'%)'},{transform:'none'}],run);
   }
   const wash=img.cloneNode();water.append(wash);requestAnimationFrame(()=>{if(key===serial)wash.classList.add('on')});
   layout();
  };
  if(img.complete&&img.naturalWidth)done();
  else img.decode().then(done,()=>{failed.add(source);if(key!==serial)return;if(reading)dropFrame(i);else{$('.picture').classList.remove('waiting');noStill();layout()}});
 }
 function select(next,manual=false){
  if(tween){cancelZoom();draw()}
  if(!films.length)return;
  clearTimeout(timer);if(manual)stop();
  selected=(next+films.length)%films.length;
  const from=primary,i=current();primary=i.land;paintStill(i);
  if(reading)glideTo(from,i.land);else if(!initial)fit(primary);
  render();if(!glide)layout();schedule();titleNow();
  if(!initial){
   params.set('film',i.f.id);
   if(params.has('land')&&primary)params.set('land',primary);else params.delete('land');
   history.replaceState(history.state,'','?'+params);
  }
  remember();
 }
 // Opens or closes the details in the page as it stands: the globe, the list and the scroll stay where they are.
 function showDetails(dest){
  remember();history.pushState({atlasStep:true,camera:camera(),credit:null},'',dest);
  params=new URLSearchParams(dest);detail=!detail;render();layout();remember();
  $('.scope button:last-child')?.focus({preventScroll:true});
 }
 // Where a film's record comes from: the page its affiliation cites, the page its themes were read on, and the details.
 // These addresses arrive after the first view (atlas-detail.js), so an open film draws this part again then.
 function sources({f,land}){
  const {meta,source,watch,routes,themesFrom}=data(f);
  $('.theme-source')?.remove();
  if(themesFrom){
   const from=make('span'),site=themesFrom.hostname.replace(/^www\./,'');from.className='theme-source';
   from.append(t('Source')+': ',external(lookup[site]||site,themesFrom.href));$('.themes').append(from);
  }
  const a=$('.source a');$('.source').hidden=!source;
  if(source){const domain=source.hostname.replace(/^www\./,'');a.href=source.href;a.textContent=lookup[domain]||domain}
  const facts=$('.facts');facts.hidden=!detail;facts.replaceChildren();
  if(detail){
   const saved=AtlasScreening.load().some(item=>item.fid===f.film);
   facts.append(button(saved?'✓ '+t('Saved'):'＋ '+t('Save'),()=>{
    const items=AtlasScreening.load();
    if(items.some(item=>item.fid===f.film)){location.assign('screening.html');return}
    const page=new URL(filmURL(f,land)+'&open=film',base).href;
    AtlasScreening.save([...items,{fid:f.film,rid:f.record,title:f.title,year:f.year,maker:f.maker,page,watch:watch?.url||'',added:Date.now(),note:''}]);
    render();
   }));
   if(meta.l.length)facts.append(make('p',t('Languages')+' · '+meta.l.join(', ')));
   if(meta.row.credit)facts.append(make('p',t('Credit')+' · '+meta.row.credit));
   if(meta.row.image_credit)facts.append(make('p',t('Image')+' · '+meta.row.image_credit));
   for(const route of routes)if(route!==watch)facts.append(external(route.title+' ↗',route.url));
   if(safe(meta.creditSource))facts.append(external(t('Film details')+' ↗',meta.creditSource));
   for(const a of refs(f))if(a.id!==land)facts.append(link(landName(a.id),url('land',a.id)));
   const others=index.films.filter(o=>o!==f&&o.record!==f.record&&workOf(o)===workOf(f)&&!outside.has(o.record));
   for(const o of [f,...new Map(others.map(o=>[o.record,o])).values()])facts.append(link(t('Filmmakers')+' · '+o.maker,'maker/'+encodeURIComponent(o.record)+'.html'));
  }
 }
 window.addEventListener('atlas-sources',()=>{
  catalogue.clear();
  const i=current();if(!i)return;
  sources(i);if(cinema)$('.actions').style.top=$('.place').offsetTop+$('.place').offsetHeight+5+'px';
  layout();if(mode==='collection'&&!root.activeElement?.closest('input,textarea,select'))refresh();
 });
 function render(){
  const i=current();if(!i)return;
  const {f,land}=i,{meta,description,watch}=data(f);
  // Off the opening programme, the details open over the view the visitor is in: a film opened by its own address stays
  // alone, and a land's or a filmmaker's list keeps its place (21 Dec 2026).
  let target=filmURL(f,land)+(detail?'':'&open=film');detailsURL='';
  if(!initial){
   const q=new URLSearchParams(params);q.set('film',f.id);if(detail)q.delete('open');else q.set('open','film');
   target=detailsURL='?'+q;
  }
  article.classList.toggle('details',detail);$('.picture').href=target;$('.picture').setAttribute('aria-label',f.title);$('.picture').dataset.empty=t('No still available');
  $('h1 a').textContent=f.title;$('h1 a').href=target;
  // 19 Dec 2026 (John: "the title should be a bit smaller"): 64, 54, 42 or 36 px at rest, by the title's length.
  const tier=f.title.length<12?0:f.title.length<20?1:f.title.length<34?2:3,size=[64,54,42,36][tier];
  $('h1').style.fontSize=size+'px';$('h1').style.setProperty('--film',[84,60,40,32][tier]+'px');fitFilm();
  $('.maker').href=url('maker',f.record);$('.maker').textContent=f.maker;$('.meta').textContent=description;
  all('.themes a').forEach(a=>a.remove());$('.themes').append(...meta.t.map(themeLink));$('.themes').hidden=!meta.t.length;
  sources(i);
  // An unmapped affiliation belongs to the maker. A separate mapped place
  // can still take visitors to the correct location on the globe.
  const affiliation=AtlasCatalogue.recordLandReferences(f.record).find(a=>!a.mapped&&a.name===meta.row.nation);
  const mapPlace=$('.mapped-place');
  mapPlace.hidden=!affiliation||!land;
  if(!mapPlace.hidden){const a=mapPlace.querySelector('a');a.textContent=landName(land);a.href=url('land',land)}
  name($('.land'),affiliation?.name||landName(land)||f.community||t('No mapped affiliation'));
  if(affiliation)$('.land').href=url('maker',f.record);
  else if(land)$('.land').href=url('land',land);else $('.land').removeAttribute('href');
  // Every land the filmmaker is linked to, not only the one the film was opened from (25 Dec 2026).
  const shown=new Set([$('.land').textContent,...(mapPlace.hidden?[]:[landName(land)])]),rest=$('.lands-more');rest.replaceChildren();
  for(const r of AtlasCatalogue.recordLandReferences(f.record)){
   const words=landName(r.id)||r.name;if(!words||shown.has(words))continue;shown.add(words);
   const other=make(points.has(r.id)?'a':'span');name(other,words);if(points.has(r.id))other.href=url('land',r.id);rest.append(other);
  }
  rest.hidden=!rest.childElementCount;$('.place').classList.toggle('several',!rest.hidden);
  $('.watch').hidden=!watch;
  if(watch){$('.watch').href=watch.url;$('.watch').textContent=watchLabel(watch)}
  else $('.watch').removeAttribute('href');
  if(cinema)$('.actions').style.top=$('.place').offsetTop+$('.place').offsetHeight+5+'px';
  const ticks=$('.ticks'),reel=$('.reel'),area=$('.scope');
  ticks.hidden=!initial;reel.hidden=initial||films.length<2;area.hidden=initial;
  $('.pstrip').hidden=initial?false:true;$('.programme h2').hidden=!initial&&!reading;readerPlay.hidden=initial||reading||!term;
  readerBar.hidden=readerEnd.hidden=!reading;roomPlay.hidden=!reading||room;$('.programme h2').textContent=reading?term:t('Programme');
  if(reading){area.hidden=reel.hidden=true;detailsURL='';markFrame()}
  else if(!initial){
   area.replaceChildren(button('← '+(scope||'Atlas'),back,'return'));
   if(films.length>1)area.append(button(t('Films')+' ('+nWorks(films)+')',()=>{
    const q=new URLSearchParams(params);q.set('menu','films');navigate(q,true);
   },'all-films'));
   // A land's or a theme's films, as a table on the Index page.
   const lidNow=params.get('land')&&(AtlasCatalogue.landById(params.get('land'))?.id||params.get('land'));
   if(lidNow||filter.length===1){const v=link(t('View index'),'indexes.html?'+new URLSearchParams(lidNow?{land:lidNow}:{theme:filter[0]})+'#films');v.className='view-index';area.append(v)}
   area.append(button(detail?'×':t('Film details'),()=>showDetails(target)));
   reel.replaceChildren();
   const start=Math.max(0,Math.min(selected-2,films.length-5));
   films.slice(start,start+5).forEach(({f:other},j)=>{
    const b=button('',()=>select(start+j,true));b.title=other.title;b.setAttribute('aria-label',other.title);b.setAttribute('aria-pressed',start+j===selected);
    thumbnail(b,other);reel.append(b);
   });
  }
  let about=$('.landnote');if(!about){about=make('p');about.className='landnote';area.after(about)}
  const place=!initial&&params.has('land')?AtlasCatalogue.landById(params.get('land')):null;
  about.hidden=!place;about.replaceChildren();
  if(place){
   const makers=new Set((groups.get(place.id)||[]).map(f=>f.record)).size,from=safe(place.groups?.[0]?.features?.[0]?.properties?.url);
   about.append(plural(makers,'filmmaker'));
   if(from)about.append(' · '+t('Source')+': ',external(from.hostname.replace(/^www\./,''),from.href));
  }
  all('.ticks button').forEach((b,j)=>b.setAttribute('aria-pressed',j===selected));
  all('.pstrip button').forEach((b,j)=>b.setAttribute('aria-pressed',j===selected));
  citation();status();
  const upcoming=films[(selected+1)%films.length];
  if(playing&&upcoming&&imageFor(upcoming.f)){const img=new Image();img.src=imageFor(upcoming.f)}
 }
 // A film with no image has a title card, like the cards of silent film (24 Dec 2026): its title in a ruled frame. Where
 // the frame is too small to read, the card keeps only the first letter (home.css). The name beside it is what is read aloud.
 function titleCard(f){
  const card=make('span');card.className='initial';card.setAttribute('aria-hidden','true');
  const words=make('card-title',f.title);words.dataset.size=f.title.length>70?'s':f.title.length>32?'m':'l';
  card.append(make('card-mark',(f.title.match(/[\p{L}\p{N}]/u)||[f.title.slice(0,1)])[0]),words);return card;
 }
 // The stills the Atlas keeps have a small copy (240 px, about a tenth of the weight). Small places use it (27 Dec 2026).
 const smallCopy=src=>src.replace(/^assets\/film-images\//,'assets/film-thumbs/');
 function thumbnail(el,f,small=false){
  const media=small?smallCopy(imageFor(f)||''):imageFor(f),alt=titleCard(f);
  if(!media){el.append(alt);return}
  const img=make('img');img.alt='';img.loading='lazy';img.src=media;img.onerror=()=>{failed.add(imageFor(f)||media);img.replaceWith(alt)};el.append(img);
 }
 $('.prev').onclick=()=>{readerWay=-1;select(selected-1,true);readerWay=1};$('.next').onclick=()=>select(selected+1,true);
 $('.play').onclick=()=>{playing=!playing;status();if(playing&&reading)room&&selected===films.length-1?roomNext():select(selected+1);else schedule()};
 $('.ribbon').onclick=()=>$('.cite').click();
 // The film and the globe trade places (19 Dec 2026): pressing the still makes the film large and the globe small;
 // pressing the globe, or Escape, brings the globe back. Only for the opening programme, at desktop widths.
 // With the film large, the title steps down until it stands in the height of one 84 px line (88 px beside the 416 px still),
 // so that no title, whatever its length, pushes the Programme off the page (19 Dec 2026: the Programme now changes weekly).
 function fitFilm(){
  $('.actions').style.top=cinema?$('.place').offsetTop+$('.place').offsetHeight+5+'px':'';
  if(!cinema)return;
  const h=$('h1'),still=$('.picture').offsetHeight||416,from=parseFloat(h.style.getPropertyValue('--film'))||84;
  for(const px of [84,72,60,50,40,32,28].filter(v=>v<=from)){h.style.setProperty('--film',px+'px');if(h.offsetHeight/still<=88/416)break}
 }
 function setCinema(on){
  if(reading||cinema===on||on&&(!initial||mode||full||detail||narrow))return;
  const stage=$('.stage'),from=stage.getBoundingClientRect();
  cinema=on;cancelZoom();popup();resize();draw();
  // The strip is three times as wide beside the large film: it takes the full stills then.
  if(on)for(const img of all('.pstrip img')){const src=img.getAttribute('src');if(src?.startsWith('assets/film-thumbs/'))img.src=src.replace('film-thumbs','film-images')}
  if(on){const i=current();if(i){const n=i.f.title.length;$('h1').style.setProperty('--film',[84,60,40,32][n<12?0:n<20?1:n<34?2:3]+'px')}fitFilm()}
  if(!motion.matches){
   const to=stage.getBoundingClientRect(),ease={duration:520,easing:'cubic-bezier(.4,0,.2,1)'};
   stage.animate([{transformOrigin:'0 0',transform:'translate('+(from.left-to.left)/scale+'px,'+(from.top-to.top)/scale+'px) scale('+from.width/to.width+','+from.height/to.height+')'},{transformOrigin:'0 0',transform:'none'}],ease);
   for(const el of [map,$('.programme'),$('.place'),$('h1')])el.animate([{opacity:0},{opacity:0,offset:.35},{opacity:1}],ease);
  }
  $('.picture').title=on?'':t('Enlarge the film');
  schedule();
 }
 $('.picture').addEventListener('click',e=>{
  if(cinema||!initial||mode||full||detail||narrow||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  e.preventDefault();setCinema(true);
 });
 $('.cite').onclick=()=>{
  const {f,land}=current();
  if(store.activeThread().items.includes(f.id)){navigate('?menu=collection');return}
  if(land?editor.globeCollect(f,land):store.add(f))citation();else $('.cite').textContent=t('Could not cite');
 };
 let searchTab='Films',searchIndex,debounce;
 const entry=(f,id)=>({f,land:id||refs(f)[0]?.id||''});
 function search(){
  drawer.replaceChildren();
  const top=make('div');top.className='drawerTop';
  top.append(make('h2',t('Search')),button('×',back,'close'));drawer.append(top);
  const input=make('input');input.type='search';input.placeholder=t('Films')+', '+t('Filmmakers').toLowerCase()+', '+t('Lands').toLowerCase();input.setAttribute('aria-label',t('Search'));input.value=searchText;drawer.append(input);
  const tabs=make('div'),results=make('div'),total=make('span');tabs.className='tabs';results.className='results';total.className='total';total.setAttribute('role','status');drawer.append(tabs,total,results);
  if(!searchIndex)searchIndex=index.films.map(f=>({f,key:fold([f.title,f.maker,f.year,f.community,...refs(f).map(a=>a.name),...data(f).meta.t,...data(f).meta.l].join(' '))}));
  function update(){
   const words=fold(input.value.trim()).split(/\s+/);searchText=input.value;
   const hits=searchIndex.filter(v=>words.every(w=>v.key.includes(w))).map(v=>v.f);
   const matched=groupByLand(hits);groups=searchText?matched:allGroups;
   const rows=searchTab==='Films'?oneEach(hits.filter(f=>filmKeys.has(f.film))).map(({f,makers})=>[f.title,[makers.join(', '),f.year].filter(Boolean).join(' · '),filmURL(f,refs(f)[0]?.id),f]):
    searchTab==='Filmmakers'?[...new Map(hits.filter(f=>!outside.has(f.record)).map(f=>[f.record,[f.maker,f.community||'',url('maker',f.record),f]])).values()]:
    [...matched].map(([id,items])=>[landName(id),nWorks(items)+' · '+t('Films'),url('land',id),best(items)]);
   const key=fold(input.value.trim());
   const late=s=>/^[^\p{L}]*\p{L}/u.test(s)&&!/^[^\p{L}\p{N}]*\p{N}/u.test(s)?0:/\p{N}/u.test(s)?1:2;
   rows.sort((a,b)=>Number(fold(b[0]).startsWith(key))-Number(fold(a[0]).startsWith(key))||(key?0:late(a[0])-late(b[0]))||a[0].localeCompare(b[0],undefined,{ignorePunctuation:true,sensitivity:'base'}));
   results.replaceChildren();total.textContent=rows.length?rows.length.toLocaleString()+' '+nouns[{Films:'film',Filmmakers:'filmmaker',Lands:'land'}[searchTab]][tongue()].split('|')[rows.length===1?0:1]:t('No matches');
   for(const b of tabs.children)b.setAttribute('aria-pressed',b.dataset.tab===searchTab);
   let start=0;
   function more(){
    results.querySelector('.more')?.remove();
    for(const [title,sub,href,f] of rows.slice(start,start+36)){
     const a=link('',href);thumbnail(a,f);const text=make('span',title);text.append(make('small',sub));a.append(text);results.append(a);
    }
    start+=36;if(start<rows.length)results.append(button(t('More')+' ↓',more,'more'));
   }
   more();layout();
   if(searchText)params.set('q',searchText);else params.delete('q');
   if(searchTab!=='Films')params.set('by',searchTab);else params.delete('by');
   history.replaceState(history.state,'','?'+params);remember();
  }
  for(const tab of ['Films','Filmmakers','Lands']){
   const b=button(t(tab),()=>{searchTab=tab;update()});b.dataset.tab=tab;tabs.append(b);
  }
  input.oninput=()=>{clearTimeout(debounce);debounce=setTimeout(update,100)};
  input.onkeydown=e=>{if(e.key==='Enter'){clearTimeout(debounce);update();results.querySelector('a')?.click()}};
  update();input.focus({preventScroll:true});
 }
 function filmList(){
  const top=make('div');top.className='drawerTop';top.append(make('h2',t('Films')),button('×',back,'close'));
  const list=make('div');list.className='results';
  const rows=oneEach(credits.map(i=>i.f));
  drawer.append(top,make('p',scope+' · '+rows.length),list);
  let start=0;
  function more(){
   list.querySelector('.more')?.remove();
   for(const {f,makers} of rows.slice(start,start+40)){
    const dest=new URLSearchParams(params);dest.delete('menu');dest.set('film',f.id);
    const a=link('','?'+dest);thumbnail(a,f);
    const label=make('span',f.title);label.append(make('small',[makers.join(', '),f.year].filter(Boolean).join(' · ')));a.append(label);list.append(a);
   }
   start+=40;if(start<rows.length)list.append(button(t('More')+' ↓',more,'more'));
  }
  more();
 }
 let webKey=null,webLines=[];
 function themeWeb(){
  if(webKey===term)return webLines;
  webKey=term;webLines=[];
  const lands=places.filter(p=>groups.get(p.id)?.length),n=lands.length;
  if(!term||n<2)return webLines;
  const inTree=new Array(n).fill(false),near=new Array(n).fill(Infinity),from=new Array(n).fill(-1);near[0]=0;
  for(let k=0;k<n;k++){
   let u=-1;for(let i=0;i<n;i++)if(!inTree[i]&&(u<0||near[i]<near[u]))u=i;
   inTree[u]=true;if(from[u]>=0)webLines.push([lands[from[u]].coord,lands[u].coord]);
   for(let i=0;i<n;i++)if(!inTree[i]){const d=d3.geoDistance(lands[u].coord,lands[i].coord);if(d<near[i]){near[i]=d;from[i]=u}}
  }
  return webLines;
 }
 const brand=document.title;
 function titleNow(){
  const part=mode==='collection'?t('Connect'):mode==='find'?t('Search'):mode==='films'?t('Films'):mode?t('Filters'):!initial&&current()?current().f.title:'';
  document.title=part?part+' · Indigenous Cinema Atlas':brand;
  if(mode)drawer.setAttribute('aria-label',part);
 }
 function gatherCited(){
  citedGroups=new Map();programRoutes=[];
  if(mode!=='collection')return;
  const c=store.current(),locations=new Map();
  for(const x of c.items){
   const f=byID.get(x.id);if(!f)continue;
   const id=points.has(c.pins[x.id])?c.pins[x.id]:refs(f)[0]?.id;if(!id)continue;
   locations.set(x.id,id);
   if(!citedGroups.has(id))citedGroups.set(id,[]);
   citedGroups.get(id).push(f);
  }
  collectRoutes(c,locations);
 }
 const refresh=pair=>{gatherCited();tally();connections(pair);markCards?.();layout()};
 const leave=()=>{task='';trail=null;crossed=[];roam=false;playFilm=null;primary='';connections();layout()};
 const head=(title,label,fn)=>{const top=make('div');top.className='drawerTop';top.append(make('h2',title),button(label,fn,label==='×'?'close':'done'));drawer.append(top)};
 const row=(...nodes)=>{const d=make('div');d.className='ways';d.append(...nodes);drawer.append(d);return d};
 const shares=(a,b)=>data(a).meta.t.filter(v=>data(b).meta.t.includes(v));
 const shot=(b,f)=>{b.title=f.title+' · '+f.maker;thumbnail(b,f);return b};
 // Start a batch under one theme at a time.
 function themeRows(){
  head(t('Choose by theme'),t('Done'),leave);
  const choose=themeMenu(batchTheme,theme=>{batchTheme=theme;connections()});
  drawer.append(choose);
  const box=make('div'),have=new Set(store.current().items.map(x=>x.id));drawer.append(box);
  const mark=f=>{for(const b of drawer.querySelectorAll('.strip button'))if(b.dataset.id===f.id)b.setAttribute('aria-pressed',picked.includes(f))};
  const toggle=f=>{removal=null;undoButton.hidden=true;picked=picked.includes(f)?picked.filter(x=>x!==f):[...picked,f];mark(f);tray()};
  const cite=join=>{
   const had=store.current().items.length,was=store.current().links.length,done=picked.filter(f=>editor.globeCollect(f,refs(f)[0]?.id));
   if(join)for(let i=1;i<done.length;i++){const s=shares(done[i-1],done[i]);if(s.length)editor.globeConnect(done[i-1].id,done[i].id,'shares '+s.join(' · '))}
   const ties=store.current().links.length-was,apart=join?done.length-1-ties:0;
   const got=store.current().items.length-had;
   note=say('cited',plural(got,'film'),got)+(join?', '+plural(ties,'connection'):'')+'.'+(apart>0?' '+say('apart',apart):'');picked=[];task='';refresh();
  };
  function tray(){
   clearButton.disabled=!store.current().items.length&&!picked.length;
   box.replaceChildren();
   if(picked.length){const tr=make('div');tr.className='tray';for(const f of picked){const b=shot(button('',()=>toggle(f)),f);b.setAttribute('aria-label',t('Remove')+' · '+f.title);tr.append(b)}box.append(tr)}
   const s=picked.length>1?data(picked[0]).meta.t.filter(v=>picked.every(f=>data(f).meta.t.includes(v))):[];
   box.append(make('p',!picked.length?t('Press a film to choose it.'):picked.length===1?[picked[0].title,picked[0].maker,picked[0].year].filter(Boolean).join(' · '):s.length?say('share',picked.length,s.join(' · ')):say('noShare',picked.length)));
   if(!picked.length)return;
   const d=make('div');d.className='ways';
   d.append(button(say('cite',picked.length),()=>cite(false)));
   if(picked.length>1)d.append(button(t('Cite and connect in this order'),()=>cite(true)));
   d.append(button(t('Cancel'),()=>{const old=picked;picked=[];old.forEach(mark);tray()}));box.append(d);
  }
  tray();
  if(!batchTheme)return;
  const theme=batchTheme;
  const works=new Map();
  for(const row of index.byTheme.get(theme)||[]){
   const f=byID.get(row.id);if(!f||!refs(f).length)continue;
   const key=galleryKey(f);
   if(!works.has(key)||rank(f)>rank(works.get(key)))works.set(key,f);
  }
  const shown=[...works.values()].sort((a,b)=>rank(b)-rank(a));
  const grid=make('div');grid.className='strip theme-grid';drawer.append(grid);
  const more=button(t('More')+' ↓',append,'more');drawer.append(more);
  let n=0;
  function append(){
   const start=n;
   for(const f of shown.slice(start,start+6)){
    const b=shot(button('',()=>toggle(f)),f);b.dataset.id=f.id;b.classList.toggle('have',have.has(f.id));
    b.setAttribute('aria-label',f.title+' · '+f.maker);b.setAttribute('aria-pressed',picked.includes(f));
    b.append(make('span',f.title));grid.append(b);n++;
   }
   more.hidden=n>=shown.length;
   if(start)grid.children[start]?.focus({preventScroll:true});
  }
  append();
 }
 // Draw: a line across the globe gathers the lands it crosses, in the line's order.
 function paintTrail(){
  const ties=$('.ties');ties.querySelector('.trail')?.remove();
  if(!trail||trail.length<2||mode!=='collection')return;
  const pts=trail.filter(q=>d3.geoDistance([lon,lat],q)<Math.PI/2).map(q=>proj(q));if(pts.length<2)return;
  const line=document.createElementNS('http://www.w3.org/2000/svg','path');line.setAttribute('class','trail');
  line.setAttribute('d','M'+pts.map(q=>q[0].toFixed(1)+','+q[1].toFixed(1)).join('L'));ties.append(line);
 }
 function finishLine(){
  const pts=(trail||[]).map(q=>proj(q));
  if(pts.length<2){trail=null;paintTrail();return}
  const hits=[];
  for(const p of places){
   const fs=groups.get(p.id);if(!fs?.length||d3.geoDistance([lon,lat],p.coord)>=Math.PI/2)continue;
   const [x,y]=proj(p.coord);let near=1e9,along=0,run=0;
   for(let i=1;i<pts.length;i++){
    const [ax,ay]=pts[i-1],dx=pts[i][0]-ax,dy=pts[i][1]-ay,len=Math.hypot(dx,dy)||1e-6;
    const u=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(len*len))),d=Math.hypot(x-ax-u*dx,y-ay-u*dy);
    if(d<near){near=d;along=run+u*len}
    run+=len;
   }
   if(near<=16)hits.push({id:p.id,along,at:0,out:false,films:[...fs].sort((a,b)=>Number(!!imageFor(b))-Number(!!imageFor(a)))});
  }
  crossed=hits.sort((a,b)=>a.along-b.along).slice(0,120);task='result';connections();layout();
 }
 function lineTask(){
  head(t('Draw'),'×',leave);
  const again=()=>{task='draw';trail=null;crossed=[];roam=false;connections();layout()};
  if(task==='draw'){
   drawer.append(make('p',t('Draw across the globe.')));
   const mv=button(t('Move the globe'),()=>{roam=!roam;connections()});mv.setAttribute('aria-pressed',roam);
   row(mv,button(t('Cancel'),leave));return;
  }
  const kept=crossed.filter(h=>!h.out),total=new Set(kept.flatMap(h=>h.films.map(f=>f.id))).size;
  drawer.append(make('p',kept.length?say('crossed',plural(kept.length,'land'),plural(total,'film')):t('Your line crossed no films.')));
  if(kept.length){
   const grid=make('div');grid.className='crossed';
   for(const h of kept){
    const cell=make('div'),f=h.films[h.at];
    const b=shot(button('',()=>{h.at=(h.at+1)%h.films.length;connections()}),f);b.setAttribute('aria-label',f.title+' · '+landName(h.id)+(h.films.length>1?' · next film':''));
    const x=button('×',()=>{h.out=true;connections()},'remove');x.setAttribute('aria-label',t('Remove')+' · '+landName(h.id));
    const cap=make('small');name(cap,landName(h.id));cell.append(b,cap,x);grid.append(cell);
   }
   drawer.append(grid);
   const add=(take,join)=>{
    const had=store.current().items.length,was=store.current().links.length,done=take.filter(([f,id])=>editor.globeCollect(f,id)).map(([f])=>f);
    if(join)for(let i=1;i<done.length;i++)editor.globeConnect(done[i-1].id,done[i].id,'along a line');
    const ties=store.current().links.length-was;
    const got=store.current().items.length-had;
    note=say('added',plural(got,'film'),got)+(ties?', '+plural(ties,'connection'):'')+'.';task='';trail=null;crossed=[];refresh();
   };
   const first=button(say('addLine',kept.length),()=>{const seen=new Set(),take=[];for(const h of kept){const f=[h.films[h.at],...h.films].find(x=>!seen.has(x.id));if(f){seen.add(f.id);take.push([f,h.id])}}add(take,true)},'filled');
   const d=row(first);
   if(total>kept.length&&total<=80)d.append(button(say('addAll',total),()=>{const seen=new Set(),take=[];for(const h of kept)for(const f of h.films)if(!seen.has(f.id)){seen.add(f.id);take.push([f,h.id])}add(take,false)}));
  }
  row(button(t('Draw again'),again),button(t('Cancel'),leave));
 }
 // Play: the program's films one at a time, each on its land.
 function program(){
  const c=store.current(),list=(store.activeThread()?.items||[]).map(id=>byID.get(id)).filter(Boolean);
  if(list.length<2){task='';playFilm=null;primary='';return connections()}
  playAt=(playAt+list.length)%list.length;
  const f=list[playAt],id=c.pins[f.id]||refs(f)[0]?.id||'',{meta,watch,description}=data(f);
  playFilm=f;primary=id;
  const step=n=>{playAt+=n;connections();layout()};
  const top=make('div');top.className='playing';
  top.append(make('span',t('Playing')+' · '+(playAt+1)+' '+t('of')+' '+list.length),button(t('End'),leave));drawer.append(top);
  const pic=make('div');pic.className='shot';thumbnail(pic,f);drawer.append(pic);
  const h=make('h2',f.title);h.className='film';drawer.append(h);
  drawer.append(make('p',[f.maker,description].filter(Boolean).join(' · ')));
  if(id){const l=make('p');l.className='place';name(l,landName(id));drawer.append(l)}
  if(meta.t.length)drawer.append(Object.assign(make('p',meta.t.join(' · ')),{className:'note'}));
  for(const edge of c.links){
   const other=edge.source===f.id?edge.target:edge.target===f.id?edge.source:'',o=byID.get(other);
   if(o)drawer.append(Object.assign(make('p',(edge.source===f.id?'→ ':'← ')+o.title+' · '+edge.label),{className:'tie'}));
  }
  const prev=button('',()=>step(-1),'prev'),next=button('',()=>step(1),'next');prev.setAttribute('aria-label',t('Previous film'));next.setAttribute('aria-label',t('Next film'));
  const bar=row(prev,next);bar.classList.add('steps');
  if(watch){const w=external(watchLabel(watch),watch.url);bar.prepend(w)}
  if(id)fit(id);
 }
 // Two films that share no theme can meet through a third that shares one with each (23 Dec 2026). A film with a still,
 // and one that can be watched, goes first; then the one that shares most. Three filmmakers, none of them already here.
 const themesOf=f=>f?data(f).meta.t:[];
 const bridgeCache=new Map();
 // Equal candidates are taken in an order fixed by the pair, so different pairs are offered different films.
 const toss=text=>{let h=2166136261;for(const c of text)h=Math.imul(h^c.codePointAt(0),16777619);return h>>>0};
 // What two films have in common that a reader can point to (25 Dec 2026): themes first, then a language, the filmmaker, the
 // filmmakers' affiliation and the year. Each has the words that are kept with the connection.
 function reasons(a,b){
  if(!a||!b||a===b)return [];
  const x=data(a).meta,y=data(b).meta,out=shares(a,b).map(v=>({name:v,label:t('Shared theme')+' · '+v,theme:v}));
  const add=(what,v)=>out.push({name:t(what)+' · '+v,label:t(what)+' · '+v});
  for(const l of x.l)if(!wide.has(l)&&y.l.includes(l))add('Language',l);
  if(a.record===b.record)add('Same filmmaker',a.maker);
  else{const m=refs(a)[0]?.id;if(m&&m===refs(b)[0]?.id)add('Same affiliation',landName(m))}
  if(a.year&&String(a.year)===String(b.year))add('Same year',a.year);
  return out;
 }
 function bridges(a,b,n=3){
  if(!a||!b||a===b||!themesOf(a).length||!themesOf(b).length||shares(a,b).length)return [];
  const key=a.id+'|'+b.id;
  if(!bridgeCache.has(key)){
   const here=new Set([workOf(a),workOf(b)]),near=[a.record,b.record],works=new Map(),lands=[a,b].map(f=>refs(f)[0]?.id);
   for(const via of themesOf(a))for(const row of index.byTheme.get(via)||[]){
    const f=byID.get(row.id);if(!f||works.has(workOf(f))||here.has(workOf(f))||near.includes(f.record)||!refs(f).length)continue;
    const x=shares(a,f),y=shares(f,b);if(!x.length||!y.length)continue;
    const land=refs(f)[0].id,score=(imageFor(f)?8:0)+(data(f).watch?6:0)+Math.min(2,x.length)+Math.min(2,y.length)+(lands.includes(land)?0:2);
    works.set(workOf(f),{f,x,y,score});
   }
   const out=[],makers=new Set();
   for(const c of [...works.values()].sort((p,q)=>q.score-p.score||toss(key+p.f.id)-toss(key+q.f.id))){
    if(makers.has(c.f.record))continue;makers.add(c.f.record);out.push(c);if(out.length===3)break;
   }
   bridgeCache.set(key,out);
  }
  return bridgeCache.get(key).slice(0,n);
 }
 // One cited film is offered up to three partners: the film nearest to it by theme, one in the same language, and one of the
 // same year (24 Dec 2026). Colonial languages, which hundreds of films share, are not a reason to meet.
 const wide=new Set(['English','Spanish','French','Portuguese']),partnerCache=new Map();
 function partners(f){
  if(partnerCache.has(f.id))return partnerCache.get(f.id);
  const own=data(f).meta,tongues=own.l.filter(l=>!wide.has(l)),land=refs(f)[0]?.id,out=[],gone=new Set([workOf(f)]),makers=new Set([f.record]);
  const pick=(list,reason,weigh=()=>0)=>{
   let top=null,mark=-1;
   for(const g of list){
    if(!g||gone.has(workOf(g))||makers.has(g.record)||!refs(g).length)continue;
    const why=reason(g);if(!why)continue;
    const score=weigh(g)*4+(imageFor(g)?8:0)+(data(g).watch?6:0)+(refs(g)[0].id===land?0:2)+toss(f.id+g.id)/4294967296;
    if(score>mark){mark=score;top={f:g,why}}
   }
   if(top){gone.add(workOf(top.f));makers.add(top.f.record);out.push(top)}
  };
  const near=new Set(own.t.flatMap(v=>(index.byTheme.get(v)||[]).map(row=>byID.get(row.id))));
  pick(near,g=>t('Shared themes')+' · '+shares(f,g).join(' · '),g=>shares(f,g).length);
  if(tongues.length)pick(index.films,g=>{const l=data(g).meta.l.filter(v=>tongues.includes(v));return l.length&&t('Language')+' · '+l.join(' · ')});
  if(f.year)pick(index.films,g=>String(g.year)===String(f.year)&&t('Same year')+' · '+f.year);
  partnerCache.set(f.id,out);return out;
 }
 const lasting=min=>{const h=Math.floor(min/60),m=Math.round(min%60);return [h&&h+' h',(m||!h)&&m+' min'].filter(Boolean).join(' ')};
 // The program's length, and how much of it can be watched. A film cited under two of its directors counts once.
 function totals(items){
  const films=[...new Map(items.map(f=>[workOf(f),f])).values()],times=films.map(f=>Number(data(f).meta.row.runtime_min)||0);
  const total=Math.round(times.reduce((a,b)=>a+b,0)),blank=times.filter(n=>!n).length;
  const room=!blank&&[50,75].find(n=>total<=n);
  return [total&&say('length',lasting(total),blank),room&&say('fits',room,room-total),say('watchable',films.filter(f=>data(f).watch).length,films.length)].filter(Boolean).map(x=>x.replace(/([^.])$/,'$1.')).join(' ');
 }
 // The program as an MLA filmography: titles in italics, alphabetical, with the page where each film can be watched.
 // The words are English whatever the page's language, since MLA style is.
 const curly=v=>v.replace(/(^|[\s([“‘–—])"/g,'$1“').replace(/"/g,'”').replace(/(^|[\s([“–—])'(?=\S)/g,'$1‘').replace(/'/g,'’');
 const both=(...parts)=>[parts.map(p=>curly(p.i||p.u||p)).join(''),parts.map(p=>{const v=curly(p.i||p.u||p).replace(/&/g,'&amp;').replace(/</g,'&lt;');return p.i?'<i>'+v+'</i>':v}).join('')];
 const place={'youtube.com':'YouTube','youtu.be':'YouTube','vimeo.com':'Vimeo','nfb.ca':'National Film Board of Canada','onf.ca':'National Film Board of Canada','isuma.tv':'IsumaTV','archive.org':'Internet Archive','netflix.com':'Netflix','primevideo.com':'Prime Video','tubitv.com':'Tubi','cbc.ca':'CBC','pbs.org':'PBS','kanopy.com':'Kanopy'};
 function reference(f){
  const team=[...new Map(index.films.filter(g=>workOf(g)===workOf(f)).map(g=>[g.record,g])).values()].map(g=>({name:g.maker,credit:data(g).meta.row.credit||''}));
  const did=re=>team.filter(m=>re.test(m.credit)),direct=did(/direct|filmmaker/i),group=direct.length?direct:did(/produc/i).length?did(/produc/i):did(/writ/i);
  const names=group.map(m=>m.name),guests=group.map(m=>m.credit.match(/ — with (.+)$/)?.[1]).filter(Boolean).flatMap(v=>v.split(/, | and | & /)).map(v=>v.trim()).filter(Boolean);
  for(const g of guests)if(!names.includes(g))names.push(g);
  // A co-director whose partner is not recorded is not made the film's only director.
  const verb=direct.length?(names.length===1&&/co-direct/i.test(group[0].credit)?'Co-directed by ':'Directed by '):group.length&&/produc/i.test(group[0].credit)?'Produced by ':group.length?'Written by ':'';
  const people=group.length?verb+(names.length>2?names[0]+' et al.':names.join(' and ')):team.map(m=>m.name).join(' and ');
  const end=v=>/[.?!]$/.test(v)?v:v+'.',line=[{i:f.title},/[?!.…]$/.test(f.title)?' ':'. ',f.year?people+', '+f.year+'.':end(people)];
  const watch=data(f).watch,at=watch&&safe(watch.url);
  if(at){const host=at.hostname.replace(/^www\./,'');line.push(' ',{i:place[host]||lookup[host]||host},', ',at.href.replace(/^https?:\/\//,'')+'.')}
  return both(...line);
 }
 async function copyFilmography(items){
  const bare=v=>fold(v).replace(/^[^\p{L}\p{N}]+/u,'').replace(/^(?:(?:the|a|an|el|la|los|las|un|una|o|os|as|le|les) |l['’])/,'');
  const list=[...new Map(items.map(f=>[workOf(f),f])).values()].sort((a,b)=>bare(a.title).localeCompare(bare(b.title))).map(reference);
  const text=list.map(x=>x[0]).join('\n'),html=list.map(x=>'<p style="margin:0 0 0 .5in;text-indent:-.5in;line-height:2;font-family:\'Times New Roman\',serif;font-size:12pt">'+x[1]+'</p>').join('');
  try{await navigator.clipboard.write([new ClipboardItem({'text/plain':new Blob([text],{type:'text/plain'}),'text/html':new Blob([html],{type:'text/html'})})]);return ''}
  catch{try{await navigator.clipboard.writeText(text);return ''}catch{return text}}
 }
 // The third film goes into the program between the two, connected to each by the themes it shares with it.
 function join(a,b,{f,x,y}){
  if(!editor.globeCollect(f,refs(f)[0].id)){announce(t('Could not cite'));return}
  const thread=store.activeThread(),at=id=>thread.items.indexOf(id),first=Math.min(at(a.id),at(b.id)),from=at(f.id);
  if(first>=0&&from>first+1)store.reorderThread(thread.id,from,first+1);
  const tag=list=>(t('Shared themes')+' · '+list.join(' · ')).slice(0,180);
  editor.globeConnect(a.id,f.id,tag(x));editor.globeConnect(f.id,b.id,tag(y));
  editing=null;note='';exitEditor();refresh([a.id,f.id]);announce('✓ '+say('joins',f.title,a.title,b.title));
 }
 function connectionForm(items,selectedPair){
   const form=make('form'),label=make('textarea');label.maxLength=180;label.rows=2;
   const pick=i=>{const s=make('select');s.setAttribute('aria-label',t('Films')+' '+(i+1));for(const f of items)s.add(new Option(f.title,f.id));s.selectedIndex=i;return s};
   const a=pick(items.length-2),b=pick(items.length-1),save=make('button',t('Connect')+' →'),msg=make('small');
   const group=make('fieldset'),own=make('label',t('Your connection'));
   group.className='shared-themes';own.className='own-link';
   own.append(label);
   msg.setAttribute('role','status');
   const pair=make('div'),actions=make('div');
   pair.className='pair-films';actions.className='pair-actions';actions.append(msg,save);
   const pictures=[a,b].map(select=>{
    const film=make('div'),picture=make('div'),credit=make('small'),rows=['','','',''].map(()=>{const r=make('div');r.className='pair-row';return r});
    picture.className='pair-picture';credit.className='pair-credit';film.append(picture,select,credit,...rows);pair.append(film);
    const [place,topics,view,help]=rows;
    const line=(row,what,...nodes)=>{row.replaceChildren(Object.assign(make('span',what),{className:'what'}),...nodes)};
    const host=u=>{const h=u.hostname.replace(/^www\./,'');return lookup[h]||h};
    return common=>{
     const f=items[select.selectedIndex],{meta,source,description,watch,themesFrom}=data(f),id=store.current().pins[f.id]||refs(f)[0]?.id;
     picture.replaceChildren();thumbnail(picture,f);select.title=f.title;
     credit.replaceChildren(make('b',f.maker),[meta.row.credit?.split(' — ')[0],description].filter(Boolean).join(' · '));
     const land=make(id?'a':'span');land.className='where';name(land,landName(id)||f.community||t('No mapped affiliation'));if(id)land.href=url('land',id);
     const others=[...new Set(AtlasCatalogue.recordLandReferences(f.record).map(r=>landName(r.id)||r.name))].filter(n=>n&&n!==land.textContent);
     line(place,t('Filmmaker affiliation'),land,...others.map(n=>{const s=make('span');name(s,n);const d=make('span',' · ');d.append(s);return d}));
     const terms=make('span');
     for(const [i,term] of meta.t.entries()){if(i)terms.append(' · ');terms.append(make(common.includes(term)?'mark':'span',term))}
     line(topics,t('Themes'),meta.t.length?terms:make('span',t('No themes recorded.')));
     const from=themesFrom||(meta.t.length?safe(window.ATLAS_THEMES_1103?.films?.[f.film]?.[4])||safe(meta.themeSource):null),credited=safe(meta.creditSource);
     const links=[];
     if(from)links.push([t('Themes'),from]);if(source)links.push([t('Affiliation'),source]);if(credited)links.push([t('Credit'),credited]);
     line(view,t('Source'),...links.map(([what,u])=>{const a=external(host(u)+' ↗',u.href);a.title=what;const d=make('span');d.className='cites';d.append(what+' ',a);return d}));
     const ask=link(t('Request a correction or withdrawal'),'corrections.html?'+new URLSearchParams({about:f.title+' — '+f.maker,maker:f.record,film:f.film||''}));
     help.replaceChildren(...(watch?[external(watchLabel(watch)+' ↗',watch.url)]:[]),ask);
    };
   });
   const recorded=make('div');recorded.className='pair-recorded';
   const third=make('section'),caveat=make('p',t('The line runs between the lands the atlas links to each filmmaker. It does not say that either film is about that land, or that the nations are related.'));
   third.className='pair-bridge';caveat.className='pair-note';
   form.append(pair,recorded,third,group,own,actions,caveat);
   function offer(x,y){
    const found=bridges(x,y);third.hidden=!found.length;third.replaceChildren();if(!found.length)return;
    const list=make('div');list.className='bridges';
    for(const c of found){
     const card=make('article'),art=make('span'),{description,watch}=data(c.f);art.className='art';thumbnail(art,c.f);
     const leg=(film,terms)=>{const p=make('p');p.append(make('b',terms.join(' · ')),' + '+film.title);return p};
     const add=button('＋ '+t('Add between them'),()=>join(x,y,c));add.setAttribute('aria-label',t('Add between them')+' · '+c.f.title);
     card.append(art,make('strong',c.f.title),make('small',[c.f.maker,landName(refs(c.f)[0].id),description].filter(Boolean).join(' · ')),leg(x,c.x),leg(y,c.y),add);list.append(card);
    }
    third.append(make('h2',t('A third film can join them.')),make('p',t('Each of these shares a theme with both.')),list);
   }
   const chosen=new Set();
   const capture=()=>{
    editing=chosen.size||label.value?{id:store.current().id,pair:[a.value,b.value],text:label.value,tags:[...chosen]}:null;
   };
   function updateThemes(){
    chosen.clear();msg.textContent='';group.replaceChildren();
    {const p=byID.get(a.value),q=byID.get(b.value),common=p&&q&&p!==q?shares(p,q):[];pictures.forEach(update=>update(common));offer(p,q)}
    recorded.replaceChildren(...pairLinks(a.value,b.value).map(edge=>make('p','✓ '+edge.label)));
    const x=byID.get(a.value),y=byID.get(b.value);
    group.hidden=!x||!y||x===y;
    if(group.hidden){displayPair(items,a,b);msg.textContent=t('Choose two different films.');return}
    const found=reasons(x,y),themes=found.filter(r=>r.theme);
    displayPair(items,a,b);
    group.append(make('legend',t(found.length?'How they meet':!themesOf(x).length||!themesOf(y).length?'No themes recorded.':'No shared themes listed.')));
    // Until the two are connected their shared themes are already chosen, so one press of Connect is enough.
    if(!pairLinks(x.id,y.id).length)for(const r of themes)if([...chosen,r.name].join(' · ').length<150)chosen.add(r.name);
    for(const {name:term} of found){
     const chip=button(term,()=>{
      if(chosen.has(term))chosen.delete(term);else chosen.add(term);
      chip.setAttribute('aria-pressed',String(chosen.has(term)));capture();msg.textContent='';
     });
     chip.setAttribute('aria-pressed',String(chosen.has(term)));group.append(chip);
    }
   }
   a.onchange=b.onchange=()=>{updateThemes();capture()};
   if(selectedPair)[a.value,b.value]=selectedPair;
   if(editing){[a.value,b.value]=editing.pair;label.value=editing.text}
   updateThemes();
   if(editing){
    chosen.clear();
    for(const chip of group.querySelectorAll('button')){const on=editing.tags.includes(chip.textContent);if(on)chosen.add(chip.textContent);chip.setAttribute('aria-pressed',String(on))}
   }
   label.oninput=()=>{capture();msg.textContent=''};
   form.onsubmit=e=>{
    e.preventDefault();
    if(a.value===b.value){msg.textContent=t('Choose two different films.');return}
    const known=reasons(byID.get(a.value),byID.get(b.value)),shared=known.filter(r=>r.theme&&chosen.has(r.name)).map(r=>r.name);
    const tags=[shared.length&&t(shared.length>1?'Shared themes':'Shared theme')+' · '+shared.join(' · '),...known.filter(r=>!r.theme&&chosen.has(r.name)).map(r=>r.name)].filter(Boolean).join(' · ');
    const reason=[tags,label.value.trim()].filter(Boolean).join(' — ');
    if(!reason){msg.textContent=t(group.querySelector('button')?'Choose a theme or describe the connection.':'Say how they meet.');label.focus();return}
    // Match the collection store's limit before it can truncate a visitor's words.
    if(reason.length>180){msg.textContent=t('Shorten the connection to 180 characters.');return}
    if(!editor.globeConnect(a.value,b.value,reason)){msg.textContent=t('Could not add connection.');return}
    editing=null;note='';exitEditor();refresh([a.value,b.value]);announce('✓ '+reason);
   };
   return form;
 }
 // One film in: up to three that could join it.
 function partnerList(first){
  const offers=partners(first);if(!offers.length)return;
  const list=make('div');list.className='results partners';
  drawer.append(Object.assign(make('p',t('Films it could meet')),{className:'label'}),list);
  for(const {f,why} of offers){
   const b=button('',()=>{if(editor.globeCollect(f,refs(f)[0].id)){seek='';note='';refresh([first.id,f.id]);announce('✓ '+f.title)}else announce(t('Could not cite'))},'hit');
   b.title=t('Add a film');thumbnail(b,f);
   const label=make('span','＋ '+f.title);label.append(make('small',why),make('small',[f.maker,landName(refs(f)[0].id)].filter(Boolean).join(' · ')));b.append(label);list.append(b);
  }
 }
 // Two films or more: each film beside the next, with what they share. One press on a reason connects them, a second press
 // takes the connection away. The films themselves are in the strip below and are not listed again here (25 Dec 2026).
 function meetings(items,c){
  const rows=items.slice(1).map((f,i)=>[items[i],f]),beside=(x,y)=>rows.some(([p,q])=>(p.id===x&&q.id===y)||(p.id===y&&q.id===x));
  drawer.append(Object.assign(make('h3',t('How they meet')),{className:'meet-title'}));
  let hinted=false;
  for(const [a,b] of rows){
   const box=make('section'),head=make('p'),chips=make('div'),found=reasons(a,b),links=pairLinks(a.id,b.id),used=new Set();
   box.className='meet';head.className='meet-pair';chips.className='meet-chips';
   head.append(link(a.title,filmURL(a,c.pins[a.id]||refs(a)[0]?.id)),' + ',link(b.title,filmURL(b,c.pins[b.id]||refs(b)[0]?.id)));
   for(const r of found){
    const held=links.find(edge=>edge.label===r.label);
    // A reason already kept inside a longer connection is read there, below the buttons.
    if(held)used.add(held.id);else if(links.some(edge=>edge.label.includes(r.name)))continue;
    const chip=button((held?'✓ ':'＋ ')+r.name,()=>{
     if(held)store.removeLink(held.id);
     else if(!editor.globeConnect(a.id,b.id,r.label)){announce(t('Could not add connection.'));return}
     note='';refresh([a.id,b.id]);announce((held?t('Removed')+' · ':'✓ ')+r.name);
    });
    chip.setAttribute('aria-pressed',String(!!held));chips.append(chip);
   }
   if(found.length&&!hinted&&!links.length){hinted=true;box.append(Object.assign(make('p',t('Press what joins them.')),{className:'note'}))}
   if(!found.length)chips.append(make('span',t('They share no theme, language, year or affiliation.')));
   box.prepend(head);box.append(chips);
   for(const edge of links)if(!used.has(edge.id))box.append(tie(edge,edge.label));
   box.append(button(t(!found.some(r=>r.theme)&&bridges(a,b,1).length?'Find a film between them':'Compare the two')+' →',()=>{editing=null;connections([a.id,b.id]);openEditor(true)},'meet-more'));
   drawer.append(box);
  }
  for(const edge of c.links){
   const a=byID.get(edge.source),b=byID.get(edge.target);if(!a||!b||beside(edge.source,edge.target))continue;
   drawer.append(tie(edge,a.title+' + '+b.title+' · '+edge.label));
  }
 }
 function tie(edge,words){
  const p=make('p',words),x=button('×',()=>{store.removeLink(edge.id);refresh()},'remove');p.className='tie';
  x.setAttribute('aria-label',t('Remove')+' · '+words);x.title=t('Remove');p.append(x);return p;
 }
 // Fill a class of 50 or 75 minutes: films that can be watched online, nearest by theme to those already in, none longer than
 // the time left. Films already chosen stay; each addition can be taken off in the strip.
 function fillClass(items,limit){
  const time=f=>Number(data(f).meta.row.runtime_min)||0,held=[...items],makers=new Set(items.map(f=>f.record)),works=new Set(items.map(workOf));
  let left=limit-held.reduce((n,f)=>n+time(f),0),added=0;
  const pool=index.films.filter(f=>refs(f).length&&time(f)&&time(f)<=left&&data(f).watch&&!works.has(workOf(f)));
  while(left>=3&&added<8){
   let top=null,mark=0;
   for(const f of pool){
    const min=time(f);if(min>left||works.has(workOf(f))||makers.has(f.record))continue;
    // It stands beside the last film, so a theme shared with that one counts for most.
    const near=shares(f,held[held.length-1]).length*2+Math.max(...held.map(g=>shares(f,g).length));if(!near)continue;
    // Closer themes first, then films that use the time left well.
    const score=near*4+(imageFor(f)?2:0)+4*Math.min(1,min/Math.max(1,left/2))+toss(items[0].id+f.id)/4294967296;
    if(score>mark){mark=score;top=f}
   }
   if(!top||!editor.globeCollect(top,refs(top)[0].id))break;
   held.push(top);works.add(workOf(top));makers.add(top.record);left-=time(top);added++;
  }
  seek='';note=added?'':t('No film that fits was found.');refresh();if(added)announce('✓ '+plural(added,'film'));
 }
 // The program on paper: stills, credits, what joins the films, and where each can be watched. It opens in a page of its own.
 function printProgram(items,c){
  const page=window.open('','_blank');if(!page){announce(t('Could not create link'));return}
  const d=page.document,add=(to,tag,words,cls)=>{const el=d.createElement(tag);if(words)el.textContent=words;if(cls)el.className=cls;to.append(el);return el};
  d.documentElement.lang=AtlasI18n.get();d.title=t('Program')+' · Indigenous Cinema Atlas';
  const base=add(d.head,'base');base.href=new URL('./',location.href).href;
  const font=add(d.head,'link');font.rel='stylesheet';font.href='assets/fonts72.css?v=2-letters';
  add(d.head,'style',`@page{margin:18mm}body{font:400 15px/1.45 'Atlas Sans','Atlas Sans Marks',sans-serif;color:#14181c;max-width:760px;margin:32px auto;padding:0 20px}h1,h2{font-family:'Atlas Serif','Atlas Serif Marks',Georgia,serif;font-weight:400;margin:0}h1{font-size:34px}h2{font-size:22px;line-height:1.2}p{margin:3px 0}.film{display:grid;grid-template-columns:200px 1fr;gap:18px;padding:16px 0;border-top:1px solid #c9ced4;break-inside:avoid}.film img{width:200px;aspect-ratio:16/9;object-fit:cover}.none{width:200px;aspect-ratio:16/9;background:#1b2c47;color:#f6f0e1;display:grid;place-items:center;text-align:center;font-family:'Atlas Serif','Atlas Serif Marks',Georgia,serif;padding:12px;box-sizing:border-box;print-color-adjust:exact;-webkit-print-color-adjust:exact}.meet{font-style:italic;margin:0 0 12px 218px}small,.quiet{color:#515b70;font-size:13px;overflow-wrap:anywhere}button{font:inherit;padding:8px 16px;margin:14px 0;cursor:pointer}@media print{button{display:none}body{margin:0;padding:0;max-width:none}}`);
  const body=d.body;add(body,'h1',t('Program'));add(body,'p',totals(items),'quiet');
  const go=add(body,'button',t('Print'));go.onclick=()=>page.print();
  items.forEach((f,i)=>{
   const {description,watch,meta}=data(f),box=add(body,'div','','film'),src=imageFor(f);
   if(src){const img=add(box,'img');img.referrerPolicy='no-referrer';img.alt='';img.onerror=()=>{const x=d.createElement('div');x.className='none';x.textContent=f.title;img.replaceWith(x)};img.src=src}else add(box,'div',f.title,'none');
   const words=add(box,'div');add(words,'h2',(i+1)+'. '+f.title);
   add(words,'p',[f.maker,landName(c.pins[f.id]||refs(f)[0]?.id)].filter(Boolean).join(' · '));add(words,'p',description,'quiet');
   if(meta.t.length)add(words,'p',meta.t.join(' · '),'quiet');
   const u=watch&&safe(watch.url);if(u)add(words,'p',u.href,'quiet');
   const next=items[i+1];if(next)for(const edge of pairLinks(f.id,next.id))add(body,'p',(i+1)+' + '+(i+2)+' · '+edge.label,'meet');
  });
  for(const edge of c.links){const a=items.findIndex(f=>f.id===edge.source),b=items.findIndex(f=>f.id===edge.target);if(a>=0&&b>=0&&Math.abs(a-b)>1)add(body,'p',(a+1)+' + '+(b+1)+' · '+edge.label,'meet')}
  add(body,'p','indigenouscinemaatlas.org · '+new Date().toLocaleDateString(AtlasI18n.get(),{dateStyle:'long'}),'quiet');
 }
 function connections(selectedPair){
  const c=store.current(),thread=store.activeThread(),items=programItems(c,thread);
  pageBody.querySelector('form')?.remove();
  renderStrip(items,thread);
  if(editing&&(editing.id!==c.id||!editing.pair.every(id=>items.some(f=>f.id===id))))editing=null;
  if(items.length>1)pageBody.append(connectionForm(items,selectedPair));else exitEditor();
  const keep=drawer.dataset.task===task?drawer.scrollTop:0;
  drawer.replaceChildren();drawer.dataset.task=task;
  frame.classList.toggle('drawing',task==='draw'&&!roam);
  if(task==='theme'){themeRows();drawer.scrollTop=keep;return}
  if(task==='draw'||task==='result'){lineTask();drawer.scrollTop=keep;return}
  if(task==='play'){program();return}
  head(t('Connect'),'×',back);
  drawer.append(Object.assign(make('p',t('Choose a name on the globe to add films.')),{className:store.current().items.length?'land-hint':'land-hint phone-hint'}));
  if(items.length<2)drawer.append(Object.assign(make('p',t(items.length?'Add a second film.':'How can films encounter each other?')),{className:'lede'}));
  const find=make('input'),found=make('div');find.type='search';find.placeholder=t('Type a title or a filmmaker');find.setAttribute('aria-label',t('Add a film'));find.value=seek;found.className='results';
  const hits=()=>{
   found.replaceChildren();const q=fold(seek.trim());if(q.length<2)return;
   const have=new Map(items.map(f=>[galleryKey(f),f]));
   const rows=oneEach(index.films.filter(f=>refs(f).length&&(fold(f.title).includes(q)||fold(f.maker).includes(q)))).map(row=>row.f).sort((a,b)=>Number(fold(b.title)===q)-Number(fold(a.title)===q)||Number(fold(b.title).startsWith(q))-Number(fold(a.title).startsWith(q))).slice(0,6);
   for(const f of rows){
    const existing=have.get(galleryKey(f));
    const b=button('',()=>{
     if(existing)removeFilm(existing);
     else if(editor.globeCollect(f,refs(f)[0].id)){seek='';note='';refresh();announce('✓ '+f.title,true)}
     else{announce(t('Could not cite'));return}
     drawer.querySelector('input[type=search]')?.focus();
    },'hit');
    b.setAttribute('aria-pressed',String(!!existing));b.title=t(existing?'Remove':'Add a film');thumbnail(b,f);
    const label=make('span',(existing?'✓ ':'＋ ')+f.title);label.append(make('small',[f.maker,landName(refs(f)[0].id)].filter(Boolean).join(' · ')));b.append(label);found.append(b);
   }
   if(!rows.length)found.append(make('p',t('No matches')));
  };
  find.oninput=()=>{seek=find.value;clearTimeout(debounce);debounce=setTimeout(hits,140)};
  find.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();clearTimeout(debounce);hits();const hit=found.querySelector('.hit');if(hit&&hit.getAttribute('aria-pressed')!=='true'){seek='';hit.click()}}};
  drawer.append(find,found);hits();
  // An existing program has its own filmstrip. Add directly to it without
  // opening a second selection tray. Keep batch creation for a fresh program.
  const choose=items.length?themeMenu('',theme=>{choose.value='';openGallery('',theme)})
   :button(t('Choose by theme'),()=>{task='theme';connections()});
  row(choose,button(t('Draw'),()=>{task='draw';trail=null;crossed=[];roam=false;connections();layout()}));
  if(note)drawer.append(Object.assign(make('p',note),{className:'note'}));
  if(items.length===1)partnerList(items[0]);
  if(items.length>1)meetings(items,c);
  if(items.length){
   drawer.append(Object.assign(make('p',totals(items)),{className:'note totals'}));
   const tools=row();
   if(items.length>1)tools.append(button(t('Play'),()=>{task='play';playAt=0;connections();layout()}));
   tools.append(button(t('Save'),e=>{
    if(!store.persist()){e.currentTarget.textContent=t('Could not save');return}
    const url=new URL(location.href);if(url.hash.startsWith('#weave='))url.hash='';
    history.replaceState({...history.state,savedProgram:store.current().id},'',url);
    e.currentTarget.textContent='✓ '+t('Saved in this browser');
   }));
   if(items.length>1)tools.append(button(t('Share'),async e=>{const b=e.target;let url='';try{url=await (editor.shareURLAsync?editor.shareURLAsync('globe'):editor.shareURL('globe'))}catch{}
    // The receiving editor rejects payloads above 100,000 characters.
    if(!url||new URL(url).hash.length>100007){b.textContent=t('Could not create link');return}
    try{await navigator.clipboard.writeText(url);b.textContent='✓ '+t('Link copied')}
    catch{
     const box=drawer.querySelector('input[readonly]')||make('input');
     box.readOnly=true;box.value=url;box.setAttribute('aria-label',t('Share'));tools.after(box);box.select();
    }
   }));
   const sheet=button(t('Print'),()=>printProgram(items,c));sheet.title=t('Print the program');tools.append(sheet);
   const mla=button(t('Copy as an MLA filmography'),async()=>{
    const left=await copyFilmography(items);drawer.querySelector('.mla-text')?.remove();
    if(!left){mla.textContent='✓ '+t('Filmography copied');return}
    // Where the browser refuses the clipboard, the list is shown, chosen and ready to copy by hand.
    const box=make('textarea',left);box.className='mla-text';box.readOnly=true;box.rows=6;box.setAttribute('aria-label',t('Copy as an MLA filmography'));tools.after(box);box.select();
   });
   tools.append(mla);
   const lesson=row(Object.assign(make('span',t('Make a class')),{className:'what'}),...[50,75].map(n=>button(n+' min',()=>fillClass(items,n))));lesson.classList.add('lesson');
  }
  drawer.scrollTop=keep;
 }
 function filters(){
  const top=make('div');top.className='drawerTop';top.append(make('h2',t('Filters')),button('×',back,'close'));drawer.append(top);
  const form=make('form');
  const opts=[
   ['period',t('Timeline'),new Set(index.films.map(f=>f.year&&Math.floor(Number(f.year)/20)*20).filter(y=>y>1800))],
   ['language',t('Languages'),new Set(index.films.flatMap(f=>data(f).meta.l))],
   ['form',t('Genre'),new Set(index.films.map(f=>data(f).meta.f).filter(Boolean))],
   ['length',t('Length'),new Set(index.films.map(f=>data(f).meta.n).filter(Boolean))],
   ['theme',t('Themes'),new Set(index.byTheme.keys())]
  ];
  // Each choice changes the globe at once (John, 20 Dec 2026): the drawer stays open, the camera stays where it is, and
  // the address is replaced, not added to, so Back leaves the filters in one step. Nothing waits for a button.
  const apply=focus=>{
   const q=new URLSearchParams({menu:'more'});for(const [key,val] of new FormData(form))if(val)q.set(key,val);
   remember();history.replaceState({...history.state,camera:camera()},'','?'+q);route();
   (focus?drawer.querySelector('select[name="'+focus+'"]'):drawer.querySelector('select'))?.focus();
  };
  let chosen=0;
  for(const [key,title,values] of opts){
   const wrap=make('label'),el=make('select');el.name=key;el.setAttribute('aria-label',title);el.add(new Option(title,''));
   for(const val of [...values].sort())el.add(new Option(key==='period'?val+'–'+(val+19):val,val));
   el.value=params.get(key)||'';el.onchange=()=>apply(key);
   // once a value is chosen the box shows only the value, so its name sits above it
   if(el.value){wrap.className='on';chosen++}
   wrap.append(make('span',title),el);form.append(wrap);
  }
  const n=initial?new Set(filmKeys.values()).size:nWorks(films);
  const submit=make('button',n.toLocaleString('en-US')+' '+nouns.film[tongue()].split('|')[n===1?0:1]+' →');submit.disabled=!n;
  if(chosen){const clear=button(t('Clear'),()=>{form.reset();for(const el of form.querySelectorAll('select'))el.value='';apply('')},'clear-filters');clear.type='button';form.append(clear)}
  form.append(submit);
  form.onsubmit=e=>{e.preventDefault();const q=new URLSearchParams();for(const [key,val] of new FormData(form))if(val)q.set(key,val);navigate(q)};
  drawer.append(form);
 }
 function localize(){
  all('[data-text]').forEach(el=>el.textContent=t(el.dataset.text));
  $('.prev').setAttribute('aria-label',t('Previous film'));$('.next').setAttribute('aria-label',t('Next film'));
  $('.lang select').value=AtlasI18n.get();$('.lang span').textContent=AtlasI18n.get().toUpperCase();
  // The film count, back at the top of the Atlas (John, 19 Dec 2026): the Atlas's one count of films, as on the Index, and a way into it.
  $('.count').textContent=new Set(filmKeys.values()).size.toLocaleString('en-US')+' '+nouns.film[tongue()].split('|')[1];
  lights();southLabel();$('.help').title=t('How the map works');$('.help').setAttribute('aria-label',$('.help').title);
  const families=$('#families');families.replaceChildren();
  const genre=params.get('form')||'';
  if(term||genre)families.append(link(t(term?'All themes':'All genres')+' ×','./'));
  for(const [group,themes] of Object.entries(ATLAS_THEMES_1103.families)){
   const d=make('details');d.name='family';d.append(make('summary',t(AtlasI18n.family(group))),...themes.map(themeLink));families.append(d);
  }
  // Genre (John, 19 Dec 2026): the forms films are filed under, as one more group under the themes. A genre keeps the theme
  // already chosen, so "Land · Documentary" is two presses; films with no form recorded are in no genre.
  {const forms=[...new Set(index.films.map(f=>editor.globeMetadata(f)?.f).filter(Boolean))].sort();   // the form alone: a film's whole record is read when it is opened (27 Dec 2026)
   if(forms.length){
    const d=make('details');d.name='family';d.className='genre';d.append(make('summary',t('Genre')));
    for(const v of forms){
     const q=new URLSearchParams();if(term)q.set('themes',JSON.stringify(filter));q.set('form',v);
     const a=link(v,'?'+q);if(v===genre)a.setAttribute('aria-current','true');d.append(a);
    }
    families.append(d);
   }}
  if(mode==='collection')for(const a of families.querySelectorAll('a')){
   const dest=new URL(a.href);dest.searchParams.set('menu','collection');a.href=dest.href;
  }
  // The globe's other filters (period, language, form, length), one press from the themes list since they left the menu (19 Dec 2026).
  else{const more=link(t('More filters')+' →','?menu=more');more.className='more-filters';families.append(more)}
  $('.filter span').textContent=[term,genre].filter(Boolean).join(' · ')||t('All themes');
  for(const n of soon){n.el.firstChild.textContent=t(n.name);n.el.lastChild.textContent=t('Under construction')}
  readerPlay.textContent=t('Play this theme');readerPlay.title=t('One still from each land, in silence.');readerEnd.textContent=t('End');roomPlay.textContent=t('Show in a room');roomPlay.title=t('Full screen and silent. One theme follows another until you end it.');
  tally();
 }
 function popup(b){
  for(const toggle of all('[aria-controls]')){
   const box=root.getElementById(toggle.getAttribute('aria-controls'));
   box.hidden=toggle!==b||!box.hidden;toggle.setAttribute('aria-expanded',!box.hidden);
  }
  schedule();
 }
 function navigate(dest,preserve=false){
  const q=new URLSearchParams(dest);remember();
  history.pushState({atlasStep:true,camera:preserve?camera():null,credit:preserve&&!q.has('film')?current()?.f.id:null},'',q.size?'?'+q:base.href);
  route();
 }
 function back(){if(history.state?.atlasStep)history.back();else navigate('')}
 function route(){
  if(confirmClear.open)confirmClear.close();
  galleryLand='';markCards=null;gallery.remove();gallery.replaceChildren();hideEditor();originPage='';
  dock.hidden=true;host.removeAttribute('program');feedback.textContent='';
  cancelZoom();clearTimeout(photoTimer);
  clearTimeout(timer);clearTimeout(debounce);clearTimeout(moveTimer);cancelAnimationFrame(raf);serial++;
  params=new URLSearchParams(location.search);
  for(const [key,val] of new URLSearchParams(location.hash.slice(1)))if(['maker','film','land'].includes(key)&&!params.has(key))params.set(key,val);
  for(const key of [...params.keys()])if(!['menu','film','land','maker','theme','themes','q','by','map','open','language','period','form','length'].includes(key))params.delete(key);
  // Preserve the incoming snapshot for reload and copying the address.
  // Importing the snapshot does not save it to the visitor's library.
  const share=location.hash.startsWith('#weave=')?location.hash:'';
  if(share&&!params.has('menu'))params.set('menu','collection');
  const address=base.href+(params.size?'?'+params:'')+share;
  if(location.href!==address)history.replaceState(history.state,'',address);
  mode=params.get('menu')||(params.has('q')?'find':'');
  narrow=host.clientWidth<=900;
  full=params.get('map')==='full'&&!mode&&!narrow;
  searchTab=['Films','Filmmakers','Lands'].includes(params.get('by'))?params.get('by'):'Films';
  searchText=params.get('q')||'';detail=params.get('open')==='film'||params.get('open')==='play';
  const fid=params.get('film'),mid=params.get('maker'),rawLand=params.get('land'),lid=AtlasCatalogue.landById(rawLand)?.id||rawLand;
  const requested=byID.get(fid)||index.films.find(f=>f.film===fid&&(!mid||mid===f.record));
  try{filter=JSON.parse(params.get('themes')||'[]')}catch{filter=[params.get('themes')]}
  if(!Array.isArray(filter))filter=[];
  if(params.has('theme'))filter=[params.get('theme')];
  term=filter.join(' · ');scope='';groups=allGroups;playing=false;
  let pool=index.films;
  if(term)pool=pool.filter(f=>filter.every(t=>data(f).meta.t.includes(t)));
  for(const [key,field] of [['language','l'],['form','f'],['length','n']]){
   const val=params.get(key);if(!val)continue;
   pool=pool.filter(f=>[data(f).meta[field]].flat().includes(val));scope=val;
  }
  if(params.has('period')){const y=Number(params.get('period'));pool=pool.filter(f=>+f.year>=y&&+f.year<y+20);scope=String(y)}
  if(pool!==index.films)groups=groupByLand(pool);
  // Connect keeps every name on the globe. Only cited films carry a still.
  seek='';task='';picked=[];trail=null;crossed=[];roam=false;inking=null;playFilm=null;note='';webKey=null;
  gatherCited();
  frame.classList.toggle('connect',mode==='collection');if(paintLand){paintLand.look.shade=.55;paintLand.look.sea=mode==='collection'?0:1}
  initial=!term&&!scope&&!lid&&!mid&&!fid;stopGlide();reading=room=false;trip=[];
  if(!initial||mode||full||detail||narrow)cinema=false;
  if(initial)films=credits=featured;
  else{
   if(lid){pool=groups.get(lid)||[];scope=landName(lid)}
   if(mid){pool=pool.filter(f=>f.record===mid);scope=pool[0]?.maker||scope}
   if(!lid&&!mid&&fid&&!term&&!scope)pool=requested?[requested]:[];
   if(fid&&(!requested||!pool.includes(requested)))pool=[];
   scope=scope||term||t('Films');
   const ordered=pool.map(f=>entry(f,lid));
   credits=ordered.sort((a,b)=>Number(!!imageFor(b.f))-Number(!!imageFor(a.f)));
   // One place in the list for each film, so its position and its total count what "Films" counts. A film asked for keeps
   // the credit it was asked by; its other filmmakers are named in the film list and the details.
   const asked=requested||byID.get(history.state?.credit),works=new Map();
   for(const i of credits){const w=workOf(i.f);if(!works.has(w)||i.f===asked)works.set(w,i)}
   films=[...works.values()];
   if(term&&!mode&&['reader','room'].includes(params.get('open'))){
    const reel=readerReel(films,requested);
    if(reel.length>1){reading=true;films=reel;trip=reel.map(i=>points.get(i.land));full=false;cinema=!narrow;room=params.get('open')==='room'}
    else params.delete('open');
   }
  }
  const active=requested||byID.get(history.state?.credit);
  selected=Math.max(0,films.findIndex(i=>i.f===active));primary=current()?.land||'';
  if(!active&&!initial&&!reading&&films.length){const preferred=best(films.map(i=>i.f));selected=films.findIndex(i=>i.f===preferred);primary=current().land}
  if(mode)primary='';
  playing=reading?room||!motion.matches:initial&&!motion.matches&&!mode&&!full&&!history.state?.atlasStep&&!history.state?.credit;
  $('.bar nav a[aria-current]')?.removeAttribute('aria-current');
  $(mode==='collection'?'.bar nav a[href="?menu=collection"]':'.bar nav a[href="./"]').setAttribute('aria-current','page');
  const cam=history.state?.camera;[lon,lat]=cam?.center||[-92,13];rad=cam?.zoom||1;
  if(reading){[lon,lat]=trip[selected];rad=1.55}
  still.remove();still.removeAttribute('src');article.hidden=!!mode||full||!films.length;drawer.hidden=!mode&&!!films.length;
  drawer.replaceChildren();drawer.scrollTop=article.scrollTop=frame.scrollTop=host.scrollTop=0;
  frame.classList.toggle('reading',reading);host.toggleAttribute('room',room);stayAwake(room);
  localize();popup();resize();draw();
  if(!mode&&current()){
   if(reading)readerStrip();
   else if(!initial&&primary)fit(primary,!cam||!!lid&&rad<1.15);
   paintStill(current());render();
  }else{
   $('.water').replaceChildren();
   if(mode==='find')search();
   else if(mode==='more'||mode==='theme')filters();
   else if(mode==='collection')connections();
   else if(mode==='films')filmList();
   else drawer.append(make('h2',t('No matches')),button('← Atlas',()=>navigate('')));
  }
  layout();schedule();titleNow();
  if(mode==='collection'&&params.get('open')==='connection'){
   if(!summary.disabled)openEditor();
   else{
    params.delete('open');const url=new URL(location.href);url.searchParams.delete('open');
    history.replaceState({...history.state,connectionPage:false},'',url);
   }
  }
  if(narrow&&mode&&mode!=='collection')frame.scrollTo({top:Math.max(0,mapH*.55)});

  remember();
 }
 $('.lang select').onchange=e=>{AtlasI18n.set(e.target.value);route()};
 // The lights: the moon in the bar keeps one setting for the Atlas and every page (the pages read the same key).
 function lights(){
  const night=doc.dataset.readingTheme==='night',moon=$('.mast-moon');host.toggleAttribute('night',night);
  if(moon){moon.setAttribute('aria-pressed',night);moon.title=t(night?'Switch to the day theme':'Switch to the night theme');moon.setAttribute('aria-label',moon.title)}
 }
 $('.mast-moon').onclick=()=>{
  const id=doc.dataset.readingTheme==='night'?'paper':'night';
  try{window.AtlasReadingTheme?.apply?.(id,true)}catch{}
  doc.dataset.readingTheme=id;try{localStorage.setItem('atlas-reading-theme',id)}catch{}
  lights();
 };
 new MutationObserver(lights).observe(doc,{attributes:true,attributeFilter:['data-reading-theme']});
 root.addEventListener('click',e=>{
  if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.defaultPrevented)return;
  const a=e.target.closest('a[href]');
  if(a&&!a.target){
   const dest=new URL(a.href);
   if(dest.origin===base.origin&&dest.pathname===base.pathname){
    e.preventDefault();if(detailsURL&&!mode&&a.getAttribute('href')===detailsURL){showDetails(detailsURL);return}
    navigate(dest.search,mode==='collection'&&dest.searchParams.get('menu')==='collection'||!!dest.searchParams.get('film')||dest.searchParams.has('map'));return;
   }
  }
  if(e.target.closest('.popup'))return;
  const toggle=e.target.closest('[aria-controls]');
  if(toggle||$('.popup:not([hidden])'))popup(toggle);
 });
 function keys(e){
  if(confirmClear.open)return;
  if(e.ctrlKey||e.altKey||e.metaKey)return;
  if(e.key==='Escape'){
   e.stopImmediatePropagation();const b=$('[aria-expanded=true]'),field=root.activeElement;
   if(mode==='collection'&&field?.type==='search'&&field.value){field.value='';field.dispatchEvent(new Event('input'));return}
   if(!composer.hidden)exitEditor();
   else if(b){popup();b.focus()}
   else if(mode==='collection'&&full){full=false;resize();draw()}
   else if(reading)leaveReader();
   else if(cinema)setCinema(false);
   else if(gallery.isConnected)closeGallery();
   else if(mode==='collection'&&task)leave();else if(mode||detail||full)back();return;
  }
  if(!composer.hidden||['INPUT','SELECT','TEXTAREA'].includes(root.activeElement?.tagName))return;
  if(e.key==='/'){e.preventDefault();e.stopImmediatePropagation();navigate('?menu=find');return}
  if(['+','=','-','_'].includes(e.key)){e.preventDefault();e.stopImmediatePropagation();zoom(e.key==='+'||e.key==='='?1.22:1/1.22);return}
  if(!galleryLand&&!root.activeElement?.closest('.program-dock')&&mode==='collection'&&task==='play'&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();e.stopImmediatePropagation();playAt+=e.key==='ArrowLeft'?-1:1;connections();layout();return}
  if(reading&&e.key===' '&&!root.activeElement?.closest('button,a')){e.preventDefault();$('.play').click();return}
  if(!mode&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();e.stopImmediatePropagation();$(e.key==='ArrowLeft'?'.prev':'.next').click()}
 }
 for(const [i,{f}] of featured.entries()){
  const b=button('',()=>select(i,true));b.setAttribute('aria-label',f.title);$('.ticks').append(b);
  // The programme: the same seven films as a strip of stills under the film.
  const tile=button('',()=>select(i,true));tile.title=f.title;thumbnail(tile,f,true);tile.append(make('span',f.title));$('.pstrip').append(tile);
 }
 window.addEventListener('keydown',keys,true);
 motion.addEventListener('change',()=>{if(motion.matches)stop()});
 document.addEventListener('visibilitychange',schedule);
 window.addEventListener('pageshow',e=>{if(e.persisted){store.syncDraft();route()}});
 // Films cited or cleared in another tab show here too. The store has read them by the time this runs.
 window.addEventListener('storage',e=>{if(e.key===store.draftKey){if(mode==='collection')refresh();else citation()}});
 window.addEventListener('popstate',followHistory);
 window.addEventListener('resize',()=>{cancelZoom();resize();move(true)});
 window.AtlasDesktop={programme:()=>({week:programmeWeek,films:featured.map(i=>({id:i.f.id,title:i.f.title,land:i.land}))}),look:(g,l)=>{if(!paintLand)return null;if(g)paintLand.look.grade=g;if(l!=null)paintLand.look.lift=l;land();return paintLand.look},state:()=>({menu:mode,featured:primary?{film:current()?.f.id,land:primary}:null}),camera,
  // The opening screen hands its stills to the Earth: each film asked for lands on its own land where that land is in view,
  // as a small still over its name, and the answer says where on the page it stands. The rest fade where they are.
  seat:list=>{
   const box=map.getBoundingClientRect(),taken=[];
   // The playing film's own still keeps its place.
   if(still.isConnected){const q=still.getBoundingClientRect();if(q.width)taken.push([q.left-8,q.top-8,q.width+16,q.height+16]);}
   return list.flatMap((s,i)=>{
    const c=points.get(s.land);if(!c||d3.geoDistance([lon,lat],c)>=Math.PI/2*.94)return [];
    const [x,y]=proj(c);
    if(x<20||x>2*cx-20||y<(narrow?60:120)||y>2*cy-20||Math.hypot(x-cx,y-cy)>rest()-24)return [];
    const ratio=s.w&&s.h?s.w/s.h:16/9,w=Math.round(Math.min(112,84*ratio)*scale),h=Math.round(w/ratio);
    const left=box.left+x*scale-w/2,top=box.top+y*scale-h-10*scale;
    if(taken.some(q=>q[0]<left+w&&left<q[0]+q[2]&&q[1]<top+h&&top<q[1]+q[3]))return [];
    taken.push([left,top,w,h]);
    return [{i,x:left,y:top,w,h}];
   });
  },
  seatDone:()=>{host.inert=false;schedule()},
  thumbs:()=>all('.labels img').length,openFilm:id=>navigate(url('film',id)),openMenu:m=>{navigate(url('menu',m));return true}};
 route();doc.dataset.atlasHome='ready';host.style.visibility='visible';
 document.fonts.ready.then(layout);
};
})();
