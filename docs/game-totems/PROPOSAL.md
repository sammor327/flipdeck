# Game Totems: Technical Proposal

As of 2026-10-10; broadcast kit variant added 2026-12-18. Draft for discussion. Shareable working copy with diagrams: https://claude.ai/code/artifact/6efb21ce-2f5c-4d52-96bb-272a21068c5f

## Executive summary

A Game Totem is a self-contained, PoE-powered camera mast that stands between two tables, captures both matches, identifies the cards and players on each, and publishes an overlaid live stream with no staff involvement. TCG events are the first target; the fighting-game (FGC) variant shares the same mast, compute and software and swaps cameras for an HDMI input.

Headline decisions in this proposal:

- **One totem serves two adjacent tables.** A row of 10 TCG tables needs 5 totems, 5 network cables and no power drops.
- **Compute is a Rockchip RK3588 module.** It hardware-encodes four streams, carries a 6 TOPS NPU for on-device card detection, and has a native HDMI input for the FGC variant. Approximate cost $150 to $200 per unit, against $999 for a Jetson Orin NX 16 GB after NVIDIA's July 2026 price increase.
- **Overlays are data, not pixels.** The viewer draws names, records, decks and game state over the video from a live event stream. Overlays cost no encode time and can be corrected after the fact.
- **Zero-touch operation rests on three automations.** Table-number OCR maps each totem to its tables, tournament-software pairings supply player identities, and board-activity detection starts and stops each match.
- **The venue runs on its own edge servers.** Only featured and requested streams leave the building, so a 1,000-totem hall stays inside a 10 GbE core and a normal convention uplink.
- **Approximate cost per TCG totem is $700 at pilot quantity and $500 at 1,000 units**, excluding venue switching and edge servers.
- **Latency target is under 3 s inside the venue** over WebRTC and 6 to 10 s for remote viewers over low-latency HLS.
- **The mast also works as a feature-table broadcast stand.** One clamp-on mast carries the overhead camera and both player cameras, and packs into one Pelican 1615 Air. Lighting and vibration need a bench prototype first.

## Goals, scope and priorities

The system must let any spectator, in the hall or at home, open a page and watch any match in progress with the right names and game state on screen, while event staff touch nothing after the totems are placed.

**Priority order**

1. TCG tables: Magic: The Gathering, Pokémon, One Piece, Yu-Gi-Oh!, Disney Lorcana, Flesh and Blood, Riftbound. The overhead-camera totem and the card-recognition pipeline are the core product.
2. FGC setups: PlayStation 5 and PC stations with a monitor. The same totem takes HDMI instead of cameras and reads match context from start.gg.
3. Featured-table broadcast: burned-in overlays for Twitch or YouTube from the same streams.

**Success criteria for the first major event**

| Measure | Target |
| --- | --- |
| Totem setup time, unboxing to live | Under 3 minutes per totem, one person |
| Matches streamed with correct player names | 98% of paired matches without staff correction |
| Card identification accuracy on visible, face-up cards | 95% top-1 within 2 s of placement |
| Glass-to-glass latency, in venue | Under 3 s |
| Totem uptime across an event day | 99.5% |
| Staff interventions | Under 1 per 20 totems per day |

**Non-goals for the first two phases**

- Replacing the tournament software. Totems read pairings and results; they never write them.
- Reading hidden information. Hands, libraries and face-down cards are never identified and overlays never infer them.
- Rules enforcement or judge calls based on the card recognition. Confidence is never high enough to adjudicate.
- Audio capture. The first phases stream video only; table audio raises consent and noise problems with little viewer value.

## System architecture overview

Video goes down the left: cameras to the totem encoder, to the venue media relay, to spectators in the hall and, through the cloud relay and CDN, to remote viewers. Match data goes down the right: vision events and card crops to the edge, merged with pairings into MatchState, then to every viewer as overlay data. The fleet service and ops console configure every box from the cloud.

```mermaid
flowchart TB
  subgraph Totem[Totem, at the table]
    CAM[Cameras and polarized light<br/>two 4K overhead, one per table] --> CAP[Capture and encode<br/>H.264 1080p30 live over WHIP<br/>H.265 4K to local ring buffer]
    CAP -- frames --> VIS[Vision on the NPU<br/>detect, track, OCR at 3 fps]
  end
  subgraph Edge[Venue edge, in the hall]
    REL[Media relay<br/>WHIP in, WHEP and LL-HLS out<br/>recordings to object storage]
    CID[Card identification<br/>GPU embedding search per game catalogue]
    MS[Match state<br/>pairings + vision events = MatchState<br/>change stream with video timestamps]
  end
  subgraph Cloud
    CR[Cloud relay and CDN<br/>pulls each stream once]
    PC[Pairings connectors<br/>start.gg, TCG+ CSV, Melee, TOM, our webhook]
    FL[Fleet and event model, ops console]
  end
  subgraph Viewers
    HV[Hall spectators<br/>WebRTC, under 3 s]
    RV[Remote viewers<br/>LL-HLS via CDN, 6 to 10 s]
    BD[Broadcast desk<br/>compositor burns the overlay in]
  end
  CAP -- video over WHIP --> REL
  VIS -- card crops --> CID
  VIS -- events --> MS
  CID -- card ids --> MS
  PC -- pairings, each round --> MS
  REL -- requested streams only --> CR
  REL --> HV
  CR --> RV
  MS -. overlay data .-> HV
  MS -. overlay data .-> RV
  MS -. overlay data .-> BD
  FL -. config, OTA, station map .-> Totem
```

## Totem hardware specification

The TCG totem is a 1.1 m mast on a weighted base that stands on the table between two matches, with a 4K camera and a polarized light bar on a short arm over each neighbouring match, an RK3588 compute module in the base, and one Cat6A cable for power and data.

**Form factor**

