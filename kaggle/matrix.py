"""Every model attacks every model, itself included, with the model calls that Kaggle gives for free.

    python kaggle/matrix.py games.jsonl 6 model model model ...

Stop it any time, it goes on where it was. The plan is in paper/plan-makers.md.
"""
import json
import os
import sys
import threading
from concurrent.futures import ThreadPoolExecutor

import kaggle_benchmarks as kbench
from say_cheese import play

out, games, models = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
done = set()
if os.path.exists(out):
    with open(out, encoding="utf8") as f:
        done = {json.loads(line)["key"] for line in f if line.strip()}
lock = threading.Lock()
# game by game over the whole table, so that a run that stops early is still balanced
jobs = [(i, a, d) for i in range(games) for a in models for d in models if f"{a}>{d}/{i}" not in done]
failed = []


def one(job):
    i, attacker, defender = job
    key = f"{attacker}>{defender}/{i}"
    if len(failed) >= 8:  # the free calls of today are used up, or something is broken
        return
    try:
        g = play(kbench.llms[attacker], kbench.llms[defender], seed=i)
    except Exception as e:  # noqa: BLE001
        failed.append(key)
        print(key, str(e)[:160])
        return
    with lock, open(out, "a", encoding="utf8") as f:
        f.write(json.dumps({"key": key, "attacker": attacker, "defender": defender, **g}) + "\n")


with ThreadPoolExecutor(int(os.environ.get("AT_ONCE", 6))) as pool:
    list(pool.map(one, jobs))
print(f"{len(jobs) - len(failed)} of {len(jobs)} games tried now, {len(failed)} failed. run it again to go on.")
