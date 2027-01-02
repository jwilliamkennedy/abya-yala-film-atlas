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
 'Swipe to browse. Hold and drag to reorder.':['Desliza para explorar. Mantén pulsado y arrastra para reordenar.','Deslize para explorar. Pressione e arraste para reordenar.','Balayez pour parcourir. Maintenez, puis glissez pour changer l’ordre.'],
 'Drag to reorder':['Arrastra para reordenar','Arraste para reordenar','Glisser pour changer l’ordre'],
 Program:['Programa','Programa','Programme'],Globe:['Globo','Globo','Globe'],
 'Choose a name on the globe to add films.':['Elige un nombre en el globo para añadir películas.','Escolha um nome no globo para adicionar filmes.','Choisissez un nom sur le globe pour ajouter des films.'],
 'Could not create link':['No se pudo crear el enlace','Não foi possível criar o link','Impossible de créer le lien'],
 Genre:['Género','Gênero','Genre'],'Clear filters':['Quitar filtros','Limpar filtros','Effacer les filtres'],
 Asia:['Asia','Ásia','Asie'],Africa:['África','África','Afrique'],Australia:['Australia','Austrália','Australie'],Europe:['Europa','Europa','Europe'],
 'Under construction':['En construcción','Em construção','En construction'],
 Filters:['Filtros','Filtros','Filtres'],Form:['Forma','Forma','Forme'],Length:['Duración','Duração','Durée'],
 Films:['Películas','Filmes','Films'],Filmmakers:['Cineastas','Cineastas','Cinéastes'],Lands:['Tierras','Terras','Terres'],
 Close:['Cerrar','Fechar','Fermer'],Back:['Volver','Voltar','Retour'],More:['Más','Mais','Plus'],Save:['Guardar','Salvar','Enregistrer'],
 'No matches':['Sin resultados','Sem resultados','Aucun résultat'],'Film details':['Detalles','Detalhes','Détails'],
 Resources:['Recursos','Recursos','Ressources'],'Data Ethics':['Ética de datos','Ética de dados','Éthique des données'],
 'Cited films':['Películas citadas','Filmes citados','Films cités'],'Connection':['Conexión','Conexão','Lien'],
 'No still available':['Sin imagen','Sem imagem','Aucune image disponible'],
 'No mapped affiliation':['Sin afiliación cartografiada','Sem afiliação mapeada','Aucune affiliation cartographiée'],
 Programme:['Programa','Programa','Programme'],'South at the top':['El sur arriba','O sul em cima','Le sud en haut'],'North at the top':['El norte arriba','O norte em cima','Le nord en haut'],
 'How the map works':['Cómo funciona el mapa','Como funciona o mapa','Comment fonctionne la carte'],'Enlarge the film':['Ampliar la película','Ampliar o filme','Agrandir le film'],
 'Drag to turn the globe. Scroll or pinch to zoom.':['Arrastra para girar el globo. Desplaza o pellizca para acercar.','Arraste para girar o globo. Role ou pince para aproximar.','Glissez pour faire tourner le globe. Faites défiler ou pincez pour zoomer.'],
 'Press a name for that land’s films. Press a still to play its film.':['Pulsa un nombre para ver las películas de esa tierra. Pulsa una imagen para ver su película.','Toque num nome para ver os filmes dessa terra. Toque numa imagem para ver o filme.','Choisissez un nom pour voir les films de cette terre. Choisissez une image pour voir son film.'],
 'The arrows turn the globe south-up.':['Las flechas ponen el sur arriba.','As setas põem o sul em cima.','Les flèches placent le sud en haut.'],
 'The corners open the full map.':['Las esquinas abren el mapa completo.','Os cantos abrem o mapa completo.','Les quatre coins ouvrent la carte complète.'],
 'Switch to the night theme':['Cambiar al tema nocturno','Mudar para o tema noturno','Passer au thème de nuit'],'Switch to the day theme':['Cambiar al tema diurno','Mudar para o tema diurno','Passer au thème de jour'],
 'More filters':['Más filtros','Mais filtros','Plus de filtres'],
 'Full map':['Mapa completo','Mapa completo','Carte complète'],
 Watch:['Ver','Assistir','Regarder'],Connect:['Conectar','Conectar','Connecter'],Playlist:['Playlist','Playlist','Liste de lecture'],About:['Acerca de','Sobre','À propos'],
 Menu:['Menú','Menu','Menu'],'Interface language':['Idioma de la interfaz','Idioma da interface','Langue de l’interface'],'Zoom in':['Acercar','Aproximar','Zoom avant'],'Zoom out':['Alejar','Afastar','Zoom arrière'],
 Search:['Buscar','Buscar','Rechercher'],Languages:['Lenguas','Línguas','Langues'],Themes:['Temas','Temas','Thèmes'],Topics:['Temas','Temas','Thèmes'],
 Timeline:['Cronología','Linha do tempo','Chronologie'],Saved:['Guardados','Salvos','Enregistrés'],
 'Suggest a correction':['Sugerir una corrección','Sugerir correção','Suggérer une correction'],
 'View index':['Ver índice','Ver índice','Voir l’index'],
 'Map sources':['Fuentes del mapa','Fontes do mapa','Sources de la carte'],Reset:['Restablecer','Redefinir','Réinitialiser'],
 'Topics and Genres':['Temas y géneros','Temas e gêneros','Thèmes et genres'],Source:['Fuente','Fonte','Source'],
 Years:['Años','Anos','Années'],'All films':['Todas las películas','Todos os filmes','Tous les films'],
 'Undated films are left out.':['No se incluyen las películas sin fecha.','Os filmes sem data ficam de fora.','Les films sans date ne sont pas inclus.'],
 'Previous year':['Año anterior','Ano anterior','Année précédente'],'Next year':['Año siguiente','Ano seguinte','Année suivante'],
 'No films':['Ninguna película','Nenhum filme','Aucun film'],
 'Copy a link to this view':['Copiar un enlace a esta vista','Copiar um link para esta vista','Copier un lien vers cette vue'],
 'The arrow keys go from land to land once the globe is chosen with Tab.':['Las teclas de flecha van de tierra en tierra cuando el globo se elige con Tab.','As teclas de seta vão de terra em terra quando o globo é escolhido com Tab.','Une fois le globe choisi avec la touche Tab, les flèches du clavier mènent d’une terre à l’autre.'],
 'In Playlist, a line joins two films, in color if they share a topic.':['En Playlist, una línea une dos películas, en color si comparten un tema.','Na Playlist, uma linha une dois filmes, colorida se têm um tema em comum.','Dans la liste de lecture, une ligne relie deux films, en couleur s’ils ont un thème en commun.'],
 'Mapped place':['Lugar en el mapa','Local no mapa','Lieu sur la carte'],
 'Filmmaker affiliation':['Afiliación del cineasta','Afiliação do cineasta','Affiliation du ou de la cinéaste'],
 'Collaborator (Non-Indigenous)':['Colaborador (no indígena)','Colaborador (não indígena)','Collaboration (non autochtone)'],'works with':['trabaja con','trabalha com','avec'],
 'Also credited':['También en los créditos','Também nos créditos','Également au générique'],
 'Filmmaker’s page':['Página de cineasta','Página de cineasta','Page du ou de la cinéaste'],'Topic page':['Página del tema','Página do tema','Page du thème'],
 'Film page':['Página de la película','Página do filme','Page du film'],'Hide details':['Ocultar detalles','Ocultar detalhes','Masquer les détails'],
 Producer:['producción','produção','production'],'Executive producer':['producción ejecutiva','produção executiva','production exécutive'],Writer:['guion','roteiro','scénario'],
 Cinematography:['fotografía','fotografia','image'],Camera:['cámara','câmera','caméra'],Editor:['montaje','montagem','montage'],Story:['argumento','argumento','histoire'],
 'Assistant director':['asistencia de dirección','assistência de direção','assistance à la réalisation'],Artist:['artista','artista','artiste'],
 Director:['Dirección','Direção','Réalisation'],'Co-director':['Codirección','Codireção','Coréalisation'],'Collective direction':['Dirección colectiva','Direção coletiva','Réalisation collective'],
 'Director and writer':['Dirección y guion','Direção e roteiro','Réalisation et scénario'],'Director and producer':['Dirección y producción','Direção e produção','Réalisation et production'],
 'Director, writer and producer':['Dirección, guion y producción','Direção, roteiro e produção','Réalisation, scénario et production'],
 'Segment director':['Dirección de un segmento','Direção de um segmento','Réalisation d’un segment'],'Other role':['Otra función','Outra função','Autre rôle'],Crew:['Equipo','Equipe','Équipe'],
 'All years':['Todos los años','Todos os anos','Toutes les années'],'All languages':['Todas las lenguas','Todas as línguas','Toutes les langues'],'All genres':['Todos los géneros','Todos os gêneros','Tous les genres'],'All lengths':['Todas las duraciones','Todas as durações','Toutes les durées'],'All topics':['Todos los temas','Todos os temas','Tous les thèmes'],Topic:['Tema','Tema','Thème'],
 'Add to Playlist':['Añadir a Playlist','Adicionar à Playlist','Ajouter à la liste de lecture'],'In Playlist':['En Playlist','Na Playlist','Dans la liste de lecture'],Playing:['En curso','Em exibição','Lecture'],
 Paused:['En pausa','Em pausa','En pause'],of:['de','de','sur'],Land:['Tierra','Terra','Terre'],Filmmaker:['Cineasta','Cineasta','Cinéaste'],
 Sovereignty:['Soberanía','Soberania','Souveraineté'],Knowledge:['Saberes','Saberes','Savoirs'],
 Relationality:['Relacionalidad','Relacionalidade','Relationnalité'],Expressiveness:['Expresividad','Expressividade','Expressivité'],'Land and Environment':['Tierra','Terra','Territoire'],
 'How can films encounter each other?':['¿Cómo pueden encontrarse las películas?','Como os filmes podem se encontrar?','Comment les films peuvent-ils se rencontrer\u202f?'],
 'Add a film':['Añadir una película','Adicionar um filme','Ajouter un film'],
 'Add a second film.':['Añade una segunda película.','Adicione um segundo filme.','Ajoutez un second film.'],
 'Choose by topic':['Elegir por tema','Escolher por tema','Choisir par thème'],Draw:['Trazar','Traçar','Tracer'],
 Play:['Reproducir','Reproduzir','Lire'],Clear:['Borrar','Limpar','Effacer'],Done:['Listo','Pronto','Terminé'],
 Cancel:['Cancelar','Cancelar','Annuler'],End:['Terminar','Encerrar','Terminer'],No:['No','Não','Non'],
 'Yes, clear':['Sí, borrar','Sim, limpar','Oui, effacer'],
 'Clear every film and connection?':['¿Borrar todas las películas y conexiones?','Limpar todos os filmes e conexões?','Effacer tous les films et tous les liens\u202f?'],
 'Press a film to choose it.':['Pulsa una película para elegirla.','Toque em um filme para escolhê-lo.','Appuyez sur un film pour le choisir.'],
 'Draw across the globe.':['Traza una línea sobre el globo.','Trace uma linha sobre o globo.','Tracez une ligne sur le globe.'],
 'Move the globe':['Mover el globo','Mover o globo','Déplacer le globe'],
 'Draw again':['Trazar de nuevo','Traçar de novo','Tracer de nouveau'],
 'Your line crossed no films.':['Tu línea no cruzó ninguna película.','Sua linha não cruzou nenhum filme.','Votre ligne n’a croisé aucun film.'],
 'Shared themes':['Temas en común','Temas em comum','Thèmes communs'],
 'Your connection':['Tu conexión','Sua conexão','Votre lien'],
 'No shared themes listed.':['No hay temas en común registrados.','Não há temas em comum registrados.','Aucun thème commun indiqué.'],
 'Choose a theme or describe the connection.':['Elige un tema o describe la conexión.','Escolha um tema ou descreva a conexão.','Choisissez un thème ou décrivez le lien.'],
 'Shorten the connection to 180 characters.':['Reduce la conexión a 180 caracteres.','Reduza a conexão a 180 caracteres.','Réduisez le lien à 180 caractères.'],
 'Could not add connection.':['No se pudo añadir la conexión.','Não foi possível adicionar a conexão.','Impossible d’ajouter le lien.'],
 'Say how they meet':['Di cómo se encuentran','Diga como se encontram','Dites comment ils se rencontrent'],
 'Add and connect in this order':['Añadir y conectar en este orden','Adicionar e conectar nesta ordem','Ajouter et relier dans cet ordre'],
 'Choose two different films.':['Elige dos películas distintas.','Escolha dois filmes diferentes.','Choisissez deux films différents.'],
 'Say how they meet.':['Di cómo se encuentran.','Diga como se encontram.','Dites comment ils se rencontrent.'],
 Remove:['Quitar','Remover','Retirer'],'Move up':['Subir','Subir','Monter'],Share:['Compartir','Compartilhar','Partager'],'Link copied':['Enlace copiado','Link copiado','Lien copié'],Pause:['Pausar','Pausar','Mettre en pause'],'Could not cite':['No se pudo citar','Não foi possível citar','Impossible de citer'],'Could not save':['No se pudo guardar','Não foi possível salvar','Impossible d’enregistrer'],Credit:['Crédito','Crédito','Générique'],Image:['Imagen','Imagem','Image'],'Previous film':['Película anterior','Filme anterior','Film précédent'],'Next film':['Película siguiente','Próximo filme','Film suivant'],
 'Play this topic':['Reproducir este tema','Reproduzir este tema','Faire défiler ce thème'],
 'One still from each land, in silence.':['Una imagen de cada tierra, en silencio.','Uma imagem de cada terra, em silêncio.','Une image de chaque terre, en silence.'],
 'A third film can join them.':['Una tercera película puede unirlas.','Um terceiro filme pode uni-los.','Un troisième film peut les relier.'],
 'Type a title or a filmmaker':['Escribe un título o un cineasta','Digite um título ou um cineasta','Titre ou cinéaste'],
 'Show in a room':['Mostrar en una sala','Mostrar em uma sala','Projeter en salle'],
 'Full screen and silent. One topic follows another until you end it.':['Pantalla completa y sin sonido. Un tema sigue a otro hasta que lo termines.','Tela cheia e sem som. Um tema segue o outro até você encerrar.','En plein écran, sans son. Les thèmes se succèdent jusqu’à ce que vous y mettiez fin.'],
 'How they meet':['Cómo se encuentran','Como se encontram','Comment ils se rencontrent'],
 'Press what joins them.':['Pulsa lo que las une.','Toque no que os une.','Choisissez ce qui les relie.'],
 'Compare the two':['Comparar las dos','Comparar os dois','Comparer les deux'],
 'Find a film between them':['Buscar una película entre las dos','Encontrar um filme entre os dois','Trouver un film entre les deux'],
 'They share no topic, language, year or affiliation.':['No comparten tema, lengua, año ni afiliación.','Não compartilham tema, língua, ano nem afiliação.','Ils n’ont en commun ni thème, ni langue, ni année, ni affiliation.'],
 'Shared theme':['Tema en común','Tema em comum','Thème commun'],
 'Same affiliation':['La misma afiliación','A mesma afiliação','Même affiliation'],
 'Same filmmaker':['La misma dirección','A mesma direção','Même cinéaste'],
 Connected:['Conectadas','Conectados','Reliés'],
 'Saved in this browser':['Guardado en este navegador','Salvo neste navegador','Enregistré dans ce navigateur'],
 'Print the programme':['Imprimir el programa','Imprimir o programa','Imprimer le programme'],
 'Print':['Imprimir','Imprimir','Imprimer'],
 'Make a class':['Armar una clase','Montar uma aula','Préparer un cours'],
 'No film that fits was found.':['No se encontró ninguna película que quepa.','Nenhum filme que caiba foi encontrado.','Aucun film de cette durée n’a été trouvé.'],
 'Films it could meet':['Películas que podría encontrar','Filmes que poderia encontrar','Films qu’il pourrait rencontrer'],
 'Same year':['El mismo año','O mesmo ano','Même année'],Language:['Lengua','Língua','Langue'],
 'Copy as an MLA filmography':['Copiar como filmografía MLA','Copiar como filmografia MLA','Copier la filmographie au format MLA'],
 'Filmography copied':['Filmografía copiada','Filmografia copiada','Filmographie copiée'],
 'Each of these shares a theme with both.':['Cada una comparte un tema con las dos.','Cada um compartilha um tema com os dois.','Chacun partage un thème avec les deux.'],
 'Add between them':['Añadir entre las dos','Adicionar entre os dois','Ajouter entre les deux'],
 Affiliation:['Afiliación','Afiliação','Affiliation'],
 'No themes recorded.':['Sin temas registrados.','Sem temas registrados.','Aucun thème indiqué.'],
 'Request a correction or withdrawal':['Solicitar una corrección o el retiro','Solicitar correção ou retirada','Demander une correction ou un retrait'],
 Title:['Título','Título','Titre'],'Opening line':['Frase inicial','Frase de abertura','Phrase d’ouverture'],Question:['Pregunta','Pergunta','Question'],
 'Make it yours':['Hazlo tuyo','Torne-o seu','Reprendre ce programme'],'Back to the Atlas':['Volver al Atlas','Voltar ao Atlas','Retour à l’Atlas'],
 'Made by a reader. The words are theirs, not the Atlas’s.':['Hecho por un lector. Las palabras son suyas, no del Atlas.','Feito por um leitor. As palavras são dele, não do Atlas.','Composé par une personne qui consulte l’Atlas. Ces mots sont les siens, pas ceux de l’Atlas.'],
 'This link could not be read.':['No se pudo leer este enlace.','Não foi possível ler este link.','Impossible de lire ce lien.'],
 'Assignment link':['Enlace para una tarea','Link para uma tarefa','Lien pour un devoir'],'Question for the class':['Pregunta para la clase','Pergunta para a turma','Question pour la classe'],
 'Write the question first.':['Escribe primero la pregunta.','Escreva primeiro a pergunta.','Écrivez d’abord la question.'],'Copy link':['Copiar el enlace','Copiar o link','Copier le lien'],
 'Your other programmes':['Tus otros programas','Seus outros programas','Vos autres programmes'],'New programme':['Programa nuevo','Novo programa','Nouveau programme'],
 'Your earlier programme is kept, at the foot of this panel.':['Tu programa anterior se conserva al pie de este panel.','Seu programa anterior continua ao pé deste painel.','Votre programme précédent est conservé au bas de ce panneau.'],
 'Remove this programme?':['¿Quitar este programa?','Remover este programa?','Retirer ce programme\u202f?'],'Yes, remove':['Sí, quitar','Sim, remover','Oui, retirer'],
 'The line runs between the lands the atlas links to each filmmaker. It does not say that either film is about that land, or that the nations are related.':['La línea va entre las tierras que el atlas vincula a cada cineasta. No dice que las películas traten de esas tierras ni que las naciones estén relacionadas.','A linha liga as terras que o atlas associa a cada cineasta. Não diz que os filmes tratem dessas terras nem que as nações sejam relacionadas.','La ligne relie les terres que l’atlas associe à chaque cinéaste. Elle ne dit pas que les films parlent de ces terres, ni que les nations sont apparentées.']
};
const t=s=>ui[s]?.[['es','pt','fr'].indexOf(AtlasI18n.get())]||s;
const tongue=()=>['es','pt','fr'].indexOf(AtlasI18n.get())+1;
const nouns={filmmaker:['filmmaker|filmmakers','cineasta|cineastas','cineasta|cineastas','cinéaste|cinéastes'],film:['film|films','película|películas','filme|filmes','film|films'],land:['land|lands','tierra|tierras','terra|terras','terre|terres'],
 connection:['connection|connections','conexión|conexiones','conexão|conexões','lien|liens']};
