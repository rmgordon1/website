import * as THREE from 'three'
import { createGLTFLoader } from './gltfLoader.js'
import { RingFire } from './RingFire.js'
import { TRICOLORS } from './tricolors.js'
import { assetUrl } from '../config.js'

/** The gold hoop and its flag. Served from CloudFront. */
const RING_URL = assetUrl('/models/ring.glb')
/** The start ring: the same hoop, flying its own flag. */
const START_RING_URL = assetUrl('/models/start_ring.glb')

/**
 * The floor plan, in metres, with the main castle at the origin.
 * Image-right is +X and image-down is +Z, at half a metre per pixel.
 * `yaw` turns local +Z, the hole, so the ring's long axis in plan matches
 * the oval. 0 lies east-west, ±π/2 lies north-south, and ±π/4 are the
 * diagonals. Each one can be flown from either side. The ring between the
 * triple castles shares their x = -151.
 */
const HOOP_SPOTS = [
    { x: -345, z: -50, yaw: -Math.PI / 4 },
    { x: -345, z: 50, yaw: Math.PI / 4 },
    { x: -267, z: -90, yaw: -Math.PI / 2 },
    { x: -267, z: 90, yaw: Math.PI / 2 },
    { x: -191, z: -50, yaw: Math.PI / 4 },
    { x: -191, z: 50, yaw: -Math.PI / 4 },
    { x: -151, z: 0, yaw: -Math.PI / 2 },
    { x: -105, z: -50, yaw: -Math.PI / 4 },
    { x: -105, z: 50, yaw: Math.PI / 4 },
    { x: -28, z: -90, yaw: -Math.PI / 2 },
    { x: -28, z: 90, yaw: Math.PI / 2 },
    { x: 50, z: -50, yaw: Math.PI / 4 },
    { x: 50, z: 50, yaw: -Math.PI / 4 }
]

export const HOOP_COUNT = HOOP_SPOTS.length

/**
 * The ring between the triple castles, where both loops cross. Before a lap
 * it is the only hoop there is, burning; flying it starts the lap and the
 * rest appear. It stays out for the whole lap, its fire going out once flown.
 */
export const START_HOOP = HOOP_SPOTS.findIndex((spot) => spot.x === -151 && spot.z === 0)

/**
 * How far a hoop may rise or drop from the course altitude, in metres.
 * World Z is north-south on the plan. Up is Y.
 */
export const HOOP_Z_JITTER = 20

/**
 * A stable change in height, from 2.5m out to the full jitter. The same
 * hoop always sits at the same height.
 */
function heightShift(index)
{
    const wave = Math.sin(index * 2.399963 + 0.9)
    const sign = wave < 0 ? -1 : 1
    return sign * (2.5 + Math.abs(wave) * (HOOP_Z_JITTER - 2.5))
}

/**
 * The file's hoop is about 38 across. The hole is a circle of radius 16.3
 * about the origin, so this scale makes the opening about 15m across.
 */
const HOOP_SCALE = 0.45

/** The start ring is about twice the size of the rest. */
const START_HOOP_SCALE = HOOP_SCALE * 2

/** World height of the opening's centre. A short climb off the court. */
const HOOP_ALTITUDE = 11

/**
 * The gold is a ring in the file's XY plane, centred on the origin.
 * The inner edge of the mesh sits at 16.29; the collision hole stops just
 * inside that, and the outer edge just past the rim.
 */
const HOOP_CENTER_X = 0
const HOOP_CENTER_Y = 0
const HOOP_INNER = 16.15
const HOOP_OUTER = 19.25

/**
 * The start ring has a second, thinner band inside the first, from 12.85
 * to 15.08, so its hole is narrower and both bands burn.
 */
const START_INNER = 12.7
const START_BAND_INNER = 12.85
const START_BAND_OUTER = 15.08

/** The ordinary band, burning on its outer side (the flames drift outward). */
const OUTER_FLAME = { inner: HOOP_INNER + 3.4, outer: HOOP_OUTER - 1.4 }
const INNER_FLAME = { inner: START_BAND_INNER + 1.1, outer: START_BAND_OUTER - 0.2 }

