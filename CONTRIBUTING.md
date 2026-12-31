# Contributing

Thanks for helping with runelay.

## Setup

Use Bun 1.5.0 for development.

```sh
bun install
cp .env.example .env          # PUBLIC_URL=http://localhost:5173 for dev
bun run seed                  # demo user, organization, connections and an API key
bun run dev                   # API on :4312, panel on :5173
```

## Before opening a PR

```sh
bun lint
bun fmt --check
bun run typecheck
bun test
```

Use `bun run fix` in place of the old `bun run check` to apply safe lint fixes and format files. Run `bun fmt` for formatting alone.

Use the built-in `bun lint` and `bun check` commands directly, without `run`. The latter checks types across all three workspaces from the root. CI uses `bun run typecheck` with TypeScript.

CI selects checks by changed paths. Shared packages, dependency manifests, the lockfile and CI setup changes trigger both app typechecks. Catalog data runs through the API tests. Desktop changes run the desktop suite.

For a focused check in a fresh worktree, use the commands for the area you are changing.

| Area | Install from the root | Check |
| --- | --- | --- |
| Lint and formatting | Bun only | `bun lint && bun fmt --check` |
| API tests | `bun install --frozen-lockfile --filter @runelay/api` | `cd apps/api && bun run test` |
| Desktop tests | Bun and Node.js 24 | `cd desktop && bun test` |

After a full install, use `bun --filter @runelay/api typecheck` or `bun --filter @runelay/web typecheck` for a single app. Run `bun run typecheck` for shared changes.

## Pull requests

- One change per PR. Open an issue first for anything large.
- Branch names: `feat/...`, `fix/...`, `refactor/...`, `chore/...`, `docs/...`.
- Commits follow [Conventional Commits](https://www.conventionalcommits.org): `feat(api): add tool approval policies`.
- Add a test when you fix a bug or add logic with branches.
- User-facing changes get a line in `CHANGELOG.md`.

## Security

Never open a public issue for a vulnerability. See [SECURITY.md](SECURITY.md).
