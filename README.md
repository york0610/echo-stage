[English](README.md) · [繁體中文](README.zh-TW.md) · [Download ZIP](https://github.com/york0610/echo-stage/archive/refs/heads/main.zip) · [User guide](GUIDE.md)

![ECHO STAGE — Concert lighting studio](preview/echo-stage.jpg)

# ECHO STAGE

**Design a concert light show in your browser, then play it from a tablet.** Build cues against a waveform, see the result on a 3D stage, and take over a single fixture while the rest of the show keeps running.

**舞台燈光設計與預演工具**。邊聽音樂邊排燈，現場可用平板即興打燈或接管單燈。[繁體中文快速開始](README.zh-TW.md)

[![MIT](https://img.shields.io/badge/license-MIT-69e3d2)](LICENSE) [![Node.js 24+](https://img.shields.io/badge/Node.js-24%2B-212b38)](https://nodejs.org/) [![Release](https://img.shields.io/github/v/release/york0610/echo-stage?color=327f78)](https://github.com/york0610/echo-stage/releases/latest)

![The design console and a 3D festival stage with orange and blue beams](preview/design-en.png)

## Try a show in a minute

Install [Node.js 24 or later](https://nodejs.org/), then download and extract the ZIP or clone this repository. In the project directory, run

```sh
npm ci --omit=dev --ignore-scripts
npm start
```

Open [127.0.0.1:4177](http://127.0.0.1:4177/) in Chrome or Edge with WebGL 2 enabled. On Windows, you can use **Start.cmd** after installing the dependencies. Leave the terminal open. Press **Ctrl+C** to stop.

1. Press **Play** for a silent 60-second rehearsal. Try **Chorus** and move the **Master** fader.
2. Choose **+ Music** to open your own track. In **Timeline**, drag a look onto the **Beams** track and trim its edges.
3. Choose **Live** and hold **Fan** for a temporary effect. Press **Follow** to resume your programmed cues if you switched to manual mode.

The interface follows your browser language. Use **繁中** or **EN** in the header to switch. Save your work first because changing language reloads that device.

## Three ways to work

| Workspace | What you can do |
| --- | --- |
| **Design** | Program a fixed rig of 224 simulated fixtures in 16 groups. Set individual intensity in 0.1% steps, adjust aim, create chases and save looks. |
| **Timeline** | Arrange full-stage or group clips against an audio waveform. Split, trim, loop, snap to beats and adjust fades. Lock a song palette across cues. |
| **Live** | Play 16 touch pads in hold, latch or loop mode. Tap the tempo, run 18 punk looks or override individual fixtures during playback. |

![Multitrack lighting timeline with audio waveform, lighting clips and fades](preview/timeline-en.png)

### A second screen for the operator

On the host choose **Pair → Enable LAN pairing**. Join the same trusted private Wi-Fi on the tablet and scan the QR code. The tablet runs the controls without rendering the 3D stage. Tap **Monitor** if you want audio on the tablet.

![Tablet controller with performance pads and tempo controls](preview/live-en.png)

### Scope and privacy

- This is a **lighting visualizer and rehearsal tool**. It has no DMX, Art-Net or sACN output. The 3D preview uses a built-in stage and approximate light behavior.
- The local Node.js server handles pairing. Beat detection and analysis run locally. No account or cloud audio service is required.
- Pairing uses unencrypted HTTP and WebSocket on the LAN. Keep the QR code private. A paired device can control the show and request a copy of the loaded audio. Stop pairing after the session.
- The host saves shows in browser storage. Export JSON for a portable backup. It includes embedded images. Audio and video must be loaded separately.
- The cover is concept artwork. The console, timeline and tablet images are screenshots of the application.

## Guides and contributions

[English guide](GUIDE.md) · [中文使用說明](使用說明.md) · [Sample show](examples/Tide-rehearsal.json) · [Report a bug](https://github.com/york0610/echo-stage/issues/new)

Feedback from bands, lighting designers, VJs and stage crews is welcome in English or Chinese. For a bug report, include your browser, screen size, steps and expected result. Remove private media and pairing URLs before sharing screenshots or show files.

For development, run `npm ci --ignore-scripts`, then `npm test`. Run `npm run test:languages` with Chrome installed for a paired browser test. See the [testing notes](GUIDE.md#development).

Built with [Three.js](https://github.com/mrdoob/three.js), [interact.js](https://github.com/taye/interact.js), [ws](https://github.com/websockets/ws), [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator), [raf-schd](https://github.com/alexreardon/raf-schd) and [ReconnectingWebSocket](https://github.com/pladaria/reconnecting-websocket). Licensed under [MIT](LICENSE).