const _cross = new THREE.Vector3()

/** One gate per oval on the floor plan. Local +Z is the hole. */
export function hoopPlacements()
{
    return HOOP_SPOTS.map((spot, index) =>
    {
        const yaw = spot.yaw
        const start = index === START_HOOP
        const scale = start ? START_HOOP_SCALE : HOOP_SCALE
        /** The hole's radius in file units. */
        const bore = start ? START_INNER : HOOP_INNER
        const placed = {
            index,
            x: spot.x,
            y: HOOP_ALTITUDE - HOOP_CENTER_Y * scale + heightShift(index),
            z: spot.z,
            yaw,
            scale,
            bore
        }

        return {
            ...placed,
            center: hoopPoint(placed, HOOP_CENTER_X, HOOP_CENTER_Y, 0),
            normal: new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)),
            passRadius: bore * scale * 0.98
        }
    })
}

/** A file-space point on a hoop, in world metres. */
export function hoopPoint(hoop, fileX, fileY, fileZ, target = new THREE.Vector3())
{
    const x = fileX * hoop.scale
    const y = fileY * hoop.scale
    const z = fileZ * hoop.scale
    const cos = Math.cos(hoop.yaw)
    const sin = Math.sin(hoop.yaw)

    return target.set(
        hoop.x + x * cos + z * sin,
        hoop.y + y,
        hoop.z - x * sin + z * cos
    )
}

/**
 * One collider per gate, in that hoop's own plan. The hole runs along local
 * Z. The circle is the gold band; the box is the cloth hanging under it.
 */
export function hoopColliders(hoops = hoopPlacements())
{
    return hoops.map((hoop) =>
    {
        const { scale } = hoop
        const cos = Math.cos(hoop.yaw)
        const sin = Math.sin(hoop.yaw)

        return {
            hoop: {
                x: HOOP_CENTER_X * scale,
                y: hoop.center.y,
                z: 0,
                inner: hoop.bore * scale,
                outer: HOOP_OUTER * scale,
                halfDepth: 1.4 * scale / HOOP_SCALE
            },
            walls: [new THREE.Box3(
                new THREE.Vector3(-7.1 * scale, hoop.y - 62.7 * scale, -3.2 * scale),
                new THREE.Vector3(7.1 * scale, hoop.y - 20.7 * scale, 4.4 * scale)
            )],
            worldToLocal(x, z)
            {
                const dx = x - hoop.x
                const dz = z - hoop.z
                return { x: dx * cos - dz * sin, z: dx * sin + dz * cos }
            },
            localToWorld(x, z)
            {
                return {
                    x: hoop.x + x * cos + z * sin,
                    z: hoop.z - x * sin + z * cos
                }
            }
        }
    })
}

/**
 * One tricolour per hoop, skipping the start ring, which has its own flag.
 * Returns [left, right, centre].
 */
function stripeColors(index)
{
    const slot = index > START_HOOP ? index - 1 : index
    const [left, centre, right] = TRICOLORS[slot % TRICOLORS.length].stripes
    return [left, right, centre].map((hex) => new THREE.Color(hex))
}

/**
 * Gives this hoop its own three stripe colours.
 * Both outer stripes live on one mesh, one on each side of local X, and the
 * centre stripe is the other mesh. The file shares that geometry and those
 * materials across every hoop, so each hoop gets its own copy.
 */
export function paintFlag(root, index)
{
    const white = root.getObjectByName('Cube_002')
    const red = root.getObjectByName('Cube_002_1')
    if (!white?.isMesh || !red?.isMesh) return

    const [left, right, center] = stripeColors(index)
    const geometry = white.geometry.clone()
    const position = geometry.attributes.position
    const colors = new Float32Array(position.count * 3)

    for (let vertex = 0; vertex < position.count; vertex++)
    {
        const color = position.getX(vertex) < 0 ? left : right
        colors[vertex * 3] = color.r
        colors[vertex * 3 + 1] = color.g
        colors[vertex * 3 + 2] = color.b
    }

    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    white.geometry = geometry

    const cloth = white.material.clone()
    cloth.vertexColors = true
    cloth.color.set('#ffffff')
    white.material = cloth

    const band = red.material.clone()
    band.color.copy(center)
    red.material = band
}

