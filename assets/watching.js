/* Ways to watch (27 Dec 2026): one wording for every link to a film, and one order when a film has several.
   Everything is worked out from what the record says (the link's label, its note and its address); nothing is guessed.
   A link is {label|title, note|context, url}: the Watch page's data and the Atlas's own routes both fit.
     AtlasWatching.kind(l)     'free' 'account' 'signin' 'subscription' 'rent' 'library' 'paid' or '' when the record does not say
     AtlasWatching.words(l)    'Free', 'Free with an account', 'Subscription', 'Rent or buy', 'Library or campus' … or ''
     AtlasWatching.site(l)     'YouTube', 'NFB', 'Tubi' … , with the part when the link holds only one ('YouTube, part 2')
     AtlasWatching.say(l)      'Free · YouTube', or the site's name alone
     AtlasWatching.whole(l)    not a trailer, an excerpt or documentation
     AtlasWatching.order(list) the links in the order a reader should meet them; the first is the one to offer
   isFree, isPaid, notFilm, inPart and the choice of first link are the home page's rules of 21 Dec 2026 (home.js, viewing()). */
(function(root){
'use strict';
const label=l=>String(l.label||l.title||''),note=l=>String(l.note||l.context||''),text=l=>label(l)+' '+note(l);
const host=l=>{try{return new URL(l.url).hostname.toLowerCase().replace(/^www\./,'');}catch(e){return '';}};
const notFilm=l=>/trailer|teaser|tr[aá]iler|preview|excerpt|\bclip\b|documentation|making.of|interactive vr|spira screener/i.test(label(l))||/^\W*trailer\b|trailer only|only (a|the) trailer|not (the |a )?full[- ](film|short)|private screener/i.test(note(l));
const inPart=l=>/\b(episode|part) (\d|[ivx]+\b)|\bE\d|series YouTube channel/i.test(label(l))||/not (the )?(entire|complete|whole) series/i.test(note(l));
const isFree=l=>/\bfree\b|gratis/i.test(text(l).replace(/(not( \w+)?|trailer) free|free trial/gi,''));
const isPaid=l=>!isFree(l)&&(/\b(rent|rental|buy|purchase|paid|tvod|subscription|licen[cs]ed?|institutional|library|registration|membership|access code|account (required|restrictions|may))\b/i.test(text(l))
 ||/(primevideo|amazon|netflix|disneyplus|hulu|hbomax|peacocktv|paramountplus|amcplus|kanopy|hoopladigital|docuseek2?|vucavu|sundancenow|criterionchannel|mubi|tenk|on-tenk|crave|vhx|movingimages|mcintyre|dafilms)\.|\/\/tv\.apple\./i.test(l.url));

/* What the record states outright. A clause that only says what "may" be asked, or what is seen from elsewhere, states nothing. */
const stated=l=>text(l).replace(/https?:\S+/g,' ').split(/[;,()–—|]|\.(?=\s|$)/).filter(c=>!/\bmay\b|\bmight\b|requirements|unverified|when viewed from|page shows/i.test(c)).join(' ; ');
const LIBRARY=/library (card|access|membership|account|sign-in|or (university|institution\w*)|video loan)|library-(card|dependent)|(participating|subscribing|eligible|authorized) library|institutional (streaming|access|licen|subscription|orders)|streaming licen[cs]e|licen[cs]ed institutional|educator-only/i;
const LIBRARY_SITE=/(^|\.)(kanopy|hoopladigital|docuseek2?|alexanderstreet|ebiblio|filmfriend|myfilmfriend)\./;
const SUBSCRIPTION_SITE=/(^|\.)(netflix|hulu|disneyplus|hbomax|peacocktv|paramountplus|amcplus|sundancenow|criterionchannel|starz)\.com$/;
const ACCOUNT=/(account|registration|sign-?in|sign-?up|log-?in)(\/log-?in| login| sign-in)? (is )?(required|unlock)|requires? (a |an )?(\w+ )?(account|registration|sign-?in|log-?in)|sign in to watch|free (\w+ )?(account|registration|membership)|(redirects|leads) to registration|email registration|\bregistration\b ;|shows login/i;
function kind(l){
 const s=stated(l),h=host(l);
 if(!/(^|\.)nfb\.ca$/.test(h)&&(LIBRARY_SITE.test(h)||LIBRARY.test(s))&&!/\b(individual rental|rental option)\b/i.test(s))return 'library';
 if(isFree(l))return ACCOUNT.test(s)?'account':'free';
 if(/\b(rent|rental|rentals|buy|purchase|tvod)\b/i.test(s)||/\bstorefront\b/i.test(s)&&!/subscription/i.test(s))return 'rent';
 if(SUBSCRIPTION_SITE.test(h)||/\bsubscription\b|\bsubscriber access\b|premium account|\bpassport\b|(station|tv) membership|paid membership/i.test(s))return 'subscription';
 if(ACCOUNT.test(s))return 'signin';
 return /\bpaid\b|\bfor a donation\b/i.test(s)?'paid':'';
}
const WORDS={free:'Free',account:'Free with an account',signin:'With an account',subscription:'Subscription',rent:'Rent or buy',library:'Library or campus',paid:'Paid'};
const words=l=>WORDS[kind(l)]||'';

/* The site's name: a known address first, then the name in a label such as "Watch at Sápmifilm", then the address itself. */
const NAMES={'youtube.com':'YouTube','youtu.be':'YouTube','youtube-nocookie.com':'YouTube','vimeo.com':'Vimeo','nfb.ca':'NFB','onf.ca':'NFB','tubitv.com':'Tubi','miradanativa.org':'Mirada Nativa','oiwi.tv':'ʻŌiwi TV',
 'pbs.org':'PBS','pbswisconsin.org':'PBS Wisconsin','pbssocal.org':'PBS SoCal','pbskids.org':'PBS Kids','video.pbshawaii.org':'PBS Hawaiʻi','tv.apple.com':'Apple TV','primevideo.com':'Prime Video','amazon.com':'Prime Video','isuma.tv':'IsumaTV',
 'sbs.com.au':'SBS On Demand','mullu.tv':'Mullu TV','roninfilms.com.au':'Ronin Films','knowledge.ca':'Knowledge Network','movingimages.ca':'Moving Images','narrativasindigenas.ensp.fiocruz.br':'Narrativas Indígenas do Nordeste',
 'nuestrocine.mx':'Nuestro Cine','kanopy.com':'Kanopy','vucavu.com':'VUCAVU','retinalatina.org':'Retina Latina','netflix.com':'Netflix','gem.cbc.ca':'CBC Gem','elbuenvivir.com.co':'El Buen Vivir','lugardoreal.com':'Lugar do Real',
 'hulu.com':'Hulu','skinsplex.com':'SkinsPlex','ictv.com.au':'ICTV Play','reciprocity.org':'Reciprocity Project','rtvcplay.co':'RTVCPlay','americanarchive.org':'American Archive of Public Broadcasting','mcintyre.ca':'McIntyre Media',
 'vtape.org':'Vtape','collection.regardshybrides.com':'Regards Hybrides','criterionchannel.com':'Criterion Channel','disneyplus.com':'Disney+','availablelight.watch':'Available Light','nsifilms.ca':'NSI Films','facebook.com':'Facebook',
 'stream.mele.com':'MELE','sala.video':'Sala','aifg.arizona.edu':'American Indian Film Gallery','sapmifilm.com':'Sápmifilm','itauculturalplay.com.br':'Itaú Cultural Play','dafilms.com':'DAFilms','on-tenk.com':'Tënk','tenk.ca':'Tënk',
 'truestory.film':'True Story','ovid.tv':'OVID.tv','kinema.com':'Kinema','watch.plex.tv':'Plex','cinemapolitica.vhx.tv':'Cinema Politica','cinemapolitica.org':'Cinema Politica','conexaopindorama.com.br':'Conexão Pindorama','osiyo.tv':'OsiyoTV',
 'hoopladigital.com':'Hoopla','madrid.ebiblio.es':'eBiblio Madrid','unla.edu.ar':'Universidad Nacional de Lanús','filmfriend.de':'filmfriend','myfilmfriend.org':'filmfriend','cinelogue.com':'Cinelogue','lanternfilms.vhx.tv':'Lantern Films',
 'wowpresentsplus.com':'WOW Presents Plus','hbomax.com':'HBO Max','amcplus.com':'AMC+','sundancenow.com':'Sundance Now','ondamedia.cl':'OndaMedia','aptntv.ca':'APTN+','aptnplus.ca':'APTN+','cclm.cl':'Cineteca Nacional de Chile',
 'cinetecanacional.gob.cl':'Cineteca Nacional de Chile','ims.com.br':'Instituto Moreira Salles','guidedoc.tv':'GuideDoc','ojodeaguacomunicacion.org':'Ojo de Agua Comunicación','docuseek2.com':'Docuseek','docuseek.com':'Docuseek',
 'ici.tou.tv':'ICI TOU.TV','stream.pragda.com':'Pragda Stream','historicacanada.ca':'Historica Canada','shortoftheweek.com':'Short of the Week','peacocktv.com':'Peacock','video.alexanderstreet.com':'Alexander Street','cpiacre.org.br':'CPI-Acre',
 'citizenminutes.ca':'Citizen Minutes','commons.wikimedia.org':'Wikimedia Commons','openrotterdam.nl':'OPEN Rotterdam','bophana.org':'Bophana Center','therokuchannel.roku.com':'The Roku Channel','pluto.tv':'Pluto TV','starz.com':'STARZ',
 'globoplay.globo.com':'Globoplay','folkstreams.net':'Folkstreams','fawesome.tv':'Fawesome','athome.fandango.com':'Fandango at Home','theguardian.com':'The Guardian','outonscreen.com':'Out In Schools','idello.org':'IDÉLLO','f3m.vhx.tv':'Les Films du 3 Mars','cinemadrid.efilm.online':'eFilm Madrid','docs-enlinea.com':'DocsMX'};
function name(l){
 const h=host(l);for(let d=h;d.includes('.');d=d.slice(d.indexOf('.')+1))if(NAMES[d])return NAMES[d];
 const m=label(l).replace(/\s*\([^)]*\)\s*$/,'').match(/^(?:Watch|Stream|View|Rent|Buy|Rent or buy|Borrow)(?: \w+)? (?:on|at|via|from|through) (?:the )?(\p{Lu}[^—–|]*|\d\S[^—–|]*)$/u);
 return m&&!/youtube|vimeo|filmmaker|director|artist|producer|website|\bpage\b/i.test(m[1])?m[1].trim():h;
}
function part(l){const m=label(l).match(/\b(part|episode|chapter) (\d+|[ivx]+\b)/i);return m?m[1].toLowerCase()+' '+m[2].toUpperCase():'';}
const site=l=>name(l)+(part(l)?', '+part(l):'');
const say=l=>[words(l),site(l)].filter(Boolean).join(' · ');

/* Who stands behind a link, only where the record or the address says so: 0 the maker's own page or channel, 1 the distributor or a
   public broadcaster, 2 a platform that carries many films. Undefined is not known, and a link that is not known is never moved. */
const MAKER=/\b(film-?maker|director|artist|maker|author|collective)(?:['’]s|s['’])? (?:\w+ )?(?:own|official|public|collective)?\s?(?:site|page|website|channel|upload|account|vimeo|youtube|portfolio)\b|\b(film-?maker|director|artist)-(posted|uploaded|run)|uploaded by (the )?(film-?maker|director)|(his|her|their) own (channel|site|page|account|production company)/i;
const PUBLISHER=/\b(official nfb|national film board|nfb official|(film['’]?s )?distributor['’]s (own |official )?(page|channel|upload|site)|official distributor|public broadcaster|broadcaster['’]s)\b/i;
const PUBLISHER_SITE=/(^|\.)(nfb\.ca|onf\.ca|pbs\.org|pbswisconsin\.org|pbssocal\.org|pbshawaii\.org|gem\.cbc\.ca|knowledge\.ca|aptntv\.ca|aptnplus\.ca|sbs\.com\.au|rtvcplay\.co|tou\.tv|oiwi\.tv|maoriplus\.co\.nz|openrotterdam\.nl|isuma\.tv|movingimages\.ca|vtape\.org|roninfilms\.com\.au|mcintyre\.ca)$/;
const PLATFORM_SITE=/(^|\.)(tubitv\.com|plex\.tv|roku\.com|pluto\.tv|primevideo\.com|amazon\.com|tv\.apple\.com|netflix\.com|hulu\.com|disneyplus\.com|hbomax\.com|peacocktv\.com|amcplus\.com|sundancenow\.com|criterionchannel\.com|kanopy\.com|hoopladigital\.com|starz\.com|fandango\.com|fawesome\.tv|philo\.com|facebook\.com)$/;
const standing=l=>MAKER.test(text(l))?0:PUBLISHER_SITE.test(host(l))||PUBLISHER.test(text(l))?1:PLATFORM_SITE.test(host(l))?2:undefined;
/* Does b go before a, though the record lists a first? */
function before(b,a){
 if(inPart(a)!==inPart(b))return inPart(a);
 if(isPaid(a)!==isPaid(b))return isPaid(a)&&(isFree(b)||host(b)!==host(a));
 const x=standing(a),y=standing(b);return x!==undefined&&y!==undefined&&y<x&&!(isFree(a)&&!isFree(b)&&kind(b)!=='');
}
function order(list){
 const out=[],full=list.filter(l=>!notFilm(l));
 for(const l of full.length?full:list){let i=out.length;while(i&&before(l,out[i-1]))i--;out.splice(i,0,l);}
 return out;
}
const api=Object.freeze({kind,words,site,name,part,say,order,isFree,isPaid,whole:l=>!notFilm(l),standing});
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AtlasWatching=api;
})(typeof globalThis!=='undefined'?globalThis:this);
