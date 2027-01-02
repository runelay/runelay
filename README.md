<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/banner-dark.svg" />
  <img src=".github/assets/banner-light.svg" alt="runelay: all your agents, one brain" width="100%" />
</picture>

<p align="center">
  <img alt="FSL-1.1-MIT" src="https://img.shields.io/badge/license-FSL--1.1--MIT-f0a050?style=flat-square" />
  <img alt="self-hosted" src="https://img.shields.io/badge/self--hosted-docker-2496ED?style=flat-square&logo=docker&logoColor=white" />
  <img alt="MCP" src="https://img.shields.io/badge/protocol-MCP-7c5cff?style=flat-square" />
  <img alt="Bun" src="https://img.shields.io/badge/runtime-bun-fbf0df?style=flat-square&logo=bun&logoColor=black" />
  <img alt="SQLite" src="https://img.shields.io/badge/db-sqlite-0f80cc?style=flat-square&logo=sqlite&logoColor=white" />
</p>

<p align="center">
  <a href="https://glama.ai/mcp/servers/Andsu-dev/runelay"><img alt="Andsu-dev/runelay MCP server" src="https://glama.ai/mcp/servers/Andsu-dev/runelay/badges/score.svg" /></a>
</p>

<p align="center"><a href="https://runelay.com">runelay.com</a></p>

<p align="center">
  Connect Linear, GitHub and Notion <b>once</b>. Bring the skills and memories you already have.<br />
  Claude Code, Codex, Cursor, Antigravity and Grokbot all see the same tools and the same context, from <b>your</b> server.
</p>

<p align="center">
  <a href="#-download"><b>Download</b></a> ·
  <a href="https://docs.runelay.com"><b>Docs</b></a> ·
  <a href="CONTRIBUTING.md"><b>Contribute</b></a> ·
  <a href="https://x.com/andersonbrdev"><b>Follow the build</b></a> ·
  <a href="https://github.com/sponsors/Andsu-dev"><b>☕ Sponsor</b></a>
</p>

<br />

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/dark-overview.webp" />
    <img src=".github/assets/light-overview.webp" alt="runelay dashboard: connected accounts, tool calls per agent and recent activity" width="960" />
  </picture>
</p>

## ✨ Why

Every agent lives on its own island. You log into Linear four times, copy the same skill to four folders, and teach Claude a rule that Codex never hears about.

runelay is the bridge: **one MCP endpoint, on your server**, in front of every account, skill and memory. It runs no model. Your agent thinks; runelay is where it finds tools and context.

## 🎬 Features

<table>
<tr>
<td width="45%">
<h3>Connect once, every agent gets it</h3>
<p>Search the catalog and install a connector with one click. Public ones are ready right away, the rest ask for an OAuth sign-in once. Every agent in the organization sees its tools.</p>
<p><a href="https://docs.runelay.com/connections/">Docs →</a></p>
</td>
<td><img src=".github/assets/features/catalog.webp" alt="Searching the catalog for Hugging Face and installing it with one click" width="100%" /></td>
</tr>
<tr>
<td width="45%">
<h3>Memory your agents share</h3>
<p>Notes linked with <code>[[slug]]</code>, versioned and checked for broken links or isolated notes. Switch to the graph to see how they connect.</p>
<p><a href="https://docs.runelay.com/memories-and-skills/">Docs →</a></p>
</td>
<td><img src=".github/assets/features/memory.webp" alt="The memory list switching to the graph view of linked notes" width="100%" /></td>
</tr>
<tr>
<td width="45%">
<h3>Skills that travel</h3>
<p>Group skills and memories by project. Run <code>runelay pull --folder frontend --only skills --skills-dir ./.claude/skills</code> to copy the enabled skills from the frontend folder and its subfolders into one project.</p>
<p><a href="https://docs.runelay.com/memories-and-skills/#skills">Docs →</a></p>
</td>
<td><img src=".github/assets/features/skills.webp" alt="Turning a skill off and on, then opening its SKILL.md" width="100%" /></td>
</tr>
<tr>
<td width="45%">
<h3>One key per agent</h3>
<p>Create a key for each agent and get its config ready to paste for Claude Code, Codex, Grok and Cursor. Revoke one without touching the others.</p>
<p><a href="https://docs.runelay.com/connect-agents/">Docs →</a></p>
</td>
<td><img src=".github/assets/features/keys.webp" alt="Creating an API key for Grok and showing the config for each agent" width="100%" /></td>
</tr>
<tr>
<td width="45%">
<h3>See what your agents use</h3>
<p>Calls, error rate and daily activity on the overview. The activity log shows every tool call, live, filtered by agent or connector.</p>
<p><a href="https://docs.runelay.com/security/#abuse-and-visibility">Docs →</a></p>
</td>
<td><img src=".github/assets/features/usage.webp" alt="The overview charts, then the activity log filtered by the Codex agent" width="100%" /></td>
</tr>
<tr>
<td width="45%">
<h3>Hook up every agent in one command</h3>
<p>The setup guide gives you one command that installs the CLI, signs in through the browser and wires every agent on the computer. Each one gets a check when it is using runelay.</p>
<p><a href="https://docs.runelay.com/cli/#setup">Docs →</a></p>
</td>
<td><img src=".github/assets/features/setup.webp" alt="The setup guide with the one-line command and a check for each connected agent" width="100%" /></td>
</tr>
<tr>
<td width="45%">
<h3>Built for teams</h3>
<p>Invite people with a link and give each one a role, built in or your own, that applies to the panel and to the agents. Choose what the team shares, what stays private and which roles see each memory folder.</p>
</td>
<td><img src=".github/assets/features/teams.webp" alt="Creating an invite link for an Engineer, then editing the permissions of the Engineer role" width="100%" /></td>
</tr>
</table>

