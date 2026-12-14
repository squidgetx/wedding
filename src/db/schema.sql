CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- A party is a group of guests who share one invitation (couple, family, ...)
CREATE TABLE IF NOT EXISTS parties (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name         text NOT NULL,            -- internal label, e.g. "Irene & Jonathan"
  address      text,                     -- mailing address for the formal invitation
  comments     text,
  responded_at timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now()
);

-- Rename from the old "invitees" table (no-op on fresh databases)
DO $$
BEGIN
  IF to_regclass('public.invitees') IS NOT NULL AND to_regclass('public.guests') IS NULL THEN
    ALTER TABLE invitees RENAME TO guests;
    ALTER INDEX IF EXISTS invitees_party_idx RENAME TO guests_party_idx;
    ALTER SEQUENCE IF EXISTS invitees_id_seq RENAME TO guests_id_seq;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS guests (
  id       serial PRIMARY KEY,
  party_id uuid NOT NULL REFERENCES parties(id) ON DELETE CASCADE,
  name     text NOT NULL,
  -- NULL = no response yet
  rsvp     text CHECK (rsvp IN ('excited', 'declined'))
);

CREATE INDEX IF NOT EXISTS guests_party_idx ON guests(party_id);
