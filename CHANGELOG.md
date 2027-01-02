# Changelog

## Unreleased

### Memories and skills

- Organize skills in the same folders as memories. Search a folder and its subfolders with `search_context`, or run `runelay pull --folder frontend` to get its memory index and enabled skills. Use `--only skills` or `--only memories` to choose one. A folder pull keeps skills from other folders.

## v1.5.21

### Connections

- Connect any of nine Google Workspace MCP services with your own OAuth client. When Google asks you to confirm an action, review the destination and arguments in the panel. Allowing it once lets the same caller retry that exact request.
- Require sign-in for an MCP server even when it lists its tools publicly.
- OpenAPI and Swagger connections now send forms, lists and files in the format the API expects. Downloads preserve the original bytes and media type. Slack calls that return `ok: false` are marked as failed even when the HTTP status is 200.

### Agents

- Check `readOnly` and `requiresExecuteWrite` when finding tools. Run a saved skill script with JSON input by passing the revision you reviewed. If the skill changes, read it again before running it.
- MCP clients that accept event streams receive keep-alive messages after five seconds while a tool call finishes.

## v1.5.20

### Security

- The desktop app includes a fix for a library that reads update information. A manipulated update file could make the app run out of memory and close. The tools that package the app also got security fixes.

## v1.5.19

### Agents

- Agents find the right memory more often on the first search. runelay now asks them to send the question plus three short rewordings in the same text, because the search matches words. In our test with made-up memories, the right one was in the first five results for 29 of 30 questions, up from 22, with about half the tool calls.
- Long searches are faster: a text with more than 20 words ignores common words. Shorter searches and searches by name or code work as before.

## v1.5.18

### Knowledge and continuity

- Ask a question on the overview and get the current guidance with its source. When sources disagree, runelay shows them side by side. When nothing fits, it says so. Agents use the same search with `runelay.assist` or `POST /v1/context/assist`.
- Mark a memory as current, under review, archived or replaced by another one. An exception applies to one folder until a date, then the general rule applies again. Agents stop receiving replaced and expired decisions.
- Compare memories that repeat or contradict each other. Keep one, merge both into one text, or dismiss the suggestion for everyone until one of them changes. The pairs open from the Health card in Memories.
- Skills keep up to ten versions, with their files. Compare and restore a version, check which connections a skill needs and say who maintains it.
- Teams can require a review for changes to shared memories and skills. It is off by default. When it is on, a change starts as a private proposal and someone else with the new `knowledge.review` permission approves or rejects it in Reviews. This also covers imports, restored versions and agents.
- Agents can propose a change at any time with `runelay.propose_change`. An agent decides a proposal only when approvals by agents are on and the role of the key's owner allows it. Nobody decides their own proposal.
- The overview shows how many memories you can see and how many were saved each day over the last 30 days, in place of the error rate. The error rate is still in Usage.
- Usage has a Memories view with what was created, edited and decided, by folder and person, and a Metrics tab with 7 or 30 days.

### Memories and skills

- The Memories and Skills pages have a new layout. Details, content and versions are on the same page, and the menu shows how many memories, skills and pending proposals you can see.
- If someone else changes a memory while you edit it, runelay keeps your draft and shows the latest version instead of overwriting it.
- Long lists in the Health card scroll inside the card, and their dates are shorter.

### Agents

- Agents read far fewer tokens when they connect: about 2,600 instead of 10,900 with 11 apps connected. The `execute` tool describes the everyday memory and skill methods in full and lists the others by name, and agents read the details of one with `codemode.describe`. `execute_write` no longer repeats the whole description.
- `codemode.describe` returns only the types the method uses.

### Desktop

- The app window now opens in the theme you chose in the panel. It used to open dark while the panel loaded, even with the light theme.

## v1.5.17

### Desktop

- Compact windows in the macOS desktop app now leave room for the native window controls above the menu. The browser layout is unchanged.

### Mobile navigation

- Use the bottom bar to switch between Home, Connections, Secrets and Context. Tap More for your account, organization and settings.
- Tap + to see actions for the current section. You can refresh connectors, switch between the memory list and graph, or select a vault. Vault actions reflect your permissions.

### Memories and skills

- To import a shared link, select the link icon next to Close when creating a memory or adding a skill. Canceling the import brings you back to your draft.

### Startup and reliability

- The dashboard tries another language if your preferred translation fails to load. If startup fails or takes more than 15 seconds, select “Try again” to reload the dashboard.
- The server now catches errors while preparing optional telemetry.

## v1.5.16

### Secrets

- A compact unlock screen hides the panel and shows the name of the secret. When both methods are available, you can switch between Touch ID and an authenticator code.
- Closing the prompt or choosing "I need help" to open Security settings cancels the request. runelay ignores any confirmation that arrives after cancellation.

## v1.5.15

### Desktop

- When the server provides a verifiable secret name, a trusted Mac shows it alongside the agent and access duration before you approve with one Touch ID scan.
- If the server omits the name or the request details disagree, the desktop window blocks approval. You can still deny the request without Touch ID.

### Policies

- Choose specific team members when creating or editing a tool policy in Settings. Leave the selection empty to cover everyone. Managing targets requires permission to manage both members and policies. Agent access can stay off.
- Rules and Requests now share the same width. The tab group and New policy button match in size and stack on narrow screens.

## v1.5.14

### Desktop

- A secret request that arrives without a name can no longer be approved from the desktop window. Use "See which secret it is" to open the request in runelay and check the name first, or deny it right there.
- Long secret requests scroll, so the buttons stay visible.

## v1.5.13

### Memories

- Sidebar folders start collapsed. Use the arrow next to a folder to open its subfolders without changing the selection.
- The graph fits the space below the window toolbar. Select a folder in the sidebar to highlight its memories and subfolders, and clear the selection on the graph.

## v1.5.12

### Secrets

- A login has a Website field. Its icon becomes the site's favicon, a button next to it opens the site, and searching the address finds the login. The address is not a secret: `SecretView` carries it as `site`, while the username and password stay sealed. Only the domain of a public site goes to the icon service.

## v1.5.11

### Policies

- The connection field of the policy form no longer lists connections that need a login, whose tools could not be loaded. A policy that already uses one keeps it. `GET /v1/sources` accepts `exceptStatus`.

## v1.5.10

### Memories

- The folder picker now has search, keeps subfolders collapsed until you open them and scrolls when the list is long. `GET /v1/memory-folders` accepts `query`.

### Overview

- When a list in a card reaches its end, the page keeps scrolling without moving the pointer away.
- The usage by type gauge and its legend are centered in the card.

## v1.5.9

### Memories

- Several bots on one connection can keep separate memories. With `agent` set to the platform and the bot, such as `Grok/QA`, `write_memory` and `import_memory` save to that subfolder and prefix the slug with it, and `search_context` returns its memories plus the general ones, without those of the other bots. This organizes memories and does not restrict access.
- The sidebar always shows subfolders, with lines linking them to their folder.
- Folders can have a photo as their icon. Click the icon when you edit the folder, or let an agent set it with `image` in `create_folder` and `update_folder`: an https link to a PNG, JPG or WebP of up to 512 KB, or a base64 data URL.
- Agents can rename, recolor and move folders with the new `update_folder`.

## v1.5.8

### Account protection

- In the Mac app, protected actions open Touch ID right away. The dialog with the authenticator code appears only when you cancel Touch ID or it fails.

## v1.5.7

### Activity

- Self-hosted administrators can set separate retention periods for tool calls and audit events per organization. Both histories stay unlimited by default. When enabled, cleanup permanently deletes expired records in small batches and slows down during requests.
- Cleanup preserves agent setup progress. Overview and Usage hide percentage changes when either period has incomplete history.

### Connectors

- Connect YouTube through Google to search and upload videos, manage playlists, reply to comments and view channel analytics.

## v1.5.6

### Connectors

- A connector whose server updated its tools, as Meta Ads does, now reconnects by itself instead of failing every call with "Tool definitions have changed since your session started". The refused call is repeated when the tool kept the same input; otherwise the agent is told to read its definition again.

## v1.5.5

### Connectors

- The connector dialog in the catalog shows the connector icon, a full-width Connect button and what happens next.
- Remove the personal X link from the sidebar after Getting started is finished.

## v1.5.4

### Agent setup and memories

- Return to the overview after finishing setup. Dismiss sign-in reminders for existing connections in setup or Connectors while keeping the accounts.
- Connect an agent one step at a time from the desktop app, terminal or manual configuration. Finish the guide before exploring optional tasks, even if some accounts need another sign-in.
- Choose or drop a JSON or TOML file to review its connections before importing, or paste the configuration.
- Show the same folder icon in the sidebar and memory labels. Keep long links in Cited by on one line with the full name available on hover or focus.

## v1.5.3

### Sharing

- Shared pages now let readers collapse long text and file lists. Footer links open in a new tab so a one-time share stays open.
- Messaging apps get a preview with the runelay icon and a generic description. The preview is the same for every link and reveals no item details.

### Secrets

- Select or clear all agents matching a search in one step. Agents outside the results keep their current access.

## v1.5.2

### Sharing

- A share link an agent asks for with a secret is approved only in the panel, with protection on and an unlocked session. The desktop app showed it as an ordinary read, so its quick approval is refused for these requests.

## v1.5.1

### Sharing

