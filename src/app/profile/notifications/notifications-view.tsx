"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { updateNotificationsAction } from "@/app/actions/auth";
import { Toggle } from "@/components/toggle";
import { Button, ErrorText, SectionTitle, settingsRow } from "@/components/ui";
import { useAction } from "@/components/use-action";
import { AddEmailSheet } from "../add-email-sheet";
import { PhoneSection } from "../phone-notifications";

type Switches = {
  pushAdded: boolean;
  pushRemoved: boolean;
  pushStatus: boolean;
  notifyAdded: boolean;
  notifyRemoved: boolean;
  notifyStatus: boolean;
  remindWeekly: boolean;
};
type Key = keyof Switches;

// the same three kinds in both sections; the other members' changes only (the person acting gets none)
const KINDS = [
  { label: "جای جدید", push: "pushAdded", email: "notifyAdded" },
  { label: "حذف جا", push: "pushRemoved", email: "notifyRemoved" },
  { label: "رفتیم یا برگشت به نرفته‌ها", push: "pushStatus", email: "notifyStatus" },
] as const;

/**
 * Two sections with one anatomy (Figma «Notifications», issue #150): a channel that is ready shows
 * its switches; one that is not shows the single step that makes it ready.
 */
export function NotificationsView({
  email,
  switches: initial,
  pushPublicKey,
  mock,
  mockCode,
}: {
  email: string | null;
  switches: Switches;
  /** null when the server has no phone-notification keys */
  pushPublicKey: string | null;
  mock: boolean;
  mockCode: string;
}) {
  const router = useRouter();
  const [switches, setSwitches] = useState(initial);
  const [addingEmail, setAddingEmail] = useState(false);
  const toggles = useAction();

  function setSwitch(key: Key, value: boolean) {
    const previous = switches;
    setSwitches({ ...switches, [key]: value });
    toggles.run(
      () => updateNotificationsAction({ [key]: value }),
      () => router.refresh(),
      () => setSwitches(previous), // put the switch back when saving failed
    );
  }

  const row = (key: Key, label: string, accessibleName: string) => (
    <div key={key} className={settingsRow}>
      <span className="text-[17px]">{label}</span>
      <Toggle label={accessibleName} checked={switches[key]} onChange={(v) => setSwitch(key, v)} />
    </div>
  );

  return (
    <>
      <p className="pt-2 text-[15px] leading-7 text-sub">وقتی یکی دیگه توی لیست‌هات کاری کرد، خبرت می‌کنیم.</p>

      <PhoneSection publicKey={pushPublicKey}>{KINDS.map((k) => row(k.push, k.label, `گوشی برای ${k.label}`))}</PhoneSection>

      <section className="flex flex-col">
        <SectionTitle className="pt-5 pb-1">ایمیل</SectionTitle>
        {email ? (
          <>
            {KINDS.map((k) => row(k.email, k.label, `ایمیل برای ${k.label}`))}
            {row("remindWeekly", "یادآوری آخر هفته", "یادآوری آخر هفته")}
          </>
        ) : (
          <Button variant="secondary" className="mt-1.5" onClick={() => setAddingEmail(true)}>
            افزودن ایمیل
          </Button>
        )}
      </section>
      <ErrorText>{toggles.error}</ErrorText>

      <AddEmailSheet open={addingEmail} onClose={() => setAddingEmail(false)} mock={mock} mockCode={mockCode} />
    </>
  );
}
