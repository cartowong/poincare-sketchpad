---
name: poincare-sketchpad
description: Project skills for Poincaré Sketchpad. Supports 4 actions — "deploy app" (version release: PR, merge once CI passes, tag), "export diagram" (headless PNG/SVG/PDF), "merge pr" (merge release PR and push tag), "update screenshot" (copy app screenshot to GitHub Pages). Use when user says "deploy", "release", "cut a release", "export diagram", "merge release", "merge release pr", "update screenshot", or invokes /poincare-sketchpad.
allowed-tools: Bash(git tag *) Bash(git add *) Bash(git commit *) Bash(git push *) Bash(gh pr *) Bash(./gradlew *) Bash(ls *) Bash(git checkout *) Bash(git pull *) Bash(git branch *) Bash(git diff *) Bash(git log *) Bash(git status *) Bash(cp *)
---

# Poincaré Sketchpad

## Routing

Parse the user's input after the skill name to determine which action to run:

| Keywords | Action |
|----------|--------|
| "deploy", "release" | [Deploy App](#deploy-app) |
| "export" | [Export Diagram](#export-diagram) |
| "merge" | [Merge Release PR](#merge-release-pr) |
| "update screenshot", "screenshot" | [Update Screenshot](#update-screenshot) |

If the action is ambiguous or not provided, ask the user which action they want.

Pass any remaining text after the action keywords as input to that action (e.g. `/poincare-sketchpad deploy app as version 1.2.3` passes version `1.2.3` to Deploy App).

## Shared Principles

These apply to **Deploy App**:

- **No absolute paths.** Every path written to tracked files must be relative to the project root. Never write absolute filesystem paths (e.g. `/Users/...` or `/home/...`).
- **Minimal, accurate updates.** Only change what is needed. Don't rewrite sections that are already correct.
- **Run tests before committing.** Run `./gradlew clean test`. If any test fails, **stop** and report the failures. Do not commit or tag.

---

## Deploy App

Prepare a versioned release: bump version, update docs, tag, and commit.

### Inputs

Requires a **version number** (e.g. `1.0.1`, `1.1.0`, `2.0.0`).

- If the user did not provide a version number, **ask for one before proceeding**.
- Format: `<major>.<minor>.<patch>`, no `v` prefix in code (git tag uses `v` prefix).

### Version validation

1. Read the current version from `APP_VERSION` in `src/main/kotlin/poincaresketchpad/Main.kt`.
2. Compare the requested version to the current version using semver ordering:
   - **Requested < current**: warn the user that this is a downgrade and ask for confirmation.
   - **Requested == current**: check if git tag `v<version>` already exists (`git tag -l "v<version>"`). If it does, **stop** — the version is already released. If the tag does not exist, skip version-bump steps and proceed to doc review and tagging.
   - **Requested > current**: proceed with the full flow below.

### Release flow (version > current)

#### 1. Bump APP_VERSION

Edit `src/main/kotlin/poincaresketchpad/Main.kt` — change the `APP_VERSION` constant to the new version string.

#### 2. Update CHANGELOG.md

- Read `docs/CHANGELOG.md`.
- Add a new `## [<version>] - <today's date YYYY-MM-DD>` section **above** the previous version entry.
- Populate from `git log` (last tag to HEAD) and `git diff`/`git status` (uncommitted changes).
- Group under `### Added`, `### Changed`, `### Fixed`, or `### Removed` (omit empty subsections).
- Do NOT alter existing version entries.

#### 3. Review spec and handoff

- Read `docs/SPEC.md` and `docs/HANDOFF.md`.
- Check whether recent changes have caused either to become stale:
  - New features or behavior not yet documented.
  - Sections that describe behavior differently from the current implementation.
  - Outdated build state, test counts, or architecture notes.
- If updates are needed, make them. If everything is current, skip.

#### 4. Update screenshot

Copy the application screenshot to the GitHub Pages site:

```
cp assets/poincareSketchpad.png docs/images/screenshot.png
```

#### 5. Run tests

Run `./gradlew clean test`. If any test fails, **stop the release** and report failures.

#### 6. Git tag and commit

- Stage all changed files by name.
- Commit with message: `Release v<version>`

#### 7. Push and release

Check which branch you are on (`git branch --show-current`).

**If on `main`:**
- Create an annotated git tag: `git tag -a v<version> -m "Release v<version>"`
- Push the commit and tag: `git push --follow-tags`
- Explain that pushing the `v*` tag triggers the GitHub Actions release workflow (`.github/workflows/release.yml`), which builds macOS (.dmg) and Windows (.msi) installers and creates a GitHub Release with them attached.

**If on any other branch:**
- Do **NOT** create the git tag yet. **The release tag must point to a commit on `main` and be pushed from `main`.**
- If the branch is not named `release/<version>`, create it from the current commit (`git checkout -b release/<version>`) so the merge step can find it.
- Push the branch: `git push -u origin release/<version>`
- Create a pull request against `main`: `gh pr create --base main --title "Release v<version>" --body "<brief description>"`
- Wait for the PR's CI checks to finish: `gh pr checks <number> --watch --interval 20`. If any check fails, **stop the release**, report the failure, and leave the PR open.
- When every check passes, go straight on to [Merge Release PR](#merge-release-pr) for this PR, without asking. The deploy request is the confirmation that step 1 asks for. Branch cleanup (step 5) still asks first.

---

## Export Diagram

Headless export of a diagram file to 6 files (2 modes x 3 formats).

### Inputs

- **Diagram path** (required): path to a `.json` diagram file.
- **Output directory** (optional, default `exports/`): where to write the exported files.

If the user did not provide a diagram path, **ask for one before proceeding**.

### Steps

1. Verify the diagram file exists.
2. Run the headless export:
   ```
   ./gradlew run --args="--export <diagram-path> <output-dir>"
   ```
3. Verify output with `ls -la <output-dir>/`. Expect 6 non-zero-size files:
   - `<name>_canvas.png`, `<name>_canvas.svg`, `<name>_canvas.pdf`
   - `<name>_custom.png`, `<name>_custom.svg`, `<name>_custom.pdf`
4. Report the results to the user.

---

## Merge Release PR

Merge a release PR, push the release tag from `main`, and clean up the release branch. This is the second half of the release workflow. **Deploy App** runs it automatically once the PR's checks pass, and it can also be run on its own (`/poincare-sketchpad merge pr`).

### Steps

#### 1. Find the release PR

Run `gh pr list --head "release/" --state open` to find open PRs from `release/*` branches.

- If **no release PR is found**, tell the user and stop.
- If **multiple release PRs are found**, list them and ask which one to merge.
- If **exactly one** is found, confirm it with the user (show PR number, title, branch name) before proceeding. Skip this confirmation when Deploy App started this step for the PR it just opened.
- If the PR's checks are still running, wait for them (`gh pr checks <number> --watch --interval 20`). If any check fails, stop and report it; do not merge.

#### 2. Merge the PR

```
gh pr merge <number> --merge --admin
```

If the merge fails, report the error and stop.

#### 3. Switch to main and pull

```
git checkout main
git pull
```

#### 4. Create and push the release tag

Extract the version number from the PR title (expected format: `Release v<version>`). Then:

```
git tag -a v<version> -m "Release v<version>"
git push --follow-tags
```

Explain that pushing the `v*` tag triggers the GitHub Actions release workflow (`.github/workflows/release.yml`), which builds macOS (.dmg) and Windows (.msi) installers and creates a GitHub Release with them attached.

#### 5. Clean up the release branch

**Ask the user for confirmation** before deleting. Show the branch name.

If confirmed:

```
git branch -d release/<version>
git push origin --delete release/<version>
```

If declined, skip this step.

---

## Update Screenshot

Copy the application screenshot from `assets/poincareSketchpad.png` to `docs/images/screenshot.png` for the GitHub Pages site.

### Steps

1. Verify `assets/poincareSketchpad.png` exists.
2. Copy:
   ```
   cp assets/poincareSketchpad.png docs/images/screenshot.png
   ```
3. Confirm the copy succeeded with `ls -la docs/images/screenshot.png`.
4. Tell the user the screenshot has been updated. Remind them to commit if they want to persist the change.
