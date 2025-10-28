# Prospecting Agent

Standalone, production-grade prospecting agent that:
- ingests & enriches leads
- runs a deterministic multi-step cadence
- personalizes within guardrails
- books meetings via Calendly
- reports pipeline and ROI automatically

## Stack
- Next.js (App Router) + TypeScript
- Supabase Postgres + RLS (+ pg_trgm)
- Supabase Auth
- Resend (email)
- OpenAI (bounded variable fill + lightweight reply classification)
- Calendly webhooks
- Vercel (web) + Supabase (db+functions)
- PostHog (optional, add yourself)

## Setup

1. **Create Supabase project** → run migrations in `supabase/migrations` in order.
   - Enable Row Level Security (RLS).
   - Add yourself to `app_users` as `owner`:
     ```sql
     insert into app_users(user_id, role) values ('<your-auth-user-uuid>', 'owner');
     ```
2. **Configure Resend** domain (SPF/DKIM) and verify FROM address.
3. **Calendly webhook**: point to `/api/webhooks/calendly` and set the signing secret in `.env.local`.
4. **Environment**: copy `.env.local.example` → `.env.local` and fill values.
5. **Install & run**:
   ```bash
   pnpm i    # or npm i / yarn
   pnpm dev  # http://localhost:3000
   ```
6. **Cron** (Vercel): 
   - every 10 minutes: `POST /api/send`
   - nightly: `POST /api/cadence/compile`

## DKIM/SPF quick notes
- Add Resend SPF + DKIM records for your domain per Resend docs.
- Ensure DMARC policy exists (start relaxed: `p=none`), tighten later.

## Development commands
- `pnpm dev` – run locally
- `pnpm build` – production build
- `pnpm start` – run built app
- `pnpm typecheck` – TS checks

## Folder layout
See `src/` and `supabase/` for details. Pages: `/` (KPI dashboard), `/prospects`, `/campaigns`, `/cadences`, `/outbox`, `/meetings`, `/settings`.

## Legal/Compliance
- Always include Unsubscribe footer.
- Pause sends on unsubscribe/positive reply.
- Maintain bounce rate < 2% last 200 sends.
