CREATE TYPE public.app_role AS ENUM ('admin','user');
CREATE TABLE public.ai_provider_credentials (
 "encrypted_value" text NOT NULL,
 "provider" text PRIMARY KEY,
 "updated_at" timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.ai_provider_credentials TO authenticated;
GRANT ALL ON public.ai_provider_credentials TO service_role;
ALTER TABLE public.ai_provider_credentials ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.api_keys (
 "created_at" timestamptz NOT NULL DEFAULT now(),
 "expires_at" timestamptz,
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "key_hash" text NOT NULL,
 "key_prefix" text NOT NULL,
 "last_used_at" timestamptz,
 "name" text NOT NULL,
 "owner_user_id" uuid NOT NULL,
 "rate_limit_per_min" numeric NOT NULL DEFAULT 0,
 "revoked_at" timestamptz,
 "scopes" text[] NOT NULL DEFAULT '{}'
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.api_keys TO authenticated;
GRANT ALL ON public.api_keys TO service_role;
ALTER TABLE public.api_keys ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.app_settings (
 "key" text PRIMARY KEY,
 "updated_at" timestamptz DEFAULT now(),
 "value" jsonb
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.app_settings TO authenticated;
GRANT ALL ON public.app_settings TO service_role;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.audit_log (
 "action" text,
 "actor_role" text,
 "after" jsonb,
 "before" jsonb,
 "created_at" timestamptz DEFAULT now(),
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "ip_address" text,
 "reason" text,
 "request_id" text,
 "target_id" text,
 "target_type" text,
 "user_agent" text,
 "user_id" uuid
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.audit_log TO authenticated;
GRANT ALL ON public.audit_log TO service_role;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.banners (
 "button_label" text,
 "button_link" text,
 "created_at" timestamptz DEFAULT now(),
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "image_url" text,
 "order_num" numeric DEFAULT 0,
 "subtitle" text,
 "title" text NOT NULL,
 "updated_at" timestamptz DEFAULT now(),
 "visible" boolean DEFAULT true
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.banners TO authenticated;
GRANT ALL ON public.banners TO service_role;
ALTER TABLE public.banners ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.calculator_results (
 "calculator_id" text,
 "created_at" timestamptz DEFAULT now(),
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "inputs" jsonb,
 "result" jsonb,
 "user_id" uuid
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.calculator_results TO authenticated;
GRANT ALL ON public.calculator_results TO service_role;
ALTER TABLE public.calculator_results ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.calculator_versions (
 "calculator_id" text,
 "changed_by" uuid,
 "config" jsonb NOT NULL,
 "created_at" timestamptz DEFAULT now(),
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "note" text
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.calculator_versions TO authenticated;
GRANT ALL ON public.calculator_versions TO service_role;
ALTER TABLE public.calculator_versions ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.calculators (
 "category" text,
 "created_at" timestamptz DEFAULT now(),
 "description" text,
 "draft" jsonb,
 "formula" jsonb,
 "icon" text,
 "id" text PRIMARY KEY,
 "published" jsonb,
 "published_at" timestamptz,
 "ratios" jsonb,
 "references" jsonb,
 "status" text DEFAULT 'pending',
 "test_cases" jsonb,
 "title" text,
 "updated_at" timestamptz DEFAULT now(),
 "updated_by" uuid,
 "variables" jsonb,
 "version" text,
 "visible" boolean DEFAULT true
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.calculators TO authenticated;
GRANT ALL ON public.calculators TO service_role;
ALTER TABLE public.calculators ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.cards (
 "action" text,
 "badge" text,
 "created_at" timestamptz DEFAULT now(),
 "description" text,
 "hidden" boolean DEFAULT false,
 "icon" text,
 "id" text PRIMARY KEY,
 "is_paid" boolean DEFAULT false,
 "merged_into" text,
 "priority" numeric DEFAULT 0,
 "requires_login" boolean DEFAULT false,
 "section_id" text,
 "short_title" text,
 "show_in" text[] DEFAULT '{}',
 "sub_cards" jsonb,
 "title" text NOT NULL,
 "updated_at" timestamptz DEFAULT now(),
 "visible" boolean DEFAULT true
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.cards TO authenticated;
GRANT ALL ON public.cards TO service_role;
ALTER TABLE public.cards ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.case_events (
 "actor_user_id" uuid,
 "case_id" uuid NOT NULL,
 "created_at" timestamptz NOT NULL DEFAULT now(),
 "details" jsonb NOT NULL DEFAULT '{}'::jsonb,
 "event_type" text NOT NULL,
 "hearing_id" uuid,
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "is_visible_to_client" boolean NOT NULL DEFAULT true,
 "title" text NOT NULL
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.case_events TO authenticated;
GRANT ALL ON public.case_events TO service_role;
ALTER TABLE public.case_events ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.clients (
 "address" text,
 "assigned_lawyer_id" uuid,
 "client_type" text NOT NULL,
 "conflict_notes" text,
 "created_at" timestamptz NOT NULL DEFAULT now(),
 "email" text,
 "full_name" text NOT NULL,
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "is_vip" boolean NOT NULL DEFAULT false,
 "national_or_cr_no" text,
 "phone" text NOT NULL,
 "profile_id" uuid,
 "updated_at" timestamptz NOT NULL DEFAULT now(),
 "user_id" uuid
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.clients TO authenticated;
GRANT ALL ON public.clients TO service_role;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.consultations (
 "amount" numeric NOT NULL DEFAULT 0,
 "attachments" text[] NOT NULL DEFAULT '{}',
 "created_at" timestamptz NOT NULL DEFAULT now(),
 "full_name" text NOT NULL,
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "is_paid" boolean NOT NULL DEFAULT false,
 "legal_opinion" text,
 "payment_receipt" text,
 "payment_status" text NOT NULL DEFAULT '',
 "phone" text NOT NULL,
 "question" text NOT NULL,
 "status" text DEFAULT 'pending' NOT NULL,
 "tracking_number" text NOT NULL DEFAULT ('REQ-' || upper(substr(gen_random_uuid()::text,1,8))),
 "updated_at" timestamptz NOT NULL DEFAULT now(),
 "user_id" uuid NOT NULL
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.consultations TO authenticated;
GRANT ALL ON public.consultations TO service_role;
ALTER TABLE public.consultations ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.content (
 "amendment_status" text NOT NULL DEFAULT '',
 "category" text,
 "created_at" timestamptz DEFAULT now(),
 "description" text,
 "downloads_count" numeric DEFAULT 0,
 "effective_date" date,
 "extracted_text" text,
 "file_size" numeric DEFAULT 0,
 "file_url" text,
 "id" text PRIMARY KEY,
 "jurisdiction_scope" text NOT NULL DEFAULT '',
 "law_number" text,
 "rag_sync_enabled" boolean NOT NULL DEFAULT true,
 "source_citation" text,
 "title" text,
 "type" text,
 "updated_at" timestamptz NOT NULL DEFAULT now(),
 "verification_status" text NOT NULL DEFAULT '',
 "visible" boolean DEFAULT true
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.content TO authenticated;
GRANT ALL ON public.content TO service_role;
ALTER TABLE public.content ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.conversations (
 "created_at" timestamptz DEFAULT now(),
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "title" text,
 "updated_at" timestamptz DEFAULT now(),
 "user_id" uuid
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.conversations TO authenticated;
GRANT ALL ON public.conversations TO service_role;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.court_cases (
 "case_analysis" jsonb,
 "case_strength" numeric NOT NULL DEFAULT 0,
 "created_at" timestamptz NOT NULL DEFAULT now(),
 "cumulative_summary" text NOT NULL DEFAULT '',
 "evidence_types" text[] NOT NULL DEFAULT '{}',
 "facts" text NOT NULL DEFAULT '',
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "legacy_conversation_id" text,
 "legal_classification" text,
 "opponent_defenses" text NOT NULL DEFAULT '',
 "parties" jsonb NOT NULL DEFAULT '{}'::jsonb,
 "readiness_state" jsonb,
 "status" text DEFAULT 'pending' NOT NULL,
 "strength_trend_label" text,
 "title" text NOT NULL DEFAULT '',
 "updated_at" timestamptz NOT NULL DEFAULT now(),
 "user_category" text NOT NULL DEFAULT '',
 "user_id" uuid NOT NULL,
 "user_role" text NOT NULL DEFAULT ''
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.court_cases TO authenticated;
GRANT ALL ON public.court_cases TO service_role;
ALTER TABLE public.court_cases ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.court_evidences (
 "ai_analysis_status" text NOT NULL DEFAULT '',
 "case_id" uuid NOT NULL,
 "contradictions" text[] NOT NULL DEFAULT '{}',
 "created_at" timestamptz NOT NULL DEFAULT now(),
 "evidence_kind" text,
 "extracted_entities" jsonb,
 "extracted_text" text,
 "file_name" text,
 "hearing_id" uuid,
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "inspection_limits" text NOT NULL DEFAULT '',
 "mime_type" text,
 "readability_status" text NOT NULL DEFAULT '',
 "requires_human_expert" boolean NOT NULL DEFAULT false,
 "user_id" uuid NOT NULL
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.court_evidences TO authenticated;
GRANT ALL ON public.court_evidences TO service_role;
ALTER TABLE public.court_evidences ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.court_hearings (
 "admissibility_check" jsonb,
 "appeal_errors" jsonb NOT NULL DEFAULT '{}'::jsonb,
 "appeal_grounds" text,
 "case_id" uuid NOT NULL,
 "created_at" timestamptz NOT NULL DEFAULT now(),
 "hearing_number" numeric NOT NULL DEFAULT 0,
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "is_appeal" boolean NOT NULL DEFAULT false,
 "stage" text NOT NULL DEFAULT '',
 "status" text DEFAULT 'pending' NOT NULL,
 "user_id" uuid NOT NULL
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.court_hearings TO authenticated;
GRANT ALL ON public.court_hearings TO service_role;
ALTER TABLE public.court_hearings ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.court_pleadings (
 "case_id" uuid NOT NULL,
 "content" text NOT NULL DEFAULT '',
 "created_at" timestamptz NOT NULL DEFAULT now(),
 "hearing_id" uuid,
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "idempotency_key" text,
 "included_in_record" boolean NOT NULL DEFAULT false,
 "legal_citations" jsonb NOT NULL DEFAULT '{}'::jsonb,
 "procedural_notes" jsonb,
 "seq_no" numeric NOT NULL DEFAULT 0,
 "speaker_role" text NOT NULL,
 "user_id" uuid NOT NULL
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.court_pleadings TO authenticated;
GRANT ALL ON public.court_pleadings TO service_role;
ALTER TABLE public.court_pleadings ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.court_verdicts (
 "appeal_admissibility" jsonb,
 "appeal_result" text,
 "case_id" uuid NOT NULL,
 "case_number" text NOT NULL DEFAULT '',
 "court_costs" text,
 "court_name" text NOT NULL DEFAULT '',
 "created_at" timestamptz NOT NULL DEFAULT now(),
 "facts_summary" text NOT NULL DEFAULT '',
 "hearing_id" uuid,
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "legal_grounds" text NOT NULL DEFAULT '',
 "recommendations" text[] NOT NULL DEFAULT '{}',
 "strength_analysis" text NOT NULL DEFAULT '',
 "strength_score" numeric NOT NULL DEFAULT 0,
 "user_id" uuid NOT NULL,
 "verdict_ruling" text NOT NULL DEFAULT '',
 "verdict_type" text NOT NULL DEFAULT '',
 "verified_citations" jsonb NOT NULL DEFAULT '{}'::jsonb
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.court_verdicts TO authenticated;
GRANT ALL ON public.court_verdicts TO service_role;
ALTER TABLE public.court_verdicts ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.deed_audits (
 "applicant_name" text NOT NULL,
 "assigned_lawyer_id" uuid,
 "audit_status" text NOT NULL DEFAULT '',
 "completed_at" timestamptz,
 "created_at" timestamptz NOT NULL DEFAULT now(),
 "deed_file_name" text,
 "deed_file_size" text,
 "deed_file_url" text NOT NULL,
 "deed_type" text NOT NULL DEFAULT '',
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "legal_report" text,
 "legal_verdict" text,
 "notes" text,
 "owner_name" text NOT NULL,
 "payment_method" text,
 "payment_option" text NOT NULL DEFAULT '',
 "payment_status" text NOT NULL DEFAULT '',
 "phone" text NOT NULL,
 "property_location" text NOT NULL,
 "receipt_file_url" text,
 "tracking_number" text NOT NULL,
 "transfer_number" text,
 "updated_at" timestamptz NOT NULL DEFAULT now(),
 "user_id" uuid
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.deed_audits TO authenticated;
GRANT ALL ON public.deed_audits TO service_role;
ALTER TABLE public.deed_audits ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.document_versions (
 "byte_size" numeric NOT NULL,
 "created_at" timestamptz NOT NULL DEFAULT now(),
 "document_id" uuid NOT NULL,
 "extracted_text" text,
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "mime_type" text NOT NULL,
 "sha256_checksum" text NOT NULL,
 "storage_bucket" text NOT NULL,
 "storage_path" text NOT NULL,
 "uploaded_by" uuid,
 "version_no" numeric NOT NULL
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.document_versions TO authenticated;
GRANT ALL ON public.document_versions TO service_role;
ALTER TABLE public.document_versions ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.documents (
 "case_id" uuid,
 "client_id" uuid,
 "confidentiality" text NOT NULL DEFAULT '',
 "consultation_id" uuid,
 "created_at" timestamptz NOT NULL DEFAULT now(),
 "current_version_no" numeric NOT NULL DEFAULT 1,
 "deed_audit_id" uuid,
 "deleted_at" text,
 "doc_category" text NOT NULL,
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "legal_hold" boolean NOT NULL DEFAULT false,
 "owner_user_id" uuid NOT NULL,
 "title" text NOT NULL,
 "updated_at" timestamptz NOT NULL DEFAULT now(),
 "uploaded_by" uuid
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.documents TO authenticated;
GRANT ALL ON public.documents TO service_role;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.feedback (
 "admin_reply" text,
 "category" text NOT NULL,
 "created_at" timestamptz NOT NULL DEFAULT now(),
 "email" text,
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "message" text NOT NULL,
 "name" text NOT NULL,
 "phone" text NOT NULL,
 "replied_at" timestamptz,
 "status" text DEFAULT 'pending' NOT NULL,
 "tracking_number" text NOT NULL,
 "updated_at" timestamptz NOT NULL DEFAULT now(),
 "user_id" uuid
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.feedback TO authenticated;
GRANT ALL ON public.feedback TO service_role;
ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.hearings (
 "case_id" uuid NOT NULL,
 "created_at" timestamptz NOT NULL DEFAULT now(),
 "created_by" uuid,
 "hall_or_circuit" text,
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "judicial_entity_id" text,
 "minutes_summary" text,
 "next_action_required" text,
 "purpose" text NOT NULL,
 "reminder_sent_at" timestamptz,
 "scheduled_at" timestamptz NOT NULL,
 "status" text DEFAULT 'pending' NOT NULL
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.hearings TO authenticated;
GRANT ALL ON public.hearings TO service_role;
ALTER TABLE public.hearings ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.invoice_items (
 "created_at" timestamptz NOT NULL DEFAULT now(),
 "description" text NOT NULL,
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "invoice_id" uuid NOT NULL,
 "item_type" text NOT NULL DEFAULT '',
 "line_total" numeric DEFAULT 0,
 "quantity" numeric NOT NULL DEFAULT 1,
 "sort_order" numeric NOT NULL DEFAULT 0,
 "unit_price" numeric NOT NULL DEFAULT 0
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.invoice_items TO authenticated;
GRANT ALL ON public.invoice_items TO service_role;
ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.invoices (
 "case_id" uuid,
 "client_id" uuid,
 "consultation_id" uuid,
 "currency" text NOT NULL DEFAULT '',
 "deed_audit_id" uuid,
 "discount_amount" numeric NOT NULL DEFAULT 0,
 "due_at" timestamptz,
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "invoice_number" text NOT NULL,
 "issued_at" timestamptz NOT NULL DEFAULT now(),
 "request_id" uuid,
 "status" text DEFAULT 'pending' NOT NULL,
 "subtotal" numeric NOT NULL,
 "tax_amount" numeric NOT NULL DEFAULT 0,
 "total_amount" numeric DEFAULT 0,
 "updated_at" timestamptz NOT NULL DEFAULT now(),
 "user_id" uuid NOT NULL
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.invoices TO authenticated;
GRANT ALL ON public.invoices TO service_role;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.judicial_entities (
 "address" text NOT NULL DEFAULT '',
 "created_at" timestamptz NOT NULL DEFAULT now(),
 "district" text NOT NULL DEFAULT '',
 "entity_type" text NOT NULL DEFAULT '',
 "governorate" text NOT NULL DEFAULT '',
 "id" text PRIMARY KEY,
 "is_archived" boolean NOT NULL DEFAULT false,
 "is_published" boolean NOT NULL DEFAULT true,
 "last_reviewed_at" timestamptz,
 "latitude" numeric DEFAULT 0,
 "longitude" numeric DEFAULT 0,
 "maps_query" text,
 "name" text NOT NULL,
 "order_num" numeric NOT NULL DEFAULT 0,
 "previous_name" text,
 "public_notes" text,
 "reviewed_by" uuid,
 "source_reference" text,
 "spatial_jurisdiction" text NOT NULL DEFAULT '',
 "specializations" text[] NOT NULL DEFAULT '{}',
 "type_label" text NOT NULL DEFAULT '',
 "updated_at" timestamptz NOT NULL DEFAULT now(),
 "verification_status" text NOT NULL DEFAULT '',
 "working_hours" text NOT NULL DEFAULT '',
 "working_hours_status" text NOT NULL DEFAULT ''
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.judicial_entities TO authenticated;
GRANT ALL ON public.judicial_entities TO service_role;
ALTER TABLE public.judicial_entities ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.knowledge_chunks (
 "article_number" text,
 "chapter_title" text,
 "chunk_index" numeric NOT NULL DEFAULT 0,
 "content" text NOT NULL,
 "created_at" timestamptz NOT NULL DEFAULT now(),
 "embedding" text,
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "metadata" jsonb NOT NULL DEFAULT '{}'::jsonb,
 "normalized_content" text,
 "source_id" uuid NOT NULL,
 "token_count" numeric NOT NULL DEFAULT 0,
 "tsv" tsvector NOT NULL,
 "updated_at" timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.knowledge_chunks TO authenticated;
GRANT ALL ON public.knowledge_chunks TO service_role;
ALTER TABLE public.knowledge_chunks ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.knowledge_sources (
 "amendment_status" text NOT NULL DEFAULT '',
 "auto_sync_enabled" boolean NOT NULL DEFAULT true,
 "category" text,
 "chunks_count" numeric DEFAULT 0,
 "content" text,
 "content_hash" text,
 "created_at" timestamptz DEFAULT now(),
 "effective_date" date,
 "file_url" text,
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "indexed" boolean DEFAULT false,
 "is_anonymized" boolean NOT NULL DEFAULT false,
 "jurisdiction_scope" text NOT NULL DEFAULT '',
 "law_number" text,
 "origin_id" text,
 "origin_table" text,
 "source_citation" text,
 "source_type" text,
 "superseded_by_source_id" uuid,
 "title" text,
 "updated_at" timestamptz NOT NULL DEFAULT now(),
 "verification_status" text NOT NULL DEFAULT '',
 "verified_at" timestamptz,
 "verified_by" uuid
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.knowledge_sources TO authenticated;
GRANT ALL ON public.knowledge_sources TO service_role;
ALTER TABLE public.knowledge_sources ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.lawsuit_drafts (
 "content" text NOT NULL DEFAULT '',
 "request_id" uuid PRIMARY KEY,
 "updated_at" timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.lawsuit_drafts TO authenticated;
GRANT ALL ON public.lawsuit_drafts TO service_role;
ALTER TABLE public.lawsuit_drafts ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.lawyers (
 "avatar_url" text,
 "bio" text,
 "cover_url" text,
 "created_at" timestamptz NOT NULL DEFAULT now(),
 "headline" text,
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "is_active" boolean NOT NULL DEFAULT true,
 "is_featured" boolean NOT NULL DEFAULT false,
 "name" text NOT NULL,
 "order_num" numeric NOT NULL DEFAULT 0,
 "phone" text,
 "specialties" text[] NOT NULL DEFAULT '{}',
 "title" text NOT NULL DEFAULT '',
 "updated_at" timestamptz NOT NULL DEFAULT now(),
 "user_id" uuid,
 "whatsapp" text
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.lawyers TO authenticated;
GRANT ALL ON public.lawyers TO service_role;
ALTER TABLE public.lawyers ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.legacy_user_migrations (
 "claimed_at" timestamptz,
 "created_at" timestamptz NOT NULL DEFAULT now(),
 "email" text NOT NULL,
 "full_name" text,
 "legacy_role" text,
 "legacy_user_id" uuid PRIMARY KEY,
 "mapped_user_id" uuid,
 "phone" text
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.legacy_user_migrations TO authenticated;
GRANT ALL ON public.legacy_user_migrations TO service_role;
ALTER TABLE public.legacy_user_migrations ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.legal_cases (
 "appeal_deadline_date" date,
 "case_category" text NOT NULL,
 "case_number" text NOT NULL,
 "claim_amount_yer" numeric DEFAULT 0,
 "client_capacity" text NOT NULL,
 "client_id" uuid NOT NULL,
 "closed_at" timestamptz,
 "court_case_number" text,
 "court_level" text NOT NULL DEFAULT '',
 "created_at" timestamptz NOT NULL DEFAULT now(),
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "judgment_date" date,
 "judicial_entity_id" text,
 "lead_lawyer_id" uuid,
 "office_file_no" text NOT NULL,
 "opened_at" timestamptz NOT NULL DEFAULT now(),
 "opponent_lawyer" text,
 "opponent_name" text,
 "source_request_id" uuid,
 "status" text DEFAULT 'pending' NOT NULL,
 "title" text NOT NULL,
 "updated_at" timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.legal_cases TO authenticated;
GRANT ALL ON public.legal_cases TO service_role;
ALTER TABLE public.legal_cases ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.messages (
 "content" text,
 "conversation_id" uuid,
 "created_at" timestamptz DEFAULT now(),
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "rating" text,
 "role" text,
 "sources" jsonb
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.messages TO authenticated;
GRANT ALL ON public.messages TO service_role;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.notification_deliveries (
 "channel" text NOT NULL DEFAULT '',
 "created_at" timestamptz NOT NULL DEFAULT now(),
 "delivery_status" text NOT NULL DEFAULT '',
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "notification_id" uuid NOT NULL,
 "read_at" timestamptz,
 "user_id" uuid NOT NULL
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.notification_deliveries TO authenticated;
GRANT ALL ON public.notification_deliveries TO service_role;
ALTER TABLE public.notification_deliveries ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.notifications (
 "action_url" text,
 "audience" text,
 "body" text,
 "created_at" timestamptz DEFAULT now(),
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "image_url" text,
 "scheduled_at" timestamptz,
 "sent_at" timestamptz,
 "status" text DEFAULT 'pending',
 "target_users" text[] DEFAULT '{}',
 "title" text
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.payments (
 "amount" numeric NOT NULL,
 "created_at" timestamptz NOT NULL DEFAULT now(),
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "invoice_id" uuid NOT NULL,
 "payment_method" text NOT NULL,
 "receipt_document_id" uuid,
 "rejection_reason" text,
 "transfer_reference" text,
 "user_id" uuid NOT NULL,
 "verification_status" text NOT NULL DEFAULT '',
 "verified_at" timestamptz,
 "verified_by" uuid
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.payments TO authenticated;
GRANT ALL ON public.payments TO service_role;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.permissions (
 "code" text NOT NULL,
 "description_ar" text NOT NULL,
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "module" text NOT NULL
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.permissions TO authenticated;
GRANT ALL ON public.permissions TO service_role;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.platform_reviews (
 "author_name" text NOT NULL,
 "author_role" text,
 "comment" text NOT NULL,
 "created_at" timestamptz NOT NULL DEFAULT now(),
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "is_featured" boolean NOT NULL DEFAULT false,
 "is_published" boolean NOT NULL DEFAULT true,
 "order_num" numeric NOT NULL DEFAULT 0,
 "rating" numeric NOT NULL,
 "tag" text,
 "updated_at" timestamptz NOT NULL DEFAULT now(),
 "user_id" uuid
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.platform_reviews TO authenticated;
GRANT ALL ON public.platform_reviews TO service_role;
ALTER TABLE public.platform_reviews ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.posts (
 "author_avatar" text,
 "author_name" text NOT NULL DEFAULT '',
 "category" text,
 "content" text NOT NULL,
 "created_at" timestamptz NOT NULL DEFAULT now(),
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "jurisdiction_scope" text NOT NULL DEFAULT '',
 "likes" numeric DEFAULT 0,
 "rag_sync_enabled" boolean NOT NULL DEFAULT true,
 "source_citation" text,
 "title" text NOT NULL,
 "updated_at" timestamptz NOT NULL DEFAULT now(),
 "verification_status" text NOT NULL DEFAULT ''
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.posts TO authenticated;
GRANT ALL ON public.posts TO service_role;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.profiles (
 "avatar_url" text,
 "created_at" timestamptz DEFAULT now(),
 "email" text,
 "full_name" text,
 "id" uuid PRIMARY KEY,
 "phone" text,
 "role" text,
 "status" text DEFAULT 'pending',
 FOREIGN KEY(id) REFERENCES auth.users(id) ON DELETE CASCADE
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.requests (
 "assigned_lawyer" text,
 "attachments" jsonb,
 "card_id" text,
 "created_at" timestamptz DEFAULT now(),
 "details" jsonb,
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "notes" text,
 "status" text DEFAULT 'pending',
 "updated_at" timestamptz DEFAULT now(),
 "user_id" uuid
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.requests TO authenticated;
GRANT ALL ON public.requests TO service_role;
ALTER TABLE public.requests ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.role_permissions (
 "permission_id" uuid NOT NULL,
 "role_id" uuid NOT NULL,
 PRIMARY KEY(role_id,permission_id)
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.role_permissions TO authenticated;
GRANT ALL ON public.role_permissions TO service_role;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.roles (
 "code" text NOT NULL,
 "created_at" timestamptz NOT NULL DEFAULT now(),
 "description" text,
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "is_system" boolean NOT NULL DEFAULT false,
 "name_ar" text NOT NULL
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.roles TO authenticated;
GRANT ALL ON public.roles TO service_role;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.sections (
 "color" text,
 "created_at" timestamptz DEFAULT now(),
 "description" text,
 "icon" text,
 "id" text PRIMARY KEY,
 "order_num" numeric DEFAULT 0,
 "short_title" text,
 "title" text NOT NULL,
 "visible" boolean DEFAULT true
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.sections TO authenticated;
GRANT ALL ON public.sections TO service_role;
ALTER TABLE public.sections ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.subscriptions (
 "created_at" timestamptz NOT NULL DEFAULT now(),
 "current_period_end" text NOT NULL,
 "current_period_start" text NOT NULL DEFAULT '',
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "monthly_ai_quota" numeric NOT NULL DEFAULT 0,
 "plan_code" text NOT NULL,
 "price_yer" numeric NOT NULL DEFAULT 0,
 "status" text DEFAULT 'pending' NOT NULL,
 "user_id" uuid NOT NULL
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.subscriptions TO authenticated;
GRANT ALL ON public.subscriptions TO service_role;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.user_favorites (
 "created_at" timestamptz NOT NULL DEFAULT now(),
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "item_id" text NOT NULL,
 "item_type" text NOT NULL DEFAULT '',
 "user_id" uuid NOT NULL,
 UNIQUE(user_id,item_id,item_type)
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.user_favorites TO authenticated;
GRANT ALL ON public.user_favorites TO service_role;
ALTER TABLE public.user_favorites ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.user_role_assignments (
 "created_at" timestamptz NOT NULL DEFAULT now(),
 "expires_at" timestamptz,
 "granted_by" uuid,
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "role_id" uuid NOT NULL,
 "user_id" uuid NOT NULL
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.user_role_assignments TO authenticated;
GRANT ALL ON public.user_role_assignments TO service_role;
ALTER TABLE public.user_role_assignments ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.user_roles (
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "role" public.app_role NOT NULL DEFAULT 'user',
 "user_id" uuid NOT NULL,
 UNIQUE(user_id,role)
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.user_sessions (
 "auth_session_id" text,
 "created_at" timestamptz NOT NULL DEFAULT now(),
 "device_label" text,
 "expires_at" timestamptz NOT NULL,
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "ip_address" text,
 "last_seen_at" timestamptz NOT NULL DEFAULT now(),
 "revoked_at" timestamptz,
 "user_agent" text,
 "user_id" uuid NOT NULL
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.user_sessions TO authenticated;
GRANT ALL ON public.user_sessions TO service_role;
ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.videos (
 "category" text,
 "created_at" timestamptz NOT NULL DEFAULT now(),
 "description" text,
 "duration" text,
 "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 "rag_sync_enabled" boolean NOT NULL DEFAULT true,
 "source_citation" text,
 "thumbnail_url" text,
 "title" text NOT NULL,
 "transcript_text" text,
 "updated_at" timestamptz NOT NULL DEFAULT now(),
 "verification_status" text NOT NULL DEFAULT '',
 "video_url" text NOT NULL,
 "views" numeric DEFAULT 0
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.videos TO authenticated;
GRANT ALL ON public.videos TO service_role;
ALTER TABLE public.videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.api_keys ADD FOREIGN KEY("owner_user_id") REFERENCES public.profiles("id");
ALTER TABLE public.calculator_results ADD FOREIGN KEY("calculator_id") REFERENCES public.calculators("id");
ALTER TABLE public.calculator_versions ADD FOREIGN KEY("calculator_id") REFERENCES public.calculators("id");
ALTER TABLE public.cards ADD FOREIGN KEY("section_id") REFERENCES public.sections("id");
ALTER TABLE public.case_events ADD FOREIGN KEY("actor_user_id") REFERENCES public.profiles("id");
ALTER TABLE public.case_events ADD FOREIGN KEY("case_id") REFERENCES public.legal_cases("id");
ALTER TABLE public.case_events ADD FOREIGN KEY("hearing_id") REFERENCES public.hearings("id");
ALTER TABLE public.clients ADD FOREIGN KEY("assigned_lawyer_id") REFERENCES public.profiles("id");
ALTER TABLE public.clients ADD FOREIGN KEY("profile_id") REFERENCES public.profiles("id");
ALTER TABLE public.clients ADD FOREIGN KEY("user_id") REFERENCES public.profiles("id");
ALTER TABLE public.court_evidences ADD FOREIGN KEY("case_id") REFERENCES public.court_cases("id");
ALTER TABLE public.court_evidences ADD FOREIGN KEY("hearing_id") REFERENCES public.court_hearings("id");
ALTER TABLE public.court_hearings ADD FOREIGN KEY("case_id") REFERENCES public.court_cases("id");
ALTER TABLE public.court_pleadings ADD FOREIGN KEY("case_id") REFERENCES public.court_cases("id");
ALTER TABLE public.court_pleadings ADD FOREIGN KEY("hearing_id") REFERENCES public.court_hearings("id");
ALTER TABLE public.court_verdicts ADD FOREIGN KEY("case_id") REFERENCES public.court_cases("id");
ALTER TABLE public.court_verdicts ADD FOREIGN KEY("hearing_id") REFERENCES public.court_hearings("id");
ALTER TABLE public.deed_audits ADD FOREIGN KEY("assigned_lawyer_id") REFERENCES public.lawyers("id");
ALTER TABLE public.document_versions ADD FOREIGN KEY("document_id") REFERENCES public.documents("id");
ALTER TABLE public.document_versions ADD FOREIGN KEY("uploaded_by") REFERENCES public.profiles("id");
ALTER TABLE public.documents ADD FOREIGN KEY("case_id") REFERENCES public.legal_cases("id");
ALTER TABLE public.documents ADD FOREIGN KEY("client_id") REFERENCES public.clients("id");
ALTER TABLE public.documents ADD FOREIGN KEY("consultation_id") REFERENCES public.consultations("id");
ALTER TABLE public.documents ADD FOREIGN KEY("deed_audit_id") REFERENCES public.deed_audits("id");
ALTER TABLE public.documents ADD FOREIGN KEY("owner_user_id") REFERENCES public.profiles("id");
ALTER TABLE public.documents ADD FOREIGN KEY("uploaded_by") REFERENCES public.profiles("id");
ALTER TABLE public.hearings ADD FOREIGN KEY("case_id") REFERENCES public.legal_cases("id");
ALTER TABLE public.hearings ADD FOREIGN KEY("created_by") REFERENCES public.profiles("id");
ALTER TABLE public.hearings ADD FOREIGN KEY("judicial_entity_id") REFERENCES public.judicial_entities("id");
ALTER TABLE public.invoice_items ADD FOREIGN KEY("invoice_id") REFERENCES public.invoices("id");
ALTER TABLE public.invoices ADD FOREIGN KEY("case_id") REFERENCES public.legal_cases("id");
ALTER TABLE public.invoices ADD FOREIGN KEY("client_id") REFERENCES public.clients("id");
ALTER TABLE public.invoices ADD FOREIGN KEY("consultation_id") REFERENCES public.consultations("id");
ALTER TABLE public.invoices ADD FOREIGN KEY("deed_audit_id") REFERENCES public.deed_audits("id");
ALTER TABLE public.invoices ADD FOREIGN KEY("request_id") REFERENCES public.requests("id");
ALTER TABLE public.invoices ADD FOREIGN KEY("user_id") REFERENCES public.profiles("id");
ALTER TABLE public.knowledge_chunks ADD FOREIGN KEY("source_id") REFERENCES public.knowledge_sources("id");
ALTER TABLE public.knowledge_sources ADD FOREIGN KEY("superseded_by_source_id") REFERENCES public.knowledge_sources("id");
ALTER TABLE public.lawsuit_drafts ADD FOREIGN KEY("request_id") REFERENCES public.requests("id");
ALTER TABLE public.lawyers ADD FOREIGN KEY("user_id") REFERENCES public.profiles("id");
ALTER TABLE public.legal_cases ADD FOREIGN KEY("client_id") REFERENCES public.clients("id");
ALTER TABLE public.legal_cases ADD FOREIGN KEY("judicial_entity_id") REFERENCES public.judicial_entities("id");
ALTER TABLE public.legal_cases ADD FOREIGN KEY("lead_lawyer_id") REFERENCES public.lawyers("id");
ALTER TABLE public.legal_cases ADD FOREIGN KEY("source_request_id") REFERENCES public.requests("id");
ALTER TABLE public.messages ADD FOREIGN KEY("conversation_id") REFERENCES public.conversations("id");
ALTER TABLE public.notification_deliveries ADD FOREIGN KEY("notification_id") REFERENCES public.notifications("id");
ALTER TABLE public.notification_deliveries ADD FOREIGN KEY("user_id") REFERENCES public.profiles("id");
ALTER TABLE public.payments ADD FOREIGN KEY("invoice_id") REFERENCES public.invoices("id");
ALTER TABLE public.payments ADD FOREIGN KEY("receipt_document_id") REFERENCES public.documents("id");
ALTER TABLE public.payments ADD FOREIGN KEY("user_id") REFERENCES public.profiles("id");
ALTER TABLE public.payments ADD FOREIGN KEY("verified_by") REFERENCES public.profiles("id");
ALTER TABLE public.requests ADD FOREIGN KEY("user_id") REFERENCES public.profiles("id");
ALTER TABLE public.role_permissions ADD FOREIGN KEY("permission_id") REFERENCES public.permissions("id");
ALTER TABLE public.role_permissions ADD FOREIGN KEY("role_id") REFERENCES public.roles("id");
ALTER TABLE public.subscriptions ADD FOREIGN KEY("user_id") REFERENCES public.profiles("id");
ALTER TABLE public.user_role_assignments ADD FOREIGN KEY("granted_by") REFERENCES public.profiles("id");
ALTER TABLE public.user_role_assignments ADD FOREIGN KEY("role_id") REFERENCES public.roles("id");
ALTER TABLE public.user_role_assignments ADD FOREIGN KEY("user_id") REFERENCES public.profiles("id");
ALTER TABLE public.user_sessions ADD FOREIGN KEY("user_id") REFERENCES public.profiles("id");
CREATE INDEX ON public.api_keys("owner_user_id");
CREATE INDEX ON public.audit_log("user_id");
CREATE INDEX ON public.calculator_results("calculator_id");
CREATE INDEX ON public.calculator_results("user_id");
CREATE INDEX ON public.calculator_versions("calculator_id");
CREATE INDEX ON public.calculator_versions("changed_by");
CREATE INDEX ON public.calculators("updated_by");
CREATE INDEX ON public.cards("section_id");
CREATE INDEX ON public.case_events("actor_user_id");
CREATE INDEX ON public.case_events("case_id");
CREATE INDEX ON public.case_events("hearing_id");
CREATE INDEX ON public.clients("assigned_lawyer_id");
CREATE INDEX ON public.clients("profile_id");
CREATE INDEX ON public.clients("user_id");
CREATE INDEX ON public.consultations("user_id");
CREATE INDEX ON public.conversations("user_id");
CREATE INDEX ON public.court_cases("user_id");
CREATE INDEX ON public.court_evidences("case_id");
CREATE INDEX ON public.court_evidences("hearing_id");
CREATE INDEX ON public.court_evidences("user_id");
CREATE INDEX ON public.court_hearings("case_id");
CREATE INDEX ON public.court_hearings("user_id");
CREATE INDEX ON public.court_pleadings("case_id");
CREATE INDEX ON public.court_pleadings("hearing_id");
CREATE INDEX ON public.court_pleadings("user_id");
CREATE INDEX ON public.court_verdicts("case_id");
CREATE INDEX ON public.court_verdicts("hearing_id");
CREATE INDEX ON public.court_verdicts("user_id");
CREATE INDEX ON public.deed_audits("assigned_lawyer_id");
CREATE INDEX ON public.deed_audits("user_id");
CREATE INDEX ON public.document_versions("document_id");
CREATE INDEX ON public.document_versions("uploaded_by");
CREATE INDEX ON public.documents("case_id");
CREATE INDEX ON public.documents("client_id");
CREATE INDEX ON public.documents("consultation_id");
CREATE INDEX ON public.documents("deed_audit_id");
CREATE INDEX ON public.documents("owner_user_id");
CREATE INDEX ON public.documents("uploaded_by");
CREATE INDEX ON public.feedback("user_id");
CREATE INDEX ON public.hearings("case_id");
CREATE INDEX ON public.hearings("created_by");
CREATE INDEX ON public.hearings("judicial_entity_id");
CREATE INDEX ON public.invoice_items("invoice_id");
CREATE INDEX ON public.invoices("case_id");
CREATE INDEX ON public.invoices("client_id");
CREATE INDEX ON public.invoices("consultation_id");
CREATE INDEX ON public.invoices("deed_audit_id");
CREATE INDEX ON public.invoices("request_id");
CREATE INDEX ON public.invoices("user_id");
CREATE INDEX ON public.judicial_entities("reviewed_by");
CREATE INDEX ON public.knowledge_chunks("source_id");
CREATE INDEX ON public.knowledge_sources("superseded_by_source_id");
CREATE INDEX ON public.knowledge_sources("verified_by");
CREATE INDEX ON public.lawsuit_drafts("request_id");
CREATE INDEX ON public.lawyers("user_id");
CREATE INDEX ON public.legacy_user_migrations("legacy_user_id");
CREATE INDEX ON public.legacy_user_migrations("mapped_user_id");
CREATE INDEX ON public.legal_cases("client_id");
CREATE INDEX ON public.legal_cases("judicial_entity_id");
CREATE INDEX ON public.legal_cases("lead_lawyer_id");
CREATE INDEX ON public.legal_cases("source_request_id");
CREATE INDEX ON public.messages("conversation_id");
CREATE INDEX ON public.notification_deliveries("notification_id");
CREATE INDEX ON public.notification_deliveries("user_id");
CREATE INDEX ON public.payments("invoice_id");
CREATE INDEX ON public.payments("receipt_document_id");
CREATE INDEX ON public.payments("user_id");
CREATE INDEX ON public.payments("verified_by");
CREATE INDEX ON public.platform_reviews("user_id");
CREATE INDEX ON public.requests("user_id");
CREATE INDEX ON public.role_permissions("permission_id");
CREATE INDEX ON public.role_permissions("role_id");
CREATE INDEX ON public.subscriptions("user_id");
CREATE INDEX ON public.user_favorites("user_id");
CREATE INDEX ON public.user_role_assignments("granted_by");
CREATE INDEX ON public.user_role_assignments("role_id");
CREATE INDEX ON public.user_role_assignments("user_id");
CREATE INDEX ON public.user_roles("user_id");
CREATE INDEX ON public.user_sessions("user_id");
CREATE FUNCTION public.has_role(_user_id uuid,_role public.app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role=_role) OR EXISTS(SELECT 1 FROM public.user_role_assignments a JOIN public.roles r ON r.id=a.role_id WHERE a.user_id=_user_id AND r.code=_role::text AND (a.expires_at IS NULL OR a.expires_at>now())); $$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid,public.app_role) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid,public.app_role) TO authenticated,service_role;
CREATE FUNCTION public.can_access_legal_case(_case_id uuid,_user_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.legal_cases l JOIN public.clients c ON c.id=l.client_id WHERE l.id=_case_id AND (c.user_id=_user_id OR c.profile_id=_user_id OR l.lead_lawyer_id=_user_id)) OR public.has_role(_user_id,'admin'); $$;
REVOKE EXECUTE ON FUNCTION public.can_access_legal_case(uuid,uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.can_access_legal_case(uuid,uuid) TO authenticated,service_role;
CREATE POLICY read_access ON public.ai_provider_credentials FOR SELECT TO authenticated USING ((false OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY insert_access ON public.ai_provider_credentials FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY update_access ON public.ai_provider_credentials FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()),'admin'))) WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY delete_access ON public.ai_provider_credentials FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY read_access ON public.api_keys FOR SELECT TO authenticated USING ((owner_user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY insert_access ON public.api_keys FOR INSERT TO authenticated WITH CHECK ((owner_user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY update_access ON public.api_keys FOR UPDATE TO authenticated USING ((owner_user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin')))) WITH CHECK ((owner_user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY delete_access ON public.api_keys FOR DELETE TO authenticated USING ((owner_user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
GRANT SELECT ON public.app_settings TO anon;
CREATE POLICY public_read ON public.app_settings FOR SELECT TO anon USING (key IN ('platform_identity','brand_logo','banner_aspect_ratio','splash_screen_enabled','auth_methods_config','payment_settings','contact_settings','news_ticker','consultation_settings'));
CREATE POLICY read_access ON public.app_settings FOR SELECT TO authenticated USING ((key IN ('platform_identity','brand_logo','banner_aspect_ratio','splash_screen_enabled','auth_methods_config','payment_settings','contact_settings','news_ticker','consultation_settings') OR (false OR (select public.has_role((select auth.uid()),'admin')))));
CREATE POLICY insert_access ON public.app_settings FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY update_access ON public.app_settings FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()),'admin'))) WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY delete_access ON public.app_settings FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY read_access ON public.audit_log FOR SELECT TO authenticated USING ((false OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY insert_access ON public.audit_log FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY update_access ON public.audit_log FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()),'admin'))) WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY delete_access ON public.audit_log FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()),'admin')));
GRANT SELECT ON public.banners TO anon;
CREATE POLICY public_read ON public.banners FOR SELECT TO anon USING (visible IS TRUE);
CREATE POLICY read_access ON public.banners FOR SELECT TO authenticated USING ((visible IS TRUE OR (false OR (select public.has_role((select auth.uid()),'admin')))));
CREATE POLICY insert_access ON public.banners FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY update_access ON public.banners FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()),'admin'))) WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY delete_access ON public.banners FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY read_access ON public.calculator_results FOR SELECT TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY insert_access ON public.calculator_results FOR INSERT TO authenticated WITH CHECK ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY update_access ON public.calculator_results FOR UPDATE TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin')))) WITH CHECK ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY delete_access ON public.calculator_results FOR DELETE TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY read_access ON public.calculator_versions FOR SELECT TO authenticated USING ((false OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY insert_access ON public.calculator_versions FOR INSERT TO authenticated WITH CHECK ((false OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY update_access ON public.calculator_versions FOR UPDATE TO authenticated USING ((false OR (select public.has_role((select auth.uid()),'admin')))) WITH CHECK ((false OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY delete_access ON public.calculator_versions FOR DELETE TO authenticated USING ((false OR (select public.has_role((select auth.uid()),'admin'))));
GRANT SELECT ON public.calculators TO anon;
CREATE POLICY public_read ON public.calculators FOR SELECT TO anon USING (visible IS NOT FALSE);
CREATE POLICY read_access ON public.calculators FOR SELECT TO authenticated USING ((visible IS NOT FALSE OR (false OR (select public.has_role((select auth.uid()),'admin')))));
CREATE POLICY insert_access ON public.calculators FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY update_access ON public.calculators FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()),'admin'))) WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY delete_access ON public.calculators FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()),'admin')));
GRANT SELECT ON public.cards TO anon;
CREATE POLICY public_read ON public.cards FOR SELECT TO anon USING (visible IS NOT FALSE AND hidden IS NOT TRUE);
CREATE POLICY read_access ON public.cards FOR SELECT TO authenticated USING ((visible IS NOT FALSE AND hidden IS NOT TRUE OR (false OR (select public.has_role((select auth.uid()),'admin')))));
CREATE POLICY insert_access ON public.cards FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY update_access ON public.cards FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()),'admin'))) WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY delete_access ON public.cards FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY read_access ON public.case_events FOR SELECT TO authenticated USING ((public.can_access_legal_case(case_id,(select auth.uid())) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY insert_access ON public.case_events FOR INSERT TO authenticated WITH CHECK ((public.can_access_legal_case(case_id,(select auth.uid())) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY update_access ON public.case_events FOR UPDATE TO authenticated USING ((public.can_access_legal_case(case_id,(select auth.uid())) OR (select public.has_role((select auth.uid()),'admin')))) WITH CHECK ((public.can_access_legal_case(case_id,(select auth.uid())) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY delete_access ON public.case_events FOR DELETE TO authenticated USING ((public.can_access_legal_case(case_id,(select auth.uid())) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY read_access ON public.clients FOR SELECT TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY insert_access ON public.clients FOR INSERT TO authenticated WITH CHECK ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY update_access ON public.clients FOR UPDATE TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin')))) WITH CHECK ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY delete_access ON public.clients FOR DELETE TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY read_access ON public.consultations FOR SELECT TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY insert_access ON public.consultations FOR INSERT TO authenticated WITH CHECK ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY update_access ON public.consultations FOR UPDATE TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin')))) WITH CHECK ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY delete_access ON public.consultations FOR DELETE TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
GRANT SELECT ON public.content TO anon;
CREATE POLICY public_read ON public.content FOR SELECT TO anon USING (visible IS TRUE);
CREATE POLICY read_access ON public.content FOR SELECT TO authenticated USING ((visible IS TRUE OR (false OR (select public.has_role((select auth.uid()),'admin')))));
CREATE POLICY insert_access ON public.content FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY update_access ON public.content FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()),'admin'))) WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY delete_access ON public.content FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY read_access ON public.conversations FOR SELECT TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY insert_access ON public.conversations FOR INSERT TO authenticated WITH CHECK ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY update_access ON public.conversations FOR UPDATE TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin')))) WITH CHECK ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY delete_access ON public.conversations FOR DELETE TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY read_access ON public.court_cases FOR SELECT TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY insert_access ON public.court_cases FOR INSERT TO authenticated WITH CHECK ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY update_access ON public.court_cases FOR UPDATE TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin')))) WITH CHECK ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY delete_access ON public.court_cases FOR DELETE TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY read_access ON public.court_evidences FOR SELECT TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY insert_access ON public.court_evidences FOR INSERT TO authenticated WITH CHECK ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY update_access ON public.court_evidences FOR UPDATE TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin')))) WITH CHECK ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY delete_access ON public.court_evidences FOR DELETE TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY read_access ON public.court_hearings FOR SELECT TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY insert_access ON public.court_hearings FOR INSERT TO authenticated WITH CHECK ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY update_access ON public.court_hearings FOR UPDATE TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin')))) WITH CHECK ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY delete_access ON public.court_hearings FOR DELETE TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY read_access ON public.court_pleadings FOR SELECT TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY insert_access ON public.court_pleadings FOR INSERT TO authenticated WITH CHECK ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY update_access ON public.court_pleadings FOR UPDATE TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin')))) WITH CHECK ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY delete_access ON public.court_pleadings FOR DELETE TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY read_access ON public.court_verdicts FOR SELECT TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY insert_access ON public.court_verdicts FOR INSERT TO authenticated WITH CHECK ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY update_access ON public.court_verdicts FOR UPDATE TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin')))) WITH CHECK ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY delete_access ON public.court_verdicts FOR DELETE TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY read_access ON public.deed_audits FOR SELECT TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY insert_access ON public.deed_audits FOR INSERT TO authenticated WITH CHECK ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY update_access ON public.deed_audits FOR UPDATE TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin')))) WITH CHECK ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY delete_access ON public.deed_audits FOR DELETE TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY read_access ON public.document_versions FOR SELECT TO authenticated USING ((EXISTS(SELECT 1 FROM public.documents d WHERE d.id=document_id AND d.owner_user_id=(select auth.uid())) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY insert_access ON public.document_versions FOR INSERT TO authenticated WITH CHECK ((EXISTS(SELECT 1 FROM public.documents d WHERE d.id=document_id AND d.owner_user_id=(select auth.uid())) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY update_access ON public.document_versions FOR UPDATE TO authenticated USING ((EXISTS(SELECT 1 FROM public.documents d WHERE d.id=document_id AND d.owner_user_id=(select auth.uid())) OR (select public.has_role((select auth.uid()),'admin')))) WITH CHECK ((EXISTS(SELECT 1 FROM public.documents d WHERE d.id=document_id AND d.owner_user_id=(select auth.uid())) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY delete_access ON public.document_versions FOR DELETE TO authenticated USING ((EXISTS(SELECT 1 FROM public.documents d WHERE d.id=document_id AND d.owner_user_id=(select auth.uid())) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY read_access ON public.documents FOR SELECT TO authenticated USING ((owner_user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY insert_access ON public.documents FOR INSERT TO authenticated WITH CHECK ((owner_user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY update_access ON public.documents FOR UPDATE TO authenticated USING ((owner_user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin')))) WITH CHECK ((owner_user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY delete_access ON public.documents FOR DELETE TO authenticated USING ((owner_user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY read_access ON public.feedback FOR SELECT TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY insert_access ON public.feedback FOR INSERT TO authenticated WITH CHECK ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY update_access ON public.feedback FOR UPDATE TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin')))) WITH CHECK ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY delete_access ON public.feedback FOR DELETE TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY read_access ON public.hearings FOR SELECT TO authenticated USING ((public.can_access_legal_case(case_id,(select auth.uid())) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY insert_access ON public.hearings FOR INSERT TO authenticated WITH CHECK ((public.can_access_legal_case(case_id,(select auth.uid())) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY update_access ON public.hearings FOR UPDATE TO authenticated USING ((public.can_access_legal_case(case_id,(select auth.uid())) OR (select public.has_role((select auth.uid()),'admin')))) WITH CHECK ((public.can_access_legal_case(case_id,(select auth.uid())) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY delete_access ON public.hearings FOR DELETE TO authenticated USING ((public.can_access_legal_case(case_id,(select auth.uid())) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY read_access ON public.invoice_items FOR SELECT TO authenticated USING ((EXISTS(SELECT 1 FROM public.invoices i WHERE i.id=invoice_id AND i.user_id=(select auth.uid())) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY insert_access ON public.invoice_items FOR INSERT TO authenticated WITH CHECK ((EXISTS(SELECT 1 FROM public.invoices i WHERE i.id=invoice_id AND i.user_id=(select auth.uid())) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY update_access ON public.invoice_items FOR UPDATE TO authenticated USING ((EXISTS(SELECT 1 FROM public.invoices i WHERE i.id=invoice_id AND i.user_id=(select auth.uid())) OR (select public.has_role((select auth.uid()),'admin')))) WITH CHECK ((EXISTS(SELECT 1 FROM public.invoices i WHERE i.id=invoice_id AND i.user_id=(select auth.uid())) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY delete_access ON public.invoice_items FOR DELETE TO authenticated USING ((EXISTS(SELECT 1 FROM public.invoices i WHERE i.id=invoice_id AND i.user_id=(select auth.uid())) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY read_access ON public.invoices FOR SELECT TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY insert_access ON public.invoices FOR INSERT TO authenticated WITH CHECK ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY update_access ON public.invoices FOR UPDATE TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin')))) WITH CHECK ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY delete_access ON public.invoices FOR DELETE TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
GRANT SELECT ON public.judicial_entities TO anon;
CREATE POLICY public_read ON public.judicial_entities FOR SELECT TO anon USING (is_published IS TRUE AND is_archived IS FALSE);
CREATE POLICY read_access ON public.judicial_entities FOR SELECT TO authenticated USING ((is_published IS TRUE AND is_archived IS FALSE OR (false OR (select public.has_role((select auth.uid()),'admin')))));
CREATE POLICY insert_access ON public.judicial_entities FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY update_access ON public.judicial_entities FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()),'admin'))) WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY delete_access ON public.judicial_entities FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()),'admin')));
GRANT SELECT ON public.knowledge_chunks TO anon;
CREATE POLICY public_read ON public.knowledge_chunks FOR SELECT TO anon USING (EXISTS(SELECT 1 FROM public.knowledge_sources k WHERE k.id=source_id AND k.verification_status IN ('verified','published')));
CREATE POLICY read_access ON public.knowledge_chunks FOR SELECT TO authenticated USING ((EXISTS(SELECT 1 FROM public.knowledge_sources k WHERE k.id=source_id AND k.verification_status IN ('verified','published')) OR (false OR (select public.has_role((select auth.uid()),'admin')))));
CREATE POLICY insert_access ON public.knowledge_chunks FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY update_access ON public.knowledge_chunks FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()),'admin'))) WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY delete_access ON public.knowledge_chunks FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()),'admin')));
GRANT SELECT ON public.knowledge_sources TO anon;
CREATE POLICY public_read ON public.knowledge_sources FOR SELECT TO anon USING (verification_status IN ('verified','published'));
CREATE POLICY read_access ON public.knowledge_sources FOR SELECT TO authenticated USING ((verification_status IN ('verified','published') OR (false OR (select public.has_role((select auth.uid()),'admin')))));
CREATE POLICY insert_access ON public.knowledge_sources FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY update_access ON public.knowledge_sources FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()),'admin'))) WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY delete_access ON public.knowledge_sources FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY read_access ON public.lawsuit_drafts FOR SELECT TO authenticated USING ((false OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY insert_access ON public.lawsuit_drafts FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY update_access ON public.lawsuit_drafts FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()),'admin'))) WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY delete_access ON public.lawsuit_drafts FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()),'admin')));
GRANT SELECT ON public.lawyers TO anon;
CREATE POLICY public_read ON public.lawyers FOR SELECT TO anon USING (is_active IS TRUE);
CREATE POLICY read_access ON public.lawyers FOR SELECT TO authenticated USING ((is_active IS TRUE OR (user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin')))));
CREATE POLICY insert_access ON public.lawyers FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY update_access ON public.lawyers FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()),'admin'))) WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY delete_access ON public.lawyers FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY read_access ON public.legacy_user_migrations FOR SELECT TO authenticated USING ((false OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY insert_access ON public.legacy_user_migrations FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY update_access ON public.legacy_user_migrations FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()),'admin'))) WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY delete_access ON public.legacy_user_migrations FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY read_access ON public.legal_cases FOR SELECT TO authenticated USING ((public.can_access_legal_case(id,(select auth.uid())) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY insert_access ON public.legal_cases FOR INSERT TO authenticated WITH CHECK ((public.can_access_legal_case(id,(select auth.uid())) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY update_access ON public.legal_cases FOR UPDATE TO authenticated USING ((public.can_access_legal_case(id,(select auth.uid())) OR (select public.has_role((select auth.uid()),'admin')))) WITH CHECK ((public.can_access_legal_case(id,(select auth.uid())) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY delete_access ON public.legal_cases FOR DELETE TO authenticated USING ((public.can_access_legal_case(id,(select auth.uid())) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY read_access ON public.messages FOR SELECT TO authenticated USING ((EXISTS(SELECT 1 FROM public.conversations c WHERE c.id=conversation_id AND c.user_id=(select auth.uid())) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY insert_access ON public.messages FOR INSERT TO authenticated WITH CHECK ((EXISTS(SELECT 1 FROM public.conversations c WHERE c.id=conversation_id AND c.user_id=(select auth.uid())) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY update_access ON public.messages FOR UPDATE TO authenticated USING ((EXISTS(SELECT 1 FROM public.conversations c WHERE c.id=conversation_id AND c.user_id=(select auth.uid())) OR (select public.has_role((select auth.uid()),'admin')))) WITH CHECK ((EXISTS(SELECT 1 FROM public.conversations c WHERE c.id=conversation_id AND c.user_id=(select auth.uid())) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY delete_access ON public.messages FOR DELETE TO authenticated USING ((EXISTS(SELECT 1 FROM public.conversations c WHERE c.id=conversation_id AND c.user_id=(select auth.uid())) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY read_access ON public.notification_deliveries FOR SELECT TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY insert_access ON public.notification_deliveries FOR INSERT TO authenticated WITH CHECK ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY update_access ON public.notification_deliveries FOR UPDATE TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin')))) WITH CHECK ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY delete_access ON public.notification_deliveries FOR DELETE TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY read_access ON public.notifications FOR SELECT TO authenticated USING ((false OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY insert_access ON public.notifications FOR INSERT TO authenticated WITH CHECK ((false OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY update_access ON public.notifications FOR UPDATE TO authenticated USING ((false OR (select public.has_role((select auth.uid()),'admin')))) WITH CHECK ((false OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY delete_access ON public.notifications FOR DELETE TO authenticated USING ((false OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY read_access ON public.payments FOR SELECT TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY insert_access ON public.payments FOR INSERT TO authenticated WITH CHECK ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY update_access ON public.payments FOR UPDATE TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin')))) WITH CHECK ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY delete_access ON public.payments FOR DELETE TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY read_access ON public.permissions FOR SELECT TO authenticated USING ((false OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY insert_access ON public.permissions FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY update_access ON public.permissions FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()),'admin'))) WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY delete_access ON public.permissions FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()),'admin')));
GRANT SELECT ON public.platform_reviews TO anon;
CREATE POLICY public_read ON public.platform_reviews FOR SELECT TO anon USING (is_published IS TRUE);
CREATE POLICY read_access ON public.platform_reviews FOR SELECT TO authenticated USING ((is_published IS TRUE OR (user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin')))));
CREATE POLICY insert_access ON public.platform_reviews FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY update_access ON public.platform_reviews FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()),'admin'))) WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY delete_access ON public.platform_reviews FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()),'admin')));
GRANT SELECT ON public.posts TO anon;
CREATE POLICY public_read ON public.posts FOR SELECT TO anon USING (true);
CREATE POLICY read_access ON public.posts FOR SELECT TO authenticated USING ((true OR (false OR (select public.has_role((select auth.uid()),'admin')))));
CREATE POLICY insert_access ON public.posts FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY update_access ON public.posts FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()),'admin'))) WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY delete_access ON public.posts FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY read_access ON public.profiles FOR SELECT TO authenticated USING ((id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY insert_access ON public.profiles FOR INSERT TO authenticated WITH CHECK ((id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY update_access ON public.profiles FOR UPDATE TO authenticated USING ((id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin')))) WITH CHECK ((id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY delete_access ON public.profiles FOR DELETE TO authenticated USING ((id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY read_access ON public.requests FOR SELECT TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY insert_access ON public.requests FOR INSERT TO authenticated WITH CHECK ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY update_access ON public.requests FOR UPDATE TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin')))) WITH CHECK ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY delete_access ON public.requests FOR DELETE TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY read_access ON public.role_permissions FOR SELECT TO authenticated USING ((false OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY insert_access ON public.role_permissions FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY update_access ON public.role_permissions FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()),'admin'))) WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY delete_access ON public.role_permissions FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY read_access ON public.roles FOR SELECT TO authenticated USING ((false OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY insert_access ON public.roles FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY update_access ON public.roles FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()),'admin'))) WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY delete_access ON public.roles FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()),'admin')));
GRANT SELECT ON public.sections TO anon;
CREATE POLICY public_read ON public.sections FOR SELECT TO anon USING (visible IS NOT FALSE);
CREATE POLICY read_access ON public.sections FOR SELECT TO authenticated USING ((visible IS NOT FALSE OR (false OR (select public.has_role((select auth.uid()),'admin')))));
CREATE POLICY insert_access ON public.sections FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY update_access ON public.sections FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()),'admin'))) WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY delete_access ON public.sections FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY read_access ON public.subscriptions FOR SELECT TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY insert_access ON public.subscriptions FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY update_access ON public.subscriptions FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()),'admin'))) WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY delete_access ON public.subscriptions FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY read_access ON public.user_favorites FOR SELECT TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY insert_access ON public.user_favorites FOR INSERT TO authenticated WITH CHECK ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY update_access ON public.user_favorites FOR UPDATE TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin')))) WITH CHECK ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY delete_access ON public.user_favorites FOR DELETE TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY read_access ON public.user_role_assignments FOR SELECT TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY insert_access ON public.user_role_assignments FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY update_access ON public.user_role_assignments FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()),'admin'))) WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY delete_access ON public.user_role_assignments FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY read_access ON public.user_roles FOR SELECT TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY insert_access ON public.user_roles FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY update_access ON public.user_roles FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()),'admin'))) WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY delete_access ON public.user_roles FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY read_access ON public.user_sessions FOR SELECT TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY insert_access ON public.user_sessions FOR INSERT TO authenticated WITH CHECK ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY update_access ON public.user_sessions FOR UPDATE TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin')))) WITH CHECK ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
CREATE POLICY delete_access ON public.user_sessions FOR DELETE TO authenticated USING ((user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin'))));
GRANT SELECT ON public.videos TO anon;
CREATE POLICY public_read ON public.videos FOR SELECT TO anon USING (true);
CREATE POLICY read_access ON public.videos FOR SELECT TO authenticated USING ((true OR (false OR (select public.has_role((select auth.uid()),'admin')))));
CREATE POLICY insert_access ON public.videos FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY update_access ON public.videos FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()),'admin'))) WITH CHECK ((select public.has_role((select auth.uid()),'admin')));
CREATE POLICY delete_access ON public.videos FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()),'admin')));
COMMENT ON COLUMN public.profiles.role IS 'Deprecated display field; privileges are determined exclusively by protected role tables.';
CREATE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN INSERT INTO public.profiles(id,email,full_name,phone,status) VALUES(NEW.id,NEW.email,NEW.raw_user_meta_data->>'full_name',NEW.raw_user_meta_data->>'phone','active') ON CONFLICT(id) DO NOTHING; INSERT INTO public.user_roles(user_id,role) VALUES(NEW.id,'user') ON CONFLICT DO NOTHING; RETURN NEW; END $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
CREATE FUNCTION public.claim_legacy_user_identity() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE uid uuid := auth.uid(); mail text; old_id uuid; matches integer; r record; BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;
 SELECT email INTO mail FROM auth.users WHERE id=uid AND email_confirmed_at IS NOT NULL;
 IF mail IS NULL THEN RETURN jsonb_build_object('claimed',false); END IF;
 SELECT count(*) INTO matches FROM public.legacy_user_migrations WHERE lower(email)=lower(mail);
 IF matches<>1 THEN RETURN jsonb_build_object('claimed',false,'reason','unmatched_or_ambiguous'); END IF;
 SELECT legacy_user_id INTO old_id FROM public.legacy_user_migrations WHERE lower(email)=lower(mail) AND (mapped_user_id IS NULL OR mapped_user_id=uid) FOR UPDATE;
 IF old_id IS NULL THEN RETURN jsonb_build_object('claimed',false); END IF;
 UPDATE public.profiles p SET full_name=coalesce(m.full_name,p.full_name),phone=coalesce(m.phone,p.phone) FROM public.legacy_user_migrations m WHERE p.id=uid AND m.legacy_user_id=old_id;
 FOR r IN SELECT table_name,column_name FROM information_schema.columns WHERE table_schema='public' AND column_name IN ('user_id','owner_user_id','uploaded_by','created_by','changed_by','updated_by','verified_by','reviewed_by','granted_by','actor_user_id','lead_lawyer_id','assigned_lawyer_id','profile_id') AND data_type='uuid' LOOP EXECUTE format('UPDATE public.%I SET %I=$1 WHERE %I=$2',r.table_name,r.column_name,r.column_name) USING uid,old_id; END LOOP;
 UPDATE public.legacy_user_migrations SET mapped_user_id=uid,claimed_at=now() WHERE legacy_user_id=old_id;
 RETURN jsonb_build_object('claimed',true); END $$;
REVOKE EXECUTE ON FUNCTION public.claim_legacy_user_identity() FROM public,anon;
GRANT EXECUTE ON FUNCTION public.claim_legacy_user_identity() TO authenticated;
