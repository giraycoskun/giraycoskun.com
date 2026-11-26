---
title: Build a repeatable release
description: Connect source, artifact, and deployment so every production release has an identity you can trace.
createdAt: 2026-11-25
order: 2
---

Give each production release an identity that connects the source revision, the artifact, the deployment event, and the telemetry. If an error first appears at 14:32, you should be able to compare that timestamp with the release timeline and find the commit and artifact that produced it.

![Release pipeline from validation to build, staged deployment, and observation, with a loop back to deployment when a regression is detected](../../../assets/devops-release-pipeline.webp)

## Continuous integration

Run quick checks on pull requests. Start with formatting, static analysis, and unit tests, then add an integration check for the service's most important dependency. For a dashboard API, that might mean starting a temporary database, applying migrations, and exercising one route. Keep test data isolated so reruns produce the same result.

After merge, build a release artifact and record its source revision. Keep deployment permissions separate from pull request checks, and serialize changes to the same environment so two releases cannot overwrite each other out of order. [GitHub Actions continuous integration guide][github-ci]

## Container images

Use a build stage for compilers and dependencies and a runtime stage for the files the application needs. Run the application as an unprivileged user where supported. Keep build credentials out of image layers and use your build tool's secret mechanism for private dependencies.

Publish the image once and capture its registry digest in the release record. Promote that digest from staging to production so the artifact you run in production matches the one you tested. Keep enough prior artifacts to support your rollback window. [Docker build best practices][docker-build]

[github-ci]: https://docs.github.com/en/actions/get-started/continuous-integration
[docker-build]: https://docs.docker.com/build/building/best-practices/
