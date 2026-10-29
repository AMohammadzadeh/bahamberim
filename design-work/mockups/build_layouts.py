# Builds list-layouts.html: three structures for the list screen, same tokens (DESIGN.md).
cup='<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 9h11v4.5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5V9z"/><path d="M15.5 10h1.8a2.2 2.2 0 0 1 0 4.4h-1.8"/><path d="M8 3.5v2M11 3.5v2"/></svg>'
fork='<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3v6a2.5 2.5 0 0 0 5 0V3M9.5 3v18"/><path d="M17 21V3c-2.2 1-3.5 3.6-3.5 7 0 2.2 1.3 3.5 3.5 3.5"/></svg>'
tree='<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l5 7h-3l4 6H6l4-6H7z"/><path d="M12 16v5"/></svg>'
P=[("چیز فکتوری","کافه رستوران","تهران","۲٫۱ کیلومتر","high",cup),
   ("کافه لمیز","کافه","تهران","۳٫۴ کیلومتر","high",cup),
   ("باغ کتاب","دیدنی","تهران","۸ کیلومتر","low",tree),
   ("طهران باربیکیو","فست‌فود","کرج","۴۰ کیلومتر","normal",fork),
   ("فودینو","رستوران","کرج","۶۰ کیلومتر","normal",fork)]
def row(p,marker=True):
    n,t,c,d,pr,ic=p
    mk='<span class="mk"><i></i>اولویت بالا</span>' if pr=="high" and marker else ''
    return f'<li><div class="r"><span class="av">{ic}</span><div class="tx"><div class="l1"><b>{n}</b><span class="d">{d}</span></div><div class="l2">{t} · {c}</div><div class="l3">{mk}</div></div></div></li>'
chips='<div class="chips"><span class="c on">همه</span><span class="c">رستوران</span><span class="c">کافه</span><span class="c">دیدنی</span></div>'
pick='<div class="pick"><button>یکی برامون انتخاب کن</button></div>'
ico_list='<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/></svg>'
ico_map='<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>'
ico_add='<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>'
def nav(map_tab=True):
    m=f'<span class="tab">{ico_map}نقشه</span>' if map_tab else ''
    return f'<nav><span class="tab on">{ico_list}لیست</span>{m}<span class="tab">{ico_add}افزودن</span></nav>'
