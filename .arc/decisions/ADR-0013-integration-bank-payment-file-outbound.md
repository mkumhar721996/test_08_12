---
id: ADR-0013
category: integration_surface
title: 'Integration: Bank Payment File (outbound)'
status: accepted
superseded_by: null
component_id: comp_payroll_worker
rule: The Payroll Worker exports a bank payment file for salary disbursement; the
  system sends no payments itself.
evidence:
- type: human
  ref: Bank payment file export for salary disbursement
basis: stated
draft_key: integration_surface|bank payment file|payroll worker
---

## Context

Grounded in the person's words ("Bank payment file export for salary disbursement").

## Decision

**Rule.** The Payroll Worker exports a bank payment file for salary disbursement; the system sends no payments itself.

Bank Payment File (outbound)

Applies to Payroll Worker.

## Revisit when

The external system or the way this system talks to it changes.

## Evidence

Basis: stated.
- human: Bank payment file export for salary disbursement
