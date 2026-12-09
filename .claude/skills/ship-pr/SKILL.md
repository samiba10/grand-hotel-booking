---
name: ship-pr
description: Take a finished, verified change from a branch to a pull request on samiba10/grand-hotel-booking, the way this repo is run (one step per PR, docs in the same commit, CI green, squash merge).
---

# Ship a change as a PR

Only when Sami asked to commit/push. One focused step per PR.

1. **Branch** from up-to-date `main`: `git switch -c <type>/<short-topic>` (e.g. `test/frontend-pages`, `docs/case-study-readme`).
2. **Verify** with the `verify` skill. Do not open a PR on red checks.
3. **Docs** with the `docs-sync` skill: the docs for this change go in the same commit, plus a new row in `docs/changelog.md`.
4. **Commit** with a conventional message: `<type>(<scope>): <what>` - types `feat|fix|test|docs|ci|perf|refactor|chore`, scope = module (`booking`, `gateway`, `frontend`, `common`, `infra`...). Body: why, and any numbers that changed.
5. **Push**: `git push -u origin <branch>`.
6. **Open the PR** with `gh pr create` (if GraphQL is blocked, e.g. in a cloud session: `gh api repos/samiba10/grand-hotel-booking/pulls -f title=... -f head=<branch> -f base=main -f body=...`). Body:
   - What and why (2-4 lines)
   - How it was verified (commands + results)
   - Docs updated (files)
   - Screenshots for UI changes
7. Tell Sami (in Hebrew) the PR link, what CI will run, and that merging to `main` does not deploy anything (the hosted demo is retired; `deploy.yml` is manual only). Do not merge unless he asks.

Never force-push `main`, never rewrite or backdate history.
