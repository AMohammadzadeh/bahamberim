# Welcome: text placed on the picture instead of under it (welcome-on-picture.html). No logo. Picture = edited J (neighbourhood v3).
from build_welcome import CSS

SKY = '#F5ECE1'
IMG = 'art/weave/neighbourhood-v3-1080.webp'
HEAD = 'جاهایی که می‌خواید با هم برید'
SUB = 'یه لیست مشترک با دوستات، از کافه و رستوران تا جاهای دیدنی.'
BTN = '<button>شروع کنیم</button><a>قبلاً ثبت‌نام کردم؟ ورود</a>'

def ph(title, cls, inner, note):
    return f'<section><h2>{title}</h2><div class="ph {cls}">{inner}</div><p class="note">{note}</p></section>'

a = ph('ل · متن در آسمانِ تصویر', 'wa', f'<img class="pic" src="{IMG}"><div class="txt"><h1>{HEAD}</h1><p>{SUB}</p></div><div class="ft">{BTN}</div>',
       'page takes the sky colour; headline sits in the picture sky at the top; button on a soft fade at the bottom')
b = ph('م · متن وسط آسمان، تصویر بزرگ‌تر', 'wb', f'<img class="pic" src="{IMG}"><div class="txt"><h1>{HEAD}</h1><p>{SUB}</p></div><div class="ft">{BTN}</div>',
       'same idea, larger picture, centred headline; reads like a poster')
c = ph('ن · تصویر تمام‌صفحه، متن سفید پایین', 'wc', f'<img class="pic" src="{IMG}"><div class="shade"></div><div class="txt"><h1>{HEAD}</h1><p>{SUB}</p>{BTN}</div>',
       'picture fills the screen; a dark brown fade at the bottom carries white text and a white button')

X = f'''.ph{{position:relative;overflow:hidden}}.pic{{position:absolute;left:50%;transform:translateX(-50%)}}
.ft{{position:absolute;inset:auto 0 0 0;padding:40px 16px 34px;display:flex;flex-direction:column;gap:14px;align-items:center}}
.wa{{background:{SKY}}}.wa .pic{{width:470px;bottom:-40px}}.wa .txt{{position:absolute;top:96px;right:16px;left:16px}}
.wa .ft{{background:linear-gradient(rgba(255,255,255,0),#fff 45%)}}
.wb{{background:{SKY}}}.wb .pic{{width:600px;bottom:-110px}}.wb .txt{{position:absolute;top:84px;right:16px;left:16px;text-align:center}}.wb h1{{font-size:28px}}
.wb .ft{{background:linear-gradient(rgba(255,255,255,0),#fff 45%)}}
.wc .pic{{height:100%;width:auto;top:0;left:-110px;transform:none}}.wc .shade{{position:absolute;inset:0;background:linear-gradient(rgba(43,27,20,0) 45%,rgba(43,27,20,.88) 78%)}}
.wc .txt{{position:absolute;inset:auto 0 0 0;padding:0 16px 34px;display:flex;flex-direction:column;gap:14px;color:#fff}}.wc .txt p{{color:rgba(255,255,255,.85);margin-top:-6px}}
.wc button{{background:#fff;border-color:#fff;color:#C8402A}}.wc a{{color:#fff;align-self:center}}
h1{{font-size:28px;font-weight:600;line-height:1.35}}.txt p{{font-size:15px;color:#74625A;margin-top:8px}}'''
open('welcome-on-picture.html', 'w', encoding='utf8').write(f'<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><style>{CSS}{X}</style><body>{a}{b}{c}</body></html>')
print('ok')
