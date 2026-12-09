---
id: ADR-0008
category: nfr
title: "NFR: Quality targets \u2014 MVP: 99.5 % monthly availability of the employee\
  \ and HR user journeys (sign"
status: accepted
superseded_by: null
dimension: Quality targets
metric: Availability of the sign-in, leave, attendance and payslip journeys; capacity
threshold: 'MVP: 99.5 % monthly availability of the employee and HR user journeys
  (sign in, view payslip, submit leave) measured by a synthetic journey probe; supports
  up to 10 organizations and 5,000 employees in total, with concurrent HR, manager
  and employee use during payroll and attendance processing periods.'
component_id: null
needs_dedicated_tracking: true
rule: Meet 99.5 % availability of user journeys for up to 10 organizations and 5,000
  employees in the MVP.
evidence:
- type: human
  ref: Up to 10 organizations (tenants); up to 5,000 employees across all organizations;
    target availability of 99.5% uptime; concurrent access during payroll and attendance
    processing periods
basis: stated
draft_key: nfrs|quality targets|
---

## Context

Grounded in the person's words ("Up to 10 organizations (tenants); up to 5,000 employees across all organizations; target availability of 99.5% uptime; concurrent access during payroll and attendance processing periods").

## Decision

**Rule.** Meet 99.5 % availability of user journeys for up to 10 organizations and 5,000 employees in the MVP.

Availability of the sign-in, leave, attendance and payslip journeys; capacity: MVP: 99.5 % monthly availability of the employee and HR user journeys (sign in, view payslip, submit leave) measured by a synthetic journey probe; supports up to 10 organizations and 5,000 employees in total, with concurrent HR, manager and employee use during payroll and attendance processing periods.

## Revisit when

The requirement or its threshold changes.

## Evidence

Basis: stated.
- human: Up to 10 organizations (tenants); up to 5,000 employees across all organizations; target availability of 99.5% uptime; concurrent access during payroll and attendance processing periods
