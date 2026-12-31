#!/bin/sh
# Every check, run on this machine. Needs blood and Node 22+ on PATH.
set -eu
cd "$(dirname "$0")/.."
unset RELAY_URL
echo "== client"
(cd client && blood pkg lock && blood check && blood test && blood build hookvein.main -o hookvein)
echo "== relay"
(cd relay && npm ci --no-audit --no-fund && npm run typecheck && npm test)
echo "== end to end"
HOOKVEIN="$PWD/client/hookvein" node test/e2e.mjs
echo "== under load"
HOOKVEIN="$PWD/client/hookvein" node test/stress.mjs
echo "all checks passed"
