# hookvein protocol, version 1

## Connecting
The client opens a WebSocket to `<relay>/_connect` with two headers:

- `x-hookvein-secret`: at least 32 characters, kept only on the client.
- `x-hookvein-protocol`: `1`. A relay that speaks another version answers `426`.

Inbox ID = the first 16 bytes of SHA-256(secret), in lower-case hex. Senders call
`<relay>/<inbox-id>/<any path>`. The newest connection for an inbox wins; the older one is closed
with code `4000` and must not reconnect.

The client may send WebSocket pings. They do not wake the Durable Object.

## Messages
UTF-8 JSON text. Bodies are standard base64, so they survive byte for byte.

Relay to client:

    {"v":1,"type":"request","id":"...","method":"POST","path":"/a?b=1",
     "headers":[["name","value"]],"body":"..."}

Client to relay:

    {"v":1,"type":"response","id":"...","status":200,
     "headers":[["name","value"]],"body":"...","error":""}

A non-empty `error` replaces the reply with one of these:

| `error` | Sender gets |
|---|---|
| `unreachable` | 502, the app could not be reached |
| `too_large` | 502, the app's reply is over the limit |
| `timeout` | 504, the app did not reply in time |
| anything else (for example `busy`) | 502 |

## Limits
| What | Limit |
|---|---|
| Request body from a sender | 5 MiB |
| Reply body from the app | 8 MiB |
| Waiting senders per inbox | 32 |
| Request bodies arriving at once, per inbox | 24 MiB (`429` beyond it) |
| Time to upload a request body | 10 s (`408` beyond it) |

The client does not deliver a request that has waited 20 s for a free worker: the relay is about to
give up on it, and delivering it would cause a duplicate when the sender retries.

A hosted relay (`HOSTED=1`) also removes `Cookie` from requests.
| Reply time | 25 s (relay setting `REPLY_TIMEOUT_MS`) |
