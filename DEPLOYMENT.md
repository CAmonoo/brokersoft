# Deploy SmartBroker on Vercel

SmartBroker runs as one Vercel project. Vercel serves the Vite build in `public/` and routes application API requests through the Express server in `server.ts`. Browser API requests use the same origin. Supabase remains the authentication and PostgreSQL provider.

## Vercel project

Use the `brokersoft-api` project already connected to `CAmonoo/brokersoft` (or connect the repo to a single Vercel project). Select the Express framework preset and repository root. `vercel.json` runs Prisma generation and builds the Vite app into `public/` while preserving the import templates in `public/templates/`.

Set these environment variables in this one Vercel project for Production and Preview:

- `DATABASE_URL` — Supabase pooled Postgres connection URL.
- `DIRECT_URL` — Supabase direct/session-pooler Postgres URL used by Prisma.
- `SUPABASE_URL` — Supabase project URL.
- `SUPABASE_ANON_KEY` — Supabase publishable/anon key used by the server to validate access tokens.
- `SUPABASE_SERVICE_ROLE_KEY` — server-only admin key for team invitations.
- `VITE_SUPABASE_URL` — same Supabase project URL, included in the Vite build.
- `VITE_SUPABASE_ANON_KEY` — same publishable/anon key, included in the Vite build.
- `FIREBASE_WEB_API_KEY` — only needed while existing Firebase password users migrate at first sign-in.
- `GEMINI_API_KEY` — needed for document analysis and AI reminder features.
- `APP_URL` — the public Vercel app URL, used for invitation redirects.

Keep the service-role key and database URLs server-only. Never add `VITE_` to those secrets. `API_ONLY` and `VITE_API_URL` are not used by this single-project setup.

## Verify

After deployment, open the Vercel project URL and sign in. Then open `/api/prisma/health`; it should return `database: "connected"`. If it fails, check the server-side Supabase URLs and database connection strings in Vercel.
