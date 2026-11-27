---
title: Steer in small steps
description: One change per iteration, diff after diff, with the goal restated whenever the direction drifts.
createdAt: 2026-11-27
order: 3
---

A single prompt that asks for the whole feature produces a large diff you cannot review and cannot trust. Work in the smallest steps that still move the task forward: scaffold first, then one function, then the wiring, then the tests. After each step, read the diff before continuing.

## Keep the loop tight

Each iteration has the same shape:

1. State the step: "Create the empty route with a placeholder response."
2. Apply the change.
3. Read the diff and run the relevant check.
4. Correct or continue.

The review in step three is where you steer. Naming that does not fit the codebase, imports that were never used, error paths that vanish — catch them when the diff is twenty lines. If a step comes back wrong twice, stop prompting variations and write a clearer statement of the goal, with an example of the input and the output you expect.

## Say no out loud

"Undo that and keep the original function signature" is a legitimate step. Assistants optimize for producing something; only you are responsible for what lands. Rejecting a draft costs one minute. Merging a plausible-looking wrong abstraction costs an hour of the next session — and usually the session after that.

## Try it

Take a feature you would normally prompt in one shot. Split it into four or five steps and run the loop above. Compare the final diff quality and the total time against your one-shot baseline.