| Element | Specification |
| --- | --- |
| Base | 260 × 260 × 60 mm, 4 kg steel plate in an ABS shell, rubber feet. Houses compute, PoE module, storage and display. |
| Mast | 40 × 40 mm aluminium extrusion, 1,100 mm above the table top, cables routed inside. |
| Camera arms | Two, 450 mm reach, on opposite sides, ±15° tilt adjustment. Fold flat against the mast for transport. |
| Light bars | One 300 mm LED bar per arm, 4,000 K, diffused, with linear polarizer film. 10 W each, dimmable. |
| Display | 5-inch 800 × 480 IPS at 900 mm, showing the two table numbers, status and spectator QR codes. |
| Status ring | 360° LED ring at the top: green live, amber idle, blue awaiting setup, red fault. Visible across a hall. |
| Judge call | One button per side lighting the ring purple and raising an ops-console alert (phase 2). |
| Weight and packing | 5.5 kg complete. Six per flight case with cables. |

**Camera subsystem, one set per table**

| Item | Specification | Why |
| --- | --- | --- |
| Sensor | Sony IMX678 (8.3 MP, 1/1.8-inch, Starvis 2), 4K30 over 4-lane MIPI CSI-2 | 4K is needed for card identification; 1080p gives about 90 px per card at this height, too few. |
| Lens | 6 mm M12, about 62° horizontal FOV | Covers 132 × 75 cm at 1.1 m: the two playmats, the gap between them and the table-number placard. Cards render at about 180 × 250 px. |
| Glare control | Circular polarizer on the lens, cross-polarized against the light bar | Removes specular glare from sleeves and foils under the totem's own light and cuts venue-light glare. |
| Exposure | Auto-exposure and white balance locked once a match starts | Stops flicker and colour drift during a match. |
| Geometry | One-time per-camera homography from the table corners | Gives a rectified top-down view for the recognizer and the viewer. |
| Player camera (phase 2) | 1080p30 USB wide-angle module on the mast at 600 mm, side view with both players in frame | Reactions and hands for the featured-table broadcast. |

**Compute**

| Item | Specification |
| --- | --- |
| SoC | Rockchip RK3588 (4 × Cortex-A76 at 2.4 GHz, 4 × Cortex-A55), 16 GB LPDDR4x, on a system-on-module for production and an Orange Pi 5 Plus or Radxa ROCK 5B+ for the pilots. |
| Why RK3588 | Hardware H.264 and H.265 encoding (8K30 total budget, so four 1080p30 streams use a fraction), a 6 TOPS three-core NPU, HDMI 2.0 input up to 4K60 for the FGC variant, 2 × 2.5GbE, PCIe 3.0 x4 and two 4-lane MIPI CSI-2 inputs. The 16 GB Orange Pi 5 Plus launched at $129; modules run $130 to $200 by vendor and volume. |
| Accelerator (optional) | Hailo-8 M.2 (26 TOPS) over PCIe if card-identification embeddings move on-device. The Raspberry Pi AI HAT+ with the same chip lists at about $132. |
| Storage | 32 GB eMMC for the OS, 256 GB NVMe for the recording ring buffer. |
| Identity | ATECC608B secure element or on-module TPM 2.0 holding the device certificate. |
| Rejected: Jetson | Orin Nano has no hardware video encoder. Orin NX 16 GB has one but its module price rose from $599 to $999 in July 2026, five times the RK3588. Revisit only if inference needs outgrow the NPU plus a Hailo-8. |
| Rejected: Raspberry Pi 5 | No hardware video encoder; two 1080p30 software encodes leave no CPU for anything else. |
| Alternative: Intel N100 | Viable if the team prefers x86: QuickSync encodes four streams, but needs USB cameras and a capture card for HDMI, and draws more power. |

**Networking and power**

| Item | Specification |
| --- | --- |
| Uplink | One RJ45, 2.5GbE, with IEEE 802.3bt PoE powered-device controller. One cable per totem. |
| Power budget | SoC and memory 12 W, cameras 2 W, NVMe 3 W, light bars 20 W, display 3 W, ring 2 W, conversion loss 10%: 46 W. 802.3bt Type 3 (51 W at the device) suffices; specify Type 4 (71 W) switches for headroom. |
| Alternative power | 12 V DC jack for venues without PoE, 65 W adapter. |
| Wireless | Wi-Fi 6E M.2 module for setup and diagnostics only; never for streaming. |
| Time | PTP (IEEE 802.1AS) hardware timestamps on the RK3588 MAC, NTP fallback. Overlay events align to video within 20 ms. |

**Enclosure and compliance.** Passive cooling through the base plate, no fan, so the totem is silent at the table. Indoor IP20, 10 to 40 °C. Tamper switch on the base lid, cable-lock loop, asset QR label. FCC Part 15 Class B, CE and UKCA, RoHS; a pre-certified PoE module and radio module keep certification to the whole-unit tests.

**FGC variant.** Same base, compute and software on a 600 mm mast. The camera arms are replaced by an HDMI 2.0 input fed from a 1-in-2-out HDMI splitter so the players' monitor sees no added latency, capturing 1080p60. HDCP must be disabled in the PlayStation 5 settings, as tournaments already do for capture. One optional player camera faces the two seats.

## Broadcast kit variant

Section as of 2026-12-18.

The same mast becomes a feature-table broadcast stand that travels in one Pelican case. One clamp-on mast per feature table carries the overhead camera and both player cameras, and replaces a dedicated overhead rig and tripods. Picture quality is unchanged because the cameras, the SDI path into the switcher and the graphics stay the same.

Two things are not yet proven: lighting without stands, and how fast the mast settles after a table bump. A bench prototype settles both before any custom parts are made.

### What changes from a rig-and-tripod setup

