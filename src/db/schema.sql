-- A party is a group of guests who share one invitation (couple, family, ...)
CREATE TABLE IF NOT EXISTS parties (
  slug         text PRIMARY KEY,         -- short public code used in RSVP links (/<slug>)
  name         text NOT NULL,            -- internal label, e.g. "Irene & Jonathan"
  address      text,                     -- mailing address for the formal invitation
  comments     text,
  responded_at timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE parties ADD COLUMN IF NOT EXISTS is_test boolean NOT NULL DEFAULT false;
-- Skip the tdfw celebration after an "excited" RSVP.
ALTER TABLE parties ADD COLUMN IF NOT EXISTS notdfw boolean NOT NULL DEFAULT false;

-- Rename from the old "invitees" table (no-op on fresh databases)
DO $$
BEGIN
  IF to_regclass('public.invitees') IS NOT NULL AND to_regclass('public.guests') IS NULL THEN
    ALTER TABLE invitees RENAME TO guests;
    ALTER INDEX IF EXISTS invitees_party_idx RENAME TO guests_party_idx;
    ALTER SEQUENCE IF EXISTS invitees_id_seq RENAME TO guests_id_seq;
  END IF;
END $$;

-- Move from uuid party ids to slug as the primary key (no-op once done)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public' AND table_name = 'parties' AND column_name = 'id') THEN
    ALTER TABLE parties ADD COLUMN IF NOT EXISTS slug text;
    UPDATE parties SET slug = substr(md5(id::text), 1, 6) WHERE slug IS NULL;
    ALTER TABLE guests ADD COLUMN party_slug text;
    UPDATE guests g SET party_slug = p.slug FROM parties p WHERE p.id = g.party_id;
    ALTER TABLE guests ALTER COLUMN party_slug SET NOT NULL;
    ALTER TABLE guests DROP COLUMN party_id;
    ALTER TABLE parties DROP COLUMN id;
    DROP INDEX IF EXISTS parties_slug_idx;
    ALTER TABLE parties ADD PRIMARY KEY (slug);
    ALTER TABLE guests ADD CONSTRAINT guests_party_slug_fkey
      FOREIGN KEY (party_slug) REFERENCES parties(slug) ON UPDATE CASCADE ON DELETE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS guests (
  id         serial PRIMARY KEY,
  party_slug text NOT NULL REFERENCES parties(slug) ON UPDATE CASCADE ON DELETE CASCADE,
  name       text NOT NULL,
  -- NULL = no response yet
  rsvp       text CHECK (rsvp IN ('excited', 'declined'))
);

CREATE INDEX IF NOT EXISTS guests_party_idx ON guests(party_slug);

-- Test party, reachable at /test
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM parties WHERE slug = 'test') THEN
    INSERT INTO parties (slug, name, is_test) VALUES ('test', 'Test party', true);
    INSERT INTO guests (party_slug, name) VALUES ('test', 'Test Person'), ('test', 'Test Guest');
  END IF;
END $$;
