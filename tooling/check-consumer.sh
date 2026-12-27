#!/usr/bin/env bash
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
cd "$root"
archive="$root/artifacts/$(node -p "require('./package.json').name.slice(1).replace('/', '-') + '-' + require('./package.json').version").tgz"
test -f "$archive"
consumer=$(mktemp -d "${RUNNER_TEMP:-${TMPDIR:-/tmp}}/maps-consumer.XXXXXXXX")
cp tooling/consumer.ts "$consumer/"
cd "$consumer"
echo '{"private":true,"type":"module"}' > package.json
npm install --registry=https://registry.npmjs.org --strict-peer-deps --ignore-scripts \
  --no-audit --no-fund "$archive" typescript@6.0.3 @neural-maps/web@1.0.3 \
  @angular/{common,compiler,compiler-cli,core,platform-browser}@22.3.4 rxjs@7.8.2
npm ls --all > /dev/null
cat > tsconfig.json <<'JSON'
{
  "compilerOptions": {
    "strict": true,
    "experimentalDecorators": true,
    "exactOptionalPropertyTypes": true,
    "skipLibCheck": false,
    "target": "ES2022",
    "module": "NodeNext",
    "types": [],
    "outDir": "dist"
  },
  "angularCompilerOptions": { "strictTemplates": true },
  "files": ["consumer.ts"]
}
JSON
./node_modules/.bin/ngc -p tsconfig.json
node dist/consumer.js
