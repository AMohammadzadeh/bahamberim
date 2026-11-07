import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { InvitePreview } from "./core/invites";
import { OG_IMAGE_VERSION } from "./og-image-version";
import { inviteMetadata, SITE_DESCRIPTION, SITE_NAME } from "./share-metadata";

const valid: InvitePreview = {
  status: "valid",
  listId: "list-id-secret",
  listName: "با سارا",
  inviterName: "علی",
  placeCount: 2,
  doneCount: 1,
  samplePlaces: ["کافه الف"],
  permissions: { add: "all", edit: "all", visit: "all", delete: "creator", invite: "all" },
};

describe("invite link preview", () => {
  it("names the list in the title and the share tags", () => {
    const meta = inviteMetadata(valid);
    expect(meta.title).toBe("دعوت به لیست «با سارا»");
    expect(meta.openGraph).toMatchObject({ title: "دعوت به لیست «با سارا»", siteName: SITE_NAME, locale: "fa_IR" });
    expect(meta.twitter).toMatchObject({ card: "summary_large_image", title: "دعوت به لیست «با سارا»" });
  });

  it("shows nothing but the list name: no inviter, places, counts or ids", () => {
    const text = JSON.stringify(inviteMetadata(valid));
    for (const secret of ["علی", "کافه الف", "list-id-secret", "۲"]) expect(text).not.toContain(secret);
  });

  it.each(["expired", "cancelled", "not_found"] as const)("gives a %s link the same preview as the product itself", (status) => {
    const meta = inviteMetadata({ status });
    expect(meta.title).toEqual({ absolute: SITE_NAME });
    expect(meta.description).toBe(SITE_DESCRIPTION);
    expect(meta.openGraph).toMatchObject({ title: SITE_NAME, description: SITE_DESCRIPTION });
    expect(meta.twitter).toMatchObject({ title: SITE_NAME, description: SITE_DESCRIPTION });
  });

  it("does not let bad links differ from each other", () => {
    expect(inviteMetadata({ status: "expired" })).toEqual(inviteMetadata({ status: "not_found" }));
    expect(inviteMetadata({ status: "cancelled" })).toEqual(inviteMetadata({ status: "not_found" }));
  });

  it("keeps every invite page out of search results and gives no address to index", () => {
    for (const preview of [valid, { status: "not_found" } as InvitePreview]) {
      const meta = inviteMetadata(preview);
      expect(meta.robots).toEqual({ index: false, follow: false });
      expect(meta.alternates).toBeUndefined();
      expect(meta.openGraph).not.toHaveProperty("url");
      expect(meta.openGraph).toMatchObject({ images: [{ url: `/og.png?v=${OG_IMAGE_VERSION}` }] });
      expect(meta.twitter).toMatchObject({ images: [{ url: `/og.png?v=${OG_IMAGE_VERSION}` }] });
    }
  });

  it("gives the preview image a new address whenever the image changes", () => {
    const png = readFileSync(new URL("../../public/og.png", import.meta.url));
    const hash = createHash("sha256").update(png).digest("hex").slice(0, 8);
    expect(OG_IMAGE_VERSION, "public/og.png changed: rerun node scripts/build-og-image.mjs").toBe(hash);
  });
});
