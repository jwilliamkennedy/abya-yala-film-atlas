"""Export the public (on-map) records from the loaded beta runtime: python3 dump.py <beta url> <out.json>"""
import asyncio, json, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'atlas'))
from schema import PAGE_WHOLE_FILM_JS  # noqa: E402
from urllib.parse import urljoin
from playwright.async_api import async_playwright
JS = '''()=>{const A=window.Atlas,on=window.ATLAS_ON_MAP,M=window.ATLAS_PROFILE_MEDIA||{};const WHOLE=''' + PAGE_WHOLE_FILM_JS + ''';
const lands=id=>{try{return [...new Set((A.recordLandReferences?A.recordLandReferences(id):[]).map(l=>l&&((A.landDisplayName?A.landDisplayName(l):l.name)+(A.landKind?' ('+A.landKind((A.landById&&A.landById(l.id))||l)+')':''))).filter(Boolean))]}catch(e){return []}};
/* the same lands with their ids, for the links on a filmmaker's page: only lands the Atlas can open (27 Dec 2026) */
const landRefs=id=>{try{const seen=new Set();return (A.recordLandReferences?A.recordLandReferences(id):[]).map(l=>{if(!l)return null;const at=A.landById&&A.landById(l.id),name=((A.landDisplayName?A.landDisplayName(l):l.name)+(A.landKind?' ('+A.landKind(at||l)+')':''));return name&&!seen.has(name)&&seen.add(name)?{name,id:l.mapped&&at?at.id:''}:null}).filter(Boolean)}catch(e){return []}};
return A.allRecords().filter(r=>on.has(r.status)).map(r=>({id:r.id,name:r.name,aliases:(r.aliases||[]).map(a=>typeof a==='string'?a:a&&a.name).filter(Boolean),
 nation:r.nation||r.community||'',community:r.community||'',entity:r.entity||'',country:r.countryName||'',status:r.status,unverified:/ancestral affiliation unverified/i.test(r.affiliation||''),lands:lands(r.id),landRefs:landRefs(r.id),
 sources:(Array.isArray(r.sources)?r.sources:[]).filter(s=>s&&s.url).map(s=>({url:s.url,type:s.type||'',evidence:s.evidence||''})).slice(0,12),
 films:(r.films||[]).map(f=>{const m=M[f.id];let routes=[];try{routes=A.viewingRoutes(f)||[]}catch(e){}
  const fa=((window.ATLAS_FACETS||{}).films||{})[f.id]||{};
  return {id:f.id,title:f.title,year:f.year||null,credit:f.credit||'',form:fa.f||f.weaveForm||'',length:fa.n||'',minutes:Number(f.runtimeMinutes)||null,themes:fa.t||[],medium:f.medium||'',languages:f.languages||'',languageLabels:f.languageLabels||null,languageSource:f.languageSource||'',languageNote:f.languageNote||'',themeSource:(((window.ATLAS_THEMES_1103||{}).films||{})[f.id]||[])[4]||f.themeSource||'',source:f.sourceURL||f.source||'',
   image:(m&&m.image)||f.thumbnailURL||f.imageURL||'',imagePage:(m&&m.sourceURL)||'',watch:routes.filter(WHOLE).map(l=>l.url)}})}))}'''
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**({'executable_path': sys.argv[3]} if len(sys.argv) > 3 else {}), args=['--no-sandbox'])
        ctx = await b.new_context()
        await ctx.route(lambda u: not u.startswith('http://127.0.0.1'), lambda r: r.abort())
        # The exporter uses the legacy Atlas API by design, not the public globe route.
        pg = await ctx.new_page()
        await pg.goto(urljoin(sys.argv[1], 'flat.html'), wait_until='domcontentloaded')
        await pg.wait_for_function("(()=>{try{return window.Atlas && window.ATLAS_ON_MAP && document.documentElement.dataset.legacyWorkspace==='true' && window.Atlas.allRecords().length>0}catch(e){return false}})()", timeout=90000)
        await pg.wait_for_timeout(3500)
        data = await pg.evaluate(JS)
        json.dump(data, open(sys.argv[2], 'w'), ensure_ascii=False)
        print(len(data), 'records', sum(len(r['films']) for r in data), 'films')
        await b.close()
asyncio.run(main())
