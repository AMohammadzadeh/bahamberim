import type { Metadata } from "next";
import type { InvitePreview } from "./core/invites";
import { OG_IMAGE_VERSION } from "./og-image-version";

export const SITE_NAME = "با هم بریم";
export const SITE_DESCRIPTION = "جاهایی که می‌خوایم با هم بریم، دیگه یادمون نمی‌ره";

const INVITE_DESCRIPTION = "به این لیست بپیوند تا جاهایی که می‌خواید برید رو با هم جمع کنید.";

/**
 * Drawn by `scripts/build-og-image.mjs`. One image for every link, so its address never carries an invite token.
 * `?v=` is the image's hash, so messengers that cache by address fetch a redrawn image again.
 */
const IMAGE = { url: `/og.png?v=${OG_IMAGE_VERSION}`, width: 1200, height: 630, alt: SITE_NAME };

/** What messengers show for a shared link. */
export function shareTags(title: string, description: string): Pick<Metadata, "openGraph" | "twitter"> {
  return {
    openGraph: { type: "website", siteName: SITE_NAME, locale: "fa_IR", title, description, images: [IMAGE] },
    twitter: { card: "summary_large_image", title, description, images: [IMAGE] },
  };
}

/**
 * The tags of `/join/[token]`. Beyond product text only the list name may appear, and a bad link looks
 * like the product itself. The token stays out: no `og:url`, no canonical, and the shared image.
 */
export function inviteMetadata(preview: Pick<InvitePreview, "status" | "listName">): Metadata {
  const robots = { index: false, follow: false };
  if (preview.status !== "valid") {
    return { title: { absolute: SITE_NAME }, description: SITE_DESCRIPTION, robots, ...shareTags(SITE_NAME, SITE_DESCRIPTION) };
  }
  const title = `دعوت به لیست «${preview.listName}»`;
  return { title, description: INVITE_DESCRIPTION, robots, ...shareTags(title, INVITE_DESCRIPTION) };
}