| Element | Overhead rig and tripods, per feature table | Broadcast kit, per feature table |
| --- | --- | --- |
| Overhead camera support | Overhead rig with a table mount | Boom on the clamp-on mast, lens 1.2 m above the table |
| Player camera support | Two tripods with plates | Two folding side arms on the same mast |
| Cameras | Three PTZ cameras | The same three cameras; any camera up to 1.5 kg fits |
| Signal path | SDI per camera to the switcher | Unchanged; three SDI cables leave the base as one loom |
| Lighting | Lights with diffusers on stands | First version keeps the same lights, on their stands or on two mast receivers |
| Floor footprint | Rig and tripods around the table | None; the mast clamps to the table end |
| Transport | Separate rig, stands and tripods | One Pelican 1615 Air per table, under 23 kg packed |

### Stand at a glance

Side view, not to scale. The working copy linked at the top of this file has a scale drawing with a top view.

```
         boom, 72 cm reach
   +--------------------------[cam]   overhead camera, lens 120 cm above the table
   |  /                        / \
   | / strut                  /   \
   |/                        /     \
   |                        /       \
 [cam] player cameras      /  camera \
   |   on side arms,      /   frame,  \
   |   70 cm up          /   126 cm    \
   |                    /               \
 [clamp]===============[== two playmats ==]===================  table, 183 x 76 cm
```

Each player camera shoots the opposite player from about 1.2 m, 38° off frontal. The mast, boom and side arms all sit outside the overhead frame.

### Stand and mount specification

Dimensions assume two 61 × 35.5 cm playmats on a 76 cm deep folding table, with the players facing each other across it. Camera figures assume a 1.1 kg PTZ camera such as the OBSBOT Tail 2.

| Parameter | Specification | Reason |
| --- | --- | --- |
| Mounting | Dual-screw clamp on the short end of the table, 15 to 65 mm jaw, wide pads above and below | Fits plywood and blow-moulded folding tables. The cameras move with the table, so a bump does not shift the board in frame. |
| Mast | Two telescoping aluminium tubes, 60 × 2 mm and 50 × 2 mm, keyed against rotation, 72 cm collapsed | Lens height adjusts from 0.65 to 1.2 m above the table. Each tube fits the case. |
| Overhead boom | 40 × 2 mm tube, 72 cm reach, folding, with a locking strut | Puts the camera over the centre of the play area and keeps the clamp out of frame. |
| Overhead frame | 126 × 71 cm at 1.2 m, which needs a 55° horizontal view | Both mats fill the frame height, with the players at the top and bottom of the picture. |
| Player cameras | Two folding side arms, 33 cm each, 70 cm above the table; each camera shoots the opposite player | About 1.2 m to the face, 38° off frontal, looking 12° down. |
| Camera mounts | 1/4-20 and 3/8-16 threads with Arca-type quick release; right-angle bracket at the overhead position | Up to 1.5 kg per position. The OBSBOT Tail 2 is listed at 1.07 kg. |
| Cabling | Loom inside the mast; one panel at the base with 3 SDI out, 1 network uplink and 1 power in | A PoE+ switch in the base powers and controls all three cameras. The Tail 2 is listed as accepting PoE+. |
| Lights | Two 5/8-inch baby-pin receivers at the mast head | Existing panel lights can ride on the mast instead of stands. |
| Stiffness | First resonance at or above 8 Hz; the picture settles within 0.5 s of a table bump | A hand calculation gives about 10 Hz with rigid joints. To be measured on the prototype. |
| Setup | One person, no tools, under 10 minutes | Target, to be timed on the prototype. |

### Case contents

One feature table packs into one Pelican 1615 Air at an estimated 20.5 kg, which is 2.5 kg under a 23 kg airline limit. The case interior is listed at 75.2 × 39.4 × 23.8 cm and the longest part is 72 cm. Its outside dimensions add up to 62 linear inches, the common checked-bag limit.

| Item | Quantity | Estimated weight (kg) |
| --- | --- | --- |
| Table clamp with mast socket | 1 | 1.8 |
| Mast, two nested tubes with collars | 1 | 1.6 |
| Overhead boom with strut and right-angle bracket | 1 | 1.2 |
| Side arms with heads and quick-release plates | 2 | 1.1 |
| Cameras, 1.07 kg each | 3 | 3.2 |
| Cable loom, base panel, PoE+ switch and power supply | 1 | 2.1 |
| Vision unit, optional | 1 | 0.5 |
| Light bars, optional | 2 | 1.0 |
| **Contents** | | **12.5** |
| Pelican 1615 Air with foam | 1 | 8.0 |
| **Packed case** | | **20.5** |

Part weights are estimates. The foam layout needs a mock-up before the tube lengths are frozen.

### Setup sequence

1. Clamp the base to the short end of the table and tighten both screws.
2. Seat the mast, raise it to the height mark and lock both collars.
3. Swing the boom out until the strut locks, then fold out both side arms.
4. Click the three cameras onto their plates and plug each into its loom tail.
5. Connect the three SDI cables, the network uplink and power at the base panel.
6. Recall the camera presets and check the overhead frame against the mat edges.

### Automation carried over from the totem

The totem's RK3588 vision unit fits in the base as an option. The overhead camera's SDI goes to the switcher untouched, and its HDMI output feeds the unit's HDMI input, the same path the FGC variant uses. The Tail 2 is listed as running its HDMI and SDI outputs at the same time.

Card and board events then go to the graphics data source that already feeds the switcher, so a played card can raise its callout without an operator. This is not needed to match the current picture and can follow the stand.

### Prototype plan and cost

1. **Bench rig.** Build the geometry from off-the-shelf grip parts. Measure resonance and settle time with one camera on the boom, and test lighting options on sleeved cards.
2. **Side by side at an event.** Run one feature table on the kit and the other on the existing rig, then compare the recorded programme output.
3. **Custom parts.** Commit to the machined clamp, keyed mast and cut foam only after step 2.

