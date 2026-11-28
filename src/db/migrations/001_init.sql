-- Schema inicial da Catraca.

CREATE TABLE IF NOT EXISTS users (
  id            text PRIMARY KEY,
  role          text NOT NULL CHECK (role IN ('organizer', 'participant')),
  name          text NOT NULL,
  email         text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS partner_keys (
  key        text PRIMARY KEY,
  name       text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS events (
  id           text PRIMARY KEY,
  organizer_id text NOT NULL REFERENCES users(id),
  name         text NOT NULL,
  starts_at    timestamptz NOT NULL,
  location     text NOT NULL,
  capacity     integer NOT NULL CHECK (capacity >= 1),
  price_cents  integer NOT NULL CHECK (price_cents > 0),
  status       text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'cancelled')),
  created_at   timestamptz NOT NULL DEFAULT now(),
  cancelled_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_events_organizer ON events(organizer_id);

-- Um ingresso por compra. price_cents guarda o preço vigente no momento da compra (R03/R12).
CREATE TABLE IF NOT EXISTS tickets (
  id            text PRIMARY KEY,
  event_id      text NOT NULL REFERENCES events(id),
  code          text NOT NULL UNIQUE,
  buyer_user_id text REFERENCES users(id),   -- null para compras pela API de parceiros
  buyer_email   text,
  channel       text NOT NULL CHECK (channel IN ('web', 'partner')),
  status        text NOT NULL CHECK (status IN ('pending', 'confirmed', 'declined', 'cancelled', 'refunded')),
  price_cents   integer NOT NULL,
  card_number   text NOT NULL,
  checked_in    boolean NOT NULL DEFAULT false,
  created_at    timestamptz NOT NULL DEFAULT now(),
  resolved_at   timestamptz,                 -- quando o gateway respondeu
  checked_in_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_tickets_event ON tickets(event_id);
CREATE INDEX IF NOT EXISTS idx_tickets_event_status ON tickets(event_id, status);
