"use client";

import Image from "next/image";
import { type ReactNode, useEffect, useState, useSyncExternalStore } from "react";
import { INSTALL_MEMORY_KEY, dismissInstall, parseMemory, recordVisit, shouldOfferInstall } from "@/lib/install-prompt";
import { IconChevronLeft, IconClose, IconPlus, IconShare } from "./icons";
import { Sheet } from "./sheet";
import { Button } from "./ui";

/** Chrome's install event (not in TypeScript's DOM types). */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

// The browser fires `beforeinstallprompt` once per page load, often before the strip mounts,
// so the root layout keeps one listener alive (InstallEventCatcher) and parks the event here.
let deferred: BeforeInstallPromptEvent | null = null;
let justInstalled = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function InstallEventCatcher() {
  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault(); // we show our own strip instead of Chrome's mini-infobar
      deferred = e as BeforeInstallPromptEvent;
      notify();
    };
    const onInstalled = () => {
      deferred = null;
      justInstalled = true;
      notify();
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);
  return null;
}

type Platform = "loading" | "installed" | "ios" | "android" | "other";

function detectPlatform(): Platform {
  const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
  if (standalone) return "installed";
  const ua = navigator.userAgent;
  // iPadOS reports itself as a Mac; a touch screen gives it away
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  if (/Android/.test(ua)) return "android";
  return "other";
}

/** Where this device stands: what kind of phone, whether the browser handed us its install dialog. */
function useInstall() {
  // the platform is only known in the browser; the server render says "loading" and shows nothing
  const platform = useSyncExternalStore(subscribe, detectPlatform, (): Platform => "loading");
  const event = useSyncExternalStore(subscribe, () => deferred, () => null);
  const installed = useSyncExternalStore(subscribe, () => justInstalled, () => false);

  async function prompt(): Promise<"accepted" | "dismissed"> {
    const e = deferred;
    if (!e) return "dismissed";
    deferred = null; // the event can be used once
    notify();
    await e.prompt();
    return (await e.userChoice).outcome;
  }

  return { platform: installed ? ("installed" as const) : platform, canPrompt: event !== null, prompt };
}

function today() {
  return new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD in the phone's own time zone
}

function readMemory() {
  try {
    return parseMemory(localStorage.getItem(INSTALL_MEMORY_KEY));
  } catch {
    return parseMemory(null);
  }
}

/** Whether to show the strip now; false until this visit has been recorded. */
function offerNow(engaged: boolean) {
  const memory = readMemory();
  return memory.firstDay !== null && shouldOfferInstall(memory, { engaged, now: Date.now() });
}

function writeMemory(memory: ReturnType<typeof parseMemory>) {
  try {
    localStorage.setItem(INSTALL_MEMORY_KEY, JSON.stringify(memory));
  } catch {
    // private mode or full storage: the strip may show again, which is harmless
  }
}

/**
 * The strip above the tab bar on My lists (issue #136): phones only, signed-in only, never when installed.
 * `engaged` = the person has added a place or joined a list (lib/install-prompt hasEngaged).
 */
export function InstallStrip({ engaged }: { engaged: boolean }) {
  const { platform, canPrompt, prompt } = useInstall();
  const [accepted, setAccepted] = useState(false);
  const [steps, setSteps] = useState(false);
  const offer = useSyncExternalStore(subscribe, () => offerNow(engaged), () => false) && !accepted;

  // count this visit (a second day counts as a return); the store re-reads storage after notify()
  useEffect(() => {
    writeMemory(recordVisit(readMemory(), today()));
    notify();
  }, []);

  function dismiss() {
    writeMemory(dismissInstall(readMemory(), Date.now()));
    notify();
  }

  async function install() {
    if (platform === "ios") return setSteps(true);
    if ((await prompt()) === "dismissed") dismiss();
    else setAccepted(true); // `appinstalled` can arrive a moment later
  }

  const supported = platform === "ios" || (platform === "android" && canPrompt);
  if (!offer && !steps) return null;
  return (
    <>
      {offer && supported ? (
        <div className="flex items-center gap-2.5 border-t-[0.67px] border-line bg-fill py-2.5 ps-2.5 pe-3">
          <Image src="/icons/icon-192.png" alt="" width={44} height={44} className="h-11 w-11 shrink-0 rounded-[10px] border-[0.67px] border-line" />
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold">باهم بریم رو نصب کن</p>
            <p className="text-[13px] text-sub">از صفحهٔ اصلی گوشی</p>
          </div>
          <button
            type="button"
            onClick={install}
            className="h-9 shrink-0 rounded-[10px] border-[1.5px] border-accent bg-page px-3.5 text-[15px] font-semibold text-accent active:bg-fill"
          >
            نصب
          </button>
          <button type="button" aria-label="الان نه" onClick={dismiss} className="shrink-0 p-1 text-sub">
            <IconClose size={20} />
          </button>
        </div>
      ) : null}
      <IosSteps open={steps} onClose={() => setSteps(false)} />
    </>
  );
}

/** The always-there «نصب برنامه» row on the profile page; hidden once installed and on desktop. */
export function InstallRow({ rowClass }: { rowClass: string }) {
  const { platform, canPrompt, prompt } = useInstall();
  const [steps, setSteps] = useState(false);

  if (platform === "ios" || (platform === "android" && canPrompt)) {
    return (
      <>
        <button type="button" className={rowClass} onClick={() => (platform === "ios" ? setSteps(true) : prompt())}>
          <span className="text-[17px]">نصب برنامه</span>
          <span className="flex items-center gap-1 text-[15px] text-sub">
            روی صفحهٔ اصلی <IconChevronLeft size={18} />
          </span>
        </button>
        <IosSteps open={steps} onClose={() => setSteps(false)} />
      </>
    );
  }
  if (platform === "android") {
    // a browser that gives no install dialog (or already used it this visit): say where its own button is
    return (
      <div className={rowClass}>
        <span>
          <span className="block text-[17px]">نصب برنامه</span>
          <span className="block text-[13px] text-sub">از منوی مرورگر، «نصب برنامه» یا «افزودن به صفحهٔ اصلی» رو بزن.</span>
        </span>
      </div>
    );
  }
  return null;
}

/** iPhone has no install button for websites; this sheet shows the two taps. */
function IosSteps({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="باهم بریم رو نصب کن">
      <p className="text-[15px] text-sub">بعد از نصب، از صفحهٔ اصلی گوشی با یه لمس باز می‌شه.</p>
      <ol className="flex flex-col">
        <Step n="۱" icon={<IconShare size={18} />}>
          دکمهٔ اشتراک‌گذاری مرورگر رو بزن
        </Step>
        <Step n="۲" icon={<IconPlus size={18} />}>
          «افزودن به صفحهٔ اصلی» رو بزن
        </Step>
      </ol>
      <Button variant="secondary" onClick={onClose}>
        فهمیدم
      </Button>
    </Sheet>
  );
}

function Step({ n, icon, children }: { n: string; icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex h-14 items-center gap-3 border-b-[0.67px] border-line text-[15px] last:border-b-0">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-fill text-[13px] font-semibold">{n}</span>
      <span className="flex-1">{children}</span>
      <span className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[8px] bg-fill text-sub">{icon}</span>
    </li>
  );
}
