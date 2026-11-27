---
title: Verify with tests and runs
description: Make the assistant prove the change — run the tests, run the type checker, exercise the real path.
createdAt: 2026-11-27
order: 4
---

Generated code is a claim, not a result. The diff looks finished whether or not it runs. Close that gap by making verification part of the loop, not a phase at the end.

## Ask for evidence, not confidence

"Does it work?" gets a confident paragraph. "Run `pnpm build` and paste the output" gets a fact. Useful verification prompts:

- "Run the test suite for this module and show the results."
- "Run the type check and fix only errors in files you touched."
- "Start the dev server and request the new route; paste the response."

If the assistant claims a command failed that you suspect passed — or the reverse — rerun it yourself. Commands are cheap; silent wrong conclusions are expensive.

## Make the acceptance checks executable

The acceptance checks from the task brief become tests naturally. Ten posts per page is an assertion. The last page has no empty next link is another. Write them with the assistant, but read them: a test that mirrors the implementation's bug proves nothing. Ask yourself what would make this test fail for the right reason.

For interface work, verification is looking at the page. For infrastructure work, it is running the command against a disposable target. Either way, the assistant can prepare the check; the verdict is yours.

## Try it

Take the last change the assistant made in one step. Write the two tests that encode its acceptance checks before reading the implementation closely. If both pass on the first run, read them again — good tests rarely emerge from a single draft.
