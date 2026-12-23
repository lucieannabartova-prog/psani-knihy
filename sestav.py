"""Složí src/ do jediného index.html, který GitHub Pages rovnou ukáže. Spuštění: python3 sestav.py"""
import base64
from pathlib import Path
src = Path(__file__).parent / 'src'
r = lambda n: (src / n).read_text(encoding='utf8')
LAT = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2212'
EXT = 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+1E00-1E9F,U+1EF2-1EFF'
fonts = ''
for fam, slug, styles in [('Literata Variable', 'literata', ['normal', 'italic']), ('Schibsted Grotesk Variable', 'schibsted-grotesk', ['normal'])]:
    for st in styles:
        for sub, rng in [('latin-ext', EXT), ('latin', LAT)]:
            b = base64.b64encode((src / f'fonts/{slug}-{sub}-wght-{st}.woff2').read_bytes()).decode()
            fonts += f'@font-face{{font-family:"{fam}";font-style:{st};font-weight:400 900;font-display:swap;src:url(data:font/woff2;base64,{b}) format("woff2");unicode-range:{rng}}}\n'
js = "'use strict';\n" + '\n'.join(r(f) for f in ('prompts.js', 'core.js', 'ochrana.js', 'pamet.js', 'app.js', 'rozsireni.js'))
assert '</script' not in js
out = r('index.html').replace('/*FONTS*/', fonts).replace('/*CSS*/', r('app.css')).replace('/*JS*/', js)
(src.parent / 'index.html').write_text(out, encoding='utf8')
print(len(out) // 1024, 'kB')
