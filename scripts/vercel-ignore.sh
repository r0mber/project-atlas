#!/bin/bash
# Vercel "Ignored Build Step": exit 0 = skip the build, exit 1 = build.
# Skips the build when only docs/ or *.md files changed since the last deployment of this branch.
# Nothing in the app reads docs/ or Markdown files at build or run time.
base="${VERCEL_GIT_PREVIOUS_SHA:-}"
if [ -z "$base" ] || ! git cat-file -e "${base}^{commit}" 2>/dev/null; then
  base="HEAD^"
fi
git cat-file -e "${base}^{commit}" 2>/dev/null || exit 1

if git diff --quiet "$base" HEAD -- . ':(exclude)docs' ':(exclude)*.md'; then
  echo "Only docs/Markdown changed since ${base}, skipping build."
  exit 0
fi
echo "App files changed since ${base}, building."
exit 1
