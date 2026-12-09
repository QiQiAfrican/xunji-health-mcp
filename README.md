# Xunji Health MCP v0.5.0

A small, read-only MCP server for retrieving training and body data from the Xunji Open API.

## What changed in v0.5.0

- Adds `xunji_query_body` to `/mcp` using the official `/open/body/query_gzip` endpoint. Each call requires the user's body data key as an argument.
- Supports date range, metric type filters, pagination, and latest/record flags; omitting `types` requests all available metrics.
- Preserves upstream dates, units, labels, latest values, and future response fields in `res`.
- The body key is forwarded in the upstream authorization header only and is not stored in the public repository, server environment, logs, or tool result.

## What changed in v0.4.0

- Uses the official `@modelcontextprotocol/sdk` stateless Streamable HTTP pattern.
- Creates a fresh `McpServer` and `StreamableHTTPServerTransport` for every `POST /mcp`.
- Connects the server before handling the request and closes both instances after the response.
- Handles `initialize`, `notifications/initialized`, and `tools/list` without sharing transport state between requests.
- Logs only request metadata (method, path, status, duration, JSON-RPC method) and safe error type/code.
- Never logs request bodies, tool arguments, Xunji responses, API keys, or health data.
- Allows the Render public hostname while retaining DNS-rebinding protection.
- Accepts successful Xunji responses based on HTTP status plus the documented `res` field; `success: true` is not required.
- Connects `xunji_query_plan` to the official gzip plan endpoint with `list` and `get` actions.
- Adds the read-only `xunji_get_movement_catalog` tool backed by `/api_movement_catalog_for_llm_v2`.
- Preserves all upstream catalog fields and adds a deterministic `catalog_id` when the upstream record has no `catalog_id`, `id`, or `key`.

## Tools

- `xunji_get_training`: read one date of training records.
- `xunji_get_movement_catalog`: read the complete standard movement catalog.
- `xunji_query_plan`: list official plans or read one plan over an optional range of up to 92 days.
- `xunji_query_body`: read body metric records and latest values (weight, body fat, measurements, etc.) using the user-provided body key. The caller can page through records using `limit` and `offset`.

All tools are annotated as read-only and call only Xunji read endpoints. There is no write-back tool or write endpoint in this project.

The catalog API currently returns all movements in one response with `schema`, `version`, and `movements`; it does not advertise pagination or filtering. Each movement currently contains `name`, `type`, `exetype`, and `aliases`. The MCP server passes through every raw field so future upstream additions are retained. Because the current API exposes no standalone identifier and some names repeat, `catalog_id` is derived from the presently unique `name + type + exetype` tuple. It is not a Xunji internal key.

## Environment variables

Set these in Render, not in source control:

| Name | Required | Default |
| --- | --- | --- |
| `XUNJI_API_KEY` | Yes | none |
| `PORT` | No | `10000` |
| `XUNJI_API_BASE` | No | `https://trains.xunjiapp.cn` |
| `XUNJI_PLAN_API_BASE` | No | `https://api.xunjiapp.cn` |
| `XUNJI_REQUEST_TIMEOUT_MS` | No | `20000` |
| `MCP_ALLOWED_HOSTS` | No | Render hostname plus local test hosts |

Never commit a real API key. `.env*` files are ignored except for the empty `.env.example` template.

## Local test

```bash
pnpm install --frozen-lockfile
pnpm test
pnpm start
```

Then check:

```text
GET http://localhost:10000/health
POST http://localhost:10000/mcp
```

## Render

The included Dockerfile listens on Render's `PORT`. Keep the existing `XUNJI_API_KEY`; no new server-side secret is required. Each body data call must supply the body key privately via the MCP tool argument. Do not copy it into source control, an issue, a PR, or public documentation.

The ChatGPT MCP URL remains:

```text
https://xunji-health-mcp.onrender.com/mcp
```

Since tool arguments can be visible in the user's ChatGPT interaction history, this per-call key approach is suitable only when the key owner explicitly agrees to that handling. A future shared or multi-user service should use OAuth 2.1 authentication instead.

After deployment, `/health` should return version `0.5.0`.
