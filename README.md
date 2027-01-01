# hookvein

> **In development.** hookvein is early software, written in [Blood](https://blood-lang.org/), a
> pre-alpha language. Its TLS, which protects your inbox secret and your webhooks between your
> machine and the relay, is Blood's own and **has not been audited**. Use it for development and
> testing only. Never put it in the path of live payments or real customer data.

Get a public URL, receive webhooks on localhost, and keep every request on your own machine so you
can inspect and replay it.

```
sender -> relay (Cloudflare Worker) -> WebSocket -> hookvein on your machine -> your app
sender <-            your app's real status, headers and body             <-
```

- **Your app's real reply goes back to the sender.**
- **We don't store your webhooks.** The relay holds a request only while you answer it; the history
  is saved on your device. The relay can read what passes through it: see [PRIVACY.md](PRIVACY.md).
- **Use the hosted relay or your own.** The same open-source Worker runs on your Cloudflare
  account: see [SELF-HOSTING.md](SELF-HOSTING.md).

![Five steps: get a URL with hookvein listen 3000, a webhook makes the app return 500, hookvein show 1 prints what was sent, a typo is fixed, and hookvein replay 1 returns 200](assets/demo.gif)

## Install

Download the file for your machine from the [Releases page](https://github.com/doable-team/hookvein/releases). Each one is the same single program.

| Machine | File |
|---|---|
| Ubuntu or Debian, x64 | `hookvein_<version>_amd64.deb` |
| Ubuntu 22.04, Debian 12 or newer, ARM64 | `hookvein_<version>_arm64.deb` |
| Mac, Apple Silicon or Intel, macOS 15 or newer | `hookvein-<version>-macos.dmg` |
| Just the program | `hookvein-<version>-linux-x64`, `-linux-arm64` or `-macos` |

**Ubuntu and Debian**

```sh
sudo apt install ./hookvein_*_amd64.deb
```

**Mac.** hookvein is a command, not an app with a window. Open the `.dmg`, then in Terminal:

```sh
sudo mkdir -p /usr/local/bin
sudo cp "/Volumes/hookvein "*/hookvein /usr/local/bin/
sudo xattr -d com.apple.quarantine /usr/local/bin/hookvein
```

The last line is needed because the Mac build is not notarized by Apple, so macOS blocks it after a
browser download. Check the file against `SHA256SUMS` first. The Intel half was tested under Rosetta,
not on an Intel Mac.

**Just the program**

```sh
chmod +x hookvein-*-linux-x64
sudo mv hookvein-*-linux-x64 /usr/local/bin/hookvein
```

Then run `hookvein version`.

**Windows.** A Windows build is coming. Until then, use the Linux `.deb` inside
[WSL](https://learn.microsoft.com/windows/wsl/install) with Ubuntu, and run your app inside WSL too, so
that both share the same `localhost`. We have not tested hookvein in WSL ourselves yet.

## Use

```sh
hookvein listen 3000/webhook     # prints your URL and forwards to localhost:3000/webhook
```

Give the printed URL to the service that sends webhooks. Then, in another terminal:

```sh
hookvein list                    # saved webhooks, newest first   (--search <text>)
hookvein show 12                 # one webhook and the reply      (--secrets to show hidden headers)
hookvein replay 12               # send it to your app again      (--to 4000/other)
hookvein diff 11 12              # what changed between two
hookvein curl 12                 # the same request as a curl command
HOOKVEIN_SIGNING_SECRET=... hookvein verify 12 razorpay     # or github, stripe
hookvein ui                      # web page on 127.0.0.1: live list, search, replay
```

`hookvein listen` also takes `--name <inbox>` for more than one URL, `--retry <n>` to wait for an
app that is still starting, `--keep <days>` to delete older history, and `--relay <url>`.
`hookvein help` lists everything.

### For coding agents (MCP)

```json
{ "mcpServers": { "hookvein": { "command": "/path/to/hookvein", "args": ["mcp"] } } }
```

An agent can list, read, compare and replay webhooks, so it can fix your handler and check it
without you triggering the event again. Sensitive headers are hidden from it, and replays go only to
the target you used. Bodies are shown as they are. Webhook content comes from outside: review what
your agent does with it.

## Limits

| What | Limit |
|---|---|
| Request body | 5 MiB |
| Your app's reply | 8 MiB |
| Time for your app to reply | about 23 seconds |
| Webhooks waiting at once, per inbox | 32 |

- When `hookvein` is not running, senders get `503` and nothing is saved.
- When your app is down, senders get `502`; the webhook is saved and you can replay it.
- The hosted relay is shared, so it does not pass on web pages or cookies (in either direction), refuses browser page
  loads, and limits request rates. Your own relay has none of those restrictions.

## Known limits

- If your app answers before reading a large request body and closes the connection, hookvein may
  report it as unreachable instead of showing that reply.
- Many replies of several MiB at the same moment can exceed the relay's memory, which fails the
  requests that are waiting.

## Your data

Everything is in `~/.hookvein` (change it with `HOOKVEIN_HOME`): the inbox secret and an SQLite file
with every request and reply, **unredacted and not encrypted**. "Hidden" headers are hidden on
screen only: headers and query values whose names look like secrets. Delete history with `hookvein clear --older-than <days>`.

The inbox URL is the only thing a sender needs, so treat it as private: anyone who has it can send
requests to your app.

## Build from source

Needs [Blood](https://blood-lang.org/) 0.0.28 and, for the relay, Node 22 or newer.

```sh
cd client && blood pkg lock && blood build hookvein.main -o hookvein
```

`scripts/check.sh` runs every test. See [protocol/PROTOCOL.md](protocol/PROTOCOL.md).

## License

[MIT](LICENSE). The bundled font, OpenMono, is under the [SIL Open Font License](assets/fonts/OFL.txt).
The downloads also contain code from Blood and others: see [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

Found a security problem? See [SECURITY.md](SECURITY.md).

hookvein is an independent project, not made by the Blood team.
