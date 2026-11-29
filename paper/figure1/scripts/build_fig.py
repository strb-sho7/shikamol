# Figure 1 for the ShikaMol paper, assembled as one SVG in millimetres.
# Panels C-E are PNGs exported by ShikaMol itself (600 dpi); B is a screenshot of the interface.
# Usage: python3 build_fig.py  ->  ../figure1.svg
import base64, sys, os
from PIL import Image

D = os.path.dirname(os.path.abspath(__file__))
SH = os.path.join(D, '..', 'panels')
OUT = os.path.join(D, '..')
os.makedirs(OUT, exist_ok=True)

FONT = "Arial, Helvetica, 'Liberation Sans', sans-serif"
PT = 0.3528  # mm per point
INK, MUTED, RULE = '#1d2433', '#5b6475', '#c9ced6'
BLUE, GREEN, VERM = '#0072B2', '#009E73', '#D55E00'

W = 180.0
out = []
def add(s): out.append(s)

def esc(t): return t.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')

def text(x, y, s, size=6, weight='normal', fill=INK, anchor='start', style=''):
    add(f'<text x="{x:.2f}" y="{y:.2f}" font-size="{size*PT:.3f}" font-weight="{weight}" fill="{fill}" text-anchor="{anchor}" {style}>{s}</text>')

def wrap(s, width_mm, size):
    # Arial averages about 0.5 em per character in mixed text
    per = max(10, int(width_mm / (size * PT * 0.5)))
    words, lines, cur = s.split(' '), [], ''
    for w in words:
        if len(cur) + len(w) + (1 if cur else 0) > per:
            lines.append(cur); cur = w
        else:
            cur = (cur + ' ' + w) if cur else w
    if cur: lines.append(cur)
    return lines

def image(path, x, y, w, h=None):
    im = Image.open(path)
    if h is None: h = w * im.height / im.width
    b64 = base64.b64encode(open(path, 'rb').read()).decode()
    add(f'<image x="{x:.2f}" y="{y:.2f}" width="{w:.2f}" height="{h:.2f}" preserveAspectRatio="xMidYMid slice" href="data:image/png;base64,{b64}"/>')
    return h

def letter(x, y, L):
    text(x, y, L, size=10, weight='bold')

# ---------- A: workflow ----------
y0 = 3.5
letter(0, y0, 'A')
cols = [
    ('Input', BLUE, [
        'PDB ID, mmCIF or PDB files',
        'AlphaFold DB models by UniProt ID',
        'X-ray: 2mFo–DFc / mFo–DFc from the PDBe density server, wwPDB map coefficients or MTZ files (FFT in the browser)',
        'Cryo-EM: EMDB maps at the recommended contour',
        'Local CCP4 / MRC maps',
    ]),
    ('Visualize and analyse', GREEN, [
        'Interactions: H-bonds, salt bridges, π-stacking, hydrophobic, metal and water-mediated',
        'Chain interfaces and buried surface area',
        'Superposition by sequence or by structure',
        'Symmetry mates and unit cell',
        'Conservation and mutations built on the structure',
        'Maps as mesh or surface, coloured by nearest chain, Gaussian smoothing',
    ]),
    ('Output', VERM, [
        'PNG at 600 dpi or more, with labels, scale bar and chain legend',
        'Figure information: draft legend and Methods text',
        'Sessions (.json) and share links',
        'Scenes and scene videos',
        'Interaction tables to paste into a spreadsheet',
    ]),
]
gap, arrow = 2.0, 4.0
bw = (W - 4 - 2 * (gap * 2 + arrow)) / 3
bx = 4.0
by = 1.0
bh = 41.0
fs = 6.0
lh = fs * PT * 1.28
for i, (title, col, items) in enumerate(cols):
    x = bx + i * (bw + 2 * gap + arrow)
    add(f'<rect x="{x:.2f}" y="{by:.2f}" width="{bw:.2f}" height="{bh:.2f}" rx="1.6" fill="#ffffff" stroke="{RULE}" stroke-width="0.25"/>')
    add(f'<path d="M{x:.2f},{by+1.6:.2f} a1.6,1.6 0 0 1 1.6,-1.6 h{bw-3.2:.2f} a1.6,1.6 0 0 1 1.6,1.6 v4.4 h{-bw:.2f} z" fill="{col}"/>')
    text(x + 2.2, by + 4.2, esc(title), size=7.5, weight='bold', fill='#ffffff')
    yy = by + 6.0 + 3.2
    for it in items:
        lines = wrap(it, bw - 6.5, fs)
        add(f'<circle cx="{x+2.6:.2f}" cy="{yy - fs*PT*0.35:.2f}" r="0.55" fill="{col}"/>')
        for k, ln in enumerate(lines):
            text(x + 4.2, yy + k * lh, esc(ln), size=fs)
        yy += len(lines) * lh + 1.0
    if i < 2:
        ax = x + bw + gap
        ay = by + bh / 2
        add(f'<path d="M{ax:.2f},{ay-3:.2f} L{ax+arrow:.2f},{ay:.2f} L{ax:.2f},{ay+3:.2f} z" fill="{MUTED}"/>')
