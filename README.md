<div align="center">

<img alt="RealVideoLive: watch together, perfectly in sync" src="assets/banner.svg" width="100%">

<br>

![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A518-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-4-000000?style=for-the-badge&logo=express&logoColor=white)
![WebSocket](https://img.shields.io/badge/WebSocket-ws-6366f1?style=for-the-badge)
![Platforms](https://img.shields.io/badge/Linux%20%C2%B7%20macOS%20%C2%B7%20Windows-0891b2?style=for-the-badge)

**A small synchronized video player for Node.js.**<br>
Everyone who opens the page watches the same video. When one person plays, pauses or seeks, it happens for everyone else too.

[Quick start](#-quick-start) · [Using the player](#-using-the-player) · [Configuration](#️-configuration) · [How it works](#-how-it-works)

</div>

> [!NOTE]
> The page plays `public/video.mp4`. The file is not in the repo, add your own video there.

## ✨ Features

- 🔄 Shared play, pause and seek for every viewer
- 👥 Live viewer count
- 🎛️ Custom player controls that work the same on desktop and phones
- 📱 Fullscreen that works on Android, iPhone, iPad and desktop
- 🎨 Seven themes with a smooth switch, saved per browser
- 🌐 English and Persian (فارسی) interface with RTL layout, saved per browser
- 📡 Auto reconnect, also when a phone wakes up from the background

## 🚀 Quick start

```bash
git clone https://github.com/AmirVoid12/RealVideoLive.git
cd RealVideoLive
npm install
# put your video at public/video.mp4
npm start
```

Open `http://localhost:3000` in two tabs or on two devices and press play.

To open it on a phone, use your computer's local address, for example `http://192.168.1.20:3000`. Screen wake lock needs HTTPS or localhost, everything else works over plain HTTP.

## 📋 Requirements

| Requirement | Details |
|---|---|
| Node.js | 18 or newer |
| OS | Linux, macOS, Windows |
| Browser | Any modern browser, Android Chrome and iOS Safari included |

## 🎮 Using the player

| Action | Desktop | Phone |
|---|---|---|
| Play or pause | Click the video, `Space` or `K` | Play button |
| Fullscreen | Double click, `F` or the button | Double tap or the button |
| Seek | Drag the bar, `Left` and `Right` keys (5 s) | Drag the bar |
| Mute | `M` or the button | Hardware volume keys |
| Theme | Palette button in the top bar | Palette button in the top bar |

On a phone a single tap only shows or hides the controls, so a stray tap never pauses the video for everyone.

### Fullscreen

The player tries these in order:

1. The browser Fullscreen API on the whole player, so the custom controls stay visible. On phones it also locks landscape for landscape videos.
2. The native video fullscreen, which is the only option on iPhone.
3. A CSS fallback that pins the player to the screen, for in-app browsers that block fullscreen. The Android back button closes it.

### Language

The interface is available in English and Persian. The language button in the top bar switches it, flips the layout to RTL for Persian and is saved per browser. Strings live in `public/js/i18n.js`, so adding a language is one entry in `LANGS` and one dictionary.

### Themes

Auto (follows the system), Dark, Light, Amoled, Ocean, Forest and Sunset. Palettes are plain CSS variables in `public/css/themes.css`, so adding a theme is one block of CSS and one line in `public/js/theme.js`.

## ⚙️ Configuration

Settings live in `core/config.js`.

| Option | Default | Description |
|---|---|---|
| `PORT` | `3000` | HTTP and WebSocket port, also read from the `PORT` environment variable |
| `CLIENT_SYNC_COOLDOWN_MS` | `100` | Minimum gap between two accepted messages from one client |
| `BROADCAST_THROTTLE_MS` | `80` | Minimum gap between two broadcasts to all clients |
| `VIDEO_CACHE_SECONDS` | `86400` | Browser cache time for `.mp4` files |
| `HEARTBEAT_INTERVAL_MS` | `30000` | How often the server pings clients and drops dead connections |

```bash
PORT=8080 npm start
```

## 🧠 How it works

The server keeps one shared state: `isPlaying` and `currentTime`. Clients send events, the server validates them, updates the state and broadcasts it to everyone else.

<img alt="Client A sends play, pause or seek to the server, which syncs every other client" src="assets/flow.svg" width="100%">

A new client gets the current state as soon as it connects. While the video is playing the server advances `currentTime` by the time since the last update, so a late joiner starts at the live position. If a browser blocks autoplay, the player tries muted playback and then shows a join button.

Broadcasts are throttled, but the newest state is never dropped: if two changes arrive inside one throttle window, the last one is sent when the window ends. Keepalive runs both ways every 30 seconds. The server pings every client and drops any that does not answer within 10 seconds, so a device that vanished (battery died, network lost, phone asleep) disappears from the viewer count in under a minute. The page also sends a small `ping` and reconnects at once if no reply comes back.

### Messages

Client to server:

| Type | Payload | Effect |
|---|---|---|
| `play` | `{ currentTime }` | Sets `isPlaying` to `true` |
| `pause` | `{ currentTime }` | Sets `isPlaying` to `false` |
| `seek` | `{ currentTime }` | Moves the playback position |
| `ping` | none | Keepalive, the server answers with `pong` |

Server to client:

| Type | Payload | Sent when |
|---|---|---|
| `sync` | `{ state: { isPlaying, currentTime, lastUpdate } }` | A client connects, or another client changes the state |
| `viewers` | `{ count }` | A client connects or disconnects |
| `pong` | none | Reply to a client `ping` |

```json
{ "type": "sync", "state": { "isPlaying": true, "currentTime": 42.5, "lastUpdate": 1760000000000 } }
```

`currentTime` must be a finite number, 0 or higher. Invalid messages are ignored.

## 🗂️ Project structure

| Path | Role |
|---|---|
| `index.mjs` | Express server, WebSocket server, graceful shutdown |
| `core/config.js` | All server settings |
| `core/syncEngine.js` | Handles client messages and broadcasts the state |
| `core/stateManager.js` | Holds and validates the shared state |
| `core/logger.js` | Small timestamped logger |
| `utils/safeEmit.js` | Send to one client or all clients without throwing |
| `utils/throttle.js` | Limit how often a function runs |
| `utils/debounce.js` | Delay a function until calls stop |
| `public/index.html` | Page markup and icon sprite |
| `public/css/themes.css` | Theme palettes and the theme switch animation |
| `public/css/app.css` | Layout, player and controls |
| `public/js/main.js` | Wires the modules together |
| `public/js/player.js` | Controls, gestures, keyboard and sync logic |
| `public/js/fullscreen.js` | Fullscreen with Android, iOS and CSS fallbacks |
| `public/js/socket.js` | WebSocket, reconnect and ordered send queue |
| `public/js/theme.js` | Theme menu and persistence |
| `public/js/lang.js` | Language button and menu |
| `public/js/i18n.js` | Translations, language state and RTL switch |
| `public/js/menu.js` | Shared dropdown behaviour (click outside, Escape, arrow keys) |
| `public/fonts/` | Bundled Persian fonts |
| `public/favicon.ico` | Browser tab icon, made from `assets/logo.svg` |
| `assets/` | SVG banner, logo and flow diagram used in this README |

## 🛠️ Scripts

| Command | What it does |
|---|---|
| `npm start` | Start the server |
| `npm run dev` | Start with auto restart on file changes |

## 📝 Notes

- There is one shared room, so everyone on the server watches the same video.
- The state lives in memory and resets when the server restarts.
- The fonts in `public/fonts/` keep their own licenses, check them before using this project commercially.

---

<div align="center">

<img alt="RealVideoLive logo" src="assets/logo.svg" width="72">

<sub>RealVideoLive · watch together, perfectly in sync</sub>

</div>
