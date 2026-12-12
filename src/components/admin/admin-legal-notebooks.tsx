import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useQuery,useMutation,useQueryClient } from '@tanstack/react-query';
import { manageLegalNotebooks } from '@/lib/legal-notebooks.functions';
import { extractPdfTextFromArrayBuffer } from '@/lib/pdf-extractor';
import { extractWordDocumentText } from '@/lib/word-document-extractor';
import { Button } from '@/components/ui/button';
import { AdminPanel } from './admin-ui';
const EMPTY={name:'',description:'',category:'',enabled:true,summary:'',glossary:'',faq:'',articleIndex:''};
const INPUT='w-full rounded-lg border border-border bg-background p-2 text-sm';
export function AdminLegalNotebooks() {
 const call=useServerFn(manageLegalNotebooks);const qc=useQueryClient();
 const [selected,setSelected]=useState('');const [form,setForm]=useState(EMPTY);const [message,setMessage]=useState('');
 const [source,setSource]=useState({name:'',content:'',url:'',authority:'',official:false,issueDate:''});
 const [article,setArticle]=useState<{id:string;articleNumber:string;content:string;part:string;chapter:string;status:'سارية'|'معدّلة'|'ملغاة';supersededBy:string|null}|null>(null);
 const [reading,setReading]=useState(false);
 const q=useQuery({queryKey:['legal-notebooks'],queryFn:()=>call({data:{action:'list'}})});
 const m=useMutation({mutationFn:call,onSuccess:r=>{setMessage(r.message);qc.setQueryData(['legal-notebooks'],r);void qc.invalidateQueries({queryKey:['admin-knowledge-sources']});},onError:e=>setMessage(e.message)});
 const currentSources=q.data?.sources.filter(s=>s.notebook_id===selected) ?? [];
 const counts=(id:string)=>{const ids=new Set(q.data?.sources.filter(s=>s.notebook_id===id).map(s=>s.id));return q.data?.articles.filter(a=>ids.has(a.source_id)).length ?? 0;};
 async function readFile(file:File) {
  setReading(true);setMessage('جارٍ استخراج النص…');
  try {if(file.size>25*1024*1024)throw new Error('حجم الملف يتجاوز 25 ميجابايت.');const bytes=await file.arrayBuffer();const text=/\.pdf$/i.test(file.name)?(await extractPdfTextFromArrayBuffer(bytes)).text:/\.docx?$/i.test(file.name)?extractWordDocumentText(new Uint8Array(bytes),file.name).text:new TextDecoder().decode(bytes);if(text.replace(/=== فاصل صفحة ===/g,'').trim().length<40)throw new Error('الملف مصوّر بلا نص قابل للاستخراج؛ ارفع نسخة نصية أو الصق النص بعد استخراجه.');setSource(prev=>({...prev,name:prev.name||file.name,content:text}));setMessage('استُخرج النص؛ راجعه ثم أضف المصدر.');}catch(e){setMessage(e instanceof Error?e.message:'تعذر استخراج النص.');}finally{setReading(false);}
 }
 return <div className="space-y-4" dir="rtl">
  <AdminPanel title="الدفاتر القانونية وشجرة المواد" subtitle="دفاتر موضوعية مرتبطة بالمكتبة الحالية، مع تحرير المواد وسجل الاقتباسات المرفوضة.">
   {q.isPending && <p role="status">جارٍ تحميل الدفاتر…</p>}{q.error && <p role="alert">{q.error.message}<Button onClick={()=>void q.refetch()}>إعادة المحاولة</Button></p>}
   <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{q.data?.notebooks.map(n=><button type="button" key={n.id} className={`rounded-xl border p-3 text-right ${selected===n.id?'border-primary bg-primary/5':'border-border'}`} onClick={()=>{setSelected(n.id);setForm({name:n.name,description:n.description,category:n.category,enabled:n.enabled,summary:n.summary,glossary:n.glossary,faq:n.faq,articleIndex:n.article_index});}}><strong>{n.name}</strong><p className="text-xs text-muted-foreground">{n.enabled?'مفعّل':'معطّل'} · {n.knowledge_sources[0]?.count ?? 0} مصدر · {counts(n.id)} مادة</p><p className="text-xs">آخر تحديث: {new Date(n.updated_at).toLocaleString('ar')}</p></button>)}</div>
   <Button variant="outline" className="my-3" onClick={()=>{setSelected('');setForm(EMPTY);}}>دفتر جديد</Button>
   <form className="grid gap-3 sm:grid-cols-2" onSubmit={e=>{e.preventDefault();m.mutate({data:{action:'save',...(selected?{id:selected}:{}),...form}});}}>
    <label>اسم الدفتر<input className={INPUT} value={form.name} onChange={e=>setForm({...form,name:e.target.value})} required/></label>
    <label>التصنيف<input className={INPUT} value={form.category} onChange={e=>setForm({...form,category:e.target.value})}/></label>
    <label className="sm:col-span-2">الوصف<textarea className={INPUT} value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label>
    <label className="flex gap-2"><input type="checkbox" checked={form.enabled} onChange={e=>setForm({...form,enabled:e.target.checked})}/>تفعيل الدفتر للمستشار</label>
    <div className="flex flex-wrap gap-2"><Button disabled={m.isPending || !form.name}>حفظ الدفتر</Button>{selected && <><Button type="button" variant="outline" disabled={m.isPending} onClick={()=>m.mutate({data:{action:'generate',id:selected}})}>إعادة توليد المحتوى</Button><Button type="button" variant="outline" disabled={m.isPending} onClick={()=>{m.mutate({data:{action:'delete',id:selected}});setSelected('');setForm(EMPTY);}}>حذف الدفتر</Button></>}</div>
    {([['summary','الملخص'],['articleIndex','فهرس المواد'],['glossary','مسرد المصطلحات'],['faq','الأسئلة الشائعة']] as const).map(([key,label])=><label key={key}>{label}<textarea rows={5} className={INPUT} value={form[key]} onChange={e=>setForm({...form,[key]:e.target.value})}/></label>)}
   </form>
  </AdminPanel>
  {selected && <AdminPanel title="إضافة مصادر إلى الدفتر" subtitle="ارفع PDF أو Word أو نصاً، أو الصق النص، أو أضف رابطاً عاماً. بيانات المصدر الرسمي يراجعها المشرف.">
   <form className="grid gap-3 sm:grid-cols-2" onSubmit={e=>{e.preventDefault();m.mutate({data:{action:'source',notebookId:selected,...source,...(source.issueDate?{issueDate:source.issueDate}:{issueDate:undefined})}});}}>
    <label>عنوان المصدر<input className={INPUT} value={source.name} onChange={e=>setSource({...source,name:e.target.value})}/></label>
    <label>الجهة<input className={INPUT} value={source.authority} onChange={e=>setSource({...source,authority:e.target.value})}/></label>
    <label>رابط المصدر<input type="url" dir="ltr" className={INPUT} value={source.url} onChange={e=>setSource({...source,url:e.target.value})}/></label>
    <label>تاريخ إصدار القانون<input type="date" className={INPUT} value={source.issueDate} onChange={e=>setSource({...source,issueDate:e.target.value})}/></label>
    <label>رفع ملف<input type="file" accept=".pdf,.doc,.docx,.txt" className={INPUT} disabled={reading} onChange={e=>{const file=e.target.files?.[0];if(file)void readFile(file);}}/></label>
    <label className="flex items-center gap-2"><input type="checkbox" checked={source.official} onChange={e=>setSource({...source,official:e.target.checked})}/>مصدر رسمي (تصنيف المشرف)</label>
    <label className="sm:col-span-2">نص المصدر<textarea rows={8} className={INPUT} value={source.content} onChange={e=>setSource({...source,content:e.target.value})}/></label>
    <Button disabled={m.isPending || reading}>إضافة وفهرسة المصدر</Button>
   </form>
   <div className="mt-4 space-y-3">{currentSources.map(s=><section key={s.id} className="rounded-lg border border-border p-3"><strong>{s.title}</strong><p className="text-xs text-muted-foreground">{s.is_official?'رسمي':'غير رسمي'} · {s.source_authority || 'جهة غير محددة'} · {s.fetched_at?new Date(s.fetched_at).toLocaleString('ar'):'مصدر نصي'}</p>{s.source_url && <p className="break-all text-xs" dir="ltr">{s.source_url}</p>}{s.source_url && <Button variant="outline" disabled={m.isPending} onClick={()=>m.mutate({data:{action:'refetch',id:s.id}})}>إعادة جلب</Button>}</section>)}</div>
  </AdminPanel>}
  <AdminPanel title="شجرة القانون وتصحيح التقسيم" subtitle="قانون ← باب ← فصل ← مادة. التصحيحات اليدوية لا تُستبدل تلقائياً.">
   {(selected?currentSources:q.data?.sources ?? []).map(s=><details key={s.id} className="my-2 rounded-lg border border-border p-3"><summary>{s.title} — {q.data?.articles.filter(a=>a.source_id===s.id).length ?? 0} مادة</summary><Button className="my-2" variant="outline" disabled={m.isPending} onClick={()=>{if(window.confirm('إعادة التقسيم تلغي حماية التصحيحات اليدوية. هل تريد المتابعة؟'))m.mutate({data:{action:'reparse',id:s.id}});}}>إعادة التقسيم الآلي</Button>{q.data?.articles.filter(a=>a.source_id===s.id).map(a=><div key={a.id} className="my-2 border-s-2 border-primary/30 ps-3"><p className="text-xs text-muted-foreground">{a.part_title || 'دون باب'} ← {a.chapter_title || 'دون فصل'}</p><strong>المادة {a.article_number} · {a.status}</strong><p className="whitespace-pre-wrap text-sm">{a.literal_text}</p><Button variant="outline" onClick={()=>setArticle({id:a.id,articleNumber:a.article_number,content:a.literal_text,part:a.part_title ?? '',chapter:a.chapter_title ?? '',status:a.status==='ملغاة'?'ملغاة':a.status==='معدّلة'?'معدّلة':'سارية',supersededBy:a.superseded_by})}>تعديل المادة {a.article_number}</Button></div>)}</details>)}
   {article && <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={e=>{e.preventDefault();m.mutate({data:{action:'article',...article}});}}><label>رقم المادة<input className={INPUT} value={article.articleNumber} onChange={e=>setArticle({...article,articleNumber:e.target.value})}/></label><label>الحالة<select className={INPUT} value={article.status} onChange={e=>{const value=e.target.value;if(value==='سارية'||value==='معدّلة'||value==='ملغاة')setArticle({...article,status:value});}}>{['سارية','معدّلة','ملغاة'].map(s=><option key={s}>{s}</option>)}</select></label><label>الباب<input className={INPUT} value={article.part} onChange={e=>setArticle({...article,part:e.target.value})}/></label><label>الفصل<input className={INPUT} value={article.chapter} onChange={e=>setArticle({...article,chapter:e.target.value})}/></label><label className="sm:col-span-2">النص الحرفي<textarea className={INPUT} rows={8} value={article.content} onChange={e=>setArticle({...article,content:e.target.value})}/></label><label>المادة البديلة<select className={INPUT} value={article.supersededBy ?? ''} onChange={e=>setArticle({...article,supersededBy:e.target.value||null})}><option value="">لا توجد</option>{q.data?.articles.filter(a=>a.id!==article.id).map(a=><option key={a.id} value={a.id}>{a.law_name} — {a.article_number}</option>)}</select></label><div className="flex gap-2"><Button disabled={m.isPending}>حفظ التصحيح</Button><Button type="button" variant="outline" onClick={()=>setArticle(null)}>إغلاق</Button></div></form>}
  </AdminPanel>
  <AdminPanel title="سجل الاقتباسات المرفوضة" subtitle="آخر 100 إحالة غير مطابقة أو مادة ناقصة؛ لا تُسجل أسئلة المستخدم الكاملة خارج الإحالة.">{q.data?.rejections.length===0 && <p>لا توجد اقتباسات مرفوضة.</p>}{q.data?.rejections.map(r=><div key={r.id} className="my-2 rounded-lg border border-border p-3 text-sm"><strong>{r.reason}</strong><p>{r.law_name} {r.article_number}</p><p className="whitespace-pre-wrap">{r.rejected_text}</p><time className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString('ar')}</time></div>)}</AdminPanel>
  {(m.isPending || reading) && <p role="status">جارٍ معالجة الطلب…</p>}{message && <p role="status">{message}</p>}
 </div>;
}
