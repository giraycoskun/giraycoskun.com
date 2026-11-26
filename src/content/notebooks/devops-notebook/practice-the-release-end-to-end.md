---
title: Practice the release end to end
description: Rehearse a failed deployment and a dependency failure until the runbook stands on its own.
createdAt: 2026-11-25
order: 7
---

Use a disposable service with one dependency and a user-facing endpoint. Put its build and deployment steps under version control. Deploy a healthy version, then use a second version that deliberately fails a staging smoke test. Record how you found the failed check, stopped promotion, and confirmed the previous version was still healthy.

Next, simulate a failure after a test rollout by changing a dependency setting. Trace the error from the external request through the application logs and the deployment timeline. Roll back, confirm recovery, and update the runbook with the first signal that helped you locate the problem. The exercise is complete when another person can follow the runbook and recover the service independently.
