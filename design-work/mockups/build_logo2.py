# Logo round 2 (logo-options-2.html): drawn monoline lettering of «باهم بریم» (direction 2) and standalone marks (direction 3).
# Units: baseline y=0, stroke 16, RTL from x=600 leftwards.
S = 16
DOT = S * 0.62

def dot(x, y, c): return f'<circle cx="{x}" cy="{y}" r="{DOT}" fill="{c}" stroke="none"/>'

def lettering(ink, acc, join='none', h=60):
    """join: none (two words) · line (straight joining stroke) · dip (stroke dips like a road) · stop (line with a dot on it)."""
    J = 0 if join == 'none' else 110  # extra length of the joining stroke
    p = ['<path d="M600 -32 V-10 Q600 0 590 0 H550 Q540 0 540 -10 V-96"/>', dot(590, 30, ink),
         '<path d="M490 0 C522 0 522 -60 490 -60 C458 -60 458 0 490 0 V-36 M490 0 H470"/>']  # two-eyed initial ه, taller than م
    if join == 'none':
        p.append('<path d="M470 0 C452 0 444 -30 432 -30 C420 -30 418 0 432 2 Q420 8 420 60"/>')
        p.append('<path d="M330 -32 V-10 Q330 0 320 0 H300"/>')
    else:
        p.append('<path d="M470 0 C452 0 444 -30 432 -30 C420 -30 418 0 438 0"/>')
        a, b = 432, 330 - J
        if join == 'dip':
            mid = (a + b) / 2
            p.append(f'<path stroke="{acc}" d="M{a} 0 C{mid + 30} 0 {mid + 25} 22 {mid} 22 C{mid - 25} 22 {mid - 30} 0 {b} 0"/>')
        else:
            p.append(f'<path stroke="{acc}" d="M{a} 0 H{b}"/>')
            if join == 'stop': p.append(f'<circle cx="{(a + b) / 2}" cy="-30" r="{DOT * 1.3}" fill="{acc}" stroke="none"/>')
        p.append(f'<path d="M{b} 0 H{300 - J} M{b} 0 V-32"/>')
    p.append(f'<g transform="translate({-J} 0)">{dot(330, 30, ink)}<path d="M300 0 Q290 0 286 14 Q280 40 258 50"/>'
             '<path d="M232 -32 V-10 Q232 0 222 0 H206 C188 0 180 -30 168 -30 C156 -30 154 0 168 2 Q156 8 156 60"/>'
             f'{dot(240, 30, ink)}{dot(220, 30, ink)}</g>')
    x0 = 140 - J
    return (f'<svg viewBox="{x0} -114 {612 - x0} 186" height="{h}" fill="none" stroke="{ink}" stroke-width="{S}" '
            f'stroke-linecap="round" stroke-linejoin="round">{"".join(p)}</svg>')

# Marks, drawn in a 0..200 box; stroke 22 because they stand alone.
M = 22
def mark(kind, ink, acc):
    d = lambda x, y, c: f'<circle cx="{x}" cy="{y}" r="{M * .62}" fill="{c}" stroke="none"/>'
    if kind == 'bench':   # ب…ب joined: two teeth on one stroke, two dots: two seats on one bench
        return f'<path d="M160 70 V112 Q160 125 147 125 H53 Q40 125 40 112 V70"/>{d(150, 162, acc)}{d(50, 162, ink)}'
    if kind == 'ba':      # «با», the word "with": ب joined to ا
        return f'<path d="M150 80 V112 Q150 125 137 125 H72 Q58 125 58 111 V25"/>{d(128, 162, acc)}'
    if kind == 'bowl':    # ب as a bowl or cup holding two dots
        return f'<path d="M30 70 Q30 140 100 140 Q170 140 170 60"/>{d(82, 96, acc)}{d(120, 96, ink)}'
    # two facing ب bowls that overlap
    return (f'<path d="M20 70 Q20 140 75 140 Q125 140 125 85"/><path stroke="{acc}" d="M180 70 Q180 140 125 140 Q75 140 75 85"/>'
            f'{d(62, 172, ink)}{d(138, 172, acc)}')

def tile(kind, px, bg='#e54d2e', ink='#ffffff', acc='#ffffff', r=.225):
    return (f'<svg viewBox="-28 -28 256 256" width="{px}" height="{px}"><rect x="-28" y="-28" width="256" height="256" rx="{256 * r}" fill="{bg}"/>'
            f'<g fill="none" stroke="{ink}" stroke-width="{M}" stroke-linecap="round" stroke-linejoin="round">{mark(kind, ink, acc)}</g></svg>')

def bare(kind, px, ink, acc):
    return (f'<svg viewBox="0 0 200 200" width="{px}" height="{px}"><g fill="none" stroke="{ink}" stroke-width="{M}" '
            f'stroke-linecap="round" stroke-linejoin="round">{mark(kind, ink, acc)}</g></svg>')

L = dict(bg='#fdfcfd', ink='#211f26', acc='#e54d2e', sec='#65636d', fill='#f2eff3', btn='#d13415')
D = dict(bg='#121113', ink='#eeeef0', acc='#ec6142', sec='#b5b2bc', fill='#232225', btn='#ff977d')

