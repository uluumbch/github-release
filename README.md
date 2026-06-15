# github-release-skill

AI agent skill that automates semantic versioning, git tagging, and GitHub release creation from conventional commits.

Works with Claude Code, Cursor, Windsurf, Cline, Roo Code, Continue, GitHub Copilot, and Codex CLI.

## Install

```bash
npx -y github:uluumbch/github-release
```

or use skills npx command
```bash
npx skills add https://github.com/uluumbch/github-release --skill release
```

That's it. The installer auto-detects which AI agents you have installed and sets up the skill for each.

### Install for a specific agent only

```bash
npx -y github:uluumbch/github-release -- --only claude
npx -y github:uluumbch/github-release -- --only cursor
npx -y github:uluumbch/github-release -- --only windsurf
```

### Preview without installing

```bash
npx -y github:uluumbch/github-release -- --dry-run
```

### Uninstall

```bash
npx -y github:uluumbch/github-release -- --uninstall
```

---

## How to use

After install, trigger the skill by saying any of:

- `create a release`
- `make a release`
- `I just merged to main`
- `tag this version`
- `publish release`
- `generate release notes`
- `/release`

The skill takes over and handles the full flow.

---

## What it does

### Full release flow in 8 steps

1. **Prerequisites check** — verifies git repo, remote, `gh` auth, current branch, working tree state
2. **Discover last tag** — finds the most recent semver tag; handles first-release case
3. **Collect commits** — pulls all commits since last tag, skips merge commits
4. **Determine version** — applies SemVer rules from [conventional commit](https://www.conventionalcommits.org/) types:
   - `BREAKING CHANGE` or `!` suffix → **MAJOR**
   - `feat` → **MINOR**
   - `fix`, `perf`, `refactor` → **PATCH**
5. **Show preview** — presents proposed version + categorized changelog, waits for your confirmation
6. **Create & push tag** — `git tag -a vX.Y.Z` and pushes to remote
7. **Build release notes** — structured markdown grouped by Breaking Changes / Features / Bug Fixes / Performance / Other
8. **Publish GitHub release** — `gh release create` with the structured notes

### Example session

```
You:   I just merged to main, create a release

Agent: Proposed release: v1.1.0  (MINOR bump — 3 feat, 1 fix since v1.0.0)

       Features:
         - Agenda panel tracks current month and filters events (#a1b2c3)
         - AnalyticController returns company IDs based on user roles (#d4e5f6)
         - Progress bar dynamic padding adjustment (#g7h8i9)

       Bug Fixes:
         - Revert company ID retrieval logic for admin-holding role (#j0k1l2)

       Proceed with v1.1.0?

You:   yes

Agent: Released v1.1.0

       Tag:     v1.1.0 (pushed to origin)
       Release: https://github.com/owner/repo/releases/tag/v1.1.0

       4 commits included (3 feat, 1 fix)
```

---

## Requirements

| Tool | Required | Purpose |
|------|----------|---------|
| `git` | Yes | Tag creation, log parsing |
| `gh` CLI | Recommended | GitHub release creation |

Without `gh`: the skill completes tag creation and outputs formatted release notes + the exact `gh release create` command for you to run manually.

---

## Conventional Commits

Works best with [Conventional Commits](https://www.conventionalcommits.org/) format:

```
feat(scope): add new feature
fix: correct broken behavior
feat!: breaking API change

BREAKING CHANGE: removed the old API endpoint
```

Falls back gracefully for non-conventional repos — groups commits under "Changes" and suggests adoption.

---

## Edge cases handled

| Scenario | Behavior |
|----------|----------|
| No previous tags | Treats as first release, defaults to `v1.0.0` |
| No commits since last tag | Warns, nothing released |
| Tag already exists | Suggests next version, asks to confirm |
| Dirty working tree | Warns but does not block |
| Not on main/master | Warns, asks to confirm |
| No `gh` auth | Completes tag, outputs notes for manual paste |
| Multiple remotes | Prefers `origin`, asks if ambiguous |
| Pre-release tags | Sets `--prerelease` flag (`-alpha`, `-beta`, `-rc`) |
| Monorepo / scoped releases | Supports prefixed tags like `api/v1.1.0` |
| Detached HEAD | Warns, does not proceed |

---

## Installer flags

```
--dry-run       Print what would run, do nothing
--force         Re-install even if already installed
--only <agent>  Install only for: claude, cursor, windsurf,
                codex, cline, roo, continue, copilot
--uninstall     Remove the skill from all detected agents
--help          Show help
```

---

## Manual install (no npx)

Copy `skills/release/SKILL.md` from this repo into your project:

```bash
mkdir -p .claude/skills/release
curl -fsSL https://raw.githubusercontent.com/uluumbch/github-release/main/skills/release/SKILL.md \
  > .claude/skills/release/SKILL.md
```

---

## License

MIT — [Bachrul Uluum](https://github.com/uluumbch)
