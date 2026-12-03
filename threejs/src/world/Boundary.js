import * as THREE from 'three'
import { createGLTFLoader } from './gltfLoader.js'
import { assetUrl } from '../config.js'
import { loadCloudGeometry } from './Cloud.js'
import { DECK_Y } from './Castle.js'

const WALL_URL = assetUrl('/models/wall.glb')
const OUTPOST_URL = assetUrl('/models/outpost.glb')

/**
 * The castles are drawn at five times their export (Castle.js SCALE); the
 * wall is twice that again, so it reads as twice its size beside them.
 */
const SCALE = 10

/**
 * Measured off wall.glb and outpost.glb in the export's own units. The wall
 * runs along its local Z. In the export the outpost stands at the wall's -Z
 * end, 6.897 from its centre, so a run of wall, outpost, wall repeats every
 * twice that. Both bases sit at the same height.
 */
const WALL = { halfLength: 5.970, halfThickness: 0.556, bottom: -4.9585, plinthTop: -2.7359, top: 0.3011 }
const OUTPOST = { radius: 1.176, bottom: -7.0751, top: 0.2125 }
const EXPORT_PITCH = 2 * 6.897
/** Centre of one outpost to the next, in world metres. */
export const PITCH = EXPORT_PITCH * SCALE

/**
 * The ellipse. Centred on the triple castles' x, which is the middle of the
 * hoop course, and on z = 0, so it is symmetric about both axes. SEMI_X and
 * SEMI_Z only set its shape: the size follows from fitting
 * SECTIONS_PER_QUARTER sections of PITCH into each quarter. Four gives about
 * 427 x 273 m, and the straight sections stay about 65 m clear of the
 * outermost hoops and castles. Three would cut that to under 10 m; two runs
 * the wall through the course.
 */
export const CENTER_X = -151
export const CENTER_Z = 0
const SEMI_X = 250
const SEMI_Z = 160
const SECTIONS_PER_QUARTER = 4

/**
 * The foot of the wall. The metal plinth (its lowest 22 m at this scale)
 * goes below the castles' decks, so the stone starts at deck level and the
 * cloud bank hides the plinth.
 */
export const FOOT_Y = DECK_Y - 1 - (WALL.plinthTop - WALL.bottom) * SCALE
/** Top of the stone, and top of an outpost, in world metres. */
export const WALL_TOP = FOOT_Y + (WALL.top - WALL.bottom) * SCALE
export const OUTPOST_TOP = FOOT_Y + (OUTPOST.top - OUTPOST.bottom) * SCALE

/** The cloud bank was fitted at SCALE 2; it grows with the wall. */
const CLOUD_UNIT = SCALE / 2

/**
 * The cloud bank the wall stands on: one strip of puffs per wall section, in
 * world metres along the section's own axes (x across, z along). Strips run
 * past the section's ends so neighbours overlap at the outposts. A few
 * seeds, cycled, so the same strip is not seen side by side.
 */
const CLOUD_VARIANTS = [0x5eed11, 0x5eed12, 0x5eed13].map((seed, index) => ({
    name: `wall ${index + 1}`,
    seed,
    count: 30,
    footprint: [[-6 * CLOUD_UNIT, 6 * CLOUD_UNIT, -PITCH / 2 - 2.5 * CLOUD_UNIT, PITCH / 2 + 2.5 * CLOUD_UNIT]],
    // A shallow band, so no puff hangs loose below the rest.
    bottom: FOOT_Y - 2.5 * CLOUD_UNIT,
    // High enough to bury the wall's metal plinth.
    top: FOOT_Y + 3.5 * CLOUD_UNIT,
    puff: [3 * CLOUD_UNIT, 5 * CLOUD_UNIT],
    rise: 1.4,
    taper: 0,
    rim: 4 * CLOUD_UNIT,
    lift: 0.5
}))

/**
 * Outpost positions round the ellipse, every one PITCH from the next in a
 * straight line, starting on the +x axis. Each quarter is cut into the same
 * number of equal chords and mirrored into the other three, so the ring is
 * symmetric about both axes and has an outpost at each end of both axes.
 */