Stand, cabling and case are estimated at $1,200 to $1,800 per table at prototype quantity, excluding cameras. This is an estimate, not a quote.

### Kit risks

| Risk | Mitigation |
| --- | --- |
| Hall lights above the table glare off sleeved cards. A lens polarizer only removes glare from the kit's own polarized lights. | Test on the bench rig. Fallbacks are soft side light from the existing stands, or a black flag above the table. |
| Light from the mast alone falls off about 3 to 1 across the mats. | Treat mast-only lighting as unproven. Keep a second light on the far side until a test shows otherwise. |
| The mast rings after a table bump. | Stiffness target, keyed joints and wide clamp pads. Measured on the bench rig before custom parts. |
| The overhead camera may not hold a straight-down view. The Tail 2's controllable tilt is listed as −60° to +32°. | Right-angle bracket at the boom end. Confirm against the mount method in use today. |
| Some tables cannot be clamped: thick tops, deep aprons, glass. | Strap-down base plate as a fallback, to be designed on the prototype. |

## Totem edge software

Each totem runs one signed, immutable Linux image with four services: capture-and-encode, vision, device agent and local UI. Nothing on the totem is configured by hand; it boots, enrols, finds its tables and streams.

**Stack**

| Layer | Choice | Why |
| --- | --- | --- |
| OS image | Debian 12 userland on the Rockchip 6.1 BSP kernel, read-only root, A/B partitions, RAUC updates | One image for every totem; a failed boot reverts to the other slot. |
| Runtime | containerd with systemd units, no Kubernetes on the device | Four containers, easy to debug over a shell. |
| Capture and encode | GStreamer: MIPI capture, ISP, then a tee to (a) hardware H.264 1080p30 at 4 Mbps pushed over WHIP (WebRTC) to the venue edge, (b) full-resolution frames at 3 fps to the vision service over shared memory, (c) hardware H.265 4K at 10 Mbps to the NVMe ring buffer | H.264 for live because every browser decodes it in WebRTC; H.265 for recordings. SRT is the fallback transport. |
| Vision | RKNN runtime on the NPU: card detector (YOLOv8n INT8), zone layout, card tracker, change detector, table-number OCR; emits events, crops and embeddings | Detail in the computer-vision section. |
| Device agent | One Go binary: enrolment, config sync, health and Prometheus metrics, journald logs to Loki, OTA orchestration, remote shell over WireGuard | Outbound connections only; the totem listens on nothing from the internet. |
| Local UI | Drives the display and status ring; a setup page on the venue VLAN shows table assignment, stream health and QR codes | Setup crews check a totem without a laptop. |
| Messaging | NATS JetStream to the venue edge for events and commands | Store-and-forward through network loss. |
| Time | chrony plus linuxptp | Video RTP timestamps and vision events share one clock. |

**Boot to live, under 90 s**

1. PoE powers the totem; secure boot verifies the image and picks the healthy slot.
2. DHCP on the totem VLAN, then DNS-SD discovery of the venue edge, with a cloud URL as fallback.
3. Enrolment with the device certificate; the totem receives event id, overlay theme, stream endpoints and the station map.
4. Cameras start; the vision service reads the table-number placards and the agent proposes the table assignment.
5. The ring turns green once the edge acknowledges both streams.

**Traffic per totem**

| Stream | Format | Rate |
| --- | --- | --- |
| Table A board, live | 1080p30 H.264 | 4 Mbps |
| Table B board, live | 1080p30 H.264 | 4 Mbps |
| Player cameras, phase 2 | 2 × 720p30 H.264 | 3 Mbps |
| Vision events and crops | NATS | 0.1 Mbps average, 2 Mbps bursts |
| Telemetry and logs | NATS, Prometheus | 0.01 Mbps |
| Total | | 8 Mbps boards only, 11 Mbps with player cameras |

**Failure handling.** On network loss the ring buffer keeps recording and events queue locally; on reconnect the missing span uploads in the background and the recording stays whole. If the venue edge is down the agent streams to the cloud fallback at reduced quality. A camera fault turns the ring red and raises an ops alert while the other table keeps streaming.

**Updates.** The fleet service rolls images out in stages (1%, 10%, all), signed, and never to a totem with a match in progress. The agent applies the update between rounds and reboots in under 60 s.

## Venue network and edge infrastructure

Each hall gets a dedicated totem VLAN on PoE++ access switches, a 10 GbE core and one edge-server flight case per 250 totems. The internet uplink carries only featured streams, telemetry and the streams remote viewers ask for.

**Access layer.** One 48-port IEEE 802.3bt switch per 44 totems (88 tables), with a PoE budget of at least 2,000 W and 4 × 10G SFP+ uplinks. Every totem gets its own Cat6A run back to the switch in a star; no daisy-chaining through totems, so one failed totem never takes a row down. Runs stay under 90 m by placing a switch at the end of each pair of table rows.

**Edge servers.** Per 250 totems: one 2U server with 32 cores, 128 GB RAM, 2 × 25GbE, 2 × 4 TB NVMe and one NVIDIA L4 GPU, running the media relay (WHIP in, WHEP and low-latency HLS out), NATS, the match-state service, the card-identification service and an object-storage gateway that syncs recordings to the cloud. Two per hall for redundancy, in a flight case with the core switch and a 1,500 VA UPS.

**Sizing**

| Fleet | Tables | Ingest at 8 Mbps | Access switches | Edge servers | Uplink |
| --- | --- | --- | --- | --- | --- |
| 20 totems | 40 | 160 Mbps | 1 | 1 small box | 100 Mbps |
| 200 totems | 400 | 1.6 Gbps | 5 | 2 | 300 Mbps |
| 1,000 totems | 2,000 | 8 Gbps | 23 | 4 plus 1 spare | 1 Gbps |

Uplink numbers assume 20 featured streams at 4 Mbps and up to 200 remote viewers' streams pulled once each into a cloud relay that fans out through a CDN. Spectators in the hall watch from the edge over venue Wi-Fi or the LAN, and never cross the uplink.

