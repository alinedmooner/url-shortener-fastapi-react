<picture>
  <source srcset="docs/assets/lockup-dark-2x.png" media="(prefers-color-scheme: dark)">
  <img src="docs/assets/lockup-light-2x.png" width="305" height="68" alt="Alined Labs">
</picture>

# URL shortener · FastAPI, PostgreSQL and React

A small URL shortener built the way production code is built, intended as a **reference solution for technical tests**: test-driven, documented, typed end to end, and delivered one pull request at a time on a protected `main`.

- Shorten a URL with a generated code (`aB3xK9`) or a custom alias, optionally expiring.
- `GET /{code}` redirects with `302` and records the click in the background.
- List, inspect (totals, unique visitors, 30-day chart) and delete links.

| | |
|---|---|
| **Backend** | Python 3.13 · FastAPI · SQLAlchemy 2.1 (async, asyncpg) · Alembic · Pydantic v2 · Redis · uv |
| **Frontend** | React 19 · Vite 8 · TypeScript (strict) · TanStack Query 5 · pnpm |
| **Data** | PostgreSQL 18 (3NF schema, versioned migrations) · Redis 8 (cache, rate limits) |
| **Design** | Alined Labs design system, vendored in `frontend/src/design-system/` |
| **Quality** | pytest + Testcontainers · Vitest + Testing Library + MSW · Playwright · ruff · mypy strict · oxlint |
| **Delivery** | Docker · Caddy · GitHub Actions · branch protection · one PR per feature |

## Quick start

