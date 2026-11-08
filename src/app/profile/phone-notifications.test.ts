import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { removePushSubscriptionAction } from "@/app/actions/push";
import { forgetThisPhone, subscribeWithRetry } from "./phone-notifications";

vi.mock("@/app/actions/push", () => ({
  removePushSubscriptionAction: vi.fn(),
  savePushSubscriptionAction: vi.fn(),
}));

const subscription = {
  endpoint: "https://fcm.googleapis.com/fcm/send/shared-phone",
  unsubscribe: vi.fn(async () => true),
};

describe("forgetting a shared phone on sign-out", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    subscription.unsubscribe.mockResolvedValue(true);
    vi.stubGlobal("navigator", {
      serviceWorker: {
        getRegistration: async () => ({ pushManager: { getSubscription: async () => subscription } }),
      },
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("unsubscribes the browser even if server removal fails, so the next person cannot receive the previous person's activity", async () => {
    vi.mocked(removePushSubscriptionAction).mockRejectedValue(new Error("network interrupted"));
    await expect(forgetThisPhone()).resolves.toBeUndefined();
    expect(removePushSubscriptionAction).toHaveBeenCalledWith(subscription.endpoint);
    expect(subscription.unsubscribe).toHaveBeenCalledOnce();
  });

  it("still allows sign-out when the browser refuses unsubscription", async () => {
    subscription.unsubscribe.mockRejectedValue(new Error("browser unavailable"));
    await expect(forgetThisPhone()).resolves.toBeUndefined();
    expect(subscription.unsubscribe).toHaveBeenCalledOnce();
  });
});
describe("subscribing this phone over a flaky connection to its push service", () => {
  const unreachable = () => Object.assign(new Error("Registration failed - push service error"), { name: "AbortError" });
  const noWait = [0, 0];

  it("tries again when the browser could not reach its push service, and keeps the subscription it gets", async () => {
    const subscribe = vi.fn().mockRejectedValueOnce(unreachable()).mockRejectedValueOnce(unreachable()).mockResolvedValue("subscription");
    await expect(subscribeWithRetry(subscribe, noWait)).resolves.toBe("subscription");
    expect(subscribe).toHaveBeenCalledTimes(3);
  });

  it("gives up after three tries with the browser's error, which the screen names", async () => {
    const subscribe = vi.fn().mockRejectedValue(unreachable());
    await expect(subscribeWithRetry(subscribe, noWait)).rejects.toMatchObject({ name: "AbortError" });
    expect(subscribe).toHaveBeenCalledTimes(3);
  });

  it("does not retry an error that would repeat, such as a refused permission", async () => {
    const subscribe = vi.fn().mockRejectedValue(Object.assign(new Error("denied"), { name: "NotAllowedError" }));
    await expect(subscribeWithRetry(subscribe, noWait)).rejects.toMatchObject({ name: "NotAllowedError" });
    expect(subscribe).toHaveBeenCalledOnce();
  });

  it("does not retry a thrown value that is not an error object", async () => {
    const subscribe = vi.fn().mockRejectedValue("AbortError");
    await expect(subscribeWithRetry(subscribe, noWait)).rejects.toBe("AbortError");
    expect(subscribe).toHaveBeenCalledOnce();
  });
});
