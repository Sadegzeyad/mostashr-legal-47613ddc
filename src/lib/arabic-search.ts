/** بحث عربي متسامح: يوحّد الهمزات والتاء المربوطة والألف المقصورة ويزيل التشكيل وأل التعريف. */
const PREFIXES = ["وال", "بال", "كال", "فال", "لل", "ال"];

export function normalizeArabicSearch(input: string): string {
  return (input || "")
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function stripPrefix(word: string): string {
  for (const p of PREFIXES) {
    if (word.startsWith(p) && word.length - p.length >= 2) return word.slice(p.length);
  }
  return word;
}

/** هيكل الكلمة بلا حروف المد (ا و ي) ليتطابق المفرد مع جمعه: ميراث/مواريث ← مرث. */
function skeleton(word: string): string {
  return word.replace(/[اوي]/g, "");
}

export function tokenizeArabicSearch(input: string): string[] {
  return normalizeArabicSearch(input)
    .split(" ")
    .map(stripPrefix)
    .filter((w) => w.length >= 2);
}

/** يعيد درجة التطابق (0 = لا تطابق). كل كلمات البحث يجب أن تطابق. */
export function scoreArabicMatch(query: string, text: string): number {
  const qTokens = tokenizeArabicSearch(query);
  if (qTokens.length === 0) return 0;
  const tTokens = tokenizeArabicSearch(text);
  const joined = tTokens.join(" ");
  let score = 0;
  for (const q of qTokens) {
    if (tTokens.includes(q)) score += 3;
    else if (joined.includes(q)) score += 2;
    else {
      const qs = skeleton(q);
      if (qs.length >= 3 && tTokens.some((t) => skeleton(t).includes(qs))) score += 1;
      else return 0;
    }
  }
  return score;
}

export type SearchableItem = { key: string; title: string; text: string };

export function searchArabic<T extends SearchableItem>(query: string, items: T[], limit = 30): T[] {
  return items
    .map((item) => ({ item, score: scoreArabicMatch(query, `${item.title} ${item.text}`) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((r) => r.item);
}
