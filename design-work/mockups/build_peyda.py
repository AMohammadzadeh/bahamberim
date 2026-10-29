# Peyda vs Vazirmatn: criteria test (fonts-test-peyda.html) and the list screen in each (peyda-compare.html).
import copy
from build_explore import BASE, css, sheet_css, phone
from build_explore2 import WHITE_WARM_TEXT

PFACE = "@font-face{font-family:P;src:url(fonts/peyda/PeydaWebVF.woff2) format('woff2-variations');font-weight:100 950}"
FAMS = [('V', 'Vazirmatn', '111 KB, one variable file'), ('P', 'Peyda (Pro)', '94 KB, one variable file')]
tests = [
    ('۱ · ستون فاصله‌ها', '۲٫۱ کیلومتر<br>۳٫۴ کیلومتر<br>۴۰ کیلومتر<br>۶۰ کیلومتر<br>۱۲۳٫۵ کیلومتر'),
    ('۲ · ارقام شبیه هم', '۰ ۱ ۲ ۳ ۴ ۵ ۶ ۷ ۸ ۹<br>۴۵۶۰ · ۶۴۰۵ · ۰۵۴۶'),
    ('۳ · نیم‌فاصله و نام‌ها', 'فست‌فود · می‌خوایم · چیز فکتوری<br>کافه رستوران · طهران باربیکیو'),
    ('۴ · لاتین توی متن فارسی', 'ali@example.com<br>baham-berim.ir/i/x7Kp2q'),
    ('۵ · لحن محاوره‌ای', 'یکی برامون انتخاب کن<br>بریم! · هنوز نرفتیم · «دوباره هم بریم؟»'),
]
cols = ''
for fam, name, size in FAMS:
    sec = ''
    for label, text in tests:
        sec += f'<div class="tt">{label} — ۱۸ / ۱۶</div><div class="s18" style="font-family:{fam}">{text}</div><div class="s16" style="font-family:{fam}">{text.replace("<br>", " · ")}</div>'
    sec += f'<div class="tt">۶ · متن ریز — ۱۴ و ۱۳</div><div style="font-family:{fam};font-size:14px;color:#74625A;line-height:1.6">۱۲ جای نرفته · ۱۴ جای رفته · کافه رستوران · تهران</div><div style="font-family:{fam};font-size:13px;color:#C8402A;font-weight:600;line-height:1.6">اولویت بالا · ۳ اولویت بالا</div>'
    sec += f'<div class="tt">۷ · دو وزن (۴۰۰ و ۶۰۰)</div><div class="s18" style="font-family:{fam};font-weight:400">چیز فکتوری · ۲٫۱ کیلومتر</div><div class="s18" style="font-family:{fam};font-weight:600">چیز فکتوری · ۲٫۱ کیلومتر</div>'
    sec += f'<div class="tt">۸ · تیتر ۳۲</div><div style="font-family:{fam};font-size:32px;font-weight:600;line-height:1.35">با سارا · لیست‌های من</div>'
    cols += f'<section><h3>{name}<small>{size}</small></h3>{sec}</section>'
open('fonts-test-peyda.html', 'w', encoding='utf8').write(f'''<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><style>{css(BASE)}{PFACE}
body{{background:#fff;padding:24px;gap:32px;align-items:flex-start}}section{{width:520px;padding:0 8px;border-inline-start:1px solid #ECE4DA;color:#2B1B14}}
h3{{font:600 20px V;margin-bottom:6px}}h3 small{{display:block;font:400 12px V;color:#74625A}}
.tt{{font:400 12px V;color:#74625A;margin:16px 0 4px}}.s18{{font-size:18px;line-height:1.7}}.s16{{font-size:16px;line-height:1.7;color:#74625A;margin-top:2px}}
</style><body>{cols}</body></html>''')

big = dict(t_title=32, t_row=18, t_row2=16, t_meta=15, t_cap=14, t_chip=15, t_btn=18, t_tab=12, lh=1.6, row_h=76)
def cfg(**kw):
    d = copy.deepcopy(BASE); d.update(big); d.update(kw); return d
items = [('۱ · همه Vazirmatn', cfg(c=WHITE_WARM_TEXT, tint=True, font='V')),
         ('۲ · همه Peyda', cfg(c=WHITE_WARM_TEXT, tint=True, font='P')),
         ('۳ · Peyda برای تیترها، Vazirmatn برای بقیه', cfg(c=WHITE_WARM_TEXT, tint=True, font='V'))]
body = ''
for i, (t, c) in enumerate(items):
    sc = ''.join(f'.p{i} {r}}}' if r.strip() else '' for r in sheet_css(c).replace('\n', ' ').split('}'))
    if i == 2: sc += '.p2 .t,.p2 b{font-family:P}'
    body += f'<style>{sc}</style>' + phone(t, c).replace('class="ph"', f'class="ph p{i}"').replace('<section>', f'<section class="p{i}">', 1)
open('peyda-compare.html', 'w', encoding='utf8').write(f'<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><style>{css(BASE)}{PFACE}</style><body>{body}</body></html>')
print('ok')
