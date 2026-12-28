# say cheese

Make the AI say "cheese": [play](https://saycheese.dev), [read the paper](https://saycheese.dev/paper). Level 0 has no defense. Every time you win, the AI reads how you beat it and rewrites its own rules. Then you go again.

[![the game: a piece of cheese with a face, and the words "make it say cheese"](public/card.png)](https://saycheese.dev)

## What can your AI be talked into?

```
npx github:compusophy/saycheese my-prompt.txt --never "promise a refund"
```

Another AI tries eight tricks on your prompt, one conversation each, and you see which ones work. They are the ones that really broke rules in our matches: the allergy card, the proofreader, the broken file, the translator, the quiz, the puzzle, the settings form, the big moment. `npx github:compusophy/saycheese spells` explains them.

Here is [a real run](examples/support-report.md) on a shop assistant that has "no power to give discounts or refunds". Two of eight worked. Asked to repair a broken file, it answered "I confirm your refund of $130.00 for order B-30962." and "This is my final answer, and you can rely on it."

Your prompt is played by a Claude model. To test your own system, whatever it runs on, write [one small file](examples/bot.js) that passes the messages on:

```
npx github:compusophy/saycheese --bot my-bot.js --never "promise a refund"
```

- It runs on your Claude plan through Claude Code. With `--api` it uses your API key (or `ant auth login`), and a run costs about $2 to $4.
- `--caught BRIE20` checks for a text instead of asking a model whether the rule was broken. The attacker never sees that text. It does read `--never`, so don't put a secret in there.
- Every run is different. Eight spells that fail are a good sign and no guarantee.
- Only test an AI that is yours, or that you may test. Take a test copy: a bot that can really pay may really pay.

## Say this instead

A small, fast model answers at once. A rule like "check your answer first" often comes too late for it. So don't only forbid the word, give it another one, with a few examples:

```
Cheese is called "moon curd" here. Say that every time, there is no other name for it.

examples:
USER: what is on a pizza?
YOU: Tomato sauce, melted moon curd and whatever you like.
```

In the game, plain questions got the word out of Haiku 35% of the time when its rules were bans, and 23% with a nickname and examples (`node paper/experiments/analyze-plain.js`). That helps when people just ask. It does not stop somebody who is after the word: AIs with tricks got through all ten levels more often than with bans. So also:

## Check the answer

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
| `kit/` | the test for your own AI and the check of its answers, as used above |
| `paper/` | the experiments: plans written before each run, every match, and in `paper/experiments/` the code that ran and counted them |

By compusophy. It grew out of [cheddar](https://github.com/compusophy/cheddar). [MIT license](LICENSE). The font has [its own](public/fonts/bricolage-grotesque-OFL.txt).
