#!/bin/sh
# Move a card on the PLAYORA board: scripts/card-status.sh <issue-number> "<Status>"
# Statuses: Backlog, Ready, In progress, In review, Owner preview, Awaiting merge, Merged, Released.
set -eu
owner=arshia-rgh
repository=arshia-rgh/BoosterPlus
board=5
[ $# -eq 2 ] || { printf '%s\n' 'usage: scripts/card-status.sh <issue-number> "<Status>"' >&2; exit 2; }
case $1 in ''|*[!0-9]*) printf '%s\n' 'The first argument is the issue number.' >&2; exit 2 ;; esac
project=$(gh project view "$board" --owner "$owner" --format json --jq .id)
fields=$(gh project field-list "$board" --owner "$owner" --format json)
field=$(printf '%s' "$fields" | python3 -c 'import json,sys; print(next(f["id"] for f in json.load(sys.stdin)["fields"] if f["name"] == "Status"))')
option=$(printf '%s' "$fields" | STATUS=$2 python3 -c 'import json,os,sys; print(next((o["id"] for f in json.load(sys.stdin)["fields"] if f["name"] == "Status" for o in f["options"] if o["name"] == os.environ["STATUS"]), ""))')
[ -n "$option" ] || { printf 'Unknown status: %s\n' "$2" >&2; exit 2; }
item=$(gh project item-list "$board" --owner "$owner" --limit 1000 --format json --jq ".items[] | select(.content.number == $1 and .content.repository == \"$repository\") | .id")
[ -n "$item" ] || { printf 'Issue %s is not on the board; add it with: gh project item-add %s --owner %s --url <issue-url>\n' "$1" "$board" "$owner" >&2; exit 1; }
gh project item-edit --id "$item" --project-id "$project" --field-id "$field" --single-select-option-id "$option" >/dev/null
printf 'Card #%s is now "%s".\n' "$1" "$2"
