# Community Platform Architecture

## Domain boundaries

LOSTPETS has four isolated product domains: recovery cases, community events, pet support resources, and local-services sponsorships. Community tables never reference a recovery case. Public pages never read case tables. Sponsorship selection is based only on declared placement and broad local area.

## Public data contract

Public event and resource presenters return reviewed descriptive fields. They exclude precise coordinates, encrypted contact storage, EIN records, submitter/reviewer IDs, audit history, and all recovery data. Resource locations are displayed as a general area, city, county, and state; precise coordinates remain server-side for distance calculations only.

## Trust and moderation

Only verified organizations or Platform Admins may submit listings. New and edited content returns to a pending state. Approval, change requests, rejection, and archival actions are written to an append-only moderation audit. Admin access is role-gated server-side and cannot be self-selected during registration.

## Advertising

Campaigns accept only approved pet-service categories, exact creative dimensions, a 100 KB maximum, explicit placements, dates, and mission-alignment attestations. Ads are labeled, static, user-hideable, and never personalized with behavior or case data. Reporting is aggregate only.

## Retention

Contact details and alert destinations are encrypted with `COMMUNITY_DATA_KEY`. Aggregate metrics expire after 90 days through `purge_expired_community_metrics()`. Production must schedule that function daily and rotate the encryption key under a documented re-encryption procedure.
