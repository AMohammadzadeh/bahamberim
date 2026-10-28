import { describe, expect, it } from "vitest";
import { hashPassword, normalizeUsername, validatePassword, verifyPassword } from "./password";

describe("password hashing", () => {
  it("accepts the right password and refuses a wrong one", async () => {
    const hash = await hashPassword("correct horse battery");
    expect(await verifyPassword("correct horse battery", hash)).toBe(true);
    expect(await verifyPassword("correct horse batterY", hash)).toBe(false);
  });

  it("never stores the password and salts every hash", async () => {
    const [a, b] = await Promise.all([hashPassword("same-password-1"), hashPassword("same-password-1")]);
    expect(a).not.toContain("same-password-1");
    expect(a).not.toBe(b);
    expect(a.startsWith("scrypt$")).toBe(true);
  });

  it("treats a damaged or foreign hash as a wrong password, not a crash", async () => {
    expect(await verifyPassword("x", "")).toBe(false);
    expect(await verifyPassword("x", "bcrypt$10$abc$def")).toBe(false);
    expect(await verifyPassword("x", "scrypt$0$0$0$AAAA$AAAA")).toBe(false);
  });
});

describe("username rules", () => {
  it("lower-cases and accepts latin letters, digits, dot and underscore", () => {
    expect(normalizeUsername("  Sara_M.2 ")).toBe("sara_m.2");
  });

  it.each(["ab", "a".repeat(25), "سارا", "has space", "-start", "admin", "Support"])("refuses %s", (name) => {
    expect(() => normalizeUsername(name)).toThrow();
  });
});

describe("password rules", () => {
  it("asks for at least 8 characters and refuses a huge one", () => {
    expect(() => validatePassword("short1")).toThrow();
    expect(() => validatePassword("x".repeat(129))).toThrow();
    expect(validatePassword("a fine long passphrase")).toBe("a fine long passphrase");
  });

  it("refuses common passwords, repeated characters and the username itself", () => {
    expect(() => validatePassword("12345678")).toThrow();
    expect(() => validatePassword("Password123")).toThrow();
    expect(() => validatePassword("aaaaaaaaaa")).toThrow();
    expect(() => validatePassword("sara_mahdavi", "sara_mahdavi")).toThrow();
  });

  it("accepts Persian text and compares it in one normal form", () => {
    expect(validatePassword("رمز-خیلی-خوب-من")).toBe("رمز-خیلی-خوب-من");
  });
});
