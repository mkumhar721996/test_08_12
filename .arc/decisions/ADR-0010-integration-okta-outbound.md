---
id: ADR-0010
category: integration_surface
title: 'Integration: Okta (outbound)'
status: accepted
superseded_by: null
component_id: comp_identity_provider
rule: Users authenticate through Okta using OIDC authorization code with PKCE; the
  API validates Okta-issued JWTs.
evidence:
- type: human
  ref: 'Accepted: Okta'
basis: stated
draft_key: integration_surface|okta|identity provider
---

## Context

Grounded in the person's words ("Accepted: Okta").

## Decision

**Rule.** Users authenticate through Okta using OIDC authorization code with PKCE; the API validates Okta-issued JWTs.

Okta (outbound)

Applies to Identity Provider.

## Revisit when

The external system or the way this system talks to it changes.

## Evidence

Basis: stated.
- human: Accepted: Okta
