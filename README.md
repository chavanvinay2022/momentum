# Momentum

Task manager that breaks each task into small, concrete steps via Claude, and
helps you find something worth starting right now.

## Stack

- Next.js 16 (App Router, TypeScript, Tailwind CSS)
- Supabase (Postgres + Auth) via `@supabase/ssr`
- Anthropic API (server-side only)
- Deployed on Vercel

## Setup

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Create a Supabase project** at [supabase.com](https://supabase.com/dashboard) → New Project.

3. **Apply the schema.** In the Supabase dashboard, open the SQL Editor and run
   the contents of [`supabase/schema.sql`](./supabase/schema.sql). This creates
   the `tasks` and `steps` tables with row-level security scoped to
   `auth.uid()`.

4. **Set environment variables.** Copy `.env.local.example` to `.env.local`
   and fill in:

   - `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Project
     Settings → API in the Supabase dashboard.
   - `ANTHROPIC_API_KEY` — server-side only, never exposed to the client.

5. **Run the dev server**

   ```bash
   npm run dev
   ```

   Visit [http://localhost:3000](http://localhost:3000) — you'll land on
   `/login` until you sign up and confirm your email.

## Project structure

```
src/
  app/
    login/            sign in / sign up (Server Actions)
    auth/callback/     Supabase email-confirmation redirect handler
    page.tsx           dashboard (placeholder — pending design pass)
  lib/supabase/
    client.ts          browser client
    server.ts           server client (Server Components / Actions)
    middleware.ts       session refresh + route protection, used by proxy.ts
  proxy.ts              Next.js 16 proxy (formerly middleware.ts)
supabase/
  schema.sql            tasks + steps tables, RLS policies, activity triggers
```

## Deploying

Push to a GitHub repo and import it on [Vercel](https://vercel.com/new). Add
the same environment variables from `.env.local` in the Vercel project
settings, then add the deployed URL to your Supabase project's
**Authentication → URL Configuration → Redirect URLs** (`https://<your-app>.vercel.app/auth/callback`).
