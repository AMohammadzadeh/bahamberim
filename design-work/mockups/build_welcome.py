# Welcome screen options (welcome-options.html): A list preview, B map preview, C three short pages. Same tokens as DESIGN.md.
from build_explore import FORK, CUP, TREE

C = dict(text='#2B1B14', sec='#74625A', div='#ECE4DA', fill='#F4EEE6', acc='#C8402A', land='#F3EFE6', water='#DCE6E6')
TINT = {'rest': ('#F8E1D9', '#9A3B26'), 'cafe': ('#F5E4BE', '#7A5410'), 'sight': ('#D8E7EB', '#2B6272')}
ROWS = [('کافه لمیز', 'کافه · تهران', '۳٫۴ کیلومتر', True, 'cafe', CUP), ('باغ کتاب', 'دیدنی · تهران', '۸ کیلومتر', False, 'sight', TREE),
        ('طهران باربیکیو', 'فست‌فود · کرج', '۴۰ کیلومتر', False, 'rest', FORK)]

def svg(p, s=24):
    return f'<svg viewBox="0 0 24 24" width="{s}" height="{s}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">{p}</svg>'

def rows(items):
    out = ''
    for n, t, d, hi, k, ic in items:
        bg, fg = TINT[k]
        mk = '<span class="mk"><i></i>اولویت بالا</span>' if hi else ''
        out += f'<li><span class="av" style="background:{bg};color:{fg}">{svg(ic, 24)}</span><div class="tx"><div class="l1"><b>{n}</b><span class="d">{d}</span></div><div class="l2"><span>{t}</span>{mk}</div></div></li>'
    return f'<ul>{out}</ul>'

PEOPLE = '<div class="ppl"><span class="pa">ع</span><span class="pa">س</span><span class="pt">تو و سارا · ۱۲ جا</span></div>'
HEAD = 'جاهایی که می‌خواید با هم برید'
SUB = 'یه لیست مشترک با دوستت. وقتی نمی‌دونید کجا برید، یکی رو برات انتخاب می‌کنیم.'
FOOT = '<div class="foot"><button>شروع کنیم</button><a>قبلاً ثبت‌نام کردم؟ ورود</a></div>'

CSS = f'''@font-face{{font-family:V;src:url(fonts/Vazirmatn-Variable.woff2);font-weight:100 900}}
*{{box-sizing:border-box;margin:0;padding:0}}body{{background:#d9d9dc;display:flex;gap:26px;padding:26px;justify-content:center;font-family:V;font-variant-numeric:tabular-nums}}
h2{{font:600 15px V;margin-bottom:8px;text-align:center;color:#222}}.note{{font:400 12px V;color:#444;text-align:center;margin-top:8px;max-width:390px}}
.ph{{width:390px;height:844px;background:#fff;color:{C['text']};display:flex;flex-direction:column;line-height:1.5;position:relative;overflow:hidden}}
.brand{{display:flex;align-items:center;gap:8px;padding:58px 16px 0;flex:none;font-weight:600;font-size:17px}}.brand img{{width:32px;height:32px}}
.vis{{flex:1;min-height:0;overflow:hidden;margin-top:24px;-webkit-mask-image:linear-gradient(#000 75%,transparent);mask-image:linear-gradient(#000 75%,transparent)}}
.prev{{width:100%;padding:0 16px}}
.ppl{{display:flex;align-items:center;gap:0;margin-bottom:6px}}.pa{{width:28px;height:28px;border-radius:50%;background:{C['fill']};border:2px solid #fff;display:grid;place-items:center;font-size:13px;font-weight:600;margin-inline-start:-8px}}.pa:first-child{{margin:0}}.pt{{font-size:14px;color:{C['sec']};margin-inline-start:8px}}
ul{{list-style:none}}li{{display:flex;align-items:center;height:76px;gap:10px}}.av{{width:60px;height:60px;border-radius:50%;display:grid;place-items:center;flex:none}}
.tx{{flex:1;height:100%;display:flex;flex-direction:column;justify-content:center;border-bottom:.67px solid {C['div']}}}li:last-child .tx{{border:0}}
.l1,.l2{{display:flex;justify-content:space-between;align-items:baseline}}.l1 b{{font-size:17px;font-weight:600}}.d,.l2{{font-size:14px;color:{C['sec']}}}.l2 span{{font-size:15px}}
.mk{{color:{C['acc']};font-size:13px!important;font-weight:600;display:flex;align-items:center;gap:5px}}.mk i{{width:8px;height:8px;border-radius:50%;background:{C['acc']}}}
.mapv{{position:relative;width:390px;height:100%}}.mapv svg{{height:100%}}.tp{{position:absolute;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;border:2px solid #fff}}
.mppl{{position:absolute;top:16px;right:16px;background:#fff;border-radius:20px;padding:4px 12px 4px 8px}}.mppl .ppl{{margin:0}}
.copy{{padding:8px 16px 8px}}.copy.top{{padding-top:28px}}h1{{font-size:28px;font-weight:600;line-height:1.35}}.copy p{{font-size:15px;color:{C['sec']};margin-top:8px}}
.dots{{display:flex;gap:6px;justify-content:center;margin-top:18px}}.dots i{{width:7px;height:7px;border-radius:4px;background:{C['div']}}}.dots i.on{{width:20px;background:{C['text']}}}
.foot{{padding:16px 16px 34px;display:flex;flex-direction:column;gap:14px;align-items:center}}
button{{width:100%;height:50px;border:1.5px solid {C['acc']};color:{C['acc']};background:#fff;border-radius:10px;font:600 17px V}}a{{color:{C['acc']};font-size:15px}}'''