/** The gold material, copied so one gate can glow without lighting the rest. */
function goldMaterials(root)
{
    const materials = []

    root.traverse((child) =>
    {
        if (!child.isMesh) return

        child.castShadow = true
        child.receiveShadow = true

        const list = Array.isArray(child.material) ? child.material : [child.material]
        const next = list.map((material) =>
        {
            if (!material?.name?.includes('Gold')) return material

            const copy = material.clone()
            copy.emissive = new THREE.Color('#ffb84a')
            copy.emissiveIntensity = 0
            materials.push(copy)
            return copy
        })

        child.material = Array.isArray(child.material) ? next : next[0]
    })

    return materials
}

/** The ring of gates around the main castle. */
export class Racetrack
{
    constructor({ loadModel = true } = {})
    {
        this.group = new THREE.Group()
        this.hoops = hoopPlacements()
        /** Same shape as a castle: local walls, and a round opening along local Z. */
        this.colliders = hoopColliders(this.hoops)
        /** Rings cleared on the current lap. Any order, each one once. */
        this.cleared = new Set()
        /** How many of this lap are done. Stays full until the next ring. */
        this.found = 0
        this.laps = 0
        /** Set once the first ring of a lap is flown. Every hoop not yet flown then burns. */
        this.ignited = false
        this.mixers = []
        this.gold = []
        this.pivots = []
        this.fires = []
        /** Each collider's solid parts, kept while a hidden hoop goes without them. */
        this.#solid = this.colliders.map(({ hoop, walls }) => ({ hoop, walls }))
        this.#previous = null

        for (const hoop of this.hoops)
        {
            const pivot = new THREE.Group()
            pivot.position.set(hoop.x, hoop.y, hoop.z)
            pivot.rotation.y = hoop.yaw
            pivot.scale.setScalar(hoop.scale)

            const fire = new RingFire({
                centerX: HOOP_CENTER_X,
                centerY: HOOP_CENTER_Y,
                bands: hoop.index === START_HOOP ? [OUTER_FLAME, INNER_FLAME] : [OUTER_FLAME],
                // Point sizes ignore the pivot's scale, so a bigger hoop gets bigger flames.
                pointScale: hoop.scale / HOOP_SCALE
            })
            pivot.add(fire.group)
            this.group.add(pivot)
            this.pivots.push(pivot)
            this.fires.push(fire)
        }

        this.#showHoops()

        /** Settles once both ring models are in (or have failed). */
        this.ready = loadModel ? this.#load() : Promise.resolve()
    }

    #previous = null
    #solid

    /**
     * Whether a hoop is out on the course. The start ring always is. The
     * rest come out once it is flown and stay out, unlit once flown, until
     * the lap ends or is voided.
     */
    isShown(index)
    {
        if (index === START_HOOP) return true
        return this.ignited
    }

    /** Out, and not yet flown this lap: it burns, and flying it counts. */
    isLive(index)
    {
        return this.isShown(index) && !this.cleared.has(index)
    }

    /** Shows the hoops that are out and hides the rest. A hidden hoop is not solid either. */
    #showHoops()
    {
        for (let index = 0; index < this.pivots.length; index++)
        {
            const shown = this.isShown(index)
            this.pivots[index].visible = shown
            this.colliders[index].hoop = shown ? this.#solid[index].hoop : null
            this.colliders[index].walls = shown ? this.#solid[index].walls : []
        }
    }

    /** A dismount mid-lap. Progress is wiped and the fires go out, with no lap counted. */
    abandon()
    {
        this.found = 0
        this.cleared.clear()
        this.ignited = false
        for (const fire of this.fires) fire.extinguish()
        this.#showHoops()
        this.resetApproach()
    }

