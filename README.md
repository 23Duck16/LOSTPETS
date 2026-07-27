# LOSTPETS

LOSTPETS combines a privacy-first pet recovery grid with nationally scalable community support. The supplied LOSTPETS radar seal, wordmark, Manrope typeface, and DM Mono system type are the locked brand system.

## Production modules

- Secure recovery cases, sightings, partner messages, matching, and an auditable case timeline.
- Public Community Events at `/events`, with search, category/area filters, list/calendar views, verified details, and moderated submissions.
- Public Pet Support Resources at `/resources`, covering food, supplies, microchipping, veterinary care, and emergency aid.
- Static, labeled Local Pet Services sponsorships with user opt-out and no behavioral targeting.
- Platform Admin review queues for events, resources, organizations, campaigns, and a moderation audit.
- Email verification, password recovery, HttpOnly sessions, TOTP MFA, one-time recovery codes, session revocation, and security auditing.
- Authoritative national source registration, provenance-preserving bulk imports, duplicate checks, and mandatory human verification.
- Stripe-hosted recurring advertiser checkout; campaigns require both successful billing and independent approval.
- Search-engine discovery through canonical record routes, JSON-LD, robots controls, and a verified-record sitemap.

Community data is structurally separate from recovery cases. Public presenters omit precise coordinates, encrypted contacts, EIN data, account identifiers, and moderation history. Aggregate campaign metrics contain no IP, user, device, session, or case identifiers and expire after 90 days.

## Local verification

1. Start Docker Desktop and run `docker compose up -d`.
2. Copy `.env.example` to `.env` and replace every placeholder secret.
3. Run `npm run db:migrate`.
4. Run `npm run check && npm test`.
5. Run `npm run build`.
6. Run `npm run server` and open `http://localhost:8787`.

Public community routes do not require an account. Platform Admin is intentionally unavailable during public registration and must be provisioned through the production identity process.

## Launch gates

Before accepting real national traffic: provision managed PostgreSQL with encrypted backups; place secrets in a managed secret store; configure a WAF, CDN, monitoring, alerting, and transactional email/SMS; set the approved Stripe product and pricing; seed and verify real organizations nationwide; complete independent accessibility, legal, and security reviews; staff moderation and incident-response rotations; and run load, restore, and failover exercises. See `docs/production-launch.md`.
