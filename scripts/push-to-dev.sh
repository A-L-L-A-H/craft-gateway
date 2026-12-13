#!/usr/bin/env bash
# Push a change to dev without fighting the promotion's reset.
#
# After a promotion, the workflow resets dev to main. A local branch that
# still holds commits from before that reset cannot be pushed. This script
# takes the local commits, re-applies them on the current remote dev, and
# pushes the result.
#
# Usage: scripts/push-to-dev.sh <commit> [<commit> ...]

set -euo pipefail

REMOTE="${REMOTE:-craft}"
BRANCH="${BRANCH:-dev}"

if [ "$#" -eq 0 ]; then
  echo "usage: $0 <commit> [<commit> ...]" >&2
  exit 2
fi

git fetch "$REMOTE" "$BRANCH"

# The commits to carry, as a patch, so they survive the reset.
PATCH=$(mktemp)
trap 'rm -f "$PATCH"' EXIT
for commit in "$@"; do
  git format-patch -1 "$commit" --stdout >> "$PATCH"
done

# Start from the branch as the remote has it now.
git checkout -B "$BRANCH" "$REMOTE/$BRANCH"

# Re-apply the changes without their commit messages, then commit once.
if git am --3way "$PATCH" 2>/dev/null; then
  echo "applied $# commit(s) on top of $REMOTE/$BRANCH"
else
  git am --abort 2>/dev/null || true
  echo "the commits could not be applied cleanly; they need a look" >&2
  exit 1
fi

git push "$REMOTE" "$BRANCH:$BRANCH"
echo "pushed to $REMOTE/$BRANCH"
