import "dotenv/config";
import crypto from "node:crypto";
import { Pool } from "pg";

for (const name of ["DATABASE_URL","COMMUNITY_DATA_KEY","NOTIFICATION_WEBHOOK_URL","NOTIFICATION_WEBHOOK_SECRET"])
  if (!process.env[name]) throw new Error(`${name} is required`);

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : false,
});
const batch = await pool.query(
  `UPDATE notification_outbox SET status='processing',attempts=attempts+1
   WHERE id IN (SELECT id FROM notification_outbox WHERE status IN ('pending','failed') AND available_at<=now() AND attempts<5 ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 50)
   RETURNING id,channel,pgp_sym_decrypt(destination_ciphertext,$1) destination,template,payload,attempts`,
  [process.env.COMMUNITY_DATA_KEY],
);
for (const message of batch.rows) {
  const body = JSON.stringify({ id:message.id, channel:message.channel, destination:message.destination, template:message.template, payload:message.payload });
  const signature = crypto.createHmac("sha256",process.env.NOTIFICATION_WEBHOOK_SECRET).update(body).digest("hex");
  try {
    const response = await fetch(process.env.NOTIFICATION_WEBHOOK_URL,{method:"POST",headers:{"content-type":"application/json","x-lostpets-signature":signature},body});
    if (!response.ok) throw new Error(`Provider returned ${response.status}`);
    await pool.query("UPDATE notification_outbox SET status='sent',sent_at=now(),last_error='' WHERE id=$1",[message.id]);
  } catch (error) {
    const terminal=message.attempts>=5;
    await pool.query("UPDATE notification_outbox SET status=$1,last_error=$2,available_at=now()+make_interval(mins=>$3) WHERE id=$4",[terminal?"suppressed":"failed",String(error.message).slice(0,500),Math.min(60,2**message.attempts),message.id]);
  }
}
console.log(JSON.stringify({ processed:batch.rowCount }));
await pool.end();
