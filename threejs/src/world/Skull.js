import * as THREE from 'three'
import { createGLTFLoader } from './gltfLoader.js'
import { assetUrl } from '../config.js'
import { CENTER_X, CENTER_Z } from './Boundary.js'

const SKULL_URL = assetUrl('/models/skull_draco.glb')

/** World height of the skull, top of the cranium to the bottom of the jaw. */
export const SKULL_HEIGHT = 100

/**
 * Lowest point of the skull, in world metres. Above the outposts (about
 * 48 m, the tallest thing on the course) but under the elephant's 80 m
 * ceiling (Elephant.js MAX_ALTITUDE), so she can still fly up and butt its chin.
 */
export const SKULL_BOTTOM = 65

/** Where the skull hangs: over the middle of the walled area. It turns about this point. */
export const SKULL_CENTER = new THREE.Vector3(CENTER_X, SKULL_BOTTOM + SKULL_HEIGHT / 2, CENTER_Z)

/**
 * The solid the elephant meets: a sphere about the centre, a little wider
 * than the skull is tall. It always faces her, so this is mostly its face.
 */
export const SKULL_RADIUS = SKULL_HEIGHT * 0.55

/**
 * How quickly it swings round to the player, per second. Higher is snappier.
 * At 2 it covers most of a turn in about a second, so it feels heavy.
 */
const TURN_RATE = 2

/** Horizontal slices the collision sphere is cut into. */
const SLABS = 10

/**
 * The sphere as a stack of plan boxes, the shape the elephant's wall check
 * takes (Elephant.js #pushOutOfWalls). Each slab is as wide as the sphere at
 * its widest height, so the stack holds the whole sphere.
 */
export function skullColliders(center = SKULL_CENTER, radius = SKULL_RADIUS)
{
    const walls = []
    const step = (2 * radius) / SLABS

    for (let index = 0; index < SLABS; index++)
    {
        const low = -radius + index * step
        const high = low + step
        const nearest = low <= 0 && high >= 0 ? 0 : Math.min(Math.abs(low), Math.abs(high))
        const half = Math.sqrt(radius * radius - nearest * nearest)
        walls.push(new THREE.Box3(
            new THREE.Vector3(-half, center.y + low, -half),
            new THREE.Vector3(half, center.y + high, half)
        ))
    }

    return [{
        walls,
        worldToLocal: (x, z) => ({ x: x - center.x, z: z - center.z }),
        localToWorld: (x, z) => ({ x: center.x + x, z: center.z + z })
    }]
}

const UP = new THREE.Vector3(0, 1, 0)
const facing = new THREE.Matrix4()
const target = new THREE.Quaternion()

/** A giant skull over the middle of the course that turns to stare at the player. */
export class Skull
{
    constructor({ loadModel = true } = {})
    {
        /** Sits at SKULL_CENTER and does the turning. The model is centred inside it. */
        this.group = new THREE.Group()
        this.group.name = 'skull'
        this.group.position.copy(SKULL_CENTER)

        this.colliders = skullColliders()
        /** Snap to the player on the first update instead of swinging in from nowhere. */
        this.settled = false

        /** Settles once the model is in the group, or has failed to load. */
        this.loaded = loadModel ? this.#load() : Promise.resolve()
    }

    #load()
    {
        return createGLTFLoader().loadAsync(SKULL_URL)
            .then((gltf) =>
            {
                const model = gltf.scene
                const box = new THREE.Box3().setFromObject(model)
                const size = box.getSize(new THREE.Vector3())
                const centre = box.getCenter(new THREE.Vector3())
                const scale = SKULL_HEIGHT / size.y

                // The export's face looks down its +Z, which is the way
                // Object3D.lookAt points, so no extra turn is needed.
                model.scale.setScalar(scale)
                model.position.copy(centre).multiplyScalar(-scale)
                this.group.add(model)
            })
            .catch((error) =>
            {
                console.warn('Skull failed to load.', error)
            })
    }

    /** Turn toward `focus` (the player, or the elephant while riding). */
    update(delta, focus)
    {
        // Matrix4.lookAt aims -Z from eye to target; swapping them aims +Z at the focus.
        facing.lookAt(focus, this.group.position, UP)
        target.setFromRotationMatrix(facing)

        if (!this.settled)
        {
            this.group.quaternion.copy(target)
            this.settled = true
            return
        }

        this.group.quaternion.slerp(target, 1 - Math.exp(-TURN_RATE * delta))
    }
}
