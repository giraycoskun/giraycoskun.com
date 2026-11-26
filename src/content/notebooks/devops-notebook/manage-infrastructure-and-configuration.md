---
title: Manage infrastructure and configuration
description: Review infrastructure changes and keep configuration and secrets under control.
createdAt: 2026-11-25
order: 3
---

Store deployment configuration alongside the code or in a repository with its own review process. Record how settings differ across environments and keep the names of required settings visible in an example configuration. Inject secret values at runtime from a managed secret store or another controlled environment-specific source.

## Review infrastructure changes

An infrastructure plan can reveal a replacement or deletion before it takes effect. Review the plan for the intended account, project, or workspace. Treat changes to disks, network boundaries, or access policies as separate review items. State and saved plans can contain sensitive values, so restrict who can access them.

For shared Terraform-managed environments, protect the state backend and use a backend that supports locking to coordinate concurrent operations. Check the resulting resources after an apply, especially when an operation fails partway through. [Terraform plan command reference][terraform-plan]

[terraform-plan]: https://developer.hashicorp.com/terraform/cli/commands/plan
