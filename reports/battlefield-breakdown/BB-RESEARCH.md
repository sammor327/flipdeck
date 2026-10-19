# Battlefield Breakdown (BB): research for a rebuilt graphics package

Compiled 2026-10-17 from the YouTube playlist, YouTube auto-captions, storyboards, the local MP4s in
`video review/7-30 CNvsWorldBB/RESOURCES/`, and the local BB folders (`7-30`, `8-1`, `8-4`, `9-14`).
Read only. Nothing on YouTube was changed.

## 0. Sources and what worked

| Source | Result |
|---|---|
| Playlist `PLboOPC4zBEIk` ("Battlefield Breakdown", 14 videos) | Resolved. The `VL` prefix in the show URL was the playlist-page prefix; the id was not truncated. |
| Per-video metadata (`yt-dlp -J`) | All 14 + the off-playlist 9-25 episode. Saved in `meta/` and `meta_summary.txt`. |
| Auto-captions (en vtt) | 12 of 15 downloaded. **3 hit HTTP 429 (Too Many Requests) on every retry**: `OSuj9lGthdw` (CN vs World), `xaguqb41k-c` (Vendetta meta), `gzrqpaohZ7Y` (30 Vendetta cards). The first two are covered by the local whisper transcripts (same cut, same clock). The 30-cards limited review has no transcript (low relevance: sealed picks, no tournament data). |
| Clean transcripts | `transcripts/*.txt`, deduplicated, ~20 s timestamp blocks. Local whisper copies are suffixed `.LOCAL-whisper.txt`. The 2026-07-28 "10 cards to buy" auto-captions look machine-translated (e.g. "letters" for cards, "envelopes" for packs, "Palacio del Callejon" for Gutter Palace). |
| On-screen graphics | Local MP4s (720p) for 11 videos were contact-sheeted every 15 s (`frames/<id>_sheet_NN.jpg`), plus full-res stills in `frames/full/`. Storyboards (`sb0`, 320x180, one frame per ~10 s, or ~5 s on the 12-minute video) downloaded fine for `OSuj9lGthdw`, `xaguqb41k-c`, `Ny5rPV8CXFQ`, `JTmCXqAYTus` (`frames/<id>_sb_NN.jpg`). |
| Local packaging | `8-4 .../PACKAGING - BB CN vs The World (8-4 re-record).md`, `9-14 .../PACKAGING - BB Vendetta Meta Before RQ LA.md`, `7-30 .../SCRIPT`, `TALKING POINTS`, `DECKLISTS`, `decks.json`, `build_*_graphic.py`, `graphics/*.jpg`. |
| Drive folder map (`docs/drive-reorg/`) | Gives the internal EP numbering (EP1 to EP13), see the episode table. |

## 1. Episode table

Views as of 2026-10-17. "EP" is the Drive folder number (`Reoccurring Content/2025-08 BattlefieldBreakdown/<date> EPn`).

