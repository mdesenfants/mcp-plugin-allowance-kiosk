# mcp-plugin-allowance-kiosk

1-click Cloudflare Workers plugin for [mcp-core](https://github.com/mdesenfants/mcp-core): a monochrome, zero-JS Kindle e-ink allowance dashboard backed by Cloudflare D1, with queued redemption requests (never deducts balances until parent approval) and plain-text YAML/JSON exports.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/mdesenfants/mcp-plugin-allowance-kiosk)

## Why It Exists (LLM Guardrail)

Direct balance mutations from unverified prompts—and JS-heavy pages that choke e-ink screens—create accounting errors. This plugin queues redemption requests without deducting balances.

## Features

- **E-Ink Friendly:** Pure HTML/CSS monochrome layout designed for older Kindles and e-ink tablets.
- **Auto-Provisioned D1:** Automatically creates `allowance-kiosk-db` and runs `migrations/0001_allowance.sql` with two starter accounts (`Kid 1`, `Kid 2`).
- **Auto-Discovery:** Exposes `/.well-known/mcp-plugin.json` and `X-Plugin-Deployed-At` headers for `mcp-core`.

## Endpoints & Utility Examples

| Endpoint | Purpose / Example |
| :--- | :--- |
| `GET /allowance/kiosk` | Monochrome e-ink dashboard + queued redemption form |
| `POST /allowance/redeem-request` | JSON `{"kid_id":"allowance-kid1","item":"Book","amount_dollars":5}` -> queues into `redemptions_pending` |
| `GET /allowance/ledger.yaml` | Plain-text YAML snapshot of live D1 state |
| `GET /allowance/state.json` | JSON snapshot of live D1 state |
| `GET /.well-known/mcp-plugin.json` | Plugin manifest for `mcp-core` auto-discovery |
