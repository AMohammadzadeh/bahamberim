import { describe, expect, it } from "vitest";
import { renderPlaceEmail, renderWeeklyEmail } from "./activity-email";

const base = {
  actor: "سارا", place: "باغ", list: "آخر هفته", listId: "list/one",
  appUrl: "https://example.com", unsubscribeUrl: "https://example.com/unsubscribe?u=one&k=two",
  restoreDays: 17,
};

describe("activity emails", () => {
  it("uses the approved added and removed wording in text and HTML", () => {
    const input = { ...base, actor: "سارا", place: "کافهٔ کنار باغ", list: "قرارهای آخر هفته" };
    for (const [event, sentence] of [
      ["added", "سارا «کافهٔ کنار باغ» رو به لیست «قرارهای آخر هفته» اضافه کرد."],
      ["removed", "«کافهٔ کنار باغ» رو از لیست «قرارهای آخر هفته» حذف کرد."],
    ] as const) {
      const mail = renderPlaceEmail({ ...input, event });
      expect(mail.body.startsWith(sentence)).toBe(true);
      expect(mail.html).toContain(sentence);
    }
  });
  it.each(["added", "removed", "visited", "reopened"] as const)("renders %s with matching text, destination and unsubscribe", (event) => {
    const mail = renderPlaceEmail({ ...base, event });
    for (const content of [mail.body, mail.html]) {
      expect(content).toContain(base.place);
      expect(content).toContain(base.list);
      expect(content).toContain("https://example.com/l/list%2Fone");
      expect(content).toContain("support@baham-berim.ir");
    }
    expect(mail.html).toContain('lang="fa" dir="rtl"');
    expect(mail.html).toContain("unsubscribe?u=one&amp;k=two");
    expect(mail.body).toContain(base.unsubscribeUrl);
    if (event === "removed") {
      expect(mail.body).toContain("۱۷ روز");
      expect(mail.html).toContain("اجازهٔ حذف جا");
    }
  });

  it("escapes user names, places and lists without changing the plain text", () => {
    const unsafe = '<img src=x onerror="alert(1)">';
    const mail = renderPlaceEmail({ ...base, event: "added", actor: unsafe, place: unsafe, list: unsafe });
    expect(mail.body).toContain(unsafe);
    expect(mail.html).not.toContain(unsafe);
    expect(mail.html).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
  });

  it("describes status changes without attributing a new visit to an editor", () => {
    const mail = renderPlaceEmail({ ...base, event: "visited" });
    expect(mail.body).toContain("به «رفته‌ها» رفت");
    expect(mail.body).not.toContain(base.actor);
  });

  it("keeps weekly suggestions in supplied order with the correct list destinations", () => {
    const mail = renderWeeklyEmail({ ...base, places: [
      { name: "اول <باغ>", listName: "لیست & یک", listId: "one" },
      { name: "جای دوم", listName: "دو", listId: "two" },
    ] });
    expect(mail.html).toContain("اول &lt;باغ&gt;");
    expect(mail.html).toContain("لیست &amp; یک");
    expect(mail.html.indexOf("اول &lt;باغ&gt;")).toBeLessThan(mail.html.indexOf("جای دوم"));
    for (const content of [mail.body, mail.html]) {
      expect(content).toContain("https://example.com/l/one");
      expect(content).toContain("https://example.com/l/two");
      expect(content).toContain("خاموش کردن یادآوری هفتگی");
    }
  });

  it("rejects executable URLs", () => {
    expect(() => renderPlaceEmail({ ...base, event: "added", unsubscribeUrl: "javascript:alert(1)" })).toThrow("Invalid email URL");
  });
});
