# Writes logo3/push-<patterns>.js: Plugin API code that places the round-3 logo designs on the "Logo" page.
# Usage: python logo3/figma_js.py AB            (creates the page and wrapper)
#        python logo3/figma_js.py CD <wrapperId>  (appends to the existing wrapper)
import json, sys

data = json.load(open('logo3/designs.json', encoding='utf8'))
pats = sys.argv[1]
wrapper = sys.argv[2] if len(sys.argv) > 2 else None
payload = dict(patterns={k: v for k, v in data['patterns'].items() if k in pats},
               designs=[{k: v for k, v in d.items() if k not in ('dark', 'mono', 'small')} for d in data['designs'] if d['pattern'] in pats])

JS = r'''
const D = __DATA__;
const WRAPPER = __WRAPPER__;
await Promise.all(['Regular', 'Bold'].map(s => figma.loadFontAsync({family: 'Vazirmatn', style: s})));
const col = (await figma.variables.getLocalVariableCollectionsAsync()).find(c => c.name === 'DESIGN.md');
const vBg = await figma.variables.getVariableByIdAsync('VariableID:77:3');
const vText = await figma.variables.getVariableByIdAsync('VariableID:77:5');
const vSec = await figma.variables.getVariableByIdAsync('VariableID:77:6');
const paint = v => figma.variables.setBoundVariableForPaint({type: 'SOLID', color: {r: 1, g: 1, b: 1}}, 'color', v);
let page, wrap;
if (WRAPPER) {
  wrap = await figma.getNodeByIdAsync(WRAPPER); page = wrap.parent;
  await figma.setCurrentPageAsync(page);
} else {
  page = figma.root.children.find(p => p.name === 'Logo') || figma.createPage();
  page.name = 'Logo';
  await figma.setCurrentPageAsync(page);
  wrap = figma.createAutoLayout('VERTICAL', {name: 'Logo · round 3 (Mobbin patterns)', itemSpacing: 56, paddingTop: 48, paddingBottom: 48, paddingLeft: 48, paddingRight: 48});
  wrap.fills = [{type: 'SOLID', color: {r: .85, g: .85, b: .86}}];
  wrap.x = 0; wrap.y = 0;
}
const text = (s, size, bold, v) => {
  const t = figma.createText();
  t.fontName = {family: 'Vazirmatn', style: bold ? 'Bold' : 'Regular'};
  t.characters = s; t.fontSize = size; t.textAlignHorizontal = 'RIGHT';
  t.fills = [paint(v)];
  return t;
};
const card = (name, dark, w) => {
  const c = figma.createAutoLayout('HORIZONTAL', {name, itemSpacing: 14, paddingLeft: 24, paddingRight: 24});
  c.primaryAxisAlignItems = 'CENTER'; c.counterAxisAlignItems = 'CENTER';
  c.resize(w, 140); c.primaryAxisSizingMode = 'FIXED'; c.counterAxisSizingMode = 'FIXED';
  c.cornerRadius = 10; c.fills = [paint(vBg)];
  if (dark) c.setExplicitVariableModeForCollection(col, '126:0');
  return c;
};
const put = (c, v, label) => {
  // a lockup is [mark, name]; RTL reading order: mark on the right
  const parts = Array.isArray(v) ? [v[1], v[0]] : [v];
  for (const s of parts) { const n = figma.createNodeFromSvg(s); n.name = label; c.appendChild(n); }
};
// dark, one-colour and small variants are derived from the light SVG
const recolour = (s, map) => s.replace(/#211f26|#d13415/g, m => map[m] || m);
const scale = (s, h) => s.replace(/width="([\d.]+)" height="([\d.]+)"/, (_, w, hh) => `width="${(w * h / hh).toFixed(1)}" height="${h}"`);
const both = (v, f) => Array.isArray(v) ? v.map(f) : f(v);
const created = [];
for (const [key, title] of Object.entries(D.patterns)) {
  const sec = figma.createAutoLayout('VERTICAL', {name: title, itemSpacing: 16});
  sec.fills = [];
  wrap.appendChild(sec);
  sec.appendChild(text(title, 24, true, vText));
  for (const d of D.designs.filter(x => x.pattern === key)) {
    const row = figma.createAutoLayout('HORIZONTAL', {name: d.id, itemSpacing: 16});
    row.fills = []; row.counterAxisAlignItems = 'CENTER';
    sec.appendChild(row);
    const lab = figma.createAutoLayout('VERTICAL', {name: 'label', itemSpacing: 4});
    lab.fills = []; lab.counterAxisAlignItems = 'MAX';
    lab.resize(220, 10); lab.primaryAxisSizingMode = 'AUTO'; lab.counterAxisSizingMode = 'FIXED';
    const t1 = text(d.title, 16, true, vText);
    const t2 = text(d.note, 12, false, vSec);
    lab.appendChild(t1); lab.appendChild(t2);
    t2.textAutoResize = 'HEIGHT'; t2.resize(220, t2.height); t2.textAlignHorizontal = 'RIGHT';
    const wide = Array.isArray(d.light) ? 360 : 380;
    const dark = both(d.light, x => recolour(x, {'#211f26': '#eeeef0', '#d13415': '#ff977d'}));
    const mono = both(d.light, x => recolour(x, {'#211f26': '#d13415'}));
    const small = both(d.light, x => scale(x, 22));
    const cards = [['light', false, d.light, wide], ['dark', true, dark, wide], ['one colour', false, mono, wide], ['small 22 px', false, small, 200]];
    if (d.icon) cards.push(['app icon', false, d.icon, 170]);
    for (const [nm, dark, v, w] of cards) { const c = card(nm, dark, w); put(c, v, `${d.id} ${nm}`); row.appendChild(c); }
    row.appendChild(lab);
    created.push(row.id);
  }
  created.push(sec.id);
}
return {pageId: page.id, wrapperId: wrap.id, created};
'''
js = JS.replace('__DATA__', json.dumps(payload, ensure_ascii=False)).replace('__WRAPPER__', json.dumps(wrapper))
open(f'logo3/push-{pats}.js', 'w', encoding='utf8').write(js)
print(len(js))
