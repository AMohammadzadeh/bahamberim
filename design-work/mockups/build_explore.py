# Builds explore-color.html, explore-type.html, explore-space.html: the list screen with different colour / type / spacing settings.
import copy

def lum(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    c = [x / 12.92 if x <= .03928 else ((x + .055) / 1.055) ** 2.4 for x in c]
    return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]
def cr(a, b):
    x, y = sorted([lum(a), lum(b)], reverse=True); return round((x + .05) / (y + .05), 2)

FORK = '<path d="M7 3v6a2.5 2.5 0 0 0 5 0V3M9.5 3v18"/><path d="M17 21V3c-2.2 1-3.5 3.6-3.5 7 0 2.2 1.3 3.5 3.5 3.5"/>'
CUP = '<path d="M4.5 9h11v4.5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5V9z"/><path d="M15.5 10h1.8a2.2 2.2 0 0 1 0 4.4h-1.8"/><path d="M8 3.5v2M11 3.5v2"/>'
TREE = '<path d="M12 3l5 7h-3l4 6H6l4-6H7z"/><path d="M12 16v5"/>'
PLACES = [("چیز فکتوری", "کافه رستوران · تهران", "۲٫۱ کیلومتر", True, 'rest', FORK),
          ("کافه لمیز", "کافه · تهران", "۳٫۴ کیلومتر", True, 'cafe', CUP),
          ("باغ کتاب", "دیدنی · تهران", "۸ کیلومتر", False, 'sight', TREE),
          ("طهران باربیکیو", "فست‌فود · کرج", "۴۰ کیلومتر", False, 'rest', FORK),
          ("فودینو", "رستوران · کرج", "۶۰ کیلومتر", False, 'rest', FORK)]

COOL = dict(bg='#FFFFFF', bar='#FBFBFC', text='#000000', sec='#6C6C70', div='#E4E4E6', chip='#EAEAEC', glyph='#F0F0F2', gicon='#6C6C70', acc='#C8402A', land='#EEF1EC', water='#DDE7EE', road='#FFFFFF')
WARM = dict(COOL, bg='#FFFCF8', bar='#FAF4EB', text='#2B1B14', sec='#74625A', div='#EADFD2', chip='#F2E8DB', glyph='#F3EADF', gicon='#74625A', land='#F1EBDD', water='#DCE6E6', road='#FFFCF8')
TINT = {'rest': ('#F8E1D9', '#9A3B26'), 'cafe': ('#F5E4BE', '#7A5410'), 'sight': ('#D8E7EB', '#2B6272')}

BASE = dict(font='V', t_title=28, t_row=17, t_row2=15, t_meta=14, t_cap=13, t_chip=14, t_btn=17, t_tab=11, w_semi=600, lh=1.5,
            row_h=76, inset=16, row_inset=10, glyph=60, head_top=54, chips_py=10, map_h=170, map_my=10, gap_bar=10, tab_h=83, radius=10, chip_px=16, chip_h=31)

def phone(title, cfg):
    c = cfg['c']; s = cfg
    css = f"""--bg:{c['bg']};--bar:{c['bar']};--text:{c['text']};--sec:{c['sec']};--div:{c['div']};--chip:{c['chip']};--acc:{c['acc']};
font-family:{s['font']};line-height:{s['lh']};"""
    rows = ''
    for (n, t, d, hi, kind, ic) in PLACES:
        if s.get('tint'): gbg, gic = TINT[kind]
        else: gbg, gic = c['glyph'], c['gicon']
        mk = '<span class="mk"><i></i>اولویت بالا</span>' if hi else ''
        rows += f'''<li><div class="r"><span class="av" style="background:{gbg};color:{gic}"><svg viewBox="0 0 24 24" width="{round(s['glyph']*.43)}" height="{round(s['glyph']*.43)}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">{ic}</svg></span>
<div class="tx"><div class="l1"><b>{n}</b><span class="d">{d}</span></div><div class="l2"><span>{t}</span>{mk}</div></div></div></li>'''
    pins = '<g stroke="#fff" stroke-width="2"><circle cx="155" cy="118" r="6" fill="#6C6C70"/><circle cx="282" cy="52" r="6" fill="#6C6C70"/><circle cx="105" cy="62" r="11" fill="#C8402A"/><circle cx="224" cy="84" r="11" fill="#C8402A"/></g><circle cx="105" cy="62" r="3.5" fill="#fff"/><circle cx="224" cy="84" r="3.5" fill="#fff"/>'
    mh = s['map_h']
    mapsvg = f'''<svg viewBox="0 0 358 170" width="100%" height="{mh}" preserveAspectRatio="xMidYMid slice"><rect width="358" height="170" fill="{c['land']}"/><path d="M0 120 C60 100 90 140 150 120 S270 80 358 100 V170 H0Z" fill="{c['water']}"/><path d="M-10 60 L120 40 L250 70 L370 30" stroke="{c['road']}" stroke-width="9" fill="none"/><path d="M80 -10 L110 100 L90 180" stroke="{c['road']}" stroke-width="7" fill="none"/><path d="M210 -10 L225 90 L270 180" stroke="{c['road']}" stroke-width="6" fill="none"/>{pins}</svg>'''
    ic = lambda p: f'<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">{p}</svg>'
    return f'''<section><h2>{title}</h2><div class="ph" style="{css}">
<header><div class="t">با سارا</div><div class="s">۱۲ جای نرفته · ۱۴ جای رفته</div></header>
<div class="chips"><span class="c on">همه</span><span class="c">رستوران</span><span class="c">کافه</span><span class="c">دیدنی</span></div>
<div class="map">{mapsvg}</div>
<ul>{rows}</ul>
<div class="pick"><button>یکی برامون انتخاب کن</button></div>
<nav><span class="tab on">{ic('<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>')}لیست</span><span class="tab">{ic('<path d="M12 5v14M5 12h14"/>')}افزودن</span></nav>
</div><p class="note">{cfg.get('note','')}</p></section>'''

