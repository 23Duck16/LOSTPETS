import crypto from "node:crypto";
import express from "express";
import { z } from "zod";

const EVENT_CATEGORIES = [
  "adoption",
  "spay_neuter",
  "microchipping",
  "supply_drive",
  "foster_volunteer",
  "preparedness",
  "training",
  "vaccination",
];
const RESOURCE_CATEGORIES = [
  "food_bank",
  "supply_program",
  "supply_drive",
  "donation_network",
  "microchipping",
  "emergency_aid",
  "veterinary_care",
];
const AD_CATEGORIES = [
  "veterinary_clinic",
  "pet_supply_store",
  "dog_training",
  "grooming_boarding",
  "pet_insurance_education",
];
const PLACEMENTS = [
  "dashboard_sidebar",
  "dashboard_footer",
  "events_sidebar",
  "resources_sidebar",
  "navigation_footer",
];

const plainText = (max) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .transform((value) => stripMarkup(value));
const optionalUrl = z
  .union([z.literal(""), z.string().trim().url().max(2000)])
  .optional()
  .transform((value) => value || null);

export function stripMarkup(value) {
  return value
    .replace(/<[^>]*>/g, "")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim();
}

export function safePage(input) {
  const page = Number.parseInt(String(input || "1"), 10);
  return Number.isFinite(page) && page > 0 ? Math.min(page, 5000) : 1;
}

export function publicEvent(row, includeContact = false) {
  const event = {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    category: row.category,
    eventDate: row.event_date,
    eventEndDate: row.event_end_date,
    locationName: row.location_name,
    locationArea: row.location_area,
    addressStreet: row.address_street,
    city: row.city,
    county: row.county,
    stateCode: row.state_code,
    organizerName: row.organizer_name,
    eventUrl: row.event_url,
    isFree: row.is_free,
    cost: row.cost,
    capacity: row.capacity,
    registrationRequired: row.registration_required,
    registrationLink: row.registration_link,
    imageUrl: row.image_url,
    tags: row.tags,
    verified: row.status === "published",
    publishedAt: row.published_at,
    updatedAt: row.updated_at,
  };
  if (includeContact && row.organizer_contact)
    event.organizerContact = row.organizer_contact;
  return event;
}

export function publicResource(row, includeContact = false) {
  const resource = {
    id: row.id,
    slug: row.slug,
    resourceType: row.resource_type,
    name: row.name,
    description: row.description,
    organizationName: row.organization_name,
    nonprofitStatus: row.nonprofit_status,
    verified: row.status === "verified",
    location: {
      generalArea: row.location_area,
      city: row.city,
      county: row.county,
      stateCode: row.state_code,
    },
    websiteUrl: row.website_url,
    socialMedia: row.social_media,
    operations: row.operations,
    eligibility: row.eligibility,
    offerings: row.offerings,
    cost: row.cost,
    capacity: row.capacity,
    languagesServed: row.languages_served,
    accessibility: row.accessibility,
    imageUrl: row.image_url,
    verifiedDate: row.verified_date,
    updatedAt: row.updated_at,
  };
  if (includeContact) {
    resource.contact = {};
    if (row.contact_phone) resource.contact.phone = row.contact_phone;
    if (row.contact_email) resource.contact.email = row.contact_email;
  }
  return resource;
}

export function publicCampaign(row) {
  return {
    id: row.id,
    advertiserName: row.advertiser_name,
    category: row.category,
    localArea: row.local_area,
    headline: row.headline,
    body: row.body,
    imageUrl: row.image_url,
    landingUrl: row.landing_url,
    label: "Sponsored · Local Pet Services",
  };
}

const eventInput = z
  .object({
    title: plainText(100),
    description: plainText(500),
    category: z.enum(EVENT_CATEGORIES),
    eventDate: z.string().datetime(),
    eventEndDate: z.string().datetime(),
    locationName: plainText(160),
    locationArea: plainText(160),
    addressStreet: z
      .string()
      .trim()
      .max(160)
      .default("")
      .transform(stripMarkup),
    city: plainText(100),
    county: plainText(100),
    stateCode: z
      .string()
      .trim()
      .regex(/^[A-Za-z]{2}$/)
      .transform((value) => value.toUpperCase()),
    organizerId: z.string().uuid().optional(),
    organizerName: plainText(180),
    organizerContact: z.string().trim().max(254).optional(),
    eventUrl: optionalUrl,
    isFree: z.boolean().default(true),
    cost: z.string().trim().max(80).default("Free").transform(stripMarkup),
    capacity: z.number().int().positive().max(1000000).nullable().optional(),
    registrationRequired: z.boolean().default(false),
    registrationLink: optionalUrl,
    imageUrl: optionalUrl,
    tags: z
      .array(z.string().trim().max(40).transform(stripMarkup))
      .max(12)
      .default([]),
  })
  .superRefine((value, context) => {
    if (new Date(value.eventEndDate) < new Date(value.eventDate))
      context.addIssue({
        code: "custom",
        path: ["eventEndDate"],
        message: "End date must not precede start date",
      });
    if (value.registrationRequired && !value.registrationLink)
      context.addIssue({
        code: "custom",
        path: ["registrationLink"],
        message: "Registration link is required",
      });
    if (!value.isFree && (!value.cost || value.cost.toLowerCase() === "free"))
      context.addIssue({
        code: "custom",
        path: ["cost"],
        message: "Provide the event cost",
      });
  });

