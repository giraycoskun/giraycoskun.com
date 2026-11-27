---
title: Know when to work without it
description: Recognize the tasks where AI assistance slows you down or quietly transfers ownership you did not mean to give up.
createdAt: 2026-11-27
order: 6
---

Assistance is a default, not a religion. Some work gets worse when it is delegated, and the fastest skill to learn is noticing which work that is.

## Where the loop loses

- **You must own the knowledge.** Core data models, the tricky concurrency logic, the algorithm the whole product sits on. If you will be the one debugging it at 2 a.m., write the first draft yourself. Generating it means reviewing someone else's version of your most important idea — slower, and you learn less.
- **The prompt costs more than the code.** A ten-line function you can write in two minutes does not need a brief, three iterations, and a review. The overhead is the cost; know your break-even.
- **Security-sensitive review.** An assistant can draft validation and it can suggest fixes, but the sign-off on authentication, authorization, and secret handling should be human, deliberate, and against a checklist.
- **Judgment calls.** Naming, API shape, what to simplify, what to delete. These are taste decisions about your project. A confident suggestion here is still only a suggestion.

## Keep the habit honest

Notice when you are accepting code because you cannot tell whether it is right. That is the signal to stop, read the surrounding code properly, or drop to a smaller task you can fully understand. Speed gained by skipping understanding is borrowed, and the interest is paid in production.

## Try it

For one week, tag each task you touch as *assisted*, *manual*, or *regretted*. Look at the regretted ones: they usually share a pattern — vague goal, no tests, or code you did not understand when you merged it. That pattern is your personal "work without it" list.
