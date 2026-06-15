---
name: release
description: >
  Automates semantic versioning, git tagging, and GitHub release creation with
  structured release notes from conventional commits. Use when user says
  "create release", "make a release", "tag this version", "publish release",
  "release to production", "I just merged to main", "generate release notes",
  or invokes /release. Auto-triggers when user signals a deployment or release event.
license: MIT
metadata:
  author: Bachrul Uluum
---

# Release Skill

Automate the full release flow: analyze commits → pick version → tag → push → publish GitHub release with structured notes.

## When to Activate

Trigger on any of:
- User says "create release", "make a release", "release this", "publish release"
- User says "I merged to main", "just deployed", "ready to release"
- User says "tag version", "bump version", "generate release notes"
- User invokes `/release`
- User asks what version they should use after a merge

## Prerequisites Check

Before doing anything, verify:

1. **Git repo** — `git rev-parse --git-dir` must succeed. If not, stop and tell user.
2. **Remote configured** — `git remote -v` must show at least one remote. If not, warn but continue with local tag.
3. **gh CLI** — `gh auth status` must succeed. If not, complete up to tag push, then output the release notes for manual use and show the `gh release create` command they can run.
4. **Clean working tree** — `git status --porcelain`. If dirty, warn user uncommitted changes exist. Do not block — they may intentionally release with a dirty tree.
5. **On correct branch** — `git branch --show-current`. Warn if not on `main` or `master`. Ask user to confirm before proceeding.

## Step 1 — Discover Last Release

```bash
git describe --tags --abbrev=0 2>/dev/null
```

- If tag found: use it as `LAST_TAG`
- If no tags exist: `LAST_TAG` is empty; this is the **first release**, suggest `v1.0.0` as default, skip version bump logic

## Step 2 — Collect Commits Since Last Tag

```bash
# With previous tag
git log <LAST_TAG>..HEAD --pretty=format:"%H|%s|%b" --no-merges

# First release (no previous tag)
git log --pretty=format:"%H|%s|%b" --no-merges
```

Parse each commit into:
- `hash` — short hash (`git rev-parse --short <hash>`)
- `type` — extracted from conventional commit subject prefix (`feat`, `fix`, `docs`, `chore`, `refactor`, `perf`, `style`, `test`, `build`, `ci`)
- `scope` — optional scope in parentheses: `feat(auth): ...` → scope = `auth`
- `subject` — message after the colon
- `breaking` — true if body/footer contains `BREAKING CHANGE:` or subject has `!` after type: `feat!:` or `feat(scope)!:`

If commits do NOT follow conventional commits format, still proceed:
- Treat non-prefixed commits as `other`
- Still categorize what you can by keyword detection (e.g. "fix", "add", "remove", "update", "refactor")
- Note in output that conventional commits weren't fully used

## Step 3 — Determine Version Bump

Apply SemVer rules in priority order:

| Condition | Bump | Example |
|-----------|------|---------|
| Any `BREAKING CHANGE` in body/footer | MAJOR | `1.0.0 → 2.0.0` |
| Any `!` suffix on type | MAJOR | `feat!:` → MAJOR |
| Any `feat` commit | MINOR | `1.0.0 → 1.1.0` |
| Only `fix`, `perf`, `refactor`, `build`, `ci` | PATCH | `1.0.0 → 1.0.1` |
| Only `docs`, `style`, `chore`, `test` | PATCH | `1.0.0 → 1.0.1` |

Parse `LAST_TAG` carefully:
- Strip `v` prefix before parsing: `v1.2.3` → `1.2.3`
- Preserve `v` prefix in new tag output
- Handle pre-release tags (`v1.0.0-beta.1`) — if present, ask user if they want to bump pre-release or promote to stable

## Step 4 — Present Proposed Release

Show a clear summary before taking action:

