"""timeline.html (films by decade) and screening.html (Saved: the viewer's screening list and saved map views) at the beta root. Run after build.py."""
import json, sys, os, html, re
d = json.load(open(sys.argv[1])); out = sys.argv[2]
esc = lambda s: html.escape(str(s or ''), quote=True)
tpl = open(os.path.join(out, 'maker', 'index.html'), encoding='utf-8').read()
head = tpl.split('<main>', 1)[0].replace('href="../', 'href="').replace('src="../', 'src="')
def write(name, title, desc, body):
    h = re.sub(r'<title>.*?</title>', f'<title>{esc(title)}</title>', head)
    h = re.sub(r'<meta name="description" content="[^"]*">', f'<meta name="description" content="{esc(desc)}">', h)
    h = re.sub(r'<meta property="og:title" content="[^"]*">', f'<meta property="og:title" content="{esc(title)}">', h)
    h = re.sub(r'<meta property="og:description" content="[^"]*">', f'<meta property="og:description" content="{esc(desc)}">', h)
    open(os.path.join(out, name), 'w', encoding='utf-8').write(h + '<main><script src="assets/screening.js"></script>' + body + '</main></body></html>')
EXTRA_CSS = '''<style>.bars{display:flex;align-items:flex-end;gap:6px;height:150px;margin:18px 0 6px;border-bottom:1px solid var(--line)}
.bars>*{flex:1 1 0;min-width:0;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;border:0;color:var(--muted);font-size:12px;height:100%;white-space:nowrap}
.bars b{font:12px var(--sans);font-weight:400;color:var(--muted);margin-bottom:3px;font-variant-numeric:tabular-nums}@media(max-width:560px){.bars{gap:3px}.bars>:nth-child(even) i{visibility:hidden}.bars b{letter-spacing:-.03em}}.bars i{font-style:normal}.bars a span{width:100%;background:var(--accent);opacity:.75;border-radius:2px 2px 0 0;min-height:2px}.bars a:hover span{opacity:1}
.tl{list-style:none;padding:0;margin:0}.tl li{display:grid;grid-template-columns:52px minmax(0,1fr) auto;gap:2px 12px;padding:9px 0;border-bottom:1px solid var(--line);align-items:baseline}
.tl .y{color:var(--muted);font-size:14px}.tl .t{font:400 18px/1.3 var(--serif);color:var(--ink);border:0;overflow-wrap:anywhere}.tl small{display:block;color:var(--muted);font-size:13px;grid-column:2/3}
.scr{font:inherit;font-size:12px;border:1px solid var(--line);background:transparent;color:var(--ink);border-radius:999px;padding:1px 10px;cursor:pointer;white-space:nowrap}.scr[aria-pressed=true]{background:var(--ui-accent,#3d6178);color:var(--ui-accent-ink,#fff)}
#list li{grid-template-columns:28px 1fr auto}#list textarea{grid-column:2/4;width:100%;font:inherit;font-size:14px;padding:6px 8px;border:1px solid var(--line);border-radius:4px;background:transparent;color:var(--ink);min-height:38px}
.ctag{display:inline-block;padding:0 5px;border-radius:2px;background:#d9a25a;color:#1b1a14;font:600 12px/1.5 var(--sans);vertical-align:1px}
.mv{border:0;background:none;color:var(--muted);cursor:pointer;font-size:14px;padding:0 4px}</style>'''
# The Timeline's slider (7 Dec 2026): drag through the years that have films; eight stills from the year under the thumb stand above the list,
# each naming its film and linking to it, as on the opening screen. Decades fold: each opens to its films. Without scripts the slider stays hidden
# and the decades open and close on their own.
TL_CSS = '''<style>
.tl-time{display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:6px 16px;margin:22px 0 10px}
.tl-time[hidden],.tl-stills[hidden]{display:none}
/* 27 Dec 2026: with scripts on, the slider, the arrows and the eight stills hold their places from the first paint, so the decades below never move. */
html[data-masthead] :is(.tl-time,.tl-stills)[hidden]{display:grid;visibility:hidden}
.tl-year{font:400 clamp(30px,22px + 2.1vw,42px)/1 var(--serif);min-width:2.6em;font-variant-numeric:tabular-nums}
.tl-n{color:var(--muted);font-size:14px;white-space:nowrap}
.tl-range{width:100%;height:44px;margin:0;accent-color:var(--ink);cursor:pointer}
.tl-ends{grid-column:2;display:flex;justify-content:space-between;color:var(--muted);font-size:12px;margin-top:-10px}
.tl-page{display:flex;align-items:center;justify-content:flex-end;gap:8px;margin:2px 0 8px;color:var(--muted);font-size:13px;font-variant-numeric:tabular-nums}
.tl-page{min-height:36px}.tl-page[hidden]{visibility:hidden}html:not([data-masthead]) .tl-page[hidden]{display:none}.tl-page span{margin-right:4px}
.tl-page button{width:36px;height:36px;border:1px solid var(--line);border-radius:50%;background:transparent;color:var(--ink);cursor:pointer;display:grid;place-items:center;padding:0}
.tl-page button::before{content:"";width:8px;height:8px;border:solid currentColor;border-width:0 1.5px 1.5px 0;transform:translateX(-2px) rotate(-45deg)}
.tl-page #tl-prev::before{transform:translateX(2px) rotate(135deg)}
.tl-page button:hover:not(:disabled){border-color:var(--ink)}.tl-page button:disabled{opacity:.35;cursor:default}
@media(max-width:700px){.tl-page button{width:44px;height:44px}}
.tl-stills{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:6px 0 30px}
main .tl-stills a,:root main .tl-stills a{position:relative;display:block;aspect-ratio:16/9;border:0;border-radius:10px;overflow:hidden;background:var(--ui-wash,#e9ebed);color:#fff;opacity:0;transform:translateY(6px) scale(.985);transition:opacity .28s ease,transform .28s ease}
:root main .tl-stills a.on{opacity:1;transform:none}
:root main .tl-stills a[hidden]{display:block;visibility:hidden}
.tl-stills img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
.tl-stills span,.tl-stills span b,.tl-stills small{color:#fff}
.tl-stills span{position:absolute;left:0;right:0;bottom:0;padding:22px 10px 8px;background:linear-gradient(transparent,rgba(12,14,16,.78));font:400 14px/1.25 var(--serif);text-shadow:0 1px 2px rgba(0,0,0,.4)}
.tl-stills span b{font-weight:400;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.tl-stills small{display:block;margin-top:2px;font:400 12.5px/1.3 var(--sans);opacity:.92;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tl-stills a:hover img,.tl-stills a:focus-visible img{transform:scale(1.03)}.tl-stills img{transition:transform .3s ease}
@media(max-width:700px){.tl-stills{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.tl-time{grid-template-columns:auto 1fr}.tl-n{grid-column:1/-1;grid-row:3}}
@media(prefers-reduced-motion:reduce){:root main .tl-stills a,.tl-stills img{transition:none;transform:none}}
.dec{border-top:1px solid var(--line)}.dec:last-of-type{border-bottom:1px solid var(--line)}
.dec>summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:12px;min-height:56px}
.dec>summary::-webkit-details-marker{display:none}
.dec>summary::before{content:"";flex:none;width:.5em;height:.5em;border:solid currentColor;border-width:0 1.5px 1.5px 0;transform:rotate(-45deg);opacity:.7;transition:transform .15s}
.dec[open]>summary::before{transform:rotate(45deg)}
.dec>summary h2{margin:0}.dec>summary:hover h2{color:color-mix(in srgb,var(--ink) 72%,transparent)}
.dec .tl li:last-child{border-bottom:0}
.yr{border-top:1px solid var(--line);margin-left:1.6em}
.yr>summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:10px;min-height:48px;font:400 18px/1.3 var(--serif)}
.yr>summary::-webkit-details-marker{display:none}
.yr>summary::before{content:"";flex:none;width:.42em;height:.42em;border:solid currentColor;border-width:0 1.5px 1.5px 0;transform:rotate(-45deg);opacity:.7;transition:transform .15s}
.yr[open]>summary::before{transform:rotate(45deg)}
.yr>summary small{font:13px var(--sans);color:var(--muted)}.yr>summary:hover{color:color-mix(in srgb,var(--ink) 72%,transparent)}
.tl-stills a.w::after{content:"";position:absolute;top:9px;right:10px;border-style:solid;border-width:5px 0 5px 8px;border-color:transparent transparent transparent #fff;filter:drop-shadow(0 1px 2px rgba(0,0,0,.5))}
@media(max-width:700px){.yr{margin-left:.9em}}
</style>'''
TL_TIME = ('<div class="tl-time" hidden><output class="tl-year" id="tl-year" for="tl-range"></output>'
           '<input class="tl-range" id="tl-range" type="range" min="0" max="0" step="1" value="0" aria-label="Year">'
           '<span class="tl-n" id="tl-n"></span><div class="tl-ends"><span id="tl-first"></span><span id="tl-last"></span></div></div>'
           '<div class="tl-page" id="tl-page" hidden><span id="tl-where"></span><button type="button" id="tl-prev" aria-label="Earlier films of this year"></button><button type="button" id="tl-next" aria-label="More films of this year"></button></div>'
           '<div class="tl-stills" id="tl-stills" hidden>' + '<a></a>' * 8 + '</div>')