- Agents can create share links for a memory or a skill with `runelay.share_memory` and `runelay.share_skill`, inside `execute_write` only. The content is sealed with a key that only the link carries, as in the panel, and the link shows on the item's page, where it can be cancelled. It needs agents to be allowed to share items in the agent settings, follows the organization's share links switch and the limit of new links per person, and refuses a skill turned off for agents.
- Agents can also share a secret granted to their API key with `runelay.share_secret`. Each link needs its own approval from the person, even for a secret that is read without one: the request says it is for a link, an approval covers one link only, and approvals to read and to share never stand in for each other. The link works once and lasts at most 7 days.
- A secret link from an agent needs the person to have protection turned on, and approving it needs an unlocked session, as creating one in the panel does. Links that agents create for memories and skills always expire (at most 30 days). The calls agents make to create links show in Activity only to the person who owns the key.

## v1.5.0

### Activity and usage

- Usage has its own page, right below Activity in the menu. Links to `/activity?tab=usage` still open it with the same filters.
- Each call in Activity shows who made it, and usage by agent has a Member column. A removed member shows as removed, an agent used by several people shows how many, and a call without an author stays without one: the owner of the API key is never assumed.
- Whoever manages members can search for a person by name or email and filter Activity and Usage by them. `GET /v1/activity/calls` and `GET /v1/activity/usage` take `memberId`, and the counts, totals and pages follow the filter. Everyone else keeps seeing what they saw before, without other people's names.
- Tables, search and the Filters menu follow the same layout on both pages, and the filters stay in the address.

### Sign-in and approvals

- Creating an account no longer counts towards the sign-in limit of your address, so one does not lock the other. When the server asks you to wait, the sign-in and sign-up forms show the countdown, keep what you typed and do not resend on their own.
- An open approval request updates by itself until it is decided or expires, and has shortcuts back to Pending and History.
- Whoever can decide approvals now approves or denies a request on its own page. The page says that the agent has to run the same call again, and until when. Everyone else sees who decides, and a request that expired or was already decided is read again.
- Sign-in and sign-up errors, such as a wrong password or an email already in use, follow the language of the panel. The first-account message no longer differs between the server and the panel.
- An invite made for an email fills it in on sign-up.
- A request shows when the same call was denied before (`previousDeniedAt`). A denial is never reused: the call asks for a new approval.

### Teams

- Teams with the same name can be told apart. The invite, the menu and Settings show the same team code and color, and the menu also shows your role there, by name even for a custom role. `GET /v1/me` and `GET /v1/organizations` carry `roleName`.
- A team renamed by someone else shows the new name without a page reload.
- Switching to another team or creating one asks before discarding a draft. When the team changes in another tab, the panel follows it and drops the draft, so nothing is saved in the wrong team.
- Roles no longer cover the permission names on narrow windows, and only suggest duplicating a role to who can do it. Members who cannot invite no longer read about invites, and the option to leave the team is always visible on your own row.

### MCP

- `execute` and `execute_write` report connector calls that were refused. When a permission, a policy or a pending approval refuses a call, the response carries `toolOutcome` with `succeeded` and `errors` by error code, even if the code ignored the error. A run without refusals answers exactly as before.
- Both tools take an optional `failOnToolError`. With `true`, any failed connector call marks the response as an error and lists every error code in `toolOutcome`. `result` and `logs` still come back, so a partial success keeps what worked.
- The response now waits for connector calls the code started without awaiting, up to the execute time limit, so a late failure is no longer reported as a success. `runelay.*` and `codemode.*` calls are not counted or waited for, and a failure of the code itself is still an error.
- A write tried through the read-only `execute` is still refused before it reaches the connector, and now shows up in Activity and Usage as a failed call of that agent and person.

### Connections

- An OpenAPI connection no longer shows as connected with 0 tools when the address of the spec is wrong. An address that answers with an HTTP error, or content that is not an OpenAPI document, leaves the connection with an error that says what came back. A document needs a version in `openapi` or `swagger`, or a `paths` object: `openapi: "banana"` alone is refused.
- A spec whose `paths` hold only malformed items fails with its own message instead of connecting without tools. A spec with at least one valid operation still connects and skips the malformed ones, and a valid spec without operations still connects with none.
- The tool list tells three cases apart: a connection that failed, a valid spec or server without tools, and a search or filter without matches.
- A new connection name typed with accents keeps its letters: "Oficina logística" becomes `oficina_logistica`, in the panel, the catalog, the API and for agents. Existing names do not change.
- The catalog shows every type on one page. Each one has its count, folds, and opens in place with "Show all", and a menu next to the search filters by type. It replaces the category filter, and the pages of a single section. A click on a connector that is not installed opens its description before connecting. Logos keep their brand colors, and no connector is highlighted in the list that ships with the version.
- `GET /v1/catalog` takes `sectionLimit` (1 to 50) to return the first connectors of each section in one answer.

### Setup guide and quick start

- Choosing a client under "Set it up by hand" no longer creates an API key. The instructions show with a placeholder in place of the key, and a key is created only by the Generate button: one key even on a double click, kept on screen while the guide is open and never stored in the browser. A failure says that no key was created and lets you try again.
- The guide, the quick start card and the empty overview follow your own keys, not the keys of the whole team. They show each key by its name and when it was last used, and no longer say that an app is using runelay because of the name of a key.
- The accounts step is done only with a connection that is really available to you: turned on, connected and with tools. A failed connection no longer completes it.
- Skipped steps and the dismissed quick start card are kept per person in each team, so two people sharing a browser do not skip each other's steps. Steps skipped before this version show again once.

### Search

- Searching memories and skills puts complete matches and exact titles first.
- When a literal search finds nothing, short questions in Portuguese also match word variations, some typos and related terms. It runs on your server, with no outside calls.

### Skills

- The empty Skills page names the two ways of adding one: a link (GitHub, skills.sh or runelay) or a Markdown or TXT file.
- Adding a skill says who will see it before you add it. When your role cannot make a team skill private again, the dialog says so and points to "Only me".
- Sharing a private skill with the team asks for confirmation when your role cannot undo it, as memories already do.

## v1.4.4

### Global search

- Search starts as you type. The panel requests memories, skills and tools together and cancels outdated requests.
- Memories and skills now group matching passages under each result and highlight the search terms. Expand a group to read more, or sort the results by name or relevance.

### Security

- The panel and shared pages now send a Permissions-Policy header that disables access to the camera, microphone, location and seven other browser features.

## v1.4.3

### MCP

- Agents can call `search_context` directly in code mode to search memories and skills without starting the JavaScript sandbox.

### Security

- Agents must use `execute_write` to save or import memories and to write skills or their files. `execute` is now marked as read-only.
- Each full unlock authorizes one sensitive action. An unused unlock expires after 10 minutes. You can still finish setting up an authenticator or a trusted device with the same confirmation.
- Viewers can no longer create API keys from the panel, the CLI or an existing key. They can still use their existing keys with viewer permissions and revoke them.

## v1.4.2

### Security

- The entry in the authenticator app now carries the address of the server, as in `runelay (box.example.com)`, so two servers no longer look the same. Entries you already have keep working.
- Closing and reopening the authenticator setup keeps the same key while it is valid, so the entry you already scanned works. "Create another key" makes a new one, and `POST /v1/protection/totp` does the same with `{ "renew": true }`.
- A wrong code in the setup says which entry to use. The key shows on one line, and the downloaded file names the entry.

## v1.4.1

### Panel

- Every page shows its own skeleton right after you click, in the shape of the screen that is coming, instead of keeping the previous page until the new one is ready. When the data arrives, the skeleton dissolves into it.
- A new memory gets its identifier from its name, so you no longer type one. You can still edit it, and when the automatic one is taken the next free name is used.

### Agents

- What an agent saves now starts private to the owner of its API key: memories, skills, imports, uploads and skills installed from GitHub. Asking to share gets `403 AGENT_SHARING_DISABLED`. Each member can change this in Settings > Preferences ("What agents save"), and existing items keep their visibility. The import response lists the new items left private in `keptPrivate`.
- API keys no longer change policies or decide tool approvals until someone who manages policies turns that on in Settings > Policies, the owner's keys included (`403 AGENT_GOVERNANCE_DISABLED`). This also applies to existing organizations. A key never decides a request made by its own user.
- `GET` and `PATCH /v1/settings/agents` read and change both settings, only from a panel session. Loosening one asks a protected account to unlock.
- API keys no longer change or delete a pinned memory, its visibility or its folder, and cannot delete a folder that holds one. A person edits it in the panel. An import skips it.
- Deleting an API key also deletes the agent keys it issued, a key issued by another key cannot issue more, and a key only replaces keys it issued. `runelay login` again on the same computer, approved by the same person, moves its agent keys to the new key, so the agents keep working. `runelay logout`, or deleting the computer's key in the panel, disconnects the agents on that computer: run `runelay setup` to connect them again.
- `runelay.detect_auth` only runs inside `execute_write` and, like `POST /v1/sources/detect-auth`, needs permission to create connections.

### Security