def css(s):
    return f"""@font-face{{font-family:V;src:url(fonts/Vazirmatn-Variable.woff2);font-weight:100 900}}
@font-face{{font-family:E;src:url(fonts/Estedad-var.woff2);font-weight:100 900}}
@font-face{{font-family:Sa;src:url(fonts/Sahel.woff2);font-weight:400}}@font-face{{font-family:Sa;src:url(fonts/Sahel-SemiBold.woff2);font-weight:600}}@font-face{{font-family:Sa;src:url(fonts/Sahel-Bold.woff2);font-weight:700}}
@font-face{{font-family:Sh;src:url(fonts/Shabnam.woff2);font-weight:400}}@font-face{{font-family:Sh;src:url(fonts/Shabnam-Medium.woff2);font-weight:500}}@font-face{{font-family:Sh;src:url(fonts/Shabnam-Bold.woff2);font-weight:600 700}}
*{{box-sizing:border-box;margin:0;padding:0}}
body{{background:#d9d9dc;display:flex;gap:26px;padding:26px;justify-content:center;font-variant-numeric:tabular-nums}}
h2{{font:600 15px V;margin-bottom:8px;text-align:center;color:#222;max-width:390px;margin-inline:auto}}
.note{{font:400 12px V;color:#444;text-align:center;margin-top:8px;max-width:390px;margin-inline:auto}}
.ph{{width:390px;height:844px;background:var(--bg);position:relative;overflow:hidden;display:flex;flex-direction:column;color:var(--text)}}
"""

def sheet_css(s):
    return f"""header{{padding:{s['head_top']}px {s['inset']}px 8px;background:var(--bar)}}
.t{{font-size:{s['t_title']}px;font-weight:{s['w_semi']};line-height:1.35}}.s{{font-size:{s['t_cap']}px;color:var(--sec)}}
.chips{{display:flex;gap:8px;padding:{s['chips_py']}px {s['inset']}px;background:var(--bar);border-bottom:.67px solid var(--div)}}
.c{{font-size:{s['t_chip']}px;height:{s['chip_h']}px;display:inline-flex;align-items:center;padding:0 {s['chip_px']}px;border-radius:999px;background:var(--chip);color:var(--text)}}.c.on{{background:var(--acc);color:#fff}}
.map{{margin:{s['map_my']}px {s['inset']}px;border-radius:{s['radius']}px;overflow:hidden;border:.67px solid var(--div);flex:none}}
ul{{list-style:none;flex:1;overflow:hidden}}li{{padding-inline-start:{s['row_inset']}px}}
.r{{height:{s['row_h']}px;display:flex;align-items:center;gap:{s['row_inset']}px}}
.av{{width:{s['glyph']}px;height:{s['glyph']}px;border-radius:50%;display:grid;place-items:center;flex:none}}
.tx{{flex:1;height:{s['row_h']}px;border-bottom:.67px solid var(--div);padding-inline-end:{s['row_inset']}px;display:flex;flex-direction:column;justify-content:center;min-width:0}}
.l1,.l2{{display:flex;justify-content:space-between;align-items:center}}
b{{font-size:{s['t_row']}px;font-weight:{s['w_semi']}}}.d{{font-size:{s['t_meta']}px;color:var(--sec)}}
.l2{{font-size:{s['t_row2']}px;color:var(--sec)}}
.mk{{font-size:{s['t_cap']}px;color:var(--acc);font-weight:{s['w_semi']};display:inline-flex;gap:5px;align-items:center}}.mk i{{width:8px;height:8px;border-radius:50%;background:var(--acc)}}
.pick{{padding:{s['gap_bar']}px {s['inset']}px 8px;background:var(--bg);border-top:.67px solid var(--div)}}
.pick button{{width:100%;height:48px;border:1.5px solid var(--acc);border-radius:{s['radius']}px;background:var(--bg);color:var(--acc);font:{s['w_semi']} {s['t_btn']}px {s['font']}}}
nav{{height:{s['tab_h']}px;background:var(--bar);border-top:.67px solid var(--div);display:flex;justify-content:space-around;padding-top:8px;font-size:{s['t_tab']}px;color:var(--sec)}}
.tab{{display:flex;flex-direction:column;align-items:center;gap:2px;width:90px}}.tab.on{{color:var(--acc)}}
"""

