"use client";

import { type ReactNode, useEffect, useState } from "react";
import { removePushSubscriptionAction, savePushSubscriptionAction } from "@/app/actions/push";
import { IosSteps } from "@/components/install-prompt";
import { useAction } from "@/components/use-action";
import { Button, ErrorText, SectionTitle } from "@/components/ui";

type State = "loading" | "unsupported" | "ios-not-installed" | "denied" | "off" | "on";

function keyBytes(base64: string): Uint8Array<ArrayBuffer> {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

function isIosBrowserTab() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const installed = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
  return ios && !installed;
}

/**
 * On sign-out: drops this phone's subscription on the server (while still signed in) and in the
 * browser, so the next person on a shared phone does not get this person's notifications.
 * Never throws: leaving must work even when the browser or the server refuses.
 */
export async function forgetThisPhone(): Promise<void> {
  try {
    if (!("serviceWorker" in navigator)) return;
    const sub = await (await navigator.serviceWorker.getRegistration("/"))?.pushManager.getSubscription();
    if (!sub) return;
    try {
      await removePushSubscriptionAction(sub.endpoint);
    } finally {
      // Stop browser delivery even if the server action failed before removing its row.
      await sub.unsubscribe();
    }
  } catch {
    // the server row is replaced when the next person turns notifications on for this phone
  }
}

/** True for the browser's AbortError, read without trusting the thrown value's shape. */
function isAbortError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "name" in error && error.name === "AbortError";
}

/**
 * Subscribes this phone, trying again when the browser could not reach its push service (AbortError):
 * Google's is reached unreliably from Iran, so one failure is often not the last word. Any other error
 * (a refused permission, a bad key) would be the same the next time and is thrown at once.
 */
export async function subscribeWithRetry<T>(subscribe: () => Promise<T>, retryDelaysMs = [1_000, 2_000]): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await subscribe();
    } catch (error) {
      const delay = retryDelaysMs[attempt];
      if (delay === undefined || !isAbortError(error)) throw error;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

/**
 * The «روی گوشی» section of the notifications screen (see docs/phone-notifications.md). Once this
 * phone is subscribed it shows `children`, the per-kind switches; before that it shows the one
 * thing that gets the phone there: «فعال‌سازی», the install steps on an iPhone, or why it cannot.
 * There is no master switch: the phone's own settings, or signing out, stop this phone.
 * Hidden when the server has no keys.
 */
export function PhoneSection({ publicKey, children }: { publicKey: string | null; children: ReactNode }) {
  const [state, setState] = useState<State>("loading");
  const [installSteps, setInstallSteps] = useState(false);
  const save = useAction();
  const [subscribeError, setSubscribeError] = useState<string | null>(null);
  // the button is held while the browser tries its push service, which can take a few seconds with retries
  const [subscribing, setSubscribing] = useState(false);

  // what this browser can do is only known in the browser, so it is checked after the first render
  useEffect(() => {
    let cancelled = false;
    async function check(): Promise<State> {
      if (!publicKey) return "unsupported";
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        return isIosBrowserTab() ? "ios-not-installed" : "unsupported";
      }
      if (Notification.permission === "denied") return "denied";
      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
      return (await reg.pushManager.getSubscription()) ? "on" : "off";
    }
    check()
      .catch((): State => "unsupported")
      .then((next) => {
        if (!cancelled) setState(next);
      });
    return () => {
      cancelled = true;
    };
  }, [publicKey]);

  async function turnOn() {
    setSubscribeError(null);
    const permission = await Notification.requestPermission();
    if (permission !== "granted") return setState(permission === "denied" ? "denied" : "off");
    let sub: PushSubscription;
    setSubscribing(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      sub = await subscribeWithRetry(() => reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey!) }));
    } catch (error) {
      // the browser could not reach its push service (for example Google's, from Iran)
      setSubscribeError(`گوشی نتونست به سرویس اعلان مرورگرش وصل بشه (${(error as Error).name}). با فیلترشکن یا یه مرورگر دیگه امتحان کن.`);
      return;
    } finally {
      setSubscribing(false);
    }
    save.run(
      () => savePushSubscriptionAction(JSON.parse(JSON.stringify(sub))),
      () => setState("on"),
      () => sub.unsubscribe(),
    );
  }

  // without server keys the feature is off: no section at all, rather than blaming the browser
  if (!publicKey) return null;

  const line = (text: string) => <p className="pt-1 text-[15px] leading-7">{text}</p>;
  return (
    <section className="flex flex-col">
      <SectionTitle className="pt-5 pb-1">روی گوشی</SectionTitle>
      {state === "on" ? children : null}
      {state === "off" ? (
        <Button variant="secondary" className="mt-1.5" loading={save.pending || subscribing} onClick={turnOn}>
          فعال‌سازی
        </Button>
      ) : null}
      {state === "denied" ? line("اعلان‌ها برای این سایت بسته شده. از تنظیمات گوشی فعالش کن، بعد این صفحه رو دوباره باز کن.") : null}
      {state === "unsupported" ? line("این مرورگر اعلان روی گوشی نداره.") : null}
      {state === "ios-not-installed" ? (
        <>
          {line("روی آیفون، اعلان فقط وقتی میاد که برنامه رو نصب کرده باشی.")}
          <Button variant="secondary" className="mt-1.5" onClick={() => setInstallSteps(true)}>
            نصب برنامه
          </Button>
          <IosSteps open={installSteps} onClose={() => setInstallSteps(false)} />
        </>
      ) : null}
      <ErrorText>{subscribeError ?? save.error}</ErrorText>
    </section>
  );
}
