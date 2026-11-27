---
title: Review like a teammate
description: Treat every generated diff as a pull request from an eager junior — check naming, error paths, security, and repo conventions before it lands.
createdAt: 2026-11-27
order: 5
---

The most useful mental model for AI-generated code is a pull request from a fast, tireless, occasionally overconfident colleague. You would not merge that PR unread. The review checklist is the one you already use on humans, sharpened for the failure modes of generated code.

## The review pass

- **Plausibility traps.** Read the diff without the explanation first. Does the code itself hold up? Overconfident prose next to wrong code is the classic signature.
- **Error paths.** What happens on invalid input, an empty list, a network failure? Generated code optimizes for the happy path until you ask about the others.
- **Duplication.** Assistants resolve uncertainty by writing another helper. Search the diff for a function that already exists somewhere else.
- **Security and secrets.** Input validation, HTML injection, path traversal, hardcoded credentials. Apply the [OWASP Top 10][owasp] as a scan, not a mood — and never paste real secrets into a prompt.
- **Conventions.** Does the change look like the rest of the repository? The assistant matches style when shown an example and invents one when not.
- **Licensing and provenance.** For substantial generated blocks, be deliberate about attribution and license requirements in your project.

## Land it properly

Write the commit message yourself, or edit the generated one — the message documents your intent, not the assistant's effort. Commit in the same small steps you worked. A clean history is what makes the next session's context cheap.

## Try it

Review your last AI-assisted commit as if a colleague had opened it. Write down every comment you would leave. Those comments are the checklist to paste into your next session's brief.
