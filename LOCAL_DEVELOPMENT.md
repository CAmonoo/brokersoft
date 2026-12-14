# Local development database

The app reads and writes business records through the Express API to PostgreSQL. This setup keeps those records in a PostgreSQL cluster under `.local-postgres/` on port `5433`, separate from any other local PostgreSQL service. Firebase is still used for sign-in; normal record CRUD does not write to Firestore. The optional “Copy Firebase records” action reads Firestore and imports a copy into the local PostgreSQL database.

## First-time setup (macOS with PostgreSQL tools)

1. Initialize the isolated local cluster:

   ```sh
   npm run db:local:init
   ```

2. Start it and create the app database:

   ```sh
   npm run db:local:start
   createdb -h 127.0.0.1 -p 5433 -U "$(whoami)" brokersoft
   ```

3. Set `DATABASE_URL` in `.env` to the local account and database:

   ```dotenv
   DATABASE_URL="postgresql://YOUR_LOCAL_USER@127.0.0.1:5433/brokersoft?schema=public"
   ```

4. Apply Prisma migrations, then launch the app:

   ```sh
   npx prisma migrate deploy
   npm run dev
   ```

Stop the local server with `npm run db:local:stop`. Its files stay under `.local-postgres/`, which is excluded from Git.
