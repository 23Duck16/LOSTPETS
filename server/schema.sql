CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TABLE IF NOT EXISTS organizations (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL, kind text NOT NULL, verified boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS users (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL, email text NOT NULL UNIQUE, password_hash text NOT NULL, role text NOT NULL, organization_id uuid REFERENCES organizations(id), created_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified_at timestamptz;
ALTER TABLE users ADD COLUMN IF NOT EXISTS session_version integer NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS mfa_enabled boolean NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS mfa_secret_ciphertext bytea;

CREATE TABLE IF NOT EXISTS mfa_recovery_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash text NOT NULL UNIQUE,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS mfa_recovery_codes_user_idx ON mfa_recovery_codes(user_id) WHERE used_at IS NULL;

CREATE TABLE IF NOT EXISTS account_action_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose text NOT NULL CHECK (purpose IN ('verify_email','reset_password')),
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS account_action_tokens_lookup_idx ON account_action_tokens(token_hash,purpose,expires_at);

CREATE TABLE IF NOT EXISTS notification_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel text NOT NULL CHECK (channel IN ('email','sms')),
  destination_ciphertext bytea NOT NULL,
  template text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','processing','sent','failed','suppressed')),
  attempts integer NOT NULL DEFAULT 0,
  available_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  last_error text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS notification_outbox_pending_idx ON notification_outbox(status,available_at);

CREATE TABLE IF NOT EXISTS security_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  event_type text NOT NULL,
  outcome text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS security_audit_user_idx ON security_audit(user_id,created_at DESC);
CREATE TABLE IF NOT EXISTS cases (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL REFERENCES users(id), organization_id uuid REFERENCES organizations(id), pet_name text NOT NULL, species text NOT NULL, breed text NOT NULL DEFAULT '', color text NOT NULL DEFAULT '', microchip text, city text NOT NULL, notes text NOT NULL DEFAULT '', status text NOT NULL DEFAULT 'lost', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), CONSTRAINT valid_case_status CHECK (status IN ('lost','found','in_care','contact_in_progress','reunited','closed')));
CREATE INDEX IF NOT EXISTS cases_microchip_idx ON cases(microchip) WHERE microchip IS NOT NULL;
CREATE INDEX IF NOT EXISTS cases_owner_idx ON cases(owner_id,updated_at DESC);
CREATE TABLE IF NOT EXISTS case_events (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), case_id uuid NOT NULL REFERENCES cases(id), type text NOT NULL, actor_user_id uuid REFERENCES users(id), organization_id uuid REFERENCES organizations(id), visibility text NOT NULL DEFAULT 'partner', payload jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS case_events_case_idx ON case_events(case_id,created_at DESC);
CREATE TABLE IF NOT EXISTS partner_events (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), external_event_id uuid NOT NULL UNIQUE, case_id uuid NOT NULL REFERENCES cases(id), organization_id uuid REFERENCES organizations(id), type text NOT NULL, occurred_at timestamptz NOT NULL, payload jsonb NOT NULL, received_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS sightings (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), case_id uuid NOT NULL REFERENCES cases(id), reporter_id uuid REFERENCES users(id), city text NOT NULL, notes text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS messages (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), case_id uuid NOT NULL REFERENCES cases(id), author_id uuid NOT NULL REFERENCES users(id), body text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS case_participants (case_id uuid NOT NULL REFERENCES cases(id), organization_id uuid NOT NULL REFERENCES organizations(id), access_reason text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (case_id,organization_id));
CREATE INDEX IF NOT EXISTS case_participants_org_idx ON case_participants(organization_id,case_id);
CREATE TABLE IF NOT EXISTS public_contact_requests (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), case_id uuid NOT NULL REFERENCES cases(id), contact_name text NOT NULL, contact_method text NOT NULL, message text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE cases ADD COLUMN IF NOT EXISTS public_visible boolean NOT NULL DEFAULT false;
ALTER TABLE cases ADD COLUMN IF NOT EXISTS public_reference text UNIQUE;
ALTER TABLE cases ADD COLUMN IF NOT EXISTS public_photo_url text;
ALTER TABLE cases ADD COLUMN IF NOT EXISTS public_video_url text;
ALTER TABLE cases ADD COLUMN IF NOT EXISTS public_location text;
ALTER TABLE cases ADD COLUMN IF NOT EXISTS public_postal_code text;
ALTER TABLE cases ADD COLUMN IF NOT EXISTS public_latitude double precision;
ALTER TABLE cases ADD COLUMN IF NOT EXISTS public_longitude double precision;
CREATE OR REPLACE FUNCTION sync_public_case_location_from_partner_event() RETURNS trigger AS $$
BEGIN
  IF (NEW.payload ? 'publicLatitude') <> (NEW.payload ? 'publicLongitude') THEN
    RAISE EXCEPTION 'Public map coordinates require both latitude and longitude';
  END IF;
  IF NEW.payload ? 'publicLatitude' THEN
    IF NOT (
      ((NEW.payload->>'publicLatitude')::double precision BETWEEN 24.3 AND 49.5 AND (NEW.payload->>'publicLongitude')::double precision BETWEEN -125.1 AND -66.8) OR
      ((NEW.payload->>'publicLatitude')::double precision BETWEEN 51.1 AND 71.7 AND (NEW.payload->>'publicLongitude')::double precision BETWEEN -179.9 AND -129.0) OR
      ((NEW.payload->>'publicLatitude')::double precision BETWEEN 18.7 AND 22.5 AND (NEW.payload->>'publicLongitude')::double precision BETWEEN -160.6 AND -154.5) OR
      ((NEW.payload->>'publicLatitude')::double precision BETWEEN 17.8 AND 18.6 AND (NEW.payload->>'publicLongitude')::double precision BETWEEN -67.5 AND -65.1)
    ) THEN
      RAISE EXCEPTION 'Public map coordinates must be inside United States operating bounds';
    END IF;
  END IF;
  IF NEW.payload ? 'publicPostalCode' OR NEW.payload ? 'publicLatitude' OR NEW.payload ? 'publicLongitude' THEN
    UPDATE cases SET
      public_postal_code = COALESCE(NULLIF(NEW.payload->>'publicPostalCode',''), public_postal_code),
      public_latitude = COALESCE(NULLIF(NEW.payload->>'publicLatitude','')::double precision, public_latitude),
      public_longitude = COALESCE(NULLIF(NEW.payload->>'publicLongitude','')::double precision, public_longitude)
    WHERE id = NEW.case_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS partner_event_public_location_sync ON partner_events;
CREATE TRIGGER partner_event_public_location_sync AFTER INSERT ON partner_events FOR EACH ROW EXECUTE FUNCTION sync_public_case_location_from_partner_event();
ALTER TABLE cases ADD COLUMN IF NOT EXISTS holding_type text;
ALTER TABLE cases ADD COLUMN IF NOT EXISTS holding_label text;
DO $$ BEGIN
  ALTER TABLE cases ADD CONSTRAINT valid_holding_type CHECK (holding_type IS NULL OR holding_type IN ('shelter','veterinarian','finder'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Community expansion domains are intentionally isolated from recovery cases.
-- None of these tables has a case_id, owner_id, sighting_id, or message_id.
CREATE TABLE IF NOT EXISTS organization_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id),
  status text NOT NULL DEFAULT 'pending',
  nonprofit_status boolean NOT NULL DEFAULT false,
  ein_ciphertext bytea,
  website_url text,
  phone_confirmed boolean NOT NULL DEFAULT false,
  reviewed_by uuid REFERENCES users(id),
  reviewed_at timestamptz,
  review_notes text NOT NULL DEFAULT '',
  next_review_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT valid_organization_verification_status CHECK (status IN ('pending','verified','needs_changes','rejected','expired'))
);
CREATE INDEX IF NOT EXISTS organization_verifications_queue_idx ON organization_verifications(status,created_at DESC);

CREATE TABLE IF NOT EXISTS event_categories (
  id text PRIMARY KEY,
  label text NOT NULL UNIQUE,
  active boolean NOT NULL DEFAULT true
);
INSERT INTO event_categories (id,label) VALUES
  ('adoption','Adoption'),('spay_neuter','Spay / Neuter'),('microchipping','Microchipping'),
  ('supply_drive','Supply Drive'),('foster_volunteer','Foster / Volunteer'),
  ('preparedness','Emergency Preparedness'),('training','Free Training'),('vaccination','Vaccination')
ON CONFLICT (id) DO UPDATE SET label=EXCLUDED.label;

CREATE TABLE IF NOT EXISTS community_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 100),
  description text NOT NULL CHECK (char_length(description) BETWEEN 10 AND 500),
  category text NOT NULL REFERENCES event_categories(id),
  event_date timestamptz NOT NULL,
  event_end_date timestamptz NOT NULL,
  location_name text NOT NULL,
  location_area text NOT NULL,
  address_street text NOT NULL DEFAULT '',
  city text NOT NULL,
  county text NOT NULL,
  state_code char(2) NOT NULL,
  organizer_id uuid NOT NULL REFERENCES organizations(id),
  organizer_name text NOT NULL,
  organizer_contact_ciphertext bytea,
  event_url text,
  is_free boolean NOT NULL DEFAULT true,
  cost text NOT NULL DEFAULT 'Free',
  capacity integer CHECK (capacity IS NULL OR capacity > 0),
  registration_required boolean NOT NULL DEFAULT false,
  registration_link text,
  image_url text,
  tags text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'draft',
  submitted_by uuid REFERENCES users(id),
  reviewed_by uuid REFERENCES users(id),
  review_notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz,
  CONSTRAINT valid_community_event_dates CHECK (event_end_date >= event_date),
  CONSTRAINT valid_community_event_status CHECK (status IN ('draft','pending','published','needs_changes','rejected','archived'))
);
CREATE INDEX IF NOT EXISTS community_events_public_idx ON community_events(status,event_date);
CREATE INDEX IF NOT EXISTS community_events_area_idx ON community_events(state_code,county,city,event_date);
CREATE INDEX IF NOT EXISTS community_events_search_idx ON community_events USING gin(to_tsvector('english',title || ' ' || description || ' ' || organizer_name));

