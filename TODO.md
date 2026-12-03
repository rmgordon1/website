# TODO — thebertgordon.com

Things deferred during the three.js merge (2026-11-18). Not urgent; do later.

## Deployment / infrastructure
- [x] Containerize the site — `compose.yaml`: `web` (nginx: game at `/`, portfolio at `/portfolio/`, `/api/` proxied) + `api` (Node + SQLite on the `game-data` volume)
- [ ] First real build on the Jetson: `docker compose up -d --build` (needs sudo or the `docker` group; never built yet)
- [ ] Automate startup on boot: `sudo systemctl enable docker` (containers use `restart: unless-stopped`), then retire `bert/workflow.sh`
- [ ] Fix `/etc/systemd/system/reverse-tunnel.service`: the second `[Unit]` header must be `[Install]`, otherwise `systemctl enable` does nothing and the tunnel never starts on boot
- [ ] Re-enable the reverse tunnel (currently inactive — site is down)
- [ ] Back up the `game-data` volume (player names + best laps) somewhere off the Jetson

## Assets
- [x] Draco decoder stays local on purpose (must match the three version): `tools/copy-draco.mjs` copies it from `node_modules/three` before every dev run and build
- [ ] Move unused 3D models into a git-ignored `unused/` folder (confirm which models are unused)
- [ ] Bake 30° crease normals into the castle exports in Blender (Shade Auto Smooth on `main_castle` and `triple_castle`), then delete `creaseNormals()` in `threejs/src/world/Castle.js`

- [ ] Decimate the skull in Blender (about 584k tris now; the detail is in its baked normal map), re-export `skull_draco.glb`, re-shrink its textures to 128 px and re-upload
- [ ] Upload the shrunk `interior.glb`, `ring.glb`, `start_ring.glb` (from `~/blender/magic_dual_battle_elephant/live_CDN/static/models/`) to the CDN, then re-measure the start ring's inner band

## Features
- [x] Database: first-come-first-served player names + best lap (`api/`, `threejs/src/game/PlayerName.js`)
- [x] Show the leaderboard in the game: top 6 on `leaderboard.glb`, fetched once on page load (`threejs/src/world/LeaderboardText.js`)
- [x] Build a wall around the play area (`wall.glb` segments with `outpost.glb` towers, both already on CloudFront)
- [ ] Live leaderboard updates (Server-Sent Events from the API; nginx needs `proxy_buffering off` on that route, here and on EC2)
- [ ] Secret base placement (new table keyed on `players.id`, new entry in `api/src/db.js` MIGRATIONS)
- [ ] Name recovery: a cleared browser loses its token and the name with it
- [ ] Lap times are trusted from the browser — anyone can post a fake lap with their own token. Laps under 20 s are refused (and blow the elephant up in game); anything slower is still taken on trust
- [x] Mobile / touch compatibility for the three.js game (`threejs/src/game/TouchControls.js`; still needs a real-iPhone play-test)
- [x] Pause menu with controls, achievements, settings and about (`threejs/src/game/Menu.js`)
- [ ] Replace the placeholder bio and social links in the menu's About tab (`threejs/src/index.html`)
- [ ] Play-test the menu, achievements and Matrix sky in a real browser (first version committed in `5667d4c`)
- [x] Commit the 2 Dec menu polish: Matrix-themed names, "secrets" settings section, low graphics by default on touch (`Menu.js`, `Settings.js`, `Achievements.js`)
- [ ] Test the portfolio handover on a real iPhone (deploy `bert/` first)
- [x] Link from the three.js game to the portfolio ("portfolio" button on the name and paused screens, with the loading animation)
- [ ] (Maybe) portfolio project card linking to the game
- [ ] New portfolio menu navigation to replace the removed Projects menu (`bert/src/components/HomePage.astro`)
- [ ] Play-test in a browser: invert up/down on by default, the skull, and the portfolio homepage without its nav
- [ ] Also play-test: "The Edge" (fly out over the wall), the "???" secrets row, the description in the unlock popup, and skull chin collision at her 80 m ceiling
