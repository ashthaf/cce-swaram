# Free-Tier Services & Limits

Swaram (CCE Swaram) is engineered to operate at **\$0 / month with zero credit card requirements**.

## Services and Limits

| External Service | Purpose | Free-Plan Limits | Credit Card Required? | Cost Flag |
| --- | --- | --- | --- | --- |
| **Supabase (Free Plan)** | Postgres DB, Auth, RLS, Realtime, Storage, Deno Edge Functions, `pg_cron`, `pg_net` | 500 MB DB, 1 GB Storage, 50,000 MAUs, 5 GB egress/month, 500,000 Edge Function invocations/month, max 2 free projects, auto-pauses after 7 days of inactivity, **no automated backups** | **No** | **\$0** |
| **Cloudflare Pages (Free Plan)** | Static SPA hosting (deployed **only** via GitHub Actions `wrangler` — no Git-connected auto-deploy) | Unlimited sites & static bandwidth, 500 builds/month, 1 concurrent build | **No** | **\$0** |
| **GitHub Actions (Free Tier)** | CI checks, Wrangler deploy, Supabase migrations/functions deploy, DB keep-alive | Unlimited minutes (public repo) / 2,000 min/month (private repo); **scheduled workflows auto-disable after ~60 days of repo inactivity** | **No** | **\$0** |
| **Brevo (Free Plan)** | **REQUIRED** custom SMTP for Supabase Auth emails in production; optional for notification emails | 300 emails/day; works with a verified sender email without DNS domain ownership | **No** | **\$0** |
| **Google Fonts** | `Plus Jakarta Sans` & `Noto Sans Malayalam` webfonts | Unlimited static delivery | **No** | **\$0** |
| **Hugging Face Spaces *(Optional Phase B)*** | Optional ML toxicity FastAPI service (`CPU Basic`) | 2 vCPU, 16 GB RAM, sleeps after 48h inactivity; Phase A keyword moderation works fully without it | **No** | **\$0** |

## Critical Operational Warnings

1. **Brevo SMTP is mandatory in production:** Supabase's built-in mailer is capped at a few emails per hour and will block student sign-ups. Configure Brevo SMTP in **Supabase Auth -> SMTP Settings** before going live.
2. **GitHub 60-day cron auto-disable:** GitHub automatically disables scheduled workflows (including `keepalive.yml`) if the repository has no commits/activity for ~60 days. Maintain periodic activity or manually re-enable/trigger the workflow in the Actions tab so Supabase does not pause after 7 days of inactivity.
3. **No automated backups on Supabase Free:** Perform regular manual `pg_dump` backups (see `docs/deployment.md`) and never commit dump files (`.gitignore` blocks `*.dump`, `*.sql.gz`, `backups/`).
4. **1 GB Storage limit:** Monitor bucket usage in the Admin dashboard / Supabase Storage panel; resolved issue photos are automatically scheduled for cleanup past `resolved_photo_retention_days`.
5. **Local `seed.sql` only:** `supabase/seed.sql` contains local demo accounts and local-only bypass logic. **Never apply `seed.sql` to the cloud Supabase project.**
