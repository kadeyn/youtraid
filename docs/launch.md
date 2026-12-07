# Launch steps (about 30 minutes, all free tiers except AI usage)

## 1. Supabase (database + sign-in)
1. Open your existing **youtrade** project at supabase.com (rename it to Wantswap in Project Settings > General).
2. Open **SQL Editor > New query**, paste all of [`supabase/schema.sql`](../supabase/schema.sql), and click **Run**.
3. Open **Project Settings > API**. Copy the **Project URL** and the **anon public** key into [`web/config.js`](../web/config.js).
4. Open **Authentication > URL Configuration**. Set **Site URL** to your live address from step 3 below (for now, `http://localhost:8000` works for testing).

## 2. Photo pricing AI
1. Make an account at console.anthropic.com, add a payment method, and create an API key.
2. In Supabase, open **Edge Functions > Secrets** and add `ANTHROPIC_API_KEY` with that key.
3. Open **Edge Functions > Deploy a new function > Via editor**, name it `price-photo`, paste `supabase/functions/price-photo/index.ts`, and deploy.

It uses Claude Opus 5.5 at low effort. Switching the model line to `claude-haiku-5-5` makes each photo far cheaper if cost matters more than accuracy.

## 3. Hosting (Vercel)
1. Make a free account at vercel.com and sign in with GitHub.
2. **Add New > Project**, pick the `youtraid` repo (or `wantswap` after renaming), set Framework to **Other**, set Root Directory to `web`, leave the build command empty, and deploy.
3. Copy the `https://wantswap-....vercel.app` address into Supabase **Site URL** and **Redirect URLs**.

## 4. Later
- Domain: buy `wantswap.app` (or similar) and add it in Vercel > Domains. WantSwap.com is for sale at about $3,495 if you want it later.
- Before a public launch, see [legal.md](legal.md): ask a tax attorney whether direct trades make Wantswap a "barter exchange" (Form 1099-B), keep a banned-items list (recalled products, food/drugs/cosmetics, firearms, alcohol/tobacco/vapes, live animals, titled vehicles), and keep the "trades can count as taxable income" note visible.

## Test locally
Run `python3 -m http.server 8000` in the `web` folder and open http://localhost:8000.
