---
id: ADR-0009
category: deployment_target
title: 'Deployment target: AWS, run as containers; MVP in a single Indian region (proposed
  Mumbai'
status: proposed
superseded_by: null
component_id: null
rule: All components run as containers on AWS in an Indian region for the MVP.
decision: AWS, run as containers; MVP in a single Indian region (proposed Mumbai,
  ap-south-1); environment layout open
evidence:
- type: human
  ref: 'Accepted: AWS with containers'
- type: human
  ref: For the MVP, the system will support India only.
basis: assumed
rationale: The owner chose AWS with containers. Region and environment layout depend
  on the compliance answer.
draft_key: deployment_target|
---

## Context

The owner chose AWS with containers. Region and environment layout depend on the compliance answer.

Grounded in the person's words ("Accepted: AWS with containers"), the person's words ("For the MVP, the system will support India only.").

## Decision

**Rule.** All components run as containers on AWS in an Indian region for the MVP.

AWS, run as containers; MVP in a single Indian region (proposed Mumbai, ap-south-1); environment layout open

## Revisit when

A person confirms or replaces this assumption.

## Evidence

Basis: assumed.
- human: Accepted: AWS with containers
- human: For the MVP, the system will support India only.
