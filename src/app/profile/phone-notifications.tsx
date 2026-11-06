"use client";

import { useEffect, useState } from "react";
import { removePushSubscriptionAction, savePushSubscriptionAction } from "@/app/actions/push";
import { Toggle } from "@/components/toggle";
import { useAction } from "@/components/use-action";
import { ErrorText } from "@/components/ui";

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

/**
 * Subscribes this phone, trying again when the browser could not reach its push service (AbortError):
 * Google's is reached unreliably from Iran, so one failure is often not the last word. Any other error
 * (a refused permission, a bad key) would be the same the next time and is thrown at once.
 */
/** True for the browser's AbortError, read without trusting the thrown value's shape. */
function isAbortError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "name" in error && error.name === "AbortError";
}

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
 * Phone notifications for this phone: when on, it gets a notification whenever someone else changes
 * one of the person's lists (see docs/phone-notifications.md). Hidden when the server has no keys.
 */
export function PhoneNotifications({ rowClass, publicKey }: { rowClass: string; publicKey: string | null }) {
  const [state, setState] = useState<State>("loading");
  const [subscription, setSubscription] = useState<PushSubscription | null>(null);
  const toggle = useAction();
  const [subscribeError, setSubscribeError] = useState<string | null>(null);
  // the switch is held while the browser tries its push service, which can take a few seconds with retries
  const [subscribing, setSubscribing] = useState(false);

  // what this browser can do is only known in the browser, so it is checked after the first render
  useEffect(() => {
    let cancelled = false;
    async function check(): Promise<{ state: State; sub?: PushSubscription | null }> {
      if (!publicKey) return { state: "unsupported" };
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        return { state: isIosBrowserTab() ? "ios-not-installed" : "unsupported" };
      }
      if (Notification.permission === "denied") return { state: "denied" };
      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
      const sub = await reg.pushManager.getSubscription();
      return { state: sub ? "on" : "off", sub };
    }
    check()
      .catch((): { state: State } => ({ state: "unsupported" }))
      .then((r) => {
        if (cancelled) return;
        setSubscription("sub" in r ? (r.sub ?? null) : null);
        setState(r.state);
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
    toggle.run(
      () => savePushSubscriptionAction(JSON.parse(JSON.stringify(sub))),
      () => {
        setSubscription(sub);
        setState("on");
      },
      () => sub.unsubscribe(),
    );
  }

  async function turnOff() {
    if (!subscription) return;
    const endpoint = subscription.endpoint;
    await subscription.unsubscribe();
    toggle.run(
      () => removePushSubscriptionAction(endpoint),
      () => {
        setSubscription(null);
        setState("off");
      },
    );
  }

  // without server keys the feature is off: no row at all, rather than blaming the browser
  if (state === "loading" || !publicKey) return null;

  return (
    <>
      <div className={rowClass}>
        <span>
          <span className="block text-[17px]">اعلان روی گوشی</span>
          {/* no switch in these states, so the line is the only explanation; with a switch, there is no subtext */}
          <span className="block text-[13px] text-sub empty:hidden">
            {state === "unsupported" && "این مرورگر اعلان روی گوشی نداره."}
            {state === "ios-not-installed" && "روی آیفون اول از دکمهٔ اشتراک‌گذاری، «افزودن به صفحهٔ اصلی» رو بزن و برنامه رو از اونجا باز کن."}
            {state === "denied" && "اعلان‌ها برای این سایت بسته شده. از تنظیمات مرورگر یا گوشی بازش کن."}
          </span>
        </span>
        {state === "on" || state === "off" ? (
          <Toggle label="اعلان روی گوشی" checked={state === "on"} disabled={toggle.pending || subscribing} onChange={(v) => (v ? turnOn() : turnOff())} />
        ) : null}
      </div>
      <ErrorText>{subscribeError ?? toggle.error}</ErrorText>
    </>
  );
}
