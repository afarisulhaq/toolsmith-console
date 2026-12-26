-- Multi-user console: profile and role on users, Google identities, OAuth state,
-- and an owner for every instance. Same change as migrateMultiUser() in
-- server/index.ts. Instances that existed before belong to the first account,
-- which becomes the owner.
ALTER TABLE auth_users ADD COLUMN email TEXT;
ALTER TABLE auth_users ADD COLUMN display_name TEXT;
ALTER TABLE auth_users ADD COLUMN avatar_url TEXT;
ALTER TABLE auth_users ADD COLUMN role TEXT NOT NULL DEFAULT 'user';
ALTER TABLE instances ADD COLUMN owner_id TEXT REFERENCES auth_users(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS instances_owner_idx ON instances(owner_id, created_at);

CREATE TABLE IF NOT EXISTS auth_identities (
  provider TEXT NOT NULL,
  subject TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES auth_users(id) ON DELETE CASCADE,
  email TEXT,
  created_at TEXT NOT NULL,
  PRIMARY KEY (provider, subject)
);
CREATE UNIQUE INDEX IF NOT EXISTS auth_identities_user_idx ON auth_identities(provider, user_id);

CREATE TABLE IF NOT EXISTS auth_oauth_states (
  state_hash TEXT PRIMARY KEY,
  verifier TEXT NOT NULL,
  nonce TEXT NOT NULL,
  mode TEXT NOT NULL,
  user_id TEXT,
  expires_at INTEGER NOT NULL
);

UPDATE auth_users SET role = 'owner'
  WHERE id = (SELECT id FROM auth_users ORDER BY created_at LIMIT 1)
    AND NOT EXISTS (SELECT 1 FROM auth_users WHERE role = 'owner');
UPDATE instances SET owner_id = (SELECT id FROM auth_users WHERE role = 'owner' ORDER BY created_at LIMIT 1)
  WHERE owner_id IS NULL;
