#!/usr/bin/env python3
"""Cut the Earth ahead of time for the Atlas home (27 Dec 2026).
The home used to clip a 4096 x 2048 picture to the world's outline on every visit, about half a second of work, and
needed the outline itself (assets/world-50m.json, 227 KB) for nothing else. This does it once:
  assets/home-land.webp        the land, 4096 x 2048, its coastline in the alpha channel
  assets/home-land-small.webp  the same at 768 x 384, drawn until the full picture is in hand
  assets/home-sea.webp         the sea, 1536 x 768, with the land's place filled in the water's own colours
The source is assets/home-earth.webp, which no page asks for any more; keep it, this reads it.
Run it only when that picture or the outline changes. The outline is drawn by a browser's canvas, as the home drew it.
usage: python3 tools/pages/bake_earth.py [chromium path]"""
import base64, io, os, sys
import numpy as np
from PIL import Image, ImageFilter
from playwright.sync_api import sync_playwright

A = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'beta', 'assets')
W, H, BLOCK = 4096, 2048, 16
read = lambda name: open(os.path.join(A, name), encoding='utf-8').read()

OUTLINE = """world=>{
 const norm=g=>({type:'MultiPolygon',coordinates:(g.type==='Polygon'?[g.coordinates]:g.coordinates).map(poly=>poly.map((r,i)=>{
  const area=d3.geoArea({type:'Polygon',coordinates:[r]});return (i===0?area>2*Math.PI:area<2*Math.PI)?r.slice().reverse():r}))});
 const earth=norm(topojson.merge(world,world.objects.countries.geometries)),area=d3.geoArea(earth);
 if(!(area>2.5&&area<4.8))throw Error('Natural Earth land area is invalid: '+area);   // dry land is about three tenths of the sphere
 const c=document.createElement('canvas');c.width=%d;c.height=%d;const x=c.getContext('2d');
 x.fillStyle='#000';x.fillRect(0,0,c.width,c.height);x.fillStyle='#fff';x.beginPath();
 d3.geoPath(d3.geoEquirectangular().scale(c.width/(2*Math.PI)).translate([c.width/2,c.height/2]),x)(earth);x.fill();
 return c.toDataURL('image/png').split(',')[1]}""" % (W, H)


def outline():
    import json
    with sync_playwright() as p:
        b = p.chromium.launch(**({'executable_path': sys.argv[1]} if len(sys.argv) > 1 else {}), args=['--no-sandbox'])
        pg = b.new_page()
        for s in ('d3.min.js', 'topojson-client.min.js'):
            pg.add_script_tag(content=read(s))
        png = pg.evaluate(OUTLINE, json.loads(read('world-50m.json')))
        b.close()
    return Image.open(io.BytesIO(base64.b64decode(png))).convert('L')


def spread(img, keep):
    """Colours for the pixels outside keep: a mean of the nearest kept ones, wider the farther they are."""
    out, done = img.copy(), keep.copy()
    k = Image.fromarray((keep * 255).astype('u1'))
    parts = [Image.fromarray((img[..., c] * keep).clip(0, 255).astype('u1')) for c in range(3)]
    for r in (2, 4, 8, 16, 32, 64, 128):
        weight = np.asarray(k.filter(ImageFilter.BoxBlur(r))).astype('f4') / 255
        m = ~done & (weight > .03)
        for c in range(3):
            out[..., c][m] = np.asarray(parts[c].filter(ImageFilter.BoxBlur(r))).astype('f4')[m] / weight[m]
        done |= m
    out[~done] = img[keep].mean(0)
    return Image.fromarray(out.clip(0, 255).astype('u1'))


def main():
    source = Image.open(os.path.join(A, 'home-earth.webp')).convert('RGB')
    assert source.size == (W, H), source.size
    line = outline()
    earth, coast = np.asarray(source).astype('f4'), np.asarray(line)
    grid = (H // BLOCK, BLOCK, W // BLOCK, BLOCK)
    whole = lambda a: np.repeat(np.repeat(a, BLOCK, 0), BLOCK, 1)
    # A block with any land keeps the picture as it was, so a shore's edge has the colours it always had; the open sea is left smooth and costs nothing.
    near = whole(coast.reshape(grid).max((1, 3)) > 0)
    calm = np.asarray(Image.fromarray(whole(earth.reshape(*grid, 3).mean((1, 3))).astype('u1')).filter(ImageFilter.GaussianBlur(60)))
    rgb = np.where(near[..., None], earth, calm).astype('u1')
    land = Image.fromarray(np.dstack([rgb, coast]), 'RGBA')
    land.save(os.path.join(A, 'home-land.webp'), quality=70, alpha_quality=60, method=6, exact=True)
    # Shrunk with its colours weighted by the coast, so no sea is mixed into the land's edge.
    small = land.convert('RGBa').resize((768, 384), Image.LANCZOS).convert('RGBA')
    small.save(os.path.join(A, 'home-land-small.webp'), quality=50, alpha_quality=40, method=6)
    half = np.asarray(source.resize((W // 2, H // 2), Image.BOX)).astype('f4')
    dry = np.asarray(line.resize((W // 2, H // 2), Image.BOX)) >= 250
    spread(half, ~dry).resize((1536, 768), Image.LANCZOS).save(os.path.join(A, 'home-sea.webp'), quality=72, method=6)
    names = ('home-earth.webp', 'home-land.webp', 'home-land-small.webp', 'home-sea.webp')
    print(' · '.join(f'{n} {os.path.getsize(os.path.join(A, n)) / 1024:.0f} KB' for n in names))


if __name__ == '__main__':
    main()
