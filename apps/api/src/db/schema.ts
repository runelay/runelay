import { SQL_NOW } from "@/shared/constants/sql.constants";

export const AUDIT_RETENTION_INDEX =
  "CREATE INDEX IF NOT EXISTS audit_events_organization_created ON audit_events (organization_id, created_at)";

export const MIGRATIONS = [
  `CREATE TABLE sources (
    organization_id TEXT NOT NULL,
    name TEXT NOT NULL,
    config TEXT NOT NULL,
    oauth TEXT NOT NULL,
    url_hash TEXT,
    status TEXT NOT NULL DEFAULT 'idle',
    error TEXT,
    tool_count INTEGER NOT NULL DEFAULT 0,
    enabled INTEGER NOT NULL DEFAULT 1,
    connected_at TEXT,
    updated_at TEXT NOT NULL DEFAULT (${SQL_NOW}),
    PRIMARY KEY (organization_id, name)
  )`,
  "CREATE INDEX sources_url_hash ON sources (organization_id, url_hash)",
  `CREATE TABLE tool_calls (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id TEXT NOT NULL,
    api_key_id TEXT,
    source TEXT NOT NULL,
    tool TEXT NOT NULL,
    ok INTEGER NOT NULL,
    duration_ms INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (${SQL_NOW})
  )`,
  "CREATE INDEX tool_calls_organization_created ON tool_calls (organization_id, created_at)",
  `CREATE TABLE memories (
    organization_id TEXT NOT NULL,
    slug TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    type TEXT NOT NULL,
    body TEXT NOT NULL,
    pinned INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (${SQL_NOW}),
    updated_at TEXT NOT NULL DEFAULT (${SQL_NOW}),
    PRIMARY KEY (organization_id, slug)
  )`,
  "CREATE INDEX memories_organization_updated ON memories (organization_id, updated_at)",
  `CREATE TABLE memory_versions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id TEXT NOT NULL,
    slug TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (${SQL_NOW})
  )`,
  "CREATE INDEX memory_versions_slug ON memory_versions (organization_id, slug, id)",
  `CREATE TABLE memory_links (
    organization_id TEXT NOT NULL,
    from_slug TEXT NOT NULL,
    to_slug TEXT NOT NULL,
    PRIMARY KEY (organization_id, from_slug, to_slug)
  )`,
  "CREATE INDEX memory_links_to ON memory_links (organization_id, to_slug)",
  `CREATE VIRTUAL TABLE memories_fts USING fts5(
    slug, name, description, body, organization_id UNINDEXED,
    tokenize = 'unicode61 remove_diacritics 2'
  )`,
  `CREATE TABLE skills (
    organization_id TEXT NOT NULL,
    slug TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    body TEXT NOT NULL,
    enabled INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (${SQL_NOW}),
    updated_at TEXT NOT NULL DEFAULT (${SQL_NOW}),
    PRIMARY KEY (organization_id, slug)
  )`,
  `CREATE TABLE skill_files (
    organization_id TEXT NOT NULL,
    skill_slug TEXT NOT NULL,
    path TEXT NOT NULL,
    content TEXT NOT NULL,
    size INTEGER NOT NULL,
    PRIMARY KEY (organization_id, skill_slug, path)
  )`,
  `CREATE VIRTUAL TABLE skills_fts USING fts5(
    slug, name, description, body, organization_id UNINDEXED,
    tokenize = 'unicode61 remove_diacritics 2'
  )`,
  `CREATE TABLE IF NOT EXISTS api_key_secrets (
    key_id TEXT PRIMARY KEY,
    organization_id TEXT NOT NULL,
    sealed TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS audit_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id TEXT NOT NULL,
    api_key_id TEXT,
    method TEXT NOT NULL,
    path TEXT NOT NULL,
    status INTEGER NOT NULL,
    ip TEXT,
    created_at TEXT NOT NULL DEFAULT (${SQL_NOW})
  )`,
  "CREATE INDEX IF NOT EXISTS audit_events_key_created ON audit_events (api_key_id, created_at)",
  "CREATE INDEX IF NOT EXISTS tool_calls_key_created ON tool_calls (api_key_id, created_at)",
  `CREATE TABLE IF NOT EXISTS cli_auth_requests (
    code TEXT PRIMARY KEY,
    poll_token_hash TEXT NOT NULL UNIQUE,
    device TEXT NOT NULL,
    organization_id TEXT,
    api_key TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (${SQL_NOW})
  )`,
  "CREATE INDEX IF NOT EXISTS cli_auth_requests_expires ON cli_auth_requests (expires_at)",
  `CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (${SQL_NOW})
  )`,
  "ALTER TABLE sources ADD COLUMN owner_user_id TEXT",
  "ALTER TABLE memories ADD COLUMN owner_user_id TEXT",
  "ALTER TABLE skills ADD COLUMN owner_user_id TEXT",
  `CREATE TABLE IF NOT EXISTS source_context (
    organization_id TEXT NOT NULL,
    source_name TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('memory', 'skill')),
    slug TEXT NOT NULL,
    PRIMARY KEY (organization_id, source_name, kind, slug)
  )`,
  "CREATE INDEX IF NOT EXISTS source_context_slug ON source_context (organization_id, kind, slug)",
  `CREATE TABLE IF NOT EXISTS api_key_owners (
    key_id TEXT PRIMARY KEY,
    organization_id TEXT NOT NULL,
    user_id TEXT NOT NULL
  )`,
  "CREATE INDEX IF NOT EXISTS api_key_owners_user ON api_key_owners (organization_id, user_id)",
  `CREATE TABLE IF NOT EXISTS organization_invites (
    id TEXT PRIMARY KEY,
    token_hash TEXT NOT NULL UNIQUE,
    organization_id TEXT NOT NULL,
    role TEXT NOT NULL,
    created_by TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    revoked_at TEXT,
    created_at TEXT NOT NULL DEFAULT (${SQL_NOW})
  )`,
  "CREATE INDEX IF NOT EXISTS organization_invites_organization ON organization_invites (organization_id, expires_at)",
  `CREATE TABLE IF NOT EXISTS memory_folders (
    organization_id TEXT NOT NULL,
    id TEXT NOT NULL,
    name TEXT NOT NULL,
    color TEXT NOT NULL,
    parent_id TEXT,
    position INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (${SQL_NOW}),
    updated_at TEXT NOT NULL DEFAULT (${SQL_NOW}),
    PRIMARY KEY (organization_id, id)
  )`,
  "CREATE UNIQUE INDEX IF NOT EXISTS memory_folders_name ON memory_folders (organization_id, COALESCE(parent_id, ''), name COLLATE NOCASE)",
  "ALTER TABLE memories ADD COLUMN folder_id TEXT",
  "CREATE INDEX IF NOT EXISTS memories_folder ON memories (organization_id, folder_id)",
  `CREATE TABLE IF NOT EXISTS organization_roles (
    organization_id TEXT NOT NULL,
    id TEXT NOT NULL,
    name TEXT NOT NULL,
    permissions TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (${SQL_NOW}),
    updated_at TEXT NOT NULL DEFAULT (${SQL_NOW}),
    PRIMARY KEY (organization_id, id)
  )`,
  "CREATE UNIQUE INDEX IF NOT EXISTS organization_roles_name ON organization_roles (organization_id, name COLLATE NOCASE)",
  "ALTER TABLE organization_roles ADD COLUMN icon TEXT NOT NULL DEFAULT 'shield'",
  "ALTER TABLE organization_roles ADD COLUMN color TEXT NOT NULL DEFAULT 'blue'",
  "ALTER TABLE organization_invites ADD COLUMN label TEXT",
  "DROP TABLE IF EXISTS api_key_secrets",
  "ALTER TABLE organization_invites ADD COLUMN email TEXT",
  "ALTER TABLE cli_auth_requests ADD COLUMN ip TEXT",
  "ALTER TABLE cli_auth_requests ADD COLUMN user_agent TEXT",
  `CREATE TABLE IF NOT EXISTS user_secrets (
    organization_id TEXT NOT NULL,
    id TEXT NOT NULL,
    name TEXT NOT NULL,
    sealed TEXT NOT NULL,
    owner_id TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (${SQL_NOW}),
    updated_at TEXT NOT NULL DEFAULT (${SQL_NOW}),
    PRIMARY KEY (organization_id, id)
  )`,
  "CREATE UNIQUE INDEX IF NOT EXISTS user_secrets_name ON user_secrets (organization_id, owner_id, name)",
  `CREATE TABLE IF NOT EXISTS user_secret_grants (
    organization_id TEXT NOT NULL,
    secret_id TEXT NOT NULL,
    api_key_id TEXT NOT NULL,
    PRIMARY KEY (organization_id, secret_id, api_key_id)
  )`,
  "CREATE INDEX IF NOT EXISTS user_secret_grants_key ON user_secret_grants (organization_id, api_key_id)",
  `CREATE TABLE IF NOT EXISTS tool_policies (
    organization_id TEXT NOT NULL,
    id TEXT NOT NULL,
    name TEXT NOT NULL,
    source TEXT NOT NULL,
    tool TEXT NOT NULL,
    action TEXT NOT NULL CHECK (action IN ('allow', 'deny', 'approve')),
    conditions TEXT NOT NULL DEFAULT '[]',
    position INTEGER NOT NULL DEFAULT 0,
    enabled INTEGER NOT NULL DEFAULT 1,
    created_by TEXT,
    created_at TEXT NOT NULL DEFAULT (${SQL_NOW}),
    updated_at TEXT NOT NULL DEFAULT (${SQL_NOW}),
    PRIMARY KEY (organization_id, id)
  )`,
  "CREATE INDEX IF NOT EXISTS tool_policies_position ON tool_policies (organization_id, position)",
  `CREATE TABLE IF NOT EXISTS tool_approvals (
    organization_id TEXT NOT NULL,
    id TEXT NOT NULL,
    policy_id TEXT NOT NULL,
    source TEXT NOT NULL,
    tool TEXT NOT NULL,
    args TEXT NOT NULL,
    args_hash TEXT NOT NULL,
    requested_by TEXT,
    api_key_id TEXT,
    status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'denied', 'used', 'expired')),
    decided_by TEXT,
    decided_at TEXT,
    reason TEXT,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (${SQL_NOW}),
    PRIMARY KEY (organization_id, id)
  )`,
  "CREATE INDEX IF NOT EXISTS tool_approvals_status ON tool_approvals (organization_id, status, created_at)",
  "CREATE INDEX IF NOT EXISTS tool_approvals_key ON tool_approvals (organization_id, source, tool, args_hash)",
  "ALTER TABLE tool_approvals ADD COLUMN decided_by_api_key_id TEXT",
  "ALTER TABLE sources ADD COLUMN cache_ttl_seconds INTEGER",
  "ALTER TABLE tool_calls ADD COLUMN cached INTEGER",
  `CREATE TABLE IF NOT EXISTS tool_cache (
    organization_id TEXT NOT NULL,
    key TEXT NOT NULL,
    source TEXT NOT NULL,
    tool TEXT NOT NULL,
    value TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (${SQL_NOW}),
    PRIMARY KEY (organization_id, key)
  )`,
  "CREATE INDEX IF NOT EXISTS tool_cache_source ON tool_cache (organization_id, source)",
  "CREATE INDEX IF NOT EXISTS tool_cache_expires ON tool_cache (organization_id, expires_at)",
  `UPDATE organization_roles SET permissions = json_insert(permissions, '$[#]', 'connections.write')
   WHERE CASE WHEN json_valid(permissions) THEN json_type(permissions) = 'array'
     AND NOT EXISTS (SELECT 1 FROM json_each(organization_roles.permissions) WHERE value = 'connections.write')
     ELSE 0 END`,
  "ALTER TABLE tool_calls ADD COLUMN caller_user_id TEXT",
  `UPDATE tool_calls SET caller_user_id = (
    SELECT o.user_id FROM api_key_owners o
    WHERE o.key_id = tool_calls.api_key_id AND o.organization_id = tool_calls.organization_id
  ) WHERE api_key_id IS NOT NULL`,
  `CREATE TABLE IF NOT EXISTS agent_output_usage (
    organization_id TEXT NOT NULL,
    day TEXT NOT NULL,
    api_key_id TEXT NOT NULL DEFAULT '',
    user_id TEXT NOT NULL DEFAULT '',
    responses INTEGER NOT NULL DEFAULT 0,
    chars INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (organization_id, day, api_key_id, user_id)
  )`,
  "ALTER TABLE memory_folders ADD COLUMN role_ids TEXT",
  "ALTER TABLE tool_calls ADD COLUMN folder_id TEXT",
  "ALTER TABLE tool_calls ADD COLUMN private_owner_id TEXT",
  `UPDATE tool_calls SET private_owner_id = CASE source
     WHEN 'memories' THEN (SELECT m.owner_user_id FROM memories m
       WHERE m.organization_id = tool_calls.organization_id AND m.slug = tool_calls.tool)
     ELSE (SELECT s.owner_user_id FROM skills s
       WHERE s.organization_id = tool_calls.organization_id AND s.slug = tool_calls.tool) END
   WHERE source IN ('memories', 'skills')`,
  "CREATE INDEX IF NOT EXISTS memories_pinned ON memories (organization_id, name, folder_id) WHERE pinned = 1",
  "CREATE INDEX IF NOT EXISTS tool_cache_created ON tool_cache (organization_id, created_at)",
  `ALTER TABLE user_secrets ADD COLUMN approval TEXT NOT NULL DEFAULT 'hour'
   CHECK (approval IN ('always', 'hour', 'never'))`,
  `CREATE TABLE IF NOT EXISTS secret_requests (
    organization_id TEXT NOT NULL,
    id TEXT NOT NULL PRIMARY KEY,
    secret_id TEXT NOT NULL,
    api_key_id TEXT NOT NULL,
    owner_id TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('pending', 'approved', 'denied', 'used', 'expired')),
    created_at TEXT NOT NULL,
    decided_at TEXT,
    expires_at TEXT NOT NULL
  )`,
  "CREATE INDEX IF NOT EXISTS secret_requests_key ON secret_requests (secret_id, api_key_id, status)",
  "CREATE INDEX IF NOT EXISTS secret_requests_owner ON secret_requests (owner_id, status)",
  `CREATE TABLE IF NOT EXISTS secret_vaults (
    organization_id TEXT NOT NULL,
    id TEXT NOT NULL,
    name TEXT NOT NULL,
    color TEXT NOT NULL,
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (${SQL_NOW}),
    updated_at TEXT NOT NULL DEFAULT (${SQL_NOW}),
    PRIMARY KEY (organization_id, id)
  )`,
  "CREATE UNIQUE INDEX IF NOT EXISTS secret_vaults_name ON secret_vaults (organization_id, name COLLATE NOCASE)",
  `CREATE TABLE IF NOT EXISTS secret_vault_roles (
    organization_id TEXT NOT NULL,
    vault_id TEXT NOT NULL,
    role_id TEXT NOT NULL,
    level TEXT NOT NULL CHECK (level IN ('use', 'edit')),
    PRIMARY KEY (organization_id, vault_id, role_id)
  )`,
  "ALTER TABLE user_secrets ADD COLUMN vault_id TEXT",
  `ALTER TABLE user_secrets ADD COLUMN type TEXT NOT NULL DEFAULT 'key'
   CHECK (type IN ('key', 'env', 'login', 'database', 'ssh', 'note'))`,
  "ALTER TABLE user_secrets ADD COLUMN field_names TEXT",
  "DROP INDEX IF EXISTS user_secrets_name",
  `CREATE UNIQUE INDEX IF NOT EXISTS user_secrets_personal_name ON user_secrets (organization_id, owner_id, name)
   WHERE vault_id IS NULL`,
  `CREATE UNIQUE INDEX IF NOT EXISTS user_secrets_vault_name ON user_secrets (organization_id, vault_id, name)
   WHERE vault_id IS NOT NULL`,
  `UPDATE tool_calls SET private_owner_id = caller_user_id
   WHERE source = 'runelay' AND tool LIKE 'read\\_secret:%' ESCAPE '\\'`,
  `CREATE TABLE IF NOT EXISTS user_protection (
    user_id TEXT NOT NULL PRIMARY KEY,
    enabled_at TEXT,
    totp_sealed TEXT,
    totp_last_step INTEGER NOT NULL DEFAULT 0,
    pending_totp_sealed TEXT,
    pending_totp_session_id TEXT,
    pending_totp_expires_at TEXT,
    failures INTEGER NOT NULL DEFAULT 0,
    locked_until TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS user_devices (
    id TEXT NOT NULL PRIMARY KEY,
    user_id TEXT NOT NULL,
    name TEXT NOT NULL,
    platform TEXT NOT NULL,
    public_key TEXT NOT NULL,
    created_at TEXT NOT NULL,
    last_used_at TEXT,
    revoked_at TEXT
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS user_devices_key ON user_devices (user_id, public_key)
   WHERE revoked_at IS NULL`,
  `CREATE TABLE IF NOT EXISTS recovery_codes (
    user_id TEXT NOT NULL,
    hash TEXT NOT NULL,
    used_at TEXT,
    PRIMARY KEY (user_id, hash)
  )`,
  `CREATE TABLE IF NOT EXISTS protection_unlocks (
    token_hash TEXT NOT NULL PRIMARY KEY,
    user_id TEXT NOT NULL,
    session_id TEXT NOT NULL,
    scope TEXT NOT NULL CHECK (scope IN ('full', 'methods', 'setup')),
    method TEXT NOT NULL,
    device_id TEXT,
    expires_at TEXT NOT NULL
  )`,
  "CREATE INDEX IF NOT EXISTS protection_unlocks_user ON protection_unlocks (user_id, session_id)",
  `CREATE TABLE IF NOT EXISTS protection_challenges (
    id TEXT NOT NULL PRIMARY KEY,
    user_id TEXT NOT NULL,
    session_id TEXT NOT NULL,
    action TEXT NOT NULL,
    subject_id TEXT,
    fields TEXT NOT NULL,
    nonce TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    used_at TEXT
  )`,
  "CREATE INDEX IF NOT EXISTS protection_challenges_user ON protection_challenges (user_id)",
  `CREATE TABLE IF NOT EXISTS protection_setup_codes (
    user_id TEXT NOT NULL PRIMARY KEY,
    hash TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
  )`,
  "ALTER TABLE secret_requests ADD COLUMN destination TEXT",
  `UPDATE tool_calls SET private_owner_id = ''
   WHERE source = 'runelay' AND private_owner_id IS NULL AND tool LIKE 'read\\_secret:%' ESCAPE '\\'`,
  "ALTER TABLE protection_unlocks ADD COLUMN recovery_hash TEXT",
  "DELETE FROM tool_cache",
  `CREATE TABLE IF NOT EXISTS member_agent_settings (
    organization_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    items_visibility TEXT NOT NULL CHECK (items_visibility IN ('private', 'shared')),
    PRIMARY KEY (organization_id, user_id)
  )`,
  `CREATE TABLE IF NOT EXISTS organization_agent_settings (
    organization_id TEXT NOT NULL PRIMARY KEY,
    governance INTEGER NOT NULL CHECK (governance IN (0, 1))
  )`,
  `UPDATE tool_calls SET private_owner_id = (SELECT s.owner_user_id FROM sources s
     WHERE s.organization_id = tool_calls.organization_id AND s.name = tool_calls.source)
   WHERE private_owner_id IS NULL AND source NOT IN ('skills', 'memories', 'runelay')
     AND EXISTS (SELECT 1 FROM sources s WHERE s.organization_id = tool_calls.organization_id
       AND s.name = tool_calls.source AND s.owner_user_id IS NOT NULL)`,
  "ALTER TABLE api_key_owners ADD COLUMN issued_by_key_id TEXT",
  "ALTER TABLE secret_requests ADD COLUMN destination_shared INTEGER",
  "ALTER TABLE cli_auth_requests ADD COLUMN api_key_id TEXT",
  `CREATE TABLE user_secrets_next (
    organization_id TEXT NOT NULL,
    id TEXT NOT NULL,
    name TEXT NOT NULL,
    sealed TEXT NOT NULL,
    owner_id TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (${SQL_NOW}),
    updated_at TEXT NOT NULL DEFAULT (${SQL_NOW}),
    approval TEXT NOT NULL DEFAULT 'hour' CHECK (approval IN ('always', 'hour', 'never')),
    vault_id TEXT,
    type TEXT NOT NULL DEFAULT 'key' CHECK (type IN ('key', 'env', 'login', 'database', 'ssh', 'note', 'card')),
    field_names TEXT,
    received_from TEXT,
    PRIMARY KEY (organization_id, id)
  )`,
  `INSERT INTO user_secrets_next
     (organization_id, id, name, sealed, owner_id, created_at, updated_at, approval, vault_id, type, field_names)
   SELECT organization_id, id, name, sealed, owner_id, created_at, updated_at, approval, vault_id, type, field_names
   FROM user_secrets`,
  "DROP TABLE user_secrets",
  "ALTER TABLE user_secrets_next RENAME TO user_secrets",
  `CREATE UNIQUE INDEX user_secrets_personal_name ON user_secrets (organization_id, owner_id, name)
   WHERE vault_id IS NULL`,
  `CREATE UNIQUE INDEX user_secrets_vault_name ON user_secrets (organization_id, vault_id, name)
   WHERE vault_id IS NOT NULL`,
  `CREATE TABLE IF NOT EXISTS item_shares (
    organization_id TEXT NOT NULL,
    id TEXT NOT NULL PRIMARY KEY,
    kind TEXT NOT NULL CHECK (kind IN ('secret', 'memory', 'skill')),
    item_id TEXT NOT NULL,
    creator_id TEXT NOT NULL,
    access_hash TEXT NOT NULL,
    nonce TEXT NOT NULL,
    one_time INTEGER NOT NULL CHECK (one_time IN (0, 1)),
    outdated INTEGER NOT NULL DEFAULT 0 CHECK (outdated IN (0, 1)),
    content_hash TEXT,
    size INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    expires_at TEXT,
    opened_at TEXT,
    ciphertext TEXT
  )`,
  "CREATE INDEX IF NOT EXISTS item_shares_item ON item_shares (organization_id, kind, item_id)",
  `CREATE TABLE IF NOT EXISTS organization_share_settings (
    organization_id TEXT NOT NULL PRIMARY KEY,
    share_links INTEGER NOT NULL CHECK (share_links IN (0, 1))
  )`,
  "ALTER TABLE tool_calls ADD COLUMN shared_kind TEXT",
  "ALTER TABLE tool_calls ADD COLUMN shared_id TEXT",
  "ALTER TABLE memories ADD COLUMN received_from TEXT",
  "ALTER TABLE skills ADD COLUMN received_from TEXT",
  "ALTER TABLE protection_unlocks ADD COLUMN enrollment TEXT CHECK (enrollment IN ('totp-enrollment', 'device-enrollment'))",
  "ALTER TABLE tool_calls ADD COLUMN api_key_name TEXT",
  "ALTER TABLE tool_calls ADD COLUMN error_code TEXT",
  "ALTER TABLE secret_requests ADD COLUMN purpose TEXT NOT NULL DEFAULT 'read' CHECK (purpose IN ('read', 'share'))",
  `CREATE TABLE activity_agent_progress (
    organization_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    PRIMARY KEY (organization_id, user_id)
  ) WITHOUT ROWID`,
  `CREATE TABLE activity_history_bounds (
    organization_id TEXT NOT NULL PRIMARY KEY,
    last_removed_day TEXT NOT NULL
  ) WITHOUT ROWID`,
  "ALTER TABLE memory_folders ADD COLUMN agent INTEGER NOT NULL DEFAULT 0",
  "ALTER TABLE memory_folders ADD COLUMN image TEXT",
  "ALTER TABLE user_secrets ADD COLUMN site TEXT",
  "ALTER TABLE tool_policies ADD COLUMN member_ids TEXT NOT NULL DEFAULT '[]' CHECK (json_type(member_ids) = 'array')",
];
