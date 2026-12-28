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
 Years:['Años','Anos','Années'],'All films':['Todas las películas','Todos os filmes','Tous les films'],
 'Undated films are left out.':['No se incluyen las películas sin fecha.','Os filmes sem data ficam de fora.','Les films sans date ne sont pas inclus.'],
 'Previous year':['Año anterior','Ano anterior','Année précédente'],'Next year':['Año siguiente','Ano seguinte','Année suivante'],
 'No films':['Ninguna película','Nenhum filme','Aucun film'],
 'Copy a link to this view':['Copiar un enlace a esta vista','Copiar um link para esta vista','Copier un lien vers cette vue'],
 'The arrow keys go from land to land once the globe is chosen with Tab.':['Las teclas de flecha van de tierra en tierra cuando el globo se elige con Tab.','As teclas de seta vão de terra em terra quando o globo é escolhido com Tab.','Les touches fléchées vont de terre en terre une fois le globe choisi avec Tab.'],
 'Mapped place':['Lugar en el mapa','Local no mapa','Lieu sur la carte'],
 'Filmmaker affiliation':['Afiliación del cineasta','Afiliação do cineasta','Affiliation du cinéaste'],
 'Also by':['También de','Também de','Aussi de'],'Also credited':['También en los créditos','Também nos créditos','Également au générique'],
 'Filmmaker’s page':['Página de cineasta','Página de cineasta','Page de cinéaste'],'Theme page':['Página del tema','Página do tema','Page du thème'],
 'Film page':['Página de la película','Página do filme','Page du film'],'Hide details':['Ocultar detalles','Ocultar detalhes','Masquer les détails'],
 Producer:['producción','produção','production'],'Executive producer':['producción ejecutiva','produção executiva','production déléguée'],Writer:['guion','roteiro','scénario'],
 Cinematography:['fotografía','fotografia','image'],Camera:['cámara','câmera','caméra'],Editor:['montaje','montagem','montage'],Story:['argumento','argumento','histoire'],
 'Assistant director':['asistencia de dirección','assistência de direção','assistance à la réalisation'],Artist:['artista','artista','artiste'],
 Cite:['Citar','Citar','Citer'],Cited:['Citada','Citado','Cité'],Playing:['En curso','Em exibição','En cours'],
 Paused:['En pausa','Em pausa','En pause'],of:['de','de','sur'],Land:['Tierra','Terra','Terre'],Filmmaker:['Cineasta','Cineasta','Cinéaste'],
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
 'Add and connect in this order':['Añadir y conectar en este orden','Adicionar e conectar nesta ordem','Ajouter et connecter dans cet ordre'],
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
 'Print the programme':['Imprimir el programa','Imprimir o programa','Imprimer le programme'],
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
 Title:['Título','Título','Titre'],'Opening line':['Frase inicial','Frase de abertura','Phrase d’ouverture'],Question:['Pregunta','Pergunta','Question'],
 'Make it yours':['Hazlo tuyo','Torne-o seu','Faites-en le vôtre'],'Back to the Atlas':['Volver al Atlas','Voltar ao Atlas','Retour à l’Atlas'],
 'Made by a reader. The words are theirs, not the Atlas’s.':['Hecho por un lector. Las palabras son suyas, no del Atlas.','Feito por um leitor. As palavras são dele, não do Atlas.','Composé par un lecteur. Les mots sont les siens, non ceux de l’Atlas.'],
 'This link could not be read.':['No se pudo leer este enlace.','Não foi possível ler este link.','Ce lien n’a pas pu être lu.'],
 'Assignment link':['Enlace para una tarea','Link para uma tarefa','Lien pour un devoir'],'Question for the class':['Pregunta para la clase','Pergunta para a turma','Question pour la classe'],
 'Write the question first.':['Escribe primero la pregunta.','Escreva primeiro a pergunta.','Écrivez d’abord la question.'],'Copy link':['Copiar el enlace','Copiar o link','Copier le lien'],
 'Your other programmes':['Tus otros programas','Seus outros programas','Vos autres programmes'],'New programme':['Programa nuevo','Novo programa','Nouveau programme'],
 'Your earlier programme is kept, at the foot of this panel.':['Tu programa anterior se conserva al pie de este panel.','Seu programa anterior continua ao pé deste painel.','Votre programme précédent est conservé au bas de ce panneau.'],
 'Remove this programme?':['¿Quitar este programa?','Remover este programa?','Retirer ce programme ?'],'Yes, remove':['Sí, quitar','Sim, remover','Oui, retirer'],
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
 add:[n=>n===1?'Add this film':`Add these ${n} films`,n=>n===1?'Añadir esta película':`Añadir estas ${n} películas`,n=>n===1?'Adicionar este filme':`Adicionar estes ${n} filmes`,n=>n===1?'Ajouter ce film':`Ajouter ces ${n} films`],
 added:[(f,n)=>`${f} added`,(f,n)=>`${f} añadida${n===1?'':'s'}`,(f,n)=>`${f} adicionado${n===1?'':'s'}`,(f,n)=>`${f} ajouté${n===1?'':'s'}`],
 apart:[n=>n===1?'One pair shares no theme and was left unconnected.':`${n} pairs share no theme and were left unconnected.`,n=>n===1?'Un par no comparte tema y quedó sin conectar.':`${n} pares no comparten tema y quedaron sin conectar.`,n=>n===1?'Um par não compartilha tema e ficou sem conexão.':`${n} pares não compartilham tema e ficaram sem conexão.`,n=>n===1?'Une paire ne partage aucun thème et n’a pas été connectée.':`${n} paires ne partagent aucun thème et n’ont pas été connectées.`],
 share:[(n,x)=>(n===2?'Both share ':`All ${['','','','three','four','five','six','seven','eight','nine','ten','eleven','twelve'][n]||n} share `)+x+'.',(n,x)=>`Las ${n===2?'dos':n} comparten ${x}.`,(n,x)=>`Os ${n===2?'dois':n} compartilham ${x}.`,(n,x)=>`Les ${n===2?'deux':n} partagent ${x}.`],
 joins:[(f,a,b)=>`${f} joins ${a} and ${b}`,(f,a,b)=>`${f} une ${a} y ${b}`,(f,a,b)=>`${f} une ${a} e ${b}`,(f,a,b)=>`${f} relie ${a} et ${b}`],
 length:[(time,n)=>n?`At least ${time}. No running time is recorded for ${n===1?'one film':n+' films'}.`:time,(time,n)=>n?`Al menos ${time}. No consta la duración de ${n===1?'una película':n+' películas'}.`:time,(time,n)=>n?`Pelo menos ${time}. Não consta a duração de ${n===1?'um filme':n+' filmes'}.`:time,(time,n)=>n?`Au moins ${time}. La durée ${n===1?'d’un film':'de '+n+' films'} n’est pas indiquée.`:time],
 watchable:[(n,of)=>n===of?(of===1?'It can be watched online.':of===2?'Both can be watched online.':`All ${of} can be watched online.`):n?`${n} of ${of} can be watched online.`:'No link to watch is recorded.',(n,of)=>n===of?(of===1?'Se puede ver en línea.':of===2?'Las dos se pueden ver en línea.':`Las ${of} se pueden ver en línea.`):n?`${n} de ${of} se pueden ver en línea.`:'No consta ningún enlace para verlas.',(n,of)=>n===of?(of===1?'Pode ser visto on-line.':of===2?'Os dois podem ser vistos on-line.':`Os ${of} podem ser vistos on-line.`):n?`${n} de ${of} podem ser vistos on-line.`:'Não consta nenhum link para assistir.',(n,of)=>n===of?(of===1?'Visible en ligne.':of===2?'Les deux sont visibles en ligne.':`Les ${of} sont visibles en ligne.`):n?`${n} sur ${of} sont visibles en ligne.`:'Aucun lien de visionnage n’est indiqué.'],
 pair:[(a,b,yes)=>yes?`Films ${a} and ${b} share`:`Films ${a} and ${b} share no theme`,(a,b,yes)=>yes?`Las películas ${a} y ${b} comparten`:`Las películas ${a} y ${b} no comparten tema`,(a,b,yes)=>yes?`Os filmes ${a} e ${b} compartilham`:`Os filmes ${a} e ${b} não compartilham tema`,(a,b,yes)=>yes?`Les films ${a} et ${b} partagent`:`Les films ${a} et ${b} ne partagent aucun thème`],
 fits:[(n,left)=>`Fits a ${n}-minute class${left?`, with ${left} min left`:''}.`,(n,left)=>`Cabe en una clase de ${n} minutos${left?` y sobran ${left} min`:''}.`,(n,left)=>`Cabe em uma aula de ${n} minutos${left?` e sobram ${left} min`:''}.`,(n,left)=>`Tient dans un cours de ${n} minutes${left?`, avec ${left} min de reste`:''}.`],
 allFilms:[n=>`All ${n} films`,n=>`Las ${n} películas`,n=>`Todos os ${n} filmes`,n=>`Les ${n} films`],
 skipped:[n=>n===1?'One film in this programme is no longer in the Atlas.':`${n} films in this programme are no longer in the Atlas.`,n=>n===1?'Una película de este programa ya no está en el Atlas.':`${n} películas de este programa ya no están en el Atlas.`,n=>n===1?'Um filme deste programa não está mais no Atlas.':`${n} filmes deste programa não estão mais no Atlas.`,n=>n===1?'Un film de ce programme ne figure plus dans l’Atlas.':`${n} films de ce programme ne figurent plus dans l’Atlas.`],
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
window.mountAtlasHome=async function(){
 const host=make('div'),root=host.attachShadow({mode:'open'});
 host.id='atlas-home';host.setAttribute('role','main');host.style.visibility='hidden';
 root.append(document.querySelector('#atlas-home-template').content.cloneNode(true));
 const $=s=>root.querySelector(s),all=s=>[...root.querySelectorAll(s)];
 const styles=new Promise((ok,fail)=>{$('link').onload=ok;$('link').onerror=fail});
 // While the opening screen is up, the home beneath it takes no focus or keys.
 if(doc.dataset.opening==='on')host.inert=true;
 document.body.append(host);
 // The Earth is cut ahead of time (27 Dec 2026, tools/pages/bake_earth.py): the land with its coastline in the alpha channel,
 // and the sea. A small copy of the land lets the names and the film stand before the full picture has arrived.
 const picture=src=>{const img=new Image();img.src=src;return img};
 const seaPicture=picture('assets/home-sea.webp'),smallLand=picture('assets/home-land-small.webp'),fullLand=picture('assets/home-land.webp');
 let landPicture=smallLand;
 const wholeLand=fullLand.decode().then(()=>{landPicture=fullLand});wholeLand.catch(()=>{});
 await Promise.all([styles,seaPicture.decode(),smallLand.decode(),Promise.race([wholeLand.catch(()=>{}),new Promise(ok=>setTimeout(ok,150))]),document.fonts.load('600 13px "Atlas Serif"'),document.fonts.load('400 72px HomeTitle'),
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
  const TILES='https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_ShadedRelief_Bathymetry/default/GoogleMapsCompatible_Level8/';
  let soft=null;
  function software(){
   const src=make('canvas');src.width=landPicture.naturalWidth;src.height=landPicture.naturalHeight;
   src.getContext('2d').drawImage(landPicture,0,0);soft=softwareLand(canvas,src);src.width=0;
  }
  if(cpu)software();
  let prog,tprog,raster;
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
  raster=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,raster);
  for(const [k,v] of [[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,k,v);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,landPicture);
  for(const k of ['centre','camera','radius','shade','sea','seaOn'])u[k]=gl.getUniformLocation(prog,k);
  // The sea's picture, smaller (water is smooth), on its own texture unit.
  gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  for(const [k,v] of [[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]])gl.texParameteri(gl.TEXTURE_2D,k,v);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,seaPicture);gl.activeTexture(gl.TEXTURE0);gl.uniform1i(u.sea,2);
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
  canvas.dataset.renderer=cpu?'software':'webgl';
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
  // The full picture of the land takes the small one's place.
  paint.sharpen=()=>{
   if(cpu){software();return}
   if(lost||gl.isContextLost())return;
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,raster);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,landPicture);
  };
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
 // On the plain address the still picture of the opening view, which stood while the page loaded, stays over the land until
 // the full picture is in hand or the globe moves.
 let poster=null;
 if(landPicture!==fullLand){
  if(document.querySelector('#atlas-early')){poster=picture('assets/home-globe-early.webp');poster.className='terra';poster.alt='';landCanvas.after(poster)}
  wholeLand.then(()=>{
   const settle=()=>{if(tween||drag||glide){setTimeout(settle,120);return}paintLand.sharpen();land();poster?.remove();poster=null};settle();
  },()=>{poster?.remove();poster=null});
 }
 function seatPoster(){
  if(rad!==1||lon!==-92||lat!==13||mode||full||cinema){poster.remove();poster=null;return}
  const size=2*rest();poster.style.cssText='inset:auto;max-width:none;width:'+size+'px;height:'+size+'px;left:'+(cx-size/2)+'px;top:'+(cy-size/2)+'px';
 }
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
 // A programme sent by the older long link (#weave=) is lifted out of the store and read beside it, like one sent by ?p= (27 Dec 2026).
 const arrived=location.hash.startsWith('#weave=')?location.hash:'';let arrivedWith=null;
 if(arrived){
  await window.AtlasCollectionEditorReady?.catch(()=>{});
  const sent=new URLSearchParams(arrived.slice(1)).get('weave')||'',c=store.current();
  if(c.shareFingerprint===String([...sent].reduce((h,x)=>Math.imul(h^x.charCodeAt(0),16777619),2166136261)>>>0)){arrivedWith=JSON.parse(JSON.stringify(c));store.release(c.id)}
 }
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
 // A programme someone sent, while it is being read; the question of an assignment link while it is being written.
 let shown=null,asking=null,dropping=null;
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
 function askClear(which){
  dropping=which?.items?which:null;
  question.textContent=t(dropping?'Remove this programme?':'Clear every film and connection?');
  cancelClear.textContent=t('Cancel');yesClear.textContent=t(dropping?'Yes, remove':'Yes, clear');
  confirmClear.showModal();
 }
 function clearProgram(){
  confirmClear.close();
  if(dropping){const id=dropping.id;dropping=null;store.drop(id);refresh();return}
  const batch=picked;
  undoable(t('Clear'),()=>{if(store.current().items.length)store.clear()},{batch});
  task='';playFilm=null;primary='';picked=[];trail=null;crossed=[];roam=false;
  seek='';editing=null;note='';clearTimeout(debounce);
  refresh();undoButton.focus({preventScroll:true});announce(t('Cleared'),true);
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
 const pageTabs=make('div');pageTabs.className='pair-tabs';
 panelBar.append(pageBack,panelName,pageTabs);pageBody.append(panelBar);composer.append(pageBody);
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
  composer.hidden=true;composer.remove();frame.inert=false;dockWords();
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
  if(!summary.disabled&&!onward)summary.focus({preventScroll:true});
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
  summary.setAttribute('aria-expanded','true');dockWords();
  document.title=t('How they meet')+' · Indigenous Cinema Atlas';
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
    if(!summary.disabled&&!onward)summary.focus({preventScroll:true});
    onward=false;return;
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
  closeGallery();drawer.scrollTop=0;dockWords();
 }
 function closeGallery(){
  galleryLand='';markCards=null;gallery.remove();gallery.replaceChildren();drawer.hidden=false;
  markGallery();
  const heading=drawer.querySelector('h2')||drawer;
  heading.tabIndex=-1;heading.focus({preventScroll:true});
  if(narrow)frame.scrollTop=Math.max(0,mapH-40);
 }
 // The last change can be undone, whatever it was: a film added or taken out, a new order, a connection, a whole line of
 // films, Clear (27 Dec 2026). What Connect held before the change is kept whole, notes, order, pins and links included.
 store.subscribe(()=>{removal=null;undoButton.hidden=true});
 const held0=()=>JSON.parse(JSON.stringify(store.current()));
 function undoable(words,change,more={}){
  const before=held0(),draft=editing,was=removal,result=change();
  removal=JSON.stringify([before.items,before.links,before.threads])===JSON.stringify([store.current().items,store.current().links,store.current().threads])&&!more.batch?.length?was:{before,draft,words,...more};
  return result;
 }
 function removeFilm(f){
  undoable(t('Removed')+' · '+f.title,()=>store.remove(f.id),{film:f.id});note='';refresh();
  announce(t('Removed')+' · '+f.title);
 }
 function undoRemoval(){
  if(!removal)return;
  const {before,draft,batch,words,film}=removal;
  if(before.id===store.current().id){Object.assign(store.current(),before);store.save()}
  if(batch?.length){picked=batch;task='theme'}
  removal=null;editing=draft;note='';refresh();
  const tile=film&&[...strip.children].find(el=>el.dataset.id===film);
  if(tile)tile.querySelector('.reorder').focus({preventScroll:true});else if(programButton.disabled)toHeading();else programButton.focus({preventScroll:true});
  announce(t('Undone')+' · '+words);
 }
 function moveFilm(id,target){
  const thread=store.activeThread(),from=thread.items.indexOf(id),to=thread.items.indexOf(target);
  if(from<0||to<0||from===to||!undoable(byID.get(id).title,()=>store.reorderThread(thread.id,from,to)))return;
  refresh();
  const tile=[...strip.children].find(el=>el.dataset.id===id);
  tile?.querySelector('.reorder')?.focus({preventScroll:true});
  tile?.scrollIntoView({block:'nearest',inline:'nearest'});
  announce(byID.get(id).title+' · '+(to+1)+' '+t('of')+' '+thread.items.length);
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
   if(d.active||d.browsing||tile.classList.contains('held'))dragEnd=performance.now();
   clearTimeout(d.hold);orderDrag=null;tile.style.transform='';tile.classList.remove('moving','held');d.target?.classList.remove('drop');
   if(e.type==='pointerup'&&d.active)moveFilm(id,d.target?.dataset.id);
  };
 }
 function renderStrip(items,thread){
  const changed=dock.hidden;
  dock.hidden=false;host.setAttribute('program',items.length===0?'empty':items.length===1?'single':'multiple');
  clearButton.textContent=t('Clear');clearButton.disabled=!store.current().items.length&&!picked.length;
  dock.setAttribute('aria-label',t('Programme'));
  programButton.textContent=t('Programme')+' ('+items.length+')';
  hint.textContent=t(narrow?'Hold and drag to reorder':'Drag to reorder');hint.hidden=items.length<2||!!removal;
  undoButton.hidden=!removal;undoButton.textContent='↶ '+t('Undo');
  if(removal){undoButton.title=t('Undo')+' · '+removal.words;undoButton.setAttribute('aria-label',undoButton.title)}
  panelName.textContent=t('How they meet');pageBack.textContent='← '+t('Back');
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
   // A press shows the film in the panel and turns the globe to its land; a drag, or the arrow keys, moves it.
   grip.title=f.title+' · '+f.maker;
   grip.setAttribute('aria-label',(i+1)+' · '+grip.title);
   grip.append(art,name);
   if(items.length>1&&members.has(f.id)){reorderControls(tile,grip,f.id);grip.setAttribute('aria-keyshortcuts','ArrowLeft ArrowRight');grip.setAttribute('aria-description',t('Arrow keys move it.'))}
   grip.onclick=()=>{if(performance.now()-dragEnd>350)showTile(i)};
   const remove=button('×',()=>removeFilm(f),'tile-remove');
   remove.title=t('Remove')+' · '+f.title;remove.setAttribute('aria-label',remove.title);
   tile.append(grip,remove);strip.append(tile);
  }
  if(!items.length)strip.append(make('span',t('Choose a name on the globe to add films.')));
  dockWords();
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
  paintSummary(caption,names,joined,items[a.selectedIndex].title+' + '+items[b.selectedIndex].title);
 }
 function paintSummary(caption,names,joined,titles){
  const action=make('span'),word=make('span');action.className='ribbon-action';word.className='ribbon-word';action.append(ribbon(),word);
  summary.classList.toggle('linked',joined);
  summary.replaceChildren(caption,names,action);summary.title=titles;dockWords();
 }
 // What the dock's own buttons do changes with what is open: each says so.
 let onward=false,dragEnd=-1e4;
 function dockWords(){
  const word=summary.querySelector('.ribbon-word');
  if(word){word.textContent=t(!composer.hidden?'Close':summary.classList.contains('linked')?'Connected':'Connect');summary.setAttribute('aria-label',[word.textContent,summary.title,summary.querySelector('strong')?.textContent].filter(Boolean).join(' · '))}
  // At Connect's own panel there is nowhere to go back to, so the programme's name is a heading and not a button.
  programButton.disabled=composer.hidden&&!gallery.isConnected&&!task&&!narrow;
  programButton.title=programButton.disabled?'':t('Back to the programme');
 }
 function toHeading(){const h=drawer.querySelector('h2');if(h){h.tabIndex=-1;h.focus({preventScroll:true})}}
 // A film pressed in the strip: its still, its filmmaker and what joins it, in the panel, with the globe on its land.
 function showTile(i){
  if(!composer.hidden){
   if(originPage&&history.state?.connectionPage){onward=true;exitEditor()}
   else{hideEditor();const url=new URL(location.href);url.searchParams.delete('open');params.delete('open');history.replaceState({...history.state,connectionPage:false},'',url)}
  }
  if(full){cancelZoom();full=false;resize();draw()}
  if(gallery.isConnected)closeGallery();
  task='play';playAt=i;connections();layout();
  toHeading();
  if(narrow)frame.scrollTo({top:Math.max(0,mapH-90),behavior:motion.matches?'auto':'smooth'});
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
  // In a programme sent by someone, a land that holds one of its films goes to that film; any other opens on the Atlas.
  if(shown){
   const f=citedGroups.get(id)?.[0],at=f&&[...drawer.querySelectorAll('[data-film]')].find(el=>el.dataset.film===f.id);
   if(at){at.scrollIntoView({block:'start',behavior:motion.matches?'auto':'smooth'});at.querySelector('a')?.focus({preventScroll:true})}else navigate(url('land',id));
   return;
  }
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
  drawer.hidden=true;drawer.after(gallery);gallery.replaceChildren();gallery.scrollTop=0;dockWords();
  const header=make('div'),title=theme?themeMenu(theme,next=>openGallery('',next)):make('h2');
  header.className='gallery-head';
  header.append(button('↑ '+t('Globe'),()=>{frame.scrollTop=0},'gallery-globe'),button('← '+t('Programme'),returnToProgram,'gallery-program'));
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
     card.setAttribute('aria-label',f.title+' · '+credit);
    }
    function add(){
     const existing=selected.get(galleryKey(f));
     if(existing){removeFilm(existing);return}
     if(!undoable(t('Added')+' · '+f.title,()=>editor.globeCollect(f,id||refs(f)[0]?.id))){announce(t('Could not add'));return}
     seek='';note='';clearTimeout(debounce);refresh();
     announce(t('Added')+' · '+f.title,true);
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
  // A still opens its own film; the name (and the point beside it) opens the land, as every other name on the globe does (27 Dec 2026).
  b.onclick=e=>mode==='collection'?openGallery(p.id):!e.target.closest('img')?openLand(p.id,f):large?showFilm(p.id):choose(p.id,f);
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
  const items=programItems(c,shown?shown.thread:store.activeThread());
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
  const chosen=map.contains(root.activeElement)&&root.activeElement.dataset.land;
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
  // Every land the open film's filmmaker is linked to is lit with it (27 Dec 2026).
  const kin=new Set(mode||reading||!current()?[]:refs(current().f).map(a=>a.id));
  for(const p of places){
   const fs=groups.get(p.id)||citedGroups.get(p.id);
   if(!fs?.length||d3.geoDistance([lon,lat],p.coord)>=Math.PI/2)continue;
   const [x,y]=proj(p.coord);
   if(x<7||x>2*cx-7||y<(narrow?7:47)||y>2*cy-7)continue;
   if(r>rest()*1.02&&Math.hypot(x-cx,y-cy)>rest()-12)continue;
   const active=p.id===primary,near=p.id===stepAt,mine=connected?citedGroups.get(p.id):null;
   const f=active?(task==='play'&&playFilm?playFilm:current()?.f):mine?best(mine):(initial&&!connected&&p.feature)||best(fs);
   if(!f)continue;
   const media=connected&&!mine?'':imageFor(f);
   const lit=!active&&kin.has(p.id),priority=active||mine||near?0:lit?.5:initial&&!connected&&p.feature?1:media&&!media.startsWith('http')?2:media?3:4;
   list.push({p,x,y,active,near,f,media,priority,mine:!!mine,lit});
  }
  const crowd=connected&&citedGroups.size>12;
  const maxPhotos=narrow?(connected?6:Math.min(4,Math.floor(2*Math.min(rad,2.3)))):connected?(crowd?8:28):Math.min(full||year?14:8,Math.floor((full||year?8:4)*Math.min(rad,2.3)));
  let count=0;
  const collides=([l,t,h,b])=>bounds.some(q=>q[2]+4>l&&q[0]-4<h&&q[3]+4>t&&q[1]-4<b);
  const side=3,rim=rest()-7,round=r>rest()*1.02;
  const within=([l,t,h,b])=>!round||Math.max(Math.hypot(l-cx,t-cy),Math.hypot(h-cx,t-cy),Math.hypot(l-cx,b-cy),Math.hypot(h-cx,b-cy))<rim;
  const fits=([l,t,h,b])=>within([l,t,h,b])&&l>side&&h<cx*2-side&&t>(narrow||cinema?4:44)&&b<cy*2-5&&(cinema||!(narrow?l<178&&t<58:l<253&&t<76)&&!(narrow?l<292&&b>cy*2-60:l<413&&b>cy*2-72));
  if(zoomed||connected||!initial)list.sort((a,b)=>a.priority-b.priority);
  else list.sort((a,b)=>Number(b.active||b.near)-Number(a.active||a.near)||Number(b.lit)-Number(a.lit)||Number(!!b.p.feature)-Number(!!a.p.feature));
  const photoMode=zoomed||connected||!!term||full||!!searchText||!!year;
  for(const point of list){
   const {p,x,y,active,near,mine,lit}=point,feat=initial&&!connected&&!!p.feature;
   let {f,media}=point;
   if(!active&&!mine&&photoMode&&media&&pictured.has(media)){
    const alternatives=groups.get(p.id).filter(other=>!pictured.has(imageFor(other)));
    f=best(alternatives)||f;media=imageFor(f);
    if(pictured.has(media))media='';
   }
   if(kept.size>=(full?78:cinema?10:narrow?18:44)*Math.min(rad,2.3))break;
   const large=active&&!!still.getAttribute('src');
   const pin=active||mine||feat||photoMode&&!!media&&count<maxPhotos&&!yearQuick;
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
   const important=active||near||mine&&!crowd||(feat&&!photoMode);
   if(!photo&&pin&&(!important||near&&!active&&!mine&&!feat))plain(p);
   const node=p.el;
   if(!node.isConnected)labels.append(node);
   // A cited or chosen land's name looks for clear ground first, and takes its own place if there is none.
   const options=lit?[[0,0],[0,22],[0,-22],[0,46],[0,-46],[84,12],[-84,12],[84,-14],[-84,-14],[0,68],[0,-68],[110,34],[-110,34],[110,-40],[-110,-40]]:important?[[0,0],[0,22],[0,-22],[0,46],[0,-46],[0,68],[0,-68],[84,12],[-84,12],[0,0]]:photo?[[0,0]]:[[0,0],[0,-18],[0,18],[-28,0],[28,0],[-35,-16],[35,16],[0,35]];
   let placed=false;
   for(const [turn,[dx,dy]] of options.entries()){
    const left=Math.min(cx*2-w-side-2,Math.max(side+2,x+dx-w/2));
    const ty=y+dy+(important||lit||photo?(low?-h-10:6):-h/2);
    const rect=[left,ty,left+w,ty+h+2];
    const blocked=!fits(rect)||collides(rect)||(!photo&&Math.hypot(left+w/2-cx,ty-cy)>r-13);
    if(blocked&&!(important&&turn===options.length-1))continue;
    if(large||photo){bounds.push(box);pictured.add(media)}
    if(photo){addPhoto(p,f);count++;node.querySelector('.preview')?.classList.toggle('rest',resting)}else node.querySelector('.preview')?.remove();
    bounds.push(rect);kept.add(node);placed=true;
    node.classList.toggle('browsing',galleryLand===p.id);node.classList.toggle('in-program',mine);node.classList.toggle('kin',lit);
    node.style.left=x+'px';node.style.top=y+'px';
    p.caption.style.left=left-x+'px';p.caption.style.top=ty-y+'px';
    const image=node.querySelector('img');
    if(image){image.style.top=top-y+'px';image.style.left=px-x-wide+'px'}
    node.title=photo?f.title+' · '+f.maker:p.title;
    break;
   }
   if(!placed)node.remove();else if(node.tagName==='A')node.href=landURL(p.id);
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
  // A name that had the keyboard's focus keeps it when its place on the globe is drawn again.
  if(chosen&&root.activeElement?.dataset?.land!==chosen){const p=places.find(p=>p.id===chosen);if(p?.el.isConnected)p.el.focus({preventScroll:true})}
  if(connected)return;
  ties.replaceChildren();
  if(reading)paintTrip(1);
  else if(term&&!yearQuick){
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
  if(poster)seatPoster();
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
 const camera=()=>({center:[lon,lat],zoom:rad,south,projection:'globe',renderer:'atlas'});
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
  if(glide&&!reading){stopGlide();draw()}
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
  if(glide&&!reading){stopGlide();draw()}cancelZoom();turnOver(!south);remember();
 };
 function turnOver(way){
  south=way;southLabel();
  if(motion.matches||doc.dataset.atlasHome!=='ready'){
   frame.classList.add('at-once');frame.classList.toggle('south-up',south);draw();requestAnimationFrame(()=>requestAnimationFrame(()=>frame.classList.remove('at-once')));return;
  }
  frame.classList.add('turning');frame.classList.toggle('south-up',south);
  clearTimeout(turnTimer);turnTimer=setTimeout(()=>{frame.classList.remove('turning');draw()},760);
 }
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
 map.ondblclick=e=>{if(!e.target.closest('a,button')&&e.timeStamp-pressedAt>600)zoom(1.38,...xy(e))};
 const gap=()=>{const [a,b]=pointers.values();return Math.hypot(a[0]-b[0],a[1]-b[1])};
 // A drag may start on a land's name or picture: it turns the globe, and only a press without moving opens the land.
 let held=null,dragged=false,pressedAt=0;
 const release=()=>{held=null;if(dragged)setTimeout(()=>{dragged=false},0)};
 map.addEventListener('dragstart',e=>e.preventDefault());
 map.addEventListener('pointerup',release);map.addEventListener('pointercancel',release);
 map.addEventListener('click',e=>{
  // The second press of a double press on a name would fall on whatever land has come under it.
  if(!dragged&&labels.contains(e.target)){if(e.detail<2||e.timeStamp-pressedAt>600){pressedAt=e.timeStamp;return}}
  else if(!dragged)return;
  dragged=false;e.preventDefault();e.stopPropagation()},true);
 map.onpointerdown=e=>{
  if(e.button!==0)return;
  dragged=false;stepAt='';
  const on=e.target.closest('a,button');
  // The globe is on its way to the land just pressed: a second press of a double press does not stop it halfway.
  if(glide&&!reading){if(e.timeStamp-pressedAt<600)return;stopGlide();draw();remember()}
  // Two fingers zoom wherever they land, on a name too.
  if(on&&labels.contains(on)&&e.pointerType==='touch'&&(held||pointers.size===1)&&!reading&&!cinema&&!inking){
   if(held){pointers.set(held.id,held.start);try{map.setPointerCapture(held.id)}catch{}held=null}
   pointers.set(e.pointerId,xy(e));map.setPointerCapture(e.pointerId);pinch=gap();drag=null;dragged=true;return;
  }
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
  if(held&&e.pointerType==='touch'){pointers.set(held.id,held.start);try{map.setPointerCapture(held.id)}catch{}held=null;dragged=true}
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
  for(const k of ['language','form','period','length','year'])if(params.has(k))q.set(k,params.get(k));
  return '?'+q;
 }
 // A land pressed on the globe keeps the theme, the year and the filters it was seen under.
 function landURL(id){
  const q=new URLSearchParams({land:id});
  if(term)q.set('themes',JSON.stringify(filter));
  for(const k of ['language','form','period','length','year'])if(params.has(k))q.set(k,params.get(k));
  return '?'+q;
 }
 // The still of the film already open: on a phone the page goes down to the film, in the Programme the film grows, elsewhere
 // the land's films come up as pictures.
 function showFilm(id){
  if(narrow)article.scrollIntoView({behavior:motion.matches?'auto':'smooth',block:'start'});
  else if(initial&&!mode&&!full)setCinema(true);
  else if(landNow()===id)openWall();
  else navigate(filmURL(current().f,id),true);
 }
 const landNow=()=>!mode&&params.has('land')?AtlasCatalogue.landById(params.get('land'))?.id||params.get('land'):'';
 // Pressing the land already chosen shows its films as pictures.
 function openLand(id,f){if(landNow()===id)openWall();else navigate(landURL(id),true,f?.id)}
 function choose(id,f){
  if(initial&&!mode&&!full&&rad<=1.1&&featured.some(a=>a.land===id)){
   select(featured.findIndex(a=>a.land===id),true);return;
  }
  navigate(filmURL(f,id),true);
 }
 function fit(id,force=false,keep=true){
  const point=points.get(id);if(!point)return;
  const [x,y]=proj(point);
  if(force||d3.geoDistance([lon,lat],point)>1.52||x<(narrow?56:95)||x>cx*2-(narrow?56:95)||y<(narrow?86:140)||y>cy*2-(narrow?52:66)){
   turnTo(point,force?Math.max(1.42,keep?rad:0):rad);
  }
 }
 // The globe goes to a chosen land in one short turn, so that the reader sees where it lies.
 function turnTo(point,zoomTo=rad){
  stopGlide();
  const from=[lon,lat],start=rad,way=d3.geoDistance(from,point);
  const end=()=>{glide=null;frame.classList.remove('gliding');[lon,lat]=point;rad=zoomTo;draw();remember();refocus()};
  if(motion.matches||document.hidden||doc.dataset.atlasHome!=='ready'||way<.002&&Math.abs(zoomTo-start)<.01){end();return}
  const at=d3.geoInterpolate(from,point),span=Math.min(950,420+way*560),t0=performance.now();
  preview(null);frame.classList.add('gliding');
  const step=now=>{
   const u=Math.max(0,Math.min(1,(now-t0)/span)),e=u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2;
   if(u>=1){end();return}
   [lon,lat]=at(e);rad=start*Math.pow(zoomTo/start,e);r=radius();placeSphere();
   aim().translate([cx,cy]).scale(r);land(false);glide=requestAnimationFrame(step);
  };
  glide=requestAnimationFrame(step);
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
  render();if(!glide)layout();schedule();titleNow();markWall();
  if(!initial){
   params.set('film',i.f.id);
   if(params.has('land')&&primary)params.set('land',primary);else params.delete('land');
   history.replaceState(history.state,'','?'+params);
  }
  remember();
 }
 // Opens or closes the details in the page as it stands: the globe, the list and the scroll stay where they are,
 // and Back still leaves the view in one step.
 function showDetails(dest){
  history.replaceState({...history.state,camera:camera(),credit:null},'',dest);
  params=new URLSearchParams(dest);detail=!detail;render();layout();remember();
  $('.about-film').focus({preventScroll:true});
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
   if(meta.l.length){
    const said=make('p',t('Languages')+' · ');
    meta.l.forEach((v,n)=>said.append(n?', ':'',link(v,params.get('language')===v?'languages.html#'+slug(v):url('language',v))));facts.append(said);
   }
   if(meta.row.credit){const {made,rest}=credited(f);facts.append(make('p',t('Credit')+' · '+(made.length+rest.length>1?f.maker+', ':'')+meta.row.credit))}
   if(meta.row.image_credit)facts.append(make('p',t('Image')+' · '+meta.row.image_credit));
   for(const route of routes)if(route!==watch)facts.append(external(route.title+' ↗',route.url));
   if(safe(meta.creditSource))facts.append(external(t('Credit')+' · '+t('Source')+': '+safe(meta.creditSource).hostname.replace(/^www\./,'')+' ↗',meta.creditSource));
   if(filmPage(f))facts.append(link(t('Film page'),filmPage(f)));
   const named=new Set(AtlasCatalogue.recordLandReferences(f.record).map(a=>a.id));
   for(const a of refs(f))if(a.id!==land&&!named.has(a.id))facts.append(link(landName(a.id),landHref(a.id)));
  }
 }
 window.addEventListener('atlas-sources',()=>{
  catalogue.clear();
  const i=current();if(!i)return;
  sources(i);if(cinema)$('.actions').style.top=$('.place').offsetTop+$('.place').offsetHeight+5+'px';
  layout();if(mode==='collection'&&!root.activeElement?.closest('input,textarea,select'))refresh();
 });
 // ---- Whose films these are, and who made this one (27 Dec 2026) ----
 // A name goes to its films on the globe. Where those films are already the view, it goes to its own page: a filmmaker's
 // and a theme's page, a land's films on the Index. So no name on the panel leads to the address it stands at.
 let view=null,byWork=null,byMaker=null,reelOf=null,reelFrom=0;
 const slug=v=>fold(v).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
 // The page each film has (tools/pages/films.py). A film already open leads there by its title.
 const filmPage=f=>filmKeys.has(f.film)?'film/'+encodeURIComponent(f.film)+'.html':'';
 const makerPage=id=>'maker/'+encodeURIComponent(id)+'.html';
 const landIn=()=>{const id=params.get('land');return id&&(AtlasCatalogue.landById(id)?.id||id)};
 const makerHref=id=>params.get('maker')===id?makerPage(id):url('maker',id);
 const landHref=id=>landIn()===id?'indexes.html?'+new URLSearchParams({land:id})+'#films':url('land',id);
 const chosen=(a,on,title)=>{if(on){a.setAttribute('aria-current','true');if(title)a.title=title}else{a.removeAttribute('aria-current');a.removeAttribute('title')}return a};
 const byYear=(a,b)=>(+a.year||9999)-(+b.year||9999)||a.title.localeCompare(b.title);
 function shelves(){
  if(byWork)return;byWork=new Map();byMaker=new Map();
  for(const f of index.films)for(const [m,k] of [[byWork,workOf(f)],[byMaker,f.record]]){if(!m.has(k))m.set(k,[]);m.get(k).push(f)}
 }
 // The part a person had in a film, from the recorded credit: nothing for those who directed it, a word for the rest.
 function part(f){
  const said=String(data(f).meta.row.credit||''),[base,...more]=said.split(' — ');
  if(!said||/^(co-?)?director|^filmmaker|^collective direction|^segment director/i.test(base))return '';
  const w=(/^(other role|crew)$/i.test(base)?'':base+' ')+more.join(' ').split(/[;(]|\bwith\b/i)[0];
  return ([[/executive producer/i,'Executive producer'],[/producer/i,'Producer'],[/writer/i,'Writer'],[/\bstory\b/i,'Story'],[/cinematograph/i,'Cinematography'],
   [/camera|filming|\bvideo\b/i,'Camera'],[/\beditor\b/i,'Editor'],[/assistant director/i,'Assistant director'],[/artist/i,'Artist']].find(([re])=>re.test(w))||[,'Other role'])[1];
 }
 // Everyone the Atlas credits with a film: this credit first, then the others. Labelled collaborators are left out.
 function credited(f){
  shelves();const seen=new Map([[f.record,f]]);
  for(const o of byWork.get(workOf(f))||[])if(!seen.has(o.record)&&!outside.has(o.record))seen.set(o.record,o);
  const all=[...seen.values()].map(o=>({f:o,part:part(o)})),made=all.filter(x=>!x.part);
  return made.length?{made,rest:all.filter(x=>x.part)}:{made:all.slice(0,1),rest:all.slice(1)};
 }
 function people(f){
  const {made,rest}=credited(f),line=$('.maker'),crew=$('.crew');
  const person=({f:o,part:p})=>{
   const a=link(o.maker,makerHref(o.record));chosen(a,params.get('maker')===o.record,t('Filmmaker’s page'));
   const s=make('span');s.append(a);if(p&&p!=='Other role')s.append(' ('+t(p).toLowerCase()+')');return s;
  };
  const list=(el,who)=>who.forEach((x,n)=>{const s=person(x);if(n<who.length-1)s.append(',');el.append(n?' ':'',s)});
  line.replaceChildren();list(line,made);line.classList.toggle('many',made.length>2);
  crew.replaceChildren();crew.hidden=!rest.length;
  if(rest.length){crew.append(t('Also credited')+': ');list(crew,rest)}
  return made;
 }
 // The view's own name, and whatever else narrows it. Each narrowing can be taken off by itself.
 function viewNow(){
  const limits=filter.map(v=>({key:'themes',v,name:v,page:'themes/'+slug(v)+'.html'}));
  for(const key of ['language','form','period','length','year']){const v=params.get(key);if(v)limits.push({key,v,name:key==='period'?v+'–'+(+v+19):key==='year'?yearLabel():v,page:key==='language'?'languages.html#'+slug(v):''})}
  const id=params.get('maker'),land=landIn();
  if(id){if(land)limits.unshift({key:'land',v:land,name:landName(land)});return {kind:'maker',id,name:AtlasCatalogue.recordById(id)?.name||scope,page:makerPage(id),limits}}
  if(land)return {kind:'land',id:land,name:landName(land),page:landHref(land),limits};
  const first=limits.shift();return first?{kind:first.key,name:first.name,page:first.page,limits}:null;
 }
 function lift({key,v}){
  const q=new URLSearchParams(params);for(const k of ['film','open','menu','wall'])q.delete(k);
  if(key==='themes'){const left=filter.filter(x=>x!==v);q.delete('theme');q.delete('themes');if(left.length)q.set('themes',JSON.stringify(left))}else q.delete(key);
  navigate(q);
 }
 function indexHref(){
  if(filter.length>1||['period','length','maker','year'].some(k=>params.has(k)))return '';
  const q=new URLSearchParams();if(landIn())q.set('land',landIn());if(filter[0])q.set('theme',filter[0]);
  for(const k of ['language','form'])if(params.has(k))q.set(k,params.get(k));
  return q.size?'indexes.html?'+q+'#films':'';
 }
 function paintView(){
  const area=$('.scope');area.hidden=initial||reading;if(area.hidden)return;view=viewNow();
  area.replaceChildren(button('← '+(history.state?.atlasStep?t('Back'):'Atlas'),back,'return'));
  if(!view)return;
  const title=make('h2'),facts=make('p'),home=view.page||indexHref();title.className='view-name';facts.className='view-facts';
  const own=home?link('',home):make('span');name(own,view.name);title.append(own);
  const bits=[make('span',plural(nWorks(films),'film'))],to=(label,href)=>{const a=link(label,href);bits.push(a)};
  if(view.kind==='maker')to(t('Filmmaker’s page'),view.page);
  if(view.kind==='land')bits.push(make('span',plural(new Set((groups.get(view.id)||[]).filter(f=>!outside.has(f.record)).map(f=>f.record)).size,'filmmaker')));
  if(view.kind==='themes')to(t('Theme page'),view.page);
  if(indexHref())to(t('View index'),indexHref());
  if(view.kind==='land'){
   const from=safe(AtlasCatalogue.landById(view.id)?.groups?.[0]?.features?.[0]?.properties?.url);
   if(from){const s=make('span',t('Source')+': ');s.append(external(from.hostname.replace(/^www\./,''),from.href));bits.push(s)}
  }
  for(const limit of view.limits){const b=button(limit.name+' ×',()=>lift(limit));b.title=t('Remove')+' · '+limit.name;b.setAttribute('aria-label',b.title);bits.push(b)}
  facts.append(...bits);area.append(title,facts);
  area.dataset.kind=view.limits.length?'':view.kind||'';   // on a phone a year already stands over its slider
 }
 function tile(el,f){thumbnail(el,f,true);el.title=f.title;el.append(make('span',f.title));if(f.year)el.append(make('small',String(f.year)));return el}
 // The view's films as one strip, up to sixty at a time. It is built once and then only marked, so the keyboard keeps its place in it.
 function paintReel(){
  const box=$('.films'),strip=$('.reel'),head=$('.films-head');
  box.hidden=initial||reading||films.length<2;if(box.hidden){reelOf=null;return}
  const fresh=reelOf!==films||selected<reelFrom||selected>=reelFrom+60;
  if(fresh){
   const same=reelOf===films;reelOf=films;reelFrom=Math.max(0,Math.min(selected-20,films.length-60));
   strip.replaceChildren(...films.slice(reelFrom,reelFrom+60).map((i,j)=>tile(button('',()=>select(reelFrom+j,true)),i.f)));
   if(!same){
    const step=(way,label)=>{const b=button('',()=>select(selected+way,true),way<0?'back-one':'on-one');b.title=t(label);b.setAttribute('aria-label',b.title);return b};
    const at=make('span'),all=films.length>4?button(say('allFilms',nWorks(films)),openWall,'all-films'):make('span');
    at.className='at';at.setAttribute('role','status');head.replaceChildren(all,step(-1,'Previous film'),at,step(1,'Next film'));
   }
  }
  head.querySelector('.at').textContent=selected+1+' '+t('of')+' '+films.length;
  [...strip.children].forEach((b,j)=>b.setAttribute('aria-pressed',reelFrom+j===selected));
  const on=strip.children[selected-reelFrom],left=on.offsetLeft-strip.offsetLeft;
  if(fresh||left<strip.scrollLeft||left+on.offsetWidth>strip.scrollLeft+strip.clientWidth)
   strip.scrollTo({left:left-(strip.clientWidth-on.offsetWidth)/2,behavior:fresh||motion.matches?'auto':'smooth'});
 }
 // Under a film: the other films of those who directed it, in order of year.
 function paintAlso(f,made){
  const box=$('.also'),key=initial||reading||params.has('maker')?'':f.id+' '+AtlasI18n.get();
  if(box.dataset.for===key)return;box.dataset.for=key;box.replaceChildren();box.hidden=true;if(!key)return;
  const shown=new Set([workOf(f)]);
  for(const {f:o} of made.slice(0,3)){
   const works=[];for(const other of [...byMaker.get(o.record)||[]].sort(byYear)){const w=workOf(other);if(!shown.has(w)){shown.add(w);works.push(other)}}
   if(!works.length)continue;
   const title=make('h2',t('Also by')+' '),strip=make('div');title.append(link(o.maker,makerHref(o.record)));strip.className='reel';
   strip.append(...works.map(w=>tile(link('',filmAlone(w)),w)));box.append(title,strip);box.hidden=false;
  }
 }
 // A film by its own address: the film, not the list of a land it belongs to.
 const filmAlone=f=>'?'+new URLSearchParams({film:part(f)&&f.film||f.id,open:'film'});
 function render(){
  const i=current();if(!i)return;
  const {f,land}=i,{meta,description,watch}=data(f);
  // Off the opening programme, the details open over the view the visitor is in: a film opened by its own address stays
  // alone, and a land's or a filmmaker's list keeps its place (21 Dec 2026).
  let target=filmAlone(f);detailsURL='';
  if(!initial){
   const q=new URLSearchParams(params);q.set('film',f.id);if(detail)q.delete('open');else q.set('open','film');
   target=detailsURL='?'+q;
  }
  article.classList.toggle('details',detail);$('.picture').href=target;$('.picture').setAttribute('aria-label',f.title);$('.picture').dataset.empty=t('No still available');
  $('h1 a').textContent=f.title;$('h1 a').href=detail&&!initial&&filmPage(f)||target;
  // 19 Dec 2026 (John: "the title should be a bit smaller"): 64, 54, 42 or 36 px at rest, by the title's length.
  const tier=f.title.length<12?0:f.title.length<20?1:f.title.length<34?2:3,size=[64,54,42,36][tier];
  $('h1').style.fontSize=size+'px';$('h1').style.setProperty('--film',[84,60,40,32][tier]+'px');fitFilm();
  const made=people(f);$('.affiliation').textContent=t('Filmmaker affiliation')+(made.length>1?' · '+f.maker:'');$('.meta').textContent=description;
  all('.themes a').forEach(a=>a.remove());$('.themes').append(...meta.t.map(v=>{const a=themeLink(v);if(filter.includes(v)){a.href='themes/'+slug(v)+'.html';chosen(a,true,t('Theme page'))}return a}));$('.themes').hidden=!meta.t.length;
  sources(i);
  // An unmapped affiliation belongs to the maker. A separate mapped place
  // can still take visitors to the correct location on the globe.
  const affiliation=AtlasCatalogue.recordLandReferences(f.record).find(a=>!a.mapped&&a.name===meta.row.nation);
  const mapPlace=$('.mapped-place');
  mapPlace.hidden=!affiliation||!land;
  if(!mapPlace.hidden){const a=mapPlace.querySelector('a');a.textContent=landName(land);a.href=landHref(land)}
  name($('.land'),affiliation?.name||landName(land)||f.community||t('No mapped affiliation'));
  // A name with no place on the globe leads to the filmmakers who share it.
  const unplaced=affiliation?.name||(land?'':f.community);
  if(unplaced)$('.land').href='?'+new URLSearchParams({menu:'find',by:'Filmmakers',q:unplaced});
  else if(land)$('.land').href=landHref(land);else $('.land').removeAttribute('href');
  chosen($('.land'),!unplaced&&!!land&&landNow()===land,t('View index'));
  // Every land the filmmaker is linked to, not only the one the film was opened from (25 Dec 2026).
  const shown=new Set([$('.land').textContent,...(mapPlace.hidden?[]:[landName(land)])]),rest=$('.lands-more');rest.replaceChildren();
  for(const r of AtlasCatalogue.recordLandReferences(f.record)){
   const words=landName(r.id)||r.name;if(!words||shown.has(words))continue;shown.add(words);
   const other=make(points.has(r.id)?'a':'span');name(other,words);if(points.has(r.id)){other.href=landHref(r.id);chosen(other,landNow()===r.id,t('View index'))}rest.append(other);
  }
  rest.hidden=!rest.childElementCount;$('.place').classList.toggle('several',!rest.hidden);
  $('.watch').hidden=!watch;
  if(watch){$('.watch').href=watch.url;$('.watch').textContent=watchLabel(watch)}
  else $('.watch').removeAttribute('href');
  if(cinema)$('.actions').style.top=$('.place').offsetTop+$('.place').offsetHeight+5+'px';
  $('.ticks').hidden=!initial;$('.programme').hidden=!initial&&!reading;
  $('.pstrip').hidden=!initial;$('.programme h2').hidden=!initial&&!reading;readerPlay.hidden=initial||reading||!term;
  readerBar.hidden=readerEnd.hidden=!reading;roomPlay.hidden=!reading||room;$('.programme h2').textContent=reading?term:t('Programme');
  paintView();paintReel();paintAlso(f,made);
  if(reading){detailsURL='';markFrame()}
  const about=$('.about-film');about.hidden=initial||reading;about.textContent=t(detail?'Hide details':'Film details');about.setAttribute('aria-expanded',detail);about.onclick=()=>showDetails(target);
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
 // ---- Years on the globe (27 Dec 2026). A slim slider along the foot of the map: the names and stills are those of films
 // from one year, or from five when that year has fewer than eight. Names follow the hand; stills and the film come at rest.
 let year=0,yearQuick=false,yearFrame=0,yearTimer=0,yearList=[],yearFrom=0,yearTo=0;
 let yearPool=new Map();
 const yearRange=$('.year-bar input'),yearStrip=$('.years');
 const yearLabel=()=>yearFrom===yearTo?String(year):yearFrom+'–'+yearTo;
 function setYear(y){
  year=y;yearFrom=yearTo=y;yearList=yearPool.get(y)||[];
  if(nWorks(yearList)<8){yearFrom=y-2;yearTo=y+2;yearList=[-2,-1,0,1,2].flatMap(n=>yearPool.get(y+n)||[])}
 }
 // Called by route() with the films left by the theme and the other filters; gives back those of the year in the address.
 function takeYear(pool){
  clearTimeout(yearTimer);yearQuick=false;year=0;
  if(!params.has('year'))return pool;
  yearPool=new Map();
  for(const f of pool)if(+f.year&&refs(f).length){if(!yearPool.has(+f.year))yearPool.set(+f.year,[]);yearPool.get(+f.year).push(f)}
  const known=[...yearPool.keys()];if(!known.length)known.push(+params.get('year'));
  yearRange.min=Math.min(...known);yearRange.max=Math.max(...known);
  setYear(Math.max(+yearRange.min,Math.min(+yearRange.max,+params.get('year'))));params.set('year',year);
  scope=yearLabel();return yearList;
 }
 function yearWords(){
  const open=$('.years-open'),on=!!year&&!mode;
  yearStrip.hidden=!on;frame.classList.toggle('yearly',on);open.setAttribute('aria-pressed',on);
  yearStrip.setAttribute('aria-label',t('Years'));yearRange.setAttribute('aria-label',t('Years'));
  for(const [cls,words] of [['.year-back','Previous year'],['.year-on','Next year'],['.year-close','Close']]){$(cls).title=t(words);$(cls).setAttribute('aria-label',t(words))}
  $('.wall-open').hidden=!!mode||initial||reading||films.length<2;
  if(!on)return;
  const n=nWorks(yearList),count=n?plural(n,'film'):t('No films');
  $('.year-now b').textContent=year;$('.year-count').textContent=(yearFrom===yearTo?'':yearLabel()+' · ')+count;
  yearRange.value=year;yearRange.setAttribute('aria-valuetext',yearLabel()+', '+count);
  yearRange.style.setProperty('--at',(year-yearRange.min)/Math.max(1,yearRange.max-yearRange.min));
  $('.year-back').disabled=year<=+yearRange.min;$('.year-on').disabled=year>=+yearRange.max;
  // The themes keep the year.
  for(const a of all('#families a:not(.more-filters)')){const dest=new URL(a.href);dest.searchParams.set('year',year);a.href=dest.href}
 }
 function toYear(y){
  y=Math.max(+yearRange.min,Math.min(+yearRange.max,y));if(!year||y===year)return;
  stop();if(tween){cancelZoom();draw()}if(glide){stopGlide();draw()}
  yearQuick=true;primary=stepAt='';setYear(y);groups=groupByLand(yearList);yearWords();
  cancelAnimationFrame(yearFrame);yearFrame=requestAnimationFrame(()=>layout());
  clearTimeout(yearTimer);yearTimer=setTimeout(restYear,260);
 }
 // The year has come to rest: its stills, its film beside the globe, and its address.
 function restYear(){
  yearQuick=false;webKey=null;detail=false;
  for(const k of ['land','film','maker','open'])params.delete(k);params.set('year',year);
  const works=new Map();for(const i of yearList.map(f=>entry(f)).sort((a,b)=>Number(!!imageFor(b.f))-Number(!!imageFor(a.f))))if(!works.has(workOf(i.f)))works.set(workOf(i.f),i);
  scope=yearLabel();films=[...works.values()];credits=yearList.map(f=>entry(f));
  selected=films.length?inView():0;primary=current()?.land||'';
  article.hidden=full||!films.length;drawer.hidden=!!films.length;
  drawer.replaceChildren(...(films.length?[]:[make('h2',yearLabel()),make('p',t('No films'))]));
  history.replaceState({...history.state,credit:null},'','?'+params);
  if(films.length){paintStill(current());render()}else{serial++;still.remove();still.removeAttribute('src')}
  yearWords();layout();titleNow();remember();
 }
 // The first film with a still whose land is on the side of the Earth now showing: the globe is not turned to find one.
 function inView(){
  const seen=i=>{const p=points.get(i.land);return p&&d3.geoDistance([lon,lat],p)<1.2};
  const own=i=>{const src=imageFor(i.f);return src&&!/^https?:/i.test(src)};
  for(const test of [i=>seen(i)&&own(i),i=>seen(i)&&imageFor(i.f),own])  {const n=films.findIndex(test);if(n>=0)return n}
  return 0;
 }
 function openYears(){
  if(year){leaveYears();return}
  const q=new URLSearchParams(params);for(const k of ['film','land','maker','open','period','wall','menu','q','by'])q.delete(k);
  q.set('year',+current()?.f.year||2000);navigate(q,true);yearRange.focus({preventScroll:true});
 }
 function leaveYears(){
  const q=new URLSearchParams(params);for(const k of ['year','film','wall','open'])q.delete(k);
  navigate(q,true);$('.years-open').focus({preventScroll:true});
 }
 $('.years-open').onclick=openYears;$('.year-close').onclick=leaveYears;
 yearRange.oninput=()=>toYear(+yearRange.value);
 $('.year-back').onclick=()=>toYear(year-1);$('.year-on').onclick=()=>toYear(year+1);
 // ---- The wall: every film of the chosen land (or year, theme, filmmaker) as pictures, over the map. It opens only when asked.
 const wall=$('.wall'),wallPlace=new Map();
 const wallKey=()=>{const q=new URLSearchParams(params);for(const k of ['film','wall','open','map'])q.delete(k);return q.toString()};
 function openWall(){
  if(params.has('wall')){wall.focus({preventScroll:true});return}
  const q=new URLSearchParams(params);q.delete('map');q.delete('open');q.set('wall','1');navigate(q,true,current()?.f.id);wall.focus({preventScroll:true});
 }
 function closeWall(){
  // The film chosen on the wall stays open beside the globe; Back then leads to where the wall was opened.
  const q=new URLSearchParams(params);q.delete('wall');
  history.replaceState({...history.state,camera:camera(),credit:current()?.f.id},'','?'+q);route();$('.wall-open').focus({preventScroll:true});
 }
 function markWall(){for(const card of wall.querySelectorAll('[data-film]')){if(card.dataset.film===current()?.f.id)card.setAttribute('aria-current','true');else card.removeAttribute('aria-current')}}
 function showWall(){
  const on=params.has('wall')&&!mode&&!initial&&!reading&&!full&&films.length>0;
  wall.hidden=!on;frame.classList.toggle('walled',on);map.inert=on;
  if(!on){wall.replaceChildren();return}
  const key=wallKey(),was=wallPlace.get(key),works=new Map();
  for(const {f} of credits){const w=workOf(f);if(!works.has(w))works.set(w,new Map());works.get(w).set(f.record,f.maker)}
  const top=make('div'),title=make('h2'),grid=make('div');top.className='wall-top';grid.className='wall-grid';
  name(title,scope);title.append(' ',make('small',plural(films.length,'film')));
  top.append(title,button('← '+t('Globe'),closeWall,'wall-back'));
  wall.setAttribute('aria-label',t('All films')+' · '+scope);
  const more=button(t('More')+' ↓',()=>{const start=grid.childElementCount;add();grid.children[start]?.querySelector('a')?.focus({preventScroll:true})},'more');
  function add(upTo=grid.childElementCount+36){
   for(const {f,land} of films.slice(grid.childElementCount,upTo)){
    const card=make('div'),open=link('',filmURL(f,land)),art=make('span'),by=make('p');
    card.className='wall-film';card.dataset.film=f.id;art.className='wall-art';thumbnail(art,f);
    const img=art.querySelector('img'),src=img?.getAttribute('src');
    if(src&&smallCopy(src)!==src){img.srcset=smallCopy(src)+' 240w, '+src+' 640w';img.sizes=narrow?'46vw':'250px'}
    open.append(art,make('strong',f.title));
    open.addEventListener('click',e=>{
     if(narrow||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
     // At desktop widths the film opens beside the wall, which keeps its place.
     e.preventDefault();select(films.findIndex(i=>i.f===f),true);markWall();
    });
    for(const [record,maker] of works.get(workOf(f))||[]){if(by.childNodes.length)by.append(', ');by.append(link(maker,makerHref(record)))}
    if(f.year)by.append((by.childNodes.length?' · ':'')+f.year);
    card.append(open,by);grid.append(card);
   }
   more.hidden=grid.childElementCount>=films.length;
  }
  add(was?.n);wall.replaceChildren(top,grid,more);markWall();
  const pane=narrow?frame:wall;pane.scrollTop=was?.top||0;
  pane.onscroll=()=>{if(!wall.hidden)wallPlace.set(key,{n:grid.childElementCount,top:pane.scrollTop})};
 }
 $('.wall-open').onclick=openWall;
 // ---- A link to exactly this view: ?view=longitude,latitude,zoom[,s], with whatever is open.
 function readView(text){
  const m=/^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?),(\d+(?:\.\d+)?)(,s)?$/.exec(text||'');if(!m)return null;
  return {center:[((+m[1]+180)%360+360)%360-180,Math.max(-85,Math.min(85,+m[2]))],zoom:Math.max(.65,Math.min(24,+m[3])),south:!!m[4]};
 }
 $('.view-link').onclick=async()=>{
  if(tween){rad=tween.goal;cancelZoom();draw()}
  const q=new URLSearchParams(params),short=(n,d)=>String(+n.toFixed(d));
  if(q.get('open')==='connection')q.delete('open');
  const address=base.href+'?view='+short(((lon+180)%360+360)%360-180,2)+','+short(lat,2)+','+short(rad,2)+(south?',s':'')+(q.size?'&'+q:'');
  try{await navigator.clipboard.writeText(address);announce('✓ '+t('Link copied'))}
  catch{
   // Where the browser refuses the clipboard, the address is shown, chosen and ready to copy by hand.
   root.querySelector('.view-address')?.remove();
   const box=make('input');box.className='view-address';box.readOnly=true;box.value=address;box.setAttribute('aria-label',t('Copy a link to this view'));
   box.onblur=()=>box.remove();$('.controls').after(box);box.select();
  }
 };
 // ---- The arrow keys go from land to land. The name reached takes the focus, so Enter opens it.
 let stepAt='';
 function refocus(){const p=stepAt&&places.find(p=>p.id===stepAt);if(p&&p.el.isConnected&&map.contains(root.activeElement||map))p.el.focus({preventScroll:true})}
 function stepLand(way){
  const live=places.filter(p=>(groups.get(p.id)||citedGroups.get(p.id))?.length&&d3.geoDistance([lon,lat],p.coord)<Math.PI/2);
  const at=places.find(p=>p.id===(root.activeElement.dataset?.land||stepAt)),[x,y]=at&&d3.geoDistance([lon,lat],at.coord)<Math.PI/2?proj(at.coord):[cx,cy];
  let next=null,least=Infinity;
  for(const wide of [1.05,3]){
   for(const p of live){
    if(p===at)continue;const [u,v]=proj(p.coord),dx=u-x,dy=v-y;
    const along={Left:-dx,Right:dx,Up:-dy,Down:dy}[way],off=Math.abs(way==='Left'||way==='Right'?dy:dx);
    if(along<6||off>along*wide)continue;
    const cost=Math.hypot(along,off)+off;if(cost<least){least=cost;next=p}
   }
   if(next)break;
  }
  if(!next)return;
  stop();if(tween)cancelZoom();stepAt=next.id;
  const [u,v]=proj(next.coord);
  if(Math.hypot(u-cx,v-cy)>Math.min(rest(),r)*.62)turnTo(next.coord);else{draw();refocus();remember()}
 }
 map.addEventListener('focusout',e=>{if(!glide&&e.relatedTarget&&!map.contains(e.relatedTarget)&&stepAt){stepAt='';layout()}});
 let searchTab='Films',searchIndex,debounce;
 const entry=(f,id)=>({f,land:id||refs(f)[0]?.id||''});
 function search(){
  drawer.replaceChildren();
  const top=make('div');top.className='drawerTop';
  top.append(make('h2',t('Search')),button('×',back,'close'));drawer.append(top);
  const input=make('input');input.type='search';input.placeholder=t('Films')+', '+t('Filmmakers').toLowerCase()+', '+t('Lands').toLowerCase();input.setAttribute('aria-label',t('Search'));input.value=searchText;drawer.append(input);
  const tabs=make('div'),results=make('div'),total=make('span');tabs.className='tabs';results.className='results';total.className='total';total.setAttribute('role','status');drawer.append(tabs,total,results);
  if(!searchIndex)searchIndex=index.films.map(f=>({f,key:fold([f.title,f.maker,f.year,f.community,...refs(f).map(a=>a.name),...data(f).meta.t,...data(f).meta.l].join(' '))}));
  shelves();
  function update(){
   const words=fold(input.value.trim()).split(/\s+/);searchText=input.value;
   const hits=searchIndex.filter(v=>words.every(w=>v.key.includes(w))).map(v=>v.f);
   const matched=groupByLand(hits);groups=searchText?matched:allGroups;
   const rows=searchTab==='Films'?oneEach(hits.filter(f=>filmKeys.has(f.film))).map(({f,makers})=>[f.title,[makers.join(', '),f.year].filter(Boolean).join(' · '),filmAlone(f),f]):
    searchTab==='Filmmakers'?[...hits.filter(f=>!outside.has(f.record)).reduce((m,f)=>{if(!m.has(f.record))m.set(f.record,[]);m.get(f.record).push(f);return m},new Map())].map(([id,list])=>[list[0].maker,[list[0].community,plural(nWorks(byMaker.get(id)),'film')].filter(Boolean).join(' · '),url('maker',id),best(list)]):
    [...matched].map(([id,items])=>[landName(id),plural(nWorks(items),'film'),url('land',id),best(items)]);
   const key=fold(input.value.trim());
   const late=s=>/^[^\p{L}]*\p{L}/u.test(s)&&!/^[^\p{L}\p{N}]*\p{N}/u.test(s)?0:/\p{N}/u.test(s)?1:2;
   // A name that begins with the words comes first, then one with a word that does, then films and people found by something else.
   const near=new Map(rows.map(r=>{const v=fold(r[0]);return [r,!key||v.startsWith(key)?0:v.split(/[^\p{L}\p{N}]+/u).join(' ').includes(' '+key)?1:v.includes(key)?2:3]}));
   rows.sort((a,b)=>near.get(a)-near.get(b)||(key?0:late(a[0])-late(b[0]))||a[0].localeCompare(b[0],undefined,{ignorePunctuation:true,sensitivity:'base'}));
   const count=rows.length;
   // Someone who types a filmmaker's or a land's name is looking for them: they stand first, then the films.
   if(searchTab==='Films'&&key.length>2){
    const named=v=>(' '+fold(v).split(/[^\p{L}\p{N}]+/u).join(' ')).includes(' '+key);
    const people=[...hits.reduce((m,f)=>outside.has(f.record)||!named(f.maker)?m:m.set(f.record,f),new Map())].sort((a,b)=>nWorks(byMaker.get(b[0]))-nWorks(byMaker.get(a[0]))).slice(0,3)
     .map(([id,f])=>[f.maker,t('Filmmaker')+' · '+plural(nWorks(byMaker.get(id)),'film'),url('maker',id),best(byMaker.get(id))]);
    const lands=[...matched].filter(([id])=>named(landName(id))).sort((a,b)=>nWorks(b[1])-nWorks(a[1])).slice(0,2).map(([id,items])=>[landName(id),t('Land')+' · '+plural(nWorks(allGroups.get(id)||items),'film'),url('land',id),best(items)]);
    rows.unshift(...people,...lands);
   }
   results.replaceChildren();total.textContent=count?count.toLocaleString()+' '+nouns[{Films:'film',Filmmakers:'filmmaker',Lands:'land'}[searchTab]][tongue()].split('|')[count===1?0:1]:t('No matches');
   for(const b of tabs.children)b.setAttribute('aria-pressed',b.dataset.tab===searchTab);
   let start=0;
   function more(){
    results.querySelector('.more')?.remove();
    for(const [title,sub,href,f] of rows.slice(start,start+36)){
     const a=link('',href);thumbnail(a,f);const text=make('span',title);text.append(make('small',sub));a.append(text);results.append(a);
    }
    start+=36;if(start<rows.length)results.append(button(t('More')+' ↓',()=>{const n=results.children.length-1;more();results.children[n]?.focus()},'more'));
   }
   more();layout();
   if(searchText)params.set('q',searchText);else params.delete('q');
   if(searchTab!=='Films')params.set('by',searchTab);else params.delete('by');
   history.replaceState(history.state,'','?'+params);remember();
  }
  for(const tab of ['Films','Filmmakers','Lands']){
   const b=button(t(tab),()=>{searchTab=tab;try{sessionStorage.setItem('atlas-search-tab',tab)}catch{}update()});b.dataset.tab=tab;tabs.append(b);
  }
  input.oninput=()=>{clearTimeout(debounce);debounce=setTimeout(update,100)};
  input.onkeydown=e=>{if(e.key==='Enter'&&input.value.trim()){clearTimeout(debounce);update();results.querySelector('a')?.click()}};
  arrows(drawer,input,results);
  update();input.focus({preventScroll:true});
 }
 // Up and down move through a list of results, from the field above it if there is one.
 function arrows(box,field,list){
  box.onkeydown=e=>{
   if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key)||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
   const rows=[...list.children],at=rows.indexOf(root.activeElement);
   if(at<0&&(e.key!=='ArrowDown'||root.activeElement?.tagName==='SELECT'))return;
   const next=e.key==='Home'?rows[0]:e.key==='End'?rows.at(-1):e.key==='ArrowUp'&&!at?field:rows[at+(e.key==='ArrowDown'?1:-1)];
   e.preventDefault();next?.focus();
  };
 }
 function filmList(){
  const top=make('div');top.className='drawerTop';top.append(make('h2',view?.name||t('Films')),button('×',()=>{if(history.state?.atlasStep)back();else{const q=new URLSearchParams(params);q.delete('menu');navigate(q)}},'close'));
  const list=make('div');list.className='results';
  const rows=oneEach(credits.map(i=>i.f));
  drawer.append(top,make('p',plural(rows.length,'film')),list);arrows(drawer,null,list);
  let start=0;
  function more(){
   list.querySelector('.more')?.remove();
   for(const {f,makers} of rows.slice(start,start+40)){
    const dest=new URLSearchParams(params);dest.delete('menu');dest.set('film',f.id);
    const a=link('','?'+dest);thumbnail(a,f);
    const label=make('span',f.title);label.append(make('small',[makers.join(', '),f.year].filter(Boolean).join(' · ')));a.append(label);list.append(a);
   }
   start+=40;if(start<rows.length)list.append(button(t('More')+' ↓',()=>{const n=list.children.length-1;more();list.children[n]?.focus()},'more'));
  }
  more();drawer.tabIndex=-1;drawer.style.outline='none';drawer.focus({preventScroll:true});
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
  const part=mode==='collection'?(shown?shown.title||t('Programme'):t('Connect')):mode==='find'?t('Search'):mode==='films'?t('Films'):mode?t('Filters'):!initial&&current()?[current().f.title,view?.name].filter(Boolean).join(' · '):'';
  document.title=part?part+' · Indigenous Cinema Atlas':brand;
  if(mode)drawer.setAttribute('aria-label',part);
 }
 function gatherCited(){
  citedGroups=new Map();programRoutes=[];
  if(mode!=='collection')return;
  const c=shown||store.current(),locations=new Map();
  for(const x of c.items){
   const f=byID.get(x.id);if(!f)continue;
   const id=points.has(c.pins[x.id])?c.pins[x.id]:refs(f)[0]?.id;if(!id)continue;
   locations.set(x.id,id);
   if(!citedGroups.has(id))citedGroups.set(id,[]);
   citedGroups.get(id).push(f);
  }
  collectRoutes(c,locations);
 }
 // Films chosen in the Index arrive as ?menu=collection&add=FILM-1,FILM-2 (27 Dec 2026): each joins the open programme once, in the
 // order sent, and route() then takes `add` out of the address, so a reload or a copied address does not add them again.
 function addSent(ids){
  mode='collection';params.set('menu','collection');
  const have=new Set(store.activeThread().items.map(id=>byID.get(id)).filter(Boolean).map(workOf));let got=0;
  for(const id of ids){
   const work=filmKeys.get(id)||id;if(have.has(work))continue;
   const credits=index.films.filter(f=>f.film===id||workOf(f)===work),f=credits.find(f=>f.film===id&&refs(f).length)||credits.find(f=>refs(f).length)||credits[0];if(!f)continue;
   const land=refs(f)[0]?.id;
   if(land?editor.globeCollect(f,land):store.add(f)){have.add(work);got++}
  }
  note=got?say('added',plural(got,'film'),got)+'.':'';
 }
 const refresh=pair=>{gatherCited();tally();connections(pair);markCards?.();layout()};
 const leave=()=>{task='';trail=null;crossed=[];roam=false;playFilm=null;primary='';connections();layout()};
 const head=(title,label,fn)=>{const top=make('div'),shut=button(label,fn,label==='×'?'close':'done');if(label==='×'){shut.title=t(task?'Back to the programme':'Close Connect');shut.setAttribute('aria-label',shut.title)}top.className='drawerTop';top.append(make('h2',title),shut);drawer.append(top)};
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
   const had=store.current().items.length,was=store.current().links.length;let done=[];
   undoable(plural(picked.length,'film'),()=>{done=picked.filter(f=>editor.globeCollect(f,refs(f)[0]?.id));
   if(join)for(let i=1;i<done.length;i++){const s=shares(done[i-1],done[i]);if(s.length)editor.globeConnect(done[i-1].id,done[i].id,(t(s.length>1?'Shared themes':'Shared theme')+' · '+s.join(' · ')).slice(0,180))}},{batch:picked});
   const ties=store.current().links.length-was,apart=join?done.length-1-ties:0;
   const got=store.current().items.length-had;
   note=say('added',plural(got,'film'),got)+(join?', '+plural(ties,'connection'):'')+'.'+(apart>0?' '+say('apart',apart):'');picked=[];task='';refresh();announce(note,true);
  };
  function tray(){
   clearButton.disabled=!store.current().items.length&&!picked.length;
   box.replaceChildren();
   if(picked.length){const tr=make('div');tr.className='tray';for(const f of picked){const b=shot(button('',()=>toggle(f)),f);b.setAttribute('aria-label',t('Remove')+' · '+f.title);tr.append(b)}box.append(tr)}
   const s=picked.length>1?data(picked[0]).meta.t.filter(v=>picked.every(f=>data(f).meta.t.includes(v))):[];
   box.append(make('p',!picked.length?t('Press a film to choose it.'):picked.length===1?[picked[0].title,picked[0].maker,picked[0].year].filter(Boolean).join(' · '):s.length?say('share',picked.length,s.join(' · ')):say('noShare',picked.length)));
   if(!picked.length)return;
   const d=make('div');d.className='ways';
   d.append(button(say('add',picked.length),()=>cite(false),'filled'));
   if(picked.length>1)d.append(button(t('Add and connect in this order'),()=>cite(true)));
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
  crossed=hits.sort((a,b)=>a.along-b.along).slice(0,120);empty=noFilm(pts);task='result';connections();layout();
 }
 // The lands of the Atlas's own list that have a place and no film placed on them yet, in the line's order. Only names the
 // Atlas supplies itself: the many other names in the shapes file have not been checked and are never shown.
 let empty=[],bare=null;
 function noFilm(pts){
  bare??=[...AtlasCatalogue.lands].filter(l=>l.supplied&&!points.has(l.id)&&!index.byLand?.get?.(l.id)?.length).flatMap(l=>{const box=l.groups[0]?.features[0]?.bounds;return box?[{name:l.name,at:[(box[0][0]+box[1][0])/2,(box[0][1]+box[1][1])/2]}]:[]});
  return bare.filter(p=>d3.geoDistance([lon,lat],p.at)<Math.PI/2).flatMap(p=>{
   const [x,y]=proj(p.at);let near=1e9,along=0,run=0;
   for(let i=1;i<pts.length;i++){
    const [ax,ay]=pts[i-1],dx=pts[i][0]-ax,dy=pts[i][1]-ay,len=Math.hypot(dx,dy)||1e-6,u=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(len*len))),d=Math.hypot(x-ax-u*dx,y-ay-u*dy);
    if(d<near){near=d;along=run+u*len}
    run+=len;
   }
   return near<=16?[{name:p.name,along}]:[];
  }).sort((a,b)=>a.along-b.along);
 }
 // The same line without a pointer: from one land to another, by name.
 function lineByName(){
  const box=make('div'),lands=places.filter(p=>groups.get(p.id)?.length).sort((a,b)=>a.title.localeCompare(b.title,undefined,{ignorePunctuation:true,sensitivity:'base'}));
  const pick=word=>{const l=make('label',t(word)),s=make('select');s.add(new Option('—',''));for(const p of lands)s.add(new Option(p.title,p.id));l.append(s);box.append(l);return s};
  box.className='by-name';box.append(make('p',t('Or name both ends.')));
  const a=pick('From'),b=pick('To'),go=button(t('Draw the line'),()=>{
   const p=points.get(a.value),q=points.get(b.value);if(!p||!q||p===q)return;
   const along=d3.geoInterpolate(p,q);cancelZoom();[lon,lat]=along(.5);rad=1;draw();
   trail=Array.from({length:61},(_,i)=>along(i/60));finishLine();
  });
  a.onchange=b.onchange=()=>{go.disabled=!a.value||!b.value||a.value===b.value};go.disabled=true;box.append(go);return box;
 }
 function lineTask(){
  head(t('Draw a line'),'×',leave);
  const again=()=>{task='draw';trail=null;crossed=[];roam=false;connections();layout()};
  if(task==='draw'){
   drawer.append(make('p',t(roam?'Turn the globe, then draw.':'Draw across the globe.')));
   const mv=button(t(roam?'Draw now':'Move the globe first'),()=>{roam=!roam;connections()});mv.dataset.key='roam';
   row(mv,button(t('Cancel'),leave));drawer.append(lineByName());return;
  }
  const kept=crossed.filter(h=>!h.out),total=new Set(kept.flatMap(h=>h.films.map(f=>f.id))).size;
  drawer.append(make('p',crossed.length&&!kept.length?t('Every land was taken out.'):kept.length?say('crossed',plural(kept.length,'land'),plural(total,'film')):t('Your line crossed no films.')));
  if(kept.length){
   const grid=make('div');grid.className='crossed';
   for(const h of kept){
    const cell=make('div'),f=h.films[h.at];
    // A land with several films says so, and a press shows the next; a land with one film is a picture only.
    const more=h.films.length>1,b=more?shot(button('',()=>{h.at=(h.at+1)%h.films.length;connections()}),f):shot(make('div'),f);b.classList.add('cross-film');b.append(make('strong',f.title));
    if(more){b.append(make('span',(h.at+1)+' '+t('of')+' '+h.films.length+' · '+t('Next')));b.dataset.key='next-'+h.id}
    const x=button('×',()=>{h.out=true;connections()},'remove');x.setAttribute('aria-label',t('Remove')+' · '+landName(h.id));x.title=x.getAttribute('aria-label');
    const cap=make('small');name(cap,landName(h.id));cell.append(cap,b,x);grid.append(cell);
   }
   const add=(take,join)=>{
    const had=store.current().items.length,was=store.current().links.length;
    undoable(plural(take.length,'film'),()=>{const done=take.filter(([f,id])=>editor.globeCollect(f,id)).map(([f])=>f);
    if(join)for(let i=1;i<done.length;i++)editor.globeConnect(done[i-1].id,done[i].id,t('Along one line'))});
    const ties=store.current().links.length-was;
    const got=store.current().items.length-had;
    note=say('added',plural(got,'film'),got)+(ties?', '+plural(ties,'connection'):'')+'.';task='';trail=null;crossed=[];refresh();announce(note,true);
   };
   const first=button(say('addLine',kept.length),()=>{const seen=new Set(),take=[];for(const h of kept){const f=[h.films[h.at],...h.films].find(x=>!seen.has(x.id));if(f){seen.add(f.id);take.push([f,h.id])}}add(take,true)},'filled');
   const d=row(first);
   if(total>kept.length&&total<=80)d.append(button(say('addAll',total),()=>{const seen=new Set(),take=[];for(const h of kept)for(const f of h.films)if(!seen.has(f.id)){seen.add(f.id);take.push([f,h.id])}add(take,false)}));
   drawer.append(grid);
  }
  if(crossed.length>kept.length)row(button(t('Bring back what was taken out'),()=>{for(const h of crossed)h.out=false;connections()}));
  if(empty.length)drawer.append(Object.assign(make('p',t('No film placed here yet')+' · '+empty.map(p=>p.name).join(' · ')),{className:'note no-film'}));
  row(button(t('Draw again'),again),button(t('Cancel'),leave));
 }
 // Play: the program's films one at a time, each on its land.
 function program(){
  const c=store.current(),list=(store.activeThread()?.items||[]).map(id=>byID.get(id)).filter(Boolean);
  if(!list.length){task='';playFilm=null;primary='';return connections()}
  playAt=(playAt+list.length)%list.length;
  const f=list[playAt],id=c.pins[f.id]||refs(f)[0]?.id||'',{meta,watch,description}=data(f),at=playAt;
  playFilm=f;primary=id;
  for(const [i,tile] of [...strip.children].entries())tile.querySelector?.('.reorder')?.setAttribute('aria-current',String(i===playAt));
  const step=n=>{playAt+=n;connections();layout()};
  const top=make('div');top.className='playing';
  top.append(make('span',t('Film')+' '+(playAt+1)+' '+t('of')+' '+list.length),button(t('Done'),leave));drawer.append(top);
  const pic=link('',filmAt(f));pic.className='shot';pic.tabIndex=-1;pic.setAttribute('aria-hidden','true');thumbnail(pic,f);drawer.append(pic);
  const h=make('h2');h.className='film';h.append(link(f.title,filmAt(f)));drawer.append(h);
  const by=make('p');by.append(crewLinks(f),description?' · '+description:'');drawer.append(by);
  if(id){const l=make('p'),to=link('',url('land',id));l.className='place';name(to,landName(id));l.append(to);drawer.append(l)}
  if(meta.t.length)drawer.append(Object.assign(themeLinks(meta.t),{className:'note theme-links'}));
  for(const edge of c.links){
   const other=edge.source===f.id?edge.target:edge.target===f.id?edge.source:'',o=byID.get(other),n=list.indexOf(o);
   if(!o)continue;
   const p=make('p');p.className='tie';p.append(edge.source===f.id?'→ ':'← ',n<0?o.title:button(o.title,()=>{playAt=n;connections();layout()}),' · '+edge.label);drawer.append(p);
  }
  if(list.length>1){
   const prev=button('',()=>step(-1),'prev'),next=button('',()=>step(1),'next');prev.setAttribute('aria-label',t('Previous film'));next.setAttribute('aria-label',t('Next film'));
   const bar=row(prev,next);bar.classList.add('steps');
   if(watch){const w=external(watchLabel(watch),watch.url);bar.prepend(w)}
  }else if(watch)row(external(watchLabel(watch),watch.url));
  // The order can be changed without dragging, and the film taken out, from here too.
  const shift=n=>{playAt=at+n;moveFilm(f.id,list[at+n].id);(drawer.querySelector(n<0?'.earlier':'.later')||drawer.querySelector('.order button')).focus({preventScroll:true})},order=row();order.classList.add('order');
  if(at>0)order.append(button(t('Move earlier'),()=>shift(-1),'earlier'));
  if(at<list.length-1)order.append(button(t('Move later'),()=>shift(1),'later'));
  order.append(button(t('Remove from the programme'),()=>{playAt=at?at-1:0;if(list.length===1)task='';removeFilm(f)}));
  if(id)fit(id);
 }
 // ---- How films meet (27 Dec 2026) ----
 // Two stills stand edge to edge, large, each film's title and filmmakers named beneath them; three make a triptych.
 Object.assign(ui,{
  'Three films together':['Tres películas juntas','Três filmes juntos','Trois films ensemble'],'All three':['Las tres','Os três','Les trois'],
  'See all three together':['Ver las tres juntas','Ver os três juntos','Voir les trois ensemble'],'Change the film':['Cambiar la película','Trocar o filme','Changer de film'],
  'Or say it in your own words':['O dilo con tus palabras','Ou diga com suas palavras','Ou dites-le avec vos mots'],
  'Press what joins them, or write it.':['Pulsa lo que las une o escríbelo.','Toque no que os une ou escreva.','Appuyez sur ce qui les relie ou écrivez-le.'],
  'See them one by one':['Verlas una por una','Vê-los um a um','Les voir un par un'],'Play the films':['Reproducir las películas','Reproduzir os filmes','Lire les films'],
  Film:['Película','Filme','Film'],Next:['Siguiente','Próximo','Suivant'],Added:['Añadida','Adicionado','Ajouté'],Cleared:['Todo borrado','Tudo limpo','Tout est effacé'],
  Undone:['Deshecho','Desfeito','Annulé'],'Could not add':['No se pudo añadir','Não foi possível adicionar','Impossible d’ajouter'],
  'Back to the programme':['Volver al programa','Voltar ao programa','Retour au programme'],'Close Connect':['Cerrar Conectar','Fechar Conectar','Fermer Connecter'],
  'Arrow keys move it.':['Las flechas del teclado la mueven.','As setas do teclado o movem.','Les flèches du clavier le déplacent.'],
  'Hold and drag to reorder':['Mantén pulsado y arrastra para reordenar','Pressione e arraste para reordenar','Maintenez et faites glisser pour réorganiser'],
  'Move earlier':['Mover antes','Mover para antes','Placer plus tôt'],'Move later':['Mover después','Mover para depois','Placer plus tard'],
  'Remove from the programme':['Quitar del programa','Remover do programa','Retirer du programme'],
  'Draw a line':['Trazar una línea','Traçar uma linha','Tracer une ligne'],'Turn the globe, then draw.':['Gira el globo y luego traza.','Gire o globo e depois trace.','Tournez le globe, puis tracez.'],
  'Move the globe first':['Mover antes el globo','Mover o globo antes','Déplacer d’abord le globe'],'Draw now':['Trazar ahora','Traçar agora','Tracer maintenant'],
  'Or name both ends.':['O nombra los dos extremos.','Ou nomeie as duas pontas.','Ou nommez les deux extrémités.'],From:['Desde','De','De'],To:['Hasta','Até','À'],
  'Draw the line':['Trazar la línea','Traçar a linha','Tracer la ligne'],'Along one line':['En una misma línea','Na mesma linha','Sur une même ligne'],
  'No film placed here yet':['Aún sin películas aquí','Ainda sem filmes aqui','Pas encore de film ici'],
  'Bring back what was taken out':['Recuperar lo quitado','Trazer de volta o que saiu','Rétablir ce qui a été retiré'],'Every land was taken out.':['Quitaste todas las tierras.','Todas as terras foram retiradas.','Toutes les terres ont été retirées.']
 });
 Object.assign(lines,{
  and:[(a,b)=>`${a} and ${b}`,(a,b)=>`${a} y ${b}`,(a,b)=>`${a} e ${b}`,(a,b)=>`${a} et ${b}`],
  here:[(n,of)=>n===of?of===1?'It plays on this site.':of===2?'Both play on this site.':`All ${of} play on this site.`:`${n} of ${of} ${n===1?'plays':'play'} on this site.`,(n,of)=>n===of?of===1?'Se ve en este sitio.':`Las ${of===2?'dos':of} se ven en este sitio.`:`${n} de ${of} se ${n===1?'ve':'ven'} en este sitio.`,(n,of)=>n===of?of===1?'Pode ser visto neste site.':`Os ${of===2?'dois':of} podem ser vistos neste site.`:`${n} de ${of} ${n===1?'pode ser visto':'podem ser vistos'} neste site.`,(n,of)=>n===of?of===1?'Il se regarde sur ce site.':`Les ${of===2?'deux':of} se regardent sur ce site.`:`${n} sur ${of} se ${n===1?'regarde':'regardent'} sur ce site.`]
 });
 const filmAt=f=>filmURL(f,store.current().pins[f.id]||refs(f)[0]?.id||'')+'&open=film';
 // Every filmmaker credited with the film, the one it was added by first. Three are named; the film's own page names the rest.
 let crews=null;
 function crewLinks(f){
  if(!crews){crews=new Map();for(const g of index.films)if(g.maker&&!outside.has(g.record)){const w=workOf(g);if(!crews.has(w))crews.set(w,new Map());crews.get(w).set(g.record,g.maker)}}
  const all=new Map([[f.record,f.maker],...(crews.get(workOf(f))||[])]),box=make('span');box.className='crew';
  for(const [i,[id,who]] of [...all].slice(0,3).entries()){if(i)box.append(', ');box.append(link(who,url('maker',id)))}
  if(all.size>3)box.append(' et al.');return box;
 }
 function themeLinks(list,common=[]){
  const box=make('p');
  for(const [i,term] of list.entries()){if(i)box.append(' · ');const a=themeLink(term);if(common.includes(term)){const m=make('mark');m.append(a);box.append(m)}else box.append(a)}
  return box;
 }
 // One film of a pair or a triptych. In the panel a press on the still opens the two in full; there, it opens the film.
 function face(f,n,press,extra){
  const fig=make('div'),art=press?button('',press):link('',filmAt(f)),words=make('div'),title=make('p');
  fig.className='face';art.className='face-art';words.className='face-words';title.className='face-title';
  // The title beneath, or the button after the pair, says the same thing to a keyboard or a screen reader.
  art.tabIndex=-1;art.setAttribute('aria-hidden','true');art.title=press?t('Compare the two'):f.title;
  thumbnail(art,f);title.append(link(f.title,filmAt(f)));
  const by=make('p');by.className='face-by';by.append(crewLinks(f));
  words.append(Object.assign(make('small',String(n)),{className:'face-n'}),title,by);if(extra)words.append(extra);
  fig.append(art,words);return fig;
 }
 // What two films have in common, each a button: one press connects them by it, a second takes that connection away.
 function joins(a,b){
  const chips=make('div'),found=reasons(a,b),links=pairLinks(a.id,b.id),used=new Set(),ties=[];chips.className='meet-chips';
  for(const r of found){
   const held=links.find(edge=>edge.label===r.label);
   // A reason already kept inside a longer connection is read there, below the buttons.
   if(held)used.add(held.id);else if(links.some(edge=>edge.label.includes(r.name)))continue;
   const chip=button((held?'✓ ':'＋ ')+r.name,()=>{
    if(undoable(r.name,()=>held?store.removeLink(held.id):editor.globeConnect(a.id,b.id,r.label))===false){announce(t('Could not add connection.'));return}
    note='';refresh([a.id,b.id]);
   });
   chip.setAttribute('aria-pressed',String(!!held));chip.setAttribute('aria-label',r.name);chip.dataset.key='join|'+a.id+'|'+b.id+'|'+r.name;chips.append(chip);
  }
  if(!found.length)chips.append(make('span',t('They share no theme, language, year or affiliation.')));
  for(const edge of links)if(!used.has(edge.id))ties.push(tie(edge,edge.label));
  return {chips,ties,found,links};
 }
 const openPair=(a,b)=>{together=false;editing=null;connections([a.id,b.id]);openEditor(true)};
 const openThree=()=>{together=true;editing=null;connections();openEditor(true)};
 // With three films the page opens on the three; the words above the stills go from one pair to the next and back.
 let together=true;
 const reason3=items=>reasons(items[0],items[1]).filter(r=>reasons(items[1],items[2]).some(q=>q.label===r.label));
 function shareLine(items){
  const all=reason3(items),themes=all.filter(r=>r.theme).map(r=>r.theme),other=all.filter(r=>!r.theme),p=make('p');p.className='share-line';
  if(!themes.length)p.append(say('noShare',3));
  else{const [before,after]=say('share',3,'\u0000').split('\u0000'),links=themeLinks(themes);p.append(before,...links.childNodes,after)}
  if(other.length)p.append(make('small',other.map(r=>r.name).join(' · ')));
  return p;
 }
 function triptych(items){
  const box=make('section');box.className='triptych';box.setAttribute('aria-label',t('Three films together'));
  for(const [i,f] of items.entries()){
   box.append(face(f,i+1,null,make('small',data(f).description)));
   const next=items[i+1];if(!next)continue;
   const seam=make('section'),{chips,ties}=joins(f,next);seam.className='seam';
   seam.append(make('h2',say('and',i+1,i+2)),chips,...ties,button(t(!shares(f,next).length&&bridges(f,next,1).length?'Find a film between them':'Compare the two')+' →',()=>turnPage(f,next),'meet-more'));box.append(seam);
  }
  box.append(shareLine(items));return box;
 }
 const turnPage=(a,b)=>{together=!a;editing=null;connections(a&&[a.id,b.id]);composer.scrollTop=0;(pageTabs.querySelector('[aria-pressed=true]')||panelName).focus({preventScroll:true})};
 function paintTabs(items,pair){
  pageTabs.replaceChildren();if(items.length<3)return;
  const add=(words,on,go,label)=>{const b=button(words,go);b.setAttribute('aria-pressed',String(on));b.setAttribute('aria-label',label);pageTabs.append(b)};
  if(items.length===3)add(t('All three'),together,()=>turnPage(),t('Three films together'));
  for(const [i,f] of items.slice(0,-1).entries()){const g=items[i+1];add((i+1)+' + '+(i+2),!!pair&&pair[0]===f.id&&pair[1]===g.id,()=>turnPage(f,g),f.title+' + '+g.title)}
 }
 // The films that play on this site, in the programme's order, once each (the Watch page's own list; it arrives after the globe).
 function playable(items){
  const here=new Set((window.ATLAS_WATCH?.films||[]).filter(f=>f.links.some(l=>l.embed)).map(f=>f.fid)),works=[...new Map(items.map(f=>[workOf(f),f])).values()];
  return {of:works.length,ids:[...new Set(works.map(f=>index.films.find(g=>workOf(g)===workOf(f)&&here.has(g.film))?.film).filter(Boolean))]};
 }
 window.addEventListener('atlas-watch',()=>{if(mode==='collection'&&!task&&store.current().items.length&&!root.activeElement?.closest?.('input,textarea,select'))refresh()});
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
 async function copyFilmography(items,c){
  const bare=v=>fold(v).replace(/^[^\p{L}\p{N}]+/u,'').replace(/^(?:(?:the|a|an|el|la|los|las|un|una|o|os|as|le|les) |l['’])/,'');
  const list=[...new Map(items.map(f=>[workOf(f),f])).values()].sort((a,b)=>bare(a.title).localeCompare(bare(b.title))).map(reference);
  // The programme's title and opening line stand over the list (27 Dec 2026).
  const top=[store.title(c),c.note.trim()].filter(Boolean).map(v=>both(v));
  const text=top.map(x=>x[0]+'\n').join('')+(top.length?'\n':'')+list.map(x=>x[0]).join('\n'),html=top.map(x=>'<p style="margin:0;text-align:center;line-height:2;font-family:\'Times New Roman\',serif;font-size:12pt">'+x[1]+'</p>').join('')+list.map(x=>'<p style="margin:0 0 0 .5in;text-indent:-.5in;line-height:2;font-family:\'Times New Roman\',serif;font-size:12pt">'+x[1]+'</p>').join('');
  try{await navigator.clipboard.write([new ClipboardItem({'text/plain':new Blob([text],{type:'text/plain'}),'text/html':new Blob([html],{type:'text/html'})})]);return ''}
  catch{try{await navigator.clipboard.writeText(text);return ''}catch{return text}}
 }
 // The third film goes into the program between the two, connected to each by the themes it shares with it.
 function join(a,b,{f,x,y}){
  if(!undoable(t('Added')+' · '+f.title,()=>between(a,b,{f,x,y}))){announce(t('Could not add'));return}
  editing=null;note='';exitEditor();refresh([a.id,f.id]);announce('✓ '+say('joins',f.title,a.title,b.title));
 }
 function between(a,b,{f,x,y}){
  if(!editor.globeCollect(f,refs(f)[0].id))return false;
  const thread=store.activeThread(),at=id=>thread.items.indexOf(id),first=Math.min(at(a.id),at(b.id)),from=at(f.id);
  if(first>=0&&from>first+1)store.reorderThread(thread.id,from,first+1);
  const tag=list=>(t('Shared themes')+' · '+list.join(' · ')).slice(0,180);
  editor.globeConnect(a.id,f.id,tag(x));editor.globeConnect(f.id,b.id,tag(y));return true;
 }
 function connectionForm(items,selectedPair){
   const form=make('form'),label=make('textarea');label.maxLength=180;label.rows=2;
   const pick=i=>{const s=make('select');s.setAttribute('aria-label',t('Change the film'));for(const f of items)s.add(new Option(f.title,f.id));s.selectedIndex=i;return s};
   const a=pick(items.length-2),b=pick(items.length-1),save=make('button',t('Connect')+' →'),msg=make('small');
   const group=make('fieldset'),own=make('label',t('Or say it in your own words'));
   group.className='shared-themes';own.className='own-link';
   own.append(label);
   msg.setAttribute('role','status');
   const heads=make('div'),pair=make('div'),actions=make('div');
   heads.className='faces';pair.className='pair-films';actions.className='pair-actions';actions.append(msg,save);
   const pictures=[a,b].map(select=>{
    const film=make('div'),rows=['','','',''].map(()=>{const r=make('div');r.className='pair-row';return r});
    film.append(...rows);pair.append(film);
    const [place,topics,view,help]=rows;
    const line=(row,what,...nodes)=>{row.replaceChildren(Object.assign(make('span',what),{className:'what'}),...nodes)};
    const host=u=>{const h=u.hostname.replace(/^www\./,'');return lookup[h]||h};
    return common=>{
     const f=items[select.selectedIndex],{meta,source,description,watch,themesFrom}=data(f),id=store.current().pins[f.id]||refs(f)[0]?.id;
     // The still, title and filmmakers at the head; the choice of another film only where there is another to choose.
     const facts=make('div');facts.append(make('small',[meta.row.credit?.split(' — ')[0],description].filter(Boolean).join(' · ')));
     if(items.length>2){const change=make('label',t('Change the film'));change.className='face-change';change.append(select);facts.append(change)}
     heads.append(face(f,select.selectedIndex+1,null,facts));
     const land=make(id?'a':'span');land.className='where';name(land,landName(id)||f.community||t('No mapped affiliation'));if(id)land.href=url('land',id);
     const others=[...new Set(AtlasCatalogue.recordLandReferences(f.record).map(r=>landName(r.id)||r.name))].filter(n=>n&&n!==land.textContent);
     line(place,t('Filmmaker affiliation'),land,...others.map(n=>{const s=make('span');name(s,n);const d=make('span',' · ');d.append(s);return d}));
     line(topics,t('Themes'),meta.t.length?themeLinks(meta.t,common):make('span',t('No themes recorded.')));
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
   // The stills and what joins them first; the lands, themes and sources of each film after.
   form.append(heads,group,recorded,own,actions,third,pair,caveat);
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
   const capture=()=>{editing=label.value?{id:store.current().id,pair:[a.value,b.value],text:label.value}:null};
   function compare(){
    msg.textContent='';group.replaceChildren();heads.replaceChildren();
    const x=byID.get(a.value),y=byID.get(b.value),same=!x||!y||x===y;
    pictures.forEach(update=>update(same?[]:shares(x,y)));offer(x,y);displayPair(items,a,b);
    paintTabs(items,[a.value,b.value]);
    recorded.replaceChildren();own.hidden=actions.hidden=group.hidden=same;
    if(same){group.hidden=false;group.append(make('p',t('Choose two different films.')));return}
    const {chips,ties,links}=joins(x,y);
    group.append(make('legend',t(links.length?'Connected':'Press what joins them.')),chips);recorded.append(...ties);
   }
   a.onchange=b.onchange=e=>{compare();capture();e.target.focus()};
   if(selectedPair)[a.value,b.value]=selectedPair;
   if(editing){[a.value,b.value]=editing.pair;label.value=editing.text}
   compare();
   label.oninput=()=>{capture();msg.textContent=''};
   form.onsubmit=e=>{
    e.preventDefault();
    const reason=label.value.trim();
    if(!reason){msg.textContent=t('Press what joins them, or write it.');label.focus();return}
    // Match the collection store's limit before it can truncate a visitor's words.
    if(reason.length>180){msg.textContent=t('Shorten the connection to 180 characters.');return}
    if(!undoable(reason,()=>editor.globeConnect(a.value,b.value,reason))){msg.textContent=t('Could not add connection.');return}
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
   const b=button('',()=>{if(undoable(t('Added')+' · '+f.title,()=>editor.globeCollect(f,refs(f)[0].id))){seek='';note='';refresh([first.id,f.id]);announce(t('Added')+' · '+f.title)}else announce(t('Could not add'))},'hit');
   b.title=t('Add a film');thumbnail(b,f);
   const label=make('span','＋ '+f.title);label.append(make('small',why),make('small',[f.maker,landName(refs(f)[0].id)].filter(Boolean).join(' · ')));b.append(label);list.append(b);
  }
 }
 // Two films or more: each film beside the next, with what they share. One press on a reason connects them, a second press
 // takes the connection away. The films themselves are in the strip below and are not listed again here (25 Dec 2026).
 function meetings(items,c){
  const rows=items.slice(1).map((f,i)=>[items[i],f]),beside=(x,y)=>rows.some(([p,q])=>(p.id===x&&q.id===y)||(p.id===y&&q.id===x));
  drawer.append(Object.assign(make('h3',t('How they meet')),{className:'meet-title'}));
  if(items.length===3)drawer.append(shareLine(items),row(button(t('See all three together')+' →',openThree)));
  let hinted=false;
  for(const [i,[a,b]] of rows.entries()){
   const box=make('section'),pair=make('div'),{chips,ties,found,links}=joins(a,b);
   box.className='meet';box.setAttribute('aria-label',a.title+' + '+b.title);pair.className='faces';
   pair.append(face(a,i+1,()=>openPair(a,b)),face(b,i+2,()=>openPair(a,b)));box.append(pair);
   if(found.length&&!hinted&&!links.length){hinted=true;box.append(Object.assign(make('p',t('Press what joins them.')),{className:'note'}))}
   box.append(chips,...ties);
   const more=button(t(!found.some(r=>r.theme)&&bridges(a,b,1).length?'Find a film between them':'Compare the two')+' →',()=>openPair(a,b),'meet-more');more.dataset.key='pair|'+a.id+'|'+b.id;box.append(more);
   drawer.append(box);
  }
  for(const edge of c.links){
   const a=byID.get(edge.source),b=byID.get(edge.target);if(!a||!b||beside(edge.source,edge.target))continue;
   drawer.append(tie(edge,a.title+' + '+b.title+' · '+edge.label));
  }
 }
 function tie(edge,words){
  const p=make('p',words),x=button('×',()=>{undoable(t('Removed')+' · '+words,()=>store.removeLink(edge.id));refresh(composer.hidden?null:[edge.source,edge.target]);announce(t('Removed')+' · '+words,true)},'remove');p.className='tie';
  x.setAttribute('aria-label',t('Remove')+' · '+words);x.title=t('Remove');p.append(x);return p;
 }
 // Fill a class of 50 or 75 minutes: films that can be watched online, nearest by theme to those already in, none longer than
 // the time left. Films already chosen stay; each addition can be taken off in the strip.
 function fillClass(items,limit){
  const time=f=>Number(data(f).meta.row.runtime_min)||0,held=[...items],makers=new Set(items.map(f=>f.record)),works=new Set(items.map(workOf));
  let added=0;
  undoable(limit+' min',()=>{
  let left=limit-held.reduce((n,f)=>n+time(f),0);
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
  }});
  seek='';note=added?'':t('No film that fits was found.');refresh();announce(added?say('added',plural(added,'film'),added):note,!added);
 }
 // The program on paper: stills, credits, what joins the films, and where each can be watched. It opens in a page of its own.
 function printProgram(items,c){
  const page=window.open('','_blank');if(!page){announce(t('Could not create link'));return}
  const d=page.document,add=(to,tag,words,cls)=>{const el=d.createElement(tag);if(words)el.textContent=words;if(cls)el.className=cls;to.append(el);return el};
  d.documentElement.lang=AtlasI18n.get();d.title=(store.title(c)||t('Programme'))+' · Indigenous Cinema Atlas';
  const base=add(d.head,'base');base.href=new URL('./',location.href).href;
  const font=add(d.head,'link');font.rel='stylesheet';font.href='assets/fonts72.css?v=2-letters';
  add(d.head,'style',`@page{margin:18mm}body{font:400 15px/1.45 'Atlas Sans','Atlas Sans Marks',sans-serif;color:#14181c;max-width:760px;margin:32px auto;padding:0 20px}h1,h2{font-family:'Atlas Serif','Atlas Serif Marks',Georgia,serif;font-weight:400;margin:0}h1{font-size:34px}h2{font-size:22px;line-height:1.2}p{margin:3px 0}.film{display:grid;grid-template-columns:200px 1fr;gap:18px;padding:16px 0;border-top:1px solid #c9ced4;break-inside:avoid}.film img{width:200px;aspect-ratio:16/9;object-fit:cover}.none{width:200px;aspect-ratio:16/9;background:#1b2c47;color:#f6f0e1;display:grid;place-items:center;text-align:center;font-family:'Atlas Serif','Atlas Serif Marks',Georgia,serif;padding:12px;box-sizing:border-box;print-color-adjust:exact;-webkit-print-color-adjust:exact}.line{font:400 20px/1.35 'Atlas Serif','Atlas Serif Marks',Georgia,serif;margin:6px 0 10px}.ask{border-left:2px solid #99620c;padding-left:12px;margin:12px 0;font:400 19px/1.35 'Atlas Serif','Atlas Serif Marks',Georgia,serif}.ask small{display:block;font:400 13px/1.4 'Atlas Sans','Atlas Sans Marks',sans-serif}.meet{font-style:italic;margin:0 0 12px 218px}small,.quiet{color:#515b70;font-size:13px;overflow-wrap:anywhere}button{font:inherit;padding:8px 16px;margin:14px 0;cursor:pointer}@media print{button{display:none}body{margin:0;padding:0;max-width:none}}`);
  const body=d.body;add(body,'h1',store.title(c)||t('Programme'));if(c.note.trim())add(body,'p',c.note.trim(),'line');
  if(c.question){const q=add(body,'p','','ask');add(q,'small',t('Question'));q.append(c.question)}
  add(body,'p',totals(items),'quiet');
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
 // ---- A programme given to someone else (27 Dec 2026) ----
 // ?p= carries it whole, with no server: a letter (r, to be read; a, an assignment), seven characters for each film (its
 // filmmaker, its number and which of the filmmaker's lands), then the title, the opening line, the question and what joins
 // the films. A shared theme travels as a theme and is said again in the language of whoever opens it.
 const joinCodes=new Map(['Shared theme','Shared themes','Language','Same filmmaker','Same affiliation','Same year'].flatMap(k=>[k,...ui[k]].map(v=>[v,{Shared:'s',Language:'l'}[k.split(' ')[0]]||{filmmaker:'m',affiliation:'a',year:'y'}[k.split(' ')[1]]])));
 function joinParts(label){
  const read=words=>{
   const out=[];
   for(const word of words.replace(/^shares (?=.)/,'Shared themes · ').split(' · ')){const code=joinCodes.get(word);if(code)out.push([code]);else if(out.length)out.at(-1).push(word);else return null}
   return out.every(p=>p.length>1&&(p[0]!=='s'||p.slice(1).every(v=>index.byTheme.has(v))))?out:null;
  };
  const at=label.indexOf(' — '),whole=read(label),start=!whole&&at>0&&read(label.slice(0,at));
  return (whole||(start?[...start,['w',label.slice(at+3)]]:[['w',label]])).map(p=>p[0]+p.slice(1).join('|'));
 }
 function joinWords(parts){
  const own=parts.filter(p=>p[0]==='w').map(p=>p.slice(1)),said=parts.filter(p=>p[0]!=='w').map(p=>{
   const v=p.slice(1).split('|').map(x=>p[0]==='s'&&window.atlasThemeNow?atlasThemeNow(x):x);
   return t({s:v.length>1?'Shared themes':'Shared theme',l:'Language',m:'Same filmmaker',a:'Same affiliation',y:'Same year'}[p[0]]||'Connection')+' · '+v.join(' · ');
  }).join(' · ');
  return [said,...own].filter(Boolean).join(' — ').slice(0,180);
 }
 function pack(kind,items,c,ask){
  const digits=(n,w)=>Number(n).toString(36).padStart(w,'0'),at=new Map(items.map((f,i)=>[f.id,i]));
  const films=items.map(f=>digits(f.record.slice(4),3)+digits(f.film.slice(5),3)+digits(Math.min(35,Math.max(0,refs(f).findIndex(a=>a.id===c.pins[f.id]))),1)).join('');
  if(!/^[0-9a-z]+$/.test(films)||films.length!==items.length*7)return '';
  const ties=c.links.filter(l=>at.has(l.source)&&at.has(l.target)).map(l=>[at.get(l.source),at.get(l.target),...joinParts(l.label)]);
  const words=[store.title(c),c.note.trim(),ask||'',ties];while(words.length&&!words.at(-1).length)words.pop();
  const text=words.length?'.'+btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(words)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''):'';
  const link=new URL(base.href);link.search='?menu=collection&p='+kind+films+text;
  // Longer than this, some servers and mail programs cut an address.
  return link.href.length>7500?'':link.href;
 }
 const nothing=broken=>({broken,title:'',note:'',question:'',items:[],links:[],pins:{},thread:{items:[]},skipped:0});
 function unpack(sent){
  try{
   const [,kind,films,text='']=sent.match(/^([ra])((?:[0-9a-z]{7})+)(?:\.([\w-]*))?$/);
   const words=text?JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(text.replace(/-/g,'+').replace(/_/g,'/')),x=>x.charCodeAt(0)))):[];
   if(!Array.isArray(words))return null;
   const now=id=>window.AtlasIds?.resolve?.(id)||id,number=v=>String(parseInt(v,36)).padStart(4,'0'),say=(v,n)=>typeof v==='string'?v.slice(0,n):'';
   const list=films.match(/.{7}/g).slice(0,200).map(v=>{
    const record=now('DIR-'+number(v.slice(0,3))),film=now('FILM-'+number(v.slice(3,6))),f=byID.get('film:'+record+':'+film)||index.films.find(x=>x.film===film);
    return f&&{f,land:(refs(f)[parseInt(v[6],36)]||refs(f)[0])?.id};
   }),kept=[...new Map(list.filter(Boolean).map(x=>[x.f.id,x])).values()];
   const links=(Array.isArray(words[3])?words[3]:[]).slice(0,400).flatMap(([a,b,...parts],i)=>{
    const from=list[a]?.f,to=list[b]?.f,label=joinWords(parts.filter(p=>typeof p==='string'&&p.length>1));
    return from&&to&&from!==to&&label?[{id:'sent-'+i,source:from.id,target:to.id,label,kind:'interpretation'}]:[];
   });
   const ids=kept.map(x=>x.f.id);
   return {...nothing(false),kind,title:say(words[0],120),note:say(words[1],240),question:say(words[2],300),items:kept.map(x=>x.f),links,
    pins:Object.fromEntries(kept.filter(x=>x.land).map(x=>[x.f.id,x.land])),thread:{items:ids},skipped:list.filter(x=>!x).length};
  }catch{return null}
 }
 const taken=(kind,sent)=>kind+':'+toss(sent).toString(36)+'-'+sent.length;
 const asDraft=s=>({name:s.title,note:s.note,question:s.question,items:s.items,links:s.links,pins:s.pins,threads:[{id:'thread-first',name:'First thread',items:s.thread.items}]});
 // What the address holds: a programme to read, or an assignment, which opens as the student's own beside anything they had.
 function receive(share,sent){
  shown=null;asking=null;
  if(share){
   if(!arrivedWith){shown=nothing(true);return}
   const c=arrivedWith,thread=c.threads.find(x=>x.id===c.activeThread)||c.threads[0];
   shown={...c,broken:false,title:store.title(c),thread,skipped:c.items.filter(x=>x.type==='film'&&!byID.has(x.id)).length,sent:share,raw:c};return;
  }
  if(!sent)return;
  const got=unpack(sent);
  if(!got){shown=nothing(true);return}
  if(got.kind==='r'||!got.items.length){shown={...got,sent};return}
  const others=store.programmes().length,done=store.adopt(asDraft(got),taken('task',sent),true);
  if(!done){shown={...got,sent};return}
  note=[got.skipped&&say('skipped',got.skipped),done.made&&others&&t('Your earlier programme is kept, at the foot of this panel.')].filter(Boolean).join(' ');
 }
 function takeShown(){
  const others=store.programmes().length,done=store.adopt(shown.raw||asDraft(shown),taken('own',shown.sent));
  if(!done){announce(t('Could not save'));return}
  navigate('?menu=collection',true);
  if(done.made&&others){note=t('Your earlier programme is kept, at the foot of this panel.');connections()}
 }
 // The programme as something to read: no tools, only the way to keep it and the way out.
 function readShown(){
  const c=shown,items=programItems(c,c.thread),part=(tag,words,cls)=>{const el=make(tag,words);if(cls)el.className=cls;drawer.append(el);return el};
  drawer.replaceChildren();drawer.dataset.task='read';
  part('p',t('Programme'),'label');part('h2',c.broken?t('This link could not be read.'):c.title||t('Programme'),'sent-title');
  if(c.note.trim())part('p',c.note.trim(),'lede');
  if(c.question)part('p',c.question,'asked').prepend(make('small',t('Question')));
  if(c.skipped)part('p',say('skipped',c.skipped),'note');
  if(items.length)part('p',totals(items),'note totals');
  const ways=row();ways.classList.add('sent-ways');
  if(items.length)ways.append(button(t('Make it yours'),takeShown,'filled'));
  ways.append(link(t('Back to the Atlas'),'./'));
  const list=make('ol');list.className='sent';drawer.append(list);
  items.forEach((f,i)=>{
   const {description,watch}=data(f),id=c.pins[f.id]||refs(f)[0]?.id,li=make('li'),art=link('',filmURL(f,id)),title=make('h3'),by=make('p'),facts=make('p',description);
   li.dataset.film=f.id;art.className='sent-still';art.setAttribute('aria-label',f.title);thumbnail(art,f);
   title.append(make('small',String(i+1)),' ',link(f.title,filmURL(f,id)));
   const team=[...new Map(index.films.filter(g=>workOf(g)===workOf(f)&&(g===f||!outside.has(g.record))).map(g=>[g.record,g])).values()];
   team.forEach((g,n)=>by.append(n?', ':'',link(g.maker,url('maker',g.record))));
   if(id){const land=link('',url('land',id));name(land,landName(id));by.append(' · ',land)}
   facts.className='note';li.append(art,title,by,facts);
   if(watch&&safe(watch.url))li.append(Object.assign(external(watchLabel(watch)+' ↗',watch.url),{className:'sent-watch'}));
   const next=items[i+1];
   if(next)for(const edge of c.links)if((edge.source===f.id&&edge.target===next.id)||(edge.source===next.id&&edge.target===f.id))li.append(Object.assign(make('p',edge.label),{className:'sent-join'}));
   list.append(li);
  });
  for(const edge of c.links){
   const a=items.findIndex(f=>f.id===edge.source),b=items.findIndex(f=>f.id===edge.target);
   if(a>=0&&b>=0&&Math.abs(a-b)>1)part('p',(Math.min(a,b)+1)+' + '+(Math.max(a,b)+1)+' · '+edge.label,'sent-join apart');
  }
  if(items.length)part('p',t('Made by a reader. The words are theirs, not the Atlas’s.'),'note');
 }
 const grow=el=>{el.style.height='auto';el.style.height=el.scrollHeight+'px'};
 // The question of an assignment, then the programme's title and opening line, kept as they are typed.
 function programmeHead(items,c){
  if(c.question){const p=make('p',c.question);p.className='asked';p.prepend(make('small',t('Question')));drawer.append(p)}
  if(!items.length)return;
  const box=make('div'),title=make('input'),line=make('textarea');box.className='prog-head';
  title.type='text';title.maxLength=120;title.value=store.title(c);line.maxLength=240;line.rows=1;line.value=c.note;
  for(const [el,words] of [[title,'Title'],[line,'Opening line']]){el.placeholder=t(words);el.setAttribute('aria-label',t(words));el.autocomplete='off'}
  title.oninput=()=>store.rename(title.value);line.oninput=()=>{store.note(line.value.replace(/\s*\n\s*/g,' '));grow(line)};
  title.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();line.focus()}};line.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();line.blur()}};
  box.append(title,line);drawer.append(box);grow(line);
 }
 async function give(link,b,after){
  if(!link){b.textContent=t('Could not create link');return}
  try{await navigator.clipboard.writeText(link);b.textContent='✓ '+t('Link copied')}
  catch{
   const box=drawer.querySelector('input[readonly]')||make('input');
   box.readOnly=true;box.value=link;box.setAttribute('aria-label',t('Share'));after.after(box);box.select();
  }
 }
 function assignment(items,c){
  const box=make('div'),label=make('label',t('Question for the class')),field=make('textarea'),bar=make('div'),said=make('small');
  box.className='ask';bar.className='ways';said.setAttribute('role','status');
  field.rows=2;field.maxLength=300;field.value=asking;field.oninput=()=>{asking=field.value;said.textContent='';grow(field)};
  const copy=button(t('Copy link'),()=>{
   const words=field.value.replace(/\s+/g,' ').trim();if(!words){said.textContent=t('Write the question first.');field.focus();return}
   give(pack('a',items,c,words),copy,box);
  },'filled');
  field.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();copy.click()}};
  label.append(field);bar.append(copy,said);box.append(label,bar);return box;
 }
 // Every programme kept in this browser can be opened again. An untitled one is known by its films.
 function otherProgrammes(){
  const here=store.current().id,rows=store.programmes().filter(c=>c.id!==here).reverse();if(!rows.length)return;
  const list=make('div');list.className='others';drawer.append(Object.assign(make('h3',t('Your other programmes')),{className:'meet-title'}),list);
  for(const c of rows){
   const films=programItems(c,c.threads.find(x=>x.id===c.activeThread)||c.threads[0]),names=films.map(f=>f.title).join(', ');if(!films.length)continue;
   const line=make('div'),open=button('',()=>switchTo(()=>store.activate(c.id))),x=button('×',()=>askClear(c),'remove'),title=store.title(c)||names;
   open.append(make('strong',title),make('small',plural(films.length,'film')+(c.question?' · '+c.question:store.title(c)?' · '+names:'')));
   x.title=t('Remove');x.setAttribute('aria-label',t('Remove')+' · '+title);line.append(open,x);list.append(line);
  }
 }
 function switchTo(change){
  if(change()===false){announce(t('Could not save'));return}
  const state={...history.state};delete state.savedProgram;history.replaceState({...state,camera:camera()},'','?menu=collection');route();
 }
 // A press redraws the panel: the keyboard and the screen reader stay on the same control, or go to the panel's heading.
 function connections(selectedPair){
  const on=root.activeElement,box=on&&[drawer,pageBody,strip].find(el=>el.contains(on)),key=el=>el.tagName+'|'+(el.dataset.key||(el.getAttribute('aria-label')||el.textContent)),was=box&&key(on);
  drawConnections(selectedPair);
  if(!box||on.isConnected||root.activeElement&&root.activeElement!==on)return;
  const same=[...box.querySelectorAll('button,a,select')].find(el=>key(el)===was&&!el.disabled&&!el.hidden);
  const to=same||(box===strip&&!undoButton.hidden?undoButton:box===pageBody&&!composer.hidden?panelName:null);
  if(to)to.focus({preventScroll:true});else toHeading();
 }
 function drawConnections(selectedPair){
  if(shown){readShown();return}
  const c=store.current(),thread=store.activeThread(),items=programItems(c,thread);
  pageBody.querySelector('form,.triptych')?.remove();
  renderStrip(items,thread);
  if(editing&&(editing.id!==c.id||!editing.pair.every(id=>items.some(f=>f.id===id))))editing=null;
  if(editing)together=false;
  if(items.length===3&&together){
   const joined=[0,1].every(i=>pairLinks(items[i].id,items[i+1].id).length),shared=reason3(items);paintTabs(items);
   pageBody.append(triptych(items));paintSummary(make('span',t('Three films together')),make('strong',shared.length?shared.map(r=>r.name).join(' · '):say('noShare',3)),joined,items.map(f=>f.title).join(' + '));
  }else if(items.length>1)pageBody.append(connectionForm(items,selectedPair));else exitEditor();
  const keep=drawer.dataset.task===task?drawer.scrollTop:0;
  drawer.replaceChildren();drawer.dataset.task=task;
  frame.classList.toggle('drawing',task==='draw'&&!roam);
  if(task==='theme'){themeRows();drawer.scrollTop=keep;return}
  if(task==='draw'||task==='result'){lineTask();drawer.scrollTop=keep;return}
  if(task==='play'){program();return}
  head(t('Connect'),'×',leaveConnect);
  programmeHead(items,c);
  if(!items.length)drawer.append(Object.assign(make('p',t('Choose a name on the globe to add films.')),{className:'land-hint phone-hint'}));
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
     else if(undoable(t('Added')+' · '+f.title,()=>editor.globeCollect(f,refs(f)[0].id))){seek='';note='';refresh();announce(t('Added')+' · '+f.title,true)}
     else{announce(t('Could not add'));return}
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
  row(choose,button(t('Draw a line'),()=>{task='draw';trail=null;crossed=[];roam=false;connections();layout()}));
  if(note)drawer.append(Object.assign(make('p',note),{className:'note said'}));
  if(items.length===1)partnerList(items[0]);
  if(items.length>1)meetings(items,c);
  if(items.length){
   const {ids,of}=playable(items);
   if(ids.length){
    const go=link(t('Play the films')+' →','watch.html?list='+ids.join(','));go.className='filled';
    row(go,make('span',say('here',ids.length,of))).classList.add('play-films');
   }
   drawer.append(Object.assign(make('p',totals(items)),{className:'note totals'}));
   const tools=row();
   if(items.length>1)tools.append(button(t('See them one by one'),()=>{task='play';playAt=0;connections();layout()}));
   tools.append(button(t('Save'),e=>{
    if(!store.persist()){e.currentTarget.textContent=t('Could not save');return}
    history.replaceState({...history.state,savedProgram:store.current().id},'',location.href);
    e.currentTarget.textContent='✓ '+t('Saved in this browser');
   }));
   if(items.length>1)tools.append(button(t('Share'),async e=>{
    const b=e.target;let link=pack('r',items,c,c.question);
    // Too long for a short address: the older form carries it after the #, where no server reads it.
    if(!link){try{link=await editor.shareURLAsync('globe')}catch{}if(link&&new URL(link).hash.length>100007)link=''}
    give(link,b,tools);
   }));
   if(items.length>1){const ask=button(t('Assignment link'),()=>{asking=asking===null?c.question||'':null;connections();drawer.querySelector('.ask textarea')?.focus()});ask.setAttribute('aria-pressed',String(asking!==null));tools.append(ask)}
   const sheet=button(t('Print'),()=>printProgram(items,c));sheet.title=t('Print the programme');tools.append(sheet);
   const mla=button(t('Copy as an MLA filmography'),async()=>{
    const left=await copyFilmography(items,c);drawer.querySelector('.mla-text')?.remove();
    if(!left){mla.textContent='✓ '+t('Filmography copied');return}
    // Where the browser refuses the clipboard, the list is shown, chosen and ready to copy by hand.
    const box=make('textarea',left);box.className='mla-text';box.readOnly=true;box.rows=6;box.setAttribute('aria-label',t('Copy as an MLA filmography'));tools.after(box);box.select();
   });
   tools.append(mla,button(t('New programme'),()=>switchTo(store.fresh)));
   if(items.length>1&&asking!==null){const box=assignment(items,c);tools.after(box);grow(box.querySelector('textarea'))}
   const lesson=row(Object.assign(make('span',t('Make a class')),{className:'what'}),...[50,75].map(n=>button(n+' min',()=>fillClass(items,n))));lesson.classList.add('lesson');
  }
  otherProgrammes();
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
  form.onsubmit=e=>{e.preventDefault();const q=new URLSearchParams();for(const [key,val] of new FormData(form))if(val)q.set(key,val);if(q.size)navigate(q);else location.assign('indexes.html#films')};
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
  const other=v=>{const q=new URLSearchParams();if(v.themes)q.set('themes',JSON.stringify(v.themes));if(v.form)q.set('form',v.form);return q.size?'?'+q:'./'};
  if(term||genre)families.append(link(t(term?'All themes':'All genres')+' ×','./'));
  for(const [group,themes] of Object.entries(ATLAS_THEMES_1103.families)){
   const d=make('details');d.name='family';d.append(make('summary',t(AtlasI18n.family(group))),...themes.map(v=>{
    // The theme in force is marked, and pressing it takes it off; another keeps the genre already chosen.
    const on=filter.includes(v),a=link(on?v+' ×':v,other({themes:on?null:[v],form:genre}));if(on){a.setAttribute('aria-current','true');a.setAttribute('aria-label',t('Remove')+' · '+v)}return a;
   }));families.append(d);
  }
  // Genre (John, 19 Dec 2026): the forms films are filed under, as one more group under the themes. A genre keeps the theme
  // already chosen, so "Land · Documentary" is two presses; films with no form recorded are in no genre.
  {const forms=[...new Set(index.films.map(f=>editor.globeMetadata(f)?.f).filter(Boolean))].sort();   // the form alone: a film's whole record is read when it is opened (27 Dec 2026)
   if(forms.length){
    const d=make('details');d.name='family';d.className='genre';d.append(make('summary',t('Genre')));
    for(const v of forms){
     const on=v===genre,a=link(on?v+' ×':v,other({themes:term?filter:null,form:on?'':v}));if(on){a.setAttribute('aria-current','true');a.setAttribute('aria-label',t('Remove')+' · '+v)}d.append(a);
    }
    families.append(d);
   }}
  if(mode==='collection'&&!shown)for(const a of families.querySelectorAll('a')){
   const dest=new URL(a.href);dest.searchParams.set('menu','collection');a.href=dest.href;
  }
  // The globe's other filters (period, language, form, length), one press from the themes list since they left the menu (19 Dec 2026).
  else{const q=new URLSearchParams({menu:'more'});if(filter.length===1)q.set('theme',filter[0]);for(const k of ['language','form','period','length'])if(params.has(k))q.set(k,params.get(k));
   const more=link(t('More filters')+' →','?'+q);more.className='more-filters';families.append(more)}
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
 function navigate(dest,preserve=false,credit=null){
  const q=new URLSearchParams(dest);remember();
  if(q.get('menu')==='collection'&&mode!=='collection')entrance=mode?'':location.search;
  history.pushState({atlasStep:true,camera:preserve?camera():null,credit:credit||(preserve&&!q.has('film')?current()?.f.id:null)},'',q.size?'?'+q:base.href);
  route();
 }
 function back(){if(history.state?.atlasStep)history.back();else navigate('')}
 // Leaving Connect goes to the view it was opened from, however many steps were taken inside it, and never to Connect again.
 let entrance='';
 function leaveConnect(){navigate(entrance,true)}
 function route(){
  if(confirmClear.open)confirmClear.close();
  galleryLand='';markCards=null;gallery.remove();gallery.replaceChildren();hideEditor();originPage='';stepAt='';
  dock.hidden=true;host.removeAttribute('program');feedback.textContent='';onward=false;together=true;
  cancelZoom();clearTimeout(photoTimer);
  clearTimeout(timer);clearTimeout(debounce);clearTimeout(moveTimer);cancelAnimationFrame(raf);serial++;
  params=new URLSearchParams(location.search);
  for(const [key,val] of new URLSearchParams(location.hash.slice(1)))if(['maker','film','land'].includes(key)&&!params.has(key))params.set(key,val);
  const adding=(params.get('add')||'').split(',').filter(Boolean).slice(0,200);   // films sent from the Index (27 Dec 2026)
  // ?view= is read once, then leaves the address: the view belongs to the reader from then on (27 Dec 2026).
  const sent=readView(params.get('view'));
  if(!/^\d{4}$/.test(params.get('year')||''))params.delete('year');
  for(const key of [...params.keys()])if(!['year','wall','menu','film','land','maker','theme','themes','q','by','map','open','language','period','form','length','p'].includes(key))params.delete(key);
  // Preserve the incoming snapshot for reload and copying the address.
  // Importing the snapshot does not save it to the visitor's library.
  const share=location.hash.startsWith('#weave=')?location.hash:'';
  if(share&&share!==arrived){location.reload();return}
  if((share||params.has('p'))&&!params.has('menu'))params.set('menu','collection');
  if(share||params.get('menu')!=='collection')params.delete('p');
  const address=base.href+(params.size?'?'+params:'')+share;
  if(location.href!==address)history.replaceState(history.state,'',address);
  mode=params.get('menu')||(params.has('q')?'find':'');
  narrow=host.clientWidth<=900;
  full=params.get('map')==='full'&&!mode&&!narrow;
  searchTab=['Films','Filmmakers','Lands'].includes(params.get('by'))?params.get('by'):'Films';
  if(!params.has('by')&&!params.has('q'))try{const kept=sessionStorage.getItem('atlas-search-tab');if(['Filmmakers','Lands'].includes(kept))searchTab=kept}catch{}
  searchText=params.get('q')||'';detail=params.get('open')==='film'||params.get('open')==='play';
  const fid=params.get('film'),mid=params.get('maker'),rawLand=params.get('land'),lid=AtlasCatalogue.landById(rawLand)?.id||rawLand;
  let requested=byID.get(fid)||(list=>list.find(f=>!part(f)&&!outside.has(f.record))||list[0])(fid?index.films.filter(f=>f.film===fid&&(!mid||mid===f.record)):[]);
  try{filter=JSON.parse(params.get('themes')||'[]')}catch{filter=[params.get('themes')]}
  if(!Array.isArray(filter))filter=[];
  if(params.has('theme'))filter=[params.get('theme')];
  if(window.atlasThemeNow)filter=filter.map(atlasThemeNow); // a theme's earlier name (assets/theme-names.js)
  term=filter.join(' · ');scope='';groups=allGroups;playing=false;
  let pool=index.films;
  if(term)pool=pool.filter(f=>filter.every(t=>data(f).meta.t.includes(t)));
  for(const [key,field] of [['language','l'],['form','f'],['length','n']]){
   const val=params.get(key);if(!val)continue;
   pool=pool.filter(f=>[data(f).meta[field]].flat().includes(val));scope=val;
  }
  if(params.has('period')){const y=Number(params.get('period'));pool=pool.filter(f=>+f.year>=y&&+f.year<y+20);scope=String(y)}
  pool=takeYear(pool);
  if(pool!==index.films)groups=groupByLand(pool);
  // Connect keeps every name on the globe. Only cited films carry a still.
  seek='';task='';picked=[];trail=null;crossed=[];roam=false;inking=null;playFilm=null;note='';webKey=null;
  receive(mode==='collection'?share:'',params.get('p'));
  if(adding.length)addSent(adding);
  gatherCited();
  frame.classList.toggle('connect',mode==='collection');if(paintLand){paintLand.look.shade=.55;paintLand.look.sea=mode==='collection'?0:1}
  initial=!term&&!scope&&!lid&&!mid&&!fid;stopGlide();reading=room=false;trip=[];
  if(!initial||mode||full||detail||narrow)cinema=false;
  if(initial)films=credits=featured;
  else{
   if(lid){pool=groups.get(lid)||[];scope=landName(lid)}
   if(mid){pool=pool.filter(f=>f.record===mid);scope=pool[0]?.maker||scope}
   if(!lid&&!mid&&fid&&!term&&!scope)pool=requested?[requested]:[];
   if(requested&&!byID.has(fid))requested=pool.find(f=>f===requested)||pool.find(f=>f.film===fid);
   if(fid&&(!requested||!pool.includes(requested)))pool=[];
   scope=scope||term||t('Films');
   const ordered=pool.map(f=>entry(f,lid));
   credits=ordered.sort((a,b)=>mid?byYear(a.f,b.f):Number(!!imageFor(b.f))-Number(!!imageFor(a.f)));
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
  view=initial?null:viewNow();
  const active=requested||byID.get(history.state?.credit);
  selected=Math.max(0,films.findIndex(i=>i.f===active));primary=current()?.land||'';
  if(!active&&!initial&&!reading&&films.length){const preferred=best(films.map(i=>i.f));selected=films.findIndex(i=>i.f===preferred);primary=current().land}
  if(mode)primary='';
  playing=reading?room||!motion.matches:initial&&!motion.matches&&!mode&&!full&&!history.state?.atlasStep&&!history.state?.credit;
  $('.bar nav a[aria-current]')?.removeAttribute('aria-current');
  $(mode==='collection'?'.bar nav a[href="?menu=collection"]':'.bar nav a[href="./"]').setAttribute('aria-current','page');
  // A land reached from the page itself is turned to from where the globe stands; an address opens on its own view.
  const cam=sent||history.state?.camera,here=!cam&&!initial&&!mode&&!reading&&!year&&doc.dataset.atlasHome==='ready';
  if(!here){[lon,lat]=cam?.center||[-92,13];rad=cam?.zoom||1}
  // A programme that arrives by a link turns the globe to its own lands where the opening view would hide some of them.
  if(!cam&&mode==='collection'&&(shown||params.has('p'))){
   const lands=[...citedGroups.keys()].map(id=>points.get(id));
   if(lands.some(p=>d3.geoDistance([lon,lat],p)>1.2)){const mid=d3.geoCentroid({type:'MultiPoint',coordinates:lands});if(mid.every(Number.isFinite))[lon,lat]=[mid[0],Math.max(-55,Math.min(55,mid[1]))]}
  }
  if(typeof cam?.south==='boolean'&&cam.south!==south)turnOver(cam.south);
  if(year&&!lid&&films.length&&!films.some(i=>i.f===active)){selected=inView();primary=mode?'':current().land}
  if(reading){[lon,lat]=trip[selected];rad=1.55}
  still.remove();still.removeAttribute('src');article.hidden=!!mode||full||!films.length;drawer.hidden=!mode&&!!films.length;
  drawer.replaceChildren();drawer.onkeydown=null;drawer.scrollTop=article.scrollTop=frame.scrollTop=host.scrollTop=0;
  frame.classList.toggle('reading',reading);host.toggleAttribute('room',room);stayAwake(room);
  localize();popup();resize();draw();
  if(!mode&&current()){
   if(reading)readerStrip();
   else if(!initial&&primary&&!sent&&(!year||lid))fit(primary,!cam||!!lid&&rad<1.15,!!cam);
   paintStill(current());render();
  }else{
   $('.water').replaceChildren();
   if(mode==='find')search();
   else if(mode==='more'||mode==='theme')filters();
   else if(mode==='collection')connections();
   else if(mode==='films')filmList();
   else drawer.append(make('h2',t('No matches')),button('← Atlas',()=>navigate('')));
  }
  yearWords();showWall();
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
    // A land's name, pressed again once that land is chosen, shows its films as pictures.
    if(labels.contains(a)||!mode&&dest.searchParams.size===1&&landNow()&&dest.searchParams.get('land')===landNow()){e.preventDefault();openLand(a.dataset.land||landNow());return}
    e.preventDefault();if(detailsURL&&!mode&&a.getAttribute('href')===detailsURL){showDetails(detailsURL);return}
    navigate(dest.search,mode==='collection'&&dest.searchParams.get('menu')==='collection'||!!dest.searchParams.get('film')||dest.searchParams.has('map')||!!year&&dest.searchParams.has('year'));return;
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
   e.stopImmediatePropagation();const b=$('[aria-expanded=true]:not(.about-film)'),field=root.activeElement;
   if(mode==='collection'&&field?.type==='search'&&field.value){field.value='';field.dispatchEvent(new Event('input'));return}
   if(mode==='collection'&&field?.closest('.prog-head,.ask')){field.blur();return}
   if(!composer.hidden)exitEditor();
   else if(b){popup();b.focus()}
   else if(mode==='collection'&&full){full=false;resize();draw()}
   else if(reading)leaveReader();
   else if(cinema)setCinema(false);
   else if(params.has('wall'))closeWall();
   else if(year&&!mode&&!detail&&!full)leaveYears();
   else if(gallery.isConnected)closeGallery();
   else if(mode==='collection'&&task)leave();else if(mode==='collection')leaveConnect();else if(detail&&view&&!mode&&!full)$('.about-film').click();else if(mode||detail||full||!initial)back();return;
  }
  if(!composer.hidden||['INPUT','SELECT','TEXTAREA'].includes(root.activeElement?.tagName))return;
  if(e.key==='/'){e.preventDefault();e.stopImmediatePropagation();navigate('?menu=find');return}
  if(['+','=','-','_'].includes(e.key)){e.preventDefault();e.stopImmediatePropagation();zoom(e.key==='+'||e.key==='='?1.22:1/1.22);return}
  if(!galleryLand&&!root.activeElement?.closest('.program-dock')&&mode==='collection'&&task==='play'&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();e.stopImmediatePropagation();playAt+=e.key==='ArrowLeft'?-1:1;connections();layout();return}
  if(reading&&e.key===' '&&!root.activeElement?.closest('button,a')){e.preventDefault();$('.play').click();return}
  if(e.key.startsWith('Arrow')&&!reading&&!cinema&&map.contains(root.activeElement)&&!(mode==='collection'&&task==='play')){e.preventDefault();e.stopImmediatePropagation();stepLand(e.key.slice(5));return}
  if(!mode&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();e.stopImmediatePropagation();if(films.length>1)$(e.key==='ArrowLeft'?'.prev':'.next').click()}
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
 // The film's still is ready before the home covers the early page, so the picture does not blink as one takes the other's place.
 if(document.querySelector('#atlas-early')){
  const first=featured[0]&&imageFor(featured[0].f);
  if(first){const img=picture(first);await Promise.race([img.decode().catch(()=>{}),new Promise(ok=>setTimeout(ok,300))])}
 }
 route();doc.dataset.atlasHome='ready';host.style.visibility='visible';
 if(mode==='find'&&!narrow)drawer.querySelector('input')?.focus({preventScroll:true});else if(mode==='films')drawer.focus({preventScroll:true});
 document.fonts.ready.then(layout);
};
})();
