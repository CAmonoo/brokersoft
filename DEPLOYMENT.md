# Deploy SmartBroker as one web service

This app runs as a single Node.js web service. Express serves the production Vite build and all `/api/*` routes from the same origin. Supabase remains the authentication and PostgreSQL provider.

## Render setup

Create a Render Web Service from the `CAmonoo/brokersoft` GitHub repository, using the repository root. Set:

- Runtime: Node
- Build command: `npm ci && npm run db:generate && npm run build`
- Start command: `npm start`
- Health check path: `/api/prisma/health`

Or use the included `render.yaml` as a Blueprint. Render provides `PORT`; Express reads it automatically.

Set the following variables for the single service:

- `DATABASE_URL` — Supabase pooled Postgres connection URL.
- `DIRECT_URL` — Supabase direct/session-pooler Postgres URL used by Prisma.
- `SUPABASE_URL` — Supabase project URL.
- `SUPABASE_ANON_KEY` — Supabase publishable/anon key used by the server to validate access tokens.
- `SUPABASE_SERVICE_ROLE_KEY` — server-only admin key for team invitations.
- `VITE_SUPABASE_URL` — same Supabase project URL; included in the Vite build.
- `VITE_SUPABASE_ANON_KEY` — same publishable/anon key; included in the Vite build.
- `FIREBASE_WEB_API_KEY` — only needed while existing Firebase password users migrate at first sign-in.
- `GEMINI_API_KEY` — needed for document analysis and AI reminder features.
- `APP_URL` — the public Render service URL, used for invitation redirects. The server also falls back to Render's `RENDER_EXTERNAL_URL`.

Keep the service role key and database URLs on the web service only. Do not add them to frontend variables or Git.

## Verify

Once Render reports the service as live, open the service URL. Then open `/api/prisma/health`; it should return `database: "connected"`. Sign in and verify records load. If the API responds but the database health check fails, review the service's `DATABASE_URL` and `DIRECT_URL` values.
