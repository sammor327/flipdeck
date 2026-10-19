---
name: tes-short-upload
description: >
  Finish TES (Turn'em Sideways, @TurnemSideways) YouTube Shorts after the file is
  already uploaded in YouTube Studio: set the approved title, description, related
  video and scheduled publish time, check the ad suitability step, and verify each
  one in the Shorts list. Use this whenever Sam says a short is uploaded and needs
  its title, description, schedule or related video set, or asks to schedule TES
  shorts from the Social Calendar. Works through Claude in Chrome (his real Chrome,
  signed in to the TES channel). Not for cutting or rendering shorts (that is
  tes-short-creation), not for long-form packaging (tes-video-packaging), and not
  for Cas's channel (CasanovaCasts), which is a different channel and calendar
  rows with Channel = CasanovaCasts (that is cas-post-stream).
---

# TES short upload

Sam uploads the file himself, usually as a draft in YouTube Studio. This skill
takes it from draft to scheduled: correct title, description, related video,
ad-suitability answer, and a publish time that matches the Social Calendar.

## Rules that do not bend

- Only touch shorts Sam has named or that have a Social Calendar row with
  `Channel = TurnemSideways`, `Platform = YouTube`, `Type = Short`, `State = Approved`.
  Skip Instagram and TikTok cross-post rows; they share the YouTube file.
- Never set a video to Public, change Visibility, or change a publish time without
  Sam's explicit go-ahead in this conversation. Scheduling for the dates the calendar
  lists is the go-ahead. Once a short is scheduled, leave it alone unless Sam asks.
- Skip anything Sam says to ignore, and anything already scheduled that he did
  himself (his title and description win; don't overwrite them).
- Weekdays only. Check the weekday for each date before scheduling; this calendar
  has had wrong weekday labels in Notion.
- Do not post pinned comments unless Sam asks. Notion sometimes says "repeated in a
  pinned comment"; that is a separate step.
- No em dashes in titles or descriptions. Exactly three hashtags. One ALL-CAPS word
  in the title. "Riftbound" or the set name within the first 60 characters.

## 1. Build the upload list

1. Query the Social Calendar (`collection://7e8d80c9-1ba7-4be8-9e60-944aecd6bbf5`)
   with SQL for `Type = 'Short' AND Channel = 'TurnemSideways' AND Platform = 'YouTube'`
   and `State = 'Approved'`, ordered by `date:Post date:start`. Each row's Notes
   holds the Drive link and the related-video reference.
2. For titles and descriptions, read the batch source:
   - Pre-Rift: the Notion task "Blevins Radiance Pre-Rift: post the 4 Shorts"
     (TASK-224). Its page has the full copy under Packaging.
   - WP episodes: `video review/<batch>/exports/TITLES-AND-DESCRIPTIONS.txt`
     (for example `video review/10-14 WPEP67/exports/`).
3. Map each file to its row by title, not by number. The WP67 calendar numbers
   and the file numbers differ (calendar 1/8 = `wp67-02`, 4/8 = `wp67-06`, 5/8 = `wp67-07`).
4. Compare the title and description in the TITLES file or Notion with what is
   already in Studio. Use the batch file as the source, not whatever Sam typed.

## 2. Related video

- Each short links to the long-form it came from:
  - Pre-Rift shorts: `https://youtu.be/ya8_JweY3u8` (Blevins Pre-Rift guide).
  - WP EP67 shorts: `https://youtu.be/u0V1Ds5Wwno` (The Winning Point EP67, scheduled).
- Replace every placeholder before saving, such as `[EP67 VIDEO]`. Never schedule
  with a placeholder left in.
- In the description, put the link on its own line: "Full episode: <url>" for WP,
  and "Every seeded legend's best commons: <url>" for Pre-Rift.
- Studio's Related video picker (Video elements step) only lists published videos.
  If the long-form is still scheduled or private, skip the picker and say so. Sam's
  call (2026-10-16): ignore the related-video step in that case.

## 3. Studio steps (Claude in Chrome)

Channel: `UC6arm0I6ev4kLg8n1ytxJMQ` (TES). Open
`https://studio.youtube.com/channel/UC6arm0I6ev4kLg8n1ytxJMQ/videos/short`.
Studio opens on RiftAtlas by default if the account is wrong; check the channel
name before editing anything.

For each short:

1. Click the draft's title in the list. The Shorts Details dialog opens.
2. Title: triple-click the title box, press ctrl+a, type the new title.
3. Description: click the description box, then type. Do not rely on ctrl+a in the
   description box. It has inserted a stray leading "a" into descriptions. After
   saving, check the first character.
4. Click Save, wait 2 s.
5. Next to Ad suitability. Scroll to the bottom, tick **None of the above**, then
   **Submit rating**. Sam's instruction (2026-10-16): tick "None of the above" to
   continue, and do not answer the individual questions unless Sam asks.
6. Next to Video elements. Add the related video only if the long-form is published.
7. Next to Initial check. Wait 2 to 3 s for the copyright and community checks.
8. Next to Visibility. Expand the Schedule header (its position moves; use find for
   "Schedule" if the click misses). Leave the "From private to public" radio on.
9. Date: click the date field, choose the day in the calendar (October 2026 rows
   are about 12 px apart in the 0.6 screenshot). Time: click the time field,
   ctrl+a, type `12:00 PM`, press Return. Time zone should read `(GMT-05:00) Local Time`.
10. Click **Schedule**. Dismiss the "We're still checking your content" notice with
    **Got it**. Confirm the "Video scheduled" dialog shows the right date and time,
    then Close.

Clicks sometimes land one step behind. Take a screenshot before each step, and do
not click Next blind through steps 5 to 8 without checking the step heading.

11. Thumbnail: set it to the first frame. Open the short's full edit page
   (`/video/<id>/edit`), click the thumbnail tile under "Thumbnail" to open
   "Select a frame from your video", pick the leftmost frame (the title card at
   0:00), click Done, then click Save at the top right. The title card is the
   thumb text in the batch copy (for example "+4 OUT OF NOWHERE"), so check the
   card reads that before saving. Sam's request (2026-10-16): the thumbnail must be
   the first frame for every short.

## 4. Verify

- Reload the Shorts list. Each row should read `Scheduled` with the right date, and
  its description should appear in the list text.
- Open each edit page (`/video/<id>/edit`) and zoom the description. Check that it
  starts with the first word, has no stray "a", and the related-video link is present.
- Confirm no unscheduled or ignored shorts were touched.

## 5. Report back

- List each short: title, date and time, scheduled state, and any step skipped
  (related video, pinned comment, ad suitability answer).
- Note any calendar date that falls on a weekend or a conflicting day.
- Offer the Notion update (set State to Scheduled, put the YouTube short URL in Link)
  and wait for Sam's go-ahead before writing to Notion.

## Known gotchas

- The `[BLOCKED: Base64 encoded data]` tool filter hides some video hrefs. Click the
  row title or use `find` to get the edit URL instead.
- The first Shorts draft opened from the list can open the Shorts dialog, not the
  full edit page. Both work; the dialog covers the same fields.
- If the Schedule section shows Oct 17 at 12:00 AM by default, set the date and time
  again. Do not trust the default.
- A draft whose description reads "Add description" in the list has an empty
  description. Fill it, then save.
