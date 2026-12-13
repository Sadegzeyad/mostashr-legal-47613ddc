import { beforeEach, describe, expect, it, vi } from 'vitest';
import { canonicalLawName, extractArticleRequests, findMatchingArticle, isLawMatch, lawMatchScore, verifyStoredCitations, type StoredLegalArticle } from '@/lib/legal-articles';
const mocks = vi.hoisted(() => ({ admin: vi.fn(), from: vi.fn(), insert: vi.fn() }));
vi.mock('@/lib/server-env.server', () => ({ getPortableSupabaseAdmin: mocks.admin }));
import { finalizeGroundedAnswer, loadArticleAndNotebookContext } from '@/lib/legal-grounding.server';

const article: StoredLegalArticle = {
  id: 'article-86', source_id: 'source', article_number: '86', law_name: 'قانون المرافعات والتنفيذ المدني.doc',
  literal_text: 'نص اختباري حرفي للمادة.\nسطر ثانٍ محفوظ.', part_title: null, chapter_title: null,
  issue_date: null, status: 'سارية', superseded_by: null, position: 86,
};
const queries = [
  'نص المادة 86 من المرافعات',
  'المادة 86 من قانون المرافعات والتنفيذ المدني اليمني رقم (40) لسنة 2002م وتعديلاته',
  'المادة 86 من قانون المرافعات واشرحها',
];
beforeEach(() => {
  vi.clearAllMocks();
  mocks.admin.mockResolvedValue({ from: mocks.from });
  mocks.insert.mockResolvedValue({ error: null });
  mocks.from.mockImplementation((table: string) => {
    if (table === 'citation_rejections') return { insert: mocks.insert };
    return { select: () => ({ in: () => ({ limit: async () => ({ data: [{ ...article, knowledge_sources: { indexed: true, legal_notebooks: { enabled: true }, source_citation: 'مصدر اختباري' } }], error: null }) }) }) };
  });
});
describe('استخراج المواد والمطابقة القانونية المرنة', () => {
  it.each(queries)('يستخرج اسم القانون دون ابتلاع الأفعال: %s', query => {
    const requests = extractArticleRequests(query);
    expect(requests).toHaveLength(1);
    expect(requests[0]?.number).toBe('86');
    expect(canonicalLawName(requests[0]?.law ?? '')).toBe('المرافعات والتنفيذ المدني');
    expect(requests[0]?.law).not.toContain('واشرحها');
  });
  it.each(['مادة ٨٦ المرافعات', 'المادة 86 في المرافعات', 'المادة (۸۶) من المرافعات'])('يدعم الصيغ والأرقام: %s', query => {
    expect(extractArticleRequests(query)).toEqual([{ number: '86', law: 'المرافعات' }]);
  });
  it('يدعم مكرر وطلبات متعددة', () => {
    expect(extractArticleRequests('المادة ١٢ مكرر من العمل وبين حكمها، والمادة 86 من المرافعات')).toEqual([
      { number: '12 مكرر', law: 'العمل' }, { number: '86', law: 'المرافعات' },
    ]);
  });
  it.each([
    ['المرافعات المدنية', 'المرافعات والتنفيذ المدني'], ['الجنائي', 'الجرائم والعقوبات'],
    ['العقوبات', 'الجرائم والعقوبات'], ['الأسرة', 'الأحوال الشخصية'],
    ['المدني', 'القانون المدني'], ['الشركات', 'القانون التجاري'], ['العمل', 'قانون العمل'], ['الإثبات', 'قانون الإثبات'],
  ])('يطابق المرادفات %s', (a, b) => expect(isLawMatch(a, b)).toBe(true));
  it('يجرد أرقام التشريع والسنة والتشكيل والبلد', () => {
    expect(canonicalLawName('قرار جمهوري رقم ٤٠ لسنة ٢٠٠٢م قانون المُرافعات والتنفيذ المدني الجمهورية اليمنية وتعديلاته'))
      .toBe('المرافعات والتنفيذ المدني');
  });
  it('يطبق Dice أكبر من 50% وليس مساوياً لها', () => {
    expect(lawMatchScore('حماية حقوق المستهلك', 'حماية حقوق المستهلك الالكتروني')).toBeCloseTo(6 / 7);
    expect(isLawMatch('حماية حقوق المستهلك', 'حماية حقوق المستهلك الالكتروني')).toBe(true);
    expect(lawMatchScore('حماية البيئة', 'حماية المستهلك')).toBe(0.5);
    expect(isLawMatch('حماية البيئة', 'حماية المستهلك')).toBe(false);
  });
  it('يدعم الكلمة المحورية ولا يطابق قوانين مختلفة', () => {
    expect(isLawMatch('المرافعات نص تجريبي طويل اضافي', 'المرافعات اجراءات اخرى عديدة')).toBe(true);
    expect(isLawMatch('المرافعات', 'العقوبات')).toBe(false);
    expect(isLawMatch('قانون', 'القانون')).toBe(false);
    expect(findMatchingArticle([article], { number: '87', law: 'المرافعات' })).toBeUndefined();
  });
  it('يفضل التطابق المعياري على التقريبي', () => {
    expect(findMatchingArticle([{ ...article, id: 'fuzzy', law_name: 'المرافعات نص اضافي' }, article], { number: '86', law: 'المرافعات' })?.id).toBe(article.id);
  });
});
describe('الاسترجاع المباشر والتحقق الحرفي', () => {
  it.each(queries)('يعيد النص مباشرة دون تسجيل رفض: %s', async query => {
    const result = await loadArticleAndNotebookContext(query);
    expect(result.directAnswer).toContain(`«${article.literal_text}»`);
    expect(result.articles.map(a => a.id)).toEqual([article.id]);
    expect(mocks.from).toHaveBeenCalledTimes(1);
    expect(mocks.insert).not.toHaveBeenCalled();
  });
  it.each(queries)('لا يرفض اقتباساً حرفياً بسبب اسم القانون: %s', query => {
    const result = verifyStoredCitations(`${query}: «${article.literal_text}»`, [article]);
    expect(result.rejected).toEqual([]);
    expect(result.verified).toEqual([article.id]);
    expect(result.text).toContain(`«${article.literal_text}»`);
  });
  it('يرفض النص المحرف ويستبدله بالنص المخزن', () => {
    const result = verifyStoredCitations('المادة 86 من المرافعات: «نص مختلف»', [article]);
    expect(result.rejected).toHaveLength(1);
    expect(result.text).toContain(`«${article.literal_text}»`);
    expect(result.text).not.toContain('«نص مختلف»');
  });
  it('يقبل النص الحرفي متعدد الأسطر بين علامتي تنصيص', () => {
    expect(verifyStoredCitations(`المادة 86 من المرافعات: "${article.literal_text}"`, [article]).rejected).toEqual([]);
  });
  it('يرفض القانون الخطأ ولو تطابق الرقم', () => {
    const result = verifyStoredCitations(`المادة 86 من العقوبات: «${article.literal_text}»`, [article]);
    expect(result.verified).toEqual([]);
    expect(result.rejected[0]?.reason).toBe('المادة غير موجودة في المكتبة');
  });
  it('لا يسترجع مادة من دفتر معطل', async () => {
    mocks.from.mockImplementation((table: string) => table === 'citation_rejections' ? { insert: mocks.insert } : { select: () => ({ in: () => ({ limit: async () => ({ data: [{ ...article, knowledge_sources: { indexed: true, legal_notebooks: { enabled: false } } }], error: null }) }) }) });
    const result = await loadArticleAndNotebookContext(queries[0] ?? '');
    expect(result.articles).toEqual([]);
    expect(result.directAnswer).toContain('غير موثّق');
  });
  it('يستخدم المطابقة نفسها عند الإنهاء ويدعم الرقم المشرقي', async () => {
    const answer = await finalizeGroundedAnswer(`المادة ٨٦ من قانون المرافعات والتنفيذ المدني اليمني رقم (40) لسنة 2002م وتعديلاته: «${article.literal_text}»`);
    expect(answer).toContain(`«${article.literal_text}»`);
    expect(mocks.insert).not.toHaveBeenCalled();
  });
});