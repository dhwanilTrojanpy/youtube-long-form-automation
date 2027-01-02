#!/bin/bash
# The agent loads skills and swarm seats from .claude/, which git ignores. This copies the repo's own skills/ and
# agents/ there, so a prompt changed by a pull or by a lesson is the prompt the next run reads.
#   deploy/sync_skills.sh        prints one line only when something changed
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; cd "$ROOT" || exit 0
mkdir -p .claude/skills .claude/agents; n=0
for d in skills/*/; do
  [ -d "$d" ] || continue; name="$(basename "$d")"
  diff -rq "$d" ".claude/skills/$name" > /dev/null 2>&1 && continue
  rm -rf ".claude/skills/$name"; cp -R "$d" ".claude/skills/$name"; n=$((n + 1))
done
for f in agents/*.md; do
  [ -f "$f" ] || continue
  cmp -s "$f" ".claude/agents/$(basename "$f")" && continue
  cp "$f" ".claude/agents/$(basename "$f")"; n=$((n + 1))
done
[ "$n" -gt 0 ] && echo "$(date '+%F %T') sync_skills: $n skill or seat file(s) refreshed in .claude/"
exit 0
