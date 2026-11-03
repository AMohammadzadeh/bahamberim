import { pathToFileURL } from "node:url";

function configuredUrl(value) {
  const url = new URL(value);
  const local = url.hostname === "127.0.0.1" || url.hostname === "localhost";
  if ((url.protocol !== "https:" && !(local && url.protocol === "http:")) || url.username || url.password || url.hash) {
    throw new Error("Invalid scheduler URL");
  }
  return url;
}

/** One completed reminder request, followed by its independent missing-run heartbeat. */
export async function runReminders(env = process.env) {
  if (!env.CRON_SECRET?.trim() || /[\r\n]/.test(env.CRON_SECRET)) throw new Error("Missing scheduler secret");
  const app = configuredUrl(env.REMINDERS_APP_URL);
  const ping = configuredUrl(env.REMINDERS_HEARTBEAT_URL);
  const response = await fetch(new URL("/api/cron/reminders", app), {
    method: "POST",
    headers: { authorization: `Bearer ${env.CRON_SECRET}` },
    redirect: "error",
    signal: AbortSignal.timeout(240_000),
  });
  if (!response.ok) throw new Error("Reminder request failed");
  const result = await response.json();
  if (!result || !Number.isSafeInteger(result.sent) || result.sent < 0 ||
      !Number.isSafeInteger(result.failed) || result.failed < 0) {
    throw new Error("Invalid reminder response");
  }
  const heartbeat = await fetch(ping, {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(10_000),
  });
  if (!heartbeat.ok) throw new Error("Reminder heartbeat failed");
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { sent, failed } = await runReminders();
    console.info(JSON.stringify({ job: "reminders", sent, failed, heartbeat: "ok" }));
    if (failed > 0) {
      console.error("Reminder deliveries failed; inspect sanitized counts and provider status.");
      process.exitCode = 1;
    }
  } catch {
    // Fetch errors can contain private URLs. Never print raw exceptions or responses.
    console.error("Reminder scheduler failed; check configuration, app status and monitor.");
    process.exitCode = 1;
  }
}
