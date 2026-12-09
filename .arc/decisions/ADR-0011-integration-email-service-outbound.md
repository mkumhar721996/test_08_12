---
id: ADR-0011
category: integration_surface
title: 'Integration: Email Service (outbound)'
status: accepted
superseded_by: null
component_id: comp_email_service
rule: Leave approvals, payroll completion and payslip delivery notifications are sent
  by email.
evidence:
- type: human
  ref: Email notifications (leave approvals, payroll completion, payslip delivery)
basis: stated
draft_key: integration_surface|email service|email service
---

## Context

Grounded in the person's words ("Email notifications (leave approvals, payroll completion, payslip delivery)").

## Decision

**Rule.** Leave approvals, payroll completion and payslip delivery notifications are sent by email.

Email Service (outbound)

Applies to Email Service.

## Revisit when

The external system or the way this system talks to it changes.

## Evidence

Basis: stated.
- human: Email notifications (leave approvals, payroll completion, payslip delivery)
