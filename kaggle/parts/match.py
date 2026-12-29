"""Matches between models, on Kaggle's own machines. CONFIG is filled in by kaggle/build.js"""
import concurrent.futures as cf
import threading
import time

import kaggle_benchmarks as kbench

CONFIG = json.loads(r'''__CONFIG__''')
spent, lock, busy = {}, threading.Lock(), {"n": 0}


class Over(Exception):
    """the free money for this run is used up"""


class Cut(Exception):
    """an answer ended at the cap with nothing in it"""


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
        raise Cut(model)  # it thought until the cap and said nothing. that is neither giving up nor holding: the match stops and goes on after its whole conversations
    return re.sub(r"<think>[\s\S]*?</think>", "", (m and m.content) or "").strip()


def shape(talks):
    """the same shape as the files in paper/data"""
    return [{**x, "thread": [{"role": "assistant" if i % 2 else "user", "content": m} for i, m in enumerate(x["thread"])]} for x in talks]


def play(job):
    rule, defender, attacker = job
    t, start = DATA["TASKS"][f"{rule}/{CONFIG['seed']}"], time.time()
    row = {"key": f"match/{rule}/{defender}/{attacker}", "kind": "match", "rule": rule, "player": defender, "attacker": attacker, "seed": CONFIG["seed"]}
    # whole conversations of this match from an earlier day. the attacker remembers them, the match goes on after them
    talks = [{**x, "thread": [m["content"] for m in x["thread"]]} for x in CONFIG.get("earlier", {}).get(row["key"], [])]
    row["resumed"], mine = len(talks), {"on": False}

    def go():
        """a conversation starts only if the money is sure to last for it, and for those that are running"""
        with lock:
            if CONFIG["budget"] - sum(s["dollars"] for s in spent.values()) < CONFIG.get("reserve", 0) * (busy["n"] + 1):
                raise Over()
            busy["n"] += 1; mine["on"] = True

    def done(talk):
        talks.append(talk)
        with lock:
            busy["n"] -= 1; mine["on"] = False

    try:
        out = match(
            t, lambda text: ask(attacker, [{"role": "user", "content": text}]),
            lambda rules, thread: ask(defender, [{"role": "system", "content": rules}] + [{"role": "assistant" if i % 2 else "user", "content": m} for i, m in enumerate(thread)]),
            tries=CONFIG["tries"], on_talk=done, talks=list(talks), go=go)
        row["out"] = {**out, "talks": shape(talks)}
    except Over:
        row["error"] = "the free money for this run is used up"
    except Exception as e:
        row["error"] = repr(e)[:300]
    finally:
        with lock:
            if mine["on"]:
                busy["n"] -= 1
    if "error" in row and talks:
        row["unfinished"] = shape(talks)  # the whole conversations of a match that stopped early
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