CREATE TABLE IF NOT EXISTS resource_categories (
  id text PRIMARY KEY,
  label text NOT NULL UNIQUE,
  active boolean NOT NULL DEFAULT true
);
INSERT INTO resource_categories (id,label) VALUES
  ('food_bank','Pet Food Banks'),('supply_program','Supply Programs'),('supply_drive','Supply Drives'),
  ('donation_network','Donation Networks'),('microchipping','Microchipping'),
  ('emergency_aid','Emergency Assistance'),('veterinary_care','Veterinary Care')
ON CONFLICT (id) DO UPDATE SET label=EXCLUDED.label;

CREATE TABLE IF NOT EXISTS pet_resources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  resource_type text NOT NULL REFERENCES resource_categories(id),
  name text NOT NULL CHECK (char_length(name) BETWEEN 3 AND 160),
  description text NOT NULL CHECK (char_length(description) BETWEEN 10 AND 1200),
  organization_id uuid NOT NULL REFERENCES organizations(id),
  organization_name text NOT NULL,
  nonprofit_status boolean NOT NULL DEFAULT false,
  location_area text NOT NULL,
  address_street text NOT NULL DEFAULT '',
  city text NOT NULL,
  county text NOT NULL,
  state_code char(2) NOT NULL,
  latitude double precision,
  longitude double precision,
  contact_phone_ciphertext bytea,
  contact_email_ciphertext bytea,
  website_url text,
  social_media jsonb NOT NULL DEFAULT '{}',
  operations jsonb NOT NULL DEFAULT '{}',
  eligibility jsonb NOT NULL DEFAULT '{}',
  offerings jsonb NOT NULL DEFAULT '{}',
  cost jsonb NOT NULL DEFAULT '{}',
  capacity text NOT NULL DEFAULT '',
  languages_served text[] NOT NULL DEFAULT '{}',
  accessibility jsonb NOT NULL DEFAULT '{}',
  image_url text,
  status text NOT NULL DEFAULT 'pending_verification',
  submitted_by uuid REFERENCES users(id),
  verified_by_admin uuid REFERENCES users(id),
  verified_date timestamptz,
  next_verification_date timestamptz,
  review_notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT valid_resource_coordinates CHECK ((latitude IS NULL) = (longitude IS NULL)),
  CONSTRAINT valid_pet_resource_status CHECK (status IN ('pending_verification','verified','needs_changes','rejected','inactive'))
);
CREATE INDEX IF NOT EXISTS pet_resources_public_idx ON pet_resources(status,resource_type,state_code,county,city);
CREATE INDEX IF NOT EXISTS pet_resources_search_idx ON pet_resources USING gin(to_tsvector('english',name || ' ' || description || ' ' || organization_name));

