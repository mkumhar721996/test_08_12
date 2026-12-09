---
id: ADR-0012
category: integration_surface
title: 'Integration: Biometric Attendance Systems (outbound)'
status: accepted
superseded_by: null
component_id: comp_biometric_attendance_system
rule: The Payroll Worker pulls attendance records from the biometric vendor's API;
  the systems never call the project.
evidence:
- type: human
  ref: 'Accepted: Worker pulls from the vendor API'
basis: stated
draft_key: integration_surface|biometric attendance systems|biometric attendance system
---

## Context

Grounded in the person's words ("Accepted: Worker pulls from the vendor API").

## Decision

**Rule.** The Payroll Worker pulls attendance records from the biometric vendor's API; the systems never call the project.

Biometric Attendance Systems (outbound)

Applies to Biometric Attendance System.

## Revisit when

The external system or the way this system talks to it changes.

## Evidence

Basis: stated.
- human: Accepted: Worker pulls from the vendor API
