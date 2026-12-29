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
| A1 | South castle, remade: darker, sharper (done: `evil_castle.glb`) | Model | Elephant simulator | Load the south castle model |
| A2 | Wing statues: four, all different (one per wing, 2 wings per castle) | Models | Elephant simulator | Place the statues |
| A3 | Pledge spot inside each castle: an altar or banner | Model | Elephant simulator | Pledge interaction |
| A4 | Castle sigils, one per castle | Icons | Elephant simulator | Allegiance on leaderboard and name tag |
| A5 | Picture frame | Model | Elephant simulator | Hang portraits |
| A6 | Preset spray tag designs | Images | Elephant simulator | Spray tags |
| A7 | Spray can (held in hand) | Model | Elephant simulator | Spray tags |
| A8 | Top-left screen: "Elephant simulator" (done: WebM and mp4) | Transparent video 🍎 | Homepage | — |
| A9 | Fish with www.thebertgordon.com on it | Transparent video 🍎 | Homepage (after release) | Fish layer |
| A11 | Title screen ("Portfolio" in a screen) | Render | Portfolio | Top of the page |
| A12 | Sub control objects, as filler (done: `detail_*`) | Renders | Portfolio | — |
| A13 | Screen border, for 9-slice (done: `border.png`) | Render | Portfolio | — |
| A14 | Porthole with a transparent hole (done: `window_render_lighter`) | Render | Portfolio | — |
| A15 | Water video behind the portholes (done: `deep_blue`, also covers A16) | Video (plain mp4) | Portfolio | — |
| A16 | Water getting darker with depth (done: part of `deep_blue`) | — | Portfolio | — |
| A17 | Monster behind the last porthole | Model / render | Portfolio (after release) | Last porthole |
| A18 | A still image of every 3D model in the portfolio, **in addition to the model file** | Renders | Portfolio (after release) | Project collages |
| A19 | Centrifuge | Model | Pokémon Showdown (after release) | Centrifuge background |
| A20 | Pokémon models | Models (source to decide) | Pokémon Showdown (after release) | Centrifuge background |
| A21 | Top-right screen: "About" | Transparent video 🍎 | About me (after release) | About hotspot |
| A22 | Clusters of interactive 3D objects | Models | About me (after release) | About page |
| A23 | Filler gauge needles and dial pointers on their own, plus the panels without them | Renders | Portfolio (after release) | Moving filler needles and dials |
| A24 | Periscope eyepiece coming down to the viewer | Transparent video 🍎 | About me (after release) | Periscope entrance |
| A25 | The periscope's outside, rising up through the water | Video | About me (after release) | Periscope entrance |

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

### Performance
- [x] 💻 Freeze after the loading screen fixed (5 Dec, `9ef6292`): 3 hidden warm-up frames during the black screen, the intro waits for all models, lights stay counted while the world is hidden, PCF shadows on low quality
- [x] 💻 Intro checked on a real iPhone after the freeze fix (user, by 16 Dec)

