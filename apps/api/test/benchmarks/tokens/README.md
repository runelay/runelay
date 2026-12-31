# Token benchmark

Counts how many tokens an AI reads when everything is loaded directly, and how many it reads through runelay.

```sh
bun install
bun run bench:tokens
```

It needs Bun, Node.js (`npx`) and internet access. No account or API key is used. The benchmark starts runelay in the same process with a temporary database and deletes it at the end.

## What is counted

| Part | Loaded directly | Through runelay |
| --- | --- | --- |
| Connectors | Instructions and tool definitions of every server in `servers.json` | Instructions and tool definitions of runelay with the same servers connected |
| Context | The full text of every memory in the workspace | One `execute` call per task that searches the memories and reads up to 3 of them |
| Skills | The name and description of every skill in the workspace | One `execute` call per task that searches the skills and returns up to 3 of them |

Tokens use the `o200k_base` encoding over the JSON of the definitions. Context and skills show the average of the 24 tasks, and count both the call and its answer. The last line says in how many tasks the expected memory and skill came back.

## The workspace

The workspace belongs to a fictional agency with 260 memories, 60 skills and 24 tasks.

- `workspace.json` has 20 general memories, the skills and the tasks with their search words.
- `workspace.ts` adds 10 memories for each of 24 clients, such as budget, contract and contacts. The text of each topic follows the same model with different facts, so the search has to tell 24 similar memories apart.

A memory has about 80 tokens. The result is the same on every run.

## Result

The version after runelay 1.5.17, 31 December 2026:

| Part | Direct | runelay | Saved |
| --- | --- | --- | --- |
| Connectors (11 apps, 146 tools) | 49,112 | 2,629 | 94.6% |
| Context (260 memories) | 21,324 | 162 | 99.2% |
| Skills (60 skills) | 1,701 | 94 | 94.5% |
| Total | 72,137 | 2,885 | 96.0% |

The expected item came back in 24 of 24 tasks, for memories and for skills.

## Limits

- The definitions of runelay have a mostly fixed size. With one or two small servers, a direct connection uses fewer tokens.
- Every extra search or tool call during a task adds tokens. Only one memory search and one skill search per task are counted.
- Some clients already load tool definitions on demand. For them the difference in connectors is smaller.
- The direct side of context loads every memory in full. It grows with the workspace, and so does the saving. Clients that load only an index or part of the memories use fewer tokens.
- The memories, skills, tasks and search words are examples written for this benchmark. The search words name the client and the topic. Vague search words find less.
- The npm servers have fixed versions. The remote ones can change at any time, and so can their numbers.

## Use your own servers

Pass a file in the format of `servers.json`. Each entry has a `command` with `args`, or a `url`.

```sh
cd apps/api
bun run bench:tokens /path/to/servers.json
```
