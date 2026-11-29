"""Phone first-paint audit. Browser WebKit approximates Safari, not a physical iPhone."""
import asyncio, json, os
from playwright.async_api import async_playwright

BASE='http://127.0.0.1:8894/'
JS=r"""() => {
 const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
 const rect=e=>{if(!e)return null;const r=e.getBoundingClientRect();return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)};};
 const shown=e=>!!e&&getComputedStyle(e).visibility!=='hidden'&&getComputedStyle(e).display!=='none'&&rect(e).w>0;
 const nav=$$('header nav.primary>a,header nav.primary>details>summary').filter(shown).map(e=>({text:e.textContent.trim(),r:rect(e)}));
 const collisions=[];
 for(let i=0;i<nav.length;i++)for(let j=i+1;j<nav.length;j++){
  const a=nav[i].r,b=nav[j].r,inter=Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
  if(inter>30)collisions.push([nav[i].text,nav[j].text,Math.round(inter)]);
 }
 const labels=$$('#atlas .land-word-label').filter(shown).map(e=>({text:e.textContent.trim(),r:rect(e),stroke:getComputedStyle(e).stroke,strokeWidth:getComputedStyle(e).strokeWidth,font:getComputedStyle(e).fontFamily,size:getComputedStyle(e).fontSize})).filter(e=>e.text);
 const doubles=[];
 for(let i=0;i<labels.length;i++)for(let j=i+1;j<labels.length;j++){
  const a=labels[i],b=labels[j];if(a.text!==b.text)continue;
  if(Math.abs(a.r.x-b.r.x)<20&&Math.abs(a.r.y-b.r.y)<20)doubles.push(a.text);
 }
 const frame=$('header'),map=$('.map-panel'),bar=$('.map-toolbar'),sheet=$('#index');
 const basemap=$('#atlas-basemap'),start=$('#atlas-startup-status');
 return {
  clock:Math.round(performance.now()),width:innerWidth,scrollWidth:document.documentElement.scrollWidth,
  headingRect:rect(frame),navRects:nav,navCollisions:collisions,
  mainRect:rect($('main')),mapRect:rect(map),barRect:rect(bar),barVisible:shown(bar),
  sheetRect:rect(sheet),sheetState:document.documentElement.dataset.sheet||null,
  initialTerritories:document.documentElement.dataset.atlasInitialTerritories||null,
  territoryWash:getComputedStyle(document.documentElement).getPropertyValue('--territory-wash').trim(),
  shadingChecked:$('#layer-shading')?.checked??null,
  territoriesAlways:document.documentElement.dataset.atlasTerritories||null,
  territorySelected:$('#territory-control [aria-checked="true"]')?.dataset.mode||null,
  connectionsChecked:$('#layer-connections')?.checked??null,
  cinemaChecked:$('#layer-cinema')?.checked??null,
  outlinesChecked:$('#layer-boundaries')?.checked??null,
  inboundWorld:document.documentElement.dataset.atlasInboundWorld||null,
  unmappedClass:!!document.body?.classList.contains('atlas-unmapped'),
  unmapParent:$('#atlas-unmap')?.parentElement?.className||null,
  unmapPressed:$('#atlas-unmap')?.getAttribute('aria-pressed')||null,
  unmapText:$('#atlas-unmap')?.textContent.trim()||null,
  uiReady:document.documentElement.dataset.atlasUi||null,theme:document.documentElement.dataset.readingTheme||null,
  weave:document.documentElement.dataset.weaveStage||null,
  headerLang:$('header #ui-lang').length,headerTheme:$('header .ui-theme-toggle').length,
  currentNav:$$('header nav.primary [aria-current="page"]').map(x=>x.textContent.trim()),
  randomHome:$('#random-entry')?.closest('.ui-index-more')?'more':'elsewhere',
  zoomText:$('#zoom-reset')?.textContent.trim(),
  mapSvg:$$('svg#atlas').length,basemapCount:$$('#atlas-basemap').length,
  basemapVisible:shown(basemap),synced:basemap?.dataset.cameraSynced||null,
  mapActions:$$('.map-actions>details').map(e=>e.id),
  preparing:document.body?.innerText.includes('Preparing the atlas')||!!(start&&shown(start)),
  legacyIntroVisible:shown($('#weave-empty-hint')),
  prematureConstellateToolbar:!!(document.body?.classList.contains('is-constellating')&&!document.documentElement.dataset.weaveStage&&shown($('#constellate-mode'))),
  featuredExpanded:shown($('#featured-weave'))&&!$('#featured-weave')?.classList.contains('is-collapsed'),
  labels:labels.length,duplicateLabelPairs:[...new Set(doubles)].slice(0,12),sampleLabels:labels.slice(0,4)
 };
}"""

