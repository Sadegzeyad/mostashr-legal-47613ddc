export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      ai_provider_credentials: {
        Row: {
          encrypted_value: string
          provider: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          encrypted_value: string
          provider: string
          updated_at?: string
        }
        Update: {
          encrypted_value?: string
          provider?: string
          updated_at?: string
        }
        Relationships: []
      }
      ai_provider_keys: {
        Row: {
          active: boolean
          encrypted_value: string
          id: string
          last_four: string
          models: NonNullable<Json>
          provider: string
          selected_model: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          encrypted_value: string
          id?: string
          last_four: string
          models?: NonNullable<Json>
          provider: string
          selected_model?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          encrypted_value?: string
          id?: string
          last_four?: string
          models?: NonNullable<Json>
          provider?: string
          selected_model?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      api_keys: {
        Row: {
          created_at: string
          expires_at: string | null
          id: string
          key_hash: string
          key_prefix: string
          last_used_at: string | null
          name: string
          owner_user_id: string
          rate_limit_per_min: number
          revoked_at: string | null
          scopes: string[]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string | null
          id?: string
          key_hash: string
          key_prefix: string
          last_used_at?: string | null
          name: string
          owner_user_id: string
          rate_limit_per_min?: number
          revoked_at?: string | null
          scopes?: string[]
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          id?: string
          key_hash?: string
          key_prefix?: string
          last_used_at?: string | null
          name?: string
          owner_user_id?: string
          rate_limit_per_min?: number
          revoked_at?: string | null
          scopes?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "api_keys_owner_user_id_fkey"
            columns: ["owner_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      app_settings: {
        Row: {
          key: string
          updated_at: string | null
          value: Json | null
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string | null
          value?: Json | null
        }
        Update: {
          key?: string
          updated_at?: string | null
          value?: Json | null
        }
        Relationships: []
      }
      audit_log: {
        Row: {
          action: string | null
          actor_role: string | null
          after: Json | null
          before: Json | null
          created_at: string | null
          id: string
          ip_address: string | null
          reason: string | null
          request_id: string | null
          target_id: string | null
          target_type: string | null
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action?: string | null
          actor_role?: string | null
          after?: Json | null
          before?: Json | null
          created_at?: string | null
          id?: string
          ip_address?: string | null
          reason?: string | null
          request_id?: string | null
          target_id?: string | null
          target_type?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string | null
          actor_role?: string | null
          after?: Json | null
          before?: Json | null
          created_at?: string | null
          id?: string
          ip_address?: string | null
          reason?: string | null
          request_id?: string | null
          target_id?: string | null
          target_type?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      banners: {
        Row: {
          button_label: string | null
          button_link: string | null
          created_at: string | null
          id: string
          image_url: string | null
          order_num: number | null
          subtitle: string | null
          title: string
          updated_at: string | null
          visible: boolean | null
        }
        ComputedFields: never
        Insert: {
          button_label?: string | null
          button_link?: string | null
          created_at?: string | null
          id?: string
          image_url?: string | null
          order_num?: number | null
          subtitle?: string | null
          title: string
          updated_at?: string | null
          visible?: boolean | null
        }
        Update: {
          button_label?: string | null
          button_link?: string | null
          created_at?: string | null
          id?: string
          image_url?: string | null
          order_num?: number | null
          subtitle?: string | null
          title?: string
          updated_at?: string | null
          visible?: boolean | null
        }
        Relationships: []
      }
      calculator_results: {
        Row: {
          calculator_id: string | null
          created_at: string | null
          id: string
          inputs: Json | null
          result: Json | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          calculator_id?: string | null
          created_at?: string | null
          id?: string
          inputs?: Json | null
          result?: Json | null
          user_id?: string | null
        }
        Update: {
          calculator_id?: string | null
          created_at?: string | null
          id?: string
          inputs?: Json | null
          result?: Json | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "calculator_results_calculator_id_fkey"
            columns: ["calculator_id"]
            isOneToOne: false
            referencedRelation: "calculators"
            referencedColumns: ["id"]
          },
        ]
      }
      calculator_versions: {
        Row: {
          calculator_id: string | null
          changed_by: string | null
          config: NonNullable<Json>
          created_at: string | null
          id: string
          note: string | null
        }
        ComputedFields: never
        Insert: {
          calculator_id?: string | null
          changed_by?: string | null
          config: NonNullable<Json>
          created_at?: string | null
          id?: string
          note?: string | null
        }
        Update: {
          calculator_id?: string | null
          changed_by?: string | null
          config?: NonNullable<Json>
          created_at?: string | null
          id?: string
          note?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "calculator_versions_calculator_id_fkey"
            columns: ["calculator_id"]
            isOneToOne: false
            referencedRelation: "calculators"
            referencedColumns: ["id"]
          },
        ]
      }
      calculators: {
        Row: {
          category: string | null
          created_at: string | null
          description: string | null
          draft: Json | null
          formula: Json | null
          icon: string | null
          id: string
          published: Json | null
          published_at: string | null
          ratios: Json | null
          references: Json | null
          status: string | null
          test_cases: Json | null
          title: string | null
          updated_at: string | null
          updated_by: string | null
          variables: Json | null
          version: string | null
          visible: boolean | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string | null
          description?: string | null
          draft?: Json | null
          formula?: Json | null
          icon?: string | null
          id: string
          published?: Json | null
          published_at?: string | null
          ratios?: Json | null
          references?: Json | null
          status?: string | null
          test_cases?: Json | null
          title?: string | null
          updated_at?: string | null
          updated_by?: string | null
          variables?: Json | null
          version?: string | null
          visible?: boolean | null
        }
        Update: {
          category?: string | null
          created_at?: string | null
          description?: string | null
          draft?: Json | null
          formula?: Json | null
          icon?: string | null
          id?: string
          published?: Json | null
          published_at?: string | null
          ratios?: Json | null
          references?: Json | null
          status?: string | null
          test_cases?: Json | null
          title?: string | null
          updated_at?: string | null
          updated_by?: string | null
          variables?: Json | null
          version?: string | null
          visible?: boolean | null
        }
        Relationships: []
      }
      cards: {
        Row: {
          action: string | null
          badge: string | null
          created_at: string | null
          description: string | null
          hidden: boolean | null
          icon: string | null
          id: string
          is_paid: boolean | null
          merged_into: string | null
          priority: number | null
          requires_login: boolean | null
          section_id: string | null
          short_title: string | null
          show_in: string[] | null
          sub_cards: Json | null
          title: string
          updated_at: string | null
          visible: boolean | null
        }
        ComputedFields: never
        Insert: {
          action?: string | null
          badge?: string | null
          created_at?: string | null
          description?: string | null
          hidden?: boolean | null
          icon?: string | null
          id: string
          is_paid?: boolean | null
          merged_into?: string | null
          priority?: number | null
          requires_login?: boolean | null
          section_id?: string | null
          short_title?: string | null
          show_in?: string[] | null
          sub_cards?: Json | null
          title: string
          updated_at?: string | null
          visible?: boolean | null
        }
        Update: {
          action?: string | null
          badge?: string | null
          created_at?: string | null
          description?: string | null
          hidden?: boolean | null
          icon?: string | null
          id?: string
          is_paid?: boolean | null
          merged_into?: string | null
          priority?: number | null
          requires_login?: boolean | null
          section_id?: string | null
          short_title?: string | null
          show_in?: string[] | null
          sub_cards?: Json | null
          title?: string
          updated_at?: string | null
          visible?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "cards_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "sections"
            referencedColumns: ["id"]
          },
        ]
      }
      case_events: {
        Row: {
          actor_user_id: string | null
          case_id: string
          created_at: string
          details: NonNullable<Json>
          event_type: string
          hearing_id: string | null
          id: string
          is_visible_to_client: boolean
          title: string
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          case_id: string
          created_at?: string
          details?: NonNullable<Json>
          event_type: string
          hearing_id?: string | null
          id?: string
          is_visible_to_client?: boolean
          title: string
        }
        Update: {
          actor_user_id?: string | null
          case_id?: string
          created_at?: string
          details?: NonNullable<Json>
          event_type?: string
          hearing_id?: string | null
          id?: string
          is_visible_to_client?: boolean
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "case_events_actor_user_id_fkey"
            columns: ["actor_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "case_events_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "legal_cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "case_events_hearing_id_fkey"
            columns: ["hearing_id"]
            isOneToOne: false
            referencedRelation: "hearings"
            referencedColumns: ["id"]
          },
        ]
      }
      citation_rejections: {
        Row: {
          article_number: string | null
          created_at: string
          id: string
          law_name: string | null
          reason: string
          rejected_text: string
        }
        ComputedFields: never
        Insert: {
          article_number?: string | null
          created_at?: string
          id?: string
          law_name?: string | null
          reason: string
          rejected_text: string
        }
        Update: {
          article_number?: string | null
          created_at?: string
          id?: string
          law_name?: string | null
          reason?: string
          rejected_text?: string
        }
        Relationships: []
      }
      clients: {
        Row: {
          address: string | null
          assigned_lawyer_id: string | null
          client_type: string
          conflict_notes: string | null
          created_at: string
          email: string | null
          full_name: string
          id: string
          is_vip: boolean
          national_or_cr_no: string | null
          phone: string
          profile_id: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          assigned_lawyer_id?: string | null
          client_type: string
          conflict_notes?: string | null
          created_at?: string
          email?: string | null
          full_name: string
          id?: string
          is_vip?: boolean
          national_or_cr_no?: string | null
          phone: string
          profile_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          address?: string | null
          assigned_lawyer_id?: string | null
          client_type?: string
          conflict_notes?: string | null
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          is_vip?: boolean
          national_or_cr_no?: string | null
          phone?: string
          profile_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "clients_assigned_lawyer_id_fkey"
            columns: ["assigned_lawyer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clients_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clients_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      consultations: {
        Row: {
          amount: number
          attachments: string[]
          created_at: string
          full_name: string
          id: string
          is_paid: boolean
          legal_opinion: string | null
          payment_receipt: string | null
          payment_status: string
          phone: string
          question: string
          status: string
          tracking_number: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          attachments?: string[]
          created_at?: string
          full_name: string
          id?: string
          is_paid?: boolean
          legal_opinion?: string | null
          payment_receipt?: string | null
          payment_status?: string
          phone: string
          question: string
          status?: string
          tracking_number?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          attachments?: string[]
          created_at?: string
          full_name?: string
          id?: string
          is_paid?: boolean
          legal_opinion?: string | null
          payment_receipt?: string | null
          payment_status?: string
          phone?: string
          question?: string
          status?: string
          tracking_number?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      content: {
        Row: {
          amendment_status: string
          category: string | null
          created_at: string | null
          description: string | null
          downloads_count: number | null
          effective_date: string | null
          extracted_text: string | null
          file_size: number | null
          file_url: string | null
          id: string
          jurisdiction_scope: string
          law_number: string | null
          rag_sync_enabled: boolean
          source_citation: string | null
          title: string | null
          type: string | null
          updated_at: string
          verification_status: string
          visible: boolean | null
        }
        ComputedFields: never
        Insert: {
          amendment_status?: string
          category?: string | null
          created_at?: string | null
          description?: string | null
          downloads_count?: number | null
          effective_date?: string | null
          extracted_text?: string | null
          file_size?: number | null
          file_url?: string | null
          id?: string
          jurisdiction_scope?: string
          law_number?: string | null
          rag_sync_enabled?: boolean
          source_citation?: string | null
          title?: string | null
          type?: string | null
          updated_at?: string
          verification_status?: string
          visible?: boolean | null
        }
        Update: {
          amendment_status?: string
          category?: string | null
          created_at?: string | null
          description?: string | null
          downloads_count?: number | null
          effective_date?: string | null
          extracted_text?: string | null
          file_size?: number | null
          file_url?: string | null
          id?: string
          jurisdiction_scope?: string
          law_number?: string | null
          rag_sync_enabled?: boolean
          source_citation?: string | null
          title?: string | null
          type?: string | null
          updated_at?: string
          verification_status?: string
          visible?: boolean | null
        }
        Relationships: []
      }
      conversations: {
        Row: {
          created_at: string | null
          id: string
          title: string | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          title?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          title?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      court_cases: {
        Row: {
          case_analysis: Json | null
          case_strength: number
          created_at: string
          cumulative_summary: string
          evidence_types: string[]
          facts: string
          id: string
          legacy_conversation_id: string | null
          legal_classification: string | null
          opponent_defenses: string
          parties: NonNullable<Json>
          readiness_state: Json | null
          status: string
          strength_trend_label: string | null
          title: string
          updated_at: string
          user_category: string
          user_id: string
          user_role: string
        }
        ComputedFields: never
        Insert: {
          case_analysis?: Json | null
          case_strength?: number
          created_at?: string
          cumulative_summary?: string
          evidence_types?: string[]
          facts?: string
          id?: string
          legacy_conversation_id?: string | null
          legal_classification?: string | null
          opponent_defenses?: string
          parties?: NonNullable<Json>
          readiness_state?: Json | null
          status?: string
          strength_trend_label?: string | null
          title?: string
          updated_at?: string
          user_category?: string
          user_id: string
          user_role?: string
        }
        Update: {
          case_analysis?: Json | null
          case_strength?: number
          created_at?: string
          cumulative_summary?: string
          evidence_types?: string[]
          facts?: string
          id?: string
          legacy_conversation_id?: string | null
          legal_classification?: string | null
          opponent_defenses?: string
          parties?: NonNullable<Json>
          readiness_state?: Json | null
          status?: string
          strength_trend_label?: string | null
          title?: string
          updated_at?: string
          user_category?: string
          user_id?: string
          user_role?: string
        }
        Relationships: []
      }
      court_evidences: {
        Row: {
          ai_analysis_status: string
          case_id: string
          contradictions: string[]
          created_at: string
          evidence_kind: string | null
          extracted_entities: Json | null
          extracted_text: string | null
          file_name: string | null
          hearing_id: string | null
          id: string
          inspection_limits: string
          mime_type: string | null
          readability_status: string
          requires_human_expert: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ai_analysis_status?: string
          case_id: string
          contradictions?: string[]
          created_at?: string
          evidence_kind?: string | null
          extracted_entities?: Json | null
          extracted_text?: string | null
          file_name?: string | null
          hearing_id?: string | null
          id?: string
          inspection_limits?: string
          mime_type?: string | null
          readability_status?: string
          requires_human_expert?: boolean
          user_id: string
        }
        Update: {
          ai_analysis_status?: string
          case_id?: string
          contradictions?: string[]
          created_at?: string
          evidence_kind?: string | null
          extracted_entities?: Json | null
          extracted_text?: string | null
          file_name?: string | null
          hearing_id?: string | null
          id?: string
          inspection_limits?: string
          mime_type?: string | null
          readability_status?: string
          requires_human_expert?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "court_evidences_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "court_cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "court_evidences_hearing_id_fkey"
            columns: ["hearing_id"]
            isOneToOne: false
            referencedRelation: "court_hearings"
            referencedColumns: ["id"]
          },
        ]
      }
      court_hearings: {
        Row: {
          admissibility_check: Json | null
          appeal_errors: NonNullable<Json>
          appeal_grounds: string | null
          case_id: string
          created_at: string
          hearing_number: number
          id: string
          is_appeal: boolean
          stage: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admissibility_check?: Json | null
          appeal_errors?: NonNullable<Json>
          appeal_grounds?: string | null
          case_id: string
          created_at?: string
          hearing_number?: number
          id?: string
          is_appeal?: boolean
          stage?: string
          status?: string
          user_id: string
        }
        Update: {
          admissibility_check?: Json | null
          appeal_errors?: NonNullable<Json>
          appeal_grounds?: string | null
          case_id?: string
          created_at?: string
          hearing_number?: number
          id?: string
          is_appeal?: boolean
          stage?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "court_hearings_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "court_cases"
            referencedColumns: ["id"]
          },
        ]
      }
      court_pleadings: {
        Row: {
          case_id: string
          content: string
          created_at: string
          hearing_id: string | null
          id: string
          idempotency_key: string | null
          included_in_record: boolean
          legal_citations: NonNullable<Json>
          procedural_notes: Json | null
          seq_no: number
          speaker_role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          case_id: string
          content?: string
          created_at?: string
          hearing_id?: string | null
          id?: string
          idempotency_key?: string | null
          included_in_record?: boolean
          legal_citations?: NonNullable<Json>
          procedural_notes?: Json | null
          seq_no?: number
          speaker_role: string
          user_id: string
        }
        Update: {
          case_id?: string
          content?: string
          created_at?: string
          hearing_id?: string | null
          id?: string
          idempotency_key?: string | null
          included_in_record?: boolean
          legal_citations?: NonNullable<Json>
          procedural_notes?: Json | null
          seq_no?: number
          speaker_role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "court_pleadings_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "court_cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "court_pleadings_hearing_id_fkey"
            columns: ["hearing_id"]
            isOneToOne: false
            referencedRelation: "court_hearings"
            referencedColumns: ["id"]
          },
        ]
      }
      court_verdicts: {
        Row: {
          appeal_admissibility: Json | null
          appeal_result: string | null
          case_id: string
          case_number: string
          court_costs: string | null
          court_name: string
          created_at: string
          facts_summary: string
          hearing_id: string | null
          id: string
          legal_grounds: string
          recommendations: string[]
          strength_analysis: string
          strength_score: number
          user_id: string
          verdict_ruling: string
          verdict_type: string
          verified_citations: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          appeal_admissibility?: Json | null
          appeal_result?: string | null
          case_id: string
          case_number?: string
          court_costs?: string | null
          court_name?: string
          created_at?: string
          facts_summary?: string
          hearing_id?: string | null
          id?: string
          legal_grounds?: string
          recommendations?: string[]
          strength_analysis?: string
          strength_score?: number
          user_id: string
          verdict_ruling?: string
          verdict_type?: string
          verified_citations?: NonNullable<Json>
        }
        Update: {
          appeal_admissibility?: Json | null
          appeal_result?: string | null
          case_id?: string
          case_number?: string
          court_costs?: string | null
          court_name?: string
          created_at?: string
          facts_summary?: string
          hearing_id?: string | null
          id?: string
          legal_grounds?: string
          recommendations?: string[]
          strength_analysis?: string
          strength_score?: number
          user_id?: string
          verdict_ruling?: string
          verdict_type?: string
          verified_citations?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "court_verdicts_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "court_cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "court_verdicts_hearing_id_fkey"
            columns: ["hearing_id"]
            isOneToOne: false
            referencedRelation: "court_hearings"
            referencedColumns: ["id"]
          },
        ]
      }
      deed_audits: {
        Row: {
          applicant_name: string
          assigned_lawyer_id: string | null
          audit_status: string
          completed_at: string | null
          created_at: string
          deed_file_name: string | null
          deed_file_size: string | null
          deed_file_url: string
          deed_type: string
          id: string
          legal_report: string | null
          legal_verdict: string | null
          notes: string | null
          owner_name: string
          payment_method: string | null
          payment_option: string
          payment_status: string
          phone: string
          property_location: string
          receipt_file_url: string | null
          tracking_number: string
          transfer_number: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          applicant_name: string
          assigned_lawyer_id?: string | null
          audit_status?: string
          completed_at?: string | null
          created_at?: string
          deed_file_name?: string | null
          deed_file_size?: string | null
          deed_file_url: string
          deed_type?: string
          id?: string
          legal_report?: string | null
          legal_verdict?: string | null
          notes?: string | null
          owner_name: string
          payment_method?: string | null
          payment_option?: string
          payment_status?: string
          phone: string
          property_location: string
          receipt_file_url?: string | null
          tracking_number: string
          transfer_number?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          applicant_name?: string
          assigned_lawyer_id?: string | null
          audit_status?: string
          completed_at?: string | null
          created_at?: string
          deed_file_name?: string | null
          deed_file_size?: string | null
          deed_file_url?: string
          deed_type?: string
          id?: string
          legal_report?: string | null
          legal_verdict?: string | null
          notes?: string | null
          owner_name?: string
          payment_method?: string | null
          payment_option?: string
          payment_status?: string
          phone?: string
          property_location?: string
          receipt_file_url?: string | null
          tracking_number?: string
          transfer_number?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "deed_audits_assigned_lawyer_id_fkey"
            columns: ["assigned_lawyer_id"]
            isOneToOne: false
            referencedRelation: "lawyers"
            referencedColumns: ["id"]
          },
        ]
      }
      document_versions: {
        Row: {
          byte_size: number
          created_at: string
          document_id: string
          extracted_text: string | null
          id: string
          mime_type: string
          sha256_checksum: string
          storage_bucket: string
          storage_path: string
          uploaded_by: string | null
          version_no: number
        }
        ComputedFields: never
        Insert: {
          byte_size: number
          created_at?: string
          document_id: string
          extracted_text?: string | null
          id?: string
          mime_type: string
          sha256_checksum: string
          storage_bucket: string
          storage_path: string
          uploaded_by?: string | null
          version_no: number
        }
        Update: {
          byte_size?: number
          created_at?: string
          document_id?: string
          extracted_text?: string | null
          id?: string
          mime_type?: string
          sha256_checksum?: string
          storage_bucket?: string
          storage_path?: string
          uploaded_by?: string | null
          version_no?: number
        }
        Relationships: [
          {
            foreignKeyName: "document_versions_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_versions_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      documents: {
        Row: {
          case_id: string | null
          client_id: string | null
          confidentiality: string
          consultation_id: string | null
          created_at: string
          current_version_no: number
          deed_audit_id: string | null
          deleted_at: string | null
          doc_category: string
          id: string
          legal_hold: boolean
          owner_user_id: string
          title: string
          updated_at: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          case_id?: string | null
          client_id?: string | null
          confidentiality?: string
          consultation_id?: string | null
          created_at?: string
          current_version_no?: number
          deed_audit_id?: string | null
          deleted_at?: string | null
          doc_category: string
          id?: string
          legal_hold?: boolean
          owner_user_id: string
          title: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Update: {
          case_id?: string | null
          client_id?: string | null
          confidentiality?: string
          consultation_id?: string | null
          created_at?: string
          current_version_no?: number
          deed_audit_id?: string | null
          deleted_at?: string | null
          doc_category?: string
          id?: string
          legal_hold?: boolean
          owner_user_id?: string
          title?: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "documents_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "legal_cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_consultation_id_fkey"
            columns: ["consultation_id"]
            isOneToOne: false
            referencedRelation: "consultations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_deed_audit_id_fkey"
            columns: ["deed_audit_id"]
            isOneToOne: false
            referencedRelation: "deed_audits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_owner_user_id_fkey"
            columns: ["owner_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback: {
        Row: {
          admin_reply: string | null
          category: string
          created_at: string
          email: string | null
          id: string
          message: string
          name: string
          phone: string
          replied_at: string | null
          status: string
          tracking_number: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          admin_reply?: string | null
          category: string
          created_at?: string
          email?: string | null
          id?: string
          message: string
          name: string
          phone: string
          replied_at?: string | null
          status?: string
          tracking_number: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          admin_reply?: string | null
          category?: string
          created_at?: string
          email?: string | null
          id?: string
          message?: string
          name?: string
          phone?: string
          replied_at?: string | null
          status?: string
          tracking_number?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      hearings: {
        Row: {
          case_id: string
          created_at: string
          created_by: string | null
          hall_or_circuit: string | null
          id: string
          judicial_entity_id: string | null
          minutes_summary: string | null
          next_action_required: string | null
          purpose: string
          reminder_sent_at: string | null
          scheduled_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          case_id: string
          created_at?: string
          created_by?: string | null
          hall_or_circuit?: string | null
          id?: string
          judicial_entity_id?: string | null
          minutes_summary?: string | null
          next_action_required?: string | null
          purpose: string
          reminder_sent_at?: string | null
          scheduled_at: string
          status?: string
        }
        Update: {
          case_id?: string
          created_at?: string
          created_by?: string | null
          hall_or_circuit?: string | null
          id?: string
          judicial_entity_id?: string | null
          minutes_summary?: string | null
          next_action_required?: string | null
          purpose?: string
          reminder_sent_at?: string | null
          scheduled_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "hearings_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "legal_cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hearings_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hearings_judicial_entity_id_fkey"
            columns: ["judicial_entity_id"]
            isOneToOne: false
            referencedRelation: "judicial_entities"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_items: {
        Row: {
          created_at: string
          description: string
          id: string
          invoice_id: string
          item_type: string
          line_total: number | null
          quantity: number
          sort_order: number
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description: string
          id?: string
          invoice_id: string
          item_type?: string
          line_total?: number | null
          quantity?: number
          sort_order?: number
          unit_price?: number
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          invoice_id?: string
          item_type?: string
          line_total?: number | null
          quantity?: number
          sort_order?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoice_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          case_id: string | null
          client_id: string | null
          consultation_id: string | null
          currency: string
          deed_audit_id: string | null
          discount_amount: number
          due_at: string | null
          id: string
          invoice_number: string
          issued_at: string
          request_id: string | null
          status: string
          subtotal: number
          tax_amount: number
          total_amount: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          case_id?: string | null
          client_id?: string | null
          consultation_id?: string | null
          currency?: string
          deed_audit_id?: string | null
          discount_amount?: number
          due_at?: string | null
          id?: string
          invoice_number: string
          issued_at?: string
          request_id?: string | null
          status?: string
          subtotal: number
          tax_amount?: number
          total_amount?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          case_id?: string | null
          client_id?: string | null
          consultation_id?: string | null
          currency?: string
          deed_audit_id?: string | null
          discount_amount?: number
          due_at?: string | null
          id?: string
          invoice_number?: string
          issued_at?: string
          request_id?: string | null
          status?: string
          subtotal?: number
          tax_amount?: number
          total_amount?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoices_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "legal_cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_consultation_id_fkey"
            columns: ["consultation_id"]
            isOneToOne: false
            referencedRelation: "consultations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_deed_audit_id_fkey"
            columns: ["deed_audit_id"]
            isOneToOne: false
            referencedRelation: "deed_audits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      judicial_entities: {
        Row: {
          address: string
          created_at: string
          district: string
          entity_type: string
          governorate: string
          id: string
          is_archived: boolean
          is_published: boolean
          last_reviewed_at: string | null
          latitude: number | null
          longitude: number | null
          maps_query: string | null
          name: string
          order_num: number
          previous_name: string | null
          public_notes: string | null
          reviewed_by: string | null
          source_reference: string | null
          spatial_jurisdiction: string
          specializations: string[]
          type_label: string
          updated_at: string
          verification_status: string
          working_hours: string
          working_hours_status: string
        }
        ComputedFields: never
        Insert: {
          address?: string
          created_at?: string
          district?: string
          entity_type?: string
          governorate?: string
          id: string
          is_archived?: boolean
          is_published?: boolean
          last_reviewed_at?: string | null
          latitude?: number | null
          longitude?: number | null
          maps_query?: string | null
          name: string
          order_num?: number
          previous_name?: string | null
          public_notes?: string | null
          reviewed_by?: string | null
          source_reference?: string | null
          spatial_jurisdiction?: string
          specializations?: string[]
          type_label?: string
          updated_at?: string
          verification_status?: string
          working_hours?: string
          working_hours_status?: string
        }
        Update: {
          address?: string
          created_at?: string
          district?: string
          entity_type?: string
          governorate?: string
          id?: string
          is_archived?: boolean
          is_published?: boolean
          last_reviewed_at?: string | null
          latitude?: number | null
          longitude?: number | null
          maps_query?: string | null
          name?: string
          order_num?: number
          previous_name?: string | null
          public_notes?: string | null
          reviewed_by?: string | null
          source_reference?: string | null
          spatial_jurisdiction?: string
          specializations?: string[]
          type_label?: string
          updated_at?: string
          verification_status?: string
          working_hours?: string
          working_hours_status?: string
        }
        Relationships: []
      }
      knowledge_chunks: {
        Row: {
          article_number: string | null
          chapter_title: string | null
          chunk_index: number
          content: string
          created_at: string
          embedding: string | null
          embedding_model: string | null
          id: string
          metadata: NonNullable<Json>
          normalized_content: string | null
          semantic_embedding: number[] | null
          source_id: string
          token_count: number
          tsv: unknown
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          article_number?: string | null
          chapter_title?: string | null
          chunk_index?: number
          content: string
          created_at?: string
          embedding?: string | null
          embedding_model?: string | null
          id?: string
          metadata?: NonNullable<Json>
          normalized_content?: string | null
          semantic_embedding?: number[] | null
          source_id: string
          token_count?: number
          tsv?: unknown
          updated_at?: string
        }
        Update: {
          article_number?: string | null
          chapter_title?: string | null
          chunk_index?: number
          content?: string
          created_at?: string
          embedding?: string | null
          embedding_model?: string | null
          id?: string
          metadata?: NonNullable<Json>
          normalized_content?: string | null
          semantic_embedding?: number[] | null
          source_id?: string
          token_count?: number
          tsv?: unknown
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "knowledge_chunks_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "knowledge_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      knowledge_sources: {
        Row: {
          amendment_status: string
          auto_sync_enabled: boolean
          category: string | null
          chunks_count: number | null
          content: string | null
          content_hash: string | null
          created_at: string | null
          effective_date: string | null
          fetched_at: string | null
          file_url: string | null
          id: string
          indexed: boolean | null
          is_anonymized: boolean
          is_official: boolean
          jurisdiction_scope: string
          law_number: string | null
          notebook_id: string | null
          origin_id: string | null
          origin_table: string | null
          source_authority: string | null
          source_citation: string | null
          source_type: string | null
          source_url: string | null
          superseded_by_source_id: string | null
          title: string | null
          updated_at: string
          verification_status: string
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          amendment_status?: string
          auto_sync_enabled?: boolean
          category?: string | null
          chunks_count?: number | null
          content?: string | null
          content_hash?: string | null
          created_at?: string | null
          effective_date?: string | null
          fetched_at?: string | null
          file_url?: string | null
          id?: string
          indexed?: boolean | null
          is_anonymized?: boolean
          is_official?: boolean
          jurisdiction_scope?: string
          law_number?: string | null
          notebook_id?: string | null
          origin_id?: string | null
          origin_table?: string | null
          source_authority?: string | null
          source_citation?: string | null
          source_type?: string | null
          source_url?: string | null
          superseded_by_source_id?: string | null
          title?: string | null
          updated_at?: string
          verification_status?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          amendment_status?: string
          auto_sync_enabled?: boolean
          category?: string | null
          chunks_count?: number | null
          content?: string | null
          content_hash?: string | null
          created_at?: string | null
          effective_date?: string | null
          fetched_at?: string | null
          file_url?: string | null
          id?: string
          indexed?: boolean | null
          is_anonymized?: boolean
          is_official?: boolean
          jurisdiction_scope?: string
          law_number?: string | null
          notebook_id?: string | null
          origin_id?: string | null
          origin_table?: string | null
          source_authority?: string | null
          source_citation?: string | null
          source_type?: string | null
          source_url?: string | null
          superseded_by_source_id?: string | null
          title?: string | null
          updated_at?: string
          verification_status?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "knowledge_sources_notebook_id_fkey"
            columns: ["notebook_id"]
            isOneToOne: false
            referencedRelation: "legal_notebooks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "knowledge_sources_superseded_by_source_id_fkey"
            columns: ["superseded_by_source_id"]
            isOneToOne: false
            referencedRelation: "knowledge_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      lawsuit_drafts: {
        Row: {
          content: string
          request_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content?: string
          request_id: string
          updated_at?: string
        }
        Update: {
          content?: string
          request_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lawsuit_drafts_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: true
            referencedRelation: "requests"
            referencedColumns: ["id"]
          },
        ]
      }
      lawyers: {
        Row: {
          avatar_url: string | null
          bio: string | null
          cover_url: string | null
          created_at: string
          headline: string | null
          id: string
          is_active: boolean
          is_featured: boolean
          name: string
          order_num: number
          phone: string | null
          specialties: string[]
          title: string
          updated_at: string
          user_id: string | null
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          cover_url?: string | null
          created_at?: string
          headline?: string | null
          id?: string
          is_active?: boolean
          is_featured?: boolean
          name: string
          order_num?: number
          phone?: string | null
          specialties?: string[]
          title?: string
          updated_at?: string
          user_id?: string | null
          whatsapp?: string | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          cover_url?: string | null
          created_at?: string
          headline?: string | null
          id?: string
          is_active?: boolean
          is_featured?: boolean
          name?: string
          order_num?: number
          phone?: string | null
          specialties?: string[]
          title?: string
          updated_at?: string
          user_id?: string | null
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lawyers_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      legacy_user_migrations: {
        Row: {
          claimed_at: string | null
          created_at: string
          email: string
          full_name: string | null
          legacy_role: string | null
          legacy_user_id: string
          mapped_user_id: string | null
          phone: string | null
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string | null
          created_at?: string
          email: string
          full_name?: string | null
          legacy_role?: string | null
          legacy_user_id: string
          mapped_user_id?: string | null
          phone?: string | null
        }
        Update: {
          claimed_at?: string | null
          created_at?: string
          email?: string
          full_name?: string | null
          legacy_role?: string | null
          legacy_user_id?: string
          mapped_user_id?: string | null
          phone?: string | null
        }
        Relationships: []
      }
      legal_article_cards: {
        Row: {
          article_id: string
          conditions: string[]
          embedding: number[] | null
          embedding_model: string | null
          enriched_at: string | null
          enrichment_hash: string
          enrichment_model: string
          exceptions: string[]
          keywords: string[]
          legal_effect: string
          manually_edited: boolean
          plain_summary: string
          related_articles: NonNullable<Json>
          sample_questions: string[]
          search_text: string
          synonyms: string[]
          taxonomy: string
          topic: string
          tsv: unknown
        }
        ComputedFields: never
        Insert: {
          article_id: string
          conditions?: string[]
          embedding?: number[] | null
          embedding_model?: string | null
          enriched_at?: string | null
          enrichment_hash?: string
          enrichment_model?: string
          exceptions?: string[]
          keywords?: string[]
          legal_effect?: string
          manually_edited?: boolean
          plain_summary?: string
          related_articles?: NonNullable<Json>
          sample_questions?: string[]
          search_text?: string
          synonyms?: string[]
          taxonomy?: string
          topic?: string
          tsv?: never
        }
        Update: {
          article_id?: string
          conditions?: string[]
          embedding?: number[] | null
          embedding_model?: string | null
          enriched_at?: string | null
          enrichment_hash?: string
          enrichment_model?: string
          exceptions?: string[]
          keywords?: string[]
          legal_effect?: string
          manually_edited?: boolean
          plain_summary?: string
          related_articles?: NonNullable<Json>
          sample_questions?: string[]
          search_text?: string
          synonyms?: string[]
          taxonomy?: string
          topic?: string
          tsv?: never
        }
        Relationships: [
          {
            foreignKeyName: "legal_article_cards_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: true
            referencedRelation: "legal_articles"
            referencedColumns: ["id"]
          },
        ]
      }
      legal_articles: {
        Row: {
          article_number: string
          chapter_title: string | null
          id: string
          issue_date: string | null
          law_name: string
          literal_text: string
          manually_edited: boolean
          part_title: string | null
          position: number
          source_id: string
          status: string
          superseded_by: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          article_number: string
          chapter_title?: string | null
          id?: string
          issue_date?: string | null
          law_name: string
          literal_text: string
          manually_edited?: boolean
          part_title?: string | null
          position?: number
          source_id: string
          status?: string
          superseded_by?: string | null
          updated_at?: string
        }
        Update: {
          article_number?: string
          chapter_title?: string | null
          id?: string
          issue_date?: string | null
          law_name?: string
          literal_text?: string
          manually_edited?: boolean
          part_title?: string | null
          position?: number
          source_id?: string
          status?: string
          superseded_by?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "legal_articles_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "knowledge_sources"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "legal_articles_superseded_by_fkey"
            columns: ["superseded_by"]
            isOneToOne: false
            referencedRelation: "legal_articles"
            referencedColumns: ["id"]
          },
        ]
      }
      legal_cases: {
        Row: {
          appeal_deadline_date: string | null
          case_category: string
          case_number: string
          claim_amount_yer: number | null
          client_capacity: string
          client_id: string
          closed_at: string | null
          court_case_number: string | null
          court_level: string
          created_at: string
          id: string
          judgment_date: string | null
          judicial_entity_id: string | null
          lead_lawyer_id: string | null
          office_file_no: string
          opened_at: string
          opponent_lawyer: string | null
          opponent_name: string | null
          source_request_id: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          appeal_deadline_date?: string | null
          case_category: string
          case_number: string
          claim_amount_yer?: number | null
          client_capacity: string
          client_id: string
          closed_at?: string | null
          court_case_number?: string | null
          court_level?: string
          created_at?: string
          id?: string
          judgment_date?: string | null
          judicial_entity_id?: string | null
          lead_lawyer_id?: string | null
          office_file_no: string
          opened_at?: string
          opponent_lawyer?: string | null
          opponent_name?: string | null
          source_request_id?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          appeal_deadline_date?: string | null
          case_category?: string
          case_number?: string
          claim_amount_yer?: number | null
          client_capacity?: string
          client_id?: string
          closed_at?: string | null
          court_case_number?: string | null
          court_level?: string
          created_at?: string
          id?: string
          judgment_date?: string | null
          judicial_entity_id?: string | null
          lead_lawyer_id?: string | null
          office_file_no?: string
          opened_at?: string
          opponent_lawyer?: string | null
          opponent_name?: string | null
          source_request_id?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "legal_cases_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "legal_cases_judicial_entity_id_fkey"
            columns: ["judicial_entity_id"]
            isOneToOne: false
            referencedRelation: "judicial_entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "legal_cases_lead_lawyer_id_fkey"
            columns: ["lead_lawyer_id"]
            isOneToOne: false
            referencedRelation: "lawyers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "legal_cases_source_request_id_fkey"
            columns: ["source_request_id"]
            isOneToOne: false
            referencedRelation: "requests"
            referencedColumns: ["id"]
          },
        ]
      }
      legal_index_jobs: {
        Row: {
          article_id: string | null
          attempts: number
          chunk_id: string | null
          error: string | null
          id: string
          kind: string
          locked_until: string | null
          next_attempt_at: string
          source_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          article_id?: string | null
          attempts?: number
          chunk_id?: string | null
          error?: string | null
          id?: string
          kind: string
          locked_until?: string | null
          next_attempt_at?: string
          source_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          article_id?: string | null
          attempts?: number
          chunk_id?: string | null
          error?: string | null
          id?: string
          kind?: string
          locked_until?: string | null
          next_attempt_at?: string
          source_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "legal_index_jobs_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: true
            referencedRelation: "legal_articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "legal_index_jobs_chunk_id_fkey"
            columns: ["chunk_id"]
            isOneToOne: true
            referencedRelation: "knowledge_chunks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "legal_index_jobs_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "knowledge_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      legal_notebooks: {
        Row: {
          article_index: string
          category: string
          description: string
          enabled: boolean
          faq: string
          generated_at: string | null
          glossary: string
          id: string
          name: string
          summary: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          article_index?: string
          category?: string
          description?: string
          enabled?: boolean
          faq?: string
          generated_at?: string | null
          glossary?: string
          id?: string
          name: string
          summary?: string
          updated_at?: string
        }
        Update: {
          article_index?: string
          category?: string
          description?: string
          enabled?: boolean
          faq?: string
          generated_at?: string | null
          glossary?: string
          id?: string
          name?: string
          summary?: string
          updated_at?: string
        }
        Relationships: []
      }
      messages: {
        Row: {
          content: string | null
          conversation_id: string | null
          created_at: string | null
          id: string
          rating: string | null
          role: string | null
          sources: Json | null
          verified_article_ids: string[]
        }
        ComputedFields: never
        Insert: {
          content?: string | null
          conversation_id?: string | null
          created_at?: string | null
          id?: string
          rating?: string | null
          role?: string | null
          sources?: Json | null
          verified_article_ids?: string[]
        }
        Update: {
          content?: string | null
          conversation_id?: string | null
          created_at?: string | null
          id?: string
          rating?: string | null
          role?: string | null
          sources?: Json | null
          verified_article_ids?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_deliveries: {
        Row: {
          channel: string
          created_at: string
          delivery_status: string
          id: string
          notification_id: string
          read_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channel?: string
          created_at?: string
          delivery_status?: string
          id?: string
          notification_id: string
          read_at?: string | null
          user_id: string
        }
        Update: {
          channel?: string
          created_at?: string
          delivery_status?: string
          id?: string
          notification_id?: string
          read_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_deliveries_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "notifications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_deliveries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          action_url: string | null
          audience: string | null
          body: string | null
          created_at: string | null
          id: string
          image_url: string | null
          scheduled_at: string | null
          sent_at: string | null
          status: string | null
          target_users: string[] | null
          title: string | null
        }
        ComputedFields: never
        Insert: {
          action_url?: string | null
          audience?: string | null
          body?: string | null
          created_at?: string | null
          id?: string
          image_url?: string | null
          scheduled_at?: string | null
          sent_at?: string | null
          status?: string | null
          target_users?: string[] | null
          title?: string | null
        }
        Update: {
          action_url?: string | null
          audience?: string | null
          body?: string | null
          created_at?: string | null
          id?: string
          image_url?: string | null
          scheduled_at?: string | null
          sent_at?: string | null
          status?: string | null
          target_users?: string[] | null
          title?: string | null
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          id: string
          invoice_id: string
          payment_method: string
          receipt_document_id: string | null
          rejection_reason: string | null
          transfer_reference: string | null
          user_id: string
          verification_status: string
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          invoice_id: string
          payment_method: string
          receipt_document_id?: string | null
          rejection_reason?: string | null
          transfer_reference?: string | null
          user_id: string
          verification_status?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          invoice_id?: string
          payment_method?: string
          receipt_document_id?: string | null
          rejection_reason?: string | null
          transfer_reference?: string | null
          user_id?: string
          verification_status?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_receipt_document_id_fkey"
            columns: ["receipt_document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_verified_by_fkey"
            columns: ["verified_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      permissions: {
        Row: {
          code: string
          description_ar: string
          id: string
          module: string
        }
        ComputedFields: never
        Insert: {
          code: string
          description_ar: string
          id?: string
          module: string
        }
        Update: {
          code?: string
          description_ar?: string
          id?: string
          module?: string
        }
        Relationships: []
      }
      platform_reviews: {
        Row: {
          author_name: string
          author_role: string | null
          comment: string
          created_at: string
          id: string
          is_featured: boolean
          is_published: boolean
          order_num: number
          rating: number
          tag: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          author_name: string
          author_role?: string | null
          comment: string
          created_at?: string
          id?: string
          is_featured?: boolean
          is_published?: boolean
          order_num?: number
          rating: number
          tag?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          author_name?: string
          author_role?: string | null
          comment?: string
          created_at?: string
          id?: string
          is_featured?: boolean
          is_published?: boolean
          order_num?: number
          rating?: number
          tag?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      posts: {
        Row: {
          author_avatar: string | null
          author_name: string
          category: string | null
          content: string
          created_at: string
          id: string
          jurisdiction_scope: string
          likes: number | null
          rag_sync_enabled: boolean
          source_citation: string | null
          title: string
          updated_at: string
          verification_status: string
        }
        ComputedFields: never
        Insert: {
          author_avatar?: string | null
          author_name?: string
          category?: string | null
          content: string
          created_at?: string
          id?: string
          jurisdiction_scope?: string
          likes?: number | null
          rag_sync_enabled?: boolean
          source_citation?: string | null
          title: string
          updated_at?: string
          verification_status?: string
        }
        Update: {
          author_avatar?: string | null
          author_name?: string
          category?: string | null
          content?: string
          created_at?: string
          id?: string
          jurisdiction_scope?: string
          likes?: number | null
          rag_sync_enabled?: boolean
          source_citation?: string | null
          title?: string
          updated_at?: string
          verification_status?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string | null
          email: string | null
          full_name: string | null
          id: string
          phone: string | null
          role: string | null
          status: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string | null
          email?: string | null
          full_name?: string | null
          id: string
          phone?: string | null
          role?: string | null
          status?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string | null
          email?: string | null
          full_name?: string | null
          id?: string
          phone?: string | null
          role?: string | null
          status?: string | null
        }
        Relationships: []
      }
      requests: {
        Row: {
          assigned_lawyer: string | null
          attachments: Json | null
          card_id: string | null
          created_at: string | null
          details: Json | null
          id: string
          notes: string | null
          status: string | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_lawyer?: string | null
          attachments?: Json | null
          card_id?: string | null
          created_at?: string | null
          details?: Json | null
          id?: string
          notes?: string | null
          status?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          assigned_lawyer?: string | null
          attachments?: Json | null
          card_id?: string | null
          created_at?: string | null
          details?: Json | null
          id?: string
          notes?: string | null
          status?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      role_permissions: {
        Row: {
          permission_id: string
          role_id: string
        }
        ComputedFields: never
        Insert: {
          permission_id: string
          role_id: string
        }
        Update: {
          permission_id?: string
          role_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "role_permissions_permission_id_fkey"
            columns: ["permission_id"]
            isOneToOne: false
            referencedRelation: "permissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "role_permissions_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
        ]
      }
      roles: {
        Row: {
          code: string
          created_at: string
          description: string | null
          id: string
          is_system: boolean
          name_ar: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          description?: string | null
          id?: string
          is_system?: boolean
          name_ar: string
        }
        Update: {
          code?: string
          created_at?: string
          description?: string | null
          id?: string
          is_system?: boolean
          name_ar?: string
        }
        Relationships: []
      }
      sections: {
        Row: {
          color: string | null
          created_at: string | null
          description: string | null
          icon: string | null
          id: string
          order_num: number | null
          short_title: string | null
          title: string
          visible: boolean | null
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          created_at?: string | null
          description?: string | null
          icon?: string | null
          id: string
          order_num?: number | null
          short_title?: string | null
          title: string
          visible?: boolean | null
        }
        Update: {
          color?: string | null
          created_at?: string | null
          description?: string | null
          icon?: string | null
          id?: string
          order_num?: number | null
          short_title?: string | null
          title?: string
          visible?: boolean | null
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          created_at: string
          current_period_end: string
          current_period_start: string
          id: string
          monthly_ai_quota: number
          plan_code: string
          price_yer: number
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_period_end: string
          current_period_start?: string
          id?: string
          monthly_ai_quota?: number
          plan_code: string
          price_yer?: number
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_period_end?: string
          current_period_start?: string
          id?: string
          monthly_ai_quota?: number
          plan_code?: string
          price_yer?: number
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_favorites: {
        Row: {
          created_at: string
          id: string
          item_id: string
          item_type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          item_id: string
          item_type?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          item_id?: string
          item_type?: string
          user_id?: string
        }
        Relationships: []
      }
      user_role_assignments: {
        Row: {
          created_at: string
          expires_at: string | null
          granted_by: string | null
          id: string
          role_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string | null
          granted_by?: string | null
          id?: string
          role_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          granted_by?: string | null
          id?: string
          role_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_role_assignments_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_role_assignments_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "roles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_role_assignments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_sessions: {
        Row: {
          auth_session_id: string | null
          created_at: string
          device_label: string | null
          expires_at: string
          id: string
          ip_address: string | null
          last_seen_at: string
          revoked_at: string | null
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth_session_id?: string | null
          created_at?: string
          device_label?: string | null
          expires_at: string
          id?: string
          ip_address?: string | null
          last_seen_at?: string
          revoked_at?: string | null
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth_session_id?: string | null
          created_at?: string
          device_label?: string | null
          expires_at?: string
          id?: string
          ip_address?: string | null
          last_seen_at?: string
          revoked_at?: string | null
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      videos: {
        Row: {
          category: string | null
          created_at: string
          description: string | null
          duration: string | null
          id: string
          rag_sync_enabled: boolean
          source_citation: string | null
          thumbnail_url: string | null
          title: string
          transcript_text: string | null
          updated_at: string
          verification_status: string
          video_url: string
          views: number | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          description?: string | null
          duration?: string | null
          id?: string
          rag_sync_enabled?: boolean
          source_citation?: string | null
          thumbnail_url?: string | null
          title: string
          transcript_text?: string | null
          updated_at?: string
          verification_status?: string
          video_url: string
          views?: number | null
        }
        Update: {
          category?: string | null
          created_at?: string
          description?: string | null
          duration?: string | null
          id?: string
          rag_sync_enabled?: boolean
          source_citation?: string | null
          thumbnail_url?: string | null
          title?: string
          transcript_text?: string | null
          updated_at?: string
          verification_status?: string
          video_url?: string
          views?: number | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_grant_role: {
        Args: { role_code?: string; target_email: string }
        Returns: Json
      }
      can_access_legal_case: {
        Args: { _case_id: string; _user_id: string }
        Returns: boolean
      }
      claim_legacy_user_identity: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      claim_legal_jobs: {
        Args: { batch_size?: number; job_kind: string }
        Returns: {
          article_id: string | null
          attempts: number
          chunk_id: string | null
          error: string | null
          id: string
          kind: string
          locked_until: string | null
          next_attempt_at: string
          source_id: string
          status: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "legal_index_jobs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      legal_cosine: { Args: { a: number[]; b: number[] }; Returns: number }
      legal_source_index_status: {
        Args: Record<PropertyKey, never>
        Returns: {
          embedded_count: number
          enriched_count: number
          failed_count: number
          indexed_count: number
          pending_count: number
          source_id: string
        }[]
      }
      normalize_arabic_legal: { Args: { value: string }; Returns: string }
      normalize_arabic_rag: { Args: { input_text: string }; Returns: string }
      search_knowledge_chunks: {
        Args: {
          filter_category?: string
          match_limit?: number
          query_text: string
        }
        Returns: {
          article_number: string
          category: string
          chunk_id: string
          chunk_index: number
          content: string
          jurisdiction_scope: string
          law_number: string
          score: number
          source_citation: string
          source_id: string
          source_type: string
          title: string
        }[]
      }
      search_legal_engine: {
        Args: {
          match_limit?: number
          query_text: string
          query_vector?: number[]
        }
        Returns: {
          article_number: string
          chapter_title: string | null
          id: string
          issue_date: string | null
          law_name: string
          literal_text: string
          manually_edited: boolean
          part_title: string | null
          position: number
          source_id: string
          status: string
          superseded_by: string | null
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "legal_articles"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      select_advisor_provider_key: {
        Args: { key_id: string; model_id: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "user"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user"],
    },
  },
} as const
