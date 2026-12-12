import { getPortableSupabaseAdmin } from './server-env.server';
import { extractArticleRequests, normalizeLawName, renderStoredArticle, verifyStoredCitations, type StoredLegalArticle } from './legal-articles';
export async function loadArticleAndNotebookContext(query:string) {
 const db=await getPortableSupabaseAdmin();
 if(!db) throw new Error('تعذر الاتصال بالمكتبة للتحقق من المواد.');
 const requests=extractArticleRequests(query);
 if(requests.length) {
  const rows=await db.from('legal_articles').select('*,knowledge_sources!source_id(source_citation,indexed,notebook_id,legal_notebooks(enabled))').in('article_number',requests.map(r=>r.number)).limit(200);
  if(rows.error)throw new Error('تعذر جلب المادة مباشرة من المكتبة.');
  const matches= requests.map(r=> rows.data.find(a=>a.article_number===r.number && normalizeLawName(a.law_name)===normalizeLawName(r.law) && a.knowledge_sources?.indexed && (!a.knowledge_sources.legal_notebooks || a.knowledge_sources.legal_notebooks.enabled)));
  const directAnswer=matches.map(a=>a ? renderStoredArticle(a,a.knowledge_sources?.source_citation) : 'غير موثّق: لا تتوفر المادة المطلوبة في المكتبة؛ لا يمكن عرض نص أو نسبة حكم إلى قانون دون مصدر.').join('\n\n');
  const rejections=requests.filter((_,i)=>!matches[i]).map(r=>({article_number:r.number,law_name:r.law,rejected_text:query,reason:'طلب مباشر لمادة ناقصة في المكتبة'}));
  if(rejections.length) {const logged=await db.from('citation_rejections').insert(rejections);if(logged.error)throw new Error('تعذر تسجيل المادة الناقصة.');}
  return {directAnswer,context:'',articles:matches.filter((a):a is NonNullable<typeof a>=>Boolean(a)),notebookName:''};
 }
 const notebooks=await db.from('legal_notebooks').select('id,name,description,category').eq('enabled',true).limit(200);
 if(notebooks.error)throw new Error('تعذر تحديد الدفتر المناسب.');
 const tokens=normalizeLawName(query).split(/\s+/).filter(t=>t.length>2);
 const ranked=notebooks.data.map(n=>({n,score:tokens.reduce((score,t)=>score+(normalizeLawName(`${n.name} ${n.description} ${n.category}`).includes(t)?1:0),0)})).filter(n=>n.score>0).sort((a,b)=>b.score-a.score);
 const preferred=ranked[0]?.n;
 if(!preferred)return {directAnswer:null,context:'',articles:[] as StoredLegalArticle[],notebookName:''};
 const sourceRows=await db.from('knowledge_sources').select('id,title,content,source_citation,is_official').eq('notebook_id',preferred.id).eq('indexed',true).limit(50);
 if(sourceRows.error)throw new Error('تعذر البحث في الدفتر.');
 const ids=sourceRows.data.map(s=>s.id);
 if(!ids.length)return {directAnswer:null,context:'',articles:[] as StoredLegalArticle[],notebookName:preferred.name};
 // Search the preferred notebook first with the same stored chunks, before the global hybrid library.
 const {data:chunks,error}=await db.from('knowledge_chunks').select('source_id,content,article_number').in('source_id',ids).textSearch('tsv',query,{type:'websearch',config:'simple'}).limit(8);
 if(error)throw new Error('تعذر البحث في مقاطع الدفتر.');
 const numbers=(chunks ?? []).map(c=>c.article_number).filter((n):n is string=>Boolean(n));
 const articles=numbers.length ? await db.from('legal_articles').select('*').in('source_id',ids).in('article_number',numbers).limit(30) : {data:[] as StoredLegalArticle[],error:null};
 if(articles.error)throw new Error('تعذر قراءة مواد الدفتر.');
 const context=`الدفتر ذو الأولوية: ${preferred.name}. ابحث في أدلته أولاً ثم بقية المكتبة.\n`+(chunks ?? []).map(c=>{const s=sourceRows.data.find(s=>s.id===c.source_id);return `المصدر: ${s?.source_citation || s?.title} (${s?.is_official ? 'رسمي بحسب تصنيف المشرف':'غير رسمي'})\n${c.content}`;}).join('\n\n');
 return {directAnswer:null,context,articles:articles.data ?? [],notebookName:preferred.name};
}
export async function finalizeGroundedAnswer(answer:string) {
 const db=await getPortableSupabaseAdmin();if(!db)throw new Error('تعذر التحقق من الإجابة؛ لم تُعرض اقتباسات غير موثقة.');
 const numbers=[...answer.matchAll(/(?:المادة|مادة)\s*\(?\s*([0-9٠-٩]+(?:\s*مكرر)?)/g)].map(m=>(m[1] ?? '').replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))));
 let articles:StoredLegalArticle[]=[];
 if(numbers.length) {
  const res=await db.from('legal_articles').select('*,knowledge_sources!source_id(indexed,legal_notebooks(enabled))').in('article_number',numbers).limit(300);
  if(res.error)throw new Error('تعذر مطابقة المواد.');
  articles=res.data.filter(a=>a.knowledge_sources?.indexed && (!a.knowledge_sources.legal_notebooks || a.knowledge_sources.legal_notebooks.enabled));
 }
 const verified=verifyStoredCitations(answer,articles);
 if(verified.rejected.length) {const r=await db.from('citation_rejections').insert(verified.rejected);if(r.error)throw new Error('تعذر تسجيل التحقق؛ أُوقفت الإجابة.');}
 return verified.text;
}
