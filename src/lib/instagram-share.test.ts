import { expect, it } from "vitest";
import { instagramShare } from "./instagram-share";

it("keeps a place hint and the Reel, without forwarding sharing identifiers or the caption", () => {
  expect(instagramShare({ text: "📍 کافه نادری\nبا دوستام\nhttps://www.instagram.com/reel/Ab-12_/?igsh=private" }))
    .toEqual({ name: "کافه نادری", url: "https://www.instagram.com/reel/Ab-12_/" });
});

it("accepts a URL alone without inventing a place, and a title with a separate URL", () => {
  expect(instagramShare({ text: "https://instagram.com/share/reel/AA99/?igsh=abc", title: "Instagram" }))
    .toEqual({ name: "", url: "https://www.instagram.com/share/reel/AA99/" });
  expect(instagramShare({ url: "https://instagram.com/p/ABC/", title: "پارک ملت" })?.name).toBe("پارک ملت");
  expect(instagramShare({ text: "https://instagram.com/reel/abc/\nنشان: 📍 باغ فردوس، تهران" })?.name).toBe("باغ فردوس");
});

it.each(["", "javascript:alert(1)", "https://instagram.com.example/reel/xyz", "https://instagram.com/profile/", "https://instagram.com/reel/xyz/extra"])(
  "does not accept an unrelated or invalid link %s", text => expect(instagramShare({ text })).toBeNull(),
);
