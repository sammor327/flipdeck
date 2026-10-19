# Premiere import facts (prep timeline and packages)

What an FCP7 xmeml v5 file from `build_prep_xml.py` / `build_xml.py` becomes in Premiere Pro 2026, verified
2026-10-18 by decoding the saved .prproj (`verify.py <prproj> <xml>`; gzip XML, 254016000000 ticks per second).

- Timebase 60 with `<ntsc>TRUE` = 59.94 drop-frame; the sequence lands at 1920x1080 59.94 with the tracks in file
  order. A disabled clip arrives as `IsMuted`; an exploded stereo pair of tracks arrives as one stereo track; a
  mono stem on a `premiereTrackType="Mono"` track arrives as one mono track.
- Basic Motion: FCP `<center>` is a fraction of the clip's OWN size (a 1920x1080 cam sent as horiz 0.0833 lands
  160 px right of centre); Premiere stores Position as a fraction of the sequence frame and Scale as percent.
  Closeups in the prep timeline are plain scale + centre, so the editor can nudge them in Effect Controls.
- Audio Levels: value is linear gain; Premiere stores it divided by 10^(15/20) (1.0 shows as 0.1778 in the file,
  0 dB in the panel). Keyframed levels on audio carry no IsTimeVarying flag.
- Markers: one `<marker>` per event with `<in>` in frames; stored twice in the project (sequence + master clip) but
  shown once in the Markers panel.
- Media: define each file once (`<file id>` then references), raw `&` escaped as `&amp;` in `pathurl`, paths as
  `file://localhost/F:/...` with spaces as `%20`; never a cam's audio as separate stereo clipitems. Premiere reuses
  media by name across a project: import into a NEW project.
- Premiere keeps media it indexed open: folders with an open project cannot be renamed and `a/slate.png` cannot be
  rewritten; close projects before repackaging or renaming.
- Proxies: Premiere attaches a proxy when the frame rate and duration match the original and the audio layout is
  compatible (the proxies here are two-channel AAC); Project panel > select clips > Proxy > Attach Proxies > pick
  `<short>_Proxy.mp4`; Toggle Proxies in the Program monitor. Proxies are not referenced in the XML (xmeml has no
  proxy field); `PREP Proxy.xml` instead points the angle clips straight at the proxy files for an offline edit,
  relinked to the originals later (Edit > Relink or by importing the F twin and pasting the sequence).

## Driving Premiere with computer use

Ask the operator first (allowed 2026-10-17 and 10-18, declined 10-16). New Project > Browse > type the full path
into File name in 10-character chunks (longer `type` strings route through the clipboard and can paste stale
text) > Skip import mode > Create > Ctrl+I > type the XML path > double-click. Import and Save act on the ACTIVE
project (last focused panel), not the front Project tab. "Media pending" clears in ~20 s for 40 GB ISOs. Discard a
bad import by closing without saving and recreating the project. Effect Controls numbers are unreadable on the
5120-wide monitor and the Program monitor lags a click behind: read the saved project with `verify.py` instead.
