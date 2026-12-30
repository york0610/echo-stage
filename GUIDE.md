# ECHO STAGE user guide

[Home](README.md) · [繁體中文說明](使用說明.md) · [Download](https://github.com/york0610/echo-stage/releases/latest)

## Start a session

Install [Node.js 24+](https://nodejs.org/). Extract the ZIP and open a terminal in the directory containing `package.json`. Install the runtime once with `npm ci --omit=dev --ignore-scripts`. Run `npm start` and open [the local stage](http://127.0.0.1:4177/) in a WebGL 2 capable browser. Windows users can run `Start.cmd` after installation. Keep the host tab in front and the server running until the end of the session.

The UI starts in Traditional Chinese for Chinese-language browsers and English otherwise. **EN** or **繁中** switches the language of that browser. Confirming the change reloads the page. Save your changes to a preset or cue first. Reloading the host stops playback and requires you to open audio and video files again.

The host renders a virtual stage. Drag to orbit, scroll to zoom, and double-click to reset. Use **Stage only** for a larger preview, then **Esc** to return. Try **Desk first** if the controls feel sluggish. This limits preview rendering to roughly 15 frames per second at reduced resolution while playback and controls continue updating.

## Program one fixture

1. Choose **Design → Fixtures**. Select **Beams** and tap fixture **104**. **Locate** highlights the position on the host.
2. Tap the value next to **Direct level** and enter **37.2**. A direct level can light a fixture even when its group is at zero. Each step button changes brightness by 0.1 percentage points.
3. To return to group control, choose **Group**. This preserves the trim, gel and aim. A 50% trim on a group set to 60% gives 30% before modulation and master gain.
4. The number on a fixture tile shows the simulated output, sampled up to eight times per second. A direct level of 62.5% with the master at 80% produces 50% output. **Blackout** takes priority.

![Fixture selector showing per-light levels and direct control](preview/fixtures-en.png)

### Make a chase

- Select **Multi** and tap 104, 105, 106 and 107 in that order. Groups can span multiple fixture types. **+ Group** saves the selection order.
- **Isolate** sets all group faders to zero, removes direct levels from other lights and sets the selected lights to full. Use **Undo** to return to the previous look. VJ screens are independent.
- Choose **Chase → Forward chase**, a four-beat cycle and 100% depth. Each light peaks one beat after the previous light. Try reverse, odd/even, center out or synchronized breathing. The direct level sets each peak.
- Choose **Steady** to remove the sequence while keeping direct levels. **Save look** captures the scene in a bank. **+ Record** writes a cue at the playhead.

### Motion, optics and VJ

Use **Motion** to choose a formation, movement, speed, direction, depth, phase and affected groups. **Freeze** holds motion and intensity for inspection. Audio and screens continue. Use **Optics** for gobos, prisms, shutters, fog and simulated lasers. The **Floor** camera helps you check projections.

In **VJ screens**, target the left, center or right screen, the pair of side screens or all three. Side screens use 9:16 and the center uses 16:9. Assign a pattern, text, an image or a muted looping video to the selection. The four image slots are saved with the show. Video slots must be loaded on the host.

## Arrange the show

1. Load a track with **+ Music**. The host analyzes the waveform locally. An unsupported or very long track may require manual timing.
2. Open **Timeline** and drag a preset to **All lights** or a group lane. Tapping a look inserts it on the selected track at the playhead. Use **+ Current look** for the current design.
3. Drag the middle to move a clip, or drag either edge to trim. Clips on the same track cannot overlap. The shortest clip is 0.1 seconds. The inspector accepts times to 0.01 seconds.
4. Set start, length, fades, level and palette, then choose **Apply**. Use **Split**, **Copy**, **Delete** and **Loop clip** while rehearsing. Choose beat, second or free snapping.
5. **Follow** resumes automatic playback. The cue list is the base, full-stage clips blend over it, and a group clip can then modify that group. **GO** advances to the next cue without changing play or pause state.

![Lighting timeline showing eight clips above a running cue list](preview/timeline-en.png)

## Analyze a song

Choose **Analyze** to inspect tempo, beat confidence and suggested sections. Jump to a section, try a single look or preview the arrangement from the start. Correct half- or double-tempo readings and align the downbeat by ear. Preview leaves the cue list intact. Creating cues replaces the current cue list and BPM, so export a backup first.

**Palette** locks song colors across built-in presets, cues, lasers and visuals. Front light, blinders, individual gels and your own images and videos keep their own rules. A color pad can temporarily change the look. Set **Fade** to CUT for an instant change or choose a time for a crossfade. **Run punk** cycles through the 18 punk looks once and restores the previous state.

## Perform from a tablet

Open **Pair → Enable LAN pairing** and scan the code from the same private network. Only the host renders the stage. The tablet can play, pause and seek. **Monitor** requests a full copy of the host audio and may require another tap for playback permission. Use headphones if the monitor and host are audible in the same room.

**Live** has three pad modes. **Hold** applies an effect while pressed, **Latch** toggles it and **Loop** repeats it at the selected beat interval. Use **TAP** for manual tempo and **Downbeat** to align beat one. **Clear pads** clears effects across controllers.

**Override** takes live control of selected fixture levels while the rest of the show continues. **Back to pads** keeps overrides active. **Release** returns the selection to the current arrangement. **Release all** clears every override. The last controller to adjust a light owns its override. Live changes stay out of saved looks and exports.

### Connection checks

Pairing uses unencrypted HTTP and WebSocket on TCP 4177. Keep the link private and use a trusted LAN. A paired device can control the show and request audio. Stop pairing when finished. Avoid guest networks with client isolation.

The tablet shows round-trip time to the server, excluding graphics and audio latency. If a tablet stops responding, the server releases its temporary controls after about four seconds and closes the stale connection after about 16 seconds. Reconnection restores the host state without replaying offline presses. The same host tab can reconnect within 30 seconds of a reload. Restarting the server or stopping pairing requires a fresh code.

## Save and share

Use **Show → Export JSON** for a backup. The host saves to its browser profile. Clearing site data can remove that copy. JSON includes images, presets, cues, clips and fixture groups. Keep audio and video alongside the show and reload them when reopening it. Check exported images before publishing a show.

Try [Tide rehearsal](examples/Tide-rehearsal.json) via **Show → Import show** after exporting your own work. This silent sample includes 12 cues, 18 populated presets and nine fixture groups. Its authored labels and stage text are in Traditional Chinese.

CSV exports cover fixture positions, current levels, cue lists and clip timing. **Fixtures → Plot** exports an SVG index. IDs are specific to this virtual rig. The software has no hardware lighting output.

## Development

Use `npm ci --ignore-scripts` to install development dependencies. Run `npm test` for the Node.js tests. Browser tests use an installed Chrome and isolated loopback ports. Screenshots are written to ignored output directories.

| Command | Coverage |
| --- | --- |
| `npm run test:languages` | Paired languages, layout, display names and persistence |
| `node tests/console-browser.js` | Direct levels, chases, override priority and reconnect |
| `node tests/connection.js` | Heartbeat loss and resynchronization |
| `node tests/editor-browser.js` | Timeline editing, waveform, touch and persistence |
| `node tests/live-browser.js` | Pads, colors, tempo analysis and monitor audio |
| `node tests/transitions.js` | Stage pixel checks for cuts and fades |

UI labels have Traditional Chinese source strings and English entries in [english.js](english.js). The browser translates static markup at startup. Use `tr()` for dynamic interface text and keep show data and network command names independent of the interface language.
