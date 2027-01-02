/* Interface languages for the beta map, 2026-11-07: English, Español, Português, Français.
   Only the interface is translated (menus, buttons, labels, the map key). Filmmakers' names, film titles,
   peoples, lands and quoted sources stay exactly as recorded. Choice is remembered; ?lang=es|pt|fr also works. */
(()=>{'use strict';
const LANGS={en:'English',es:'Español',pt:'Português',fr:'Français'};
// [English, Español, Português, Français]
const T=[
 /* new words, agent 1: put your rows on the next line */
 /* . */
 /* . */
 /* new words, agent 2: put your rows on the next line */
 /* . */
 /* . */
 /* new words, agent 3: put your rows on the next line */
 /* . */
 /* . */
 /* new words, agent 4: put your rows on the next line */
 /* . */
 /* . */
 /* new words, agent 5: put your rows on the next line */
 ["Play another","Reproducir otra","Reproduzir outro","Lire un autre film"],["Music videos","Videoclips","Videoclipes","Vidéoclips"],["Genre","Género","Gênero","Genre"],["All genres","Todos los géneros","Todos os gêneros","Tous les genres"],["Full screen","Pantalla completa","Tela cheia","Plein écran"],
 /* . */
 /* new words, agent 6: put your rows on the next line */
 /* . */
 /* . */
 /* new words, agent 7: put your rows on the next line */
 ["Genre","Género","Gênero","Genre"],["All genres","Todos los géneros","Todos os gêneros","Tous les genres"],["Watch: all","Ver: todas","Assistir: todos","Regarder\u00a0: tous"],
 /* . */
 /* 1 Jan 2027 (John): Topics on menus, Playlist for Connect, Data Ethics, and the filters of the Index */
 ["Playlist", "Playlist", "Playlist", "Liste de lecture"],["Topics", "Temas", "Temas", "Thèmes"],["Topic", "Tema", "Tema", "Thème"],["All topics", "Todos los temas", "Todos os temas", "Tous les thèmes"],["Previous topic", "Tema anterior", "Tema anterior", "Thème précédent"],["Next topic", "Tema siguiente", "Próximo tema", "Thème suivant"],["Data Ethics", "Ética de datos", "Ética de dados", "Éthique des données"],["Decade", "Década", "Década", "Décennie"],["All forms", "Todas las formas", "Todas as formas", "Toutes les formes"],["Send to Playlist", "Enviar a Playlist", "Enviar para a Playlist", "Envoyer vers la liste de lecture"],["Add to Playlist", "Añadir a Playlist", "Adicionar à Playlist", "Ajouter à la liste de lecture"],["Playlist takes up to 200 films at a time.", "Playlist admite hasta 200 películas a la vez.", "A Playlist aceita até 200 filmes por vez.", "La liste de lecture accepte jusqu’à 200 films à la fois."],["Nothing saved yet. In Playlist, choose films and press Save.", "Aún no hay nada guardado. En Playlist, elige películas y pulsa Guardar.", "Ainda não há nada salvo. Na Playlist, escolha filmes e toque em Salvar.", "Rien d’enregistré pour l’instant. Dans la liste de lecture, choisissez des films et appuyez sur Enregistrer."],["Added to thread. Open Playlist to follow it.", "Añadido al hilo. Abre Playlist para seguirlo.", "Adicionado ao fio. Abra a Playlist para segui-lo.", "Ajouté au fil. Ouvrez la liste de lecture pour le suivre."],
["Map themes","Temas del mapa","Temas do mapa","Thèmes de la carte"],
/* Record pages, Themes, Languages, Corrections, header and foot: French pass, 1 Jan 2027 */
["Explore the atlas","Explorar el atlas","Explorar o atlas","Explorer l’atlas"],["Map sources","Fuentes del mapa","Fontes do mapa","Sources de la carte"],
["✓ Saved","✓ Guardada","✓ Salvo","✓ Enregistré"],["Select to copy","Seleccionar para copiar","Selecionar para copiar","Sélectionner pour copier"],
["Download for Zotero (RIS)","Descargar para Zotero (RIS)","Baixar para o Zotero (RIS)","Télécharger pour Zotero (RIS)"],
/* a film's and a filmmaker's page: roles are nouns; "and" joins the names after "with" */
["and","y","e","et"],["Other role","Otro papel","Outra função","Autre rôle"],["Segment director","Dirección de un segmento","Direção de um segmento","Réalisation d’un segment"],
["Key creative","Equipo creativo principal","Equipe criativa principal","Équipe de création"],["Executive producer","Producción ejecutiva","Produção executiva","Production exécutive"],
["Executive producer and producer","Producción ejecutiva y producción","Produção executiva e produção","Production exécutive et production"],
["Co-creator and producer","Cocreación y producción","Cocriação e produção","Cocréation et production"],["Producer and host","Producción y conducción","Produção e apresentação","Production et animation"],
["Camera and editing","Cámara y montaje","Câmera e montagem","Caméra et montage"],["Cinematography","Dirección de fotografía","Direção de fotografia","Direction de la photographie"],
["Editor","Montaje","Montagem","Montage"],["Filming","Rodaje","Filmagem","Tournage"],["Production company","Productora","Produtora","Société de production"],
["Assistant director","Asistencia de dirección","Assistência de direção","Assistance à la réalisation"],
["Short film","Cortometraje","Curta-metragem","Court métrage"],["Mid-length","Mediometraje","Média-metragem","Moyen métrage"],["Series","Serie","Série","Série"],
["Music video","Video musical","Videoclipe","Vidéoclip"],["Video","Video","Vídeo","Vidéo"],["Video art","Videoarte","Videoarte","Art vidéo"],
["Video / short film","Video / cortometraje","Vídeo / curta-metragem","Vidéo / court métrage"],["Documentary short","Cortometraje documental","Curta-metragem documental","Court métrage documentaire"],
["Wapikoni short film","Cortometraje de Wapikoni","Curta-metragem do Wapikoni","Court métrage du Wapikoni"],["Film (in progress)","Película (en curso)","Filme (em andamento)","Film (en cours)"],
["Television series","Serie de televisión","Série de televisão","Série télévisée"],["Television programme","Programa de televisión","Programa de televisão","Émission de télévision"],
["Works with","Trabaja con","Trabalha com","Travaille avec"],
["Collaborator (Non-Indigenous), works with","Colaborador (no indígena), trabaja con","Colaborador (não indígena), trabalha com","Collaboration (non autochtone), avec"],
["(ancestral affiliation unverified)","(afiliación ancestral sin verificar)","(afiliação ancestral não verificada)","(affiliation ancestrale non vérifiée)"],
["Ancestral affiliation unverified: the only sources describe ancestry in third-party words. Not shown on the map by default.","Afiliación ancestral sin verificar: las únicas fuentes describen la ascendencia en palabras de terceros. No se muestra en el mapa de forma predeterminada.","Afiliação ancestral não verificada: as únicas fontes descrevem a ascendência em palavras de terceiros. Não aparece no mapa por padrão.","Affiliation ancestrale non vérifiée\u00a0: les seules sources décrivent l’ascendance dans les mots de tiers. N’apparaît pas sur la carte par défaut."],
["Identity is recorded only from the filmmaker’s own words or an explicit biographical source; it is never inferred from a film’s subject, language or setting. Images remain with their rights holders.","La identidad se registra solo a partir de las propias palabras del o de la cineasta o de una fuente biográfica explícita; nunca se deduce del tema, la lengua o el lugar de una película. Las imágenes pertenecen a sus titulares de derechos.","A identidade é registrada apenas a partir das próprias palavras do ou da cineasta ou de uma fonte biográfica explícita; nunca é deduzida do tema, da língua ou do lugar de um filme. As imagens pertencem aos seus titulares de direitos.","L’identité n’est consignée qu’à partir des propres mots de la ou du cinéaste, ou d’une source biographique explicite\u202f; elle n’est jamais déduite du sujet, de la langue ou du lieu d’un film. Les images appartiennent à leurs ayants droit."],
["A non-Indigenous filmmaker credited with the community named above. Listed as a collaborator; not counted among the atlas’s Indigenous filmmakers. Images remain with their rights holders.","Cineasta no indígena acreditado junto a la comunidad nombrada arriba. Figura como colaborador; no se cuenta entre los cineastas indígenas del atlas. Las imágenes pertenecen a sus titulares de derechos.","Cineasta não indígena creditado junto à comunidade nomeada acima. Consta como colaborador; não é contado entre os cineastas indígenas do atlas. As imagens pertencem aos seus titulares de direitos.","Cinéaste non autochtone dont le nom figure au générique avec la communauté nommée ci-dessus. Cette fiche est présentée à titre de collaboration et ne compte pas parmi les cinéastes autochtones de l’atlas. Les images appartiennent à leurs ayants droit."],
["Find a filmmaker or people","Buscar cineasta o pueblo","Buscar cineasta ou povo","Chercher un nom de cinéaste ou de peuple"],["Jump to letter","Ir a una letra","Ir para uma letra","Aller à une lettre"],
/* Languages */
["(language group)","(grupo de lenguas)","(grupo de línguas)","(groupe de langues)"],["International language code (ISO 639-3)","Código internacional de lengua (ISO 639-3)","Código internacional de língua (ISO 639-3)","Code de langue international (ISO 639-3)"],
["Language authority (CSV)","Lista de autoridad de lenguas (CSV)","Lista de autoridade de línguas (CSV)","Fichier d’autorité des langues (CSV)"],
["Several Dene languages; the credit does not say which","Varias lenguas dene; el crédito no dice cuál","Várias línguas dene; o crédito não diz qual","Plusieurs langues dénées\u202f; le générique ne précise pas laquelle"],
/* Suggest a correction: the form, its choices and what it answers */
["Corrections, withdrawal and participation","Correcciones, retiro y participación","Correções, retirada e participação","Corrections, retrait et participation"],
["Anyone may suggest a correction, an addition or a removal","Cualquier persona puede sugerir una corrección, una adición o una eliminación","Qualquer pessoa pode sugerir uma correção, um acréscimo ou uma remoção","Toute personne peut suggérer une correction, un ajout ou un retrait"],
["without giving a name, email address or account","sin dar nombre, correo electrónico ni cuenta","sem informar nome, e-mail ou conta","sans donner de nom ni de courriel, et sans compte"],
[". Priority is given to Indigenous filmmakers and peoples themselves.",". Se da prioridad a los propios cineastas y pueblos indígenas.",". A prioridade é dada aos próprios cineastas e povos indígenas.",". La priorité va aux cinéastes et aux peuples autochtones eux-mêmes."],
["The Atlas is an early-stage prototype. Community consultation and filmmaker-led review are planned, not completed. You can use this form to request a change, restrict a map association, withdraw a record or express interest in future consultation. No submission changes the catalogue automatically.","El Atlas es un prototipo en fase inicial. La consulta comunitaria y la revisión dirigida por cineastas están previstas, no concluidas. Puede usar este formulario para solicitar un cambio, restringir una asociación en el mapa, retirar un registro o expresar interés en una futura consulta. Ningún envío cambia el catálogo automáticamente.","O Atlas é um protótipo em fase inicial. A consulta comunitária e a revisão conduzida por cineastas estão previstas, não concluídas. Você pode usar este formulário para solicitar uma alteração, restringir uma associação no mapa, retirar um registro ou manifestar interesse em uma consulta futura. Nenhum envio altera o catálogo automaticamente.","L’Atlas est un prototype encore à ses débuts. La consultation des communautés et la révision menée par les cinéastes sont prévues\u202f; elles ne sont pas encore faites. Ce formulaire permet de demander une modification, de restreindre un lien sur la carte, de retirer une fiche ou de manifester son intérêt pour une consultation future. Aucune demande ne modifie le catalogue automatiquement."],
["Which filmmaker, film or land?","¿Qué cineasta, película o tierra?","Qual cineasta, filme ou terra?","Cinéaste, film ou terre en question"],["(required)","(obligatorio)","(obrigatório)","(obligatoire)"],["(optional)","(opcional)","(opcional)","(facultatif)"],
["Filmmaker, film or land name","Nombre de cineasta, película o tierra","Nome de cineasta, filme ou terra","Nom de cinéaste, de film ou de terre"],
["Type of request","Tipo de solicitud","Tipo de solicitação","Type de demande"],
["Correct a filmmaker’s nation or affiliation","Corregir la nación o afiliación de un cineasta","Corrigir a nação ou afiliação de um cineasta","Corriger la nation ou l’affiliation d’une ou d’un cinéaste"],
["Correct a film’s details","Corregir los datos de una película","Corrigir os dados de um filme","Corriger les renseignements d’un film"],
["Correct a land link on the map","Corregir un vínculo con una tierra en el mapa","Corrigir um vínculo com uma terra no mapa","Corriger un lien avec une terre sur la carte"],
["Add a missing filmmaker or film","Añadir un cineasta o una película que falta","Adicionar um cineasta ou um filme que falta","Ajouter une fiche manquante (cinéaste ou film)"],
["Remove or withdraw a record","Eliminar o retirar un registro","Remover ou retirar um registro","Supprimer ou retirer une fiche"],
["Change geographic visibility","Cambiar la visibilidad geográfica","Alterar a visibilidade geográfica","Modifier la visibilité géographique"],
["Remove artwork or viewing link","Quitar una imagen o un enlace para ver la película","Remover uma imagem ou um link para assistir","Retirer une image ou un lien de visionnement"],
["Express interest in future consultation","Expresar interés en una futura consulta","Manifestar interesse em uma consulta futura","Manifester son intérêt pour une consultation future"],
["Something else","Otra cosa","Outro assunto","Autre demande"],
["Requested geographic visibility","Visibilidad geográfica solicitada","Visibilidade geográfica solicitada","Visibilité géographique demandée"],["Choose an option","Elija una opción","Escolha uma opção","Choisir une option"],
["Named territory only","Solo el territorio nombrado","Apenas o território nomeado","Territoire nommé seulement"],["Broad region only","Solo la región amplia","Apenas a região ampla","Grande région seulement"],
["Multiple documented associations","Varias asociaciones documentadas","Várias associações documentadas","Plusieurs liens documentés"],
["Catalogue listing without map placement","En el catálogo, sin ubicación en el mapa","No catálogo, sem localização no mapa","Au catalogue, sans emplacement sur la carte"],
["Remove the record entirely","Eliminar el registro por completo","Remover o registro por completo","Retirer entièrement la fiche"],["Discuss before deciding","Conversar antes de decidir","Conversar antes de decidir","En discuter avant de décider"],
["These are requests for review, not automatic map settings.","Son solicitudes de revisión, no ajustes automáticos del mapa.","São pedidos de revisão, não ajustes automáticos do mapa.","Ce sont des demandes à examiner, non des réglages automatiques de la carte."],
["What should change?","¿Qué debería cambiar?","O que deve mudar?","Que faut-il changer\u202f?"],
["Describe the change or concern. Avoid including personal or sensitive information.","Describa el cambio o la inquietud. Evite incluir información personal o sensible.","Descreva a alteração ou a preocupação. Evite incluir informações pessoais ou sensíveis.","Décrivez la modification ou la préoccupation. Évitez d’y mettre des renseignements personnels ou sensibles."],
["Supporting page","Página de respaldo","Página de apoio","Page à l’appui"],
["Your connection to the record","Su relación con el registro","Sua relação com o registro","Votre lien avec la fiche"],["Prefer not to say","Prefiero no decirlo","Prefiro não dizer","Je préfère ne pas le dire"],
["I am the filmmaker","Soy el o la cineasta","Sou o ou a cineasta","Je suis la ou le cinéaste"],["I am a member of the community or nation","Soy miembro de la comunidad o nación","Sou membro da comunidade ou nação","Je suis membre de la communauté ou de la nation"],
["I work with the filmmaker or film","Trabajo con el o la cineasta o en la película","Trabalho com o ou a cineasta ou no filme","Je travaille avec la ou le cinéaste, ou sur le film"],
["Researcher or viewer","Investigador o espectador","Pesquisador ou espectador","Chercheuse, chercheur ou membre du public"],
["Reply email","Correo para la respuesta","E-mail para resposta","Courriel de réponse"],
["(optional; only if you want a response or follow-up about participation)","(opcional; solo si desea una respuesta o un seguimiento sobre la participación)","(opcional; apenas se quiser uma resposta ou um acompanhamento sobre a participação)","(facultatif\u202f; seulement si vous souhaitez une réponse ou un suivi au sujet de la participation)"],
["Send request","Enviar solicitud","Enviar solicitação","Envoyer la demande"],["Copy request","Copiar solicitud","Copiar solicitação","Copier la demande"],["Download request","Descargar solicitud","Baixar solicitação","Télécharger la demande"],
["Privacy:","Privacidad:","Privacidade:","Confidentialité\u00a0:"],
["No name, email or account is required. An optional reply email is included only if you enter one. Submissions pass through","No se requiere nombre, correo electrónico ni cuenta. El correo de respuesta, opcional, solo se incluye si lo escribe. Los envíos pasan por","Não é preciso nome, e-mail nem conta. O e-mail de resposta, opcional, só é incluído se você o informar. Os envios passam pelo","Aucun nom, courriel ou compte n’est exigé. Un courriel de réponse n’est joint que si vous en indiquez un. Les demandes passent par"],
[", a third-party service that may log technical details, so anonymity can’t be guaranteed. Please don’t include private or ceremonial information.",", un servicio de terceros que puede registrar datos técnicos, por lo que no se puede garantizar el anonimato. Por favor, no incluya información privada o ceremonial.",", um serviço de terceiros que pode registrar dados técnicos; por isso, o anonimato não pode ser garantido. Por favor, não inclua informações privadas ou cerimoniais.",", un service tiers qui peut consigner des données techniques\u202f; l’anonymat ne peut donc pas être garanti. Veuillez ne pas y mettre de renseignements privés ou cérémoniels."],
["Text to select and copy","Texto para seleccionar y copiar","Texto para selecionar e copiar","Texte à sélectionner et à copier"],
["Identify the filmmaker, film or land.","Indique el cineasta, la película o la tierra.","Indique o cineasta, o filme ou a terra.","Indiquez la ou le cinéaste, le film ou la terre."],
["Describe your concern or requested change.","Describa su inquietud o el cambio solicitado.","Descreva sua preocupação ou a alteração solicitada.","Décrivez votre préoccupation ou la modification demandée."],
["Use a complete source URL or leave the source blank.","Use una dirección completa para la fuente o deje el campo vacío.","Use um endereço completo para a fonte ou deixe o campo vazio.","Donnez l’adresse complète de la page à l’appui, ou laissez ce champ vide."],
["Choose the geographic visibility you would like reviewed.","Elija la visibilidad geográfica que desea que se revise.","Escolha a visibilidade geográfica que deseja que seja revista.","Choisissez la visibilité géographique que vous souhaitez faire examiner."],
["Enter a valid reply email or leave it blank.","Escriba un correo de respuesta válido o deje el campo vacío.","Informe um e-mail de resposta válido ou deixe o campo vazio.","Entrez un courriel de réponse valide, ou laissez ce champ vide."],
["Sending…","Enviando…","Enviando…","Envoi en cours…"],
["The submission service did not accept the request.","El servicio de envío no aceptó la solicitud.","O serviço de envio não aceitou a solicitação.","Le service d’envoi n’a pas accepté la demande."],
["The submission service accepted your request. Receipt by the Atlas team and any catalogue change are not yet confirmed.","El servicio de envío aceptó su solicitud. La recepción por el equipo del Atlas y cualquier cambio en el catálogo aún no están confirmados.","O serviço de envio aceitou sua solicitação. O recebimento pela equipe do Atlas e qualquer alteração no catálogo ainda não estão confirmados.","Le service d’envoi a accepté votre demande. Sa réception par l’équipe de l’Atlas et toute modification du catalogue ne sont pas encore confirmées."],
["The submission service did not respond within 15 seconds. Delivery is NOT confirmed. Copy the request and try again later.","El servicio de envío no respondió en 15 segundos. La entrega NO está confirmada. Copie la solicitud e inténtelo más tarde.","O serviço de envio não respondeu em 15 segundos. A entrega NÃO está confirmada. Copie a solicitação e tente novamente mais tarde.","Le service d’envoi n’a pas répondu en 15 secondes. La transmission n’est PAS confirmée. Copiez la demande et réessayez plus tard."],
["The form could not contact FormSubmit or interpret its response. Delivery is NOT confirmed. Copy the request and try again later.","El formulario no pudo contactar con FormSubmit ni interpretar su respuesta. La entrega NO está confirmada. Copie la solicitud e inténtelo más tarde.","O formulário não conseguiu contatar o FormSubmit nem interpretar sua resposta. A entrega NÃO está confirmada. Copie a solicitação e tente novamente mais tarde.","Le formulaire n’a pas pu joindre FormSubmit ni comprendre sa réponse. La transmission n’est PAS confirmée. Copiez la demande et réessayez plus tard."],
["Local copy prepared. Nothing was submitted.","Copia local preparada. No se envió nada.","Cópia local preparada. Nada foi enviado.","Copie locale préparée. Rien n’a été envoyé."],
["Request copied.","Solicitud copiada.","Solicitação copiada.","Demande copiée."],["Select and copy the request above.","Seleccione y copie la solicitud de arriba.","Selecione e copie a solicitação acima.","Sélectionnez et copiez la demande ci-dessus."],
["Producer","Producción","Produção","Production"],["Expand","Ampliar","Ampliar","Agrandir"],["Hide","Ocultar","Ocultar","Masquer"],["Reduce","Reducir","Reduzir","Réduire"],["Writer","Guion","Roteiro","Scénario"],["Crew","Equipo","Equipe","Équipe"],
["In their own words","En sus propias palabras","Nas suas próprias palavras","Dans ses propres mots"],
["Membership or citizenship","Pertenencia o ciudadanía","Pertencimento ou cidadania","Appartenance ou citoyenneté"],
["From a biography or programme","Según una biografía o un programa","Segundo uma biografia ou um programa","D’après une biographie ou un programme"],
["Heritage or descent","Herencia o ascendencia","Herança ou ascendência","Héritage ou ascendance"],
["A collective","Un colectivo","Um coletivo","Un collectif"],
["Collective profile ↗","Perfil del colectivo ↗","Perfil do coletivo ↗","Profil du collectif ↗"],
["Filter map by theme","Filtrar mapa por tema","Filtrar mapa por tema","Filtrer la carte par thème"],
["Intersect with a second theme","Cruzar con otro tema","Cruzar com outro tema","Croiser avec un second thème"],
["Intersect with…","Cruzar con…","Cruzar com…","Croiser avec…"],
["No matching films","No hay películas que coincidan","Nenhum filme correspondente","Aucun film correspondant"],
["Show all films","Mostrar todas las películas","Mostrar todos os filmes","Afficher tous les films"],
["Film preview","Vista previa de la película","Prévia do filme","Aperçu du film"],
["Explore","Explorar","Explorar","Explorer"],
["Film details and sources","Detalles y fuentes de la película","Detalhes e fontes do filme","Détails et sources du film"],
["Mapped land references","Referencias territoriales cartografiadas","Referências territoriais mapeadas","Références territoriales cartographiées"],
["Themes from the catalog. Select two to explore their intersection.","Temas del catálogo. Selecciona dos para explorar su intersección.","Temas do catálogo. Selecione dois para explorar sua interseção.","Thèmes du catalogue. Sélectionnez-en deux pour explorer leur intersection."],
["Catalog coverage, not a measure of cultural significance.","Cobertura del catálogo, no una medida de relevancia cultural.","Cobertura do catálogo, não uma medida de relevância cultural.","Couverture du catalogue, non une mesure de l’importance culturelle."],
["Atlas film record ↗","Ficha de la película en el atlas ↗","Registro do filme no atlas ↗","Fiche du film dans l’atlas ↗"],
["← Back","← Atrás","← Voltar","← Retour"],
["On thread","En el hilo","No fio","Dans le fil"],
["Save connections","Guardar conexiones","Salvar conexões","Enregistrer les liens"],
["Not saved · temporary in this tab","Sin guardar · temporal en esta pestaña","Não salva · temporária nesta aba","Non enregistrée · temporaire dans cet onglet"],
["Saved in this browser","Guardada en este navegador","Salva neste navegador","Enregistrée dans ce navigateur"],
["Show on map","Mostrar en el mapa","Mostrar no mapa","Afficher sur la carte"],
["Clear theme filter","Quitar filtro temático","Limpar filtro temático","Effacer le filtre thématique"],
["Compare films","Comparar películas","Comparar filmes","Comparer les films"],
["Compare","Comparar","Comparar","Comparer"],
["See next","Ver más","Ver mais","Voir la suite"],
["More films","Más películas","Mais filmes","Plus de films"],
["Trailer","Tráiler","Trailer","Bande-annonce"],
["Film page","Página de la película","Página do filme","Page du film"],
["Watch ↗","Ver ↗","Assistir ↗","Voir ↗"],
["Trailer ↗","Tráiler ↗","Trailer ↗","Bande-annonce ↗"],
["Film page ↗","Página de la película ↗","Página do filme ↗","Page du film ↗"],

["Choose a land","Elige un territorio","Escolha um território","Choisissez un territoire"],
["Edit star","Editar estrella","Editar estrela","Modifier l’étoile"],

["New star","Nueva estrella","Nova estrela","Nouvelle étoile"],
["Star name","Nombre de la estrella","Nome da estrela","Nom de l’étoile"],
["Create star","Crear estrella","Criar estrela","Créer une étoile"],
["Star","Estrella","Estrela","Étoile"],
["Freely placed star","Estrella de ubicación libre","Estrela de posição livre","Étoile placée librement"],
/* Connect, 24 Nov: labels and accessible names */
["Choose a theme…","Elige un tema…","Escolha um tema…","Choisissez un thème…"],
["Ways to gather and read","Formas de reunir y leer","Formas de reunir e ler","Modes de collecte et de lecture"],
["Connections actions","Acciones de las conexiones","Ações das conexões","Actions des liens"],
["Connections editor","Editor de conexiones","Editor de conexões","Éditeur de liens"],
["Films of the selected land","Películas del territorio seleccionado","Filmes do território selecionado","Films du territoire sélectionné"],
["Close sharing","Cerrar opciones para compartir","Fechar opções de compartilhamento","Fermer les options de partage"],
["Add to thread","Añadir al hilo","Adicionar ao fio","Ajouter au fil"],
["Quiet atlas markers","Atenuar los marcadores del atlas","Atenuar os marcadores do atlas","Atténuer les repères de l’atlas"],
["This land","Este territorio","Este território","Ce territoire"],
["Search titles, filmmakers, peoples or themes…","Buscar títulos, cineastas, pueblos o temas…","Buscar títulos, cineastas, povos ou temas…","Chercher des titres, cinéastes, peuples ou thèmes…"],
["Choose connections…","Elige conexiones…","Escolha conexões…","Choisissez des liens…"],
["Why this follows","Por qué viene después","Por que vem depois","Pourquoi ce film suit"],
["Save note","Guardar nota","Salvar nota","Enregistrer la note"],
["Remove from thread","Quitar del hilo","Remover do fio","Retirer du fil"],
["Thread name","Nombre del hilo","Nome do fio","Nom du fil"],
["Star color","Color de la estrella","Cor da estrela","Couleur de l’étoile"],
["Description (optional)","Descripción (opcional)","Descrição (opcional)","Description (facultative)"],
["Create thread","Crear hilo","Criar fio","Créer un fil"],
["Close this start screen","Cerrar esta pantalla inicial","Fechar esta tela inicial","Fermer cet écran d’accueil"],
/* Connect, 24 Nov 2026: Add menu, the list, reasons between films */
["No films yet. Click a land to see its films.", "Aún no hay películas. Haz clic en un territorio para ver sus películas.", "Ainda não há filmes. Clique em um território para ver seus filmes.", "Pas encore de films. Cliquez sur un territoire pour voir ses films."],
["Read: go through the connections film by film", "Leer: recorre las conexiones película por película", "Ler: percorra as conexões filme por filme", "Lire : parcourez les liens film par film"],
["Why here?", "¿Por qué aquí?", "Por que aqui?", "Pourquoi ici ?"],
["Connect: how can films encounter each other?", "Conectar: ¿cómo pueden encontrarse las películas?", "Conectar: como os filmes podem se encontrar?", "Connecter : comment les films peuvent-ils se rencontrer ?"],
["By year", "Por año", "Por ano", "Par année"],
["By place", "Por lugar", "Por lugar", "Par lieu"],
["Edit", "Editar", "Editar", "Modifier"],
["interpretation", "interpretación", "interpretação", "interprétation"],
["sourced", "con fuente", "com fonte", "avec source"],
["confirmed by atlas record", "confirmado por el registro del atlas", "confirmado pelo registro do atlas", "confirmé par la fiche de l’atlas"],
["Add", "Añadir", "Adicionar", "Ajouter"],
["Films of a theme", "Películas de un tema", "Filmes de um tema", "Films d’un thème"],
["Map and display", "Mapa y vista", "Mapa e exibição", "Carte et affichage"],
["New thread", "Nuevo hilo", "Novo fio", "Nouveau fil"],
["New idea card", "Nueva ficha de idea", "Nova ficha de ideia", "Nouvelle fiche d’idée"],
["Why does it follow?", "¿Por qué esta película viene después?", "Por que este filme vem depois?", "Pourquoi ce film vient-il ensuite ?"],
["← The list", "← La lista", "← A lista", "← La liste"],
["← Back to the list", "← Volver a la lista", "← Voltar à lista", "← Retour à la liste"],
["Read ▸", "Leer ▸", "Ler ▸", "Lire ▸"],
["Remove from the connections", "Quitar de las conexiones", "Remover das conexões", "Retirer des liens"],
["Opening note", "Nota inicial", "Nota de abertura", "Note d’ouverture"],
["shown before the first film", "se muestra antes de la primera película", "exibida antes do primeiro filme", "affichée avant le premier film"],
["No films yet. Use Add, above the map.", "Aún no hay películas. Usa Añadir, sobre el mapa.", "Ainda não há filmes. Use Adicionar, acima do mapa.", "Pas encore de films. Utilisez Ajouter, au-dessus de la carte."],
["Save", "Guardar", "Salvar", "Enregistrer"],
["Saved.", "Guardado.", "Salvo.", "Enregistré."],
["On more than one thread", "En más de un hilo", "Em mais de um fio", "Sur plusieurs fils"],
["Land marker", "Marcador de territorio", "Marcador de território", "Repère de territoire"],
["Connections", "Conexiones", "Conexões", "Liens"],
["View film", "Ver película", "Ver filme", "Voir le film"],
["View filmmaker", "Ver cineasta", "Ver cineasta", "Voir le cinéaste"],
["Focus selected thread", "Mostrar solo el hilo seleccionado", "Mostrar só o fio selecionado", "Afficher seulement le fil sélectionné"],
["Show all threads", "Mostrar todos los hilos", "Mostrar todos os fios", "Afficher tous les fils"],
["Help", "Ayuda", "Ajuda", "Aide"],
["Adding to", "Añadiendo a", "Adicionando a", "Ajout à"],
["Read", "Leer", "Ler", "Lire"],
["brings films in: search, a theme, a line drawn across the map, or the theme web.", "trae películas: una búsqueda, un tema, una línea trazada sobre el mapa o la red de temas.", "traz filmes: uma busca, um tema, uma linha traçada no mapa ou a rede de temas.", "fait entrer des films : une recherche, un thème, une ligne tracée sur la carte ou la toile des thèmes."],
["The order is the path.", "El orden es el recorrido.", "A ordem é o percurso.", "L’ordre est le parcours."],
["Drag or use ↑ ↓ to reorder. Between two films, say why one follows the other.", "Arrastra o usa ↑ ↓ para reordenar. Entre dos películas, di por qué una sigue a la otra.", "Arraste ou use ↑ ↓ para reordenar. Entre dois filmes, diga por que um vem depois do outro.", "Faites glisser ou utilisez ↑ ↓ pour réordonner. Entre deux films, dites pourquoi l’un suit l’autre."],
["goes through it film by film;", "la recorre película por película;", "percorre-a filme por filme;", "la parcourt film par film ;"],
["presents it full screen;", "la presenta a pantalla completa;", "apresenta-a em tela cheia;", "la présente en plein écran ;"],
["gives a link, a citation and downloads.", "da un enlace, una cita y descargas.", "dá um link, uma citação e downloads.", "donne un lien, une citation et des téléchargements."],
["Search the atlas and add films", "Busca en el atlas y añade películas", "Busque no atlas e adicione filmes", "Cherchez dans l’atlas et ajoutez des films"],
["Draw a line across the map: the lands it crosses give their films, in order", "Traza una línea sobre el mapa: los territorios que cruza aportan sus películas, en orden", "Trace uma linha no mapa: os territórios que ela cruza trazem seus filmes, em ordem", "Tracez une ligne sur la carte : les territoires qu’elle traverse apportent leurs films, dans l’ordre"],
["Browse the themes documented together in film synopses", "Explora los temas documentados juntos en las sinopsis", "Explore os temas documentados juntos nas sinopses", "Parcourez les thèmes documentés ensemble dans les synopsis"],
["Options: map, display and threads", "Opciones: mapa, vista e hilos", "Opções: mapa, exibição e fios", "Options : carte, affichage et fils"],
["Clear these connections (Undo restores it)", "Vaciar estas conexiones (Deshacer las restaura)", "Limpar estas conexões (Desfazer as restaura)", "Vider ces liens (Annuler les rétablit)"],
["Split these connections into a second thread", "Dividir estas conexiones en un segundo hilo", "Dividir estas conexões em um segundo fio", "Diviser ces liens en un second fil"],
["Go through the connections film by film", "Recorre las conexiones película por película", "Percorra as conexões filme por filme", "Parcourez les liens film par film"],
["Back to the film list", "Volver a la lista de películas", "Voltar à lista de filmes", "Retour à la liste des films"],
["Films that could come next", "Películas que podrían venir después", "Filmes que poderiam vir depois", "Films qui pourraient suivre"],
["Map views","Vistas del mapa","Vistas do mapa","Vues de la carte"],["Open on the map","Abrir en el mapa","Abrir no mapa","Ouvrir sur la carte"],
["Nothing saved yet. In Connect, choose films and press Save.","Aún no hay nada guardado. En Conectar, elige películas y pulsa Guardar.","Ainda não há nada salvo. Em Conectar, escolha filmes e toque em Salvar.","Rien d’enregistré pour l’instant. Dans Connecter, choisissez des films et appuyez sur Enregistrer."],
["Saved in this browser. Only you see these.","Guardado en este navegador. Solo tú lo ves.","Salvo neste navegador. Só você vê.","Enregistré dans ce navigateur. Vous seul le voyez."],
["Directed by","Dirigida por","Dirigido por","Réalisé par"],["Co-directed by","Codirigida por","Codirigido por","Coréalisé par"],["Produced by","Producida por","Produzido por","Produit par"],["Written by","Escrita por","Escrito por","Écrit par"],
["Remove saved view","Quitar la vista guardada","Remover a vista salva","Retirer la vue enregistrée"],["Saved view","Vista guardada","Vista salva","Vue enregistrée"],
["Watch the years pass on the map","Mira pasar los años en el mapa","Veja os anos passarem no mapa","Voir les années défiler sur la carte"],
["Timeline: every dated film, by decade","Cronología: todas las películas fechadas, por década","Linha do tempo: todos os filmes datados, por década","Chronologie : tous les films datés, par décennie"],
["About the atlas","Acerca del atlas","Sobre o atlas","À propos de l’atlas"],
["Link copied","Enlace copiado","Link copiado","Lien copié"],["Copy failed","No se pudo copiar","Não foi possível copiar","Échec de la copie"],["Share this film","Compartir esta película","Compartilhar este filme","Partager ce film"],
["Layers (changed from the usual view)","Capas (cambiadas respecto a la vista habitual)","Camadas (alteradas em relação à vista habitual)","Calques (modifiés par rapport à la vue habituelle)"],
["Lands","Tierras","Terras","Territoires"],["Search","Buscar","Buscar","Rechercher"],["Find","Buscar","Buscar","Chercher"],["More filmmakers appear as you come closer.","Aparecen más cineastas al acercarte.","Aparecem mais cineastas ao se aproximar.","D’autres cinéastes apparaissent en vous rapprochant."],["Type a name…","Escribe un nombre…","Digite um nome…","Saisissez un nom…"],["At the centre of the map","En el centro del mapa","No centro do mapa","Au centre de la carte"],["All filmmakers","Todos los cineastas","Todos os cineastas","Tous les cinéastes"],["No filmmaker by that name.","Ningún cineasta con ese nombre.","Nenhum cineasta com esse nome.","Aucun cinéaste de ce nom."],["Filmmakers by name","Cineastas por nombre","Cineastas por nome","Cinéastes par nom"],["All filmmakers, A to Z","Todos los cineastas, de la A a la Z","Todos os cineastas, de A a Z","Tous les cinéastes, de A à Z"],["Filmmakers in view","Cineastas a la vista","Cineastas à vista","Cinéastes en vue"],["No films in view. Turn the globe.","No hay películas a la vista. Gira el globo.","Não há filmes à vista. Gire o globo.","Aucun film en vue. Tournez le globe."],["Here","Aquí","Aqui","Ici"],["Indexes","Índices","Índices","Index"],
["Your atlas","Tu atlas","Seu atlas","Votre atlas"],["The project","El proyecto","O projeto","Le projet"],["Data and CARE","Datos y CARE","Dados e CARE","Données et CARE"],
["Screening","Proyección","Exibição","Projection"],["Collapse menu","Contraer el menú","Recolher o menu","Réduire le menu"],["Expand menu","Expandir el menú","Expandir o menu","Développer le menu"],
["Atlas menu","Menú del atlas","Menu do atlas","Menu de l’atlas"],
["Why this pairing?", "¿Por qué estas dos películas?", "Por que estes dois filmes?", "Pourquoi ces deux films ?"],
["Read this thread", "Leer este hilo", "Ler este fio", "Lire ce fil"],
["Choose the other card", "Elige la otra ficha", "Escolha a outra ficha", "Choisissez l’autre fiche"],
["Select a card…", "Selecciona una ficha…", "Selecione uma ficha…", "Sélectionnez une fiche…"],
["Add another card to make a connection.", "Añade otra ficha para crear una conexión.", "Adicione outra ficha para criar uma conexão.", "Ajoutez une autre fiche pour créer un lien."],
["Most frequently tagged themes", "Temas más etiquetados", "Temas mais marcados", "Thèmes les plus fréquemment attribués"],
["Open published connections.", "Abre conexiones publicadas.", "Abra conexões publicadas.", "Ouvrez des liens publiés."],
["Continue exploring","Seguir explorando","Continuar explorando","Poursuivre l’exploration"],["Shared land references · a route through the index, not evidence of collaboration or residence.","Referencias territoriales compartidas · un recorrido por el índice, no prueba de colaboración ni residencia.","Referências territoriais compartilhadas · um percurso pelo índice, não uma prova de colaboração ou residência.","Références territoriales partagées · un parcours dans l’index, sans preuve de collaboration ni de résidence."],["sourced links","vínculos documentados","vínculos documentados","liens documentés"],["includes provisional links","incluye vínculos provisionales","inclui vínculos provisórios","comprend des liens provisoires"],["Films you add from filmmaker pages, the timeline and Watch gather here, kept in this browser. Reorder them, add notes, and copy the list into a syllabus.","Las películas que agregas desde las páginas de cineastas, la cronología y Ver se reúnen aquí, guardadas en este navegador. Reordénalas, agrega notas y copia la lista en un programa de curso.","Os filmes que você adiciona nas páginas de cineastas, na linha do tempo e em Assistir ficam reunidos aqui, guardados neste navegador. Reordene-os, acrescente notas e copie a lista para um programa de curso.","Les films que vous ajoutez depuis les pages des cinéastes, la chronologie et Regarder se rassemblent ici, conservés dans ce navigateur. Réordonnez-les, ajoutez des notes et copiez la liste dans un plan de cours."],["Copy as syllabus","Copiar como programa","Copiar como programa","Copier comme plan de cours"],["Download CSV","Descargar CSV","Baixar CSV","Télécharger le CSV"],["Clear list","Vaciar la lista","Limpar a lista","Vider la liste"],["Filmmakers, communities and researchers can correct a record or suggest a filmmaker or film the atlas is missing.","Cineastas, comunidades e investigadores pueden corregir un registro o sugerir un cineasta o una película que falte en el atlas.","Cineastas, comunidades e pesquisadores podem corrigir um registro ou sugerir um cineasta ou filme que falte no atlas.","Cinéastes, communautés et chercheurs peuvent corriger une fiche ou signaler un cinéaste ou un film absent de l’atlas."],["Corrections and additions","Correcciones y adiciones","Correções e acréscimos","Corrections et ajouts"],["On the map","En el mapa","No mapa","Sur la carte"],["Plays here","Se reproduce aquí","Toca aqui","Lecture ici"],["All languages","Todas las lenguas","Todas as línguas","Toutes les langues"],["Choose a language","Elige una lengua","Escolha uma língua","Choisir une langue"],["Previous language","Lengua anterior","Língua anterior","Langue précédente"],["Next language","Lengua siguiente","Próxima língua","Langue suivante"],["Choose a theme","Elige un tema","Escolha um tema","Choisir un thème"],["Previous theme","Tema anterior","Tema anterior","Thème précédent"],["Next theme","Tema siguiente","Próximo tema","Thème suivant"],["All themes","Todos los temas","Todos os temas","Tous les thèmes"],["Language","Idioma","Idioma","Langue"],["Another film","Otra película","Outro filme","Un autre film"],["Related films","Películas relacionadas","Filmes relacionados","Films apparentés"],["Browse","Explorar","Explorar","Parcourir"],["Now showing","En pantalla","Em exibição","À l’écran"],["See all","Ver todo","Ver tudo","Tout voir"],["Newest","Lo más reciente","Mais recentes","Les plus récents"],["Short films","Cortometrajes","Curtas-metragens","Courts métrages"],["Feature films","Largometrajes","Longas-metragens","Longs métrages"],["By theme","Por tema","Por tema","Par thème"],["By country","Por país","Por país","Par pays"],["Add to screening list","Agregar a la lista de proyección","Adicionar à lista de exibição","Ajouter à la liste de projection"],["On your screening list","En tu lista de proyección","Na sua lista de exibição","Dans votre liste de projection"],["Jump to","Ir a","Ir para","Aller à"],["View","Vista","Visualização","Affichage"],["Land and Environment","Tierra","Terra","Territoire"],["Sovereignty and Politics","Soberanía","Soberania","Souveraineté"],["Sovereignty","Soberanía","Soberania","Souveraineté"],["Knowledge and Continuity","Saberes","Saberes","Savoirs"],["Knowledge","Saberes","Saberes","Savoirs"],["Lives and Relations","Relacionalidad","Relacionalidade","Relationnalité"],["Relationality","Relacionalidad","Relacionalidade","Relationnalité"],["Expression and Representation","Expresividad","Expressividade","Expressivité"],["Expressiveness","Expresividad","Expressividade","Expressivité"],["Filmmaker A–Z","Cineasta A–Z","Cineasta A–Z","Cinéaste A–Z"],["Newest first","Más recientes primero","Mais recentes primeiro","Plus récents d’abord"],["Title A–Z","Título A–Z","Título A–Z","Titre A–Z"],["Search films, filmmakers, peoples","Buscar películas, cineastas, pueblos","Buscar filmes, cineastas, povos","Chercher des films, cinéastes, peuples"],["Something wrong or missing?","¿Algo está mal o falta?","Algo errado ou faltando?","Une erreur ou un oubli ?"],["films by filmmakers on the atlas.","películas de cineastas del atlas.","filmes de cineastas do atlas.","films de cinéastes de l’atlas."],["play here.","se ven aquí.","podem ser vistos aqui.","se regardent ici."],["▶ Play on Watch","▶ Reproducir en Ver","▶ Reproduzir em Assistir","▶ Lire dans Regarder"],["Film credits","Créditos","Créditos","Crédits"],
["How can films encounter each other?", "¿Cómo pueden encontrarse las películas?", "Como os filmes podem se encontrar?", "Comment les films peuvent-ils se rencontrer ?"],
["Map", "Mapa", "Mapa", "Carte"],
["Zoom to selection", "Acercar a la selección", "Aproximar da seleção", "Zoomer sur la sélection"],
["Zoom to the selected land or filmmaker", "Acercar a la tierra o al cineasta seleccionado", "Aproximar da terra ou do cineasta selecionado", "Zoomer sur le territoire ou le cinéaste sélectionné"],
["Filmmakers here", "Cineastas aquí", "Cineastas aqui", "Cinéastes ici"],
["Drag to move the map", "Arrastra para mover el mapa", "Arraste para mover o mapa", "Faites glisser pour déplacer la carte"],
["Point at a land to preview it; click to open", "Apunta a una tierra para verla; haz clic para abrir", "Aponte para uma terra para pré-visualizar; clique para abrir", "Pointez un territoire pour l’aperçu ; cliquez pour l’ouvrir"],
["Film", "Película", "Filme", "Film"],
["Show", "Mostrar", "Mostrar", "Afficher"],
["All filmmakers", "Todos los cineastas", "Todos os cineastas", "Tous les cinéastes"],
["Show these lands on the map →", "Mostrar estas tierras en el mapa →", "Mostrar estas terras no mapa →", "Afficher ces territoires sur la carte →"],
["Clear this weave…", "Borrar este tejido…", "Limpar esta tecelagem…", "Effacer ce tissage…"],
["This weave", "Este tejido", "Esta tecelagem", "Ce tissage"],
["More list tools", "Más herramientas de la lista", "Mais ferramentas da lista", "Autres outils de la liste"],
["Switch to the night theme", "Cambiar al tema nocturno", "Mudar para o tema noturno", "Passer au thème de nuit"],
["Switch to the day theme", "Cambiar al tema diurno", "Mudar para o tema diurno", "Passer au thème de jour"],
["Browse the atlas by", "Recorrer el atlas por", "Percorrer o atlas por", "Parcourir l’atlas par"],
["Watch.", "Ver.", "Assistir.", "Regarder."],
["Films by filmmakers at this land that can be watched in full. Shown when you point at a land or zoom in.", "Películas de cineastas de esta tierra que se pueden ver completas. Aparece al apuntar a una tierra o al acercar el mapa.", "Filmes de cineastas desta terra que podem ser assistidos na íntegra. Aparece ao apontar para uma terra ou ao aproximar o mapa.", "Films de cinéastes de ce territoire visibles en entier. Apparaît quand vous pointez un territoire ou zoomez."],
["Weave films into threads by what they share: a theme, a land, a question. Each thread runs across the map from film to film, to read, play and share.", "Teje películas en hilos según lo que comparten: un tema, una tierra, una pregunta. Cada hilo recorre el mapa de película en película, para leerlo, reproducirlo y compartirlo.", "Teça filmes em fios pelo que compartilham: um tema, uma terra, uma pergunta. Cada fio percorre o mapa de filme em filme, para ler, reproduzir e compartilhar.", "Tissez des films en fils selon ce qu’ils partagent : un thème, une terre, une question. Chaque fil traverse la carte de film en film, à lire, dérouler et partager."],
["Add films", "Añadir películas", "Adicionar filmes", "Ajouter des films"],
["Link them, and say why", "Vincúlalas y di por qué", "Ligue-os e diga por quê", "Reliez-les et dites pourquoi"],
["Read, play or share", "Leer, reproducir o compartir", "Ler, reproduzir ou compartilhar", "Lire, dérouler ou partager"],
["Start from a theme", "Empezar por un tema", "Começar por um tema", "Partir d’un thème"],
["Every film on the thread shares the theme, taken from its published synopsis.", "Cada película del hilo comparte el tema, tomado de su sinopsis publicada.", "Cada filme do fio compartilha o tema, tirado de sua sinopse publicada.", "Chaque film du fil partage le thème, tiré de son synopsis publié."],
["Start from a film", "Empezar por una película", "Começar por um filme", "Partir d’un film"],
["Choose one film. Films that share a documented theme with it are suggested next.", "Elige una película. Se sugieren después las que comparten con ella un tema documentado.", "Escolha um filme. Os que compartilham com ele um tema documentado são sugeridos em seguida.", "Choisissez un film. Les films qui partagent avec lui un thème documenté sont proposés ensuite."],
["Search a film or filmmaker…", "Busca una película o cineasta…", "Busque um filme ou cineasta…", "Cherchez un film ou un cinéaste…"],
["See an example", "Ver un ejemplo", "Ver um exemplo", "Voir un exemple"],
["Three films that share a theme, already woven, to read and change.", "Tres películas que comparten un tema, ya tejidas, para leer y modificar.", "Três filmes que compartilham um tema, já tecidos, para ler e modificar.", "Trois films qui partagent un thème, déjà tissés, à lire et à modifier."],
["Open the example", "Abrir el ejemplo", "Abrir o exemplo", "Ouvrir l’exemple"],
["Or explore the theme web →", "O explora la red de temas →", "Ou explore a rede de temas →", "Ou explorez la toile des thèmes →"],
["Open a saved weave", "Abrir un tejido guardado", "Abrir uma tecelagem salva", "Ouvrir un tissage enregistré"],
["Link them", "Vincularlas", "Ligá-los", "Les relier"],
["Read and share", "Leer y compartir", "Ler e compartilhar", "Lire et partager"],
["Add next", "Añadir después", "Adicionar em seguida", "Ajouter ensuite"],
["Films that could come next", "Películas que podrían seguir", "Filmes que podem vir em seguida", "Films qui pourraient suivre"],
["Search themes","Buscar temas","Buscar temas","Rechercher des thèmes"],
 ["Search themes…","Buscar temas…","Buscar temas…","Rechercher des thèmes…"],
 ["No matching themes.","No se encontraron temas.","Nenhum tema encontrado.","Aucun thème trouvé."],
 ["Continue this weave","Continuar este tejido","Continuar esta tecelagem","Reprendre ce tissage"],
 ["Memory and Oral History","Memoria e historia oral","Memória e história oral","Mémoire et histoire orale"],
 ["Connect two films", "Conectar dos películas", "Conectar dois filmes", "Relier deux films"],
["Read the weave", "Leer el tejido", "Ler a tecelagem", "Lire le tissage"],
["Search films", "Buscar películas", "Buscar filmes", "Chercher des films"],
["See films that could come next", "Ver películas que podrían seguir", "Ver filmes que podem vir em seguida", "Voir les films qui pourraient suivre"],
["Play on the map", "Reproducir en el mapa", "Reproduzir no mapa", "Dérouler sur la carte"],
["Back to building", "Volver a construir", "Voltar a construir", "Revenir à la construction"],
["Done drawing", "Terminar el trazo", "Concluir o traçado", "Terminer le tracé"],
["Clear weave", "Borrar el tejido", "Limpar a tecelagem", "Effacer le tissage"],
["Add the first film: search, or click a film on the map.", "Añade la primera película: busca o haz clic en una película del mapa.", "Adicione o primeiro filme: busque ou clique em um filme no mapa.", "Ajoutez le premier film : cherchez, ou cliquez sur un film de la carte."],
["Add a second film. Films that share a documented theme with this one are listed below.", "Añade una segunda película. Abajo aparecen las que comparten con esta un tema documentado.", "Adicione um segundo filme. Abaixo estão os que compartilham com este um tema documentado.", "Ajoutez un deuxième film. Les films qui partagent avec celui-ci un thème documenté sont listés ci-dessous."],
["Click films on the map in the order the thread should run. Choose Done drawing to finish.", "Haz clic en las películas del mapa en el orden del hilo. Elige Terminar el trazo para acabar.", "Clique nos filmes do mapa na ordem do fio. Escolha Concluir o traçado para terminar.", "Cliquez sur les films de la carte dans l’ordre du fil. Choisissez Terminer le tracé pour finir."],
["Each shares a theme with this film in its published synopsis. Add next puts it on the thread.", "Cada una comparte un tema con esta película en su sinopsis publicada. Añadir después la pone en el hilo.", "Cada um compartilha um tema com este filme em sua sinopse publicada. Adicionar em seguida o coloca no fio.", "Chacun partage un thème avec ce film dans son synopsis publié. Ajouter ensuite le place sur le fil."],
['Skip to index','Saltar al índice','Pular para o índice','Aller à l’index'],
['Abya Yala and Turtle Island','Abya Yala e Isla Tortuga','Abya Yala e Ilha da Tartaruga','Abya Yala et l’Île de la Tortue'],
['About','Acerca de','Sobre','À propos'],['Filmmakers','Cineastas','Cineastas','Cinéastes'],['Films','Películas','Filmes','Films'],
['Land','Tierra','Terra','Territoire'],['Watch','Ver','Assistir','Regarder'],['▸ Watch','▸ Ver','▸ Assistir','▸ Regarder'],['More','Más','Mais','Plus'],
['Filmmakers A–Z','Cineastas A–Z','Cineastas A–Z','Cinéastes A–Z'],['South at the top','El sur arriba','O sul em cima','Le sud en haut'],['North at the top','El norte arriba','O norte em cima','Le nord en haut'],['How the map works','Cómo funciona el mapa','Como funciona o mapa','Comment fonctionne la carte'],['Drag to turn the globe. Scroll or pinch to zoom.','Arrastra para girar el globo. Desplaza o pellizca para acercar.','Arraste para girar o globo. Role ou pince para aproximar.','Faites glisser pour tourner le globe. Faites défiler ou pincez pour zoomer.'],['Press a name for that land’s films. Press a still to play its film.','Pulsa un nombre para ver las películas de esa tierra. Pulsa una imagen para ver su película.','Toque num nome para ver os filmes dessa terra. Toque numa imagem para ver o filme.','Appuyez sur un nom pour voir les films de cette terre. Appuyez sur une image pour voir son film.'],['The arrows turn the globe south-up. The corners open the full map.','Las flechas ponen el sur arriba. Las esquinas abren el mapa completo.','As setas põem o sul em cima. Os cantos abrem o mapa completo.','Les flèches placent le sud en haut. Les coins ouvrent la carte entière.'],['Switch to the night theme','Cambiar al tema nocturno','Mudar para o tema noturno','Passer au thème de nuit'],['Switch to the day theme','Cambiar al tema diurno','Mudar para o tema diurno','Passer au thème de jour'],['Programme','Programa','Programa','Programme'],['Timeline','Cronología','Linha do tempo','Chronologie'],
['Globe (preview)','Globo (vista previa)','Globo (prévia)','Globe (aperçu)'],['Screening list','Lista de proyección','Lista de exibição','Liste de projection'],['Move up','Subir','Subir','Monter'],['Move down','Bajar','Descer','Descendre'],['Notes','Notas','Notas','Notes'],
['Data','Datos','Dados','Données'],['Suggest a correction','Sugerir una corrección','Sugerir uma correção','Suggérer une correction'],
['films','películas','filmes','films'],['filmmakers','cineastas','cineastas','cinéastes'],['Theme','Tema','Tema','Thème'],
['Sage & cochineal','Salvia y cochinilla','Sálvia e cochonilha','Sauge et cochenille'],['Starry night','Noche estrellada','Noite estrelada','Nuit étoilée'],
['← Clear selection','← Borrar selección','← Limpar seleção','← Effacer la sélection'],['AMERICAS','AMÉRICAS','AMÉRICAS','AMÉRIQUES'],
['Fit selection','Ajustar a la selección','Ajustar à seleção','Cadrer la sélection'],['Map overview','Vista general','Visão geral','Vue d’ensemble'],
['Surprise me','Sorpréndeme','Surpreenda-me','Surprenez-moi'],['Disappear map','Desaparecer el mapa','Ocultar o mapa','Faire disparaître la carte'],
['Return map','Volver al mapa','Mostrar o mapa','Rétablir la carte'],['Countries','Países','Países','Pays'],
['Filmmakers and films indexed by country','Cineastas y películas por país','Cineastas e filmes por país','Cinéastes et films par pays'],
['Find a country','Buscar un país','Buscar um país','Trouver un pays'],['Order','Orden','Ordem','Ordre'],['Most films','Más películas','Mais filmes','Plus de films'],
['Most filmmakers','Más cineastas','Mais cineastas','Plus de cinéastes'],['By region','Por región','Por região','Par région'],
['Include not yet indexed','Incluir los aún sin indexar','Incluir os ainda não indexados','Inclure les pays non indexés'],
['No country matches.','Ningún país coincide.','Nenhum país corresponde.','Aucun pays ne correspond.'],['Layers','Capas','Camadas','Calques'],
['Land names','Nombres de tierras','Nomes das terras','Noms des territoires'],['Country markers','Marcadores de país','Marcadores de país','Marqueurs de pays'],
['Curved Relations layout','Relaciones en curva','Relações em curva','Relations en courbes'],['Territories','Territorios','Territórios','Territoires'],
['Off','Apagado','Desligado','Désactivé'],['Soft','Suave','Suave','Léger'],['Strong','Fuerte','Forte','Fort'],['Strength','Intensidad','Intensidade','Intensité'],
['Native Land Digital / MapMaker references, not definitive boundaries.','Referencias de Native Land Digital / MapMaker, no límites definitivos.','Referências de Native Land Digital / MapMaker, não limites definitivos.','Références de Native Land Digital / MapMaker, et non des frontières définitives.'],
['Native Land overlay','Capa de Native Land','Camada Native Land','Superposition Native Land'],['Basemap','Mapa base','Mapa base','Fond de carte'],
['Outline every territory','Delinear todos los territorios','Contornar todos os territórios','Tracer tous les territoires'],
['Index ↓','Índice ↓','Índice ↓','Index ↓'],['Index','Índice','Índice','Index'],['Affiliation','Afiliación','Afiliação','Affiliation'],['List','Lista','Lista','Liste'],['Images','Imágenes','Imagens','Images'],['Language','Lengua','Língua','Langue'],['Form','Forma','Forma','Forme'],['Length','Duración','Duração','Durée'],['Film','Película','Filme','Film'],['Filmmaker','Cineasta','Cineasta','Cinéaste'],['Remove','Quitar','Remover','Retirer'],['View index','Ver índice','Ver índice','Voir l’index'],['No films match these filters.','Ninguna película coincide con estos filtros.','Nenhum filme corresponde a estes filtros.','Aucun film ne correspond à ces filtres.'],['Genres','Géneros','Gêneros','Genres'],['Whole world','Todo el mundo','Mundo inteiro','Monde entier'],['Map key','Leyenda','Legenda','Légende'],
['Land names.','Nombres de tierras.','Nomes das terras.','Noms des territoires.'],
['Larger names have more linked filmmakers. Indigenous scripts are kept. Point to preview; select to open.','Los nombres más grandes tienen más cineastas vinculados. Se conservan las escrituras indígenas. Apunta para ver una vista previa; selecciona para abrir.','Nomes maiores têm mais cineastas vinculados. As escritas indígenas são mantidas. Aponte para pré-visualizar; selecione para abrir.','Les noms plus grands ont plus de cinéastes liés. Les écritures autochtones sont conservées. Survolez pour un aperçu; sélectionnez pour ouvrir.'],
['Territory.','Territorio.','Território.','Territoire.'],
['Native Land Digital / MapMaker reference (2023), not a definitive boundary. Strength is in Layers.','Referencia de Native Land Digital / MapMaker (2023), no un límite definitivo. La intensidad está en Capas.','Referência de Native Land Digital / MapMaker (2023), não um limite definitivo. A intensidade fica em Camadas.','Référence de Native Land Digital / MapMaker (2023), et non une frontière définitive. L’intensité se règle dans Calques.'],
['Outlined territory.','Territorio delineado.','Território contornado.','Territoire tracé.'],
['The one under your pointer, or the land you selected.','El que está bajo el puntero, o la tierra que seleccionaste.','O que está sob o ponteiro, ou a terra que você selecionou.','Celui sous le pointeur, ou le territoire sélectionné.'],
['Picture at a land.','Imagen en una tierra.','Imagem numa terra.','Image sur un territoire.'],
['A still or portrait for a linked filmmaker.','Un fotograma o retrato de un cineasta vinculado.','Um fotograma ou retrato de um cineasta vinculado.','Un photogramme ou un portrait d’un cinéaste lié.'],
['Country marker.','Marcador de país.','Marcador de país.','Marqueur de pays.'],
['Opens that country’s filmmakers and films. Counts don’t establish identity, citizenship or residence.','Abre los cineastas y películas de ese país. Los conteos no establecen identidad, ciudadanía ni residencia.','Abre os cineastas e filmes desse país. As contagens não estabelecem identidade, cidadania ou residência.','Ouvre les cinéastes et les films de ce pays. Les décomptes n’établissent ni l’identité, ni la citoyenneté, ni la résidence.'],
['Solid line.','Línea continua.','Linha contínua.','Ligne continue.'],['Affiliation with a source.','Afiliación con fuente.','Afiliação com fonte.','Affiliation sourcée.'],
['Dashed line.','Línea discontinua.','Linha tracejada.','Ligne pointillée.'],
['Catalog match awaiting review.','Coincidencia de catálogo pendiente de revisión.','Correspondência de catálogo aguardando revisão.','Correspondance de catalogue en attente de révision.'],
['search ·','buscar ·','buscar ·','rechercher ·'],['countries ·','países ·','países ·','pays ·'],['layers ·','capas ·','camadas ·','calques ·'],
['key ·','leyenda ·','legenda ·','légende ·'],['whole world ·','todo el mundo ·','mundo inteiro ·','monde entier ·'],['surprise ·','sorpresa ·','surpresa ·','surprise ·'],
['close','cerrar','fechar','fermer'],['Full notes','Notas completas','Notas completas','Notes complètes'],['Reading the atlas','Cómo leer el atlas','Como ler o atlas','Lire l’atlas'],
['Solid lines have an affiliation source. Dashed lines are catalog matches awaiting review. The lines connect index references, not filmmakers’ residences.','Las líneas continuas tienen una fuente de afiliación. Las discontinuas son coincidencias de catálogo pendientes de revisión. Las líneas unen referencias del índice, no residencias de los cineastas.','As linhas contínuas têm uma fonte de afiliação. As tracejadas são correspondências de catálogo aguardando revisão. As linhas ligam referências do índice, não residências dos cineastas.','Les lignes continues ont une source d’affiliation. Les lignes pointillées sont des correspondances de catalogue en attente. Les lignes relient des références de l’index, non les lieux de résidence des cinéastes.'],
['Territorial source and attribution ↗','Fuente territorial y atribución ↗','Fonte territorial e atribuição ↗','Source territoriale et attribution ↗'],
['Native Land’s separate language constellation ↗','La constelación de lenguas de Native Land ↗','A constelação de línguas da Native Land ↗','La constellation des langues de Native Land ↗'],
['All films →','Todas las películas →','Todos os filmes →','Tous les films →'],['Threads','Hilos','Fios','Fils'],['Add to a Connect thread…','Añadir a un hilo de Conectar…','Adicionar a um fio do Conectar…','Ajouter à un fil de Connecter…'],['Read','Leer','Ler','Lire'],['Play','Reproducir','Reproduzir','Lecture'],
['Share','Compartir','Compartilhar','Partager'],['Clear','Borrar','Limpar','Effacer'],['Fit map to threads','Ajustar el mapa a los hilos','Ajustar o mapa aos fios','Cadrer la carte sur les fils'],
['Show timeline','Mostrar cronología','Mostrar linha do tempo','Afficher la chronologie'],['Show atlas markers','Mostrar marcadores del atlas','Mostrar marcadores do atlas','Afficher les marqueurs'],
['Show every card','Mostrar todas las tarjetas','Mostrar todos os cartões','Afficher toutes les fiches'],['Compare two threads','Comparar dos hilos','Comparar dois fios','Comparer deux fils'],
['Exit','Salir','Sair','Quitter'],['Begin with a question.','Empieza con una pregunta.','Comece com uma pergunta.','Commencez par une question.'],
['Or start from a theme','O empieza por un tema','Ou comece por um tema','Ou partez d’un thème'],['← Previous','← Anterior','← Anterior','← Précédent'],
['Next →','Siguiente →','Próximo →','Suivant →'],['Close ×','Cerrar ×','Fechar ×','Fermer ×'],['Connections','Conexiones','Conexões','Liens'],['Connect','Conectar','Conectar','Connecter'],['Menu','Menú','Menu','Menu'],['Opening Connect…','Abriendo Conectar…','Abrindo o Conectar…','Ouverture de Connecter…'],['Open Connect →','Abrir Conectar →','Abrir o Conectar →','Ouvrir Connecter →'],['Leave Connect and return to the map','Salir de Conectar y volver al mapa','Sair do Conectar e voltar ao mapa','Quitter Connecter et revenir à la carte'],['How Connect works','Cómo funciona Conectar','Como funciona o Conectar','Comment fonctionne Connecter'],['Connect did not start.','Conectar no se inició.','O Conectar não iniciou.','Connecter n’a pas démarré.'],['Connect could not open','Conectar no pudo abrirse','Não foi possível abrir o Conectar','Impossible d’ouvrir Connecter'],['Added to thread. Open Connect to follow it.','Añadido al hilo. Abre Conectar para seguirlo.','Adicionado ao fio. Abra o Conectar para segui-lo.','Ajouté au fil. Ouvrez Connecter pour le suivre.'],['Connect toolbar','Barra de herramientas de Conectar','Barra de ferramentas do Conectar','Barre d’outils de Connecter'],
['Theme-weaving','Tejido de temas','Tecelagem de temas','Tissage de thèmes'],
['Story, memory, land','Relato, memoria, tierra','Relato, memória, terra','Récit, mémoire, terre'],
['Connections of Indigenous Cinema','Conexiones del cine indígena','Conexões do cinema indígena','Liens du cinéma autochtone'],
['Play the weave','Reproducir el tejido','Reproduzir a tecelagem','Dérouler le tissage'],['Read it','Leerlo','Ler','Le lire'],
['← Back','← Atrás','← Voltar','← Retour'],['Forward →','Adelante →','Avançar →','Avancer →'],['Map ↑','Mapa ↑','Mapa ↑','Carte ↑'],
['One result · press Enter to open','Un resultado · pulsa Intro para abrir','Um resultado · pressione Enter para abrir','Un résultat · appuyez sur Entrée pour ouvrir'],
['All names →','Todos los nombres →','Todos os nomes →','Tous les noms →'],['Close list ×','Cerrar lista ×','Fechar lista ×','Fermer la liste ×'],
['Choose a land on the map, search a name, or start with a letter.','Elige una tierra en el mapa, busca un nombre o empieza por una letra.','Escolha uma terra no mapa, busque um nome ou comece por uma letra.','Choisissez un territoire sur la carte, cherchez un nom ou commencez par une lettre.'],
['Filters','Filtros','Filtros','Filtres'],['Recent','Recientes','Recentes','Récents'],['Saved','Guardados','Salvos','Enregistrés'],
['Save view','Guardar vista','Salvar vista','Enregistrer la vue'],['Copy link','Copiar enlace','Copiar link','Copier le lien'],
['Show on map','Mostrar en el mapa','Mostrar no mapa','Afficher sur la carte'],['Browse list','Ver lista','Ver lista','Parcourir la liste'],
['All entries','Todas las entradas','Todas as entradas','Toutes les entrées'],
['Affiliation sources checked','Fuentes de afiliación verificadas','Fontes de afiliação verificadas','Sources d’affiliation vérifiées'],
['Specific affiliation unresolved','Afiliación específica sin resolver','Afiliação específica não resolvida','Affiliation précise non résolue'],
['Named collectives','Colectivos nombrados','Coletivos nomeados','Collectifs nommés'],['No land link yet','Aún sin vínculo a una tierra','Ainda sem vínculo com uma terra','Pas encore lié à un territoire'],
['No film credit yet','Aún sin crédito de película','Ainda sem crédito de filme','Pas encore de film crédité'],['Same-name records','Registros homónimos','Registros homônimos','Fiches homonymes'],
['From year','Desde el año','Do ano','À partir de'],['To year','Hasta el año','Até o ano','Jusqu’à'],
['Include undated works','Incluir obras sin fecha','Incluir obras sem data','Inclure les œuvres non datées'],['Film language','Idioma de la película','Idioma do filme','Langue du film'],
['Any language','Cualquier idioma','Qualquer idioma','Toutes les langues'],['Indigenous languages','Lenguas indígenas','Línguas indígenas','Langues autochtones'],
['Other languages','Otras lenguas','Outras línguas','Autres langues'],['North America','América del Norte','América do Norte','Amérique du Nord'],['Mexico, Central America and the Caribbean','México, Centroamérica y el Caribe','México, América Central e Caribe','Mexique, Amérique centrale et Caraïbes'],['South America','América del Sur','América do Sul','Amérique du Sud'],['Region not recorded','Región sin registrar','Região não registrada','Région non indiquée'],['Film form','Forma','Forma','Forme'],['Any theme','Cualquier tema','Qualquer tema','Tous les thèmes'],['Languages','Lenguas','Línguas','Langues'],['Themes','Temas','Temas','Thèmes'],['Any form','Cualquier forma','Qualquer forma','Toutes les formes'],
['Film order','Orden','Ordem','Ordre'],['Title','Título','Título','Titre'],['Year','Año','Ano','Année'],
['Include research candidates','Incluir candidatos en investigación','Incluir candidatos em pesquisa','Inclure les candidats à l’étude'],
/* a film’s own page, 27 Dec 2026 */ ['Not recorded','Sin registrar','Não registrado','Non indiqué'],['Sources','Fuentes','Fontes','Sources'],['Copy','Copiar','Copiar','Copier'],['Co-director','Codirección','Codireção','Coréalisation'],['Collective direction','Dirección colectiva','Direção coletiva','Réalisation collective'],['Director and writer','Dirección y guion','Direção e roteiro','Réalisation et scénario'],['Director and producer','Dirección y producción','Direção e produção','Réalisation et production'],['Director, writer and producer','Dirección, guion y producción','Direção, roteiro e produção','Réalisation, scénario et production'],['Documentary','Documental','Documentário','Documentaire'],['Fiction','Ficción','Ficção','Fiction'],['Short','Cortometraje','Curta-metragem','Court métrage'],['Feature','Largometraje','Longa-metragem','Long métrage'],['On the globe','En el globo','No globo','Sur le globe'],['Add to Connect','Añadir a Conectar','Adicionar a Conectar','Ajouter à Connecter'],['Question a topic','Cuestionar un tema','Questionar um tema','Contester un thème'],['Themes read from','Temas leídos en','Temas lidos em','Thèmes lus sur'],['Other films by the same people','Otras películas de las mismas personas','Outros filmes das mesmas pessoas','Autres films des mêmes personnes'],['Also made together','También hechas en conjunto','Também feitos em conjunto','Aussi réalisés ensemble'],['Also made together, by two or more of them','También hechas en conjunto, por dos o más de estas personas','Também feitos em conjunto, por duas ou mais dessas pessoas','Aussi réalisés ensemble, par au moins deux de ces personnes'],['Request a correction or withdrawal','Solicitar una corrección o un retiro','Solicitar uma correção ou retirada','Demander une correction ou un retrait'],
['with','con','com','avec'],['Names on the atlas:','Nombres en el atlas:','Nomes no atlas:','Noms sur l’atlas\u00a0:'],['Films by decade','Películas por década','Filmes por década','Films par décennie'],['See film periods on the map','Ver los periodos en el mapa','Ver os períodos no mapa','Voir les périodes sur la carte'],
['Languages are recorded only as a film’s credits or synopsis state them.','Las lenguas se registran solo cuando constan en los créditos o la sinopsis de una película.','As línguas são registradas apenas quando constam nos créditos ou na sinopse de um filme.','Les langues ne sont notées que si le générique ou le synopsis d’un film les indique.'],['No matches','Sin resultados','Sem resultados','Aucun résultat'],['Choose films','Elegir películas','Escolher filmes','Choisir des films'],['Films chosen','Películas elegidas','Filmes escolhidos','Films choisis'],['No films chosen','Ninguna película elegida','Nenhum filme escolhido','Aucun film choisi'],['All of these films','Todas estas películas','Todos estes filmes','Tous ces films'],['Copy as an MLA list','Copiar como lista MLA','Copiar como lista MLA','Copier en liste MLA'],['Send to Connect','Enviar a Conectar','Enviar para Conectar','Envoyer vers Connecter'],['✓ Copied','✓ Copiado','✓ Copiado','✓ Copié'],['The list could not be made. Try again.','No se pudo hacer la lista. Inténtalo de nuevo.','Não foi possível fazer a lista. Tente de novo.','La liste n’a pas pu être faite. Réessayez.'],['Connect takes up to 200 films at a time.','Conectar admite hasta 200 películas a la vez.','Conectar aceita até 200 filmes por vez.','Connecter accepte jusqu’à 200 films à la fois.'],
['Cite this page','Citar esta página','Citar esta página','Citer cette page'],['Copied','Copiado','Copiado','Copié'],['Updated','Actualizado','Atualizado','Mis à jour'],['All decades','Todas las décadas','Todas as décadas','Toutes les décennies'],['Clear filters','Borrar filtros','Limpar filtros','Effacer les filtres'],['Type a title or a filmmaker','Escribe un título o un cineasta','Digite um título ou um cineasta','Tapez un titre ou un cinéaste'],['Order by this column','Ordenar por esta columna','Ordenar por esta coluna','Trier par cette colonne'],['Reverse the order','Invertir el orden','Inverter a ordem','Inverser l’ordre'],['Numbers and other scripts','Números y otras escrituras','Números e outras escritas','Chiffres et autres écritures'],['Can be watched online','Se puede ver en línea','Pode ser visto on-line','Visible en ligne'],['No link to watch','Sin enlace para ver','Sem link para assistir','Sans lien de visionnage'],['The atlas has no link to watch these. Some may be shown by a festival, a library or their makers.','El atlas no tiene enlace para ver estas películas. Algunas pueden mostrarse en un festival, una biblioteca o por quienes las hicieron.','O atlas não tem link para assistir a estes filmes. Alguns podem ser exibidos por um festival, uma biblioteca ou quem os fez.','L’atlas n’a pas de lien pour voir ces films. Certains sont peut-être montrés par un festival, une bibliothèque ou leurs auteurs.'],['Done','Listo','Pronto','Terminé'],
['Saved views and recent selections','Vistas guardadas y selecciones recientes','Vistas salvas e seleções recentes','Vues enregistrées et sélections récentes'],
['Clear recent','Borrar recientes','Limpar recentes','Effacer les récents'],['No saved views yet.','Aún no hay vistas guardadas.','Ainda não há vistas salvas.','Aucune vue enregistrée.'],
['View link','Enlace de la vista','Link da vista','Lien de la vue'],['Current selection','Selección actual','Seleção atual','Sélection actuelle'],
['Locate','Ubicar','Localizar','Localiser'],['Overview','Vista general','Visão geral','Vue d’ensemble'],['View','Vista','Visualização','Affichage'],['Show on map','Ver en el mapa','Ver no mapa','Voir sur la carte'],['Filmmaker page','Página del cineasta','Página do cineasta','Page du cinéaste'],['Data, Reuse, and CARE','Datos, reutilización y CARE','Dados, reutilização e CARE','Données, réutilisation et CARE'],['Resources','Recursos','Recursos','Ressources'],['Books, festivals, and archives','Libros, festivales y archivos','Livros, festivais e arquivos','Livres, festivals et archives'],['Festivals','Festivales','Festivais','Festivals'],['Archives and databases','Archivos y bases de datos','Arquivos e bases de dados','Archives et bases de données'],['Books','Libros','Livros','Livres'],['Made with','Hecho con','Feito com','Fait avec'],['Browse','Explorar','Explorar','Parcourir'],['Your list','Tu lista','Sua lista','Votre liste'],['About the data','Sobre los datos','Sobre os dados','À propos des données'],['Clear selection','Borrar selección','Limpar seleção','Effacer la sélection'],
['Explore land on the map · select a name','Explora la tierra en el mapa · selecciona un nombre','Explore a terra no mapa · selecione um nome','Explorez le territoire sur la carte · choisissez un nom'],
['MAP PREVIEW','VISTA PREVIA DEL MAPA','PRÉVIA DO MAPA','APERÇU DE LA CARTE'],['Land references','Referencias de tierra','Referências de terra','Références territoriales'],
['Fit affiliations on map →','Ajustar afiliaciones en el mapa →','Ajustar afiliações no mapa →','Cadrer les affiliations →'],
['Films A–Z','Películas A–Z','Filmes A–Z','Films A–Z'],['All films','Todas las películas','Todos os filmes','Tous les films'],['Page','Página','Página','Page'],
['Contact sheet','Hoja de contactos','Folha de contatos','Planche contact'],['Linked filmmakers','Cineastas vinculados','Cineastas vinculados','Cinéastes liés'],
['Sourced affiliations and provisional catalog matches. Membership, community origin and ancestry remain distinct in the record details.','Afiliaciones con fuente y coincidencias provisionales de catálogo. Membresía, origen comunitario y ascendencia se distinguen en los detalles de cada registro.','Afiliações com fonte e correspondências provisórias de catálogo. Pertencimento, origem comunitária e ascendência permanecem distintos nos detalhes de cada registro.','Affiliations sourcées et correspondances provisoires de catalogue. L’appartenance, l’origine communautaire et l’ascendance restent distinctes dans le détail des fiches.'],
['Search filmmakers, films, lands…','Buscar cineastas, películas, tierras…','Buscar cineastas, filmes, terras…','Chercher cinéastes, films, territoires…'],
['Search filmmakers, films and lands','Buscar cineastas, películas y tierras','Buscar cineastas, filmes e terras','Chercher cinéastes, films et territoires'],
['Watch online','Ver en línea','Assistir online','Regarder en ligne'],['Cite','Citar','Citar','Citer'],['Correct','Corregir','Corrigir','Corriger'],
['Zoom in','Acercar','Aproximar','Zoom avant'],['Zoom out','Alejar','Afastar','Zoom arrière'],['Close','Cerrar','Fechar','Fermer'],['Minimize','Minimizar','Minimizar','Réduire'],
['Preview land · select to explore · drag to pan','Vista previa de la tierra · selecciona para explorar · arrastra para mover','Prévia da terra · selecione para explorar · arraste para mover','Aperçu du territoire · sélectionnez pour explorer · faites glisser pour déplacer'],
['. Native Land Digital · overlapping territorial references.','. Native Land Digital · referencias territoriales superpuestas.','. Native Land Digital · referências territoriais sobrepostas.','. Native Land Digital · références territoriales qui se chevauchent.'],
['Close (Esc)','Cerrar (Esc)','Fechar (Esc)','Fermer (Esc)'],['Director','Dirección','Direção','Réalisation'],['Interface language','Idioma de la interfaz','Idioma da interface','Langue de l’interface'],
 ["Gather","Reunir","Reunir","Rassembler"],
["Genres","Géneros","Gêneros","Genres"],
["Connect","Conectar","Conectar","Connecter"],
["Not now","Ahora no","Agora não","Pas maintenant"],
["Recently opened…","Abiertos recientemente…","Abertos recentemente…","Ouverts récemment…"],
["Go to another land","Ir a otra tierra","Ir a outra terra","Aller vers une autre terre"],
["Connect two films","Conectar dos películas","Conectar dois filmes","Relier deux films"],
["Open a film and press ＋ Cite.","Abre una película y pulsa ＋ Citar.","Abra um filme e pressione ＋ Citar.","Ouvrez un film et appuyez sur ＋ Citer."],
["Cite a second film.","Cita una segunda película.","Cite um segundo filme.","Citez un deuxième film."],
["Say how the two meet.","Di cómo se encuentran las dos.","Diga como os dois se encontram.","Dites comment les deux se rencontrent."],
["Connect the two.","Conecta las dos.","Conecte os dois.","Reliez les deux."],
["Or draw a line to add films","O dibuja una línea para añadir películas","Ou desenhe uma linha para adicionar filmes","Ou tracez une ligne pour ajouter des films"],
["Narrative","Narrativa","Narrativa","Narratif"],
 ["Draw","Dibujar","Desenhar","Dessiner"],
 ["Time","Tiempo","Tempo","Temps"],
 ["Move","Mover","Mover","Déplacer"],
 ["Pause","Pausar","Pausar","Pause"],
 ["Gather films","Reunir películas","Reunir filmes","Rassembler des films"],
 ["Link films","Vincular películas","Vincular filmes","Relier des films"],
 ["Theme web","Red de temas","Rede de temas","Toile des thèmes"],
 ["Undo","Deshacer","Desfazer","Annuler"],
 ["Redo","Rehacer","Refazer","Rétablir"],
 ["Options","Opciones","Opções","Options"],
 ["Gather and constellate films together on the map.", "Reúne y constela películas en el mapa.", "Reúna e constele filmes no mapa.", "Rassemblez et constellez des films sur la carte."],
 ["Add or gather films", "Añadir o reunir películas", "Adicionar ou reunir filmes", "Ajouter ou rassembler des films"],
 ["Every film shares the theme, from its published synopsis.", "Todas las películas comparten el tema, según su sinopsis publicada.", "Todos os filmes compartilham o tema, segundo sua sinopse publicada.", "Chaque film partage le thème, d’après son synopsis publié."],
 ["Films that share a theme with it are suggested next.", "Después se sugieren las películas que comparten un tema con ella.", "Depois são sugeridos os filmes que compartilham um tema com ele.", "Les films qui partagent un thème avec lui sont proposés ensuite."],
 ["Gather along a line", "Reunir a lo largo de una línea", "Reunir ao longo de uma linha", "Rassembler le long d’une ligne"],
 ["Draw a line across the map. The lands it crosses give their films, in the order it crosses them.", "Dibuja una línea en el mapa. Los territorios que atraviesa aportan sus películas, en el orden en que los atraviesa.", "Desenhe uma linha no mapa. Os territórios que ela atravessa oferecem seus filmes, na ordem em que os atravessa.", "Dessinez une ligne sur la carte. Les territoires qu’elle traverse apportent leurs films, dans l’ordre où elle les traverse."],
 ["Draw a line", "Dibujar una línea", "Desenhar uma linha", "Dessiner une ligne"],
 ["Examples", "Ejemplos", "Exemplos", "Exemples"],
 ["Theme web →", "Red de temas →", "Rede de temas →", "Toile des thèmes →"],
 ["One theme: Water", "Un tema: Water", "Um tema: Water", "Un thème : Water"],
 ["One land: Wayúu", "Un territorio: Wayúu", "Um território: Wayúu", "Un territoire : Wayúu"],
 ["One line: Misak → Wallmapu", "Una línea: Misak → Wallmapu", "Uma linha: Misak → Wallmapu", "Une ligne : Misak → Wallmapu"],
 ["All 31 themes…", "Los 31 temas…", "Os 31 temas…", "Les 31 thèmes…"],
 ["Open saved connections", "Abrir conexiones guardadas", "Abrir conexões salvas", "Ouvrir des liens enregistrés"],
 ["Click two films and say why they connect", "Haz clic en dos películas y di por qué se relacionan", "Clique em dois filmes e diga por que se relacionam", "Cliquez sur deux films et dites ce qui les relie"],
 ["Click two films, then say why they connect.", "Haz clic en dos películas y luego di por qué se relacionan.", "Clique em dois filmes e depois diga por que se relacionam.", "Cliquez sur deux films, puis dites ce qui les relie."],
 ["Click two films, then say why they connect. Choose Done linking to finish.", "Haz clic en dos películas y luego di por qué se relacionan. Elige Terminar de vincular para acabar.", "Clique em dois filmes e depois diga por que se relacionam. Escolha Terminar vínculos para concluir.", "Cliquez sur deux films, puis dites ce qui les relie. Choisissez Terminer les liens pour finir."],
 ["Done linking", "Terminar de vincular", "Terminar vínculos", "Terminer les liens"],
 ["Done linking.", "Vínculos terminados.", "Vínculos concluídos.", "Liens terminés."],
 ["Saved. Click two more films, or Done linking.", "Guardado. Haz clic en otras dos películas, o en Terminar de vincular.", "Salvo. Clique em outros dois filmes ou em Terminar vínculos.", "Enregistré. Cliquez sur deux autres films, ou sur Terminer les liens."],
 ["Pick a reason, or write your own.", "Elige una razón o escribe la tuya.", "Escolha um motivo ou escreva o seu.", "Choisissez une raison ou écrivez la vôtre."],
 ["Say why", "Di por qué", "Diga por quê", "Dites pourquoi"],
 ["Why do they connect?", "¿Por qué se relacionan?", "Por que se relacionam?", "Qu’est-ce qui les relie ?"],
 ["Or in your own words", "O con tus propias palabras", "Ou com suas próprias palavras", "Ou avec vos propres mots"],
 ["A reason, in a few words", "Una razón, en pocas palabras", "Um motivo, em poucas palavras", "Une raison, en quelques mots"],
 ["Or click the second film on the map.", "O haz clic en la segunda película en el mapa.", "Ou clique no segundo filme no mapa.", "Ou cliquez sur le second film sur la carte."],
 ["Link films:", "Vincular películas:", "Vincular filmes:", "Relier des films :"],
 ["click two films, then pick a reason or write your own. To change a thread’s order, use its Order list.", "haz clic en dos películas y elige una razón o escribe la tuya. Para cambiar el orden de un hilo, usa su lista Orden.", "clique em dois filmes e escolha um motivo ou escreva o seu. Para mudar a ordem de um fio, use a lista Ordem.", "cliquez sur deux films, puis choisissez une raison ou écrivez la vôtre. Pour changer l’ordre d’un fil, utilisez sa liste Ordre."],
 ["answers", "responde", "responde", "répond"],
 ["echoes", "hace eco", "ecoa", "fait écho"],
 ["shares land", "comparte territorio", "compartilha território", "partage un territoire"],
 ["shares language", "comparte lengua", "compartilha língua", "partage une langue"],
 ["same collective", "mismo colectivo", "mesmo coletivo", "même collectif"],
 ["counterpoint", "contrapunto", "contraponto", "contrepoint"],
 ["Note & source", "Nota y fuente", "Nota e fonte", "Note et source"],
 ["Type", "Tipo", "Tipo", "Type"],
 ["Interpretation", "Interpretación", "Interpretação", "Interprétation"],
 ["Question", "Pregunta", "Pergunta", "Question"],
 ["Sourced note", "Nota con fuente", "Nota com fonte", "Note sourcée"],
 ["Confirmed by atlas record", "Confirmado por un registro del atlas", "Confirmado por um registro do atlas", "Confirmé par une fiche de l’atlas"],
 ["Note (optional)", "Nota (opcional)", "Nota (opcional)", "Note (facultative)"],
 ["https source (optional)", "Fuente https (opcional)", "Fonte https (opcional)", "Source https (facultative)"],
 ["Save connection", "Guardar relación", "Salvar relação", "Enregistrer le lien"],
 ["Cancel", "Cancelar", "Cancelar", "Annuler"],
 ["Connect to", "Relacionar con", "Relacionar com", "Relier à"],
 ["Choose a different card…", "Elige otra tarjeta…", "Escolha outro cartão…", "Choisissez une autre carte…"],
 ["Add the first film: search, gather films along a line, or click a film on the map.", "Añade la primera película: busca, reúne películas a lo largo de una línea o haz clic en una película del mapa.", "Adicione o primeiro filme: busque, reúna filmes ao longo de uma linha ou clique em um filme no mapa.", "Ajoutez le premier film : cherchez, rassemblez des films le long d’une ligne ou cliquez sur un film de la carte."],
 ["Connection saved.", "Relación guardada.", "Relação salva.", "Lien enregistré."],
 ["Edit connection", "Editar relación", "Editar relação", "Modifier le lien"],
 ["Now the second film", "Ahora la segunda película", "Agora o segundo filme", "Maintenant le second film"],
 ["Now click the second film.", "Ahora haz clic en la segunda película.", "Agora clique no segundo filme.", "Cliquez maintenant sur le second film."],
 ["Click the first film.", "Haz clic en la primera película.", "Clique no primeiro filme.", "Cliquez sur le premier film."],
 ["Solid line: sourced connection.", "Línea continua: relación con fuente.", "Linha contínua: relação com fonte.", "Ligne continue : lien sourcé."],
 ["Dotted line: interpretation.", "Línea punteada: interpretación.", "Linha pontilhada: interpretação.", "Ligne pointillée : interprétation."],
 ["Make connections from this land", "Crear conexiones con este territorio", "Criar conexões com este território", "Créer des liens avec ce territoire"],
 ["Make connections", "Crear conexiones", "Criar conexões", "Créer des liens"],
 ["+ Add", "+ Añadir", "+ Adicionar", "+ Ajouter"],
 ["Link", "Vincular", "Vincular", "Relier"],
 ["Chosen", "Elegida", "Escolhido", "Choisi"],
 ["No films yet", "Aún sin películas", "Ainda sem filmes", "Pas encore de films"],
 ["1 film", "1 película", "1 filme", "1 film"],
 ["No film on the atlas is linked to this land yet.", "Ninguna película del atlas está vinculada aún a este territorio.", "Nenhum filme do atlas está vinculado a este território ainda.", "Aucun film de l’atlas n’est encore lié à ce territoire."],
 ["Choose a film to link.", "Elige una película para vincular.", "Escolha um filme para vincular.", "Choisissez un film à relier."],
 ["Choose the second film.", "Elige la segunda película.", "Escolha o segundo filme.", "Choisissez le second film."],
 ["Click a land on the map to choose a film.", "Haz clic en un territorio del mapa para elegir una película.", "Clique em um território no mapa para escolher um filme.", "Cliquez sur un territoire de la carte pour choisir un film."],
 ["Click two films, or a land, then say why they connect.", "Haz clic en dos películas, o en un territorio, y di por qué se relacionan.", "Clique em dois filmes, ou em um território, e diga por que se relacionam.", "Cliquez sur deux films, ou sur un territoire, puis dites ce qui les relie."],
 ["Click two films, on the map or in the Order list below, or click a land to choose from its films. Then say why they connect.", "Haz clic en dos películas, en el mapa o en la lista Orden de abajo, o en un territorio para elegir entre sus películas. Luego di por qué se relacionan.", "Clique em dois filmes, no mapa ou na lista Ordem abaixo, ou em um território para escolher entre seus filmes. Depois diga por que se relacionam.", "Cliquez sur deux films, sur la carte ou dans la liste Ordre ci-dessous, ou sur un territoire pour choisir parmi ses films. Puis dites ce qui les relie."],
 ["Click a land on the map to choose a film, then a second. Then say why they connect.", "Haz clic en un territorio del mapa para elegir una película, luego una segunda. Después di por qué se relacionan.", "Clique em um território no mapa para escolher um filme, depois um segundo. Então diga por que se relacionam.", "Cliquez sur un territoire de la carte pour choisir un film, puis un second. Dites ensuite ce qui les relie."],
 ["This is now your copy. The example stays as it was under Examples.", "Ahora es tu copia. El ejemplo sigue intacto en Ejemplos.", "Agora é a sua cópia. O exemplo continua intacto em Exemplos.", "C’est maintenant votre copie. L’exemple reste intact dans Exemples."],
 ["Draw again","Volver a dibujar","Desenhar novamente","Dessiner de nouveau"],
 ["Add a line","Añadir una línea","Adicionar uma linha","Ajouter une ligne"],["Move the globe","Mover el globo","Mover o globo","Déplacer le globe"],["Add to the line","Añadir a la línea","Adicionar à linha","Ajouter à la ligne"],["Wider reach","Mayor alcance","Maior alcance","Portée plus large"],["Clear all","Borrar todo","Limpar tudo","Tout effacer"],["The line runs between the lands the atlas links to each filmmaker. It does not say that either film is about that land, or that the nations are related.","La línea une las tierras que el atlas vincula con cada cineasta. No afirma que ninguna de las películas trate de esa tierra, ni que las naciones estén relacionadas.","A linha liga as terras que o atlas associa a cada cineasta. Não afirma que algum dos filmes trate dessa terra, nem que as nações estejam relacionadas.","La ligne relie les terres que l’atlas associe à chaque cinéaste. Elle n’affirme pas que l’un des films porte sur cette terre, ni que les nations sont liées."],["Theme sources","Fuentes de los temas","Fontes dos temas","Sources des thèmes"],
 ["Draw or move the map","Dibujar o mover el mapa","Desenhar ou mover o mapa","Dessiner ou déplacer la carte"],
 ["Draw across lands · scroll to zoom","Dibuja sobre los territorios · desplaza para ampliar","Desenhe sobre os territórios · role para ampliar","Dessinez à travers les territoires · faites défiler pour zoomer"],
 ["Drag to move · Draw when ready","Arrastra para mover · dibuja cuando quieras","Arraste para mover · desenhe quando quiser","Faites glisser pour déplacer · dessinez quand vous voulez"],
 ["One finger draws · two move","Un dedo dibuja · dos mueven","Um dedo desenha · dois movem","Un doigt dessine · deux déplacent"],
 ["Theme to gather","Tema para reunir","Tema para reunir","Thème à rassembler"],
 ["Lands crossed by your line","Territorios atravesados por tu línea","Territórios atravessados pela sua linha","Territoires traversés par votre ligne"],
 ["Draw a line across the map to gather the films along it: the lands it crosses are listed in order, and can become a thread","Dibuja una línea en el mapa para reunir las películas a lo largo de ella: los territorios que atraviese se enumerarán en orden y podrán formar un hilo","Desenhe uma linha no mapa para reunir os filmes ao longo dela: os territórios atravessados serão listados em ordem e poderão formar um fio","Dessinez une ligne sur la carte pour rassembler les films sur son tracé : les territoires traversés seront listés dans l’ordre et pourront former un fil"],
 ["Draw a line across the map to gather the films of the lands it crosses","Dibuja una línea en el mapa para reunir las películas de los territorios que atraviesa","Desenhe uma linha no mapa para reunir os filmes dos territórios que ela atravessa","Dessinez une ligne sur la carte pour rassembler les films des territoires qu’elle traverse"],
 ["Draw a line to gather films","Dibuja una línea para reunir películas","Desenhe uma linha para reunir filmes","Dessinez une ligne pour rassembler des films"],
 ["The lands it crosses give their films, in the order it crosses them.","Los territorios que atraviesa aportan sus películas, en el orden en que los atraviesa.","Os territórios que ela atravessa oferecem seus filmes, na ordem em que os atravessa.","Les territoires qu’elle traverse apportent leurs films, dans l’ordre où elle les traverse."],
 ["No lands with films crossed. Draw again.","La línea no cruzó territorios con películas. Vuelve a dibujar.","A linha não cruzou territórios com filmes. Desenhe novamente.","La ligne n’a traversé aucun territoire avec des films. Dessinez de nouveau."],
 ["searches the atlas.","busca en el atlas.","busca no atlas.","cherche dans l’atlas."],
 ["brings together the films of the lands crossed by a line you draw on the map. Large themes open with six films; you can add the rest.","trae las películas de los territorios que cruza una línea que dibujas en el mapa. Los temas grandes se abren con seis películas; puedes añadir el resto.","traz os filmes dos territórios cruzados por uma linha que você desenha no mapa. Os temas grandes abrem com seis filmes; você pode adicionar o resto.","apporte les films des territoires traversés par une ligne que vous dessinez sur la carte. Les grands thèmes s’ouvrent avec six films ; vous pouvez ajouter les autres."],
 ["Time dial","Control temporal","Seletor temporal","Curseur temporel"],
 ["See when each land’s first film appears","Ver cuándo aparece la primera película vinculada a cada territorio","Veja quando aparece o primeiro filme vinculado a cada território","Voir quand apparaît le premier film lié à chaque territoire"],
 ["Close the time dial","Cerrar el control temporal","Fechar o seletor temporal","Fermer le curseur temporel"],
 ["Using the Atlas", "Cómo usar el Atlas", "Como usar o Atlas", "Utiliser l’Atlas"],
 ["The names on the Atlas correspond to land, language, or kin named by directors and collectives as their own. Press a name to open its films.","Los nombres del Atlas corresponden a tierras, lenguas o parentescos que directores y colectivos nombran como propios. Pulsa un nombre para abrir sus películas.","Os nomes do Atlas correspondem a terras, línguas ou parentescos que diretores e coletivos nomeiam como seus. Toque em um nome para abrir seus filmes.","Les noms de l’Atlas correspondent à une terre, une langue ou une parenté que des cinéastes et des collectifs désignent comme les leurs. Appuyez sur un nom pour ouvrir ses films."],
 ["Lines connect films that share a theme, illustrating comparative relationships in subject matter, production, and style.", "Las líneas conectan películas que comparten un tema e ilustran relaciones comparativas de temática, producción y estilo.", "As linhas conectam filmes que compartilham um tema e ilustram relações comparativas de temática, produção e estilo.", "Les lignes relient des films qui partagent un thème et illustrent des rapports comparatifs de sujet, de production et de style."],
 ["Lines connect films that share a theme.", "Las líneas conectan películas que comparten un tema.", "As linhas conectam filmes que compartilham um tema.", "Les lignes relient des films qui partagent un thème."],
 ["Films, filmmakers, languages", "Películas, cineastas, lenguas", "Filmes, cineastas, línguas", "Films, cinéastes, langues"],
 ["A to Z, or those at the centre", "De la A a la Z, o los del centro", "De A a Z, ou os do centro", "De A à Z, ou ceux du centre"],
 ["Light every land whose films carry a theme", "Ilumina cada tierra cuyas películas llevan un tema", "Acenda cada terra cujos filmes trazem um tema", "Éclairer chaque terre dont les films portent un thème"],
 ["Form, length, years", "Forma, duración, años", "Forma, duração, anos", "Forme, durée, années"],
 ["Set two films side by side and cite why", "Pon dos películas lado a lado y cita por qué", "Coloque dois filmes lado a lado e cite por quê", "Placer deux films côte à côte et dire pourquoi"],
 ["Drag to turn · scroll to zoom · arrow keys", "Arrastra para girar · desplaza para acercar · flechas del teclado", "Arraste para girar · role para aproximar · setas do teclado", "Faites glisser pour tourner · défilez pour zoomer · flèches du clavier"],
 ["Begin", "Empezar", "Começar", "Commencer"],
 ["Got it", "Entendido", "Entendi", "Compris"],
 ["Close", "Cerrar", "Fechar", "Fermer"],
 ["Themes", "Temas", "Temas", "Thèmes"],
 ["Filmmakers", "Cineastas", "Cineastas", "Cinéastes"],
 ["Enter", "Entrar", "Entrar", "Entrer"],
 ["films", "películas", "filmes", "films"],
 ["filmmakers", "cineastas", "cineastas", "cinéastes"],
 ["What’s new", "Novedades", "Novidades", "Nouveautés"],
 ["New", "Nuevo", "Novo", "Nouveau"],
 ["First on the Atlas this week", "Primera vez en el Atlas esta semana", "Primeira vez no Atlas esta semana", "Première fois sur l’Atlas cette semaine"],
 ["Print", "Imprimir", "Imprimir", "Imprimer"],
 ["Print this film as one page", "Imprimir esta película en una página", "Imprimir este filme em uma página", "Imprimer ce film sur une page"],
 ["Where you are on the Earth. Press to see the whole Earth.", "Dónde está en la Tierra. Pulse para ver toda la Tierra.", "Onde você está na Terra. Toque para ver a Terra inteira.", "Où vous êtes sur la Terre. Appuyez pour voir toute la Terre."],
/* Watch (27 Dec 2026): the ways to watch, a list of films back to back, the back row */
["Free","Gratis","Grátis","Gratuit"],["Free with an account","Gratis con una cuenta","Grátis com uma conta","Gratuit avec un compte"],["With an account","Con una cuenta","Com uma conta","Avec un compte"],["Subscription","Suscripción","Assinatura","Abonnement"],["Rent or buy","Alquiler o compra","Aluguel ou compra","Location ou achat"],["Library or campus","Biblioteca o universidad","Biblioteca ou universidade","Bibliothèque ou campus"],["Paid","De pago","Pago","Payant"],
["Watch at","Ver en","Assistir em","Voir sur"],["This film does not play on this page. Watch it at its source.","Esta película no se reproduce en esta página. Véala en su fuente.","Este filme não é reproduzido nesta página. Assista na fonte.","Ce film n’est pas lu sur cette page. Voyez-le à sa source."],
["In the player","En el reproductor","No reprodutor","Dans le lecteur"],["Play","Reproducir","Reproduzir","Lire"],["Collaborator (Non-Indigenous)","Colaborador (no indígena)","Colaborador (não indígena)","Collaboration (non autochtone)"],["▶ Play","▶ Reproducir","▶ Reproduzir","▶ Lire"],
["Leave","Salir","Sair","Quitter"],["Where you left off,","Donde la dejó:","Onde você parou:","Là où vous vous êtes arrêté :"],["Start again","Empezar de nuevo","Começar de novo","Reprendre au début"],
["Films in this list","Películas de esta lista","Filmes desta lista","Films de cette liste"],["Under ten minutes","Menos de diez minutos","Menos de dez minutos","Moins de dix minutes"],["Leave the list","Salir de la lista","Sair da lista","Quitter la liste"],["Languages","Lenguas","Línguas","Langues"],
["One film in this list is not on Watch and was left out.","Una película de esta lista no está en Ver y se omitió.","Um filme desta lista não está em Assistir e foi omitido.","Un film de cette liste n’est pas sur Voir et a été omis."],["None of the films in this list is on Watch.","Ninguna película de esta lista está en Ver.","Nenhum filme desta lista está em Assistir.","Aucun film de cette liste n’est sur Voir."],
["No film matches.","Ninguna película coincide.","Nenhum filme corresponde.","Aucun film ne correspond."],["Find more through Indigenous film and media networks","Encuentra más en las redes de cine y medios indígenas","Encontre mais nas redes de cinema e mídia indígenas","Trouvez-en davantage dans les réseaux de cinéma et de médias autochtones"],
/* Index, Watch, Saved, Timeline: French pass, 1 Jan 2027. A row below with the English of an earlier row takes its place: the last row of an English is the one used. */
["Type a title or a filmmaker","Escribe un título o un cineasta","Digite um título ou um cineasta","Titre ou cinéaste"],["Copy as an MLA list","Copiar como lista MLA","Copiar como lista MLA","Copier au format MLA"],["Can be watched online","Se puede ver en línea","Pode ser visto on-line","À voir en ligne"],["No link to watch","Sin enlace para ver","Sem link para assistir","Sans lien de visionnement"],
["The atlas has no link to watch these. Some may be shown by a festival, a library or their makers.","El atlas no tiene enlace para ver estas películas. Algunas pueden mostrarse en un festival, una biblioteca o por quienes las hicieron.","O atlas não tem link para assistir a estes filmes. Alguns podem ser exibidos por um festival, uma biblioteca ou quem os fez.","L’atlas n’a pas de lien pour voir ces films. Certains sont peut-être présentés par un festival, une bibliothèque ou leurs cinéastes."],["The list could not be made. Try again.","No se pudo hacer la lista. Inténtalo de nuevo.","Não foi possível fazer a lista. Tente de novo.","La liste n’a pas pu être créée. Réessayez."],["Other","Otros","Outros","Autres"],["Languages →","Lenguas →","Línguas →","Langues →"],["← Return to globe","← Volver al globo","← Voltar ao globo","← Retour au globe"],
["Find more through Indigenous film and media networks","Encuentra más en las redes de cine y medios indígenas","Encontre mais nas redes de cinema e mídia indígenas","Pour voir d’autres films, les réseaux de cinéma et de médias autochtones sont"],["Indigenous film and media networks: here","Redes de cine y medios indígenas: aquí","Redes de cinema e mídia indígenas: aqui","Réseaux de cinéma et de médias autochtones"],["Player","Reproductor","Reprodutor","Lecteur"],["This film does not play on this page. Watch it at its source.","Esta película no se reproduce en esta página. Véala en su fuente.","Este filme não é reproduzido nesta página. Assista na fonte.","Ce film ne peut pas être lu sur cette page. Regardez-le à la source."],["Watch at source","Ver en la fuente","Assistir na fonte","Voir à la source"],["Where you left off,","Donde la dejó:","Onde você parou:","Vous en étiez à"],
["Plays here","Se reproduce aquí","Toca aqui","À voir ici"],["Collaborator (Non-Indigenous)","Colaborador (no indígena)","Colaborador (não indígena)","Collaboration (non autochtone)"],["One film in this list is not on Watch and was left out.","Una película de esta lista no está en Ver y se omitió.","Um filme desta lista não está em Assistir e foi omitido.","Un film de cette liste n’est pas dans Regarder et a été omis."],["None of the films in this list is on Watch.","Ninguna película de esta lista está en Ver.","Nenhum filme desta lista está em Assistir.","Aucun film de cette liste n’est dans Regarder."],["Search films, filmmakers, peoples","Buscar películas, cineastas, pueblos","Buscar filmes, cineastas, povos","Rechercher des films, cinéastes, peuples"],
["Search films","Buscar películas","Buscar filmes","Rechercher des films"],["Newest first","Más recientes primero","Mais recentes primeiro","Les plus récents"],["No film to show.","No hay películas que mostrar.","Nenhum filme para mostrar.","Aucun film à afficher."],["Undated","Sin fecha","Sem data","Sans date"],["✓ Saved","✓ Guardado","✓ Salvo","✓ Enregistré"],["NFB","NFB","NFB","ONF"],["Argentina","Argentina","Argentina","Argentine"],["Belize","Belice","Belize","Belize"],["Bolivia","Bolivia","Bolívia","Bolivie"],["Brazil","Brasil","Brasil","Brésil"],["Canada","Canadá","Canadá","Canada"],["Chile","Chile","Chile","Chili"],["Colombia","Colombia","Colômbia","Colombie"],["Ecuador","Ecuador","Equador","Équateur"],["Kalaallit Nunaat / Greenland","Kalaallit Nunaat / Groenlandia","Kalaallit Nunaat / Groenlândia","Kalaallit Nunaat / Groenland"],
["French Guiana","Guayana Francesa","Guiana Francesa","Guyane française"],["Guyana","Guyana","Guiana","Guyana"],["Mexico","México","México","Mexique"],["Nicaragua","Nicaragua","Nicarágua","Nicaragua"],["Panama","Panamá","Panamá","Panama"],["Peru","Perú","Peru","Pérou"],["Paraguay","Paraguay","Paraguai","Paraguay"],["El Salvador","El Salvador","El Salvador","Salvador"],["Suriname","Surinam","Suriname","Suriname"],["Trinidad and Tobago","Trinidad y Tobago","Trinidad e Tobago","Trinité-et-Tobago"],["United States","Estados Unidos","Estados Unidos","États-Unis"],
["Films you add from filmmaker pages, the timeline and Watch gather here, kept in this browser. Reorder them, add notes, and copy the list into a syllabus.","Las películas que agregas desde las páginas de cineastas, la cronología y Ver se reúnen aquí, guardadas en este navegador. Reordénalas, agrega notas y copia la lista en un programa de curso.","Os filmes que você adiciona nas páginas de cineastas, na linha do tempo e em Assistir ficam reunidos aqui, guardados neste navegador. Reordene-os, acrescente notas e copie a lista para um programa de curso.","Les films que vous ajoutez à partir des pages des cinéastes, de la chronologie et de Regarder sont réunis ici et conservés dans ce navigateur. Changez leur ordre, ajoutez des notes et copiez la liste dans un plan de cours."],["Copy as syllabus","Copiar como programa","Copiar como programa","Copier pour un plan de cours"],
["Clear list","Vaciar la lista","Limpar a lista","Effacer la liste"],["Nothing here yet. Use “Save” on any film.","Aún no hay nada aquí. Usa «Guardar» en cualquier película.","Ainda não há nada aqui. Use “Salvar” em qualquer filme.","Rien ici pour l’instant. Le bouton «\u00A0Enregistrer\u00A0» d’un film l’ajoute à cette liste."],["Notes, week, discussion questions…","Notas, semana, preguntas para el debate…","Notas, semana, perguntas para discussão…","Notes, semaine, questions de discussion…"],["Copied. Paste it into your syllabus.","Copiado. Pégalo en tu programa de curso.","Copiado. Cole no seu programa de curso.","Copié. Collez la liste dans votre plan de cours."],["Select the list to copy it.","Selecciona la lista para copiarla.","Selecione a lista para copiá-la.","Sélectionnez la liste pour la copier."],
["Clear your screening list?","¿Vaciar tu lista de proyección?","Limpar sua lista de exibição?","Effacer votre liste de projection\u202F?"],["Saved in this browser. Only you see these.","Guardado en este navegador. Solo tú lo ves.","Salvo neste navegador. Só você vê.","Enregistrés dans ce navigateur. Personne d’autre ne les voit."],["Lands","Tierras","Terras","Terres"],["＋ Screening list","＋ Lista de proyección","＋ Lista de exibição","＋ Liste de projection"],["Earlier films of this year","Películas anteriores de este año","Filmes anteriores deste ano","Films précédents de cette année"],["More films of this year","Más películas de este año","Mais filmes deste ano","Films suivants de cette année"],
["here","aquí","aqui","ici"]
];
const IDX={es:1,pt:2,fr:3};
const DICT={};for(const row of T)DICT[row[0]]=row;
/* Record pages, Themes, Languages, Corrections, header and foot: French pass, 1 Jan 2027.
   A pattern's answer may be a function: it is given what the pattern caught, after the whole string. */
const each=f=>['es','pt','fr'].map((l,j)=>(...m)=>f(l,j,...m));
/* a day as the language writes it, from 2027-01-01 or 1 January 2027; French says "1er janvier 2027" */
const MONTHS=[...Array(12)].map((_,j)=>new Date(Date.UTC(2000,j,1)).toLocaleDateString('en-GB',{month:'long',timeZone:'UTC'}));
function day(s,l){
 let m=s.match(/^(\d{4})-(\d\d)-(\d\d)$/),d;
 if(m)d=new Date(Date.UTC(m[1],m[2]-1,m[3]));else if((m=s.match(/^(\d{1,2}) ([A-Z][a-z]+) (\d{4})$/)))d=new Date(Date.UTC(m[3],MONTHS.indexOf(m[2]),m[1]));
 if(!d||isNaN(d))return s;
 const t=d.toLocaleDateString(l,{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});return l==='fr'?t.replace(/^1 /,'1er '):t;
}
/* what a pattern caught, as the reader's language writes it: French has 5 065 and 1er janvier 2027; the other languages keep what they have */
const local=s=>lang!=='fr'||!s?s||'':/^\d{1,3}(,\d{3})+$/.test(s)?Number(s.replace(/,/g,'')).toLocaleString('fr'):/^\d{4}-\d\d-\d\d$/.test(s)?day(s,'fr'):s;
/* French "de" before a name: d’Alanis Obomsawin, de Mike Mitchell */
const de=n=>/^[aeiou]/i.test(n.normalize('NFD'))?'d’'+n:'de '+n;
const themeWord=t=>window.atlasThemeWord?.(t,lang)||t;
const KIND={People:['Pueblo','Povo','Peuple'],Land:['Tierra','Terra','Terre'],Language:['Lengua','Língua','Langue']};
const SOURCE_FOR={credit:['créditos','créditos','générique'],themes:['temas','temas','thèmes'],topics:['temas','temas','thèmes'],languages:['lenguas','línguas','langues'],image:['imagen','imagem','image']};
const RECORD={maker:['cineasta','cineasta','cinéaste'],film:['película','filme','film'],land:['tierra','terra','terre'],record:['registro','registro','fiche']};
/* the countries a filmmaker's page names after the people: "· United States" */
const COUNTRY={'United States':['Estados Unidos','Estados Unidos','États-Unis'],'Canada':['Canadá','Canadá','Canada'],'Brazil':['Brasil','Brasil','Brésil'],'Mexico':['México','México','Mexique'],
 'Colombia':['Colombia','Colômbia','Colombie'],'Ecuador':['Ecuador','Equador','Équateur'],'Peru':['Perú','Peru','Pérou'],'Bolivia':['Bolivia','Bolívia','Bolivie'],'Chile':['Chile','Chile','Chili'],
 'Argentina':['Argentina','Argentina','Argentine'],'Panama':['Panamá','Panamá','Panama'],'Paraguay':['Paraguay','Paraguai','Paraguay'],'Uruguay':['Uruguay','Uruguai','Uruguay'],
 'French Guiana':['Guayana Francesa','Guiana Francesa','Guyane française'],'Belize':['Belice','Belize','Belize'],'Nicaragua':['Nicaragua','Nicarágua','Nicaragua'],'Guyana':['Guyana','Guiana','Guyana'],
 'Trinidad and Tobago':['Trinidad y Tobago','Trinidad e Tobago','Trinité-et-Tobago'],'Suriname':['Surinam','Suriname','Suriname'],'Barbados':['Barbados','Barbados','Barbade'],
 'Greenland':['Groenlandia','Groenlândia','Groenland'],'Location not assigned':['Lugar sin asignar','Local não atribuído','Lieu non attribué']};
const PAT=[
 /* John's three sentences (1 Jan 2027) */
 [/^There are ([\d,]+) of ([\d,]+) films adjoined to a theme so far\.$/,["Hay $1 de $2 películas vinculadas a un tema por ahora.","Há $1 de $2 filmes vinculados a um tema até agora.","À ce jour, $1 des $2 films sont rattachés à un thème."]],
 [/^There are (\d+) languages across ([\d,]+) films that have been catalogued so far\.$/,["Hay $1 lenguas en $2 películas catalogadas hasta ahora.","Há $1 línguas em $2 filmes catalogados até agora.","On compte $1 langues dans les $2 films catalogués à ce jour."]],
 [/^There are ([\d,]+) films on the public map; ([\d,]+) have a year noted in their sources\. They are shown here by decade\. ([\d,]+) have no year recorded yet\.$/,["Hay $1 películas en el mapa público; $2 tienen un año indicado en sus fuentes. Se muestran aquí por década. $3 aún no tienen año registrado.","Há $1 filmes no mapa público; $2 têm um ano indicado em suas fontes. Aparecem aqui por década. $3 ainda não têm ano registrado.","La carte publique compte $1 films\u202F; $2 ont une année indiquée dans leurs sources. Ils figurent ici par décennie. $3 n’ont pas encore d’année indiquée."]],
 /* Index, Watch, Saved, Timeline: French pass, 1 Jan 2027 */
 [/^0 films$/,["0 películas","0 filmes","Aucun film"]], [/^0 filmmakers$/,["0 cineastas","0 cineastas","Aucun cinéaste"]], [/^0 languages$/,["0 lenguas","0 línguas","Aucune langue"]],
 /* a decade (a year ending in 0: the collective 1491s is a name): short where there is no room (the strip of Watch, under the bars of the Timeline), in full elsewhere */
 [/^(\d{3}0)s$/,["$1","$1","$1"],"#jump,.bars i,.decades .d"], [/^(\d{3}0)s$/,["Años $1","Anos $1","Années $1"]], [/^← (\d{3}0)s$/,["← Años $1","← Anos $1","← Années $1"]], [/^(\d{3}0)s →$/,["Años $1 →","Anos $1 →","Années $1 →"]], [/^Earlier: (\d{3}0)s$/,["Década anterior: años $1","Década anterior: anos $1","Décennie précédente\u00A0: années $1"]], [/^Later: (\d{3}0)s$/,["Década siguiente: años $1","Década seguinte: anos $1","Décennie suivante\u00A0: années $1"]],
 [/^([\d,]+) films in the (\d{3}0)s$/,["$1 películas en los años $2","$1 filmes nos anos $2","$1 films dans les années $2"]], [/^1 film in the (\d{3}0)s$/,["1 película en los años $1","1 filme nos anos $1","1 film dans les années $1"]], [/^No film in the (\d{3}0)s$/,["Ninguna película en los años $1","Nenhum filme nos anos $1","Aucun film dans les années $1"]], [/^([\d,]+) films, by year and title\.$/,["$1 películas, por año y título.","$1 filmes, por ano e título.","$1 films, par année et par titre."]], [/^1 film, by year and title\.$/,["1 película, por año y título.","1 filme, por ano e título.","1 film, par année et par titre."]],
 [/^(\d{4}), ([\d,]+) films$/,["$1, $2 películas","$1, $2 filmes","$1, $2 films"]], [/^(\d{4}), 1 film$/,["$1, 1 película","$1, 1 filme","$1, 1 film"]], [/^(\d+)–(\d+) of ([\d,]+) stills$/,["$1–$2 de $3 imágenes","$1–$2 de $3 imagens","$1–$2 sur $3 images"]], [/^(\d+)–(\d+) of 1 still$/,["$1–$2 de 1 imagen","$1–$2 de 1 imagem","$1–$2 sur 1 image"]],
 /* a count standing alone; a choice in a menu with its count; what was searched for */
 [/^([\d,]+)$/,["$1","$1","#1"],".ix-row>.ix-n:not(.yr,.len),.shelf-head .n,.az-sec h2>small,.places small,.bars b,.tabs small"], [/^All in (.+) \(([\d,]+)\)$/,["Todo en %1 ($2)","Tudo em %1 ($2)","%1\u00A0: tous les thèmes (#2)"],"#theme"], [/^(.+) \(([\d,]+)\)$/,["%1 ($2)","%1 ($2)","%1 (#2)"],".ix-select,#theme,#genre"], [/^“(.+)”$/,["«$1»","“$1”","«\u00A0$1\u00A0»"],".ix-chosen"], [/^Saved \(([\d,]+)\)$/,["Guardados ($1)","Salvos ($1)","Enregistrés (#1)"]],
 /* Watch: the player, the shelves, the strip of letters or decades; the name on the tab; the chip of a filter, a link in parts */
 [/^Player: (.+)$/,["Reproductor: $1","Reprodutor: $1","Lecteur\u00A0: $1"],"#now"], [/^Back to (.+)$/,["Volver a $1","Voltar a $1","Film précédent\u00A0: $1"],"#steps"], [/^On to (.+)$/,["Seguir con $1","Seguir com $1","Film suivant\u00A0: $1"],"#steps"], [/^Scroll (.+) back$/,["%1: películas anteriores","%1: filmes anteriores","%1\u00A0: films précédents"],"#browse"], [/^Scroll (.+) on$/,["%1: películas siguientes","%1: filmes seguintes","%1\u00A0: films suivants"],"#browse"], [/^All ([\d,]+) →$/,["Las $1 →","Todos os $1 →","Voir les #1 →"],"#browse"],
 [/^Jump to (\d{3}0)s$/,["Ir a los años $1","Ir para os anos $1","Aller aux années $1"],"#jump"], [/^Jump to Undated$/,["Ir a las películas sin fecha","Ir para os filmes sem data","Aller aux films sans date"],"#jump"], [/^Jump to #$/,["Ir a números y otras escrituras","Ir para números e outras escritas","Aller aux chiffres et autres écritures"],"#jump"], [/^Jump to (.+)$/,["Ir a $1","Ir para $1","Aller à $1"],"#jump"], [/^(.+): no films$/,["$1: sin películas","$1: sem filmes","$1\u00A0: aucun film"],"#jump"],
 [/^(Watch|Saved|Timeline) · Indigenous Cinema Atlas$/,["%1 · Indigenous Cinema Atlas","%1 · Indigenous Cinema Atlas","%1 · Indigenous Cinema Atlas"],"title"], [/^(\d{3}0s) · Timeline · Indigenous Cinema Atlas$/,["%1 · Cronología · Indigenous Cinema Atlas","%1 · Linha do tempo · Indigenous Cinema Atlas","%1 · Chronologie · Indigenous Cinema Atlas"],"title"],
 [/^Remove filter: (.+)$/,["Quitar el filtro: %1","Remover o filtro: %1","Retirer le filtre\u00A0: %1"],"#pick"], [/^(.+) and (.+)$/,["%1 y %2","%1 e %2","%1 et %2"],"#pick"], [/^(.+), (.+)$/,["%1, %2","%1, %2","%1, %2"],"#pick"], [/^(.+), part (\d+|[IVX]+)$/,["%1, parte $2","%1, parte $2","%1, partie $2"],"#now-ways,#now-external,.badge,.q-item"], [/^(.+), episode (\d+|[IVX]+)$/,["%1, episodio $2","%1, episódio $2","%1, épisode $2"],"#now-ways,#now-external,.badge,.q-item"], [/^(.+), chapter (\d+|[IVX]+)$/,["%1, capítulo $2","%1, capítulo $2","%1, chapitre $2"],"#now-ways,#now-external,.badge,.q-item"],
 [/^Updated (\d{1,2} [A-Z][a-z]+ \d{4})$/,each((l,j,m,d)=>['Actualizado el ','Atualizado em ','Mis à jour le '][j]+day(d,l))],
 [/^and (\d+) others$/,["y $1 más","e mais $1",(m,n)=>'et '+n+(n==='1'?' autre':' autres')]],
 [/^(.+) with$/,each((l,j,m,r)=>(DICT[r]?.[j+1]||r)+[' con',' com',' avec'][j])],
 [/^\((People|Land|Language)\)(,?)$/,each((l,j,m,k,c)=>'('+KIND[k][j]+')'+c)],
 [/^· ((?:credit|themes|topics|languages|image)(?:, (?:credit|themes|topics|languages|image))*)$/,each((l,j,m,list)=>'· '+list.split(', ').map(w=>SOURCE_FOR[w][j]).join(', '))],
 [/^· ([A-Z][^·]*)$/,each((l,j,m,c)=>'· '+c.split(' / ').map(v=>COUNTRY[v]?.[j]||v).join(' / '))],
 [/^Also credited as (.+)$/,["También en los créditos como $1","Também nos créditos como $1",(m,n)=>'Également au générique sous '+(n.includes(', ')?'les noms ':'le nom ')+de(n)]],
 [/^([\d,]+) filmmakers on the public map, each with a permanent page you can cite\. (\d+) Collaborators? \(Non-Indigenous\) (?:is|are) also listed, labeled, and not counted\.$/,each((l,j,m,n,c)=>[
  n+' cineastas en el mapa público, cada uno con una página permanente que se puede citar. '+(c==='1'?'También figura 1 colaborador (no indígena), señalado como tal y no contado.':'También figuran '+c+' colaboradores (no indígenas), señalados como tales y no contados.'),
  n+' cineastas no mapa público, cada um com uma página permanente que pode ser citada. '+(c==='1'?'Também consta 1 colaborador (não indígena), identificado como tal e não contado.':'Também constam '+c+' colaboradores (não indígenas), identificados como tais e não contados.'),
  local(n)+' cinéastes sur la carte publique, chacun avec une page permanente que l’on peut citer. '+(c==='1'?'1 collaboration (non autochtone) figure aussi dans la liste, signalée comme telle et non comptée.':c+' collaborations (non autochtones) figurent aussi dans la liste, signalées comme telles et non comptées.')][j])],
 [/^([\d,]+) (films?) in the (\d{4})s$/,each((l,j,m,n,f,d)=>local(n)+' '+[f==='film'?'película en los años ':'películas en los años ',f==='film'?'filme nos anos ':'filmes nos anos ',f+' dans les années '][j]+d)],
 [/^([\d,]+) (films?) · (.+)$/,each((l,j,m,n,f,note)=>local(n)+' '+[f==='film'?'película':'películas',f==='film'?'filme':'filmes',f][j]+' · '+(DICT[note]?.[j+1]||note))],
 [/^Watch (\d+)$/,["Ver $1","Assistir $1","$1 à regarder"]],
 [/^(Previous|Next) (?:theme|topic): (.+)$/,each((l,j,m,w,t)=>({Previous:['Tema anterior','Tema anterior','Thème précédent'],Next:['Tema siguiente','Próximo tema','Thème suivant']})[w][j]+(l==='fr'?'\u00a0: ':': ')+themeWord(t))],
 [/^ISO code (\S+)( ↗)?$/,["Código ISO $1$2","Código ISO $1$2","Code ISO $1$2"]],
 [/^Record context · (.+)$/,each((l,j,m,list)=>['Registro en cuestión','Registro em questão','Fiche en question'][j]+' · '+list.replace(/\b(maker|film|land|record): /g,(x,k)=>RECORD[k][j]+(l==='fr'?'\u00a0: ':': ')))],
 [/^FormSubmit says the receiving address must be activated\. It may have requested an activation email, but delivery has not been verified\. Your correction was NOT delivered\. Details: (.*)$/,each((l,j,m,d)=>[
  'FormSubmit indica que la dirección de recepción debe activarse. Puede haber pedido un correo de activación, pero su entrega no está verificada. Su corrección NO se entregó. Detalles: ',
  'O FormSubmit informa que o endereço de recebimento precisa ser ativado. Pode ter solicitado um e-mail de ativação, mas a entrega não foi verificada. Sua correção NÃO foi entregue. Detalhes: ',
  'FormSubmit indique que l’adresse de réception doit être activée. Un courriel d’activation a peut-être été demandé, mais rien ne confirme qu’il est arrivé. Votre correction n’a PAS été transmise. Détails\u00a0: '][j]+(DICT[d]?.[j+1]||d))],
 [/^FormSubmit refused the request\. Your correction has NOT been delivered\. Details: (.*)$/,each((l,j,m,d)=>[
  'FormSubmit rechazó la solicitud. Su corrección NO se entregó. Detalles: ','O FormSubmit recusou a solicitação. Sua correção NÃO foi entregue. Detalhes: ',
  'FormSubmit a refusé la demande. Votre correction n’a PAS été transmise. Détails\u00a0: '][j]+(DICT[d]?.[j+1]||d))],
 [/^Back to (.+)$/,["Volver a $1","Voltar a $1","Retour à $1"]],
 [/^On to (.+)$/,["Seguir con $1","Seguir com $1","Passer à $1"]],
 [/^([\d,]+) films in this list are not on Watch and were left out\.$/,["$1 películas de esta lista no están en Ver y se omitieron.","$1 filmes desta lista não estão em Assistir e foram omitidos.","$1 films de cette liste ne sont pas dans Regarder et ont été omis."]],
 [/^After (.+)$/,["Después de $1","Depois de $1","Après $1"]],
 [/^Why does (.+) follow (.+)\?$/,["¿Por qué $1 viene después de $2?","Por que $1 vem depois de $2?","Pourquoi $1 vient-il après $2 ?"]],
 [/^([\d,]+) filmmakers share index references\. Open a land reference to explore more\.$/,["$1 cineastas comparten referencias del índice. Abre una referencia territorial para explorar más.","$1 cineastas compartilham referências do índice. Abra uma referência territorial para explorar mais.","$1 cinéastes partagent des références dans l’index. Ouvrez une référence territoriale pour en explorer davantage."]],
 [/^([\d,]+) filmmakers on the public map, each with a permanent page you can cite\.$/,["$1 cineastas en el mapa público, cada uno con una página permanente que se puede citar.", "$1 cineastas no mapa público, cada um com uma página permanente que pode ser citada.", "$1 cinéastes sur la carte publique, chacun avec une page permanente que l’on peut citer."]],
 [/^([\d,]+) films on the public map\. ([\d,]+) have a year and are shown here by decade; ([\d,]+) have no year recorded yet\.$/,["$1 películas en el mapa público. $2 tienen año y se muestran aquí por década; $3 aún no tienen año registrado.", "$1 filmes no mapa público. $2 têm ano e aparecem aqui por década; $3 ainda não têm ano registrado.", "$1 films sur la carte publique. $2 sont datés et figurent ici par décennie\u202F; $3 n’ont pas encore d’année indiquée."]],
 [/^Download the public atlas as spreadsheets\. Exported ([\d-]+)\. ([\d,]+) films by ([\d,]+) filmmakers; a film with two directors has one row for each\.$/,["Descarga el atlas público en hojas de cálculo. Exportado el $1. $2 películas de $3 cineastas; una película con dos directores tiene una fila para cada uno.", "Baixe o atlas público em planilhas. Exportado em $1. $2 filmes de $3 cineastas; um filme com dois diretores tem uma linha para cada um.", "Téléchargez l’atlas public en tableurs. Exporté le $1. $2 films de $3 cinéastes ; un film à deux réalisateurs a une ligne pour chacun."]],
 [/^([\d,]+) Indigenous languages across ([\d,]+) films with a recorded language, of ([\d,]+) films on the public map\. Each language links to its Glottolog entry; where a credit names a language group rather than one variety, the group is linked\. Languages are recorded only as a film’s credits or synopsis state them\. Updated ([\d-]+)\.$/,["$1 lenguas indígenas en $2 películas con lengua registrada, de $3 películas en el mapa público. Cada lengua enlaza a su entrada en Glottolog; cuando un crédito nombra un grupo de lenguas y no una variedad, se enlaza el grupo. Las lenguas se registran solo como las indican los créditos o la sinopsis de la película. Actualizado el $4.", "$1 línguas indígenas em $2 filmes com língua registrada, de $3 filmes no mapa público. Cada língua leva à sua entrada no Glottolog; quando um crédito nomeia um grupo de línguas e não uma variedade, o grupo é indicado. As línguas são registradas apenas como os créditos ou a sinopse do filme as indicam. Atualizado em $4.", "$1 langues autochtones dans $2 films dont la langue est indiquée, sur les $3 films de la carte publique. Chaque langue renvoie à sa fiche Glottolog\u202f; quand le générique nomme un groupe de langues plutôt qu’une variété, le lien mène au groupe. Les langues sont consignées uniquement telles que le générique ou le synopsis du film les indique. Mis à jour le $4."]],
 [/^Films by decade, (\d{4})s–(\d{4})s$/,["Películas por década, $1–$2", "Filmes por década, $1–$2", "Films par décennie, des années $1 aux années $2"]],
 [/^(\d+) undated$/,["$1 sin fecha", "$1 sem data", "$1 sans date"]],
 [/^Add films to “(.+)”: search, or gather them along a line\.$/,["Añade películas a «$1»: busca o reúnelas a lo largo de una línea.","Adicione filmes a «$1»: busque ou reúna-os ao longo de uma linha.","Ajoutez des films à « $1 » : cherchez, ou rassemblez-les le long d’une ligne."]],
 [/^“(.+)” · (\d+) films\. Link two of them and say why they connect\.$/,["«$1» · $2 películas. Vincula dos de ellas y di por qué se relacionan.","«$1» · $2 filmes. Vincule dois deles e diga por que se relacionam.","« $1 » · $2 films. Reliez-en deux et dites ce qui les relie."]],
 [/^No lands with (.+) films crossed\. Draw again\.$/,["La línea no cruzó territorios con películas de $1. Vuelve a dibujar.","A linha não cruzou territórios com filmes de $1. Desenhe novamente.","La ligne n’a traversé aucun territoire avec des films de $1. Dessinez de nouveau."]],
 [/^There are ([\d,]+) of ([\d,]+) films tagged with a theme or themes so far, each from a published synopsis, with its source and link\. While a film can carry several themes, its primary theme is listed first in the data\. Updated ([\d-]+)\.$/,["Hay $1 de $2 películas con uno o más temas por ahora, cada uno tomado de una sinopsis publicada, con su fuente y su enlace. Aunque una película puede tener varios temas, su tema principal aparece primero en los datos. Actualizado el $3.", "Há $1 de $2 filmes com um ou mais temas até agora, cada um tirado de uma sinopse publicada, com sua fonte e seu link. Embora um filme possa ter vários temas, o tema principal aparece primeiro nos dados. Atualizado em $3.", "À ce jour, $1 des $2 films portent un ou plusieurs thèmes, chacun tiré d’un synopsis publié, avec sa source et son lien. Un film peut porter plusieurs thèmes\u202f; son thème principal figure en premier dans les données. Mis à jour le $3."]],
 [/^([\d,]+) filmmakers & collectives$/,['$1 cineastas y colectivos','$1 cineastas e coletivos','$1 cinéastes et collectifs']],
 [/^([\d,]+) filmmakers with land links(.*)$/,['$1 cineastas con vínculos a tierras$2','$1 cineastas com vínculos a terras$2','$1 cinéastes liés à des territoires$2']],
 [/^([\d,]+) filmmakers linked to ([\d,]+) land entries$/,['$1 cineastas vinculados a $2 tierras','$1 cineastas vinculados a $2 terras','$1 cinéastes liés à $2 territoires']],
 [/^([\d,]+) entries$/,['$1 entradas','$1 entradas','$1 entrées']],
 [/^([\d,]+) films$/,['$1 películas','$1 filmes','#1 films']],
 [/^Other films by (.+)$/,["Otras películas de $1","Outros filmes de $1",(m,n)=>'Autres films '+de(n)]],
 [/^All ([\d,]+) films by (.+)$/,["Las $1 películas de $2","Todos os $1 filmes de $2",(m,c,n)=>'Les '+local(c)+' films '+de(n)]],
 [/^(\d+) of (\d+) films, the nearest in years$/,["$1 de $2 películas, las más cercanas en años","$1 de $2 filmes, os mais próximos em anos","$1 films sur $2, les plus proches dans le temps"]],
 [/^Watch · (.+ ↗)$/,["Ver · $1","Assistir · $1","Voir · $1"]],[/^Image · (.+ ↗)$/,["Imagen · $1","Imagem · $1","Image · $1"]],
 [/^1 film$/,['1 película','1 filme','1 film']],[/^1 filmmaker$/,['1 cineasta','1 cineasta','1 cinéaste']],[/^([\d,]+) filmmakers$/,['$1 cineastas','$1 cineastas','$1 cinéastes']],
 [/^1 language$/,['1 lengua','1 língua','1 langue']],[/^([\d,]+) languages$/,['$1 lenguas','$1 línguas','$1 langues']],
 [/^1 film chosen$/,['1 película elegida','1 filme escolhido','1 film choisi']],[/^([\d,]+) films chosen$/,['$1 películas elegidas','$1 filmes escolhidos','$1 films choisis']],
 [/^1 credited to (.+)$/,["1 acreditada a $1","1 creditado a $1","1 avec $1 au générique"]],[/^([\d,]+) credited to (.+)$/,["$1 acreditadas a $2","$1 creditados a $2","$1 avec $2 au générique"]],[/^Credited to (.+)$/,["Acreditadas a $1","Creditados a $1","Avec $1 au générique"]],
 [/^Language is recorded for ([\d,]+) of ([\d,]+) films\.$/,["La lengua consta en $1 de $2 películas.","A língua consta em $1 de $2 filmes.","La langue est indiquée pour $1 films sur $2."]],
 [/^Genre is recorded for ([\d,]+) of ([\d,]+) films\.$/,["El género consta en $1 de $2 películas.","O gênero consta em $1 de $2 filmes.","Le genre est indiqué pour $1 films sur $2."]],
 [/^Form is recorded for ([\d,]+) of ([\d,]+) films\.$/,["La forma consta en $1 de $2 películas.","A forma consta em $1 de $2 filmes.","La forme est indiquée pour $1 films sur $2."]],
 [/^Theme is recorded for ([\d,]+) of ([\d,]+) films\.$/,["El tema consta en $1 de $2 películas.","O tema consta em $1 de $2 filmes.","Le thème est indiqué pour $1 films sur $2."]],
 [/^Topic is recorded for ([\d,]+) of ([\d,]+) films\.$/,["El tema consta en $1 de $2 películas.","O tema consta em $1 de $2 filmes.","Le thème est indiqué pour $1 films sur $2."]],
 [/^Year is recorded for ([\d,]+) of ([\d,]+) films\.$/,["El año consta en $1 de $2 películas.","O ano consta em $1 de $2 filmes.","L’année est indiquée pour $1 films sur $2."]],
 [/^Film language|^Any language/,null],
 [/^Before ([\d,]+)$/,["Antes de $1","Antes de $1","Avant $1"]],
 [/^([\d,]+) films · ([\d,]+) of ([\d,]+) lands$/,["$1 películas · $2 de $3 territorios","$1 filmes · $2 de $3 territórios","$1 films · $2 territoires sur $3"]],
 [/^A land lights up in the year of the earliest dated film by a filmmaker linked to it\. ([\d,]+) films have no year recorded yet and are not counted\.$/,["Un territorio se ilumina en el año de la primera película fechada de un cineasta vinculado a él. $1 películas aún no tienen año registrado y no se cuentan.","Um território se ilumina no ano do primeiro filme datado de um cineasta a ele vinculado. $1 filmes ainda não têm ano registrado e não são contados.","Un territoire s’éclaire à l’année du premier film daté d’un cinéaste qui lui est lié. $1 films n’ont pas encore d’année enregistrée et ne sont pas comptés."]]
];
/* Index, Watch, Saved, Timeline: French pass, 1 Jan 2027: English that is said another way in one place, or left alone there. Read before the table. */
const HERE=[
 [/^Saved$/,["Guardado","Salvo","Enregistré"],"#now-ribbon,[data-card-save]"],
 [/^Watch$/,["Ver","Assistir","Voir"],"#list"],
 // a still of the Timeline is named by its film: nothing in the name is changed but what is said after it
 [/^(.+), can be watched online$/,["$1, se puede ver en línea","$1, pode ser visto on-line","$1, à voir en ligne"],".tl-stills"],[/^(.+)$/,["$1","$1","$1"],".tl-stills"]
];
let lang='en';
try{lang=new URLSearchParams(location.search).get('lang')||localStorage.getItem('atlas-ui-lang')||'en';}catch(e){}
if(!LANGS[lang])lang='en';
const orig=new WeakMap(),origAttr=new WeakMap();
/* The five theme families are shown as single words (John, 28 Nov). The data keeps its longer keys; this is the one place the shown word is set. */
const FAMILY={'Land and Environment':'Land','Sovereignty and Politics':'Sovereignty','Knowledge and Continuity':'Knowledge','Lives and Relations':'Relationality','Expression and Representation':'Expressiveness'};
function shownEn(v){let s=String(v);if(s.indexOf(' and ')<0)return v;for(const k in FAMILY)if(s.includes(k))s=s.replace(k,FAMILY[k]);return s===String(v)?v:s;}
const SKIP='#atlas,#map-caption,#map-tip,#country-rail>button span,script,style,.land-word-label,[translate="no"],.ix-asis';
/* Record pages and Themes (1 Jan 2027): where a page names a theme, a form or a length, the word comes from assets/theme-names.js, as on the Atlas;
   under a column of the decade chart French writes the decade's first year (the column's own title says "dans les années 1990"). */
const THEME_AT='.themes,.fm,.film dd,.facet-index .nm,.facet-bar.own,article.theme>h1';
function here(e,s){
 const k=s.trim();
 if(lang==='fr'&&/^\d{4}s$/.test(k)&&e.matches('.decades .d'))return s.replace(k,k.slice(0,4));
 const w=e.closest(THEME_AT)&&window.atlasThemeWord?.(k,lang);return w&&w!==k?s.replace(k,w):null;
}
const DATA_ZONE='#index-list,#search-relay,#selection-crumbs,#featured-weave .fw-body';
/* A pattern's sentence (1 Jan 2027). $1 is the first group as it stands, and a count written 5,065 is written as the language writes it (French: 5 065);
   #1 is a count however it stands (1630); %1 is the group put into the language, where the table or the theme list has it.
   A pattern with a third item holds only inside that place. el is the element the words stand in. */
const count=v=>lang==='fr'?v.replace(/,/g,'').replace(/\B(?=(\d{3})+$)/g,'\u202F'):v;
const word=(v,el)=>tr(v,el)??(window.atlasThemeWord?.(v,lang)||v);
function sentence(list,k,el){
 for(const [re,out,where] of list){const m=out&&k.match(re);if(!m||where&&!el?.closest(where))continue;
  const o=out[IDX[lang]-1];if(typeof o==='function')return o(...m);
  return o.replace(/([$#%])(\d)/g,(x,kind,d)=>{const v=m[d]??'';return kind==='%'?word(v,el):kind==='#'?count(v):local(v)});}
 return null;
}
function tr(en,el){
 // the outside arrow carries a sign that keeps it a letter on phones; the words are listed without it
 if(en.includes('\uFE0E')){const t=tr(en.replace(/\uFE0E/g,''),el);return t&&t.replace(/↗/g,'↗\uFE0E');}
 const k=en.trim();if(!k)return null;const i=IDX[lang];
 const here=sentence(HERE,k,el);if(here!=null)return en.replace(k,()=>here);
 /* A live Connect guide includes the actual theme and number of films. */
 const guide=k.match(/^“(.+?)” runs through ([\d,]+) films\. Connect two films to say how they meet: answers, echoes, shares land, or your own words\.$/);
 if(guide){
  const theme=DICT[guide[1]]?.[i]||guide[1],n=guide[2];
  const msg={
   es:'«'+theme+'» recorre '+n+' películas. Conecta dos películas para explicar cómo se relacionan: una responde a la otra, se hacen eco, comparten territorio o se vinculan con tus propias palabras.',
   pt:'«'+theme+'» percorre '+n+' filmes. Conecte dois filmes para explicar como se relacionam: um responde ao outro, ecoam, compartilham território ou se vinculam com suas próprias palavras.',
   fr:'«'+theme+'» traverse '+n+' films. Reliez deux films pour expliquer leur rencontre : réponse, écho, territoire partagé ou vos propres mots.'
  };
  return en.replace(k,msg[lang]);
 }
 const row=DICT[k];if(row)return en.replace(k,row[i]);
 const evidence=k.match(/^(Shared theme|Same mapped land|Same people|Same filmmaker|Same published language): (.+)$/);
 if(evidence){const prefixes={'Shared theme':['Tema compartido','Tema compartilhado','Thème commun'],'Same mapped land':['Mismo territorio indexado','Mesmo território indexado','Même territoire indexé'],'Same people':['Mismo pueblo','Mesmo povo','Même peuple'],'Same filmmaker':['Mismo cineasta','Mesmo cineasta','Même cinéaste'],'Same published language':['Misma lengua registrada','Mesma língua registrada','Même langue documentée']};const value=evidence[1]==='Shared theme'?evidence[2].split(' · ').map(term=>DICT[term]?.[i]||term).join(' · '):evidence[2];return en.replace(k,prefixes[evidence[1]][i-1]+': '+value);}
 if(k.includes(' · ')){const parts=k.split(' · ');if(parts.every(p=>DICT[p]||/^[\d,]+$/.test(p)))return en.replace(k,parts.map(p=>DICT[p]?DICT[p][i]:p).join(' · '));}
 const said=sentence(PAT,k,el);return said==null?null:en.replace(k,()=>said);
}
/* A Connect toolbar label is split in two (.cm-a shows alone when the bar is short): translate the whole label, split at its first space. */
function cmLabel(n){
 const p=n.parentElement,l=p&&p.parentElement;if(!l||!l.classList||!l.classList.contains('cm-label')||!p.matches('.cm-a,.cm-b'))return false;
 const a=l.querySelector(':scope>.cm-a'),b=l.querySelector(':scope>.cm-b');if(!a||!b)return false;
 const cur=a.textContent+b.textContent;let o=orig.get(l);
 if(o===undefined||(cur!==o&&cur!==l.__atlasT)){o=cur;orig.set(l,o);}
 const t=lang==='en'?o:tr(o);if(t==null||cur===t)return true;
 const k=t.indexOf(' ');l.__atlasT=t;put(a,k<0?t:t.slice(0,k));put(b,k<0?'':t.slice(k));return true;
}
/* edit the text node in place: replacing it would end the walk that is visiting it */
function put(el,v){const f=el.firstChild;if(f&&f.nodeType===3&&!f.nextSibling){if(f.nodeValue!==v)f.nodeValue=v;}else if(el.textContent!==v)el.textContent=v;
}
function textNode(n){
 const p=n.parentElement;if(!p||p.closest(SKIP))return;
 if(cmLabel(n))return;
 if(p.closest(DATA_ZONE)&&!p.closest('button,summary,label,select,option,optgroup,.index-tools,#index-tools')&&!p.closest('.adjacent-visible h3,.adjacent-visible p.meta'))return;
 let o=orig.get(n);const cur=n.nodeValue;
 if(o===undefined||(cur!==o&&cur!==n.__atlasT)){o=cur;orig.set(n,o);}
 if(lang==='en'){const w=shownEn(o);if(cur!==w){n.__atlasT=w;n.nodeValue=w;}return;}
 let t=tr(o,p);
 // a theme or a genre, with its number or without; the words are in assets/theme-names.js
 if(t==null&&p.closest('#weave-theme-start,.cm-theme-select,#ws-theme-all,.ix-select,.ix-chosen,#theme,#genre,#now-in,#now-by')){const m=o.trim().match(/^(All in )?(.+?)( \([\d,]+\))?$/),w=m&&(DICT[m[2]]?.[IDX[lang]]||window.atlasThemeWord?.(m[2],lang));if(w&&w!==m[2])t=(m[1]?['Todo en ','Tudo em ','Tout dans '][IDX[lang]-1]:'')+w+(m[3]||'');}
 if(t==null)t=here(p,o);
 if(t!=null&&cur!==t){n.__atlasT=t;n.nodeValue=t;}
}
function attrs(e){
 if(e.closest(SKIP))return;
 for(const a of ['placeholder','aria-label','aria-valuetext','title','label']){if(!e.hasAttribute(a))continue;
  let m=origAttr.get(e);if(!m){m={};origAttr.set(e,m);}const cur=e.getAttribute(a);
  if(m[a]===undefined||(cur!==m[a]&&cur!==m['_'+a]))m[a]=cur;
  if(lang==='en'){const w=shownEn(m[a]);if(cur!==w){m['_'+a]=w;e.setAttribute(a,w);}continue;}
  const t=tr(m[a],e)??here(e,m[a]);if(t!=null&&cur!==t){m['_'+a]=t;e.setAttribute(a,t);}}
}
function walk(root){
 if(!root)return;
 if(root.nodeType===3){textNode(root);return;}
 if(root.nodeType!==1)return;
 const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n;while((n=w.nextNode()))textNode(n);
 if(root.matches?.('[placeholder],[aria-label],[aria-valuetext],[title],optgroup[label]'))attrs(root);
 root.querySelectorAll?.('[placeholder],[aria-label],[aria-valuetext],[title],optgroup[label]').forEach(attrs);
}
const tab=document.querySelector('title');   // the name on the browser's tab, where a pattern names it
let pending=new Set(),raf=0;
const mo=new MutationObserver(list=>{for(const m of list){if(m.type==='characterData')pending.add(m.target);else if(m.type==='attributes')pending.add(m.target);else m.addedNodes.forEach(x=>pending.add(x));}
 if(!raf)raf=requestAnimationFrame(()=>{raf=0;const s=pending;pending=new Set();for(const x of s)walk(x.nodeType===2?x.ownerElement:x);});});
/* The tab's title, which a screen reader says first: "Thèmes · Indigenous Cinema Atlas". A film's or a filmmaker's page is titled by a name and keeps it. */
const TITLE=document.title;let titled=TITLE;
function pageTitle(){
 const p=TITLE.split(' · ');if(p.length<2||document.title!==titled||/\/(film|maker)\/[^/]+-\d+\.html$/.test(location.pathname))return;   // a title the page has since set itself is left alone
 const w=lang==='en'?null:DICT[p[0]]?.[IDX[lang]]||(/\/themes\//.test(location.pathname)?themeWord(p[0]):null);
 titled=[w||p[0],...p.slice(1)].join(' · ');if(document.title!==titled)document.title=titled;
}
function apply(next){
 lang=next;try{localStorage.setItem('atlas-ui-lang',lang);}catch(e){}
 document.documentElement.lang=lang;if(lang!=='en')document.documentElement.dataset.i18nTouched='1';
 pageTitle();walk(document.body);walk(tab);const sel=document.getElementById('ui-lang');if(sel)sel.value=lang;
}
function switcher(){
 const nav=document.querySelector('header nav.primary');if(!nav||document.getElementById('ui-lang'))return;
 const wrap=document.createElement('label');wrap.className='ui-lang';
 wrap.innerHTML=`<span class="visually-hidden">Interface language</span><select id="ui-lang" aria-label="Interface language">${Object.entries(LANGS).map(([k,v])=>`<option value="${k}" lang="${k}">${k.toUpperCase()} · ${v}</option>`).join('')}</select>`;
 nav.after(wrap);const sel=wrap.querySelector('select');sel.value=lang;sel.addEventListener('change',()=>apply(sel.value));
}
function start(){switcher();mo.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['placeholder','aria-label','aria-valuetext','title','label']});if(tab)mo.observe(tab,{childList:true});if(lang!=='en')apply(lang);else walk(document.body);
 setTimeout(()=>{switcher();walk(document.body);},2500);}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
// A page brought back whole by Back or Forward takes the language chosen since.
addEventListener('pageshow',e=>{let now='';try{now=e.persisted&&localStorage.getItem('atlas-ui-lang');}catch(x){}if(LANGS[now]&&now!==lang)apply(now);});
window.AtlasI18n={set:apply,get:()=>lang,family:k=>FAMILY[k]||k,t:s=>lang!=='en'&&tr(s)||s,text:s=>lang==='en'?s:tr(s)??s};
})();