    /** Forget the last sample, so a remount does not draw a line across the sky. */
    resetApproach()
    {
        this.#previous = null
    }

    /**
     * A crossing of any ring not yet taken, from either side, when the point
     * stays inside the hole. A ring counts once per lap.
     */
    sample(point)
    {
        if (!this.#previous)
        {
            this.#previous = point.clone()
            return null
        }

        const hits = []
        for (const hoop of this.hoops)
        {
            // Hidden hoops do not count: before a lap, only the start ring does.
            if (!this.isLive(hoop.index)) continue
            if (this.#passed(point, hoop)) hits.push(hoop.index)
        }

        this.#previous.copy(point)
        if (hits.length === 0) return null

        const started = this.cleared.size === 0
        this.ignited = true
        for (const index of hits) this.cleared.add(index)

        const completed = this.cleared.size
        const lap = completed === HOOP_COUNT
        if (lap) this.completeLap()
        else
        {
            this.found = completed
            this.#showHoops()
        }

        return { index: hits[hits.length - 1], found: lap ? completed : this.found, started, lap, laps: this.laps }
    }

    /** Counts the lap and puts the course back to unlit. Also the debug menu's shortcut. */
    completeLap()
    {
        this.laps += 1
        this.found = 0
        this.cleared.clear()
        this.ignited = false
        for (const fire of this.fires) fire.extinguish()
        this.#showHoops()
    }

    /** True when the segment passes through this hoop's hole. */
    #passed(point, hoop)
    {
        const before = this.#side(this.#previous, hoop)
        const after = this.#side(point, hoop)
        if (before === 0 || after === 0 || (before < 0) === (after < 0)) return false

        const t = before / (before - after)
        _cross.lerpVectors(this.#previous, point, t)
        return _cross.distanceTo(hoop.center) <= hoop.passRadius
    }

    /** Point sizes are in device pixels, so the flames track the drawing buffer. */
    setViewport(height, fov)
    {
        for (const fire of this.fires) fire.setViewport(height, fov)
    }

    /** Advances the flags. Every hoop still to fly burns: the start ring alone, then the rest. */
    update(delta, time)
    {
        for (const mixer of this.mixers) mixer.update(delta)

        const pulse = this.ignited ? 0.12 : 0.55 + 0.4 * Math.sin(time * 3.5)

        for (let index = 0; index < this.gold.length; index++)
        {
            for (const material of this.gold[index]) material.emissiveIntensity = pulse
        }

        for (let index = 0; index < this.fires.length; index++)
        {
            // A hoop already flown this lap goes out but stays on the course.
            this.fires[index].update(delta, this.isLive(index))
        }
    }

    #side(point, hoop)
    {
        return hoop.normal.x * (point.x - hoop.center.x)
            + hoop.normal.y * (point.y - hoop.center.y)
            + hoop.normal.z * (point.z - hoop.center.z)
    }

    #load()
    {
        const loader = createGLTFLoader()

        const hoops = loader.loadAsync(RING_URL)
            .then((gltf) =>
            {
                for (let index = 0; index < this.hoops.length; index++)
                {
                    if (index === START_HOOP) continue
                    const ring = gltf.scene.clone(true)
                    paintFlag(ring, index)
                    this.#mount(ring, index, gltf.animations[0])
                }
            })
            .catch((error) =>
            {
                console.warn('Racetrack hoops failed to load.', error)
            })

        const start = loader.loadAsync(START_RING_URL)
            .then((gltf) => this.#mount(gltf.scene, START_HOOP, gltf.animations[0]))
            .catch((error) =>
            {
                console.warn('Racetrack start ring failed to load.', error)
            })

        return Promise.all([hoops, start])
    }

    /** Hangs a loaded ring on its pivot, with its own gold and flag animation. */
    #mount(ring, index, clip)
    {
        this.pivots[index].add(ring)
        this.gold.push(goldMaterials(ring))

        if (!clip) return

        const mixer = new THREE.AnimationMixer(ring)
        mixer.clipAction(clip).play()
        this.mixers.push(mixer)
    }
}
