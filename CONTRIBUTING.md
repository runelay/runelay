# Contributing

Thanks for helping with runelay. You can [report a bug or suggest a feature](https://github.com/runelay/runelay/issues/new/choose) without signing an agreement. To add a community server, follow the [catalog instructions](catalog/README.md). For security reports, use [private disclosure](SECURITY.md).

## Contributor License Agreement

Before we merge a contribution, we ask you to [read and sign the Contributor License Agreement (CLA)](https://runelay.com/cla/). This applies to pull requests from forks too, including changes to documentation and tests.

1. Sign in with the GitHub account you use to open the pull request.
2. Review the full agreement in English. Select the checkbox and confirm your signature. Signing in alone leaves the agreement unsigned.
3. Keep the confirmation for your records. It shows your account, the version you signed and the time in UTC.

You sign once per version. The agreement covers your contributions in pull requests still open when you sign and those you submit later under that version. If the agreement changes, we ask you to review and accept the new version separately.

### What you grant

You keep ownership of your work. You grant runelay a worldwide, non-exclusive, royalty-free, irrevocable copyright license that allows modification, distribution and sublicensing, including use in commercial products such as runelay Cloud. The agreement also covers certain patent rights. You have no obligation to provide support. The [repository license](LICENSE) continues to govern how others can use the published software.

Only submit work you have the right to contribute. Obtain any necessary permission from an employer or client first. Identify third-party material, its source, license, required notices and known restrictions in your PR. If an organization needs to sign in its own name, contact [team@runelay.com](mailto:team@runelay.com) before submitting.

### How the check works

The **Contributor License Agreement** check uses the numeric GitHub ID of the person who opened the PR. It runs separately from **CI ok**. If your signature is missing, follow the link in the bot's comment. After you sign, the check updates automatically. You do not need to push another commit.

If the check still blocks the merge, confirm that the account and agreement version on your receipt match the PR and the current agreement. If multiple open PRs share the same head commit, each PR author must meet the requirement. Ask a maintainer to rerun the CLA check if needed. You never need to post a receipt, email address or token in the PR.

The automated check covers the PR author only. If several people contributed, identify them in the PR so maintainers can review their permissions separately.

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
