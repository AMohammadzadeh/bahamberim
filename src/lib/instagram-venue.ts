import { clean } from "./instagram-text";
import { venueQuery } from "./instagram-import";

// Caption and profile rules from the frozen public pilot. Never use the DM sender as the publisher.
// Input: one caption. Output: an editable venue query or an empty string.
const category =
  /^(?:(?:باغ |کافه )?رستوران|کافه|کافی شاپ|قهوه خانه|چایخانه|آبمیوه فروشی|بستنی|پیتزا|فست فود|کبابی|عمارت|نانوایی|قنادی|سفره خانه)(?= |$)/u;
const stop =
  /^(?:در|که|یا|ولی|و|با|به|از|تا|هم|رو|را|توی|برای|هست|است|بود|داره|داریم|دارد|زدیم|زدم|رفتیم|رفتم|شد|میشه|شده|واقع|میتونید|شعبه|جنب|مقابل|روبروی|نزدیک|یک|یه|این|اون|کدوم|خوب|بهترین|جدید|معروف|های|ها|گردی|گرد|گردها|گردان|نشینی|فروشی|دنج|خوشمزه|قدیمی|خوشگل|خاص|عالی|زیبا|بزرگ|فقط|تمام|هر|همه|خود|هایش|نیست|اگر|پس|بریم|دارن)$/u;
const street =
  /(?:^| )(?:آدرس|ادرس|نشانی|خیابان|خیابون|کوچه|بلوار|میدان|چهارراه|تقاطع|روبروی|طبقه|جاده|کوچه|واحد|شماره|پیش|تماس|street|st|road|avenue|ave|district|mall|floor|boulevard|square|suite|lane|building|highway|drive|parkway)(?= |$)/iu;
const englishKind =
  /^(?:restaurant|caf[eé]|bakery|bistro|bar|kitchen|grill|eatery|diner|pizzeria|brasserie|coffeehouse|osteria|teahouse)$/iu;
const generic =
  /^(?:a|an|the|our|my|your|its|this|that|best|every|all|new|local|great|good|authentic|delicious|famous|beautiful|traditional|amazing|cozy|top|lovely|favourite|favorite|first|last|breakfast|lunch|dinner|food|coffee|cuisine|menu|friday|saturday|sunday|monday|tuesday|wednesday|thursday|weekend|night|morning|i|we|you|us|it|here|there|home|now|visit|enjoy|discover|eat|at|in|by|from|to|on|for|and|with|try|follow|save|share|like|subscribe|welcome|happy|day|opening|find|book|join|order|open|taste|branch|chef|free|tea|special|place|dining|where|when|who|what|how|with|fresh|royal|city|world|national|international)$/iu;
