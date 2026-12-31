# Run your own relay

It fits Cloudflare's free plan for normal use. You need a Cloudflare account and Node 22 or newer.

```sh
cd relay
npm install
npx wrangler login
npx wrangler deploy
```

Wrangler prints an address such as `https://hookvein-relay.<you>.workers.dev`. Use it with:

```sh
hookvein listen 3000 --relay https://hookvein-relay.<you>.workers.dev
# or set HOOKVEIN_RELAY once
```

Anyone who knows the address can open an inbox on your relay. Optional settings, as Worker variables:

| Variable | Effect |
|---|---|
| `HOSTED=1` | No web pages, cookies (either way) or browser page loads. Use it if strangers share your relay |
| `BLOCKED_INBOXES` | Comma separated inbox IDs to refuse |
| `ABUSE_CONTACT` | Shown on the front page |
| `REPLY_TIMEOUT_MS` | How long a sender waits (default 25000) |

The `hosted` environment in `wrangler.jsonc` is the shared relay with rate limits and a custom
domain. Change the domain before using it: `npx wrangler deploy --env hosted`.

Free plan limits are per day; over them, requests fail until 00:00 UTC.
