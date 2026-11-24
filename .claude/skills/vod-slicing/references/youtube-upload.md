# YouTube Upload Reference

Putting a sliced batch on the Turn 'em Sideways Riftbound VODS channel and
driving YouTube Studio from the browser (Claude in Chrome). Written from the
LDXP Sacramento batch (2026-11-02) and the Gen.G Showdown batch (2026-11-23/24).
Phase 7 of SKILL.md covers what the text may say; Phase 8 covers the end card,
the end screens and the playlist thumbnail. This file covers the rest.

## Contents
1. [Who decides what](#who-decides-what)
2. [Channel context traps](#channel-context-traps)
3. [The draft dialog](#the-draft-dialog)
4. [Description shape and decklists](#description-shape-and-decklists)
5. [Thumbnails](#thumbnails)
6. [Declarations](#declarations)
7. [Scheduling](#scheduling)
8. [Playlist](#playlist)
9. [Browser automation traps](#browser-automation-traps)

## Who decides what

- Write all packaging to `PACKAGING.md` first and show Sam the change list.
  Apply it in Studio only after his OK. Each later change set (decklist
  blocks, new thumbnails) needs its own OK.
- Never change visibility, publish or schedule unless Sam asks in chat. A
  schedule he asks for is still his to move: on Gen.G he published Day 2 a
  day early in Studio himself.
- The Paid promotion and Altered content answers are Sam's (see
  [Declarations](#declarations)). Ask; do not guess.
- Sam edits in Studio between sessions (Gen.G: schedule moved, sponsor blocks
  swapped, the untitled PARTIAL deleted). **Read the live state of every video
  before you change it**, and never write back an older text over his edit.
- PARTIAL clips (joined in progress) are not uploaded unless Sam says so. On
  Gen.G one went up untitled and was deleted again before it went live.

## Channel context traps

The Google account owns several channels. Studio and youtube.com each keep
their own "current channel", and the default is the main @TurnemSideways
channel, not the VODS channel (UC3iL6BvwepZ7nrFXJo1okSg).

- A direct `studio.youtube.com/video/<id>/edit` or `/playlist/<id>/edit` link
  can open under the main channel: "Oops, something went wrong", or a page
  with the wrong avatar. Check `ytcfg.data_.CHANNEL_ID` in the page, compared
  in JS only. Start from `studio.youtube.com/channel/<VODS id>/videos/upload`
  (or `/content/playlists`) and click through: Studio is a single-page app, so
  the channel context carries.
- youtube.com (needed for the playlist thumbnail) shows owner controls only
  while its active channel is the VODS channel. Switch with the account menu >
  Switch account, and switch back to Turn 'em Sideways! when done.

## The draft dialog

Open a draft with
`studio.youtube.com/channel/<VODS id>/videos/upload?d=ud&udvid=<videoId>`.
Before you edit anything, read the dialog's Filename line and throw if it is
not the expected clip.

- **Title and description:** `execCommand('selectAll')` on each `#textbox`,
  then dispatch a synthetic `paste` ClipboardEvent with the text in a
  DataTransfer. Newlines and emoji survive, and no @mention popup opens.
- **Tags:** click Show more (`#toggle-button`), `execCommand('insertText')` the
  comma list into `input[aria-label="Tags"]`, then send a keydown Enter.
- **Playlist:** `[aria-label="Select playlists"]`, tick the row in
  `ytcp-playlist-dialog`, Done.
- **Reuse details** copies playlist, language and category from an earlier
  upload. Untick Title, Description and Tags.
- Closing the dialog is the save: wait for the "Saved as private" badge, then
  close, then check for the "saved as draft" toast. Close it before you
  navigate, or a "Leave site?" prompt blocks the browser.

## Description shape and decklists

Shape that shipped on Gen.G, top to bottom: one matchup paragraph (who plays
whom, round, event, city, "the full match from the Turn'em Sideways broadcast,
from the VS graphic and both decklists to the result", which day, which
format); the partner blocks; `DECKLISTS:` with one line per player,
`<on-air name> (<Legend>): <Piltover link>`; the "Every match from ..."
playlist line; the shop line; the socials block.

- **Partner blocks change.** Gen.G was packaged with the Endgame read and Sam
  swapped it for TCGplayer + Cardmarket the next day. Copy the blocks from the
  newest published VODS description, not from an older `PACKAGING.md`.
- **Decklists go on Piltover Archive as Unlisted decks**, named
  `<on-air name> - <Legend> - <Event>`. No placement in the name: "2nd Place"
  on a match video spoils it.
- **Where the lists come from:** the Riot CSV or TopDeck when they exist.
  With neither (Gen.G), read them off the Sideways Studio two-deck screen: the
  grid geometry is in SS `web/scenes/decklists/scene.js`, match card art
  against Riot's card gallery (`playriftbound.com/en-us/card-gallery`
  `__NEXT_DATA__`, image URL + `&w=200`), and read counts by eye (an automatic
  digit reader was not reliable).
- **Piltover traps:** a list with a banned card counts as incomplete and only
  saves Private: change it with Deck options > Change Visibility > Unlisted.
  To edit an Unlisted deck, pick Private in the save dialog, then set Unlisted
  again. A champion that is also in the main deck can lose one main copy even
  when the builder showed 40/40: check each deck with
  `/api/external/v1/decks/<id>?t=<now>` and `cache: 'no-store'` (the API
  caches), and add the missing copy in the builder.

## Thumbnails

Upload with `find` "thumbnail file-input", then `file_upload` on that ref (refs
change per page, so find it again per video). To replace a thumbnail and know
it took:

1. Store the old `[aria-label="Uploaded thumbnail"] img` src in a window
   variable (compare in JS; do not return the URL, see below).
2. Upload.
3. Poll until the src differs, `naturalWidth > 0`, no "Saving..." or
   "Uploading" text, and the badge reads "Saved as private".
4. Close, then check the "saved as draft" toast.

Keep the old set in its own folder when you replace thumbnails, and point
`PACKAGING.md` at the new one.

## Declarations

Details > Show more has two radio groups that stay blank on a new draft:
Paid promotion (`VIDEO_PAID_PRODUCT_PLACEMENT_NOTIFY` / `_NO`) and Altered
content (`VIDEO_HAS_ALTERED_CONTENT_YES` / `_NO`). They have to be answered
before a video can go public or be scheduled. Ask Sam. His answer on Gen.G:
Paid promotion **Yes** (the descriptions carry partner reads and the broadcast
shows sponsor overlays), Altered content **No** (real broadcast footage).
Click the radios in JS, then wait for "Saved as private".

## Scheduling

Visibility step (`#step-badge-3`) > expand Schedule > date, time and time zone.

- **Time zone:** open "Time zone" and pick a named city, for example
  "(GMT-06:00) Chicago" for Central. "Local Time" depends on the PC.
- **Time:** the input takes typed text (`12:00 PM`, Enter). Its value uses a
  narrow no-break space, so normalise whitespace before you compare.
- **Date:** pick from the calendar. The first click on a day sometimes does
  not take; check the date field before you go on.
- **Studio can re-open "Save or publish" a moment after load**, which closes
  Schedule. A coordinate click then lands in the Private / Unlisted / Public
  radios. Before every click, check in JS that "Schedule as public" is on the
  page and "Only you and people you choose" is not, and stop the batch if the
  check fails.
- Before you click Schedule, check title, date, time zone and time in JS.
  After it, read the "Video scheduled" dialog ("set to public on <date> at
  <time>"). At the end, read the content list: every row should say
  Scheduled with the right date.

## Playlist

Create it Unlisted while the videos are drafts, "Date added (oldest)", and add
the videos in round order. Playlist ids on this account are 13 characters
(PL + 11) and the short link works. Make it Public only when Sam says so;
viewers see only the public videos in it, so it fills as the schedule runs.
Thumbnail: Phase 8.

## Browser automation traps

- Do not return image or video URLs from JS. The tool blocks results that look
  like cookie or query data. Compare URLs inside the page and return
  true/false.
- `file_upload` needs a ref that `find` returned on the current page.
- A button that opens a native file picker (the playlist thumbnail pencil)
  hangs the page with an empty dialog. First patch
  `HTMLInputElement.prototype.click` (and `showPicker`) to do nothing for
  `type=file`, then click, then `file_upload` into the dialog's input.
- Studio lists, the End screen button and pickers load slowly. Poll for the
  element in JS instead of using a fixed wait.
- Window size changes move coordinates. Click buttons by label in JS where you
  can (the enabled "Save" inside the open dialog), not by position.
