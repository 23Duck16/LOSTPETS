# National Production Launch Checklist

## Required before launch

- Configure managed PostgreSQL, point-in-time recovery, encrypted backups, restore drills, connection pooling, replicas, and migration rollback procedures.
- Put API and static assets behind a CDN/WAF; enable TLS, HSTS, origin restrictions, rate-limit monitoring, health checks, and multi-region failover.
- Decide whether to retain the hardened first-party identity service or migrate to managed identity; require MFA for administrators before production access and preserve short sessions, revocation, audit logs, and controlled admin provisioning.
- Store JWT and community encryption keys in a secret manager; document rotation and re-encryption.
- Populate verified resource and event coverage for all intended launch regions. The application ships no fallback or demonstration listings.
- Integrate consented email/SMS delivery with unsubscribe, suppression, bounce, and abuse handling.
- Run WCAG 2.2 AA audit, keyboard/screen-reader tests, security review, dependency scanning, load tests, and disaster-recovery exercises.
- Obtain counsel approval for privacy, terms, sponsorship disclosure, retention, moderation, and state-specific requirements.
- Staff moderation, support, privacy requests, incident response, and on-call operations with response-time targets.

## Release verification

Run `npm run db:migrate`, `npm test`, and `npm run build` in CI. Smoke-test `/events`, `/resources`, authentication, case isolation, admin queues, submission review, ad opt-out, alert consent/unsubscribe, and the aggregate-metrics purge. Roll out by region behind feature flags and monitor error, latency, moderation-backlog, and stale-listing indicators.
