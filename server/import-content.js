import "dotenv/config";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import { Pool } from "pg";
import { z } from "zod";

const rowSchema = z.object({
  externalId: z.string().trim().min(1).max(240),
  entityType: z.enum(["event", "resource", "organization"]),
  sourceUrl: z.string().url().max(2000).optional(),
  payload: z.record(z.string(), z.unknown()),
});

const [filePath, sourceId] = process.argv.slice(2);
if (!filePath || !sourceId)
  throw new Error("Usage: npm run content:import -- <records.json> <source-uuid>");
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required");

const records = z.array(rowSchema).max(10000).parse(
  JSON.parse(await fs.readFile(filePath, "utf8")),
);
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : false,
});
const client = await pool.connect();
try {
  await client.query("BEGIN");
  const source = await client.query("SELECT id FROM content_sources WHERE id=$1 AND active=true", [sourceId]);
  if (!source.rowCount) throw new Error("Active content source not found");
  const job = (
    await client.query(
      "INSERT INTO content_import_jobs (source_id,status,records_seen,started_at) VALUES ($1,'running',$2,now()) RETURNING id",
      [sourceId, records.length],
    )
  ).rows[0];
  let created = 0;
  let updated = 0;
  for (const record of records) {
    const normalized = JSON.stringify(record.payload);
    const checksum = crypto.createHash("sha256").update(normalized).digest("hex");
    const result = await client.query(
      `INSERT INTO content_source_records (source_id,external_id,entity_type,source_url,checksum,raw_payload)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (source_id,external_id,entity_type) DO UPDATE
       SET source_url=EXCLUDED.source_url,checksum=EXCLUDED.checksum,raw_payload=EXCLUDED.raw_payload,last_seen_at=now()
       RETURNING (xmax=0) AS inserted`,
      [sourceId, record.externalId, record.entityType, record.sourceUrl || null, checksum, record.payload],
    );
    if (result.rows[0].inserted) created += 1;
    else updated += 1;
  }
  await client.query(
    "UPDATE content_import_jobs SET status='needs_review',records_created=$1,records_updated=$2,completed_at=now() WHERE id=$3",
    [created, updated, job.id],
  );
  await client.query("COMMIT");
  console.log(JSON.stringify({ jobId: job.id, status: "needs_review", seen: records.length, created, updated }));
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  client.release();
  await pool.end();
}
