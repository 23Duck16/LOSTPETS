import assert from 'node:assert/strict';
import crypto from 'node:crypto';

const baseUrl = process.env.PROOF_BASE_URL || 'http://localhost:8787';
const runId = crypto.randomUUID().slice(0, 8);
const password = 'Proof-password-2026!';

async function request(path, { method = 'GET', body, cookie } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  const payload = text ? JSON.parse(text) : null;
  const setCookies = typeof response.headers.getSetCookie === 'function' ? response.headers.getSetCookie() : [response.headers.get('set-cookie')].filter(Boolean);
  const sessionCookie = setCookies.map((value) => value.split(';', 1)[0]).find((value) => value.startsWith('lp_session='));
  return { status: response.status, payload, sessionCookie };
}

function requireStatus(result, expected, step) {
  assert.equal(result.status, expected, `${step} failed: ${JSON.stringify(result.payload)}`);
  return result.payload;
}

const health = await request('/api/health');
requireStatus(health, 200, 'Database-backed health check');

const ownerEmail = `proof.owner.${runId}@lostpets.local`;
const owner = await request('/api/auth/register', {
  method: 'POST',
  body: { name: 'Recovery Proof Owner', email: ownerEmail, password, role: 'Pet Owner' },
});
const ownerPayload = requireStatus(owner, 201, 'Owner registration');
assert.ok(owner.sessionCookie, 'Owner registration did not issue a session cookie');

const createdCase = await request('/api/cases', {
  method: 'POST',
  cookie: owner.sessionCookie,
  body: { petName: `Proof Pet ${runId}`, species: 'Dog', breed: 'Labrador', color: 'Black', microchip: `985141000${runId.replace(/[^0-9]/g, '').padEnd(6, '0')}`.slice(0, 15), city: 'Seattle', notes: 'Automated deployment proof case.' },
});
const casePayload = requireStatus(createdCase, 201, 'Lost-case creation');

const partner = await request('/api/auth/register', {
  method: 'POST',
  body: { name: 'Recovery Proof Partner', email: `proof.partner.${runId}@lostpets.local`, password, role: 'Shelter Staff', organizationName: `Proof Shelter ${runId}` },
});
requireStatus(partner, 201, 'Partner registration');
assert.ok(partner.sessionCookie, 'Partner registration did not issue a session cookie');

const partnerUpdate = await request('/api/v1/partner/events', {
  method: 'POST',
  cookie: partner.sessionCookie,
  body: {
    eventId: crypto.randomUUID(), type: 'microchip.scanned', occurredAt: new Date().toISOString(), caseId: casePayload.id,
    city: 'Seattle', custodyStatus: 'in_care', publicVisible: true, publicLocation: 'Downtown Seattle', publicPostalCode: '98101',
    publicLatitude: 47.6101, publicLongitude: -122.3344, holdingType: 'shelter', holdingLabel: `Proof Shelter ${runId}`,
  },
});
requireStatus(partnerUpdate, 202, 'Partner public recovery update');

const publicList = await request('/api/public/recoveries');
const publicCases = requireStatus(publicList, 200, 'Public recovery-map feed');
const publicCase = publicCases.find((item) => item.reference === casePayload.publicReference);
assert.ok(publicCase, 'Updated case is not visible on the public recovery map');
assert.equal(publicCase.latitude, 47.6101, 'Public map coordinate was not persisted');
assert.equal(publicCase.status, 'Held by shelter', 'Public custody status was not presented safely');

const relay = await request(`/api/public/recoveries/${casePayload.publicReference}/contact`, {
  method: 'POST',
  body: { contactName: 'Recovery Proof Contact', contactMethod: 'proof-contact@example.test', message: 'Automated relay proof. Do not act on this message.' },
});
requireStatus(relay, 202, 'Public relay request');

const relayRequests = await request(`/api/cases/${casePayload.id}/relay-requests`, { cookie: partner.sessionCookie });
const requests = requireStatus(relayRequests, 200, 'Authorized partner relay inbox');
assert.ok(requests.some((item) => item.contactMethod === 'proof-contact@example.test'), 'Authorized partner did not receive the relay request');

console.log(JSON.stringify({
  status: 'passed', runId, checks: ['database health', 'owner registration', 'lost case creation', 'partner update', 'public map visibility', 'public relay request', 'authorized partner relay inbox'],
}, null, 2));
