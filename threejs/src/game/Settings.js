/**
 * The menu's saved settings: look sensitivity, graphics quality, and the
 * Matrix sky (offered once "Demolition" is earned). Kept in localStorage on
 * this browser. View and invert are not saved; they belong
 * to the ride and reset with the page, as before.
 */

import { IS_TOUCH } from './Input.js'

const STORAGE_KEY = 'bert-settings'

export const SENSITIVITY = { min: 0.3, max: 2.5, step: 0.1, default: 1 }
export const QUALITIES = ['high', 'low']

/**
 * What each quality level sets. Low is for phones that struggle: no more
 * than one pixel per CSS pixel, a quarter of the shadow map's memory, and
 * plain PCF shadow edges (one lookup per pixel per tap, not PCFSoft's blend).
 * Shadow types are three.js constants (PCFShadowMap 1, PCFSoftShadowMap 2),
 * spelled as numbers so this file needs no three import.
 */
export const QUALITY = {
    high: { pixelRatio: 2, shadowMapSize: 4096, shadowType: 2 },
    low: { pixelRatio: 1, shadowMapSize: 2048, shadowType: 1 }
}

function browserStorage()
{
    try
    {
        return globalThis.localStorage ?? null
    }
    catch
    {
        return null
    }
}

export class Settings
{
    /**
     * @param defaultQuality Until the visitor picks one: low on a phone or
     *   tablet (touch screen, no mouse), high everywhere else.
     */
    constructor(storage = browserStorage(), defaultQuality = IS_TOUCH ? 'low' : 'high')
    {
        this.storage = storage
        this.sensitivity = SENSITIVITY.default
        this.quality = defaultQuality
        /** Only a quality the visitor picked is saved; otherwise the device's default applies. */
        this.qualityChosen = false
        /** Whether the Matrix sky is up. Only offered once it has been unlocked. */
        this.matrixSky = false
        this.#load()
    }

    setSensitivity(value)
    {
        const number = Number(value)
        if (!Number.isFinite(number)) return
        this.sensitivity = Math.min(SENSITIVITY.max, Math.max(SENSITIVITY.min, Math.round(number * 10) / 10))
        this.#save()
    }

    setQuality(quality)
    {
        if (!QUALITIES.includes(quality)) return
        this.quality = quality
        this.qualityChosen = true
        this.#save()
    }

    setMatrixSky(on)
    {
        this.matrixSky = Boolean(on)
        this.#save()
    }

    #load()
    {
        try
        {
            const saved = JSON.parse(this.storage?.getItem(STORAGE_KEY) ?? 'null')
            if (!saved) return
            if (saved.sensitivity !== undefined) this.setSensitivity(saved.sensitivity)
            if (QUALITIES.includes(saved.quality))
            {
                this.quality = saved.quality
                this.qualityChosen = true
            }
            this.matrixSky = saved.matrixSky === true
        }
        catch {}
    }

    #save()
    {
        try
        {
            this.storage?.setItem(STORAGE_KEY, JSON.stringify({
                sensitivity: this.sensitivity,
                quality: this.qualityChosen ? this.quality : undefined,
                matrixSky: this.matrixSky
            }))
        }
        catch {}
    }
}
