import * as THREE from 'three'
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js'
import { assetUrl } from '../config.js'

/**
 * Served out of static/. A 2K copy of the above-the-clouds panorama.
 * The source frame is 14K and about a gigabyte; decoding that stalls the page.
 */
const SKY_URL = assetUrl('/environment/above-the-clouds-2k.hdr')

/**
 * Bearing of the sun in the panorama. The disk itself sits just under the
 * cloud horizon, about 8° below horizontal. A light from there skims the
 * court: the shadow map stretches into streaks on the walls, and the open
 * ring leaves a hard wedge of light on the floor. Same compass direction,
 * lifted so the light falls down onto the court.
 */
const SUN_AZIMUTH = new THREE.Vector3(0.8646, 0, 0.4806).normalize()
const SUN_ELEVATION = THREE.MathUtils.degToRad(32)
const SUN_DIRECTION = new THREE.Vector3(
    SUN_AZIMUTH.x * Math.cos(SUN_ELEVATION),
    Math.sin(SUN_ELEVATION),
    SUN_AZIMUTH.z * Math.cos(SUN_ELEVATION)
)

export const FOG_NEAR = 110
export const FOG_FAR = 330

export const PALETTE = {
    horizon: new THREE.Color('#c4b6a2'),
    zenith: new THREE.Color('#c2b5a4'),
    sun: new THREE.Color('#ffe7c2')
}

/** How bright the panorama's reflections and fill are. */
const ENVIRONMENT_INTENSITY = 3.6
const SUN_INTENSITY = 2.4
const AMBIENT = { colour: new THREE.Color('#c4b8a4'), intensity: 0.55 }

/**
 * Under the Matrix sky: towards night, with a faint green tint, so a sunny
 * world does not sit under a black sky.
 */
const MATRIX_LIGHT = {
    environmentIntensity: 1.3,
    sunIntensity: 1.1,
    sun: new THREE.Color('#c8ffd8'),
    ambient: new THREE.Color('#6fcf8f'),
    ambientIntensity: 0.4
}

/** The backdrop once the rain covers it: plain black, so the panorama is not drawn under it. */
const MATRIX_BACKGROUND = new THREE.Color('#000000')

export class Environment
{
    constructor(renderer, scene)
    {
        this.sunDirection = SUN_DIRECTION.clone()

        // Holds the night colour until the panorama arrives. No fog: the
        // panorama is the whole backdrop, and a haze would grey it out.
        scene.background = PALETTE.zenith.clone()

        this.scene = scene
        /** The panorama, once loaded. The backdrop goes back to it when the Matrix sky is off. */
        this.skyTexture = null
        this.matrixMix = 0

        this.sunLight = new THREE.DirectionalLight(PALETTE.sun, SUN_INTENSITY)
        this.sunLight.castShadow = true
        this.sunLight.shadow.mapSize.set(4096, 4096)
        // Small offsets. Larger ones pull the shadow off the wall and leave a
        // bright seam on the floor; the sun is high enough now that acne does
        // not need them.
        this.sunLight.shadow.bias = -0.00015
        this.sunLight.shadow.normalBias = 0.02

        const shadowCamera = this.sunLight.shadow.camera
        // The court, and the triple castles a short flight to the west.
        shadowCamera.left = -220
        shadowCamera.right = 220
        shadowCamera.top = 220
        shadowCamera.bottom = -220
        shadowCamera.near = 1
        shadowCamera.far = 420
        shadowCamera.updateProjectionMatrix()

        scene.add(this.sunLight, this.sunLight.target)

        // Fill taken from the bright cloud deck, so the side away from the sun still reads.
        this.ambientLight = new THREE.AmbientLight(AMBIENT.colour.clone(), AMBIENT.intensity)
        scene.add(this.ambientLight)

        this.#loadSky(renderer, scene)
    }

    #loadSky(renderer, scene)
    {
        new RGBELoader().load(SKY_URL, (texture) =>
        {
            texture.mapping = THREE.EquirectangularReflectionMapping
            this.skyTexture = texture
            // Under a Matrix sky that is already up, the backdrop stays black.
            if (scene.background !== MATRIX_BACKGROUND) scene.background = texture

            const pmrem = new THREE.PMREMGenerator(renderer)
            scene.environment = pmrem.fromEquirectangular(texture).texture
            pmrem.dispose()
            this.setMatrixMix(this.matrixMix)
        }, undefined, (error) =>
        {
            console.warn('Sky failed to load.', error)
        })
    }

    /**
     * 0 is the usual daytime light, 1 is fully under the Matrix sky. Once the
     * rain covers everything the backdrop is plain black; below that the
     * panorama shows through the fading rain.
     */
    setMatrixMix(mix)
    {
        this.matrixMix = mix
        const scene = this.scene
        scene.environmentIntensity = THREE.MathUtils.lerp(ENVIRONMENT_INTENSITY, MATRIX_LIGHT.environmentIntensity, mix)
        this.sunLight.intensity = THREE.MathUtils.lerp(SUN_INTENSITY, MATRIX_LIGHT.sunIntensity, mix)
        this.sunLight.color.copy(PALETTE.sun).lerp(MATRIX_LIGHT.sun, mix)
        this.ambientLight.color.copy(AMBIENT.colour).lerp(MATRIX_LIGHT.ambient, mix)
        this.ambientLight.intensity = THREE.MathUtils.lerp(AMBIENT.intensity, MATRIX_LIGHT.ambientIntensity, mix)

        if (mix >= 1) scene.background = MATRIX_BACKGROUND
        else if (scene.background === MATRIX_BACKGROUND) scene.background = this.skyTexture ?? PALETTE.zenith.clone()
    }

    /** Keeps the shadow volume centred on whoever the player is controlling. */
    update(focus)
    {
        this.sunLight.target.position.copy(focus)
        this.sunLight.position.copy(focus).addScaledVector(this.sunDirection, 120)
    }
}