export function boundaryLayout()
{
    const point = (t, out = new THREE.Vector2()) => out.set(SEMI_X * Math.cos(t), SEMI_Z * Math.sin(t))

    /** Parameter of the next point along the ellipse that is `chord` from the one at `from`. */
    const step = (from, chord) =>
    {
        const start = point(from)
        const probe = new THREE.Vector2()
        let low = from
        let high = from + Math.PI
        for (let iteration = 0; iteration < 60; iteration++)
        {
            const middle = (low + high) / 2
            if (point(middle, probe).distanceTo(start) < chord) low = middle
            else high = middle
        }
        return (low + high) / 2
    }

    /** Where `count` chords of length `chord` end up, starting from the +x axis. */
    const walk = (chord, count) =>
    {
        const params = [0]
        for (let index = 0; index < count; index++) params.push(step(params[index], chord))
        return params
    }

    const perQuarter = SECTIONS_PER_QUARTER

    // The chord that lands the last step exactly on the +z axis.
    let low = 0
    let high = (SEMI_X + SEMI_Z) * 2 / perQuarter
    for (let iteration = 0; iteration < 60; iteration++)
    {
        const middle = (low + high) / 2
        const params = walk(middle, perQuarter)
        if (params[perQuarter] < Math.PI / 2) low = middle
        else high = middle
    }
    const chord = (low + high) / 2

    // Scale the whole ellipse so that chord becomes exactly one PITCH.
    const grow = PITCH / chord
    const quarterPoints = walk(chord, perQuarter).map((t) => point(t).multiplyScalar(grow))
    quarterPoints[0].y = 0
    quarterPoints[perQuarter].x = 0

    const ring = []
    for (let index = 0; index < perQuarter; index++) ring.push(quarterPoints[index].clone())
    for (let index = perQuarter; index > 0; index--) ring.push(new THREE.Vector2(-quarterPoints[index].x, quarterPoints[index].y))
    for (let index = 0; index < perQuarter; index++) ring.push(new THREE.Vector2(-quarterPoints[index].x, -quarterPoints[index].y))
    for (let index = perQuarter; index > 0; index--) ring.push(new THREE.Vector2(quarterPoints[index].x, -quarterPoints[index].y))

    const outposts = ring.map((p) => ({ x: CENTER_X + p.x, z: CENTER_Z + p.y, yaw: 0 }))
    const walls = outposts.map((from, index) =>
    {
        const to = outposts[(index + 1) % outposts.length]
        return {
            x: (from.x + to.x) / 2,
            z: (from.z + to.z) / 2,
            // Local +Z of the wall points from this outpost to the next.
            yaw: Math.atan2(to.x - from.x, to.z - from.z)
        }
    })

    // Each outpost faces along the ring: halfway between the walls either side.
    outposts.forEach((outpost, index) =>
    {
        const before = walls[(index + walls.length - 1) % walls.length].yaw
        const after = walls[index].yaw
        outpost.yaw = Math.atan2(Math.sin(before) + Math.sin(after), Math.cos(before) + Math.cos(after))
    })

    return { outposts, walls, semiX: SEMI_X * grow, semiZ: SEMI_Z * grow }
}

/**
 * One collider per wall section, in the same shape as a castle's: plan
 * boxes in a local frame, with a height range. The section owns the wall
 * and the outpost at its +Z end.
 */
export function boundaryColliders(layout = boundaryLayout())
{
    const wallTop = WALL_TOP
    const outpostTop = OUTPOST_TOP
    const halfThickness = WALL.halfThickness * SCALE
    const halfLength = WALL.halfLength * SCALE
    const radius = OUTPOST.radius * SCALE

    return layout.walls.map((wall) =>
    {
        const cos = Math.cos(wall.yaw)
        const sin = Math.sin(wall.yaw)

        return {
            walls: [
                new THREE.Box3(
                    new THREE.Vector3(-halfThickness, FOOT_Y, -halfLength),
                    new THREE.Vector3(halfThickness, wallTop, halfLength)
                ),
                new THREE.Box3(
                    new THREE.Vector3(-radius, FOOT_Y, PITCH / 2 - radius),
                    new THREE.Vector3(radius, outpostTop, PITCH / 2 + radius)
                )
            ],
            worldToLocal(x, z)
            {
                const dx = x - wall.x
                const dz = z - wall.z
                return { x: dx * cos - dz * sin, z: dx * sin + dz * cos }
            },
            localToWorld(x, z)
            {
                return {
                    x: wall.x + x * cos + z * sin,
                    z: wall.z - x * sin + z * cos
                }
            }
        }
    })
}

/**
 * A cheaper stand-in for an exported wall or outpost material. The export
 * uses KHR_materials_specular, which makes three.js pick its physical
 * material; the standard one only loses a faint sheen on the stone, too
 * subtle to see at this size. The parts are solid, so one side is enough.
 */
function solidMaterial(material, cache)
{
    if (!cache.has(material))
    {
        const standard = new THREE.MeshStandardMaterial().copy(material)
        standard.side = THREE.FrontSide
        cache.set(material, standard)
    }
    return cache.get(material)
}

/** The meshes under a model's root, with their transforms relative to it. */
function modelParts(gltf)
{
    const root = gltf.scene.children[0] ?? gltf.scene
    root.updateMatrixWorld(true)
    const toRoot = root.matrixWorld.clone().invert()
    const parts = []
    const materials = new Map()

    root.traverse((child) =>
    {
        if (!child.isMesh) return
        parts.push({
            geometry: child.geometry,
            material: Array.isArray(child.material)
                ? child.material.map((material) => solidMaterial(material, materials))
                : solidMaterial(child.material, materials),
            matrix: toRoot.clone().multiply(child.matrixWorld)
        })
    })

    return parts
}

/**
 * Every copy of a model as one instanced mesh per part. `placements` are
 * { x, z, yaw }; `bottom` is the model's base in its own units, set on FOOT_Y.
 */
