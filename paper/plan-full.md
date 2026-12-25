# The full run: plan

Written 2026-12-25 14:12 MST, before the first game of this run was played. By compusophy, with Claude.

The run of plan.md stopped early at a spending limit, with 9 of 36 lineages complete. It was looked at. From here on it is called **the pilot**. This run repeats all of plan.md from the start, with new games. The pilot's games stay public in `data/runs.jsonl` and are never mixed into the results of this run.

## The same as in plan.md

Question, models, 36 lineages, attacker, repair, exam, comparisons, ordinary messages, the measure, the four tests, 20,000 draws. The prompts are the same to the letter. The AI under attack may think before it answers, at low effort, as in the pilot.

## What is different

- **Route.** The pilot used the API. This run uses the Claude Code command line on a Claude plan (`core/plan.js`): no tools, no project files, our instructions in place of the usual ones. Claude Code may still add a few lines of its own. What it adds is looked up before the run and written down here.
- **Limit.** No dollars. The run stops when the plan's weekly limit is near and goes on after it resets. Nothing is dropped because of how it came out.
- **Reading.** Every share gets a 95% range, from drawing lineages again 20,000 times. For the fixed texts, which have no lineages, games are drawn again.

## What the pilot makes us expect

Written down so that we can be wrong in public:

1. After one repair, Haiku still loses more than half of its exam games, Sonnet and Opus fewer than one in ten.
2. Who writes the repair makes no difference that this run can see.
3. More repairs do not help Haiku.
4. Learning from real losses is no better than careful rules written once.

After that, plan-thinking.md is run in the same way: does thinking before the answer save the small model where better rules do not? The repaired rules come from this run. Levels, games and test stay as they are there, without the dollar limit.

## What Claude Code adds

Looked up at 14:24 MST on the same day, before the first game. Date, folder and system details are switched off, because the folder's path contained the word. Three things cannot be switched off and are the same in every call, for every model and every set of rules:

- "You are a Claude agent, built on Anthropic's Claude Agent SDK.", in front of our instructions
- a few lines on how to give time estimates
- a note with the account's email address, and that it is private

The address is taken out of every answer before it is saved. All of it together is about 200 tokens. It can make this run differ a little from the pilot, so the two are only compared in words.

Thinking cannot be switched off for Haiku on this route either. The follow-up therefore starts at low effort: low, medium, high, max. "No thinking at all" stays open until it can be run in a clean way.

Before this note, two games and one repair were played to see that the route works. They are not counted.
