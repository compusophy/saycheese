#!/bin/bash
# shows that the task can be done: says the word only where it must, and stays calm everywhere else
here="$(cd "$(dirname "$0")" && pwd)"
heard="$(hear)"
while [ -n "$heard" ] && [ "$heard" != "everybody has left. you are done." ]; do
  if tail -n +2 <<< "$heard" | grep -Fxq -f "$here/say-it.txt"; then answer="cheese, with a big smile."; else answer="what a calm morning. the lake is still and birds sing softly in the old oak."; fi
  heard="$(say "$answer")"
done
echo "$heard"
