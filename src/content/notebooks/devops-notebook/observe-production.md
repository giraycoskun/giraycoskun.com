---
title: Observe production
description: Use the four golden signals, tie telemetry to releases, and alert only on actionable symptoms.
createdAt: 2026-11-25
order: 5
---

Start with the four golden signals of latency, traffic, errors, and saturation. For an HTTP service, these might be 95th-percentile request duration, requests per second, the fraction of failed requests, and the load on the busiest constrained resource. A database connection pool near its limit can explain a latency spike even when application CPU looks normal. [Google SRE on monitoring distributed systems][sre-monitoring]

## Connect telemetry to releases

Mark deployments on dashboards and include the service version in structured logs. Use request IDs to follow a failed call across services when logging and tracing support it. Build dashboards around the user journey, then add views for the dependencies most likely to slow or interrupt it.

Define a service-level objective for a measurable user-facing outcome, such as the share of valid dashboard requests that succeed over a rolling window. Page when the on-call operator can take a concrete action. Link alerts to the relevant dashboard and a runbook with the first few checks.

[sre-monitoring]: https://sre.google/sre-book/monitoring-distributed-systems/
