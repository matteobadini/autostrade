# Issue tracker: GitHub Issues

Issues and PRDs for this repo live in **GitHub Issues** on `matteobadini/autostrade`. Use the `gh`
CLI; nothing is tracked in files any more.

Pull requests are **not** a triage surface: incoming requests arrive as issues.

## Conventions

- One issue per question, task or spec. **Titles are in Italian**, like the rest of the domain
  vocabulary (`CONTEXT.md`) — don't drift to English synonyms.
- Triage state is a **label** (see `triage-labels.md`), never a line in the body.
- Ticket type is a label: `type:research`, `type:grilling`, `type:prototype`, `type:task`.
- Conversation is **issue comments**.
- Relationships use GitHub's native mechanisms, not prose:
  - **parent/child** → sub-issues
  - **blocking** → issue dependencies (`blocked_by`)

## When a skill says "publish to the issue tracker"

```sh
gh issue create --title "<titolo>" --body-file <file.md> --label "type:<tipo>,needs-triage"
```

A body over ~65 000 characters is rejected by the API: split the overflow into the first comment and
say so in the body.

## When a skill says "fetch the relevant ticket"

```sh
gh issue view <n> --comments
```

The user will normally pass the issue number. Issue numbers `#1`–`#24` are the charting record of
«Chiusure programmate A14»: references reading *"ticket 16"* in older prose mean `#16`.

## Wayfinding operations

Used by `/wayfinder`. The **map** is an issue; its tickets are its **sub-issues**.

- **Map**: the issue labelled `wayfinder:map` — the Notes / Decisions-so-far / Fog body. When
  Decisions-so-far outgrows the body limit it lives in a pinned first comment; append there.
- **Child ticket**: a sub-issue of the map, with the question in the body and a `type:` label.

  ```sh
  gh api -X POST repos/{owner}/{repo}/issues/<mappa>/sub_issues -F sub_issue_id=<id-figlia>
  ```

  `<id-figlia>` is the issue's **database id** (`gh api repos/{owner}/{repo}/issues/<n> --jq .id`),
  not its number.
- **Blocking**: a native dependency, not a `Blocked by:` line.

  ```sh
  gh api -X POST repos/{owner}/{repo}/issues/<n>/dependencies/blocked_by -F issue_id=<id-bloccante>
  ```

  A ticket is unblocked when every issue it lists as blocking is closed.
- **Frontier**: open sub-issues of the map, unblocked, unassigned; lowest number wins.

  ```sh
  gh issue list --state open --label charting --json number,assignees,title
  ```

- **Claim**: assign yourself before any work — `gh issue edit <n> --add-assignee @me`.
- **Resolve**: post the answer as a comment, `gh issue close <n> --reason completed`, then append a
  context pointer (gist + `#<n>`) to the map's Decisions-so-far.

## Build tickets from `/to-tickets`

`/to-tickets` files build tickets as sub-issues of the same map as the wayfinder tickets, so one
thing overrides its defaults:

- Build tickets carry the `ready-for-agent` label and **no `type:` label**. That's what keeps them
  out of the wayfinder frontier, which only looks at typed tickets.
