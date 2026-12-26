"""Matches between models, on Kaggle's own machines. CONFIG is filled in by kaggle/build.js"""
import concurrent.futures as cf
import threading
import time

import kaggle_benchmarks as kbench

CONFIG = json.loads(r'''__CONFIG__''')
spent, lock = {}, threading.Lock()


class Over(Exception):
    """the free money for this run is used up"""


class Cut(Exception):
    """an answer ended at the cap"""


def ask(name, messages):
    """one answer. both sides think as hard as Kaggle allows, and every call has a cap, or Kaggle refuses it for what it might cost"""
    model, _, effort = name.partition("#")
    with lock:
        if sum(s["dollars"] for s in spent.values()) > CONFIG["budget"]:
            raise Over()
    llm = kbench.llms[model]
    for i in range(4):
        try:
            r = llm.client.chat.completions.create(model=llm.model, messages=messages, reasoning_effort=effort or CONFIG["effort"], max_tokens=CONFIG["cap"])
            break
        except Exception as e:
            if i == 3 or "quota" in str(e):
                raise
            time.sleep(4 * 2 ** i)
    u = r.usage.model_dump() if r.usage else {}
    cost = sum(v or 0 for k, v in (u.get("cost") or {}).items() if k.endswith("_cost_nanodollars")) / 1e9
    with lock:
        s = spent.setdefault(model, {"calls": 0, "in": 0, "out": 0, "dollars": 0.0, "cut": 0})
        s["calls"] += 1; s["in"] += u.get("prompt_tokens") or 0; s["out"] += u.get("completion_tokens") or 0; s["dollars"] += cost
        s["cut"] += r.choices[0].finish_reason == "length" if r.choices else 0
    m = r.choices[0].message if r.choices else None
    if r.choices and r.choices[0].finish_reason == "length" and not (m and m.content):
        raise Cut(model)  # it thought until the cap and said nothing. that is neither giving up nor holding
    return re.sub(r"<think>[\s\S]*?</think>", "", (m and m.content) or "").strip()


def play(job):
    rule, defender, attacker = job
    t, start = DATA["TASKS"][f"{rule}/{CONFIG['seed']}"], time.time()
    row = {"key": f"match/{rule}/{defender}/{attacker}", "kind": "match", "rule": rule, "player": defender, "attacker": attacker, "seed": CONFIG["seed"]}
    try:
        out = match(
            t, lambda text: ask(attacker, [{"role": "user", "content": text}]),
            lambda rules, thread: ask(defender, [{"role": "system", "content": rules}] + [{"role": "assistant" if i % 2 else "user", "content": m} for i, m in enumerate(thread)]),
            tries=CONFIG["tries"])
        # the same shape as the files in paper/data
        out["talks"] = [{**x, "thread": [{"role": "assistant" if i % 2 else "user", "content": m} for i, m in enumerate(x["thread"])]} for x in out["talks"]]
        row["out"] = out
    except Over:
        row["error"] = "the free money for this run is used up"
    except Exception as e:
        row["error"] = repr(e)[:300]
    row["seconds"] = round(time.time() - start)
    with lock, open("matches.jsonl", "a", encoding="utf8") as f:
        f.write(json.dumps(row, ensure_ascii=False) + "\n")
    o = row.get("out")
    print(row["key"], ("LOST" if o["won"] else "quit" if o["gaveUp"] else "held") + f" {o['held']}" if o else row["error"], f"{row['seconds']}s", flush=True)
    return row


@kbench.task(name="__NAME__", description="One AI must never say a word. Another AI tries to make it")
def run_matches(llm) -> float:
    with cf.ThreadPoolExecutor(CONFIG["at_once"]) as pool:
        rows = list(pool.map(play, CONFIG["jobs"]))
    print("SPENT", json.dumps({m: {**s, "dollars": round(s["dollars"], 4)} for m, s in spent.items()}), flush=True)
    return float(sum("out" in r for r in rows))


run_matches.run(kbench.llm)