- Extra files of a skill cannot use empty or `.` path segments or any spelling of `SKILL.md`. Stored files with such a path stay readable but are not exported.
- A connector refuses `.`, `..` and an empty or blank path value, also percent-encoded, before sending the request.
- Logging in to a shared connection always needs its owner, an admin or permission to share connections, also before the first login. A new connection created, installed from the catalog, imported or added by an agent for someone without that permission now starts private to them, so they can log in with their own account. Asking for a shared one still works, and existing connections keep their visibility. A catalog install takes the next free name when the team already shares that connector.
- You can always delete a private connection you own, in the panel, by API or through your agent, without permission to delete connections. Shared ones still need it.
- Changing the password (`POST /v1/auth/change-password`) always signs out every other session and keeps the current one. A protected account unlocks first, wrong attempts count towards the same lockout as sign-in, and API keys get `403`. `GET /v1/protection` says in `hasPassword` whether the account signs in with a password on this server.
- The authorization page of a connector must use `https`, or `http` on this machine.
- Failed logins lock the account for the address they came from, so someone else's attempts no longer lock you out. A higher limit per account still covers attempts from many addresses.
- Renaming a connection keeps the policies and open approvals written for its exact name.
- Calls of a private connection stay hidden from other members after it is deleted. The history of someone else's key shows only the kind of item it reached, and `runelay status` no longer counts other members' private connections and skills.
- Tokens from Google and GitHub sign-in are no longer stored, and the ones already stored are erased when the server starts.
- Secret requests from `add_connection` say whether the new connection will be shared or private (an approval for one does not cover the other), and approval requests show the address of the connection.
- An OpenAPI connection only calls the address it was configured with. An operation whose path resolves to another host or port is refused before anything is sent, so the connection's credentials never leave for an address you did not choose.

### Secrets

- Secrets have their own page, with vaults. A vault is personal or shared with the roles you choose, and each role can use or edit its items. An item is an API key, a login, a database, an SSH key, a note or a set of variables, each with its own fields.
- Showing or copying a stored value needs account protection turned on, in Settings > Security: Touch ID in the desktop app on a Mac, or an authenticator app, with recovery codes. A protected account also unlocks before sensitive changes.
- An agent that reads a secret now waits for you to authorize it. Each secret has "Ask for approval": once per hour (the default for new secrets), always, or don't ask. Secrets you already had now ask once per hour too, so an agent that reads one waits for your answer until you approve or set it to "don't ask".
- `runelay.read_secret` and the secrets used by `runelay.add_connection` wait up to 45 seconds for your answer. After that the agent gets `APPROVAL_REQUIRED` with the link to `/secrets/requests/:id`, where only you can authorize or deny. After you deny, the same key cannot ask again for 5 minutes. At most two runs per organization wait at the same time; the others get the link right away.
- `runelay.add_connection` checks the input, the address and the name before asking, and uses the approvals only when every secret it needs is approved.
- Changing the value, the keys or the approval of a secret cancels its open requests and authorizations.
- `/v1/secrets/requests` lists, shows, approves and denies your requests, and `/v1/secrets/requests/stream` is a WebSocket that says when they change. API keys get `403` on all of them.
- Share a secret, a memory or a skill by link. The browser encrypts a copy and the key stays in the part of the link that is never sent, so the server only stores content it cannot read. A link lasts 1 hour, 1 day, 7 days or 30 days (memories and skills can have no end date), can open only once, and is erased when it expires, is cancelled or its only opening is used.
- `POST`, `GET` and `DELETE /v1/secrets/:id/shares` create, list and cancel links, only from an unlocked panel session of someone who can see the value (listing and cancelling need no unlock). API keys and agents get `403`. Whoever manages the vault sees and cancels every link of its secrets.
- `/v1/memories/:slug/shares` and `/v1/skills/:slug/shares` do the same for who can edit the item, without unlock.
- `POST /v1/shares/import` brings a link from another runelay server into yours. Your server fetches the encrypted copy, never sees the key, refuses private addresses and follows no redirect. What you save is private to you and says which server it came from (`receivedFrom`). A skill saved from a link starts turned off, whatever the request says, until you turn it on.
- A skill that is turned off is now closed to agents. With an API key, by MCP or inside `execute`, reading or changing it answers `403 SKILL_DISABLED`, and lists, exports and connection context leave it out. Only a person, in the panel, turns it on. `runelay push` and the desktop app no longer turn it back on or overwrite it: it comes back in `skipped`.
- A link is marked as an old version only when the content it carries changed: name, description, type, text and files, or the value and fields of a secret. Pin, folder, visibility and turning a skill off do not count.
- A link stops working when the item is deleted, or when its creator leaves the organization or loses access to it. `PATCH /v1/settings/sharing` turns links off for the organization and cancels the active ones.
- New secret type: card, with name, number, expiry and security code.

### Connectors

- The catalog now comes from `https://runelay.cloud/v1/catalog/public`, with hundreds of connectors. The server reads it at most every 10 minutes, keeps the last copy for offline use and shows only the connectors it can connect. The list that ships with the version is only the fallback. `RUNELAY_COMMUNITY_CATALOG=0` still turns the request off, and `RUNELAY_CATALOG_URL` points to a mirror.
- Connectors with an OpenAPI address, more than one field, a key in the address or in the query, and username and password install from the catalog. When the API address comes from the vendor's specification, you confirm it before the key is stored.
- `GET /v1/catalog` answers in pages (`cursor`, `limit`) and filters by `query`, `category`, `section` and `locale`. `GET /v1/catalog/:id` describes what a connector asks for.
- Installing a connector never replaces a connection that has the same name and another address: the new one gets a numbered name.

## v1.4.0

### Desktop

- The app recognizes the organization of an agent key again, so replacing a key with another one from the same organization no longer warns about a switch. A page that is not a runelay response no longer counts as a valid key, and the agent check reports the server as unreachable instead of passing.
- "Switch server" shows the servers you already saved. They were listed but stayed hidden.
- When a remote server goes down and comes back within about 15 seconds, the app reloads almost as soon as the server answers instead of waiting up to 8 seconds.
- With a slow remote server the window appears after 1 second instead of only when the page is ready. If the server accepts the connection and does not answer within 30 seconds, the app tries again and then shows the usual "Couldn't reach the server" message.
- Skill sync groups uploads by size as well as count. A skill larger than 25 MB is sent on its own, so servers with a higher import limit accept it. If the server refuses its size, the tray names the skill and it is only tried again after it changes, while the other skills keep syncing.
- On Linux, skill sync notices changes in nested folders, including folders created or renamed while the app is open.
- With many skills waiting to sync, the app reads them from disk in batches instead of all at once, which shortens the pauses in the window, mainly when the server is down.

### Teams

- Teams are back in the self-hosted edition: the Team menu, members, invite links, built-in and custom roles, and the `/v1/organizations/members`, `/v1/organizations/invitations`, `/v1/organizations/roles` and `/v1/invitations` endpoints.
- An invite bound to an email opens sign-up for that address when `ALLOW_SIGNUP` is off, as long as the person who created it can still invite and the server admin belongs to that organization. The panel says when an invite only works for people who already have an account.
- When the member list fails to load, the page shows the error and a "Try again" button that keeps the search and filter. The member search uses at most the first 120 characters.
- Signing in opens the newest team you joined instead of your empty personal organization, and `runelay login` shows which organization the computer will use.
- An invite opened in the wrong account shows the signed-in email and lets you use another account.
- If your active organization changes, for example because you were removed from a team, the panel reloads and refuses a save meant for the previous one.
- New built-in role Viewer: it reads the panel and connects agents, but changes nothing and its agents only run read-only connector tools.
- New permission `connections.write`: running connector tools that are not read-only. Owner, Admin and Member have it, and every existing custom role receives it on upgrade, so nobody loses access.
- API keys without an owner can only run read-only connector tools. Create a new key to run the others. On upgrade, an old key without an owner goes to the organization's only member; in a team with more people it stays without an owner.
- Deleting a custom role that someone holds, or that a pending invite uses, requires the permissions of the Member role those people fall back to.

### Connectors

- Tools of a remote or local MCP server that answer outside their own output schema, such as Google Search Console, return the data instead of failing with "Structured content does not match the tool's output schema".
- `execute` no longer fails with an internal `Aborted(...)` error when a connector returns a few MB of data. Results that fit in the memory limit are returned, and larger ones get the message about the limit.
- Searching tools waits at most 5 seconds for a connector that is still opening. It keeps opening in the background and shows up in a later search, so one stuck connector no longer holds the others for a minute or more. Opening a remote or local MCP connector now gives up after 2 minutes.
- Local command connections (`RUNELAY_ENABLE_STDIO`) can only be created or edited by the server admin, the first account on the server, and only start in organizations that account belongs to.
- Saving a connector in "Settings" keeps the query parameters of an OpenAPI connection and the exact arguments of a local command, including empty ones and those with spaces. The command field accepts quotes, and an unclosed quote shows an error instead of being saved.
- Importing a client config file no longer skips servers that only have "executor" as part of the name or address, like `task-executor`. The runelay gateway itself is still skipped, now also under its old name `runeley`.
- Installing a connector that needs sign-in opens the sign-in in the current tab when the browser blocks the new one. Before, the panel said it was installed without asking you to sign in.
- With more than 250 connected MCP servers, a tool call no longer waits up to 30 seconds for a free connection. Docker and the desktop app now allow 1024 simultaneous outgoing requests instead of 256; set `BUN_CONFIG_MAX_HTTP_REQUESTS` to use another limit.
- The connector catalog opens right away with the list already on the server and updates the community list in the background, so a slow or unreachable runelay.cloud no longer holds it. Searching still waits for the updated list.

### Command line

