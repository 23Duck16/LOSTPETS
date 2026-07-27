# LOSTPETS

LOSTPETS combines a privacy-first pet recovery grid with nationally scalable community support. The supplied LOSTPETS radar seal, wordmark, Manrope typeface, and DM Mono system type are the locked brand system.

## Production modules

- Secure recovery cases, sightings, partner messages, matching, and an auditable case timeline.
- Public Community Events at `/events`, with search, category/area filters, list/calendar views, verified details, and moderated submissions.
- Public Pet Support Resources at `/resources`, covering food, supplies, microchipping, veterinary care, and emergency aid.
- Static, labeled Local Pet Services sponsorships with user opt-out and no behavioral targeting.
- Platform Admin review queues for events, resources, organizations, campaigns, and a moderation audit.

Community data is structurally separate from recovery cases. Public presenters omit precise coordinates, encrypted contacts, EIN data, account identifiers, and moderation history. Aggregate campaign metrics contain no IP, user, device, session, or case identifiers and expire after 90 days.

## Local verification

1. Start Docker Desktop and run `docker compose up -d`.
2. Copy `.env.example` to `.env` and replace every placeholder secret.
3. Run `npm run db:migrate`.
4. Run `npm test`.
5. Run `npm run build`.
6. Run `npm run server` and open `http://localhost:8787`.

Public community routes do not require an account. Platform Admin is intentionally unavailable during public registration and must be provisioned through the production identity process.

## Launch gates

Before accepting real national traffic: provision managed PostgreSQL with encrypted backups; use a managed identity provider with MFA; configure a secret manager, WAF, CDN, monitoring, alerting, and transactional email/SMS; seed and verify real organizations nationwide; complete accessibility and security audits; approve privacy/terms copy with counsel; staff moderation and incident-response rotations; and run load, restore, and failover exercises. See `docs/production-launch.md`.
