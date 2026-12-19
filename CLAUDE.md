# Bridge - Claude Code Instructions

## Project Overview
Multi-tenant internship platform connecting students with employers, built with Next.js 16, Supabase, TypeScript, and Tailwind CSS. See README.md for full documentation.

## Key Commands
- `npm run dev` — Start dev server (port 3000)
- `npm test` — Run vitest tests
- `npm run build` — Production build
- `npm run lint` — ESLint

## Test Accounts
All on Lincoln School. Emails to the `+` addresses land in the owner's Gmail inbox.
- **Employer**: `owen.murray.music+employer1@googlemail.com` / password in `TEST_ACCOUNT_PASSWORD` (`.env.local`) (Panadería La Esquina Dulce)
- **Employer**: `owen.murray.music+employer2@googlemail.com` / password in `TEST_ACCOUNT_PASSWORD` (`.env.local`) (Estudio Pixel Verde)
- **Student**: `owen.murray.music+student1@googlemail.com` / password in `TEST_ACCOUNT_PASSWORD` (`.env.local`) (Sofía Ramírez)
- **Student**: `owen.murray.music+student2@googlemail.com` / password in `TEST_ACCOUNT_PASSWORD` (`.env.local`) (Daniel Mora)
- **Student (legacy)**: `student@example.com` / `1234Test!`
- Captcha is enforced by Supabase (real hCaptcha key, also locally), so automated browsers get a picture challenge; test logins by hand.

## Chrome DevTools MCP
This project uses the `chrome-devtools-mcp` for browser-based testing (smoke tests, regression tests).

### Setup
The MCP should be configured globally via:
```bash
claude mcp add chrome-devtools -- npx -y chrome-devtools-mcp
```

If Chrome DevTools tools are unavailable, check:
1. Run `ps aux | grep chrome` to see if Chrome/MCP processes exist
2. If zombie processes exist, kill them: `pkill -9 chrome`
3. Remove lock file if present: `rm -f ~/.cache/chrome-devtools-mcp/chrome-profile/SingletonLock`
4. The MCP server should auto-restart on next tool call. If not, the user may need to re-add it.

### Usage Patterns
- Use `mcp__chrome-devtools__new_page` to open pages (Chrome launches headless in the Linux container)
- Use `mcp__chrome-devtools__take_snapshot` to read page content (accessibility tree)
- Use `mcp__chrome-devtools__fill` for individual form fields
- Use `mcp__chrome-devtools__click` to interact with elements (by uid from snapshot)
- After navigation/clicks, wait 2-3 seconds before taking snapshots for client-rendered pages
- The `wait_for` tool expects array and number types, not strings

### Available Test Commands
- `/smoke-test` — Quick verification that all pages load and core flows work (read-only)
- `/regression-test` — Full test exercising forms, validation, state changes (creates test data)

## Deployment
- **Always deploy from local via CLI** — the Vercel ↔ GitHub integration is broken; pushing to `main` does NOT trigger a deployment.
- Deploy command: `npx vercel --prod --yes` (run from repo root; `--yes` skips the "link to existing project?" prompt)
- If not logged in, ask the user to run `! npx vercel login` in the prompt so the interactive flow lands in-session.
- Verify with `npx vercel inspect <url> | grep status` — look for `● Ready`.
- Vercel project: `murraymusics-projects/bridge`
- Production aliases: `owenmurraymusic.com`, `www.owenmurraymusic.com`, `bridge-murraymusics-projects.vercel.app`
- Dashboard: https://vercel.com/murraymusics-projects/bridge

## Project Structure
- `src/app/` — Next.js app router pages
- `src/components/` — React components (DashboardNav, SchoolPicker, LanguageToggle, ui/)
- `src/lib/` — Utilities (supabase, validation, i18n, school context)
- `src/types/` — TypeScript types
- `src/__tests__/` — Vitest tests
- `src/middleware.ts` — Auth route protection and role-based access

## AI Integration
- **Provider**: All-in on OpenAI (single SDK, single API key)
- **Models**: GPT-4o (chat/generation), GPT-4o-mini (ranking), text-embedding-3-small (embeddings), Whisper (STT), TTS
- **Architecture docs**: `docs/ai-architecture.md` and `docs/ai-implementation-roadmap.md`
- **API routes**: `src/app/api/ai/` — all server-side only
- **Components**: `src/components/ai/` — reusable chat UI
- **Lib**: `src/lib/ai/` — SDK client, embeddings, prompts, vector search
- **Vector storage**: pgvector in Supabase with 1536-dim embeddings

## Conventions
- All user-facing strings must use i18n (`useTranslations` hook) with both EN and ES translations
- Validation uses Zod schemas in `src/lib/validation.ts`
- Auth uses Supabase with middleware-level route protection
- Four user roles: student, employer, school_admin, global_admin
- Only student and employer can self-register