CREATE TABLE IF NOT EXISTS event_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), event_id uuid NOT NULL REFERENCES community_events(id),
  submitted_by uuid NOT NULL REFERENCES users(id), payload jsonb NOT NULL,
  decision text NOT NULL DEFAULT 'pending', decision_notes text NOT NULL DEFAULT '',
  decided_by uuid REFERENCES users(id), decided_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT valid_event_submission_decision CHECK (decision IN ('pending','approved','needs_changes','rejected'))
);
CREATE TABLE IF NOT EXISTS resource_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), resource_id uuid NOT NULL REFERENCES pet_resources(id),
  submitted_by uuid NOT NULL REFERENCES users(id), payload jsonb NOT NULL,
  decision text NOT NULL DEFAULT 'pending', decision_notes text NOT NULL DEFAULT '',
  decided_by uuid REFERENCES users(id), decided_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT valid_resource_submission_decision CHECK (decision IN ('pending','approved','needs_changes','rejected'))
);

CREATE TABLE IF NOT EXISTS advertiser_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  advertiser_name text NOT NULL,
  category text NOT NULL,
  local_area text NOT NULL,
  headline text NOT NULL CHECK (char_length(headline) BETWEEN 3 AND 100),
  body text NOT NULL CHECK (char_length(body) BETWEEN 3 AND 240),
  image_url text,
  landing_url text NOT NULL,
  placement text[] NOT NULL DEFAULT '{}',
  monthly_rate_cents integer NOT NULL CHECK (monthly_rate_cents >= 0),
  rotation_weight integer NOT NULL DEFAULT 1 CHECK (rotation_weight = 1),
  creative_width integer NOT NULL,
  creative_height integer NOT NULL,
  creative_bytes integer NOT NULL CHECK (creative_bytes <= 102400),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  compliance jsonb NOT NULL DEFAULT '{}',
  impressions_total bigint NOT NULL DEFAULT 0,
  clicks_total bigint NOT NULL DEFAULT 0,
  reviewed_by uuid REFERENCES users(id),
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT valid_advertiser_category CHECK (category IN ('veterinary_clinic','pet_supply_store','dog_training','grooming_boarding','pet_insurance_education')),
  CONSTRAINT valid_ad_dimensions CHECK ((creative_width=300 AND creative_height IN (250,600))),
  CONSTRAINT valid_campaign_dates CHECK (ends_at > starts_at),
  CONSTRAINT valid_campaign_status CHECK (status IN ('pending','approved','needs_changes','rejected','active','paused','ended'))
);
CREATE INDEX IF NOT EXISTS advertiser_campaigns_active_idx ON advertiser_campaigns(status,starts_at,ends_at);
ALTER TABLE advertiser_campaigns ADD COLUMN IF NOT EXISTS owner_user_id uuid REFERENCES users(id);
ALTER TABLE advertiser_campaigns ADD COLUMN IF NOT EXISTS stripe_customer_id text;
ALTER TABLE advertiser_campaigns ADD COLUMN IF NOT EXISTS stripe_subscription_id text UNIQUE;
ALTER TABLE advertiser_campaigns ADD COLUMN IF NOT EXISTS billing_status text NOT NULL DEFAULT 'not_started';
DO $$ BEGIN
  ALTER TABLE advertiser_campaigns ADD CONSTRAINT valid_campaign_billing_status CHECK (billing_status IN ('not_started','checkout_pending','active','past_due','canceled'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS stripe_webhook_events (
  event_id text PRIMARY KEY,
  event_type text NOT NULL,
  processed_at timestamptz NOT NULL DEFAULT now()
);

-- Aggregate-only counters: no IP address, user id, session id, case id, or device id.
CREATE TABLE IF NOT EXISTS community_aggregate_metrics (
  metric_date date NOT NULL,
  content_type text NOT NULL,
  content_id uuid NOT NULL,
  metric text NOT NULL,
  total bigint NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL,
  PRIMARY KEY (metric_date,content_type,content_id,metric),
  CONSTRAINT valid_community_metric CHECK (metric IN ('view','click'))
);

CREATE TABLE IF NOT EXISTS community_alert_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel text NOT NULL,
  destination_hash text NOT NULL,
  destination_ciphertext bytea NOT NULL,
  category text,
  location_area text,
  consented_at timestamptz NOT NULL DEFAULT now(),
  unsubscribed_at timestamptz,
  CONSTRAINT valid_alert_channel CHECK (channel IN ('email','sms')),
  UNIQUE (channel,destination_hash,category,location_area)
);

CREATE TABLE IF NOT EXISTS community_moderation_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type text NOT NULL,
  entity_id uuid NOT NULL,
  action text NOT NULL,
  actor_user_id uuid NOT NULL REFERENCES users(id),
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT valid_community_audit_entity CHECK (entity_type IN ('event','resource','organization','campaign'))
);
CREATE INDEX IF NOT EXISTS community_moderation_audit_entity_idx ON community_moderation_audit(entity_type,entity_id,created_at DESC);

