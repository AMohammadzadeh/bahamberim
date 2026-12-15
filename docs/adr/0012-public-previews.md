# BoxAPI metadata for the private Inbox

Proposed for #294. This amends the matching decision in [ADR 0011](0011-private-inbox.md).

The signed BoxAPI webhook can deliver only a title and permalink. Save the private item before acknowledging it. New shares from linked, invited accounts may use the separate BoxAPI Data API after delivery. The flag defaults off. Inbox visits and repeated deliveries never start a lookup. A database claim allows one attempt per new item, including when a lookup fails. Earlier items remain editable.

Use a dedicated free trial token. Before each metered request check the current allowance and expiry with BoxAPI. Restrict this pilot to the observed ten-request trial. The account must have no paid balance or automatic purchases. Quota checks are a precaution, and a different plan requires a separate decision. Skip profile lookup when only one request remains before fetching the post.

Send only the canonical shortcode to the [media endpoint](https://boxapi.ir/docs/instagram/media-get-info-by-shortcode/). Verify the returned code and public author. If necessary, send the author's username to the [profile endpoint](https://boxapi.ir/docs/instagram/get-info-by-username/) and verify the profile. Never use the sender as the publisher. Keep captions, bios, handles, tagged coordinates and media URLs out of storage and logs. A corroborated public brand tag may supply a venue term. Only the derived search term reaches map search.

A neighborhood tag cannot identify a branch. Compare its coordinates to search results locally. Exclude results beyond 100 km as a different region and require a unique complete match within 30 km. Retain the wide margin for possible competing branches. Without a tag, require an unambiguous match across all results. Never save a tag as a pin. Preserve conflicting category evidence, manual choices and dismissal.

The app never requests an Instagram page or follows a provider media URL. Existing trusted thumbnails retain their restricted sharing rules. BoxAPI imports use the type icon or pin and the Instagram badge. No additional DM, paid service or change to enrollment.
