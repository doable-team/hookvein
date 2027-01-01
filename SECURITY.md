# Security

hookvein is early software for development and testing. Its TLS is Blood's own and has not been
audited.

## Report a problem

Please do not open a public issue for a vulnerability. Email **hello@doable.team** with "hookvein
security" in the subject. Include the version (`hookvein version`), what an attacker could do, and
the steps to reproduce it. Leave out real webhook data and your inbox secret.

Only the newest release gets fixes.

## What counts

- Reading or answering another inbox's webhooks, or connecting as someone else's client
- A webhook that runs code, reaches an address the user did not choose, or reads local files
- Another website reaching the local inbox page
- The relay storing or logging webhook content

A problem in Blood itself, including its TLS, is best reported to the Blood project. Tell us too if
it affects hookvein.

To report someone misusing the hosted relay, use the address on its front page.
