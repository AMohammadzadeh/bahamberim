import Link from "next/link";
import { withQuery } from "@/lib/filter-params";
import { Illustration } from "./art";
import styles from "./trial.module.css";

export function Shortcuts({ listId, name }: { listId: string; name: string }) {
  const base = `/l/${listId}/add`;
  return <div className={styles.shortcuts}>
    <Link href={base + "/link"}>
      <svg viewBox="0 0 52 52" aria-hidden fill="none" stroke="#483931" strokeWidth="2" strokeLinecap="round">
        <rect x="5" y="6" width="42" height="40" rx="12" stroke="none" fill="#F4DFB5"/>
        <path d="M21 23l-6 6c-8 8 2 18 10 10l6-6M21 19l6-6c8-8 18 2 10 10l-6 6" stroke="#458679" strokeWidth="6"/>
        <path d="m20 32 12-12" strokeWidth="4"/>
      </svg>
      لینک نقشه
    </Link>
    <Link href={base + "/pin"}><Illustration icon="pin" />پین روی نقشه</Link>
    <Link href={withQuery(base + "/form", { name })}>
      <svg viewBox="0 0 52 52" aria-hidden fill="none" stroke="#483931" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
        <path d="m6 10 30-4 4 36-30 4Z" fill="#FFF1D2" />
        <path d="m13 17 16-2m-15 9 10-1m-9 8 7-1"/>
        <path d="m25 36 2-8 15-17 6 6-16 17Z" fill="#EDB44F"/>
        <path d="m27 28 5 6m6-19 6 6"/>
      </svg>
      ثبت دستی
    </Link>
  </div>;
}
