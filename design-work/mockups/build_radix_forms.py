# Sign in with password + Create list, with Radix Colors (radix-forms.html), light and dark. Same step rules as build_radix.py.
from build_radix import R
from build_explore import css, BASE

CHEV = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>'
TYPES = [('رستوران', 'orange', True), ('کافه', 'amber', True), ('دیدنی', 'teal', True)]

def vars_(m):
    g, t = R['mauve'][m], R['tomato'][m]
    v = dict(bg=g[1], text=g[12], sec=g[11], div=g[6], fill=g[3], acc=t[11], solid=t[9])
    return ';'.join(f'--{k}:{x}' for k, x in v.items())

def bar(title):
    return f'<div class="bar"><span class="back">{CHEV}</span><span>{title}</span></div>'

def signin(m):
    return f'''{bar('ورود با نام کاربری')}<div class="body"><h1>ورود با رمز عبور</h1>
<label>نام کاربری</label><div class="in">ali</div><label>رمز عبور</label><div class="in">••••••••</div><a class="lk">نمایش رمز</a></div>
<div class="foot"><button>ورود</button><a class="lk">ورود با کد ایمیل</a></div>'''

def create(m):
    who = ''.join(f'<span class="chip{" on" if w == "همراه" else ""}">{w}</span>' for w in ['همراه', 'دوست', 'خانواده', 'تنهایی'])
    types = ''.join(f'<span class="chip" style="background:{R[s][m][3]};color:{R[s][m][11]};box-shadow:inset 0 0 0 1px {R[s][m][7]}">{n}</span>' for n, s, _ in TYPES)
    return f'''{bar('لیست جدید')}<div class="body"><label>اسم لیست</label><div class="in">من و سارا</div>
<label>این لیست برای کیه؟</label><div class="chips">{who}</div>
<label>نوع جاها</label><div class="chips">{types}<span class="chip add">+ نوع جدید</span></div><p class="hint">بعداً هم می‌تونی نوع‌ها رو توی تنظیمات لیست عوض کنی</p></div>
<div class="foot"><p class="hint">بعد از ساخت لیست، می‌تونی همراهت رو با لینک دعوت کنی</p><button>ساخت لیست</button></div>'''

def ph(title, m, inner, note):
    return f'<section><h2>{title}</h2><div class="ph" style="{vars_(m)}">{inner}</div><p class="note">{note}</p></section>'

body = (ph('ورود با رمز · روشن', 'light', signin('light'), 'fields mauve-3, labels mauve-11, links and button tomato-11')
        + ph('لیست جدید · روشن', 'light', create('light'), 'selected "for whom" = tomato-9; selected place types in their own scale (3 / 11, border 7)')
        + ph('ورود با رمز · تیره', 'dark', signin('dark'), 'same rules on the dark scales')
        + ph('لیست جدید · تیره', 'dark', create('dark'), 'same rules on the dark scales'))
X = '''.ph{width:390px;height:844px;background:var(--bg);color:var(--text);display:flex;flex-direction:column;font-family:V;line-height:1.5}
.bar{height:44px;margin-top:47px;display:flex;align-items:center;justify-content:center;position:relative;font-size:17px;font-weight:600;border-bottom:.67px solid var(--div)}
.back{position:absolute;right:12px;display:flex}.body{flex:1;padding:16px}h1{font-size:28px;font-weight:600;line-height:1.35;margin:4px 0 12px}
label{display:block;font-size:13px;color:var(--sec);margin:16px 0 6px}.in{height:48px;border-radius:10px;background:var(--fill);display:flex;align-items:center;padding:0 14px;font-size:17px}
.lk{color:var(--acc);font-size:15px;font-weight:600;display:inline-block;margin-top:12px}
.chips{display:flex;flex-wrap:wrap;gap:8px}.chip{height:34px;display:inline-flex;align-items:center;padding:0 16px;border-radius:999px;background:var(--fill);font-size:15px}
.chip.on{background:var(--solid);color:#fff}.chip.add{color:var(--sec)}.hint{font-size:13px;color:var(--sec);margin-top:8px}
.foot{padding:12px 16px 34px;display:flex;flex-direction:column;align-items:center;gap:12px}.foot .hint{margin:0}
button{width:100%;height:50px;border-radius:10px;border:1.5px solid var(--acc);background:var(--bg);color:var(--acc);font:600 17px V}'''
open('radix-forms.html', 'w', encoding='utf8').write(f'<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><style>{css(BASE)}{X}</style><body>{body}</body></html>')
print('ok')
