# Radix Colors 3.0 applied by Radix's own step rules (radix-screens.html): list (light), my lists, welcome, list (dark).
# Accent = tomato (closest scale to our coral), grey = mauve (Radix's pairing for tomato).
# Steps: 1 page, 2 bars, 3 fills/tints, 6 dividers, 9 solid, 11 secondary + coloured text, 12 text.
import copy, re, glob, os
import build_explore as E
import build_explore2 as E2
from build_welcome import CSS as WCSS

R = {}
for f in glob.glob('radix/*.css'):
    name = os.path.basename(f)[:-4]
    scale, mode = (name[:-5], 'dark') if name.endswith('-dark') else (name, 'light')
    block = open(f, encoding='utf8').read().split('@supports')[0]
    R.setdefault(scale, {})[mode] = {int(k): v for k, v in re.findall(r'--[a-z]+-(\d+): (#[0-9a-f]{6});', block)}

def pal(m):
    g, t, tl = R['mauve'][m], R['tomato'][m], R['teal'][m]
    return dict(bg=g[1], bar=g[1], text=g[12], sec=g[11], div=g[6], chip=g[3], glyph=g[3], gicon=g[11],
                acc=t[11], solid=t[9], land=g[3], water=tl[3], road=g[1])
TYPES = {'rest': 'orange', 'cafe': 'amber', 'sight': 'teal'}
def tints(m): return {k: (R[s][m][3], R[s][m][11]) for k, s in TYPES.items()}

def list_phone(i, title, m, note):
    c = pal(m)
    E.TINT.clear(); E.TINT.update(tints(m))
    s = copy.deepcopy(E.BASE); s.update(c=c, tint=True, note=note)
    sc = ''.join(f'.p{i} {r}}}' if r.strip() else '' for r in E.sheet_css(s).replace('\n', ' ').split('}'))
    sc += f'.p{i} .c.on{{background:{c["solid"]}}}'
    html = E.phone(title, s).replace('class="ph"', f'class="ph p{i}"').replace('<section>', f'<section class="p{i}">', 1)
    html = html.replace('#C8402A', c['solid']).replace('#6C6C70', c['sec']).replace('stroke="#fff"', f'stroke="{c["bg"]}"')
    return f'<style>{sc}</style>' + html

def lists_phone(i, title, m, note):
    c = pal(m)
    E2.LIST_TINT.clear()
    E2.LIST_TINT.update({'س': (R['plum'][m][3], R['plum'][m][11]), 'ع': (R['iris'][m][3], R['iris'][m][11]), 'خ': (R['grass'][m][3], R['grass'][m][11])})
    s = copy.deepcopy(E.BASE); s.update(c=c)
    sc = ''.join(f'.p{i} {r}}}' if r.strip() else '' for r in E.sheet_css(s).replace('\n', ' ').split('}'))
    html = E2.lists_phone(title, c, note).replace('class="ph pL"', f'class="ph p{i}"').replace('<section class="pL">', f'<section class="p{i}">')
    return f'<style>{sc}</style>' + html

def welcome(title, m, note):
    g = R['mauve'][m]
    rgb = ','.join(str(int(g[12][k:k + 2], 16)) for k in (1, 3, 5))
    return f'''<section><h2>{title}</h2><div class="ph wc"><img class="pic" src="art/weave/neighbourhood-v3-1080.webp"><div class="shade" style="background:linear-gradient(rgba({rgb},0) 45%,rgba({rgb},.88) 78%)"></div>
<div class="txt"><h1>جاهایی که می‌خواید با هم برید</h1><p>یه لیست مشترک با دوستات، از کافه و رستوران تا جاهای دیدنی.</p><button style="color:{R['tomato'][m][11]}">شروع کنیم</button><a>قبلاً ثبت‌نام کردم؟ ورود</a></div></div><p class="note">{note}</p></section>'''

WX = '''.wc{position:relative;overflow:hidden}.wc .pic{position:absolute;height:100%;width:auto;top:0;left:-110px}.wc .shade{position:absolute;inset:0}
.wc .txt{position:absolute;inset:auto 0 0 0;padding:0 16px 34px;display:flex;flex-direction:column;gap:14px;color:#fff}.wc .txt p{margin-top:-6px;font-size:15px;color:rgba(255,255,255,.85)}
.wc h1{font-size:28px;font-weight:600;line-height:1.35}.wc a{align-self:center;font-size:15px;color:#fff}.wc button{height:50px;border-radius:10px;font:600 17px V;width:100%;background:#fff;border:0}'''

body = (list_phone(0, 'لیست · روشن', 'light', 'mauve greys, tomato accent, place types: orange / amber / teal (steps 3 and 11)')
        + lists_phone(1, 'لیست‌های من · روشن', 'light', 'each list: plum / iris / grass, steps 3 and 11')
        + welcome('خوش‌آمد', 'light', 'fade = mauve 12 (the system text colour), button text = tomato 11')
        + list_phone(3, 'لیست · تیره (رایگان از Radix)', 'dark', 'same rules, dark scales; no extra design work'))
open('radix-screens.html', 'w', encoding='utf8').write(f'<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><style>{E.css(E.BASE)}{WX}.wc .txt h1{{font-family:V}}.wc .txt{{font-family:V}}</style><body>{body}</body></html>')

for m in ('light', 'dark'):
    c = pal(m)
    print(m, 'text', E.cr(c['text'], c['bg']), 'sec', E.cr(c['sec'], c['bg']), 'accent text', E.cr(c['acc'], c['bg']), 'white on solid', E.cr('#ffffff', c['solid']),
          'tints', [E.cr(fg, bg) for bg, fg in tints(m).values()])