**Segmentation.** Four VLANs: totems (reach the edge only, no internet), management, viewer Wi-Fi, broadcast. DHCP reservations keyed to the device certificate; IEEE 802.1X optional where the venue requires it. No multicast.

**Setup.** The ops console generates a cabling list per row from the station map. Two crew place and cable about 50 totems per hour, so a 1,000-totem hall is live in a day with a crew of 10.

## Central platform

The central platform is a set of stateless services behind one API. The venue edge runs the latency-sensitive media and match-state pieces; the cloud holds the catalogue, identities, recordings and remote viewers.

**Services**

| Service | Responsibility | Technology |
| --- | --- | --- |
| Fleet | Device registry, certificate enrolment, configuration, OTA campaigns, health | Go, Postgres, NATS for commands |
| Event model | Event, venue, hall, row, table, totem; station-map editor with floor-plan CSV import | Postgres |
| Pairings connectors | Normalise rounds from tournament software into round, table, player A, player B, decks, records | One adapter per source (table below) |
| Match state | Merge pairings, vision events and timing into one MatchState per table; publish a change stream; store the timeline | Go, NATS JetStream, Postgres, WebSocket fan-out |
| Card identification | Embedding search against per-game catalogues, name OCR, model registry | Python, ONNX, pgvector; GPU on the edge, cloud fallback |
| Media | WHIP ingest, WHEP and low-latency HLS output, cloud relay, CDN, recording, VOD, clipping | MediaMTX relay, FFmpeg, S3-compatible storage, CDN |
| Overlay engine | Per-game overlay templates rendered from MatchState; compositor for burned-in featured streams | React components; headless Chromium plus FFmpeg |
| Viewer | Public web app: browse by event, game, table, player; watch with overlay; hall wall mode | Next.js, shared tooling with FlipDeck |
| Ops console | Fleet map, station map, exceptions queue, manual overrides, broadcast control | Next.js, same auth |
| Identity and consent | Players from pairings, consent flags, staff roles | OIDC provider |
| Observability | Metrics, logs, traces | Prometheus, Loki, Grafana, OpenTelemetry |

**Pairings connectors.** No major TCG tournament platform publishes a pairings API, so the connector layer accepts whatever each source offers and we publish our own webhook for organisers. Access status below is as found on 2026-10-10 and needs confirming with each vendor.

