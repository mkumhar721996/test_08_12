---
id: ADR-0015
category: cross_cutting
title: 'Cross-cutting: Multi-tenant data isolation'
status: accepted
superseded_by: null
component_id: null
rule: Every tenant-owned table has a tenant id and row-level security; API requests
  and worker jobs set the tenant before any query.
decision: One shared deployment and one database serve all organizations. Every tenant-owned
  table carries a tenant id, and PostgreSQL row-level security restricts each connection
  to its organization's rows; every API request and worker job sets the tenant before
  touching data.
evidence:
- type: human
  ref: 'Accepted: Shared tables with a tenant id on every row (enforced by row-level
    security)'
basis: stated
contested: true
alternatives:
- option: Schema per organization
  why_not: More migration and operational overhead than needed for 10 tenants.
- option: Database per organization
  why_not: Highest cost and operations burden for a small MVP.
consequences:
- Every migration and new table must include the tenant id and a row-level security
  policy.
- Tests must cover cross-tenant access being denied.
enforcement:
  mode: mechanical
  how: Automated tests check that every tenant-owned table has row-level security
    and that cross-tenant reads fail.
draft_key: cross_cutting_concerns|multi-tenant data isolation
---

## Context

Grounded in the person's words ("Accepted: Shared tables with a tenant id on every row (enforced by row-level security)").

## Decision

**Rule.** Every tenant-owned table has a tenant id and row-level security; API requests and worker jobs set the tenant before any query.

One shared deployment and one database serve all organizations. Every tenant-owned table carries a tenant id, and PostgreSQL row-level security restricts each connection to its organization's rows; every API request and worker job sets the tenant before touching data.

## Alternatives considered

- Schema per organization — More migration and operational overhead than needed for 10 tenants.
- Database per organization — Highest cost and operations burden for a small MVP.

## Consequences

- Every migration and new table must include the tenant id and a row-level security policy.
- Tests must cover cross-tenant access being denied.

## Enforcement

mechanical — Automated tests check that every tenant-owned table has row-level security and that cross-tenant reads fail.

## Revisit when

What this decision rests on, named under Evidence, changes.

## Evidence

Basis: stated.
- human: Accepted: Shared tables with a tenant id on every row (enforced by row-level security)
