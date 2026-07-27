import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import {
  communitySchemas,
  publicCampaign,
  publicEvent,
  publicResource,
  safePage,
  stripMarkup,
} from "./community.js";

test("community copy is normalized to plain text", () => {
  assert.equal(
    stripMarkup(" <script>alert(1)</script>Hello\u0000 "),
    "alert(1)Hello",
  );
});

test("pagination cannot become negative or unbounded", () => {
  assert.equal(safePage("-4"), 1);
  assert.equal(safePage("999999"), 5000);
  assert.equal(safePage("8"), 8);
});

test("public resource projection never exposes precise or protected data", () => {
  const output = publicResource({
    id: "r1",
    resource_type: "food_bank",
    name: "Help",
    description: "Food",
    organization_name: "Org",
    status: "verified",
    location_area: "North County",
    city: "Town",
    county: "County",
    state_code: "CA",
    latitude: 37.123456,
    longitude: -122.123456,
    ein_ciphertext: Buffer.from("secret"),
    contact_email_ciphertext: Buffer.from("secret"),
    contact_phone_ciphertext: Buffer.from("secret"),
  });
  assert.equal(output.location.generalArea, "North County");
  for (const forbidden of [
    "latitude",
    "longitude",
    "ein",
    "ciphertext",
    "caseId",
    "userId",
  ])
    assert.equal(
      JSON.stringify(output).toLowerCase().includes(forbidden.toLowerCase()),
      false,
    );
});

test("event list projection excludes organizer contact unless explicitly decrypted", () => {
  const row = {
    id: "e1",
    title: "Clinic",
    description: "Free",
    status: "published",
    organizer_contact: "private@example.org",
  };
  assert.equal(publicEvent(row).organizerContact, undefined);
  assert.equal(publicEvent(row, true).organizerContact, "private@example.org");
});

test("campaign projection is static and contains no tracking identity", () => {
  const output = publicCampaign({
    id: "a1",
    advertiser_name: "Clinic",
    category: "veterinary_clinic",
    local_area: "County",
    headline: "Care",
    body: "Local care",
    landing_url: "https://example.org",
    user_id: "forbidden",
    ip_address: "forbidden",
  });
  assert.equal(output.label, "Sponsored · Local Pet Services");
  assert.equal("userId" in output, false);
  assert.equal("ipAddress" in output, false);
});

test("form rules reject impossible event dates and partial coordinates", () => {
  const event = communitySchemas.eventInput.safeParse({
    title: "Clinic",
    description: "Details",
    category: "microchipping",
    eventDate: "2026-09-02T10:00:00.000Z",
    eventEndDate: "2026-09-01T10:00:00.000Z",
    locationName: "Shelter",
    locationArea: "County",
    city: "Town",
    county: "County",
    stateCode: "ca",
    organizerName: "Shelter",
    isFree: true,
    registrationRequired: false,
    tags: [],
  });
  assert.equal(event.success, false);
  const resource = communitySchemas.resourceInput.safeParse({
    resourceType: "food_bank",
    name: "Pantry",
    description: "Food support",
    organizationName: "Org",
    nonprofitStatus: true,
    locationArea: "County",
    city: "Town",
    county: "County",
    stateCode: "CA",
    latitude: 37,
    contactEmail: "help@example.org",
  });
  assert.equal(resource.success, false);
});

test("community schema is structurally isolated from recovery cases", () => {
  const schema = fs.readFileSync(
    new URL("./schema.sql", import.meta.url),
    "utf8",
  );
  const community = schema.slice(
    schema.indexOf("CREATE TABLE IF NOT EXISTS organization_verifications"),
  );
  assert.equal(/\bcase_id\b/i.test(community), false);
  assert.equal(
    /\buser_agent\b|\bip_address\b|\bdevice_id\b/i.test(community),
    false,
  );
});
