/* One way to compare what a reader types with what the atlas holds, for the home's Search, the Index and Watch.
   Capitals, accents, every apostrophe, the length mark inside a word (Kanien’kehá:ka, Kanienʼkehá꞉ka) and hyphens make no
   difference. Every other letter counts, ʔ and syllabics among them. The key is only for finding: it is never shown, kept in
   the data, or used to join two records. */
(root=>{'use strict';
const PLAIN={'ł':'l','ı':'i','ø':'o','đ':'d'};
const key=s=>String(s??'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[łıøđ]/g,c=>PLAIN[c])
 .replace(/['’‘‛ʼʻʽˈʹ′`´ꞌ꞉ː]/g,'').replace(/(\p{L}):(?=\p{L})/gu,'$1').replace(/[-‐‑‒–—−:\s]+/g,' ').trim();
/* What was typed, word by word; a film is found when its key holds them all. Nothing typed but marks is nothing typed yet. */
const words=q=>key(q).split(' ').filter(Boolean);
/* Is the name spelled just as it was typed? Where results are ranked, those stand first. */
const exact=(name,q)=>String(name??'').normalize('NFC').toLowerCase().includes(String(q??'').trim().normalize('NFC').toLowerCase());
const api=Object.freeze({key,words,exact});
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AtlasSearch=api;
})(typeof globalThis!=='undefined'?globalThis:this);