function instance(parts, placements, bottom)
{
    const group = new THREE.Group()
    const place = new THREE.Matrix4()
    const rotation = new THREE.Quaternion()
    const up = new THREE.Vector3(0, 1, 0)
    const scale = new THREE.Vector3(SCALE, SCALE, SCALE)
    const position = new THREE.Vector3()
    const matrix = new THREE.Matrix4()

    for (const part of parts)
    {
        const mesh = new THREE.InstancedMesh(part.geometry, part.material, placements.length)
        placements.forEach((placement, index) =>
        {
            rotation.setFromAxisAngle(up, placement.yaw)
            position.set(placement.x, FOOT_Y - bottom * SCALE, placement.z)
            place.compose(position, rotation, scale)
            mesh.setMatrixAt(index, matrix.multiplyMatrices(place, part.matrix))
        })
        mesh.instanceMatrix.needsUpdate = true
        mesh.computeBoundingBox()
        mesh.computeBoundingSphere()
        // Its shadows fell mostly outside the shadow camera's ±220 m, and
        // the ring is one object round the whole course, so all of it was
        // drawn into the shadow map every frame. It still receives them.
        mesh.castShadow = false
        mesh.receiveShadow = true
        group.add(mesh)
    }

    return group
}

/** The wall round the course: wall sections, outposts between them, and a bank of cloud underneath. */
export class Boundary
{
    constructor({ loadModel = true } = {})
    {
        this.group = new THREE.Group()
        this.group.name = 'boundary'
        this.layout = boundaryLayout()
        this.colliders = boundaryColliders(this.layout)

        /**
         * Settles once every piece that is going to load has been added to
         * `group` (a piece that fails is left out), so the game can build its
         * shaders then rather than stutter the first time it comes into view.
         */
        this.loaded = loadModel ? this.#load() : Promise.resolve()
    }

    /**
     * Whether (x, z) is out past the wall: outside the ring of straight
     * sections joining the outposts, and clear of the stone itself, so it
     * does not count while she is still over the top of it.
     */
    outside(x, z)
    {
        const ring = this.layout.outposts
        let inside = false
        for (let index = 0, previous = ring.length - 1; index < ring.length; previous = index++)
        {
            const a = ring[index]
            const b = ring[previous]
            if ((a.z > z) !== (b.z > z) && x < a.x + (z - a.z) * (b.x - a.x) / (b.z - a.z)) inside = !inside
        }
        return !inside && !this.nearWall(x, z)
    }

    /** Whether (x, z) is within `reach` metres of a wall section, measured across it. */
    nearWall(x, z, reach = 15)
    {
        return this.layout.walls.some((wall) =>
        {
            const dx = x - wall.x
            const dz = z - wall.z
            // Local +Z runs along the section; local X is straight across it.
            const along = dx * Math.sin(wall.yaw) + dz * Math.cos(wall.yaw)
            const across = dx * Math.cos(wall.yaw) - dz * Math.sin(wall.yaw)
            return Math.abs(along) <= PITCH / 2 && Math.abs(across) <= reach
        })
    }

    #load()
    {
        const loader = createGLTFLoader()

        const walls = Promise.all([loader.loadAsync(WALL_URL), loader.loadAsync(OUTPOST_URL)])
            .then(([wall, outpost]) =>
            {
                this.group.add(instance(modelParts(wall), this.layout.walls, WALL.bottom))
                this.group.add(instance(modelParts(outpost), this.layout.outposts, OUTPOST.bottom))
            })
            .catch((error) =>
            {
                console.warn('Boundary wall failed to load.', error)
            })

        const clouds = Promise.all(CLOUD_VARIANTS.map((layout) => loadCloudGeometry(layout)))
            .then((variants) =>
            {
                variants.forEach(({ geometry, material }, variant) =>
                {
                    const sections = this.layout.walls.filter((_, index) => index % variants.length === variant)
                    const mesh = new THREE.InstancedMesh(geometry, material, sections.length)
                    const matrix = new THREE.Matrix4()
                    const rotation = new THREE.Quaternion()
                    const up = new THREE.Vector3(0, 1, 0)
                    const one = new THREE.Vector3(1, 1, 1)
                    sections.forEach((wall, index) =>
                    {
                        // Every other strip turned end for end, for a little more variety.
                        rotation.setFromAxisAngle(up, wall.yaw + (index % 2) * Math.PI)
                        mesh.setMatrixAt(index, matrix.compose(new THREE.Vector3(wall.x, 0, wall.z), rotation, one))
                    })
                    mesh.instanceMatrix.needsUpdate = true
                    mesh.computeBoundingBox()
                    mesh.computeBoundingSphere()
                    mesh.name = 'cloud (wall)'
                    // Translucent: a solid shadow from it would stamp hard shapes on the wall.
                    mesh.castShadow = false
                    mesh.receiveShadow = false
                    this.group.add(mesh)
                })
            })
            .catch((error) =>
            {
                console.warn('Cloud under the boundary wall failed to load; the wall goes up without it.', error)
            })

        return Promise.all([walls, clouds]).then(() => {})
    }
}
