# Pulling live YouTube data

Everything here is public page data read from the user's own browser session.
There is no API key involved and nothing is written to YouTube.

## Contents
1. [Why the rendered page won't work](#1-why-the-rendered-page-wont-work)
2. [Channel video list](#2-channel-video-list)
3. [Descriptions, tags and exact view counts](#3-descriptions-tags-and-exact-view-counts)
4. [Thumbnails](#4-thumbnails)
5. [Hard limits](#5-hard-limits)
6. [Catalog lookups for name verification](#6-catalog-lookups-for-name-verification)

---

## 1. Why the rendered page won't work

The channel `/videos` grid is virtualised — it only populates rows the browser
actually paints. In a headless or non-displayed browser pane there is no
compositing, so `document.querySelectorAll('ytd-rich-item-renderer')` returns
zero no matter how far you scroll, and a screenshot times out with "the pane is
not displayed."

Don't fight it. YouTube ships the data as a JavaScript object in the page
source, which is present whether or not anything renders:

- `ytInitialData` — the page's content (video lists, view counts, titles)
- `ytInitialPlayerResponse` — the watch page's video details (full description,
  tag array, exact view count)

Both are readable via `javascript_tool` on any youtube.com page.

## 2. Channel video list

Navigate to `https://www.youtube.com/@<handle>/videos`, then:

```js
(()=>{const res=[];const walk=(o)=>{
  if(!o||typeof o!=='object')return;
  if(o.lockupViewModel){const L=o.lockupViewModel;
    const t=L.metadata?.lockupMetadataViewModel?.title?.content||'';
    const rows=JSON.stringify(L.metadata?.lockupMetadataViewModel?.metadata||{});
    const v=(rows.match(/"content":"([^"]*views[^"]*)"/)||[])[1]||'';
    const a=(rows.match(/"content":"([^"]*ago[^"]*)"/)||[])[1]||'';
    res.push([L.contentId,v,a,t].join(' | '));}
  for(const k in o)walk(o[k]);};
 walk(window.ytInitialData);
 return 'N='+res.length+'\n'+res.join('\n')})()
```

Note it's `lockupViewModel` with `contentId` in the current layout — older
recipes that walk for `videoId` + `title` find nothing. If this returns zero,
dump `Object.keys(window.ytInitialData)` and re-derive rather than assuming the
page failed to load.

This yields ~30 videos (the first page). That's usually enough for an audit
scoped to recent uploads; for more, the same walk works after the continuation
loads, or work from a user-supplied list.

View counts here are rounded ("2.3K"). Step 3 gets exact numbers.

## 3. Descriptions, tags and exact view counts

The efficient move: one same-origin `fetch` loop from an already-open
youtube.com tab, pulling every video's watch page and parsing the player
response out of the HTML. One tool call for the whole batch.

```js
(async()=>{const ids=['ID1','ID2'];const out={};
 for(const id of ids){try{
   const h=await (await fetch('/watch?v='+id)).text();
   const m=h.match(/var ytInitialPlayerResponse\s*=\s*(\{.+?\});\s*(?:var|<\/script>)/s);
   if(!m){out[id]={err:'noPlayerResponse'};continue;}
   const d=JSON.parse(m[1]).videoDetails||{};
   out[id]={t:d.title,kw:d.keywords||[],vc:d.viewCount,desc:d.shortDescription||''};
 }catch(e){out[id]={err:String(e)}}}
 return JSON.stringify(out)})()
```

`keywords` is the tag array — an **absent** key means the video has no tags at
all, which is a finding in itself. `shortDescription` is the full description
including the chapter block.

Save the result to `youtube-data.json` immediately.

## 4. Thumbnails

```bash
curl -sf -o "THUMBNAILS/$ID.jpg" "https://i.ytimg.com/vi/$ID/maxresdefault.jpg" \
  || curl -sf -o "THUMBNAILS/$ID.jpg" "https://i.ytimg.com/vi/$ID/hqdefault.jpg"
```

Then actually look at them — thumbnail problems (text repeating the title,
series-identical backgrounds, a cropped logo, a title/thumb mismatch) are only
visible by eye.

If `maxresdefault` 404s and you fall back to `hqdefault`, that's a finding: the
uploader never supplied a high-resolution thumbnail. Check the file size — a
~24KB file is the 480p fallback, a real 1280x720 is ~150-250KB.

## 5. Hard limits

| Field | Limit | Failure mode |
|---|---|---|
| Title | 100 chars | rejected |
| Description | 5000 chars | rejected |
| Tags | **500 chars total** across the whole comma-separated block | silently truncated |
| Chapters | first must be `0:00`, ascending, >=10s apart, 3 minimum | chapters silently don't activate |

The tag limit is the one people get wrong: it is not per-tag. A generous
per-video tag line lands around 450-490 characters, so build it with a counter
rather than by feel. `scripts/validate-package.js` enforces all of these.

## 6. Catalog lookups for name verification

Whatever the videos discuss, find the authoritative name list before writing.

For Riftbound (this repo's domain), tcgcsv mirrors TCGplayer's catalog:

```js
const H={'User-Agent':'flipdeck/1.0 (+https://github.com/sammor327/flipdeck)'};
// group list (set names -> groupId)
await (await fetch('https://tcgcsv.com/tcgplayer/89/groups',{headers:H})).json();
// products in one set
await (await fetch('https://tcgcsv.com/tcgplayer/89/<groupId>/products',{headers:H})).json();
```

Category 89 is "Riftbound: League of Legends TCG". tcgcsv rejects the default
undici user-agent with a 401, so set one.

Strip parenthetical printing variants when building the vocabulary, or every
card appears three times:

```js
name.replace(/\s*\((Foil|Alt Art|Overnumbered|Showcase)[^)]*\)/gi,'').trim()
```

Keep the set grouping (`{VEN:[...], UNL:[...]}`) — `find-timestamps.js` uses it
to label hits, which is how you tell a card being *reviewed* from one mentioned
for *comparison*.
