# 0002 · Normalised schema, derived click counts

**Status:** accepted

## Context

Many shortener tutorials keep a `click_count` column on `links` and increment it on every redirect, next to a `clicks` table. The count then exists twice: it is derived data that can drift from the rows it summarises, and every redirect turns into a row-level `UPDATE` on the hottest rows in the database.

## Decision

The schema is in **third normal form**:

- `links(id, code, target_url, is_custom, is_active, expires_at, created_at)`: every attribute depends on the key alone. `code` is a candidate key (`UNIQUE`).
- `clicks(id, link_id → links.id ON DELETE CASCADE, clicked_at, referrer, user_agent, ip_hash)`: one row per visit, no repeated link attributes.
- Totals and daily series are **derived with queries** (`COUNT`, `date_trunc`) served by the composite index `(link_id, clicked_at)`.
- Integrity lives in the database: `UNIQUE(code)`, `CHECK(char_length(target_url) <= 2083)`, foreign key with cascade, `TIMESTAMPTZ` everywhere, and constraint names fixed by a naming convention so migrations are reversible.
- Visitor IPs are never stored: only a salted SHA-256 hash (`ip_hash`).

## Consequences

- A redirect is a single `INSERT`; there is no lock contention on popular links.
- Listing links aggregates clicks with one grouped query (`LEFT JOIN … GROUP BY`), not N+1 queries.
- At very large scale, a cached or materialised counter becomes a deliberate denormalisation with its own ADR (for example a Redis counter flushed in batches).