const proper = (w: string) => /^\p{Lu}[\p{L}\p{M}’'-]*$/u.test(w) && !generic.test(w);
const key = (s: string) =>
  s
    .toLowerCase()
    .replace(category, "")
    .replace(/ (?:cafe|café|restaurant)$/i, "")
    .replace(/\s+/g, "");
function contextual(safe: string) {
  const hits = new Map<string, { name: string; strength: number; count: number }>();
  function add(name: string, strength: number) {
    name = name.trim().replace(/\s+/gu, " ");
    if (
      name.length < 3 ||
      name.length > 60 ||
      name.split(" ").length > 6 ||
      street.test(name) ||
      !/\p{L}/u.test(name) ||
      /(?:\p{N} *){5}/u.test(name) ||
      /^\p{N}/u.test(name) ||
      /^(?:فالو|تبلیغ|کلیک|لایک|جایزه|تخفیف|رزرو|follow|like|share|visit|click|subscribe)(?: |$)/iu.test(name)
    )
      return;
    const k = key(name);
    if (
      !k ||
      generic.test(k) ||
      stop.test(k) ||
      englishKind.test(k) ||
      (category.test(k) && !k.replace(category, "").trim())
    )
      return;
    const prev = hits.get(k);
    if (!prev) hits.set(k, { name, strength, count: 1 });
    else {
      prev.count++;
      if (strength > prev.strength) Object.assign(prev, { name, strength });
    }
  }
  function faName(words: string[]) {
    const candidate = [];
    for (const word of words) {
      if (stop.test(word) || street.test(word) || !/^(\p{Script=Arabic}+|\p{Nd}+)$/u.test(word)) break;
      candidate.push(word);
    }
    return candidate.length <= 4 && candidate.some((w) => /\p{L}/u.test(w)) ? candidate.join(" ") : "";
  }
  const fragments = safe
    .replace(/#([\p{L}\p{M}\p{N}_]+)/gu, (_, tag) => "\n#" + tag + "\n")
    .split(/[^\p{L}\p{M}\p{N}_#'’ \t:-]+|(?:\s+-\s+)/u);
  for (const raw of fragments) {
    const tag = raw.startsWith("#");
    const line = raw
      .replace(/^#/, "")
      .replace(/[_\s]+/gu, " ")
      .trim();
    if (
      !line ||
      /(?:^| )(?:کدوم|کدام|چه|نیست|نیستن|which)(?: |$)/iu.test(line) ||
      /\b(?:not|isn't) (?:at|inside|from|a|the)\b/i.test(line)
    )
      continue;
    const named = line.match(
      /(?:^| )(?:به (?:اسم|نام)|اسم جا|نام (?:مکان|کافه|رستوران)|venue|place|called|named)\s*:?\s+(.+)$/iu,
    );
    if (named && !/(?:^| )(?:یا|or)(?: |$)/iu.test(named[1])) {
      const name = faName(named[1].split(" "));
      if (name) add(name, 4);
      else if (named[1].split(" ").every((w) => proper(w) || englishKind.test(w))) add(named[1], 4);
    }
    const words = line.split(" ");
    for (let i = 0; i < words.length; i++) {
      const rest = words.slice(i, i + 6).join(" ");
      const kind = rest.match(category)?.[0];
      if (kind) {
        const body = faName(rest.slice(kind.length).trim().split(" "));
        if (
          body &&
          !category.test(body) &&
          !/^(?:گرد|نشین|باز|داری|چی|شاپ|گردی|مشتی|خفن|معرکه|لوکس|جذاب|شیک|محلی|خوبی|عالیه|دنجی|کوچیک|بزرگی)(?: |$)/u.test(
            body,
          )
        ) {
          add(kind + " " + body, tag ? 2 : 3);
        }
        i += kind.split(" ").length - 1;
        continue;
      }
      if (englishKind.test(words[i])) {
        let start = i;
        while (start > 0 && proper(words[start - 1]) && !englishKind.test(words[start - 1])) start--;
        if (start < i && i - start <= 4) add(words.slice(start, i + 1).join(" "), 3);
      }
    }

    if (
      tag &&
      / (?:برگر|کباب|کافه|رستوران|پیتزا|کیچن)$/u.test(line) &&
      words.slice(0, -1).every((w) => !stop.test(w) && !category.test(w))
    )
      add(line, 2);
    const address = line.match(/^(?:آدرس|ادرس|نشانی) ([^:]+):/u);
    if (address && /(?:کافه|رستوران|برگر|کباب|پیتزا)/u.test(address[1])) add(address[1], 3);
    if (tag) continue;
    for (let i = 1; i < words.length; i++) {
      if (!/^(?:at|inside|visit|discover|try|to)$/i.test(words[i - 1])) continue;
      if (
        /^to$/i.test(words[i - 1]) &&
        !/^(?:welcome|head|went|return|go|back|coming|us)$/i.test(words[i - 2] || "")
      )
        continue;
      let end = i;
      while (end < words.length && proper(words[end])) end++;
      if (end > i && end - i <= 4 && !englishKind.test(words[i])) add(words.slice(i, end).join(" "), 2);
    }
  }
  const candidates = [...hits.values()].sort((a, b) => b.strength - a.strength);
  if (candidates.length > 1) {
    // Independent occurrences break a tie only between otherwise weak candidates.
    const repeated = candidates.filter((h) => h.count > 1);
    if (candidates[0].strength === 2 && repeated.length === 1) return repeated[0].name;
  }
  if (!candidates.length) return "";
  const [best, second] = candidates;
  if (second && (second.strength === best.strength || second.strength >= 3 || best.strength < 3)) return null;
  return best.name;
}

const business =
  /(?:\b(?:coffee(?: ?shop|house)?|cafe|café|bistro|bar|restaurant|sandwich shop|pizzeria|gelateria|bakery|bakehouse|eatery|pastry shop|steakhouse|brasserie|fast food|tea house|ice cream shop|grill|burger|diner|kitchen|pizza|roastery)\b|café(?:$|[ |،])|(?:^|[\s|])(کافه|کافی شاپ|رستوران|کبابی|قهوه خانه|نانوایی|قنادی|بستنی فروشی|پیتزا|فست فود|برگر)(?=$|[\s|]))/iu;
const publisher =
  /\b(?:blogger|foodie|foodblogger|critic|magazine|blog|influencer|creator|guide|media|reviewer|digital creator|news|journalist|food tour|chef|directory|reviews|photographer|recipes|school|academy)\b|بلاگر|فودگرد|کافه گرد|رستوران گرد|معرفی (?:کافه|بهترین|رستوران)|راهنمای |آموزش|رسانه|مجله|سرآشپز|گردشگر|نقد و بررسی/iu;
const nonvenue =
  /^(?:brand|product(?:\/service)?|food manufacturer|wholesale|food & beverage company|education|cooking school|clothing|artist|musician|event|shopping|museum|art gallery|photography|hotel|travel agency|community|entertainment|advertising|art|sports club|nonprofit)(?:$|[·| \n])/iu;
const multiple =
  /(?:^|[\s،])(?:[2-9۲-۹]|[1-9۱-۹][0-9۰-۹]|دو|سه|چهار|پنج|شش|هفت|هشت|نه|ده|چند|چندتا|بهترین)\s+(?:تا |تا از |تا از بهترین |تا بهترین |تا از جذاب ترین )?(?:کافه|رستوران|پیتزافروشی|برگر|غذاخوری)|(?:کافه|رستوران) های (?:محبوب|جدید|برتر|تهران|شهر)|\b(?:roundup|top \d+|\d+ (?:best )?(?:cafes|restaurants)|best (?:cafes|restaurants))\b/iu;
const valid = (s: string) =>
  s.length > 1 &&
  s.length <= 60 &&
  s.split(/\s+/).length <= 7 &&
  /\p{L}/u.test(s) &&
  !/[#@/:]|(?:\d|[۰-۹]){5}|آدرس|خیابان|کوچه|تبلیغ|https|^www\.|^BB-/iu.test(s) &&
  !/^(?:کافه|رستوران|کافه رستوران|coffee shop|coffee|cafe|café|restaurant|bakery|fast food|فست فود|غذا|شعبه|منو|کیچن|برگر|تهران|tehran|food|pizza|food & drink)$/iu.test(
    s,
  );
export function suggestVenue({ page = "", bio = "", caption = "", author = "" }, priorQuery = "") {
  page = clean(page).slice(0, 150);
  bio = clean(bio).slice(0, 400);
  caption = clean(caption);
  if (/BBI?-/iu.test([page, bio, caption].join(" "))) return "";
  if (multiple.test(caption)) return "";
  const guide = publisher.test(page + " " + bio);
  const brand = nonvenue.test(bio);
  const parts = page
    .replace(/\s*[(（][^()（）]{1,60}[)）]\s*$/u, "")
    .split(/\s*(?:[|｜•·\n]| [-–—] )\s*/u)
    .map((x) => x.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "").trim())
    .filter(valid);
  const located =
    /(?:📍|خیابان|خیابون|کوچه|بلوار|پلاک|میدان|طبقه|هر روز|ساعت کاری|شنبه تا|address|street|avenue)/iu.test(bio);
  const agrees = parts.some((p) => p.length >= 3 && caption.toLowerCase().includes(p.toLowerCase()));
  const simple =
    parts[0]?.split(/\s+/).length <= 4 &&
    !/(?:\b(?:your|we|you|our|for|the best)\b|برای |بهترین |خرید |فروشگاه |محصولات|خدمات|علاقه|دوست دار|عشق |موسسه|ثبت نام)/iu.test(
      page,
    );
  const self =
    parts.length &&
    !guide &&
    !brand &&
    ((simple && (located || agrees)) ||
      business.test(page) ||
      business.test(bio.split(/[·\n|]/)[0].trim()) ||
      /(?:رزرو|ساعت کاری|ساعت فعالیت|سفارش حضوری|official branch|reservations|book a table)/iu.test(bio));
  const quoted = [
    ...caption.matchAll(
      /(?:کافه|کافی شاپ|رستوران|غذاخوری|پیتزا|برگر|آشپزخانه|آشپزخونه|به (?:نام|اسم)|\b(?:cafe|restaurant|called|named))(?:(?: ی)? [\p{L}]+){0,2}\s*[«“"]([^»”"\n]{2,55})[»”"]/giu,
    ),
  ]
    .map((m) => m[1].trim())
    .filter(valid);
  const unique = [...new Set(quoted)];
  if (unique.length > 1 || /[»”]\s*(?:و|یا|\/|,|،|and|or)\s*[«“]/iu.test(caption)) return "";
  // Quoting one venue does not disambiguate a caption naming others.
  const name = contextual(self ? caption.replace(/#[^\s#]+/gu, " ") : caption);
  if (name === null) return "";
  if (unique.length === 1) {
    if (name && key(name) !== key(unique[0])) return "";
    if (self && !parts.some((n) => n.toLowerCase().includes(unique[0].toLowerCase()))) return "";
    return unique[0];
  }
  if (brand) return "";
  if (self && /(?:برگزار شد|برگزار می شود|به میزبانی|به همراه|hosted by|held at)/iu.test(caption) && !agrees)
    return "";
  if (self && name && !parts.some((part) => key(part) === key(name))) {
    // Don't infer that Latin and Persian renderings name different venues.
    if (parts.some((part) => /\p{Script=Arabic}/u.test(part) === /\p{Script=Arabic}/u.test(name))) return "";
  }
  if (self) return parts.find((p) => business.test(p)) ?? parts[0];
  if (!simple && business.test(bio) && !guide) return "";
  // A sparse publisher can name its business with a tag. Require independent
  // category evidence and a matching part of its public handle. Never send
  // the handle itself to a map provider.
  if (
    !page &&
    !guide &&
    author &&
    /#(?:restaurant|cafe|bakery|bistro|رستوران|کافه)(?![\p{L}\d_])/iu.test(caption)
  ) {
    const labels = author.toLowerCase().split(/[._]/);
    const tags = [...caption.matchAll(/#([a-z]{3,30})(?![\p{L}\d_])/giu)]
      .map((m) => m[1].toLowerCase())
      .filter((tag) => labels.includes(tag) && valid(tag));
    if (new Set(tags).size === 1 && !generic.test(tags[0]) && !englishKind.test(tags[0])) return tags[0];
  }
  // Only a lack of new evidence can fall back to the saved title.
  // Explicit conflicts return above, even when a prior query exists.
  return name && valid(name) ? name : venueQuery(caption) || priorQuery;
}
