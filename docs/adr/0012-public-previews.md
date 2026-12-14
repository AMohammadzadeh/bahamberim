# Optional public previews for the private Inbox

Proposed for #294. This amends the media and map matching decisions in [ADR 0011](0011-private-inbox.md).

A signed BoxAPI delivery may provide only a title and a post link. Save the private item first. Deterministic title rules run even when public metadata is unavailable. The server can fetch a public preview after acknowledgement only when `INSTAGRAM_PUBLIC_PREVIEWS=1`. The flag defaults off. Require a working connection from the deployment host before enabling it.

Only paired, invited users qualify. On a visit, an eligible Inbox may also process missing previews among the three newest visible items. Missing covers can retry on later visits at most once a day during the first week. A claim happens in the database before network work. Check access again before writing. A manual venue choice always wins.

Read canonical post or Reel pages and their public publisher pages without credentials or redirects. Match the shortcode before using metadata. A URL alone does not establish public visibility. The attachment sender is never the publisher. A single category-supported brand hashtag can supply a suggestion when it agrees with the publisher handle. Keep the handle, bio, caption and source image URL out of storage and map queries. Only the derived venue term goes to search. Rank normalized names and category variants. Preserve uncertainty when multiple branches are plausible.

Fetch covers only from Instagram or Facebook CDN hosts, limit time and bytes, and convert the image to a metadata-free 144-pixel WebP capped at 24 KB. Store this thumbnail with the private item. A copy or move includes the thumbnail in the restricted Instagram origin with the same access and lifetime as the shared reference. Removing an Inbox item clears the thumbnail, except that a move preserves undo under ADR 0011. Disabling lookups stops new enrichment and leaves existing saved previews intact. No video, paid enrichment, public gallery or automatic feedback collection.
