CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- A party is a group of invitees who share one invitation (couple, family, ...)
CREATE TABLE IF NOT EXISTS parties (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name         text NOT NULL,            -- internal label, e.g. "Irene & Jonathan"
  address      text,                     -- mailing address for the formal invitation
  comments     text,
  responded_at timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS invitees (
  id       serial PRIMARY KEY,
  party_id uuid NOT NULL REFERENCES parties(id) ON DELETE CASCADE,
  name     text NOT NULL,
  -- NULL = no response yet
  rsvp     text CHECK (rsvp IN ('excited', 'declined'))
);

CREATE INDEX IF NOT EXISTS invitees_party_idx ON invitees(party_id);
