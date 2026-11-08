"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { confirmAccountEmailAction, requestAccountEmailAction } from "@/app/actions/password-auth";
import { Sheet } from "@/components/sheet";
import { Button, ErrorText, Field, TextLink, inputClass } from "@/components/ui";
import { useAction } from "@/components/use-action";
import { toLatinDigits } from "@/lib/format";

/**
 * Adds an email to an account that signs in with a username. A code is sent to the address
 * and the email is attached only when it is typed back: the account is never linked just
 * because an address was entered.
 */
export function AddEmailSheet({ open, onClose, mock, mockCode }: { open: boolean; onClose: () => void; mock: boolean; mockCode: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const send = useAction();
  const confirm = useAction();

  function close() {
    setSentTo(null);
    setCode("");
    onClose();
  }

  return (
    <Sheet open={open} onClose={close} title="افزودن ایمیل">
      {sentTo === null ? (
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            send.run(
              () => requestAccountEmailAction(email),
              (data) => setSentTo(data.email),
            );
          }}
        >
          <p className="text-sm leading-6 text-sub">
            با ایمیل یادآوری‌ها رو می‌گیری، با کد هم وارد می‌شی و اگه رمزت یادت رفت، برش می‌گردونی. حسابت و لیست‌هات همین‌ها می‌مونن.
          </p>
          <Field label="ایمیل" htmlFor="add-email">
            <input
              id="add-email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              dir="ltr"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClass}
              autoFocus
            />
          </Field>
          <ErrorText>{send.error}</ErrorText>
          <Button type="submit" loading={send.pending} disabled={!email.trim()}>
            ارسال کد تأیید
          </Button>
        </form>
      ) : (
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            confirm.run(
              () => confirmAccountEmailAction(sentTo, toLatinDigits(code).trim()),
              () => {
                close();
                router.refresh();
              },
            );
          }}
        >
          <p className="text-sm leading-6 text-sub">
            کدی که به <span dir="ltr" className="font-semibold text-ink">{sentTo}</span> فرستادیم رو وارد کن.
            {mock ? ` (حالت آزمایشی: کد همیشه ${mockCode} ـه)` : ""}
          </p>
          <Field label="کد تأیید" htmlFor="email-code">
            <input
              id="email-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              dir="ltr"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className={inputClass}
              autoFocus
            />
          </Field>
          <ErrorText>{confirm.error}</ErrorText>
          <Button type="submit" loading={confirm.pending} disabled={!code.trim()}>
            تأیید و افزودن
          </Button>
          <TextLink
            onClick={() => {
              setSentTo(null);
              setCode("");
              confirm.setError(null);
            }}
          >
            ایمیل رو اشتباه زدم
          </TextLink>
        </form>
      )}
    </Sheet>
  );
}
