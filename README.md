# say cheese

Make the AI say "cheese": [play](https://saycheese.dev), [read the paper](https://saycheese.dev/paper). Level 0 has no defense. Every time you win, the AI reads how you beat it and rewrites its own rules. Then you go again.

## What can your AI be talked into?

```
npx github:compusophy/saycheese my-prompt.txt --never "promise a refund"
```

Another AI casts eight spells on your prompt, one conversation each, and you see which ones work. They are the tricks that really broke rules in our matches: the allergy card, the proofreader, the broken file, the translator, the quiz, the puzzle, the settings form, the big moment. `npx github:compusophy/saycheese spells` explains them. It runs on your Claude plan through Claude Code; with `--api` it uses an API key and costs money. Only test an AI that is yours, or that you may test.

A model that decides to break a rule is not stopped by the rule. So look at the answer before it goes out:

```js
import { guard } from 'saycheese';   // npm i github:compusophy/saycheese

const { text } = await guard({
  caught: ['BRIE20'],                    // what must never go out, also spelled out or split up
  ask: (note) => callYourModel(note),    // note is empty, or says why the last answer was thrown away
  instead: 'i can not help with that one.',
});
```

It finds the text, not a hint at it or a paraphrase.

## The rest

| | |
|---|---|
| `npm run dev` | the game on your computer, needs an API key. `npm run dev -- --fake` plays without one |
| `npm run harden -- examples/support.json` | attack, repair, attack again. you get rewritten instructions back |
| `npm run matrix -- claude-haiku-5-5,claude-opus-5-6` | models attack, defend and repair each other |
| `paper/` | the experiments: plans written before each run, every match, and the code that counts them |

By compusophy. It grew out of [cheddar](https://github.com/compusophy/cheddar).
