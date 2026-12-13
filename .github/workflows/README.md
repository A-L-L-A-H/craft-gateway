# The workflows here

The repository moves along one line: a feature branch is merged into `dev`,
and `dev` is merged into `main`. Nothing waits for a reviewer.

| Workflow | What it does |
|---|---|
| `ci.yml` | The checks that guard every merge: the Go vet, build and test, and the web lint, typecheck, build and test. Runs on a push to a branch and on a pull request. |
| `promote-feature-to-dev.yml` | A push to a `feat/`, `fix/` or similar branch opens a pull request against `dev`, waits for the checks, merges, and deletes the branch. |
| `promote-dev-to-main.yml` | A push to `dev` opens a pull request against `main`, waits for the checks, merges, and resets `dev` to `main`. |
| `release-on-main.yml` | A merge into `main` is a release: the version is derived from the merge, the tag is pushed, and the version file is written. |
| `changelog.yml` | The changelog is written from the commit messages, so it cannot drift from what shipped. |
| `docker-build.yml` | Builds the multi-architecture image from a tag. |
| `release.yml` | Builds the Linux, macOS and Windows binaries from a tag. |
| `electron-build.yml` | Builds the desktop application. |
| `docker-image-branch.yml` | Builds an image from a branch without tagging a release. |
| `sync-release-to-gitcode.yml` | Mirrors a release to GitCode. |

The rules for working on this repository are in `CONTRIBUTING.md` at the root.
