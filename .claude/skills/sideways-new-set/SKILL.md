---
name: sideways-new-set
description: >
  Get a new Riftbound set (or new cards) to every Sideways Studio operator
  between app releases: check what Rift Registry has that the published card
  list lacks, publish the card list, thumbnails and new full art to the public
  repo's `data` prerelease with `npm run publish:cards`, verify it, and flag a
  set code the app has no name for (that one needs a release). Use this when
  Sam says a new set is out or "on Rift Registry", "publish the cards",
  "push the new set to Sideways", "operators can't see the new cards", "Check
  for new sets shows nothing new", or names a new set code (UNL, a next set),
  even when he only asks whether the card list is current. Runs on Sam's PC
  only: Rift Registry does not answer any other machine. Not for card prices
  (`npm run publish:data`) or an app release on its own.
---

# Sideways Studio: new set

Since 0.152.0, **Check for new sets** on a PC that Rift Registry blocks reads a
card pack from GitHub (`cardlist.json` + `cards-<id>.pack` on
`sammor327/sideways-studio`, release `data`). Nobody gets a new set until that
pack is published again. The release script does NOT publish it. This skill does.

How the channel works: `server/cardchannel.js` and `scripts/publish-cards.mjs`
in the Sideways repo, `docs/CARD-STORE.md` "New sets between releases".

## Steps

1. **See what is missing.** Run:

   ```bash
   node .claude/skills/sideways-new-set/scripts/new_set_check.mjs
   ```

   It prints the cards per set on Rift Registry, the cards on GitHub, the
   cards GitHub lacks, and set codes the app has no name for.
   - `PROBLEM: Rift Registry ... web page`: this is not Sam's PC, or Rift
     Registry is down. Stop and tell Sam.
   - `Not on GitHub yet: none` and no unknown set: the list is current. Tell
     Sam and stop, unless he says art changed (then publish with `-- --force`).

2. **Use an up-to-date checkout.** The default is the worktree
   `C:\Users\sammo\source\repos\sammor327\sidewaysstudio\ss-cardchannel`.
   In PowerShell:

   ```powershell
   git -C C:\Users\sammo\source\repos\sammor327\sidewaysstudio\ss-cardchannel fetch origin
   git -C C:\Users\sammo\source\repos\sammor327\sidewaysstudio\ss-cardchannel checkout --detach origin/main
   ```

   Do not move it if `git status --short` shows work you did not write: use
   another clean worktree. The checkout needs `.carddb-key` and
   `packs/cards-full.pack` (gitignored). If one is missing, copy it from
   `sidewaysstudio\sideways-studio`. Without the key, no app opens the pack.

3. **Dry run.** In the checkout: `npm run publish:cards -- --dry-run`.
   It syncs Rift Registry into the checkout's own `data/` (never the live
   app's) and prints one line like
   `card pack <id>: 37.8 MB, 1211 cards (1101 plain), 1209 thumbnails, 167 full art`.
   - "plain" must equal the Rift Registry total from step 1.
   - Thumbnails must be about the card count. A warning that thumbnails
     could not be fetched means a gap: run it again before you publish.
   - `Nothing new` means GitHub already has these cards.

4. **Publish.** `npm run publish:cards`. It uploads the pack, then the
   manifest, keeps two packs, and checks the app still updates from a
   `vX.Y.Z`. Success ends with
   `Published card list <id> (... cards) ... the app still updates from vX.Y.Z`.
   If it says the latest release is not a vX.Y.Z, run the `gh release edit`
   command it prints at once: every installed copy reads that release to update.

5. **Verify.** Run the step 1 script again. It must say `Not on GitHub yet: none`.

6. **A set code the app has no name for** (step 1 lists it). The app works,
   but its set pickers show the bare code. Ask Sam for the set's name, then
   add it to `SET_LABELS` in `server/carddb.js` and to the `set:` list in
   `web/shared/prices.js`. Release it the usual way (CHANGELOG section, version
   bump, push to origin/main, `npm run release`; see the
   `sideways-studio-overlay-tool` memory for the recipe and its traps).

7. **Tell Sam what to tell operators:** update the app to 0.152.0 or later
   (the app offers it at launch), then press **Check for new sets** (app
   window, Card database tile; or the control panel's Setup). Nothing
   downloads until they press it.

## Later, not now

New installs still ship with the card list baked into the exe. To put the new
set inside the app itself, a normal release after `npm run bake:cards`
re-bakes the bundle and the full-art pack. Operators do not need this to get
the set. Offer it to Sam; do not do it without his go.

## Traps

- Only Sam's PC can publish. A sync that fails on Rift Registry stops the
  publish, and it never republishes the GitHub copy (`syncCardDb({ github: false })`).
- The publish is public: the pack goes on the public repo. It is sealed with
  the release key, so the art is not readable outside the app.
- `--force` re-uploads the same cards. Use it only when art changed but the
  cards did not.
- Never launch a built exe to test this without `--port=<spare 47xx>`: a
  launch on 4700 takes over Sam's live app.
