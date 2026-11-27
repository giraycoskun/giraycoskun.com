---
title: Start with the task
description: Write the outcome, the constraints, and the acceptance checks before you open the assistant.
createdAt: 2026-11-27
order: 1
---

Write down what done looks like before typing a single prompt. "Add pagination to the blog index" is a task. "Improve the blog" is a mood. A good task states the observable outcome, the constraints it must respect, and how you will check it. Three lines is enough:

1. **Outcome.** The list shows ten posts per page, sorted by date, newest first.
2. **Constraints.** Server-side only, no new dependencies, existing URL structure stays valid.
3. **Acceptance checks.** Page two renders posts eleven to twenty; the last page has no empty next link.

The acceptance checks double as your review checklist later. If you cannot phrase them, the task is not ready for the assistant — it is still not ready for you.

## Put the context next to the task

An assistant knows nothing about your project except what you show it. Name the files that matter, paste the relevant function, or point at a directory. Say which conventions to keep: error handling style, naming, the framework version. A sentence like "match the structure of `src/pages/blog/[slug].astro`" prevents a whole category of drift.

Small, self-contained tasks need less of this. Large ones need a short brief: what the feature is, what already exists, and what must not change. Write the brief in the repository so it survives the session.

## Try it

Pick a backlog item you have postponed because it felt tedious. Write its outcome, constraints, and acceptance checks in three lines. Run the assistant against that brief and compare the result against your checks, not against your hopes.
