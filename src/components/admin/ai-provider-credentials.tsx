import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useQuery,useMutation,useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { manageAiCredentials } from '@/lib/ai-credentials.functions';
import { Button } from '@/components/ui/button';
import { AdminPanel } from './admin-ui';
export function AiProviderCredentials({onModels}:{onModels:(provider:'gemini'|'openai',models:string[])=>void}) {
 const call=useServerFn(manageAiCredentials);const qc=useQueryClient();
 const [key,setKey]=useState('');const [choices,setChoices]=useState<Record<string,string>>({});const [feedback,setFeedback]=useState('');
 const query=useQuery({queryKey:['ai-provider-keys'],queryFn:()=>call({data:{action:'status',provider:'gemini',key:''}})});
 const mutation=useMutation({mutationFn:call,onSuccess:r=>{setKey('');setFeedback(`${r.message}${r.output ? ` ${r.output} — ${r.latencyMs} مللي ثانية`:''}`);void qc.invalidateQueries({queryKey:['ai-provider-keys']}); if(r.models.length)onModels('openai',r.models);},onError:e=>setFeedback(e.message)});
 return <AdminPanel title="مفاتيح المزوّد ونموذج المستشار" subtitle="ألصق المفتاح مرة واحدة؛ يُكتشف المزوّد وتُجلب النماذج. يُحفظ مشفراً على الخادم ولا يُعاد إلى المتصفح.">
  <form className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]" onSubmit={e=>{e.preventDefault();mutation.mutate({data:{action:'save',provider:'gemini',key}});}}>
   <label className="min-w-0 text-sm">مفتاح API<input aria-label="مفتاح API" type="password" autoComplete="new-password" value={key} onChange={e=>setKey(e.target.value)} className="mt-1 w-full rounded-lg border border-border bg-background p-3" dir="ltr" /></label>
   <Button type="submit" disabled={mutation.isPending || !key} className="self-end">التعرّف والحفظ</Button>
  </form>
  <p className="my-3 text-xs text-muted-foreground">Lovable متاح مدمجاً دون مفتاح خاص. دعم الصور والبحث يُعرض عندما يعلن المزوّد عنه؛ «غير معلوم» ليس ضماناً للدعم.</p>
  {query.isPending && <p role="status">جارٍ تحميل المفاتيح…</p>}{query.error && <p role="alert">{query.error.message}</p>}
  <div className="space-y-3">{query.data?.keys.map(k=>{
   const models=z.array(z.object({id:z.string(),images:z.boolean().nullable(),search:z.boolean().nullable()})).safeParse(k.models);
   const selected=choices[k.id] ?? k.selected_model ?? '';
   return <section key={k.id} className="space-y-3 rounded-xl border border-border p-3">
    <div className="text-sm font-bold">{k.provider} <span dir="ltr">••••{k.last_four}</span> {k.active && <span className="text-primary">— نموذج المستشار النشط</span>}</div>
    <label className="block text-sm">النموذج<select aria-label={`نموذج ${k.provider} ${k.last_four}`} value={selected} onChange={e=>setChoices({...choices,[k.id]:e.target.value})} className="mt-1 w-full rounded-lg border border-border bg-background p-2" dir="ltr"><option value="">اختر نموذجاً</option>{models.success && models.data.map(m=><option key={m.id} value={m.id}>{m.id} · صور: {m.images===null?'غير معلوم':m.images?'نعم':'لا'} · بحث: {m.search===null?'غير معلوم':m.search?'نعم':'لا'}</option>)}</select></label>
    <div className="flex flex-wrap gap-2">{([['models','تحديث النماذج'],['select','استخدام للمستشار'],['test','اختبار النموذج'],['delete','حذف المفتاح']] as const).map(([action,label])=><Button key={action} variant="outline" disabled={mutation.isPending || ((action==='select'||action==='test')&&!selected)} onClick={()=>mutation.mutate({data:{action,provider:k.provider,key:'',id:k.id,...(selected?{model:selected}:{})}})}>{label}</Button>)}</div>
   </section>;
  })}</div>
  {feedback && <p role="status" className="mt-3 text-sm">{feedback}</p>}
 </AdminPanel>;
}
