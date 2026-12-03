/**
 * Achievements: what there is to earn, and what this browser has earned.
 * Progress lives in localStorage, like the remembered player name, so it
 * stays on this device only. The game calls `unlock` when something
 * happens; the menu lists them and the HUD shows a toast for each new one.
 */

/** Lap times, in seconds, for the three speed achievements. */
export const LAP_GOALS = { minute: 60, quick: 45, blazing: 35 }

/** Laps in total for "Ten Laps". */
export const LAP_TARGET = 10

/** Seconds of unbroken boost for "Full Throttle". */
export const BOOST_SECONDS = 10

/** Share of the starting ball's bricks to knock out for "Demolition". The rest are then blown away. */
export const DEMOLITION_SHARE = 0.7

export const ACHIEVEMENTS = [
    { id: 'first-lap', name: 'Tusk Rider', description: 'Finish a circuit.' },
    { id: 'lap-minute', name: 'Minuteman', description: `Lap in under ${LAP_GOALS.minute} seconds.` },
    { id: 'lap-quick', name: 'Psychic Sadler', description: `Lap in under ${LAP_GOALS.quick} seconds.` },
    { id: 'lap-blazing', name: 'Psychonaut', description: `Lap in under ${LAP_GOALS.blazing} seconds.` },
    { id: 'top-ten', name: 'On the Board', description: 'Place in the top 10 on the leaderboard.' },
    { id: 'clean-lap', name: 'Clinical', description: 'Finish a lap without touching a hoop.' },
    { id: 'ten-laps', name: 'Practice Makes Perfect', description: `Finish ${LAP_TARGET} laps in total.` },

    { id: 'breakout', name: 'You are the ONE', description: 'Break out of the matrix.' },
    // `struck`: a word of the name shown crossed out ("There is no ~~spoon~~ brick").
    { id: 'demolition', name: 'There is no spoon brick', struck: 'spoon', description: 'Free yourself from the illusion', reward: 'Matrix sky unlocked in settings' },
    { id: 'north-castle', name: 'North Castle', description: 'Go inside the north castle.' },
    { id: 'south-castle', name: 'South Castle', description: 'Go inside the south castle.' },
    { id: 'the-edge', name: 'Edge of the World', description: 'What lies beyond?' },
    { id: 'ceiling', name: 'Stairway to Heaven', description: 'Fly as high as she can go.' },
    { id: 'dive', name: '10,000 Leagues Under the Sky', description: 'Dive in the submarine.' },

    { id: 'saddle-up', name: 'Back on the Saddle', description: 'Get back on the elephant' },
    { id: 'bail-out', name: 'Hoofing it', description: 'Dismount the elephant' },
    { id: 'from-the-saddle', name: 'POV: Youre riding an elephant', description: 'Fly a whole lap in the seat view.' },
    { id: 'full-throttle', name: "Giving 'er all she's got", description: `Hold boost for ${BOOST_SECONDS} seconds.` }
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
