# Logo round 3: a few designs for each Mobbin pattern (design-work/reference/mobbin.md, "Logos on splash screens").
# Writes logo3/<id>-<variant>.svg, logo3/designs.json (for Figma) and logo-options-3.html (preview).
# Lettering is drawn by hand: heavy monoline, round caps, baseline y=0, RTL from the right.
import json, os

INK, ACC, SOLID = '#211f26', '#d13415', '#e54d2e'        # mauve-12, tomato-11, tomato-9
INK_D, ACC_D = '#eeeef0', '#ff977d'                      # dark-mode mauve-12, tomato-11
TYPES = ['#cc4e00', '#ab6400', '#0d9b8a']                 # orange-11, amber-11, teal-11 (place types)
S = 24                                                    # lettering stroke

def dot(x, y, c, r=S * .64): return f'<circle cx="{x:g}" cy="{y:g}" r="{r:g}" fill="{c}" stroke="none"/>'

def name(ink, acc, join=None, be=None, ye=None, tail=False):
    """The drawn «باهم بریم». join: None | 'line' | 'dip' | 'under'. be/ye: colours of the ب dots / ی dots.
    Returns (svg body, x-min) so callers can size the viewBox."""
    be, ye = be or ink, ye or ink
    p = [f'<path d="M760 -38 V-14 Q760 0 746 0 H702 Q688 0 688 -14 V-122"/>', dot(748, 42, be)]      # ب + ا
    p.append('<path d="M622 0 C664 0 664 -78 622 -78 C580 -78 580 0 622 0 V-44 M622 0 H592"/>')     # ه (two-eyed)
    J = 0 if join in (None, 'under') else 150
    m_loop = 'M592 0 C570 0 562 -40 544 -40 C526 -40 522 0 548 0'                                   # م loop
    if join in (None, 'under'):
        p.append(f'<path d="{m_loop} Q524 8 524 76"/>' if join is None else f'<path d="{m_loop}"/>')
    if join == 'line':
        p.append(f'<path d="{m_loop} H536"/><path stroke="{acc}" d="M536 0 H{426 - J}"/>')
    if join == 'dip':
        a, b = 536, 426 - J; m = (a + b) / 2
        p.append(f'<path d="{m_loop} H536"/><path stroke="{acc}" d="M{a} 0 C{m + 40} 0 {m + 34} 30 {m} 30 C{m - 34} 30 {m - 40} 0 {b} 0"/>')
    x = 0 if join is None else -J
    g = []
    if join in ('line', 'dip'):
        g.append('<path d="M426 0 H382 M426 0 V-38"/>')                                              # medial ب
    else:
        g.append('<path d="M426 -38 V-14 Q426 0 412 0 H382"/>')                                      # initial ب
    g.append(dot(426, 42, be))
    g.append('<path d="M382 0 Q366 0 362 20 Q354 54 326 64"/>')                                      # ر
    g.append('<path d="M290 -38 V-14 Q290 0 276 0 H252 C230 0 222 -40 204 -40 C186 -40 182 0 208 0 Q184 8 184 76"/>')  # یم
    g += [dot(300, 42, ye), dot(272, 42, ye)]
    p.append(f'<g transform="translate({x} 0)">{"".join(g)}</g>')
    xmin = 160 + x
    if join == 'under':   # the م tail of «باهم» runs under «بریم» and ends in a dot
        p.append(f'<path stroke="{acc}" d="M548 0 Q520 8 516 52 Q512 124 470 124 H150"/>{dot(116, 124, acc, S * .8)}')
        xmin = 84
    return ''.join(p), xmin

def svg_name(ink, acc, h, **kw):
    body, x0 = name(ink, acc, **kw)
    top, bot = -140, (160 if kw.get('join') == 'under' else 120)
    w = 790 - x0
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w * h / (bot - top):.0f}" height="{h}" viewBox="{x0} {top} {w} {bot - top}" '
            f'fill="none" stroke="{ink}" stroke-width="{S}" stroke-linecap="round" stroke-linejoin="round">{body}</svg>')

# ---- marks (0..200 box, heavier stroke) ----
M = 34
def mark(kind, ink, acc):
    d = lambda x, y, c, r=M * .62: f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}" stroke="none"/>'
    if kind == 'ba':        # «با», "with"
        return f'<path d="M152 78 V108 Q152 128 132 128 H78 Q58 128 58 108 V22"/>{d(122, 172, acc)}'
    if kind == 'bench':     # ب…ب on one stroke: two seats
        return f'<path d="M164 70 V108 Q164 128 144 128 H56 Q36 128 36 108 V70"/>{d(150, 174, acc)}{d(50, 174, ink)}'
    if kind == 'be2':       # ب with a pair of dots: two at one place
        return f'<path d="M168 66 V104 Q168 128 144 128 H56 Q32 128 32 104 V66"/>{d(80, 174, ink)}{d(120, 174, acc)}'
    if kind == 'arch':      # Persian arch (taq) with two dots under it
        return f'<path d="M40 176 V96 Q40 52 100 22 Q160 52 160 96 V176"/>{d(78, 150, ink)}{d(122, 150, acc)}'
    if kind == 'pair':      # two upright strokes of different height on one ground
        return f'<path d="M78 40 V150 M128 74 V150"/><path d="M40 176 H160" stroke="{acc}"/>'
    if kind == 'table':     # top view: a table (dot) with two people (arcs) on either side
        return (f'<path d="M48 54 Q16 100 48 146"/><path d="M152 54 Q184 100 152 146"/>{d(100, 100, acc, 26)}')
    raise ValueError(kind)

