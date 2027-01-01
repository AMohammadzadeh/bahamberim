"use client";

import { Ribbon } from "./trial/ribbon";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { organizeAction, undoAction } from "@/app/actions/inbox";
import type { destinations } from "@/lib/core/transfer";
import { fa } from "@/lib/format";
import { listScale } from "@/lib/type-colors";
import { IconChevronLeft } from "./icons";
import { Sheet } from "./sheet";
import { useToast } from "./toast";
import { Avatar, Button, ErrorText, settingsRow } from "./ui";

export type Targets = Awaited<ReturnType<typeof destinations>>;

export function Transfer({ trial, ids, sourceList, targets, sharesPost, recoveryDays, canMove = true, onComplete }: {
  trial?: boolean;
  ids: string[];
  sourceList?: string;
  recoveryDays?: number;
  sharesPost: boolean;
  targets: Targets;
  canMove?: boolean;
  onComplete?: () => void;
}) {
  const [mode, setMode] = useState<"move" | "copy" | null>(null);
  const [busy, start] = useTransition();
  const [error, setError] = useState("");
  const toast = useToast();
  const router = useRouter();

  function choose(action: typeof mode) {
    setError("");
    setMode(action);
  }

  function send(to: string) {
    if (!mode) return;
    start(async () => {
      const result = await organizeAction({ from: sourceList ? "place" : "inbox", mode, to, ids });
      if (!result.ok) return setError(result.error);
      const receipt = result.data;
      choose(null);
      onComplete?.();
      if (mode === "move" && sourceList) router.replace("/l/" + sourceList);
      else router.refresh();
      toast(mode === "move" ? "منتقل شد" : "کپی شد", {
        lift: 68,
        action: receipt ? { label: "برگردون", onClick: async () => {
          const undone = await undoAction(receipt);
          if (!undone.ok) toast(undone.error);
          else router.refresh();
        }} : undefined,
      });
    });
  }

  return <>
    <div className="flex w-full gap-3 py-3">
      {canMove && <Button disabled={!ids.length} onClick={() => choose("move")}>انتقال</Button>}
      <Button disabled={!ids.length} variant="secondary" onClick={() => choose("copy")}>کپی</Button>
    </div>
    <Sheet open={!!mode} onClose={() => !busy && choose(null)}
      title={mode === "move" ? "انتقال به لیست" : "کپی در لیست"}>
      <div>
        {sharesPost && <p className="mb-2 text-sm text-sub">{trial ? "لینک و عکس پست فقط برای اعضایی باز می‌شه که به ورودی دسترسی دارن." : "اعضای لیست که ورودی دارن، لینک و پیش‌نمایش موجود رو هم می‌بینن."}</p>}
        {sourceList && recoveryDays && mode === "move" && <p className="mb-2 text-sm text-sub">
          جا از لیست فعلی برای همه حذف می‌شه. تا {fa(recoveryDays)} روز از تنظیمات لیست می‌تونی برش گردونی.
        </p>}
        {targets.map(({ id, name, index, count, undo }) => (
          <button key={id} onClick={() => send(id)} className={settingsRow} disabled={busy}>
            {trial ? <Ribbon id={id} /> : <Avatar name={name} scale={listScale(index)} size={50} />}
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-[17px] font-semibold">{name}</span>
              <span className="text-sm text-sub">{count === 1 ? "فقط تو" : fa(count) + " نفر"}{!undo && (trial ? " · بعدش نمی‌تونی لغوش کنی" : " · بدون امکان برگردوندن")}</span>
            </span>
            <IconChevronLeft className="text-sub" size={18} />
          </button>
        ))}
        {!targets.length && <Button href="/lists/new">ساخت لیست</Button>}
      </div>
      {error && <ErrorText>{error}</ErrorText>}
    </Sheet>
  </>;
}