## 📦 Download

Self-hosted is free, with every feature unlocked and no license key. With Docker:

```sh
curl -fsSL runelay.com/install | sh
```

Or the desktop app, no Docker needed: [Mac (Apple silicon)](https://runelay.com/download/mac), [Mac (Intel)](https://runelay.com/download/mac-intel), [Windows](https://runelay.com/download/windows) or [Linux](https://runelay.com/download/linux) ([arm64](https://runelay.com/download/linux-arm)).

### CLI

The `runelay` CLI connects the agents on your computer (Claude Code, Codex, Cursor and others) to any runelay server, self-hosted or [runelay cloud](https://runelay.cloud). It ships on npm as [`runelay`](https://www.npmjs.com/package/runelay) and needs Node.js 18 or newer. The right binary for macOS (Apple silicon and Intel), Linux (x64 and arm64) or Windows (x64) comes with it.

Run it without installing:

```sh
npx -y runelay setup https://your-runelay-server
```

Or install it once and use `runelay` from anywhere:

```sh
npm install -g runelay
runelay setup https://your-runelay-server
```

`runelay logout` deletes this computer's key and disconnects the agents on it. `runelay login` again on the same computer keeps them connected.

Update with `npm install -g runelay@latest`.

### Agents in scripts

When an agent runs from a script or a pipeline, an exit code of zero does not mean every tool call worked: Claude Code, Codex and other clients exit with zero even when a call was refused or failed. Check the result of the `execute` or `execute_write` call itself.

- A refusal by permission, by a policy or by a pending approval always shows up in the result as `toolOutcome`, even when the code ignored the error: `{ "result": ..., "logs": [...], "toolOutcome": { "succeeded": 1, "errors": { "FORBIDDEN": 1 } } }`. `succeeded` counts the connector calls that worked and `errors` counts the others by error code. A run without refusals has no `toolOutcome`.
- Pass `failOnToolError: true` next to `code` to make any failed connector call an MCP error (`isError: true`), with every error code in `toolOutcome`. Without it, only a failure of the code itself is an error.
- `result` and `logs` come back in both cases. Before repeating a batch that failed in part, read `toolOutcome.succeeded` and the result: the calls that worked already ran and a retry would send them again.
- A pending approval is `APPROVAL_REQUIRED`. Keep `error.details.approvalId` and the link in `error.message` from the call result, approve it in the panel and run the same call again.
- Only calls to connected accounts are counted. `runelay.*` and `codemode.*` are not, and a call the code did not await is still waited for and counted.
- A write tried through `execute` is refused with `FORBIDDEN`, never reaches the connector and is listed in Activity as a failed call of that agent and person. Run it with `execute_write`.

### Run a reviewed skill script

Store the body of an async JavaScript function in a skill file such as `scripts/report.js`. Read the file through `runelay.read_skill_file({ slug: "reports", path: "scripts/report.js" })`. Review its content and pass the returned revision to the MCP tool as an opaque string.

```json
{
  "script": { "slug": "reports", "path": "scripts/report.js", "revision": "<revision from read_skill_file>" },
  "input": { "month": "2027-01" },
  "failOnToolError": true
}
```

The script reads `input.month` from the JSON value. Omitted input is `null`. Send either `script` or inline `code`. Only a direct `scripts/*.js` file accepts `input`. If any part of the skill changes, review the file again before using its new revision.

Both forms run in the same sandbox. Use `codemode.search` or `codemode.describe` to check `readOnly` and `requiresExecuteWrite`. A secret read, for example, needs `execute_write`. The server enforces permissions and policies for each call.

For a single MCP `tools/call`, advertise both `application/json` and `text/event-stream` in `Accept`. Fast calls return JSON. After five seconds, runelay sends SSE comments to keep the connection active until the final JSON-RPC message. Keep reading the same response to avoid repeating a write.

### Connect a remote account

For a server that lists tools publicly but needs a signed-in account to run them, enable **Require OAuth sign-in** on its MCP connection or pass `requireOAuth: true` alongside `config` when creating the source. Remove fixed Authorization headers before enabling OAuth.

To use Google Workspace MCP, select the service in the MCP form. Follow [Google's setup guide](https://developers.google.com/workspace/guides/configure-mcp-servers) to enable the listed APIs and create a Web application OAuth client for AI agents. Register the displayed callback URL and enter the client ID and secret, then save and sign in. Custom scopes replace the displayed defaults. If you need Gmail filter creation, include `https://www.googleapis.com/auth/gmail.settings.basic` along with the other scopes you need.

When [Google asks for confirmation](https://developers.google.com/workspace/guides/mcp-elicitation), open the approval link in the requesting user's browser session. Check the host, preview and arguments. **Allow once** authorizes a single retry by the same caller with the same key, account, tool and arguments. The button itself sends nothing to Google. A denial or expiration discards the continuation. Local policy approvals are separate.

### Send forms and files

Swagger 2 `formData` fields are top-level tool arguments. OpenAPI 3 form and multipart fields go in `body`. Pass arrays as JSON arrays so the connector can apply the declared separators. Send a binary body or file part as Base64 or as `{ "base64": "AP8F", "filename": "sample.bin", "contentType": "application/octet-stream" }`. Binary responses contain `base64` and `contentType`. A Slack response with `ok: false` reports a tool error even at HTTP 200.

## Self-hosted history retention

By default, tool calls and audit events stay in SQLite indefinitely. Audit events include API key requests and audited changes made from the panel. To expire either history, set the corresponding server variable in `.env` and restart the server. With Compose, run `docker compose up -d` to apply the changed environment. Back up your database first. Deletion is permanent and also applies to existing rows.

Use the exact, case-sensitive organization `id` from the signed-in `GET /v1/organizations` response. Replace the example IDs below with your own. Each entry pairs one ID with a whole number of days (1–3650). Separate entries with commas. Wildcards, duplicate IDs in one variable and invalid entries stop startup before cleanup.

```dotenv
RUNELAY_TOOL_CALL_RETENTION_DAYS=orgA:90,orgB:180
RUNELAY_AUDIT_EVENT_RETENTION_DAYS=orgA:365
```

Here, orgB keeps audit events indefinitely. An empty or unset variable disables expiration for that history. Remove an entry and restart to stop future deletion for that organization. Increasing a period cannot recover deleted rows.

The first startup with audit retention enabled builds an index on existing audit events. Allow extra time for large databases. The index stays in place if you later disable retention.

Cleanup starts after 30 seconds and rotates through small batches, slowing down during requests. It deletes rows strictly older than the configured number of 24-hour periods. A drained history is checked again in an hour. Large backlogs may take longer. SQLite can reuse freed pages without reducing the file size.

Activity and key history show the remaining records. Overview and Usage omit the percentage change when either comparison period overlaps removed calls, even after you disable cleanup. For complete 90-day comparisons, keep at least 180 days of calls. Agent setup progress and daily output estimates are preserved.

## 📊 Telemetry

Each self-hosted runelay sends one anonymous ping to `https://runelay.cloud/v1/telemetry/ping` about a minute after it starts and then every 24 hours. The body is exactly:

```json
{ "instanceId": "random UUID made once on this server", "version": "1.2.3", "platform": "docker", "os": "linux", "arch": "x64" }
```

`platform` is `docker`, `desktop` or `bun`. runelay cloud derives an approximate country and city from the request. Nothing else is sent in the ping: no emails, names, hostnames, URLs, or counts of users, memories or connections. runelay cloud itself never sends it.

Turn it off in any of three ways:

- Settings → Server → "Send anonymous usage statistics" (only the person who runs the server can change it)
- `RUNELAY_TELEMETRY=0`
- `DO_NOT_TRACK=1`

`RUNELAY_TELEMETRY_URL` points the ping somewhere else.

Separately, the server reads the connector catalog from `https://runelay.cloud/v1/catalog/public` when it starts and when someone opens the catalog, at most every 10 minutes. It is a plain `GET` with no identifier. The last copy is kept for offline use. `RUNELAY_COMMUNITY_CATALOG=0` turns it off and leaves the short list that shipped with the version. `RUNELAY_CATALOG_URL` reads it from your own mirror. Connector logos load in the browser from the address each one declares; without network the panel shows the first letter.

## 📖 Docs

Setup, agents, CLI, security and everything else: **[docs.runelay.com](https://docs.runelay.com)**.

## Contributing

See the [contribution guide](CONTRIBUTING.md) for setup, tests and pull requests. Before we can merge your first contribution, [review and sign the Contributor License Agreement](https://runelay.com/cla/) with the GitHub account you use to open the PR. You sign once per version.

You can report bugs and suggest features without signing. To submit a community server, use the [catalog form](https://runelay.com/integrations/submit/).

## ☕ Sponsor

runelay is source-available under FSL-1.1-MIT and built by one person. If it saves you time, sponsoring it on GitHub keeps it alive: [github.com/sponsors/Andsu-dev](https://github.com/sponsors/Andsu-dev).

<br />

<p align="center">
  FSL-1.1-MIT · made by <a href="https://x.com/andersonbrdev"><b>@andersonbrdev</b></a> · <a href="https://runelay.com">runelay.com</a>. Follow the build on X.
</p>
