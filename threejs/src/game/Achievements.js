/**
 * Achievements: what there is to earn, and what this browser has earned.
 * Progress lives in localStorage, like the remembered player name, so it
 * stays on this device only. The game calls `unlock` when something
 * happens; the menu lists them and the HUD shows a toast for each new one.
 */

/** Lap times, in seconds, for the three speed achievements. */
export const LAP_GOALS = { minute: 60, quick: 45, blazing: 30 }

/** Laps in total for "Ten Laps". */
export const LAP_TARGET = 10

/** Seconds of unbroken boost for "Full Throttle". */
export const BOOST_SECONDS = 10

/** Share of the starting ball's bricks to knock out for "Demolition". The rest are then blown away. */
export const DEMOLITION_SHARE = 0.7

export const ACHIEVEMENT_GROUPS = ['racing', 'exploring', 'elephant']

export const ACHIEVEMENTS = [
    { id: 'first-lap', group: 'racing', name: 'First Lap', description: 'Finish a lap.' },
    { id: 'lap-minute', group: 'racing', name: 'Under a Minute', description: `Lap in under ${LAP_GOALS.minute} seconds.` },
    { id: 'lap-quick', group: 'racing', name: 'Quick', description: `Lap in under ${LAP_GOALS.quick} seconds.` },
    { id: 'lap-blazing', group: 'racing', name: 'Blazing', description: `Lap in under ${LAP_GOALS.blazing} seconds.` },
    { id: 'top-ten', group: 'racing', name: 'On the Board', description: 'Place in the top 10 on the leaderboard.' },
    { id: 'clean-lap', group: 'racing', name: 'Clean Lap', description: 'Finish a lap without touching a hoop.' },
    { id: 'ten-laps', group: 'racing', name: 'Ten Laps', description: `Finish ${LAP_TARGET} laps in total.` },

    { id: 'breakout', group: 'exploring', name: 'The Red Pill', description: 'Break out of the brick ball at the start.' },
    { id: 'demolition', group: 'exploring', name: 'The ONE', description: `It's a Secret!`, reward: 'Matrix sky unlocked in settings' },
    { id: 'north-castle', group: 'exploring', name: 'North Castle', description: 'Go inside the north castle.' },
    { id: 'south-castle', group: 'exploring', name: 'South Castle', description: 'Go inside the south castle.' },
    { id: 'the-edge', group: 'exploring', name: 'The Edge', description: 'Reach the outer wall.' },
    { id: 'ceiling', group: 'exploring', name: 'Ceiling', description: 'Fly as high as she can go.' },
    { id: 'dive', group: 'exploring', name: 'Dive', description: 'Board the submarine.' },

    { id: 'saddle-up', group: 'elephant', name: 'Saddle Up', description: 'Climb back on after stepping off.' },
    { id: 'bail-out', group: 'elephant', name: 'Bail Out', description: 'Step off her in mid-air.' },
    { id: 'from-the-saddle', group: 'elephant', name: 'From the Saddle', description: 'Fly a whole lap in the seat view.' },
    { id: 'full-throttle', group: 'elephant', name: 'Full Throttle', description: `Hold boost for ${BOOST_SECONDS} seconds.` }
]

const STORAGE_KEY = 'bert-achievements'

/** localStorage, or nothing when the browser refuses it (private modes, blocked storage). */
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

export class Achievements
{
    /** `storage` is anything with getItem / setItem / removeItem (tests pass a stand-in). */
    constructor(storage = browserStorage())
    {
        this.storage = storage
        /** id -> when it was earned (ms since 1970). */
        this.unlocked = new Map()
        /** Running totals, such as laps finished. */
        this.stats = {}
        /** Told about each new unlock, with its definition. */
        this.onUnlock = null
        /** Told whenever the list changes (an unlock or a reset). */
        this.onChange = null

        this.#load()
    }

    get total()
    {
        return ACHIEVEMENTS.length
    }

    get count()
    {
        return this.unlocked.size
    }

    has(id)
    {
        return this.unlocked.has(id)
    }

    /** Earn one. Returns true only the first time. Unknown ids are ignored. */
    unlock(id)
    {
        if (this.unlocked.has(id)) return false
        const achievement = ACHIEVEMENTS.find((entry) => entry.id === id)
        if (!achievement) return false

        this.unlocked.set(id, Date.now())
        this.#save()
        this.onUnlock?.(achievement)
        this.onChange?.()
        return true
    }

    /** Add to a running total and return the new value. */
    add(stat, amount = 1)
    {
        this.stats[stat] = (this.stats[stat] ?? 0) + amount
        this.#save()
        return this.stats[stat]
    }

    /** Forget everything earned on this browser. */
    reset()
    {
        this.unlocked.clear()
        this.stats = {}
        try { this.storage?.removeItem(STORAGE_KEY) }
        catch {}
        this.onChange?.()
    }

    #load()
    {
        try
        {
            const saved = JSON.parse(this.storage?.getItem(STORAGE_KEY) ?? 'null')
            if (!saved) return
            for (const [id, when] of Object.entries(saved.unlocked ?? {}))
            {
                if (ACHIEVEMENTS.some((entry) => entry.id === id)) this.unlocked.set(id, Number(when) || 0)
            }
            if (saved.stats && typeof saved.stats === 'object') this.stats = { ...saved.stats }
        }
        catch
        {
            // Unreadable: start over rather than break the game.
        }
    }

    #save()
    {
        try
        {
            this.storage?.setItem(STORAGE_KEY, JSON.stringify({
                unlocked: Object.fromEntries(this.unlocked),
                stats: this.stats
            }))
        }
        catch
        {
            // Full or blocked: progress just lasts for this visit.
        }
    }
}
