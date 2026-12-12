import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
export const manageAiCredentials = createServerFn({method:'POST'})
  .middleware([requireSupabaseAuth])
  .inputValidator((input:unknown)=>z.object({action:z.enum(['status','save','models','delete','select','test']),provider:z.string().default('gemini'),key:z.string().trim().max(4096).default(''),id:z.string().uuid().optional(),model:z.string().max(300).optional()}).parse(input))
  .handler(async({data,context})=>{
    const {data:admin,error}=await context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'});
    if(error || !admin) throw new Error('هذه الإعدادات متاحة للمشرف المخوّل فقط.');
    const {getPortableSupabaseAdmin}=await import('./server-env.server');
    const {detectProvider,encryptApiKey,decryptApiKey,discoverProviderModels,runOwnProvider,modelJson}=await import('./ai-provider-keys.server');
    const {KEY_PROVIDERS}=await import('./ai-provider-keys');
    const db=await getPortableSupabaseAdmin(); if(!db) throw new Error('تعذر الاتصال بالتخزين الآمن.');
    let models:string[]=[];let output='';let latencyMs=0;let message='تم تحميل المفاتيح المحفوظة.';
    if(data.action==='save') {
      if(!data.key) throw new Error('أدخل مفتاح API.');
      const detected=await detectProvider(data.key);
      const result=await db.from('ai_provider_keys').insert({provider:detected.provider,encrypted_value:await encryptApiKey(data.key),last_four:data.key.slice(-4),models:modelJson(detected.models)});
      if(result.error) throw new Error('تعذر حفظ المفتاح المشفر.');
      models=detected.models.map(m=>m.id); message=`تم التعرف على ${detected.provider} وحفظ المفتاح مشفراً.`;
    } else if(data.action!=='status') {
      if(!data.id) throw new Error('اختر مفتاحاً محفوظاً.');
      const {data:row,error}=await db.from('ai_provider_keys').select('*').eq('id',data.id).single();
      if(error || !row) throw new Error('المفتاح غير موجود.');
      const provider=KEY_PROVIDERS.find(p=>p===row.provider); if(!provider) throw new Error('المزوّد غير معروف.');
      if(data.action==='delete') { const r=await db.from('ai_provider_keys').delete().eq('id',data.id); if(r.error) throw new Error('تعذر حذف المفتاح.');message='تم حذف المفتاح.'; }
      else if(data.action==='models') {const found=await discoverProviderModels(provider,await decryptApiKey(row.encrypted_value)); const r=await db.from('ai_provider_keys').update({models:modelJson(found),updated_at:new Date().toISOString()}).eq('id',data.id);if(r.error)throw new Error('تعذر حفظ النماذج.');models=found.map(m=>m.id);message='تم تحديث النماذج المتاحة.';}
      else {
        const available=z.array(z.object({id:z.string()})).parse(row.models);
        if(!data.model || !available.some(m=>m.id===data.model)) throw new Error('اختر نموذجاً متاحاً لهذا المفتاح.');
        if(data.action==='select') {
          const {error}=await db.rpc('select_advisor_provider_key',{key_id:data.id,model_id:data.model});
          if(error) throw new Error('تعذر اختيار النموذج.');message='تم اختيار نموذج المستشار واستخدامه في المحادثة واختبار الجودة.';
        } else {const start=Date.now();output=await runOwnProvider({provider,key:await decryptApiKey(row.encrypted_value),model:data.model,instructions:'اختبار اتصال. أجب بعبارة: الاتصال ناجح.',messages:[{role:'user',content:'اختبار اتصال النموذج'}],maxTokens:100,temperature:0});latencyMs=Date.now()-start;message='اكتمل اختبار النموذج.';}
      }
    }
    const {data:keys,error:keyError}=await db.from('ai_provider_keys').select('id,provider,last_four,models,selected_model,active,updated_at').order('updated_at',{ascending:false});
    if(keyError) throw new Error('تعذر تحميل المفاتيح.');
    return {keys:keys ?? [],models,message,output,latencyMs,configured:{gemini:(keys ?? []).some(k=>k.provider==='gemini'),openai:(keys ?? []).some(k=>k.provider==='openai')}};
  });
