# ClientPulse

**ClientPulse** is a Personal CRM and Smart Task Manager built with Next.js (App Router), MongoDB Atlas, Auth.js, Tailwind CSS, Web Speech API, and Google Gemini.

## Features

- **Authentication & Access Control:** Credentials login with JWT sessions, `bcryptjs` password hashing, `zod` validation, Next.js 16 `proxy.js` route protection, MongoDB-backed rate limiting, and `ALLOW_REGISTRATION` gating.
- **Client Management:** Full CRUD with search (name, company, phone, aliases), status filtering (`lead`, `active`, `inactive`), pagination, and cascade deletion.
- **Interactions & Quotations:** Client profile tabs (`Overview`, `History`, `Requirements`, `Quotations`, `Tasks`) with `Asia/Kolkata` (IST) date grouping, INR currency formatting, and inline quotation status updates.
- **Tasks & Follow-ups:** Task management (`task`, `follow_up`, `commitment`) with `Today`, `Upcoming`, `Overdue` (computed in IST), `Completed`, and `All` tabs, client/status/date filters, and in-app due reminders.
- **Dashboard & Activity Timeline:** Real-time stats linking to filtered views, due reminders, upcoming 7-day follow-ups, recent client activities, a date/range `/timeline` view, and debounced global search in the top bar.
- **Voice Command with AI:** Web Speech API (`en-IN` / `hi-IN`) + editable transcript, Gemini structured extraction (English, Hindi, Hinglish), server-side client matching, editable preview, duplicate detection, and atomic save.
- **AI Client Memory:** On-demand client summary card on the Overview tab with outdated detection when client records change or are deleted.

## Tech Stack

- **Framework:** Next.js 16 (App Router, JavaScript, Cache Components)
- **Styling:** Tailwind CSS v4
- **Database:** MongoDB Atlas with Mongoose
- **Auth:** Auth.js (`next-auth` v5)
- **Validation:** Zod
- **AI & Voice:** `@google/genai` (Google Gemini) + Web Speech API

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env.local` and fill in your values:
   ```bash
   cp .env.example .env.local
   ```
   To create your first account locally, temporarily set `ALLOW_REGISTRATION=true` in `.env.local`, register at `/register`, then set `ALLOW_REGISTRATION=false`.

3. **Run the development server:**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

4. **Lint and production build:**
   ```bash
   npm run lint
   npm run build
   ```

## Environment Variables

| Variable | Description |
| --- | --- |
| `MONGODB_URI` | MongoDB Atlas connection string |
| `AUTH_SECRET` | Random secret used by Auth.js to sign JWTs |
| `ALLOW_REGISTRATION` | Set to `"true"` to enable `/register` and `/api/register` |
| `GEMINI_API_KEY` | Google Gemini API key (server-only) |
| `GEMINI_MODEL` | Gemini model ID (e.g., `gemini-2.5-flash`) |

## Deploying to Vercel

1. Push the repository to GitHub/GitLab/Bitbucket (ensure `.env.local` is not committed).
2. Import the project in **Vercel** and select the **Next.js** framework preset.
3. Add all environment variables listed above (`MONGODB_URI`, `AUTH_SECRET`, `ALLOW_REGISTRATION`, `GEMINI_API_KEY`, `GEMINI_MODEL`) in **Project Settings → Environment Variables**.
   - Keep `ALLOW_REGISTRATION=false` in production unless you intentionally want public sign-ups open.
4. Ensure your MongoDB Atlas Network Access allows connections from Vercel (e.g., `0.0.0.0/0` or Atlas Vercel integration).
5. Deploy and verify `/api/health` returns `200 OK` with `"connected": true`.
