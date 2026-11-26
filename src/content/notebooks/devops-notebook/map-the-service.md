---
title: Map the service
description: Trace one user journey and keep a small inventory of what each service needs to recover.
createdAt: 2026-11-25
order: 1
---

Start with one user journey, such as loading a dashboard. Trace the request from DNS and the reverse proxy to the application and its dependencies. Mark which components can be restarted and which hold persistent data. That distinction determines where recovery needs a backup, a failover, or another way to restore state.

![Screenshot of the home server landing page with links to hosted services](../../../assets/server-landing-page.png)

The [Home Server write-up](/blog/home-server) shows a real example of a single host serving multiple applications through a reverse proxy. A landing page can help you find each service. For operations, keep a companion inventory with the owner, runtime, dependencies, data location, and how to verify each service from outside the host.

## Keep a small service inventory

- Record the public entry point, the runtime, and where the deployed version is visible.
- Link to logs, metrics, the runbook, and the repository from one place.
- Record who can deploy, roll back, and restore data, and how to reach them.
- Identify external dependencies and what users see when each one is unavailable.

Keep the inventory close to the service code or in another location the team already updates. Review it when a dependency, owner, or deployment environment changes.