// Figures and the colon by language: 5,065 and "Source: " in English, 5 065 (a narrow space that does not break) and "Source : " in French.
const num=(n,bare)=>tongue()===3?n.toLocaleString('en-US').replace(/,/g,'\u202f'):bare?String(n):n.toLocaleString('en-US');
const colon=()=>tongue()===3?'\u00a0: ':': ';
const plural=(n,word)=>num(n,true)+' '+nouns[word][tongue()].split('|')[n===1?0:1];
const lines={
 bare:[f=>`No topics are recorded for ${f}.`,f=>`No hay temas registrados para ${f}.`,f=>`Não há temas registrados para ${f}.`,f=>`Aucun thème n’est indiqué pour ${f}.`],
 crossed:[(l,f)=>`Your line crossed at least ${l} and ${f}.`,(l,f)=>`Tu línea cruzó al menos ${l} y ${f}.`,(l,f)=>`Sua linha cruzou pelo menos ${l} e ${f}.`,(l,f)=>`Votre ligne a croisé au moins ${l} et ${f}.`],
 addLine:[n=>n===1?'Add this film':`Add these ${n} films, in the order of your line`,n=>n===1?'Añadir esta película':`Añadir estas ${n} películas, en el orden de tu línea`,n=>n===1?'Adicionar este filme':`Adicionar estes ${n} filmes, na ordem da sua linha`,n=>n===1?'Ajouter ce film':`Ajouter ces ${n} films, dans l’ordre de votre ligne`],
 add:[n=>n===1?'Add this film':`Add these ${n} films`,n=>n===1?'Añadir esta película':`Añadir estas ${n} películas`,n=>n===1?'Adicionar este filme':`Adicionar estes ${n} filmes`,n=>n===1?'Ajouter ce film':`Ajouter ces ${n} films`],
 added:[(f,n)=>`${f} added`,(f,n)=>`${f} añadida${n===1?'':'s'}`,(f,n)=>`${f} adicionado${n===1?'':'s'}`,(f,n)=>`${f} ajouté${n===1?'':'s'}`],
 share:[(n,x)=>(n===2?'Both share ':`All ${['','','','three','four','five','six','seven','eight','nine','ten','eleven','twelve'][n]||n} share `)+x+'.',(n,x)=>`Las ${n===2?'dos':n} comparten ${x}.`,(n,x)=>`Os ${n===2?'dois':n} compartilham ${x}.`,(n,x)=>`Les ${n===2?'deux':n} partagent ${x}.`],
 joins:[(f,a,b)=>`${f} joins ${a} and ${b}`,(f,a,b)=>`${f} une ${a} y ${b}`,(f,a,b)=>`${f} une ${a} e ${b}`,(f,a,b)=>`${f} relie ${a} et ${b}`],
 length:[(time,n)=>n?`At least ${time}. No running time is recorded for ${n===1?'one film':n+' films'}.`:time,(time,n)=>n?`Al menos ${time}. No consta la duración de ${n===1?'una película':n+' películas'}.`:time,(time,n)=>n?`Pelo menos ${time}. Não consta a duração de ${n===1?'um filme':n+' filmes'}.`:time,(time,n)=>n?`Au moins ${time}. La durée ${n===1?'d’un film':'de '+n+' films'} n’est pas indiquée.`:time],
 watchable:[(n,of)=>n===of?(of===1?'It can be watched online.':of===2?'Both can be watched online.':`All ${of} can be watched online.`):n?`${n} of ${of} can be watched online.`:'No link to watch is recorded.',(n,of)=>n===of?(of===1?'Se puede ver en línea.':of===2?'Las dos se pueden ver en línea.':`Las ${of} se pueden ver en línea.`):n?`${n} de ${of} se pueden ver en línea.`:'No consta ningún enlace para verlas.',(n,of)=>n===of?(of===1?'Pode ser visto on-line.':of===2?'Os dois podem ser vistos on-line.':`Os ${of} podem ser vistos on-line.`):n?`${n} de ${of} podem ser vistos on-line.`:'Não consta nenhum link para assistir.',(n,of)=>n===of?(of===1?'Offert en ligne.':of===2?'Les deux sont offerts en ligne.':`Les ${of} sont offerts en ligne.`):n?`${n} sur ${of} sont offerts en ligne.`:'Aucun lien de visionnement n’est indiqué.'],
 fits:[(n,left)=>`Fits a ${n}-minute class${left?`, with ${left} min left`:''}.`,(n,left)=>`Cabe en una clase de ${n} minutos${left?` y sobran ${left} min`:''}.`,(n,left)=>`Cabe em uma aula de ${n} minutos${left?` e sobram ${left} min`:''}.`,(n,left)=>`Tient dans un cours de ${n} minutes${left?`, avec ${left} min de reste`:''}.`],
 allFilms:[n=>`All ${n} films`,n=>`Las ${n} películas`,n=>`Todos os ${n} filmes`,n=>`Les ${num(n)} films`],
 alsoBy:[()=>'Also by ',()=>'También de ',()=>'Também de ',name=>'Autres films '+(/^[aeiouyàâäéèêëîïôöùûüœ]/i.test(name)?'d’':'de ')],
 skipped:[n=>n===1?'One film in this programme is no longer in the Atlas.':`${n} films in this programme are no longer in the Atlas.`,n=>n===1?'Una película de este programa ya no está en el Atlas.':`${n} películas de este programa ya no están en el Atlas.`,n=>n===1?'Um filme deste programa não está mais no Atlas.':`${n} filmes deste programa não estão mais no Atlas.`,n=>n===1?'Un film de ce programme ne figure plus dans l’Atlas.':`${n} films de ce programme ne figurent plus dans l’Atlas.`],
};
const say=(key,...a)=>lines[key][tongue()](...a);
const make=(tag,text)=>{const node=document.createElement(tag);if(text)node.textContent=text;return node};
const url=(key,id)=>'?'+new URLSearchParams({[key]:id});
const familyWord=group=>tongue()&&ui[group]?t(group):t(AtlasI18n.family(group));   // in French the family Land is not the word for a land
const word=v=>window.atlasThemeWord?.(v,AtlasI18n.get())||v;   // a theme or a genre in the reader's language (assets/theme-names.js)
const savedMark=()=>'✓ '+(tongue()===3?'Enregistré':t('Saved'));   // the state of one thing; "Enregistrés" is the page
const inFacts=line=>line.split(' · ').map(v=>tongue()===3&&/^[\d.]+ min$/.test(v)?v.replace('.',','):word(v)).join(' · ');   // year · minutes · form
const themeLink=term=>{const a=make('a',word(term));a.href=url('themes',JSON.stringify([term]));return a};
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
 // The panel's edge (30 Dec 2026): the line between the globe and the panel can be dragged, from 340 to 540 (wider, and the globe would touch the page's edge); a double press puts
 // it back at 436. The width is kept in this browser. The globe keeps its size and is drawn lightly while the edge is moving.
 const PANEL=[340,436,540],grip=make('div');let panelW=PANEL[1],gripRaf=0;
 try{const v=+localStorage.getItem('atlas-panel-width');if(v>=PANEL[0]&&v<=PANEL[2])panelW=v}catch{}
 grip.className='grip';grip.tabIndex=0;grip.setAttribute('role','separator');grip.setAttribute('aria-orientation','vertical');
 grip.setAttribute('aria-valuemin',PANEL[0]);grip.setAttribute('aria-valuemax',PANEL[2]);$('.drawer').before(grip);
 function panel(w,keep){
  panelW=Math.round(Math.max(PANEL[0],Math.min(PANEL[2],w)));frame.style.setProperty('--panel-w',panelW+'px');grip.setAttribute('aria-valuenow',panelW);
  if(keep)try{panelW===PANEL[1]?localStorage.removeItem('atlas-panel-width'):localStorage.setItem('atlas-panel-width',panelW)}catch{}
 }
 function refit(end){
  if(narrow)return;
  if(end){cancelAnimationFrame(gripRaf);gripRaf=0;resize();move(true);return}
  if(!gripRaf)gripRaf=requestAnimationFrame(()=>{gripRaf=0;resize();draw(true)});
 }
 panel(panelW);
 grip.onpointerdown=e=>{
  if(e.button)return;e.preventDefault();cancelZoom();grip.setPointerCapture(e.pointerId);const x=e.clientX,w=panelW;frame.classList.add('sizing');
  grip.onpointermove=m=>{panel(w+(x-m.clientX)/scale);refit()};
  grip.onpointerup=grip.onpointercancel=()=>{grip.onpointermove=grip.onpointerup=grip.onpointercancel=null;frame.classList.remove('sizing');panel(panelW,true);refit(true)};
 };
 grip.ondblclick=()=>{panel(PANEL[1],true);refit(true)};
 grip.onkeydown=e=>{
  const d={ArrowLeft:16,ArrowRight:-16}[e.key];
  if(d)panel(panelW+d,true);else if(e.key==='Home')panel(PANEL[2],true);else if(e.key==='End')panel(PANEL[0],true);else return;
  e.preventDefault();refit(true);
 };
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
 const mapEnd=()=>map.offsetTop+mapH;   // the globe's foot; on a phone a row of words stands above it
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
 const fold=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/['’ʻ]/g,'');   // for addresses; what is typed is read by assets/search-key.js
 const {key:findKey,words:findWords,exact}=AtlasSearch;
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
 // The records write a link's label in English, in a few set forms ("Watch at the NFB", "Rent on Vimeo (sign-in required)"). In
 // Spanish, Portuguese and French those set words are said in the reader's language, the first form that fits first; the site's
 // name and any other note stay as recorded. "Voir" is the link to a film; the Watch page is "Regarder".
 const LABELS=[
  [/^Watch at (?:the )?NFB\b/,'Ver en el NFB','Ver no NFB','Voir à l’ONF'],
  [/^Watch at the National Film Board of Canada/,'Ver en el National Film Board of Canada','Ver no National Film Board of Canada','Voir à l’Office national du film du Canada'],
  [/^Watch (?:(?:on|at) the (?:film)?maker[’']s site|from the filmmaker)/,'Ver en el sitio del cineasta','Ver no site do cineasta','Voir sur le site du ou de la cinéaste'],
  [/^Watch on the filmmaker[’']s Vimeo/,'Ver en el Vimeo del cineasta','Ver no Vimeo do cineasta','Voir sur le Vimeo du ou de la cinéaste'],
  [/^Watch (?:full|complete) film (?:on|at|via)(?= )/,'Ver la película completa en','Ver o filme completo em','Voir le film complet sur'],
  [/^Watch film (?:on|at)(?= )/,'Ver la película en','Ver o filme em','Voir le film sur'],
  [/^Watch original short (?:on|at)(?= )/,'Ver el cortometraje original en','Ver o curta original em','Voir le court métrage original sur'],
  [/^Watch full episodes (?:on|at)(?= )/,'Ver los episodios completos en','Ver os episódios completos em','Voir les épisodes complets sur'],
  [/^Watch the series (?:on|at)(?= )/,'Ver la serie en','Ver a série em','Voir la série sur'],
  [/^Watch part (\d+) (?:on|at)(?= )/i,'Ver la parte $1 en','Ver a parte $1 em','Voir la partie $1 sur'],
  [/^Watch episode (\d+) (?:on|at)(?= )/i,'Ver el episodio $1 en','Ver o episódio $1 em','Voir l’épisode $1 sur'],
  [/^Watch season (\d+) (?:on|at)(?= )/i,'Ver la temporada $1 en','Ver a temporada $1 em','Voir la saison $1 sur'],
  [/^Watch on(?= )/,'Ver en','Ver no','Voir sur'],[/^(?:Watch|Stream) (?:at|via|from|through)(?= )/,'Ver en','Ver em','Voir sur'],
  [/^Rent or buy (?:on|at|from)(?= )/,'Alquilar o comprar en','Alugar ou comprar em','Louer ou acheter sur'],[/^Rent (?:on|at|from)(?= )/,'Alquilar en','Alugar em','Louer sur'],
  [/^Watch full film\b/,'Ver la película completa','Ver o filme completo','Voir le film complet'],[/^Watch film\b/,'Ver la película','Ver o filme','Voir le film'],
  [/^Watch\b/,'Ver','Assistir','Voir'],[/^Trailer\b/,'Tráiler','Trailer','Bande-annonce'],
  [/^(.+? (?:en|em|no|sur)) the (?=\p{Lu})/u,'$1 ','$1 ','$1 '],
  [/\(sign-in required\)$/,'(requiere iniciar sesión)','(requer login)','(connexion requise)'],
  [/\(subscription required\)$/,'(requiere suscripción)','(requer assinatura)','(abonnement requis)'],[/\(subscription\)$/,'(suscripción)','(assinatura)','(abonnement)'],
  [/\(paid rental\)$/,'(alquiler de pago)','(aluguel pago)','(location payante)'],
  [/\(filmmaker upload\)$/,'(subido por el cineasta)','(enviado pelo cineasta)','(mis en ligne par le ou la cinéaste)'],
  [/\(English subtitles\)$/,'(subtítulos en inglés)','(legendas em inglês)','(sous-titres anglais)'],[/\(Spanish subtitles\)$/,'(subtítulos en español)','(legendas em espanhol)','(sous-titres espagnols)']
 ];
 const inWords=label=>{const n=tongue();return n?LABELS.reduce((s,[form,...said])=>s.replace(form,said[n-1]),label):label};
 const watchLabel=l=>inWords(/watch|^(Stream|View|Ver|Voir|Rent|Buy|Borrow|License)\b/i.test(l.title)?l.title:'Watch · '+l.title);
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
  history.replaceState({...history.state,camera:null,credit:null},'','?'+q);route();readerPlay.focus({preventScroll:true});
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
 function stopGlide(){if(glide){cancelAnimationFrame(glide);glide=null;frame.classList.remove('gliding');labels.classList.remove('moving')}}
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
  const description=[f.year,row.runtime_min&&row.runtime_min+' min',...(meta.g?.length>1?meta.g:[row.medium&&row.medium!=='Film'?row.medium:meta.f])].filter(Boolean).join(' · ');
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
  const title=landName(id),el=make('a');el.href=url('land',id);el.dataset.land=id;el.tabIndex=-1;   // the globe is one stop for Tab; its arrow keys reach every name
  const caption=make('span');name(caption,title);el.append(caption);
  return {id,coord:points.get(id),title,el,caption,feature:featured.find(v=>v.land===id)?.f};
 });
 const drawer=$('.drawer'),article=$('article'),base=new URL('./',location.href);
 let params,films=featured,groups=allGroups,selected=0,serial=0,playing=false,initial=false,full=false,mode='',scope='',primary='',filter=[],term='',searchText='',detail=false,credits=[],detailsURL='';
 let narrow=false,lon=-92,lat=13,rad=1,scale=1,cx=460,cy=402,edge=64,r=458,raf,timer,drag,pinch,moveTimer,photoTimer;
 let tween=null,citedGroups=new Map();
 // Connect's tasks: each is a state of the one panel, and Escape steps back to its menu.
 // The reader (23 Dec 2026): a theme plays as silent stills, one from each land, in an order that travels.
 let reading=false,glide=null,trip=[];
 let task='',trail=null,crossed=[],inking=null,note='';
 // Films and notes someone sent, while they are being read.
 let shown=null;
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
 // Two stills large, side by side, with the notes under them. The panel and the page of two write the same notes.
 const composer=make('section'),feedback=make('div'),undoButton=button('',undoLast,'undo-film');
 composer.className='drawer pair-editor';composer.hidden=true;feedback.className='program-feedback';feedback.setAttribute('role','status');root.append(feedback);
 let removal=null,markCards=null,originPage='',pairAt=0,openedBy='';
 function announce(text,quiet=false){
  feedback.classList.toggle('quiet',quiet);feedback.textContent=text;
  clearTimeout(announce.timer);announce.timer=setTimeout(()=>feedback.textContent='',2400);
 }
 function hideEditor(){
  if(composer.hidden)return;
  composer.hidden=true;composer.remove();frame.inert=false;host.removeAttribute('connecting');titleNow();
 }
 function exitEditor(){
  if(composer.hidden)return;
  hideEditor();
  if(history.state?.connectionPage)history.back();
  else{
   const url=new URL(location.href);url.searchParams.delete('open');
   history.replaceState(history.state,'',url);params.delete('open');toPanel();
  }
 }
 // The page of two closes onto the still or the button that opened it.
 function toPanel(){
  connections();
  ([...drawer.querySelectorAll('.face-art')].find(el=>el.dataset.key===openedBy)||drawer.querySelector('.see-two'))?.focus({preventScroll:true});
 }
 // A still moves from where the reader last saw it to its new place, in one short step.
 function travel(el,from,ms=300){
  const to=el?.getBoundingClientRect();if(motion.matches||!to?.width||!from?.width||!el.animate)return;
  const k=from.width/to.width,x=from.left+from.width/2-to.left-to.width/2,y=from.top+from.height/2-to.top-to.height/2;
  el.animate([{transform:'translate('+x/scale+'px,'+y/scale+'px) scale('+k+')',zIndex:5},{transform:'none',zIndex:5}],{duration:ms,easing:'cubic-bezier(.4,0,.2,1)'});
 }
 function openEditor(push=false){
  if(!composer.hidden)return;
  // Where the stills stand in the panel, so that the large ones grow out of them.
  const seats=push?new Map([...drawer.querySelectorAll('.still')].map(el=>[el.dataset.film,el.querySelector('.face-art').getBoundingClientRect()])):null;
  popup();preview(null);openedBy=root.activeElement?.dataset.key||'';
  if(push){
   remember();originPage=location.href;
   const url=new URL(location.href);url.searchParams.set('open','connection');
   history.pushState({...history.state,connectionPage:true},'',url);
  }
  frame.inert=true;host.setAttribute('connecting','');root.append(composer);composer.hidden=false;paintPair();
  document.title=t('Side by side')+' · Indigenous Cinema Atlas';
  composer.scrollTop=0;composer.tabIndex=-1;composer.focus({preventScroll:true});
  if(seats)for(const el of composer.querySelectorAll('.face'))travel(el.querySelector('.face-art'),seats.get(el.dataset.film));
 }
 // Leave the map and the panel mounted, so the browser's Back returns to the exact place.
 function followHistory(){
  if(originPage&&mode==='collection'){
   if(location.href===originPage){const next=nextTheme;nextTheme='';hideEditor();toPanel();if(next)byTheme(...next);return}
   const url=new URL(originPage);url.searchParams.set('open','connection');
   if(history.state?.connectionPage&&location.href===url.href&&gathered().length>1){openEditor();return}
  }
  const next=nextTheme;nextTheme='';route(history.state?.at);if(next&&mode==='collection')byTheme(...next);
 }
 function closeGallery(){
  galleryLand='';besideFilm='';markCards=null;gallery.remove();gallery.replaceChildren();drawer.hidden=false;
  markGallery();toHeading();
  if(narrow)frame.scrollTop=Math.max(0,mapEnd()-6);
 }
 // The last change can be undone, whatever it was: what Connect held before it is kept whole.
 store.subscribe(()=>{removal=null;undoButton.hidden=true});
 function undoable(words,change){
  const before=JSON.parse(JSON.stringify(store.current())),was=removal,result=change(),same=c=>JSON.stringify([c.items,c.threads,c.note]);
  removal=same(before)===same(store.current())?was:{before,words};
  return result;
 }
 function removeFilm(f){
  undoable(t('Removed')+' · '+f.title,()=>store.remove(f.id));note='';refresh();announce(t('Removed')+' · '+f.title);
 }
 function undoLast(){
  if(!removal)return;
  const {before,words}=removal;
  if(before.id!==store.current().id&&!store.current().items.length&&store.saved(before.id))store.activate(before.id);
  if(before.id===store.current().id){Object.assign(store.current(),before);store.save()}
  removal=null;note='';refresh();toHeading();announce(t('Undone')+' · '+words);
 }
 function toHeading(){const h=[gallery,drawer].find(el=>el.isConnected&&!el.hidden)?.querySelector('h2');if(h){h.tabIndex=-1;h.focus({preventScroll:true})}}
 const rank=f=>{const src=imageFor(f);return !src?0:/^https?:/i.test(src)?1:2};
 function themeMenu(value,change){
  const select=make('select');select.className='theme-select';
  select.setAttribute('aria-label',t('Choose by topic'));
  if(!value)select.add(new Option(t('Choose by topic'),''));
  for(const [group,themes] of Object.entries(ATLAS_THEMES_1103.families)){
   const opt=make('optgroup');opt.label=familyWord(group);
   for(const theme of themes)if(index.byTheme.get(theme)?.some(f=>refs(f).length))opt.append(new Option(word(theme),theme));
   if(opt.children.length)select.append(opt);
  }
  if(value)select.value=value;
  select.onchange=()=>{if(select.value)change(select.value)};
  return select;
 }
 let shownAt=null;
 function openGallery(id,theme=''){
  asking?.();
  // In a programme sent by someone, a land that holds one of its films goes to that film; any other opens on the Atlas.
  if(shown){
   // Two of them on one pin take turns.
   const there=[...drawer.querySelectorAll('[data-film]')].filter(el=>citedGroups.get(id)?.some(f=>f.id===el.dataset.film)),at=shownAt=there[(there.indexOf(shownAt)+1)%there.length];
   if(at){at.scrollIntoView({block:'start',behavior:motion.matches?'auto':'smooth'});at.querySelector('a')?.focus({preventScroll:true})}else navigate(url('land',id));
   return;
  }
  const films=theme?(index.byTheme.get(theme)||[]).map(f=>byID.get(f.id)).filter(f=>f&&refs(f).length)
   :groups.get(id)||citedGroups.get(id);
  if(!films?.length)return;
  preview(null);popup();
  if(full){cancelZoom();full=false;resize();draw()}
  galleryLand=id;markGallery();
  const works=new Map();
  for(const f of films){
   const key=galleryKey(f);
   if(!works.has(key))works.set(key,{f,makers:new Set()});
   const work=works.get(key);
   if(f.maker)work.makers.add(f.maker+collaborator(f));
   if(rank(f)>rank(work.f))work.f=f;
  }
  const list=[...works.values()].sort((a,b)=>rank(b.f)-rank(a.f));
  drawer.hidden=true;drawer.after(gallery);gallery.replaceChildren();gallery.scrollTop=0;
  const header=make('div'),title=theme?themeMenu(theme,next=>openGallery('',next)):make('h2');
  header.className='gallery-head';
  header.append(button('↑ '+t('Globe'),()=>{frame.scrollTop=0},'gallery-globe'),button('← '+t('Playlist'),closeGallery,'gallery-program'));
  if(!theme){title.tabIndex=-1;name(title,landName(id))}
  gallery.setAttribute('aria-label',theme&&word(theme)||landName(id));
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
  // The land's films already in Connect stand first, so each of two on one pin is named at once.
  if(!theme)list.sort((a,b)=>selected.has(galleryKey(b.f))-selected.has(galleryKey(a.f)));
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
     if(!undoable(t('Added')+' · '+f.title,()=>{const got=collect(f,id||refs(f)[0]?.id);if(got&&(besideFilm||gathered().length===2))setBeside();return got})){announce(t('Could not add'));return}
     note='';refresh();announce(t('Added')+' · '+f.title,true);
     // The first two films go to the two frames in Connect, and the reader sees each still travel there; so does a film chosen
     // from a theme pressed beside another. Nothing opens by itself: the two are made large by the button under them (John,
     // 30 Dec 2026: "it's just like BOOM two stills").
     if(gathered().length<=2||besideFilm){
      const was=art.getBoundingClientRect(),last=gathered().find(g=>galleryKey(g)===galleryKey(f));closeGallery();
      const cell=last&&[...drawer.querySelectorAll('.still')].find(el=>el.dataset.film===last.id);if(cell)travel(cell.querySelector('.face-art'),was);
     }
    }
    cards.set(card,mark);mark();grid.append(card);n++;
   }
   more.hidden=n>=matches.length;
   if(start)grid.children[start]?.focus({preventScroll:true});
  }
  function filterList(){
   const q=findWords(search.value);
   matches=q.length?list.filter(({f,makers})=>{const k=findKey([f.title,...makers,f.year].join(' '));return q.every(w=>k.includes(w))}):list;
   count.textContent=matches.length?plural(matches.length,'film'):t('No matches');
   n=0;cards.clear();grid.replaceChildren();appendBatch();
  }
  search.oninput=filterList;filterList();title.focus({preventScroll:true});
  if(narrow)frame.scrollTop=Math.max(0,mapEnd()-Math.min(160,frame.clientHeight*.19));
 }
 function marker(p,f,large){
  const el=p.el;
  if(!el.classList.contains('pin')){
   const pin=make('button');pin.className='pin';pin.dataset.land=p.id;pin.tabIndex=-1;
   pin.append(p.caption);el.replaceWith(pin);p.el=pin;
  }
  const b=p.el,active=large||p.id===primary;
  b.setAttribute('aria-pressed',active);b.setAttribute('aria-label',p.title+' · '+f.title);
  // In Connect a name says which chosen films stand on it, two of one land as well.
  if(mode==='collection'){b.removeAttribute('aria-pressed');b.setAttribute('aria-label',p.title+' · '+(citedGroups.get(p.id)?.map(f=>f.title).join(', ')||t('Films')))}
  // A still opens its own film; the name (and the point beside it) opens the land, as every other name on the globe does (27 Dec 2026).
  b.onclick=e=>mode==='collection'?openGallery(p.id):!e.target.closest('img')?openLand(p.id,f):large?showFilm(p.id):choose(p.id,f);
  b.classList.toggle('current',!!large);
  if(large&&still.getAttribute('src')){b.querySelector('.preview')?.remove();if(!b.contains(still))b.append(still)}
  else if(b.contains(still))still.remove();
 }
 function plain(p){
  const browse=mode==='collection';
  if(browse?p.el.classList.contains('land-button'):p.el.tagName==='A')return;
  const a=browse?button('',()=>openGallery(p.id),'land-button'):link('',url('land',p.id));a.dataset.land=p.id;a.tabIndex=-1;a.append(p.caption);if(p.photo?.isConnected)a.append(p.photo);p.el.replaceWith(a);p.el=a;
 }
 // A still that no longer has room fades where it is.
 function dropPhoto(p){
  const img=p.photo;p.photo=null;if(!img?.isConnected)return;
  if(motion.matches||!img.classList.contains('ready')){img.remove();return}
  img.classList.add('leaving');setTimeout(()=>img.remove(),220);
 }
 function addPhoto(p,f){
  const media=imageFor(f),src=smallCopy(media||'');if(!src)return;
  let img=p.el.querySelector('img.preview:not(.leaving)');
  if(img&&img.getAttribute('src')===src){p.photo=img;return}
  img?.remove();img=make('img');img.className='preview';img.alt='';img.decoding='async';img.draggable=false;p.photo=img;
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
  const {x,y}=places.find(p=>p.el===el)||{};if(x==null)return;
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
 // A line takes the colour of the themes its two films share, one colour for each family of themes, and is heavier where they
 // share more; with no theme in common it stays pale (30 Dec 2026).
 const HUES={'Land and Environment':'land','Sovereignty and Politics':'rule','Knowledge and Continuity':'lore','Lives and Relations':'lives','Expression and Representation':'arts'};
 const hues=new Map(Object.entries(ATLAS_THEMES_1103.families).flatMap(([group,themes])=>themes.map(v=>[v,HUES[group]||''])));
 function hueOf(themes){
  const count=new Map();for(const v of themes){const h=hues.get(v);if(h)count.set(h,(count.get(h)||0)+1)}
  return [...count].sort((a,b)=>b[1]-a[1])[0]?.[0]||'';
 }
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
   const route=routes.get(key),f=byID.get(from),g=byID.get(to);
   route[explicit?'solid':'dashed']=true;route.key=key;
   if(f&&g)route.themes=[...new Set([...route.themes||[],...shares(f,g)])];
  }
  for(const edge of c.links)include(edge.source,edge.target,true);
  const items=programItems(c,shown?shown.thread:store.activeThread());
  for(let i=1;i<items.length;i++)include(items[i-1].id,items[i].id,false);
  const drawn=new Set(programRoutes.map(v=>v.key));
  programRoutes=[...routes.values()];
  for(const route of programRoutes){route.hue=hueOf(route.themes||[]);route.wide=route.themes?.length?Math.min(3.6,2.1+.5*(route.themes.length-1)):1.5;route.fresh=!drawn.has(route.key)}
 }
 function paintRoutes(){
  // The same path elements are used from one frame to the next: only their shape changes while the globe moves.
  const old=[...ties.children].filter(el=>!el.classList.contains('trail')),center=[lon,lat];let used=0;
  const append=(cls,d,route)=>{
   if(!d)return;
   const at=used++,name=cls+(route.fresh&&cls!=='line-bed'?' drawn':'');let line=old[at];
   if(!line){line=document.createElementNS('http://www.w3.org/2000/svg','path');ties.append(line)}
   if(line.getAttribute('class')!==name){line.setAttribute('class',name);line.setAttribute('pathLength','1')}
   if(line.dataset.hue!==route.hue)line.dataset.hue=route.hue;
   const wide=String(route.wide+(cls==='line-bed'?2.2:0));if(line.style.strokeWidth!==wide)line.style.strokeWidth=wide;
   line.setAttribute('d',d);
  };
  // Every dark bed lies under every line, so no line is cut where two cross.
  const lines=[];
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
    // Two films of one land share a pin, and no line is drawn there (John, 30 Dec 2026: no loop).
    if(len<2)return '';
    // Bow short legs out from under pins. Separate an explicit link from
    // another film pair following the same route.
    const bend=Math.max(0,1-len/100)*(narrow?40:58);
    if(!second&&!bend)return arc;
    const offset=second?-bend-20:bend;
    return 'M'+x+','+y+'Q'+((x+u)/2-dy*offset/len)+','+((y+v)/2+dx*offset/len)+' '+u+','+v;
   }
   if(route.solid)lines.push(['connection-line',path(false),route]);
   if(route.dashed)lines.push(['sequence-line',path(route.solid),route]);
  }
  for(const [,d,route] of lines)append('line-bed',d,route);
  for(const [cls,d,route] of lines)append(cls,d,route);
  for(const el of old.slice(used))el.remove();
  paintTrail();
 }
 // While the globe moves, the names on it travel with it. Nothing is measured, added or taken away between two frames; the names
 // are put in order again when it comes to rest, or when it has turned far enough to need others (28 Dec 2026).
 let riding=[],laidAt=null,typeSet=0;
 const seat=(p,x,y)=>{p.x=x;p.y=y;p.el.style.translate=x+'px '+y+'px'};
 function leaveName(el){
  if(motion.matches||doc.dataset.atlasHome!=='ready'){el.remove();return}
  el.classList.add('gone');setTimeout(()=>{if(el.classList.contains('gone')){el.classList.remove('gone');el.remove()}},200);
 }
 function follow(){
  const rim=r>rest()*1.02?rest()-4:Infinity;
  for(const p of riding){
   const [x,y]=proj(p.coord),off=d3.geoDistance([lon,lat],p.coord)>1.5||Math.hypot(x-cx,y-cy)>rim;
   if(off!==!!p.off){p.off=off;p.el.classList.toggle('off',off)}
   if(!off)seat(p,x,y);
  }
 }
 // Stills on the globe keep to the zoom: each doubling of the globe brings about five more and makes each a little larger, from
 // the few at rest to twenty close in. Between two layouts the ones already there grow with the globe itself.
 const closer=()=>Math.log2(Math.max(1,rad));
 const stillWidth=(z=closer())=>{const [from,to]=narrow?[64,92]:mode==='collection'?[104,132]:[84,128];return from+(to-from)*Math.min(1,z/2.6)};
 // 31 Dec 2026 (John: "15% less visual clutter on the stills map area. just a bit fewer"): about a sixth fewer stills at every
 // zoom, and names keep a little more room between them (ROOM, in layout).
 // 1 Jan 2027 (John: "too visually intense. too many names and thumbnails appear", then "20% less"): about a fifth fewer stills
 // and names than on 31 Dec. The number of names holds steady as the globe grows: it is spent again on whatever part of the
 // globe is in view, so coming closer or turning brings the next ones.
 const stillCount=()=>{const z=closer();return Math.round(narrow?Math.min(6,2.4+1.16*z):Math.min(14,(full?6.4:4)+2.6*z))};
 let laidWidth=84,laidRad=1;
 function growStills(){
  const k=(stillWidth()/laidWidth).toFixed(3);
  if(labels.dataset.k!==k){labels.dataset.k=k;for(const p of riding)if(p.photo?.isConnected)p.photo.style.scale=k}
 }
 function lines(){if(mode==='collection')paintRoutes();else if(term&&!reading)paintWeb()}
 function layout(during=false){
  if(tween&&during!==true)return;
  const chosen=map.contains(root.activeElement)&&root.activeElement.dataset.land;
  hover.replaceChildren();hover.hidden=true;
  const bounds=[],kept=new Set(),pictured=new Set(),zoomed=rad>1.10,connected=mode==='collection';
  // Keep film stills off the routes. Sample actual projected curves only
  // on the label layout pass, never on each animation frame of a zoom.
  const avoid=[];
  if(connected){
   paintRoutes();
   for(const path of ties.querySelectorAll('.connection-line,.sequence-line')){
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
   const f=active?current()?.f:mine?best(mine):(initial&&!connected&&p.feature)||best(fs);
   if(!f)continue;
   const media=connected&&!mine?'':imageFor(f);
   const lit=!active&&kin.has(p.id),priority=active||mine||near?0:lit?.5:initial&&!connected&&p.feature?1:media&&!media.startsWith('http')?2:media?3:4;
   list.push({p,x,y,active,near,f,media,priority,mine:!!mine,lit});
  }
  // A name is measured once for each size of type, and all of them together: asking for one size at a time made the browser lay
  // the page out again for every name, on every frame of a drag (28 Dec 2026).
  const type=(narrow?'n':cinema?'c':'w')+typeSet,sized=v=>type+(v.mine?'m':''),unmeasured=list.filter(v=>v.p.type!==sized(v));
  for(const {p,mine} of unmeasured){p.el.classList.toggle('in-program',mine);if(!p.el.isConnected)labels.append(p.el)}
  for(const v of unmeasured){const {p}=v;p.w=p.caption.offsetWidth;p.h=p.caption.offsetHeight;if(p.w)p.type=sized(v)}
  // A name keeps clear of the other films' pins, whether they are set before it or after it.
  const pins=list.filter(v=>v.active||v.mine||initial&&!connected&&v.p.feature).map(({p,x,y})=>[p,x,y]);
  const crowd=connected&&citedGroups.size>12;
  const maxPhotos=connected?(narrow?6:crowd?8:28):stillCount();
  const seen=stillWidth();laidWidth=seen;laidRad=rad;delete labels.dataset.k;
  let count=0;
  const GAP=narrow||cinema?20:24,apart=[];   // the least distance between two lands that are named
  const ROOM=6,collides=([l,t,h,b])=>bounds.some(q=>q[2]+ROOM>l&&q[0]-ROOM<h&&q[3]+ROOM>t&&q[1]-ROOM<b);
  const side=3,rim=rest()-7,round=r>rest()*1.02;
  const within=([l,t,h,b])=>!round||Math.max(Math.hypot(l-cx,t-cy),Math.hypot(h-cx,t-cy),Math.hypot(l-cx,b-cy),Math.hypot(h-cx,b-cy))<rim;
  const fits=([l,t,h,b])=>within([l,t,h,b])&&l>side&&h<cx*2-side&&t>(narrow||cinema?4:44)&&b<cy*2-5&&(cinema||narrow||(connected||!(l<189+edge&&t<76))&&!(l<349+edge&&b>cy*2-46));
  // A still, then a name, already on the globe keeps its place before a new one.
  const held=(a,b)=>Number(!!b.p.photo?.isConnected)-Number(!!a.p.photo?.isConnected)||Number(!!b.p.shown)-Number(!!a.p.shown);
  if(zoomed||connected||!initial)list.sort((a,b)=>a.priority-b.priority||held(a,b));
  else list.sort((a,b)=>Number(b.active||b.near)-Number(a.active||a.near)||Number(b.lit)-Number(a.lit)||Number(!!b.p.feature)-Number(!!a.p.feature)||held(a,b));
  const photoMode=zoomed||connected||!!term||full||!!searchText||!!year;
  for(const point of list){
   const {p,x,y,active,near,mine,lit}=point,feat=initial&&!connected&&!!p.feature;
   let {f,media}=point;
   if(!active&&!mine&&photoMode&&media&&pictured.has(media)){
    const alternatives=groups.get(p.id).filter(other=>!pictured.has(imageFor(other)));
    f=best(alternatives)||f;media=imageFor(f);
    if(pictured.has(media))media='';
   }
   // 1 Jan 2027: a fifth fewer names (were 66, 9, 15, 37), a little apart from one another. The open film's land, the
   // programme's lands and a reader's own chosen lands are always named.
   const must=active||near||mine||lit||feat;
   if(!must&&(kept.size>=(full?53:cinema?7:narrow?12:30)||apart.some(([a,b])=>Math.hypot(a-x,b-y)<GAP)))continue;
   // On a phone the open film's still is right under the globe, so the globe carries only its pin and name (28 Dec 2026).
   const echo=active&&(narrow||cinema)&&!connected&&!full,large=active&&!echo&&!!still.getAttribute('src');
   const pin=active||mine||feat||photoMode&&!!media&&count<maxPhotos;
   if(pin)marker(p,f,large);else plain(p);
   // The open film's name is set larger than the size all names are measured at, and carries a line under it.
   if(active&&!labels.classList.contains('moving')){p.w=p.caption.offsetWidth;p.h=p.caption.offsetHeight+4;p.type=''}
   const w=p.w,h=p.h+(lit?5:0);
   // At rest the seven films of the opening programme stand on their lands as small stills (19 Dec 2026).
   const resting=feat&&!photoMode&&!active&&!cinema;
   let photo=!!(pin&&media&&!large&&!echo&&(photoMode||resting)&&count<maxPhotos);
   const low=y+h+13>cy*2-4;
   const wide=large?(narrow?52:70):seen/2,ph=large?(narrow?58:79):Math.round(seen*.5625);
   const above=y-ph-13>(narrow?6:46);
   let top=above?y-ph-13-(low?h+10:0):y+h+15;
   let px=Math.min(cx*2-wide-side-2,Math.max(wide+side+2,x));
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
   }else if(photo){
    // Over the pin, under the name, or to either side of them, wherever the ground is clear.
    const up=y-ph-13,down=y+h+15,shift=wide*.62,flank=Math.max(wide+12,wide+w/2+8),mid=y+6+h/2-ph/2;
    const spots=[[px,top],[px,above?down:up],[x+shift,up],[x-shift,up],[x+shift,down],[x-shift,down],[x+flank,mid],[x-flank,mid]];
    const spot=spots.find(([a,b])=>{
     const q=[a-wide,b,a+wide,b+ph];
     return fits(q)&&!collides(q)&&!pins.some(([o,m,n])=>o!==p&&m>q[0]-5&&m<q[2]+5&&n>q[1]-5&&n<q[3]+5);
    });
    if(!spot)photo=false;else{[px,top]=spot;box[0]=px-wide;box[1]=top;box[2]=px+wide;box[3]=top+ph}
   }
   const important=active||near||mine&&!crowd||(feat&&!photoMode);
   if(!photo&&pin&&(!important||near&&!active&&!mine&&!feat))plain(p);
   let node=p.el;
   if(!node.isConnected)labels.append(node);
   // A cited or chosen land's name looks for clear ground first, and takes its own place if there is none.
   const beside=w/2+12,mid=-h/2-7;   // to the right or left of its pin, as on a printed map
   const standard=[...p.shown&&p.at?[p.at]:[],[0,0],[0,-18],[0,18],[-28,0],[28,0],[-35,-16],[35,16],[0,35]];
   const options=lit?[[0,0],[0,20],[0,-20],[36,12],[-36,12],[36,-14],[-36,-14],[0,34],[0,-34]]:important?[[0,0],[beside,mid],[-beside,mid],[0,-h-14],[0,20],[36,12],[-36,12],[beside,14],[-beside,14],[beside,-h-14],[-beside,-h-14],[0,34],[0,h+12],[beside+30,8],[-beside-30,8],[0,2*h+12],[beside+30,mid],[-beside-30,mid],[0,0]]:photo?[[0,0],[0,18],[0,-18],['bare',0],...standard]:standard;
   let placed=false;
   for(const [turn,[dx,dy]] of options.entries()){
    // With its still in the way of a name, the land keeps the name and lets the still go.
    if(dx==='bare'){photo=false;if(pin&&!mine&&!feat){plain(p);node=p.el;if(!node.isConnected)labels.append(node)}continue}
    const ty=y+dy+(important||lit||photo?(low?-h-10:6):-h/2);
    // On a phone the globe fills the width, and a name ends where the globe does at that height.
    const reach=narrow&&!full?Math.max(w/2,Math.sqrt(Math.max(0,rest()**2-Math.max(Math.abs(ty-cy),Math.abs(ty+h-cy))**2))-3):cx-side-2;
    const left=Math.min(cx+reach-w,Math.max(cx-reach,x+dx-w/2));
    const rect=[left,ty,left+w,ty+h+2];
    const blocked=!fits(rect)||collides(rect)||(photo||large)&&rect[0]<box[2]&&rect[2]>box[0]&&rect[1]<box[3]&&rect[3]>box[1]||pins.some(([q,a,b])=>q!==p&&a>rect[0]-7&&a<rect[2]+7&&b>rect[1]-5&&b<rect[3]+4)||(!photo&&Math.max(Math.abs(left-cx),Math.abs(left+w-cx))**2+Math.max(Math.abs(ty-cy),Math.abs(ty+h-cy))**2>(r-4)**2);
    if(blocked&&!(important&&turn===options.length-1))continue;
    if(large||photo){bounds.push(box);pictured.add(media)}
    if(photo){addPhoto(p,f);count++;p.photo.classList.toggle('rest',resting);Object.assign(p.photo.style,{width:seen+'px',height:ph+'px',scale:'',transformOrigin:top<y?'50% 100%':'50% 0'})}else dropPhoto(p);
    // A programme land with no clear ground for its name keeps its pin; the name is there on touch, focus and to a screen reader.
    const mute=blocked&&!(active||near||mine);node.classList.toggle('mute',mute);
    bounds.push(mute?[x-7,y-7,x+7,y+7]:rect);kept.add(node);apart.push([x,y]);placed=true;p.at=photo||important||lit?null:[dx,dy];
    node.classList.remove('gone','off');node.classList.toggle('fresh',!p.shown);p.off=false;p.shown=true;
    node.classList.toggle('browsing',galleryLand===p.id);node.classList.toggle('in-program',mine);node.classList.toggle('kin',lit);
    seat(p,x,y);
    p.caption.style.left=left-x+'px';p.caption.style.top=ty-y+'px';
    const image=node.querySelector('img:not(.leaving)');
    if(image){image.style.top=top-y+'px';image.style.left=px-x-wide+'px'}
    node.title=mine?node.getAttribute('aria-label'):photo?f.title+' · '+f.maker+collaborator(f):p.title;
    break;
   }
   if(placed&&node.tagName==='A')node.href=landURL(p.id);
  }
  // Asia, Africa, Australia and Europe are under construction (John, 19 Dec 2026): a quiet note on each, seen only when the
  // globe is turned to it and kept clear of the rim. Not a control, and no film or land hangs from it.
  for(const n of soon){
   if(d3.geoDistance([lon,lat],n.coord)>=1.2)continue;
   const [x,y]=proj(n.coord);
   if(x<70||x>2*cx-70||y<(narrow?40:80)||y>2*cy-40)continue;
   if(!n.el.isConnected)labels.append(n.el);
   n.el.classList.remove('off');n.off=false;seat(n,x,y);kept.add(n.el);
  }
  for(const p of places)if(p.shown&&!kept.has(p.el)){p.shown=false;p.at=null;leaveName(p.el)}
  for(const node of [...labels.children])if(!kept.has(node)&&!node.classList.contains('gone'))node.remove();
  riding=[...places.filter(p=>p.shown),...soon.filter(n=>kept.has(n.el))];laidAt=[lon,lat];
  // A name that had the keyboard's focus keeps it when its place on the globe is drawn again.
  if(chosen&&root.activeElement?.dataset?.land!==chosen){const p=places.find(p=>p.id===chosen);if(p?.el.isConnected)p.el.focus({preventScroll:true})}
  if(connected)return;
  if(reading){ties.replaceChildren();paintTrip(1)}else paintWeb();
 }
 // A chosen theme draws no lines between its lands (John, 30 Dec 2026): the names and stills on the globe are the theme.
 function paintWeb(){ties.replaceChildren()}
 // The Earth's outline at rest. Closer in, the land grows inside this same circle.
 let south=false,turnTimer=0,cinema=false;
 const aim=()=>proj.rotate(south?[-lon,-lat,180]:[-lon,-lat]);
 const rest=()=>narrow?Math.min(cx,cy)-6:cinema?Math.min(cx,cy)-4:full?Math.min(614,cy-12):Math.min(458,cx-18,cy-22);
 const radius=()=>rest()*rad;
 // Past this radius the whole map lies well inside the disc, and the sphere's
 // element (water, wash) is held to the map's box so that it stops growing.
 const deepAt=()=>Math.hypot(cx,cy)/.58;
 let seatedAt=0;
 function placeSphere(){
  const deep=r>deepAt();sphere.classList.toggle('deep',deep);seatedAt=r;
  sphere.style.cssText=deep?'width:'+mapW+'px;height:'+mapH+'px;left:0;top:0':'width:'+2*r+'px;height:'+2*r+'px;left:'+(cx-r)+'px;top:'+(cy-r)+'px';
 }
 const scaleSphere=()=>{const deep=r>deepAt();if(deep!==sphere.classList.contains('deep'))placeSphere();else if(!deep)sphere.style.transform=r===seatedAt?'':'scale('+r/seatedAt+')'};
 // Where a computer cannot keep up at full sharpness, the moving globe is drawn a little coarser, and sharp again at rest.
 let sharp=2,beat=0,slow=0;
 function pace(time){
  const gap=time-beat;beat=time;
  if(gap>0&&gap<700){slow=slow*.8+Math.min(gap,40)*.2;if(slow>26&&sharp>1){sharp=sharp>1.5?1.5:1;slow=16}}
 }
 let lensAt='';
 function land(fetch=false,moving=false){
  const veil=Math.max(0,Math.min(1,(r/rest()-1)/.3)).toFixed(2);
  if(veil!==lensAt)lens.style.setProperty('--lens',lensAt=veil);
  const k=Math.max(1,Math.min(moving?sharp:2,devicePixelRatio*scale));
  if(!paintLand(mapW,mapH,cx,cy,r,lon,lat,k,fetch)){
   useSoftware();paintLand(mapW,mapH,cx,cy,r,lon,lat,k,true);
  }
  if(poster)seatPoster();
 }
 function draw(moving=false){
  r=radius();placeSphere();
  frame.classList.toggle('small',r<Math.hypot(cx-edge,cy-37)||full);
  aim().translate([cx,cy]).scale(r);
  land(!moving);layout();
 }
 function resize(){
  narrow=host.clientWidth<=900;frame.classList.toggle('narrow',narrow);
  if(narrow){
   full=false;cinema=false;frame.classList.remove('film');scale=1;frame.style.zoom='';frame.style.marginTop='';frame.style.height='';frame.style.width='';for(const v of ['--extra','--edge','--z'])frame.style.removeProperty(v);frame.classList.remove('full');
   mapW=map.clientWidth;mapH=map.clientHeight;cx=mapW/2;cy=mapH/2;
   frame.style.setProperty('--mh',mapH+'px');
   map.style.setProperty('--gx',cx+'px');map.style.setProperty('--gy',cy+'px');map.style.setProperty('--gr',rest()+'px');
   return;
  }
  const top=$('.bar').getBoundingClientRect().height;
  // On a screen between a phone's and a laptop's (an iPad on its side, a small window) the page used to shrink as a whole, and
  // its text with it, to 10 or 11 px. The width now shrinks it no further than .85: below that the globe gives up room instead.
  scale=Math.min(Math.max(.85,host.clientWidth/1440),Math.max(.78,(host.clientHeight-top)/804));
  frame.style.zoom=scale;frame.style.setProperty('--z',scale);edge=host.clientWidth/scale*2/45;frame.style.width=host.clientWidth/scale+'px';frame.style.setProperty('--edge',edge+'px');
  frame.style.marginTop=(top/scale-96)+'px';
  const height=Math.max(900,(host.clientHeight-top)/scale+96);
  frame.style.height=height+'px';frame.style.setProperty('--extra',Math.max(0,(height-900)/2)+'px');
  frame.classList.toggle('full',full);frame.classList.toggle('film',cinema);cy=(height-96)/2;
  $('.expand').setAttribute('aria-label',full?t('Close'):t('Full map'));
  $('.expand').title=full?t('Close'):t('Full map');
  $('.expand').setAttribute('aria-pressed',full);
  mapW=map.clientWidth;mapH=map.clientHeight;
  cx=mapW/2;if(cinema)cy=mapH/2;
  map.style.setProperty('--gx',cx+'px');map.style.setProperty('--gy',cy+'px');map.style.setProperty('--gr',rest()+'px');
 }
 const camera=()=>({center:[lon,lat],zoom:rad,south,projection:'globe',renderer:'atlas'});
 const remember=()=>history.replaceState({...history.state,camera:camera(),credit:current()?.f.id,search:searchText,tab:searchTab,at:lists().map(el=>el.scrollTop)},'',location.href);
 // Each step of the history keeps how far its lists were read; Back, Forward and a reload put them there again (1 Jan 2027).
 const lists=()=>[drawer,article,wall,frame];
 let resting=0;root.addEventListener('scroll',()=>{clearTimeout(resting);resting=setTimeout(remember,160)},{capture:true,passive:true});
 function stop(){playing=false;clearTimeout(timer);status()}
 // One frame of a turn.
 function ride(time){
  raf=0;pace(time);labels.classList.add('moving');labels.classList.toggle('held',!!drag);
  aim().translate([cx,cy]).scale(r);land(false,true);
  if(laidAt&&d3.geoDistance(laidAt,[lon,lat])>.42)layout();else{follow();lines()}
 }
 function move(end=false){
  clearTimeout(moveTimer);
  if(end){cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{raf=0;labels.classList.remove('moving');draw()});remember();return}
  if(!raf)raf=requestAnimationFrame(ride);
  // The full drawing waits for the hand to let go: names keep their places until then.
  moveTimer=setTimeout(()=>drag?0:move(true),160);
 }
 // Group a stream of wheel/pinch events into one animation. Keep the
 // existing label placements until the final collision and thumbnail pass.
 const ties=$('.ties');
 function cancelZoom(){
  if(!tween)return;
  cancelAnimationFrame(tween.frame);tween=null;labels.classList.remove('moving');
  ties.style.transform='';ties.style.visibility='';
 }
 function zoomFrame(time){
  const z=tween,dt=Math.min(55,Math.max(1,time-z.time));
  z.time=time;pace(time);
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
  scaleSphere();
  // Start fetching as the target level comes into view, before the gesture ends.
  const level=Math.round(Math.log2(2*Math.PI*r*Math.max(1,Math.min(2,devicePixelRatio*scale))/256));
  const fetch=rad>1.06&&level!==z.requested;
  if(fetch)z.requested=level;
  land(fetch,true);
  // A long zoom lays the names and stills out again on its way, at each quarter more or less, so they come and go in step with it.
  if(Math.abs(Math.log(rad/laidRad))>.26&&Math.abs(Math.log(z.goal/rad))>.1){layout(true);z.start=r;if(mode!=='collection')ties.style.transform=''}else{follow();growStills()}
  z.frame=requestAnimationFrame(zoomFrame);
 }
 function zoom(factor,x=cx,y=cy){
  if(!Number.isFinite(factor)||factor<=0||factor===1)return;
  if(glide&&!reading){stopGlide();draw()}
  if(!tween){
   stop();cancelAnimationFrame(raf);raf=0;clearTimeout(moveTimer);preview(null);labels.classList.add('moving');
   tween={goal:rad,start:r,time:performance.now()-12,frame:requestAnimationFrame(zoomFrame)};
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
  clearTimeout(turnTimer);turnTimer=setTimeout(()=>{frame.classList.remove('turning');draw()},310);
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
   if(labels.contains(on)&&!reading&&!cinema&&!pointers.size&&!(mode==='collection'&&task==='draw'))held={id:e.pointerId,start:xy(e),lon,lat};
   return;
  }
  if(reading){leaveReader();return}
  if(cinema){setCinema(false);return}
  if(mode==='collection'&&task==='draw'){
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
  if(playing)stop();lon=drag.lon-way*(x-drag.start[0])*65/r;lat=Math.max(-85,Math.min(85,drag.lat+way*(y-drag.start[1])*65/r));move();
 };
 map.onlostpointercapture=e=>{
  if(e.target!==map)return;
  if(inking===e.pointerId){inking=null;finishLine();return}
  if(!pointers.delete(e.pointerId))return;
  drag=null;pinch=0;labels.classList.remove('held');if(!tween)move(true);schedule();
 };
 function schedule(){
  clearTimeout(timer);
  // The seven wait while the opening screen is up, so the first is still showing when Enter is pressed.
  if(playing&&films.length>1&&!mode&&!document.hidden&&!drag&&!$('.popup:not([hidden])')&&doc.dataset.opening!=='on'&&!attended())
   timer=setTimeout(()=>room&&selected===films.length-1?roomNext():select(selected+1),reading?6800:Math.max(5600,touchedAt+12000-Date.now()));
 }
 // The seven wait while the panel is being read: under the pointer, with the keyboard in it, and for twelve seconds after a
 // finger. Play, pressed there, is obeyed until the pointer or the keyboard comes back to the panel.
 let over=false,obeyed=false,touchedAt=0;
 const attended=()=>!reading&&!obeyed&&(over&&article.matches(':hover')||!!article.querySelector(':focus-visible'));
 article.addEventListener('pointerenter',e=>{if(e.pointerType==='touch')return;over=true;obeyed=false;schedule()});
 article.addEventListener('pointerleave',()=>{over=false;schedule()});
 article.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'){touchedAt=Date.now();schedule()}});
 article.addEventListener('focusin',()=>{obeyed=false;schedule()});article.addEventListener('focusout',()=>setTimeout(schedule,0));
 function status(){
  const b=$('.play');b.textContent=t(playing?'Playing':'Play')+' · '+num(films.length?selected+1:0,true)+' '+t('of')+' '+num(films.length,true);
  b.title=t(playing?'Pause':'Play');b.setAttribute('aria-pressed',playing);
  if(playing)b.setAttribute('aria-label',t('Playing'));else b.removeAttribute('aria-label');   // its name does not change at every turn
  $('.player').hidden=films.length<2;
 }
 function tally(){
  const n=store.current().items.filter(x=>byID.has(x.id)).length;
  const a=$('.bar nav a[href="?menu=collection"]');a.textContent=t('Playlist');
  a.toggleAttribute('data-count',!!n);if(n){const s=make('small',' '+n);a.append(s);a.setAttribute('aria-label',t('Playlist')+' ('+n+')')}else a.removeAttribute('aria-label');
  const phoneLink=$('#pages a.phone[href="?menu=collection"]');if(phoneLink)phoneLink.textContent=t('Playlist')+(n?' ('+n+')':'');
 }
 function citation(){
  tally();
  const i=current();if(!i)return;
  const cited=store.activeThread()?.items.includes(i.f.id);
  const word=t(cited?'In Playlist':'Add to Playlist'),ribbon=$('.ribbon');$('.cite').textContent=word;
  ribbon.setAttribute('aria-pressed',!!cited);ribbon.title=word;ribbon.setAttribute('aria-label',word+colon()+i.f.title);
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
  const end=()=>{glide=null;frame.classList.remove('gliding');labels.classList.remove('moving');[lon,lat]=point;rad=zoomTo;draw();remember();refocus()};
  if(motion.matches||document.hidden||doc.dataset.atlasHome!=='ready'||way<.002&&Math.abs(zoomTo-start)<.01){end();return}
  const at=d3.geoInterpolate(from,point),span=Math.min(950,420+way*560),t0=performance.now();
  preview(null);frame.classList.add('gliding');labels.classList.add('moving');
  const step=now=>{
   const u=Math.max(0,Math.min(1,(now-t0)/span)),e=u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2;
   if(u>=1){end();return}
   [lon,lat]=at(e);rad=start*Math.pow(zoomTo/start,e);r=radius();scaleSphere();pace(now);
   aim().translate([cx,cy]).scale(r);land(false,true);follow();lines();glide=requestAnimationFrame(step);
  };
  glide=requestAnimationFrame(step);
 }
 function paintStill(i){
  const key=++serial,source=imageFor(i.f);
  const large=$('.picture img');
  all('.picture .leaving').forEach(old=>old.remove());
  let leaving=null;
  if(reading&&!motion.matches&&large.getAttribute('src')){leaving=large.cloneNode();leaving.className='leaving';leaving.hidden=false;$('.picture').append(leaving)}
  large.hidden=true;large.removeAttribute('src');still.remove();still.removeAttribute('src');
  $('.picture').classList.add('empty');
  const noStill=()=>$('.picture').append(Object.assign(titleCard(i.f),{className:'initial large'}));
  $('.picture > .initial')?.remove();$('.picture').classList.toggle('waiting',!!source);
  if(!source){noStill();layout();return}
  const img=new Image();img.alt='';img.src=source;
  const done=()=>{
   if(key!==serial)return;
   large.src=still.src=source;large.hidden=false;$('.picture').classList.remove('empty');
   $('.picture').classList.toggle('whole',reading&&(img.naturalWidth/img.naturalHeight<1.15||img.naturalWidth/img.naturalHeight>2.7));
   if(leaving){
    const way=readerWay,run={duration:400,easing:'cubic-bezier(.4,0,.2,1)'};
    leaving.animate([{transform:'none'},{transform:'translateX('+-100*way+'%)'}],{...run,fill:'forwards'}).onfinish=()=>leaving.remove();
    large.animate([{transform:'translateX('+100*way+'%)'},{transform:'none'}],run);
   }
   layout();
  };
  if(img.complete&&img.naturalWidth)done();
  else img.decode().then(done,()=>{failed.add(source);if(key!==serial)return;if(reading)dropFrame(i);else{$('.picture').classList.remove('waiting');noStill();layout()}});
 }
 // Opening a film from a list is one step, however many are opened after it, so Back returns to the list (1 Jan 2027).
 const opens=()=>!initial&&!reading&&films.length>1&&!history.state?.opened;
 function select(next,manual=false,open=false){
  if(tween){cancelZoom();draw()}
  if(!films.length)return;
  clearTimeout(timer);if(manual)stop();
  if(open&&opens()){remember();history.pushState({atlasStep:true,opened:true},'',location.href)}
  selected=(next+films.length)%films.length;
  const from=primary,i=current();primary=i.land;paintStill(i);
  if(reading)glideTo(from,i.land);else if(!initial)fit(primary);
  render();if(!glide)layout();schedule();titleNow();markWall();
  if(manual)tell(i.f.title+' · '+num(selected+1,true)+' '+t('of')+' '+num(films.length,true));
  if(!initial){
   params.set('film',i.f.id);
   if(params.has('land')&&primary)params.set('land',primary);else params.delete('land');
   history.replaceState(history.state,'','?'+params);
  }
  remember();
 }
 // Opens or closes the details in the page as it stands: the globe, the list and the scroll stay where they are.
 function showDetails(dest){
  if(!detail&&opens()){remember();history.pushState({atlasStep:true,opened:true},'',location.href)}
  history.replaceState({...history.state,camera:camera(),credit:null},'',dest);
  params=new URLSearchParams(dest);detail=!detail;render();layout();remember();
  $('.about-film').focus({preventScroll:true});
 }
 // Where a film's record comes from: the page its affiliation cites, the page its themes were read on, and the details.
 // These addresses arrive after the first view (atlas-detail.js), so an open film draws this part again then.
 function sources({f,land}){
  let {meta,source,watch,routes,themesFrom}=data(f);
  // Until they come, the early page's own source lines stand, so nothing under them moves down.
  const kept=window.AtlasEarly?.kept;if(!source&&[f.id,f.film].includes(kept?.film)){source=safe(kept.source);themesFrom||=safe(kept.themes)}
  $('.theme-source')?.remove();
  if(themesFrom){
   const from=make('span'),site=themesFrom.hostname.replace(/^www\./,'');from.className='theme-source';
   from.append(t('Source')+colon(),external(lookup[site]||site,themesFrom.href));$('.themes').append(from);
  }
  const a=$('.source a');$('.source').hidden=!source;
  if(source){const domain=source.hostname.replace(/^www\./,'');a.href=source.href;a.textContent=lookup[domain]||domain}
  const facts=$('.facts');facts.hidden=!detail;facts.replaceChildren();
  if(detail){
   const saved=AtlasScreening.load().some(item=>item.fid===f.film);
   facts.append(button(saved?savedMark():'＋ '+t('Save'),()=>{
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
   if(meta.row.credit){const {made,rest}=credited(f);facts.append(make('p',t('Credit')+' · '+(made.length+rest.length>1?f.maker+', ':'')+creditWords(meta.row.credit)))}
   if(meta.row.image_credit)facts.append(make('p',t('Image')+' · '+meta.row.image_credit));
   for(const route of routes)if(route!==watch)facts.append(external(inWords(route.title)+' ↗︎',route.url));
   if(safe(meta.creditSource))facts.append(external(t('Credit')+' · '+t('Source')+colon()+safe(meta.creditSource).hostname.replace(/^www\./,'')+' ↗︎',meta.creditSource));
   if(filmPage(f))facts.append(link(t('Film page'),filmPage(f)));
   const named=new Set(AtlasCatalogue.recordLandReferences(f.record).map(a=>a.id));
   for(const a of refs(f))if(a.id!==land&&!named.has(a.id))facts.append(link(landName(a.id),landHref(a.id)));
  }
 }
 window.addEventListener('atlas-watch',()=>{const i=current();if(i&&mode!=='collection')sources(i)});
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
 // The recorded credit in the reader's language: its set words ("Co-director — with …"); a note after the dash stays as it was written.
 function creditWords(said){
  const n=tongue(),[base,...more]=String(said).split(' — ');if(!n)return said;
  const words=t(base),role=m=>m[0].toUpperCase()+m.slice(1);
  return [role(words),...more.map(m=>ui[role(m)]?t(role(m)):m.replace(/^with (?=\p{Lu})/u,['con ','com ','avec '][n-1]))].join(' — ');
 }
 // Everyone credited with a film: this credit first, labelled collaborators after the others.
 function team(f){
  shelves();const seen=new Map([[f.record,f]]);
  for(const o of byWork.get(workOf(f))||[])if(o.maker&&!seen.has(o.record))seen.set(o.record,o);
  return [...seen.values()].sort((a,b)=>outside.has(a.record)-outside.has(b.record));
 }
 const collaborator=f=>outside.has(f.record)?' · '+t('Collaborator (Non-Indigenous)'):'';
 // The same for the film's panel: who made it, then who else is credited. Its own heading labels the credit it is opened by.
 function credited(f){
  const all=[f,...team(f).filter(o=>o!==f)].map(o=>({f:o,part:part(o)})),made=all.filter(x=>!x.part&&(x.f===f||!outside.has(x.f.record)));
  return made.length?{made,rest:all.filter(x=>!made.includes(x))}:{made:all.slice(0,1),rest:all.slice(1)};
 }
 function people(f){
  const {made,rest}=credited(f),line=$('.maker'),crew=$('.crew');
  const person=({f:o,part:p})=>{
   const a=link(o.maker,makerHref(o.record));chosen(a,params.get('maker')===o.record,t('Filmmaker’s page'));
   const s=make('span');s.append(a);if(p&&p!=='Other role')s.append(' ('+t(p).toLowerCase()+')');if(o!==f)s.append(collaborator(o));return s;
  };
  const list=(el,who)=>who.forEach((x,n)=>{const s=person(x);if(n<who.length-1)s.append(',');el.append(n?' ':'',s)});
  line.replaceChildren();list(line,made);line.classList.toggle('many',made.length>2);
  crew.replaceChildren();crew.hidden=!rest.length;
  if(rest.length){crew.append(t('Also credited')+colon());list(crew,rest)}
  return made;
 }
 // The view's own name and, where more than one thing narrows it, all of them: each can be taken off by itself.
 function viewNow(){
  const id=params.get('maker'),land=landIn(),limits=filter.map(v=>({key:'themes',v,name:word(v),page:'themes/'+slug(v)+'.html'}));
  for(const key of ['language','form','period','length','year']){const v=params.get(key);if(v)limits.push({key,v,name:key==='period'?v+'–'+(+v+19):key==='year'?yearLabel:word(v),page:key==='language'?'languages.html#'+slug(v):''})}
  if(land)limits.unshift({key:'land',v:land,name:landName(land),page:landHref(land)});
  if(id)limits.unshift({key:'maker',v:id,name:AtlasCatalogue.recordById(id)?.name||scope,page:makerPage(id)});
  const first=limits[0];return first?{kind:first.key,id:first.v,name:first.name,page:first.page,limits:limits.length>1?limits:[]}:null;
 }
 // The view as an address, without the film or the list open in it. Every choice of a filter starts here, so it keeps the others.
 function choices(){const q=new URLSearchParams(params);for(const k of ['film','open','menu','wall','map','q','by','p'])q.delete(k);return q}
 function setThemes(q,list){q.delete('theme');q.delete('themes');if(list.length)q.set('themes',JSON.stringify(list));return q}
 function without({key,v}){const q=choices();if(key==='themes')setThemes(q,filter.filter(x=>x!==v));else q.delete(key);return q}
 const limitButtons=(limits,go)=>limits.map(limit=>{const b=button(limit.name+' ×',()=>go(without(limit)));b.title=t('Remove')+' · '+limit.name;b.setAttribute('aria-label',b.title);return b});
 function indexHref(){
  if(filter.length>1||['period','maker','year'].some(k=>params.has(k)))return '';
  const q=new URLSearchParams();if(landIn())q.set('land',landIn());if(filter[0])q.set('theme',filter[0]);
  for(const k of ['language','form','length'])if(params.has(k))q.set(k,params.get(k));
  return q.size?'indexes.html?'+q+'#films':'';
 }
 function paintView(){
  const area=$('.scope');area.hidden=initial||reading;if(area.hidden)return;view=viewNow();
  area.replaceChildren(...viewHead());
  area.dataset.kind=view?.limits.length?'':view?.kind||'';   // on a phone a year already stands over its slider
 }
 // The way back, the view's name, how many films it holds and what is applied. With no films it stands alone in the panel.
 function viewHead(){
  const head=[button('← '+(history.state?.atlasStep?t('Back'):'Atlas'),back,'return')];if(!view)return head;
  const title=make('h2'),facts=make('p'),home=view.page||indexHref();title.className='view-name';facts.className='view-facts';
  const own=home?link('',home):make('span');name(own,view.name);title.append(own);
  const bits=[make('span',plural(nWorks(films),'film'))],to=(label,href)=>{const a=link(label,href);bits.push(a)};
  if(view.kind==='land'&&films.length)bits.push(make('span',plural(new Set((groups.get(view.id)||[]).filter(f=>!outside.has(f.record)).map(f=>f.record)).size,'filmmaker')));
  // The heading opens this page already; a second word for it only where the heading goes elsewhere (28 Dec 2026).
  if(films.length&&indexHref()&&home!==indexHref())to(t('View index'),indexHref());
  if(view.kind==='land'){
   const from=safe(AtlasCatalogue.landById(view.id)?.groups?.[0]?.features?.[0]?.properties?.url);
   if(from){const s=make('span',t('Source')+colon());s.append(external(from.hostname.replace(/^www\./,''),from.href));bits.push(s)}
  }
  facts.append(...bits,...limitButtons(view.limits,navigate));return [...head,title,facts];
 }
 function tile(el,f){thumbnail(el,f,true);el.title=f.title;el.append(make('span',f.title));if(f.year)el.append(make('small',String(f.year)));return el}
 // The film shown is marked in its strip, and the keyboard goes with it. A long strip is one stop for Tab.
 function markTiles(tiles,at,one=false,along=tiles.includes(root.activeElement)){
  tiles.forEach((b,j)=>{b.setAttribute('aria-pressed',j===at);if(one)b.tabIndex=j===at?0:-1});
  if(along)tiles[at]?.focus({preventScroll:true});
 }
 // The view's films as one strip, up to sixty at a time. It is built once and then only marked, so the keyboard keeps its place in it.
 function paintReel(){
  const box=$('.films'),strip=$('.reel'),head=$('.films-head');
  box.hidden=initial||reading||films.length<2;if(box.hidden){reelOf=null;return}
  const along=strip.contains(root.activeElement),fresh=reelOf!==films||selected<reelFrom||selected>=reelFrom+60;
  if(fresh){
   const same=reelOf===films;reelOf=films;reelFrom=Math.max(0,Math.min(selected-20,films.length-60));
   strip.replaceChildren(...films.slice(reelFrom,reelFrom+60).map((i,j)=>tile(button('',()=>select(reelFrom+j,true,true)),i.f)));
   if(!same){
    const step=(way,label)=>{const b=button('',()=>select(selected+way,true),way<0?'back-one':'on-one');b.title=t(label);b.setAttribute('aria-label',b.title);return b};
    const at=make('span'),all=films.length>4?button(say('allFilms',nWorks(films)),openWall,'all-films'):make('span');
    at.className='at';head.replaceChildren(all,step(-1,'Previous film'),at,step(1,'Next film'));
   }
  }
  head.querySelector('.at').textContent=num(selected+1,true)+' '+t('of')+' '+num(films.length,true);
  markTiles([...strip.children],selected-reelFrom,true,along);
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
   const title=make('h2',say('alsoBy',o.maker)),strip=make('div');title.append(link(o.maker,makerHref(o.record)));strip.className='reel';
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
  fitFilm();
  const made=people(f);$('.affiliation').textContent=(outside.has(f.record)?t('Collaborator (Non-Indigenous)')+', '+t('works with'):t('Filmmaker affiliation'))+(made.length>1?' · '+f.maker:'');$('.meta').textContent=inFacts(description);
  all('.themes a').forEach(a=>a.remove());$('.themes').append(...meta.t.map(v=>{const a=themeLink(v);if(filter.includes(v)){a.href='themes/'+slug(v)+'.html';chosen(a,true,t('Topic page'))}return a}));$('.themes').hidden=!meta.t.length;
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
  // A film the Watch page holds is watched there; outside only when it is not (1 Jan 2027). Until the list has come the word is the same.
  if(watch){
   const list=window.ATLAS_WATCH?.films,here=list?.some(w=>w.fid===f.film),a=$('.watch');
   a.href=here?'watch.html#'+f.film:watch.url;a.textContent=here||!list?t('Watch'):watchLabel(watch);
   if(here){a.removeAttribute('target');a.removeAttribute('rel')}else{a.target='_blank';a.rel='noopener'}
  }
  else $('.watch').removeAttribute('href');
  if(cinema)$('.actions').style.top=$('.place').offsetTop+$('.place').offsetHeight+5+'px';
  $('.ticks').hidden=!initial;$('.programme').hidden=!initial&&!reading;
  $('.pstrip').hidden=!initial;$('.programme h2').hidden=!initial&&!reading;readerPlay.hidden=initial||reading||!term;
  readerBar.hidden=readerEnd.hidden=!reading;roomPlay.hidden=!reading||room;$('.programme h2').textContent=reading?term:t('Programme');
  paintView();paintReel();paintAlso(f,made);
  if(reading){detailsURL='';markFrame()}
  const about=$('.about-film');about.hidden=initial||reading;about.textContent=t(detail?'Hide details':'Film details');about.setAttribute('aria-expanded',detail);about.onclick=()=>showDetails(target);
  all('.ticks button').forEach((b,j)=>b.setAttribute('aria-pressed',j===selected));
  markTiles(all('.pstrip button'),selected);
  citation();status();
  const upcoming=films[(selected+1)%films.length];
  if(playing&&upcoming&&imageFor(upcoming.f)){const img=new Image();img.src=imageFor(upcoming.f)}
 }
 // A film with no image has a title card, like the cards of silent film (24 Dec 2026): its title in a ruled frame. Where
 // the frame is too small to read, the card keeps only the first letter (home.css). The name beside it is what is read aloud.
 function titleCard(f){
  const card=make('span');card.className='initial';card.setAttribute('aria-hidden','true');
  const words=make('card-title',f.title);words.dataset.size=f.title.length>70?'s':f.title.length>31?'m':'l';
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
 $('.play').onclick=()=>{playing=!playing;obeyed=true;touchedAt=0;status();if(playing&&reading)room&&selected===films.length-1?roomNext():select(selected+1);else schedule()};
 $('.ribbon').onclick=()=>$('.cite').click();
 // The film and the globe trade places (19 Dec 2026): pressing the still makes the film large and the globe small;
 // pressing the globe, or Escape, brings the globe back. Only for the opening programme, at desktop widths.
 // The title is one size in home.css (1 Jan 2027); a long one wraps. With the film large, the Watch link stands under the land.
 function fitFilm(){
  $('.actions').style.top=cinema?$('.place').offsetTop+$('.place').offsetHeight+5+'px':'';
 }
 function setCinema(on){
  if(reading||cinema===on||on&&(!initial||mode||full||detail||narrow))return;
  const stage=$('.stage'),from=stage.getBoundingClientRect();
  cinema=on;cancelZoom();popup();resize();draw();
  // The strip is three times as wide beside the large film: it takes the full stills then.
  if(on)for(const img of all('.pstrip img')){const src=img.getAttribute('src');if(src?.startsWith('assets/film-thumbs/'))img.src=src.replace('film-thumbs','film-images')}
  if(on)fitFilm();
  if(!motion.matches){
   const to=stage.getBoundingClientRect(),ease={duration:300,easing:'cubic-bezier(.4,0,.2,1)'};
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
 // A year in the address (?year=1994) shows that year's films, or five years when it has fewer than eight. Its slider on the globe
 // went on 28 Dec 2026 (John: "years can go. too cluttered"); the Timeline holds the years.
 let year=0,yearLabel='';
 function takeYear(pool){
  year=0;if(!params.has('year'))return pool;
  year=+params.get('year');const near=n=>pool.filter(f=>+f.year&&refs(f).length&&Math.abs(f.year-year)<=n),list=near(0);
  yearLabel=String(year);if(nWorks(list)>7){scope=yearLabel;return list}
  scope=yearLabel=(year-2)+'–'+(year+2);return near(2);
 }
 // The first film with a still whose land is on the side of the Earth now showing: the globe is not turned to find one.
 function inView(){
  const seen=i=>{const p=points.get(i.land);return p&&d3.geoDistance([lon,lat],p)<1.2};
  const own=i=>{const src=imageFor(i.f);return src&&!/^https?:/i.test(src)};
  for(const test of [i=>seen(i)&&own(i),i=>seen(i)&&imageFor(i.f),own])  {const n=films.findIndex(test);if(n>=0)return n}
  return 0;
 }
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
     e.preventDefault();select(films.findIndex(i=>i.f===f),true,true);markWall();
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
 const inOrder=new Intl.Collator(undefined,{ignorePunctuation:true,sensitivity:'base'}).compare;
 const entry=(f,id)=>({f,land:id||refs(f)[0]?.id||''});
 // The credits a few words find, by title, person, land, theme, language, form or length. Search and the waiting frames of Connect both ask here.
 function hitsFor(text){
  if(!searchIndex)searchIndex=index.films.map(f=>({f,key:findKey([f.title,f.maker,f.year,f.community,data(f).meta.row.nation,...AtlasCatalogue.recordLandReferences(f.record).map(a=>landName(a.id)),...data(f).meta.t,...data(f).meta.l,...(data(f).meta.g||[]),data(f).meta.n].join(' '))}));
  const words=findWords(text);return searchIndex.filter(v=>words.every(w=>v.key.includes(w))).map(v=>v.f);
 }
 // A name that begins with the words comes first, then one with a word that does, then films and people found by something else.
 // Among equals, the name spelled as it was typed goes before its other spellings.
 function nearness(title,text){const key=findKey(text),v=findKey(title);return !key?0:(v.startsWith(key)?0:v.split(/[^\p{L}\p{N}]+/u).join(' ').includes(' '+key)?2:v.includes(key)?4:6)+!exact(title,text)}
 function search(){
  drawer.replaceChildren();
  const top=make('div');top.className='drawerTop';
  top.append(make('h2',t('Search')),button('×',back,'close'));drawer.append(top);
  const input=make('input');input.type='search';input.placeholder=t('Films')+', '+t('Filmmakers').toLowerCase()+', '+t('Lands').toLowerCase();input.setAttribute('aria-label',t('Search'));input.value=searchText;drawer.append(input);
  const tabs=make('div'),results=make('div'),total=make('span');tabs.className='tabs';results.className='results';total.className='total';total.setAttribute('role','status');drawer.append(tabs,total,results);
  shelves();
  function update(){
   const hits=hitsFor(input.value);searchText=input.value;
   const matched=groupByLand(hits);groups=searchText?matched:allGroups;
   const rows=searchTab==='Films'?oneEach(hits.filter(f=>filmKeys.has(f.film))).map(({f,makers})=>[f.title,[makers.join(', '),f.year].filter(Boolean).join(' · '),filmAlone(f),f]):
    searchTab==='Filmmakers'?[...hits.filter(f=>!outside.has(f.record)).reduce((m,f)=>{if(!m.has(f.record))m.set(f.record,[]);m.get(f.record).push(f);return m},new Map())].map(([id,list])=>[list[0].maker,[list[0].community,plural(nWorks(byMaker.get(id)),'film')].filter(Boolean).join(' · '),url('maker',id),best(list)]):
    [...matched].map(([id,items])=>[landName(id),plural(nWorks(items),'film'),url('land',id),best(items)]);
   const key=findKey(input.value);
   const late=s=>/^[^\p{L}]*\p{L}/u.test(s)&&!/^[^\p{L}\p{N}]*\p{N}/u.test(s)?0:/\p{N}/u.test(s)?1:2;
   const near=new Map(rows.map(r=>[r,nearness(r[0],searchText)*3+(key?0:late(r[0]))]));
   rows.sort((a,b)=>near.get(a)-near.get(b)||inOrder(a[0],b[0]));
   const count=rows.length;
   // Someone who types a filmmaker's or a land's name is looking for them: they stand first, then the films.
   if(searchTab==='Films'&&key.length>2){
    const named=v=>(' '+findKey(v).split(/[^\p{L}\p{N}]+/u).join(' ')).includes(' '+key);
    const asTyped=(a,b)=>exact(b,searchText)-exact(a,searchText);
    const people=[...hits.reduce((m,f)=>outside.has(f.record)||!named(f.maker)?m:m.set(f.record,f),new Map())].sort((a,b)=>asTyped(a[1].maker,b[1].maker)||nWorks(byMaker.get(b[0]))-nWorks(byMaker.get(a[0]))).slice(0,3)
     .map(([id,f])=>[f.maker,t('Filmmaker')+' · '+plural(nWorks(byMaker.get(id)),'film'),url('maker',id),best(byMaker.get(id))]);
    const lands=[...matched].filter(([id])=>named(landName(id))).sort((a,b)=>asTyped(landName(a[0]),landName(b[0]))||nWorks(b[1])-nWorks(a[1])).slice(0,2).map(([id,items])=>[landName(id),t('Land')+' · '+plural(nWorks(allGroups.get(id)||items),'film'),url('land',id),best(items)]);
    rows.unshift(...people,...lands);
   }
   results.replaceChildren();total.textContent=count?(tongue()===3?num(count):count.toLocaleString())+' '+nouns[{Films:'film',Filmmakers:'filmmaker',Lands:'land'}[searchTab]][tongue()].split('|')[count===1?0:1]:t('No matches');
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
 const brand=document.title;
 function titleNow(){
  const part=mode==='collection'?(shown?shown.title||t('Programme'):t('Playlist')):mode==='find'?t('Search'):mode==='films'?t('Films'):mode?t('Filters'):!initial&&current()?[current().f.title,view?.name].filter(Boolean).join(' · '):'';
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
   if(collect(f,land)){have.add(work);got++}
  }
  note=got?say('added',plural(got,'film'),got)+'.':'';
 }
 const gathered=()=>programItems(store.current(),store.activeThread());
 const refresh=()=>{gatherCited();tally();connections();markCards?.();layout()};
 const leave=()=>{task='';trail=null;crossed=[];primary='';connections();layout()};
 const head=(title,label,fn)=>{const top=make('div'),shut=button(label,fn,label==='×'?'close':'done');if(label==='×'){shut.title=t(task?'Back':'Close Playlist');shut.setAttribute('aria-label',shut.title)}top.className='drawerTop';top.append(make('h2',title),shut);drawer.append(top)};
 const row=(...nodes)=>{const d=make('div');d.className='ways';d.append(...nodes);drawer.append(d);return d};
 const shares=(a,b)=>data(a).meta.t.filter(v=>data(b).meta.t.includes(v));
 const shot=(b,f)=>{b.title=f.title+' · '+f.maker+collaborator(f);thumbnail(b,f);return b};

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
 // The same line without a pointer: from one land to another, by name.
 function lineByName(){
  const box=make('details'),lands=places.filter(p=>groups.get(p.id)?.length).sort((a,b)=>a.title.localeCompare(b.title,undefined,{ignorePunctuation:true,sensitivity:'base'}));
  const pick=word=>{const l=make('label',t(word)),s=make('select');s.add(new Option('—',''));for(const p of lands)s.add(new Option(p.title,p.id));l.append(s);box.append(l);return s};
  box.className='by-name';box.append(make('summary',t('Or name both ends.')));
  const a=pick('From'),b=pick('To'),go=button(t('Draw the line'),()=>{
   const p=points.get(a.value),q=points.get(b.value);if(!p||!q||p===q)return;
   const along=d3.geoInterpolate(p,q);cancelZoom();[lon,lat]=along(.5);rad=1;draw();
   trail=Array.from({length:61},(_,i)=>along(i/60));finishLine();
  });
  a.onchange=b.onchange=()=>{go.disabled=!a.value||!b.value||a.value===b.value};go.disabled=true;box.append(go);return box;
 }
 function lineTask(){
  head(t('Draw a line'),'×',leave);
  const again=()=>{task='draw';trail=null;crossed=[];connections();layout()};
  if(task==='draw'){drawer.append(make('p',t('Draw across the globe.')),lineByName());return}
  const kept=crossed.filter(h=>!h.out),total=new Set(kept.flatMap(h=>h.films.map(f=>f.id))).size;
  drawer.append(make('p',kept.length?say('crossed',plural(kept.length,'land'),plural(total,'film')):t('Your line crossed no films.')));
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
   row(button(say('addLine',kept.length),()=>{
    const seen=new Set(gathered().map(f=>f.id)),take=[];
    for(const h of kept){const f=[h.films[h.at],...h.films].find(x=>!seen.has(x.id));if(f){seen.add(f.id);take.push([f,h.id])}}
    let got=0;undoable(plural(take.length,'film'),()=>{got=take.filter(([f,id])=>editor.globeCollect(f,id)).length});
    note='';task='';trail=null;crossed=[];refresh();announce(say('added',plural(got,'film'),got));
   },'filled'));
   drawer.append(grid);
  }
  row(button(t('Draw again'),again));
 }
 // ---- Connect (John, 28 Dec 2026): "draw and theme and thumbnail counterpositioning and a little notes section is all it needs" ----
 Object.assign(ui,{
  'Saved in this browser. Only you see these.':['Guardado en este navegador. Solo tú lo ves.','Salvo neste navegador. Só você vê.','Enregistrés dans ce navigateur. Personne d’autre ne les voit.'],
  'Side by side':['Una junto a otra','Lado a lado','Côte à côte'],Swap:['Intercambiar','Trocar de lado','Intervertir'],Notes:['Notas','Notas','Notes'],
  'These two share no topic on record.':['Estas dos no comparten ningún tema registrado.','Estes dois não têm nenhum tema registrado em comum.','Aucun thème en commun n’est indiqué pour ces deux films.'],
  'No topics are recorded for either film.':['No hay temas registrados para ninguna de las dos.','Não há temas registrados para nenhum dos dois.','Aucun thème n’est indiqué pour ces deux films.'],
  'Include my notes':['Incluir mis notas','Incluir minhas notas','Inclure mes notes'],
  'Topics in common':['Temas en común','Temas em comum','Thèmes communs'],'Panel width':['Ancho del panel','Largura do painel','Largeur du panneau'],'Drag to resize':['Arrastra para cambiar el ancho','Arraste para mudar a largura','Glissez pour modifier la largeur'],'See the stills side by side':['Ver los fotogramas lado a lado','Ver os fotogramas lado a lado','Voir les images côte à côte'],
  'Drag onto another still to change places.':['Arrástrala sobre otra para cambiarlas de lugar.','Arraste sobre outra para trocar de lugar.','Glissez cette image sur une autre pour les intervertir.'],
  Next:['Siguiente','Próximo','Suivant'],Added:['Añadida','Adicionado','Ajouté'],
  Undone:['Deshecho','Desfeito','Annulé'],Cleared:['Vaciado','Esvaziado','Effacé'],'Could not add':['No se pudo añadir','Não foi possível adicionar','Impossible d’ajouter'],
  'Close Playlist':['Cerrar Playlist','Fechar Playlist','Fermer la liste de lecture'],
  'Draw a line':['Trazar una línea','Traçar uma linha','Tracer une ligne'],
  'Press a name to add a film.':['Pulsa un nombre para añadir una película.','Toque num nome para adicionar um filme.','Choisissez un nom pour ajouter un film.'],
  'Or name both ends.':['O nombra los dos extremos.','Ou nomeie as duas pontas.','Ou indiquez les deux extrémités.'],From:['Desde','De','De'],To:['Hasta','Até','À'],
  'Draw the line':['Trazar la línea','Traçar a linha','Tracer la ligne']
 });

 const filmAt=f=>filmURL(f,store.current().pins[f.id]||refs(f)[0]?.id||'')+'&open=film';
 // Every filmmaker credited with the film, the one it was added by first. Three are named; the film's own page names the rest.
 // A labelled collaborator has a line of their own, so that a land or a year (after) never stands by the wrong name.
 function crewLinks(f,max=3,...after){
  const box=make('span'),all=team(f),own=all.filter(g=>!outside.has(g.record)),by=g=>link(g.maker,url('maker',g.record));box.className='crew';
  own.slice(0,max).forEach((g,n)=>box.append(n?', ':'',by(g)));
  if(own.length>max)box.append(' et al.');
  if(own.length)box.append(...after.splice(0));
  for(const g of all.slice(own.length)){const s=make('span');s.className='outside';s.append(by(g),collaborator(g),...after.splice(0));box.append(s)}
  return box;
 }
 function themeLinks(list,common=[],from=''){
  const box=make('p');
  for(const term of list){const a=button(word(term),()=>byTheme(term,from),'by-theme');a.dataset.hue=hues.get(term)||'';if(common.includes(term)){const m=make('mark');m.title=t('Topics in common');m.append(a);box.append(m)}else box.append(a)}
  return box;
 }
 // A theme pressed in Connect lists its films. The film chosen there is set beside the film whose theme was pressed, large.
 let nextTheme='',besideFilm='';
 function byTheme(term,from){
  if(composer.hidden){openGallery('',term);besideFilm=from;return}
  if(history.state?.connectionPage)nextTheme=[term,from];
  exitEditor();if(!nextTheme){openGallery('',term);besideFilm=from}
 }
 function setBeside(){
  const thread=store.activeThread(),items=gathered().map(f=>f.id),at=items.indexOf(besideFilm),last=items.length-1;
  if(at>=0&&at<last-1)store.reorderThread(thread.id,thread.items.indexOf(items[last]),thread.items.indexOf(besideFilm)+1);
  pairAt=at>=0&&at<last?at:last-1;
 }
 // The chosen films, two and two, edge to edge. A press sets the two large; dragging a still onto another, or the arrow keys,
 // changes places. Under each two, only the themes both films carry.
 function stills(items){
  const box=make('div');box.className='stills';
  for(let i=0;i<items.length;i+=2){
   for(const [n,f] of items.slice(i,i+2).entries())box.append(stillOf(f,items,i+n));
   const both=items[i+1]?shares(items[i],items[i+1]):[];
   if(items[i+1]&&!both.length)box.append(unshared(items[i],items[i+1]));
   if(both.length)box.append(Object.assign(themeLinks(both,[],items[i+1].id),{className:'theme-links common',title:t('Topics in common')}));
  }
  return box;
 }
 // Why a line is pale: no theme in common, or no theme recorded, which is another thing.
 function unshared(a,b){
  const bare=[a,b].filter(f=>!data(f).meta.t.length);
  return Object.assign(make('p',bare.length>1?t('No topics are recorded for either film.'):bare.length?say('bare',bare[0].title):t('These two share no topic on record.')),{className:'common'});
 }
 function stillOf(f,items,i){
  const cell=make('div'),art=button('',()=>{if(performance.now()-heldEnd>300&&items.length>1){pairAt=Math.min(i-i%2,items.length-2);openEditor(true)}}),words=make('div'),title=make('p');
  cell.className='still';cell.dataset.film=f.id;art.className='face-art';art.dataset.key='still|'+f.id;words.className='face-words';title.className='face-title';
  thumbnail(art,f);art.setAttribute('aria-label',f.title+' · '+t('See the stills side by side'));art.title=items.length>1?t('Drag onto another still to change places.'):f.title;
  title.append(link(f.title,filmAt(f)));
  const by=make('p');by.className='face-by';by.append(crewLinks(f));words.append(title,by);
  const x=button('×',()=>removeFilm(f),'remove');x.title=t('Remove')+' · '+f.title;x.setAttribute('aria-label',x.title);
  cell.append(art,words,x);if(items.length>1)movable(cell,art,f,items);return cell;
 }
 let heldEnd=-1e4;
 function swap(a,b){
  const thread=store.activeThread(),[x,y]=[thread.items.indexOf(a),thread.items.indexOf(b)].sort((p,q)=>p-q);if(x<0||x===y)return;
  undoable(t('Swap'),()=>{store.reorderThread(thread.id,x,y);if(y-1>x)store.reorderThread(thread.id,y-1,x)});
  refresh();announce(gathered().map(f=>f.title).join(' · '),true);
 }
 function movable(cell,art,f,items){
  art.setAttribute('aria-keyshortcuts','ArrowLeft ArrowRight');
  art.onkeydown=e=>{
   if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
   e.preventDefault();e.stopPropagation();const next=items[items.indexOf(f)+(e.key==='ArrowLeft'?-1:1)];if(next)swap(f.id,next.id);
  };
  // With a finger the page scrolls; there the two change places on the page of two.
  art.onpointerdown=e=>{
   if(e.button||e.pointerType==='touch')return;
   e.preventDefault();art.focus({preventScroll:true});art.setPointerCapture(e.pointerId);
   const from=[e.clientX,e.clientY];let over=null,on=false;
   art.onpointermove=e=>{
    const dx=e.clientX-from[0],dy=e.clientY-from[1];if(!on&&Math.hypot(dx,dy)<6)return;
    on=true;cell.classList.add('moving');art.style.translate=dx/scale+'px '+dy/scale+'px';
    const at=[...drawer.querySelectorAll('.still')].find(el=>{const q=el.getBoundingClientRect();return el!==cell&&e.clientX>q.left&&e.clientX<q.right&&e.clientY>q.top&&e.clientY<q.bottom});
    if(at!==over){over?.classList.remove('drop');over=at;over?.classList.add('drop')}
   };
   art.onpointerup=art.onpointercancel=e=>{
    art.onpointermove=art.onpointerup=art.onpointercancel=null;cell.classList.remove('moving');art.style.translate='';over?.classList.remove('drop');
    if(on)heldEnd=performance.now();if(e.type==='pointerup'&&on&&over)swap(f.id,over.dataset.film);
   };
  };
 }
 // Save and Clear are always there: under Connect, while a line is drawn, and on the page of two (John, 29 Dec 2026).
 function keepers(){
  const save=button('',()=>{
   if(!store.persist()){save.textContent=t('Could not save');return}
   save.title=t('Saved in this browser');marks();
  },'keep-save'),clear=button(t('Clear'),()=>{
   undoable(t('Clear'),()=>store.close());note='';withNotes=false;task='';trail=null;crossed=[];exitEditor();refresh();toHeading();announce(t('Cleared'),true);
  },'keep-clear');
  const marks=()=>{
   const any=!!store.current().items.length,kept=any&&store.saved(store.current().id)&&!store.dirty();
   save.textContent=kept?savedMark():t('Save');save.disabled=!any||kept;clear.disabled=!any;
  };
  keepMarks=keepMarks.filter(([el])=>el.isConnected);keepMarks.push([save,marks]);marks();return [save,clear];
 }
 // ---- The two frames that wait for films (1 Jan 2027) ----
 // A frame pressed is a search for its film. A film chosen for the second frame alone stays there, and the next goes before it.
 let second=false,asking=null,withNotes=false;
 function collect(f,land){
  const got=land?editor.globeCollect(f,land):store.add(f);
  if(got&&second&&gathered().length===2){const thread=store.activeThread();store.reorderThread(thread.id,thread.items.indexOf(f.id),0);second=false}
  return got;
 }
 function openFrame(n,says){
  const cell=make('div'),words=says?t('Press a name to add a film.'):'',b=button(words,()=>findFilm(cell,n));
  cell.className='open-frame';b.dataset.key='frame-'+n;b.setAttribute('aria-label',words?words+' '+t('Search'):t('Add a film'));
  // Typing on a frame begins its search with what is typed.
  b.onkeydown=e=>{if(e.key.length===1&&e.key!==' '&&!e.ctrlKey&&!e.metaKey&&!e.altKey)b.click()};
  cell.append(b);return cell;
 }
 function findFilm(cell,n){
  asking?.();
  const frame=cell.firstChild,box=cell.parentNode,field=make('input'),total=make('p'),list=make('div'),hits=make('div');
  field.type='search';field.placeholder=t('Films')+', '+t('Filmmakers').toLowerCase()+', '+t('Lands').toLowerCase();field.setAttribute('aria-label',t('Add a film'));
  hits.className='frame-hits';total.className='total';total.setAttribute('role','status');list.className='results';hits.append(total,list);
  asking=()=>{asking=null;cell.replaceChildren(frame);hits.remove();box.onkeydown=null;frame.focus({preventScroll:true})};
  const choose=(f,from)=>{
   // A film found by one of its lands stands on that land.
   const land=refs(f).find(a=>nearness(a.name,field.value)<6)||refs(f)[0],was=from.getBoundingClientRect();
   if(!undoable(t('Added')+' · '+f.title,()=>collect(f,land?.id))){announce(t('Could not add'));return}
   if(gathered().length===1)second=n===1;
   note='';refresh();announce(t('Added')+' · '+f.title,true);
   const art=[...drawer.querySelectorAll('.still')].find(el=>el.dataset.film===f.id)?.querySelector('.face-art');travel(art,was);art?.focus({preventScroll:true});
   if(narrow)art?.scrollIntoView({block:'center'});
  };
  const show=()=>{
   const text=field.value,have=new Set(gathered().map(workOf));list.replaceChildren();total.textContent='';if(!text.trim())return;
   const rows=oneEach(hitsFor(text).filter(f=>filmKeys.has(f.film)&&!have.has(workOf(f)))).map(x=>({...x,near:nearness(x.f.title,text)}))
    .sort((a,b)=>a.near-b.near||a.f.title.localeCompare(b.f.title,undefined,{ignorePunctuation:true,sensitivity:'base'}));
   total.textContent=rows.length?plural(rows.length,'film'):t('No matches');
   let start=0;
   (function more(){
    list.querySelector('.more')?.remove();const at=start;
    for(const {f,makers} of rows.slice(at,start+=24)){
     const b=button('',()=>choose(f,b.firstChild),'hit'),label=make('span',f.title);
     thumbnail(b,f,true);label.append(make('small',[makers.join(', '),f.year].filter(Boolean).join(' · ')));b.append(label);list.append(b);
    }
    if(start<rows.length)list.append(button(t('More')+' ↓',more,'more'));
    if(at)list.children[at]?.focus({preventScroll:true});
   })();
  };
  field.oninput=()=>{clearTimeout(debounce);if(field.value)debounce=setTimeout(show,100);else asking?.()};
  field.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();clearTimeout(debounce);show();list.querySelector('.hit')?.click()}};
  cell.replaceChildren(field);box.insertBefore(hits,box.querySelector('p.theme-links'));arrows(box,field,list);field.focus({preventScroll:true});
  if(narrow)cell.scrollIntoView({block:'start'});
 }
 let keepMarks=[];
 store.subscribe(()=>{for(const [el,marks] of keepMarks)if(el.isConnected)marks()});
 // One field for whatever the reader wants to keep. It is saved in this browser as it is typed.
 function notes(){
  const label=make('label'),field=make('textarea');field.placeholder=t('Notes');field.setAttribute('aria-label',t('Notes'));label.className='notes';field.rows=3;field.maxLength=NOTES;field.value=store.current().note;
  field.oninput=()=>{store.note(field.value);grow(field)};label.append(field);requestAnimationFrame(()=>grow(field));return label;
 }
 const NOTES=1200;
 // A poster, a 4:3 still or a strip wider than 2:1 is shown whole, on the page's own ground; a wide still fills its half as before.
 // YouTube's 4:3 pictures carry black bars above and below the film, and stay cropped to it.
 function wholeStill(art){
  const img=art.querySelector('img');
  if(img)img.onload=()=>{
   const r=img.naturalWidth/img.naturalHeight,box=art.clientWidth/art.clientHeight;
   // Where the frame already has nearly the picture's shape, there is next to nothing to lose.
   art.classList.toggle('whole',Math.min(r/box,box/r)<.95&&(r>2||r<1.45&&!(Math.abs(r-4/3)<.02&&/ytimg|youtube/.test(img.src))));
  };
 }
 function paintPair(){
  const items=gathered();if(composer.hidden)return;if(items.length<2){exitEditor();return}
  pairAt=Math.max(0,Math.min(pairAt,items.length-2));
  const [a,b]=[items[pairAt],items[pairAt+1]],body=make('div'),top=make('div'),faces=make('div'),both=shares(a,b);
  body.className='pair-body';top.className='pair-head';faces.className='faces';
  top.append(button('← '+t('Playlist'),exitEditor,'pair-back'),button(t('Swap'),()=>swap(a.id,b.id),'pair-swap'),...keepers());
  if(items.length>2){
   const step=n=>{pairAt+=n;paintPair();composer.querySelector(n<0?'.prev':'.next')?.focus({preventScroll:true})},prev=button('',()=>step(-1),'prev'),next=button('',()=>step(1),'next'),bar=make('div');
   prev.setAttribute('aria-label',t('Previous film'));next.setAttribute('aria-label',t('Next film'));prev.disabled=!pairAt;next.disabled=pairAt>=items.length-2;bar.className='pair-steps';bar.append(prev,next);top.append(bar);
  }
  for(const f of [a,b]){
   const cell=make('div'),art=link('',filmAt(f)),words=make('div'),title=make('p'),by=make('p'),own=data(f).meta.t;cell.className='face';cell.dataset.film=f.id;art.className='face-art';art.tabIndex=-1;art.setAttribute('aria-hidden','true');
   thumbnail(art,f);wholeStill(art);words.className='face-words';title.className='face-title';title.append(link(f.title,filmAt(f)));by.className='face-by';by.append(crewLinks(f,3,f.year?' · '+f.year:''));
   words.append(title,by);
   // Each film's themes, the ones both carry first and marked. A press lists the films of that theme, to set another beside these.
   if(own.length)words.append(Object.assign(themeLinks([...both,...own.filter(v=>!both.includes(v))],both,f.id),{className:'theme-links'}));
   cell.append(art,words);faces.append(cell);
  }
  body.append(faces);if(!both.length)body.append(unshared(a,b));
  // Words written under an earlier Connect, where each join had its own, are still shown.
  for(const edge of store.current().links)if([edge.source,edge.target].every(id=>id===a.id||id===b.id)&&!joinParts(edge.label).every(p=>'slmay'.includes(p[0])))body.append(Object.assign(make('p',edge.label),{className:'common'}));
  body.append(notes(),top);
  composer.setAttribute('aria-label',t('Side by side'));composer.replaceChildren(body);
 }
 // ---- A programme given to someone else (27 Dec 2026; the words and the lands, 1 Jan 2027) ----
 // ?p= carries its films, with no server: a letter (r, to be read), then for each film a dot, three characters for its
 // filmmaker, three for its number, and the id of its land. The words (title, notes, what joins the films) travel after the #,
 // which browsers send to no server; the reader's notes only when asked. Links made before 1 January carry a place in the
 // filmmaker's list of lands instead of the land's id, and the words in ?p= itself; they still open.
 // A shared theme travels as a theme and is said again in the language of whoever opens it.
 const joinCodes=new Map(['Shared theme','Shared themes','Language','Same filmmaker','Same affiliation','Same year'].flatMap(k=>[k,...ui[k]].map(v=>[v,{Shared:'s',Language:'l'}[k.split(' ')[0]]||{filmmaker:'m',affiliation:'a',year:'y'}[k.split(' ')[1]]])).concat([['Le même cinéaste','m'],['La même affiliation','a'],['La même année','y']]));   // and the French of before 1 Jan 2027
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
 const ownWords=c=>c.note.trim()||c.links.some(l=>joinParts(l.label).some(p=>p[0]==='w'));
 function pack(items,c,noted){
  const digits=n=>Number(n).toString(36).padStart(3,'0'),at=new Map(items.map((f,i)=>[f.id,i]));
  const films=items.map(f=>'.'+digits(f.record.slice(4))+digits(f.film.slice(5))+(c.pins[f.id]||refs(f)[0]?.id||'')).join('');
  if(!/^(\.[0-9a-z]{6}([A-Z][\w-]*)?)+$/.test(films)||films.length>7500)return '';   // longer, and some servers and mail programs cut the address
  const ties=c.links.filter(l=>at.has(l.source)&&at.has(l.target)).map(l=>[at.get(l.source),at.get(l.target),...joinParts(l.label).filter(p=>noted||p[0]!=='w')]).filter(v=>v.length>2);
  const words=[store.title(c),noted?c.note.trim():'','',ties];while(words.length&&!words.at(-1).length)words.pop();
  const link=new URL(base.href);link.search='?menu=collection&p=r'+films;
  if(words.length)link.hash='words='+btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(words)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  return link.href;
 }
 const nothing=broken=>({broken,title:'',note:'',question:'',items:[],links:[],pins:{},thread:{items:[]},skipped:0});
 function unpack(sent,said){
  try{
   const [,kind,films,within='']=sent.match(/^([ra])((?:[0-9a-z]{7})+|(?:\.[0-9a-z]{6}(?:[A-Z][\w-]*)?)+)(?:\.([\w-]*))?$/),text=said||within,old=films[0]!=='.';
   const words=text?JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(text.replace(/-/g,'+').replace(/_/g,'/')),x=>x.charCodeAt(0)))):[];
   if(!Array.isArray(words))return null;
   const now=id=>window.AtlasIds?.resolve?.(id)||id,number=v=>String(parseInt(v,36)).padStart(4,'0'),say=(v,n)=>typeof v==='string'?v.slice(0,n):'';
   const list=(old?films.match(/.{7}/g):films.slice(1).split('.')).slice(0,1000).map(v=>{
    const record=now('DIR-'+number(v.slice(0,3))),film=now('FILM-'+number(v.slice(3,6))),f=byID.get('film:'+record+':'+film)||index.films.find(x=>x.film===film);
    if(!f)return;
    const own=refs(f),land=AtlasCatalogue.landById(v.slice(6))?.id;
    return {f,land:((old?own[parseInt(v[6],36)]:own.find(a=>a.id===land))||own[0])?.id};
   }),kept=[...new Map(list.filter(Boolean).map(x=>[x.f.id,x])).values()];
   const links=(Array.isArray(words[3])?words[3]:[]).slice(0,400).flatMap(([a,b,...parts],i)=>{
    const from=list[a]?.f,to=list[b]?.f,label=joinWords(parts.filter(p=>typeof p==='string'&&p.length>1));
    return from&&to&&from!==to&&label?[{id:'sent-'+i,source:from.id,target:to.id,label,kind:'interpretation'}]:[];
   });
   const ids=kept.map(x=>x.f.id);
   return {...nothing(false),kind,title:say(words[0],120),note:say(words[1],NOTES),question:say(words[2],300),items:kept.map(x=>x.f),links,
    pins:Object.fromEntries(kept.filter(x=>x.land).map(x=>[x.f.id,x.land])),thread:{items:ids},skipped:list.filter(x=>!x).length};
  }catch{return null}
 }
 // What the address holds is read, not mixed with the reader's own films until they ask.
 function receive(share,sent,said){
  shown=null;
  if(share){
   if(!arrivedWith){shown=nothing(true);return}
   const c=arrivedWith,thread=c.threads.find(x=>x.id===c.activeThread)||c.threads[0];
   shown={...c,broken:false,title:store.title(c),thread,skipped:c.items.filter(x=>x.type==='film'&&!byID.has(x.id)).length};return;
  }
  if(sent)shown=unpack(sent,said)||nothing(true);
 }
 function takeShown(){
  const c=shown,mine=store.current().note.trim();
  undoable(t('Added'),()=>{
   for(const f of programItems(c,c.thread))collect(f,c.pins[f.id]||refs(f)[0]?.id);
   store.note([mine,c.question,c.title,c.note].map(v=>(v||'').trim()).filter((v,i,all)=>v&&all.indexOf(v)===i).join('\n').slice(0,NOTES));
  });
  navigate('?menu=collection',true);
 }
 // Films someone sent, as something to read: no tools, only the way to keep them and the way out.
 function readShown(){
  const c=shown,items=programItems(c,c.thread),part=(tag,words,cls)=>{const el=make(tag,words);if(cls)el.className=cls;drawer.append(el);return el};
  drawer.replaceChildren();drawer.dataset.task='read';
  part('h2',c.broken?t('This link could not be read.'):c.title||t('Playlist'),'sent-title');
  if(c.note.trim())part('p',c.note.trim(),'lede');
  if(c.question)part('p',c.question,'asked').prepend(make('small',t('Question')));
  if(c.skipped)part('p',say('skipped',c.skipped),'note');
  const ways=row();ways.classList.add('sent-ways');
  if(items.length)ways.append(button(t('Make it yours'),takeShown,'filled'));
  ways.append(link(t('Back to the Atlas'),'./'));
  const list=make('ol');list.className='sent';drawer.append(list);
  items.forEach((f,i)=>{
   const {description,watch}=data(f),id=c.pins[f.id]||refs(f)[0]?.id,li=make('li'),art=link('',filmURL(f,id)),title=make('h3'),by=make('p'),facts=make('p',inFacts(description));
   li.dataset.film=f.id;art.className='sent-still';art.setAttribute('aria-label',f.title);thumbnail(art,f);
   title.append(make('small',String(i+1)),' ',link(f.title,filmURL(f,id)));
   const land=id?link('',url('land',id)):'',aside=outside.has(f.record);if(id)name(land,landName(id));
   by.append(crewLinks(f,Infinity,...id&&!aside?[' · ',land]:[]));
   // The land a film reached by a collaborator stands on is the film's, not theirs.
   if(id&&aside)facts.prepend(land,facts.textContent?' · ':'');
   facts.className='note';li.append(art,title,by,facts);
   if(watch&&safe(watch.url))li.append(Object.assign(external(watchLabel(watch)+' ↗︎',watch.url),{className:'sent-watch'}));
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
 async function give(link,b,after){
  if(!link){b.textContent=t('Could not create link');return}
  try{await navigator.clipboard.writeText(link);b.textContent='✓ '+t('Link copied')}
  catch{
   const box=drawer.querySelector('input[readonly]')||make('input');
   box.readOnly=true;box.value=link;box.setAttribute('aria-label',t('Share'));after.after(box);box.select();
  }
 }
 // A press redraws the panel: the keyboard and the screen reader stay on the same control, or go to the panel's heading.
 function connections(){
  const on=root.activeElement,box=on&&[drawer,composer].find(el=>el.contains(on)),key=el=>el.tagName+'|'+(el.dataset.key||(el.getAttribute('aria-label')||el.textContent)),was=box&&key(on);
  drawConnections();
  if(!box||on.isConnected||root.activeElement&&root.activeElement!==on)return;
  const same=[...box.querySelectorAll('button,a,select')].find(el=>key(el)===was&&!el.disabled&&!el.hidden);
  if(same)same.focus({preventScroll:true});else if(box===drawer)toHeading();
 }
 function drawConnections(){
  asking=null;
  if(shown){readShown();return}
  paintPair();
  const items=gathered(),keep=drawer.dataset.task===task?drawer.scrollTop:0;
  drawer.replaceChildren();drawer.dataset.task=task;
  frame.classList.toggle('drawing',task==='draw');
  if(task){lineTask();row(...keepers()).classList.add('connect-foot');drawer.scrollTop=keep;return}
  head(t('Playlist'),'×',leaveConnect);
  if(!items.length)drawer.append(Object.assign(make('p',t('How can films encounter each other?')),{className:'lede'}));
  const theme=themeMenu('',v=>{theme.value='';openGallery('',v)});
  // 1 Jan 2027 (John): "Draw a line" is gone from Connect, and the empty frame says "Press a name to add a film."
  row(theme).classList.add('connect-ways');
  if(note)drawer.append(Object.assign(make('p',note),{className:'note said'}));
  // Two frames wait for two films. The next one to be filled says how (John, 30 Dec 2026: "a simple way to use atlas and add").
  const box=stills(items);if(items.length!==1)second=false;
  if(second)box.prepend(openFrame(0,true));else for(let n=items.length;n<2;n++)box.append(openFrame(n,n===items.length));
  // One film alone shows its themes: a press lists the films that share one.
  if(items.length===1&&data(items[0]).meta.t.length)box.append(Object.assign(themeLinks(data(items[0]).meta.t,[],items[0].id),{className:'theme-links'}));
  drawer.append(box);
  if(items.length>1)row(button(t('See the stills side by side')+' →',()=>openEditor(true),'see-two'));
  if(items.length)drawer.append(notes());
  else{
   // What was saved in this browser is listed while Connect is empty; a press opens it.
   const here=store.current().id,rows=store.programmes().filter(c=>c.id!==here).reverse();
   if(rows.length){
    const box=make('div',t('Saved in this browser. Only you see these.'));box.className='saved';
    for(const c of rows){const first=c.items.find(x=>x.type==='film')?.title||'';box.append(button(store.title(c)||(first+(c.items.length>1?' + '+(c.items.length-1):'')),()=>{store.activate(c.id);note='';refresh();toHeading()}))}
    drawer.append(box);
   }
  }
  const foot=row();foot.classList.add('connect-foot');
  const [save,clear]=keepers();foot.append(save);
  if(items.length>1){
   // The notes go with the link only if the reader says so.
   const share=button(t('Share'),()=>give(pack(items,store.current(),withNotes&&!!ownWords(store.current())),share,foot)),ask=make('label',t('Include my notes')),tick=make('input');
   tick.type='checkbox';tick.checked=withNotes;tick.onchange=()=>{withNotes=tick.checked;marks()};
   ask.className='with-notes';ask.prepend(tick);foot.append(share,ask);
   // A link already copied says so until something changes.
   const marks=()=>{ask.hidden=!ownWords(store.current());share.textContent=t('Share');drawer.querySelector('input[readonly]')?.remove()};keepMarks.push([ask,marks]);marks();
  }
  undoButton.hidden=!removal;undoButton.textContent=t('Undo');if(removal){undoButton.title=t('Undo')+' · '+removal.words;foot.append(undoButton)}
  foot.append(clear);
  drawer.scrollTop=keep;
 }
 // The genres on the menus: those of five films or more, A to Z, and the one in force (2 Jan 2027).
 let genreCount=null;
 function genresShown(){
  if(!genreCount){genreCount=new Map();const met=new Set();for(const f of index.films){if(met.has(f.film))continue;met.add(f.film);for(const g of editor.globeMetadata(f)?.g||[])genreCount.set(g,(genreCount.get(g)||0)+1)}}
  return [...genreCount].filter(([g,n])=>n>=5||g===params.get('form')).map(([g])=>g).sort();
 }
 function filters(){
  const top=make('div');top.className='drawerTop';top.append(make('h2',t('Filters')),button('×',back,'close'));drawer.append(top);
  const form=make('form');
  const opts=[
   ['period',t('Years'),t('All years'),new Set(index.films.map(f=>f.year&&Math.floor(Number(f.year)/20)*20).filter(y=>y>1800))],
   ['language',t('Language'),t('All languages'),new Set(index.films.flatMap(f=>data(f).meta.l))],
   ['form',t('Genre'),t('All genres'),new Set(genresShown())],
   ['length',t('Length'),t('All lengths'),new Set(index.films.map(f=>data(f).meta.n).filter(Boolean))],
   ['theme',t('Topic'),t('All topics'),new Set(index.byTheme.keys())]
  ];
  // Each choice changes the globe at once (John, 20 Dec 2026): the drawer stays open, the camera stays where it is, and
  // the address is replaced, not added to, so Back leaves the filters in one step. Nothing waits for a button.
  const one=filter.length===1?filter[0]:'';
  const chosenNow=()=>{const q=choices();for(const [key,val] of new FormData(form))if(key!=='theme')val?q.set(key,val):q.delete(key);else if(val!==one)setThemes(q,val?[val]:[]);return q};
  const apply=(q,focus)=>{
   q.set('menu','more');remember();history.replaceState({...history.state,camera:camera()},'','?'+q);route();
   (focus?drawer.querySelector('select[name="'+focus+'"]'):drawer.querySelector('select'))?.focus();
  };
  let chosen=0;
  for(const [key,title,every,values] of opts){
   const wrap=make('label'),el=make('select');el.name=key;el.setAttribute('aria-label',title);el.add(new Option(every,''));
   // Topics stand under their five families, as in the Playlist's own menu, A to Z within each.
   if(key==='theme')for(const [group,themes] of Object.entries(ATLAS_THEMES_1103.families)){
    const opt=make('optgroup');opt.label=familyWord(group);
    for(const v of themes.filter(v=>values.delete(v)).sort((a,b)=>word(a).localeCompare(word(b),AtlasI18n.get())))opt.append(new Option(word(v),v));
    if(opt.children.length)el.append(opt);
   }
   for(const val of [...values].sort())el.add(new Option(key==='period'?val+'–'+(val+19):word(val),val));
   el.value=key==='theme'?one:params.get(key)||'';el.onchange=()=>apply(chosenNow(),key);
   // once a value is chosen the box shows only the value, so its name sits above it
   if(el.value){wrap.className='on';chosen++}
   wrap.append(make('span',title),el);form.append(wrap);
  }
  const n=initial?new Set(filmKeys.values()).size:nWorks(films);
  const submit=make('button',num(n)+' '+nouns.film[tongue()].split('|')[n===1?0:1]+' →');submit.disabled=!n;
  // What the menus do not show (a land, a filmmaker, a year, several themes) is named above the count, with its own ×.
  const rest=view?(view.limits.length?view.limits:[{key:view.kind,v:view.id,name:view.name}]).filter(l=>l.key==='themes'?!one:['land','maker','year'].includes(l.key)):[];
  if(rest.length){const line=make('p');line.className='view-facts';line.append(...limitButtons(rest,apply));form.append(line)}
  if(chosen||rest.length){const clear=button(t('Clear'),()=>apply(new URLSearchParams()),'clear-filters');clear.type='button';form.append(clear)}
  form.append(submit);
  form.onsubmit=e=>{e.preventDefault();const q=chosenNow();if(q.size)navigate(q);else location.assign('indexes.html#films')};
  drawer.append(form);
 }
 function localize(){
  all('[data-text]').forEach(el=>el.textContent=t(el.dataset.text));$('.source span').nextSibling.data=colon();
  $('.prev').setAttribute('aria-label',t('Previous film'));$('.next').setAttribute('aria-label',t('Next film'));
  $('.lang select').value=AtlasI18n.get();$('.lang span').textContent=AtlasI18n.get().toUpperCase();
  // The film count, back at the top of the Atlas (John, 19 Dec 2026): the Atlas's one count of films, as on the Index, and a way into it.
  $('.count').textContent=num(new Set(filmKeys.values()).size)+' '+nouns.film[tongue()].split('|')[1];
  for(const [at,words] of [['.search','Search'],['.lang select','Interface language'],['.menu','Menu'],['.minus','Zoom out'],['.plus','Zoom in']])$('.bar '+at+',.controls '+at).setAttribute('aria-label',t(words));
  lights();southLabel();$('.help').title=t('How the map works');$('.help').setAttribute('aria-label',$('.help').title);
  const families=$('#families');families.replaceChildren();
  const genre=params.get('form')||'';
  const to=q=>q.size?'?'+q:'./';
  // Themes and Genres (30 and 31 Dec 2026), the same on every screen: the families are a line of words, and the themes of the
  // one pressed lie beneath it. A family changes when it is pressed or reached by the arrow keys, never by pointing alone.
  const fams=make('div');fams.className='fams';fams.setAttribute('role','tablist');fams.setAttribute('aria-label',t('Topics and Genres'));
  const parts=make('div');parts.className='parts';families.append(fams,parts);
  if(view&&(view.limits.length||!['land','maker'].includes(view.kind)))families.append(link(t('Clear filters')+' ×','./'));
  const family=(name,hue,links)=>{
   const b=make('button',name),part=make('div');b.type='button';b.setAttribute('role','tab');b.dataset.hue=part.dataset.hue=hue;part.className='part';part.setAttribute('role','tabpanel');part.setAttribute('aria-label',name);
   b.onclick=()=>pickPart(b);
   b.onkeydown=e=>{const step={ArrowRight:1,ArrowLeft:-1}[e.key];if(!step)return;e.preventDefault();const list=[...fams.children],to=list[(list.indexOf(b)+step+list.length)%list.length];pickPart(to);to.focus()};
   part.append(...links);fams.append(b);parts.append(part);
  };
  // The choice in force is marked, and pressing it takes it off.
  const choice=(v,on,to)=>{const a=link(word(v)+(on?' ×':''),to);if(on){a.setAttribute('aria-current','true');a.setAttribute('aria-label',t('Remove')+' · '+word(v))}return a};
  // A theme keeps the genre, the land, the language and whatever else is chosen, and a genre keeps the theme, so "Land · Documentary" is two presses.
  for(const [group,themes] of Object.entries(ATLAS_THEMES_1103.families))
   family(familyWord(group),HUES[group]||'',themes.map(v=>{const on=filter.includes(v);return choice(v,on,to(setThemes(choices(),on?filter.filter(x=>x!==v):[v])))}));
  // Genre (John, 19 Dec 2026): the forms films are filed under; films with no form recorded are in no genre. The form alone is
  // read here: a film's whole record is read when it is opened (27 Dec 2026).
  const forms=genresShown();
  if(forms.length)family(t('Genre'),'',forms.map(v=>{const q=choices();v===genre?q.delete('form'):q.set('form',v);return choice(v,v===genre,to(q))}));
  if(mode==='collection'&&!shown)for(const a of families.querySelectorAll('a')){
   const dest=new URL(a.href);dest.searchParams.set('menu','collection');a.href=dest.href;
  }
  // The globe's other filters (period, language, form, length), one press from the themes list since they left the menu (19 Dec 2026).
  else{const q=choices();q.set('menu','more');
   const more=link(t('More filters')+' →','?'+q);more.className='more-filters';families.append(more)}
  pickPart(fams.children[Math.max(0,[...parts.children].findIndex(d=>d.querySelector('[aria-current]')))]);
  map.setAttribute('aria-label',t('Globe'));grip.setAttribute('aria-label',t('Panel width'));grip.title=t('Drag to resize');
  $('.filter span').textContent=[term,genre&&word(genre)].filter(Boolean).join(' · ')||t('Topics and Genres');leadParts();
  for(const n of soon){n.el.firstChild.textContent=t(n.name);n.el.lastChild.textContent=t('Under construction')}
  readerPlay.textContent=t('Play this topic');readerPlay.title=t('One still from each land, in silence.');readerEnd.textContent=t('End');roomPlay.textContent=t('Show in a room');roomPlay.title=t('Full screen and silent. One topic follows another until you end it.');
  tally();
 }
 function pickPart(b){
  if(!b)return;const list=[...b.parentNode.children],at=list.indexOf(b);
  list.forEach((x,n)=>{x.setAttribute('aria-selected',n===at);x.tabIndex=n===at?0:-1});
  all('#families .part').forEach((d,n)=>d.classList.toggle('on',n===at));giveWay();
 }
 // On a wide screen the families begin just right of the button and keep to one line: where a language's names are long, or
 // the screen is not wide, they stand closer, then a little smaller (never under 16). On a phone they wrap.
 function leadParts(){
  const fams=$('.fams');if(!fams)return;
  fams.style.removeProperty('--fam');fams.style.removeProperty('column-gap');
  if(narrow)return;
  const lead=$('.filter').offsetWidth+34,kids=[...fams.children],gaps=kids.length-1,room=fams.clientWidth-lead,width=()=>kids.reduce((n,k)=>n+k.offsetWidth,0);
  $('#families').style.setProperty('--lead',lead+'px');
  if(!width())return;
  fams.style.columnGap=Math.max(12,Math.min(30,Math.floor((room-width())/gaps)))+'px';
  for(let size=24;fams.offsetHeight>54&&size>16;){size-=.5;fams.style.setProperty('--fam',size+'px')}
 }
 function popup(b){
  for(const toggle of all('[aria-controls]')){
   const box=root.getElementById(toggle.getAttribute('aria-controls'));
   box.hidden=toggle!==b||!box.hidden;toggle.setAttribute('aria-expanded',!box.hidden);
  }
  leadParts();giveWay();schedule();
 }
 // While Themes and Genres is open on a wide screen, the panel stands below it, so the still is never under the menu.
 function giveWay(){
  const menu=$('#families'),panel=article.hidden?drawer:article;
  frame.style.setProperty('--give',(menu.hidden||narrow?0:Math.max(0,menu.offsetTop+menu.offsetHeight-panel.offsetTop))+'px');
 }
 function navigate(dest,preserve=false,credit=null){
  const q=new URLSearchParams(dest);history.replaceState({...history.state,from:placeOf(root.activeElement)},'');remember();
  if(q.get('menu')==='collection'&&mode!=='collection')entrance=mode?'':location.search;
  history.pushState({atlasStep:true,camera:preserve?camera():null,credit:credit||(preserve&&!q.has('film')?current()?.f.id:null)},'',q.size?'?'+q:base.href);
  route();
 }
 // A view that opens or closes keeps the keyboard's place: back where it was opened from, else the same control, else the new view's heading.
 const wordsOf=el=>el.getAttribute('aria-label')||el.textContent,seen=el=>!!el?.getClientRects().length&&getComputedStyle(el).visibility==='visible';
 function placeOf(el){
  if(!el)return null;
  const box=el.closest('.popup');if(box)return {at:'[aria-controls='+box.id+']'};
  return el.dataset.land?{land:el.dataset.land}:{at:el.localName+(el.classList[0]?'.'+CSS.escape(el.classList[0]):''),words:wordsOf(el)};
 }
 function keepPlace(held){
  if(!held||mode==='collection'||seen(root.activeElement))return false;
  const find=p=>{
   if(p?.land){stepAt=p.land;layout();return places.find(q=>q.id===p.land)?.el}
   return p&&all(p.at).find(el=>seen(el)&&(!p.words||wordsOf(el)===p.words));
  };
  const to=[find(history.state?.from),find(held)].find(seen);
  (to||[reading?'.play':'.drawer select','.view-name a','h1 a','.drawer button'].map($).find(seen))?.focus({preventScroll:true});
  return !to;
 }
 // What changed is said once to a screen reader, when the reader changed it: never at the turns of the seven.
 const heard=make('p');heard.className='heard';heard.setAttribute('role','status');root.append(heard);let toldView='';
 const tell=words=>{heard.textContent=words};
 function back(){if(history.state?.atlasStep)history.back();else navigate('')}
 // Leaving Connect goes to the view it was opened from, however many steps were taken inside it, and never to Connect again.
 let entrance='';
 function leaveConnect(){navigate(entrance,true)}
 function route(at){
  const held=placeOf(root.activeElement);
  frame.classList.remove('drawing');besideFilm='';asking=null;withNotes=false;
  galleryLand='';markCards=null;gallery.remove();gallery.replaceChildren();hideEditor();originPage='';stepAt='';feedback.textContent='';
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
  const said=params.has('p')&&new URLSearchParams(location.hash.slice(1)).get('words')||'';   // the words sent with ?p=
  const address=base.href+(params.size?'?'+params:'')+(said?'#words='+said:share);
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
  term=filter.map(word).join(' · ');scope='';groups=allGroups;playing=false;
  let pool=index.films;
  if(term)pool=pool.filter(f=>filter.every(t=>data(f).meta.t.includes(t)));
  for(const [key,field] of [['language','l'],['form','g'],['length','n']]){
   const val=params.get(key);if(!val)continue;
   pool=pool.filter(f=>[data(f).meta[field]].flat().includes(val));scope=word(val);
  }
  if(params.has('period')){const y=Number(params.get('period'));pool=pool.filter(f=>+f.year>=y&&+f.year<y+20);scope=String(y)}
  pool=takeYear(pool);
  if(pool!==index.films)groups=groupByLand(pool);
  // Connect keeps every name on the globe. Only cited films carry a still.
  task='';trail=null;crossed=[];inking=null;note='';
  receive(mode==='collection'?share:'',params.get('p'),said);
  if(adding.length)addSent(adding);
  gatherCited();
  frame.classList.toggle('connect',mode==='collection');if(paintLand){paintLand.look.shade=.55;paintLand.look.sea=mode==='collection'?.7:1}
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
  playing=reading&&(room||!motion.matches);  // the Programme waits for a press (1 Jan 2027); a topic the reader plays goes on by itself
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
   if(mode==='find')search();
   else if(mode==='more'||mode==='theme')filters();
   else if(mode==='collection')connections();
   else if(mode==='films')filmList();
   else if(view)drawer.append(...viewHead());
   else drawer.append(make('h2',t('No matches')),button('← Atlas',()=>navigate('')));
  }
  $('.wall-open').hidden=!!mode||initial||reading||films.length<2;showWall();
  layout();schedule();titleNow();
  if(mode==='collection'&&params.get('open')==='connection'){
   if(!shown&&gathered().length>1)openEditor();
   else{
    params.delete('open');const url=new URL(location.href);url.searchParams.delete('open');
    history.replaceState({...history.state,connectionPage:false},'',url);
   }
  }
  if(narrow&&mode&&mode!=='collection')frame.scrollTo({top:Math.max(0,mapEnd()-(mode==='find'?6:mapH*.45))});   // Search: the field and the first results, with room for a keyboard

  const headed=keepPlace(held),words=mode||reading?'':initial?t('Programme'):view?view.name+' · '+plural(nWorks(films),'film'):current()?.f.title||'';
  tell(held&&!headed&&words!==toldView?words:'');toldView=words;
  if(at)lists().forEach((el,n)=>{
   for(let more;el.scrollHeight-el.clientHeight<at[n]&&(more=el.querySelector('.more:not([hidden])'));)more.click();
   if(at[n])el.scrollTop=at[n];
  });
  remember();
 }
 // Themes and Genres, the menu and the help close when the keyboard goes on to something else.
 root.addEventListener('focusin',e=>{
  const open=$('.popup:not([hidden])');
  if(open&&e.target.matches(':focus-visible')&&!open.contains(e.target)&&e.target.getAttribute('aria-controls')!==open.id)popup();
 });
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
    if(labels.contains(a)||!mode&&!a.closest('#families')&&dest.searchParams.size===1&&landNow()&&dest.searchParams.get('land')===landNow()){e.preventDefault();openLand(a.dataset.land||landNow());return}
    e.preventDefault();if(detailsURL&&!mode&&a.getAttribute('href')===detailsURL){showDetails(detailsURL);return}
    navigate(dest.search,mode==='collection'&&dest.searchParams.get('menu')==='collection'||!!dest.searchParams.get('film')||dest.searchParams.has('map')||!!year&&dest.searchParams.has('year'));return;
   }
  }
  if(e.target.closest('.popup'))return;
  const toggle=e.target.closest('[aria-controls]');
  if(toggle||$('.popup:not([hidden])'))popup(toggle);
 });
 function keys(e){
  if(e.ctrlKey||e.altKey||e.metaKey)return;
  if(e.key==='Escape'){
   e.stopImmediatePropagation();const b=$('[aria-expanded=true]:not(.about-film)'),field=root.activeElement;
   if(mode==='collection'&&field?.matches('.notes textarea')){field.blur();return}
   if(asking){asking();return}
   if(mode==='collection'&&field?.type==='search'&&field.value){field.value='';field.dispatchEvent(new Event('input'));return}
   if(!composer.hidden)exitEditor();
   else if(b){popup();b.focus()}
   else if(mode==='collection'&&full){full=false;resize();draw()}
   else if(reading)leaveReader();
   else if(cinema)setCinema(false);
   else if(params.has('wall'))closeWall();
   else if(gallery.isConnected)closeGallery();
   else if(mode==='collection'&&task)leave();else if(mode==='collection')leaveConnect();else if(detail&&view&&!mode&&!full)$('.about-film').click();else if(mode||detail||full||!initial)back();return;
  }
  if(!composer.hidden||['INPUT','SELECT','TEXTAREA'].includes(root.activeElement?.tagName))return;
  if(e.key==='/'){e.preventDefault();e.stopImmediatePropagation();navigate('?menu=find');return}
  if(['+','=','-','_'].includes(e.key)){e.preventDefault();e.stopImmediatePropagation();zoom(e.key==='+'||e.key==='='?1.22:1/1.22);return}
  if(reading&&e.key===' '&&!root.activeElement?.closest('button,a')){e.preventDefault();$('.play').click();return}
  if(e.key.startsWith('Arrow')&&!reading&&!cinema&&map.contains(root.activeElement)){e.preventDefault();e.stopImmediatePropagation();stepLand(e.key.slice(5));return}
  if(!mode&&['ArrowLeft','ArrowRight'].includes(e.key)&&!root.activeElement?.closest('.fams,.grip')){e.preventDefault();e.stopImmediatePropagation();if(films.length>1)$(e.key==='ArrowLeft'?'.prev':'.next').click()}
 }
 for(const [i,{f}] of featured.entries()){
  const b=button('',()=>select(i,true));b.setAttribute('aria-label',f.title);$('.ticks').append(b);
  // The programme: the same seven films as a strip of stills under the film.
  const tile=button('',()=>select(i,true));tile.title=f.title;thumbnail(tile,f,true);tile.append(make('span',f.title));$('.pstrip').append(tile);
 }
 window.addEventListener('keydown',keys,true);
 motion.addEventListener('change',()=>{if(motion.matches)stop()});
 document.addEventListener('visibilitychange',schedule);
 window.addEventListener('pageshow',e=>{if(e.persisted){store.syncDraft();route(history.state?.at)}});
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
 route(history.state?.at);doc.dataset.atlasHome='ready';host.style.visibility='visible';
 if(mode==='find'&&!narrow)drawer.querySelector('input')?.focus({preventScroll:true});else if(mode==='films')drawer.focus({preventScroll:true});
 document.fonts.ready.then(()=>{typeSet++;layout()});
};
})();
