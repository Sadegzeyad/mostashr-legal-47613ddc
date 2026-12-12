/**
 * مخطط SQL مرجعي لإعداد الفهرس الدلالي الهجين (pgvector + HNSW) وجدول تشغيل اختبارات الجودة.
 * يُعرض للمشرف من لوحة الإدارة لتنفيذه عند تهيئة قاعدة البيانات (دون تعديل مجلد migrations مباشرة).
 */
export const RAG_HYBRID_AND_BENCHMARK_SQL = `-- 1. تفعيل إضافة pgvector للفهرس الدلالي
create extension if not exists vector;

-- 2. إضافة الأعمدة الوصفية الإضافية في knowledge_sources إن لم تكن موجودة
alter table if exists public.knowledge_sources
  add column if not exists last_amended text,
  add column if not exists law_year text;

-- 3. إنشاء/تحديث جدول knowledge_chunks بالبنية الكاملة + فهرس HNSW + سياسات RLS للخادم فقط (لا قراءة للمتصفح إطلاقاً)
create table if not exists public.knowledge_chunks (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.knowledge_sources(id) on delete cascade,
  chunk_index int not null default 0,
  law_name text,
  article_number text,
  chapter_title text,
  content text not null,
  normalized_content text,
  token_count int not null default 0,
  embedding vector(768),
  content_hash text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table if exists public.knowledge_chunks
  add column if not exists law_name text,
  add column if not exists article_number text,
  add column if not exists chapter_title text,
  add column if not exists content_hash text,
  add column if not exists embedding vector(768),
  add column if not exists created_at timestamptz not null default now();

create index if not exists idx_knowledge_chunks_source_hash
  on public.knowledge_chunks (source_id, content_hash);

create index if not exists idx_knowledge_chunks_embedding_hnsw
  on public.knowledge_chunks
  using hnsw (embedding vector_cosine_ops)
  with (m = 16, ef_construction = 64);

alter table if exists public.knowledge_chunks enable row level security;

drop policy if exists "block_public_read_knowledge_chunks" on public.knowledge_chunks;
drop policy if exists "block_browser_all_knowledge_chunks" on public.knowledge_chunks;
create policy "block_browser_all_knowledge_chunks"
  on public.knowledge_chunks
  as restrictive
  for all
  to anon, authenticated
  using (false)
  with check (false);

-- 4. دالة البحث الدلالي بالمتجهات (محصورة بخادم التطبيق service_role فقط)
create or replace function public.match_knowledge_chunks_vector(
  query_embedding vector(768),
  match_limit int default 16,
  filter_category text default null
)
returns table (
  chunk_id uuid,
  source_id uuid,
  chunk_index int,
  title text,
  law_name text,
  category text,
  source_type text,
  content text,
  law_number text,
  article_number text,
  chapter_title text,
  source_citation text,
  jurisdiction_scope text,
  score float
)
language sql
stable
security definer
set search_path = public
as $$
  select
    kc.id as chunk_id,
    kc.source_id,
    kc.chunk_index,
    coalesce(nullif(kc.law_name, ''), ks.title, '') as title,
    coalesce(kc.law_name, ks.title, '') as law_name,
    ks.category,
    coalesce(ks.source_type, 'statute') as source_type,
    kc.content,
    ks.law_number,
    kc.article_number,
    kc.chapter_title,
    ks.source_citation,
    coalesce(ks.jurisdiction_scope, 'صنعاء') as jurisdiction_scope,
    (1 - (kc.embedding <=> query_embedding))::float as score
  from public.knowledge_chunks kc
  join public.knowledge_sources ks on ks.id = kc.source_id
  where ks.indexed is not false
    and length(trim(coalesce(ks.content, ''))) >= 200
    and kc.embedding is not null
    and (filter_category is null or filter_category = '' or ks.category = filter_category)
  order by kc.embedding <=> query_embedding asc
  limit greatest(1, least(match_limit, 40));
$$;

revoke all on function public.match_knowledge_chunks_vector(vector, int, text) from public, anon, authenticated;
grant execute on function public.match_knowledge_chunks_vector(vector, int, text) to service_role;

-- 5. جدول تشغيلات اختبار جودة المستشار (advisor_benchmark_runs) بصلاحية المشرف فقط
create table if not exists public.advisor_benchmark_runs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  mode text not null default 'citizen',
  config jsonb not null default '{}'::jsonb,
  total_score numeric(6,2) not null default 0,
  max_score numeric(6,2) not null default 0,
  criteria_summary jsonb not null default '{}'::jsonb,
  details jsonb not null default '[]'::jsonb
);

alter table public.advisor_benchmark_runs enable row level security;

drop policy if exists "admin_read_advisor_benchmark_runs" on public.advisor_benchmark_runs;
create policy "admin_read_advisor_benchmark_runs"
  on public.advisor_benchmark_runs
  for select
  to authenticated
  using (public.has_role(auth.uid(), 'admin'));

drop policy if exists "admin_insert_advisor_benchmark_runs" on public.advisor_benchmark_runs;
create policy "admin_insert_advisor_benchmark_runs"
  on public.advisor_benchmark_runs
  for insert
  to authenticated
  with check (public.has_role(auth.uid(), 'admin'));

drop policy if exists "admin_delete_advisor_benchmark_runs" on public.advisor_benchmark_runs;
create policy "admin_delete_advisor_benchmark_runs"
  on public.advisor_benchmark_runs
  for delete
  to authenticated
  using (public.has_role(auth.uid(), 'admin'));
`;
