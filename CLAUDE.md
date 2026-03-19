# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Next.js 16 App Router localization POC using `next-intl` with AWS S3 for runtime locale updates.

## Commands

- `npm run dev` — Start dev server (Turbopack)
- `npm run build` — Production build
- `npm run lint` — ESLint
- `npm run seed` — Upload local locale files to S3

## Architecture

- **Locales**: EN/TH, stored as JSON in S3 (`locales/{locale}.json`), with local fallbacks in `messages/`
- **i18n**: `next-intl` with `[locale]` dynamic route segment
- **Cache**: `unstable_cache` with `locale-messages` tag, revalidated via Server Action or webhook
- **Admin**: `/admin` — upload portal using Server Actions (no API secret exposed to client)
- **Webhook**: `POST /api/revalidate` with `x-revalidate-secret` header for external cache invalidation

## Environment Variables

See `.env.example` for required configuration.

## Development Workflow

- **Use skills whenever possible.** Before doing manual work, check if an available skill matches the task and invoke it.
  - `/commit` — for git commits
  - `/simplify` — for code quality review and simplification
  - `/code-review` or `/review-pr` — for code and PR reviews
  - `/frontend-design` — for building UI components and pages
  - `plugin-dev:*` skills — for plugin, hook, agent, command, and skill development
  - `atlassian:*` skills — for Jira/Confluence workflows (triage, backlog, status reports, knowledge search)
  - `/claude-api` — when working with the Claude API or Anthropic SDK

## Skill Dependencies

Skills should be used in the right order based on their dependencies. Complete upstream artifacts before invoking downstream skills.

1. **Design & Specification (upstream)**
   - UI/UX design decisions and wireframes
   - API specification (endpoints, contracts, data models)
   - Architecture decisions and tech stack choices
   - Confluence specs or requirements documents

2. **Implementation (midstream)** — depends on design/spec
   - `/frontend-design` — depends on UI design decisions
   - `/claude-api` — depends on API spec
   - `plugin-dev:*` skills — depend on architecture decisions
   - `atlassian:spec-to-backlog` — depends on Confluence spec pages

3. **Quality & Review (downstream)** — depends on implementation
   - `/simplify` — after code is written
   - `/code-review`, `/review-pr` — after changes are ready
   - `/commit` — after review and approval