| EP | Upload | Title | Length | Views | Events covered |
|---|---|---|---|---|---|
| 1 | 2025-08-07 | Build These Decks NOW: Top 8 Meta from Competitive Riftbound (`93Ygt3iDK2Y`) | 25:24 | 2,612 | Riftbound Meta Weekly #3 top 8 (Bo3 + sideboards); StaticaForest SFC Invitational (CN, in person, Bo3 no sideboard) |
| 2 | 2025-08-16 | Sett, Viktor, and... Teemo?! Riftbound's Wildest Top 8 Yet (`Ny5rPV8CXFQ`) | 28:23 | 994 | RiftLab Trial #1 (128 players, Blevins cast top 8); Riftbound Meta Weekly (first real top cut); Riftbound France Open Cup (16 players) |
| 2a | 2025-08-17 | This Miss Fortune deck DESTROYS Kai'Sa (`ZZ48Y2v_lJA`) | 3:48 | 1,101 | "Deck Deep Dive with Moe" (eMOEtional): Prismaticism's MF Aurora, top 4 Meta Weekly |
| 2b | 2025-08-18 | Master Yi: BROKEN or just Consistent? (`YuSiaw0rFpo`) | 3:26 | 810 | "Deck Deep Dive with Moe": Kavira's Yi, 3rd RiftLab Trial |
| 3 | 2025-08-21 | Riftbound Competitive Update: LRCS $1K, Aegis Open, 2v2 format, and Guangzhou Regionals (`cOzvT6XgktU`) | 24:37 | 838 | TTS draw-manipulation news; LRCS $1K (128); Aegis internal (16); Meta Weekly 2v2; Rare Hunter IRL (~20); Guangzhou preview |
| 4 | 2025-08-26 | Over 500 Players?! Guangzhou Regional Recap + New Deck Surprises (`iB-SXeMTaLw`) | 25:25 | 1,477 | Guangzhou Regional Open (~506 of 512 cap); RiftLab Clash I & II (4-0 decks) |
| 5 | 2025-09-10 | Kai'sa. Yi. Repeat. Riftbound Regionals & RiftLab Clash 3 (`C713V-jUSmU`) | 26:31 | 1,022 | RiftLab Clash III; Beijing and Chongqing Regional Opens; judging segment |
| 6 | 2025-09-18 | 4 Yi Decks in Top 4?! Hangzhou Regional Breakdown (`xwisuoS5AsU`) | 13:10 | 799 | Hangzhou Regional Open; wrap of the 4-event CN run |
| 7 | (none) | Drive `10-13-2025 EP 7`: 34.7 GB raw, no final export, no BB upload found | | | |
| 8 | 2025-12-01 | Is Aurora Finally Dead? Annie: The New Premier Aggro Deck? (`s1pEzvdVakc`) | 25:13 | 6,435 | CCS (Charlie's Card Show) Georgia 10K; SCG CON Las Vegas 10K (Blevins cast) |
| 9 | 2025-12-10 | Annie Takes Over Houston! Is She the New Best Deck? (`dHTnPVojcTk`) | 23:39 | 2,276 | RQ Houston (only Origins RQ in NA) |
| 10 | (none) | Drive `1-26-2025 EP10` (wrong year, 2026): 7 GB raw, no BB upload found | | | |
| 11 | 2026-05-19 | No Draven. No Kai'Sa. Is Aurora the new problem? Sydney Meta Breakdown ft. Blevins (`4RRTuU09fQc`) | 20:19 | 4,536 | RQ Sydney (first English Unleashed RQ); "Metal Card Race Tracker" (Best-Of thresholds) |
| (pl) | 2026-07-24 | The 30 Vendetta Cards You NEED at Your Riftbound Pre-Rift (`gzrqpaohZ7Y`) | 25:19 | 3,163 | Not a BB format: sealed/limited picks, 5 per domain. In the playlist, uses the BB title card. |
| (pl) | 2026-07-28 | You NEED to Buy These 10 Riftbound Cards (`JTmCXqAYTus`) | 12:18 | 5,437 | Not a BB format: "Thriftbound" buy list with prices. In the playlist, BB title card. |
| 12 | 2026-08-06 | What Won and What FLOPPED at Riftbound's First Vendetta Event (`OSuj9lGthdw`) | 15:56 | 8,839 | Sideways Showdown CN vs The World (256 entrants, top 32 on TES). The 8-4 re-record; the 8-1 cut (19:44) is retired. Script calls it "episode 9". |
| 13 | 2026-09-25 | Riftbound's Most Played Deck Still Can't Win a REGIONAL (`xaguqb41k-c`) | 26:09 | 4,173 | Baltimore Showdown, Lucca Showdown, RQ Barcelona, RQ Singapore, Shenyang Regional Open. **Not in the BB playlist.** Recorded 9-14 (27:12). Comments appear off (comment_count null). |

Observations
- The show ran weekly Aug to Sep 2025, then went to "big event only" (Dec 2025, May, Aug, Sep 2026). Blevins says on air (EP9, ~15:00) that BB will only cover big broadcast events.
- Best performers are the event-results episodes with a sharp verdict in the title (EP12 8.8k, EP8 6.4k, EP11 4.5k, EP13 4.2k). The weekly 2025 run sat at 0.8k to 2.6k.

## 2. Recurring segment structure

Codes: **C** = cold open / greeting, **A** = agenda card ("1 / 2 / 3" list), **P** = plug / CTA, **N** = news, **E** = event intro (format, player count, prizing), **T8** = top 8 read-out, **DL** = decklist walk-through, **ST** = stats / receipt segment, **TK** = takeaways ("couple of thoughts"), **PR** = predictions / look ahead, **Q** = comment prompt, **O** = outro.

| Segment | What happens | Episodes |
|---|---|---|
| C: greeting open | "Hello everyone and welcome to Battlefield Breakdown episode N, I am Blevins, brought to you by Turn 'em Sideways." No cold open in any published episode (both packaging docs flag this). | all |
| A: agenda card | 3-line numbered list beside the face cam, returns between blocks as a chapter divider (e.g. "1 Guangzhou Regional / 2 RiftLab Trials I & II / 3 The Future of the Meta"). | EP2 to EP9 |
| P: plug | Like/sub, Winning Point, Fight Nights, co-stream schedule, turnemsideways.gg, shop; often with a "Check them out" source/promo bug. EP12 and EP13 have no like/sub ask at all. | EP1 to EP11 |
| N: news | TTS draw-manipulation controversy (EP3), FAQ ruling on multi-target spells (EP3), judging and on-camera play (EP5). | EP3, EP5 |
| E: event intro | Player count, format (Bo1/Bo3, sideboards, closed lists), prize split, Best-Of prizing, who cast it. | EP1, 2, 3, 4, 8, 9, 11, 12, 13 |
| T8: top 8 read-out | Reads the 8 legends in order (or seeding order, EP8 Vegas), counts repeats ("four Yis", "four Kennens"). | every event episode |
| DL: decklist walk-through | The spine of every episode. Order: legend/champion, rune split, notable counts ("three-of", "one-of", "zero"), finishers, sideboard, battlefields. Usually 1st, 2nd, then 2 to 4 "interesting" lists; rarely all 8 (EP1 and EP2 do all 8). | all |
| Deck Deep Dive (guest) | Moe walks one list: game plan, curve, matchups, draw odds. Published as standalone shorts. | EP2 (2a, 2b) |
| ST: stats / receipt | Domain counts, most-played cards, most-played battlefields (EP1, EP2); field share and conversion (EP4, 5, 6, 9); most-played cards by copies (EP8); Best-Of race tracker (EP11); top-32 most played (EP12); top-8 share across events (EP13, cut from the published edit, see 3.3). | EP1, 2, 4, 5, 6, 8, 9, 11, 12, (13) |
| TK: takeaways | 2 to 4 numbered takeaways ("Where's Sett?", "Teemo in top 8", "Annie's the new black", "Kennen is the broken bridesmaid", "Heron is the belle of the ball", "Where's Aurora?", "meta is open"). | EP1 to 13 |
| PR: look ahead | Next event preview (Guangzhou, Beijing, Hangzhou, Houston, Barcelona, RQ LA), tier-list talk ("S tier", "tier 1.5"). | EP3, 4, 5, 6, 8, 9, 12, 13 |
| Q + O | "Let me know in the comments", "I have been Blevins, see you on the next one". | all |

## 3. Graphics seen on screen

### 3.1 Era 1: the custom red package (EP1 to EP9, Aug to Dec 2025)

Crimson/maroon ground with brush-stroke texture, white condensed sans, BB shield logo (white trophy-cup mark), display font for big words.

| Graphic | Layout and data |
|---|---|
| Face-cam frame | Torn-paper cut-out webcam on the right, BB logo lockup left, or full-frame cam with a small "BATTLEFIELD BREAKDOWN" bug bottom-left. |
| Agenda card | BB logo + 3 numbered red bars with italic caps labels, beside face cam. |
| Lower third | "BATTLEFIELD BREAKDOWN / DECK DEEP DIVE WITH MOE" (guest segment). |
| Source / promo bug | Small square top-left with logo + "RIFTBOUND META, AUG 9, 2025 / CHECK THEM OUT! @handles / WEEKLY EVENTS" or "RIFTLAB CLASH BI-WEEKLY EVENTS @RiftLabTCG / PERIODIC EVENTS" or "TURN'EM SIDEWAYS! WEEKLY SHOWS". Credits the data source. |
| Decklist plate | Left red panel: legend art header, 3 battlefield thumbnails, BB logo, **legend name in big display type** (EP1 used the player name), subtitle "EVENT / player's archetype" (e.g. "RIFTBOUND META WEEKLY #3 / VIKTOR-MIRACLE VIKTOR"), **placement numeral huge in the corner** ("1ST", "2", "5", "3/4"), QR code. Right: card grid sorted by cost with **x1/x2/x3 count badges** (later: big count numeral on the card art), bottom strip = sideboard cards with counts + **rune icons with counts** (e.g. Order x6 / Mind x6). "ARCHIVE" (Piltover Archive) watermark. |
| Top Eight bracket | QF / SF / GF bracket, player names, match scores, legend icons per player; "BATTLEFIELD BREAKDOWN TOP EIGHT" in display type; event name bottom-left (e.g. "RIFTBOUND META WEEKLY", "AEGIS RIFTBOUND"). |
| Card Stats plate | Row of 6 domain icons (Order, Body, Fury, Calm, Chaos, Mind) with **count of top-8 decks per domain** (EP1: 3 2 3 3 0 5; EP2: 3 7 2 4 0 0); row of the 4 most-played cards (by copies in top 8); row of the 4 most-played battlefields; "CARD STATS" in display type. |
| Top 8 legend list | Stacked red bars, legend icon + full legend name ("MASTER YI, WUJU BLADESMAN" x4, "SETT, THE BOSS"...), bars build in one by one beside face cam. EP6, EP8 (EP8 also in seeding order for Vegas). |
| Card pop-in | Single card image beside face cam (left side), sometimes 2 to 3 cards side by side; EP8 adds a **huge copy-count number** on the card (Cleave 18, Darius 17, Hextech Ray 12) for the most-played-cards beat. |
| Screenshot frames | Third-party images dropped onto the red plate: tweets (StaticaForest top 4), the official Chinese Riot day-1 meta graphic (legend art bars with %, "506 players"), **Google-Sheets screenshots** of conversion tables, a **machine-translated Chinese spreadsheet** ("Juggernaut", "female gun", "Nuoshou", "Ali", "Seti", "Anne", "Japanese girl"), Riot's Houston "META GAME DAY 1" and "BRACKET" graphics, tilted 3D screenshots of Piltover Archive decklist pages (EP8, EP9), Chinese official site page (Guangzhou preview), TTS gameplay grabs. |
| Meme pop-up | Anakin/Padme meme from his Twitter (EP6). |
| B-roll | Event photos, interview clips, broadcast captures with the caster overlay (EP8, EP9). |

### 3.2 Era 2: title card + screenshots (EP11 to EP13, 2026)

| Graphic | Layout and data |
|---|---|
| Title card | Red brush ground, "BATTLEFIELD BREAKDOWN" across the top, "BLEVINS" set vertically on the right. Also used on the two non-BB playlist videos. |
| Face cam | Full frame, thin red border, small BB bug top-left; or torn-paper cut-out on the red plate. |
| Official RQ graphics | Riot's purple RQ decklist plates ("REGIONAL QUALIFIER / LEGEND / CHAMPION / EDG RICO1997" + card grid), winner/finalist photo plate, official top 8 bracket. |
| Card spotlight over blurred list | Decklist blurred in the background, one card large in front (EP11). |
| Web-dashboard screenshots (EP11) | Dark UI, unlabeled in frame (likely Rift Registry; confirm): **"Race for the Best-Of"** (per legend: top 4 of N players, rank, W-L-D, match-win %), **"Legend conversion day 1 to day 2"** (rank, icon, legend, total, % of field bar, day 2, conversion bar; "40 distinct legends, 1,242 decks"), **domain breakdown donut**, **matchup matrix** (row legend vs column legend, win % + W-L-D, heat colored). Note: the conversion table on screen shows **100.0% for every legend** (day 2 = total), so it is wrong on air. |
| TES tier list screenshot | turnemsideways.gg tier list (EP11 plug). |
| Top 8 legend list | Same stacked-bar list as era 1, beside face cam (EP12). |
| Piltover Archive pie | Screenshot of a tournament meta pie (legend art slices) + legend list with % (EP12, "most played"). |
| Decklist screenshots + face bubble | Full-screen decklist page screenshots (Piltover Archive / riftdecks style, dark: "2nd Place SCGCON Baltimore · Aadesh Malla", "Best of Irelia RQ Shenyang 2nd place · guubums") with a **circular face-cam bubble** bottom-right and a card pop-out when he names a card. |
| Standings screenshot | Dark standings table (rank, player, legend icon, record) left of face (EP13). |
| Deck photos | Photos of physical decks laid out on playmats with face bubble (EP13). |
| Broadcast b-roll | TES CN vs World broadcast captures with its own overlay (EP12, Lux turn-5 game). |
| Outro | TES arrow sting with "TURN'EM SIDEWAYS" logo. |

The 10-cards-to-buy video: card pop-ins and RQ broadcast b-roll only. **Every price is spoken; no price appears on screen** (storyboard at ~5 s). The 30-cards video adds enlarged rules-text callouts and a domain icon bug.

### 3.3 Local graphics that were built but not used

`video review/7-30 CNvsWorldBB/graphics/` (built by `build_top8_graphic.py`, `build_decklist_graphics.py` from `decks.json` / `decks-recorded.json`, card art in `cards/`), 1920x1080:
- **00 Top 8 Overview**: left crimson panel (Diana art header, gold rule, "BATTLEFIELD BREAKDOWN", "THE TOP 8", "CN VS THE WORLD / VENDETTA'S FIRST EVENT / 8 DIFFERENT DECKS", "MOST PLAYED 7 KENNEN, 3 IRELIA, 3 VIKTOR, 2 REK'SAI"); right 4x2 grid of legend cards with name and WINNER / FINALIST tags; footer "TOP 32 · FINALS DAY · VOD ON THE TES CHANNEL".
- **01 to 06 decklist plates** (Yu-Meng Annie, Prismat Kennen, Aipotu Diana, Rowan Whitethorn Lux, Amen Kennen, Lao Wan Nasus): left panel with legend art, 3 battlefield tiles, BB logo, legend name huge, "CN VS THE WORLD / WINNER" or "HIGHEST PLACING KENNEN", giant placement numeral (1, 16), "RUNES 7 CHAOS 5 MIND"; right card grid with big count numerals; footer "39 CARDS SHOWN · VOD 7:36:10".

The published EP12 does **not** use these plates; the editor used the stacked legend list, a Piltover Archive pie screenshot and decklist screenshots with a face bubble instead. In the published EP13, the 20:50 "top-8 share" graphic Blevins narrates is **not on screen**: the storyboard shows a Kennen card pop-in only, and the published cut is ~63 s shorter than the recording, consistent with the share segment (and the Irelia-won-Lucca error at 21:42) being cut. The 40-seat receipt survives only in the description.

## 4. Every data moment

Timestamps: YouTube auto-caption blocks (start of a ~20 s block) for EP1 to EP11 and the buy list; local whisper clock for EP12 (= published clock) and EP13 (= published through 17:24; after that the published clock runs ~1 min earlier). "WISH" marks a moment where he says he lacks the data, hedges, guesses, or asks for it.

### EP1 (93Ygt3iDK2Y): Meta Weekly #3 + StaticaForest

| Time | Paraphrase | Data | Graphic that supports it |
|---|---|---|---|
| 0:43 | Promises "card stats and analysis" for both events. | stats segment | Card Stats plate |
| 1:05 | Viktor list runs an even yellow/blue rune split. | rune split | Decklist plate rune bar |
| 2:32 | Reads the Viktor sideboard; sideboards are "up in the air". | sideboard | Decklist plate sideboard strip |
| 2:56 | Names 3 battlefields for every list (repeats for all 8). | battlefields | Battlefield row on plate; battlefield frequency chart |
| 5:05 | Darius runs 3 Seal of Unity, 8-4 rune split; he is "keeping an eye on seals", which decks and how many. | card adoption across decks | Card tracker: copies of Seals per top-8 list |
| 8:12 | Kai'Sa "one of the most played decks in the event" (no number). WISH | field share | Legend share of field bar |
| 10:00 | Shakedown "verdict still out", but "a lot of copies". | copies | Copies-per-list chip |
| 14:36 | Consult the Past: weeks 1 to 2 nearly every blue deck ran 3, now "few and far between". | adoption over time | Card adoption line (week by week) |
| 15:39 | Two Kai'Sa lists: "don't have both lists up in front of me", finds one battlefield different. WISH | list diff | Side-by-side list diff (+/-) |
| 16:01 | "Did not get all of the data from every single tournament"; asks TOs and viewers to send decklists. WISH | coverage | Event coverage / source card |
| 17:05 | Format notes: Meta Weekly Bo3 with sideboards; StaticaForest Bo3 no sideboard, in person. | event format | Event info card |
| 17:25 | Top 4 on screen (tweet), 5 to 8 read aloud: Yi, Yi, Viktor, Darius, Lee Sin, Yi, Ahri, Yi. | top 8 | Top 8 grid |
| 19:08 | Viktor: dominant week 0, fell off, "holding strong" again. | results over time | Legend results timeline |
| 21:58 | Stats graphic: decks per domain in top 8: Mind 5, Order 3, Fury 3, Calm 3, Body 2, Chaos 0. | domain share | Card Stats plate (shown) |
| 22:18 | "Chaos may be a top three domain" despite 0 top-8 decks (hot take). | domain share | Domain bar vs prior weeks |
| 23:41 | Most played cards by copies in top 8: Ravenbloom Student, Sprite Mother, Stupefy, Thousand-Tailed Watcher (no counts said). | card copies | Most-played cards with counts |
| 24:02 | Most played battlefields in top 8: Reckoner's Arena, Grove of the God-Willow, Candlelit Sanctum, Arena's Greatest. | battlefields | Battlefield frequency |

### EP2 (Ny5rPV8CXFQ): RiftLab Trial #1, Meta Weekly, France Open Cup

| Time | Paraphrase | Data | Graphic |
|---|---|---|---|
| 0:47 | RiftLab top 8: Sett, Darius, Yi, Volibear, Sett, Yi, Yi, Yi. | top 8 | Top 8 grid / bracket |
| 2:54 | Winning Sett ran zero Carnivorous Snapvine, "the most played single card of the entire event". | card absent vs field | Most-played card + "0 in winner" callout |
| 6:50 | Every other Body deck ran the full 3 Snapvines. | card inclusion % | Inclusion rate by legend |
| 7:52 | TOG swaps between two Sett legends depending on play/draw (4 vs 5 runes on turn 2). | legend swap | Champion/legend split note on plate |
| 9:18 | 4 Yi in top 8; Yi #7 is mostly 3-ofs, "fewer variety of cards". | legend count, copy distribution | Legend count; copies histogram |
| 10:44 | Last week all Mind; this week zero Mind in the top 8. | domain week over week | Domain share comparison |
| 11:06 | Stats graphic: domains Order 3, Body 7, Fury 2, Calm 4, Chaos 0, Mind 0; most played cards Snapvine, First Mate, "Kiana" (as captioned), Pit Rookie; battlefields Dreaming Tree, Grove of the God-Willow, Monastery of Hirana, Star-Tipped Peak. | domains, cards, battlefields | Card Stats plate (shown) |
| 11:48 | Battlefields: "the data is not out", no consensus on a legend's three; one locked, one favored, third "a crapshoot". WISH | battlefield by legend | Battlefield usage per legend |
| 12:52 | Kai'Sa was the most represented deck in the 128-player field and did not convert to top 8; one Kai'Sa went 7-0 and dropped. | field share vs conversion; Swiss record | Field share vs top 8 chart; X-0 standings |
| 13:56 | Meta Weekly's first proper top cut (top 16 to top 8, two days). | format | Event info card |
| 14:18 | Meta Weekly top 8: Kai'Sa, Yi, Viktor, Kai'Sa, Viktor, Teemo, Kai'Sa, MF; Teemo's and MF's first top 8 in a 100+ event. | firsts | "First top 8" record-book chip |
| 16:45 | Prismat: back-to-back top cuts. | player history | Player results card |
| 19:14 | A Kai'Sa list "almost card for card" Vendor's. | list similarity | List diff |
| 20:19 | "Pause the video, take your screenshot" (Teemo list). | full list | Decklist plate (QR / link) |
| 22:05 | Ionian Rain: "some main deck copies to not at all". | copies range | Copies-across-lists strip |
| 23:10 | "Where did Sett go?": won day 1, zero in top 8 a day later. | legend by event | Legend x event matrix |
| 24:14 | A Leona made top 16 and lost to MF. | top 16 | Top 16 strip |
| 25:17 | France Open Cup "only 16 players", so he throws it out "in terms of stats relevancy". WISH | sample size | Player count shown on every event card |
| 26:21 | MTG Arena champs "60% or something" one deck, as contrast. | meta share | Meta share % |

### EP2a / EP2b: Deck Deep Dives with Moe

| Time | Paraphrase | Data | Graphic |
|---|---|---|---|
| 2a 1:24 | MF Aurora beats all but hyper-aggro; Viktor "just about unwinnable"; Prismat lost 0-2 to Viktor in top 4. | matchups, match result | Matchup chart for one deck |
| 2a 1:47 | "Destroys Kai'Sa, zero chance". | matchup | Matchup cell |
| 2a 2:31 | 65% chance to have Aurora on turn 4 from natural draws, higher with purple draw. | draw odds | Hypergeometric "odds by turn" card |
| 2b 0:42 | Three players on the same Yi list, "about two cards off total". | list diff | List diff |
| 2b 2:45 | Yi very good into aggro except Darius Hook; ~50/50 into Kai'Sa. | matchups | Matchup row |

### EP3 (cOzvT6XgktU): LRCS $1K, Aegis, 2v2, Rare Hunter

| Time | Paraphrase | Data | Graphic |
|---|---|---|---|
| 4:20 | LRCS $1K top 4: Darius (Prismat), Sett (Kui), Yi, Sett. | top 4 | Top 8 grid |
| 4:42 | Prismat has top-cut "many events", top 8'd others on different decks. | player history | Player card |
| 6:52 | Kui's Sett has Snapvines in the sideboard; variation between Sett lists. | main vs side | List comparison |
| 7:12 | Yi list is almost entirely 3-ofs. | copies | Copies histogram |
| 8:17 | Sett #4: 2 Sett Brawler main, 3rd in the side. | copies | List diff |
| 8:58 | Aegis "I believe a 16-player internal" event; LRCS 128. | player count | Event card |
| 9:42 | Aegis top 4 has multiple Kai'Sas. | legend count | Top 8 grid |
| 14:00 | 2v2 Meta Weekly: lists not published, only a couple posted, "I don't really know the results". WISH | decklists | (none possible) |
| 17:10 | Rare Hunter "I believe about 20 players"; top 4 Sett, Yi, Sett, Darius. | player count, top 4 | Event card |
| 18:12 | FAQ change moves "a few percentage points" toward Kai'Sa vs Sett/Yi. WISH | matchup win rate | Matchup delta |
| 18:34 | Expects more Kai'Sa, less Sett and Yi. | share trend | Share trend line |
| 20:00 | Verbal tier list: Sett/Kai'Sa/Yi, then Darius, Ahri, Annie, then Volibear, Teemo. | tiers | Tier list |
| 23:17 | Chinese events "heavily Master Yi". | region split | Region comparison |

### EP4 (iB-SXeMTaLw): Guangzhou Regional, RiftLab Clash I & II

| Time | Paraphrase | Data | Graphic |
|---|---|---|---|
| 1:28 | Top 8: Kai'Sa 1st, Yi 2nd, Kai'Sa, Kai'Sa, Yi, Teemo, Viktor, Kai'Sa; "four Kai'Sa in the top 8". | top 8, counts | Top 8 grid |
| 2:09 | Sprite Mother "across the board shaved down to two". | copies trend | Copies across lists |
| 2:31 | Poros "in just about every deck". | inclusion rate | Card inclusion % |
| 2:51 | Ravenbloom Student "the most played card in the entire top eight". | card copies | Most-played cards |
| 3:57 | Yi was "the most played deck in the entire tournament". | field share | Field share bar |
| 5:22 | Teemo "played quite a bit, stats later". | field share | Field share bar |
| 6:47 | One top-8 Kai'Sa ran zero Sprite Mothers. | per-list inclusion | Inclusion grid |
| 7:52 | Official CN graphic: day 1 Yi 137 (27.1%), Viktor 102 (20.2%), Kai'Sa 99 (19.6%), Teemo 26, MF 24, Jinx 23; "capped at 512, I believe 506". | field share | Field share chart (shown as screenshot) |
| 8:57 | Conversion day 1 to top 64: Annie 1 of 5 highest, Yi and Kai'Sa high, Darius decent, MF. On screen: Kai'Sa 99/18 18.2%, Yi 137/27 19.7%, Annie 5/1 20.0%, Darius 19/3 15.8%, Teemo 26/3 11.5%, Viktor 102/8 7.8%, MF 24/3 12.5%, Ahri 19/1 5.3%. | conversion | Conversion table (shown as sheet screenshot) |
| 9:41 | Chinese sheet: decks brought, conversion, best finish per legend; apologizes for the "ChatGPT translation" ("juggernaut" = Yi, "female gun" = MF, "bear", "Japanese girl"); "pause and ingest". WISH | conversion + best finish | Proper English conversion table with legend art |
| 11:08 | Sett: only 12 brought, none day 2, none top 8. | count + 0 conversion | Field vs conversion |
| 12:14 | Teemo top 8 is not just raw numbers. | share vs conversion | Conversion highlight |
| 13:20 | MF "played a decent amount, good conversion" but no top 8. | conversion | Conversion row |
| 14:02 | RiftLab Clash: 4 rounds, decks shown are X-0, "not the top 8". | records | X-0 decks plate |
| 15:05 | Prismat Teemo: zero Nocturnes, zero blue Teemos, three hidden cards. | card counts | Count callouts |
| 16:32 | Rhasa usually costs 1 to 4 energy, "three to four on average". | cost stat | Card stat chip |
| 17:38 | Leona 4-0 with 3 yellow + 1 green Leona. | record, champion split | Record chip |
| 20:29 | "Whispers" Lee Sin is stronger than Yi, "not seeing that in the results". WISH | win rate | Legend win-rate comparison |

### EP5 (C713V-jUSmU): Clash III, Beijing, Chongqing

| Time | Paraphrase | Data | Graphic |
|---|---|---|---|
| 1:26 | Clash 4-0 decks: Kai'Sa, Annie, two Darius. | records | X-0 decks plate |
| 3:54 | Clashes show more experimentation than CN regionals. | diversity | Distinct legends per event |
| 5:19 | Both regionals' top 8 were only Yi and Kai'Sa: Beijing 4-4, Chongqing 5 Kai'Sa / 3 Yi. | top 8 split | Top 8 split bar |
| 6:43 | Progress Day one-of; "a two-of versus a three-of is up in the air". | copies variance | Copies across lists |
| 6:43 | 3x Noxus Hopeful became standard from Beijing on. | adoption timeline | Card adoption over events |
| 8:08 | Every Yi in the Beijing top 8 ran 3 Zhonya's Hourglass. | inclusion within legend | Inclusion grid |
| 8:29 | Standard Yi battlefields: Grove of the God-Willow, Dreaming Tree, Obelisk of Power. | battlefields by legend | Battlefield usage |
| 9:56 | George's Kai'Sa: only 2 Darius, 2 Kai'Sa, Mundo main. | deviation from average | List vs average list |
| 10:59 | George picks Zaun Warrens as game 1 battlefield and boards Mundo out in game 2. WISH | battlefield chosen per game | Battlefield-chosen data (not available) |
| 12:51 | Yi with 3 Tasty Faefolk, 3 Deadbloom, 3 Find Your Center. | counts | Plate |
| 15:01 | Conversion graphic (sheet screenshot) and his definition: day-1 entrants reaching day 2. Kai'Sa 22.2% Beijing to 14.3% Chongqing (most represented); Yi 10.9% to 18.4%. On screen: Chongqing Kai'Sa 168/24, Yi 114/21, Viktor 60/3, MF 40/6, Teemo 31/3; Beijing Kai'Sa 153/34, Yi 138/15, Viktor 70/3, MF 23/3, Ahri 24/4. | conversion | Conversion table with delta |
| 16:47 | MF had "quite decent conversion", a MF did well, "I believe top 32, maybe top 64". WISH | best finish | Best finish per legend |

### EP6 (xwisuoS5AsU): Hangzhou

| Time | Paraphrase | Data | Graphic |
|---|---|---|---|
| 1:05 | Top 8: Yi 1 to 4, Sett 5, Sett 6, Ahri 7, Kai'Sa 8; first CN event Kai'Sa did not win; not the first time 4 Yi in top 8. | top 8, record book | Top 8 list (shown) + record chip |
| 2:08 | Aurora Yi: only deck with Meditation; Charm "most played card"; "only eight units". | card counts, card type split | Unit/spell/gear split |
| 3:32 | Zhonya's in the top 4 most played; "almost max copies in every deck". | copies | Most-played cards |
| 7:54 | Kai'Sa: 1 Noxus Hopeful main + 1 side (trimmed). | copies trend | Copies over events |
| 8:57 | Conversion week over week: Kai'Sa 14.3 to 14.7%; Yi 18.4 to 21.4%; Viktor ~5% down 3 points ("a 60% reduction"); MF 15 to 9.1%; Sett 10.5 to 21.7% (biggest change). Sheet on screen: Hangzhou Kai'Sa 156/23, Yi 131/28, Viktor 49/1, MF 44/4, Teemo 27/1. | conversion delta | Conversion table, 3 events, arrows |
| 10:41 | "If there's other things you'd like analyzed, let me know. I don't have access to everything." WISH | general | |

### EP8 (s1pEzvdVakc): CCS Georgia 10K, SCG CON Vegas 10K

| Time | Paraphrase | Data | Graphic |
|---|---|---|---|
| 1:03 | CCS top 8: Sett, Yi, Annie, Kai'Sa, Annie, Kai'Sa, Yi, Annie; Annie's first, second and third major top 8s. | top 8, firsts | Top 8 list + first-top-8 chip |
| 3:53 | Annie lists standardized: maxed core, a couple of flex slots (Scrapheap in or out). | core vs flex | Aggregate list: core / flex / tech |
| 6:23 | Vegas top 8 in seeding order; top 4 split the prize. | seeding, split | Bracket with seeds + split flag |
| 7:50 | "Walking around the hall" saw lots of Annie, Viktor, Sett at top tables. WISH | day-1 field / top tables | Field share; round-by-round top-table share |
| 8:13 | Zero Yi in the Vegas top 8. | legend count | Top 8 grid |
| 8:59 | Tim Fang Kai'Sa: 3 Seal of Rage, Ravenbloom 2, Pouty Poro 3, Draven 1 main + 1 side, 0 Lecturing Yordle; "only a couple cards off" the usual list. | deviation | List vs average |
| 16:15 | Most played cards (Vegas top 8): Cleave 18 (max: 6 Fury decks x3), Darius 17, Kai'Sa Survivor 14, Falling Star 13, Hextech Ray 12. Shown as one card at a time with a big number. CCS: "same cards, different numbers, I don't have those offhand". WISH | card copies | Most-played cards leaderboard |
| 18:21 | Yi "fallen off": "small sample size, more of a vibe than actual stats". WISH | share and conversion | Field share + conversion |
| 19:03 | Almost all Yi he saw was eggplant Yi, no Aurora Yi. | archetype split | Archetype split within legend |
| 19:25 | Zero Aurora in either top 8; little Volibear. | card in top 8 | Card count in top 8 |
| 21:35 | Annie: five top 8s across both events, zero in any CN top 8. | region comparison | Region split |
| 22:59 | Tier talk: Kai'Sa S, Annie up, Sett/Teemo A. | tiers | Tier list |

### EP9 (dHTnPVojcTk): RQ Houston

| Time | Paraphrase | Data | Graphic |
|---|---|---|---|
| 1:49 | Best-Of prizing shaped deck choice. | prizing | Best-Of tracker |
| 2:32 | Day 1 meta (Riot graphic via @RiftboundOP): Kai'Sa 372 (33%), Yi 166 (15%), Annie 122 (11%, "first time that high"), Teemo 64, Ahri 63, MF 59, Sett 56, Viktor 43, Leona 31, Yasuo 25, Jinx 24, Darius 23, Lux 21, Lee Sin 21, Volibear 20, Garen 13. | field share | Field share chart (shown, Riot's) |
| 3:58 | Gailwinds' Yasuo made day 2 (top 64) and won the Best-Of Yasuo. | Best-Of | Best-Of tracker |
| 4:18 | Top 8: 4 Annie, 2 Yi, 2 Kai'Sa; his prediction (3 Kai'Sa, 2 Annie, 2 Yi, 1 other) "roughly accurate based on day 2 conversion". | top 8, prediction | Prediction vs result card; day 2 conversion |
| 4:40 | Annie battlefields: "really don't see any deviation". | battlefield consensus | Battlefield usage per legend |
| 5:01 | Annie counts: 3 Stacked Deck, 3 Cleave, 1 Gust, 3 Scrapheap now standard, Pouty Poro usually 2. | core counts | Aggregate list |
| 6:05 | Main-deck Rebuke differs from other lists. | deviation | List vs average |
| 7:29 | 2 Draven in the side: "not seen in any Annie". | first-seen | "New tech" chip |
| 8:54 | Aurora Yi transformational sideboard: 6 of 8 slots for the swap. | sideboard plan | Sideboard in/out plan |
| 10:43 | Sett: zero in day 2, zero in top 8. | conversion | Field vs conversion |
| 15:39 | Four Annies in a top 8; "only other decks to do that are Yi and Kai'Sa". | record book | Record-book stat |
| 16:44 | Annie struggles into Defy decks. WISH | matchup | Matchup cell |
| 19:54 | A Volibear play "maybe cost them top 16 or top 32, I can't remember". WISH | standings | Standings lookup |
| 20:39 | "Does Master Yi inherently stop Sett?" WISH | matchup | Matchup cell |

