S=16
def wm(join=True, acc='#e54d2e', ink='#211f26'):
    # baseline y=0, RTL from x=600 leftwards. Monoline, round caps.
    p=[]
    # باه
    p.append(f'<path d="M600 -32 V-10 Q600 0 590 0 H550 Q540 0 540 -10 V-96" />')
    p.append(f'<circle cx="590" cy="30" r="{S*0.62}" fill="{ink}" stroke="none"/>')
    # ه initial: loop then baseline to م
    p.append('<path d="M500 -2 C470 -2 472 -44 494 -44 C516 -44 516 -2 488 0 H470" />')
    if join:
        # م medial: small loop, then long joining stroke to medial ب
        p.append('<path d="M470 0 C452 0 444 -30 432 -30 C420 -30 418 0 438 0 H452" />')
        p.append(f'<path d="M420 0 H330" stroke="{acc}"/>')
        p.append('<path d="M420 0 H432" />')
        p.append('<path d="M330 0 H300 M330 0 V-32" />')
    else:
        p.append('<path d="M470 0 C452 0 444 -30 432 -30 C420 -30 418 0 432 2 Q420 8 420 60" />')
        p.append('<path d="M330 -32 V-10 Q330 0 320 0 H300" />')
    p.append(f'<circle cx="330" cy="30" r="{S*0.62}" fill="{ink}" stroke="none"/>')
    # ر final
    p.append('<path d="M300 0 Q290 0 286 14 Q280 40 258 50" />')
    # ی initial + م final
    p.append('<path d="M232 -32 V-10 Q232 0 222 0 H206 C188 0 180 -30 168 -30 C156 -30 154 0 168 2 Q156 8 156 60" />')
    p.append(f'<circle cx="240" cy="30" r="{S*0.62}" fill="{ink}" stroke="none"/><circle cx="220" cy="30" r="{S*0.62}" fill="{ink}" stroke="none"/>')
    return f'<svg viewBox="130 -120 490 200" height="{{h}}" fill="none" stroke="{ink}" stroke-width="{S}" stroke-linecap="round" stroke-linejoin="round">{"".join(p)}</svg>'
html=f'<!doctype html><body style="margin:20px;background:#fdfcfd">{wm().replace("{h}","200")}<br>{wm(False).replace("{h}","200")}<br>{wm().replace("{h}","30")}</body>'
open('logo/draw1.html','w',encoding='utf8').write(html)