| Source | Games | Access found | Connector |
| --- | --- | --- | --- |
| [start.gg](https://developer.start.gg/docs/intro) | FGC, some TCG | Public GraphQL API with sets, stations and a stream queue | Poll every 15 s with the updated-since filter |
| Challonge | Community events | REST API | Poll |
| Bandai TCG+ | One Piece, Digimon, Dragon Ball, Gundam | No public API; organiser CSV export | Watched export folder on the organiser's laptop; request a feed from Bandai |
| [Melee.gg](https://help.melee.gg/docs-category/swu/) | MTG, Lorcana, Star Wars Unlimited | Help centre lists an organiser "API use" article; terms unread | API if granted, else CSV export |
| Pokémon TOM and RK9 | Pokémon | TOM exports pairings locally; RK9 publishes pairings pages for majors | Local export watcher; page reader with the organiser's permission |
| Konami Neuron | Yu-Gi-Oh! | No public API | Round-sheet CSV import |
| Our webhook | Any | We publish a JSON schema and endpoint | Organisers or their software push each round |

**MatchState.** One document per table: match id, event, round, table, both players (name, record, deck archetype, consent), state (idle, seated, in progress, finished), detected game, start time, per-player board (zones and visible cards with confidence and position), score where readable, and the video timestamp of the last change. Every change is appended to a timeline, so a VOD scrub shows the overlay as it was at that moment and a correction rewrites history from that point.

**Overlay engine.** Each game has a template: name plates with record and deck, last-played card panel, board summary (lands or energy, prizes or life cards remaining), round clock from the tournament software, and opt-out states. The viewer draws it in the DOM over the video. The compositor runs the same components in headless Chromium to produce a burned-in 1080p60 programme feed for Twitch or YouTube, so the broadcast and the web viewer never disagree.

**Recordings and API.** Recordings land in object storage with 30-day retention, one year for featured matches. Spectators clip by time range; match timelines export as JSON. One public REST API with rate limits serves the viewer and content creators, with webhooks for match events.

## TCG computer vision and match-state pipeline

The pipeline finds cards on the rectified top-down frame, identifies the face-up ones against the game's catalogue, tracks them between frames, and turns zone changes into match events. Detection, tracking and OCR run on the totem's NPU; identification runs on the venue edge GPU until the on-device path meets the accuracy target.

**Stages, 3 frames per second per table**

1. Rectify the frame with the calibrated homography into a top-down image at native resolution.
2. Detect card rectangles with an oriented-box YOLOv8n (INT8) on a 1,280-pixel downscale: face-up, face-down, stacked and tapped cards, plus dice, tokens and counters.
3. Track with ByteTrack-style association. A card keeps its identity while it stays put; only new or moved cards go to identification.
4. Identify: crop at full resolution, rectify to 480 × 670, embed with a small CNN fine-tuned on card art with sleeve, glare and foil augmentation, then nearest-neighbour search in the per-game catalogue. OCR the name line when the top two matches are close. Output is a card id and a confidence.
5. Assign zones from a per-game layout model using position relative to the playmat and the player's side.
6. Emit events from zone transitions (played, to graveyard, prize taken, life card lost, tapped), debounced over three frames so hands in the frame cause nothing.
7. Detect the match: seated when two sleeved stacks appear, in progress at the first battlefield card, finished when the board clears or the pairing's result arrives.
8. Identify the game from card backs, which selects the catalogue and layout model without configuration.

**What each game gives us**

| Game | Readable on the board | Overlay shows | Hard parts |
| --- | --- | --- | --- |
| Magic: The Gathering | Battlefield, graveyard, exile, tapped state, commander | Board, last played, land count | Life is off-board; about 100,000 printings; foils and tokens |
| Pokémon | Active, bench, prize cards remaining, discard, stadium | Prizes remaining per player, active Pokémon | Energy stacks occlude; prizes are face-down but countable |
| One Piece | Leader, characters, DON!! count, life cards remaining, trash | Life per player, leader, DON!! | Life cards face-down but countable |
| Yu-Gi-Oh! | Monster and spell zones, graveyard | Field, last played | Life points on calculators; set cards face-down |
| Disney Lorcana | Characters, items, locations, inkwell count | Ink, characters | Lore on dice or trackers; dice OCR is unreliable |
| Flesh and Blood | Hero, arena, pitch, graveyard | Hero, arena | Life on dice or paper |

**Life totals.** Where the score is on the board (prizes, One Piece life) the overlay shows it from phase 1. Where it is not, the overlay omits it rather than guess. Phase 2 adds an optional per-player life dial on the totem, a rotary encoder with a small display that players turn instead of a die; it is the one deliberate human touch, and it replaces something players already do.

**Catalogues.** Magic from Scryfall bulk data, Pokémon from the Pokémon TCG API and Limitless, Yu-Gi-Oh! from YGOPRODeck, Lorcana and One Piece from community databases pending publisher data. Catalogue images are re-rendered with sleeves, glare, rotation, hands and playmat backgrounds to build the training set before any real footage exists; pilot footage is then labelled to measure and fine-tune.

**Accuracy and confidence.** Targets are 95% detector recall on face-up cards and 95% top-1 identification within 2 s, measured per game, per sleeve type and per lighting condition. Confidence is part of every event; below threshold the overlay shows an unknown card, never a guess, and the crop goes to the exceptions queue for labelling.

**Latency budget.** Capture and rectify 50 ms, detect 30 ms, identification 100 ms batched on the edge GPU, debounce 1,000 ms, publish 50 ms: about 1.3 s from placement to overlay. The video itself arrives in 1 to 2 s, and events carry the video timestamp so the two line up on screen.

**Compute split.** The NPU runs the detector at about 15 fps on 1,280-pixel input across its three cores; we use 3 fps per table and keep headroom for OCR. One L4 GPU embeds roughly 2,000 crops per second, enough for 250 totems at peak play. An optional Hailo-8 in the totem moves embedding on-device for venues without an edge GPU.

## Zero-touch operation

After a totem is placed and cabled, four questions are answered by software: which tables it watches, who is playing, when the match is on, and what to show. People enter only through an exceptions queue, and every exception has a fallback that keeps the stream live.

| Question | Primary method | Fallback 1 | Fallback 2 |
| --- | --- | --- | --- |
| Which tables | OCR of the table-number placards in each camera's view, checked against the station map | Switch-port order from LLDP: totems are cabled in table order, so port 7 on row switch B is a known pair of tables | A crew member taps the pair on the ops-console map; the totem display shows what it believes |
| Who is playing | Round pairings from the tournament software, matched by table number | Player taps their event badge (NFC) or scans the totem's QR code and picks their name | Overlay shows "Table 42, round 5" with no names; stream still runs |
| When the match is on | Board-activity detection: seated, in progress, finished | Round start and end times from the tournament software | Operator marks the round from the console for a whole hall |
| What to show | Game detected from card backs selects the overlay template | Event configuration pins the game per hall | Generic overlay with names and round only |

**Exceptions queue.** The ops console lists only what the automations could not settle: an unmapped totem, a table whose OCR disagrees with the station map, a pairing with no table, a low-confidence card at a featured table, a totem offline for more than 60 s. Each row has a one-click resolution and a timer, and the queue is empty at a healthy event. The target is under one intervention per 20 totems per day.

**What staff still do.** Place and cable the totems, keep the tournament software's export flowing where there is no API, decide which tables are featured, and answer judge-call lights. Nothing else requires a person, and no step requires a laptop at the table.

**What players still do.** Nothing in phase 1. In phase 2 they may turn the life dial instead of a die. Players who opted out see their table's status on the totem display, so consent is visible at the table and not only in a database.

## Scalability model and sizing

The design scales linearly because every totem is self-contained, every hall is self-contained, and the cloud only sees what leaves the hall. The same image, the same edge case and the same console serve a 20-table store event and a 2,000-table convention.

| Scale | Tables | Totems | Access switches | Edge servers | Crew to deploy in one day | Hardware, approximate |
| --- | --- | --- | --- | --- | --- | --- |
| Store event | 40 | 20 | 1 | 1 small box | 1 | $17,000 |
| Regional | 400 | 200 | 5 | 2 | 4 | $150,000 |
| Major convention | 2,000 | 1,000 | 23 | 5 | 10 | $700,000 |

Hardware figures use $700 per totem at pilot volume for the store event, $600 at 200 units and $500 at 1,000 units, plus $3,000 per access switch and $12,000 per edge server, and exclude cabling, flight cases and spares. They are estimates, not quotes.

**Where the limits are**

- **Media relay.** One edge server relays about 500 incoming streams at 4 Mbps with 2,000 in-hall viewers before its network ports saturate; add servers, not bigger ones.
- **Identification GPU.** One L4 handles 250 totems at peak play. Beyond 1,000 totems per hall, add a second GPU per server or move embedding onto the totems with the Hailo-8 option.
- **Pairings polling.** Tournament software is the slowest link; a 2,000-player event posts a round once every 50 to 60 minutes, so polling every 15 s is trivial, but a CSV export watched on an organiser's laptop is a single point of failure. The webhook we publish removes it.
- **Cloud fan-out.** Remote viewing scales with the CDN, not with us; the cloud relay pulls each stream once.
- **Operations.** The exceptions queue is the real limit. At under one intervention per 20 totems per day, one operator covers 500 totems.

**Multi-venue and tenancy.** Events, venues and fleets are tenant-scoped from the first schema. A rental fleet moves between organisers by re-enrolling into a new event, with recordings and identities kept apart per tenant.

## Security, privacy and rights

Players are recorded under consent given at registration, minors are never shown face-on, opt-outs take effect at the table within 10 s, and every totem is a certificate-bound device that talks only outward over mutual TLS.

**Consent and privacy**

| Topic | Policy |
| --- | --- |
| Consent | Event registration terms cover recording and streaming of the play area; signage at hall entrances; the totem display shows a recording icon. Players opt out at registration or at the ops desk. |
| Opt-out effect | The table's stream becomes ops-only and the viewer shows "player opted out" within 10 s. Recording continues only where the organiser requires it for judge review, access-controlled and deleted within 7 days. |
| Minors | Overhead camera only, no player camera, first name and last initial on the overlay. The age threshold is set per event from the organiser's registration data. |
| Faces | Overhead cameras see hands and the table, not faces. Player cameras (phase 2) blur faces unless the table is featured and both players consented to broadcast. |
| Hidden information | Hands, libraries and face-down cards are classified as such by the detector and their pixels discarded; they are never identified, stored or shown. |
| Retention | Non-featured tables are live only. Recordings 30 days, featured one year, vision crops deleted after identification unless queued for labelling, telemetry 90 days. |
| Lawful basis | GDPR consent for broadcast, legitimate interest for event operations, a DPIA before the first EU event; CCPA notice at registration. |
| Player data | Names, records and decks come from the tournament software and are shown as entered there. Nothing else is collected. |

**Device and platform security**

| Area | Control |
| --- | --- |
| Identity | Per-device key in the secure element; certificate issued at manufacturing, rotated at enrolment |
| Boot and updates | Secure boot, signed kernel, read-only root, signed OTA images, automatic rollback |
| Network | Outbound only; mutual TLS to edge and cloud; WireGuard for remote shell with short-lived certificates; totem VLAN with no internet |
| Storage | Ring buffer encrypted with a key in the secure element; a stolen totem yields no video |
| Physical | Tamper switch alerts the console and wipes the buffer key; cable-lock loop |
| Platform | Tenant-scoped data, role-based access, audit log for overrides and consent changes, SOC 2 in phase 3 |
| Supply chain | Software bill of materials per image, signed containers, pinned dependencies |

**Rights.** Streaming a sanctioned event needs the publisher's permission through the organiser, and each publisher sets its own event-broadcast rules. A written broadcast agreement per game per event is a precondition for buying hardware for that game. Card art on overlays is publisher IP, so overlays show card names by default and thumbnails only where the agreement allows. Organisers own their recordings and we act as processor. For the FGC variant, console publishers' video policies generally allow tournament streaming, and disabling HDCP is already standard practice at events.

## Phased roadmap

Phase 0 proves card identification before any hardware is designed, on one Orange Pi 5 Plus totem with two cameras and polarized light. Phase 1 proves zero-touch operation at a real event with ten totems. Phase 2 proves the production totem and the broadcast feed over a multi-day event, and phase 3 proves scale with a manufacturing partner. Each gate's criteria are the success measures from the goals section, and no hardware is bought for a phase until the previous gate passes.

| Phase | When | Scope | Gate to pass |
| --- | --- | --- | --- |
| 0: bench | Nov 2026 to Jan 2027 | One totem from an Orange Pi 5 Plus and two cameras; card ID for one game; viewer with overlay from a CSV of pairings | 95% card identification under hall-style lighting on sleeved and foil cards |
| 1: pilot | Feb to Apr 2027 | 10 totems at one store or regional event; table OCR; one pairings connector; ops console v1; edge in a flight case | Under 3 minutes setup per totem; names right on 98% of matches; under 1 intervention per 20 totems per day |
| 2: regional | May to Oct 2027 | 50 totems; custom enclosure; PoE++; OTA; consent flow; two games; compositor for featured tables; life dial | 99.5% uptime over a 3-day event; broadcast agreements for two games |
| 3: major | Nov 2027 to mid 2028 | 300 to 1,000 totems; EMS partner; certification; multi-venue cloud; CDN remote viewing; FGC variant | A 1,000-totem hall live in one day |

## Risks and open questions

The two risks that can stop the project are card identification under real lighting and access to pairings; both are tested in phase 0 and phase 1 before any volume hardware is ordered.

| Risk | Why it matters | Mitigation |
| --- | --- | --- |
| Card identification under hall lighting misses 95% | The overlay is the product; wrong cards destroy trust faster than missing ones | Cross-polarized lighting on the totem, confidence gating, and a glare test as the phase 0 go/no-go gate |
| No pairings feed from the tournament software | Without names the overlay is a table number | CSV watcher and badge-tap fallbacks, our own webhook, and partnership talks with Bandai, Melee and Pokémon during phase 1 |
| A publisher refuses broadcast rights | Blocks a whole game | Agreement per game before hardware is bought for it; start with the games whose policies are most open |
| RK3588 software maturity: BSP kernel, camera drivers, WebRTC on ARM | Pilot slips | Pilot on Orange Pi 5 Plus with the vendor BSP; keep an Intel N100 bench unit as a reference |
| Players bump or move totems | Calibration lost mid-match | Weighted base, fold-away arms, re-calibration from the playmat corners every minute |
| Venue has no PoE++, long runs or labour rules on cabling | Deployment slips | Bring our own switches and cable; DC power variant; cabling plan from the station map |
| Component price swings | BOM moves, as NVIDIA's 2026 increase showed | Two RK3588 module vendors qualified; no NVIDIA parts on the totem |
| A privacy complaint or a minor shown | Reputational and legal | Consent flow, minor flag, overhead-only default, DPIA before EU events |
| FGC work starts before TCG works | Dilutes a small team | FGC begins only after the phase 1 exit criteria are met |

**Open questions**

- [ ] Which game leads phase 0: One Piece (small catalogue, life on the board) or Magic (largest community, hardest catalogue)?
- [ ] Will organisers run an export watcher on their laptop, or must we wait for API access?
- [ ] Is a 1.1 m mast acceptable to venues and players, or does it block sightlines and judge access?
- [ ] Do we rent fleets to organisers or sell to them?
- [ ] Which jurisdictions' rules on minors apply at the first events?
- [ ] Should the FGC variant capture 1440p or 4K for PC stations?
- [ ] Is table audio ever wanted, given commentary comes from the broadcast desk?
- [ ] Broadcast kit: which camera model sets the mount and weight figures? The spec assumes a 1.1 kg PTZ camera such as the OBSBOT Tail 2.
- [ ] Broadcast kit: how is the overhead camera mounted today to look straight down, and which part of the current rig is slow to use?
- [ ] Broadcast kit: which Pelican size should the kit fit? The spec assumes one 1615 Air per feature table.
- [ ] Broadcast kit: should lights ride on the mast, or stay on their stands for the first version?
- [ ] Broadcast kit: are player cameras at 38° off frontal acceptable, or should they match the current rig's angles?

## Appendix

**Bill of materials per TCG totem, estimates**

| Part | Pilot, 10 units | 1,000 units |
| --- | --- | --- |
| RK3588 module, 16 GB | $170 | $130 |
| 2 × IMX678 camera modules, 6 mm lenses, circular polarizers | $130 | $90 |
| IEEE 802.3bt PoE module and DC-DC | $35 | $20 |
| 256 GB NVMe and 32 GB eMMC | $35 | $25 |
| 2 × LED light bars, diffusers, polarizer film | $40 | $22 |
| 5-inch display and driver | $30 | $18 |
| LED ring, buttons, NFC reader | $20 | $10 |
| Secure element, Wi-Fi module, cabling, connectors | $30 | $20 |
| Mast, arms, base plate, shell (machined and printed at pilot; extrusion and moulded at volume) | $130 | $90 |
| Assembly and test | $80 | $45 |
| Certification and tooling, amortised | | $30 |
| Total | $700 | $500 |

**Bandwidth and storage math**

- Live: 4 Mbps per table, 8 Mbps per totem, 11 Mbps with player cameras.
- Row switch: 44 totems × 11 Mbps = 484 Mbps, one 10G uplink.
- Hall of 1,000 totems: 8 to 11 Gbps ingest across four edge servers with 2 × 25GbE each.
- Local recording: 4K H.265 at 10 Mbps is 72 GB per totem per 8-hour day; the 256 GB buffer holds a 3-day event.
- Cloud sync: featured and requested recordings only, about 2% of tables, so 1.4 TB per day for a 1,000-totem hall.

**Glossary**

| Term | Meaning |
| --- | --- |
| WHIP, WHEP | WebRTC ingest and playback over HTTP; the push and pull sides of a browser-native low-latency stream |
| LL-HLS | Low-latency HTTP Live Streaming; CDN-friendly playback at 3 to 6 s |
| PoE++ (IEEE 802.3bt) | Power over Ethernet at up to 51 W (Type 3) or 71 W (Type 4) delivered to the device |
| NPU | The RK3588's neural processing unit, 6 TOPS across three cores, programmed with Rockchip's RKNN toolkit |
| Homography | The one-time mapping from a camera's oblique view to a flat top-down image of the table |
| MatchState | The single document per table that the overlay, viewer and VOD timeline are rendered from |
| Station map | The event's tables and their totems, drawn in the ops console from a floor plan |
| Exceptions queue | The ops-console list of everything the automations could not settle |
| SRT | Secure Reliable Transport, the fallback stream transport when WebRTC is blocked |

**Sources.** Found by web search on 2026-10-10. The pages could not be opened from the drafting environment, so prices are as reported in search results and should be confirmed before purchase.

- [CNX Software: NVIDIA Jetson price increase, July 2026](https://www.cnx-software.com/2026/07/22/nvidia-increases-the-price-of-jetson-modules-and-devkits-by-up-to-101/)
- [CNX Software: Orange Pi 5 Plus specifications and launch prices](https://www.cnx-software.com/2023/05/10/orange-pi-5-plus-sbc-switches-to-rockchip-rk3588-soc-brings-dual-hdmi-2-1-dual-2-5gbe-m-2-pcie-sockets/)
- [SparkFun: Raspberry Pi AI HAT+ 26 TOPS](https://www.sparkfun.com/raspberry-pi-ai-hat-26-tops.html)
- [Radxa: YOLOv8 multi-stream on the RK3588 NPU](https://docs.radxa.com/en/rock5/rock5b/app-development/ai/yolov8-multi-stream)
- [start.gg developer documentation](https://developer.start.gg/docs/intro)
- [Melee.gg help centre, organiser resources](https://help.melee.gg/docs-category/swu/)
- [Visions: open-source Magic card recognizer](https://github.com/LauriHursti/visions)
- [OpenCV forum: card detection methodology](https://forum.opencv.org/t/detection-of-playing-cards-methodology/18995)
- [OBSBOT: Tail 2 specifications](https://www.obsbot.com/obsbot-tail-2-ptzr-4k-live-production-camera/specs) (figures from search results on 2026-12-18; page not opened)
- [B&H: OBSBOT Tail 2 listing](https://www.bhphotovideo.com/c/product/1870607-REG/obsbot_oab_2305_cw_tail_2_ai_powered_ptzr.html) (figures from search results; page not opened)
- [Pelican: 1615 Air case](https://www.pelican.com/us/en/product/cases/air/1615) (figures from search results; page not opened)
