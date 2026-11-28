import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const SCHEMA = `
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;

CREATE TABLE IF NOT EXISTS devices (
  jkt TEXT PRIMARY KEY,
  label TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS purchases (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL CHECK (provider IN ('hotmart')),
  external_reference TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('manually_verified')),
  verified_at INTEGER NOT NULL,
  verified_by TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  UNIQUE(provider, external_reference)
);

CREATE TABLE IF NOT EXISTS licenses (
  id TEXT PRIMARY KEY,
  plan TEXT NOT NULL CHECK (plan IN ('P30D', 'P90D', 'P180D', 'P365D', 'LIFETIME')),
  device_jkt TEXT NOT NULL REFERENCES devices(jkt),
  status TEXT NOT NULL CHECK (status IN ('issued', 'activated', 'transferred', 'revoked', 'expired')),
  issued_at INTEGER NOT NULL,
  not_before INTEGER NOT NULL,
  expires_at INTEGER,
  signed_token TEXT NOT NULL,
  purchase_id TEXT REFERENCES purchases(id),
  parent_license_id TEXT REFERENCES licenses(id),
  activation_reported_at INTEGER,
  activation_received_at INTEGER,
  activation_note TEXT NOT NULL DEFAULT '',
  created_by TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS one_current_license_per_device
  ON licenses(device_jkt) WHERE status IN ('issued', 'activated');
CREATE INDEX IF NOT EXISTS licenses_by_created_at ON licenses(created_at DESC);

CREATE TABLE IF NOT EXISTS license_events (
  id TEXT PRIMARY KEY,
  license_id TEXT NOT NULL REFERENCES licenses(id),
  event_type TEXT NOT NULL,
  event_at INTEGER NOT NULL,
  actor TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  metadata_json TEXT NOT NULL DEFAULT '{}'
);
CREATE UNIQUE INDEX IF NOT EXISTS one_expiry_event_per_license
  ON license_events(license_id) WHERE event_type = 'license_expired';
`;

export function openDatabase(databasePath) {
  if (databasePath !== ':memory:') {
    fs.mkdirSync(path.dirname(databasePath), { recursive: true });
  }
  const db = new DatabaseSync(databasePath);
  db.exec(SCHEMA);
  const licenseColumns = db.prepare('PRAGMA table_info(licenses)').all();
  if (!licenseColumns.some((column) => column.name === 'activation_received_at')) {
    db.exec('ALTER TABLE licenses ADD COLUMN activation_received_at INTEGER');
  }
  if (databasePath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }
  return db;
}
