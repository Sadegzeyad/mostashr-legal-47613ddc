import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { legalCardSchema } from './legal-card-schema';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
export const manageLegalNotebooks = createServerFn({method:'POST'})
 .middleware([requireSupabaseAuth])
 .inputValidator((input:unknown)=>z.object({action:z.enum(['list','save','delete','detail','source','refetch','generate','article','reparse','card','process','retry']),card:legalCardSchema.optional(),id:z.string().uuid().optional(),notebookId:z.string().uuid().optional(),name:z.string().trim().max(300).default(''),description:z.string().max(4000).default(''),category:z.string().max(120).default(''),enabled:z.boolean().default(true),summary:z.string().max(30000).default(''),glossary:z.string().max(30000).default(''),faq:z.string().max(30000).default(''),articleIndex:z.string().max(30000).default(''),content:z.string().max(1000000).default(''),url:z.string().max(2000).default(''),authority:z.string().max(300).default(''),official:z.boolean().default(false),issueDate:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),articleNumber:z.string().max(40).default(''),part:z.string().max(300).default(''),chapter:z.string().max(300).default(''),status:z.enum(['سارية','معدّلة','ملغاة']).default('سارية'),supersededBy:z.string().uuid().nullable().default(null)}).parse(input))
 .handler(async({data,context})=>{
  const {data:admin,error}=await context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'});
  if(error || !admin) throw new Error('هذه العملية متاحة للمشرف فقط.');
  const {manageNotebookServer}=await import('./legal-notebooks.server');
  return manageNotebookServer(data,context.supabase);
 });
