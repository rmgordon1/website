/**
 * On-screen controls for phones and tablets. Everything here feeds Input,
 * so the game reads a touch the same way as a key or the mouse:
 *
 * - the joystick (bottom left, fixed) is WASD, part way when pushed part
 *   way; pushed to the edge on foot it also holds Shift (sprint)
 * - the look stick (bottom right, fixed, on foot only) turns the view for
 *   as long as it is held off centre, faster the further it is pushed.
 *   Riding has the one stick, and fly and boost take that corner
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
/**
 * Look stick pushed all the way, in mouse movement per second: about 2.6
 * radians a second of turn, and a little less up and down.
 */
const LOOK_STICK_RATE = 1050
const LOOK_STICK_PITCH = 0.6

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
        this.lookStick = this.root.querySelector('[data-touch-look-stick]')
        this.lookKnob = this.root.querySelector('[data-touch-look-knob]')
        /** The look stick, -1..1 each way, after the dead zone and the curve. */
        this.lookX = 0
        this.lookY = 0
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
        this.#setupLookStick()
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
        // The look stick is on foot only, so it can't stay held into a ride.
        if (mode !== 'walking') this.#centreLookStick()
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

    /** Once a frame: a held look stick keeps turning the view. */
    update(delta)
    {
        if (!this.lookX && !this.lookY) return
        this.input.addLook(
            this.lookX * LOOK_STICK_RATE * delta,
            this.lookY * LOOK_STICK_RATE * LOOK_STICK_PITCH * delta
        )
    }

    /**
     * Paused or resumed: let go of everything, so nothing stays held. The
     * controls only show while playing (not on the name or paused screens).
     */
    reset(playing)
    {
        this.root.classList.toggle('is-playing', playing)
        this.#centreStick()
        this.#centreLookStick()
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

    /**
     * One finger on a fixed stick. `onMove` gets where the knob sits, -1..1
     * each way with y down the screen, and how far out that is (0..1).
     */
    #followFinger(stick, knob, onMove, onLift)
    {
        let finger = null

        const move = (event) =>
        {
            const box = stick.getBoundingClientRect()
            const reach = box.width / 2
            let x = (event.clientX - (box.left + reach)) / reach
            let y = (event.clientY - (box.top + reach)) / reach
            const length = Math.hypot(x, y)
            if (length > 1)
            {
                x /= length
                y /= length
            }

            knob.style.transform = `translate(${x * 50}%, ${y * 50}%)`
            onMove(x, y, Math.min(1, length))
        }

        stick.addEventListener('pointerdown', (event) =>
        {
            if (finger !== null) return
            finger = event.pointerId
            stick.setPointerCapture(finger)
            stick.classList.add('is-down')
            move(event)
        })

        stick.addEventListener('pointermove', (event) =>
        {
            if (event.pointerId === finger) move(event)
        })

        const lift = (event) =>
        {
            if (event.pointerId !== finger) return
            finger = null
            onLift()
        }
        stick.addEventListener('pointerup', lift)
        stick.addEventListener('pointercancel', lift)
    }

    #setupStick()
    {
        this.#followFinger(this.stick, this.knob, (x, y, amount) =>
        {
            const scale = pastDeadZone(amount) / (amount || 1)
            this.input.setStick(x * scale, -y * scale)

            if (this.mode === 'walking' && amount >= SPRINT_AT) this.input.pressVirtual(SPRINT_KEY)
            else this.input.releaseVirtual(SPRINT_KEY)
        }, () => this.#centreStick())
    }

    #setupLookStick()
    {
        this.#followFinger(this.lookStick, this.lookKnob, (x, y, amount) =>
        {
            // Squared, so a small push is a slow, fine turn and the edge is fast.
            const past = pastDeadZone(amount)
            const scale = past * past / (amount || 1)
            this.lookX = x * scale
            this.lookY = y * scale
        }, () => this.#centreLookStick())
    }

    #centreLookStick()
    {
        this.lookKnob.style.transform = ''
        this.lookStick.classList.remove('is-down')
        this.lookX = 0
        this.lookY = 0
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

/** Past the dead zone, rescaled so a stick pushed to the edge still reaches 1. */
function pastDeadZone(amount)
{
    return amount < DEAD_ZONE ? 0 : (amount - DEAD_ZONE) / (1 - DEAD_ZONE)
}
