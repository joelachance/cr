# Code Review Test API

Minimal TypeScript HTTP API for exercising code review tools (CodeRabbit, Greptile, Grafite, etc.). **Not for production.**

## Quick start

```bash
bun install
bun run dev
```

Server: `http://localhost:3847`

## Authentication (roll-your-own)

No external providers or env vars. Auth uses in-memory users/sessions and hand-rolled tokens.

1. **Register** — `POST /api/v1/auth/register` with `{ "username": "joe", "password": "secret" }`
2. **Login** — `POST /api/v1/auth/login` with the same body → returns `token`
3. **Authenticated requests** — header `Authorization: Bearer <token>` or `X-Api-Key: <token>`

Seeded admin: `admin` / `admin123`

Tokens are opaque `cr.<base64>` strings; sessions live in memory until logout or expiry.

## Endpoints (GET and POST)

| Endpoint | Auth | Description |
|----------|------|-------------|
| `/api/v1/health` | No | Liveness; POST echoes body |
| `/api/v1/auth/register` | No | Create user; GET returns usage hint |
| `/api/v1/auth/login` | No | Issue session token |
| `/api/v1/auth/logout` | Yes | Invalidate session (POST) |
| `/api/v1/auth/me` | Yes | Current user profile |
| `/api/v1/records` | Yes | List/create arbitrary JSON records |
| `/api/v1/records/:id` | Yes | Read/update/delete one record |
| `/api/v1/kv` | Yes | Simple key-value store (any JSON value) |
| `/api/v1/transform` | Yes | Echo/transform arbitrary payloads |

Bodies accept `application/json` or `application/x-www-form-urlencoded`. Query params work on GET and as fallbacks on POST.

## Examples

```bash
# Health
curl http://localhost:3847/api/v1/health

# Login
curl -X POST http://localhost:3847/api/v1/auth/login \
  -H 'content-type: application/json' \
  -d '{"username":"admin","password":"admin123"}'

# Store arbitrary JSON
curl -X POST http://localhost:3847/api/v1/records \
  -H "authorization: Bearer <token>" \
  -H 'content-type: application/json' \
  -d '{"title":"note","tags":["a",1,true],"nested":{"x":null}}'

# KV with array payload
curl -X POST 'http://localhost:3847/api/v1/kv?key=items' \
  -H "authorization: Bearer <token>" \
  -H 'content-type: application/json' \
  -d '[1,"two",{"three":3}]'
```

## Scripts

- `bun run dev` — watch mode
- `bun run start` — run once
- `bun run typecheck` — TypeScript check

## Review workflow

This repository is intentionally small, which makes it useful for testing stacked
pull request tools such as Graphite. Keep each branch focused on one reviewable
change, then stack follow-up branches on top when the next change depends on it.

Example stack:

1. Add or clarify a small API behavior.
2. Add the matching test, documentation, or follow-up cleanup on a child branch.
