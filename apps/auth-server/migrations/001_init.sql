-- Initial schema and seed data.
-- Executable source of truth for the auth database.
-- IDs are UUIDs. Timestamps are timestamptz.

CREATE TABLE IF NOT EXISTS users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email         text,
  name          text NOT NULL DEFAULT '',
  password_hash text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  disabled_at   timestamptz
);

-- One account per email. Case-insensitive. Nullable email for OAuth-only users.
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_uniq
  ON users (lower(email)) WHERE email IS NOT NULL;

CREATE TABLE IF NOT EXISTS oauth_accounts (
  provider            text NOT NULL,
  provider_account_id text NOT NULL,
  user_id             uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at          timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (provider, provider_account_id)
);

CREATE INDEX IF NOT EXISTS oauth_accounts_user_idx ON oauth_accounts (user_id);

CREATE TABLE IF NOT EXISTS roles (
  name        text PRIMARY KEY,
  description text NOT NULL DEFAULT '',
  is_system   boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS permissions (
  key         text PRIMARY KEY,
  description text NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS user_roles (
  user_id    uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  role_name  text NOT NULL REFERENCES roles (name) ON DELETE RESTRICT,
  granted_by uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, role_name)
);

CREATE INDEX IF NOT EXISTS user_roles_role_idx ON user_roles (role_name);

CREATE TABLE IF NOT EXISTS role_permissions (
  role_name      text NOT NULL REFERENCES roles (name) ON DELETE CASCADE,
  permission_key text NOT NULL REFERENCES permissions (key) ON DELETE CASCADE,
  created_at     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (role_name, permission_key)
);

CREATE TABLE IF NOT EXISTS refresh_tokens (
  token_hash  char(64) PRIMARY KEY,
  user_id     uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  family_id   uuid NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL,
  revoked_at  timestamptz,
  replaced_by char(64) REFERENCES refresh_tokens (token_hash) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS refresh_tokens_user_family_idx
  ON refresh_tokens (user_id, family_id);
CREATE INDEX IF NOT EXISTS refresh_tokens_expiry_idx
  ON refresh_tokens (expires_at) WHERE revoked_at IS NULL;

CREATE TABLE IF NOT EXISTS schema_migrations (
  id         text PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
);

-- Seed: stable system roles.
INSERT INTO roles (name, description, is_system) VALUES
  ('user', 'Default role for new accounts', true),
  ('admin', 'Administrator. Grants every permission', true)
ON CONFLICT (name) DO NOTHING;

-- Seed: permission catalog from the auth permission set.
INSERT INTO permissions (key, description) VALUES
  ('workspace:read', 'Read workspace data'),
  ('workspace:write', 'Write workspace data'),
  ('agents:run', 'Run agents'),
  ('llm:call', 'Call LLM endpoints'),
  ('context:read', 'Read context connectors'),
  ('context:write', 'Write context connectors'),
  ('users:read', 'Read users'),
  ('users:write', 'Write users'),
  ('auth:admin', 'Administer auth and access')
ON CONFLICT (key) DO NOTHING;

-- Seed: default grants.
INSERT INTO role_permissions (role_name, permission_key)
SELECT 'user', key FROM permissions
WHERE key IN ('workspace:read','workspace:write','agents:run','llm:call','context:read','context:write')
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_name, permission_key)
SELECT 'admin', key FROM permissions
ON CONFLICT DO NOTHING;