def write(name, items):
    # items: list of (title, cfg); each phone carries its own css via a scoped class -> use one <style> per phone
    body = ''
    for i, (t, cfg) in enumerate(items):
        scoped = sheet_css(cfg).replace('\n', ' ')
        scoped = ''.join(f'.p{i} {r}}}' if r.strip() else '' for r in scoped.split('}'))
        body += f'<style>{scoped}</style>' + phone(t, cfg).replace('class="ph"', f'class="ph p{i}"').replace('<section>', f'<section class="p{i}">', 1)
    # scoped selectors above target descendants of .p{i} (the section carries the class too)
    open(name, 'w', encoding='utf8').write(f'<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><style>{css(BASE)}</style><body>{body}</body></html>')

def cfg(**kw):
    d = copy.deepcopy(BASE); d.update(kw); d.setdefault('c', COOL); return d

# ---- colour sheet (type and spacing fixed at the current values)

if __name__ == '__main__':
    write('explore-color.html', [
        ('A · الان: یک رنگ، خاکستری سرد', cfg(c=COOL, note='coral only; cool grey neutrals (Telegram)')),
        ('B · خاکستری گرم از آیکون', cfg(c=WARM, note='same coral; neutrals tinted warm (brown-cream like the icon)')),
        ('C · گرم + رنگ ملایم برای نوع جا', cfg(c=WARM, tint=True, note='B + a soft colour per place type (restaurant, cafe, sights)')),
    ])
    # ---- type sheet (warm palette with type tints; Persian-sized scale)
    big = dict(t_title=32, t_row=18, t_row2=16, t_meta=15, t_cap=14, t_chip=15, t_btn=18, t_tab=12, lh=1.6, row_h=84)
    write('explore-type.html', [
        ('۱ · Vazirmatn، اندازه‌های الان', cfg(c=WARM, tint=True, note='17 / 15 / 14 / 13')),
        ('۲ · Vazirmatn، اندازه‌ی بزرگ‌تر', cfg(c=WARM, tint=True, note='18 / 16 / 15 / 14, lines 1.6', **big)),
        ('۳ · Estedad', cfg(c=WARM, tint=True, font='E', note='same sizes as 2', **big)),
        ('۴ · Sahel', cfg(c=WARM, tint=True, font='Sa', note='same sizes as 2', **big)),
        ('۵ · Shabnam', cfg(c=WARM, tint=True, font='Sh', note='same sizes as 2', **big)),
    ])
    # ---- spacing sheet (warm + tints + Vazirmatn big scale)
    write('explore-space.html', [
        ('الف · فاصله‌های الان (۱۰/۱۶)', cfg(c=WARM, tint=True, **dict(big, row_h=76))),
        ('ب · شبکه‌ی ۴ (۱۶/۲۴)، راحت', cfg(c=WARM, tint=True, **dict(big, row_h=88, inset=20, row_inset=16, head_top=60, chips_py=12, map_h=180, map_my=16, gap_bar=12, glyph=56, chip_h=36, chip_px=20, radius=12))),
        ('پ · فشرده (۸/۱۲)', cfg(c=WARM, tint=True, **dict(big, row_h=68, inset=12, row_inset=8, head_top=48, chips_py=8, map_h=140, map_my=8, gap_bar=8, glyph=52, chip_h=30, chip_px=14))),
    ])
    # ---- contrast report for the colours used
    print('warm text on bg', cr(WARM['text'], WARM['bg']), '| sec on bg', cr(WARM['sec'], WARM['bg']), '| sec on bar', cr(WARM['sec'], WARM['bar']), '| accent on bg', cr(WARM['acc'], WARM['bg']), '| accent on bar', cr(WARM['acc'], WARM['bar']))
    for k, (bg, ic) in TINT.items(): print('tint', k, 'icon on tint', cr(ic, bg))
