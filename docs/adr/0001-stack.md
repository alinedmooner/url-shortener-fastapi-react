# 0001 · Stack and repository layout

**Status:** accepted

## Context

The project is a reference solution for technical tests: a URL shortener that a reviewer can read in an afternoon, run with two commands and trust to follow current practice.

## Decision

- **Monorepo** with `backend/` and `frontend/`, each with its own toolchain, sharing CI and `docker-compose.yml`.
- **Backend:** Python 3.13, FastAPI, SQLAlchemy 2.1 async with asyncpg, Alembic, Pydantic v2 settings, managed with **uv** (`uv.lock` committed).
- **Frontend:** React 19 with Vite 8, TypeScript strict, TanStack Query for server state, managed with **pnpm**.
- **Data:** PostgreSQL 18 as the system of record, Redis for the redirect cache and rate limiting.
- **Quality gates:** ruff (lint, format, docstrings) and mypy strict; oxlint (with `jsdoc` and `jsx-a11y` plugins) and Prettier. The Vite template ships oxlint, so it replaces ESLint.
- **Tests:** pytest with real PostgreSQL/Redis through Testcontainers, never SQLite; Vitest, Testing Library and MSW in the browser client.
- **Documentation comments:** Javadoc-style tagged blocks everywhere. TSDoc (`@param`, `@returns`, `@throws`) in TypeScript; reST fields (`:param:`, `:returns:`, `:raises:`) in Python, enforced by ruff's `D` rules.

## Consequences

- Two package managers, each the idiomatic choice for its ecosystem.
- Integration tests need Docker locally and in CI (GitHub runners provide it).
- Versions are pinned through lockfiles; upgrades are deliberate PRs.
