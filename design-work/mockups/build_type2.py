# Type scale with the chosen colours (ب + پ) and kept spacing (row 76): current sizes vs a larger Persian scale.
import copy
from build_explore import BASE, css, sheet_css, phone
from build_explore2 import WHITE_WARM_TEXT

def cfg(**kw):
    d = copy.deepcopy(BASE); d.update(kw); return d
big = dict(t_title=32, t_row=18, t_row2=16, t_meta=15, t_cap=14, t_chip=15, t_btn=18, t_tab=12, lh=1.6)
items = [('الف · اندازه‌های فعلی (۲۸ / ۱۷ / ۱۵ / ۱۴)', cfg(c=WHITE_WARM_TEXT, tint=True, row_h=76, note='current: title 28, name 17, details 15, distance 14, small 13, line height 1.5')),
         ('ب · بزرگ‌تر برای فارسی (۳۲ / ۱۸ / ۱۶ / ۱۵)', cfg(c=WHITE_WARM_TEXT, tint=True, row_h=76, note='larger: title 32, name 18, details 16, distance 15, small 14, line height 1.6; same row height 76', **big))]
body = ''
for i, (t, c) in enumerate(items):
    sc = ''.join(f'.p{i} {r}}}' if r.strip() else '' for r in sheet_css(c).replace('\n', ' ').split('}'))
    body += f'<style>{sc}</style>' + phone(t, c).replace('class="ph"', f'class="ph p{i}"').replace('<section>', f'<section class="p{i}">', 1)
open('type-scale.html', 'w', encoding='utf8').write(f'<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><style>{css(BASE)}</style><body>{body}</body></html>')
print('ok')
