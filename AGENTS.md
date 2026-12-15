<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Legal advisor phase one
- Keep canonical full articles in legal_articles and retrieval subchunks in knowledge_chunks; stable article IDs retain supersession links across reindexing.
- All knowledge_sources content writes use the database article trigger; manually corrected articles stay protected until explicit reparse.
- Both chat and quality benchmark must finalize through legal-grounding.server before exposing generated text; direct numbered-law requests bypass inference.
- Notebook membership and disabled-state filtering apply to advisor retrieval; notebook summaries are derived content, not authoritative statute text.
- Share canonical aliases and Dice matching (>0.5) through legal-articles for direct retrieval and citation verification; rank canonical matches first and never relax literal quotation checks.
- Store provider keys only in service-role-only ai_provider_keys with AES-GCM; return metadata and last_four only and check admin role before mutations.
- Gateway inference uses the SDK; BYOK requests use fixed provider endpoints, never caller-supplied URLs, and never fall back after an unknown billed outcome.
- A gateway refusal before the request starts (no credits, rate limit) falls through to the next provider, and Gemini candidates advance on overload or timeout, so one unavailable provider never blocks the advisor or the court.

- Return explicit notebook card DTO fields, excluding tsv and embedding vectors, so server functions remain serializable.
- Admin prompt tests use the same LegalEngineBundle and finalizer as production agents to prevent legacy retrieval drift.

## Advisor presentation
- Reuse AdvisorHistoryList for desktop and mobile, with a Radix modal on mobile, to keep session actions and keyboard access consistent.
- Follow new answer text only while the reader is near the bottom; always expose cancellation before the first answer byte.
