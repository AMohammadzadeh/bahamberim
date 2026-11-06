function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]!);
}

export const SUPPORT_EMAIL = "support@baham-berim.ir";

/** Table layout and inline styles work without web fonts, CSS, or images enabled. */
export function renderLoginEmail(code: string, ttlMinutes: number, appUrl: string) {
  const logoUrl = escapeHtml(new URL("/icons/icon-192.png", appUrl).href);
  const safeCode = escapeHtml(code);
  const ttl = escapeHtml(String(ttlMinutes));
  return {
    body: `سلام،\nکد ورود تو به با هم بریم:\n\n${code}\n\nاین کد ${ttlMinutes} دقیقه اعتبار داره. کد رو با کسی به اشتراک نذار.\nاگر تو درخواست ورود ندادی، این ایمیل رو نادیده بگیر.\n\nبا هم بریم\nسؤالی داری؟ به ${SUPPORT_EMAIL} ایمیل بزن.`,
    html: `<!doctype html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>کد ورود به با هم بریم</title>
</head>
<body style="margin:0;padding:0;background-color:#ffffff;color:#191919;font-family:Tahoma,Arial,sans-serif;">
  <div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">کد ورود به با هم بریم؛ معتبر تا ${ttl} دقیقه.</div>
  <table role="presentation" dir="rtl" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#ffffff;">
    <tr><td align="center" style="padding:40px 24px;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;text-align:right;">
        <tr><td style="padding-bottom:52px;">
          <img src="${logoUrl}" width="56" height="56" alt="با هم بریم" style="display:block;border:0;border-radius:16px;">
        </td></tr>
        <tr><td>
          <h1 style="margin:0 0 10px;font-size:24px;font-weight:700;line-height:1.7;">سلام،</h1>
          <p style="margin:0;color:#737373;font-size:21px;line-height:1.8;">این هم کد ورود تو به با هم بریم</p>
        </td></tr>
        <tr><td style="padding:32px 0;">
          <p dir="ltr" style="margin:0;text-align:right;font-family:Arial,sans-serif;font-size:46px;font-weight:700;line-height:1.25;letter-spacing:5px;color:#191919;">${safeCode}</p>
        </td></tr>
        <tr><td style="color:#737373;font-size:15px;line-height:2;">
          <p style="margin:0;">این کد ${ttl} دقیقه اعتبار داره.<br>کد رو با کسی به اشتراک نذار.</p>
          <p style="margin:28px 0 0;">اگر تو درخواست ورود ندادی، این ایمیل رو نادیده بگیر.</p>
        </td></tr>
        <tr><td style="padding-top:64px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
            <tr><td style="border-top:1px solid #e8e8e8;padding-top:40px;">
              <p style="margin:0 0 22px;font-size:28px;line-height:1.6;font-weight:700;">با هم بریم</p>
              <p style="margin:0;color:#737373;font-size:15px;line-height:2;">سؤالی داری؟ خوشحال می‌شیم کمکت کنیم.<br>
                <a href="mailto:${SUPPORT_EMAIL}" dir="ltr" style="display:inline-block;color:#737373;text-decoration:underline;">${SUPPORT_EMAIL}</a>
              </p>
            </td></tr>
          </table>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
  };
}
