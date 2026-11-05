import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { removePushSubscriptionAction } from "@/app/actions/push";
import { forgetThisPhone } from "./phone-notifications";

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