### EP11 (4RRTuU09fQc): RQ Sydney

| Time | Paraphrase | Data | Graphic |
|---|---|---|---|
| 0:22 | Introduces the "Metal Card Race Tracker": how well you needed to do on your legend to get a Best-Of. | Best-Of thresholds | Best-Of race table |
| 1:48 | Top 8: Aurelion Sol, Sivir, Diana, Vex, Aurelion Sol, Teemo, LeBlanc, Diana (Alanzq 8th). | top 8 | Top 8 grid |
| 2:09 | First RQ (maybe first event) without Kai'Sa or Draven; no Fury at all in the top 8. | record book, domains | Domain count in top 8 |
| 3:15 | Abandoned Hall: "a battlefield I'm keeping an eye on". | battlefield | Battlefield usage |
| 5:07 | Was Aurora going to be dominant, "eight Auroras?" | card-archetype share | Share of decks running a card |
| 5:28 | Sivir Aurora unit split: four units (3 Elder Dragon, 1 Mindsplitter), no Baron. | card type split | Unit/spell/gear split |
| 7:15 | SouledOut was the number 1 seed. | seeding | Seed on bracket |
| 7:15 | Aurora was "close to half as represented as we may have thought" but converted well. WISH (no number said) | card-archetype share + conversion | Aurora share vs conversion |
| 8:00 | "Can't remember if this is the first time Teemo top 8'd an RQ; I believe it is." WISH | record book | Legend top-8 history |
| 10:11 | Challenger TCG: "I believe three or four of them" got Best-Ofs here, and at multiple RQs. WISH | team results | Team tracker |
| 12:58 | Race tracker: Sett, Draven, Rengar, Yi needed a top-8-equivalent record; Fiora, Ezreal, Poppy, Annie, Viktor, Azir, Lillia, MF went X-3 (top 32 equivalent). Screenshot shows per legend top 4 of N players with rank, W-L-D, match win %. | Best-Of thresholds | Best-Of race table (shown as dashboard) |
| 15:48 | Asks whether viewers want the race tracker kept for every event. | recurring | Make it a standing segment |
| 16:30 to 17:00 | Dashboard b-roll: domain donut, legend conversion (shows 100% for all, wrong), matchup matrix (e.g. Irelia vs LeBlanc 74%, 36-12-1; Kha'Zix vs Vex 8%, 1-11). | conversion, matchups | Conversion table; matchup matrix |
| 17:15 | Aurora "warped the format but wasn't dominant"; orange Best-Ofs were mostly Aurora decks. | share | Share by domain/legend |

### EP12 (OSuj9lGthdw): CN vs The World

| Time | Paraphrase | Data | Graphic |
|---|---|---|---|
| 0:17 | Format: CN qualifier + World qualifier, top 16 each, top 32 on TES. (8-1 cut adds "numbers are a little bit skewed", "32 players".) WISH (sample size) | event format | Event info card |
| 0:43 | Top 8: Diana, Lux, Yi, Nasus, Viktor, Lillia, Draven, Annie; "eight different decks". | top 8 | Top 8 grid (00 plate) |
| 0:52 | No Best-Ofs, yet "no consensus" on the best decks. | prizing | Event card |
| 1:09 | Most played in the top 32: Kennen 7, Irelia 3, Viktor 3, Rek'Sai 2, rest 1s and 2s. | field share | Pie / bar of 32 |
| 1:27 | Kennen most represented and did not top 8. | share vs conversion | Share vs top 8 |
| 2:09 | Kennen list: 3 Ezreal Prodigy, full Nocturne and Rhasa, "effectively six Stacked Decks". | card counts | Plate |
| 2:34 | "Fraud deck": most represented, did not top 8 when you needed two match wins; "spectacularly bad considering how many were brought". | conversion | 7 entered, 0 top 8 |
| 3:00 | Nasus "way overperformed" (top 4). | overperformance | Expected vs actual seats |
| 4:17 | Nasus runs 3 Defy plus a Crumbling Sands. | counts | Interaction count |
| 5:49 | Lux top 8'd Hartford. | legend history | Legend results timeline |
| 6:14 | Players chasing top 64s to qualify for regionals. | stakes | Event card |
| 6:40 to 7:39 | Applied Researchers cost math: Promising Future 4 energy, Progress Day 5, Time Warp 9 + 3 power, "10 to 12 runes". | cost math | Before/after cost card |
| 8:47 | Turn-5 win with 30 cards left in deck. | game stat | Stat callout |
| 9:39 | No emergency bans as of recording; expects legal in Barcelona. | ban watch | Ban-watch card |
| 10:12 | Diana winner runs 3 Swain, 3 Patched Porobot, 3 Temporal Breach. | package counts | Package callout |
| 14:12 | The deck "tends to go to Rockfall Path game one". WISH | battlefield chosen | Battlefield-chosen data |
| 14:55 | Diana "one of, if not the best decks" across multiple RQs. | legend history | Legend RQ results |
| 15:04 | Will the Swain package spread to other Mind decks? | adoption | Card adoption tracker |

### EP13 (xaguqb41k-c): Vendetta meta before RQ LA

| Time (rec.) | Paraphrase | Data | Graphic |
|---|---|---|---|
| 0:17 | Five tournaments, "glean some initial stats". | stats | |
| 0:52 | Baltimore top 8: Lux, Lucian, Kennen, Rengar, Kennen, LeBlanc, Lucian, Yi; two Lucians. | top 8 | Top 8 grid |
| 1:08 | "SCG CON Baltimore 25K, I believe there was Best-Of prizing." WISH | prize, Best-Of | Event card |
| 1:42 | Lux "got a top 8 in... not Utrecht, one of the events". WISH | legend history | Legend results timeline |
| 2:16 | This Lux has no Applied Researchers, unlike the CN vs World Lux. | cross-event diff | List diff |
| 2:51 | Top 4 or top 8 "may have split, I don't have the full story, take results with a grain of salt". WISH | standings, split | Bracket with split flag |
| 3:08 | Lucian looks like "many of the Best-Of Lucians". | Best-Of list archive | Best-Of list gallery |
| 4:07 | Only 2 Relentless Pursuit, full Punch First, 2 Sabotage, 2 Falling Star. | counts | Plate |
| 4:23 | NoVeggies says Kennen is "basically a bye" for this Lucian. WISH | matchup | Matchup cell |
| 4:49 | 3rd-place Kennen "stock standard"; Tail-Cloaked Matriarch / Karox fell out of favor; not the Baron/Harrowing version. | core vs flex, adoption | Aggregate Kennen list; adoption trend |
| 5:40 | Lucca: "did not have a lot of decklists". WISH | decklists | Coverage card |
| 6:23 | Barcelona top 8 read with 7 names (one Kennen missing). | top 8 | Top 8 plate fixes it |
| 6:41 | "Everyone knew Kennen would be prevalent." WISH | field share | Day-1 share |
| 9:51 | Prismat won a showdown in Canada; Samdsherman 2nd at an RQ on Rengar. | player/legend history | Player card |
| 11:34 | Singapore top 8: four Kennens, two Yi, Akali 1st, Fiora 8th. | top 8 | Top 8 grid |
| 13:01 | Astral Heron the breakout card. | adoption | Heron adoption (Registry: 7.3% Barcelona, 12.7% Singapore) |
| 15:43 | Fr0zen's Fiora was his first loss in Barcelona. | personal record | Blevins' own run card |
| 17:15 | "One of the best, if not the best" Fiora performance in the West. WISH | best finish by legend | Legend best-finish lookup |
| 17:24 | Shenyang top 8: Akali, Irelia, Kennen, Irelia, Vex, Kennen, Kennen, Yi; back-to-back Akali wins; Kennen "still has not taken down a major event", most top-8 copies of any deck. | wins vs top 8s | Wins vs top-8 ledger |
| 18:40 | Irelia won a Chinese event with Heron "a few weeks ago". | adoption origin | Adoption timeline |
| 19:56 | Non-aggressive green decks "will want Heron". | inclusion by domain | Inclusion by domain |
| 20:50 | Share graphic: Kennen 35% of top-8 seats, Yi 15%, Lucian/Rengar/Irelia 8% each, the rest 1 to 2 copies; Kennen and Yi zero wins. **Cut from the published edit.** | top-8 share | Top-8 share across events with a wins column |
| 21:42 | Error: says Irelia has no win in these events and the top five all have zero wins (Irelia won Lucca). Cut from the published edit. | wins | Wins column would have caught it |
| 22:48 | "Looking at the numbers, you're way more likely to play against Kennen." WISH | field share | Day-1 field share |
| 24:35 | Zero Jayce in any top 8; one Aurora deck (Fiora). | card in top 8 | Card-in-top-8 count |
| 25:21 | Aurora "not a problem, if anything underpowered". | share vs conversion | Aurora share vs conversion |
| 25:38 | You need a decent Kennen and Yi matchup. WISH | matchups | Matchup row for Kennen and Yi |
| 26:04 | His run: Lucian, zero Kennens faced, Dianas, Fr0zen's Fiora; "another world where the stats line up". | pairings | Player pairing history (Registry: 3-3-0, 1310th) |

### Buy list (JTmCXqAYTus, 2026-07-28): every price is spoken, none on screen

| Time | Card / claim | Graphic |
|---|---|---|
| 0:02 | Progress Day: rare, under $1, rising in combo decks | Price chip + "seen in" decks |
| 0:23 | Fiora, Worthy: $0.70 epic | Price chip |
| 2:10 | Janna: about $0.40 | Price chip |
| 2:55 | Promising Future: $0.46 | Price chip |
| 3:37 | Ekko: "just over a dollar", "worth practically nothing for a long time", "once it crosses a dollar, sky's the limit" | Price history line with $1 marker |
| 4:42 | Origins supply argument: fewer packs opened, singles go up | Supply note |
| 5:24 | Spiritforged numbered legends: Lucian, Rumble, Ornn cheap; Ezreal and Irelia over $100 | Price table by legend |
| 6:48 | Ezreal, Prodigy: peaked $40 to $60, now $10.29, "a clear fall from grace"; he paid $50 | Price history with peak and current |
| 8:56 | Gutter Palace: $0.39; bought four | Price chip |
| 10:21 | Jhin: $0.28; staple in Renekton and Akali | Price chip + play rate |

## 5. Competitive claims a graphic could have proven

Numbers in brackets are from the on-screen sources or the local packaging; "derived" means computed here from numbers he showed.

1. **Kennen took 14 of 40 top-8 seats across five Vendetta events and won none** (Baltimore 3rd, Lucca 5th, Barcelona 2nd, Singapore 2nd, Shenyang top 4). Yi 6, Lucian 3, Rengar 3, Irelia 3. Akali won two (Singapore, Shenyang). Irelia won Lucca. (EP13; the graphic was cut.)
2. **Kennen was the most played deck at CN vs The World (7 of the top 32) and put none in the top 8.** (EP12)
3. **Astral Heron rose from 7.3% of Barcelona decks (155/2,133) to 12.7% of Singapore (242/1,903)** and sat in both winning Akali lists. (EP13 packaging, Registry)
4. **Zero Jayce in any of the five top 8s; one Dazzling Aurora deck in 40 seats.** (EP13)
5. **Guangzhou: Yi was 137 of ~506 (27.1%), Viktor 102 (20.2%), Kai'Sa 99 (19.6%); Kai'Sa won with 18/99 converting (18.2%), Viktor converted 8/102 (7.8%), Sett 12 entrants and 0 in day 2.** (EP4)
6. **Kai'Sa's day-2 conversion fell from 22.2% (Beijing) to 14.3% (Chongqing) while Yi rose from 10.9% to 18.4%, and Sett jumped 10.5% to 21.7% by Hangzhou.** (EP5, EP6)
7. **Beijing and Chongqing top 8s were 100% Yi and Kai'Sa (Beijing 4 Kai'Sa / 4 Yi, Chongqing 5 Kai'Sa / 3 Yi); Hangzhou had four Yi in the top 4.** (EP5, EP6)
8. **Every Yi in the Beijing top 8 ran 3 Zhonya's Hourglass.** (EP5)
9. **Vegas 10K top 8 had 6 Fury decks: Cleave 18 copies (the max), Darius 17, Kai'Sa Survivor 14, Falling Star 13, Hextech Ray 12; zero Yi.** (EP8)
10. **Annie: 3 of 8 at CCS Georgia, 2 of 8 at Vegas, 4 of 8 at Houston; zero in any Chinese regional top 8.** (EP8, EP9)
11. **Houston: Kai'Sa was 33% of day 1 (372) but 2 of 8 top-8 seats; Annie was 11% (122) and took 4.** Derived: Annie converted 3.3% of entrants to top 8 against Kai'Sa's 0.5%. (EP9)
12. **Sett: zero in Houston day 2 and top 8 after winning CCS Georgia a week earlier.** (EP9)
13. **Only Yi, Kai'Sa and Annie have ever put four copies in a single top 8.** (EP9 claim; needs a record book)
14. **RQ Sydney: no Fury deck and no Kai'Sa or Draven in the top 8, a first.** (EP11)
15. **Best-Of thresholds at Sydney: Sett, Draven, Rengar and Yi needed a top-8-equivalent record; Fiora, Ezreal, Poppy, Annie, Viktor, Azir, Lillia and MF needed X-3.** (EP11)
16. **Aurora in Sydney was played about half as much as expected but converted well.** (EP11, no number)
17. **RiftLab Trial #1: Snapvine was the most played card in the event, yet the winning Sett ran zero; Body was in 7 of 8 top-8 decks, Mind and Chaos in 0.** (EP2)
18. **Kai'Sa was the most represented deck at RiftLab Trial #1 (128 players) and put zero in the top 8.** (EP2)
19. **Meta Weekly #3: Mind in 5 of 8 top-8 decks, Chaos in 0; Ravenbloom Student the most played card.** (EP1)
20. **Ezreal, Prodigy fell from $40 to $60 to $10.29; Ekko crossed $1 after being near-worthless.** (buy list)
21. **Lux won a game on turn 5 with 30 cards still in deck.** (EP12)
22. **Moe: MF Aurora has about a 65% chance of Aurora on turn 4 off natural draws.** (EP2a)

## 6. Data he says he wants or does not have (the "WISH" list, grouped)

| Need | Where he says it | What would answer it |
|---|---|---|
| Decklists for every event, including small and 2v2 events | EP1 16:01, EP3 14:00, EP13 5:40 | Decklist ingest per event (Registry / Piltover / riftdecks), with coverage % shown |
| Day-1 field share per legend | EP1 8:12, EP4 3:57, EP8 7:50, EP13 6:41 and 22:48 | Field share chart per event |
| Conversion (day 1 to day 2 and to top 8) with clean English legend names | EP4 9:41, EP5 15:01, EP6 8:57, EP11 7:15 | Conversion table, multi-event, with deltas; legend art not machine-translated labels |
| Best finish per legend and "first time X top 8'd an RQ" | EP5 16:47, EP11 8:00, EP13 1:42 and 17:15 | Legend results history / record book |
| Final standings, splits, who seeded where | EP8 6:23, EP9 19:54, EP13 2:51 | Standings table with split flag |
| Battlefield usage per legend, and battlefield picked per game | EP2 11:48, EP5 10:59, EP12 14:12 | Battlefield frequency per legend (game-1 picks are not in any public data) |
| Most-played cards with copy counts for every event | EP1 23:41, EP8 16:15 ("CCS numbers I don't have") | Card copies leaderboard per event |
| Matchup win rates (Kennen, Yi, Sett vs Yi, Annie vs Defy, Lee Sin vs Yi) | EP3 18:12, EP4 20:29, EP9 16:44 and 20:39, EP13 4:23 and 25:38 | Matchup matrix (only exists where round pairings + results are public, e.g. Sydney dashboard) |
| Sample-size context | EP2 25:17, EP8 18:21, EP12 0:17 (8-1 cut) | Player count on every graphic |
| Best-Of race thresholds every RQ | EP11 15:48 | Best-Of race table as a standing segment |
| Team results (Challenger TCG) | EP11 10:11 | Team tracker |
| Event prizing / Best-Of yes or no | EP13 1:08 | Event info card |

## 7. Notes for the package

- Every stats moment so far was a **screenshot of someone else's table** (Google Sheets, a machine-translated CN sheet, Riot's graphic, Piltover Archive's pie, an unlabeled dark dashboard) or a **spoken number with no visual** (EP8 card copies, the buy-list prices, EP13's 35% after the cut). The house plates only ever covered decklists, the top 8, the Card Stats row and the agenda.
- Two on-air data errors would have been caught by a structured graphic: EP11's conversion table showing 100% for every legend, and EP13's "top five decks have zero wins" (Irelia won Lucca).
- The decklist plate is the most-used graphic by far (every episode, often 60 to 70% of runtime in EP1 to EP6). It needs: legend + champion, placement, player, event, archetype name, battlefields, rune split, card counts, sideboard, and ideally a "differs from average list" mode, since half his deck talk is "only two of X", "zero Y", "a couple cards off".
- He walks lists in a fixed order (legend, runes, notable counts, finishers, sideboard, battlefields); the 7-30 `DECKLISTS` doc notes the same order.
- Local assets worth reusing: `7-30 CNvsWorldBB/decks.json` (structured lists), `build_top8_graphic.py`, `build_decklist_graphics.py`, `cards/` (card art).

## 8. Files in this folder

- `meta/` per-video JSON; `meta_summary.txt` titles, chapters, descriptions, tags.
- `transcripts/` cleaned captions (12 YouTube, 3 local whisper).
- `subs/` raw vtt.
- `frames/<id>_sheet_NN.jpg` 15 s contact sheets from local MP4s; `frames/<id>_sb_NN.jpg` storyboard sheets; `frames/full/` full-res stills of each graphic type.
- `sb/` raw storyboard mhtml.
