---
id: ADR-0014
category: cross_cutting
title: 'Cross-cutting: Project constraints'
status: proposed
superseded_by: null
component_id: null
rule: The MVP implements India's statutory deduction rules only, keeps employee data
  in an Indian AWS region, and has no accounting integration.
decision: '- MVP supports India only: statutory deductions and compliance follow Indian
  rules (e.g. PF, ESI, professional tax, income-tax TDS).

  - Proposed, not confirmed: employee data is stored in the AWS Mumbai region (ap-south-1)
  to keep it in India.

  - Accounting system integrations (e.g. Tally, SAP, QuickBooks) are out of scope
  for the MVP.'
evidence:
- type: human
  ref: Accounting system integrations (e.g., Tally, SAP, QuickBooks) are out of scope
    for the MVP and can be added later.
basis: assumed
draft_key: cross_cutting_concerns|project constraints
---

## Context

Grounded in the person's words ("Accounting system integrations (e.g., Tally, SAP, QuickBooks) are out of scope for the MVP and can be added later.").

## Decision

**Rule.** The MVP implements India's statutory deduction rules only, keeps employee data in an Indian AWS region, and has no accounting integration.

- MVP supports India only: statutory deductions and compliance follow Indian rules (e.g. PF, ESI, professional tax, income-tax TDS).
- Proposed, not confirmed: employee data is stored in the AWS Mumbai region (ap-south-1) to keep it in India.
- Accounting system integrations (e.g. Tally, SAP, QuickBooks) are out of scope for the MVP.

## Revisit when

A person confirms or replaces this assumption.

## Evidence

Basis: assumed.
- human: Accounting system integrations (e.g., Tally, SAP, QuickBooks) are out of scope for the MVP and can be added later.
