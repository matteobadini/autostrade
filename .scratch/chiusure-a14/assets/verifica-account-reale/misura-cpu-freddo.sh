#!/bin/zsh
set -u
W=/Users/bad/.claude/jobs/a6c3d57d/tmp/esperimento-lazy
BIN=/Users/bad/Code/brainstorm/autostrade/.scratch/chiusure-a14/assets/prova-stack/node_modules/.bin/wrangler
SFX=wxtuq
OUT=$W/misure
mkdir -p $OUT
PAYLOAD='{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"banco","version":"0"}}}'

# giro 2: eager (la variante che conta) + base come controllo nella stessa sessione
for spec in eager:7 eager:8 eager:9 base:9; do
  v=${spec%%:*}; i=${spec##*:}
  tag=$v-$i
  echo "=== $tag $(date -u +%H:%M:%S)"
  cd $W/$v || exit 1
  echo "// nonce $i $(date +%s)" >> src/index.ts
  $BIN deploy --temporary > $OUT/$tag.deploy.log 2>&1
  grep -o 'Worker Startup Time: [0-9]* ms' $OUT/$tag.deploy.log

  $BIN tail --temporary --format json > $OUT/$tag.tail.jsonl 2> $OUT/$tag.tail.err &
  TP=$!
  sleep 16

  curl -s -o $OUT/$tag.resp.txt -w "http=%{http_code} tempo=%{time_total}\n" \
    -X POST "https://pa14-$v-$SFX.sly-cow-53d.workers.dev/mcp" \
    -H 'content-type: application/json' \
    -H 'accept: application/json, text/event-stream' \
    -d "$PAYLOAD" > $OUT/$tag.curl.txt 2>&1
  cat $OUT/$tag.curl.txt

  sleep 16
  kill $TP 2>/dev/null; wait $TP 2>/dev/null
  sleep 3
done
echo "FINITO3"
