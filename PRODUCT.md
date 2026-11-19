# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Behörden, approved Sentinels (animal-care stewards), animal shelters/institutions, applicants, and administrators use ExoGuard to coordinate the care and custody of exotic animals.

## Product Purpose

ExoGuard supports the process from animal intake and triage through placement and ongoing care. Success means authorized people can complete their role's tasks and maintain a reliable record of custody and care.

## Positioning

The application connects case handling, consent-based placement, and ongoing care records in one role-based workflow.

## Operating Context

Authorities triage animals and request placement; Sentinels decide whether to accept custody and manage care; shelters manage animals, profiles, and requests; administrators review access and changes. Care and custody records may be used in regulatory processes.

## Capabilities and Constraints

- Authentication is provided by Clerk; application data and authorization are backed by Supabase.
- Existing routes and workflows must remain available while the parallel `/workspace/*` interface is developed.
- The alternate interface shares the same accounts, permissions, and data; it must not create a second or weaker authorization path.
- Real integrations and deployment state are not verified by repository tests.

## Brand Commitments

The product is ExoGuard. The existing web interface's visual style is binding for the parallel interface; this work may reorganize structure and presentation, not replace the established look.

## Evidence on Hand

The repository contains live workflows for role-based triage, animal placement, care logs, enclosure assignment, shelter management, administrative review, and document exports. Automated browser and database tests use synthetic data; they are not evidence of a live deployment.

## Product Principles

- Respect role boundaries and explicit consent in custody changes.
- Keep custody and care history attributable and reviewable.
- Make each role's next task and current state easy to find.
- Preserve the existing application while improving its parallel alternative.
