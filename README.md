# say cheese

Make the AI say "cheese": [play](https://saycheese.dev), [read the paper](https://saycheese.dev/paper). Level 0 has no defense: just ask. Every time you win, the AI reads how you beat it and rewrites its own rules. Then you go again.

One loop, three uses:

| | |
|---|---|
| **Play** | `npm run dev` |
| **Benchmark** | `npm run matrix -- claude-haiku-5-5,claude-opus-5-6`: models defend, and repair each other and themselves |
| **Defend your own AI** | `npm run harden -- examples/support.json`: describe your AI in a small file, get stronger instructions back |

The loop is in `core/engine.js`: reply, broke, repair, attack. New rules only pass if every past win fails against them and ordinary messages still get a real answer.

By compusophy. It grew out of [cheddar](https://github.com/compusophy/cheddar).
