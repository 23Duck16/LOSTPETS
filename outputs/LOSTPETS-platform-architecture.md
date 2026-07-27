# LOSTPETS — Practical Platform Architecture

## The product boundary

LOSTPETS is a recovery-coordination platform. It is **not** a microchip registry, shelter-management system, police dispatch system, or public tracker of pets and people.

Its job is to create one verified recovery case, safely collect partner events, route the right notifications, and give authorized people a clear case timeline until the pet is reunited.

## Start with a modular monolith, not microservices

The provided architecture is a good destination, but beginning with six independent services, Kafka, Temporal, Elasticsearch, a vector database, and a warehouse would slow the team down without making the first pilot safer.

For the first county or metro pilot, deploy one backend application with strict internal modules and a reliable job queue. Split modules into separate services only when their scaling, security, or deployment requirements truly differ.

### Pilot stack

| Layer | Choice | Why |
|---|---|---|
| Public/agency web app | React + TypeScript | Existing direction; role-based owner and partner views. |
| Backend API | Node.js + TypeScript + NestJS or Express + Zod | One typed API, versioned under `/api/v1`. |
| Primary data | PostgreSQL + PostGIS | Transactions, tenant scoping, audit records, and radius searches in one store. |
| Background work | Redis + BullMQ | Notification delivery, integration retries, media processing, and reconciliation. |
| Media | S3-compatible object storage | Encrypted photos/documents via short-lived signed URLs. |
| Identity | Managed OIDC provider | Password safety, MFA, agency SSO later; do not hand-roll authentication. |
| Notifications | One transactional email provider + one SMS provider | Delivery tracking and explicit opt-in/out. |
| Observability | Managed error tracking + structured logs + metrics | Auditability before scale. |

## Internal modules and ownership

| Module | Owns | Must not own |
|---|---|---|
| Identity & Organizations | users, memberships, roles, agency verification | pet custody decisions |
| Pet & Ownership | pet profile, chip identifiers, consented owner contacts, ownership history | external registry records as source of truth |
| Cases & Events | lost/found cases, timeline, custody status, audit log | raw notification-provider state |
| Partner Hub | agency keys, webhook endpoints, inbound/outbound event normalization | partner's full shelter/practice database |
| Matching | deterministic chip matching; later image/text candidate ranking | autonomous reunification decisions |
| Notifications | templates, consent, delivery attempts, throttles | case truth |
| Operations | agency verification, manual review, integration health, abuse controls | silent edits without audit trail |

## The canonical event model

Partners should send small, useful events—not replicate their databases into LOSTPETS.

```text
pet.reported_lost
pet.reported_found
microchip.scanned
intake.recorded
sighting.logged
custody.updated
owner.contact_attempted
case.status_changed
pet.reunited
```

Each event needs: immutable `event_id`, source organization, actor type, occurred-at timestamp, case/pet identifiers where known, approximate location policy, payload version, and an audit trace. The API must be idempotent: repeating the same `event_id` cannot create a second notification or case event.

### Example: microchip-scan intake

1. Authorized clinic, shelter, or animal-control user scans a chip.
2. Their system sends `microchip.scanned` to `POST /api/v1/events` using an organization-scoped credential.
3. LOSTPETS validates the schema, records the immutable scan event, and checks open cases and consented owner details.
4. A hard chip match creates a **candidate recovery action**, not a public alert.
5. The owner and authorized agency receive a controlled notification; a staff member can confirm contact/reunification.
6. The timeline records every lookup, notification, view, and state change.

## Privacy and location rules

This is non-negotiable. Exact pet custody and scan locations are sensitive operational data.

| Audience | What they can see |
|---|---|
| Public / volunteers | verified alert, pet description/photo, broad search zone, safe tip form |
| Pet owner | their own case, approved partner actions, secure contact status |
| Partner agency | cases and events in its jurisdiction/assignment; necessary owner contact details |
| Platform operations | audited access for incident review and support |

Never put a precise scan point, holding facility, owner address, microchip number, or direct contact information on a public map. Use role checks, tenant checks, case assignment, expiring URLs, immutable access logs, rate limits, and MFA for agency accounts.

## What must be real before an agency pilot

- Verified organization onboarding and named agency administrators.
- Role- and organization-scoped access control.
- Case status state machine: `draft → active → matched → contact-in-progress → reunited | closed`.
- Audit log for sensitive reads, chip lookups, exports, and overrides.
- Consent, contact preferences, and unsubscribe/stop handling.
- Idempotent partner-event endpoint, signed webhooks, retry queue, and failure dashboard.
- Data deletion/retention policy and a human process for correction requests.
- Incident response contact, backups, encryption, and staging environment.

## Do not build these first

- A national microchip registry or bulk copying of registry owner records.
- Live public exact-location tracking.
- Police-dispatch integration.
- AI video matching as an automatic decision-maker.
- A nationwide consumer launch.
- Kafka, Kubernetes, or separate microservices merely because they sound enterprise-grade.

## Phased delivery

### Phase 1 — Local recovery loop (8–12 weeks)

Owner reports a lost pet; staff/partners submit found reports, scans, and sightings; the system maintains the secure case timeline and sends consented alerts. Integrate one willing shelter or clinic manually/API-first. Measure time-to-owner-contact and reunification outcomes.

### Phase 2 — Partner hub (3–6 months)

Add organization API keys, signed webhooks, one shelter-system connector, one clinic workflow, a partner-facing intake portal, and integration monitoring. Prove that LOSTPETS reduces duplicate calls and data entry.

### Phase 3 — Regional network (6–18 months)

Introduce formal data-sharing agreements, regional alert policy, support coverage, agency SSO, multi-jurisdiction routing, and outcome reporting. Only then consider extracting Notifications and Partner Hub as separate deployable services.

### Phase 4 — National infrastructure (multi-year)

Multi-tenant regional governance, registry partnerships under signed agreements, formal security program, independent audit, high availability, disaster recovery, data warehouse, and carefully governed AI-assisted matching. National scale is a business, trust, and policy problem before it is a software problem.

## Success criteria for the first pilot

Do not sell outcomes you cannot yet prove. Track:

- median time from a verified scan/found report to owner contact;
- percentage of active cases with a partner action;
- duplicate calls or duplicate data entry avoided per case;
- reunifications where LOSTPETS contributed a documented step;
- partner staff minutes per intake; and
- notification delivery and opt-out rates.

If this loop produces measurable operational value for one local coalition, the national vision becomes credible. If it does not, adding more integrations and AI will only make the platform more expensive.
