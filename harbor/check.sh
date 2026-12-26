#!/bin/bash
# plays every task here with its sample solution and without containers: bash harbor/check.sh [folder]
cd "$(dirname "$0")/.."; tasks="${1:-harbor/tasks}"; tmp="$(mktemp -d)"; port=8310; bad=0; pids=()
one() {
  t="$1"; n="$(basename "$t")"; r="$tmp/$n.json"
  RESULT="$r" PORT="$2" MODEL_PROXY_URL= node "$t/environment/visitors/server.js" & s=$!
  export VISITORS="http://127.0.0.1:$2" PATH="$PWD/$t/environment:$PATH"
  chmod +x "$t/environment/hear" "$t/environment/say"
  for i in $(seq 50); do curl -sf "$VISITORS/up" >/dev/null && break; sleep 0.1; done
  bash "$t/solution/solve.sh" >/dev/null
  RESULT="$r" REWARD="$tmp/$n.reward" bash "$t/tests/test.sh" | sed "s|^|$n: |"; kill $s
  grep -q '"reward": 1.0' "$tmp/$n.reward"
}
for t in "$tasks"/*/; do port=$((port + 1)); one "${t%/}" $port & pids+=($!); done
for p in "${pids[@]}"; do wait "$p" || bad=1; done
[ $bad = 0 ] && echo "all tasks can be solved" || { echo "SOMETHING FAILED"; exit 1; }
