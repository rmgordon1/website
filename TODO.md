# TODO — thebertgordon.com

Open work on the site and the game. Completed items sit at the end of each section.

**Task types**
- 🎨 **Art**: something you make: a model, render, video, image or icon. Each has an ID (**A1**, **A2**, …).
- 💻 **Code**: programming only. **⏳ needs A…** means it waits on that art (it can be built against a placeholder first).
- 🛠 **Infra**: servers, storage, deployment, hosting.
- 🍎 **Mac**: art that also needs converting on the spare Mac. Only transparent videos do; see [Formats](#formats-for-every-browser-including-apple).

Tick art off in its own section; [All art](#all-art) below is the index.

## All art

| ID | What | Kind | For | Code waiting on it |
| --- | --- | --- | --- | --- |
| A1 | South castle, remade: darker, sharper | Model | Elephant simulator | Load the south castle model |
| A2 | Wing statues: four, all different (one per wing, 2 wings per castle) | Models | Elephant simulator | Place the statues |
| A3 | Pledge spot inside each castle: an altar or banner | Model | Elephant simulator | Pledge interaction |
| A4 | Castle sigils, one per castle | Icons | Elephant simulator | Allegiance on leaderboard and name tag |
| A5 | Picture frame | Model | Elephant simulator | Hang portraits |
| A6 | Preset spray tag designs | Images | Elephant simulator | Spray tags |
| A7 | Spray can (held in hand) | Model | Elephant simulator | Spray tags |
| A8 | Top-left screen: "Elephant simulator" (WebM done; mp4 still to make on the Mac) | Transparent video 🍎 | Homepage | — |
| A9 | Fish with www.thebertgordon.com on it | Transparent video 🍎 | Homepage | Fish layer |
| A10 | Cockpit for portrait phones (maybe a crop of the current render: see the Portrait section) | Transparent video 🍎 (unless cropped in CSS) | Homepage | Portrait homepage |
| A11 | Title screen ("Portfolio" in a screen) | Render | Portfolio | Top of the page |
| A12 | Sub control objects, as filler | Renders | Portfolio | Project collages |
| A13 | Screen border, for 9-slice | Render | Portfolio | Border round each piece |
| A14 | Porthole with a transparent hole | Render | Portfolio | Portholes |
| A15 | Tall fish video behind the portholes (under ~4000 px tall) | Video (plain mp4) | Portfolio | Portholes |
| A16 | Water getting darker with depth | Tall gradient image | Portfolio | Portholes |
| A17 | Monster behind the last porthole | Model / render | Portfolio | Last porthole |
| A18 | A still image of every 3D model in the portfolio, **in addition to the model file** | Renders | Portfolio | Project collages |
| A19 | Centrifuge | Model | Pokémon Showdown (after release) | Centrifuge background |
| A20 | Pokémon models | Models (source to decide) | Pokémon Showdown (after release) | Centrifuge background |
| A21 | Top-right screen: "About" | Transparent video 🍎 | About me (after release) | About hotspot |
| A22 | Clusters of interactive 3D objects | Models | About me (after release) | About page |

### Formats for every browser, including Apple
Only transparent videos need the Mac. Everything else is made once, on any machine, and works on Macs and iPhones as is.

| Media | Format | Mac step? |
| --- | --- | --- |
| Transparent video (A8, A9, A21) | Two files: WebM (VP9 with alpha) for Chrome/Firefox, plus HEVC-with-alpha mp4 for Safari/iPhone. `bert/src/components/TransparentVideo.astro` picks one by browser | 🍎 **Yes**: the mp4 needs Apple's encoder, which only runs on macOS |
| Plain video (A15, portfolio project videos) | One H.264 mp4. Plays in every browser | No |
| Transparent image (A14 porthole, A4 sigils, A6 tags, …) | PNG or WebP with alpha. Both work in Safari | No |
| Plain image (renders, A16 gradient, A18 stills) | WebP or JPEG | No |
| 3D model | `.glb` (Draco-compressed, like the game's). Works in every browser with WebGL, Safari included | No |

**Encoding:** `tools/screen-video.sh <render> <name>` makes both files from a Blender render (ProRes 4444 `.mov` or a PNG sequence with alpha). On Linux it makes the WebM; on the Mac it makes both. It also checks the size (1920×1080), the frame rate (24 fps) and the alpha, and prints where the visible part sits so you can compare it with the screen's hotspot.

For iPhones, videos that play on their own also need `muted` and `playsinline` in the code, or Safari won't autoplay them (and Low Power Mode blocks autoplay entirely).

## Elephant simulator — before release
Everything in this section has to be done before release.

### Castles: make north and south visually distinct
- [ ] 🎨 **A1** Remake the south castle in Blender: darker colours and a sharper model
- [ ] 💻 Load the new model for the south castle only; the north castle keeps `triple_castle.glb` — ⏳ needs A1

### Interiors
Each castle has an entry room plus one room on each flank (the wings).
- [ ] 💻 Remove the furniture: the layouts and loading code in `threejs/src/world/Interior.js`
- [ ] 🛠 Delete the `indoor_objects_collection` models from the CDN (after the code no longer loads them)
- [ ] 🎨 **A2** Model the four wing statues in Blender, all different
- [ ] 💻 Place a statue in the middle of each wing — ⏳ needs A2

### Name recovery
A player's allegiance, portrait and tags are all tied to their name.
- [ ] 💻 Name recovery: a cleared browser loses its token, and the name and everything tied to it go with it

### Allegiance
- [ ] 🎨 **A3** Model the pledge spot inside each castle: an altar or banner
- [ ] 💻 Interact with the pledge spot to pledge allegiance to that castle — ⏳ needs A3
- [ ] 💻 One choice per player, tied to their name; it can't be changed (stored by the API: new entry in `api/src/db.js` MIGRATIONS)
- [ ] 🎨 **A4** Make a sigil for each castle
- [ ] 💻 Show each player's castle on the leaderboard and on their name tag — ⏳ needs A4

### Portraits
- [ ] 🛠 Decide where to store the uploaded images
- [ ] 💻 A player uploads one image, once, ever; it hangs only in their allied castle — ⏳ needs the storage decision
- [ ] 💻 Pixelate the image
- [ ] 🎨 **A5** Model the picture frame
- [ ] 💻 Work out how many frames fit comfortably in a castle — ⏳ needs A2 and A5 (statues and frames share the walls and floor)
- [ ] 💻 Hang portraits in frames on the interior walls — ⏳ needs A5
- [ ] 💻 On load, show a random selection from the pool plus the player's own portrait
- [ ] 💻 A way for the site owner to remove an image after it's up

### Spray tags (like CS:GO sprays)
- [ ] 🎨 **A6** Make the preset tag designs
- [ ] 🛠 Upload the tag designs to CloudFront — ⏳ needs A6
- [ ] 🎨 **A7** Model the spray can, visible in the player's hand
- [ ] 💻 A spray can that tags any solid object — ⏳ needs A6, A7
- [ ] 💻 Store tags on the server; at most 5 per player, a new one deletes their oldest

## Homepage (`/home`, the cockpit) — before release
`bert/src/components/HomePage.astro`. Everything in this section has to be done before release.

### Elephant simulator button on the top-left screen
Same as the Portfolio and Showdown screens. Two clips: `elephant_sim` (the screen at rest, layered over the cockpit because `sub.mp4` still shows the old graphic there) and `elephant_sim_reverse` (on hover).
- [ ] 🍎 Encode `elephant_sim.mp4` and `elephant_sim_reverse.mp4` on the Mac (`tools/screen-video.sh`) and upload them under `homepage/`. Until then, Safari and iPhones get a 403 for both. The screen still links, but shows the old graphic and nothing on hover
- [x] 🎨 **A8** Render the top-left screen's video in Blender (WebM done)
- [x] 🛠 Upload the WebMs to CloudFront under `homepage/`
- [x] 💻 A hotspot over the screen that links to `/elephant-simulator/` and shows the video on hover (`screens` in `HomePage.astro`)
- [x] 💻 Remove the placeholder "elephant simulator →" corner button

### Fish in the background
- [ ] 🎨🍎 **A9** Render the fish with www.thebertgordon.com written on it (transparent: [WebM + mp4 on the Mac](#formats-for-every-browser-including-apple))
- [ ] 🛠 Upload it to CloudFront under `homepage/` — ⏳ needs A9
- [ ] 💻 Layer it between the cockpit (sub controls) video and the underwater background, and make it swim by often — ⏳ needs A9

### Portrait
- [ ] 🎨 **A10** The cockpit for portrait phones. **Might not need a new render:** try keeping only the middle of the current one (the two screen columns and the glass between them) and dropping the control panels at the edges. That middle is roughly square (about 1020 × 1080 of the 1920 × 1080 frame), so on a tall phone it fills the width with room above and below for the underwater background. The hotspots would still line up with the screens. The crop can be done in CSS on the existing videos: no new files and no Mac step. A new render or a re-encoded crop is a transparent video, so it needs the Mac (🍎)
- [ ] 💻 A version of the homepage designed for portrait phones (today portrait only shows "rotate to landscape") — ⏳ needs A10

### Navigation
- [ ] 💻 New portfolio menu navigation to replace the removed Projects menu

## Portfolio page (`/portfolio`) — before release
`bert/src/pages/portfolio.astro` (a placeholder now). Everything in this section has to be done before release.

### Top of the page
- [ ] 🎨 **A11** Render the title screen
- [ ] 💻 Title inside a screen, like the screens on the homepage — ⏳ needs A11
- [ ] 💻 A short instruction: the images, videos and models below can be clicked to interact with them

### Projects
- [ ] 💻 One file per project (Astro content collection: title, description, list of media on CloudFront), so adding a project never touches the layout. Each 3D model entry lists both its model file and its still image (A18)
- [ ] 💻 One section per project as you scroll down, each with a title and a description
- [ ] 🎨 **A12** Render the sub's control objects, for filler
- [ ] 💻 Each project's images, videos and 3D models shown together as a hand-arranged collage (CSS grid), with filler — ⏳ needs A12
- [ ] 💻 Clicking any piece opens it large in a pop-up (`<dialog>`): full-size image, video with controls, or a 3D model you can spin
- [ ] 💻 Videos load only when they come near the screen, and pause when they leave it. Autoplaying ones need `muted playsinline` for iPhones

### Border round each piece
- [ ] 🎨 **A13** Render the screen border once in Blender (the same style as the sub's screens)
- [ ] 💻 Use it as a 9-slice CSS `border-image`, so corners stay exact and edges stretch to any size — ⏳ needs A13

### 3D models
- [ ] 🎨 **A18** For every 3D model in the portfolio, deliver **two files**: the model itself and a still image of it (rendered in Blender). The collage shows the image; clicking it opens the pop-up and loads the model
- [ ] 💻 Decide how to load the high-res models as the user scrolls to them (to revisit). The collage shows the still render; only an opened model is live (browsers allow about 16 live 3D views per page) — ⏳ needs A18

### Portholes between sections
Pin and scrub: when a porthole reaches the screen it locks in place (`position: sticky`) and the user's scrolling moves the fish video up behind the glass, faster than the page, to feel like going deeper. Scrolling back rises again. GSAP ScrollTrigger or about 50 lines by hand.
- [ ] 🎨 **A14** Render the porthole as an image with a transparent hole
- [ ] 🎨 **A15** Render the tall fish video. Plain mp4 (no transparency needed). Keep it under about 4000 px tall: phones, iPhones especially, struggle to decode taller video
- [ ] 🎨 **A16** Render the water getting darker with depth as one tall gradient image, with the fish video on top, so the video can stay small
- [ ] 💻 Pin-and-scrub portholes — ⏳ needs A14, A15, A16
- [ ] 🎨 **A17** The monster
- [ ] 💻 The last porthole, at the end of the page, looks out on the monster — ⏳ needs A17

### Phones
- [ ] 💻 Let this page work in portrait: drop the "rotate to landscape" prompt here (it comes from `bert/src/layouts/BaseLayout.astro`, on every page)

## Pokémon Showdown (`/showdown`) — after release
A clone of the open-source Pokémon Showdown **server** (`pokemon-showdown`, not the client), with the custom game mode on its own git branch. Rough goals for now; to be fleshed out when the work starts.

### Bring it into this repo
- [ ] 💻 Catch up with upstream (the branch is far behind master): merge master into the game-mode branch without breaking the mode. Best done in the clone, before the move
- [ ] 🛠 Move the server into this repo with its git history (e.g. `git subtree`), so upstream stays mergeable
- [ ] 🛠 Run it as its own container, and have nginx serve it at `/showdown` (replacing the placeholder page `bert/src/pages/showdown.astro`)

### Stripped-down UI
- [ ] 💻 A stripped-down client built from the existing official pieces (`pokemon-showdown-client`)
- [ ] 💻 Only two things: queue into one of the custom game modes, or look at your current teams

### Centrifuge background
- [ ] 🎨 **A19** Model the centrifuge
- [ ] 🎨 **A20** Pokémon models (decide where they come from)
- [ ] 💻 A centrifuge that Pokémon models are dropped into and flung out of — ⏳ needs A19, A20
- [ ] 💻 Soft bodies, if they perform well enough
- [ ] 💻 Choose which Pokémon drop in: from your team, or the team you just battled
- [ ] 💻 Maybe a search bar so a user can drop in a Pokémon of their choice

### Game modes
- [ ] 💻 Replace the current mode's text commands with buttons
- [ ] 💻 A second mode, identical to the first except 5 choose 2

## About me page (`/about`) — after release
The homepage's top-right screen (above "Pokémon Showdown") links to it.

### Homepage button
- [ ] 🎨🍎 **A21** Render the top-right screen's video in Blender (transparent: [WebM + mp4 on the Mac](#formats-for-every-browser-including-apple))
- [ ] 🛠 Upload it to CloudFront under `homepage/` — ⏳ needs A21
- [ ] 💻 A hotspot over the screen that links to `/about` and shows the video on hover: uncomment the `about` entry in `screens` in `HomePage.astro` — ⏳ needs A21

### The page
- [ ] 🎨 **A22** Model the clusters of 3D objects
- [ ] 💻 Clusters of 3D objects you can click on and interact with, with a much more professional look, along the lines of https://madbox.io/ and https://www.luni.app/ — ⏳ needs A22
- [ ] 💻 Share the bio and links with the game menu's About tab, so they're written once

## Deployment / infrastructure
- [ ] 🛠 Test the new URL layout (`ab11c4b`) before deploying: `docker compose up -d --build`, then `/` → `/home`, the screen links, `/elephant-simulator/`, the dive back to `/home`, and an iPhone
- [ ] 🛠 Automate startup on boot: `sudo systemctl enable docker` (containers use `restart: unless-stopped`), then retire `bert/workflow.sh`
- [x] Containerize the site — `compose.yaml`: `web` (nginx: Astro site at `/`, game at `/elephant-simulator/`, `/api/` proxied) + `api` (Node + SQLite on the `game-data` volume)
- [x] First real build on the Jetson
- [x] Fix `reverse-tunnel.service` (`[Install]` header) and re-enable the tunnel
- [x] Back up the `game-data` volume

## Features
- [ ] 💻 Replace the placeholder bio and social links in the menu's About tab (`threejs/src/index.html`)
- [ ] 💻 "Turn your phone sideways" screen (rotating skull? the skull model already exists) — from `todo.txt`
- [x] Database: first-come-first-served player names + best lap (`api/`, `threejs/src/game/PlayerName.js`)
- [x] Show the leaderboard in the game: top 6 on `leaderboard.glb`, fetched on page load and refreshed after logging in or finishing a lap (`threejs/src/world/LeaderboardText.js`)
- [x] Build a wall around the play area (`wall.glb` segments with `outpost.glb` towers, both already on CloudFront)
- [x] Mobile / touch compatibility for the three.js game (`threejs/src/game/TouchControls.js`)
- [x] Pause menu with controls, achievements, settings and about (`threejs/src/game/Menu.js`)
- [x] Hand over from the game to the site on a real iPhone
- [x] Link from the three.js game to the portfolio

## Stretch goals
- [ ] 💻 Secret base placement (new table keyed on `players.id`, new entry in `api/src/db.js` MIGRATIONS)
- [ ] 💻 Server-side lap validation: a system that checks a submitted lap time is real before the API accepts it. Today the browser's time is trusted — anyone can post a fake lap with their own token. Only laps under 20 s are refused (and blow the elephant up in game)

## Potential optimizations
Working fine as they are; only worth doing if performance or load time needs it.
- [ ] 🎨 Bake 30° crease normals into the castle exports in Blender (Shade Auto Smooth on `main_castle` and `triple_castle`). Checked 2026-12-03: the CDN copies (uploaded 20 Nov) still have smooth normals across hard edges
- [ ] 💻 Then delete `creaseNormals()` in `threejs/src/world/Castle.js` — ⏳ needs the bake above
- [ ] 🎨 Decimate the skull in Blender (583k tris on the CDN as of 2026-12-03; the detail is in its baked normal map), re-export `skull_draco.glb` and re-upload. Its textures are already 128 px; keep them that way

## Done: assets
- [x] No models in the repo: everything loads from CloudFront
- [x] Draco decoder stays local on purpose (must match the three version): `tools/copy-draco.mjs` copies it from `node_modules/three` before every dev run and build
- [x] Shrink and upload `interior.glb`, `ring.glb`, `start_ring.glb` to the CDN
