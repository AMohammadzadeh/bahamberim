"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { pairingAction } from "@/app/actions/inbox";
import { pairingMinutes } from "@/lib/inbox-contract";
import { fa } from "@/lib/format";
import { IconClose, IconCheck, IconInstagram } from "@/components/icons";
import { Sheet } from "@/components/sheet";
import { Button, settingsRow } from "@/components/ui";
import { useToast } from "@/components/toast";

export function PairInstagram({ linked }: { linked: boolean }) {
  const [code, setCode] = useState("");
  const [open, setOpen] = useState(false);
  const [busy, start] = useTransition();
  const router = useRouter();
  const toast = useToast();

  useEffect(() => {
    if (!open || !code) return;
    let active = true;
    const check = async () => {
      if (document.hidden || !active) return;
      const result = await pairingAction("status");
      if (active && result.ok && result.data.linked) {
        setOpen(false);
        setCode("");
        router.refresh();
        toast("اینستاگرام وصل شد");
      }
    };
    const timer = setInterval(check, 4000);
    const expiry = setTimeout(() => {
      setOpen(false);
      setCode("");
      toast("زمان کد تموم شد. دوباره کد بگیر.");
    }, pairingMinutes * 60_000);
    document.addEventListener("visibilitychange", check);
    return () => {
      active = false;
      clearInterval(timer);
      clearTimeout(expiry);
      document.removeEventListener("visibilitychange", check);
    };
  }, [open, code, router, toast]);

  function change(action: "begin" | "disconnect") {
    start(async () => {
      const result = await pairingAction(action);
      if (!result.ok) return toast(result.error);
      setCode(result.data.code ?? "");
      setOpen(!!result.data.code);
      if (!result.data.code) router.refresh();
    });
  }

  return <>
    <button className={settingsRow} disabled={busy} onClick={() => linked ? setOpen(true) : change("begin")}>
      <span className="flex items-center gap-3"><IconInstagram />اینستاگرام</span>
      <span className="flex items-center gap-1 text-[15px] text-accent">
        {linked ? <><IconCheck size={18} />وصل شده</> : "اتصال"}
      </span>
    </button>
    <Sheet open={open} onClose={() => setOpen(false)} title="اینستاگرام">
      {linked ? <Button variant="danger" loading={busy} onClick={() => change("disconnect")}><IconClose />قطع اتصال</Button> :
        <div className="flex flex-col gap-3 text-center">
          <p>تا {fa(pairingMinutes)} دقیقه این کد رو به <bdi dir="ltr">@bahamberim.app</bdi> بفرست.</p>
          <code dir="ltr" className="select-all rounded-xl bg-fill p-3 text-base">{code}</code>
          <Button onClick={async () => {
            try {
              await navigator.clipboard.writeText(code);
              toast("کد کپی شد");
            } catch { toast("کد رو انتخاب و کپی کن."); }
          }}>کپی کد</Button>
          <a className="py-2 text-accent" href="https://ig.me/m/bahamberim.app" target="_blank" rel="noreferrer">باز کردن اینستاگرام</a>
        </div>}
    </Sheet>
  </>;
}
