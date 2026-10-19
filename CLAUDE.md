# Project skill routing

Community skills installed 2026-10-19 (see `.claude/skills/PROVENANCE.md` for pinned commits; re-vet before updating):

- UI work (Sideways Studio panels and graphics, Rift Registry pages, Remotion layouts): use `ui-ux-pro-max` for style/type/palette decisions, then the installed `design:accessibility-review` / `design:design-critique` for checks.
- Security: run `security-review` before releasing anything touching accounts, tokens, uploads, user input or public endpoints (Sideways licensing, bug reports, Rift Registry, TES Tools). Report only findings with confirmed attacker-controlled input.
- Bugs and releases: `systematic-debugging` before proposing a fix; `verification-before-completion` before claiming done; `test-driven-development` for new logic where a test harness exists. These are used as standalone skills; the Superpowers plugin and its SessionStart hook are NOT installed on purpose (they would force brainstorm/worktree flows that conflict with straight-to-live releases).
- Motion graphics: `remotion-best-practices` for any Remotion work.
- Copy: `humanizer` pass on viewer-facing text, then TES rules (no em dashes, no Rift Registry credit on air).
- Video QA: `video-vision` MCP, local backend only.