def svg_mark(kind, px, ink, acc, tile=None, r=.225):
    bg = f'<rect x="-34" y="-34" width="268" height="268" rx="{268 * r:g}" fill="{tile}"/>' if tile else ''
    vb = '-34 -34 268 268' if tile else '0 0 200 200'
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{px}" height="{px}" viewBox="{vb}">{bg}<g fill="none" stroke="{ink}" stroke-width="{M}" '
            f'stroke-linecap="round" stroke-linejoin="round">{mark(kind, ink, acc)}</g></svg>')

def lockup(kind, ink, acc, h):
    """Mark on the right (RTL start), name on the left, mark slightly taller than the name's x-height."""
    nm = svg_name(ink, acc, h)
    mk = svg_mark(kind, int(h * 1.05), ink, acc)
    return mk, nm

def agoda(ink, h):      # name + three dots in the place-type colours
    body, x0 = name(ink, ink)
    dots = ''.join(dot(560 - i * 70, 175, c, 18) for i, c in enumerate(TYPES))
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{(790 - x0) * h / 340:.0f}" height="{h}" viewBox="{x0} -140 {790 - x0} 340" fill="none" '
            f'stroke="{ink}" stroke-width="{S}" stroke-linecap="round" stroke-linejoin="round">{body}{dots}</svg>')

# id, pattern, title, note, builder(ink, acc, h) -> svg | (mark svg, name svg), mark kind for app icon
DESIGNS = [
    ('A1', 'A', 'A1 · نقطه‌های «ب»', 'Both words start with ب; their two dots in tomato.', lambda i, a, h: svg_name(i, a, h, be=a), None),
    ('A2', 'A', 'A2 · نقطه‌های «ی»', 'The pair of dots under ی in «بریم» in tomato: two of us.', lambda i, a, h: svg_name(i, a, h, ye=a), None),
    ('A3', 'A', 'A3 · سه نقطهٔ نوع جا', 'Agoda-style row of dots in the place-type colours.', lambda i, a, h: agoda(i, h * 340 / 260), None),
    ('B1', 'B', 'B1 · یک خط', 'The stroke that ends «باهم» runs on and starts «بریم».', lambda i, a, h: svg_name(i, a, h, join='line'), None),
    ('B2', 'B', 'B2 · خط راه', 'Same join, dipping like a road.', lambda i, a, h: svg_name(i, a, h, join='dip'), None),
    ('B3', 'B', 'B3 · دنباله تا مقصد', 'The tail of م runs under «بریم» and ends in a dot: the place.', lambda i, a, h: svg_name(i, a, h, join='under'), None),
    ('C1', 'C', 'C1 · «با»', '«با» means "with"; same heavy strokes as the name.', lambda i, a, h: lockup('ba', i, a, h), 'ba'),
    ('C2', 'C', 'C2 · نیمکت', 'ب…ب on one stroke, two dots: two seats.', lambda i, a, h: lockup('bench', i, a, h), 'bench'),
    ('D1', 'D', 'D1 · طاق', 'A Persian arch with two dots under it.', lambda i, a, h: lockup('arch', i, a, h), 'arch'),
    ('D2', 'D', 'D2 · دو نفر', 'Two upright strokes, one shorter, on one ground.', lambda i, a, h: lockup('pair', i, a, h), 'pair'),
    ('D3', 'D', 'D3 · سر یک میز', 'Seen from above: two people either side of one table.', lambda i, a, h: lockup('table', i, a, h), 'table'),
]
PATTERNS = {'A': 'A · نام + یک جزء رنگی', 'B': 'B · نام با یک خط پیوند', 'C': 'C · نشانهٔ پررنگ از همان خط‌ها', 'D': 'D · نشانهٔ «ما دو نفر» (بدون قلب)'}

if __name__ == '__main__':
    os.makedirs('logo3', exist_ok=True)
    out, html = [], ''
    for did, pat, title, note, build, kind in DESIGNS:
        d = dict(id=did, pattern=pat, title=title, note=note,
                 light=build(INK, ACC, 64), dark=build(INK_D, ACC_D, 64), small=build(INK, ACC, 22),
                 mono=build(ACC, ACC, 64))
        if kind:
            d['icon'] = svg_mark(kind, 120, '#ffffff', '#ffffff', tile=SOLID)
        out.append(d)
        show = lambda v: ''.join(v) if isinstance(v, tuple) else v
        html += (f'<div class="r"><h2>{title}<small>{note}</small></h2><div class="c">{show(d["light"])}</div><div class="c d">{show(d["dark"])}</div>'
                 f'<div class="c">{show(d["mono"])}</div><div class="c s">{show(d["small"])}</div><div class="c">{d.get("icon", "")}</div></div>')
    json.dump(dict(patterns=PATTERNS, designs=out), open('logo3/designs.json', 'w', encoding='utf8'), ensure_ascii=False)
    css = ('@font-face{font-family:V;src:url(fonts/Vazirmatn-Variable.woff2)}body{margin:20px;background:#d9d9dc;font-family:V}.r{display:flex;gap:12px;margin-bottom:12px;align-items:center}'
           'h2{width:170px;font-size:14px;margin:0}small{display:block;font-weight:400;font-size:11px;color:#555;direction:ltr;text-align:right}'
           '.c{background:#fdfcfd;height:120px;min-width:120px;padding:0 20px;display:flex;gap:10px;align-items:center;justify-content:center;border-radius:6px}.d{background:#121113}')
    open('logo-options-3.html', 'w', encoding='utf8').write(f'<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><style>{css}</style><body>{html}</body></html>')
    print(len(out), 'designs')