async def case(browser,engine,name,route,width,persisted=None):
 context=await browser.new_context(viewport={'width':width,'height':844},device_scale_factor=2,is_mobile=True,has_touch=True,locale='en-US')
 if persisted:
  keys={'territories':'atlas-ui-territories','territory-strength':'atlas-ui-territory-strength','reading-theme':'atlas-reading-theme','palette-pass':'atlas-palette-pass','unmapped':'atlas-unmapped'}
  values={keys[k]:(json.dumps(v) if k in ('territories','territory-strength') else str(v)) for k,v in persisted.items()}
  await context.add_init_script('try{for(const [k,v] of Object.entries('+json.dumps(values)+'))localStorage.setItem(k,v);}catch(e){}')
 p=await context.new_page()
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)[:240]))
 async def delay_world(req):
  await asyncio.sleep(0.9)
  await req.continue_()
 await p.route('**/assets/world-50m.json', delay_world)
 route=route.replace('beta/index.html','beta/flat.html')
 if route.startswith('index.html'):route='flat.html'+route[len('index.html'):]
 url=BASE+route+('?constellate=1' if name=='constellate' else '')
 samples=[]
 try:
  await p.goto(url,wait_until='domcontentloaded',timeout=90000)
  for phase,ms in [('dom',0),('early',300),('middle',900),('settled',2100)]:
   if ms:await p.wait_for_timeout(ms)
   sample=await p.evaluate(JS)
   sample['phase']=phase
   samples.append(sample)
   if phase in ('dom','settled'):
    try:await p.screenshot(path=f'shots/mobile-{engine}-{width}-{route.replace("/","-")}-{name}-{phase}.png',animations='disabled',timeout=7000)
    except Exception as e:print('NONFATAL_MOBILE_SCREENSHOT',engine,width,name,str(e)[:110])
  # Detect map DOM feedback loops after animations and initial geography settle.
  idle=await p.evaluate("""async () => {
   // A loop keeps going; one late redraw on a cold start does not. Measure two windows back to back
   // and report the quieter one, so a single redraw that lands in the first window is not called a loop.
   const root=document.querySelector('#atlas');
   if(!root)return {attributes:0,childList:0};
   const windowCount=async()=>{const counts={attributes:0,childList:0};
    const obs=new MutationObserver(records=>{for(const r of records){if(r.type in counts)counts[r.type]++;}});
    obs.observe(root,{attributes:true,childList:true,subtree:true});
    await new Promise(resolve=>setTimeout(resolve,650));
    obs.disconnect();return counts;};
   const first=await windowCount(),second=await windowCount();
   return {attributes:Math.min(first.attributes,second.attributes),childList:Math.min(first.childList,second.childList),first,second};
  }""")
  samples.append({'phase':'idle-650ms','mutations':idle})
  # Interaction: menu, sheet, and touch target sizes
  if name=='map' and await p.locator('#layers').count():
   await p.locator('#layers>summary').click(timeout=20000)
   samples.append({'phase':'layers-open','open':await p.locator('#layers').evaluate('(x)=>x.open'),'inViewport':await p.locator('#layers>div').evaluate('(e)=>{const b=e.getBoundingClientRect();return b.left>=-1 && b.right<=innerWidth+1}')})
  out={'name':name,'browser':engine,'width':width,'route':route,'persisted':persisted,'samples':samples,'errors':errors[:12]}
 except Exception as e:out={'name':name,'browser':engine,'width':width,'route':route,'persisted':persisted,'samples':samples,'errors':errors[:12], 'runnerError':str(e)[:450]}
 await context.close()
 print('MOBILE_QA_CASE',json.dumps({k:v for k,v in out.items() if k!='samples'},ensure_ascii=False),flush=True)
 for s in samples:
  print('MOBILE_QA_SAMPLE',engine,width,route,name,s['phase'],json.dumps({k:v for k,v in s.items() if k not in ('navRects','sampleLabels')},ensure_ascii=False),flush=True)
 return out