### Castles: make north and south visually distinct
- [x] 🎨 **A1** Remake the south castle in Blender: darker colours and a sharper model (`triple_castle/evil_castle.blend`, 22 Dec)
- [x] 🛠 Pixelate `evil_castle.glb` like `triple_castle.glb`: `tools/castle-pixelate.py` (textures 16× smaller, box filter, PNG, nearest sampling; the material UVs become the only UV set). Rerun after every re-export (22 Dec)
- [x] 🛠 Upload `evil_castle.glb` to the CDN as `models/evil_castle.glb` (user; checked byte for byte, 22 Dec)
- [x] 💻 The south castle loads `evil_castle.glb`, stretched 1.08 × 0.9 × 1.08 like its Blender object: `RING_MODELS` in `Castle.js` scales the hand-measured deck, stairs, door, dock tip, elephant berth and cloud; its slate base is the deck (22 Dec)
- [x] 💻 Checked the south castle in a real browser (user, 22 Dec)
- [x] 💻 Both ring castles drawn at 1.5× the size (`RING_SIZE = 1.5` in `Castle.js`; 2× was too big): the hand-measured boxes, the deck-relative heights in `measureCastleCollision` and the player's step-up on them all scale with it. The nearest hoop is now 29 m from a castle wall (was 40 m) (22 Dec)
- [x] 💻 South interior in black brick: `interior_evil.glb` (`interior.glb` with `evil_castle.glb`'s Black Painted Bricks; on the CDN, checked byte for byte), loaded by `INTERIOR_URLS` in `Interior.js`, no stone swap, red lamp (`LAMP_COLOURS`). Bricks follow the old stone's UVs, so they may be bigger than outside (22 Dec)
- [x] 💻 Checked the bigger castles in a real browser: the stairs and courtyard on foot, the doors, landing on the decks, and the race past the castle fronts (user, 22 Dec)

### Interiors
Each castle has an entry room plus one room on each flank (the wings).
- [ ] 🎨 **A2** Model the four wing statues in Blender, all different
- [ ] 💻 Place a statue in the middle of each wing — ⏳ needs A2
- [x] 💻 Remove the furniture: the layouts and loading code in `threejs/src/world/Interior.js`; the furniture test went with it (22 Dec)
- [x] 🛠 Delete the `indoor_objects_collection` models from the CDN (after the code no longer loads them) (user; the CDN answers 403, 22 Dec)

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
- [x] 🎨 **A8** Render the top-left screen's video in Blender (WebM done)
- [x] 🛠 Upload the WebMs to CloudFront under `homepage/`
- [x] 💻 A hotspot over the screen that links to `/elephant-simulator/` and shows the video on hover (`screens` in `HomePage.astro`)
- [x] 💻 Remove the placeholder "elephant simulator →" corner button
- [x] 🍎 Encode `elephant_sim.mp4` and `elephant_sim_reverse.mp4` on the Mac and upload them under `homepage/`

### Navigation
- [x] 💻 New portfolio menu navigation to replace the removed Projects menu

## Portfolio page (`/portfolio`) — before release
`bert/src/pages/portfolio.astro`, with `bert/src/components/portfolio/` and `bert/src/lib/portfolio.ts`. One Markdown file per project in `bert/src/content/portfolio/` (the body is the description), newest first. Everything in this section has to be done before release.

**Media naming:** `portfolio/<project>/<project>_<kind>_<nn>.<ext>`, kind = `render`, `video`, `model`, `reference`. Renders: `<name>.webp` (full size, for the pop-up) and `<name>_1600.webp` (the collage). Videos: `.mp4` (+ `.webm` if transparent) and `_poster.webp`. Models: `.glb` and `_still.webp` (A18). After adding files, run `tools/portfolio-sizes.py` so the collage knows their proportions. Preview before uploading: serve the files locally and build with `PUBLIC_MEDIA_BASE=<that address>`.

### Media
- [x] 💻 Rename everything to the scheme and make web copies (WebP; videos re-encoded to H.264, silent audio dropped)
- [x] 💻 Death Outside the Head's videos play inside the TV (`tv:` in its content file, `TvSwitch.astro`), in the collage and the pop-up, with a TV on/off switch that's remembered. The TV section is gone
- [x] 💻 Donut project: a render and a video
- [x] 🛠 Upload `portfolio_web/` to CloudFront as `portfolio/` (`rename_map.txt` in it lists what each original became); all 72 CDN files the site uses checked on 4 Dec
- [x] 🛠 Upload the TV (`.webm`, and the HEVC `.mp4` for Safari), Donut, and the Spider Mech mp4
- [x] 🎨 Insubordinates model: eyes and teeth misaligned in the viewer (fixed in Blender by the user, 5 Dec)
- [x] 💻 Spider Mech model orange: `tools/spider-mech-tint.py` gives `Scratched Metal Orange` and `Gray` their own colour textures in the exported `.glb` (rerun after every re-export)
- [x] 💻 Videos can take `crop: <width/height>` in their content entry to show only a centred part (Spider Mech video: 1.1444, cuts the black side bars)
- [x] 💻 Descriptions for every project (16 Dec)
- [x] 🛠 Upload the orange `spider_mech_model_01.glb` and `images/portfolio_page.mp4` (H.264, for Safari); both checked on the CDN, byte for byte, 16 Dec. The Spider Mech poster didn't need re-uploading: the CDN copy is the same frame, only re-compressed

### Top of the page
- [x] 🎨 **A11** Render the title screen (`portfolio/images/portfolio_page.webm`, 3.4 s loop)
- [x] 💻 Title screen: the A11 video in the section frame (`.framed`, shared with the projects), heading kept for screen readers
- [x] 💻 A short instruction: the images, videos and models below can be clicked to interact with them

### Text
- [x] 💻 Font: Inconsolata (free, SIL Open Font License; `bert/public/fonts/`), a Consolas look-alike. Consolas itself needs a paid web licence from Monotype

### Navigation
- [x] 🛠 `home.mp4` and `home_reverse.mp4` on the CDN (the user's HEVC, `hvc1`, plays in Safari; checked 16 Dec)
- [x] 💻 Corner Home button (`portfolio/images/home`, `home_reverse` on hover), the same size as the cockpit's Portfolio screen. Clicking Portfolio on `/home`: black behind the button, it travels up, then left into the corner, turns into Home, and `/portfolio` fades in behind it. Clicking Home runs it backwards (`bert/src/lib/flyButton.ts`, about 1.2 s; plain navigation for reduced motion or new-tab clicks). Bare, flush in the top-left corner (a framed strip across the top was tried and dropped, 16 Dec) (16 Dec)
- [x] 💻 Check the Portfolio ⇄ Home flight on a real iPhone and in Safari (headless Chromium checked desktop, WebM only) (user, by 22 Dec)

### Projects
- [x] 🎨 **A12** Render the sub's control objects, for filler (`portfolio/images/detail_*`)
- [x] 💻 One file per project (Astro content collection), so adding a project never touches the layout
- [x] 💻 One section per project as you scroll down, each with a title, dates and a description
- [x] 💻 Each project's pieces in a collage, with filler: rows of equal height that fill the width, built at build time. Filler panels are never cropped: each filler cell is 2 half-height strips of whole panels (turned to fit), evenly spaced
- [x] 🛠 Upload the filler glow layers (`detail_{buttons,keys,switches}_glow_{1,2}.webp`)
- [x] 💻 Filler lights: the red/lit parts of the buttons, keys and switches pulse slowly, each set on its own timing (`tools/portfolio-glow.py` makes the glow layers; CSS opacity only, paused off screen and for reduced motion)
- [x] 💻 Filler lights pulse stronger: `@keyframes alive` widened to 0.05–1 in `Collage.astro` (5 Dec), checked in a real browser along with the red pop-up, 3D viewer and cropped Spider Mech video (user, by 16 Dec)
- [x] 💻 Accent colour red (`#ff7a62`, glow `rgb(255 70 45)`, the filler lights' red) across the page and the 3D viewer, was green. Porthole water stays teal
- [x] 💻 Clicking any piece opens it large in a pop-up (`<dialog>`): full-size image or video with controls
- [x] 💻 Videos load only when they come near the screen, and pause when they leave it (`muted playsinline`)

### Frame round each project section
- [x] 💻 Screws and rivets no longer squashed or cut: screwless `frame_plate.webp` stretched, plus screw/rivet sprites placed by the script in `portfolio.astro`, ends fixed and evenly spaced between (5 Dec; `tools/portfolio-frame.py` makes all five images, uploaded and checked). The old `frame_outer.webp` is unused
- [x] 🛠 Upload `frame_outer.webp` and `frame_lip.webp` to `portfolio/images/`
- [x] 🎨 **A13** Render the screen border (`border.png`)
- [x] 💻 Screw frame checked on a real iPhone (user, by 16 Dec)
- [x] 💻 A 9-slice frame round each project section, cut from `border.png` by `tools/portfolio-frame.py`: outer frame + rivet rail repeat (cut where the screw pattern mirrors, so it meets the corners cleanly), inner lip stretches. Pieces keep a plain CSS border

### 3D models
- [x] 💻 The 3D viewer in the pop-up: three.js (`bert/src/lib/modelViewer.ts`), loaded only when a model opens, styled as a sub monitor: studio light with a faint red rim, scanlines, readouts (name, angle; triangle count removed 16 Dec), Reset / Auto-rotate, a terminal-style loading bar. Draco decoder copied to `bert/public/draco/`

### Portholes between sections
Pin and scrub, built (`Porthole.astro`): each porthole pins (`position: sticky`) while the page scrolls on, and the water behind the glass (`portfolio/images/deep_blue`) pans up and gets darker with depth. The porthole is `portfolio/images/window_render_lighter` on the `window_blank` wall.
- [x] 🎨 **A14** Render the porthole as an image with a transparent hole (`window_render_lighter`)
- [x] 💻 Pin-and-scrub portholes, with a colour gradient as the water
- [x] 🎨 **A15 + A16** replaced by one video, `deep_blue` (1080 × 1920, 18 s, its own blue-to-dark gradient, opaque), 16 Dec
- [x] 💻 Film grain over the porthole water (`bert/public/static/images/grain.png`, 128 px grey noise, overlay blend, new offset ~24×/s, still for reduced motion): hides the blocks compression leaves in the dark water (16 Dec)
- [x] 💻 Water is `deep_blue`: glass-wide, panned top to bottom by scroll, darker per porthole by depth (black overlay up to 70%), plays only on screen, still for reduced motion (16 Dec)
- [x] 🛠 Re-upload `portfolio_web/images/deep_blue.mp4` and invalidate `/portfolio/images/deep_blue.mp4`: the one up is from the old render; the new one is made from `deep_blue2.mov` (429 frames, 17.875 s, matching the WebM that's up) (checked on the CDN, byte for byte, 22 Dec)
- [x] 🎨 deep_blue loop: the jellyfish jump back at the 18 s loop point (last frame ≠ first). Optional fix in the render (user, by 22 Dec)

### Phones
- [x] 💻 Let this page work in portrait (the "rotate to landscape" prompt is gone site-wide)
- [x] 💻 Checked on a real iPhone: one piece per line, no filler, porthole sized to the screen (user, by 16 Dec)

## Homepage (`/home`, the cockpit) — after release
`bert/src/components/HomePage.astro`. Moved here 22 Dec.

### Fish in the background
- [ ] 🎨🍎 **A9** Render the fish with www.thebertgordon.com written on it (transparent: [WebM + mp4 on the Mac](#formats-for-every-browser-including-apple))
- [ ] 🛠 Upload it to CloudFront under `homepage/` — ⏳ needs A9
- [ ] 💻 Layer it between the cockpit (sub controls) video and the underwater background, and make it swim by often — ⏳ needs A9

## Portfolio page (`/portfolio`) — after release
Moved here 16 Dec. Until then the collage shows a "3D model" panel (with "Click to view 3D model") and the last porthole shows the water like the others.

### 3D models
- [ ] 🎨 **A18** For every 3D model in the portfolio, deliver **two files**: the model itself and a still image of it (rendered in Blender), as `<project>_model_01_still.webp` (or a short turntable loop, which shows more clearly that it's 3D: decide first). Until then the collage shows a "3D model" panel
- [ ] 💻 Decide how to load the high-res models as the user scrolls to them (to revisit). The collage shows the still render; only an opened model is live (browsers allow about 16 live 3D views per page) — ⏳ needs A18

### Last porthole
- [ ] 🎨 **A17** The monster
- [ ] 💻 The last porthole, at the end of the page, looks out on the monster — ⏳ needs A17

### Media
- [ ] 🍎 Re-encode the TV mp4 smaller with `tools/screen-video.sh ~/Documents/DaVinci/tv.mov death_outside_the_head_tv`: the uploaded one is 20 MB (WebM: 1.1 MB) and has audio and timecode tracks

### Filler
- [ ] 💻 Filler: the same panel can repeat in both strips of one cell (make the picker avoid it); maybe try `FILLER_LINES` 3 (denser) or another `FILLER_FILL` in `bert/src/lib/portfolio.ts`
- [ ] 🎨 **A23** Filler movement: render the gauge needles and dial pointers on their own (plus the panels without them)
- [ ] 💻 Make the filler needles twitch and the dial pointers turn — ⏳ needs A23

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
- [ ] 💻 Maybe: 3 boxes in 3 of the 4 corners of the window, each showing a Pokémon model (picked by the means above). Under each model, a search button and a randomize button: search to pick a different model, or randomize
- [ ] 💻 A model swapped out of a box is flung over the side of the screen, then comes back straight at the viewer and hits the glass of the monitor they're looking through (like in Super Smash Bros.) — with the corner boxes above

### Game modes
- [ ] 💻 Replace the current mode's text commands with buttons
- [ ] 💻 A second mode, identical to the first except 5 choose 2

## About me page (`/about`) — after release
The homepage's top-right screen (above "Pokémon Showdown") links to it.

### Homepage button
- [ ] 🎨🍎 **A21** Render the top-right screen's video in Blender (transparent: [WebM + mp4 on the Mac](#formats-for-every-browser-including-apple))
- [ ] 🛠 Upload it to CloudFront under `homepage/` — ⏳ needs A21
- [ ] 💻 A hotspot over the screen that links to `/about` and shows the video on hover: uncomment the `about` entry in `screens` in `HomePage.astro` — ⏳ needs A21

### Periscope entrance
- [ ] 🎨🍎 **A24** Render the periscope eyepiece coming down to the viewer, as a video overlaid on the cockpit (transparent: [WebM + mp4 on the Mac](#formats-for-every-browser-including-apple))
- [ ] 🎨 **A25** Render the outside of the periscope going up through the water
- [ ] 🛠 Upload both to CloudFront — ⏳ needs A24, A25
- [ ] 💻 Clicking the About me screen plays the eyepiece video over the cockpit; after "looking into" the eyepiece, the view cuts to the periscope rising through the water, then the About page — ⏳ needs A24, A25

### The page
- [ ] 🎨 **A22** Model the clusters of 3D objects
- [ ] 💻 Clusters of 3D objects you can click on and interact with, with a much more professional look, along the lines of https://madbox.io/ and https://www.luni.app/ — ⏳ needs A22
- [ ] 💻 The user moves left and right (looking round through the periscope) to see the different pieces of the About page

## Deployment / infrastructure
- [ ] 🛠 Automate startup on boot: `sudo systemctl enable docker` (containers use `restart: unless-stopped`), then retire `bert/workflow.sh`
- [x] Containerize the site — `compose.yaml`: `web` (nginx: Astro site at `/`, game at `/elephant-simulator/`, `/api/` proxied) + `api` (Node + SQLite on the `game-data` volume)
- [x] First real build on the Jetson
- [x] Fix `reverse-tunnel.service` (`[Install]` header) and re-enable the tunnel
- [x] Back up the `game-data` volume
- [x] 🛠 Test the new URL layout (`ab11c4b`) before deploying: `docker compose up -d --build`, then `/` → `/home`, the screen links, `/elephant-simulator/`, the dive back to `/home`, and an iPhone (user, by 22 Dec)

## Features
- [x] Database: first-come-first-served player names + best lap (`api/`, `threejs/src/game/PlayerName.js`)
- [x] Show the leaderboard in the game: top 6 on `leaderboard.glb`, fetched on page load and refreshed after logging in or finishing a lap (`threejs/src/world/LeaderboardText.js`)
- [x] Build a wall around the play area (`wall.glb` segments with `outpost.glb` towers, both already on CloudFront)
- [x] Mobile / touch compatibility for the three.js game (`threejs/src/game/TouchControls.js`)
- [x] Pause menu with controls, achievements, settings and about (`threejs/src/game/Menu.js`)
- [x] 💻 Removed the game menu's About tab (bio, links, portfolio button, furniture credit): the About page will be its own thing. A "return home" link to `/home` sits beside resume instead (`data-home-link`, `HOME_URL`) (22 Dec)
- [x] Hand over from the game to the site on a real iPhone
- [x] Link from the three.js game to the portfolio
- [x] 💻 "Turn your phone sideways" screen: the dithered skull render (`threejs/src/assets/images/turn_image_dither.webp`, original in `~/blender/Death Outside the Head/`) turns clockwise on a loop above "rotate to landscape"; rests sideways for reduced motion (22 Dec)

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