```
Proposed release: v1.1.0  (MINOR bump — 3 feat, 1 fix since v1.0.0)

feat:
  - Agenda panel tracks current month and filters events by month/year (#a1b2c3)
  - AnalyticController returns company IDs based on user roles (#d4e5f6)
  - Progress bar dynamic padding adjustment (#g7h8i9)

fix:
  - Revert company ID retrieval logic for admin-holding role (#j0k1l2)

Proceed with v1.1.0? (or type a different version to override)
```

Wait for user confirmation. Accept:
- "yes", "y", "ok", "go", "proceed" → use proposed version
- A version string (`v1.2.0`, `2.0.0`) → use that instead
- "no", "cancel", "stop" → abort, explain what was NOT done

## Step 5 — Create and Push Tag

```bash
git tag -a v<VERSION> -m "Release v<VERSION>"
git push origin v<VERSION>
```

If push fails (no remote, auth error): complete local tag, show error, tell user to push manually.

## Step 6 — Build Structured Release Notes

Format release notes in this order, skipping empty sections:

```markdown
## What's Changed

### Breaking Changes
- <subject> (<short-hash>)

### Features
- <subject> (<short-hash>)

### Bug Fixes
- <subject> (<short-hash>)

### Performance
- <subject> (<short-hash>)

### Other Changes
- <subject> (<short-hash>)

**Full Changelog**: https://github.com/<owner>/<repo>/compare/<LAST_TAG>...v<VERSION>
```

Rules:
- Capitalize first letter of each subject
- Strip type prefix from subject line in notes (readers don't need `feat:` repeated)
- Include scope in brackets if present: `[auth] Add OAuth support`
- Breaking changes go first, always, even if there are features
- `chore`, `style`, `test`, `build`, `ci` → group under "Other Changes"
- Omit "Other Changes" section entirely if empty
- Get `<owner>/<repo>` from `git remote get-url origin`, parse it

## Step 7 — Create GitHub Release

```bash
gh release create v<VERSION> \
  --title "v<VERSION>" \
  --notes "<RELEASE_NOTES>"
```

- Use `--prerelease` flag if version contains `-alpha`, `-beta`, `-rc`
- Do NOT use `--generate-notes` — always use our structured notes
- After success, output the release URL

## Step 8 — Confirm and Report

Output a clean summary:

```
Released v1.1.0

Tag:     v1.1.0 (pushed to origin)
Release: https://github.com/<owner>/<repo>/releases/tag/v1.1.0

4 commits included (3 feat, 1 fix)
```

## Edge Cases

### No commits since last tag
Tell user: no new commits since `<LAST_TAG>`. Nothing to release. Ask if they want to re-release the same tag.

### Merge commits
Skip merge commits (`--no-merges` flag). They add noise and their constituent commits are already counted.

### Detached HEAD
Warn user they're in detached HEAD state. Ask which branch/tag they intended. Do not proceed until resolved.

### Tag already exists
If `git tag v<VERSION>` fails because tag exists: tell user, suggest next patch version, ask to confirm.

### Private repo / no gh auth
Complete up to tag push. Output the formatted release notes as a code block they can paste manually into GitHub. Show the exact `gh release create` command with the notes pre-filled.

### Multiple remotes
If multiple remotes exist, prefer `origin`. If no `origin`, list remotes and ask user which to push to.

### Monorepo / scoped releases
If user mentions a package or service name (e.g. "release the api service"), prefix the tag: `api/v1.1.0`. Ask user to confirm tag format before creating.

## Notes on Conventional Commits

This skill works best when commits follow [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>[optional scope]: <description>

[optional body]

[optional footer — BREAKING CHANGE: <description>]
```

Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`

If the repo does not use conventional commits, still proceed but group commits under "Changes" and note the limitation. Suggest adopting conventional commits going forward.

## Boundaries

- Does not modify source code
- Does not push to `main` or any branch — only pushes tags
- Does not squash, rebase, or alter commit history
- Does not create PRs
- Does not close issues (unless user explicitly asks)
- One release per invocation — does not batch multiple releases
