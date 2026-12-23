<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Project Context: ClientPulse

**ClientPulse** is a Personal CRM and Smart Task Manager.

### Tech Stack
- **Framework:** Next.js (App Router, latest stable), JavaScript (no TypeScript)
- **Styling:** Tailwind CSS
- **Database:** MongoDB Atlas with Mongoose (`lib/db.js`)
- **Authentication:** Auth.js
- **Voice & AI:** Web Speech API, Gemini API

### Build Modules (Built One at a Time)
0. Setup (current)
1. Auth
2. Clients
3. Interactions and Quotations
4. Tasks
5. Dashboard
6. Search and Timeline
7. Voice + AI
8. AI Client Memory
9. Polish and Deploy

### Project Rules
- Build only the requested module; do not start the next module prematurely.
- Follow current Next.js App Router conventions; check `node_modules/next/dist/docs/` if unsure.
- Never hardcode secrets; keep `.env.local` git-ignored and document required keys in `.env.example`.
- Reuse the Mongoose connection helper in `lib/db.js` across hot reloads.

