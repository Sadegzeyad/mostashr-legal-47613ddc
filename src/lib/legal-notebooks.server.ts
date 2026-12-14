import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { z } from 'zod';
import { getPortableSupabaseAdmin } from './server-env.server';
import { normalizeArticleNumber } from './legal-articles';
interface NotebookInput {card?:import('./legal-card-schema').LegalCardInput;action:string;id?:string;notebookId?:string;name:string;description:string;category:string;enabled:boolean;summary:string;glossary:string;faq:string;articleIndex:string;content:string;url:string;authority:string;official:boolean;issueDate?:string;articleNumber:string;part:string;chapter:string;status:string;supersededBy:string|null}
export async function fetchLegalPage(raw:string) {
 const url=new URL(raw);
 // No internal addresses, non-standard ports, credentials or redirects: prevents SSRF.
 if(url.protocol!=='https:' || url.username || url.password || (url.port && url.port!=='443') || !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(url.hostname) || /(^|\.)(localhost|local|internal|test|invalid)$/.test(url.hostname)) throw new Error('الرابط يجب أن يكون صفحة HTTPS عامة.');
 const {resolve}=await import('node:dns/promises');
 const ips=[...await resolve(url.hostname,'A').catch(()=>[]),...await resolve(url.hostname,'AAAA').catch(()=>[])];
 if(!ips.length || ips.some(ip=> /^(?:0\.|10\.|127\.|169\.254\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.|224\.|240\.|::|fe80:|fc|fd|::ffff:)/i.test(ip))) throw new Error('هذا العنوان غير مسموح لأسباب أمنية.');
 const res=await fetch(url.href,{redirect:'error',signal:AbortSignal.timeout(20000),headers:{Accept:'text/html,text/plain'}});
 if(!res.ok) throw new Error(`تعذر جلب الصفحة (${res.status}).`);
 if(!/text\/(html|plain)/i.test(res.headers.get('content-type') ?? '')) throw new Error('الرابط ليس صفحة نصية؛ ارفع الملف بدلاً منه.');
 if(Number(res.headers.get('content-length') ?? '0')>2000000) throw new Error('الصفحة أكبر من الحد المسموح.');
 const reader=res.body?.getReader(); if(!reader) throw new Error('الصفحة فارغة.');
 let size=0;let html='';const decoder=new TextDecoder();
 try {for(;;){const chunk=await reader.read();if(chunk.done)break;size+=chunk.value.byteLength;if(size>2000000){await reader.cancel();throw new Error('الصفحة أكبر من الحد المسموح.');}html+=decoder.decode(chunk.value,{stream:true});}} finally {reader.releaseLock();}
 const title=html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.replace(/<[^>]+>/g,'').trim() ?? url.hostname;
 const content=html.replace(/<(script|style|nav|header|footer)\b[^>]*>[\s\S]*?<\/\1>/gi,'').replace(/<\/(?:p|div|h[1-6]|li|section)>|<br\s*\/?\s*>/gi,'\n').replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#(\d+);/g,(_,n:string)=>String.fromCodePoint(Math.min(Number(n),0x10ffff))).replace(/\n[ \t]*\n(?:[ \t]*\n)+/g,'\n\n').trim();
 if(content.length<40) throw new Error('لم تُستخرج نصوص كافية؛ قد تتطلب الصفحة تسجيل الدخول أو تشغيل محتواها.');
 return {title,content};
}
export async function manageNotebookServer(d:NotebookInput,db:SupabaseClient<Database>) {
 let message='';
 if(d.action==='card'){if(!d.id || !d.card)throw new Error('اختر المادة وأكمل البطاقة.');const {saveLegalCard}=await import('./legal-index-worker.server');await saveLegalCard(d.id,d.card,db);message='حُفظت بطاقة المعنى دون تغيير النص الحرفي؛ التضمين في الطابور.';}
 if(d.action==='process'){const {processLegalIndexBatch}=await import('./legal-index-worker.server');message=await processLegalIndexBatch();}
 if(d.action==='retry'){if(!d.id)throw new Error('اختر المهمة.');const r=await db.from('legal_index_jobs').update({status:'pending',error:null,attempts:0,next_attempt_at:new Date().toISOString(),locked_until:null}).eq('id',d.id).in('status',['failed','blocked']);if(r.error)throw new Error('تعذر إعادة المهمة.');message='أُعيدت المهمة إلى الطابور. المهام ذات النتيجة المجهولة تحتاج مراجعة ولا تعاد تلقائياً.';}

 if(d.action==='save') {
  if(!d.name) throw new Error('أدخل اسم الدفتر.');
  const payload={name:d.name,description:d.description,category:d.category,enabled:d.enabled,summary:d.summary,glossary:d.glossary,faq:d.faq,article_index:d.articleIndex,updated_at:new Date().toISOString()};
  const r=d.id ? await db.from('legal_notebooks').update(payload).eq('id',d.id) : await db.from('legal_notebooks').insert(payload);
  if(r.error)throw new Error('تعذر حفظ الدفتر.');message='تم حفظ الدفتر.';
 }
 if(d.action==='delete' && d.id) {const r=await db.from('legal_notebooks').delete().eq('id',d.id);if(r.error)throw new Error('تعذر حذف الدفتر.');message='تم حذف الدفتر مع إبقاء مصادره بالمكتبة.';}
 if(d.action==='article') {
  if(!d.id || !d.articleNumber || !d.content.trim()) throw new Error('رقم المادة ونصها مطلوبان.');
  if(d.supersededBy===d.id) throw new Error('لا يمكن للمادة أن تحل محل نفسها.');
  const r=await db.from('legal_articles').update({article_number:normalizeArticleNumber(d.articleNumber),literal_text:d.content,part_title:d.part || null,chapter_title:d.chapter || null,status:d.status,superseded_by:d.supersededBy,manually_edited:true,updated_at:new Date().toISOString()}).eq('id',d.id);
  if(r.error)throw new Error('تعذر حفظ المادة؛ تحقق من عدم تكرار رقمها.');message='تم حفظ التصحيح اليدوي.';
 }
 if(d.action==='reparse' && d.id) {
  const clear=await db.from('legal_articles').update({manually_edited:false}).eq('source_id',d.id);if(clear.error)throw new Error('تعذر إعادة التقسيم.');
  const source=await db.from('knowledge_sources').select('content').eq('id',d.id).single();if(source.error)throw new Error('المصدر غير موجود.');
  const r=await db.from('knowledge_sources').update({content:source.data.content}).eq('id',d.id);if(r.error)throw new Error('تعذر إعادة التقسيم.');message='أُعيد التقسيم الآلي.';
 }
 if(d.action==='source' || d.action==='refetch') {
  let content=d.content;let title=d.name;let url=d.url;let notebookId=d.notebookId;let authority=d.authority;let official=d.official;
  if(d.action==='refetch') {
   if(!d.id)throw new Error('اختر المصدر.');
   const row=await db.from('knowledge_sources').select('source_url,notebook_id,source_authority,is_official').eq('id',d.id).single();
   if(row.error || !row.data.source_url)throw new Error('المصدر لا يحتوي على رابط.');
   url=row.data.source_url;notebookId=row.data.notebook_id ?? undefined;authority=row.data.source_authority ?? '';official=row.data.is_official;
  }
  if(!notebookId)throw new Error('اختر الدفتر.');
  if(url) {const page=await fetchLegalPage(url);content=page.content;title=title || page.title;}
  if(!title || content.trim().length<40)throw new Error('عنوان المصدر ونص مقروء مطلوبان؛ الملف المصور يحتاج استخراجاً بصرياً.');
  const payload={title,content,notebook_id:notebookId,category:d.category || null,indexed:true,source_type:'legal_notebook',source_url:url || null,source_authority:authority || null,is_official:official,fetched_at:url ? new Date().toISOString():null,source_citation:[authority,title,url].filter(Boolean).join(' — '),verification_status:'unverified',...(d.issueDate ? {effective_date:d.issueDate}:{})};
  const r=d.action==='refetch' && d.id ? await db.from('knowledge_sources').update(payload).eq('id',d.id).select('id').single() : await db.from('knowledge_sources').insert(payload).select('id').single();
  if(r.error)throw new Error('تعذر حفظ المصدر.');
  message='تم حفظ المصدر ومواده؛ بطاقات المعنى والتضمين في الطابور. استخدم معالجة دفعة من لوحة الحالة.';
  // New sources regenerate derived notebook content; failures remain explicit and retryable.
  try {await regenerateNotebook(notebookId,db);message+=' تم تحديث محتوى الدفتر.';}catch{message+=' تعذر توليد ملخص الدفتر؛ استخدم إعادة التوليد.';}
 }
 if(d.action==='generate') {if(!d.id)throw new Error('اختر الدفتر.');await regenerateNotebook(d.id,db);message='تم توليد الملخص والمسرد والأسئلة والفهرس.';}
 const notebooks=await db.from('legal_notebooks').select('*,knowledge_sources(count)').order('updated_at',{ascending:false});
 if(notebooks.error)throw new Error('تعذر تحميل الدفاتر.');
 const sources=await db.from('knowledge_sources').select('id,title,notebook_id,source_url,source_authority,is_official,fetched_at,effective_date').order('updated_at',{ascending:false}).limit(200);
 const articles=await db.from('legal_articles').select('*').order('position').limit(5000);
 const cards=await db.from('legal_article_cards').select('article_id,topic,taxonomy,plain_summary,keywords,synonyms,sample_questions,related_articles,legal_effect,conditions,exceptions,enrichment_hash,enriched_at,enrichment_model,manually_edited,embedding_model,search_text').limit(5000);
 const jobs=await db.from('legal_index_jobs').select('*').eq('kind','enrich').order('updated_at',{ascending:false}).limit(100);
 const admin=await getPortableSupabaseAdmin();if(!admin)throw new Error('تعذر قراءة حالة الفهرسة.');
 const indexStatus=await admin.rpc('legal_source_index_status');
 if(cards.error || jobs.error || indexStatus.error)throw new Error('تعذر تحميل البطاقات أو حالة الطابور.');
 const rejections=await db.from('citation_rejections').select('*').order('created_at',{ascending:false}).limit(100);
 if(sources.error || articles.error || rejections.error)throw new Error('تعذر تحميل المصادر أو سجل التحقق.');
 return {cards:cards.data ?? [],jobs:jobs.data ?? [],indexStatus:indexStatus.data ?? [],message,notebooks:notebooks.data ?? [],sources:sources.data ?? [],articles:articles.data ?? [],rejections:rejections.data ?? []};
}
async function regenerateNotebook(id:string,db:SupabaseClient<Database>) {
 const notebook=await db.from('legal_notebooks').select('name,description').eq('id',id).single();
 const sources=await db.from('knowledge_sources').select('id,title,content').eq('notebook_id',id).limit(50);
 if(notebook.error || sources.error || !sources.data.length)throw new Error('أضف مصادر للدفتر أولاً.');
 const ids=sources.data.map(s=>s.id);
 const articles=await db.from('legal_articles').select('article_number,law_name').in('source_id',ids).order('position').limit(5000);
 if(articles.error)throw new Error('تعذر بناء فهرس المواد.');
 const index=articles.data.map(a=>`${a.law_name} — المادة ${a.article_number}`).join('\n');
 const {generateNotebookText}=await import('./ai-provider-keys.server');
 const input=`الدفتر: ${notebook.data.name}\n${notebook.data.description}\n`+sources.data.map(s=>`مصدر: ${s.title}\n${(s.content ?? '').slice(0,3500)}`).join('\n\n').slice(0,24000);
 const raw=await generateNotebookText(input);
 const clean=raw.replace(/^\s*```(?:json)?\s*/,'').replace(/\s*```\s*$/,'');
 const result=z.object({summary:z.string().max(30000),glossary:z.string().max(30000),faq:z.string().max(30000)}).parse(JSON.parse(clean));
 const r=await db.from('legal_notebooks').update({...result,article_index:index,generated_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq('id',id);
 if(r.error)throw new Error('تعذر حفظ المحتوى المولد.');
}