async def main():
 os.makedirs('shots',exist_ok=True)
 report=[]
 async with async_playwright() as pw:
  for engine in ('webkit','chromium'):
   browser=await getattr(pw,engine).launch(headless=True,args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'] if engine=='chromium' else [])
   dims=[390,430] if engine=='webkit' else [390]
   for width in dims:
    for path in ('index.html','beta/index.html'):
     for view in ('map','constellate'):
      report.append(await case(browser,engine,view,path,width))
   if engine=='webkit':
    for state in [
      {'territories':'off'},
      {'territories':'soft','reading-theme':'night','palette-pass':'88'},
      {'territories':'custom','territory-strength':33},
      {'unmapped':'1'}
    ]:
     for path in ('index.html','beta/index.html'):report.append(await case(browser,engine,'map',path,390,persisted=state))
   if engine=='webkit':
    for path in ('index.html','beta/index.html'):report.append(await case(browser,engine,'map',path+'#view=filmmakers&totals=0&shading=0&connections=0&outlines=1&world=1',390))
   await browser.close()
 failures=[]
 for item in report:
  if item.get('runnerError'):failures.append((item['browser'],item['route'],item['name'],'runtime error',item['runnerError']))
  seq=[v for v in item['samples'] if v.get('phase') in ('dom','early','middle','settled')]
  if len(seq)<4:failures.append((item['browser'],item['route'],item['name'],'missing phases'));continue
  first,last=seq[0],seq[-1]
  idle=next((v.get('mutations',{}) for v in item['samples'] if v.get('phase')=='idle-650ms'),{})
  if idle.get('childList',0)>120:failures.append((item['browser'],item['route'],item['name'],'continuous SVG mutation loop',idle['childList']))
  if idle.get('attributes',0)>240:failures.append((item['browser'],item['route'],item['name'],'continuous SVG attribute loop',idle['attributes']))
  if first['sheetState']!='peek' or last['sheetState']!='peek':failures.append((item['browser'],item['route'],item['name'],'sheet state',first['sheetState'],last['sheetState']))
  h0,h1=first['mapRect']['h'],last['mapRect']['h']
  if abs(h1-h0)>5:failures.append((item['browser'],item['route'],item['name'],'map height shift',h0,h1))
  if item.get('persisted'):
   settings=item['persisted']
   expectedMode=settings.get('territories','soft')
   # Since 22 Nov 2026 a page that sets data-atlas-territories="always" has no Off: an old "off" opens Soft,
   # and a hand-set strength opens the nearer of Soft and Strong.
   always=any(v.get('territoriesAlways')=='always' for v in seq)
   if always:expectedMode='strong' if expectedMode=='strong' or (expectedMode=='custom' and settings.get('territory-strength',28)>=35) else 'soft'
   expectedWash={'strong':'0.41','soft':'0.28'}.get(expectedMode,'0.'+str(settings.get('territory-strength',28)))
   for v in seq:
    if settings.get('unmapped')=='1' and (not v['unmappedClass'] or v['unmapPressed']!='true' or v['unmapText']!='Return map'):failures.append((item['browser'],'saved Disappear map flashed',v['unmappedClass'],v['unmapPressed'],v['unmapText']))
    if v['initialTerritories']!=expectedMode:failures.append((item['browser'],'initial territory mode',v['initialTerritories'],expectedMode))
    if v['territoryWash']!=expectedWash:failures.append((item['browser'],'territory wash flash',v['territoryWash'],expectedWash))
    if expectedMode=='off' and v['shadingChecked'] is True:failures.append((item['browser'],'Off checkbox flashed on'))
    if settings.get('reading-theme')=='night' and v['theme']!='night':failures.append((item['browser'],'night theme flashed paper',v['theme']))
  if '#view=' in item['route']:
   for v in seq:
    wantShading=v.get('territoriesAlways')=='always'  # territories stay on even when an old link says shading=0
    if v['cinemaChecked'] is not False or v['shadingChecked'] is not wantShading or v['connectionsChecked'] is not False or v['outlinesChecked'] is not True:
     failures.append((item['browser'],'shared map toggles flashed',v['cinemaChecked'],v['shadingChecked'],v['connectionsChecked'],v['outlinesChecked']))
    if v['inboundWorld']!='1':failures.append((item['browser'],'missing whole-world route',v['inboundWorld']))
  for v in seq:
   if v['unmapParent']!='view-toggles':failures.append((item['browser'],'Disappear map outside Layers',v['unmapParent']))
   if v['preparing']:failures.append((item['browser'],item['route'],item['name'],'obsolete loading text'))
   if item['name']=='map' and not v['barVisible']:failures.append((item['browser'],item['route'],item['name'],'final map menu not visible'))
   if item['name']=='constellate' and v['phase']=='dom' and v['barVisible']:failures.append((item['browser'],item['route'],item['name'],'constellate shows map menu while loading'))
   if v['legacyIntroVisible']:failures.append((item['browser'],item['route'],item['name'],'old Constellate intro visible'))
   if v['prematureConstellateToolbar']:failures.append((item['browser'],item['route'],item['name'],'old toolbar visible before stage ready'))
   if v['featuredExpanded']:failures.append((item['browser'],item['route'],item['name'],'featured card expands before initialization'))
   if v['navCollisions']:failures.append((item['browser'],item['route'],item['name'],'nav collision',v['navCollisions']))
   if v['duplicateLabelPairs']:failures.append((item['browser'],item['route'],item['name'],'duplicate labels',v['duplicateLabelPairs']))
   if v['scrollWidth']>v['width']+2:failures.append((item['browser'],item['route'],item['name'],'horizontal overflow',v['scrollWidth']))
   if v['randomHome']!='more':failures.append((item['browser'],item['route'],item['name'],'Surprise me displaced'))
   if v['zoomText']!='Overview':failures.append((item['browser'],item['route'],item['name'],'Overview text changes'))
   expected=['Constellate','Connect','Encounter'] if item['name']=='constellate' else ['Atlas']
   if len(v['currentNav'])!=1 or v['currentNav'][0] not in expected:failures.append((item['browser'],item['route'],item['name'],'active navigation',v['currentNav']))
 print('MOBILE_QA_FAILURES',json.dumps(failures,ensure_ascii=False),flush=True)
 with open('shots/mobile-first-paint.json','w') as fp:json.dump(report,fp,ensure_ascii=False,indent=2)
 if failures:raise AssertionError('Mobile geometry regression: '+str(failures[:8]))
 print('MOBILE_QA_DONE',len(report),'cases',flush=True)
asyncio.run(main())