const resourceInput = z
  .object({
    resourceType: z.enum(RESOURCE_CATEGORIES),
    name: plainText(160),
    description: plainText(1200),
    organizationId: z.string().uuid().optional(),
    organizationName: plainText(180),
    nonprofitStatus: z.boolean(),
    locationArea: plainText(160),
    addressStreet: z
      .string()
      .trim()
      .max(160)
      .default("")
      .transform(stripMarkup),
    city: plainText(100),
    county: plainText(100),
    stateCode: z
      .string()
      .trim()
      .regex(/^[A-Za-z]{2}$/)
      .transform((value) => value.toUpperCase()),
    latitude: z.number().min(-90).max(90).nullable().optional(),
    longitude: z.number().min(-180).max(180).nullable().optional(),
    contactPhone: z.string().trim().max(40).optional(),
    contactEmail: z.string().trim().email().max(254).optional(),
    websiteUrl: optionalUrl,
    socialMedia: z.record(z.string(), z.string().url()).default({}),
    operations: z.record(z.string(), z.unknown()).default({}),
    eligibility: z.record(z.string(), z.unknown()).default({}),
    offerings: z.record(z.string(), z.unknown()).default({}),
    cost: z.record(z.string(), z.unknown()).default({}),
    capacity: z.string().trim().max(160).default("").transform(stripMarkup),
    languagesServed: z
      .array(z.string().trim().max(60).transform(stripMarkup))
      .max(40)
      .default([]),
    accessibility: z.record(z.string(), z.unknown()).default({}),
    imageUrl: optionalUrl,
  })
  .superRefine((value, context) => {
    if ((value.latitude == null) !== (value.longitude == null))
      context.addIssue({
        code: "custom",
        path: ["latitude"],
        message: "Coordinates must be supplied together",
      });
    if (!value.contactPhone && !value.contactEmail && !value.websiteUrl)
      context.addIssue({
        code: "custom",
        path: ["contactEmail"],
        message: "At least one verified contact method is required",
      });
  });

const reviewInput = z.object({
  decision: z.enum(["approved", "needs_changes", "rejected"]),
  notes: z.string().trim().min(2).max(1200).transform(stripMarkup),
});
const appealInput = z.object({
  entityType: z.enum(["event", "resource", "organization", "campaign"]),
  entityId: z.string().uuid(),
  reason: plainText(2000).pipe(z.string().min(20)),
});
const appealReviewInput = z.object({
  decision: z.enum(["upheld", "overturned"]),
  notes: plainText(2000),
});
const contentSourceInput = z.object({
  name: plainText(180),
  sourceType: z.enum(["government", "nonprofit", "shelter", "veterinary_partner", "manual"]),
  baseUrl: optionalUrl,
  jurisdictionId: z.string().uuid().nullable().optional(),
  termsReviewed: z.boolean(),
});
const alertInput = z.object({
  channel: z.enum(["email", "sms"]),
  destination: z.string().trim().min(5).max(254),
  category: z.string().trim().max(60).nullable().optional(),
  locationArea: z.string().trim().max(160).nullable().optional(),
}).superRefine((value, context) => {
  if (value.channel === "email" && !z.string().email().safeParse(value.destination).success) context.addIssue({ code: "custom", path: ["destination"], message: "Enter a valid email address" });
  if (value.channel === "sms" && !/^\+?[1-9]\d{7,14}$/.test(value.destination.replace(/[\s().-]/g, ""))) context.addIssue({ code: "custom", path: ["destination"], message: "Enter a valid phone number with country code" });
});
const organizationVerificationInput = z.object({
  nonprofitStatus: z.boolean(),
  ein: z
    .union([z.literal(""),z.string().trim().regex(/^\d{2}-?\d{7}$/)])
    .optional()
    .transform((value)=>value || undefined),
  websiteUrl: z.string().trim().url().max(2000),
  phoneConfirmed: z.literal(true),
});
const campaignInput = z
  .object({
    advertiserName: plainText(180),
    category: z.enum(AD_CATEGORIES),
    localArea: plainText(160),
    headline: plainText(100),
    body: plainText(240),
    imageUrl: optionalUrl,
    landingUrl: z.string().trim().url().max(2000),
    placement: z.array(z.enum(PLACEMENTS)).min(1),
    monthlyRateCents: z.number().int().nonnegative(),
    creativeWidth: z.literal(300),
    creativeHeight: z.union([z.literal(250), z.literal(600)]),
    creativeBytes: z.number().int().positive().max(102400),
    startsAt: z.string().datetime(),
    endsAt: z.string().datetime(),
    compliance: z.record(z.string(), z.boolean()).default({}),
    advertiserAgreementAccepted: z.boolean().optional(),
  })
  .refine((value) => new Date(value.endsAt) > new Date(value.startsAt), {
    path: ["endsAt"],
    message: "Campaign end must follow start",
  });

function slugFor(value) {
  const base =
    stripMarkup(value)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 64) || "listing";
  return `${base}-${crypto.randomBytes(4).toString("hex")}`;
}

function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success)
      return res
        .status(400)
        .json({ error: "Invalid request", details: result.error.flatten() });
    req.input = result.data;
    next();
  };
}

function adminOnly(req, res, next) {
  if (req.user?.role !== "Platform Admin")
    return res
      .status(403)
      .json({ error: "Platform administrator access required" });
  next();
}

