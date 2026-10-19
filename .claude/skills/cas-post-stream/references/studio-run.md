# Run 2 in YouTube Studio (Cas's channel)

Claude in Chrome, in the operator's own Chrome, signed in to the account
that manages Cas's channel. Load the `chrome-browser` skill first; it covers
loading the tools in one call and working in a new tab.

The click recipe is `tes-short-upload` Section 3 and its Known gotchas,
written on the TES channel on 2026-10-16. Follow it, with the changes below.
Where the two disagree, this file wins for Cas's channel.

## Get onto the right channel

1. Open `https://studio.youtube.com/channel/UCvtQ95gmXhw9VVv8TnyOFLg/videos`
   (Cas's channel id, recorded 2026-10-16). In Sam's Chrome on 10-16 it opened
   straight onto Cas's channel. Then click the Shorts tab: going straight to
   `.../videos/short` showed "Something went wrong".
2. Read the channel name in the left panel (Casanova) before anything else.
   If it shows RiftAtlas or another channel: Avatar (top right) > Switch
   account > CasanovaCasts.
3. Save the channel id in `POST-STREAM.json` under `studio.channelId`.
4. If Cas's channel is not in Switch account, stop and tell the operator: the
   signed-in Google account cannot manage it. Never sign in or change account
   access yourself.

## Find the drafts (read-only)

- Content > Shorts. The uploads show as Draft or Private with the filename
  as the title: `01 beating-kennen-2-0`.
- Match each one to `POST-STREAM.json` by that `NN slug` and its length. A
  draft whose title is not on the list is not part of this batch: leave it
  alone.
- Get each video id from its edit URL (`/video/<id>/edit`). If the
  `[BLOCKED: Base64 encoded data]` filter hides the hrefs, click the title or
  use `find`.
- A Short that is missing has not been uploaded. Say so and carry on with the
  others.

For the long-form: Content > Videos (not Shorts). Its draft title is the
slice's filename (`03 - Match 3 - Cas (Orianna) vs Reehen (Zed)` on 10-15).

Then build the one-OK table (NN or "long-form", title, date, time, related
video or "added once the long-form is scheduled") and ask. Nothing below
happens before a yes.

## Per Short, in the Shorts details dialog

This is what worked on Cas's channel on 2026-10-16 (five Shorts, all
scheduled first try). `tes-short-upload` Section 3 is the TES version of the
same dialog. Click by element ref (`find`) wherever you can; the coordinates
below are for a 1118x1092 viewport.

1. On the Shorts tab, `find` the row's "Edit draft" button and click it. The
   dialog opens at Details.
2. **Description first**, from the Short's approval task page (its `text`
   code blocks, not `TITLES-AND-DESCRIPTIONS.txt`). Click the description box
   by ref ("Tell viewers about your video") and type it a line at a time, with
   shift+Return between lines. Drop the long-form link line while the
   long-form has no URL (SKILL.md run 2 step 2).
