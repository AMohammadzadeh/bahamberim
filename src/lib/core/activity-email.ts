import { SUPPORT_EMAIL } from "./login-email";

export type PlaceEmailEvent = "added" | "removed" | "visited" | "reopened";

const escape = (value: string) => value.replace(/[&<>"']/g, (c) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[c]!);

function link(value: string): string {
  const url = new URL(value);
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Invalid email URL");
  return escape(url.href);
}

function shell(input: {
  appUrl: string; subject: string; preview: string; eyebrow: string;
  title: string; description: string; content: string; action: string;
  actionUrl: string; unsubscribeUrl: string; unsubscribeLabel: string;
}) {
  return `<!doctype html>
<html lang="fa" dir="rtl">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escape(input.subject)}</title></head>
<body style="margin:0;padding:0;background-color:#ffffff;color:#191919;font-family:Tahoma,Arial,sans-serif;">
<div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">${escape(input.preview)}</div>
<table role="presentation" dir="rtl" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#ffffff;"><tr><td align="center" style="padding:40px 24px;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;text-align:right;table-layout:fixed;overflow-wrap:anywhere;">
<tr><td style="padding-bottom:48px;"><img src="${link(new URL("/icons/icon-192.png", input.appUrl).href)}" width="56" height="56" alt="با هم بریم" style="display:block;border:0;border-radius:16px;"></td></tr>
<tr><td><p style="margin:0 0 12px;font-size:13px;line-height:1.9;color:#737373;">${escape(input.eyebrow)}</p>
<h1 style="margin:0 0 16px;font-size:27px;font-weight:700;line-height:1.7;">${escape(input.title)}</h1>
<p style="margin:0;font-size:16px;line-height:2;color:#595959;">${escape(input.description)}</p></td></tr>
<tr><td style="padding:28px 0;">${input.content}</td></tr>
<tr><td><table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr><td bgcolor="#191919" style="border-radius:12px;text-align:center;"><a href="${link(input.actionUrl)}" style="display:inline-block;padding:14px 26px;border:1px solid #191919;border-radius:12px;font-size:15px;line-height:1.8;font-weight:700;color:#ffffff;text-decoration:none;">${escape(input.action)}</a></td></tr></table></td></tr>
<tr><td style="padding-top:56px;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td style="border-top:1px solid #e8e8e8;padding-top:32px;">
<p style="margin:0 0 18px;font-size:28px;line-height:1.6;font-weight:700;">با هم بریم</p>
<p style="margin:0;color:#737373;font-size:14px;line-height:2;">سؤالی داری؟ خوشحال می‌شیم کمکت کنیم.<br><a href="mailto:${SUPPORT_EMAIL}" dir="ltr" style="display:inline-block;color:#737373;text-decoration:underline;">${SUPPORT_EMAIL}</a></p>
<p style="margin:24px 0 0;font-size:12px;line-height:2;"><a href="${link(input.unsubscribeUrl)}" style="color:#737373;text-decoration:underline;">${escape(input.unsubscribeLabel)}</a></p>
</td></tr></table></td></tr>
</table></td></tr></table></body></html>`;
}

const EVENT = {
  added: { title: "یه جای تازه برای رفتن", status: "اضافه شد", action: "دیدن لیست", unsubscribe: "خاموش کردن ایمیل‌های افزودن جا" },
  removed: { title: "یه جا از لیست حذف شد", status: "حذف شد", action: "دیدن لیست", unsubscribe: "خاموش کردن ایمیل‌های حذف جا" },
  visited: { title: "یه جا رفت به رفته‌ها", status: "رفتیم", action: "دیدن لیست", unsubscribe: "خاموش کردن ایمیل‌های تغییر وضعیت" },
  reopened: { title: "دوباره هم بریم", status: "نرفته‌ها", action: "دیدن لیست", unsubscribe: "خاموش کردن ایمیل‌های تغییر وضعیت" },
} as const;

/** The list's page, the link in place emails and phone notifications. */
export function listPath(listId: string): string {
  return `/l/${encodeURIComponent(listId)}`;
}

export function renderPlaceEmail(input: {
  event: PlaceEmailEvent; actor: string; place: string; list: string;
  listId: string; appUrl: string; unsubscribeUrl: string; restoreDays: number;
}) {
  const e = EVENT[input.event];
  const text = {
    added: `${input.actor} «${input.place}» رو به لیست «${input.list}» اضافه کرد.`,
    removed: `«${input.place}» رو از لیست «${input.list}» حذف کرد.`,
    visited: `«${input.place}» توی لیست «${input.list}» به «رفته‌ها» رفت.`,
    reopened: `«${input.place}» توی لیست «${input.list}» دوباره به «نرفته‌ها» برگشت.`,
  }[input.event];
  const subject = {
    added: `«${input.place}» به لیست «${input.list}» اضافه شد`,
    removed: `«${input.place}» از لیست «${input.list}» حذف شد`,
    visited: `«${input.place}» رفت به رفته‌ها`,
    reopened: `«${input.place}» برگشت به نرفته‌ها`,
  }[input.event];
  const note = input.event === "removed"
    ? `اعضایی که اجازهٔ حذف جا دارن، تا ${input.restoreDays.toLocaleString("fa-IR")} روز بعد از حذف می‌تونن از تنظیمات لیست برش گردونن.`
    : "";
  const actionUrl = new URL(listPath(input.listId), input.appUrl).href;
  const content = `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td style="border-right:3px solid #191919;padding:4px 20px;">
<p style="margin:0 0 6px;font-size:12px;line-height:1.9;color:#737373;">${escape(e.status)}</p>
<p style="margin:0 0 6px;font-size:23px;font-weight:700;line-height:1.8;">${escape(input.place)}</p>
<p style="margin:0;font-size:14px;line-height:1.9;color:#737373;">لیست «${escape(input.list)}»</p></td></tr></table>
${note ? `<p style="margin:24px 0 0;font-size:14px;line-height:2;color:#595959;">${escape(note)}</p>` : ""}`;
  return {
    subject,
    body: `${text}${note ? `\n${note}` : ""}\n\n${e.action}: ${actionUrl}\n\n${e.unsubscribe}: ${input.unsubscribeUrl}\n\nبا هم بریم\nسؤالی داری؟ به ${SUPPORT_EMAIL} ایمیل بزن.`,
    html: shell({ ...input, subject, preview: text, eyebrow: "خبرهای لیست", title: e.title, description: text, content, action: e.action, actionUrl, unsubscribeLabel: e.unsubscribe }),
  };
}

export function renderWeeklyEmail(input: {
  appUrl: string; unsubscribeUrl: string;
  places: { name: string; listName: string; listId: string }[];
}) {
  const subject = "آخر هفته کجا بریم؟";
  const description = "چند جا از نرفته‌های لیست‌هات رو اینجا جمع کردیم. کدوم رو بریم؟";
  const rows = input.places.map((p, i) => `<tr><td style="padding:18px 0;border-bottom:1px solid #e8e8e8;">
<p style="margin:0 0 6px;font-size:12px;line-height:1.8;color:#737373;">${(i + 1).toLocaleString("fa-IR")} / لیست «${escape(p.listName)}»</p>
<a href="${link(new URL(`/l/${encodeURIComponent(p.listId)}`, input.appUrl).href)}" style="font-size:21px;line-height:1.9;font-weight:700;color:#191919;text-decoration:underline;">${escape(p.name)}</a></td></tr>`).join("");
  const unsubscribeLabel = "خاموش کردن یادآوری هفتگی";
  return {
    subject,
    body: `${subject}\n\n${description}\n${input.places.map((p) => `• ${p.name} (${p.listName})\n${new URL(`/l/${encodeURIComponent(p.listId)}`, input.appUrl).href}`).join("\n")}\n\nدیدن لیست‌ها: ${input.appUrl}\n\n${unsubscribeLabel}: ${input.unsubscribeUrl}\n\nبا هم بریم\nسؤالی داری؟ به ${SUPPORT_EMAIL} ایمیل بزن.`,
    html: shell({ ...input, subject, preview: description, eyebrow: "یادآوری هفتگی", title: subject, description, content: `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">${rows}</table>`, action: "دیدن لیست‌ها", actionUrl: input.appUrl, unsubscribeLabel }),
  };
}
