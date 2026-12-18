# Deploy the Vite app on Vercel with a separate API

The browser app can be served as a static Vite build on Vercel. The Express API in `server.ts` must run as a Node.js service because it handles database requests, Supabase admin actions, Firebase credential migration, and Gemini requests.

## 1. Deploy the API

Create a Node.js web service from this repository. Use:

- Build command: `npm ci && npm run db:generate && npm run build:api`
- Start command: `npm start`
- Health check: `/api/prisma/health`
- Set `API_ONLY=true` so the service runs only the API and does not look for a local Vite build.

Set these server environment variables on the API service:

- `DATABASE_URL`
- `DIRECT_URL`
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server secret; never prefix with `VITE_`)
- `FIREBASE_WEB_API_KEY` (only while migrating existing Firebase passwords)
- `GEMINI_API_KEY` (if document analysis and AI reminder features are used)
- `APP_URL` (the Vercel production URL, used for invitation redirects)
- `CORS_ORIGINS` (comma-separated exact Vercel production and preview origins allowed to call this API)

The host should provide `PORT`; the Express server reads it automatically. Copy the API's public origin, such as `https://your-api.example.com`, without a trailing slash.

## 2. Deploy the Vite frontend on Vercel

Import the repository and use the repository root as the project root. Choose the Vite preset, build command `npm run build:client`, and output directory `dist`. This builds only the browser assets; the Express bundle is built separately on the API host and is not included in the static Vercel output.

Set these build environment variables in Vercel for Production and Preview:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_API_URL` (the API origin copied above, with no `/api` suffix)

Only publish the Supabase URL and publishable/anon key to the browser. Keep the service-role key and database URLs on the API service only.

## 3. Allow the Vercel site in API CORS

Set `CORS_ORIGINS` on the API service to the exact site origins, comma-separated and without trailing slashes, for example:

```text
https://your-project.vercel.app,https://your-custom-domain.example
```

For Preview deployments, include the exact preview origin(s) you use. Then redeploy the API and the Vercel frontend so the frontend build includes `VITE_API_URL`.

## 4. Check the deployment

Open the Vercel site, sign in, and verify that records load. Check `https://your-api.example.com/api/prisma/health` to confirm the API can reach Supabase Postgres. A browser CORS error usually means the Vercel origin is missing from `CORS_ORIGINS`; a database error usually means the API service's `DATABASE_URL` or `DIRECT_URL` is wrong.
