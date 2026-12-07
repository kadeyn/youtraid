# Decisions

Newest first. Add a row whenever something is decided.

| Date | Decision | Why |
|---|---|---|
| 2026-12-07 | Organized files and structured data are the main source of truth: decisions in `docs/`, lists in `data/` | Owner's standing rule |
| 2026-12-07 | Use existing repo `kadeyn/youtraid` and the existing "youtrade" Supabase project, renamed to Wantswap | Owner already set them up |
| 2026-12-07 | Stack: plain HTML/JS (no build) + Supabase (sign-in, Postgres, storage, edge function) + Vercel hosting | Fewest systems and lines; all free tiers |
| 2026-12-07 | Sign-in by email link, no passwords | Simplest secure sign-in |
| 2026-12-07 | Photo pricing through a Supabase edge function calling Claude (Opus 5.5, low effort) | Keeps the API key off the browser; can switch to Haiku for lower cost |
| 2026-12-07 | Name: Wantswap (considered U Trade, It Trades). WantSwap.com for sale ~$3,495; use a cheaper domain first | No conflicting app found |
| 2026-12-07 | Two main sections: Marketplace (all items + wants) and Your wants (only matches) | Owner's design |
| 2026-12-07 | Everyone's wants are public so middlemen ("wholesalers") can set up trades | Owner's design |
| 2026-12-07 | Item bidding: offer several items on one listing | Owner's design (e.g. ten iPads for a boat) |
| 2026-12-07 | Items only; services later | Keep v1 simple |
| 2026-12-07 | No group swaps in v1 | Keep v1 simple |
| 2026-12-07 | For You shows only want-list matches, never people with similar wants | Owner: nobody wants to see people wanting the same thing |
| 2026-12-06 | Free, no money in the app, US web app first; raise money for mobile later; maybe ads later | Owner's plan |
| 2026-12-06 | Never add trade credits/points | Credits make the platform an IRS "barter exchange" (see legal.md) |
