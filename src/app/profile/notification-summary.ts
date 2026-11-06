/**
 * The value on the profile's «اعلان‌ها» row: which channels can actually bring news. A channel
 * counts only when it is set up (a phone that turned notifications on, a verified email) and at
 * least one of its switches is on.
 */
export function notificationSummary(s: {
  /** the server has phone-notification keys and the person turned them on for at least one phone */
  phoneReady: boolean;
  email: string | null;
  pushAdded: boolean;
  pushRemoved: boolean;
  pushStatus: boolean;
  notifyAdded: boolean;
  notifyRemoved: boolean;
  notifyStatus: boolean;
  remindWeekly: boolean;
}): string {
  const phone = s.phoneReady && (s.pushAdded || s.pushRemoved || s.pushStatus);
  const email = s.email !== null && (s.notifyAdded || s.notifyRemoved || s.notifyStatus || s.remindWeekly);
  if (phone && email) return "گوشی و ایمیل";
  if (phone) return "فقط گوشی";
  if (email) return "فقط ایمیل";
  return "خاموش";
}
