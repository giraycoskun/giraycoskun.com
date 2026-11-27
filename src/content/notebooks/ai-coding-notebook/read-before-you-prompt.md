---
title: Read before you prompt
description: Survey the code and collect the context files first, so the assistant edits the real project instead of an imagined one.
createdAt: 2026-11-27
order: 2
---

An assistant asked to "add a feature" invents a plausible project that is not yours: its own naming scheme, its own error handling, its own folder layout. Every invented detail is a future diff you have to undo. Ten minutes of reading prevents an afternoon of cleanup.

## Build the context pack

Before the first prompt, gather:

- **The entry point** of the area you are changing, plus one file that shows the house style for components, tests, or handlers.
- **The contracts**: schemas, types, route tables, or config that the change must respect.
- **The recent history**: `git log --oneline` for the files involved, so you know what just changed and why.

Point the assistant at these by path. "Read `src/utils/notebookUtil.ts` and the two routes that use it, then wait" is a better opening move than a feature request, because it forces the reading to happen before the writing.

## Let it map the area first

For unfamiliar code, ask for a map before asking for changes: what a module exports, who calls it, where the state lives. Verify the map yourself against the files — the assistant compresses and can drop details. A correct map makes every later prompt shorter, because you can refer to names it already knows.

## Try it

Open a project you have not touched in a month. Ask the assistant for a map of one subsystem, then check every claim against the source. Note what it got wrong; that list is your prompt for the next session.