head='<header><div class="t">با سارا</div><div class="s">۱۲ جای نرفته · ۱۴ جای رفته</div></header>'
def phone(title,body): return f'<section><h2>{title}</h2><div class="ph">{body}</div></section>'
# 1: list + map tab
p1=phone("۱ · لیست، با تب نقشه",head+chips+"<ul>"+"".join(row(p) for p in P)+"</ul>"+pick+nav(True))
# 2: map strip on top
mapsvg='''<div class="map"><svg viewBox="0 0 343 170" width="100%" height="170" preserveAspectRatio="xMidYMid slice"><rect width="343" height="170" fill="#EEF1EC"/><path d="M0 120 C60 100 90 140 150 120 S260 80 343 100 V170 H0Z" fill="#DDE7EE"/><path d="M-10 60 L120 40 L240 70 L360 30" stroke="#fff" stroke-width="9" fill="none"/><path d="M80 -10 L110 100 L90 180" stroke="#fff" stroke-width="7" fill="none"/><path d="M200 -10 L215 90 L260 180" stroke="#fff" stroke-width="6" fill="none"/>
<g fill="#C8402A" stroke="#fff" stroke-width="2"><circle cx="100" cy="62" r="9"/><circle cx="214" cy="84" r="9"/></g><g fill="#6C6C70" stroke="#fff" stroke-width="2"><circle cx="150" cy="118" r="7"/><circle cx="270" cy="52" r="7"/><circle cx="55" cy="108" r="7"/></g></svg></div>'''
p2=phone("۲ · نقشه‌ی کوتاه بالای لیست",'<header class="tight"><div class="t">با سارا</div><div class="s">۱۲ جای نرفته · ۱۴ جای رفته</div></header>'+chips+mapsvg+"<ul>"+"".join(row(p) for p in P[:4])+"</ul>"+pick+nav(False))
# 3: sections
def sec(t,n): return f'<li class="sec">{t} · {n}</li>'
p3=phone("۳ · دو بخش: اولویت بالا و بقیه",head+chips+"<ul>"+sec("اولویت بالا","۲")+row(P[0],False)+row(P[1],False)+sec("بقیه","۳")+row(P[2],False)+row(P[3],False)+row(P[4],False)+"</ul>"+pick+nav(True))
css='''@font-face{font-family:V;src:url(Vazirmatn-Variable.woff2);font-weight:100 900}
:root{--acc:#C8402A;--grey:#6C6C70;--line:#E4E4E6;--bar:#FBFBFC;--chip:#EAEAEC}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:V;background:#d9d9dc;display:flex;gap:28px;padding:28px;justify-content:center;font-variant-numeric:tabular-nums}
h2{font-size:15px;margin-bottom:10px;text-align:center;color:#333}
.ph{width:375px;height:812px;background:#fff;position:relative;overflow:hidden;box-shadow:0 2px 12px #0003;display:flex;flex-direction:column}
header{padding:54px 16px 6px;background:var(--bar)}header.tight{padding-top:40px}
.t{font-size:28px;font-weight:700;line-height:1.3}.s{font-size:13px;color:var(--grey)}
.chips{display:flex;gap:8px;padding:10px 16px;background:var(--bar);border-bottom:.67px solid var(--line)}
.c{font-size:14px;padding:6px 14px;border-radius:999px;background:var(--chip);color:#000}.c.on{background:var(--acc);color:#fff}
.map{margin:10px 16px;border-radius:10px;overflow:hidden;border:.67px solid var(--line);flex:none}
ul{list-style:none;flex:1;overflow:hidden}
li{padding-inline-start:10px}li.sec{padding:10px 16px 6px 0;padding-inline-start:16px;font-size:13px;font-weight:600;color:var(--grey);background:var(--bar);border-bottom:.67px solid var(--line)}
.r{height:76px;display:flex;align-items:center;gap:10px;padding:8px 0}
.av{width:60px;height:60px;border-radius:50%;background:#F0F0F2;color:#6C6C70;display:grid;place-items:center;flex:none}
.tx{flex:1;height:76px;border-bottom:.67px solid var(--line);padding:8px 10px 8px 10px;padding-inline-start:0;display:flex;flex-direction:column;justify-content:center;min-width:0;margin-block:-8px}
.l1{display:flex;justify-content:space-between;align-items:baseline}
b{font-size:17px;font-weight:600;color:#000}.d{font-size:14px;color:var(--grey)}
.l2{font-size:15px;color:var(--grey);margin-top:1px}
.l3{height:20px;display:flex;justify-content:flex-end;align-items:center;margin-top:2px}
.mk{font-size:13px;color:var(--acc);font-weight:600;display:inline-flex;gap:5px;align-items:center}.mk i{width:8px;height:8px;border-radius:50%;background:var(--acc)}
.pick{padding:10px 16px 8px;background:#fff;border-top:.67px solid var(--line)}
.pick button{width:100%;height:48px;border:0;border-radius:10px;background:var(--acc);color:#fff;font:600 16px V}
nav{height:83px;background:var(--bar);border-top:.67px solid var(--line);display:flex;justify-content:space-around;padding-top:8px;font-size:11px;color:var(--grey)}
.tab{display:flex;flex-direction:column;align-items:center;gap:2px;width:90px}.tab.on{color:var(--acc)}'''
open('list-layouts.html','w',encoding='utf8').write(f'<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><style>{css}</style><body>{p1}{p2}{p3}</body></html>')
