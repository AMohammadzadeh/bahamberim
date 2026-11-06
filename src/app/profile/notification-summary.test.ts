import { describe, expect, it } from "vitest";
import { notificationSummary } from "./notification-summary";

const all = {
  phoneReady: true,
  email: "ali@example.com",
  pushAdded: true,
  pushRemoved: true,
  pushStatus: true,
  notifyAdded: true,
  notifyRemoved: true,
  notifyStatus: true,
  remindWeekly: true,
};
const phoneOff = { pushAdded: false, pushRemoved: false, pushStatus: false };
const emailOff = { notifyAdded: false, notifyRemoved: false, notifyStatus: false, remindWeekly: false };

describe("the profile's notifications summary", () => {
  it("names both channels when each is set up and has a switch on", () => {
    expect(notificationSummary(all)).toBe("گوشی و ایمیل");
    expect(notificationSummary({ ...all, ...phoneOff, pushStatus: true, ...emailOff, remindWeekly: true })).toBe("گوشی و ایمیل");
  });

  it("leaves out a channel that is not set up, whatever its switches say", () => {
    expect(notificationSummary({ ...all, phoneReady: false })).toBe("فقط ایمیل");
    expect(notificationSummary({ ...all, email: null })).toBe("فقط گوشی");
  });

  it("leaves out a channel whose switches are all off", () => {
    expect(notificationSummary({ ...all, ...phoneOff })).toBe("فقط ایمیل");
    expect(notificationSummary({ ...all, ...emailOff })).toBe("فقط گوشی");
  });

  it("says off when nothing can arrive", () => {
    expect(notificationSummary({ ...all, phoneReady: false, email: null })).toBe("خاموش");
  });
});