def signin(logo, c):
    return (f'<div class="ph" style="background:{c["bg"]};color:{c["ink"]}"><div class="top">{logo}</div><h1>ورود یا ثبت‌نام</h1>'
            f'<label style="color:{c["sec"]}">ایمیل</label><div class="in" style="background:{c["fill"]}">ali@example.com</div>'
            f'<div class="btn" style="border-color:{c["btn"]};color:{c["btn"]}">ارسال کد تأیید</div></div>')

CSS = '''@font-face{font-family:V;src:url(fonts/Vazirmatn-Variable.woff2);font-weight:100 900}
*{box-sizing:border-box;margin:0;padding:0}body{background:#d9d9dc;font-family:V;padding:26px;color:#222}
h3{font:700 17px V;margin:6px 0 14px}.row{display:flex;gap:18px;align-items:flex-start;margin-bottom:26px}.row>h2{width:150px;font:600 15px/1.5 V;flex:none}
.row>h2 small{display:block;font-weight:400;font-size:12px;color:#555;margin-top:6px;direction:ltr;text-align:right}
.big{width:300px;height:180px;display:grid;place-items:center;border-radius:6px}
.ph{width:260px;height:300px;padding:34px 16px 16px;display:flex;flex-direction:column;border-radius:6px;line-height:1.5}
.top{height:24px;margin-bottom:18px;display:flex}h1{font-size:22px;font-weight:700;margin-bottom:12px}label{font-size:12px;margin-bottom:5px}
.in{height:40px;border-radius:10px;padding:0 12px;display:flex;align-items:center;font-size:14px;direction:ltr;justify-content:flex-end}
.btn{height:42px;border:1.5px solid;border-radius:10px;display:grid;place-items:center;font-weight:600;margin-top:12px;font-size:14px}
.cap{font-size:12px;color:#555;margin-top:6px;text-align:center}.cell{display:flex;flex-direction:column;align-items:center}
.home{width:300px;height:180px;background:linear-gradient(160deg,#5d7a8c,#a88c74);border-radius:6px;display:flex;gap:18px;justify-content:center;align-items:center}
.home div{display:flex;flex-direction:column;align-items:center;gap:4px;color:#fff;font-size:10px}.home span{width:60px;height:60px;border-radius:14px;display:block}
.white{background:#fff;border-radius:6px;padding:16px;display:flex;gap:10px;justify-content:center;align-items:center;height:180px;width:180px}'''

LET = [('none', 'ل۰ · فقط حروف', 'The drawn letters with no idea added; baseline for the others.'),
       ('line', 'ل۱ · دو کلمه، یک خط', 'The stroke that ends «باهم» runs on and starts «بریم»; the join is tomato.'),
       ('dip', 'ل۲ · خط راه', 'Same join, dipping like a road between two places.'),
       ('stop', 'ل۳ · خط با یک جا', 'Straight join with one tomato dot above it: the place on the way.')]
MARKS = [('bench', 'ن۱ · نیمکت', 'ب…ب joined: one stroke, two teeth, two dots. Two seats on one bench, or a table for two.'),
         ('ba', 'ن۲ · «با»', '«با» means "with": ب joined to ا, one dot.'),
         ('pair', 'ن۳ · دو «ب»', 'Two ب bowls facing and overlapping.')]

if __name__ == '__main__':
    out = '<h3>جهت ۲ · حروف کشیده‌شده (با دست ساخته شده، فونت نیست)</h3>'
    for j, t, n in LET:
        out += (f'<div class="row"><h2>{t}<small>{n}</small></h2>'
                f'<div class="cell"><div class="big" style="background:{L["bg"]}">{lettering(L["ink"], L["acc"], j, 72)}</div><p class="cap">large · light</p></div>'
                f'<div class="cell"><div class="big" style="background:{D["bg"]}">{lettering(D["ink"], D["acc"], j, 72)}</div><p class="cap">large · dark</p></div>'
                f'<div class="cell">{signin(lettering(L["ink"], L["acc"], j, 24), L)}<p class="cap">sign in · 24 px</p></div>'
                f'<div class="cell">{signin(lettering(D["ink"], D["acc"], j, 24), D)}<p class="cap">sign in · dark</p></div></div>')
    out += '<h3>جهت ۳ · نشانه (جای استکان‌ها روی آیکن رو هم می‌گیره)</h3>'
    for k, t, n in MARKS:
        out += (f'<div class="row"><h2>{t}<small>{n}</small></h2>'
                f'<div class="cell"><div class="white">{tile(k, 150)}</div><p class="cap">app icon</p></div>'
                f'<div class="cell"><div class="home"><div><span>{tile(k, 60)}</span>باهم بریم</div><div><span style="background:#2aabee"></span>Telegram</div>'
                f'<div><span style="background:#3e8e5c"></span>Neshan</div></div><p class="cap">home screen · 60 px</p></div>'
                f'<div class="cell"><div class="white">{tile(k, 29)}{tile(k, 29, "#000", "#fff", "#fff")}{tile(k, 29, "#fff", "#211f26", "#211f26")}</div><p class="cap">29 px · tinted · mono</p></div>'
                f'<div class="cell"><div class="big" style="background:{L["bg"]};width:330px"><span style="display:flex;align-items:center;gap:14px">'
                f'{bare(k, 64, L["ink"], L["acc"])}{lettering(L["ink"], L["acc"], "none", 40)}</span></div><p class="cap">mark + name</p></div></div>')
    open('logo-options-2.html', 'w', encoding='utf8').write(f'<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><style>{CSS}</style><body>{out}</body></html>')
    print('ok')
