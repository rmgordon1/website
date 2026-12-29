import * as THREE from 'three'
import { Input } from './Input.js'
import { TouchControls } from './TouchControls.js'
import { HUD } from './HUD.js'
import { Achievements, BOOST_SECONDS, DEMOLITION_SHARE, LAP_GOALS, LAP_TARGET } from './Achievements.js'
import { Menu } from './Menu.js'
import { QUALITY, Settings } from './Settings.js'
import { Environment } from '../world/Environment.js'
import { Castle, CASTLE, CASTLE_RING, LEADERBOARD_LAPS, MAIN_YAW, voxelSweepSphere } from '../world/Castle.js'
import { Interior } from '../world/Interior.js'
import { HOOP_COUNT, Racetrack, START_HOOP } from '../world/Racetrack.js'
import { Boundary } from '../world/Boundary.js'
import { Skull } from '../world/Skull.js'
import { CHEATER_BURST, Confetti } from '../world/Confetti.js'
import { BrickWall, sphereSlots } from '../world/BrickWall.js'
import { MatrixSky } from '../world/matrixBricks.js'
import { DockBeacons } from '../world/DockBeacons.js'
import { Elephant, ELEPHANT, MAX_ALTITUDE } from '../entities/Elephant.js'
import { Player } from '../player/Player.js'
import { LAP_MIN_SECONDS, claimName, fetchLeaderboard, nameProblem, rememberName, rememberedName, submitLap, tidyName } from './PlayerName.js'
import { preloadPortfolio } from './Portfolio.js'

const LOOK_SENSITIVITY = 0.0025

/** Stepping off with her feet this far above where the rider lands counts as "Bail Out". */
const BAIL_OUT_HEIGHT = 4

/** Bricks knocked loose from the opening ball before "Breakout" counts. */
const BREAKOUT_BRICKS = 25

/** Close enough to the elephant's flank to climb on. */
const MOUNT_RANGE = ELEPHANT.length * 0.5 + 1.8

const ELEPHANT_CHASE = { distance: 12.5, height: 5.4, lookHeight: 2.5, speedScale: 8 }

/**
 * The chase camera is a small sphere, a little wider than the near plane,
 * so the lens never pokes into stone. It snaps in front of a wall at once
 * and eases back out at this rate once the wall is gone (about half a second).
 */
const CAMERA_RADIUS = 0.3
const CAMERA_EASE_OUT = 6
/** Squeezed this close, the elephant fades out so she does not fill the view. */
const FADE_START = 3.5
const FADE_END = 2

/** World offset from amidships. Far enough to hold the whole hull, above and off the bow quarter. */
const SUB_VIEW_OFFSET = new THREE.Vector3(18, 11, 22)
/**
 * Under the cloud deck. The shell along the drop bottoms out near y -44,
 * so this sits below it, off to the side, looking up the column.
 */
const PLUNGE_CAMERA_Y = -50
/** Seconds the re-entry fire burns before the portfolio takes over (or is waited for). */
const FIRE_SECONDS = 1
/** Once the portfolio is ready: the camera holds still and the screen goes black over this long. */
const DIVE_FADE_SECONDS = 1.2
/** Then the black lifts off the portfolio over this long. */
const PORTFOLIO_FADE_IN_SECONDS = 0.6
/**
 * Longest the dive waits on "loading..." for the portfolio to say it is
 * ready, before handing over anyway with whatever has loaded. A phone may
 * never report a video as ready (see bert's GameHandoff).
 */
const PORTFOLIO_WAIT_SECONDS = 8
const PLUNGE_SIDE = new THREE.Vector3(22, 0, 10)

/**
 * The opening: a black screen with the elephant turning on the spot, seen
 * front on, until everything has loaded. She then finishes her turn and
 * stops facing the camera, the world appears, and the camera swings round
 * to where the riding camera starts.
 */
const INTRO = {
    /** Radians a second while she turns. About one turn every 3.5 s. */
    spinSpeed: 1.8,
    /** Radians she takes to slow from spinSpeed to a stop. */
    brakeAngle: 1.4,
    /** Metres from her middle to the camera, and the camera's height above her feet. */
    distance: 10,
    height: 1.6,
    /** Seconds the camera takes to swing round behind her. */
    orbitTime: 2.6,
    /** Seconds with nothing left downloading before loading counts as done. */
    quietTime: 0.4
}
const INTRO_BLACK = new THREE.Color('#000000')
/** Where the warm-up frames stand on the orbit (0 in front of her, 1 the riding view). One frame each. */
const WARM_UP_POSES = [0, 0.5, 1]

/**
 * Centre to brick, in metres, of the ball she starts in. The chase camera
 * rests 12.5 behind her and 6 to 12 up as it tilts, so this keeps it inside.
 */
const START_SPHERE_RADIUS = 17

/**
 * While nothing moves, the sun's shadow map is redrawn this often, in seconds,
 * instead of every frame. Drawing it means drawing every shadow-casting mesh
 * again into a 4096² map, and the castles never move. While the elephant
 * moves it is redrawn every frame (see #tick).
 */
const SHADOW_EVERY = 1

/** How far below the deck a fall has to go before she is put back at the door. */
const VOID_DROP = 40

