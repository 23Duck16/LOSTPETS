import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const read = (relative) => fs.readFileSync(new URL(relative, import.meta.url), "utf8");
const server = read("./index.js");
const schema = read("./schema.sql");
const packageJson = JSON.parse(read("../package.json"));

test("session cookies are HttpOnly, SameSite protected, short lived, and secure in production", () => {
  assert.match(server, /httpOnly:true/);
  assert.match(server, /sameSite:'lax'/);
  assert.match(server, /secure:process\.env\.NODE_ENV==='production'/);
  assert.match(server, /maxAge:8\*60\*60\*1000/);
});

test("Stripe signatures are verified against raw request bytes before JSON parsing", () => {
  const webhook = server.indexOf("/api/billing/webhook");
  const jsonParser = server.indexOf("app.use(express.json");
  assert.ok(webhook > 0 && webhook < jsonParser);
  assert.match(server, /stripe\.webhooks\.constructEvent/);
  assert.match(schema, /CREATE TABLE IF NOT EXISTS stripe_webhook_events/);
});

test("campaign activation requires billing and compliance approval", () => {
  assert.match(server, /status=CASE WHEN status='approved' THEN 'active'/);
  const community = read("./community.js");
  assert.match(community, /billing_status='active' THEN 'active' ELSE \$1 END/);
  assert.match(community, /impressions_total ASC,created_at ASC LIMIT 1/);
});

test("MFA secrets and recovery codes are protected", () => {
  assert.match(server, /pgp_sym_encrypt\(\$1,\$2\)/);
  assert.match(server, /mfa_recovery_codes/);
  assert.match(server, /OTPAuth\.TOTP/);
  assert.doesNotMatch(server, /res\.json\([^)]*mfa_secret_ciphertext/);
});

test("SEO discovery excludes private routes and includes verified records", () => {
  assert.match(server, /Disallow: \/api\//);
  assert.match(server, /Disallow: \/reset-password/);
  assert.match(server, /status='published'/);
  assert.match(server, /status='verified'/);
});

test("production validation scripts and dependencies are declared", () => {
  for (const script of ["check", "test", "build", "db:migrate", "content:import", "notifications:process"])
    assert.equal(typeof packageJson.scripts[script], "string");
  assert.ok(packageJson.dependencies.stripe);
  assert.ok(packageJson.dependencies.otpauth);
});

test("community tables remain separated from recovery case identifiers", () => {
  const community = schema.slice(schema.indexOf("CREATE TABLE IF NOT EXISTS organization_verifications"));
  assert.doesNotMatch(community, /\bcase_id\b/i);
  assert.doesNotMatch(community, /\bip_address\b|\buser_agent\b|\bdevice_id\b/i);
});
