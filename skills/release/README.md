# release

Automated semantic versioning, git tagging, and GitHub release creation from conventional commits.

## What it does

Analyzes commits since the last tag, determines the correct SemVer bump, creates an annotated git tag, pushes it, generates structured release notes grouped by type, and publishes a GitHub release — all in one flow.

Works with any language or framework. Requires `git` and optionally `gh` CLI.

## How to invoke

```
/release
```

Also auto-triggers when you say:
- "create a release"
- "make a release"
- "I just merged to main"
- "tag this version"
- "publish release"
- "generate release notes"

## Full flow

1. **Prerequisites check** — verifies git repo, remote, `gh` auth, branch, working tree state
2. **Discover last tag** — finds the most recent semver tag; handles first-release case
3. **Collect commits** — pulls all commits since last tag, skips merge commits
4. **Determine version** — applies SemVer rules from conventional commit types:
   - `BREAKING CHANGE` or `!` suffix → **MAJOR**
   - `feat` → **MINOR**
   - `fix`, `perf`, `refactor` → **PATCH**
5. **Show preview** — presents proposed version + categorized changelog, waits for confirmation
6. **Create tag** — `git tag -a vX.Y.Z` and pushes to remote
7. **Build release notes** — structured markdown grouped by Breaking Changes / Features / Bug Fixes / Performance / Other
8. **Publish GitHub release** — `gh release create` with the structured notes
9. **Report** — outputs tag, release URL, commit count summary

## Example output

```
Proposed release: v1.1.0  (MINOR bump — 3 feat, 1 fix since v1.0.0)

feat:
  - Agenda panel tracks current month and filters events by month/year (#a1b2c3)
  - AnalyticController returns company IDs based on user roles (#d4e5f6)
  - Progress bar dynamic padding adjustment (#g7h8i9)

fix:
  - Revert company ID retrieval logic for admin-holding role (#j0k1l2)

Proceed with v1.1.0?
```

After confirmation:

```
Released v1.1.0

Tag:     v1.1.0 (pushed to origin)
Release: https://github.com/owner/repo/releases/tag/v1.1.0

4 commits included (3 feat, 1 fix)
```

## Requirements

| Tool | Required | Purpose |
|------|----------|---------|
| `git` | Yes | Tag creation, log parsing |
| `gh` | Recommended | GitHub release creation |

Without `gh`: skill completes tag creation and outputs formatted release notes + the `gh` command to run manually.

## Conventional Commits

Works best with [Conventional Commits](https://www.conventionalcommits.org/) format:

```
feat(scope): add new feature
fix: correct broken behavior
feat!: breaking API change
```

Falls back gracefully for non-conventional repos — groups commits under "Changes" and suggests adoption.

## Edge cases handled

- No previous tags → treats as first release, defaults to `v1.0.0`
- No commits since last tag → warns, nothing released
- Tag already exists → suggests next version, asks to confirm
- Dirty working tree → warns but does not block
- Not on main/master → warns, asks to confirm
- No `gh` auth → completes tag, outputs notes for manual paste
- Multiple remotes → prefers `origin`, asks if ambiguous
- Pre-release tags (`-alpha`, `-beta`, `-rc`) → sets `--prerelease` flag on GitHub release
- Monorepo / scoped releases → supports prefixed tags like `api/v1.1.0`

## Installation

Copy `SKILL.md` into your project at:

```
.claude/skills/release/SKILL.md
```

Or install via the Claude Code plugin marketplace (coming soon).

## License

MIT
