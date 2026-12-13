export interface StoredLegalArticle {
  id: string; source_id: string; article_number: string; literal_text: string; law_name: string;
  part_title: string | null; chapter_title: string | null; issue_date: string | null;
  status: string; superseded_by: string | null; position: number;
}
export function normalizeArticleNumber(value: string) {
  return value.replace(/[٠-٩]/g, c => String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).replace(/[۰-۹]/g, c => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/\s*(مكرر)/g, ' $1').replace(/\s+/g, ' ').trim();
}
export function normalizeLawName(value: string) {
  return value.replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/[\u064B-\u065F]/g,'').replace(/الجمهورية\s+اليمنية|اليمنية|اليمني/g,'').replace(/\s+/g,' ').trim();
}
export function extractArticleRequests(text: string) {
  const matches = [...text.matchAll(/(?:المادة|مادة)\s*\(?\s*([0-9٠-٩۰-۹]+(?:\s*مكرر)?)\s*\)?\s+(?:(?:من|في)\s+)?([^\n«»".:،؟؛]+?)(?=\s+(?:و?المادة|و?مادة)\s*\(?\s*[0-9٠-٩۰-۹]|[«»".:،؟؛\n]|$)/g)];
  return matches.map(m => ({ number: normalizeArticleNumber(m[1] ?? ''), law: cleanLawSuffix(m[2] ?? '') })).filter(r => canonicalLawName(r.law).length > 0);
}
function cleanLawSuffix(value: string) {
  return value.replace(/[*_`]/g, '').split(/\s+(?:و?اشرح(?:ها|ه)?|و?شرحها|و?بي[ّ]?ن\s+حكمها|و?ما\s+(?:نصها|معناها)|وفقا[ً]?\s+لـ?|النافذ|الساري|و?تعديلاته|تنص\s+على|على\s+أن|على\s+ان|وتنص|تقرر|توضح|—|–)/u)[0]?.trim().replace(/\s+و$/, '') ?? '';
}
/** Normalize spelling, not substantive letters: deleting vowels would conflate distinct laws. */
function lawWords(value: string) {
  return normalizeLawName(normalizeArticleNumber(cleanLawSuffix(value)))
    .replace(/\.(?:docx?|pdf|txt)\b/gi, '')
    .replace(/قرار\s+جمهوري\s*(?:بالقانون\s*)?/g, ' ')
    .replace(/رقم\s*\(?\s*\d+\s*\)?/g, ' ')
    .replace(/لسنة\s*\(?\s*\d+\s*\)?\s*م?/g, ' ')
    .replace(/الجمهورية\s+اليمنية|الجمهوريه\s+اليمنيه|اليمنيه|اليمني/g, ' ')
    .replace(/ـ/g, '').replace(/[^\p{L}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
}
const lawAliases: Array<[string, string[]]> = [
  ['المرافعات والتنفيذ المدني', ['المرافعات', 'المرافعات المدنية', 'المرافعات والتنفيذ', 'المرافعات والتنفيذ المدني']],
  ['الجرائم والعقوبات', ['الجرائم والعقوبات', 'العقوبات', 'الجزائي', 'الجنائي']],
  ['الاحوال الشخصية', ['الاحوال الشخصية', 'الاسرة']],
  ['القانون المدني', ['المدني']],
  ['القانون التجاري', ['التجاري', 'الشركات']],
  ['قانون العمل', ['العمل']],
  ['قانون الاثبات', ['الاثبات']],
];
export function canonicalLawName(value: string) {
  const words = lawWords(value).replace(/^(?:القانون|قانون)\s+/, '').trim();
  return lawAliases.find(([, aliases]) => aliases.includes(words))?.[0] ?? words;
}
function lawTokens(value: string) {
  return new Set(canonicalLawName(value).split(/\s+/).filter(t => t && !['قانون', 'القانون', 'و'].includes(t)));
}
export function lawMatchScore(a: string, b: string) {
  const left = canonicalLawName(a), right = canonicalLawName(b);
  if (!left || !right) return 0;
  if (left === right) return 1;
  const ta = lawTokens(a), tb = lawTokens(b);
  const common = [...ta].filter(t => tb.has(t)).length;
  return ta.size + tb.size ? 2 * common / (ta.size + tb.size) : 0;
}
export function isLawMatch(a: string, b: string) {
  if (lawMatchScore(a, b) > 0.5) return true;
  const ta = lawTokens(a), tb = lawTokens(b);
  return ['المرافعات', 'العقوبات'].some(t => ta.has(t) && tb.has(t));
}
/** Prefer exact canonical names over fuzzy candidates with the same article number. */
export function findMatchingArticle<T extends StoredLegalArticle>(articles: T[], request: {number: string; law: string}): T | undefined {
  return articles.filter(a => normalizeArticleNumber(a.article_number) === request.number && isLawMatch(a.law_name, request.law))
    .sort((a, b) => lawMatchScore(b.law_name, request.law) - lawMatchScore(a.law_name, request.law))[0];
}
export function renderStoredArticle(article: StoredLegalArticle, citation?: string | null) {
  const warning = article.status !== 'سارية' ? `\nتنبيه: هذه المادة ${article.status}${article.superseded_by ? ' ولها مادة بديلة مرتبطة بالمكتبة' : ''}.` : '';
  return `**المادة ${article.article_number} من ${article.law_name} — موثّق**\n\n«${article.literal_text}»\n\nالمصدر: ${citation || article.law_name}${article.issue_date ? `؛ تاريخ الإصدار: ${article.issue_date}` : '؛ تاريخ الإصدار غير متوفر'}.${warning}`;
}
export interface RejectedCitation { article_number: string | null; law_name: string | null; rejected_text: string; reason: string }
function citationLines(answer: string) {
  const lines: string[] = []; let current = ''; let quote = '';
  for (const c of answer) {
    if (!quote && (c === '«' || c === '"')) quote = c === '«' ? '»' : '"';
    else if (c === quote) quote = '';
    if (c === '\n' && !quote) { lines.push(current); current = ''; }
    else current += c;
  }
  lines.push(current); return lines;
}
/** Fail closed: an attributed article is replaced as a whole, never endorsed by its number alone. */
export function verifyStoredCitations(answer: string, articles: StoredLegalArticle[]) {
  const rejected: RejectedCitation[] = [];
  const verified = new Set<string>();
  let text = citationLines(answer).map(line => {
    const claims = extractArticleRequests(line);
    if (!claims.length) {
      if (/(?:المادة|مادة)\s*\(?\s*[0-9٠-٩۰-۹]+/.test(line)) {
        rejected.push({ article_number: null, law_name: null, rejected_text: line, reason: 'إحالة بلا اسم قانون قابل للتحقق' });
        return 'غير موثّق: حُذفت إحالة إلى مادة لم يمكن مطابقتها باسم قانونها.';
      }
      return line;
    }
    const matched: StoredLegalArticle[] = [];
    for (const claim of claims) {
      const a = findMatchingArticle(articles, claim);
      if (!a) {
        rejected.push({ article_number: claim.number, law_name: claim.law, rejected_text: line, reason: 'المادة غير موجودة في المكتبة' });
      } else {
        matched.push(a); verified.add(a.id);
        const quotes = [...line.matchAll(/«([\s\S]*?)»|"([^"\n]+)"/g)].map(m => m[1] ?? m[2] ?? '');
        if (!quotes.length || quotes.some(q => q !== a.literal_text)) rejected.push({article_number: claim.number,law_name: claim.law,rejected_text: line,reason:'استبدال الإحالة أو الاقتباس بالنص الحرفي'});
      }
    }
    return matched.length ? matched.map(a => renderStoredArticle(a)).join('\n\n') : 'غير موثّق: لا تتوفر المادة المشار إليها في المكتبة؛ حُذفت نسبتها إلى قانون بعينه.';
  }).join('\n');
  // Quotations outside attributed lines must also match the library literally.
  text = text.replace(/«([\s\S]*?)»|"([^"\n]+)"/g, (full: string, a: string | undefined, b: string | undefined) => {
    const q = a ?? b ?? '';
    const match = articles.find(article => article.literal_text === q);
    if (match) { verified.add(match.id); return full; }
    rejected.push({article_number:null,law_name:null,rejected_text:q,reason:'اقتباس لا يطابق النص المخزن'});
    return '[غير موثّق: حُذف اقتباس غير مطابق للمكتبة]';
  });
  return { text, rejected, verified: [...verified] };
}