function asyncRoute(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

async function verifiedSubmitter(pool, user) {
  if (user.role === "Platform Admin") return true;
  if (!user.organizationId) return false;
  const result = await pool.query(
    "SELECT 1 FROM organizations WHERE id=$1 AND verified=true",
    [user.organizationId],
  );
  return result.rowCount > 0;
}

async function encrypted(pool, value, key) {
  if (!value) return null;
  if (!key)
    throw Object.assign(
      new Error("Community contact encryption is not configured"),
      { statusCode: 503 },
    );
  return (await pool.query("SELECT pgp_sym_encrypt($1,$2) value", [value, key]))
    .rows[0].value;
}

async function decryptContact(pool, table, id, key, columns) {
  if (!key) return {};
  const select = columns
    .map(
      ([column, alias]) =>
        `CASE WHEN ${column} IS NULL THEN NULL ELSE pgp_sym_decrypt(${column},$2) END AS ${alias}`,
    )
    .join(",");
  return (
    (await pool.query(`SELECT ${select} FROM ${table} WHERE id=$1`, [id, key]))
      .rows[0] || {}
  );
}

export function createCommunityRouter({ pool, auth, stripe = null }) {
  const router = express.Router();
  const dataKey = process.env.COMMUNITY_DATA_KEY || "";

  router.get(
    "/events",
    asyncRoute(async (req, res) => {
      await pool.query(
        "UPDATE community_events SET status='archived',updated_at=now() WHERE status='published' AND event_end_date < now()",
      );
      const page = safePage(req.query.page),
        limit = 20,
        offset = (page - 1) * limit;
      const values = [];
      const where = ["status='published'", "event_end_date>=now()"];
      for (const [key, column] of [
        ["category", "category"],
        ["area", "location_area"],
        ["state", "state_code"],
        ["county", "county"],
      ]) {
        if (req.query[key]) {
          values.push(String(req.query[key]).slice(0, 160));
          where.push(`${column}=$${values.length}`);
        }
      }
      if (req.query.q) {
        values.push(String(req.query.q).slice(0, 120));
        where.push(
          `to_tsvector('english',title || ' ' || description || ' ' || organizer_name) @@ plainto_tsquery('english',$${values.length})`,
        );
      }
      values.push(limit, offset);
      const result = await pool.query(
        `SELECT * FROM community_events WHERE ${where.join(" AND ")} ORDER BY event_date LIMIT $${values.length - 1} OFFSET $${values.length}`,
        values,
      );
      res.set(
        "Cache-Control",
        "public, max-age=60, stale-while-revalidate=300",
      );
      res.json({
        items: result.rows.map((row) => publicEvent(row)),
        page,
        pageSize: limit,
        hasMore: result.rows.length === limit,
      });
    }),
  );

  router.get(
    "/events/calendar",
    asyncRoute(async (req, res) => {
      const start = z.string().datetime().safeParse(req.query.start);
      const end = z.string().datetime().safeParse(req.query.end);
      if (!start.success || !end.success)
        return res
          .status(400)
          .json({ error: "Valid start and end timestamps are required" });
      const result = await pool.query(
        "SELECT * FROM community_events WHERE status='published' AND event_date < $2 AND event_end_date >= $1 ORDER BY event_date LIMIT 500",
        [start.data, end.data],
      );
      res.json(result.rows.map((row) => publicEvent(row)));
    }),
  );

  router.get(
    "/events/:id",
    asyncRoute(async (req, res) => {
      const row = (
        await pool.query(
          "SELECT * FROM community_events WHERE (id::text=$1 OR slug=$1) AND status='published'",
          [req.params.id],
        )
      ).rows[0];
      if (!row) return res.sendStatus(404);
      const contact = await decryptContact(
        pool,
        "community_events",
        row.id,
        dataKey,
        [["organizer_contact_ciphertext", "organizer_contact"]],
      );
      res.json(publicEvent({ ...row, ...contact }, true));
    }),
  );

  router.post(
    "/events",
    auth,
    validate(eventInput),
    asyncRoute(async (req, res) => {
      if (!(await verifiedSubmitter(pool, req.user)))
        return res.status(403).json({
          error: "Verified organization or administrator access required",
        });
      const f = req.input;
      const organizerId =
        req.user.role === "Platform Admin"
          ? f.organizerId
          : req.user.organizationId;
      if (!organizerId)
        return res.status(400).json({ error: "Organizer is required" });
      const contactCipher = await encrypted(pool, f.organizerContact, dataKey);
      const result = await pool.query(
        `INSERT INTO community_events (slug,title,description,category,event_date,event_end_date,location_name,location_area,address_street,city,county,state_code,organizer_id,organizer_name,organizer_contact_ciphertext,event_url,is_free,cost,capacity,registration_required,registration_link,image_url,tags,status,submitted_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,'pending',$24) RETURNING *`,
        [
          slugFor(f.title),
          f.title,
          f.description,
          f.category,
          f.eventDate,
          f.eventEndDate,
          f.locationName,
          f.locationArea,
          f.addressStreet,
          f.city,
          f.county,
          f.stateCode,
          organizerId,
          f.organizerName,
          contactCipher,
          f.eventUrl,
          f.isFree,
          f.cost,
          f.capacity || null,
          f.registrationRequired,
          f.registrationLink,
          f.imageUrl,
          f.tags,
          req.user.sub,
        ],
      );
      await pool.query(
        "INSERT INTO event_submissions (event_id,submitted_by,payload) VALUES ($1,$2,$3)",
        [result.rows[0].id, req.user.sub, f],
      );
      res.status(201).json({ id: result.rows[0].id, status: "pending" });
    }),
  );

  router.put(
    "/events/:id",
    auth,
    validate(eventInput),
    asyncRoute(async (req, res) => {
      const source = (
        await pool.query("SELECT * FROM community_events WHERE id=$1", [
          req.params.id,
        ])
      ).rows[0];
      if (!source) return res.sendStatus(404);
      if (
        req.user.role !== "Platform Admin" &&
        (source.submitted_by !== req.user.sub || source.status === "published")
      )
        return res.status(403).json({ error: "Event edit denied" });
      const f = req.input;
      const contactCipher = await encrypted(pool, f.organizerContact, dataKey);
      await pool.query(
        `UPDATE community_events SET title=$1,description=$2,category=$3,event_date=$4,event_end_date=$5,location_name=$6,location_area=$7,address_street=$8,city=$9,county=$10,state_code=$11,organizer_name=$12,organizer_contact_ciphertext=$13,event_url=$14,is_free=$15,cost=$16,capacity=$17,registration_required=$18,registration_link=$19,image_url=$20,tags=$21,status='pending',updated_at=now() WHERE id=$22`,
        [
          f.title,
          f.description,
          f.category,
          f.eventDate,
          f.eventEndDate,
          f.locationName,
          f.locationArea,
          f.addressStreet,
          f.city,
          f.county,
          f.stateCode,
          f.organizerName,
          contactCipher,
          f.eventUrl,
          f.isFree,
          f.cost,
          f.capacity || null,
          f.registrationRequired,
          f.registrationLink,
          f.imageUrl,
          f.tags,
          source.id,
        ],
      );
      res.json({ id: source.id, status: "pending" });
    }),
  );

  router.delete(
    "/events/:id",
    auth,
    adminOnly,
    asyncRoute(async (req, res) => {
      const result = await pool.query(
        "UPDATE community_events SET status='archived',updated_at=now(),reviewed_by=$2 WHERE id=$1 RETURNING id",
        [req.params.id, req.user.sub],
      );
      if (!result.rowCount) return res.sendStatus(404);
      res.sendStatus(204);
    }),
  );

  router.get(
    "/resources",
    asyncRoute(async (req, res) => {
      const page = safePage(req.query.page),
        limit = 20,
        offset = (page - 1) * limit;
      const values = [];
      const where = ["status='verified'"];
      for (const [key, column] of [
        ["type", "resource_type"],
        ["area", "location_area"],
        ["state", "state_code"],
        ["county", "county"],
      ]) {
        if (req.query[key]) {
          values.push(String(req.query[key]).slice(0, 160));
          where.push(`${column}=$${values.length}`);
        }
      }
      if (req.query.q) {
        values.push(String(req.query.q).slice(0, 120));
        where.push(
          `to_tsvector('english',name || ' ' || description || ' ' || organization_name) @@ plainto_tsquery('english',$${values.length})`,
        );
      }
      values.push(limit, offset);
      const result = await pool.query(
        `SELECT * FROM pet_resources WHERE ${where.join(" AND ")} ORDER BY verified_date DESC NULLS LAST,name LIMIT $${values.length - 1} OFFSET $${values.length}`,
        values,
      );
      res.set(
        "Cache-Control",
        "public, max-age=120, stale-while-revalidate=600",
      );
      res.json({
        items: result.rows.map((row) => publicResource(row)),
        page,
        pageSize: limit,
        hasMore: result.rows.length === limit,
      });
    }),
  );

  router.get(
    "/resources/nearby",
    asyncRoute(async (req, res) => {
      const lat = Number(req.query.latitude),
        lon = Number(req.query.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lon))
        return res
          .status(400)
          .json({ error: "Valid coordinates are required" });
      const result = await pool.query(
        `SELECT *, (3959*acos(least(1,cos(radians($1))*cos(radians(latitude))*cos(radians(longitude)-radians($2))+sin(radians($1))*sin(radians(latitude))))) distance_miles FROM pet_resources WHERE status='verified' AND latitude IS NOT NULL ORDER BY distance_miles LIMIT 20`,
        [lat, lon],
      );
      res.json(
        result.rows.map((row) => ({
          ...publicResource(row),
          distanceMiles: Number(row.distance_miles).toFixed(1),
        })),
      );
    }),
  );

  router.get(
    "/resources/:id",
    asyncRoute(async (req, res) => {
      const row = (
        await pool.query(
          "SELECT * FROM pet_resources WHERE (id::text=$1 OR slug=$1) AND status='verified'",
          [req.params.id],
        )
      ).rows[0];
      if (!row) return res.sendStatus(404);
      const contact = await decryptContact(
        pool,
        "pet_resources",
        row.id,
        dataKey,
        [
          ["contact_phone_ciphertext", "contact_phone"],
          ["contact_email_ciphertext", "contact_email"],
        ],
      );
      res.json(publicResource({ ...row, ...contact }, true));
    }),
  );

  router.post(
    "/resources",
    auth,
    validate(resourceInput),
    asyncRoute(async (req, res) => {
      if (!(await verifiedSubmitter(pool, req.user)))
        return res.status(403).json({
          error: "Verified organization or administrator access required",
        });
      const f = req.input;
      const organizationId =
        req.user.role === "Platform Admin"
          ? f.organizationId
          : req.user.organizationId;
      if (!organizationId)
        return res.status(400).json({ error: "Organization is required" });
      const [phoneCipher, emailCipher] = await Promise.all([
        encrypted(pool, f.contactPhone, dataKey),
        encrypted(pool, f.contactEmail, dataKey),
      ]);
      const result = await pool.query(
        `INSERT INTO pet_resources (slug,resource_type,name,description,organization_id,organization_name,nonprofit_status,location_area,address_street,city,county,state_code,latitude,longitude,contact_phone_ciphertext,contact_email_ciphertext,website_url,social_media,operations,eligibility,offerings,cost,capacity,languages_served,accessibility,image_url,status,submitted_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,'pending_verification',$27) RETURNING id`,
        [
          slugFor(f.name),
          f.resourceType,
          f.name,
          f.description,
          organizationId,
          f.organizationName,
          f.nonprofitStatus,
          f.locationArea,
          f.addressStreet,
          f.city,
          f.county,
          f.stateCode,
          f.latitude ?? null,
          f.longitude ?? null,
          phoneCipher,
          emailCipher,
          f.websiteUrl,
          f.socialMedia,
          f.operations,
          f.eligibility,
          f.offerings,
          f.cost,
          f.capacity,
          f.languagesServed,
          f.accessibility,
          f.imageUrl,
          req.user.sub,
        ],
      );
      await pool.query(
        "INSERT INTO resource_submissions (resource_id,submitted_by,payload) VALUES ($1,$2,$3)",
        [
          result.rows[0].id,
          req.user.sub,
          {
            ...f,
            contactPhone: undefined,
            contactEmail: undefined,
            latitude: undefined,
            longitude: undefined,
          },
        ],
      );
      res
        .status(201)
        .json({ id: result.rows[0].id, status: "pending_verification" });
    }),
  );

  router.put(
    "/resources/:id",
    auth,
    validate(resourceInput),
    asyncRoute(async (req, res) => {
      const source = (
        await pool.query("SELECT * FROM pet_resources WHERE id=$1", [
          req.params.id,
        ])
      ).rows[0];
      if (!source) return res.sendStatus(404);
      if (
        req.user.role !== "Platform Admin" &&
        (source.submitted_by !== req.user.sub || source.status === "verified")
      )
        return res.status(403).json({ error: "Resource edit denied" });
      const f = req.input;
      const [phoneCipher, emailCipher] = await Promise.all([
        encrypted(pool, f.contactPhone, dataKey),
        encrypted(pool, f.contactEmail, dataKey),
      ]);
      await pool.query(
        `UPDATE pet_resources SET resource_type=$1,name=$2,description=$3,organization_name=$4,nonprofit_status=$5,location_area=$6,address_street=$7,city=$8,county=$9,state_code=$10,latitude=$11,longitude=$12,contact_phone_ciphertext=$13,contact_email_ciphertext=$14,website_url=$15,social_media=$16,operations=$17,eligibility=$18,offerings=$19,cost=$20,capacity=$21,languages_served=$22,accessibility=$23,image_url=$24,status='pending_verification',updated_at=now() WHERE id=$25`,
        [
          f.resourceType,
          f.name,
          f.description,
          f.organizationName,
          f.nonprofitStatus,
          f.locationArea,
          f.addressStreet,
          f.city,
          f.county,
          f.stateCode,
          f.latitude ?? null,
          f.longitude ?? null,
          phoneCipher,
          emailCipher,
          f.websiteUrl,
          f.socialMedia,
          f.operations,
          f.eligibility,
          f.offerings,
          f.cost,
          f.capacity,
          f.languagesServed,
          f.accessibility,
          f.imageUrl,
          source.id,
        ],
      );
      await pool.query(
        "INSERT INTO resource_submissions (resource_id,submitted_by,payload) VALUES ($1,$2,$3)",
        [
          source.id,
          req.user.sub,
          {
            ...f,
            contactPhone: undefined,
            contactEmail: undefined,
            latitude: undefined,
            longitude: undefined,
          },
        ],
      );
      res.json({ id: source.id, status: "pending_verification" });
    }),
  );

  router.delete(
    "/resources/:id",
    auth,
    adminOnly,
    asyncRoute(async (req, res) => {
      const result = await pool.query(
        "UPDATE pet_resources SET status='inactive',updated_at=now(),verified_by_admin=$2 WHERE id=$1 RETURNING id",
        [req.params.id, req.user.sub],
      );
      if (!result.rowCount) return res.sendStatus(404);
      await pool.query(
        "INSERT INTO community_moderation_audit (entity_type,entity_id,action,actor_user_id,notes) VALUES ('resource',$1,'archived',$2,'Archived by administrator')",
        [req.params.id, req.user.sub],
      );
      res.sendStatus(204);
    }),
  );

  router.post(
    "/alerts",
    validate(alertInput),
    asyncRoute(async (req, res) => {
      if (!dataKey)
        return res
          .status(503)
          .json({ error: "Alert encryption is not configured" });
      const f = req.input;
      const digest = crypto
        .createHash("sha256")
        .update(`${f.channel}:${f.destination.toLowerCase()}`)
        .digest("hex");
      const cipher = await encrypted(pool, f.destination, dataKey);
      await pool.query(
        `INSERT INTO community_alert_subscriptions (channel,destination_hash,destination_ciphertext,category,location_area) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (channel,destination_hash,category,location_area) DO UPDATE SET unsubscribed_at=NULL,consented_at=now()`,
        [f.channel, digest, cipher, f.category || null, f.locationArea || null],
      );
      res.status(201).json({ status: "subscribed" });
    }),
  );

  router.delete(
    "/alerts",
    validate(alertInput),
    asyncRoute(async (req, res) => {
      const f = req.input;
      const digest = crypto
        .createHash("sha256")
        .update(`${f.channel}:${f.destination.toLowerCase()}`)
        .digest("hex");
      await pool.query(
        `UPDATE community_alert_subscriptions SET unsubscribed_at=now() WHERE channel=$1 AND destination_hash=$2 AND category IS NOT DISTINCT FROM $3 AND location_area IS NOT DISTINCT FROM $4`,
        [f.channel, digest, f.category || null, f.locationArea || null],
      );
      res.sendStatus(204);
    }),
  );

  router.post(
    "/events/:id/subscribe",
    validate(alertInput),
    asyncRoute(async (req, res) => {
      if (!dataKey)
        return res.status(503).json({ error: "Alert encryption is not configured" });
      const event = (
        await pool.query(
          "SELECT category,location_area FROM community_events WHERE (id::text=$1 OR slug=$1) AND status='published'",
          [req.params.id],
        )
      ).rows[0];
      if (!event) return res.sendStatus(404);
      const f = req.input;
      const digest = crypto.createHash("sha256").update(`${f.channel}:${f.destination.toLowerCase()}`).digest("hex");
      const cipher = await encrypted(pool, f.destination, dataKey);
      await pool.query(
        `INSERT INTO community_alert_subscriptions (channel,destination_hash,destination_ciphertext,category,location_area) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (channel,destination_hash,category,location_area) DO UPDATE SET unsubscribed_at=NULL,consented_at=now()`,
        [f.channel,digest,cipher,event.category,event.location_area],
      );
      res.status(201).json({ status: "subscribed" });
    }),
  );

  router.get(
    "/community/ads",
    asyncRoute(async (req, res) => {
      const placement = PLACEMENTS.includes(String(req.query.placement))
        ? String(req.query.placement)
        : "dashboard_sidebar";
      const result = await pool.query(
        "SELECT * FROM advertiser_campaigns WHERE status='active' AND starts_at<=now() AND ends_at>now() AND $1=ANY(placement) ORDER BY impressions_total ASC,created_at ASC LIMIT 1",
        [placement],
      );
      if (result.rows.length)
        await pool.query(
          "UPDATE advertiser_campaigns SET impressions_total=impressions_total+1 WHERE id=ANY($1::uuid[])",
          [result.rows.map((row) => row.id)],
        );
      res.set("Cache-Control", "public, max-age=300");
      res.json(result.rows.map(publicCampaign));
    }),
  );

  router.post(
    "/community/ads/:id/click",
    asyncRoute(async (req, res) => {
      const result = await pool.query(
        "UPDATE advertiser_campaigns SET clicks_total=clicks_total+1 WHERE id=$1 AND status='active' AND starts_at<=now() AND ends_at>now() RETURNING landing_url",
        [req.params.id],
      );
      if (!result.rowCount) return res.sendStatus(404);
      res.json({ landingUrl: result.rows[0].landing_url });
    }),
  );

  router.post(
    "/admin/campaigns",
    auth,
    adminOnly,
    validate(campaignInput),
    asyncRoute(async (req, res) => {
      const f = req.input;
      const result = await pool.query(
        `INSERT INTO advertiser_campaigns (advertiser_name,category,local_area,headline,body,image_url,landing_url,placement,monthly_rate_cents,creative_width,creative_height,creative_bytes,starts_at,ends_at,compliance,status) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,'pending') RETURNING id`,
        [
          f.advertiserName,
          f.category,
          f.localArea,
          f.headline,
          f.body,
          f.imageUrl,
          f.landingUrl,
          f.placement,
          f.monthlyRateCents,
          f.creativeWidth,
          f.creativeHeight,
          f.creativeBytes,
          f.startsAt,
          f.endsAt,
          f.compliance,
        ],
      );
      res.status(201).json({ id: result.rows[0].id, status: "pending" });
    }),
  );

  router.post(
    "/advertisers/campaigns",
    auth,
    validate(campaignInput),
    asyncRoute(async (req, res) => {
      const f = req.input;
      if (f.advertiserAgreementAccepted !== true) return res.status(400).json({ error: "Advertiser agreement acceptance is required" });
      if (!["truthfulClaims","noBehavioralTargeting","licensedWhereRequired"].every((key)=>f.compliance[key] === true)) return res.status(400).json({ error: "All advertising compliance certifications are required" });
      const configuredRate = Number(process.env.AD_MONTHLY_RATE_CENTS || 0);
      if (!Number.isInteger(configuredRate) || configuredRate <= 0) return res.status(503).json({ error: "Advertising pricing is not configured" });
      const result = await pool.query(
        `INSERT INTO advertiser_campaigns (owner_user_id,advertiser_name,category,local_area,headline,body,image_url,landing_url,placement,monthly_rate_cents,creative_width,creative_height,creative_bytes,starts_at,ends_at,compliance,status) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,'pending') RETURNING id,status`,
        [req.user.sub,f.advertiserName,f.category,f.localArea,f.headline,f.body,f.imageUrl,f.landingUrl,f.placement,configuredRate,f.creativeWidth,f.creativeHeight,f.creativeBytes,f.startsAt,f.endsAt,f.compliance],
      );
      res.status(201).json(result.rows[0]);
    }),
  );

  router.post(
    "/advertisers/campaigns/:id/checkout",
    auth,
    asyncRoute(async (req, res) => {
      if (!stripe || !process.env.STRIPE_AD_PRICE_ID) return res.status(503).json({ error: "Billing is not configured" });
      const campaign = (await pool.query("SELECT id,advertiser_name FROM advertiser_campaigns WHERE id=$1 AND owner_user_id=$2 AND billing_status IN ('not_started','checkout_pending')", [req.params.id,req.user.sub])).rows[0];
      if (!campaign) return res.sendStatus(404);
      const session = await stripe.checkout.sessions.create({ mode: "subscription", line_items: [{ price: process.env.STRIPE_AD_PRICE_ID, quantity: 1 }], success_url: `${process.env.APP_URL || "http://localhost:8787"}/?billing=success`, cancel_url: `${process.env.APP_URL || "http://localhost:8787"}/?billing=canceled`, client_reference_id: campaign.id, metadata: { campaignId: campaign.id }, subscription_data: { metadata: { campaignId: campaign.id } } });
      await pool.query("UPDATE advertiser_campaigns SET billing_status='checkout_pending',updated_at=now() WHERE id=$1", [campaign.id]);
      res.json({ checkoutUrl: session.url });
    }),
  );

  router.post(
    "/organizations/verification",
    auth,
    validate(organizationVerificationInput),
    asyncRoute(async (req, res) => {
      if (!req.user.organizationId)
        return res
          .status(403)
          .json({ error: "Organization membership required" });
      const einCipher = await encrypted(pool, req.input.ein, dataKey);
      const result = await pool.query(
        `INSERT INTO organization_verifications (organization_id,status,nonprofit_status,ein_ciphertext,website_url,phone_confirmed) VALUES ($1,'pending',$2,$3,$4,$5) RETURNING id,status`,
        [
          req.user.organizationId,
          req.input.nonprofitStatus,
          einCipher,
          req.input.websiteUrl,
          req.input.phoneConfirmed,
        ],
      );
      res.status(201).json(result.rows[0]);
    }),
  );

  router.post(
    "/appeals",
    auth,
    validate(appealInput),
    asyncRoute(async (req, res) => {
      const ownership = { event: ["community_events","submitted_by"], resource: ["pet_resources","submitted_by"], campaign: ["advertiser_campaigns","owner_user_id"] }[req.input.entityType];
      let ownsEntity = false;
      if (req.input.entityType === "organization") ownsEntity = req.user.organizationId === req.input.entityId;
      else if (ownership) {
        const [table,column] = ownership;
        const result = await pool.query(`SELECT 1 FROM ${table} WHERE id=$1 AND ${column}=$2`, [req.input.entityId, req.user.sub]);
        ownsEntity = result.rowCount > 0;
      }
      if (!ownsEntity && req.user.role !== "Platform Admin") return res.status(403).json({ error: "You may appeal only a decision on your own submission" });
      const result = await pool.query(
        `INSERT INTO moderation_appeals (entity_type,entity_id,appellant_user_id,reason) VALUES ($1,$2,$3,$4) RETURNING id,status`,
        [req.input.entityType, req.input.entityId, req.user.sub, req.input.reason],
      );
      res.status(201).json(result.rows[0]);
    }),
  );

  router.get(
    "/my/community-submissions",
    auth,
    asyncRoute(async (req, res) => {
      const result = await pool.query(
        `SELECT id,'event' entity_type,title,status,review_notes FROM community_events WHERE submitted_by=$1
         UNION ALL SELECT id,'resource' entity_type,name title,status,review_notes FROM pet_resources WHERE submitted_by=$1
         UNION ALL SELECT id,'campaign' entity_type,advertiser_name title,status,'' review_notes FROM advertiser_campaigns WHERE owner_user_id=$1
         UNION ALL SELECT o.id,'organization' entity_type,o.name title,ov.status,ov.review_notes FROM organizations o JOIN organization_verifications ov ON ov.organization_id=o.id WHERE o.id=$2
         ORDER BY title`,
        [req.user.sub, req.user.organizationId || null],
      );
      res.json(result.rows.map((row)=>({id:row.id,entityType:row.entity_type,title:row.title,status:row.status,reviewNotes:row.review_notes})));
    }),
  );

  router.get(
    "/admin/appeals",
    auth,
    adminOnly,
    asyncRoute(async (_req, res) => {
      const result = await pool.query("SELECT id,entity_type,entity_id,reason,status,created_at FROM moderation_appeals WHERE status IN ('pending','under_review') ORDER BY created_at LIMIT 200");
      res.json(result.rows.map((row) => ({ id: row.id, entityType: row.entity_type, entityId: row.entity_id, title: `${row.entity_type[0].toUpperCase()}${row.entity_type.slice(1)} appeal`, reason: row.reason, status: row.status, createdAt: row.created_at })));
    }),
  );

  router.post(
    "/admin/appeals/:id/review",
    auth,
    adminOnly,
    validate(appealReviewInput),
    asyncRoute(async (req, res) => {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const result = await client.query("UPDATE moderation_appeals SET status=$1,decision_notes=$2,assigned_admin_id=$3,decided_at=now() WHERE id=$4 AND status IN ('pending','under_review') RETURNING id,entity_type,entity_id", [req.input.decision, req.input.notes, req.user.sub, req.params.id]);
        if (!result.rowCount) { await client.query("ROLLBACK"); return res.sendStatus(404); }
        const appeal=result.rows[0];
        if (req.input.decision === "overturned") {
          const target = { event:["community_events","pending"], resource:["pet_resources","pending_verification"], organization:["organization_verifications","pending"], campaign:["advertiser_campaigns","pending"] }[appeal.entity_type];
          await client.query(`UPDATE ${target[0]} SET status=$1 WHERE ${appeal.entity_type === "organization" ? "organization_id" : "id"}=$2`,[target[1],appeal.entity_id]);
        }
        await client.query("INSERT INTO community_moderation_audit (entity_type,entity_id,action,actor_user_id,notes) VALUES ($1,$2,$3,$4,$5)",[appeal.entity_type,appeal.entity_id,`appeal_${req.input.decision}`,req.user.sub,req.input.notes]);
        await client.query("COMMIT");
        res.json({ id: appeal.id, status: req.input.decision });
      } catch(error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
    }),
  );

  router.get(
    "/admin/content-sources",
    auth,
    adminOnly,
    asyncRoute(async (_req, res) => {
      const result = await pool.query(`SELECT cs.id,cs.name,cs.source_type,cs.base_url,cs.active,cs.terms_reviewed_at,j.state_code,j.county_name FROM content_sources cs LEFT JOIN jurisdictions j ON j.id=cs.jurisdiction_id ORDER BY cs.name`);
      res.json(result.rows.map((row) => ({ id: row.id, name: row.name, sourceType: row.source_type, baseUrl: row.base_url, active: row.active, termsReviewedAt: row.terms_reviewed_at, stateCode: row.state_code, county: row.county_name })));
    }),
  );

  router.post(
    "/admin/content-sources",
    auth,
    adminOnly,
    validate(contentSourceInput),
    asyncRoute(async (req, res) => {
      const result = await pool.query(`INSERT INTO content_sources (name,source_type,base_url,jurisdiction_id,terms_reviewed_at) VALUES ($1,$2,$3,$4,CASE WHEN $5 THEN now() ELSE NULL END) RETURNING id`, [req.input.name, req.input.sourceType, req.input.baseUrl, req.input.jurisdictionId || null, req.input.termsReviewed]);
      res.status(201).json({ id: result.rows[0].id, status: "ready" });
    }),
  );

  router.get(
    "/admin/events/pending",
    auth,
    adminOnly,
    asyncRoute(async (_req, res) => {
      const result = await pool.query(
        "SELECT * FROM community_events WHERE status IN ('pending','needs_changes') ORDER BY created_at",
      );
      res.json(
        result.rows.map((row) => ({
          ...publicEvent(row),
          status: row.status,
          submittedBy: row.submitted_by,
          reviewNotes: row.review_notes,
        })),
      );
    }),
  );

  router.post(
    "/admin/events/:id/approve",
    auth,
    adminOnly,
    validate(reviewInput),
    asyncRoute(async (req, res) => {
      const status = {
        approved: "published",
        needs_changes: "needs_changes",
        rejected: "rejected",
      }[req.input.decision];
      const result = await pool.query(
        `UPDATE community_events SET status=$1,review_notes=$2,reviewed_by=$3,published_at=CASE WHEN $1='published' THEN now() ELSE published_at END,updated_at=now() WHERE id=$4 RETURNING id`,
        [status, req.input.notes, req.user.sub, req.params.id],
      );
      if (!result.rowCount) return res.sendStatus(404);
      await pool.query(
        "INSERT INTO community_moderation_audit (entity_type,entity_id,action,actor_user_id,notes) VALUES ($1,$2,$3,$4,$5)",
        [
          "event",
          req.params.id,
          req.input.decision,
          req.user.sub,
          req.input.notes,
        ],
      );
      res.json({ id: req.params.id, status });
    }),
  );

  router.get(
    "/admin/resources/pending",
    auth,
    adminOnly,
    asyncRoute(async (_req, res) => {
      const result = await pool.query(
        "SELECT * FROM pet_resources WHERE status IN ('pending_verification','needs_changes') ORDER BY created_at",
      );
      res.json(
        result.rows.map((row) => ({
          ...publicResource(row),
          status: row.status,
          submittedBy: row.submitted_by,
          reviewNotes: row.review_notes,
        })),
      );
    }),
  );

  router.post(
    "/admin/resources/:id/verify",
    auth,
    adminOnly,
    validate(reviewInput),
    asyncRoute(async (req, res) => {
      const status = {
        approved: "verified",
        needs_changes: "needs_changes",
        rejected: "rejected",
      }[req.input.decision];
      const result = await pool.query(
        `UPDATE pet_resources SET status=$1,review_notes=$2,verified_by_admin=$3,verified_date=CASE WHEN $1='verified' THEN now() ELSE verified_date END,next_verification_date=CASE WHEN $1='verified' THEN now()+interval '1 year' ELSE next_verification_date END,updated_at=now() WHERE id=$4 RETURNING id`,
        [status, req.input.notes, req.user.sub, req.params.id],
      );
      if (!result.rowCount) return res.sendStatus(404);
      await pool.query(
        "INSERT INTO community_moderation_audit (entity_type,entity_id,action,actor_user_id,notes) VALUES ($1,$2,$3,$4,$5)",
        [
          "resource",
          req.params.id,
          req.input.decision,
          req.user.sub,
          req.input.notes,
        ],
      );
      res.json({ id: req.params.id, status });
    }),
  );

  router.get(
    "/admin/advertisers",
    auth,
    adminOnly,
    asyncRoute(async (_req, res) => {
      const result = await pool.query(
        "SELECT * FROM advertiser_campaigns ORDER BY created_at DESC LIMIT 200",
      );
      res.json(
        result.rows.map((row) => ({
          id: row.id,
          advertiserName: row.advertiser_name,
          category: row.category,
          localArea: row.local_area,
          headline: row.headline,
          status: row.status,
          placement: row.placement,
          monthlyRateCents: row.monthly_rate_cents,
          creative: {
            width: row.creative_width,
            height: row.creative_height,
            bytes: row.creative_bytes,
          },
          compliance: row.compliance,
          impressionsTotal: Number(row.impressions_total),
          clicksTotal: Number(row.clicks_total),
          startsAt: row.starts_at,
          endsAt: row.ends_at,
        })),
      );
    }),
  );

  router.get(
    "/admin/organizations/pending",
    auth,
    adminOnly,
    asyncRoute(async (_req, res) => {
      const result = await pool.query(
        `SELECT ov.id,ov.organization_id,o.name,ov.status,ov.nonprofit_status,ov.website_url,ov.phone_confirmed,ov.review_notes,ov.created_at FROM organization_verifications ov JOIN organizations o ON o.id=ov.organization_id WHERE ov.status IN ('pending','needs_changes','expired') ORDER BY ov.created_at`,
      );
      res.json(
        result.rows.map((row) => ({
          id: row.id,
          organizationId: row.organization_id,
          name: row.name,
          organizationName: row.name,
          status: row.status,
          nonprofitStatus: row.nonprofit_status,
          websiteUrl: row.website_url,
          phoneConfirmed: row.phone_confirmed,
          reviewNotes: row.review_notes,
          createdAt: row.created_at,
        })),
      );
    }),
  );

  router.post(
    "/admin/organizations/:id/review",
    auth,
    adminOnly,
    validate(reviewInput),
    asyncRoute(async (req, res) => {
      const status =
        req.input.decision === "approved" ? "verified" : req.input.decision;
      const result = await pool.query(
        `UPDATE organization_verifications SET status=$1,review_notes=$2,reviewed_by=$3,reviewed_at=now(),next_review_at=CASE WHEN $1='verified' THEN now()+interval '1 year' ELSE NULL END WHERE id=$4 RETURNING organization_id`,
        [status, req.input.notes, req.user.sub, req.params.id],
      );
      if (!result.rowCount) return res.sendStatus(404);
      await pool.query("UPDATE organizations SET verified=$1 WHERE id=$2", [
        status === "verified",
        result.rows[0].organization_id,
      ]);
      await pool.query(
        "INSERT INTO community_moderation_audit (entity_type,entity_id,action,actor_user_id,notes) VALUES ('organization',$1,$2,$3,$4)",
        [
          result.rows[0].organization_id,
          req.input.decision,
          req.user.sub,
          req.input.notes,
        ],
      );
      res.json({ id: req.params.id, status });
    }),
  );

  router.post(
    "/admin/advertisers/:id/review",
    auth,
    adminOnly,
    validate(reviewInput),
    asyncRoute(async (req, res) => {
      const status = {
        approved: "approved",
        needs_changes: "needs_changes",
        rejected: "rejected",
      }[req.input.decision];
      const result = await pool.query(
        "UPDATE advertiser_campaigns SET status=CASE WHEN $1='approved' AND billing_status='active' THEN 'active' ELSE $1 END,reviewed_by=$2,reviewed_at=now(),updated_at=now() WHERE id=$3 RETURNING id,status",
        [status, req.user.sub, req.params.id],
      );
      if (!result.rowCount) return res.sendStatus(404);
      await pool.query(
        "INSERT INTO community_moderation_audit (entity_type,entity_id,action,actor_user_id,notes) VALUES ($1,$2,$3,$4,$5)",
        [
          "campaign",
          req.params.id,
          req.input.decision,
          req.user.sub,
          req.input.notes,
        ],
      );
      res.json({ id: req.params.id, status: result.rows[0].status });
    }),
  );

  router.get(
    "/admin/community/audit",
    auth,
    adminOnly,
    asyncRoute(async (req, res) => {
      const entityType = String(req.query.entityType || "event");
      const entityId = z.string().uuid().safeParse(req.query.entityId);
      if (
        !["event", "resource", "organization", "campaign"].includes(
          entityType,
        ) ||
        !entityId.success
      )
        return res
          .status(400)
          .json({ error: "Valid entityType and entityId are required" });
      const result = await pool.query(
        "SELECT a.id,a.action,a.notes,a.created_at,u.name actor FROM community_moderation_audit a JOIN users u ON u.id=a.actor_user_id WHERE a.entity_type=$1 AND a.entity_id=$2 ORDER BY a.created_at DESC",
        [entityType, entityId.data],
      );
      res.json(
        result.rows.map((row) => ({
          id: row.id,
          action: row.action,
          notes: row.notes,
          actor: row.actor,
          createdAt: row.created_at,
        })),
      );
    }),
  );

  return router;
}

export const communitySchemas = {
  eventInput,
  resourceInput,
  campaignInput,
  reviewInput,
  alertInput,
  organizationVerificationInput,
  appealInput,
  appealReviewInput,
  contentSourceInput,
};
