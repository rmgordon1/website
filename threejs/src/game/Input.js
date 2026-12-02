/**
 * A finger is the main pointer: a phone or tablet. These get on-screen
 * controls (see TouchControls) instead of keyboard and pointer lock.
 */
export const IS_TOUCH = typeof matchMedia === 'function'
    && matchMedia('(hover: none) and (pointer: coarse)').matches

export class Input
{
    constructor(domElement)
    {
        this.domElement = domElement
        this.held = new Set()
        this.justPressed = new Set()
        this.mouseDeltaX = 0
        this.mouseDeltaY = 0
        /**
         * True while the game is being played. On desktop that is while the
         * mouse is locked; on touch, from tapping play / resume until pause.
         */
        this.locked = false
        this.touch = IS_TOUCH
        /** The menu's look sensitivity: scales the mouse, drag-to-look and the look stick alike. */
        this.lookScale = 1
        /** The touch joystick, -1..1 each way (y is forward). Zero when untouched. */
        this.stickX = 0
        this.stickY = 0

        this.onLockChange = null
        this.onLockError = null

        window.addEventListener('keydown', (event) =>
        {
            // The pause screen is up whenever the pointer is free.
            if (!this.locked || event.repeat) return
            this.held.add(event.code)
            this.justPressed.add(event.code)

            // Space would otherwise scroll the page.
            if (event.code === 'Space') event.preventDefault()
        })

        window.addEventListener('keyup', (event) => this.held.delete(event.code))
        window.addEventListener('blur', () => this.held.clear())

        document.addEventListener('pointerlockchange', () =>
        {
            this.#setLocked(document.pointerLockElement === this.domElement)
        })

        document.addEventListener('mousemove', (event) =>
        {
            if (!this.locked || this.touch) return
            this.mouseDeltaX += event.movementX * this.lookScale
            this.mouseDeltaY += event.movementY * this.lookScale
        })
    }

    #setLocked(locked)
    {
        this.locked = locked
        this.held.clear()
        this.justPressed.clear()
        this.mouseDeltaX = 0
        this.mouseDeltaY = 0
        this.stickX = 0
        this.stickY = 0
        this.onLockChange?.(locked)
    }

    /** Start playing: lock the mouse, or on touch, just start. */
    requestLock()
    {
        if (this.touch)
        {
            if (!this.locked) this.#setLocked(true)
            return
        }

        // The promise rejects when Firefox cannot grab the pointer (an open
        // menu, the console, or a permission popup). An uncaught rejection
        // is the "failed to lock the pointer" exception.
        try
        {
            const pending = this.domElement.requestPointerLock()
            pending?.catch((error) => this.onLockError?.(error))
        }
        catch (error)
        {
            this.onLockError?.(error)
        }
    }

    /** Stop playing: free the mouse, or on touch, pause. */
    release()
    {
        if (this.touch)
        {
            if (this.locked) this.#setLocked(false)
            return
        }

        if (document.pointerLockElement) document.exitPointerLock()
    }

    /** An on-screen button going down, the same as a key. */
    pressVirtual(code)
    {
        if (!this.locked || this.held.has(code)) return
        this.held.add(code)
        this.justPressed.add(code)
    }

    releaseVirtual(code)
    {
        this.held.delete(code)
    }

    /** A finger dragged across the screen, in the same units as mouse movement. */
    addLook(deltaX, deltaY)
    {
        if (!this.locked) return
        this.mouseDeltaX += deltaX * this.lookScale
        this.mouseDeltaY += deltaY * this.lookScale
    }

    setStick(x, y)
    {
        this.stickX = x
        this.stickY = y
    }

    isHeld(code)
    {
        return this.held.has(code)
    }

    /** True once per physical key press. */
    wasPressed(code)
    {
        return this.justPressed.has(code)
    }

    /**
     * Signed axis from a pair of keys, e.g. axis('KeyW', 'KeyS'). The touch
     * joystick adds to the WASD pairs, part way when it is pushed part way.
     */
    axis(positive, negative)
    {
        const keys = (this.isHeld(positive) ? 1 : 0) - (this.isHeld(negative) ? 1 : 0)
        return Math.max(-1, Math.min(1, keys + this.#stickAxis(positive, negative)))
    }

    #stickAxis(positive, negative)
    {
        if (positive === 'KeyW' && negative === 'KeyS') return this.stickY
        if (positive === 'KeyS' && negative === 'KeyW') return -this.stickY
        if (positive === 'KeyD' && negative === 'KeyA') return this.stickX
        if (positive === 'KeyA' && negative === 'KeyD') return -this.stickX
        return 0
    }

    endFrame()
    {
        this.justPressed.clear()
        this.mouseDeltaX = 0
        this.mouseDeltaY = 0
    }
}
