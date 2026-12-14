"""Rebuild RutaStock brand assets using only Python's standard library.

Vector geometry is the product master; generated concept art is a creative reference.
Run from any directory: python mobile/scripts/generate-brand.py
"""
from pathlib import Path
import math
import struct
import zlib

ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / 'mobile/assets/brand'
ASSETS.mkdir(parents=True, exist_ok=True)
ORANGE = (234, 84, 41, 255)
WHITE = (255, 255, 255, 255)
PATH = 'M76 184V78Q76 64 90 64H132C184 64 184 132 132 132H96L169 190'
SVG = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" role="img" aria-label="RutaStock">
<rect width="256" height="256" rx="60" fill="#ea5429"/>
<path d="{PATH}" fill="none" stroke="#fff" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M78 101h30" stroke="#fff" stroke-width="14"/>
<circle cx="114" cy="101" r="12" fill="#ea5429" stroke="#fff" stroke-width="10"/>
<circle cx="177" cy="196" r="15" fill="#ea5429" stroke="#fff" stroke-width="12"/>
</svg>'''
(ASSETS / 'logo.svg').write_text(SVG, encoding='utf-8')

def render(filename, size, adaptive=False, full=False):
    scale = size / 256
    pixels = [bytearray(size * 4) for _ in range(size)]
    factor = .62 if adaptive else 1
    offset = (256 - 256 * factor) / 2

    def polygon(points, color):
        pts = [((x * factor + offset) * scale, (y * factor + offset) * scale) for x, y in points]
        for y in range(max(0, math.floor(min(p[1] for p in pts))), min(size, math.ceil(max(p[1] for p in pts)))):
            crossings = []
            for (x1, y1), (x2, y2) in zip(pts, pts[1:] + pts[:1]):
                if (y1 <= y + .5 < y2) or (y2 <= y + .5 < y1):
                    crossings.append(x1 + (y + .5 - y1) * (x2 - x1) / (y2 - y1))
            crossings.sort()
            for a, b in zip(crossings[::2], crossings[1::2]):
                start, end = max(0, math.ceil(a - .5)), min(size, math.ceil(b - .5))
                if end > start:
                    pixels[y][start*4:end*4] = bytes(color) * (end-start)

    def circle(x, y, radius, color):
        polygon([(x + radius * math.cos(i * math.tau / 96), y + radius * math.sin(i * math.tau / 96)) for i in range(96)], color)

    def stroke(points, width, color):
        for (x1,y1),(x2,y2) in zip(points,points[1:]):
            length=math.hypot(x2-x1,y2-y1)
            if not length:
                continue
            dx,dy=-(y2-y1)*width/2/length,(x2-x1)*width/2/length
            polygon([(x1+dx,y1+dy),(x2+dx,y2+dy),(x2-dx,y2-dy),(x1-dx,y1-dy)],color)
        for x,y in points:
            circle(x,y,width/2,color)

    if full:
        pixels = [bytearray(bytes(ORANGE) * size) for _ in range(size)]
    elif not adaptive:
        outline=[]
        for cx,cy,start in [(196,60,-90),(196,196,0),(60,196,90),(60,60,180)]:
            outline += [(cx+60*math.cos(math.radians(start+i*90/32)),cy+60*math.sin(math.radians(start+i*90/32))) for i in range(33)]
        polygon(outline,ORANGE)
    points=[(76,184),(76,78)]
    for i in range(1,17):
        t=i/16
        points.append(((1-t)**2*76+2*(1-t)*t*76+t*t*90,(1-t)**2*78+2*(1-t)*t*64+t*t*64))
    points.append((132,64))
    for i in range(1,49):
        t=i/48
        points.append(((1-t)**3*132+3*(1-t)**2*t*184+3*(1-t)*t*t*184+t**3*132,(1-t)**3*64+3*(1-t)**2*t*64+3*(1-t)*t*t*132+t**3*132))
    points += [(96,132),(169,190)]
    stroke(points,20,WHITE)
    stroke([(78,101),(108,101)],14,WHITE)
    circle(114,101,17,WHITE)
    circle(114,101,7,ORANGE)
    circle(177,196,21,WHITE)
    circle(177,196,9,ORANGE)
    def chunk(kind,data):
        return struct.pack('!I',len(data))+kind+data+struct.pack('!I',zlib.crc32(kind+data)&0xffffffff)
    raw=b''.join(b'\x00'+row for row in pixels)
    png=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('!2I5B',size,size,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(raw,9))+chunk(b'IEND',b'')
    (ASSETS/filename).write_bytes(png)

render('logo.png',512)
render('icon.png',1024,full=True)
render('adaptive-icon.png',1024,adaptive=True)
print('Created logo.svg, logo.png, icon.png and adaptive-icon.png')
