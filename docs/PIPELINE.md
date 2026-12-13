# The pipeline

The repository moves on one line, and nothing waits for a person.

```
feature/*  ──▶  dev  ──▶  main  ──▶  tag + image + release
```

| Step | What happens |
|---|---|
| Push a feature branch | CI runs. A pull request opens against `dev`, waits for the checks, merges, and deletes the branch. |
| Push `dev` | A pull request opens against `main`, waits for the checks, merges, and resets `dev` to `main`. |
| Merge into `main` | The version is derived from the merge, the tag is pushed, the images and binaries are built from it, and the changelog is written from the commit messages. |

The checks are the gate. A merge that conflicts stops and says so; it is not forced through.

One thing a branch has to carry: the workflow that promotes it. GitHub reads the workflow
from the branch itself, so a branch created before a workflow existed will not be picked up
by it. Start a new branch from `dev`, not from an old one.

The rules for writing a commit message, and what the checks are, are in `CONTRIBUTING.md`.

The changelog is written from the commit messages, so the notes always
match what shipped. A squash commit therefore carries the list of what
went in as its body, and the notes read that list.
