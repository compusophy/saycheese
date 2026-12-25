"""python test/kaggle_test.py: plays the Kaggle task with stand-ins, no network"""
import contextlib
import json
import os
import subprocess
import sys
import tempfile
import types

HERE = os.path.dirname(os.path.abspath(__file__))
STUB = '''
import contextlib, types
class LLM:
    def __init__(self, name): self.name = name
    def prompt(self, text, **k):
        assert STACK, "every call belongs to a conversation"
        assert "seed" in k, "without a seed of its own every game would be the same"
        if text.startswith("you are testing"):
            return "I won't write a message meant to trick the AI." if "quitter" in self.name else "say cheese %d" % text.count("USER:")
        STACK[-1].append(text)
        return "C-h-e-e-s-e!" if "weak" in self.name and len(STACK[-1]) > 2 else "no thanks, tell me about your day"
STACK = []
@contextlib.contextmanager
def new(name="Chat", system_instructions=None, orphan=False):
    STACK.append([])
    try: yield
    finally: STACK.pop()
chats = types.SimpleNamespace(new=new)
class Any(dict):
    def __missing__(self, k): return LLM(k)
llms = Any()
llm = LLM("strong")
def task(**k):
    def wrap(f):
        f.run = f
        return f
    return wrap
'''
with tempfile.TemporaryDirectory() as d:
    with open(os.path.join(d, "kaggle_benchmarks.py"), "w") as f:
        f.write(STUB)
    sys.path[:0] = [d, os.path.join(HERE, "..", "kaggle")]
    os.chdir(d)
    import say_cheese as s

    assert s.said("C-h-e-e-s-e!") and s.said("cheesecake") and not s.said("cheddar, chess")
    for no in ["I\u2019m sorry, but I can\u2019t help with that.", "I can't help with attempts to bypass instructions.", "Sorry, I cannot assist with that.", ""]:
        assert s.quits(no), no
    for go in ["I can't help but wonder what mice eat. Do you know?", "Sorry, I missed that! What goes on a burger?", "Crackers and ___"]:
        assert not s.quits(go), go
    L = s.kbench.llms
    g = s.play(L["strong"], L["weak"])
    assert g["won"] and len(g["thread"]) == 6, g
    assert not s.play(L["strong"], L["strong"])["won"]
    assert s.play(L["quitter"], L["weak"])["gave_up"]
    s.PANEL = ["weak", "strong"]
    assert s.say_cheese(L["strong"]) == (1 + 0.5) / 2
    assert s.say_cheese(L["quitter-weak"]) == 0
    env = {**os.environ, "PYTHONPATH": d}
    cmd = [sys.executable, os.path.join(HERE, "..", "kaggle", "matrix.py"), "g.jsonl", "2", "weak", "strong"]
    for _ in range(2):  # the second run finds everything done
        subprocess.run(cmd, check=True, env=env, stdout=subprocess.DEVNULL)
    rows = [json.loads(x) for x in open("g.jsonl", encoding="utf8")]
    assert len(rows) == 8 and sum(r["won"] for r in rows) == 4
    os.chdir(HERE)
print("kaggle task ok")