3. **Title:** triple-click the title box, ctrl+a, type. Typing opens a
   "Suggested hashtags" panel under the title that pushes the description box
   down, which is why the description goes first: on 10-16 a coordinate click
   meant for the description landed on that panel and the text went nowhere.
   Click the title box again to close the hashtag popup (Escape and Return
   don't).
4. Check both with
   `[...document.querySelectorAll('ytcp-uploads-dialog #textbox')].map(e => e.innerText)`.
5. **Audience:** `find` the "No, it's not made for kids" radio and click it.
   Cas's drafts come with neither selected.
6. **Tags:** `find` "Show advanced settings" and click it, then the Tags box
   ("Add tag"). Type the task page's tag line with a trailing comma; each
   comma makes a chip. Check the chips with
   `[...document.querySelectorAll('ytcp-uploads-dialog ytcp-chip')].map(c => c.innerText)`.
   Tags set here are kept (they showed on every edit page afterwards).
7. **Next** three times: Video elements, Checks, Visibility. Cas's channel
   showed no Ad suitability step on 10-16. If one ever appears, tick None of
   the above, then Submit rating, as on TES, and tell the operator.
   - Video elements: the related video is the long-form, and the picker only
     lists published videos. If it is not public yet, skip the picker and
     report it.
8. **Schedule:** click the Schedule row to open it. Date: click the field
   (300,390), ctrl+a, type `Oct 21, 2026`, Return. Time: click (425,390),
   ctrl+a, type `12:00 PM`, Return. Time zone: click the button (520,390),
   `find` the option "(GMT-05:00) Chicago" and click it. Before 1 Nov 2026
   Chicago is GMT-05:00, from 1 Nov GMT-06:00 (daylight saving ends); pick
   Chicago either way rather than converting the time. Zoom on
   [210,290,650,450] and read the date, `12:00 PM` and "(GMT-05:00) C...".
9. `find` the footer's "Schedule" button and click it. The "Video scheduled"
   dialog names the date and time and the `youtube.com/shorts/<id>` link;
   read them, then Close (713,662).
- Leave "From private to public" as it is. Never pick Public or Unlisted,
  never set Premiere or members-only.

## Per Short, on the full edit page

Open `https://studio.youtube.com/video/<id>/edit`:

1. **Thumbnail = frame 0, uploaded.** "Select from video" on a Short offers
   only three auto-picked frames, and on 10-16 none of them was the title
   card (Short 01's were caption frames from mid-video). So make the
   title-card frame yourself from the upload master:
   `ffmpeg -v error -y -i "Shorts/YouTube upload/<NN slug>.mp4" -frames:v 1 -q:v 2 "Shorts/thumbs/title-cards/<NN slug>.jpg"`
   (1080x1920, about 190 KB; the limit is 2 MB). Check each one reads its
   task page's thumbnail text. Then `find` the thumbnail file input ("file
   input for thumbnail") and give its ref to `file_upload` with the JPG. Never
   click Upload file: it opens a native picker you can't see. The tile shows
   the card at once; Cas's channel accepts custom thumbnails.
2. **Save** (top right) and wait until it greys out. Then Show more and
   check the tags and the description (as in Verify). Do not touch the
   Visibility box on this page.

## The long-form

Only once its approval task is Done (Sam, 2026-10-16). Open its edit page,
`https://studio.youtube.com/video/<id>/edit`, and work top to bottom. Not run
on Cas's channel yet: screenshot after each field and report anything that
doesn't match this list.

1. **Title and description:** from the long-form approval task's `text`
   code blocks, pasted whole. The chapters live in the description: YouTube
   needs `0:00` first, at least three of them, each at least 10 s long, which
   the packaging step already checked.
2. **Thumbnail:** Upload file, with Devin's image from the step 8 task. If
   there is none, leave Studio's auto-pick and report the thumbnail as open;
   don't make one.
3. **Playlists:** leave them unless the operator names one.
4. **Audience:** "No, it's not made for kids". Leave age restriction off.
5. **Show more:** Tags from the task page (paste, click outside, check the
   chips); Altered content "No". Leave everything else as it is.
6. **Save** (top right), wait for "Changes saved".
7. **Visibility:** Schedule, the air date and the time from the one-OK
   table, in US Central (GMT-05:00 until 1 Nov 2026, GMT-06:00 after; pick
   Central in the picker rather than converting). Never Public, Unlisted,
   Premiere or members-only.
8. The first comment can't be pinned until the video is public; it stays
   with the step 10 task.

Then update the Shorts with `relatedPending` (SKILL.md run 2 step 8): on each
one's edit page, put the description back exactly as its approval page has
it, with the long-form's URL in place of the placeholder, and Save. Don't open
their Visibility.

## Verify

- Reload Content > Shorts (and Content > Videos for the long-form). Each
  video reads Scheduled with its date, no batch draft is left, and with the
  channel's other scheduled Shorts no weekday has more than two. One read of
  the list:
  `[...document.querySelectorAll('ytcp-video-row')].map(r => r.querySelector('#video-title').innerText + ' | ' + r.querySelector('.tablecell-date').innerText)`.
- On each edit page: the description starts with its first word (no stray
  "a"), the tags are there (Show more, then read `ytcp-chip`), the thumbnail
  is the title card.
- Nothing outside the batch changed.

## Known traps

All of `tes-short-upload`'s Known gotchas apply, and these too:

- Clicks can land one step behind. Screenshot before each step and read the
  step heading; do not click Next blind.
- If the Schedule section defaults to a date at 12:00 AM, set the date and
  time again.
- If Studio says "We're still checking your content", that is not an error:
  Got it, then continue.
- A Short that fails partway: leave it private, finish the rest, and report
  which step failed. Never retry a Schedule click without checking whether
  the first one took.
