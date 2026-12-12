export interface StoredLegalArticle {
  id: string; source_id: string; article_number: string; literal_text: string; law_name: string;
  part_title: string | null; chapter_title: string | null; issue_date: string | null;
  status: string; superseded_by: string | null; position: number;
}
export function normalizeArticleNumber(value: string) {
  return value.replace(/[٠-٩]/g, c => String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).replace(/\s+/g, ' ').trim();
}
export function normalizeLawName(value: string) {
  return value.replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/[\u064B-\u065F]/g,'').replace(/(?:اليمني|اليمنية)/g,'').replace(/\s+/g,' ').trim();
}
export function extractArticleRequests(text: string) {
  const matches = [...text.matchAll(/(?:المادة|مادة)\s*\(?\s*([0-9٠-٩]+(?:\s*مكرر)?)\s*\)?\s*(?:من\s+)?(?:قانون|القانون)\s+([^\n«»".:،؟]+?)(?=[«»".:،؟\n]|$)/g)];
  return matches.map(m => ({ number: normalizeArticleNumber(m[1] ?? ''), law: `قانون ${(m[2] ?? '').trim()}` }));
}
export function renderStoredArticle(article: StoredLegalArticle, citation?: string | null) {
  const warning = article.status !== 'سارية' ? `\nتنبيه: هذه المادة ${article.status}${article.superseded_by ? ' ولها مادة بديلة مرتبطة بالمكتبة' : ''}.` : '';
  return `**المادة ${article.article_number} من ${article.law_name} — موثّق**\n\n«${article.literal_text}»\n\nالمصدر: ${citation || article.law_name}${article.issue_date ? `؛ تاريخ الإصدار: ${article.issue_date}` : '؛ تاريخ الإصدار غير متوفر'}.${warning}`;
}
export interface RejectedCitation { article_number: string | null; law_name: string | null; rejected_text: string; reason: string }
/** Fail closed: an attributed article is replaced as a whole, never endorsed by its number alone. */
export function verifyStoredCitations(answer: string, articles: StoredLegalArticle[]) {
  const rejected: RejectedCitation[] = [];
  const verified = new Set<string>();
  let text = answer.split(/\n/).map(line => {
    const claims = extractArticleRequests(line);
    if (!claims.length) {
      if (/(?:المادة|مادة)\s*\(?\s*[0-9٠-٩]+/.test(line)) {
        rejected.push({ article_number: null, law_name: null, rejected_text: line, reason: 'إحالة بلا اسم قانون قابل للتحقق' });
        return 'غير موثّق: حُذفت إحالة إلى مادة لم يمكن مطابقتها باسم قانونها.';
      }
      return line;
    }
    const matched: StoredLegalArticle[] = [];
    for (const claim of claims) {
      const a = articles.find(a => a.article_number === claim.number && normalizeLawName(a.law_name) === normalizeLawName(claim.law));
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