if __name__ == '__main__':
    MORE = ROWS + [('چیز فکتوری', 'کافه رستوران · تهران', '۲٫۱ کیلومتر', True, 'cafe', CUP), ('فودینو', 'رستوران · کرج', '۶۰ کیلومتر', False, 'rest', FORK),
                   ('موزه‌ی هنرهای معاصر', 'دیدنی · تهران', '۹ کیلومتر', False, 'sight', TREE)]
    BRAND = '<div class="brand"><img src="brand-icon.svg"><span>باهم بریم</span></div>'
    COPY = f'<div class="copy"><h1>{HEAD}</h1><p>{SUB}</p></div>'

    def phone(title, inner, note):
        return f'<section><h2>{title}</h2><div class="ph">{inner}{FOOT}</div><p class="note">{note}</p></section>'

    LIST = f'<div class="vis"><div class="prev">{PEOPLE}{rows(MORE)}</div></div>'
    # A1: picture right under the brand, fills down to the headline
    a1 = phone('الف ۱ · لیست زیر لوگو، متن پایین', BRAND + LIST + COPY,
               'list starts 24 px under the logo and fades out above the headline; no empty band')
    # A2: headline under the brand, list fills the rest
    a2 = phone('الف ۲ · متن زیر لوگو، لیست پایین', BRAND + COPY.replace('class="copy"', 'class="copy top"') + LIST,
               'reads top to bottom: name, what it is, then the list itself fading into the button (Canopi, Viator order)')
    # B: map fills under the brand
    pin = lambda x, y, k, ic: f'<div class="tp" style="left:{x}px;top:{y}px;background:{TINT[k][0]};color:{TINT[k][1]}">{svg(ic, 20)}</div>'
    mapsvg = f'''<svg viewBox="0 0 390 460" width="390" height="460" preserveAspectRatio="xMidYMin slice"><rect width="390" height="460" fill="{C['land']}"/><path d="M0 330 C70 300 110 360 180 335 S300 280 390 305 V460 H0Z" fill="{C['water']}"/>
    <path d="M-10 150 L130 120 L270 165 L400 110" stroke="#fff" stroke-width="12" fill="none"/><path d="M95 -10 L125 260 L100 470" stroke="#fff" stroke-width="9" fill="none"/><path d="M240 -10 L255 230 L300 470" stroke="#fff" stroke-width="8" fill="none"/></svg>'''
    b = phone('ب · نقشه زیر لوگو، متن پایین', BRAND + f'<div class="vis"><div class="mapv">{mapsvg}{pin(70, 82, "cafe", CUP)}{pin(196, 178, "rest", FORK)}{pin(286, 60, "sight", TREE)}{pin(140, 290, "rest", FORK)}{pin(300, 250, "cafe", CUP)}<div class="mppl">{PEOPLE}</div></div></div>' + COPY,
              'map fills from the logo down to the headline')

    open('welcome-options.html', 'w', encoding='utf8').write(f'<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><style>{CSS}</style><body>{a1}{a2}{b}</body></html>')
    print('ok')
