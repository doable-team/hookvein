# Privacy

**We don't store your webhooks.** We do not claim we cannot see them: the relay receives and sends
them unencrypted inside the Worker, so whoever runs a relay could read them.

## What passes through the relay
The method, path, query, headers and body of each request, your app's reply, and your inbox secret
when your client connects. All of it is held in memory only while the request is being answered.

## What the relay keeps
Nothing about your requests. It has no database, KV or bucket, writes nothing to Durable Object
storage, and its code logs nothing. Request logging (Workers observability) is turned off.

Cloudflare runs the Worker and, as for any site it serves, keeps its own traffic statistics and may
process connection details such as IP addresses. The hosted relay counts requests per IP address
and per inbox in Cloudflare's rate limiter.

## What stays on your machine
The full history, including sensitive headers, in `~/.hookvein/history.db`.

## Abuse
The hosted relay can block an inbox. Its front page shows where to report abuse.