TL_JS = '''<script>
(()=>{'use strict';
const rows=[...document.querySelectorAll('.dec ol.tl > li')];if(!rows.length)return;
const films=rows.map(li=>{const a=li.querySelector('a.t'),b=li.querySelector('[data-screen]');
  /* a film placed on the globe opens there, as the opening screen's stills do; any other opens on its filmmaker's page */
  const h=('g' in li.dataset)&&b&&b.dataset.fid?'./?film='+encodeURIComponent(b.dataset.fid)+'&open=film':a.getAttribute('href');
  return {y:+li.querySelector('.y').textContent,t:a.textContent,h,m:b?b.dataset.maker:'',src:li.dataset.img||'',w:!!(b&&b.dataset.watch)};});
const byYear=new Map();for(const f of films){if(!byYear.has(f.y))byYear.set(f.y,[]);byYear.get(f.y).push(f);}
const years=[...byYear.keys()].sort((a,b)=>a-b);if(years.length<2)return;
const $=id=>document.getElementById(id),time=document.querySelector('.tl-time'),range=$('tl-range'),out=$('tl-year'),count=$('tl-n'),box=$('tl-stills');
const N=8,bad=new Set(),order=new Map(),page=$('tl-page'),where=$('tl-where'),prev=$('tl-prev'),next=$('tl-next');let turn=0,at=0,start=0,starts=[];
const decades=[...document.querySelectorAll('details.dec')];
const openDecade=y=>{const id='d'+Math.floor(y/10)*10;decades.forEach(d=>{d.open=d.id===id;});
  document.querySelectorAll('details.yr').forEach(d=>{d.open=d.id==='y'+y;});};
/* eight places, made once */
box.replaceChildren();
const cards=[];for(let i=0;i<N;i++){const a=document.createElement('a'),img=new Image(),s=document.createElement('span');
  img.alt='';img.decoding='async';img.referrerPolicy='no-referrer';a.hidden=true;a.append(img,s);box.append(a);cards.push({a,img,s,film:null});}
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
/* the year's own films first; a year with fewer than eight stills borrows from the nearest years */
/* films that can be watched online come first */
function own(i){if(!order.has(i)){const all=byYear.get(years[i]).filter(f=>f.src);order.set(i,shuffle(all.filter(f=>f.w)).concat(shuffle(all.filter(f=>!f.w))));}return order.get(i).filter(f=>!bad.has(f.src));}
function candidates(i){const mine=own(i);if(mine.length>N)return mine;
  const seen=new Set(mine.map(f=>f.src)),list=mine.slice();const take=k=>{if(k<0||k>=years.length)return;list.push(...own(k).filter(f=>!seen.has(f.src)&&seen.add(f.src)));};
  for(let d=1;list.length<N*2&&d<years.length;d++){take(i-d);take(i+d);}
  /* borrowed stills stand in the order of their years, earliest first */
  return list.slice(0,N).sort((a,b)=>a.y-b.y).concat(list.slice(N));}
const arrange=()=>cards.slice().sort((a,b)=>(a.film?a.film.y:1e9)-(b.film?b.film.y:1e9)).forEach(c=>box.append(c.a));
function show(i,from){const my=++turn,y=years[i],n=byYear.get(y).length;
  if(i!==at||from===undefined){at=i;start=0;starts=[];}else start=from;
  out.textContent=y;count.textContent=n.toLocaleString('en-US')+(n===1?' film':' films');range.setAttribute('aria-valuetext',y+', '+count.textContent);
  const list=candidates(i),total=own(i).length,paged=total>N;let nx=start,fails=0;
  /* the arrows step through a year that has more than eight stills */
  /* a still that fails to load leaves the year's list, so the place counts only stills that can be shown */
  const mark=()=>{if(my!==turn)return;const tot=own(i).length,last=Math.max(0,Math.min(Math.min(nx,list.length)-fails,tot));page.hidden=!paged||!tot||(start<=0&&last>=tot&&nx>=list.length);if(page.hidden)return;
    where.textContent=Math.min(start+1,tot)+'–'+last+' of '+tot+(tot===1?' still':' stills');prev.disabled=start<=0;next.disabled=last>=tot;next.dataset.to=last;};
  mark();
  cards.forEach(c=>{const fill=()=>{if(my!==turn)return;const f=list[nx++];mark();
      if(!f){c.a.classList.remove('on');c.a.hidden=true;c.film=null;return;}
      const probe=new Image();probe.referrerPolicy='no-referrer';probe.decoding='async';
      probe.onload=()=>{if(my!==turn)return;if(probe.naturalWidth<80){bad.add(f.src);fails++;fill();return;}
        c.film=f;c.img.src=f.src;c.a.href=f.h;c.a.classList.toggle('w',f.w);c.a.setAttribute('aria-label',f.t+(f.m?', '+f.m:'')+', '+f.y+(f.w?', can be watched online':''));
        const tt=document.createElement('b'),sm=document.createElement('small');tt.textContent=f.t;sm.textContent=(f.m?f.m+' · ':'')+f.y;c.s.replaceChildren(tt,sm);
        c.a.hidden=false;arrange();requestAnimationFrame(()=>c.a.classList.add('on'));};
      probe.onerror=()=>{bad.add(f.src);if(my===turn){fails++;fill();}};probe.src=f.src;};
    c.a.classList.remove('on');c.film=null;fill();});}
let frame=0;range.addEventListener('input',()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>show(+range.value));});
range.addEventListener('change',()=>openDecade(years[+range.value]));
next.addEventListener('click',()=>{starts.push(start);show(at,+next.dataset.to||start+N);});
prev.addEventListener('click',()=>{show(at,starts.length?starts.pop():Math.max(0,start-N));});
/* a bar, or an address that names a decade, moves the slider there and opens the decade */
const toDecade=k=>{const i=years.findIndex(y=>y>=k);if(i<0)return;range.value=i;show(i);openDecade(years[i]);};
document.querySelectorAll('nav.bars a').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();toDecade(+a.getAttribute('href').slice(2));try{history.replaceState(null,'',a.getAttribute('href'))}catch(_){}}));
range.max=years.length-1;range.value=years.length-1;$('tl-first').textContent=years[0];$('tl-last').textContent=years[years.length-1];
time.hidden=false;box.hidden=false;
const m=/^#d(\\d{4})$/.exec(location.hash),my=/^#y(\\d{4})$/.exec(location.hash);
if(m)toDecade(+m[1]);else if(my&&years.includes(+my[1])){const i=years.indexOf(+my[1]);range.value=i;show(i);openDecade(years[i]);}else show(years.length-1);
})();
</script>'''
films = []
for r in d:
    for f in r['films']:
        films.append((f, r))
