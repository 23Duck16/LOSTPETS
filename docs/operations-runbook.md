# LOSTPETS Production Operations Runbook

## Release

Every release must pass syntax validation, schema migration on a disposable database, automated tests, the production build, dependency audit, container build, and staging smoke tests. Apply database migrations before shifting traffic. Keep the preceding image available for rollback; database changes must remain backward compatible for at least one release.

## Monitoring and alerts

Monitor `/api/health`, HTTP 5xx rate, p95 latency, database saturation, notification failures, Stripe webhook failures, moderation backlog age, stale verified resources, and import rejection rate. Page the on-call operator for sustained health-check failure, elevated authentication failures, unavailable database connections, or webhook replay/signature failures.

## Backup and recovery

Use managed PostgreSQL point-in-time recovery with encrypted daily snapshots retained according to the approved retention schedule. Run a restore drill quarterly in an isolated account, verify row counts and application smoke tests, record recovery-point and recovery-time results, then destroy the drill environment securely.

## Incident response

1. Declare severity and appoint an incident lead.
2. Preserve logs and audit evidence; do not copy sensitive records into chat or tickets.
3. Contain access using session revocation, key rotation, traffic blocking, or feature disablement.
4. Assess affected people, records, states, and notification obligations with counsel.
5. Recover from a known-good image and verify integrity.
6. Publish required notices and complete a blameless corrective-action review.

## Secret rotation

Store application, database, notification, and Stripe secrets in a managed secret store. Rotate compromised credentials immediately. JWT rotation invalidates active sessions. Community encryption-key rotation requires a tested re-encryption migration and verified backup before execution.