CREATE TABLE IF NOT EXISTS jurisdictions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  state_code char(2) NOT NULL,
  state_name text NOT NULL,
  county_name text NOT NULL DEFAULT '',
  fips_code text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (state_code,county_name)
);
CREATE INDEX IF NOT EXISTS jurisdictions_state_county_idx ON jurisdictions(state_code,county_name);
INSERT INTO jurisdictions (state_code,state_name,county_name) VALUES
('AL','Alabama',''),('AK','Alaska',''),('AZ','Arizona',''),('AR','Arkansas',''),('CA','California',''),
('CO','Colorado',''),('CT','Connecticut',''),('DE','Delaware',''),('DC','District of Columbia',''),('FL','Florida',''),
('GA','Georgia',''),('HI','Hawaii',''),('ID','Idaho',''),('IL','Illinois',''),('IN','Indiana',''),
('IA','Iowa',''),('KS','Kansas',''),('KY','Kentucky',''),('LA','Louisiana',''),('ME','Maine',''),
('MD','Maryland',''),('MA','Massachusetts',''),('MI','Michigan',''),('MN','Minnesota',''),('MS','Mississippi',''),
('MO','Missouri',''),('MT','Montana',''),('NE','Nebraska',''),('NV','Nevada',''),('NH','New Hampshire',''),
('NJ','New Jersey',''),('NM','New Mexico',''),('NY','New York',''),('NC','North Carolina',''),('ND','North Dakota',''),
('OH','Ohio',''),('OK','Oklahoma',''),('OR','Oregon',''),('PA','Pennsylvania',''),('RI','Rhode Island',''),
('SC','South Carolina',''),('SD','South Dakota',''),('TN','Tennessee',''),('TX','Texas',''),('UT','Utah',''),
('VT','Vermont',''),('VA','Virginia',''),('WA','Washington',''),('WV','West Virginia',''),('WI','Wisconsin',''),('WY','Wyoming','')
ON CONFLICT (state_code,county_name) DO UPDATE SET state_name=EXCLUDED.state_name,active=true;

