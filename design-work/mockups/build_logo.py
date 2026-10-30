# Logo options (logo-options.html): plain wordmark, wordmark with the two ب dots in tomato, tea-glass symbol + wordmark.
# The wordmark is Vazirmatn 800 rendered by Chrome (logo/wm-raw.png); dots are found as separate glyph pieces and recoloured.
import base64, io
import numpy as np
from PIL import Image
from scipy import ndimage
from build_radix import R

BE_DOTS = (5, 6)  # component labels of the dot under ب in بریم and in باهم (see logo/wm-raw.png)

def hexrgb(h):
    h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))

def wordmark(text, dots=None):
    g = np.array(Image.open('logo/wm-raw.png').convert('L')).astype(float)
    alpha = 1 - g / 255
    lab, _ = ndimage.label(g < 128)
    dotmask = ndimage.binary_dilation(np.isin(lab, BE_DOTS), iterations=3)
    rgb = np.zeros(g.shape + (3,)); rgb[:] = hexrgb(text)
    if dots: rgb[dotmask] = hexrgb(dots)
    ys, xs = np.where(alpha > 0.02); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    img = np.dstack([rgb, alpha * 255])[y0:y1, x0:x1].astype('uint8')
    buf = io.BytesIO(); Image.fromarray(img, 'RGBA').save(buf, 'PNG')
    return 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode()

GLASS = 'M-50 0 H50 C50 40 27 68 27 106 C27 136 40 152 40 196 H-40 C-40 152 -27 136 -27 106 C-27 68 -50 40 -50 0 Z'
def glasses(c, h):
    return (f'<svg viewBox="-60 -10 250 230" height="{h}" fill="{c}"><path d="{GLASS}"/><path transform="translate(130 0)" d="{GLASS}"/>'
            f'<rect x="-60" y="208" width="250" height="16" rx="8"/></svg>')

def colours(m):
    g, t = R['mauve'][m], R['tomato'][m]
    return dict(bg=g[1], text=g[12], sec=g[11], fill=g[3], div=g[6], acc=t[11], solid=t[9])

def logo(opt, m, h):
    c = colours(m)
    if opt == 1: return f'<img src="{wordmark(c["text"])}" style="height:{h}px">'
    if opt == 2: return f'<img src="{wordmark(c["text"], c["solid"])}" style="height:{h}px">'
    return f'<span class="lock" style="gap:{h * .3}px">{glasses(c["acc"], h * .9)}<img src="{wordmark(c["text"])}" style="height:{h}px"></span>'

def signin(opt, m):
    c = colours(m)
    v = ';'.join(f'--{k}:{x}' for k, x in c.items())
    return f'''<div class="ph" style="{v}"><div class="top">{logo(opt, m, 30)}</div><h1>ورود یا ثبت‌نام</h1><label>ایمیل</label>
<div class="in">ali@example.com</div><div class="btn">ارسال کد تأیید</div><p class="terms">با ادامه دادن، قوانین و حریم خصوصی رو می‌پذیری.</p></div>'''

def email(opt):
    c = colours('light')
    return f'<div class="mail"><div class="mh">{logo(opt, "light", 18)}</div><p>کد ورود تو: <b>۴۸۲۱۷</b></p></div>'

CSS = '''@font-face{font-family:V;src:url(fonts/Vazirmatn-Variable.woff2);font-weight:100 900}
*{box-sizing:border-box;margin:0;padding:0}body{background:#d9d9dc;font-family:V;padding:26px;color:#222}
.row{display:flex;gap:22px;align-items:flex-start;margin-bottom:34px}.row>h2{width:150px;font:600 15px/1.5 V;flex:none}.row>h2 small{display:block;font-weight:400;font-size:12px;color:#555;margin-top:6px}
.big{width:330px;height:230px;background:#fdfcfd;display:grid;place-items:center;border-radius:6px}.big.d{background:#18171a}
.lock{display:inline-flex;align-items:center}
.ph{width:300px;height:440px;background:var(--bg);color:var(--text);padding:40px 16px 16px;display:flex;flex-direction:column;position:relative;border-radius:6px;line-height:1.5}
.top{height:30px;margin-bottom:22px;display:flex}h1{font-size:24px;font-weight:700;margin-bottom:16px}label{font-size:13px;color:var(--sec);margin-bottom:6px}
.in{height:44px;background:var(--fill);border-radius:10px;padding:0 12px;display:flex;align-items:center;font-size:15px;direction:ltr;justify-content:flex-end}
.btn{height:46px;border:1.5px solid var(--acc);color:var(--acc);border-radius:10px;display:grid;place-items:center;font-weight:600;margin-top:14px}
.terms{position:absolute;bottom:16px;inset-inline:16px;font-size:11px;color:var(--sec);text-align:center}
.mail{width:240px;background:#fff;border-radius:6px;padding:14px;font-size:13px}.mh{padding-bottom:10px;border-bottom:1px solid #eee;margin-bottom:10px;display:flex}
.cap{font-size:12px;color:#555;margin-top:6px;text-align:center}'''

OPTS = [(1, 'الف · فقط نام', 'Vazirmatn 800, mauve-12. Nothing to learn; same letters as the app.'),
        (2, 'ب · نام، نقطه‌های «ب» رنگی', 'Both words start with ب: two tomato-9 dots, two of us. One detail, no new shape.'),
        (3, 'ج · استکان‌ها + نام', 'The current icon\'s two tea glasses, flat tomato-11, beside the name. Ties logo to icon.')]

if __name__ == '__main__':
    rows = ''
    for opt, title, note in OPTS:
        rows += (f'<div class="row"><h2>{title}<small>{note}</small></h2>'
                 f'<div><div class="big">{logo(opt, "light", 64)}</div><p class="cap">large · light</p></div>'
                 f'<div><div class="big d">{logo(opt, "dark", 64)}</div><p class="cap">large · dark</p></div>'
                 f'<div>{signin(opt, "light")}<p class="cap">sign in · 30 px</p></div>'
                 f'<div>{signin(opt, "dark")}<p class="cap">sign in · dark</p></div>'
                 f'<div>{email(opt)}<p class="cap">email header · 18 px</p></div></div>')
    open('logo-options.html', 'w', encoding='utf8').write(f'<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><style>{CSS}</style><body>{rows}</body></html>')
    print('ok')
