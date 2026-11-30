/**
 * On-screen controls for phones and tablets. Everything here feeds Input,
 * so the game reads a touch the same way as a key or the mouse:
 *
 * - the joystick (bottom left, fixed) is WASD, part way when pushed part
 *   way; pushed to the edge on foot it also holds Shift (sprint)
 * - a drag anywhere else on the screen is the mouse (look around)
 * - each button holds a key: jump / fly (Space), view (V), and the action
 *   button (E), which only shows while the game offers something to do,
 *   labelled with what that is
 * - boost (Shift) is a toggle instead: tap on, tap off, so one thumb can
 *   fly while it stays on. It turns off on landing and on pause
 * - pause frees the "lock", which brings up the paused screen
 *
 * Held in portrait, or sent to the background, the game pauses.
 */

/** Drag distance to look distance, relative to the mouse. */
const LOOK_SCALE = 1.6
/** Inner part of the joystick that does nothing, as a fraction of its reach. */
const DEAD_ZONE = 0.12
/** Pushed this far out (of 1), walking turns to sprinting. */
const SPRINT_AT = 0.92
/** The key the joystick holds to sprint. Boost uses the other Shift, so they never fight. */
const SPRINT_KEY = 'ShiftRight'

export class TouchControls
{
    constructor(input)
    {
        this.input = input
        this.mode = null

        this.root = document.querySelector('[data-touch]')
        this.look = this.root.querySelector('[data-touch-look]')
        this.stick = this.root.querySelector('[data-touch-stick]')
        this.knob = this.root.querySelector('[data-touch-knob]')
        this.pauseButton = this.root.querySelector('[data-touch-pause]')
        this.actionButton = this.root.querySelector('[data-touch-action]')
        this.keyButtons = this.root.querySelectorAll('[data-touch-key]')

        document.body.classList.add('is-touch')
        this.root.hidden = false

        // Pinch and double-tap zoom on iOS, which ignores touch-action for these.
        for (const type of ['gesturestart', 'gesturechange', 'dblclick'])
            document.addEventListener(type, (event) => event.preventDefault(), { passive: false })

        this.#setupLook()
        this.#setupStick()
        this.#setupButtons()

        this.pauseButton.addEventListener('click', () => input.release())

        const portrait = matchMedia('(orientation: portrait)')
        portrait.addEventListener('change', () => { if (portrait.matches) input.release() })
        document.addEventListener('visibilitychange', () => { if (document.hidden) input.release() })
    }

    /** 'walking', 'riding', or null (no controls: the dive, the intro). */
    setMode(mode)
    {
        if (mode === this.mode) return
        this.mode = mode
        this.root.dataset.mode = mode ?? 'none'
        // Sprint is a walking thing. Riding has its own boost button.
        if (mode !== 'walking') this.input.releaseVirtual(SPRINT_KEY)
        // A boost left on shouldn't still be on next ride.
        if (mode !== 'riding') this.#releaseToggles()
    }

    /**
     * The game's prompt, e.g. "Press E to enter". Shown as the action
     * button's label ("enter"), or hides the button when there is none.
     */
    setAction(prompt)
    {
        const label = prompt ? prompt.replace(/^Press E to /i, '') : ''
        this.actionButton.textContent = label
        this.actionButton.classList.toggle('is-visible', Boolean(label))
    }

    /**
     * Paused or resumed: let go of everything, so nothing stays held. The
     * controls only show while playing (not on the name or paused screens).
     */
    reset(playing)
    {
        this.root.classList.toggle('is-playing', playing)
        this.#centreStick()
        for (const button of this.keyButtons) button.classList.remove('is-down')
    }

    #setupLook()
    {
        const fingers = new Map()

        this.look.addEventListener('pointerdown', (event) =>
        {
            this.look.setPointerCapture(event.pointerId)
            fingers.set(event.pointerId, { x: event.clientX, y: event.clientY })
        })

        this.look.addEventListener('pointermove', (event) =>
        {
            const last = fingers.get(event.pointerId)
            if (!last) return
            this.input.addLook((event.clientX - last.x) * LOOK_SCALE, (event.clientY - last.y) * LOOK_SCALE)
            last.x = event.clientX
            last.y = event.clientY
        })

        const lift = (event) => fingers.delete(event.pointerId)
        this.look.addEventListener('pointerup', lift)
        this.look.addEventListener('pointercancel', lift)
    }

    #setupStick()
    {
        let finger = null

        const move = (event) =>
        {
            const box = this.stick.getBoundingClientRect()
            const reach = box.width / 2
            let x = (event.clientX - (box.left + reach)) / reach
            let y = (event.clientY - (box.top + reach)) / reach
            const length = Math.hypot(x, y)
            if (length > 1)
            {
                x /= length
                y /= length
            }

            this.knob.style.transform = `translate(${x * 50}%, ${y * 50}%)`

            // Past the dead zone, rescaled so the stick still reaches 1.
            const amount = Math.min(1, length)
            const scale = amount < DEAD_ZONE ? 0 : (amount - DEAD_ZONE) / (1 - DEAD_ZONE) / (amount || 1)
            this.input.setStick(x * scale, -y * scale)

            if (this.mode === 'walking' && amount >= SPRINT_AT) this.input.pressVirtual(SPRINT_KEY)
            else this.input.releaseVirtual(SPRINT_KEY)
        }

        this.stick.addEventListener('pointerdown', (event) =>
        {
            if (finger !== null) return
            finger = event.pointerId
            this.stick.setPointerCapture(finger)
            this.stick.classList.add('is-down')
            move(event)
        })

        this.stick.addEventListener('pointermove', (event) =>
        {
            if (event.pointerId === finger) move(event)
        })

        const lift = (event) =>
        {
            if (event.pointerId !== finger) return
            finger = null
            this.#centreStick()
        }
        this.stick.addEventListener('pointerup', lift)
        this.stick.addEventListener('pointercancel', lift)
    }

    #centreStick()
    {
        this.knob.style.transform = ''
        this.stick.classList.remove('is-down')
        this.input.setStick(0, 0)
        this.input.releaseVirtual(SPRINT_KEY)
    }

    #releaseToggles()
    {
        for (const button of this.keyButtons)
        {
            if (!('touchToggle' in button.dataset)) continue
            button.classList.remove('is-down')
            this.input.releaseVirtual(button.dataset.touchKey)
        }
    }

    #setupButtons()
    {
        for (const button of this.keyButtons)
        {
            const code = button.dataset.touchKey
            button.addEventListener('contextmenu', (event) => event.preventDefault())

            // A toggle flips on each tap rather than being held.
            if ('touchToggle' in button.dataset)
            {
                button.addEventListener('pointerdown', () =>
                {
                    const on = !button.classList.contains('is-down')
                    button.classList.toggle('is-down', on)
                    if (on) this.input.pressVirtual(code)
                    else this.input.releaseVirtual(code)
                })
                continue
            }

            button.addEventListener('pointerdown', (event) =>
            {
                button.setPointerCapture(event.pointerId)
                button.classList.add('is-down')
                this.input.pressVirtual(code)
            })

            const lift = () =>
            {
                button.classList.remove('is-down')
                this.input.releaseVirtual(code)
            }
            button.addEventListener('pointerup', lift)
            button.addEventListener('pointercancel', lift)
        }
    }
}