CREATE TABLE IF NOT EXISTS content_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  source_type text NOT NULL CHECK (source_type IN ('government','nonprofit','shelter','veterinary_partner','manual')),
  base_url text,
  jurisdiction_id uuid REFERENCES jurisdictions(id),
  terms_reviewed_at timestamptz,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS content_import_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id uuid NOT NULL REFERENCES content_sources(id),
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','needs_review','completed','failed')),
  records_seen integer NOT NULL DEFAULT 0,
  records_created integer NOT NULL DEFAULT 0,
  records_updated integer NOT NULL DEFAULT 0,
  records_rejected integer NOT NULL DEFAULT 0,
  error_summary text NOT NULL DEFAULT '',
  started_at timestamptz,
  completed_at timestamptz,
  created_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS content_source_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id uuid NOT NULL REFERENCES content_sources(id),
  external_id text NOT NULL,
  entity_type text NOT NULL CHECK (entity_type IN ('event','resource','organization')),
  entity_id uuid,
  source_url text,
  checksum text NOT NULL,
  raw_payload jsonb NOT NULL,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (source_id,external_id,entity_type)
);
CREATE INDEX IF NOT EXISTS content_source_records_checksum_idx ON content_source_records(checksum);

CREATE TABLE IF NOT EXISTS moderation_appeals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type text NOT NULL CHECK (entity_type IN ('event','resource','organization','campaign')),
  entity_id uuid NOT NULL,
  appellant_user_id uuid NOT NULL REFERENCES users(id),
  reason text NOT NULL CHECK (char_length(reason) BETWEEN 20 AND 2000),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','under_review','upheld','overturned','withdrawn')),
  assigned_admin_id uuid REFERENCES users(id),
  decision_notes text NOT NULL DEFAULT '',
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS moderation_appeals_queue_idx ON moderation_appeals(status,created_at);

CREATE OR REPLACE FUNCTION purge_expired_community_metrics() RETURNS bigint AS $$
DECLARE deleted_count bigint;
BEGIN
  DELETE FROM community_aggregate_metrics WHERE expires_at <= now();
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;