export class Game
{
    constructor(canvas)
    {
        this.canvas = canvas
        this.clock = new THREE.Clock()
        this.elapsed = 0
        this.state = 'walking'
        this.helmView = false
        /** While riding, W lowers the nose and S raises it (off: W raises it). On at start. */
        this.invertPitch = true

        // Every loader reports to three's default manager. Busy from its
        // first file until the last one in flight has finished.
        this.loadingBusy = false
        THREE.DefaultLoadingManager.onStart = () => { this.loadingBusy = true }
        THREE.DefaultLoadingManager.onLoad = () => { this.loadingBusy = false }

        this.#setupRenderer()
        this.#setupScene()
        this.#setupWorld()

        // Once, as the page opens. Offline, the board just stays blank.
        // As the page opens, and again after every lap the server takes.
        // Offline, the board just stays as it was (blank at first).
        this.#refreshLeaderboard()

        this.input = new Input(canvas)
        this.hud = new HUD()
        /** On-screen controls, on phones and tablets only. */
        this.touch = this.input.touch ? new TouchControls(this.input) : null
        if (this.touch) this.hud.onPromptChange = (text) => this.touch.setAction(text)

        this.achievements = new Achievements()
        this.settings = new Settings()
        /** The reward for "Demolition": Matrix rain in place of the sky. */
        this.matrixSky = new MatrixSky()
        this.scene.add(this.matrixSky.mesh)
        this.menu = new Menu(this.achievements, this.settings, {
            onSensitivity: (value) => { this.input.lookScale = value },
            onQuality: (quality) => this.#applyQuality(quality),
            onMatrixSky: (on) => this.matrixSky.set(on)
        })
        // Earned on an earlier visit and left on: up from the start, no fade.
        if (this.achievements.has('demolition') && this.settings.matrixSky) this.matrixSky.set(true, { fade: false })
        this.input.lookScale = this.settings.sensitivity
        this.#applyQuality(this.settings.quality)
        /** Per lap: whether she touched a hoop, and whether it was all flown from the seat. */
        this.lapTouchedHoop = false
        this.lapAllHelm = false
        /** Seconds of unbroken boost, for "Full Throttle". */
        this.boostTime = 0
        /** Counts down to the next look at the brick ball, for "Breakout". */
        this.breakoutCheck = 0
        this.hud.onViewToggle(() =>
        {
            this.helmView = !this.helmView
            this.hud.setHelmView(this.helmView)
        })
        this.hud.onInvertToggle(() =>
        {
            this.invertPitch = !this.invertPitch
            this.hud.setPitchInverted(this.invertPitch)
        })
        this.hud.onStart(() =>
        {
            if (this.busted) return
            this.hud.setStartHint('')
            this.input.requestLock()
        })
        this.input.onLockError = () =>
        {
            // Straight from the name screen, the paused screen carries the message.
            this.hud.showStart()
            this.hud.setStartHint('The browser blocked mouse lock. Close the console and any open menu, click the page, then press resume.')
        }

        /** Who is playing. Null until the name screen has been passed. */
        this.playerName = null
        this.hud.onNameSubmit((typed) => this.#submitName(typed))
        this.input.onLockChange = (locked) =>
        {
            this.touch?.reset(locked)
            // Once aboard it is a cutscene: Esc does not bring up "paused".
            if (this.state === 'diving' || this.busted) return
            // Sent back to the name screen (the name was taken): that screen stays, not "paused".
            if (!locked && this.playerName === null) return
            locked ? this.hud.hideStart() : this.hud.showStart()
        }

        /** Set by a lap too fast to be real. The game is over until the page is reloaded. */
        this.busted = false

        /** Seconds the re-entry fire has been burning on the dive. */
        this.fireTime = 0
        /** The portfolio, loading behind the canvas since boarding. Null before that. */
        this.portfolio = null
        /** Set once the portfolio has said everything on it is ready to show. */
        this.portfolioReady = false
        /** Set once the portfolio has taken over the tab. */
        this.departed = false
        /** Seconds into the fade to black before the handover. Null until it starts. */
        this.diveFadeTime = null
        /** Seconds the dive has waited on "loading..." for the portfolio. */
        this.portfolioWait = 0
        this.diveFade = document.querySelector('[data-dive-fade]')

        this.chaseYaw = 0
        this.chasePitch = 0.1
        this.helmYaw = 0
        this.helmPitch = -0.05
        this.chasePosition = new THREE.Vector3()
        this.chaseTarget = new THREE.Vector3()
        this.chaseInitialised = false
        /** Metres a wall has pushed the chase camera in from where it wants to be. Eases back to 0. */
        this.chasePull = 0
        this.chaseDir = new THREE.Vector3()
        this.subViewPosition = new THREE.Vector3()
        this.subViewTarget = new THREE.Vector3()
        this.subViewReady = false
        this.plungeReady = false

        this.scratch = new THREE.Vector3()
        this.scratchB = new THREE.Vector3()
        this.focusPoint = new THREE.Vector3()

        window.addEventListener('resize', () => this.#resize())
        this.#resize()

        this.#startOnElephant()
        this.#beginIntro()
    }

    /** Black screen, the elephant alone, the HUD and start screen out of the way. */
    #beginIntro()
    {
        this.intro = {
            phase: 'loading',
            spin: 0,
            yaw: this.elephant.yaw,
            spot: this.elephant.position.clone(),
            modelsReady: false,
            elephantShown: false,
            quiet: 0,
            compiled: false,
            warmStep: 0,
            brakeFrom: 0,
            brakeTo: 0,
            brakeTime: 0,
            time: 0,
            background: this.scene.background,
            hidden: new Set()
        }

        document.body.classList.add('is-intro')
        this.hud.hideStart()
        this.#hideWorld()

        this.elephant.group.visible = false
        this.elephant.ready.then(() =>
        {
            this.elephant.group.visible = true
            this.intro.elephantShown = true
        })

        // Everything that loads, so nothing new turns up (and builds its
        // shaders, a visible hitch on a phone) once the world is showing.
        // Settled, not resolved: a model that fails still lets the game start.
        Promise.allSettled([
            this.elephant.ready,
            this.castle.ready,
            ...this.outerCastles.map((castle) => castle.ready),
            ...this.interiors.map((interior) => interior.ready),
            this.racetrack.ready,
            this.boundary.loaded,
            this.skull.loaded
        ]).then(() => { this.intro.modelsReady = true })
    }

    /**
     * Everything in the scene but her, her fire, and the lights. Lights
     * inside the world (the interiors' lamps, the submarine's disco lamps)
     * stay counted: three.js builds the number of lights into every lit
     * shader, so if the count changed when the world came back, every
     * material would rebuild at once, mid-intro. The groups that hold a
     * light stay visible and their other children are hidden instead.
     */
    #hideWorld()
    {
        const holdsLight = new Set()
        this.scene.traverse((object) =>
        {
            if (!object.isLight) return
            for (let parent = object.parent; parent && parent !== this.scene; parent = parent.parent) holdsLight.add(parent)
        })

        const hide = (parent) =>
        {
            for (const child of parent.children)
            {
                if (child === this.elephant.group || child === this.elephant.effects || child.isLight) continue
                if (holdsLight.has(child))
                {
                    hide(child)
                    continue
                }
                if (!child.visible) continue
                child.visible = false
                this.intro.hidden.add(child)
            }
        }
        hide(this.scene)
    }

    #showWorld()
    {
        for (const child of this.intro.hidden) child.visible = true
        this.intro.hidden.clear()
        // The last shadow map was drawn with the world hidden.
        this.renderer.shadowMap.needsUpdate = true
    }

    #updateIntro(delta)
    {
        const intro = this.intro
        intro.time += delta

        // The sky arrives on its own time. Keep it for the reveal, and the screen black until then.
        if (intro.phase !== 'orbit' && this.scene.background !== INTRO_BLACK)
        {
            intro.background = this.scene.background
            this.scene.background = INTRO_BLACK
        }
        if (intro.phase !== 'orbit') this.#hideWorld()

        if (intro.phase === 'loading')
        {
            intro.spin += INTRO.spinSpeed * delta

            const settled = intro.modelsReady && intro.elephantShown && !this.loadingBusy
            intro.quiet = settled ? intro.quiet + delta : 0

            if (intro.quiet >= INTRO.quietTime)
            {
                intro.phase = 'compiling'
                // Build every shader now, while the screen is still black,
                // so the world does not stutter in when it appears.
                this.#showWorld()
                const compiling = this.renderer.compileAsync(this.scene, this.camera)
                this.#hideWorld()
                compiling.catch(() => {}).finally(() => { intro.compiled = true })
            }
        }
        else if (intro.phase === 'compiling')
        {
            intro.spin += INTRO.spinSpeed * delta

            if (intro.compiled) intro.phase = 'warming'
        }
        else if (intro.phase === 'warming')
        {
            intro.spin += INTRO.spinSpeed * delta
            this.#warmUp(intro.warmStep)
            intro.warmStep += 1

            if (intro.warmStep >= WARM_UP_POSES.length)
            {
                // Finish the turn: brake so she stops facing the camera, at
                // the next full turn that leaves room to slow down.
                const turn = Math.PI * 2
                intro.brakeFrom = intro.spin
                intro.brakeTo = Math.ceil((intro.spin + INTRO.brakeAngle) / turn) * turn
                intro.phase = 'turning'
                // Everything is in. The loading message fades while she finishes her turn.
                document.body.classList.add('is-loaded')
            }
        }
        else if (intro.phase === 'turning')
        {
            // Full speed until the brake point, then a steady slow-down to a stop.
            const brakeStart = intro.brakeTo - INTRO.brakeAngle
            if (intro.spin < brakeStart)
            {
                intro.spin = Math.min(brakeStart, intro.spin + INTRO.spinSpeed * delta)
            }
            else
            {
                const brakeDuration = (2 * INTRO.brakeAngle) / INTRO.spinSpeed
                intro.brakeTime = Math.min(brakeDuration, intro.brakeTime + delta)
                const t = intro.brakeTime
                const slowing = (INTRO.spinSpeed * INTRO.spinSpeed) / (2 * INTRO.brakeAngle)
                intro.spin = brakeStart + INTRO.spinSpeed * t - 0.5 * slowing * t * t

                if (intro.brakeTime >= brakeDuration)
                {
                    intro.spin = intro.brakeTo
                    intro.phase = 'orbit'
                    intro.time = 0
                    this.#showWorld()
                    this.scene.background = intro.background
                }
            }
        }

        this.elephant.yaw = intro.yaw + (intro.phase === 'orbit' ? 0 : intro.spin)
        this.elephant.update(delta, this.elapsed, this.idleControls)
        this.elephant.setFade(1)

        if (intro.phase === 'orbit') this.#orbitIntroCamera(Math.min(1, intro.time / INTRO.orbitTime))
        else this.#placeIntroCamera(0)

        if (intro.phase === 'orbit' && intro.time >= INTRO.orbitTime) this.#endIntro()

        this.environment.update(this.elephant.position)
    }

    /**
     * One hidden frame of the whole world, drawn to the canvas and then
     * covered by the intro's own frame in the same tick, so it never shows.
     * compileAsync only builds the materials' shaders. Drawing does the
     * rest: the shadow pass's shaders, every mesh's geometry and texture
     * sent to the GPU, the backdrop. Without it all of that lands on the
     * first frames of the orbit, which froze for seconds on phones.
     * The first frame draws everything, hidden and off-screen objects and
     * both levels of every LOD included; the others are the orbit's own views.
     */
    #warmUp(step)
    {
        const intro = this.intro
        this.#showWorld()
        this.scene.background = intro.background
        const restore = step === 0 ? this.#revealEverything() : null

        this.#placeIntroCamera(WARM_UP_POSES[step])
        this.environment.update(this.elephant.position)
        this.renderer.shadowMap.needsUpdate = true
        this.renderer.render(this.scene, this.camera)

        restore?.()
        this.#hideWorld()
        this.scene.background = INTRO_BLACK
        // The intro's frame redraws the shadow map without the world.
        this.renderer.shadowMap.needsUpdate = true
    }

    /** Every object drawn, wherever it is: returns a function that puts them back. */
    #revealEverything()
    {
        const undo = []
        this.scene.traverse((object) =>
        {
            // A light switched on would change the light count (see #hideWorld).
            if (object.isLight) return
            if (!object.visible)
            {
                object.visible = true
                undo.push(() => { object.visible = false })
            }
            if (object.frustumCulled)
            {
                object.frustumCulled = false
                undo.push(() => { object.frustumCulled = true })
            }
            // Otherwise the LOD picks one level by distance and hides the other.
            if (object.isLOD && object.autoUpdate)
            {
                object.autoUpdate = false
                undo.push(() => { object.autoUpdate = true })
            }
        })
        return () => { for (const step of undo) step() }
    }

    /**
     * The camera on a path round her, from in front (0) to the riding
     * camera's resting spot behind her (1). Radius, height, and aim all
     * blend, so the last frame is exactly where the chase camera starts.
     */
    #orbitIntroCamera(progress)
    {
        const eased = progress * progress * progress * (progress * (progress * 6 - 15) + 10)
        this.#placeIntroCamera(eased)
    }

    #placeIntroCamera(amount)
    {
        const spot = this.intro.spot
        const yaw = this.intro.yaw
        // Same formula as #updateChaseCamera at rest, with the pitch #mountElephant sets.
        const chaseHeight = ELEPHANT_CHASE.height + this.chasePitch * 7

        // Swing round her right-hand side: 0 is dead ahead, π dead behind.
        const around = yaw + Math.PI * (1 - amount)
        const distance = THREE.MathUtils.lerp(INTRO.distance, ELEPHANT_CHASE.distance, amount)
        const height = THREE.MathUtils.lerp(INTRO.height, chaseHeight, amount)
        const look = THREE.MathUtils.lerp(ELEPHANT.back * 0.5, ELEPHANT_CHASE.lookHeight, amount)

        this.camera.position.set(
            spot.x - Math.sin(around) * distance,
            spot.y + height,
            spot.z - Math.cos(around) * distance
        )
        this.camera.lookAt(spot.x, spot.y + look, spot.z)
    }

    /** Hand over: her pose as the game set it, the HUD back, the start screen up. */
    #endIntro()
    {
        this.elephant.park(this.intro.spot, this.intro.yaw)
        // Parking empties her saddle. The page opens mounted, so put the
        // rider back, or she holds the idle and hides the reins until a remount.
        if (this.state === 'riding') this.elephant.occupied = true
        this.#placeIntroCamera(1)
        this.chaseInitialised = false
        this.intro.phase = 'done'
        document.body.classList.remove('is-intro')
        // First visit of the page: who is playing, instead of "paused".
        this.hud.showNameScreen(rememberedName())
    }

    /** From the name screen. A good name starts the game; a bad one says why. */
    #submitName(typed)
    {
        const name = tidyName(typed)
        const problem = nameProblem(name)
        if (problem)
        {
            this.hud.setNameHint(problem)
            return
        }

        this.playerName = name
        rememberName(name)
        this.hud.hideNameScreen()
        // Still inside the click or Enter press, which the browser needs before
        // it will lock the mouse. So play starts now and the server is asked
        // meanwhile: a name someone else holds brings the name screen back.
        this.input.requestLock()

        claimName(name).then((claim) =>
        {
            if (claim.ok || this.playerName !== name || this.state === 'diving') return

            this.playerName = null
            this.input.release()
            this.hud.hideStart()
            this.hud.showNameScreen(name)
            this.hud.setNameHint(claim.reason)
        })
    }

    /**
     * The page opens mounted, hovering in the middle of the figure 8's far
     * loop: the one across the crossing ring from the main castle. She
     * faces the main castle, so the course is laid out in front of her.
     */
    #startOnElephant()
    {
        const hoops = this.racetrack.hoops
        // The crossing is the ring both loops share, on the centre line.
        const crossing = hoops.reduce((a, b) => Math.abs(b.z) < Math.abs(a.z) ? b : a)
        const castleSide = Math.sign(this.castle.x - crossing.x) || 1
        const farLoop = hoops.filter((hoop) => Math.sign(hoop.x - crossing.x) === -castleSide)
        if (!farLoop.length) return

        const spot = this.scratch.set(0, 0, 0)
        for (const hoop of farLoop) spot.add(hoop.center)
        spot.divideScalar(farLoop.length)
        spot.y -= ELEPHANT.back * 0.5

        const yaw = Math.atan2(this.castle.x - spot.x, this.castle.z - spot.z)
        this.elephant.park(spot, yaw)
        this.#mountElephant()

        // A brick ball round her, wide enough that the chase camera starts
        // inside it too. She breaks out the same way she breaks the wall.
        this.startCube = new BrickWall({
            slots: sphereSlots(START_SPHERE_RADIUS),
            matrixInside: START_SPHERE_RADIUS,
            matrixRound: true,
            // A single castle stone per brick, so they are not all the same patch.
            oneStone: true,
            // Thousands of bricks: plain boxes, and no shadow. The inside is
            // lit by the rain, so a shadow from the shell adds nothing.
            detailed: false,
            castShadow: false,
            // On the wall she faces: the ball is turned to her yaw, so that is its +Z side.
            matrixMessage: 'welcome to thebertgordon.com'
        })
        const middle = this.scratchB.copy(spot)
        middle.y += ELEPHANT.back * 0.5
        this.startCube.placeAround(middle, yaw)
        this.scene.add(this.startCube.group)
    }

    #setupRenderer()
    {
        this.renderer = new THREE.WebGLRenderer({
            canvas: this.canvas,
            antialias: true,
            powerPreference: 'high-performance'
        })
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
        this.renderer.shadowMap.enabled = true
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
        // Redrawn on a timer in #tick (see SHADOW_EVERY), and whenever the world reappears.
        this.renderer.shadowMap.autoUpdate = false
        this.renderer.shadowMap.needsUpdate = true
        this.shadowClock = 0
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping
        this.renderer.toneMappingExposure = 0.62
    }

    #setupScene()
    {
        this.scene = new THREE.Scene()
        this.camera = new THREE.PerspectiveCamera(66, 2, 0.15, 4000)
        this.camera.rotation.order = 'YXZ'
        this.scene.add(this.camera)

        this.environment = new Environment(this.renderer, this.scene)
    }

    #setupWorld()
    {
        this.castle = new Castle({ variant: 'main', yaw: MAIN_YAW })
        this.scene.add(this.castle.group)

        this.outerCastles = CASTLE_RING.map((placement) =>
        {
            const castle = new Castle(placement)
            this.scene.add(castle.group)
            return castle
        })

        /** One room per triple castle, in the same order as outerCastles. */
        this.interiors = CASTLE_RING.map((placement, index) => new Interior(index, placement.model))
        for (const interior of this.interiors) this.scene.add(interior.group)
        /** The room the player is in. Null outside. */
        this.interior = null
        /** The castle whose door was used, while the player is in the room. */
        this.returnCastle = null
        /** The castle a fall outside puts the walker back on: wherever the elephant was left. */
        this.spawnCastle = this.castle
        /** Seconds to hide the door prompt after a crossing, so the far side does not ask immediately. */
        this.portalHold = 0

        this.racetrack = new Racetrack()
        this.scene.add(this.racetrack.group)

        /** The wall and outposts round the whole course. */
        this.boundary = new Boundary()
        this.scene.add(this.boundary.group)

        /** The giant skull over the middle of the course, always staring at the player. */
        this.skull = new Skull()
        this.scene.add(this.skull.group)

        this.confetti = new Confetti()
        this.scene.add(this.confetti.group)
        /** The elephant, after a cheated lap. */
        this.explosion = new Confetti(CHEATER_BURST)
        this.scene.add(this.explosion.group)

        /** A column of light on every dock she can land on. */
        this.dockBeacons = new DockBeacons([this.castle, ...this.outerCastles].map((castle) => castle.dockTip(new THREE.Vector3())))
        this.scene.add(this.dockBeacons.group)

        const berth = new THREE.Vector3()
        const elephantYaw = this.castle.elephantBerth(berth)
        this.elephant = new Elephant(berth, {
            yaw: elephantYaw,
            floor: (x, z, ceiling) => this.#surfaceAt(x, z, ceiling),
            castles: [this.castle, ...this.outerCastles, ...this.racetrack.colliders, ...this.boundary.colliders, ...this.skull.colliders]
        })
        this.scene.add(this.elephant.group, this.elephant.effects)

        /** Fed to the elephant while the player is on foot, so she still idles. */
        this.idleControls = { throttle: 0, pitch: 0, steer: 0, boost: false }

        const spawnAt = this.castle.localToWorld(CASTLE.spawn.x, CASTLE.spawn.z)
        this.outsideCastles = [this.castle, ...this.outerCastles]
        this.homeSpawn = new THREE.Vector3(spawnAt.x, CASTLE.spawn.y, spawnAt.z)
        this.homeYaw = this.castle.yaw + CASTLE.spawnYaw
        this.homeVoid = CASTLE.deckY - VOID_DROP
        this.player = new Player({
            platforms: [],
            walls: [],
            castles: this.outsideCastles,
            spawnYaw: this.homeYaw,
            voidY: this.homeVoid
        }, this.homeSpawn.clone())
    }

    start()
    {
        this.renderer.setAnimationLoop(() => this.#tick())
    }

    /** Places the debug menu can jump to. */
    static DEBUG_PLACES = ['Courtyard', 'Elephant', 'Submarine hatch', 'North castle door', 'South castle door', 'North castle interior', 'South castle interior', 'Race start']

    /**
     * Debug menu: drop the player at one of DEBUG_PLACES. Returns a message
     * when the jump cannot happen (models still loading, or mid-dive).
     */
    debugTeleport(place)
    {
        if (this.state === 'diving') return 'The submarine has left. Reload the page.'

        // Off the elephant and out of the room first, so her berth and the deck lists are current.
        this.#debugLeaveCurrent()

        const target = this.scratch
        let yaw = this.homeYaw

        switch (place)
        {
            case 'Courtyard':
                target.copy(this.homeSpawn)
                break

            case 'Elephant':
            {
                this.elephant.boardingPoint(target)
                const toHer = this.scratchB.copy(this.elephant.position).sub(target)
                yaw = Math.atan2(-toHer.x, -toHer.z)
                break
            }

            case 'Submarine hatch':
            {
                if (!this.castle.hatch) return 'The submarine is still loading.'
                this.castle.hatch.updateWorldMatrix(true, false)
                const hatch = this.castle.hatch.getWorldPosition(this.scratchB)
                const floor = this.#surfaceAt(hatch.x, hatch.z, hatch.y + 1)
                target.set(hatch.x, Number.isFinite(floor) ? floor : hatch.y, hatch.z)
                break
            }

            case 'North castle door':
            case 'South castle door':
            {
                const castle = this.#outerCastleAt(place.startsWith('North'))
                yaw = castle.doorExit(target) + Math.PI
                break
            }

            case 'North castle interior':
            case 'South castle interior':
            {
                const castle = this.#outerCastleAt(place.startsWith('North'))
                if (!this.#interiorFor(castle).loaded) return 'The interior is still loading.'
                if (this.returnCastle) this.#leaveInterior()
                this.#enterInterior(castle)
                return null
            }

            case 'Race start':
                this.#debugToRaceStart()
                return null

            default:
                return `Unknown place: ${place}`
        }

        this.#debugPlaceWalker(target, yaw)
        return null
    }

    /**
     * Debug menu: end a running lap as if the last ring had just been flown.
     * Not sent to the server, but held to the same rule: under 20 seconds is a cheat.
     */
    debugFinishLap()
    {
        if (!this.hud.lapRunning) return 'No lap is running. Fly through a ring to start the timer.'

        this.racetrack.completeLap()
        this.#finishLap({ save: false })
        return null
    }

    /** Off the elephant (abandoning any lap) and back outside, without moving the player yet. */
    #debugLeaveCurrent()
    {
        if (this.state === 'riding')
        {
            this.state = 'walking'
            this.helmView = false
            const berth = this.scratchB
            const yaw = this.castle.elephantBerth(berth)
            this.elephant.park(berth, yaw)
            this.#setOutsideSpawn(this.castle)
            if (this.hud.disqualify()) this.racetrack.abandon()
        }

        if (this.returnCastle)
        {
            this.returnCastle = null
            this.interior = null
            this.player.world.castles = this.outsideCastles
            this.#setOutsideSpawn(this.spawnCastle)
        }
    }

    #debugPlaceWalker(position, yaw)
    {
        this.player.position.copy(position)
        this.player.velocityY = 0
        this.player.onGround = true
        this.player.yaw = yaw
        this.player.pitch = 0
        this.portalHold = 0.45
        this.player.applyToCamera(this.camera)
    }

    /** Mounted, hovering a short run-up in front of the start ring, the only one out before a lap. */
    #debugToRaceStart()
    {
        const hoop = this.racetrack.hoops[START_HOOP]

        // A hoop's hole runs along its local +Z; the elephant faces her local +Z too.
        const along = this.scratch.set(Math.sin(hoop.yaw), 0, Math.cos(hoop.yaw))
        const spot = this.scratchB.copy(hoop.center).addScaledVector(along, -45)
        spot.y -= ELEPHANT.back * 0.5

        this.elephant.park(spot, hoop.yaw)
        this.#mountElephant()
    }

    #resize()
    {
        const width = window.innerWidth
        const height = window.innerHeight

        this.camera.aspect = width / height
        this.camera.updateProjectionMatrix()
        this.renderer.setSize(width, height)
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.pixelRatioCap ?? 2))

        // Particle point sizes are in device pixels, so they depend on both.
        const buffer = this.renderer.getDrawingBufferSize(new THREE.Vector2())
        this.elephant.setViewport(buffer.y, this.camera.fov)
        this.castle.setViewport(buffer.y, this.camera.fov)
        this.racetrack.setViewport(buffer.y, this.camera.fov)
    }

    /** True when the elephant's position or heading changed since the last check. */
    #elephantMoved()
    {
        const { position, yaw } = this.elephant
        const last = this.shadowElephant ??= { x: position.x, y: position.y, z: position.z, yaw }

        const moved = Math.abs(position.x - last.x) > 1e-4
            || Math.abs(position.y - last.y) > 1e-4
            || Math.abs(position.z - last.z) > 1e-4
            || Math.abs(yaw - last.yaw) > 1e-5

        last.x = position.x
        last.y = position.y
        last.z = position.z
        last.yaw = yaw
        return moved
    }

    #tick()
    {
        const delta = Math.min(this.clock.getDelta(), 0.05)

        // A moving elephant drags the shadow volume with her (the sun follows
        // her), so a throttled map visibly snaps once per redraw. Redraw every
        // frame while she moves; idle frames keep the saving.
        this.shadowClock += delta
        if (this.#elephantMoved() || this.shadowClock >= SHADOW_EVERY)
        {
            this.shadowClock = 0
            this.renderer.shadowMap.needsUpdate = true
        }

        // Not in the intro: it hides the world (the sky's ball too) and owns the backdrop.
        if (this.intro.phase === 'done')
        {
            this.matrixSky.update(delta, this.camera)
            this.environment.setMatrixMix(this.matrixSky.mix)
        }

        if (this.busted)
        {
            this.#updateBusted(delta)
            this.renderer.render(this.scene, this.camera)
            this.input.endFrame()
            return
        }

        if (this.intro.phase !== 'done')
        {
            this.#updateIntro(delta)
            this.renderer.render(this.scene, this.camera)
            this.input.endFrame()
            return
        }

        // Esc releases the pointer and raises the pause screen. Hold the world there.
        // Not during the dive, though: that plays on regardless.
        if (!this.input.locked && this.state !== 'diving')
        {
            if (this.state === 'walking') this.player.applyToCamera(this.camera)
            this.environment.update(this.#focusPosition())
            this.renderer.render(this.scene, this.camera)
            this.input.endFrame()
            return
        }

        this.elapsed += delta
        this.hud.advanceLap(delta)
        this.touch?.update(delta)

        if (this.input.wasPressed('KeyH')) this.hud.toggleControls()
        if (this.input.wasPressed('KeyV') && this.state === 'riding') this.helmView = !this.helmView
        if (this.input.wasPressed('KeyI') && this.state === 'riding') this.invertPitch = !this.invertPitch

        if (this.state === 'walking') this.#updateWalking(delta)
        else if (this.state === 'diving') this.#updateDiving(delta)
        else this.#updateRiding(delta)
        if (this.state !== 'riding') this.elephant.setFade(1)

        this.hud.setControlMode(this.state === 'diving' ? null : this.state)
        this.hud.setPitchInverted(this.invertPitch)
        this.hud.setHelmView(this.helmView)
        this.touch?.setMode(this.state === 'diving' ? null : this.state)

        this.castle.update(delta, this.player.position)
        for (const castle of this.outerCastles) castle.update(delta)
        this.racetrack.update(delta, this.elapsed)
        this.confetti.update(delta)
        this.dockBeacons.update(delta, this.state === 'riding')
        this.skull.update(delta, this.#focusPosition())
        this.startCube?.update(delta, this.elephant)
        this.#checkBreakout(delta)

        if (this.state === 'diving') this.#updateSubCamera(delta)

        this.environment.update(this.#focusPosition())
        this.hud.update(delta)

        this.renderer.render(this.scene, this.camera)
        this.input.endFrame()
    }

    #updateWalking(delta)
    {
        this.elephant.update(delta, this.elapsed, this.idleControls)

        this.player.look(this.input.mouseDeltaX, this.input.mouseDeltaY)

        const shouldRespawn = this.player.update(delta, this.input)
        if (shouldRespawn) this.player.respawn()

        // A crossing puts the player down beside the far door. Hold the prompt
        // until they have had a moment to step clear of it.
        let door = null
        if (this.portalHold > 0)
            this.portalHold = Math.max(0, this.portalHold - delta)
        else
            door = this.#nearbyCastleDoor()

        this.player.applyToCamera(this.camera)

        const canBoard = !door && this.castle.canBoard(this.player.position)
        const canMount = !door && !canBoard && this.#canMountElephant()

        if (door && this.input.wasPressed('KeyE'))
        {
            if (door === 'exit') this.#leaveInterior()
            else this.#enterInterior(door)
        }
        else if (canBoard && this.input.wasPressed('KeyE'))
        {
            this.#enterSubmarine()
            return
        }
        else if (canMount && this.input.wasPressed('KeyE'))
        {
            this.#mountElephant()
            // The page opens mounted, so any mount by hand is a climb back on.
            this.achievements.unlock('saddle-up')
        }

        const doorPrompt = door && this.portalHold <= 0
            ? (door === 'exit' ? 'Press E to leave' : 'Press E to enter')
            : null
        this.hud.setPrompt(doorPrompt ?? (canBoard ? 'Press E to enter' : canMount ? 'Press E to mount' : null))
        this.hud.setCourse(null)
        this.hud.hideBoatReadout()
        this.hud.setCrosshairVisible(true)
    }

    #updateRiding(delta)
    {
        const aim = this.input.axis('KeyW', 'KeyS')
        const controls = {
            throttle: this.input.isHeld('Space') ? 1 : 0,
            pitch: this.invertPitch ? aim : -aim,
            steer: this.input.axis('KeyA', 'KeyD'),
            boost: this.input.isHeld('ShiftLeft') || this.input.isHeld('ShiftRight')
        }

        this.elephant.update(delta, this.elapsed, controls)
        this.#sampleGates()
        this.#checkRidingAchievements(delta, controls)

        if (this.helmView)
        {
            this.#updateSeatCamera(this.elephant.group, this.elephant.seat)
            this.elephant.setFade(1)
        }
        else
        {
            const distance = this.#updateChaseCamera(delta, this.elephant, ELEPHANT_CHASE)
            this.elephant.setFade(THREE.MathUtils.clamp((distance - FADE_END) / (FADE_START - FADE_END), 0, 1))
        }

        const canDismount = this.elephant.dismountSpot() !== null
        if (canDismount && this.input.wasPressed('KeyE')) this.#dismountElephant()

        if (this.state === 'riding')
            this.hud.setCourse(this.hud.lapRunning
                ? `${this.racetrack.found} of ${HOOP_COUNT} rings`
                : null)
        this.hud.setPrompt(canDismount ? 'Press E to dismount' : null)
        this.hud.hideBoatReadout()
        this.hud.setCrosshairVisible(this.helmView)
    }

    /** The boat has been boarded. She seals and sinks; the view stays on her. */
    /**
     * The dive plays until the re-entry fire has burned for FIRE_SECONDS. Then,
     * once the portfolio (loading out of sight since boarding) is ready, the
     * camera holds still, the screen fades to black, and the portfolio takes
     * over the tab. If it is not ready yet, the dive carries on with
     * "loading..." over it until it is.
     */
    #updateDiving(delta)
    {
        this.elephant.update(delta, this.elapsed, this.idleControls)

        if (this.castle.reentryHeat > 0) this.fireTime += delta
        if (this.fireTime >= FIRE_SECONDS && !this.departed && this.diveFadeTime === null)
        {
            if (this.portfolioReady || this.portfolioWait >= PORTFOLIO_WAIT_SECONDS)
            {
                this.diveFadeTime = 0
                document.body.classList.remove('is-dive-loading')
            }
            else
            {
                this.portfolioWait += delta
                document.body.classList.add('is-dive-loading')
            }
        }

        if (this.diveFadeTime !== null && !this.departed)
        {
            this.diveFadeTime += delta
            const black = Math.min(1, this.diveFadeTime / DIVE_FADE_SECONDS)
            this.diveFade.style.opacity = black
            if (black >= 1) this.#handOverToPortfolio()
        }

        this.hud.setPrompt(null)
        this.hud.setCourse(null)
        this.hud.hideBoatReadout()
        this.hud.setCrosshairVisible(false)
    }

    /** The chest clears a ring from either side. Each ring counts once. */
    #sampleGates()
    {
        const chest = this.scratch.copy(this.elephant.position)
        chest.y += ELEPHANT.back * 0.5

        const gate = this.racetrack.sample(chest)
        if (!gate) return

        if (gate.started)
        {
            this.hud.startLap()
            this.lapTouchedHoop = false
            this.elephant.touchedHoop = false
            this.lapAllHelm = this.helmView
        }
        if (gate.lap) this.#finishLap({ save: true })
    }

    /** The clock stops. A real lap gets confetti (and is saved); one too fast ends the game. */
    #finishLap({ save })
    {
        this.hud.stopLap()
        const seconds = this.hud.lapTime
        if (seconds < LAP_MIN_SECONDS)
        {
            this.#caughtCheating()
            return
        }

        if (save) this.#recordLap(seconds)
        this.#lapAchievements(seconds)
        const origin = this.scratchB.copy(this.elephant.position)
        origin.y += ELEPHANT.back * 0.65
        this.confetti.burst(origin)
    }

    /**
     * A lap under LAP_MIN_SECONDS. The elephant bursts into red confetti,
     * "cheater" goes up in red neon, and nothing more can be done: no
     * controls, no pause screen, until the page is reloaded. The lap is never sent.
     */
    #caughtCheating()
    {
        if (this.busted) return
        this.busted = true

        const origin = this.scratchB.copy(this.elephant.position)
        origin.y += ELEPHANT.back * 0.5
        this.explosion.burst(origin, ELEPHANT.length * 0.35)
        this.elephant.group.visible = false
        this.elephant.effects.visible = false

        this.input.release()
        this.hud.showCheater()
    }

    /** After a cheated lap: the camera stays put while the pieces fall, and the world keeps idling. */
    #updateBusted(delta)
    {
        this.elapsed += delta
        this.explosion.update(delta)
        this.confetti.update(delta)
        this.castle.update(delta)
        for (const castle of this.outerCastles) castle.update(delta)
        this.racetrack.update(delta, this.elapsed)
        this.skull.update(delta, this.#focusPosition())
        this.hud.update(delta)
        this.environment.update(this.#focusPosition())
    }

    /** Saves a finished lap under the player's name, and says so when it is a new best. */
    #recordLap(seconds)
    {
        submitLap(this.playerName, seconds).then((result) =>
        {
            if (!result) return
            if (result.improved) this.hud.setNotice('new best lap')
            // Saved: put the board up to date, with this lap and anyone else's since the page opened.
            this.#refreshLeaderboard()
        })
    }

    /**
     * Fetches the best laps and writes them on the board. Each call is
     * numbered, so a slow answer can never overwrite a newer one.
     */
    #refreshLeaderboard()
    {
        const request = this.leaderboardRequest = (this.leaderboardRequest ?? 0) + 1
        fetchLeaderboard(LEADERBOARD_LAPS).then((laps) =>
        {
            if (laps && request === this.leaderboardRequest) this.castle.setLeaderboard(laps)
            // Names are claimed, so a lap under this name on the board is this player's.
            if (laps && this.playerName && laps.some((lap) => lap?.name === this.playerName)) this.achievements.unlock('top-ten')
        })
    }

    /**
     * Highest deck under (x, z), across the main castle and the two beside it.
     * `ceiling` leaves out a court the flyer is already underneath.
     */
    #surfaceAt(x, z, ceiling = Infinity)
    {
        let height = this.castle.surfaceAt(x, z, ceiling)

        for (const castle of this.outerCastles)
        {
            const top = castle.surfaceAt(x, z, ceiling)
            if (top > height) height = top
        }

        return height
    }

    #focusPosition()
    {
        if (this.state === 'riding') return this.elephant.position
        if (this.state === 'diving') return this.castle.submarinePoint(this.focusPoint)
        return this.player.position
    }

    #updateChaseCamera(delta, subject, tuning)
    {
        this.chaseYaw -= this.input.mouseDeltaX * LOOK_SENSITIVITY
        this.chasePitch = THREE.MathUtils.clamp(this.chasePitch + this.input.mouseDeltaY * LOOK_SENSITIVITY, -0.35, 0.9)

        // Pull back a touch as she picks up speed.
        const speedFactor = THREE.MathUtils.clamp(Math.abs(subject.speed) / tuning.speedScale, 0, 1)
        const distance = tuning.distance + speedFactor * 2.4
        const yaw = subject.yaw + this.chaseYaw

        const desired = this.scratch.set(
            subject.position.x - Math.sin(yaw) * distance,
            subject.position.y + tuning.height + this.chasePitch * 7,
            subject.position.z - Math.cos(yaw) * distance
        )

        const floor = this.#surfaceAt(desired.x, desired.z, desired.y)
        if (Number.isFinite(floor)) desired.y = Math.max(desired.y, floor + 0.8)

        const target = this.scratchB.copy(subject.position)
        target.y += tuning.lookHeight

        if (!this.chaseInitialised)
        {
            this.chasePosition.copy(desired)
            this.chaseTarget.copy(target)
            this.chasePull = 0
            this.chaseInitialised = true
        }

        const smoothing = 1 - Math.exp(-7 * delta)
        this.chasePosition.lerp(desired, smoothing)
        // Look straight at her. Easing the look point toward a moving target
        // leaves a lag that changes with frame time, so she surges on screen.
        this.chaseTarget.copy(target)

        // chasePosition is where the camera would like to be. The lens goes
        // along the line from her to there, and stops short of any stone.
        const toCamera = this.chaseDir.subVectors(this.chasePosition, this.chaseTarget)
        const full = toCamera.length()
        if (full > 1e-6) toCamera.divideScalar(full)
        const allowed = full > 1e-6 ? this.#cameraClearance(this.chaseTarget, toCamera, full) : 0

        // Only the push from a wall eases back out. In open sky this stays 0
        // and the camera is exactly where it would be without collision.
        const need = full - allowed
        if (need > this.chasePull) this.chasePull = need
        else this.chasePull += (need - this.chasePull) * (1 - Math.exp(-CAMERA_EASE_OUT * delta))
        const reach = Math.max(0, full - this.chasePull)

        this.camera.position.copy(this.chaseTarget).addScaledVector(toCamera, reach)
        this.camera.lookAt(this.chaseTarget)

        return reach
    }

    /** How far the camera sphere can go from `origin` along `direction` before a castle stops it. */
    #cameraClearance(origin, direction, max)
    {
        let reach = max

        for (const castle of [this.castle, ...this.outerCastles])
        {
            const grid = castle.flightVoxels
            if (!grid?.count) continue

            const start = castle.worldToLocal(origin.x, origin.z)
            const ahead = castle.worldToLocal(origin.x + direction.x, origin.z + direction.z)
            reach = voxelSweepSphere(
                grid,
                start.x, origin.y, start.z,
                ahead.x - start.x, direction.y, ahead.z - start.z,
                reach,
                CAMERA_RADIUS
            )
        }

        return reach
    }

    /** Overhead for the first three seconds, then a cut under the cloud that tracks the fall. */
    #updateSubCamera(delta)
    {
        // Fading out to the portfolio: the camera stays where it is and watches her go.
        if (this.diveFadeTime !== null) return

        const focus = this.castle.submarinePoint(this.scratchB)

        if (this.castle.plunging)
        {
            this.#updatePlungeCamera(delta, focus)
            return
        }

        const desired = this.scratch.copy(SUB_VIEW_OFFSET).add(focus)

        if (!this.subViewReady)
        {
            this.subViewPosition.copy(this.camera.position)
            this.subViewTarget.copy(focus)
            this.subViewReady = true
        }

        this.subViewPosition.lerp(desired, 1 - Math.exp(-2.4 * delta))
        this.subViewTarget.lerp(focus, 1 - Math.exp(-5 * delta))

        this.camera.position.copy(this.subViewPosition)
        this.camera.lookAt(this.subViewTarget)
    }

    /**
     * Snaps under the castle, looking up the cloud column. Stays there while
     * the hull comes down, then follows once she has passed.
     */
    #updatePlungeCamera(delta, focus)
    {
        const x = focus.x + PLUNGE_SIDE.x
        const z = focus.z + PLUNGE_SIDE.z

        if (!this.plungeReady)
        {
            this.subViewPosition.set(x, PLUNGE_CAMERA_Y, z)
            this.plungeReady = true
        }
        else
        {
            this.subViewPosition.x = x
            this.subViewPosition.z = z

            if (focus.y < this.subViewPosition.y)
            {
                const follow = 1 - Math.exp(-3.5 * delta)
                this.subViewPosition.y += (focus.y - this.subViewPosition.y) * follow
            }
        }

        this.camera.position.copy(this.subViewPosition)
        this.camera.lookAt(focus)
    }

    /** First-person from a point on the mount. The body faces +Z; the camera looks down -Z. */
    #updateSeatCamera(group, seat)
    {
        this.helmYaw = THREE.MathUtils.clamp(this.helmYaw - this.input.mouseDeltaX * LOOK_SENSITIVITY, -2.2, 2.2)
        this.helmPitch = THREE.MathUtils.clamp(this.helmPitch - this.input.mouseDeltaY * LOOK_SENSITIVITY, -0.7, 0.7)

        group.updateMatrixWorld()
        this.camera.position.copy(group.localToWorld(this.scratch.copy(seat)))

        this.camera.quaternion.copy(group.quaternion)
        this.camera.rotateY(Math.PI + this.helmYaw)
        this.camera.rotateX(this.helmPitch)
    }

    #canMountElephant()
    {
        const dx = this.elephant.position.x - this.player.position.x
        const dy = this.elephant.position.y + ELEPHANT.back - this.player.position.y
        const dz = this.elephant.position.z - this.player.position.z

        return Math.hypot(dx, dy, dz) < MOUNT_RANGE
    }

    #mountElephant()
    {
        this.state = 'riding'
        this.elephant.occupied = true
        this.helmView = false
        this.chaseInitialised = false
        this.chaseYaw = 0
        this.chasePitch = 0.12
        this.helmYaw = 0
        this.helmPitch = -0.05
        this.racetrack.resetApproach()
    }

    #enterSubmarine()
    {
        if (!this.castle.depart()) return

        this.achievements.unlock('dive')
        this.state = 'diving'
        this.fireTime = 0
        this.portfolio = preloadPortfolio()
        this.portfolio.ready.then(() => { this.portfolioReady = true })
        this.subViewReady = false
        this.plungeReady = false
        this.hud.setPrompt(null)
        this.hud.setCrosshairVisible(false)
    }

    /**
     * The portfolio, already playing behind the canvas, comes to the front.
     * The game stops for good and gives its GPU memory back.
     */
    #handOverToPortfolio()
    {
        this.departed = true
        this.input.release()

        this.portfolio.reveal()
        document.body.classList.remove('is-dive-loading')
        document.body.classList.add('is-portfolio')

        // The black, now over the portfolio, lifts off it.
        this.diveFade.style.transition = `opacity ${PORTFOLIO_FADE_IN_SECONDS}s`
        this.diveFade.style.opacity = 0

        // Not from inside this frame's tick: let it finish, then shut down.
        requestAnimationFrame(() =>
        {
            this.renderer.setAnimationLoop(null)
            this.renderer.dispose()
            this.renderer.forceContextLoss()
        })
    }

    /** Once a frame while riding: hoop touches, seat view, boost, height and the wall. */
    #checkRidingAchievements(delta, controls)
    {
        if (this.elephant.touchedHoop)
        {
            this.elephant.touchedHoop = false
            this.lapTouchedHoop = true
        }
        if (!this.helmView) this.lapAllHelm = false

        this.boostTime = controls.boost && controls.throttle > 0 ? this.boostTime + delta : 0
        if (this.boostTime >= BOOST_SECONDS) this.achievements.unlock('full-throttle')

        const position = this.elephant.position
        if (position.y >= MAX_ALTITUDE - 0.5) this.achievements.unlock('ceiling')
        if (this.boundary.outside(position.x, position.z)) this.achievements.unlock('the-edge')
    }

    /** A lap that counted (not a cheat): its time, how it was flown, and the running total. */
    #lapAchievements(seconds)
    {
        const achievements = this.achievements
        achievements.unlock('first-lap')
        if (seconds < LAP_GOALS.minute) achievements.unlock('lap-minute')
        if (seconds < LAP_GOALS.quick) achievements.unlock('lap-quick')
        if (seconds < LAP_GOALS.blazing) achievements.unlock('lap-blazing')
        if (!this.lapTouchedHoop) achievements.unlock('clean-lap')
        if (this.lapAllHelm) achievements.unlock('from-the-saddle')
        if (achievements.add('laps') >= LAP_TARGET) achievements.unlock('ten-laps')
    }

    /**
     * The opening brick ball, a couple of times a second: broken out of
     * ("Breakout"), then DEMOLITION_SHARE of it knocked loose, at which the
     * rest is blown out from the middle ("Demolition"). A loose brick never
     * goes back, so the count only climbs. The blast happens on every visit,
     * whether or not the achievement was already earned.
     */
    #checkBreakout(delta)
    {
        if (!this.startCube || this.startCubeBlown) return
        this.breakoutCheck -= delta
        if (this.breakoutCheck > 0) return
        this.breakoutCheck = 0.5

        const loose = this.startCube.looseCount()
        if (loose >= BREAKOUT_BRICKS) this.achievements.unlock('breakout')
        if (loose >= this.startCube.bricks.length * DEMOLITION_SHARE)
        {
            this.startCubeBlown = true
            this.startCube.explode()
            this.achievements.unlock('demolition')
            // The reward, fading in as the bricks fly: on for the rest of the visit,
            // and saved so the setting (now offered) reads on.
            this.settings.setMatrixSky(true)
            this.menu.showMatrixSky()
            this.matrixSky.set(true)
        }
    }

    /** The menu's graphics setting: pixel density and the sun's shadow map. */
    #applyQuality(quality)
    {
        const level = QUALITY[quality] ?? QUALITY.high
        this.pixelRatioCap = level.pixelRatio
        this.#resize()

        // A new shadow type rebuilds every lit shader. At page load this runs
        // before the intro builds them; from the menu it is the visitor's choice.
        if (this.renderer.shadowMap.type !== level.shadowType)
        {
            this.renderer.shadowMap.type = level.shadowType
            this.renderer.shadowMap.needsUpdate = true
        }

        const shadow = this.environment.sunLight.shadow
        if (shadow.mapSize.x !== level.shadowMapSize)
        {
            shadow.mapSize.set(level.shadowMapSize, level.shadowMapSize)
            // Rebuilt at the new size on the next shadow pass.
            shadow.map?.dispose()
            shadow.map = null
            this.renderer.shadowMap.needsUpdate = true
        }
    }

    #dismountElephant()
    {
        const spot = this.elephant.dismountSpot()
        if (!spot) return

        if (this.elephant.position.y - spot.y > BAIL_OUT_HEIGHT) this.achievements.unlock('bail-out')
        this.state = 'walking'
        this.helmView = false
        this.player.position.copy(spot)
        this.player.velocityY = 0

        const castle = this.#castleAt(spot.x, spot.z)
        if (castle)
        {
            const yaw = castle.elephantBerth(this.scratchB)
            this.elephant.park(this.scratchB, yaw)
            this.#setOutsideSpawn(castle)
        }
        else this.elephant.halt()

        const toMount = this.scratch.copy(this.elephant.position).sub(this.player.position)
        this.player.yaw = Math.atan2(-toMount.x, -toMount.z)
        this.player.pitch = 0

        if (this.hud.disqualify()) this.racetrack.abandon()
    }

    /**
     * The triple-castle door in reach, or 'exit' at the room's door.
     * Pressing E there is what crosses. Standing in the doorway does not.
     */
    #nearbyCastleDoor()
    {
        if (this.returnCastle)
            return this.interior.atExit(this.player.position) ? 'exit' : null

        for (const castle of this.outerCastles)
        {
            if (castle.atDoor(this.player.position) && this.#interiorFor(castle).loaded) return castle
        }

        return null
    }

    /** The room behind this triple castle's door. */
    #interiorFor(castle)
    {
        return this.interiors[this.outerCastles.indexOf(castle)]
    }

    /** The northern (smaller Z) or southern triple castle. */
    #outerCastleAt(north)
    {
        return this.outerCastles.reduce((a, b) => (north ? b.z < a.z : b.z > a.z) ? b : a)
    }

    #enterInterior(castle)
    {
        this.interior = this.#interiorFor(castle)
        // The outer castles are in CASTLE_RING order: north, then south.
        const index = this.outerCastles.indexOf(castle)
        if (index === 0) this.achievements.unlock('north-castle')
        if (index === 1) this.achievements.unlock('south-castle')
        const spot = this.scratch
        const yaw = this.interior.entrancePoint(spot)

        this.returnCastle = castle
        this.player.world.castles = [this.interior]
        this.player.position.copy(spot)
        this.player.velocityY = 0
        this.player.onGround = true
        this.player.yaw = yaw
        this.player.pitch = 0
        this.player.spawn.copy(spot)
        this.player.spawnYaw = yaw
        this.player.voidY = -30
        this.portalHold = 0.45
    }

    #leaveInterior()
    {
        const castle = this.returnCastle
        const spot = this.scratch
        const yaw = castle.doorExit(spot)

        this.returnCastle = null
        this.interior = null
        this.player.world.castles = this.outsideCastles
        this.player.position.copy(spot)
        this.player.velocityY = 0
        this.player.onGround = true
        this.player.yaw = yaw
        this.player.pitch = 0
        this.#setOutsideSpawn(this.spawnCastle)
        this.portalHold = 0.45
    }

    /**
     * Where a fall outside puts the walker: the courtyard at the main castle,
     * or a triple castle's landing, so the elephant parked there stays in reach.
     */
    #setOutsideSpawn(castle)
    {
        this.spawnCastle = castle
        const player = this.player

        if (castle === this.castle)
        {
            player.spawn.copy(this.homeSpawn)
            player.spawnYaw = this.homeYaw
            player.voidY = this.homeVoid
            return
        }

        player.spawnYaw = castle.doorExit(player.spawn)
        player.voidY = player.spawn.y - VOID_DROP
    }

    /** The castle whose deck is under (x, z), if any. */
    #castleAt(x, z)
    {
        let chosen = null
        let height = Number.NEGATIVE_INFINITY

        for (const castle of [this.castle, ...this.outerCastles])
        {
            const top = castle.surfaceAt(x, z)
            if (top > height)
            {
                height = top
                chosen = castle
            }
        }

        return chosen
    }
}
