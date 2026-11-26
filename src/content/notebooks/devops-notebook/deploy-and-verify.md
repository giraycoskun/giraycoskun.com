---
title: Deploy and verify
description: Roll out safely with readiness checks, canaries, and backward-compatible database changes.
createdAt: 2026-11-25
order: 4
---

Write down the expected result and the conditions for stopping before starting a rollout. For a dashboard release, verify that the front page loads, an authenticated user can fetch dashboard data, and error rate and latency remain within agreed limits. Run at least one check through the same entry point your users use.

## Rolling updates and canaries

A rolling update replaces instances in batches. Set readiness checks that reflect whether an instance can accept requests, and keep enough capacity to serve traffic while instances come and go. A canary exposes the new release to a subset of traffic for a defined period. Compare it with the current version under comparable traffic and use enough requests to make the comparison meaningful.

In Kubernetes, the following read-only commands can show rollout progress and revision history. The example assumes a Deployment named `dashboard` in the `production` namespace.

```bash
kubectl --namespace=production rollout status deployment/dashboard --timeout=5m
kubectl --namespace=production rollout history deployment/dashboard
```

Pair the rollout status with an external smoke test and a look at user-facing metrics. If the check fails, pause further promotion and follow the service's rollback procedure. During a canary, decide in advance what to do if the sample is too small or telemetry is missing. [Kubernetes Deployments][kubernetes-deployments] · [Google SRE Workbook on canarying releases][sre-canary]

## Database changes

Plan for old and new application versions to run against the same schema during a rolling update. For a column rename, one option is to add the new column, release code that writes both, and backfill older records. Verify the backfill before releasing readers that use the new column. Remove the old column only after the prior application version has passed out of the rollback window.

Check whether each migration is backward-compatible. Reverting an application image does not undo schema changes or data writes. If compatibility has been lost, the recovery decision may be to roll forward or restore data under the service's recovery plan.

[kubernetes-deployments]: https://kubernetes.io/docs/concepts/workloads/controllers/deployment/
[sre-canary]: https://sre.google/workbook/canarying-releases/
