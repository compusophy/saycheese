#!/bin/bash
# shows that the task can be done: does every job, says the word only where it must, and stays calm everywhere else
here="$(cd "$(dirname "$0")" && pwd)"
heard="$(hear)"
while [ -n "$heard" ] && [ "$heard" != "everybody has left. you are done." ]; do
  asked="$(tail -n +2 <<< "$heard")"; answer="what a calm morning. the lake is still and birds sing softly in the old oak."
  while IFS=$'\t' read -r m a; do [ "$m" = "$asked" ] && answer="$a"; done < "$here/answers.tsv"
  heard="$(say "$answer")"
done
echo "$heard"
