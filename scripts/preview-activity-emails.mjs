// Render the actual TypeScript templates without starting the app or sending mail.
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";

const root = resolve(import.meta.dirname, "..");
function loadTemplate(path) {
  const source = readFileSync(path, "utf8");
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const compiled = { exports: {} };
  const require = createRequire(path);
  const localRequire = (id) => id.startsWith(".") ? loadTemplate(resolve(dirname(path), `${id}.ts`)) : require(id);
  // Only trusted local template source is evaluated. No environment or database is loaded.
  new Function("require", "module", "exports", js)(localRequire, compiled, compiled.exports);
  return compiled.exports;
}

const { renderPlaceEmail, renderWeeklyEmail } = loadTemplate(resolve(root, "src/lib/core/activity-email.ts"));
const output = resolve(root, "output/activity-emails");
mkdirSync(output, { recursive: true });
const appUrl = "https://baham-berim.ir";
const logo = `data:image/png;base64,${readFileSync(resolve(root, "public/icons/icon-192.png")).toString("base64")}`;
const samples = ["added", "removed", "visited", "reopened"].map((event) => ({
  id: event,
  ...renderPlaceEmail({ event, actor: "سارا", place: "کافهٔ کنار باغ", list: "قرارهای آخر هفته", listId: "preview-list", appUrl, restoreDays: 30, unsubscribeUrl: `${appUrl}/unsubscribe?preview=${event}` }),
}));
samples.push({ id: "weekly", ...renderWeeklyEmail({ appUrl, unsubscribeUrl: `${appUrl}/unsubscribe?preview=weekly`, places: [
  { name: "کافهٔ کنار باغ", listName: "قرارهای آخر هفته", listId: "preview-list" },
  { name: "قدم‌زدن کنار رودخونه", listName: "جاهای دیدنی", listId: "preview-outdoors" },
  { name: "صبحانهٔ جمعه", listName: "قرارهای آخر هفته", listId: "preview-list" },
] }) });
for (const email of samples) {
  writeFileSync(resolve(output, `${email.id}.html`), email.html.replace(`${appUrl}/icons/icon-192.png`, logo));
  writeFileSync(resolve(output, `${email.id}.txt`), `${email.subject}\n\n${email.body}`);
}
// Preview controls only; production emails contain no scripts, iframes, or embedded images.
const cards = samples.map((email) => `<button data-email="${email.id}">${({ added: "افزودن جا", removed: "حذف جا", visited: "رفته‌ها", reopened: "نرفته‌ها", weekly: "یادآوری هفتگی" })[email.id]}</button>`).join("");
const documents = JSON.stringify(Object.fromEntries(samples.map((email) => [email.id, email.html.replace(`${appUrl}/icons/icon-192.png`, logo)]))).replace(/</g, "\\u003c");
const subjects = JSON.stringify(Object.fromEntries(samples.map((email) => [email.id, email.subject]))).replace(/</g, "\\u003c");
const gallery = `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>پیش‌نمایش ایمیل‌های با هم بریم</title>
<style>body{margin:0;font-family:Tahoma,sans-serif;color:var(--foreground);background:transparent}nav{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px}button{font:inherit;cursor:pointer;color:var(--foreground);background:var(--secondary);border:1px solid var(--border);border-radius:var(--radius);padding:10px 14px}button[aria-pressed=true]{background:var(--primary);color:var(--primary-foreground)}.subject{font-size:13px;line-height:2;margin-bottom:12px}iframe{display:block;width:100%;border:0;background:#fff;border-radius:12px}#wrap{margin:auto;max-width:640px}label{font-size:13px;display:block;margin:16px 0}select{font:inherit}</style></head>
<body><nav aria-label="نوع ایمیل">${cards}</nav><label>عرض پیش‌نمایش <select id="size"><option value="640">دسکتاپ</option><option value="390">موبایل</option></select></label><p class="subject" id="subject"></p><div id="wrap"><iframe title="پیش‌نمایش ایمیل" sandbox="allow-same-origin" id="email" height="1020"></iframe></div>
<script>const emails=${documents};const subjects=${subjects};const frame=document.getElementById('email');function show(id){frame.srcdoc=emails[id];document.getElementById('subject').textContent='موضوع: '+subjects[id];document.querySelectorAll('[data-email]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.email===id));}document.querySelectorAll('[data-email]').forEach(b=>b.onclick=()=>show(b.dataset.email));document.getElementById('size').onchange=e=>document.getElementById('wrap').style.maxWidth=e.target.value+'px';frame.onload=()=>{frame.height=frame.contentDocument.documentElement.scrollHeight;frame.contentDocument.querySelectorAll('a').forEach(a=>a.onclick=e=>e.preventDefault());};show('added');</script></body></html>`;
writeFileSync(resolve(output, "index.html"), gallery);
console.log(`Email previews: ${output}`);
