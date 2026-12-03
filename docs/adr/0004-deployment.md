# 0004 · Containers, one reverse proxy, migrations as a release step

**Status:** accepted

## Context

Reviewers should be able to run the production build with one command, and the deployment should look like a real one: HTTPS-ready, no exposed application ports, and migrations that never race.

## Decision

- **API image:** `python:3.13-slim` with `uv sync --locked --no-dev` in its own layer, a non-root user, and `fastapi run` with proxy headers. A healthcheck hits `/api/health`.
- **Web image:** multi-stage. Node 24 builds the client, then **Caddy** serves `dist/` and reverse-proxies the API. Only Caddy publishes a port.
- **Routing on one host:** `/api/*` and paths shaped like a code (`^/[A-Za-z0-9_-]{4,32}$`) go to FastAPI; everything else is static with an SPA fallback. Asset and favicon paths contain a `.` or `/`, so they never match a code. A separate short domain is one extra site block.
- **Migrations** run in a one-shot `migrate` service; the API starts only after it exits successfully. With several API replicas, migrations still run once.
- The production services live in a compose **profile** (`prod`), so `docker compose up` in development still starts only PostgreSQL and Redis.
- **CI** builds the same stack and runs the Playwright flow against it.

## Consequences

- `SITE_ADDRESS=app.example.com` switches Caddy to automatic HTTPS; secrets (`SQIDS_ALPHABET`, `IP_HASH_SALT`, `POSTGRES_PASSWORD`) come from the environment.
- Empty environment variables are treated as unset (`env_ignore_empty`), so compose defaults never inject invalid empty values.
