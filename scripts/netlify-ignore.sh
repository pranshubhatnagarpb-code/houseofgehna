#!/usr/bin/env bash
# Netlify build "ignore" command — saves build credits.
# Exit 0 = SKIP the build, exit 1 = BUILD.
#
# 1. Only the production context (main branch) ever builds. If deploy previews or
#    branch deploys are enabled later, remove this first check.
# 2. Skip when the only changes are docs, reference images or Supabase code
#    (none of which affect the static site).

if [ "$CONTEXT" != "production" ]; then
  echo "ignore: context '$CONTEXT' is not production — skipping build"
  exit 0
fi

# First build, manual "clear cache and deploy", or same commit: always build.
if [ -z "$CACHED_COMMIT_REF" ] || [ "$CACHED_COMMIT_REF" = "$COMMIT_REF" ]; then
  exit 1
fi

if git diff --quiet "$CACHED_COMMIT_REF" "$COMMIT_REF" -- . \
  ':(exclude)*.md' ':(exclude)reference' ':(exclude)supabase'; then
  echo "ignore: only docs/reference/supabase changed — skipping build"
  exit 0
fi

exit 1
