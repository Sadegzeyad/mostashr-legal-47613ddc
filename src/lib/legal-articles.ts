import { normalizeArabicLegal, normalizeLegalDigits } from './legal-normalization';
export interface StoredLegalArticle {
  id: string; source_id: string; article_number: string; literal_text: string; law_name: string;
  part_title: string | null; chapter_title: string | null; issue_date: string | null;
  status: string; superseded_by: string | null; position: number;
}
export function normalizeArticleNumber(value: string) {
  return normalizeLegalDigits(value).replace(/\s*(مكرر)/g,' $1').replace(/\s+/g,' ').trim();
}
export function normalizeLawName(value: string) {
  return normalizeArabicLegal(value).replace(/الجمهوريه\s+اليمنيه|اليمنيه|اليمني/g,'').replace(/\s+/g,' ').trim();
}
export function extractArticleRequests(text: string) {
  const matches = [...text.matchAll(/(?:الماد[ةه]|ماد[ةه])\s*\(?\s*([0-9٠-٩۰-۹]+(?:\s*مكرر)?)\s*\)?\s+(?:(?:من|في)\s+)?([^\n«»".:،؟؛]+?)(?=\s+(?:و?الماد[ةه]|و?ماد[ةه])\s*\(?\s*[0-9٠-٩۰-۹]|[«»".:،؟؛\n]|$)/g)];
  return matches.map(m => ({ number: normalizeArticleNumber(m[1] ?? ''), law: cleanLawSuffix(m[2] ?? '') })).filter(r => canonicalLawName(r.law).length > 0);
}
function cleanLawSuffix(value: string) {
  return value.replace(/[*_`]/g, '').split(/\s+(?:و?اشرح(?:ها|ه)?|و?شرحها|و?اذكر|و?وضح|و?فسر|و?بي[ّ]?ن\s+حكمها|و?ما\s+(?:نصها|معناها)|وفقا[ً]?\s+لـ?|النافذ|الساري|و?تعديلاته|تنص\s+على|على\s+أن|على\s+ان|وتنص|تقرر|توضح|—|–)/u)[0]?.trim().replace(/\s+و$/, '') ?? '';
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
  return lawAliases.find(([, aliases]) => aliases.some(alias => normalizeLawName(alias) === words))?.[0] ?? words;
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
/** Verify attributed statute quotes locally; ordinary quotations and analysis are not erased. */
export function verifyStoredCitations(answer: string, articles: StoredLegalArticle[]) {
 const rejected: RejectedCitation[]=[]; const verified=new Set<string>();
 const text=citationLines(answer).map(line=>{
  const claims=extractArticleRequests(line);
  if(!claims.length) {
   if(/(?:الماد[ةه]|ماد[ةه])\s*\(?\s*[0-9٠-٩۰-۹]+/.test(line)) {
    rejected.push({article_number:null,law_name:null,rejected_text:line,reason:'إحالة بلا اسم قانون قابل للتحقق'});
    return line+' ⚠️ غير مفهرسة في المكتبة';
   }
   return line;
  }
  let result=line;
  for(const claim of claims) {
   const a=findMatchingArticle(articles,claim);
   if(!a) {
    rejected.push({article_number:claim.number,law_name:claim.law,rejected_text:line,reason:'المادة غير موجودة في المكتبة'});
    result=result.replace(/((?:الماد[ةه]|ماد[ةه])\s*\(?\s*[0-9٠-٩۰-۹]+(?:\s*مكرر)?\s*\)?)/, '$1 ⚠️ غير مفهرسة في المكتبة');
    continue;
   }
   verified.add(a.id);
   // A quote belongs to the statute only if introduced as its text, never a quoted heading/example.
   result=result.replace(/((?:[:：]|تنص\s+على|نصها|نص\s+المادة)\s*)(?:«([\s\S]*?)»|"([^"]+)")/g,(full:string,prefix:string,q:string,r:string)=>{
    if((q ?? r)===a.literal_text)return full;
    rejected.push({article_number:claim.number,law_name:claim.law,rejected_text:q ?? r,reason:'اقتباس المادة لا يطابق النص المخزن؛ استُبدل بالنص الحرفي'});
    return prefix+'«'+a.literal_text+'»';
   });
  }
  return result;
 }).join('\n');
 return {text,rejected,verified:[...verified]};
}
