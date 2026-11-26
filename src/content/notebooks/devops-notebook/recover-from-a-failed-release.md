---
title: Recover from a failed release
description: Stop the rollout, restore a known good version, and confirm recovery before following up.
createdAt: 2026-11-25
order: 6
---

Practice the following sequence against a test environment before relying on it during an incident.

1. **Confirm impact.** Check what users experience, when the symptom started, and which routes or regions are affected.
2. **Stop the rollout.** Record the new and previous release identifiers. Check for schema or configuration changes that could affect a rollback.
3. **Restore service.** Re-deploy the last known good artifact when it is compatible with the current state. Verify the live version and exercise the affected user journey.
4. **Check recovery.** Watch the affected metrics long enough to see whether the symptom returns. Record the mitigation and when it took effect.
5. **Follow up.** Reconstruct the timeline, identify what allowed the failure through, and assign corrective work with owners. [Google SRE on postmortems][sre-postmortems]

## Test a backup restore

Choose a backup and restore it to an isolated environment. Verify that the application can read the restored data and that the data is recent enough for the recovery objective. Record the time from starting the restore to serving a working request, and compare it with the recovery time your service can tolerate.

[sre-postmortems]: https://sre.google/sre-book/postmortem-culture/