fy = by + bh + 3.6
text(W / 2 + 2, fy, esc('Runs in a web browser on PCs and tablets · no installation · local files are processed only in the browser · built on NGL Viewer'),
     size=6, fill=MUTED, anchor='middle', style='font-style="italic"')

# ---------- B: the interface ----------
y = fy + 3.0
letter(0, y + 3.0, 'B')
hB = image(os.path.join(SH, 'ui.png'), 4, y, W - 4)
add(f'<rect x="4" y="{y:.2f}" width="{W-4:.2f}" height="{hB:.2f}" fill="none" stroke="{RULE}" stroke-width="0.25"/>')
y += hB + 3.0

# ---------- C–E: examples made with the PNG export ----------
pw = (W - 4 - 2 * 3.0) / 3
panels = [
    ('C', 'hairpin.png', 'Rad4 β-hairpin in the DNA duplex', 'PDB 2QSG',
     [('#009E73', 'Rad4'), ('#E69F00', 'Strand W'), ('#56B4E9', 'Strand Y (CPD)')]),
    ('D', 'density.png', '2mFo–DFc around the flipped-out nucleotides', 'PDBe density server, 1.0σ',
     [('#4a6fe3', '2mFo–DFc'), ('#E69F00', 'W:T15–T17'), ('#009E73', 'Rad4 within 4 Å')]),
    ('E', 'cryoem.png', 'Cryo-EM map coloured by nearest chain', 'EMD-4970 at 0.015 (EMDB recommended), PDB 6RO4',
     [('#0072B2', 'XPB'), ('#009E73', 'XPD'), ('#56B4E9', 'p52'), ('#CC79A7', 'p44'), ('#F0E442', 'p34'),
      ('#882255', 'p8'), ('#D55E00', 'XPA'), ('#E69F00', 'DNA'), ('#d9d9d9', 'no model')]),
]
for i, (L, f, t1, t2, keys) in enumerate(panels):
    x = 4 + i * (pw + 3.0)
    letter(x - 4, y + 3.0, L)
    text(x, y + 2.2, esc(t1), size=6.5, weight='bold')
    text(x, y + 4.8, esc(t2), size=5.5, fill=MUTED)
    iy = y + 6.2
    image(os.path.join(SH, f), x, iy, pw, pw)
    add(f'<rect x="{x:.2f}" y="{iy:.2f}" width="{pw:.2f}" height="{pw:.2f}" fill="none" stroke="{RULE}" stroke-width="0.25"/>')
    # legend: swatches flow in rows under the panel
    ky, kx = iy + pw + 3.0, x
    for c, name in keys:
        wtxt = len(name) * 5.5 * PT * 0.52 + 4.2
        if kx + wtxt > x + pw:
            kx = x; ky += 3.0
        add(f'<rect x="{kx:.2f}" y="{ky-2.0:.2f}" width="2.2" height="2.2" rx="0.3" fill="{c}" stroke="#00000033" stroke-width="0.15"/>')
        text(kx + 3.0, ky - 0.2, esc(name), size=5.5)
        kx += wtxt + 1.2
H = ky + 2.0

svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}mm" height="{H:.2f}mm" viewBox="0 0 {W} {H:.2f}" font-family="{FONT}">'
       f'<rect width="{W}" height="{H:.2f}" fill="#ffffff"/>' + '\n'.join(out) + '</svg>')
open(os.path.join(OUT, 'figure1.svg'), 'w').write(svg)
print('height mm', round(H, 1))