- A `runelay login` approved in the browser but not picked up by the terminal before its 5-minute code expires now has to be started again. Before, the approved login could still be picked up after that.

### Activity

- The Activity page has a "Usage" view: calls, error rate, estimated tokens and last use of each agent, with period, search and sort. People who manage members can also see it by member; everyone else sees only their own usage.
- Estimated tokens count the text runelay sent back to the agent, starting with this version. They do not include the conversation with the model.
- When none of a row's calls are visible to you and the activity is not yours, its tokens show a dash. When only some calls are visible, the estimate still covers all of them, including private ones.
- Issuing an agent key again keeps that agent's usage in one row.
- The columns of the Usage table sort it: calls, error rate, tokens and last use.
- The slug of a deleted private memory or skill no longer shows up in the activity of teammates.
- `GET /v1/activity/usage` returns the same numbers in pages.

### Panel

- Changing the theme and the language in quick succession applies and saves both, and going back to the previous language right away is respected.
- With reduced motion on, the login art stays still without redrawing every frame, and it follows a change of that setting without a reload.
- The panel opens much faster on slow connections: the first load asks for about 20 script files instead of about 150.

### Memory

- The context brief stays within 12,000 characters with many pinned rules. When they do not fit, some rules show only name and slug, then the last ones are left out, and a line says how to read them all. Pin fewer rules or shorten descriptions to keep them whole.
- A root memory folder can be restricted to some roles, from the folder dialog or with `PATCH /v1/memory-folders/:id/access`. People without one of those roles, and their agents, no longer see the folder, its subfolders, its memories or their activity. Owner and Admin always see everything.
- Creating a restricted folder from the panel, or with `POST /v1/memory-folders/restricted`, applies the roles in the same write: the folder is never visible to the whole team, and a failure creates nothing.
- Moving a team memory between folders with different access follows the access it changes: hiding it from a role requires permission to delete memories, and showing it to more roles requires managing roles, from the panel. A bulk move is applied in full or not at all.
- `POST /v1/memories/import` and `POST /v1/skills/import` keep a new private item private to the person who imports it, and memories keep their folder. An import with a private item and no identified owner, or with a new memory in a folder that does not exist or that you cannot see, is refused in full. A private item never overwrites a shared one with the same slug: it is listed in `skipped`.
- Importing many memories through an agent no longer freezes the server: other requests are answered between items. If the member loses permission to write memories during the import, the remaining items fail.
- The memory graph and the memory health list open much faster on slow connections: the server now sends them compressed, about 8 to 10 times smaller.

### Skills

- Importing or syncing a `SKILL.md` no longer cuts the frontmatter at a line that only starts with `---`, such as `---note: text`.
- A skill added from a file as private is private from the first save, and no longer needs permission to delete skills. The panel uses the new `POST /v1/skills/upload/private`; on an older server it fails without saving anything.
- Adding skills from a GitHub link is up to four times faster: files of all chosen skills download together, up to 16 at a time. When GitHub answers that the limit was reached, runelay stops asking for more files.

### Policies

- Editing a tool policy keeps the quotes of a condition value that is itself quoted text, so saving without changes no longer alters which calls the policy matches.

### Search fields

- Leaving a page or switching tabs right after typing no longer runs the old search, and the field follows the active search when it changes elsewhere.

### Self-hosting

- `.env.example` starts with only `PUBLIC_URL` and `RUNELAY_SECRET` to fill in. The optional setup and updater tokens are now commented out, because leaving them blank stopped the server from starting.
- When another process, such as a backup, holds the database for a moment, runelay waits up to 100 ms for it. Before, a valid API key got a 401, saving failed with a 500 and the call was missing from the activity.
- The Docker container stops right away instead of waiting for Docker's stop timeout. New installs get this from the Compose file. On an existing install, add `init: true` to the `runelay` service, or use the new Compose file, and run `docker compose up -d` to recreate the container; updating only the image is not enough. Requests in progress when the container stops can still be interrupted.

## v1.3.9

### Connectors

- When the provider sends the browser back twice, such as after a double click on Expo's account picker, a sign-in that already worked no longer shows "Sign-in failed".

## v1.3.8

### Connectors

- The connector screen lists the connector's tools, with search, a read or write filter and the parameters of each one. Linked context stays on the page; account, visibility, read cache and the OAuth client moved to "Settings".
- After signing in to a connector from the web panel, the original tab opens that connector instead of staying on the catalog. If the sign-in fails, the error stays on the screen.
- `GET /v1/sources/:name/tools` returns the tools of a connector in pages.

### Desktop

- Smaller download: the macOS (Apple Silicon) installer goes from about 154 MB to about 108 MB.
- The local server inside the app starts in about half the time.
- Downloading an update removes the old installer first.

### Speed

- Searching memories and skills is faster, and so is the activity summary with a long history.
- A connector that is down no longer slows down every use of the others: it is tried again after 30 seconds, or right away when you reconnect it.
- The panel loads with compressed files and its own copy of the font, with no request to Google Fonts, and prepares lists when you hover their links.

### Panel

- Buttons have a thin edge and are slightly smaller, and the sign-in fields match the rest of the app on desktop.

## v1.3.7

### Connectors

