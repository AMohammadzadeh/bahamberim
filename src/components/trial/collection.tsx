import { RecheckTrial } from "@/components/trial/recheck";
import Link from "next/link";
import { AppTabs } from "../app-tabs";
import { IconChevronLeft, IconLink, IconPlus } from "../icons";
import { InstallStrip } from "../install-prompt";
import { Screen } from "../ui";
import type { ListSummary } from "@/lib/core/lists";
import { fa } from "@/lib/format";
import { hasEngaged } from "@/lib/install-prompt";
import { Ribbon } from "./ribbon";
import styles from "./trial.module.css";

function Postcard() {
  return (
    <svg className={styles.postcard} width="155" height="101" viewBox="0 0 170 110" fill="none" stroke="#483931" strokeWidth="1.6" aria-hidden="true">
      <circle cx="112" cy="36" r="24" fill="#f3bd56" stroke="none"/>
      <path d="M7 67L51 25 83 54 103 41 149 77z" fill="#b5d3d1" stroke="none"/>
      <path d="M33 42 51 25l19 17-11-3-7 6-7-8z" fill="#fdfcfd" stroke="none"/>
      <path d="M40 23q4-3 7 0 2-4 5-4m-22-2q3-2 5 1 1-3 4-4M139 13q4-2 7 1 2-5 6-5"/>
      <ellipse cx="85" cy="95" rx="73" ry="5" fill="#64442b" stroke="none" opacity=".1"/>
      <path d="M12 94l22-36 33 8 38-9 31 5 21 29-53-4-42 12Z" fill="#fff1d2"/>
      <path fill="#f5d399" stroke="none" d="M67.5 67 104 58v28L63 97.7Z"/>
      <path d="m67 66-5 33m42-41v29" stroke="#aa8351" strokeWidth="1.2"/>
      <path d="M23 81q19 1 22-12m-5 27 9-16 13 3m55-17 1 19m6-10 15-2" stroke="#d4ae7b"/>
      <path d="M15 90q16-10 32-6t25-2q23-13 37-6t39 5" stroke="#80babe" strokeWidth="4"/>
      <path d="M34 89q13-9 27-1t24-2 29-7 14-9" stroke="#994e35" strokeWidth="1.9" strokeDasharray="3 4"/>
      <ellipse cx="34" cy="89" rx="3.5" ry="2.5" fill="#db5837"/>
      <path d="M33 65Q47 52 48 28L61 25 74 28Q76 51 89 65H73Q72 55 61 49 50 55 49 65Z" fill="#fff3d8"/>
      <path d="M37 64Q50 49 52 30m33 34Q72 49 70 30M44 62 61 40 77 62" stroke="#b48b68" strokeWidth="1"/>
      <path d="M42 65Q46 48 61 43 76 48 80 65H73Q71 55 61 49 51 55 49 65Z" fill="#79acaa"/>
      <path d="M51 34 61 32 71 34m-16-2v-3m4 3v-4m4 4v-4m4 5v-4" strokeWidth="1.25"/>
      <path d="M31 65h60" strokeWidth="2"/>
      <path d="M87 72q-7 1-8-7t9-5q0-14 8-14t7 14q11 0 7 9-3 5-23 3Z" fill="#72a178"/>
      <path d="M94 72v-9m0 4 5-5"/>
      <path d="M25 67q-5-4 0-19t7 0q5 19-1 19Z" fill="#458579"/>
      <path d="M28 56v16"/>
      <ellipse cx="128" cy="71" rx="12" ry="3" fill="#8f4e32" opacity=".2" stroke="none"/>
      <path d="M128 71q-19-19-19-31a19 19 0 0 1 38 0q0 12-19 31Z" fill="#df6140" strokeWidth="1.9"/>
      <circle cx="128" cy="40" r="7" fill="#fff4e2"/>
      <path d="M114 39q1-9 10-13" stroke="#ffb996" strokeWidth="2"/>
      <path d="M149 76q-7-3-2-22t8 0q6 22-2 22Z" fill="#5c9481"/>
      <path d="M151 62v18"/>
      </svg>
  );
}

export function Collection({ lists, inbox }: { lists: ListSummary[]; inbox: boolean }) {
  return (
    <Screen className={`${styles.paper} gap-0 pb-0`}>
      <RecheckTrial />
      <header className={styles.masthead}>
        <div>
          <h1 className={styles.pageTitle}>لیست‌های من</h1>
          <Link href="/lists/new" className={lists.length ? styles.action : styles.primary}>
            <IconPlus size={20} />{lists.length ? "لیست جدید" : "ساخت اولین لیست"}
          </Link>
        </div>
        <Postcard />
      </header>
      <ul>
        {lists.map((list) => (
          <li key={list.id}>
            <Link href={`/l/${list.id}`} className={styles.listRow}>
              <Ribbon id={list.id} />
              <div className={styles.rowBody}>
                <div className="min-w-0 flex-1">
                  <h2 className={styles.title}>{list.name}</h2>
                  <div className={styles.support}>
                    {fa(list.placeCount - list.doneCount)} جای نرفته
                    {list.doneCount > 0 && ` · ${fa(list.doneCount)} جای رفته`}
                  </div>
                </div>
                <IconChevronLeft size={20} className="shrink-0 text-sub" />
              </div>
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/join" className={styles.join}><IconLink size={20} />لینک دعوت دارم</Link>
      <AppTabs trial active="lists" inbox={inbox} above={lists.length > 0 && <InstallStrip engaged={hasEngaged(lists)} />} />
    </Screen>
  );
}
