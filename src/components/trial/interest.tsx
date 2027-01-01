"use client";

import { useState } from "react";
import { fa } from "@/lib/format";
import type { OtherWant } from "@/lib/people";
import type { Level } from "@/lib/want-sync";
import { IconCheck, IconClose, IconUser } from "../icons";
import { Sheet } from "../sheet";
import { useWants } from "../wants";
import styles from "./trial.module.css";

function Star({ filled }: { filled: boolean }) {
  return <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" fill={filled ? "currentColor" : "none"}>
    <path d="m12 2 3.1 6.5 7 1-5.1 5 1.2 7-6.2-3.4-6.2 3.4 1.2-7-5.1-5 7-1z" />
  </svg>;
}

export function InterestCount({ mine, others, total, name }: {
  mine: Level; others: OtherWant[]; total: number; name: string;
}) {
  const [open, setOpen] = useState(false);
  const count = others.length + Number(mine !== "none");
  if (!count) return null;
  if (total === 1) return mine === "strong"
    ? <span className={styles.agreement} role="img" aria-label="حتماً بریم"><Star filled /></span>
    : null;
  const all = count === total;
  return <>
    <button type="button" className={styles.count} data-all={all} aria-haspopup="dialog"
      aria-label={`رأی‌های ${name}، ${fa(count)} نفر`} onClick={() => setOpen(true)}>
      <IconUser size={18} />{all ? "همه" : fa(count)}
    </button>
    <Sheet open={open} onClose={() => setOpen(false)} title={name}>
      <button type="button" aria-label="بستن" onClick={() => setOpen(false)} className={styles.close}><IconClose /></button>
      <ul>
        {mine !== "none" && <VoteLine name="من" level={mine} />}
        {others.map((o) => <VoteLine key={o.userId} name={o.name ?? "عضو لیست"} level={o.level} />)}
      </ul>
    </Sheet>
  </>;
}

function VoteLine({ name, level }: { name: string; level: Level }) {
  return <li className="flex min-h-13 items-center justify-between gap-3 border-b border-line">
    <bdi>{name}</bdi><span className={styles.support}>{level === "strong" ? "حتماً بریم" : "بریم"}</span>
  </li>;
}

export function Interest({ id, name, others }: { id: string; name: string; others: OtherWant[] }) {
  const { memberCount, snapshot, choose } = useWants();
  const snap = snapshot(id);
  if (!snap) return null;
  const joined = snap.level !== "none";
  const strong = snap.level === "strong";
  const solo = memberCount === 1;
  const set = (level: Level) => choose(id, others.length, level);
  return <div className={styles.interest} aria-busy={snap.busy}>
    <div className={styles.vote} data-joined={solo ? strong : joined}>
      <button disabled={!snap.usable || snap.busy} aria-pressed={solo ? strong : joined}
        aria-label={(solo ? strong : joined) ? "برداشتن رأی" : undefined}
        onClick={() => set(solo ? (strong ? "none" : "strong") : (joined ? "none" : "ordinary"))}>
        {solo ? <Star filled={strong} /> : joined && <IconCheck size={18} />}
        {solo || strong ? "حتماً بریم" : "بریم"}
      </button>
      {!solo && joined && <button disabled={!snap.usable || snap.busy} aria-label="حتماً بریم" aria-pressed={strong}
        onClick={() => set(strong ? "ordinary" : "strong")}><Star filled={strong} /></button>}
    </div>
    {!solo && <InterestCount name={name} mine={snap.level} total={memberCount} others={others} />}
  </div>;
}
