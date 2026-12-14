import { getPortableSupabaseAdmin } from './server-env.server';
import { normalizeArticleNumber, renderStoredArticle, verifyStoredCitations, type StoredLegalArticle } from './legal-articles';
import { retrieveLegalEngine, articleCitation, type LegalEngineBundle } from './legal-engine.server';
export async function loadArticleAndNotebookContext(query:string,history:Array<{role:string;content:string}>=[]) {
 const bundle=await retrieveLegalEngine(query,history);
 return {directAnswer:bundle.directAnswer,context:bundle.contextBlock,articles:bundle.articles,notebookName:'',bundle};
}
export async function finalizeLegalAnswer(answer:string,bundle?:LegalEngineBundle) {
 const db=await getPortableSupabaseAdmin();if(!db)throw new Error('تعذر التحقق من الإجابة.');
 const markerIds=new Set<string>();const corrections:Array<{article_number:string|null;law_name:string|null;rejected_text:string;reason:string}>=[];
 let text=answer.replace(/\[م([0-9٠-٩۰-۹]+)\]/g,(full:string,n:string)=>{const a=bundle?.articles[Number(normalizeArticleNumber(n))-1];if(!a){corrections.push({article_number:null,law_name:null,rejected_text:full,reason:'معرّف مصدر غير موجود في سياق الإجابة'});return full+' ⚠️ غير مفهرسة في المكتبة';}markerIds.add(a.id);return `المادة ${a.article_number} من ${a.law_name}`;});
 const numbers=[...text.matchAll(/(?:الماد[ةه]|ماد[ةه])\s*\(?\s*([0-9٠-٩۰-۹]+(?:\s*مكرر)?)/g)].map(m=>normalizeArticleNumber(m[1] ?? ''));
 let articles:StoredLegalArticle[]=[];
 if(numbers.length){const res=await db.from('legal_articles').select('*,knowledge_sources!source_id(indexed,legal_notebooks(enabled))').in('article_number',numbers).limit(300);if(res.error)throw new Error('تعذر مطابقة المواد.');articles=res.data.filter(a=>a.knowledge_sources?.indexed && (!a.knowledge_sources.legal_notebooks || a.knowledge_sources.legal_notebooks.enabled));}
 const checked=verifyStoredCitations(text,articles);text=checked.text;
 const required=bundle?.articles.filter(a=>bundle.requestedIds.includes(a.id)) ?? [];
 for(const a of required)if(!text.includes(a.literal_text))text+=`\n\n${renderStoredArticle(a)}`;
 if(required.length){text=text.replace(/[^\n.!؟]*(?:لم أجد النص|لم اجد النص|أرسل صورة المادة|ارسل صورة المادة)[^\n.!؟]*[.!؟]?/g,full=>{corrections.push({article_number:null,law_name:null,rejected_text:full,reason:'اعتذار عن نص موجود ضمن المواد المطلوبة'});return '';});}
 const rejected=[...corrections,...checked.rejected];if(rejected.length){const r=await db.from('citation_rejections').insert(rejected);if(r.error)throw new Error('تعذر تسجيل نتائج التحقق.');}
 const ids=[...new Set([...checked.verified,...required.map(a=>a.id),...markerIds])].filter(id=>articles.some(a=>a.id===id)||required.some(a=>a.id===id));
 return {text,verifiedArticleIds:ids,citations:[...articles,...required].filter((a,i,all)=>ids.includes(a.id)&&all.findIndex(b=>b.id===a.id)===i).map(articleCitation)};
}
export async function finalizeGroundedAnswer(answer:string,bundle?:LegalEngineBundle){return (await finalizeLegalAnswer(answer,bundle)).text;}
export async function finalizeCourtAnswer(answer:string,bundle:LegalEngineBundle){const r=await finalizeLegalAnswer(answer,bundle);return {sanitizedText:r.text,verifiedCitations:r.citations};}
