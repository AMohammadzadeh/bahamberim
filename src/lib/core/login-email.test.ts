import { describe, expect, it } from "vitest";
import { renderLoginEmail } from "./login-email";

describe("login email", () => {
  it("preserves leading zeros and shares the code, expiry, and support address across formats", () => {
    const email = renderLoginEmail("06543", 10, "https://baham-berim.ir");
    for (const content of [email.body, email.html]) {
      expect(content).toContain("06543");
      expect(content).toContain("10 دقیقه");
      expect(content).toContain("support@baham-berim.ir");
    }
    expect(email.html).toContain('dir="ltr"');
    expect(email.html).toContain('lang="fa" dir="rtl"');
    expect(email.html).toContain('src="https://baham-berim.ir/icons/icon-192.png"');
  });

  it("escapes dynamic content in HTML", () => {
    const email = renderLoginEmail('<img src=x onerror="alert(1)">', 10, "https://example.com");
    expect(email.html).not.toContain('<img src=x');
    expect(email.html).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
  });
});