# A film is what the map's rail counts (tools/pages/works.py): co-directed credits are one film, and a film credited
# only to a labeled non-Indigenous collaborator is not counted. Dated + undated = the rail's total (John, 7 Dec 2026).
import works
groups = [g for g in works.group_credits(films) if any(not works.is_collab(r) for _, r in g['credits'])]
TOTAL = len(groups)
assert TOTAL == works.film_total(d), (TOTAL, works.film_total(d))
merged = []
for g in groups:
    if not isinstance(g['year'], int): continue
    f, r = next(((f, r) for f, r in g['credits'] if not works.is_collab(r)), g['credits'][0])
    if f.get('year') != g['year']: f = dict(f, year=g['year'])
    rs = []
    for _, x in g['credits']:
        if not any(x['id'] == y['id'] for y in rs): rs.append(x)
    merged.append((f, r, rs))
dated = [(f, r) for f, r, _ in merged]
UNDATED = TOTAL - len(dated)
co = {f['id']: rs for f, r, rs in merged}
decades = {}
for f, r in dated: decades.setdefault(f['year'] // 10 * 10, []).append((f, r))
mx = max(len(v) for v in decades.values())
# Bar heights follow the square root of the count and each bar carries its number: on a straight scale the decades
# before the 1990s were flat lines beside the 2010s and 2020s (John, 7 Dec 2026).
bars = ''.join(f'<a href="#d{k}" title="{len(decades[k]):,} film{'' if len(decades[k]) == 1 else 's'} in the {k}s"><b>{len(decades[k]):,}</b><span style="height:{max(3, round(112 * (len(decades[k]) / mx) ** .5))}px"></span><i>{k}s</i></a>' if k in decades else
               # a decade with no dated film keeps its place: without it the 1960s stood next to the 1930s (27 Dec 2026)
               f'<div title="No film in the {k}s"><b>0</b><i>{k}s</i></div>' for k in range(min(decades), max(decades) + 1, 10))
# Non-Indigenous collaborators carry their label beside their name (John, 1 Dec 2026); the people shown is an Indigenous co-director's.
def is_collab(x): return str(x.get('entity') or '').lower().startswith('collaborator')
def who(f, r):
    rs = co.get(f['id'], [r]); named = next((x for x in rs if not is_collab(x) and x['nation']), None)
    return ', '.join(esc(x['name']) + (' <span class="ctag">Collaborator (Non-Indigenous)</span>' if is_collab(x) else '') for x in rs) + (' · ' + esc(named['nation'].split(';')[0]) if named else '')
def row(f, r):
    img = next((x.get('image') for x in [f] if x.get('image')), '')
    placed = any(x.get('lands') for x in co.get(f['id'], [r]))   # on the globe: its still opens the film there
    return (f'<li{(' data-img="' + esc(img) + '"') if img else ''}{' data-g' if placed else ''}><span class="y">{f["year"]}</span><span><a class="t" href="maker/{esc(r["id"])}.html#{esc(f["id"])}">{esc(f["title"])}</a>'
            f'<small>{who(f, r)}</small></span>'
            f'<button type="button" class="scr" data-screen data-fid="{esc(f["id"])}" data-rid="{esc(r["id"])}" data-title="{esc(f["title"])}" data-year="{f["year"]}" data-maker="{esc(", ".join(x["name"] for x in co.get(f["id"], [r])))}" data-page="maker/{esc(r["id"])}.html#{esc(f["id"])}" data-watch="{esc((f["watch"] or [""])[0])}">＋ Screening list</button></li>')
BY_YEAR_OVER = 100   # a decade with more films than this folds again by year (John, 7 Dec 2026)
def decade_body(items):
    items = sorted(items, key=lambda x: (x[0]['year'], x[0]['title'].lower()))
    if len(items) <= BY_YEAR_OVER:
        return '<ol class="tl">' + ''.join(row(f, r) for f, r in items) + '</ol>'
    years = {}
    for f, r in items: years.setdefault(f['year'], []).append((f, r))
    return ''.join(f'<details class="yr" id="y{y}"><summary>{y} <small>{len(v):,} film{'' if len(v) == 1 else 's'}</small></summary><ol class="tl">' + ''.join(row(f, r) for f, r in v) + '</ol></details>' for y, v in sorted(years.items()))
secs = ''.join(f'<details class="dec" id="d{k}"><summary><h2>{k}s <small>{len(decades[k]):,} film{'' if len(decades[k]) == 1 else 's'}</small></h2></summary>' + decade_body(decades[k]) + '</details>' for k in sorted(decades))
write('timeline.html', 'Timeline · Indigenous Cinema Atlas', f'{TOTAL:,} films on the public map; {len(dated):,} have a year and are shown by decade.',
      EXTRA_CSS + TL_CSS + f'<h1>Timeline</h1><p class="who">{TOTAL:,} films on the public map. {len(dated):,} have a year and are shown here by decade; {UNDATED:,} have no year recorded yet. <a href="./?menu=more">Explore film periods on the map</a>.</p><nav class="bars" aria-label="Films per decade">{bars}</nav>' + TL_TIME + secs + TL_JS)
write('screening.html', 'Saved · Indigenous Cinema Atlas', 'Your screening list and saved map views from the Indigenous Cinema Atlas.', EXTRA_CSS + '''
<style>.tabs{display:inline-flex;padding:3px;border-radius:999px;background:var(--ui-wash,#e9ebed);margin:14px 0 18px}
.tabs button{min-height:32px;padding:0 16px;border:0;border-radius:999px;background:transparent;color:var(--muted);font:inherit;font-size:14px;cursor:pointer}
.tabs button[aria-selected=true]{background:var(--ui-surface,#fbfcfc);color:var(--ink);box-shadow:0 1px 2px rgba(20,24,28,.12)}
.tabs small{margin-left:6px;color:var(--muted);font-size:12px}
#views li{grid-template-columns:1fr auto}#views .open{font:inherit;font-size:13px;border:1px solid var(--line);background:transparent;color:var(--ink);border-radius:999px;padding:3px 12px;cursor:pointer;white-space:nowrap}</style>
<h1>Saved</h1>
<div class="tabs" role="tablist" aria-label="Saved"><button type="button" role="tab" id="t-films" aria-controls="p-films" aria-selected="true">Screening list<small id="n-films"></small></button><button type="button" role="tab" id="t-views" aria-controls="p-views" aria-selected="false">Map views<small id="n-views"></small></button></div>
<section id="p-films" role="tabpanel" aria-labelledby="t-films"><p class="who">Films you add from filmmaker pages, the timeline and Watch gather here, kept in this browser. Reorder them, add notes, and copy the list into a syllabus.</p>
<div class="actions"><button type="button" class="primary" id="copy">Copy as syllabus</button><button type="button" id="csv">Download CSV</button><button type="button" id="clear">Clear list</button></div>
<p id="empty" class="who">Nothing here yet. Use “Save” on any film.</p><ol class="tl" id="list"></ol><p id="msg" class="note" aria-live="polite"></p>
</section>
<section id="p-views" role="tabpanel" aria-labelledby="t-views" hidden><p id="views-empty" class="who">No saved map views yet. On the map, choose Save view to keep a selection with its filters and map position.</p><ol class="tl" id="views"></ol></section>
<script>(()=>{const $=s=>document.querySelector(s),S=()=>window.AtlasScreening;const esc=s=>String(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const draw=()=>{const l=S().load();$('#empty').hidden=!!l.length;$('#list').innerHTML=l.map((x,i)=>`<li data-i="${i}"><span class="y">${i+1}.</span><span><a class="t" href="${esc(x.page)}">${esc(x.title)}</a><small>${esc(x.maker)}${x.year?' · '+esc(x.year):''}${x.watch?' · <a href="'+esc(x.watch)+'" target="_blank" rel="noopener">▶ Watch</a>':''}</small></span>
<span><button class="mv" data-up="${i}" aria-label="Move up">↑</button><button class="mv" data-down="${i}" aria-label="Move down">↓</button><button class="mv" data-rm="${i}" aria-label="Remove">✕</button></span>
<textarea data-note="${i}" placeholder="Notes, week, discussion questions…">${esc(x.note)}</textarea></li>`).join('');};
document.addEventListener('click',e=>{const l=S().load();const t=e.target;const mv=(i,j)=>{if(j<0||j>=l.length)return;[l[i],l[j]]=[l[j],l[i]];S().save(l);draw();};
 if(t.dataset.up)mv(+t.dataset.up,+t.dataset.up-1);if(t.dataset.down)mv(+t.dataset.down,+t.dataset.down+1);if(t.dataset.rm){l.splice(+t.dataset.rm,1);S().save(l);draw();}});
document.addEventListener('input',e=>{const n=e.target.dataset.note;if(n===undefined)return;const l=S().load();l[+n].note=e.target.value;try{localStorage.setItem('atlas-screening-v1',JSON.stringify(l));}catch(err){}});
const text=()=>S().load().map((x,i)=>`${i+1}. ${x.title}${x.year?' ('+x.year+')':''}, dir. ${x.maker}.\\n   ${x.watch?'Watch: '+x.watch+'\\n   ':''}Atlas: ${x.page}${x.note?'\\n   '+x.note:''}`).join('\\n\\n');
$('#copy').onclick=async()=>{try{await navigator.clipboard.writeText('Screening list · Indigenous Cinema Atlas\\n\\n'+text());$('#msg').textContent='Copied. Paste it into your syllabus.';}catch(e){$('#msg').textContent='Select the list to copy it.';}};
$('#csv').onclick=()=>{const q=s=>'"'+String(s||'').replace(/"/g,'""')+'"';const rows=[['order','title','year','filmmaker','watch','atlas_page','notes'],...S().load().map((x,i)=>[i+1,x.title,x.year,x.maker,x.watch,x.page,x.note])];
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\\ufeff'+rows.map(r=>r.map(q).join(',')).join('\\n')],{type:'text/csv'}));a.download='screening-list.csv';a.click();};
$('#clear').onclick=()=>{if(S().load().length&&confirm('Clear your screening list?')){S().save([]);draw();}};
window.addEventListener('screening-change',()=>{if(!document.activeElement||!document.activeElement.dataset||document.activeElement.dataset.note===undefined)draw();});draw();
/* Map views: the views saved on the map page (kept in this browser by the map, under atlas-exploration-v23) */
const VK='atlas-exploration-v23',views=()=>{try{const s=JSON.parse(localStorage.getItem(VK)||'{}');return {trail:Array.isArray(s.trail)?s.trail:[],saved:Array.isArray(s.saved)?s.saved:[]};}catch(e){return {trail:[],saved:[]};}};
const kind={filmmakers:'Filmmakers',films:'Films',land:'Lands'};
const drawViews=()=>{const v=views().saved;$('#views-empty').hidden=!!v.length;$('#n-views').textContent=v.length||'';$('#n-films').textContent=S().load().length||'';
 $('#views').innerHTML=v.map((x,i)=>`<li><span><span class="t">${esc(x.label||'Saved view')}</span><small>${esc(kind[x.view]||'')}</small></span><span><button type="button" class="open" data-open="${i}">Open on the map</button><button type="button" class="mv" data-rmv="${i}" aria-label="Remove saved view">✕</button></span></li>`).join('');};
document.addEventListener('click',e=>{const t=e.target;
 if(t.dataset.open!==undefined){try{sessionStorage.setItem('atlas-rail-do','saved:'+t.dataset.open);}catch(err){}location.href='flat.html';}
 if(t.dataset.rmv!==undefined){const v=views();v.saved.splice(+t.dataset.rmv,1);try{localStorage.setItem(VK,JSON.stringify(v));}catch(err){}drawViews();}});
const tab=which=>{for(const k of ['films','views']){const on=k===which;$('#t-'+k).setAttribute('aria-selected',String(on));$('#p-'+k).hidden=!on;}try{history.replaceState(null,'',which==='views'?'#views':location.pathname+location.search);}catch(err){}};
$('#t-films').onclick=()=>tab('films');$('#t-views').onclick=()=>tab('views');
window.addEventListener('screening-change',drawViews);window.addEventListener('storage',e=>{if(e.key===VK)drawViews();});
drawViews();if(location.hash==='#views')tab('views');})();</script>''')
print('timeline decades', len(decades), 'dated', len(dated))