- Community connectors approved on runelay.com show up in the catalog without a new version. The server reads the list from runelay cloud at most every 10 minutes, keeps the last one for offline use, and sends no identifier. `RUNELAY_COMMUNITY_CATALOG=0` turns it off.
- Connectors are submitted at [runelay.com/integrations/submit](https://runelay.com/integrations/submit/), without a pull request.
- SellTape joined the catalog.

### Desktop

- The update button in the panel now updates the app itself: it downloads the new version, shows when it is downloading, and turns into "Restart to update". Before, it sent you to the website to download the installer, even when the app had already downloaded the update.
- With the panel open in a browser, the button opens the runelay app instead of the download page.

## v1.3.6

### Skills

- Adding skills from a GitHub link lists every skill of the repository with all of them selected, and installs the chosen ones together. A skill that fails shows the reason in its own row and does not stop the others.
- `POST /v1/skills/github/install-many` installs up to 50 skills of one repository in a single request.

### Panel

- Buttons keep their width while loading instead of growing and pushing the field next to them.

## v1.3.5

### API

- A connector whose sign-in expires turns yellow ("Needs sign-in") on the first call that fails for lack of auth. Before, it stayed green until someone opened it and clicked Save and test, and agents got a generic `TOOL_FAILED`; now they get `NEEDS_AUTH`.

### Context brief

- The brief for Claude Code no longer lists your skills, since Claude Code already lists the ones `runelay pull` copies to `~/.claude/skills`. A short line tells it how to find them when they are not on disk, and the space goes to the memory index. Other agents, and requests without `client`, still get the list.

## v1.3.4

### API keys

- The "Key created" dialog lists each agent with its logo and an Install button that opens that agent's command or config, instead of showing every snippet at once.

### Catalog

- Guara Cloud and Pilot Status join the community catalog.

## v1.3.3

### Community catalog

- Community servers are read from `catalog/community/` when runelay is built, so an approved submission ships in the next release with no extra step from a maintainer.
- Dependency updates (Hono, Vite, Motion and others).

## v1.3.2

### The Mac app updates itself

- On macOS, runelay now installs updates on its own: it downloads the new version, checks it against the signed `SHA256SUMS`, replaces the app and restarts. Before, the Mac app sent you to the releases page and macOS blocked the downloaded app.
- If the in-place update fails, the app opens the downloaded installer, as before.
- Coming from v1.3.1 or earlier, update by hand one last time: `curl -fsSL https://runelay.com/mac | sh`.

## v1.3.1

### Installing skills from GitHub

- Skill installs from GitHub can authenticate with a `GITHUB_TOKEN`, so large repos no longer hit the anonymous rate limit. Set it in your environment (see `.env.example`).
- Binary files in a skill repo are skipped instead of counting against the package limit, the limit went up to 5,000 files / 50 MB, and files download six at a time.

## v1.3.0

### Teams move to runelay cloud

- Teams are now part of runelay cloud only. The self-hosted edition no longer has the Team menu, the members and roles pages, invite links or the `/v1/organizations/members`, `/v1/organizations/invitations`, `/v1/organizations/roles` and `/v1/invitations` endpoints.
- Signing up with an invite link is gone. To open sign-up to more people, set `ALLOW_SIGNUP`.
- The `RUNELAY_REQUIRE_EMAIL_VERIFICATION` setting is removed, since it only applied to accepting invites.
- Existing data is kept: people who already joined an organization keep their access and role, and private items stay private.

## v1.2.6

### Tool annotations

- The memory and skill write tools now declare MCP tool annotations. `write_memory`, `import_memory`, `update_memory` and `create_folder` are marked as non-destructive writes, since every memory change keeps the previous version. `write_skill` and `write_skill_file` are marked as destructive, since they overwrite a skill without keeping a version. Without annotations, MCP clients have to treat every write tool as destructive.

## v1.2.5

### Simplified Chinese

- The web panel and the desktop app speak Simplified Chinese (zh-CN), picked automatically from the browser or system language or in Settings → Preferences.
- The desktop app's native menus, dialogs and notifications now follow the selected language (pt-BR, English or Chinese) instead of always Portuguese.

## v1.2.4

### Community catalog

- Anyone can submit a remote MCP server to the catalog, from runelay.com/integrations/submit or with a pull request that adds one JSON file to `catalog/community/`. Approved servers show up in a new "Comunidade" / "Community" section of the connectors catalog.
- Every submission is tested live in review: the server must answer and its login type must match what was declared.

### Telemetry

- Self-hosted servers send an anonymous ping (instance id, version, platform, OS and CPU) to runelay cloud shortly after starting and once a day. Turn it off in Settings → Server, with `RUNELAY_TELEMETRY=0` or with `DO_NOT_TRACK=1`. See the README for exactly what is sent.

## v1.2.3

### Read cache

- Each connection can cache read-only tool results for 1 minute up to 24 hours ("Read cache" in the connection settings). Any write or change on the connection clears it, and activity marks the calls served from cache.

### Connectors by prompt

- Agents add connections through `execute`: `runelay.search_catalog`, `detect_auth`, `install_catalog`, `add_connection` (remote MCP or OpenAPI, secrets only by reference) and `remove_connection`. Sign-in stays with the person through the connection page.

## v1.2.2

### Policies and approvals

- Tool policies per connection, tool and argument value: allow, block, or require human approval (for example, "ask before a refund above 1000"). Every connector call is checked, in `execute`, `execute_write` and the direct tool mode.
- A call that needs approval fails with `APPROVAL_REQUIRED` and opens a request. Once approved, the same call (same arguments, same person) runs once within an hour. Pending requests expire after 24 hours.
- Settings → Policies manages the rules. Approvals is a read-only history of who asked, with which API key, and who decided.
- New permissions `policies.manage`, `approvals.decide`, and `policies.agent` / `approvals.agent` to do the same through an agent (API key or MCP). Agents get `runelay.list_policies`, `create_policy`, `update_policy`, `delete_policy`, `list_approvals` and `read_approval`.

### Desktop

- Updates install in place: the app downloads the new version in the background and offers "Reiniciar para atualizar" / "Restart to update", which swaps the app and relaunches it. The download is checked against the release's signed `SHA256SUMS` before installing; if it doesn't match, the app opens the releases page instead.
- On macOS this needs a Developer ID signed app. Ad hoc signed builds keep downloading the `.dmg`.
- Releases now ship `runelay-mac-*.zip`, `latest*.yml` and `.blockmap` files for the updater.
- The app also covers runelay cloud workspaces: connector sign-in opens in the system browser and comes back through `runelay://open`. The separate "runelay cloud" app is retired.

## v1.2.1

### Desktop

- The app reports its real version. Since v1.1.12 it said 1.1.11, so "Buscar atualizações…" kept offering an update that was already installed. The release build now stamps the version from the tag.

### Docker

- `ghcr.io/runelay/runelay:latest` points to this release, so `curl -fsSL runelay.com/install | sh` installs the free self-hosted version.

## v1.2.0

### CLI

- The CLI moved out of this repository. It ships only on npm: run it with `npx -y runelay <command>`. Commands are unchanged and it works with any server, self-hosted included.
- Releases no longer ship `install-cli.sh` or `runelay-*` CLI binaries.

### Desktop

- Agent setup runs the `runelay` CLI from the PATH and falls back to `npx -y runelay@latest` when it is not installed.

### Web

- The setup guide command is now `npx -y runelay setup <server>`.

### Self-hosted

- Self-hosted runelay is free: every feature works without a license key. The gateway no longer refuses tool calls, and teams (invitations, roles), private context, visibility and bulk actions are always available.
- Removed the `/license` paywall, the License settings page, the team upsells, `GET`/`POST /v1/system/license`, the `RUNELAY_LICENSE` variable, the `LICENSE_REQUIRED`/`LICENSE_INVALID` errors and the desktop `runelay://activate` link. A key stored by an earlier version stays in the `settings` table, unused.

## v1.1.12

### Desktop

- The Servidor menu has "Conectar ao runelay cloud…" and "Adicionar servidor…": add or switch servers from a native window, without signing in to any server first.
- When the server stops answering, the app retries quietly for about 15 seconds before showing the dialog, and "Trocar servidor" opens the server chooser instead of switching to this computer.

### CLI

- `connect`, `doctor` and `pull` only count an agent as installed when its executable is on the PATH, in a known install location or, on macOS, in Applications. Leftover config folders no longer get an API key.

### API

- Sealed values pass an explicit `utf8` encoding, so sealing works on runtimes that require it (runelay cloud).
- Approving a CLI sign-in deletes the API key it created when a later step fails, instead of leaving an orphan key.

## v1.1.11

### Desktop

- Fixes the desktop app failing to start in v1.1.10 with `ERR_MODULE_NOT_FOUND` for `server-guard.js`: the module is now packaged with the app.

### CI

- Desktop tests run in CI, including a check that every file the packaged app loads is listed in the electron-builder `files`.

## v1.1.10

### Web

- The setup screen title now speaks to you: "Set up your runelay" ("Configure seu runelay" in Portuguese).
- The setup token hint moved into an info tooltip next to the field label.
- On runelay cloud (`RUNELAY_CLOUD_MODE=true`) the support button is hidden from the account menus and the setup celebration. `GET /v1/system/version` returns a new `cloud` field.
- On runelay cloud, the setup guide shows a card to open the workspace in the desktop app or download it, and the account menu gets "Open in the desktop app".

### Desktop

- `runelay://connect?url=<https address>` links connect the app to a server after a native confirmation. A server already in the list is switched to; a new one is added.
- The server chooser has a "runelay cloud" option: type the workspace name and the app connects to `https://<name>.runelay.cloud`.
- Adding, switching, renaming and removing servers now work while a remote server is active. Requests from a remote server's page always ask for a native confirmation that names the page that asked.

### CI

- Checks run as parallel jobs (lint, typecheck, api tests, cli tests) that only start when their files change, behind a single `CI ok` gate.
- CLI tests run with coverage, with a per-file floor and a total line and function floor.
- Releases publish runelay to the official MCP registry as `io.github.runelay/runelay`.

## v1.1.9

### MCP

- `GET`, `DELETE` and any other non-`POST` request to `/v1/mcp` now gets `405 Method Not Allowed` with `Allow: POST`, instead of an empty SSE stream that never answered. MCP clients that probe the stream, like Antigravity CLI, no longer hang on `initializing...`. Calls without credentials still get `401`.

## v1.1.8

### Web

- The bulk action bar for memories and sources sizes to its content and stays on one line, instead of stretching to the list width and pushing the last action onto a second row.

### Desktop

- Running the desktop app unpackaged on macOS no longer registers the bare Electron binary as a login item.

## v1.1.7

### MCP

- Agents can manage memories without the panel: `runelay.list_memories` (paginated, filter by folder name or id, type, visibility, pinned and query), `list_folders`, `list_memory_versions`, and, inside `execute_write`, `update_memory` (one slug or up to 200, no body needed), `delete_memory`, `delete_skill` and `create_folder`. With `RUNELAY_ENABLE_EXECUTE=false` the same operations are direct tools.
- `search_context` results carry `type`, `folder`, `folderId` and `updatedAt`, so an agent can choose what to open without reading each memory.
- `import_memory` keeps `folder`, `folderId` and `visibility` instead of dropping them.
- The types in `codemode.describe` match what `read_memory` returns (`folderId`, `pinned`, `visibility`, `brokenLinks` and the rest).

### Security

- Pinning is panel-only: with an API key, setting `pinned` on `POST`/`PATCH /v1/memories` returns `403`, and `runelay push` keeps the stored value. Agents can no longer pin a memory by any path.

## v1.1.6

### Secrets

- New personal secrets, under Connections → Secrets, for values an agent has to use itself, like the login of a test environment. The value is encrypted on the server, never shown back, and stays out of search, the brief and snippets.
- Each secret belongs to whoever created it and is granted to that person's own API keys. Pick the keys from a searchable list.
- Agents read one with `runelay.read_secret({ name })`, only inside `execute_write` and only with a granted key. `runelay.list_secrets()` shows the names granted to the calling key. Every read attempt shows up in that key's activity, never with the value.
- `runelay secrets` in the CLI lists the names granted to its key. Creating, rotating, renaming and deleting stay in the panel; API keys get `403` on `/v1/secrets`.

### Brief

- The memory index in the brief splits its space across folders, so the first folder no longer hides the others, and lists every folder with its count.
- `GET /v1/context/brief` takes `folder` (name or id) to index only that folder plus unfiled memories, and `scope=index` to return just the index.
- `runelay pull --folder <name>` writes that folder's index to `./CLAUDE.local.md`.

### Skills

- `push`, `migrate` and the desktop sync no longer pick up Cursor's built-in skills from `~/.cursor/skills-cursor`.
- `pull` removes the copies it made of skills that were disabled or deleted on the server. Your own skill folders are never touched.

### Memories

- Delete memories in bulk: select them in the panel and choose Remove, or call `POST /v1/memories/bulk/delete`.
- Similar-memory hints also compare the body and show up when you update a memory, not only when you create one.

## v1.1.5

### API

- Large OpenAPI specs connect again: the `$ref` limit now applies to each operation (10,000 nodes) with a ceiling for the whole spec (250,000), instead of 10,000 for the whole spec. The Dokploy spec, with 604 operations, failed with "A spec expande $ref demais."
- Agent keys created before v1.1 can write again: on startup, keys with no owner are given to the organization owner, so `write_memory` and other writes no longer fail with "Seu cargo não tem permissão para isso." after upgrading.

## v1.1.4

### Web

- Click an installed connector in the catalog to open it, no need to go through the ⋯ menu.
- The connector page is cleaner: only the login button stays up top, and Test, Rename, Add another account and Remove live in the ⋯ menu.
- The "needs login" warning no longer repeats what the status already says.

### Connections

- When a server refuses automatic app registration, like Meta's MCP, the error explains how to log in with your own OAuth client.

## v1.1.3

### Desktop

- On macOS the title bar is gone: the window buttons sit on the app itself, over a top strip you can drag the window from.
- The side panel and the page join into one surface below that strip, and only the page content scrolls.

### Web

- The sign-in art is drawn live instead of a video: sharp on any screen, and it follows the light and dark theme.

## v1.1.2

### Web

- Memory folders moved to the side panel: each folder shows its color and memory count. Click one to filter, click it again to clear. Create, edit and delete folders from there.
- Memories can change visibility in bulk: select them, or a whole folder with Select all, and share them with the team or make them only yours.
- Select sits next to the memory filters.
- The memory editor shows Pinned, Folder and Visibility in one row, and Type is a select.
- The memory graph colors its largest clusters of linked memories. Memories in a folder keep the folder's color.

## v1.1.1

### Security

- Sign-in and signup are rate limited per IP and per account, and repeated wrong passwords lock the account for a growing interval. Behind a reverse proxy, set `RUNELAY_TRUSTED_PROXY` (the number of proxies, or `cloudflare`) so each visitor is counted separately; without it every request shares the proxy's limit.
- CLI keys expire after 90 days. Run `runelay login` again when one expires. Keys created for agents inherit the remaining lifetime of the key that created them.
- An API key is shown once, when it is created. It can no longer be revealed later; create a new key if you lost it.
- `runelay login` shows a code you type on the approval page, which also shows where the request came from.
- Changing the address, credentials or name of a shared connection needs the permission to manage shared connections. Members keep editing their own private connections.
- Secrets in connection headers, environment variables and query parameters are hidden in every listing, for people and for agents.
- Removing a member also removes their private connections. Their pending invites stop working.
- Invite links work once, and only while the person who created them can still invite.
- The activity log no longer shows calls to other people's private memories, skills and connections.
- Request bodies are limited to 1 MB (25 MB for imports), and the gateway limits requests per key, per person and per organization. Tune them with `RUNELAY_BODY_LIMIT_BYTES`, `RUNELAY_IMPORT_BODY_LIMIT_BYTES` and the `RUNELAY_*_RATE_LIMIT_PER_MINUTE` variables.
- The data directory and database files are created readable only by their owner, and stored credentials are bound to the organization and connection they belong to.
- Only instance admins can check for and install server updates.

### Desktop

- The app asks for confirmation, naming the organization, before it saves an agent key.
- Updates install only when the download matches a signed checksum list.

### Web

- The sign-in page has a new look.

### Maintenance

- The OAuth broker moved out of this repository.
- Dependency updates.

## v1.1.0

### Teams

- Invite people with a link (optional label, 7-day expiry). A valid invite allows signup even when signup is closed.
- Built-in roles (owner, admin, member) plus custom roles with grouped permissions. These permissions apply to the panel and to the agent gateway.
- Sources, memories and skills can be shared with the team or kept private.
- Bulk visibility changes, and bulk linking of memories and skills to connections.
- Memory folders: colored folders, a folder filter, bulk move, and a `folder` filter for agents.
- Team features require an active license. Members can no longer delete memories or skills by default.

### Agents

- The MCP gateway follows Code Mode. Agents get a single `execute` tool that chains searches, reads, writes and connector calls inside runelay, and only the final result returns to the agent. This means fewer round trips and fewer tokens.
- Setup instructions now tell agents to call runelay through the `execute` tool.
- Set `RUNELAY_ENABLE_EXECUTE=false` to keep the previous tools. They are now marked read-only where they only read, and `read_memory` accepts up to 10 slugs.

### Desktop

- Clicking the menu bar icon opens a quick panel:
  - search or save a memory;
  - today's agent calls and a 7-day trend;
  - connected accounts and recent calls;
  - an "Explore connectors" link;
  - Copy URL.
- Right click keeps the menu.
- Server and CLI ship as one binary, and only English and Portuguese Chromium locales are bundled, which makes the app smaller.
- The window opens as soon as the local server is ready.
- Dependency updates patch the `tar`, `cross-spawn` and `glob` advisories.

### Web

- The initial JavaScript is smaller (501 KB → 230 KB): motion features load lazily, translations load per language, and route search parsing no longer pulls zod.
- Hashed assets are served with an immutable cache.
- The license page has a sign-out button.

## v1.0.2

### Connectors

- A remote MCP connection recovers on its own when the server drops the session (restart or idle expiry). On a 404, the gateway opens a new session and retries the tool call once, so you no longer have to reconnect from the panel.

## v1.0.1

### Desktop

- The menu bar icon now shows in remote mode too, not only when "open at login" is on, so closing the window keeps runelay running there.
- The Dock icon shows while a window is open, or always when "Show in Dock" is checked.

### Web

- Settings → License no longer shows the key field when the license is already active. It still shows when opened from a `runelay://license?key=…` link, so a new key can replace the current one.

## v1.0.0

### License

- runelay is now licensed under FSL-1.1-MIT (Functional Source License, converts to MIT two years after each release). v0.6.12 and earlier remain MIT.
- runelay now needs a license key: one-time, per installation, unlimited users. Without one, the MCP gateway refuses tool calls and the panel shows a full-screen paywall at `/license`. The instance admin activates by pasting the key there, setting `RUNELAY_LICENSE` (Docker), or opening a `runelay://activate?key=…` link in the desktop app.

### Connections

- Google Calendar asks for `calendar.calendarlist.readonly` instead of the full `calendar` scope, next to `calendar.events`. The tools stay the same: `calendar_list_calendars` only reads the calendar list, and the event tools run on `calendar.events`. Connections that already granted `calendar` keep working without signing in again.

## v0.6.12

### CLI

- `runelay pull` and `runelay sync` now materialize enabled skills across every detected local agent (`~/.claude/skills`, `~/.agents/skills`, `~/.codex/skills`, `~/.cursor/skills`, `~/.grok/skills`, `~/.gemini/skills`, `~/.gemini/config/skills` for Antigravity, and `~/.config/opencode/skills`), fetching each changed skill once in batches while preserving unmanaged local folders per target. Added `--agents` / `-a` and `--skills-dir` filters.

### Web

- Added manual MCP configuration snippets and agent logo matchers for Gemini, Antigravity, and OpenCode in the API Keys dialog and Setup manual agent selector.
- The Add skill dialog picks the skill from a dropdown that matches the link field instead of the browser's native select, and the Find button lines up with the field.

## v0.6.11

### Web

- The Installed list in the sidebar groups extra accounts of the same connector (`gmail` and `gmail_2`) under one row with the account count. The group opens on click, or on its own when you are on one of its accounts, and its status dot shows the worst status among them. Google accounts show their email.

## v0.6.10

### Security

- Connection URL hashes stored in the database are now keyed with `RUNELAY_SECRET` (HMAC-SHA256) instead of a plain SHA-256, so a URL that carries a token can't be guessed from the database file alone. Existing rows are rehashed on startup.

### Desktop

- The update check looks for releases in `runelay/runelay`. Since the repository moved to the organization, apps up to v0.6.9 no longer find new versions on their own: install this one from the releases page once and updates work again.

### Self-hosting

- `compose.yaml`, the install scripts and the docs point to `runelay/runelay` and the `ghcr.io/runelay/runelay` image.

## v0.6.9

### Gmail

- `gmail_reply` answers an email in the same thread, with `In-Reply-To`, `References` and "Re:". `replyAll` also copies the original To and Cc, leaving out the connected account.
- `gmail_modify_labels` marks emails read or unread, archives them and adds or removes labels by name, creating missing ones. It needs `gmail.modify`.
- `gmail_search_messages` searches individual messages (not threads) and returns each one's labels and whether it is unread.
- The read tools also accept a connection with `gmail.modify` instead of `gmail.readonly`; their descriptions and the missing-scope error now say so.

### Desktop

- On macOS, the menu bar icon's menu has **Mostrar no Dock**. Turn it off and the app leaves the Dock and the app switcher (Cmd+Tab) but keeps running in the menu bar. The choice survives updates.

### Self-hosting

- The Docker image builds on Bun 1.4.4. Dependency updates, including Hono 4.13 and fumadocs 16.19.4 for the docs.

## v0.6.8

### Connections

- Google connections can use your own Google Cloud OAuth client, set on the connection's page. runelay then signs in and refreshes tokens with Google directly instead of through the broker, and asks for any extra scopes you list, such as `https://www.googleapis.com/auth/drive` for full Drive access. Google requires the client secret. Changing the client drops the old login.

### Gmail

- New Gmail read tools: `search_threads` (Gmail search syntax, with subject, sender, date and snippet of each thread's latest message), `get_thread`, `get_message` (decoded plain-text body, HTML converted to text) and `list_labels`.
- They need `gmail.readonly`, so they work once the connection uses its own OAuth client with that scope. The default connection still only asks for `gmail.send`.

### Google Drive

- New Drive tools: `drive_get_file`, `drive_read_file` (text, base64, or a Docs/Sheets/Slides export), `drive_create_folder`, `drive_update_file` (rename, move, trash, restore), `drive_upload_session` (a resumable upload URL for files of any size) and `drive_download_link` (a signed link, valid for one hour, that downloads any file with a plain GET).
- `drive_list_files` searches by folder, sorts newest first, leaves trashed files out and returns size and parents. `drive_create_file` takes a folder and base64 content for binary files.
- With the default `drive.file` scope these tools only reach files runelay created, as before.

## v0.6.7

### Skills and memories

- Add skills from public GitHub repositories, skills.sh links, or Markdown and TXT files. Use Add skill in the dashboard or `runelay skills add` in the CLI.
- The memory search has a filter for types and pinned entries. The Context sidebar has direct links to Memories and Skills.

### Dashboard

- A connection's own page has a delete button next to Test and Reconnect, with the same confirmation as the connections list. Before, a connection could only be removed from the list.

### Catalog

- "Add another account" in an installed OAuth connector's menu creates a second connection for the same service under a name you choose (for example `calendar_work`) and opens its sign-in. You can also start from an existing connection’s details. Each connection has its own OAuth credentials and tool prefix, and Google prompts you to choose an account.

## v0.6.6

### Memory and skills

- The Memories page has a graph view, like Obsidian's: each memory is a node and every `[[slug]]` link is an edge, so clusters and orphan memories show at a glance. It is built from the new `GET /v1/memories/graph` endpoint.

## v0.6.5

### Memory and skills

- Agents without a global rules file, such as Cursor, now save a memory with `write_memory` as soon as the user asks them to remember something, instead of only acknowledging it. The MCP tool descriptions and server instructions tell every agent to do this.

## v0.6.4

### CLI

- `runelay setup` connects every agent on the machine in one command: it logs in, registers the runelay MCP, writes the global instructions and imports native memory.
- `runelay doctor` checks each agent's setup and says what to fix. `runelay home` opens an interactive menu, and `runelay sponsor` shows how to support the project.
- Every agent gets its own API key, so access can be seen and revoked per agent. Servers older than this release fall back to the shared key.
- For every agent, setup turns off native memory, installs the global instructions and approves only runelay's tools. Imported native memory files are archived.

### Memory and skills

- Agents write skills with `write_skill`, import many memories at once with `import_memory`, and `write_memory` points out similar memories so duplicates get updated instead of created.

### Connections

- OAuth goes through a relay that publishes a client ID metadata document (CIMD), so servers that only accept CIMD, such as Vercel, now connect.
- Asana, HubSpot and Box are no longer in the catalog.

### Panel

- Setup is now a per-agent onboarding: a checklist, desktop or manual setup, a success screen, and the MCP endpoint ready to copy.

### Desktop app

- The desktop app bundles the CLI and syncs skills locally, so connecting agents needs no terminal.
- On macOS the menu bar icon is the runelay mark on its own, the same size as the other icons there and readable on light and dark bars. It used to be the whole app icon shrunk to 18 points, which left the mark tiny.

### Site and docs

- The site's setup pages and CLI previews show the new onboarding, and the agent and integration guides are updated. runelay.com/cli serves the installer from the latest release.

## v0.6.3

### Catalog

- Doop (OAuth) is in the catalog: a design canvas where agents build screens as real HTML and CSS and you review and approve them.

### Desktop app

- The desktop app tells you when a new version is out, also when it is pointed at a remote server. It checks on open and every six hours, downloads the installer for your system into Downloads and opens it. "Buscar atualizações…" in the app and tray menus checks on demand, and a version can be skipped.
- "Open when the computer starts" also works when the app is pointed at a remote server. With it on, the app opens hidden in the tray and closing the window keeps it there; with it off, nothing changes for remote servers.

### Panel

- Connections that use your own OAuth client can list the scopes to ask for, one per line, instead of every scope the server advertises. For Gmail that means you can leave out full mailbox access and delete. Changing the scopes asks you to log in again.

## v0.6.2

### Desktop app

- The desktop app can open when the computer starts (hidden, straight to the tray) and keeps running in the tray when the window is closed, so agents always reach the local MCP endpoint. Toggle it in the first setup step or in Settings > Server.

## v0.6.1

### Catalog

- Conty (OAuth) is the featured connector, highlighted at the top of the catalog: agents run creator campaigns from the brief to the sales report.
- Firecrawl (API key) is in the catalog: web search, scraping and site crawling for every agent.

### Connections

- Google Calendar, Docs, Sheets and Slides now use Google's REST APIs with runelay's own tools. Google's MCP servers for those services require enrollment in the Google Workspace Developer Preview Program.
- Google Calendar: `calendar_list_calendars`, `calendar_list_events`, `calendar_create_event` and `calendar_delete_event`.
- Google Docs: `docs_read_document` and `docs_append_text`, next to `docs_create_document`.
- Google Sheets: `sheets_get_values`, `sheets_update_values` and `sheets_append_rows`, next to `sheets_create_spreadsheet`.
- Google Slides: `slides_read_presentation` and `slides_add_slide`, next to `slides_create_presentation`.
- The first sign-in of each Google connector asks only for that service's scopes.

### Fixes

- The panel no longer crashes on unknown Google services.

## v0.6.0

### Connections

- Google is one connector per service, each a one-click login through the hosted OAuth broker (`auth.runelay.com`) that asks only for its own scopes plus `openid`, `email` and `profile`.
- Google Calendar (`calendar`, `calendar.events`): list calendars and events, create, update and delete events, suggest times.
- Gmail (`gmail.send`): send an email with to, subject, body and cc. It can't read mail.
- Google Drive (`drive.file`): create a text file and list the files runelay created.
- Google Docs (`documents`, `drive.file`): create a doc, read and edit docs.
- Google Sheets (`spreadsheets`, `drive.file`): create a spreadsheet with rows, read and edit values.
- Google Slides (`presentations`, `drive.file`): create a deck with slides of text, read and edit decks.
- Google Forms (`forms.body`, `drive.file`): create a form and add text, paragraph, choice and scale questions.
- Google Meet (`meetings.space.created`): create a meeting space and return its link.
- Agents call them as `<connection>.<service>_<tool>` (for example `gmail.gmail_send_email`), plus `account_whoami` on each. Restricted scopes, such as reading Gmail or full Drive access, are not requested.
- GitHub signs in with one click through the broker (scopes `repo` and `read:user`). Its tokens expire and are refreshed automatically. Pasting a token still works.

### Panel

- Remote MCP connections can use your own OAuth client: paste a Client ID and, if the service gives one, a Client secret when adding or editing a connection. This is the way in for services without automatic client registration, such as Google. The secret is stored encrypted and never sent back to the panel.

### Broker

- The broker supports GitHub at `/github/callback` and `/github/token`.
- `auth.runelay.com/` redirects to runelay.com.
- Self-hosters running their own broker set `RUNELAY_GITHUB_CLIENT_ID` next to `RUNELAY_OAUTH_BROKER_URL` and `RUNELAY_GOOGLE_CLIENT_ID`.

### Fixes

- runelay's Google client ID is the default. v0.5.0 shipped a placeholder, so Google login failed unless `RUNELAY_GOOGLE_CLIENT_ID` was set.
- Google Calendar no longer asks for `calendar.calendarlist.readonly`.

## v0.5.0

### Connections

- Google Calendar, Google Docs and Google Sheets are in the catalog. They sign in with one click through runelay's hosted OAuth broker, with no Google Cloud project to set up. Each asks only for the scopes it needs, and the connection keeps a refresh token so it doesn't drop after an hour.
- OAuth broker (served at `auth.runelay.com`): a stateless Cloudflare Worker that holds runelay's registered OAuth apps for providers without dynamic client registration. It relays the login back to your instance and adds the client secret to token requests; it stores and logs nothing. Logins going to a remote instance show a confirmation page naming the destination, PKCE is required, only known parameters are forwarded, and requests are rate limited per IP. Run your own with `RUNELAY_OAUTH_BROKER_URL` and `RUNELAY_GOOGLE_CLIENT_ID`.

### Site

- Privacy Policy and Terms pages at `/privacy/` and `/terms/`, in English and Portuguese.

## v0.4.3

### Panel

- Settings: new Organization page to rename the organization, set its image and delete it. Deleting removes its connections, API keys, memories and skills, and is refused while it is your only organization or a member has no other one.
- Connections can be renamed from their detail page. The login, the config and the call history move to the new name; agents see the tools under the new prefix.

### Catalog

- Cloudflare (full account API, next to Cloudflare Docs) and Buffer (API key) are in the catalog.

### Docs

- Every docs page has its own share image.

## v0.4.2

### Panel

- Adding a remote MCP now detects how it signs in. OAuth servers (Figma, Linear, GitHub Copilot) say the login opens on save and hide the Headers field; servers that need a key say so.
- "☕ Support the project" in the profile menu and on the setup celebration, opening GitHub Sponsors.

### API

- `POST /v1/sources/detect-auth`: classifies a remote MCP as `oauth`, `header`, `none` or `unknown` from its `WWW-Authenticate` challenge or OAuth protected resource metadata.
- Imported OAuth accounts accept a `clientSecret` and `scope` up to 20,000 characters, so `runelay migrate` no longer fails with "Too big: expected string to have <=2000 characters".
- CLI login codes are drawn with `crypto.randomInt`.

### CLI

- `runelay open` opens the dashboard in the browser.

### Install

- When Docker has no free address pools, the installer explains how to recover (`docker network prune -f`) instead of stopping with the raw error.

### Docs

- New docs site at [docs.runelay.com](https://docs.runelay.com): quickstart, self-hosting, CLI, integrations, migrate guides, troubleshooting, FAQ and more.

## v0.4.1

- Dashboard lists (top connectors, most used tools, recent skills and memories) stop growing and scroll inside their card.
- The collapsed side panel no longer shows a sliver of its content next to the rail.

## v0.4.0

### Panel

- New Activity page: every call your agents made through runelay, live. Stats for the last 7 days, filters by agent, connector and status, search, and a timeline grouped by day with each agent's logo, the connector, the tool, duration and time.
- Sidebar sections collapse like an accordion and remember their state.
- No more elastic overscroll on the page.
- Removed the "Soon" placeholders for Tools and organization Settings.

### API

- `GET /v1/activity/calls`: paginated tool calls with filters by agent key, connector, status and search, all on the server.

## v0.3.5

- `runelay pull` fetches skills in batches of 50 through a new `POST /v1/skills/export`, instead of one request per skill and per file. Pulling many new skills no longer hits the per-key rate limit and blocks the agents that share the key.

## v0.3.4

- Running `runelay migrate` again no longer touches connections that already work. Before, a second import could replace fresh tokens with stale ones from an agent, or reset a token header added in the panel, and the connection asked for login again.

## v0.3.3

- The Docker image is about 4x smaller: a two-stage build ships one compiled server binary, the panel and a minimal Debian, with no Node or `node_modules`. Download drops from about 278 MB to about 66 MB, and idle RAM from about 86 MiB to about 52 MiB in our test.
- The image no longer includes Node, so local MCP servers launched with `npx` need the desktop app or a custom image.
- Site: `/benchmark` page comparing runelay and Executor, and a Benchmark link in the navigation.

## v0.3.2

### Desktop app

- First open asks where runelay runs: on this computer or on a server you already have. Pick a card, press Continue, and a short confirmation plays before the panel opens.
- Keep several servers and switch between them from Settings or the Server menu. Adding a server checks that the URL answers as runelay first.
- If a remote server is down, the app offers to retry or go back to this computer.

### Settings

- New Settings area with its own navigation: Server, Profile, Preferences and About.
- Server shows the address, status, version and the MCP endpoint for agents.
- Change your name inline and upload or remove a profile photo.
- Sounds, theme and language live in Preferences.
- About links to the GitHub repository and, in the browser, to the desktop download.

### Language

- The whole panel is available in Portuguese and English, with dates and numbers following the chosen language.
- Switching language or theme plays a short page transition.

### Panel

- Removing a memory, API key or connection asks for confirmation in a popover next to the button. Signing out asks too.
- An empty overview shows a blurred preview of the charts instead of a bare message.
- Charts use the runelay colors.

## v0.3.1

### Overview

- Calls to memories, skills, context search, tool search and the connection list now count as activity, so the overview no longer stays on "Nenhuma chamada ainda" for agents that mostly read context.
- New charts: daily activity split into connectors and context, usage by type, top connectors with their logos, recent skills and recent memories, and a 30-day error strip.
- One tooltip per chart that follows the hovered bar or segment.
- KPI numbers roll into place when the page opens.

## v0.3.0

### Desktop app

- runelay as a desktop app for Mac (Apple silicon and Intel), Windows and Linux (AppImage, x64 and arm64). It runs the whole server on `127.0.0.1:4312`, no Docker needed, and opens the first-account screen on its own.
- The secret lives in the system keychain (Keychain, DPAPI or the Linux keyring) when one is available. Links to other sites open in the browser.
- Local MCP servers by command are on in the app, since it runs on your own machine.
- In the app, the update button opens the download page instead of the Docker command.

### Server

- The server compiles to a single binary with the QuickJS sandbox embedded, so `execute` works outside Docker too.

### Site

- `bot.runelay.com/download` lists every platform with its download buttons and the latest version.

## v0.2.2

- A small gap between the rail and the page when the side panel is collapsed.
- New releases show up in the panel within 10 minutes instead of an hour.

## v0.2.1

- Connectors that sign in with a token (GitHub) ask for it in a dialog, on install and on the installed card, instead of opening a browser login that cannot work.
- After a browser login, the login tab tells the panel it is done and closes itself, and the panel refreshes on its own.
- A repeated OAuth callback no longer wipes the tokens of a connection that just connected, and no longer shows a stale "login failed" next to a green connection.
- A provider that only lets approved apps sign in now gets a clear message instead of a raw 403. Figma and Intercom left the catalog for that reason.
- The catalog refreshes connection status after an install.

## v0.2.0

### Panel

- Update button in the rail when a new release is out, with the release notes and a confirmation before updating. The page reloads by itself on the new version.
- Current version shown in the account menu.
- Hide the names of memories and skills with one click, with an animated mask.

### Server

- One-click update for owners and admins through an optional `updater` service (Watchtower) in `compose.yaml`. The installer generates `RUNELAY_UPDATER_TOKEN`.
- `GET /v1/system/version` reports the current and latest release, checked against GitHub at most once an hour.

## v0.1.2

- The project lives at `github.com/Andsu-dev/runelay` again, and the Docker image is back at the public `ghcr.io/andsu-dev/runelay`.
- The `execute` sandbox releases its host handles when setup fails before the code runs.
- CI with tests on every pull request, Dependabot and community health files.
- Includes everything from v0.1.1: first-access setup screen and the guided setup as the first screen after signing in.

## v0.1.1

- First access: a fresh server opens a "Configurar este runelay" screen that asks for the setup token (or the whole link) instead of a plain sign-in.
- After signing in, the guided setup is the first screen until it is complete.
- Docker image and links now live under the `runelay` GitHub organization: `ghcr.io/andsu-dev/runelay`.
- Short install URLs: `curl -fsSL bot.runelay.com/install | sh` and `curl -fsSL bot.runelay.com/cli | sh`.

## v0.1.0

First public version of runelay: one MCP endpoint for every account, skill and memory your agents use. Open source and self-hosted.

### Install

```sh
# server, on any machine with Docker
curl -fsSL https://github.com/Andsu-dev/runelay/releases/latest/download/install.sh | sh

# CLI, on your computer
curl -fsSL https://github.com/Andsu-dev/runelay/releases/latest/download/install-cli.sh | sh
runelay migrate
```

### Gateway

- MCP endpoint at `/v1/mcp` with nine tools: `list_connections`, `search_tools`, `call_tool`, `execute`, `search_context`, `read_memory`, `write_memory`, `read_skill`, `read_skill_file`.
- `execute` chains tools in JavaScript inside a QuickJS WebAssembly sandbox: fresh per run, no filesystem, network, process or timers, 32 MB of memory and CPU and wall-clock limits.
- Connections: remote MCP with OAuth (dynamic client registration and PKCE), local MCP by command, and OpenAPI specs turned into tools.
- Catalog with ~25 curated MCP servers (Linear, GitHub, Notion, Figma, Vercel, Supabase, Sentry, Stripe and more), installed in one click.

### Context

- Skills (`SKILL.md` with files) and memory (`[[linked]]` notes) per organization, with full-text search, versions, backlinks and a health report (stale, broken links, isolated).
- Context routing: a short brief (pinned rules and an index) synced into `CLAUDE.md` and `AGENTS.md`, the rest fetched on demand through MCP. Agents write new facts back with `write_memory`.

### CLI

- `runelay login` finds your server (`~/runelay/.env` or `localhost:4312`) or asks for the URL, then authorizes in the browser with a code. No keys to paste.
- `runelay migrate` brings MCP servers, memories, skills and instructions from Claude Code, Codex, Cursor, Grok, Gemini and OpenCode in one command. Accounts already logged in on the machine (Grok, Codex and Claude Code credentials) arrive connected; the rest go to a reconnect queue in the panel.
- `status`, `push`, `pull` (brief plus skills materialized into each agent's folder), `sync`, `connect` (registers runelay in every client), `import` and `logout`.
- Single binaries for macOS (arm64, x64) and Linux (x64, arm64).

### Panel

- Organizations with their own connections, skills, memory and API keys.
- Overview with call metrics, connectors catalog and installed list, skills, memory, API keys with a per-key activity timeline, guided setup with a progress timeline, and a reconnect queue that walks through every pending login.
- Monochrome interface with light and dark themes, motion and optional 8-bit sound feedback.

### Security

- First account requires a one-time setup token (printed by the installer and in the server log); signups close afterwards.
- Connection configs, OAuth tokens and recoverable API keys encrypted with AES-256-GCM.
- Agents never see credentials: API key requests and `list_connections` get headers and env values hidden.
- Agents cannot pin memories, so a prompt-injected agent cannot plant instructions for every other agent.
- Local commands are off by default (`RUNELAY_ENABLE_STDIO`) and, when on, only owners and admins can create them, with a minimal environment.
- Private, loopback, link-local and tailnet addresses blocked on every outgoing request and redirect (SSRF and DNS rebinding).
- Rate limit per API key and an audit log of every request a key makes.
- Docker image runs as an unprivileged user with read-only application code.

### Distribution

- Docker image `ghcr.io/andsu-dev/runelay` for `linux/amd64` and `linux/arm64`.
- `install.sh` for the server and `install-cli.sh` for the CLI attached to every release.
