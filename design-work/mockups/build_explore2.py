# White-background colour options (explore-white.html) and the font criteria test (fonts-test.html).
import copy
from build_explore import BASE, COOL, TINT, css, sheet_css, phone, cr

WHITE_COOL = dict(COOL, bar='#FFFFFF', land='#F1F2EF', water='#DDE7EE')
WHITE_WARM_TEXT = dict(COOL, bar='#FFFFFF', text='#2B1B14', sec='#74625A', div='#ECE4DA', chip='#F4EEE6', glyph='#F4EEE6', gicon='#74625A', land='#F3EFE6', water='#DCE6E6')
LIST_TINT = {'س': ('#F8E1D9', '#9A3B26'), 'ع': ('#D8E7EB', '#2B6272'), 'خ': ('#F5E4BE', '#7A5410')}

def cfg(**kw):
    d = copy.deepcopy(BASE); d.update(kw); return d

def lists_phone(title, c, note):
    s = cfg(c=c)
    rows = ''
    for letter, name, sub, mk in [('س', 'سارا', '۱۲ جای نرفته · ۴ جای رفته', True), ('ع', 'علی', '۷ جای نرفته · ۲ جای رفته', False), ('خ', 'خانواده', '۴ جای نرفته · ۱ جای رفته', False)]:
        bg, ic = LIST_TINT[letter]
        m = '<span class="mk"><i></i>۳ اولویت بالا</span>' if mk else ''
        rows += f'<li><div class="r"><span class="av" style="background:{bg};color:{ic};font-size:24px;font-weight:600">{letter}</span><div class="tx"><div class="l1"><b>{name}</b></div><div class="l2"><span>{sub}</span>{m}</div></div></div></li>'
    icn = lambda p: f'<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">{p}</svg>'
    css_ = f"--bg:{c['bg']};--bar:{c['bar']};--text:{c['text']};--sec:{c['sec']};--div:{c['div']};--chip:{c['chip']};--acc:{c['acc']};font-family:V;line-height:1.5;"
    return f'''<section class="pL"><h2>{title}</h2><div class="ph pL" style="{css_}"><header><div class="t">لیست‌های من</div><div class="s">با کی می‌خوای بری بیرون؟</div></header><ul style="padding-top:8px">{rows}</ul>
<nav><span class="tab on">{icn('<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>')}لیست‌ها</span><span class="tab">{icn('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>')}حساب</span></nav></div><p class="note">{note}</p></section>'''

def scoped(i, s):
    return ''.join(f'.p{i} {r}}}' if r.strip() else '' for r in sheet_css(s).replace('\n', ' ').split('}'))


if __name__ == '__main__':
    items = [
        ('الف · سفید + رنگ نوع جا (خاکستری سرد)', cfg(c=WHITE_COOL, tint=True, note='white page and bars; neutral greys; soft colour per place type')),
        ('ب · سفید + متن قهوه‌ای گرم + رنگ نوع جا', cfg(c=WHITE_WARM_TEXT, tint=True, note='white page; text and greys tinted brown like the icon; soft colour per type')),
    ]
    body = ''
    for i, (t, c) in enumerate(items):
        body += f'<style>{scoped(i, c)}</style>' + phone(t, c).replace('class="ph"', f'class="ph p{i}"').replace('<section>', f'<section class="p{i}">', 1)
    body += f'<style>{scoped(9, cfg(c=WHITE_WARM_TEXT))}</style>' + lists_phone('پ · همین سفید گرم، صفحه‌ی لیست‌ها: رنگ هر لیست', WHITE_WARM_TEXT, 'each list gets its own soft colour (chosen when the list is made) so lists are told apart at a glance').replace('class="ph pL"', 'class="ph p9"').replace('<section class="pL">', '<section class="p9">')
    open('explore-white.html', 'w', encoding='utf8').write(f'<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><style>{css(BASE)}</style><body>{body}</body></html>')
    print('contrast warm text on white', cr('#2B1B14', '#FFFFFF'), 'sec', cr('#74625A', '#FFFFFF'))
    for k, (bg, ic) in LIST_TINT.items(): print('list tint', k, cr(ic, bg))

    # ---------------- font criteria test ----------------
    FONTS = [('V', 'Vazirmatn', '111 KB (variable, all weights)'), ('E', 'Estedad', '128 KB (variable, all weights)'), ('Sa', 'Sahel', '71 KB (2 weights)'), ('Sh', 'Shabnam', '74 KB (2 weights)')]
    tests = [
        ('۱ · ستون فاصله‌ها (اعداد کنار هم)', '۲٫۱ کیلومتر<br>۳٫۴ کیلومتر<br>۴۰ کیلومتر<br>۶۰ کیلومتر<br>۱۲۳٫۵ کیلومتر'),
        ('۲ · ارقام شبیه هم', '۰ ۱ ۲ ۳ ۴ ۵ ۶ ۷ ۸ ۹<br>۴۵۶۰ · ۶۴۰۵ · ۰۵۴۶'),
        ('۳ · نیم‌فاصله و نام‌ها', 'فست‌فود · می‌خوایم · چیز فکتوری<br>کافه رستوران · طهران باربیکیو'),
        ('۴ · لاتین توی متن فارسی', 'ali@example.com<br>baham-berim.ir/i/x7Kp2q'),
        ('۵ · لحن محاوره‌ای', 'یکی برامون انتخاب کن<br>بریم! · هنوز نرفتیم · «دوباره هم بریم؟»'),
    ]
    cols = ''
    for fam, name, size in FONTS:
        sec = ''
        for label, text in tests:
            sec += f'<div class="tt">{label}</div><div class="s17" style="font-family:{fam}">{text}</div><div class="s15" style="font-family:{fam}">{text.replace("<br>", " · ")}</div>'
        cols += f'<section style="font-family:{fam}"><h3 style="font-family:V">{name}<small>{size}</small></h3>{sec}<div class="tt">۶ · دو وزن</div><div class="s17" style="font-family:{fam};font-weight:400">چیز فکتوری · ۲٫۱ کیلومتر</div><div class="s17" style="font-family:{fam};font-weight:600">چیز فکتوری · ۲٫۱ کیلومتر</div></section>'
    ft = f'''<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><style>{css(BASE)}
    body{{background:#fff;padding:24px;gap:24px;align-items:flex-start}}section{{width:470px;padding:0 4px;border-inline-start:1px solid #E4E4E6}}
    h3{{font:600 20px V;margin-bottom:6px}}h3 small{{display:block;font:400 12px V;color:#6C6C70}}
    .tt{{font:400 12px V;color:#6C6C70;margin:14px 0 4px}}.s17{{font-size:17px;line-height:1.7;color:#222}}.s15{{font-size:15px;line-height:1.7;color:#555;margin-top:2px}}
    </style><body>{cols}</body></html>'''
    open('fonts-test.html', 'w', encoding='utf8').write(ft)
    print('done')
