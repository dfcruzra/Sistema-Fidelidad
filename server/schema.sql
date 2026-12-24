CREATE TABLE IF NOT EXISTS studio(id int PRIMARY KEY CHECK(id=1), config jsonb NOT NULL, revision int NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS members(
 id uuid PRIMARY KEY, name text NOT NULL, email text NOT NULL UNIQUE, password text NOT NULL,
 admin boolean NOT NULL DEFAULT false, code text UNIQUE NOT NULL, sponsor uuid REFERENCES members,
 balance int NOT NULL DEFAULT 0 CHECK(balance>=0), consent_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS sessions(hash text PRIMARY KEY, member uuid NOT NULL REFERENCES members, expires bigint NOT NULL);
CREATE TABLE IF NOT EXISTS limits(key text PRIMARY KEY, count int NOT NULL, expires bigint NOT NULL);
CREATE TABLE IF NOT EXISTS bookings(
 id uuid PRIMARY KEY, member uuid NOT NULL REFERENCES members, service text NOT NULL, price int NOT NULL,
 starts bigint NOT NULL, ends bigint NOT NULL, status text NOT NULL CHECK(status IN ('pending','confirmed','cancelled','completed','expired')),
 hold bigint NOT NULL, ticket text UNIQUE, nonce text, until_ms bigint, attempts int NOT NULL DEFAULT 0, issues int NOT NULL DEFAULT 0,
 CHECK(ends>starts));
CREATE INDEX IF NOT EXISTS schedule ON bookings(starts,status);
CREATE INDEX IF NOT EXISTS owner_bookings ON bookings(member,starts);
CREATE TABLE IF NOT EXISTS ledger(id uuid PRIMARY KEY, member uuid NOT NULL REFERENCES members, booking uuid REFERENCES bookings,
 actor uuid NOT NULL REFERENCES members, kind text NOT NULL, delta int NOT NULL, balance int NOT NULL, created timestamptz DEFAULT now(), UNIQUE(booking,kind));
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS barber text NOT NULL DEFAULT 'b1', ADD COLUMN IF NOT EXISTS barber_name text NOT NULL DEFAULT 'Barbero 1';
