# Wantswap

Trade what you have for what you want. Free, no money in the app, item-for-item swaps only.
Formerly "You Trade" (this repo's original name is `youtraid`).

**Status:** see [docs/status.md](docs/status.md). Next step: [docs/launch.md](docs/launch.md).

## Where everything lives

| Folder | What's in it | Source of truth for |
|---|---|---|
| `docs/` | Product, decisions, launch steps, legal, roadmap | Every decision. If it isn't written here, it isn't decided. |
| `data/` | Structured lists the app and team rely on (JSON) | Banned categories, sample listings |
| `web/` | The app people use (plain HTML + JS, no build step) | What users see |
| `supabase/` | Database tables, access rules, photo-pricing AI function | Data model and permissions |
| `prototype/` | The single-file demo from the first build (runs as a Claude artifact) | Reference only |

## Docs
- [docs/product.md](docs/product.md): what Wantswap is and how it works
- [docs/decisions.md](docs/decisions.md): every decision, dated
- [docs/launch.md](docs/launch.md): step-by-step setup (Supabase, AI key, Vercel)
- [docs/legal.md](docs/legal.md): tax, contracts, banned items
- [docs/roadmap.md](docs/roadmap.md): what comes after v1
- [docs/status.md](docs/status.md): where things stand right now
- [docs/open-questions.md](docs/open-questions.md): what still needs an answer

## Rules for this repo
1. Decisions go in `docs/decisions.md` with a date, not only in chat.
2. Lists and settings go in `data/` as JSON, not buried in code.
3. Keep it simple: the fewest files, lines and systems that do the job.