Requirements: Docker, [uv](https://docs.astral.sh/uv/), Node 22.12+ with pnpm.

```bash
# Full stack, production build: http://localhost:8080
make prod

# Development, with reload
make up         # PostgreSQL :5433 and Redis :6380
make migrate    # alembic upgrade head
make api        # FastAPI on :8000 (OpenAPI docs at /docs)
make web        # Vite on :5173, proxies /api to :8000
```

Run `make help` for every command. Configuration is environment-only; see [`.env.example`](.env.example).

## Architecture

```
Browser ──► Caddy :80 ──┬── /api/*, /{code} ──► FastAPI ──► Redis (cache, rate limit)
                        │                          └──────► PostgreSQL (links, clicks)
                        └── /* ──► static React build
```

```
backend/app
├── main.py              create_app(): application factory, lifespan, routers
├── core/                settings (pydantic-settings), domain exceptions
├── db/                  declarative base + naming convention, session factory
├── models/              Link, Click
├── schemas/             request/response DTOs
├── repositories/        LinkRepository, ClickRepository: the only SQL
├── services/            LinkService, code strategy, alias policy, cache port, click recorder
└── api/                 deps (DI wiring), routers, error mapping, rate limiter
frontend/src
├── api/                 typed client + ApiError normalisation
├── app/                 providers (query, theme, toast), shell
├── features/links/      queries, form, table, dialogs, chart
├── hooks/               useCopyLink
└── design-system/       vendored tokens, fonts, typed components
```

### Request flows

**Create**: `POST /api/links` → rate limit (Redis) → Pydantic validation (`http(s)` only, ≤ 2083 characters, no credentials, future expiry) → `LinkService`: refuse links to the shortener itself → generated code: `nextval` then Sqids, or alias: `AliasPolicy` → `INSERT`; the `UNIQUE` constraint turns races into `409`.

**Redirect**: `GET /{code}` → Redis `link:{code}` → on a miss, PostgreSQL, then cache with a TTL bounded by the link's expiry → `302` + `Cache-Control: private, max-age=0` → background task inserts the click with its own session (IP stored only as HMAC-SHA256).

### API

| Method | Path | Success | Errors |
|---|---|---|---|
| `POST` | `/api/links` | `201` link | `409` alias taken · `422` invalid · `429` rate limited |
| `GET` | `/api/links?limit&offset` | `200` page | `422` paging out of range |
| `GET` | `/api/links/{code}` | `200` stats | `404` |
| `DELETE` | `/api/links/{code}` | `204` | `404` |
| `GET` | `/{code}` | `302` | `404` unknown · `410` expired or disabled |
| `GET` | `/api/health` | `200` | |

Every error body is `{"detail": "..."}` or FastAPI's validation list. Interactive docs are at `/docs`.

## Database

Third normal form; click totals are **derived**, not stored ([ADR 0002](docs/adr/0002-normalized-schema.md)).

```
links                                    clicks
─────────────────────────────            ─────────────────────────────────────
id          BIGINT identity  PK  ◄───┐   id          BIGINT identity always  PK
code        VARCHAR(32)      UNIQUE  └── link_id     BIGINT FK ON DELETE CASCADE
target_url  TEXT  CHECK ≤ 2083           clicked_at  TIMESTAMPTZ
is_custom   BOOLEAN                      referrer    TEXT
is_active   BOOLEAN                      user_agent  TEXT
expires_at  TIMESTAMPTZ NULL             ip_hash     BYTEA (HMAC, never the IP)
created_at  TIMESTAMPTZ                  INDEX (link_id, clicked_at)
```

Migrations live in [`backend/migrations/versions/`](backend/migrations/versions) as numbered revisions (`0001_…`). Tests apply every migration, revert to base, re-apply, and run `alembic check` to prove the models and the migration history match. See [`backend/migrations/README`](backend/migrations/README).

## Design patterns

| Pattern | Where | Why |
|---|---|---|
| Application Factory | `app/main.py` `create_app()` | isolated apps per test, each with its own settings |
| Dependency Injection | `app/api/deps.py` | routers declare needs; tests override any link |
| Repository | `app/repositories/` | SQL in one place; services stay storage-agnostic |
| Service Layer | `app/services/links.py` | business rules out of the HTTP layer |
| Strategy | `CodeGenerator` / `SqidsCodeGenerator` | swap code generation (for example random codes) without touching callers |
| Ports and Adapters | `LinkCache` / `RedisLinkCache` / `InMemoryLinkCache` | cache-aside without coupling the service to Redis |
| DTO | `app/schemas/` | API contract independent of ORM models |
| Singleton | `get_settings()`, `queryClient` | one configuration and one client cache per process |
| Hooks | `features/links/queries.ts`, `useCopyLink` | reusable stateful logic |
| Container / Presentational | `LinksSection` vs `LinksTable`, `ShortenForm` vs `ShortenResult` | data fetching separate from rendering |
| Compound Component | `LinksTable` + `LinksTable.Row` | flexible composition with a shared structure |
| Provider | `app/Providers.tsx` (query, theme, toast) | app-wide state without prop drilling |
| Observer | TanStack Query cache + invalidation | mutations refresh every subscriber |
| Module | `api/client.ts` | one encapsulated HTTP surface |
| Dynamic Import | `lazy(() => import('./LinkStatsDialog'))` | stats code loads on demand |

Frontend patterns follow [patterns.dev](https://www.patterns.dev).

## Testing

```bash
make test-api   # pytest: unit + integration on real PostgreSQL and Redis (Testcontainers)
make test-web   # Vitest + Testing Library + MSW, with coverage thresholds
make prod e2e   # Playwright against the production stack
```

- **TDD is visible in the history**: each feature PR starts with a `test:` commit that fails, followed by the implementation.
- Integration tests never use SQLite: identity sequences, `RETURNING`, constraint names and `TIMESTAMPTZ` behave differently.
- Gates in CI: backend coverage ≥ 90% (currently ~99%), frontend ≥ 85% lines and 80% branches, ruff, mypy strict, oxlint, Prettier, a production build, and the Playwright flow.

## Conventions

- **Documentation comments** on all code, Javadoc style: TSDoc (`@param`, `@returns`, `@throws`) in TypeScript; reST fields (`:param:`, `:returns:`, `:raises:`) in Python, enforced by ruff's `D` rules.
- **Git**: `main` is protected (pull request, green `backend`, `frontend` and `e2e` checks, linear history, no force pushes). One branch and one squash-merged PR per feature; [Conventional Commits](https://www.conventionalcommits.org).
- **Decisions** are recorded in [`docs/adr/`](docs/adr): stack, normalisation, cache and rate limiting, deployment.

## Security notes

- Only `http`/`https` destinations, ≤ 2083 characters, no embedded credentials, no links to the shortener itself.
- Redirects come from stored codes, never from query parameters (no open redirect by construction).
- Rate-limited creation, HMAC-pseudonymised IPs, truncated headers, non-root containers, security headers in Caddy.
- Sqids codes are **obfuscation, not secrecy**: do not use short links for private content.

## Next steps

Ideas a technical interview might ask you to add:

1. **Accounts**: users table, Argon2 password hashing, OAuth2 password flow with JWT, `owner_id` on links, per-user listing and deletion.
2. **Edit links**: `PATCH /api/links/{code}` (destination, `is_active`, expiry) with cache invalidation.
3. **Malicious URL checks** (Google Web Risk) at creation and periodically.
4. **Analytics at scale**: Redis counters or streams flushed in batches; monthly partitions for `clicks`.
5. **Link preview page** (`/{code}+`) showing the destination before redirecting.

## License

[MIT](LICENSE)
